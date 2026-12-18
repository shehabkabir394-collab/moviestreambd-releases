import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  type Firestore,
} from 'firebase/firestore';
import {
  analyticsDb,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  getCachedAnalyticsSnapshot,
  isProjectQuotaBlocked,
  isQuotaExceededError,
  markProjectQuotaBlocked,
  sanitizeReleaseId,
  saveCachedAnalyticsSnapshot,
  type AnalyticsOverviewData,
  type ClientPlatform,
  type DailyStatsData,
  type DownloadEventRecord,
  type DownloadSource,
} from './analytics';
import {
  APP_VERSION_PATTERN,
  fetchLegacyReviews,
  type AppReviewRecord,
} from './reviews';
import type { AppEdition } from '../data/releases';

export const OWNER_ADMIN_EMAILS = [
  'shehabkhan267@gmail.com',
  'shehabkabir394@gmail.com',
  'islamshehab845@gmail.com',
] as const;

export const CLIENT_PLATFORMS: ClientPlatform[] = [
  'Android',
  'iOS',
  'Windows',
  'macOS',
  'Linux',
  'Other',
];

export type BannerTone = 'info' | 'warning' | 'crimson';

export interface PortalConfigData {
  bannerEnabled: boolean;
  bannerText: string;
  bannerTone: BannerTone;
  defaultEdition: AppEdition;
  downloadsPaused: boolean;
  tvApkOverrideUrl: string;
  updatedAtMs: number;
  updatedBy: string;
}

export const DEFAULT_PORTAL_CONFIG: PortalConfigData = {
  bannerEnabled: false,
  bannerText: '',
  bannerTone: 'info',
  defaultEdition: 'mobile',
  downloadsPaused: false,
  tvApkOverrideUrl: '',
  updatedAtMs: 0,
  updatedBy: '',
};

const PORTAL_CONFIG_CACHE_KEY = 'msbd_portal_config_v1';

export interface DeviceSessionRecord {
  deviceId: string;
  platform: ClientPlatform;
  downloadCount: number;
  lastReleaseTag: string;
  lastActiveDate: string;
  firstSeenAtMs: number;
  lastSeenAtMs: number;
}

export interface PlatformBreakdownItem {
  platform: ClientPlatform;
  count: number;
}

export interface AdminCheckResult {
  isAdmin: boolean;
  source?: 'owner-email';
  reason?: string;
}

const DATE_KEY_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export async function signInAdminWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export function isOwnerAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) {
    return false;
  }
  const email = user.email.toLowerCase();
  return OWNER_ADMIN_EMAILS.some((allowed) => allowed.toLowerCase() === email);
}

export async function checkIsUserAdmin(
  user: User | null
): Promise<AdminCheckResult> {
  if (!user) {
    return { isAdmin: false, reason: 'Not signed in.' };
  }
  if (!user.emailVerified) {
    return {
      isAdmin: false,
      reason: 'Google account email must be verified for owner access.',
    };
  }
  if (isOwnerAdminUser(user)) {
    return { isAdmin: true, source: 'owner-email' };
  }
  return {
    isAdmin: false,
    reason: 'Access denied. Only the portal owner can enter the admin panel.',
  };
}

function resolveAnalyticsTarget(source: 'primary' | 'legacy'): Firestore {
  return source === 'legacy' ? analyticsDb : db;
}

const PLATFORM_CACHE_KEY = 'msbd_platform_breakdown_v1';
const PLATFORM_CACHE_TTL_MS = 30 * 60 * 1000;

export async function fetchOverviewForAdmin(
  source: 'primary' | 'legacy' = 'primary'
): Promise<AnalyticsOverviewData> {
  if (isProjectQuotaBlocked()) {
    const cached = getCachedAnalyticsSnapshot()?.overview;
    if (cached) return cached;
  }
  const targetDb = resolveAnalyticsTarget(source);
  const path = 'analytics/overview';
  try {
    const snap = await getDoc(doc(targetDb, 'analytics', 'overview'));
    if (!snap.exists()) {
      return { totalDownloads: 0, uniqueDevices: 0 };
    }
    const d = snap.data();
    const overview = {
      totalDownloads: Number(d?.totalDownloads ?? 0),
      uniqueDevices: Number(d?.uniqueDevices ?? 0),
    };
    saveCachedAnalyticsSnapshot({ overview, source });
    return overview;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.overview;
      if (cached) return cached;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function getRecentUtcDateKeys(daysCount: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = daysCount - 1; i >= 0; i -= 1) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)
    );
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

export async function fetchDailyStatsHistory(
  daysCount = 14,
  source: 'primary' | 'legacy' = 'primary'
): Promise<DailyStatsData[]> {
  const path = 'daily_stats';
  const clamped = Math.min(30, Math.max(1, Math.round(daysCount)));
  if (isProjectQuotaBlocked()) {
    const cached = getCachedAnalyticsSnapshot()?.dailyHistory;
    if (cached) return cached;
  }
  const targetDb = resolveAnalyticsTarget(source);

  try {
    const q = query(
      collection(targetDb, path),
      orderBy('dateKey', 'desc'),
      limit(clamped)
    );
    const snap = await getDocs(q);
    const items = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          dateKey: String(d.dateKey ?? docSnap.id),
          downloads: Number(d.downloads ?? 0),
          newDevices: Number(d.newDevices ?? 0),
          activeDevices: Number(d.activeDevices ?? 0),
        };
      })
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    if (items.length > 0) {
      saveCachedAnalyticsSnapshot({ dailyHistory: items, source });
      return items;
    }
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.dailyHistory;
      if (cached) return cached;
      handleFirestoreError(error, OperationType.LIST, path);
    }
    if (source !== 'legacy') {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  if (source === 'legacy') {
    const keys = getRecentUtcDateKeys(clamped);
    const settled = await Promise.allSettled(
      keys.map(async (dateKey) => {
        const snap = await getDoc(doc(analyticsDb, path, dateKey));
        if (!snap.exists()) return null;
        const d = snap.data();
        return {
          dateKey: String(d.dateKey ?? dateKey),
          downloads: Number(d.downloads ?? 0),
          newDevices: Number(d.newDevices ?? 0),
          activeDevices: Number(d.activeDevices ?? 0),
        } satisfies DailyStatsData;
      })
    );
    const items: DailyStatsData[] = [];
    let quotaHit = false;
    for (const res of settled) {
      if (res.status === 'fulfilled' && res.value) {
        items.push(res.value);
      } else if (res.status === 'rejected' && isQuotaExceededError(res.reason)) {
        quotaHit = true;
      }
    }
    if (quotaHit && items.length === 0) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.dailyHistory;
      if (cached) return cached;
    }
    const sorted = items.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    if (sorted.length > 0) {
      saveCachedAnalyticsSnapshot({ dailyHistory: sorted, source });
    }
    return sorted;
  }

  return [];
}

function readStalePlatformBreakdown(): PlatformBreakdownItem[] | null {
  try {
    const raw = localStorage.getItem(PLATFORM_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { items?: PlatformBreakdownItem[] };
    return Array.isArray(parsed.items) ? parsed.items : null;
  } catch {
    return null;
  }
}

export async function fetchPlatformBreakdown(
  source: 'primary' | 'legacy' = 'primary',
  force = false
): Promise<PlatformBreakdownItem[]> {
  if (!force) {
    try {
      const raw = localStorage.getItem(PLATFORM_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          source?: string;
          savedAtMs?: number;
          items?: PlatformBreakdownItem[];
        };
        if (
          parsed.source === source &&
          Array.isArray(parsed.items) &&
          parsed.savedAtMs &&
          Date.now() - parsed.savedAtMs < PLATFORM_CACHE_TTL_MS
        ) {
          return parsed.items;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  if (isProjectQuotaBlocked()) {
    const stale = readStalePlatformBreakdown();
    if (stale) return stale;
  }

  const targetDb = resolveAnalyticsTarget(source);
  const path = 'devices';
  try {
    const devicesCol = collection(targetDb, path);
    const results = await Promise.all(
      CLIENT_PLATFORMS.map(async (platform) => {
        const countSnap = await getCountFromServer(
          query(devicesCol, where('platform', '==', platform))
        );
        return {
          platform,
          count: countSnap.data().count,
        };
      })
    );
    const sorted = results.sort((a, b) => b.count - a.count);
    try {
      localStorage.setItem(
        PLATFORM_CACHE_KEY,
        JSON.stringify({ source, savedAtMs: Date.now(), items: sorted })
      );
    } catch {
      // Ignore storage errors
    }
    return sorted;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const stale = readStalePlatformBreakdown();
      if (stale) return stale;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentDevices(
  maxCount = 40,
  source: 'primary' | 'legacy' = 'primary'
): Promise<DeviceSessionRecord[]> {
  const targetDb = resolveAnalyticsTarget(source);
  const path = 'devices';
  const clamped = Math.min(100, Math.max(1, Math.round(maxCount)));
  try {
    const q = query(
      collection(targetDb, path),
      orderBy('lastSeenAt', 'desc'),
      limit(clamped)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const firstTs = d.firstSeenAt as Timestamp | undefined;
      const lastTs = d.lastSeenAt as Timestamp | undefined;
      return {
        deviceId: String(d.deviceId ?? docSnap.id),
        platform: (d.platform as ClientPlatform) || 'Other',
        downloadCount: Number(d.downloadCount ?? 0),
        lastReleaseTag: String(d.lastReleaseTag ?? 'none'),
        lastActiveDate: String(d.lastActiveDate ?? ''),
        firstSeenAtMs:
          firstTs && typeof firstTs.toMillis === 'function'
            ? firstTs.toMillis()
            : 0,
        lastSeenAtMs:
          lastTs && typeof lastTs.toMillis === 'function'
            ? lastTs.toMillis()
            : 0,
      };
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminDownloadEvents(
  maxCount = 20,
  source: 'primary' | 'legacy' = 'primary'
): Promise<DownloadEventRecord[]> {
  if (isProjectQuotaBlocked()) {
    const cached = getCachedAnalyticsSnapshot()?.recentEvents;
    if (cached) return cached;
  }
  const targetDb = resolveAnalyticsTarget(source);
  const path = 'download_events';
  const effectiveLimit = Math.min(20, Math.max(1, Math.round(maxCount)));
  try {
    const q = query(
      collection(targetDb, path),
      orderBy('createdAt', 'desc'),
      limit(effectiveLimit)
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
        createdAtMs:
          ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
      };
    });
    saveCachedAnalyticsSnapshot({ recentEvents: items, source });
    return items;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.recentEvents;
      if (cached) return cached;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchReleaseStatsForAdmin(
  source: 'primary' | 'legacy' = 'primary'
): Promise<Record<string, number>> {
  if (isProjectQuotaBlocked()) {
    const cached = getCachedAnalyticsSnapshot()?.releaseStatsMap;
    if (cached) return cached;
  }
  const targetDb = resolveAnalyticsTarget(source);
  const path = 'release_stats';
  try {
    const snap = await getDocs(query(collection(targetDb, path), limit(20)));
    const map: Record<string, number> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.tag === 'string') {
        map[data.tag] = Number(data.downloads ?? 0);
      }
    });
    saveCachedAnalyticsSnapshot({ releaseStatsMap: map, source });
    return map;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const cached = getCachedAnalyticsSnapshot()?.releaseStatsMap;
      if (cached) return cached;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAnalyticsOverview(
  totalDownloads: number,
  uniqueDevices: number
): Promise<void> {
  const safeDownloads = Math.max(0, Math.round(Number(totalDownloads)));
  const safeDevices = Math.max(0, Math.round(Number(uniqueDevices)));
  if (!Number.isFinite(safeDownloads) || !Number.isFinite(safeDevices)) {
    throw new Error('Counters must be valid non-negative integers.');
  }

  const path = 'analytics/overview';
  try {
    await setDoc(doc(db, 'analytics', 'overview'), {
      totalDownloads: safeDownloads,
      uniqueDevices: safeDevices,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDailyStatsEntry(
  dateKey: string,
  downloads: number,
  newDevices: number,
  activeDevices: number
): Promise<void> {
  const cleanDate = dateKey.trim();
  if (!DATE_KEY_REGEX.test(cleanDate)) {
    throw new Error('Date key must use YYYY-MM-DD format.');
  }
  const safeDownloads = Math.max(0, Math.round(Number(downloads)));
  const safeNew = Math.max(0, Math.round(Number(newDevices)));
  const safeActive = Math.max(0, Math.round(Number(activeDevices)));

  const path = `daily_stats/${cleanDate}`;
  try {
    await setDoc(doc(db, 'daily_stats', cleanDate), {
      dateKey: cleanDate,
      downloads: safeDownloads,
      newDevices: safeNew,
      activeDevices: safeActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateReleaseStatCount(
  rawTag: string,
  downloads: number
): Promise<void> {
  const tag = rawTag.trim().slice(0, 32);
  if (!APP_VERSION_PATTERN.test(tag)) {
    throw new Error('Release tag must follow semantic format (e.g. v1.0.30).');
  }
  const releaseId = sanitizeReleaseId(tag);
  const safeDownloads = Math.max(0, Math.round(Number(downloads)));
  const path = `release_stats/${releaseId}`;

  try {
    await setDoc(doc(db, 'release_stats', releaseId), {
      tag,
      downloads: safeDownloads,
      lastDownloadedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function fetchPrimaryAdminReviews(
  maxCount = 30
): Promise<AppReviewRecord[]> {
  const path = 'app_reviews';
  const clamped = Math.min(30, Math.max(1, Math.round(maxCount)));
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(clamped)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const ts = d.createdAt as Timestamp | undefined;
      return {
        reviewId: String(d.reviewId ?? docSnap.id),
        deviceId: String(d.deviceId ?? ''),
        reviewerName: String(d.reviewerName ?? 'Anonymous'),
        rating: Math.min(5, Math.max(1, Number(d.rating ?? 5))),
        comment: String(d.comment ?? ''),
        appVersion: String(d.appVersion ?? 'v1.0.27'),
        platform: (d.platform as ClientPlatform) || 'Other',
        helpfulCount: Math.max(0, Number(d.helpfulCount ?? 0)),
        createdAtMs:
          ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        sourceDb: 'primary',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminReviews(
  maxCount = 30
): Promise<AppReviewRecord[]> {
  const clamped = Math.min(30, Math.max(1, Math.round(maxCount)));
  const [primaryRes, legacyRes] = await Promise.allSettled([
    fetchPrimaryAdminReviews(clamped),
    fetchLegacyReviews(true),
  ]);
  const primary = primaryRes.status === 'fulfilled' ? primaryRes.value : [];
  const legacy = legacyRes.status === 'fulfilled' ? legacyRes.value : [];
  if (primaryRes.status === 'rejected' && legacy.length === 0) {
    throw primaryRes.reason;
  }
  const byId = new Map<string, AppReviewRecord>();
  for (const r of legacy) {
    byId.set(r.reviewId, { ...r, sourceDb: 'legacy' });
  }
  for (const r of primary) {
    byId.set(r.reviewId, { ...r, sourceDb: 'primary' });
  }
  return Array.from(byId.values())
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, clamped);
}

export async function deleteReviewWithSummaryUpdate(
  review: AppReviewRecord
): Promise<void> {
  const reviewRef = doc(db, 'app_reviews', review.reviewId);
  const summaryRef = doc(db, 'review_stats', 'summary');
  const path = `app_reviews/${review.reviewId}`;

  try {
    await runTransaction(db, async (tx) => {
      const [reviewSnap, summarySnap] = await Promise.all([
        tx.get(reviewRef),
        tx.get(summaryRef),
      ]);

      if (!reviewSnap.exists()) return;

      const actualRating = Math.min(
        5,
        Math.max(1, Math.round(Number(reviewSnap.data()?.rating ?? review.rating)))
      );

      tx.delete(reviewRef);

      if (summarySnap.exists()) {
        const d = summarySnap.data();
        const star1 = Math.max(
          0,
          Number(d?.star1 ?? 0) - (actualRating === 1 ? 1 : 0)
        );
        const star2 = Math.max(
          0,
          Number(d?.star2 ?? 0) - (actualRating === 2 ? 1 : 0)
        );
        const star3 = Math.max(
          0,
          Number(d?.star3 ?? 0) - (actualRating === 3 ? 1 : 0)
        );
        const star4 = Math.max(
          0,
          Number(d?.star4 ?? 0) - (actualRating === 4 ? 1 : 0)
        );
        const star5 = Math.max(
          0,
          Number(d?.star5 ?? 0) - (actualRating === 5 ? 1 : 0)
        );

        tx.update(summaryRef, {
          totalReviews: star1 + star2 + star3 + star4 + star5,
          ratingSum: star1 + star2 * 2 + star3 * 3 + star4 * 4 + star5 * 5,
          star1,
          star2,
          star3,
          star4,
          star5,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recalculateReviewSummary(): Promise<void> {
  const path = 'review_stats/summary';
  try {
    const reviews = await fetchPrimaryAdminReviews(30);
    let star1 = 0;
    let star2 = 0;
    let star3 = 0;
    let star4 = 0;
    let star5 = 0;

    for (const r of reviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      if (clamped === 1) star1 += 1;
      else if (clamped === 2) star2 += 1;
      else if (clamped === 3) star3 += 1;
      else if (clamped === 4) star4 += 1;
      else star5 += 1;
    }

    await setDoc(doc(db, 'review_stats', 'summary'), {
      totalReviews: star1 + star2 + star3 + star4 + star5,
      ratingSum: star1 + star2 * 2 + star3 * 3 + star4 * 4 + star5 * 5,
      star1,
      star2,
      star3,
      star4,
      star5,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function normalizePortalConfig(
  data: Partial<PortalConfigData> | undefined
): PortalConfigData {
  if (!data) return DEFAULT_PORTAL_CONFIG;
  const tone = data.bannerTone;
  const edition = data.defaultEdition;
  return {
    bannerEnabled: Boolean(data.bannerEnabled),
    bannerText: typeof data.bannerText === 'string' ? data.bannerText : '',
    bannerTone:
      tone === 'warning' || tone === 'crimson' || tone === 'info'
        ? tone
        : 'info',
    defaultEdition: edition === 'tv' || edition === 'mobile' ? edition : 'mobile',
    downloadsPaused: Boolean(data.downloadsPaused),
    tvApkOverrideUrl:
      typeof data.tvApkOverrideUrl === 'string' ? data.tvApkOverrideUrl : '',
    updatedAtMs: Number(data.updatedAtMs ?? 0),
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : '',
  };
}

const PORTAL_CONFIG_CACHE_TTL_MS = 30 * 60 * 1000;

function writeCachedPortalConfig(config: PortalConfigData): void {
  try {
    localStorage.setItem(
      PORTAL_CONFIG_CACHE_KEY,
      JSON.stringify({ ...config, _cachedAtMs: Date.now() })
    );
  } catch {
    // Ignore storage failures
  }
}

function getCachedPortalConfigMeta(): {
  config: PortalConfigData;
  isFresh: boolean;
} {
  try {
    const raw = localStorage.getItem(PORTAL_CONFIG_CACHE_KEY);
    if (!raw) return { config: DEFAULT_PORTAL_CONFIG, isFresh: false };
    const parsed = JSON.parse(raw) as Partial<PortalConfigData> & {
      _cachedAtMs?: number;
    };
    const isFresh =
      typeof parsed._cachedAtMs === 'number' &&
      Date.now() - parsed._cachedAtMs < PORTAL_CONFIG_CACHE_TTL_MS;
    return { config: normalizePortalConfig(parsed), isFresh };
  } catch {
    return { config: DEFAULT_PORTAL_CONFIG, isFresh: false };
  }
}

export function getCachedPortalConfig(): PortalConfigData {
  return getCachedPortalConfigMeta().config;
}

export async function fetchPortalConfig(): Promise<PortalConfigData> {
  let apiConfig: PortalConfigData | null = null;
  try {
    const res = await fetch('./api/portal-config', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as {
          ok?: boolean;
          config?: Partial<PortalConfigData>;
        };
        if (json?.ok && json.config) {
          apiConfig = normalizePortalConfig(json.config);
          if (apiConfig.updatedAtMs > 0) {
            writeCachedPortalConfig(apiConfig);
            return apiConfig;
          }
        }
      }
    }
  } catch {
    // Fall back to Firestore or cached config
  }

  const cachedMeta = getCachedPortalConfigMeta();
  if (cachedMeta.isFresh && cachedMeta.config.updatedAtMs > 0) {
    return cachedMeta.config;
  }

  if (!isProjectQuotaBlocked()) {
    try {
      const snap = await getDoc(doc(db, 'portal_config', 'settings'));
      if (snap.exists()) {
        const d = snap.data();
        const ts = d.updatedAt as Timestamp | undefined;
        const fromDb = normalizePortalConfig({
          bannerEnabled: Boolean(d.bannerEnabled),
          bannerText: typeof d.bannerText === 'string' ? d.bannerText : '',
          bannerTone: d.bannerTone as BannerTone,
          defaultEdition: d.defaultEdition as AppEdition,
          downloadsPaused: Boolean(d.downloadsPaused),
          tvApkOverrideUrl:
            typeof d.tvApkOverrideUrl === 'string' ? d.tvApkOverrideUrl : '',
          updatedAtMs:
            ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : '',
        });
        writeCachedPortalConfig(fromDb);
        return fromDb;
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        markProjectQuotaBlocked();
      }
    }
  }

  if (cachedMeta.config.updatedAtMs > 0) {
    return cachedMeta.config;
  }
  return apiConfig ?? cachedMeta.config;
}

async function savePortalConfigToFirestore(
  user: User,
  payload: {
    bannerEnabled: boolean;
    bannerText: string;
    bannerTone: BannerTone;
    defaultEdition: AppEdition;
    downloadsPaused: boolean;
    tvApkOverrideUrl: string;
  }
): Promise<PortalConfigData> {
  const path = 'portal_config/settings';
  try {
    await setDoc(doc(db, 'portal_config', 'settings'), {
      ...payload,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    return normalizePortalConfig({
      ...payload,
      updatedAtMs: Date.now(),
      updatedBy: user.uid,
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePortalConfig(input: {
  bannerEnabled: boolean;
  bannerText: string;
  bannerTone: BannerTone;
  defaultEdition: AppEdition;
  downloadsPaused: boolean;
  tvApkOverrideUrl: string;
}): Promise<PortalConfigData> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in as an admin to save portal config.');
  }

  const cleanBannerText = input.bannerText.trim().slice(0, 240);
  const cleanTvOverride = input.tvApkOverrideUrl.trim().slice(0, 500);
  if (cleanTvOverride && !/^https:\/\/.+/i.test(cleanTvOverride)) {
    throw new Error('TV APK override URL must start with https://');
  }

  const requestBody = {
    bannerEnabled: Boolean(input.bannerEnabled),
    bannerText: cleanBannerText,
    bannerTone: input.bannerTone,
    defaultEdition: input.defaultEdition,
    downloadsPaused: Boolean(input.downloadsPaused),
    tvApkOverrideUrl: cleanTvOverride,
  };

  const idToken = await user.getIdToken();
  let apiErrorMessage: string | null = null;
  let apiFailureDetail = '';
  let shouldFallbackToFirestore = false;

  const postToApi = async (endpoint: string) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...requestBody, idToken }),
    });

  try {
    let res = await postToApi('./api/portal-config');
    if (
      res.status === 404 &&
      typeof window !== 'undefined' &&
      window.location.pathname !== '/'
    ) {
      res = await postToApi('/api/portal-config');
    }

    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const payload = (await res.json()) as {
        ok?: boolean;
        config?: Partial<PortalConfigData>;
      };
      const saved = normalizePortalConfig(payload.config);
      writeCachedPortalConfig(saved);

      // Best-effort Firestore mirror for cross-deployment sync
      if (!isProjectQuotaBlocked()) {
        void savePortalConfigToFirestore(user, requestBody).catch(() => {});
      }

      return saved;
    }

    if (ct.includes('application/json')) {
      try {
        const errJson = (await res.json()) as { error?: string };
        if (errJson.error) apiErrorMessage = errJson.error;
      } catch {
        // Ignore parse error
      }
      apiFailureDetail = `API HTTP ${res.status}${apiErrorMessage ? `: ${apiErrorMessage}` : ''}`;
      if (res.status >= 500) {
        shouldFallbackToFirestore = true;
      }
    } else {
      apiFailureDetail = `API HTTP ${res.status || 'non-JSON'}`;
      // Static host (e.g. GitHub Pages) or proxy returned HTML 404/405
      shouldFallbackToFirestore = true;
    }
  } catch (fetchErr) {
    apiFailureDetail =
      fetchErr instanceof Error ? fetchErr.message : 'Network error';
    shouldFallbackToFirestore = true;
  }

  if (apiErrorMessage && !shouldFallbackToFirestore) {
    throw new Error(apiErrorMessage);
  }

  try {
    const saved = await savePortalConfigToFirestore(user, requestBody);
    writeCachedPortalConfig(saved);
    return saved;
  } catch (fsErr) {
    const fsMsg = fsErr instanceof Error ? fsErr.message : String(fsErr);
    if (fsMsg.includes('Missing or insufficient permissions')) {
      throw new Error(
        `Cannot save portal settings (${apiFailureDetail || 'API unavailable'}, and Firestore portal_config rule is not published). Open the app from the AI Studio server URL instead of a static host.`
      );
    }
    throw fsErr;
  }
}
