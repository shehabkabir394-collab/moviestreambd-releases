import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Star,
  ThumbsUp,
} from 'lucide-react';
import {
  getTvTrackTag,
  type AppEdition,
  type AppRelease,
} from '../data/releases';
import {
  REVIEW_COMMENT_MAX_LENGTH,
  REVIEW_COMMENT_MIN_LENGTH,
  REVIEW_NAME_MAX_LENGTH,
  REVIEW_NAME_MIN_LENGTH,
  validateReviewInput,
  type AppReviewRecord,
  type ReviewSummaryData,
  type SubmitReviewInput,
} from '../lib/reviews';

interface AppReviewsSectionProps {
  reviews: AppReviewRecord[];
  summary: ReviewSummaryData;
  mobileReleases: AppRelease[];
  tvReleases: AppRelease[];
  edition: AppEdition;
  helpfulVotedIds: string[];
  isLoading: boolean;
  syncError?: string | null;
  onSubmitReview: (input: SubmitReviewInput) => Promise<void>;
  onMarkHelpful: (reviewId: string) => Promise<void>;
  onRefresh: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Excellent',
};

function formatReviewTime(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ms));
}

export function AppReviewsSection({
  reviews,
  summary,
  mobileReleases,
  tvReleases,
  edition,
  helpfulVotedIds,
  isLoading,
  syncError,
  onSubmitReview,
  onMarkHelpful,
  onRefresh,
}: AppReviewsSectionProps) {
  const defaultMobileTag = mobileReleases[0]?.tag || 'v1.0.30';
  const defaultTvTag = getTvTrackTag(tvReleases[0]?.tag || 'v1.0.30');
  const defaultVersion = edition === 'tv' ? defaultTvTag : defaultMobileTag;

  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);

  const validVersions = useMemo(() => {
    const set = new Set<string>();
    for (const rel of mobileReleases) set.add(rel.tag);
    for (const rel of tvReleases) set.add(getTvTrackTag(rel.tag));
    return set;
  }, [mobileReleases, tvReleases]);

  const appVersion =
    selectedVersion && validVersions.has(selectedVersion)
      ? selectedVersion
      : defaultVersion;

  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const [appFilter, setAppFilter] = useState<'all' | 'mobile' | 'tv'>('all');
  const [starFilter, setStarFilter] = useState<number | 'all'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'helpful'>('newest');
  const [votingIds, setVotingIds] = useState<Record<string, boolean>>({});

  // Derive fallback summary from loaded reviews if summary doc hasn't been created yet
  const effectiveSummary = useMemo<ReviewSummaryData>(() => {
    if (summary.totalReviews > 0) return summary;
    if (reviews.length === 0) return summary;

    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of reviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating))) as
        | 1
        | 2
        | 3
        | 4
        | 5;
      counts[clamped] += 1;
      sum += clamped;
    }
    return {
      totalReviews: reviews.length,
      ratingSum: sum,
      star1: counts[1],
      star2: counts[2],
      star3: counts[3],
      star4: counts[4],
      star5: counts[5],
    };
  }, [summary, reviews]);

  const averageRating =
    effectiveSummary.totalReviews > 0
      ? effectiveSummary.ratingSum / effectiveSummary.totalReviews
      : 0;

  const starDistribution = [
    { star: 5, count: effectiveSummary.star5 },
    { star: 4, count: effectiveSummary.star4 },
    { star: 3, count: effectiveSummary.star3 },
    { star: 2, count: effectiveSummary.star2 },
    { star: 1, count: effectiveSummary.star1 },
  ];

  const filteredReviews = useMemo(() => {
    const byApp =
      appFilter === 'all'
        ? reviews
        : reviews.filter((r) =>
            appFilter === 'tv'
              ? r.appVersion.endsWith('-tv')
              : !r.appVersion.endsWith('-tv')
          );

    const byStar =
      starFilter === 'all'
        ? byApp
        : byApp.filter((r) => Math.round(r.rating) === starFilter);

    return [...byStar].sort((a, b) => {
      if (sortBy === 'helpful') {
        if (b.helpfulCount !== a.helpfulCount) {
          return b.helpfulCount - a.helpfulCount;
        }
      }
      return b.createdAtMs - a.createdAtMs;
    });
  }, [reviews, appFilter, starFilter, sortBy]);

  const activeStarValue = hoverRating ?? rating;

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setSubmitSuccess(false);

    const validation = validateReviewInput({
      reviewerName,
      rating,
      comment,
      appVersion,
    });

    if (!validation.valid) {
      setFormError(validation.error || 'Please check your review fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitReview(validation.normalized);
      setReviewerName('');
      setComment('');
      setRating(5);
      setSubmitSuccess(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Missing or insufficient permissions')) {
        setFormError(
          'Reviews require the updated firestore.rules to be published in Firebase Console for this project.'
        );
      } else {
        setFormError(
          err instanceof Error && !msg.startsWith('{')
            ? msg
            : 'Could not submit your review right now. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleHelpfulClick(reviewId: string) {
    if (helpfulVotedIds.includes(reviewId) || votingIds[reviewId]) return;
    setVotingIds((prev) => ({ ...prev, [reviewId]: true }));
    try {
      await onMarkHelpful(reviewId);
    } catch {
      // Keep UI state intact if vote fails due to transient network error
    } finally {
      setVotingIds((prev) => ({ ...prev, [reviewId]: false }));
    }
  }

  return (
    <section
      id="reviews"
      aria-label="App Reviews and Ratings"
      className="scroll-mt-[76px] pt-2 pb-16"
    >
      <div className="mb-6 flex flex-col gap-2">
        <div className="cn-kicker">COMMUNITY FEEDBACK</div>
        <h2 className="font-display text-balance text-[clamp(1.55rem,4.5vw,2.2rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          Ratings &amp; Reviews
        </h2>
      </div>

      <div className="rounded-[22px] border border-[#E8C882]/14 bg-[#11121a] p-6 sm:p-7">
      {/* Section Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-white/[0.085]">
        <div>
          <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
            Community Reviews
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            Feedback for MovieStream BD Phone App &amp; Android TV App
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="Refresh reviews"
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.12] bg-[#171923] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-[#E8C882]/40 hover:text-[#F4DFB0] disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[38px]"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {syncError ? (
        <p
          role="status"
          className="mt-5 rounded-lg border border-amber-400/20 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200"
        >
          {syncError}
        </p>
      ) : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Rating Summary + Write a Review Form */}
        <div className="lg:col-span-5 space-y-6">
          {/* Rating Summary */}
          <div className="flex items-center gap-6">
            <div className="shrink-0">
              <div className="font-display text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {averageRating > 0 ? averageRating.toFixed(1) : '0.0'}
              </div>
              <div
                className="mt-1.5 flex items-center gap-0.5"
                aria-label={`Average rating ${averageRating.toFixed(1)} out of 5`}
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = star <= Math.round(averageRating);
                  return (
                    <Star
                      key={star}
                      className={`h-4 w-4 ${
                        filled
                          ? 'fill-[#E8C882] text-[#E8C882]'
                          : 'text-zinc-600'
                      }`}
                      aria-hidden="true"
                    />
                  );
                })}
              </div>
              <div className="mt-1 text-xs text-zinc-400 tabular-nums">
                {effectiveSummary.totalReviews.toLocaleString()}{' '}
                {effectiveSummary.totalReviews === 1 ? 'review' : 'reviews'}
              </div>
            </div>

            <div className="flex-1 space-y-1.5">
              {starDistribution.map((row) => {
                const pct =
                  effectiveSummary.totalReviews > 0
                    ? Math.round(
                        (row.count / effectiveSummary.totalReviews) * 100
                      )
                    : 0;
                return (
                  <div
                    key={row.star}
                    className="flex items-center gap-2 text-xs tabular-nums"
                  >
                    <span className="w-4 text-right font-mono text-zinc-400">
                      {row.star}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-[#E8C882] transition-[width] duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-zinc-500">
                      {row.count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Write a Review Form */}
          <form
            onSubmit={handleFormSubmit}
            className="border-t border-white/10 pt-6 space-y-4"
            noValidate
          >
            <div className="flex items-center gap-2">
              <MessageSquarePlus
                className="h-4 w-4 text-[#E8C882]"
                aria-hidden="true"
              />
              <h3 className="font-display text-lg font-bold text-white">
                Write a Review
              </h3>
            </div>

            {/* Interactive Star Rating Selector */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-300">
                  Your Rating
                </span>
                <span className="text-xs font-medium text-[#F4DFB0] tabular-nums">
                  {activeStarValue} / 5 · {RATING_LABELS[activeStarValue]}
                </span>
              </div>
              <div
                className="mt-2 flex items-center gap-1.5"
                role="radiogroup"
                aria-label="Star rating"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const isActive = star <= activeStarValue;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      aria-label={`Rate ${star} out of 5 stars`}
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(null)}
                      className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/10 bg-[#07070b] transition-colors hover:border-[#E8C882]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882]"
                    >
                      <Star
                        className={`h-5 w-5 transition-colors ${
                          isActive
                            ? 'fill-[#E8C882] text-[#E8C882]'
                            : 'text-zinc-600'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="review-name"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="review-name"
                  type="text"
                  required
                  minLength={REVIEW_NAME_MIN_LENGTH}
                  maxLength={REVIEW_NAME_MAX_LENGTH}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g. Tariqul Islam"
                  className="w-full rounded-[10px] border border-white/10 bg-[#07070b] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#E8C882] focus:outline-none focus:ring-1 focus:ring-[#E8C882]"
                />
              </div>

              <div>
                <label
                  htmlFor="review-version"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  App &amp; Version
                </label>
                <select
                  id="review-version"
                  value={appVersion}
                  onChange={(e) => setSelectedVersion(e.target.value)}
                  className="w-full rounded-[10px] border border-white/10 bg-[#07070b] px-3 py-2.5 font-mono text-sm text-white focus:border-[#E8C882] focus:outline-none focus:ring-1 focus:ring-[#E8C882]"
                >
                  <optgroup label="Phone App">
                    {mobileReleases.map((rel) => (
                      <option key={`m-${rel.tag}`} value={rel.tag}>
                        {rel.tag} (Phone)
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Android TV App">
                    {tvReleases.map((rel) => {
                      const tvTag = getTvTrackTag(rel.tag);
                      return (
                        <option key={`tv-${tvTag}`} value={tvTag}>
                          {rel.tag} (Android TV)
                        </option>
                      );
                    })}
                  </optgroup>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="review-comment"
                  className="text-xs font-medium text-zinc-300"
                >
                  Review Comment
                </label>
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {comment.length}/{REVIEW_COMMENT_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="review-comment"
                required
                rows={3}
                minLength={REVIEW_COMMENT_MIN_LENGTH}
                maxLength={REVIEW_COMMENT_MAX_LENGTH}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share how streaming quality, Bangla natok, live sports, or APK speed works on your phone or Android TV..."
                className="w-full resize-y rounded-[10px] border border-white/10 bg-[#07070b] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#E8C882] focus:outline-none focus:ring-1 focus:ring-[#E8C882]"
              />
            </div>

            {formError ? (
              <p
                role="alert"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                {formError}
              </p>
            ) : null}

            {submitSuccess ? (
              <p
                role="status"
                className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Thank you! Your review is now live.</span>
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-[#ff8b94]/30 bg-[#E50914] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#FF2D3E] disabled:opacity-60 min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882] whitespace-nowrap"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{isSubmitting ? 'Posting Review...' : 'Post Review'}</span>
            </button>
          </form>
        </div>

        {/* Right Column: Filter Controls + Live Community Reviews List */}
        <div className="lg:col-span-7 lg:border-l lg:border-white/[0.085] lg:pl-8">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.085]">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-1 rounded-[10px] bg-[#07070b] p-1 border border-[#E8C882]/15"
                role="group"
                aria-label="Filter reviews by app edition"
              >
                {(
                  [
                    ['all', 'All Apps'],
                    ['mobile', 'Phone'],
                    ['tv', 'Android TV'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAppFilter(value)}
                    className={`rounded-[7px] px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      appFilter === value
                        ? 'bg-[#E8C882] text-[#0b0a07]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div
                className="flex flex-wrap items-center gap-1 rounded-[10px] bg-[#07070b] p-1 border border-white/10"
                role="group"
                aria-label="Filter reviews by rating"
              >
                {(['all', 5, 4, 3, 2, 1] as const).map((option) => {
                  const isSelected = starFilter === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStarFilter(option)}
                      className={`rounded-[7px] px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#E8C882]/15 text-[#F4DFB0]'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {option === 'all' ? 'All' : `${option}★`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="flex items-center gap-1 rounded-[10px] bg-[#07070b] p-1 border border-white/10"
              role="group"
              aria-label="Sort reviews"
            >
              <button
                type="button"
                onClick={() => setSortBy('newest')}
                className={`rounded-[7px] px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sortBy === 'newest'
                    ? 'bg-[#E8C882]/15 text-[#F4DFB0]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Newest
              </button>
              <button
                type="button"
                onClick={() => setSortBy('helpful')}
                className={`rounded-[7px] px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sortBy === 'helpful'
                    ? 'bg-[#E8C882]/15 text-[#F4DFB0]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Most Helpful
              </button>
            </div>
          </div>

          {isLoading && reviews.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Loading community reviews...
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-200">
                {reviews.length === 0
                  ? 'No reviews yet — be the first to review MovieStream BD!'
                  : 'No matching reviews for the selected filters.'}
              </p>
              <p className="text-xs text-zinc-400">
                {reviews.length === 0
                  ? 'Use the form on the left to share your feedback.'
                  : 'Try switching the app or star filter above to view all reviews.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-[540px] overflow-y-auto pr-1">
              {filteredReviews.map((review) => {
                const hasVoted = helpfulVotedIds.includes(review.reviewId);
                const isVoting = Boolean(votingIds[review.reviewId]);
                const isTvReview = review.appVersion.endsWith('-tv');
                return (
                  <article key={review.reviewId} className="py-5 first:pt-4 last:pb-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-bold text-white">
                          {review.reviewerName}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                          <span className="inline-flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`h-3.5 w-3.5 ${
                                  star <= review.rating
                                    ? 'fill-[#E8C882] text-[#E8C882]'
                                    : 'text-zinc-700'
                                }`}
                                aria-hidden="true"
                              />
                            ))}
                          </span>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="font-mono text-zinc-300">
                            {review.appVersion}
                          </span>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span>{isTvReview ? 'Android TV' : 'Phone'}</span>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="tabular-nums">
                            {formatReviewTime(review.createdAtMs)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleHelpfulClick(review.reviewId)}
                        disabled={hasVoted || isVoting}
                        aria-label={`Mark review by ${review.reviewerName} as helpful`}
                        className={`inline-flex items-center gap-1.5 rounded-[9px] border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          hasVoted
                            ? 'border-[#E8C882]/40 bg-[#E8C882]/10 text-[#F4DFB0]'
                            : 'border-white/10 bg-[#171923] text-zinc-300 hover:border-[#E8C882]/35 hover:text-[#F4DFB0]'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Helpful ({review.helpfulCount})</span>
                      </button>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-zinc-300 break-words">
                      {review.comment}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </div>
    </section>
  );
}
