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
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  analyticsDb,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  clearProjectQuotaBlocked,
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
  EMPTY_REVIEW_SUMMARY,
  fetchLegacyReviewsForMigration,
  type AppReviewRecord,
  type ReviewSummaryData,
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

const PORTAL_CONFIG_CACHE_KEY = 'msbd_portal_config_v2';
const ADMIN_DEVICES_CACHE_KEY = 'msbd_admin_devices_v2';
const ADMIN_REVIEWS_CACHE_KEY = 'msbd_admin_reviews_v2';
const PLATFORM_CACHE_KEY = 'msbd_platform_breakdown_v2';
const LEGACY_MIGRATED_KEY = 'msbd_legacy_migrated_v1';

const ADMIN_CACHE_TTL_MS = 15 * 60 * 1000;
const PLATFORM_CACHE_TTL_MS = 60 * 60 * 1000;
const PORTAL_CONFIG_CACHE_TTL_MS = 30 * 60 * 1000;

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

export interface LegacyMigrationResult {
  totalDownloads: number;
  uniqueDevices: number;
  mergedDaily: number;
  mergedReleases: number;
  migratedReviews: number;
}

const DATE_KEY_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function readTimedCache<T>(
  key: string,
  ttlMs: number,
  ignoreExpiry = false
): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAtMs?: number; data?: T } | null;
    if (!parsed || typeof parsed !== 'object' || parsed.data === undefined) {
      return null;
    }
    if (
      !ignoreExpiry &&
      (!parsed.savedAtMs || Date.now() - parsed.savedAtMs > ttlMs)
    ) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeTimedCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ savedAtMs: Date.now(), data }));
  } catch {
    // Ignore storage errors
  }
}

export function isLegacyMigrationMarkedDone(): boolean {
  try {
    return localStorage.getItem(LEGACY_MIGRATED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markLegacyMigrationDone(): void {
  try {
    localStorage.setItem(LEGACY_MIGRATED_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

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

export function subscribeToAdminLiveDocs(
  todayKey: string,
  callbacks: {
    onOverview: (data: AnalyticsOverviewData) => void;
    onTodayStats: (data: DailyStatsData) => void;
    onReviewSummary: (data: ReviewSummaryData) => void;
    onPortalConfig: (data: PortalConfigData) => void;
    onQuotaError?: () => void;
  }
): Unsubscribe {
  if (isProjectQuotaBlocked()) {
    return () => {};
  }

  const handleListenerErr = (err: unknown) => {
    if (isQuotaExceededError(err)) {
      markProjectQuotaBlocked();
      callbacks.onQuotaError?.();
    }
  };

  const unsubOverview = onSnapshot(
    doc(db, 'analytics', 'overview'),
    (snap) => {
      clearProjectQuotaBlocked();
      if (!snap.exists()) {
        callbacks.onOverview({ totalDownloads: 0, uniqueDevices: 0 });
        return;
      }
      const d = snap.data();
      const next: AnalyticsOverviewData = {
        totalDownloads: Number(d?.totalDownloads ?? 0),
        uniqueDevices: Number(d?.uniqueDevices ?? 0),
      };
      saveCachedAnalyticsSnapshot({ overview: next });
      callbacks.onOverview(next);
    },
    handleListenerErr
  );

  const unsubToday = onSnapshot(
    doc(db, 'daily_stats', todayKey),
    (snap) => {
      clearProjectQuotaBlocked();
      if (!snap.exists()) {
        callbacks.onTodayStats({
          dateKey: todayKey,
          downloads: 0,
          newDevices: 0,
          activeDevices: 0,
        });
        return;
      }
      const d = snap.data();
      const next: DailyStatsData = {
        dateKey: todayKey,
        downloads: Number(d?.downloads ?? 0),
        newDevices: Number(d?.newDevices ?? 0),
        activeDevices: Number(d?.activeDevices ?? 0),
      };
      saveCachedAnalyticsSnapshot({ dailyStats: next });
      callbacks.onTodayStats(next);
    },
    handleListenerErr
  );

  const unsubReviews = onSnapshot(
    doc(db, 'review_stats', 'summary'),
    (snap) => {
      clearProjectQuotaBlocked();
      if (!snap.exists()) {
        callbacks.onReviewSummary(EMPTY_REVIEW_SUMMARY);
        return;
      }
      const d = snap.data();
      callbacks.onReviewSummary({
        totalReviews: Number(d?.totalReviews ?? 0),
        ratingSum: Number(d?.ratingSum ?? 0),
        star1: Number(d?.star1 ?? 0),
        star2: Number(d?.star2 ?? 0),
        star3: Number(d?.star3 ?? 0),
        star4: Number(d?.star4 ?? 0),
        star5: Number(d?.star5 ?? 0),
      });
    },
    handleListenerErr
  );

  const unsubConfig = onSnapshot(
    doc(db, 'portal_config', 'settings'),
    (snap) => {
      clearProjectQuotaBlocked();
      if (!snap.exists()) return;
      const d = snap.data();
      const ts = d.updatedAt as Timestamp | undefined;
      const cfg = normalizePortalConfig({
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
      writeCachedPortalConfig(cfg);
      callbacks.onPortalConfig(cfg);
    },
    handleListenerErr
  );

  return () => {
    unsubOverview();
    unsubToday();
    unsubReviews();
    unsubConfig();
  };
}

export async function fetchOverviewForAdmin(
  force = false
): Promise<AnalyticsOverviewData> {
  const cached = getCachedAnalyticsSnapshot();
  if (
    !force &&
    cached?.overview &&
    Date.now() - cached.savedAtMs < ADMIN_CACHE_TTL_MS
  ) {
    return cached.overview;
  }
  if (isProjectQuotaBlocked()) {
    if (cached?.overview) return cached.overview;
  }
  const path = 'analytics/overview';
  try {
    const snap = await getDoc(doc(db, 'analytics', 'overview'));
    clearProjectQuotaBlocked();
    if (!snap.exists()) {
      return { totalDownloads: 0, uniqueDevices: 0 };
    }
    const d = snap.data();
    const overview = {
      totalDownloads: Number(d?.totalDownloads ?? 0),
      uniqueDevices: Number(d?.uniqueDevices ?? 0),
    };
    saveCachedAnalyticsSnapshot({ overview });
    return overview;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      if (cached?.overview) return cached.overview;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchDailyStatsHistory(
  daysCount = 14,
  force = false
): Promise<DailyStatsData[]> {
  const path = 'daily_stats';
  const clamped = Math.min(30, Math.max(1, Math.round(daysCount)));
  const cached = getCachedAnalyticsSnapshot();
  if (
    !force &&
    cached?.dailyHistory &&
    Date.now() - cached.savedAtMs < ADMIN_CACHE_TTL_MS
  ) {
    return cached.dailyHistory;
  }
  if (isProjectQuotaBlocked()) {
    if (cached?.dailyHistory) return cached.dailyHistory;
  }

  try {
    const q = query(
      collection(db, path),
      orderBy('dateKey', 'desc'),
      limit(clamped)
    );
    const snap = await getDocs(q);
    clearProjectQuotaBlocked();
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
    saveCachedAnalyticsSnapshot({ dailyHistory: items });
    return items;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      if (cached?.dailyHistory) return cached.dailyHistory;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPlatformBreakdown(
  force = false
): Promise<PlatformBreakdownItem[]> {
  if (!force) {
    const fresh = readTimedCache<PlatformBreakdownItem[]>(
      PLATFORM_CACHE_KEY,
      PLATFORM_CACHE_TTL_MS
    );
    if (fresh) return fresh;
  }

  if (isProjectQuotaBlocked()) {
    const stale = readTimedCache<PlatformBreakdownItem[]>(
      PLATFORM_CACHE_KEY,
      PLATFORM_CACHE_TTL_MS,
      true
    );
    if (stale) return stale;
  }

  const path = 'devices';
  try {
    const devicesCol = collection(db, path);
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
    clearProjectQuotaBlocked();
    const sorted = results.sort((a, b) => b.count - a.count);
    writeTimedCache(PLATFORM_CACHE_KEY, sorted);
    return sorted;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const stale = readTimedCache<PlatformBreakdownItem[]>(
        PLATFORM_CACHE_KEY,
        PLATFORM_CACHE_TTL_MS,
        true
      );
      if (stale) return stale;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRecentDevices(
  maxCount = 15,
  force = false
): Promise<DeviceSessionRecord[]> {
  if (!force) {
    const fresh = readTimedCache<DeviceSessionRecord[]>(
      ADMIN_DEVICES_CACHE_KEY,
      ADMIN_CACHE_TTL_MS
    );
    if (fresh) return fresh;
  }
  if (isProjectQuotaBlocked()) {
    const stale = readTimedCache<DeviceSessionRecord[]>(
      ADMIN_DEVICES_CACHE_KEY,
      ADMIN_CACHE_TTL_MS,
      true
    );
    if (stale) return stale;
  }
  const path = 'devices';
  const clamped = Math.min(50, Math.max(1, Math.round(maxCount)));
  try {
    const q = query(
      collection(db, path),
      orderBy('lastSeenAt', 'desc'),
      limit(clamped)
    );
    const snap = await getDocs(q);
    clearProjectQuotaBlocked();
    const items = snap.docs.map((docSnap) => {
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
    writeTimedCache(ADMIN_DEVICES_CACHE_KEY, items);
    return items;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const stale = readTimedCache<DeviceSessionRecord[]>(
        ADMIN_DEVICES_CACHE_KEY,
        ADMIN_CACHE_TTL_MS,
        true
      );
      if (stale) return stale;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminDownloadEvents(
  maxCount = 20,
  force = false
): Promise<DownloadEventRecord[]> {
  const cached = getCachedAnalyticsSnapshot();
  if (
    !force &&
    cached?.recentEvents &&
    Date.now() - cached.savedAtMs < ADMIN_CACHE_TTL_MS
  ) {
    return cached.recentEvents;
  }
  if (isProjectQuotaBlocked()) {
    if (cached?.recentEvents) return cached.recentEvents;
  }
  const path = 'download_events';
  const effectiveLimit = Math.min(20, Math.max(1, Math.round(maxCount)));
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(effectiveLimit)
    );
    const snap = await getDocs(q);
    clearProjectQuotaBlocked();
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

export async function fetchReleaseStatsForAdmin(
  force = false
): Promise<Record<string, number>> {
  const cached = getCachedAnalyticsSnapshot();
  if (
    !force &&
    cached?.releaseStatsMap &&
    Date.now() - cached.savedAtMs < ADMIN_CACHE_TTL_MS
  ) {
    return cached.releaseStatsMap;
  }
  if (isProjectQuotaBlocked()) {
    if (cached?.releaseStatsMap) return cached.releaseStatsMap;
  }
  const path = 'release_stats';
  try {
    const snap = await getDocs(query(collection(db, path), limit(20)));
    clearProjectQuotaBlocked();
    const map: Record<string, number> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.tag === 'string') {
        map[data.tag] = Number(data.downloads ?? 0);
      }
    });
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
    clearProjectQuotaBlocked();
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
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
    clearProjectQuotaBlocked();
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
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
    clearProjectQuotaBlocked();
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminReviews(
  maxCount = 20,
  force = false
): Promise<AppReviewRecord[]> {
  if (!force) {
    const fresh = readTimedCache<AppReviewRecord[]>(
      ADMIN_REVIEWS_CACHE_KEY,
      ADMIN_CACHE_TTL_MS
    );
    if (fresh) return fresh;
  }
  if (isProjectQuotaBlocked()) {
    const stale = readTimedCache<AppReviewRecord[]>(
      ADMIN_REVIEWS_CACHE_KEY,
      ADMIN_CACHE_TTL_MS,
      true
    );
    if (stale) return stale;
  }
  const path = 'app_reviews';
  const clamped = Math.min(30, Math.max(1, Math.round(maxCount)));
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(clamped)
    );
    const snap = await getDocs(q);
    clearProjectQuotaBlocked();
    const items = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const ts = d.createdAt as Timestamp | undefined;
      return {
        reviewId: String(d.reviewId ?? docSnap.id),
        deviceId: String(d.deviceId ?? ''),
        reviewerName: String(d.reviewerName ?? 'Anonymous'),
        rating: Math.min(5, Math.max(1, Number(d.rating ?? 5))),
        comment: String(d.comment ?? ''),
        appVersion: String(d.appVersion ?? 'v1.0.34'),
        platform: (d.platform as ClientPlatform) || 'Other',
        helpfulCount: Math.max(0, Number(d.helpfulCount ?? 0)),
        createdAtMs:
          ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        sourceDb: 'primary' as const,
      };
    });
    writeTimedCache(ADMIN_REVIEWS_CACHE_KEY, items);
    return items;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
      const stale = readTimedCache<AppReviewRecord[]>(
        ADMIN_REVIEWS_CACHE_KEY,
        ADMIN_CACHE_TTL_MS,
        true
      );
      if (stale) return stale;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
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
    const cached = readTimedCache<AppReviewRecord[]>(
      ADMIN_REVIEWS_CACHE_KEY,
      ADMIN_CACHE_TTL_MS,
      true
    );
    if (cached) {
      writeTimedCache(
        ADMIN_REVIEWS_CACHE_KEY,
        cached.filter((r) => r.reviewId !== review.reviewId)
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recalculateReviewSummary(): Promise<void> {
  const path = 'review_stats/summary';
  try {
    const reviews = await fetchAdminReviews(30, true);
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

// One-time Admin utility to merge historical Legacy DB records into Primary DB
export async function migrateLegacyDataToPrimary(
  githubTotalDownloads: number | null = null
): Promise<LegacyMigrationResult> {
  const getRecentDateKeys = (count = 20): string[] => {
    const keys: string[] = [];
    const now = new Date();
    for (let i = 0; i < count; i += 1) {
      const d = new Date(now);
      d.setUTCDate(now.getUTCDate() - i);
      keys.push(d.toISOString().slice(0, 10));
    }
    return keys;
  };

  const fetchLegacyDailyEntries = async (): Promise<DailyStatsData[]> => {
    try {
      const snap = await getDocs(
        query(collection(analyticsDb, 'daily_stats'), orderBy('dateKey', 'desc'), limit(20))
      );
      return snap.docs.map((s) => {
        const d = s.data();
        return {
          dateKey: String(d.dateKey ?? s.id),
          downloads: Number(d.downloads ?? 0),
          newDevices: Number(d.newDevices ?? 0),
          activeDevices: Number(d.activeDevices ?? 0),
        };
      });
    } catch {
      const recentKeys = getRecentDateKeys(20);
      const docSnaps = await Promise.all(
        recentKeys.map((key) =>
          getDoc(doc(analyticsDb, 'daily_stats', key)).catch(() => null)
        )
      );
      const items: DailyStatsData[] = [];
      for (const s of docSnaps) {
        if (!s || !s.exists()) continue;
        const d = s.data();
        items.push({
          dateKey: String(d.dateKey ?? s.id),
          downloads: Number(d.downloads ?? 0),
          newDevices: Number(d.newDevices ?? 0),
          activeDevices: Number(d.activeDevices ?? 0),
        });
      }
      return items;
    }
  };

  const [
    primaryOverviewSnap,
    legacyOverviewSnap,
    primaryDailySnap,
    legacyDailyEntries,
    primaryReleaseSnap,
    legacyReleaseSnap,
    legacyReviews,
  ] = await Promise.all([
    getDoc(doc(db, 'analytics', 'overview')).catch((err) =>
      handleFirestoreError(err, OperationType.GET, 'analytics/overview')
    ),
    getDoc(doc(analyticsDb, 'analytics', 'overview')).catch(() => null),
    getDocs(query(collection(db, 'daily_stats'), orderBy('dateKey', 'desc'), limit(20))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'daily_stats')
    ),
    fetchLegacyDailyEntries(),
    getDocs(query(collection(db, 'release_stats'), limit(20))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'release_stats')
    ),
    getDocs(query(collection(analyticsDb, 'release_stats'), limit(20))).catch(() => null),
    fetchLegacyReviewsForMigration(),
  ]);

  const pDl = Number(primaryOverviewSnap.data()?.totalDownloads ?? 0);
  const pDev = Number(primaryOverviewSnap.data()?.uniqueDevices ?? 0);
  const lDl = Number(legacyOverviewSnap?.data()?.totalDownloads ?? 0);
  const lDev = Number(legacyOverviewSnap?.data()?.uniqueDevices ?? 0);

  const mergedDownloads = Math.max(pDl, lDl, githubTotalDownloads ?? 0);
  const mergedDevices = Math.max(pDev, lDev);

  try {
    await setDoc(doc(db, 'analytics', 'overview'), {
      totalDownloads: mergedDownloads,
      uniqueDevices: mergedDevices,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'analytics/overview');
  }

  // Merge daily_stats (take max per dateKey)
  const primaryDailyMap = new Map<string, DailyStatsData>();
  primaryDailySnap.forEach((s) => {
    const d = s.data();
    const key = String(d.dateKey ?? s.id);
    primaryDailyMap.set(key, {
      dateKey: key,
      downloads: Number(d.downloads ?? 0),
      newDevices: Number(d.newDevices ?? 0),
      activeDevices: Number(d.activeDevices ?? 0),
    });
  });

  let mergedDaily = 0;
  for (const entry of legacyDailyEntries) {
    const key = entry.dateKey;
    if (!DATE_KEY_REGEX.test(key)) continue;
    const prev = primaryDailyMap.get(key);
    const nextDownloads = Math.max(prev?.downloads ?? 0, entry.downloads);
    const nextNew = Math.max(prev?.newDevices ?? 0, entry.newDevices);
    const nextActive = Math.max(prev?.activeDevices ?? 0, entry.activeDevices);
    if (
      !prev ||
      nextDownloads > prev.downloads ||
      nextNew > prev.newDevices ||
      nextActive > prev.activeDevices
    ) {
      try {
        await setDoc(doc(db, 'daily_stats', key), {
          dateKey: key,
          downloads: nextDownloads,
          newDevices: nextNew,
          activeDevices: nextActive,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `daily_stats/${key}`);
      }
      mergedDaily += 1;
    }
  }

  // Merge release_stats (take max per tag)
  const primaryRelMap = new Map<string, number>();
  primaryReleaseSnap.forEach((s) => {
    const d = s.data();
    if (typeof d.tag === 'string') {
      primaryRelMap.set(d.tag, Number(d.downloads ?? 0));
    }
  });

  let mergedReleases = 0;
  for (const s of legacyReleaseSnap?.docs ?? []) {
    const d = s.data();
    const tag = typeof d.tag === 'string' ? d.tag.trim() : '';
    if (!APP_VERSION_PATTERN.test(tag)) continue;
    const lCount = Number(d.downloads ?? 0);
    const pCount = primaryRelMap.get(tag) ?? 0;
    if (lCount > pCount) {
      const releaseId = sanitizeReleaseId(tag);
      try {
        await setDoc(doc(db, 'release_stats', releaseId), {
          tag,
          downloads: lCount,
          lastDownloadedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `release_stats/${releaseId}`);
      }
      mergedReleases += 1;
    }
  }

  // Copy legacy reviews into Primary DB
  let migratedReviews = 0;
  for (const rev of legacyReviews) {
    const safeReviewId = rev.reviewId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const safeDeviceId =
      rev.deviceId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'dev_legacy';
    if (!safeReviewId) continue;

    const reviewRef = doc(db, 'app_reviews', safeReviewId);
    const deviceRef = doc(db, 'devices', safeDeviceId);
    const summaryRef = doc(db, 'review_stats', 'summary');
    const safeVersion = APP_VERSION_PATTERN.test(rev.appVersion)
      ? rev.appVersion
      : 'v1.0.30';
    const safeName = rev.reviewerName.trim().slice(0, 50);
    const safeComment = rev.comment.trim().slice(0, 500);
    if (safeName.length < 2 || safeComment.length < 5) continue;

    const rating = Math.min(5, Math.max(1, Math.round(rev.rating)));
    const todayKey = new Date().toISOString().slice(0, 10);

    let inserted = false;
    try {
      inserted = await runTransaction(db, async (tx) => {
        const [existingRev, deviceSnap, summarySnap] = await Promise.all([
          tx.get(reviewRef),
          tx.get(deviceRef),
          tx.get(summaryRef),
        ]);
        if (existingRev.exists()) return false;

        if (!deviceSnap.exists()) {
          tx.set(deviceRef, {
            deviceId: safeDeviceId,
            platform: rev.platform || 'Other',
            downloadCount: 0,
            lastReleaseTag: 'none',
            lastActiveDate: todayKey,
            firstSeenAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
          });
        }

        tx.set(reviewRef, {
          reviewId: safeReviewId,
          deviceId: safeDeviceId,
          reviewerName: safeName,
          rating,
          comment: safeComment,
          appVersion: safeVersion,
          platform: rev.platform || 'Other',
          helpfulCount: 0,
          createdAt: serverTimestamp(),
        });

        if (!summarySnap.exists()) {
          tx.set(summaryRef, {
            totalReviews: 1,
            ratingSum: rating,
            star1: rating === 1 ? 1 : 0,
            star2: rating === 2 ? 1 : 0,
            star3: rating === 3 ? 1 : 0,
            star4: rating === 4 ? 1 : 0,
            star5: rating === 5 ? 1 : 0,
            updatedAt: serverTimestamp(),
          });
        } else {
          const sd = summarySnap.data();
          const star1 = Number(sd?.star1 ?? 0) + (rating === 1 ? 1 : 0);
          const star2 = Number(sd?.star2 ?? 0) + (rating === 2 ? 1 : 0);
          const star3 = Number(sd?.star3 ?? 0) + (rating === 3 ? 1 : 0);
          const star4 = Number(sd?.star4 ?? 0) + (rating === 4 ? 1 : 0);
          const star5 = Number(sd?.star5 ?? 0) + (rating === 5 ? 1 : 0);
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
        return true;
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `app_reviews/${safeReviewId}`);
    }

    if (inserted) migratedReviews += 1;
  }

  markLegacyMigrationDone();
  return {
    totalDownloads: mergedDownloads,
    uniqueDevices: mergedDevices,
    mergedDaily,
    mergedReleases,
    migratedReviews,
  };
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
          hydrated?: boolean;
          config?: Partial<PortalConfigData>;
        };
        if (json?.ok && json.config) {
          apiConfig = normalizePortalConfig(json.config);
          if (json.hydrated || apiConfig.updatedAtMs > 0) {
            writeCachedPortalConfig(apiConfig);
            return apiConfig;
          }
        }
      }
    }
  } catch {
    // Fall back to cache or Firestore
  }

  const cachedMeta = getCachedPortalConfigMeta();
  if (cachedMeta.isFresh) {
    return cachedMeta.config;
  }

  if (!isProjectQuotaBlocked()) {
    try {
      const snap = await getDoc(doc(db, 'portal_config', 'settings'));
      clearProjectQuotaBlocked();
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
      writeCachedPortalConfig(DEFAULT_PORTAL_CONFIG);
      return DEFAULT_PORTAL_CONFIG;
    } catch (err) {
      if (isQuotaExceededError(err)) {
        markProjectQuotaBlocked();
      }
    }
  }

  return apiConfig ?? cachedMeta.config;
}

const PORTAL_CONFIG_MIRROR_RETRY_MS = 10 * 60 * 1000;
let portalConfigMirrorBlockedUntil = 0;

function isPermissionDeniedError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : String(error ?? '');
  return /permission-denied|missing or insufficient permissions/i.test(
    `${code} ${msg}`
  );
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
  },
  options?: { bestEffortMirror?: boolean }
): Promise<PortalConfigData> {
  const path = 'portal_config/settings';
  const normalizedPayload = {
    bannerEnabled: Boolean(payload.bannerEnabled),
    bannerText: String(payload.bannerText || '').trim().slice(0, 240),
    bannerTone: (
      payload.bannerTone === 'warning' || payload.bannerTone === 'crimson'
        ? payload.bannerTone
        : 'info'
    ) as BannerTone,
    defaultEdition: (payload.defaultEdition === 'tv'
      ? 'tv'
      : 'mobile') as AppEdition,
    downloadsPaused: Boolean(payload.downloadsPaused),
    tvApkOverrideUrl: String(payload.tvApkOverrideUrl || '').trim().slice(0, 500),
  };

  try {
    await setDoc(doc(db, 'portal_config', 'settings'), {
      ...normalizedPayload,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    portalConfigMirrorBlockedUntil = 0;
    clearProjectQuotaBlocked();
    return normalizePortalConfig({
      ...normalizedPayload,
      updatedAtMs: Date.now(),
      updatedBy: user.uid,
    });
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
    if (options?.bestEffortMirror && isPermissionDeniedError(error)) {
      portalConfigMirrorBlockedUntil =
        Date.now() + PORTAL_CONFIG_MIRROR_RETRY_MS;
      return normalizePortalConfig({
        ...normalizedPayload,
        updatedAtMs: Date.now(),
        updatedBy: user.uid,
      });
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

      if (
        !isProjectQuotaBlocked() &&
        Date.now() >= portalConfigMirrorBlockedUntil
      ) {
        void savePortalConfigToFirestore(user, requestBody, {
          bestEffortMirror: true,
        }).catch(() => {});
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
