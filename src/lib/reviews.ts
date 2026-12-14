import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  detectPlatform,
  getOrCreateDeviceId,
  getTodayDateKey,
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

    return {
      reviewId,
      deviceId,
      reviewerName,
      rating,
      comment,
      appVersion,
      platform,
      helpfulCount: 0,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `app_reviews/${reviewId}`);
  }
}

export async function markReviewHelpful(reviewId: string): Promise<void> {
  const safeId = sanitizeId(reviewId, 64);
  const path = `app_reviews/${safeId}`;
  try {
    await updateDoc(doc(db, 'app_reviews', safeId), {
      helpfulCount: increment(1),
    });
    saveHelpfulVotedId(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapReviewDoc(
  id: string,
  d: Record<string, unknown>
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
  };
}

export async function fetchRecentReviews(): Promise<AppReviewRecord[]> {
  const path = 'app_reviews';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) =>
      mapReviewDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToRecentReviews(
  onData: (reviews: AppReviewRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'app_reviews';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) =>
          mapReviewDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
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

export function subscribeToReviewSummary(
  onData: (summary: ReviewSummaryData) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'review_stats/summary';
  return onSnapshot(
    doc(db, 'review_stats', 'summary'),
    (snap) => {
      if (!snap.exists()) {
        onData(EMPTY_REVIEW_SUMMARY);
        return;
      }
      const d = snap.data();
      onData({
        totalReviews: Number(d.totalReviews ?? 0),
        ratingSum: Number(d.ratingSum ?? 0),
        star1: Number(d.star1 ?? 0),
        star2: Number(d.star2 ?? 0),
        star3: Number(d.star3 ?? 0),
        star4: Number(d.star4 ?? 0),
        star5: Number(d.star5 ?? 0),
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
