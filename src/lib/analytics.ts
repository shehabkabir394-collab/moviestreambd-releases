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
  type Unsubscribe,
} from 'firebase/firestore';
import {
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
const HEARTBEAT_DATE_STORAGE_KEY = 'msbd_last_heartbeat_date';
const ANALYTICS_CACHE_STORAGE_KEY = 'msbd_analytics_snapshot_v2';
const HEARTBEAT_INTERVAL_MS = 24 * 60 * 60 * 1000;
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

const PROJECT_QUOTA_COOLDOWN_KEY = 'msbd_project_quota_until';
const PROJECT_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;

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

export function clearProjectQuotaBlocked(): void {
  try {
    localStorage.removeItem(PROJECT_QUOTA_COOLDOWN_KEY);
  } catch {
    // Ignore storage failures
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
      source: 'primary',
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
  return 'v1.0.34';
}

function generateEventId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return sanitizeId(`evt_${randomPart}`, 64);
}

const VALID_PLATFORMS: readonly ClientPlatform[] = [
  'Android',
  'iOS',
  'Windows',
  'macOS',
  'Linux',
  'Other',
];

const VALID_DOWNLOAD_SOURCES: readonly DownloadSource[] = [
  'hero',
  'navbar',
  'release_details',
];

function toNonNegativeInt(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.trunc(n);
}

function normalizePlatform(platform: ClientPlatform): ClientPlatform {
  return VALID_PLATFORMS.includes(platform) ? platform : 'Other';
}

function normalizeDownloadSource(source: DownloadSource): DownloadSource {
  return VALID_DOWNLOAD_SOURCES.includes(source) ? source : 'hero';
}

function isTransientTransactionError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : String(error ?? '');
  return /aborted|failed-precondition|permission-denied|insufficient permissions|too much contention/i.test(
    `${code} ${msg}`
  );
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

let analyticsWriteQueue: Promise<void> = Promise.resolve();

function enqueueAnalyticsWrite<T>(operation: () => Promise<T>): Promise<T> {
  const next = analyticsWriteQueue.then(operation, operation);
  analyticsWriteQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

let heartbeatInFlight: Promise<void> | null = null;

export async function registerDeviceHeartbeat(force = false): Promise<void> {
  if (heartbeatInFlight) {
    return heartbeatInFlight;
  }

  if (isProjectQuotaBlocked()) {
    return;
  }

  const todayKey = getTodayDateKey();
  const now = Date.now();
  if (!force) {
    try {
      const lastDate = localStorage.getItem(HEARTBEAT_DATE_STORAGE_KEY);
      if (lastDate === todayKey) {
        return;
      }
      const lastBeat = Number(localStorage.getItem(HEARTBEAT_STORAGE_KEY) || '0');
      if (Number.isFinite(lastBeat) && now - lastBeat < HEARTBEAT_INTERVAL_MS) {
        return;
      }
    } catch {
      // Ignore storage failures
    }
  }

  const deviceId = getOrCreateDeviceId();
  const platform = normalizePlatform(detectPlatform());

  const runHeartbeat = async (): Promise<void> => {
    try {
      const deviceRef = doc(primaryDb, 'devices', deviceId);
      const overviewRef = doc(primaryDb, 'analytics', 'overview');
      const dailyRef = doc(primaryDb, 'daily_stats', todayKey);

      await runTransaction(primaryDb, async (tx) => {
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
            const prevDownloads = toNonNegativeInt(
              overviewSnap.data()?.totalDownloads
            );
            const prevDevices = toNonNegativeInt(
              overviewSnap.data()?.uniqueDevices
            );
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
            const prevDownloads = toNonNegativeInt(
              dailySnap.data()?.downloads
            );
            const prevNew = toNonNegativeInt(dailySnap.data()?.newDevices);
            const prevActive = toNonNegativeInt(
              dailySnap.data()?.activeDevices
            );
            tx.update(dailyRef, {
              downloads: prevDownloads,
              newDevices: prevNew + (isNewDevice ? 1 : 0),
              activeDevices: prevActive + 1,
              updatedAt: serverTimestamp(),
            });
          }
        }
      });

      clearProjectQuotaBlocked();
      try {
        localStorage.setItem(HEARTBEAT_STORAGE_KEY, String(Date.now()));
        localStorage.setItem(HEARTBEAT_DATE_STORAGE_KEY, todayKey);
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

  const task = enqueueAnalyticsWrite(runHeartbeat).finally(() => {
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
  if (isProjectQuotaBlocked()) {
    return;
  }

  const releaseTag = normalizeReleaseTag(rawTag);
  const releaseId = sanitizeReleaseId(releaseTag);
  const deviceId = getOrCreateDeviceId();
  const eventId = generateEventId();
  const platform = normalizePlatform(detectPlatform());
  const safeSource = normalizeDownloadSource(source);
  const todayKey = getTodayDateKey();

  const runDownloadTransaction = async (): Promise<void> => {
    const overviewRef = doc(primaryDb, 'analytics', 'overview');
    const dailyRef = doc(primaryDb, 'daily_stats', todayKey);
    const releaseRef = doc(primaryDb, 'release_stats', releaseId);
    const deviceRef = doc(primaryDb, 'devices', deviceId);
    const eventRef = doc(primaryDb, 'download_events', eventId);

    await runTransaction(primaryDb, async (tx) => {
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
        const prevDownloads = toNonNegativeInt(
          overviewSnap.data()?.totalDownloads
        );
        const prevDevices = toNonNegativeInt(
          overviewSnap.data()?.uniqueDevices
        );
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
        const prevDownloads = toNonNegativeInt(dailySnap.data()?.downloads);
        const prevNew = toNonNegativeInt(dailySnap.data()?.newDevices);
        const prevActive = toNonNegativeInt(dailySnap.data()?.activeDevices);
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
        const prevReleaseDownloads = toNonNegativeInt(
          releaseSnap.data()?.downloads
        );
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
        const prevDeviceDownloads = toNonNegativeInt(
          deviceSnap.data()?.downloadCount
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
        source: safeSource,
        createdAt: serverTimestamp(),
      });
    });
  };

  return enqueueAnalyticsWrite(async () => {
    const maxAttempts = 2;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await runDownloadTransaction();
        clearProjectQuotaBlocked();
        try {
          localStorage.setItem(HEARTBEAT_STORAGE_KEY, String(Date.now()));
          localStorage.setItem(HEARTBEAT_DATE_STORAGE_KEY, todayKey);
        } catch {
          // Ignore storage errors
        }
        return;
      } catch (error) {
        lastError = error;
        if (isQuotaExceededError(error)) {
          markProjectQuotaBlocked();
          break;
        }
        if (attempt < maxAttempts && isTransientTransactionError(error)) {
          await waitMs(250 + Math.floor(Math.random() * 200));
          continue;
        }
        break;
      }
    }

    handleFirestoreError(
      lastError,
      OperationType.WRITE,
      `download_events/${eventId}`
    );
  });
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
    const [overviewSnap, dailySnap] = await Promise.all([
      getDoc(doc(primaryDb, 'analytics', 'overview')),
      getDoc(doc(primaryDb, 'daily_stats', dateKey)),
    ]);

    const overview: AnalyticsOverviewData = overviewSnap.exists()
      ? {
          totalDownloads: Number(overviewSnap.data()?.totalDownloads ?? 0),
          uniqueDevices: Number(overviewSnap.data()?.uniqueDevices ?? 0),
        }
      : { totalDownloads: 0, uniqueDevices: 0 };

    const dailyStats: DailyStatsData = dailySnap.exists()
      ? {
          dateKey,
          downloads: Number(dailySnap.data()?.downloads ?? 0),
          newDevices: Number(dailySnap.data()?.newDevices ?? 0),
          activeDevices: Number(dailySnap.data()?.activeDevices ?? 0),
        }
      : { dateKey, downloads: 0, newDevices: 0, activeDevices: 0 };

    clearProjectQuotaBlocked();
    saveCachedAnalyticsSnapshot({ overview, dailyStats });
    return { overview, dailyStats };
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
    doc(primaryDb, 'analytics', 'overview'),
    (snap) => {
      if (!snap.exists()) {
        onData({ totalDownloads: 0, uniqueDevices: 0 });
        return;
      }
      const d = snap.data();
      const next = {
        totalDownloads: Number(d.totalDownloads ?? 0),
        uniqueDevices: Number(d.uniqueDevices ?? 0),
      };
      clearProjectQuotaBlocked();
      saveCachedAnalyticsSnapshot({ overview: next });
      onData(next);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        markProjectQuotaBlocked();
      }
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
    doc(primaryDb, 'daily_stats', dateKey),
    (snap) => {
      if (!snap.exists()) {
        onData({ dateKey, downloads: 0, newDevices: 0, activeDevices: 0 });
        return;
      }
      const d = snap.data();
      const next = {
        dateKey,
        downloads: Number(d.downloads ?? 0),
        newDevices: Number(d.newDevices ?? 0),
        activeDevices: Number(d.activeDevices ?? 0),
      };
      clearProjectQuotaBlocked();
      saveCachedAnalyticsSnapshot({ dailyStats: next });
      onData(next);
    },
    (error) => {
      if (isQuotaExceededError(error)) {
        markProjectQuotaBlocked();
      }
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

export async function fetchActivityCounts(
  force = false
): Promise<ActivityCountsData> {
  const cached = getCachedAnalyticsSnapshot();
  if (
    !force &&
    cached?.activity &&
    Date.now() - cached.savedAtMs < ANALYTICS_CACHE_TTL_MS
  ) {
    return cached.activity;
  }
  if (isProjectQuotaBlocked()) {
    return cached?.activity ?? { activeNow: 0, active24h: 0 };
  }
  const path = 'devices';
  const now = Date.now();
  const fiveMinutesAgo = Timestamp.fromMillis(now - 5 * 60 * 1000);
  const twentyFourHoursAgo = Timestamp.fromMillis(now - 24 * 60 * 60 * 1000);

  try {
    const devicesCol = collection(primaryDb, path);
    const [nowSnap, daySnap] = await Promise.all([
      getCountFromServer(
        query(devicesCol, where('lastSeenAt', '>=', fiveMinutesAgo))
      ),
      getCountFromServer(
        query(devicesCol, where('lastSeenAt', '>=', twentyFourHoursAgo))
      ),
    ]);

    const activity = {
      activeNow: nowSnap.data().count,
      active24h: daySnap.data().count,
    };
    clearProjectQuotaBlocked();
    saveCachedAnalyticsSnapshot({ activity });
    return activity;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      if (cached?.activity) return cached.activity;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchReleaseStatsMap(
  force = false
): Promise<Record<string, number>> {
  const cached = getCachedAnalyticsSnapshot();
  if (
    !force &&
    cached?.releaseStatsMap &&
    Date.now() - cached.savedAtMs < ANALYTICS_CACHE_TTL_MS
  ) {
    return cached.releaseStatsMap;
  }
  if (isProjectQuotaBlocked()) {
    return cached?.releaseStatsMap ?? {};
  }
  const path = 'release_stats';
  try {
    const snap = await getDocs(query(collection(primaryDb, path), limit(20)));
    const map: Record<string, number> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.tag === 'string') {
        map[data.tag] = Number(data.downloads ?? 0);
      }
    });
    clearProjectQuotaBlocked();
    saveCachedAnalyticsSnapshot({ releaseStatsMap: map });
    return map;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      if (cached?.releaseStatsMap) return cached.releaseStatsMap;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentDownloadEvents(
  force = false
): Promise<DownloadEventRecord[]> {
  const cached = getCachedAnalyticsSnapshot();
  if (
    !force &&
    cached?.recentEvents &&
    Date.now() - cached.savedAtMs < ANALYTICS_CACHE_TTL_MS
  ) {
    return cached.recentEvents;
  }
  if (isProjectQuotaBlocked()) {
    return cached?.recentEvents ?? [];
  }
  const path = 'download_events';
  try {
    const q = query(
      collection(primaryDb, path),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((docSnap) => {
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
    clearProjectQuotaBlocked();
    saveCachedAnalyticsSnapshot({ recentEvents: items });
    return items;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      if (cached?.recentEvents) return cached.recentEvents;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
