import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  legacyReviewsDb,
  OperationType,
} from './firebase';
import {
  detectPlatform,
  getOrCreateDeviceId,
  getTodayDateKey,
  isProjectQuotaBlocked,
  isQuotaExceededError,
  markProjectQuotaBlocked,
  type ClientPlatform,
} from './analytics';

export interface AppReviewRecord {
  reviewId: string;
  deviceId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  appVersion: string;
  platform: ClientPlatform;
  helpfulCount: number;
  createdAtMs: number;
  sourceDb?: 'primary' | 'legacy';
}

export interface ReviewSummaryData {
  totalReviews: number;
  ratingSum: number;
  star1: number;
  star2: number;
  star3: number;
  star4: number;
  star5: number;
}

export interface SubmitReviewInput {
  reviewerName: string;
  rating: number;
  comment: string;
  appVersion: string;
}

// Synchronized verbatim with firebase-blueprint.json
export const REVIEW_NAME_MIN_LENGTH = 2;
export const REVIEW_NAME_MAX_LENGTH = 50;
export const REVIEW_COMMENT_MIN_LENGTH = 5;
export const REVIEW_COMMENT_MAX_LENGTH = 500;
export const APP_VERSION_PATTERN =
  /^v[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9._-]+)?$/;

const HELPFUL_VOTES_STORAGE_KEY = 'msbd_helpful_reviews_v1';

export const EMPTY_REVIEW_SUMMARY: ReviewSummaryData = {
  totalReviews: 0,
  ratingSum: 0,
  star1: 0,
  star2: 0,
  star3: 0,
  star4: 0,
  star5: 0,
};

function sanitizeId(raw: string, maxLength = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLength);
  return cleaned || 'rev_default';
}

function generateReviewId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return sanitizeId(`rev_${randomPart}`, 64);
}

export function validateReviewInput(input: SubmitReviewInput): {
  valid: boolean;
  error?: string;
  normalized: SubmitReviewInput;
} {
  const reviewerName = input.reviewerName.trim().slice(0, REVIEW_NAME_MAX_LENGTH);
  const comment = input.comment.trim().slice(0, REVIEW_COMMENT_MAX_LENGTH);
  const rating = Math.round(Number(input.rating));
  const rawVersion = input.appVersion.trim().slice(0, 32);
  const appVersion = APP_VERSION_PATTERN.test(rawVersion)
    ? rawVersion
    : 'v1.0.27';

  if (reviewerName.length < REVIEW_NAME_MIN_LENGTH) {
    return {
      valid: false,
      error: `Please enter your name (at least ${REVIEW_NAME_MIN_LENGTH} characters).`,
      normalized: { reviewerName, rating, comment, appVersion },
    };
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return {
      valid: false,
      error: 'Please select a star rating from 1 to 5.',
      normalized: { reviewerName, rating, comment, appVersion },
    };
  }

  if (comment.length < REVIEW_COMMENT_MIN_LENGTH) {
    return {
      valid: false,
      error: `Please write at least ${REVIEW_COMMENT_MIN_LENGTH} characters in your review.`,
      normalized: { reviewerName, rating, comment, appVersion },
    };
  }

  return {
    valid: true,
    normalized: { reviewerName, rating, comment, appVersion },
  };
}

export function getHelpfulVotedIds(): string[] {
  try {
    const raw = localStorage.getItem(HELPFUL_VOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveHelpfulVotedId(reviewId: string): void {
  try {
    const existing = getHelpfulVotedIds();
    if (existing.includes(reviewId)) return;
    const next = [...existing.slice(-99), reviewId];
    localStorage.setItem(HELPFUL_VOTES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export async function submitAppReview(
  input: SubmitReviewInput
): Promise<AppReviewRecord> {
  const check = validateReviewInput(input);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid review input.');
  }

  const { reviewerName, rating, comment, appVersion } = check.normalized;
  const reviewId = generateReviewId();
  const deviceId = getOrCreateDeviceId();
  const platform = detectPlatform();
  const todayKey = getTodayDateKey();

  const deviceRef = doc(db, 'devices', deviceId);
  const reviewRef = doc(db, 'app_reviews', reviewId);
  const summaryRef = doc(db, 'review_stats', 'summary');

  try {
    await runTransaction(db, async (tx) => {
      const [deviceSnap, summarySnap] = await Promise.all([
        tx.get(deviceRef),
        tx.get(summaryRef),
      ]);

      if (!deviceSnap.exists()) {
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

      tx.set(reviewRef, {
        reviewId,
        deviceId,
        reviewerName,
        rating,
        comment,
        appVersion,
        platform,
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
        const d = summarySnap.data();
        const star1 = Number(d?.star1 ?? 0) + (rating === 1 ? 1 : 0);
        const star2 = Number(d?.star2 ?? 0) + (rating === 2 ? 1 : 0);
        const star3 = Number(d?.star3 ?? 0) + (rating === 3 ? 1 : 0);
        const star4 = Number(d?.star4 ?? 0) + (rating === 4 ? 1 : 0);
        const star5 = Number(d?.star5 ?? 0) + (rating === 5 ? 1 : 0);

        tx.update(summaryRef, {
          totalReviews: star1 + star2 + star3 + star4 + star5,
          ratingSum:
            star1 + star2 * 2 + star3 * 3 + star4 * 4 + star5 * 5,
          star1,
          star2,
          star3,
          star4,
          star5,
          updatedAt: serverTimestamp(),
        });
      }
    });

    const created: AppReviewRecord = {
      reviewId,
      deviceId,
      reviewerName,
      rating,
      comment,
      appVersion,
      platform,
      helpfulCount: 0,
      createdAtMs: Date.now(),
      sourceDb: 'primary',
    };

    const cachedPrimary = readCachedJson<AppReviewRecord[]>(
      PRIMARY_REVIEWS_CACHE_KEY,
      PRIMARY_REVIEWS_CACHE_TTL_MS,
      true
    );
    if (cachedPrimary) {
      writeCachedJson(PRIMARY_REVIEWS_CACHE_KEY, [created, ...cachedPrimary].slice(0, 30));
    } else {
      clearCachedKey(PRIMARY_REVIEWS_CACHE_KEY);
    }
    clearCachedKey(PRIMARY_SUMMARY_CACHE_KEY);

    return created;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
    handleFirestoreError(error, OperationType.WRITE, `app_reviews/${reviewId}`);
  }
}

const LEGACY_REVIEWS_CACHE_KEY = 'msbd_legacy_reviews_v1';
const LEGACY_SUMMARY_CACHE_KEY = 'msbd_legacy_review_summary_v1';
const PRIMARY_REVIEWS_CACHE_KEY = 'msbd_primary_reviews_v1';
const PRIMARY_SUMMARY_CACHE_KEY = 'msbd_primary_review_summary_v1';
const LEGACY_REVIEWS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const PRIMARY_REVIEWS_CACHE_TTL_MS = 30 * 60 * 1000;
const PUBLIC_REVIEWS_QUERY_LIMIT = 15;

function readCachedJson<T>(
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

function writeCachedJson<T>(key: string, data: T): void {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ savedAtMs: Date.now(), data })
    );
  } catch {
    // Ignore storage errors
  }
}

function clearCachedKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

const legacyReviewIds = new Set<string>();
let legacyReviewsCache: AppReviewRecord[] | null = readCachedJson<AppReviewRecord[]>(
  LEGACY_REVIEWS_CACHE_KEY,
  LEGACY_REVIEWS_CACHE_TTL_MS,
  true
);
if (legacyReviewsCache) {
  for (const r of legacyReviewsCache) {
    legacyReviewIds.add(r.reviewId);
  }
}
let legacySummaryCache: ReviewSummaryData | null = readCachedJson<ReviewSummaryData>(
  LEGACY_SUMMARY_CACHE_KEY,
  LEGACY_REVIEWS_CACHE_TTL_MS,
  true
);

function mergeReviewLists(
  primary: AppReviewRecord[],
  legacy: AppReviewRecord[]
): AppReviewRecord[] {
  const byId = new Map<string, AppReviewRecord>();
  for (const r of legacy) {
    byId.set(r.reviewId, { ...r, sourceDb: 'legacy' });
  }
  for (const r of primary) {
    byId.set(r.reviewId, { ...r, sourceDb: 'primary' });
  }
  return Array.from(byId.values())
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 30);
}

function mergeReviewSummaries(
  primary: ReviewSummaryData,
  legacy: ReviewSummaryData
): ReviewSummaryData {
  return {
    totalReviews: primary.totalReviews + legacy.totalReviews,
    ratingSum: primary.ratingSum + legacy.ratingSum,
    star1: primary.star1 + legacy.star1,
    star2: primary.star2 + legacy.star2,
    star3: primary.star3 + legacy.star3,
    star4: primary.star4 + legacy.star4,
    star5: primary.star5 + legacy.star5,
  };
}

export function getCachedReviewsSnapshot(): AppReviewRecord[] {
  const cachedPrimary =
    readCachedJson<AppReviewRecord[]>(
      PRIMARY_REVIEWS_CACHE_KEY,
      PRIMARY_REVIEWS_CACHE_TTL_MS,
      true
    ) ?? [];
  const cachedLegacy = legacyReviewsCache ?? [];
  if (cachedPrimary.length === 0 && cachedLegacy.length === 0) return [];
  return mergeReviewLists(cachedPrimary, cachedLegacy);
}

export function getCachedReviewSummarySnapshot(): ReviewSummaryData {
  const cachedPrimary =
    readCachedJson<ReviewSummaryData>(
      PRIMARY_SUMMARY_CACHE_KEY,
      PRIMARY_REVIEWS_CACHE_TTL_MS,
      true
    ) ?? EMPTY_REVIEW_SUMMARY;
  const cachedLegacy = legacySummaryCache ?? EMPTY_REVIEW_SUMMARY;
  return mergeReviewSummaries(cachedPrimary, cachedLegacy);
}

export async function fetchLegacyReviews(
  force = false
): Promise<AppReviewRecord[]> {
  if (!force) {
    const fresh = readCachedJson<AppReviewRecord[]>(
      LEGACY_REVIEWS_CACHE_KEY,
      LEGACY_REVIEWS_CACHE_TTL_MS
    );
    if (fresh) {
      for (const r of fresh) legacyReviewIds.add(r.reviewId);
      legacyReviewsCache = fresh;
      return fresh;
    }
  }
  if (isProjectQuotaBlocked()) {
    return legacyReviewsCache ?? [];
  }
  try {
    const q = query(
      collection(legacyReviewsDb, 'app_reviews'),
      orderBy('createdAt', 'desc'),
      limit(PUBLIC_REVIEWS_QUERY_LIMIT)
    );
    const snap = await getDocs(q);
    const mapped = snap.docs.map((docSnap) => {
      const rec = mapReviewDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>,
        'legacy'
      );
      legacyReviewIds.add(rec.reviewId);
      return rec;
    });
    legacyReviewsCache = mapped;
    writeCachedJson(LEGACY_REVIEWS_CACHE_KEY, mapped);
    return mapped;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markProjectQuotaBlocked();
    }
    return legacyReviewsCache ?? [];
  }
}

async function fetchLegacyReviewSummary(
  force = false
): Promise<ReviewSummaryData> {
  if (!force) {
    const fresh = readCachedJson<ReviewSummaryData>(
      LEGACY_SUMMARY_CACHE_KEY,
      LEGACY_REVIEWS_CACHE_TTL_MS
    );
    if (fresh) {
      legacySummaryCache = fresh;
      return fresh;
    }
  }
  if (isProjectQuotaBlocked()) {
    return legacySummaryCache ?? EMPTY_REVIEW_SUMMARY;
  }
  try {
    const snap = await getDoc(doc(legacyReviewsDb, 'review_stats', 'summary'));
    if (!snap.exists()) {
      legacySummaryCache = EMPTY_REVIEW_SUMMARY;
      writeCachedJson(LEGACY_SUMMARY_CACHE_KEY, EMPTY_REVIEW_SUMMARY);
      return EMPTY_REVIEW_SUMMARY;
    }
    const d = snap.data();
    const summary: ReviewSummaryData = {
      totalReviews: Number(d.totalReviews ?? 0),
      ratingSum: Number(d.ratingSum ?? 0),
      star1: Number(d.star1 ?? 0),
      star2: Number(d.star2 ?? 0),
      star3: Number(d.star3 ?? 0),
      star4: Number(d.star4 ?? 0),
      star5: Number(d.star5 ?? 0),
    };
    legacySummaryCache = summary;
    writeCachedJson(LEGACY_SUMMARY_CACHE_KEY, summary);
    return summary;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markProjectQuotaBlocked();
    }
    return legacySummaryCache ?? EMPTY_REVIEW_SUMMARY;
  }
}

export async function markReviewHelpful(reviewId: string): Promise<void> {
  const safeId = sanitizeId(reviewId, 64);
  const path = `app_reviews/${safeId}`;
  const targetDb = legacyReviewIds.has(safeId) ? legacyReviewsDb : db;
  try {
    await updateDoc(doc(targetDb, 'app_reviews', safeId), {
      helpfulCount: increment(1),
    });
    if (legacyReviewIds.has(safeId) && legacyReviewsCache) {
      legacyReviewsCache = legacyReviewsCache.map((r) =>
        r.reviewId === safeId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r
      );
      writeCachedJson(LEGACY_REVIEWS_CACHE_KEY, legacyReviewsCache);
    } else {
      const cachedPrimary = readCachedJson<AppReviewRecord[]>(
        PRIMARY_REVIEWS_CACHE_KEY,
        PRIMARY_REVIEWS_CACHE_TTL_MS,
        true
      );
      if (cachedPrimary) {
        writeCachedJson(
          PRIMARY_REVIEWS_CACHE_KEY,
          cachedPrimary.map((r) =>
            r.reviewId === safeId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r
          )
        );
      }
    }
    saveHelpfulVotedId(safeId);
  } catch (error) {
    if (isQuotaExceededError(error)) {
      markProjectQuotaBlocked();
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapReviewDoc(
  id: string,
  d: Record<string, unknown>,
  sourceDb: 'primary' | 'legacy' = 'primary'
): AppReviewRecord {
  const ts = d.createdAt as Timestamp | undefined;
  return {
    reviewId: String(d.reviewId ?? id),
    deviceId: String(d.deviceId ?? ''),
    reviewerName: String(d.reviewerName ?? 'Anonymous'),
    rating: Math.min(5, Math.max(1, Number(d.rating ?? 5))),
    comment: String(d.comment ?? ''),
    appVersion: String(d.appVersion ?? 'v1.0.27'),
    platform: (d.platform as ClientPlatform) || 'Other',
    helpfulCount: Math.max(0, Number(d.helpfulCount ?? 0)),
    createdAtMs:
      ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
    sourceDb,
  };
}

let inFlightPrimaryReviews: Promise<AppReviewRecord[]> | null = null;
let inFlightPrimarySummary: Promise<ReviewSummaryData> | null = null;

async function fetchPrimaryRecentReviews(
  force = false
): Promise<AppReviewRecord[]> {
  if (!force) {
    const fresh = readCachedJson<AppReviewRecord[]>(
      PRIMARY_REVIEWS_CACHE_KEY,
      PRIMARY_REVIEWS_CACHE_TTL_MS
    );
    if (fresh) return fresh;
  }

  if (isProjectQuotaBlocked()) {
    return (
      readCachedJson<AppReviewRecord[]>(
        PRIMARY_REVIEWS_CACHE_KEY,
        PRIMARY_REVIEWS_CACHE_TTL_MS,
        true
      ) ?? []
    );
  }

  if (!inFlightPrimaryReviews) {
    inFlightPrimaryReviews = (async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'app_reviews'),
            orderBy('createdAt', 'desc'),
            limit(PUBLIC_REVIEWS_QUERY_LIMIT)
          )
        );
        const mapped = snap.docs.map((docSnap) =>
          mapReviewDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            'primary'
          )
        );
        writeCachedJson(PRIMARY_REVIEWS_CACHE_KEY, mapped);
        return mapped;
      } catch (err) {
        if (isQuotaExceededError(err)) {
          markProjectQuotaBlocked();
          return (
            readCachedJson<AppReviewRecord[]>(
              PRIMARY_REVIEWS_CACHE_KEY,
              PRIMARY_REVIEWS_CACHE_TTL_MS,
              true
            ) ?? []
          );
        }
        throw err;
      } finally {
        inFlightPrimaryReviews = null;
      }
    })();
  }

  return inFlightPrimaryReviews;
}

async function fetchPrimaryReviewSummary(
  force = false
): Promise<ReviewSummaryData> {
  if (!force) {
    const fresh = readCachedJson<ReviewSummaryData>(
      PRIMARY_SUMMARY_CACHE_KEY,
      PRIMARY_REVIEWS_CACHE_TTL_MS
    );
    if (fresh) return fresh;
  }

  if (isProjectQuotaBlocked()) {
    return (
      readCachedJson<ReviewSummaryData>(
        PRIMARY_SUMMARY_CACHE_KEY,
        PRIMARY_REVIEWS_CACHE_TTL_MS,
        true
      ) ?? EMPTY_REVIEW_SUMMARY
    );
  }

  if (!inFlightPrimarySummary) {
    inFlightPrimarySummary = (async () => {
      try {
        const snap = await getDoc(doc(db, 'review_stats', 'summary'));
        const summary: ReviewSummaryData = !snap.exists()
          ? EMPTY_REVIEW_SUMMARY
          : {
              totalReviews: Number(snap.data().totalReviews ?? 0),
              ratingSum: Number(snap.data().ratingSum ?? 0),
              star1: Number(snap.data().star1 ?? 0),
              star2: Number(snap.data().star2 ?? 0),
              star3: Number(snap.data().star3 ?? 0),
              star4: Number(snap.data().star4 ?? 0),
              star5: Number(snap.data().star5 ?? 0),
            };
        writeCachedJson(PRIMARY_SUMMARY_CACHE_KEY, summary);
        return summary;
      } catch (err) {
        if (isQuotaExceededError(err)) {
          markProjectQuotaBlocked();
          return (
            readCachedJson<ReviewSummaryData>(
              PRIMARY_SUMMARY_CACHE_KEY,
              PRIMARY_REVIEWS_CACHE_TTL_MS,
              true
            ) ?? EMPTY_REVIEW_SUMMARY
          );
        }
        throw err;
      } finally {
        inFlightPrimarySummary = null;
      }
    })();
  }

  return inFlightPrimarySummary;
}

export async function fetchRecentReviews(
  force = true
): Promise<AppReviewRecord[]> {
  const path = 'app_reviews';
  const [primaryRes, legacyRes] = await Promise.allSettled([
    fetchPrimaryRecentReviews(force),
    fetchLegacyReviews(false),
  ]);

  const legacy = legacyRes.status === 'fulfilled' ? legacyRes.value : [];
  if (primaryRes.status === 'fulfilled') {
    return mergeReviewLists(primaryRes.value, legacy);
  }

  if (isQuotaExceededError(primaryRes.reason)) {
    markProjectQuotaBlocked();
    const stalePrimary =
      readCachedJson<AppReviewRecord[]>(
        PRIMARY_REVIEWS_CACHE_KEY,
        PRIMARY_REVIEWS_CACHE_TTL_MS,
        true
      ) ?? [];
    if (stalePrimary.length > 0 || legacy.length > 0) {
      return mergeReviewLists(stalePrimary, legacy);
    }
  }

  if (legacy.length > 0) {
    return legacy;
  }

  handleFirestoreError(primaryRes.reason, OperationType.LIST, path);
}

export function subscribeToRecentReviews(
  onData: (reviews: AppReviewRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'app_reviews';
  let active = true;

  const cachedPrimary =
    readCachedJson<AppReviewRecord[]>(
      PRIMARY_REVIEWS_CACHE_KEY,
      PRIMARY_REVIEWS_CACHE_TTL_MS,
      true
    ) ?? [];
  const cachedLegacy = legacyReviewsCache ?? [];
  if (cachedPrimary.length > 0 || cachedLegacy.length > 0) {
    onData(mergeReviewLists(cachedPrimary, cachedLegacy));
  }

  void Promise.allSettled([
    fetchPrimaryRecentReviews(false),
    fetchLegacyReviews(false),
  ]).then(([primaryRes, legacyRes]) => {
    if (!active) return;
    const legacy = legacyRes.status === 'fulfilled' ? legacyRes.value : cachedLegacy;
    if (primaryRes.status === 'fulfilled') {
      onData(mergeReviewLists(primaryRes.value, legacy));
      return;
    }

    if (isQuotaExceededError(primaryRes.reason)) {
      markProjectQuotaBlocked();
      onData(mergeReviewLists(cachedPrimary, legacy));
      return;
    }

    if (legacy.length > 0 || cachedPrimary.length > 0) {
      onData(mergeReviewLists(cachedPrimary, legacy));
      return;
    }

    try {
      handleFirestoreError(primaryRes.reason, OperationType.LIST, path);
    } catch (wrapped) {
      if (onError) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  });

  return () => {
    active = false;
  };
}

export function subscribeToReviewSummary(
  onData: (summary: ReviewSummaryData) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'review_stats/summary';
  let active = true;

  const cachedPrimary =
    readCachedJson<ReviewSummaryData>(
      PRIMARY_SUMMARY_CACHE_KEY,
      PRIMARY_REVIEWS_CACHE_TTL_MS,
      true
    ) ?? EMPTY_REVIEW_SUMMARY;
  const cachedLegacy = legacySummaryCache ?? EMPTY_REVIEW_SUMMARY;
  if (cachedPrimary.totalReviews > 0 || cachedLegacy.totalReviews > 0) {
    onData(mergeReviewSummaries(cachedPrimary, cachedLegacy));
  }

  void Promise.allSettled([
    fetchPrimaryReviewSummary(false),
    fetchLegacyReviewSummary(false),
  ]).then(([primaryRes, legacyRes]) => {
    if (!active) return;
    const legacy = legacyRes.status === 'fulfilled' ? legacyRes.value : cachedLegacy;
    if (primaryRes.status === 'fulfilled') {
      onData(mergeReviewSummaries(primaryRes.value, legacy));
      return;
    }

    if (isQuotaExceededError(primaryRes.reason)) {
      markProjectQuotaBlocked();
      onData(mergeReviewSummaries(cachedPrimary, legacy));
      return;
    }

    if (legacy.totalReviews > 0 || cachedPrimary.totalReviews > 0) {
      onData(mergeReviewSummaries(cachedPrimary, legacy));
      return;
    }

    try {
      handleFirestoreError(primaryRes.reason, OperationType.GET, path);
    } catch (wrapped) {
      if (onError) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  });

  return () => {
    active = false;
  };
}
