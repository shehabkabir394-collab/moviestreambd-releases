import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  analyticsDb,
  db as primaryDb,
  handleFirestoreError,
  OperationType,
} from './firebase';

export type ClientPlatform =
  | 'Android'
  | 'iOS'
  | 'Windows'
  | 'macOS'
  | 'Linux'
  | 'Other';

export type DownloadSource = 'hero' | 'navbar' | 'release_details';

export interface AnalyticsOverviewData {
  totalDownloads: number;
  uniqueDevices: number;
}

export interface DailyStatsData {
  dateKey: string;
  downloads: number;
  newDevices: number;
  activeDevices: number;
}

export interface ActivityCountsData {
  activeNow: number;
  active24h: number;
}

export interface ReleaseStatRecord {
  tag: string;
  downloads: number;
}

export interface DownloadEventRecord {
  eventId: string;
  deviceId: string;
  releaseTag: string;
  platform: ClientPlatform;
  source: DownloadSource;
  createdAtMs: number;
}

const DEVICE_ID_STORAGE_KEY = 'msbd_device_id';
const HEARTBEAT_STORAGE_KEY = 'msbd_last_heartbeat_at';
const ANALYTICS_CACHE_STORAGE_KEY = 'msbd_analytics_snapshot_v1';
const HEARTBEAT_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const ANALYTICS_CACHE_TTL_MS = 15 * 60 * 1000;
const RELEASE_TAG_REGEX = /^v[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9._-]+)?$/;

export interface CachedAnalyticsSnapshot {
  overview?: AnalyticsOverviewData;
  dailyStats?: DailyStatsData;
  dailyHistory?: DailyStatsData[];
  activity?: ActivityCountsData;
  releaseStatsMap?: Record<string, number>;
  recentEvents?: DownloadEventRecord[];
  source?: 'primary' | 'legacy';
  savedAtMs: number;
}

export function isQuotaExceededError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : String(error ?? '');
  return /resource-exhausted|quota exceeded|free daily/i.test(msg);
}

export function getCachedAnalyticsSnapshot(): CachedAnalyticsSnapshot | null {
  try {
    const raw = localStorage.getItem(ANALYTICS_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedAnalyticsSnapshot | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

const LEGACY_QUOTA_COOLDOWN_KEY = 'msbd_legacy_quota_until';
const LEGACY_QUOTA_COOLDOWN_MS = 60 * 60 * 1000;
const PROJECT_QUOTA_COOLDOWN_KEY = 'msbd_project_quota_until';
const PROJECT_QUOTA_COOLDOWN_MS = 60 * 60 * 1000;
const LEGACY_BASELINE_OVERVIEW: AnalyticsOverviewData = {
  totalDownloads: 423,
  uniqueDevices: 473,
};

export function isProjectQuotaBlocked(): boolean {
  try {
    const until = Number(localStorage.getItem(PROJECT_QUOTA_COOLDOWN_KEY) || '0');
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

export function markProjectQuotaBlocked(): void {
  try {
    localStorage.setItem(
      PROJECT_QUOTA_COOLDOWN_KEY,
      String(Date.now() + PROJECT_QUOTA_COOLDOWN_MS)
    );
  } catch {
    // Ignore storage failures
  }
}

function isLegacyQuotaBlocked(): boolean {
  try {
    const until = Number(localStorage.getItem(LEGACY_QUOTA_COOLDOWN_KEY) || '0');
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

function markLegacyQuotaBlocked(): void {
  try {
    localStorage.setItem(
      LEGACY_QUOTA_COOLDOWN_KEY,
      String(Date.now() + LEGACY_QUOTA_COOLDOWN_MS)
    );
  } catch {
    // Ignore storage failures
  }
}

async function runWithAnalyticsFallback<T>(
  operation: (targetDb: Firestore, isFallback: boolean) => Promise<T>
): Promise<T> {
  if (!isLegacyQuotaBlocked()) {
    try {
      return await operation(analyticsDb, false);
    } catch (err) {
      if (isQuotaExceededError(err)) {
        // analyticsDb and primaryDb share project nomadic-house-gc43l free-tier quota
        markLegacyQuotaBlocked();
        markProjectQuotaBlocked();
        throw err;
      }
      markLegacyQuotaBlocked();
    }
  }
  try {
    return await operation(primaryDb, true);
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markProjectQuotaBlocked();
    }
    throw err;
  }
}

export function saveCachedAnalyticsSnapshot(
  patch: Partial<Omit<CachedAnalyticsSnapshot, 'savedAtMs'>>
): void {
  try {
    const prev = getCachedAnalyticsSnapshot() ?? { savedAtMs: 0 };
    const next: CachedAnalyticsSnapshot = {
      ...prev,
      ...patch,
      savedAtMs: Date.now(),
    };
    localStorage.setItem(ANALYTICS_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
}

function sanitizeId(raw: string, maxLength = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLength);
  return cleaned || 'dev_default';
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const nextId = sanitizeId(`dev_${randomPart}`, 64);
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, nextId);
    return nextId;
  } catch {
    return 'dev_ephemeral_session';
  }
}

export function detectPlatform(): ClientPlatform {
  if (typeof navigator === 'undefined') return 'Other';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if (/windows/i.test(ua)) return 'Windows';
  if (/macintosh|mac os x/i.test(ua)) return 'macOS';
  if (/linux/i.test(ua)) return 'Linux';
  return 'Other';
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function sanitizeReleaseId(tag: string): string {
  return sanitizeId(tag.replace(/[^a-zA-Z0-9_-]/g, '_'), 64);
}

function normalizeReleaseTag(tag: string): string {
  const trimmed = tag.trim().slice(0, 32);
  if (RELEASE_TAG_REGEX.test(trimmed)) return trimmed;
  return 'v1.0.27';
}

function generateEventId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return sanitizeId(`evt_${randomPart}`, 64);
}

let heartbeatInFlight: Promise<void> | null = null;

export async function registerDeviceHeartbeat(force = false): Promise<void> {
  if (heartbeatInFlight) {
    return heartbeatInFlight;
  }

  if (isProjectQuotaBlocked()) {
    return;
  }

  const now = Date.now();
  if (!force) {
    try {
      const lastBeat = Number(localStorage.getItem(HEARTBEAT_STORAGE_KEY) || '0');
      if (Number.isFinite(lastBeat) && now - lastBeat < HEARTBEAT_INTERVAL_MS) {
        return;
      }
    } catch {
      // Ignore storage failures
    }
  }

  const deviceId = getOrCreateDeviceId();
  const platform = detectPlatform();
  const todayKey = getTodayDateKey();

  const runHeartbeat = async (): Promise<void> => {
    try {
      await runWithAnalyticsFallback(async (targetDb) => {
        const deviceRef = doc(targetDb, 'devices', deviceId);
        const overviewRef = doc(targetDb, 'analytics', 'overview');
        const dailyRef = doc(targetDb, 'daily_stats', todayKey);

        await runTransaction(targetDb, async (tx) => {
          const [deviceSnap, overviewSnap, dailySnap] = await Promise.all([
            tx.get(deviceRef),
            tx.get(overviewRef),
            tx.get(dailyRef),
          ]);

          const isNewDevice = !deviceSnap.exists();
          const prevActiveDate = isNewDevice
            ? ''
            : String(deviceSnap.data()?.lastActiveDate || '');
          const isNewActiveToday = isNewDevice || prevActiveDate !== todayKey;

          if (isNewDevice) {
            tx.set(deviceRef, {
              deviceId,
              platform,
              downloadCount: 0,
              lastReleaseTag: 'none',
              lastActiveDate: todayKey,
              firstSeenAt: serverTimestamp(),
              lastSeenAt: serverTimestamp(),
            });
          } else {
            tx.update(deviceRef, {
              platform,
              lastActiveDate: todayKey,
              lastSeenAt: serverTimestamp(),
            });
          }

          if (isNewDevice) {
            if (!overviewSnap.exists()) {
              tx.set(overviewRef, {
                totalDownloads: 0,
                uniqueDevices: 1,
                updatedAt: serverTimestamp(),
              });
            } else {
              const prevDownloads = Number(overviewSnap.data()?.totalDownloads ?? 0);
              const prevDevices = Number(overviewSnap.data()?.uniqueDevices ?? 0);
              tx.update(overviewRef, {
                totalDownloads: prevDownloads,
                uniqueDevices: prevDevices + 1,
                updatedAt: serverTimestamp(),
              });
            }
          }

          if (isNewDevice || isNewActiveToday) {
            if (!dailySnap.exists()) {
              tx.set(dailyRef, {
                dateKey: todayKey,
                downloads: 0,
                newDevices: isNewDevice ? 1 : 0,
                activeDevices: 1,
                updatedAt: serverTimestamp(),
              });
            } else {
              const prevDownloads = Number(dailySnap.data()?.downloads ?? 0);
              const prevNew = Number(dailySnap.data()?.newDevices ?? 0);
              const prevActive = Number(dailySnap.data()?.activeDevices ?? 0);
              tx.update(dailyRef, {
                downloads: prevDownloads,
                newDevices: prevNew + (isNewDevice ? 1 : 0),
                activeDevices: prevActive + 1,
                updatedAt: serverTimestamp(),
              });
            }
          }
        });
      });

      try {
        localStorage.setItem(HEARTBEAT_STORAGE_KEY, String(Date.now()));
      } catch {
        // Ignore storage errors
      }
    } catch (error) {
      if (isQuotaExceededError(error)) {
        markProjectQuotaBlocked();
      }
      handleFirestoreError(error, OperationType.WRITE, `devices/${deviceId}`);
    }
  };

  const task = runHeartbeat().finally(() => {
    if (heartbeatInFlight === task) {
      heartbeatInFlight = null;
    }
  });

  heartbeatInFlight = task;
  return task;
}

export async function recordApkDownload(
  rawTag: string,
  source: DownloadSource
): Promise<void> {
  const releaseTag = normalizeReleaseTag(rawTag);
  const releaseId = sanitizeReleaseId(releaseTag);
  const deviceId = getOrCreateDeviceId();
  const eventId = generateEventId();
  const platform = detectPlatform();
  const todayKey = getTodayDateKey();

  try {
    await runWithAnalyticsFallback(async (targetDb) => {
      const overviewRef = doc(targetDb, 'analytics', 'overview');
      const dailyRef = doc(targetDb, 'daily_stats', todayKey);
      const releaseRef = doc(targetDb, 'release_stats', releaseId);
      const deviceRef = doc(targetDb, 'devices', deviceId);
      const eventRef = doc(targetDb, 'download_events', eventId);

      await runTransaction(targetDb, async (tx) => {
        const [overviewSnap, dailySnap, releaseSnap, deviceSnap] =
          await Promise.all([
            tx.get(overviewRef),
            tx.get(dailyRef),
            tx.get(releaseRef),
            tx.get(deviceRef),
          ]);

        const isNewDevice = !deviceSnap.exists();
        const prevActiveDate = isNewDevice
          ? ''
          : String(deviceSnap.data()?.lastActiveDate || '');
        const isNewActiveToday = isNewDevice || prevActiveDate !== todayKey;

        if (!overviewSnap.exists()) {
          tx.set(overviewRef, {
            totalDownloads: 1,
            uniqueDevices: 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          const prevDownloads = Number(overviewSnap.data()?.totalDownloads ?? 0);
          const prevDevices = Number(overviewSnap.data()?.uniqueDevices ?? 0);
          tx.update(overviewRef, {
            totalDownloads: prevDownloads + 1,
            uniqueDevices: prevDevices + (isNewDevice ? 1 : 0),
            updatedAt: serverTimestamp(),
          });
        }

        if (!dailySnap.exists()) {
          tx.set(dailyRef, {
            dateKey: todayKey,
            downloads: 1,
            newDevices: isNewDevice ? 1 : 0,
            activeDevices: 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          const prevDownloads = Number(dailySnap.data()?.downloads ?? 0);
          const prevNew = Number(dailySnap.data()?.newDevices ?? 0);
          const prevActive = Number(dailySnap.data()?.activeDevices ?? 0);
          tx.update(dailyRef, {
            downloads: prevDownloads + 1,
            newDevices: prevNew + (isNewDevice ? 1 : 0),
            activeDevices: prevActive + (isNewActiveToday ? 1 : 0),
            updatedAt: serverTimestamp(),
          });
        }

        if (!releaseSnap.exists()) {
          tx.set(releaseRef, {
            tag: releaseTag,
            downloads: 1,
            lastDownloadedAt: serverTimestamp(),
          });
        } else {
          const prevReleaseDownloads = Number(releaseSnap.data()?.downloads ?? 0);
          tx.update(releaseRef, {
            downloads: prevReleaseDownloads + 1,
            lastDownloadedAt: serverTimestamp(),
          });
        }

        if (isNewDevice) {
          tx.set(deviceRef, {
            deviceId,
            platform,
            downloadCount: 1,
            lastReleaseTag: releaseTag,
            lastActiveDate: todayKey,
            firstSeenAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
          });
        } else {
          const prevDeviceDownloads = Number(
            deviceSnap.data()?.downloadCount ?? 0
          );
          tx.update(deviceRef, {
            platform,
            downloadCount: prevDeviceDownloads + 1,
            lastReleaseTag: releaseTag,
            lastActiveDate: todayKey,
            lastSeenAt: serverTimestamp(),
          });
        }

        tx.set(eventRef, {
          eventId,
          deviceId,
          releaseTag,
          platform,
          source,
          createdAt: serverTimestamp(),
        });
      });
    });

    try {
      localStorage.setItem(HEARTBEAT_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `download_events/${eventId}`);
  }
}

export async function fetchOverviewAndDailyStats(dateKey: string): Promise<{
  overview: AnalyticsOverviewData;
  dailyStats: DailyStatsData;
}> {
  if (isProjectQuotaBlocked()) {
    const cached = getCachedAnalyticsSnapshot();
    if (cached?.overview && cached?.dailyStats) {
      return { overview: cached.overview, dailyStats: cached.dailyStats };
    }
  }
  try {
    return await runWithAnalyticsFallback(async (targetDb, isFallback) => {
      const [overviewSnap, dailySnap] = await Promise.all([
        getDoc(doc(targetDb, 'analytics', 'overview')),
        getDoc(doc(targetDb, 'daily_stats', dateKey)),
      ]);

      const rawOverview: AnalyticsOverviewData = overviewSnap.exists()
        ? {
            totalDownloads: Number(overviewSnap.data()?.totalDownloads ?? 0),
            uniqueDevices: Number(overviewSnap.data()?.uniqueDevices ?? 0),
          }
        : { totalDownloads: 0, uniqueDevices: 0 };

      const overview: AnalyticsOverviewData = isFallback
        ? {
            totalDownloads:
              LEGACY_BASELINE_OVERVIEW.totalDownloads +
              rawOverview.totalDownloads,
            uniqueDevices:
              LEGACY_BASELINE_OVERVIEW.uniqueDevices +
              rawOverview.uniqueDevices,
          }
        : rawOverview;

      const dailyStats: DailyStatsData = dailySnap.exists()
        ? {
            dateKey,
            downloads: Number(dailySnap.data()?.downloads ?? 0),
            newDevices: Number(dailySnap.data()?.newDevices ?? 0),
            activeDevices: Number(dailySnap.data()?.activeDevices ?? 0),
          }
        : { dateKey, downloads: 0, newDevices: 0, activeDevices: 0 };

      return { overview, dailyStats };
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot();
      if (cached?.overview && cached?.dailyStats) {
        return { overview: cached.overview, dailyStats: cached.dailyStats };
      }
    }
    handleFirestoreError(
      error,
      OperationType.GET,
      `analytics/overview,daily_stats/${dateKey}`
    );
  }
}

export function subscribeToAnalyticsOverview(
  onData: (data: AnalyticsOverviewData) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'analytics/overview';
  return onSnapshot(
    doc(analyticsDb, 'analytics', 'overview'),
    (snap) => {
      if (!snap.exists()) {
        onData({ totalDownloads: 0, uniqueDevices: 0 });
        return;
      }
      const d = snap.data();
      onData({
        totalDownloads: Number(d.totalDownloads ?? 0),
        uniqueDevices: Number(d.uniqueDevices ?? 0),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          return;
        }
        throw wrapped;
      }
    }
  );
}

export function subscribeToDailyStats(
  dateKey: string,
  onData: (data: DailyStatsData) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `daily_stats/${dateKey}`;
  return onSnapshot(
    doc(analyticsDb, 'daily_stats', dateKey),
    (snap) => {
      if (!snap.exists()) {
        onData({ dateKey, downloads: 0, newDevices: 0, activeDevices: 0 });
        return;
      }
      const d = snap.data();
      onData({
        dateKey,
        downloads: Number(d.downloads ?? 0),
        newDevices: Number(d.newDevices ?? 0),
        activeDevices: Number(d.activeDevices ?? 0),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          return;
        }
        throw wrapped;
      }
    }
  );
}

export async function fetchActivityCounts(): Promise<ActivityCountsData> {
  if (isProjectQuotaBlocked()) {
    return getCachedAnalyticsSnapshot()?.activity ?? { activeNow: 0, active24h: 0 };
  }
  const path = 'devices';
  const now = Date.now();
  const fiveMinutesAgo = Timestamp.fromMillis(now - 5 * 60 * 1000);
  const twentyFourHoursAgo = Timestamp.fromMillis(now - 24 * 60 * 60 * 1000);

  try {
    return await runWithAnalyticsFallback(async (targetDb) => {
      const devicesCol = collection(targetDb, path);
      const [nowSnap, daySnap] = await Promise.all([
        getCountFromServer(
          query(devicesCol, where('lastSeenAt', '>=', fiveMinutesAgo))
        ),
        getCountFromServer(
          query(devicesCol, where('lastSeenAt', '>=', twentyFourHoursAgo))
        ),
      ]);

      return {
        activeNow: nowSnap.data().count,
        active24h: daySnap.data().count,
      };
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.activity;
      if (cached) return cached;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchReleaseStatsMap(): Promise<Record<string, number>> {
  if (isProjectQuotaBlocked()) {
    return getCachedAnalyticsSnapshot()?.releaseStatsMap ?? {};
  }
  const path = 'release_stats';
  try {
    return await runWithAnalyticsFallback(async (targetDb) => {
      const snap = await getDocs(query(collection(targetDb, path), limit(20)));
      const map: Record<string, number> = {};
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.tag === 'string') {
          map[data.tag] = Number(data.downloads ?? 0);
        }
      });
      return map;
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.releaseStatsMap;
      if (cached) return cached;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentDownloadEvents(): Promise<
  DownloadEventRecord[]
> {
  if (isProjectQuotaBlocked()) {
    return getCachedAnalyticsSnapshot()?.recentEvents ?? [];
  }
  const path = 'download_events';
  try {
    return await runWithAnalyticsFallback(async (targetDb) => {
      const q = query(
        collection(targetDb, path),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt as Timestamp | undefined;
        return {
          eventId: String(d.eventId ?? docSnap.id),
          deviceId: String(d.deviceId ?? ''),
          releaseTag: String(d.releaseTag ?? ''),
          platform: (d.platform as ClientPlatform) || 'Other',
          source: (d.source as DownloadSource) || 'hero',
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.recentEvents;
      if (cached) return cached;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
