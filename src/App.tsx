import { useCallback, useEffect, useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { ScreenshotShowcase } from './components/ScreenshotShowcase';
import { LightboxModal } from './components/LightboxModal';
import { ReleaseDetails } from './components/ReleaseDetails';
import { AppAnalyticsCard } from './components/AppAnalyticsCard';
import { AppReviewsSection } from './components/AppReviewsSection';
import {
  EMPTY_REVIEW_SUMMARY,
  fetchRecentReviews,
  getHelpfulVotedIds,
  markReviewHelpful,
  submitAppReview,
  subscribeToRecentReviews,
  subscribeToReviewSummary,
  type AppReviewRecord,
  type ReviewSummaryData,
  type SubmitReviewInput,
} from './lib/reviews';
import {
  fetchActivityCounts,
  fetchRecentDownloadEvents,
  fetchReleaseStatsMap,
  getTodayDateKey,
  recordApkDownload,
  registerDeviceHeartbeat,
  subscribeToAnalyticsOverview,
  subscribeToDailyStats,
  type ActivityCountsData,
  type AnalyticsOverviewData,
  type DailyStatsData,
  type DownloadEventRecord,
  type DownloadSource,
} from './lib/analytics';
import {
  formatMegabytes,
  GITHUB_RELEASES_API,
  GITHUB_RELEASES_URL,
  LATEST_DIRECT_APK_URL,
  PREVIEW_SLIDES,
  SEED_RELEASES,
  type AppRelease,
} from './data/releases';

interface GitHubAssetResponse {
  name?: string;
  size?: number;
  download_count?: number;
  browser_download_url?: string;
  digest?: string | null;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  published_at?: string;
  body?: string;
  html_url?: string;
  draft?: boolean;
  assets?: GitHubAssetResponse[];
}

const FEATURES = [
  {
    index: '01',
    title: 'Live Sports & Regional Platforms',
    description:
      'Stream Chorki, Bongo, Hoichoi, C-Drama, J-Drama, and live football fixtures including LaLiga and Serie A right from the home hub.',
    span: 'md:col-span-7',
  },
  {
    index: '02',
    title: 'Last 24h Updates & A–Z Catalog',
    description:
      'Discover fresh 1080p uploads, Trending Top 10 charts, Hindi dubbed WEB-DL releases, and filter the full catalog alphabetically.',
    span: 'md:col-span-5',
  },
  {
    index: '03',
    title: 'Offline Saves & JSON Backup',
    description:
      'Save titles offline, organize Favorites and Watch Later shelves, and back up or restore your entire library in one JSON file.',
    span: 'md:col-span-5',
  },
  {
    index: '04',
    title: 'Family Safe & Stream Controls',
    description:
      'Switch catalog language, enable Family Safe Mode, lock default 1080p/4K stream quality, or request missing titles directly.',
    span: 'md:col-span-7',
  },
];

const INSTALL_STEPS = [
  {
    step: '1',
    title: 'Download the APK',
    description:
      'Tap Download MovieStream BD APK above. The universal build is ~5.1 MB and downloads in a few seconds.',
    bangla: 'উপরের Download APK বাটনে ট্যাপ করে ফাইলটি ডাউনলোড করুন।',
  },
  {
    step: '2',
    title: 'Allow Unknown Sources (Once)',
    description:
      'Open the downloaded .apk file and allow Chrome or Files permission to install apps when Android prompts.',
    bangla: 'ফাইলটি খুলে অজানা উৎস (Unknown Sources) থেকে ইনস্টলের অনুমতি দিন।',
  },
  {
    step: '3',
    title: 'Install & Watch',
    description:
      'Tap Install (or Update if you already have MovieStream BD installed — your watchlist and saved library stay safe).',
    bangla: 'Install বাটনে ট্যাপ করে অ্যাপটি ওপেন করুন এবং উপভোগ করুন।',
  },
];

const RELEASES_CACHE_KEY = 'msbd_cached_releases_v1';

function getInitialReleases(): AppRelease[] {
  try {
    const raw = localStorage.getItem(RELEASES_CACHE_KEY);
    if (!raw) return SEED_RELEASES;
    const parsed = JSON.parse(raw) as AppRelease[];
    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed[0]?.tag) {
      return SEED_RELEASES;
    }
    const cachedDate = Date.parse(parsed[0].publishedAt || '') || 0;
    const seedDate = Date.parse(SEED_RELEASES[0].publishedAt || '') || 0;
    return cachedDate >= seedDate ? parsed : SEED_RELEASES;
  } catch {
    return SEED_RELEASES;
  }
}

export default function App() {
  const [releases, setReleases] = useState<AppRelease[]>(getInitialReleases);
  const [selectedTag, setSelectedTag] = useState<string>(() => getInitialReleases()[0].tag);
  const [isLiveSynced, setIsLiveSynced] = useState<boolean>(false);
  const [isSyncingReleases, setIsSyncingReleases] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [overview, setOverview] = useState<AnalyticsOverviewData>({
    totalDownloads: 0,
    uniqueDevices: 0,
  });
  const [todayKey] = useState<string>(() => getTodayDateKey());
  const [dailyStats, setDailyStats] = useState<DailyStatsData>({
    dateKey: todayKey,
    downloads: 0,
    newDevices: 0,
    activeDevices: 0,
  });
  const [activity, setActivity] = useState<ActivityCountsData>({
    activeNow: 0,
    active24h: 0,
  });
  const [releaseStatsMap, setReleaseStatsMap] = useState<Record<string, number>>(
    {}
  );
  const [recentEvents, setRecentEvents] = useState<DownloadEventRecord[]>([]);
  const [isRefreshingAnalytics, setIsRefreshingAnalytics] =
    useState<boolean>(false);
  const [analyticsSyncError, setAnalyticsSyncError] = useState<string | null>(
    null
  );

  const [reviews, setReviews] = useState<AppReviewRecord[]>([]);
  const [reviewSummary, setReviewSummary] = useState<ReviewSummaryData>(
    EMPTY_REVIEW_SUMMARY
  );
  const [helpfulVotedIds, setHelpfulVotedIds] = useState<string[]>(() =>
    getHelpfulVotedIds()
  );
  const [isLoadingReviews, setIsLoadingReviews] = useState<boolean>(true);
  const [reviewsSyncError, setReviewsSyncError] = useState<string | null>(null);

  const refreshAnalyticsSnapshots = useCallback(async () => {
    setIsRefreshingAnalytics(true);
    try {
      const [activityCounts, perRelease, events] = await Promise.all([
        fetchActivityCounts(),
        fetchReleaseStatsMap(),
        fetchRecentDownloadEvents(),
      ]);
      setActivity(activityCounts);
      setReleaseStatsMap(perRelease);
      setRecentEvents(events);
      setAnalyticsSyncError(null);
    } catch {
      setAnalyticsSyncError(
        'Live analytics temporarily unavailable — APK downloads remain active.'
      );
    } finally {
      setIsRefreshingAnalytics(false);
    }
  }, []);

  const refreshReviews = useCallback(async () => {
    setIsLoadingReviews(true);
    try {
      const latestReviews = await fetchRecentReviews();
      setReviews(latestReviews);
      setReviewsSyncError(null);
    } catch {
      setReviewsSyncError(
        'Unable to sync live reviews right now. Please try again shortly.'
      );
    } finally {
      setIsLoadingReviews(false);
    }
  }, []);

  useEffect(() => {
    const handleSyncError = () => {
      setAnalyticsSyncError(
        'Live analytics temporarily unavailable — APK downloads remain active.'
      );
    };

    const unsubOverview = subscribeToAnalyticsOverview((data) => {
      setOverview(data);
      setAnalyticsSyncError(null);
    }, handleSyncError);

    const unsubDaily = subscribeToDailyStats(
      todayKey,
      (data) => {
        setDailyStats(data);
        setAnalyticsSyncError(null);
      },
      handleSyncError
    );

    const unsubReviews = subscribeToRecentReviews(
      (items) => {
        setReviews(items);
        setIsLoadingReviews(false);
        setReviewsSyncError(null);
      },
      (err) => {
        setIsLoadingReviews(false);
        if (err.message.includes('Missing or insufficient permissions')) {
          setReviewsSyncError(
            'Publish the updated firestore.rules in Firebase Console (isometric-discovery-kkpm1) to enable live reviews.'
          );
        } else {
          setReviewsSyncError(
            'Live reviews are temporarily unavailable — please try again shortly.'
          );
        }
      }
    );

    const unsubReviewSummary = subscribeToReviewSummary(
      (summary) => {
        setReviewSummary(summary);
      },
      () => {
        // Fallback summary computed client-side from reviews
      }
    );

    registerDeviceHeartbeat()
      .catch(() => {})
      .finally(() => {
        void refreshAnalyticsSnapshots();
      });

    return () => {
      unsubOverview();
      unsubDaily();
      unsubReviews();
      unsubReviewSummary();
    };
  }, [todayKey, refreshAnalyticsSnapshots]);

  const handleTrackDownload = useCallback(
    (tag: string, source: DownloadSource) => {
      void recordApkDownload(tag, source)
        .then(() => refreshAnalyticsSnapshots())
        .catch(() => {});
    },
    [refreshAnalyticsSnapshots]
  );

  const handleSubmitReview = useCallback(async (input: SubmitReviewInput) => {
    await submitAppReview(input);
    setReviewsSyncError(null);
  }, []);

  const handleMarkHelpful = useCallback(async (reviewId: string) => {
    await markReviewHelpful(reviewId);
    setHelpfulVotedIds(getHelpfulVotedIds());
  }, []);

  const parseGitHubPayload = useCallback(
    (data: GitHubReleaseResponse[]): AppRelease[] => {
      return data
        .filter((item) => !item.draft && item.tag_name)
        .sort(
          (a, b) =>
            (Date.parse(b.published_at || '') || 0) -
            (Date.parse(a.published_at || '') || 0)
        )
        .slice(0, 6)
        .map((item) => {
          const assets = Array.isArray(item.assets) ? item.assets : [];
          const apkAssets = assets.filter((a) =>
            a.name?.toLowerCase().endsWith('.apk')
          );
          const latestAsset =
            apkAssets.find((a) => a.name?.toLowerCase().includes('latest.apk')) ??
            apkAssets[0] ??
            assets[0];
          const versionedAsset =
            apkAssets.find(
              (a) => !a.name?.toLowerCase().includes('latest.apk')
            ) ?? latestAsset;

          const totalDownloads = assets.reduce(
            (sum, a) => sum + (a.download_count ?? 0),
            0
          );
          const rawDigest = versionedAsset?.digest ?? latestAsset?.digest ?? '';
          const sha256 = rawDigest.replace(/^sha256:/i, '');

          return {
            tag: item.tag_name ?? 'v1.0.0',
            name: item.name || `MovieStream BD ${item.tag_name}`,
            publishedAt: item.published_at || '',
            notes: (item.body || 'Automated Android APK build.').trim(),
            htmlUrl: item.html_url || GITHUB_RELEASES_URL,
            latestApkUrl:
              latestAsset?.browser_download_url || LATEST_DIRECT_APK_URL,
            versionedApkUrl:
              versionedAsset?.browser_download_url ||
              latestAsset?.browser_download_url ||
              LATEST_DIRECT_APK_URL,
            sizeBytes: versionedAsset?.size ?? latestAsset?.size ?? 2105124,
            totalDownloads,
            sha256,
          };
        });
    },
    []
  );

  const applySyncedReleases = useCallback((parsed: AppRelease[]) => {
    if (parsed.length === 0) return;
    setReleases((prev) => {
      const prevLatestTag = prev[0]?.tag;
      setSelectedTag((current) =>
        current === prevLatestTag || !parsed.some((item) => item.tag === current)
          ? parsed[0].tag
          : current
      );
      return parsed;
    });
    setIsLiveSynced(true);
    try {
      localStorage.setItem(RELEASES_CACHE_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const syncReleases = useCallback(
    async (force = false, signal?: AbortSignal) => {
      setIsSyncingReleases(true);
      try {
        // 1. Try local full-stack proxy (/api/releases) — avoids client-side GitHub rate limits
        try {
          const proxyRes = await fetch(
            `./api/releases${force ? '?force=1' : ''}`,
            {
              signal,
              cache: 'no-store',
              headers: { Accept: 'application/json' },
            }
          );
          if (proxyRes.ok) {
            const ct = proxyRes.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              const payload = (await proxyRes.json()) as {
                ok?: boolean;
                releases?: AppRelease[];
              };
              if (
                payload?.ok &&
                Array.isArray(payload.releases) &&
                payload.releases.length > 0
              ) {
                applySyncedReleases(payload.releases);
                return;
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

        // 2. Fallback to GitHub REST API directly (for static hosting like GitHub Pages)
        try {
          const ghRes = await fetch(GITHUB_RELEASES_API, {
            signal,
            cache: 'no-store',
            headers: { Accept: 'application/vnd.github+json' },
          });
          if (ghRes.ok) {
            const data = (await ghRes.json()) as GitHubReleaseResponse[] | null;
            if (Array.isArray(data) && data.length > 0) {
              const parsed = parseGitHubPayload(data);
              if (parsed.length > 0) {
                applySyncedReleases(parsed);
                return;
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

        // 3. Fallback to CI-baked static snapshot (./releases.json) if available
        try {
          const snapRes = await fetch('./releases.json', {
            signal,
            cache: 'no-store',
          });
          if (snapRes.ok) {
            const ct = snapRes.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              const data = (await snapRes.json()) as GitHubReleaseResponse[] | null;
              if (Array.isArray(data) && data.length > 0) {
                const parsed = parseGitHubPayload(data);
                if (parsed.length > 0) {
                  applySyncedReleases(parsed);
                }
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }
      } catch {
        // Keep cached/seeded real release data silently
      } finally {
        setIsSyncingReleases(false);
      }
    },
    [applySyncedReleases, parseGitHubPayload]
  );

  useEffect(() => {
    const controller = new AbortController();
    let lastCheckedAt = Date.now();

    void syncReleases(false, controller.signal);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastCheckedAt = Date.now();
        void syncReleases(false, controller.signal);
      }
    }, 60_000);

    const handleResumeSync = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastCheckedAt < 15_000) return;
      lastCheckedAt = now;
      void syncReleases(false, controller.signal);
    };

    document.addEventListener('visibilitychange', handleResumeSync);
    window.addEventListener('focus', handleResumeSync);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleResumeSync);
      window.removeEventListener('focus', handleResumeSync);
    };
  }, [syncReleases]);

  const latestRelease = releases[0];
  const latestSize = formatMegabytes(latestRelease.sizeBytes);

  return (
    <div id="top" className="min-h-screen bg-[#09090B] text-zinc-100">
      <Navbar
        latestDownloadUrl={latestRelease.latestApkUrl}
        onDownloadClick={() => handleTrackDownload(latestRelease.tag, 'navbar')}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-20 space-y-14">
        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#16161C] via-[#101014] to-[#0C0C0F] px-6 py-12 sm:px-10 sm:py-16 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-64 w-[520px] rounded-full bg-[#E50914]/15 blur-3xl"
          />

          <div className="relative mx-auto flex max-w-2xl flex-col items-center">
            {/* Official MovieStreamBD Dashed-Orbit Play Emblem */}
            <div
              aria-hidden="true"
              className="mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-[#0D101B] shadow-[0_14px_40px_rgba(229,9,20,0.22)]"
            >
              <svg
                width="62"
                height="62"
                viewBox="0 0 80 80"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Outer crimson dashed ring */}
                <ellipse
                  cx="40"
                  cy="40"
                  rx="30"
                  ry="27"
                  transform="rotate(-12 40 40)"
                  stroke="#E50914"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeDasharray="18 10"
                />
                {/* Inner subtle white dashed accent ring */}
                <ellipse
                  cx="40"
                  cy="40"
                  rx="24.5"
                  ry="22"
                  transform="rotate(-12 40 40)"
                  stroke="#F4F4F5"
                  strokeOpacity="0.85"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeDasharray="8 11"
                  strokeDashoffset="5"
                />
                {/* Rounded square play frame */}
                <rect
                  x="24"
                  y="25"
                  width="32"
                  height="30"
                  rx="7.5"
                  transform="rotate(-6 40 40)"
                  fill="#0B0E18"
                  stroke="#E50914"
                  strokeWidth="2.8"
                />
                {/* Center Play Triangle */}
                <path
                  d="M35.5 32.8C35.5 31.9 36.5 31.35 37.28 31.82L47.85 38.22C48.6 38.67 48.6 39.77 47.85 40.22L37.28 46.62C36.5 47.09 35.5 46.54 35.5 45.64V32.8Z"
                  fill="#E50914"
                />
              </svg>
            </div>

            {/* Clean unboxed typographic metadata */}
            <p className="text-xs sm:text-sm font-medium text-zinc-400 tabular-nums">
              <span>Official Android Release</span>
              <span aria-hidden="true" className="mx-2 text-zinc-600">
                ·
              </span>
              <span className="font-mono text-zinc-200">{latestRelease.tag}</span>
              <span aria-hidden="true" className="mx-2 text-zinc-600">
                ·
              </span>
              <span className="font-mono text-zinc-200">{latestSize}</span>
            </p>

            <h1 className="mt-3 font-display text-[clamp(2.25rem,4.5vw,3.75rem)] font-extrabold tracking-tight text-white leading-[1.08] text-balance">
              MovieStream<span className="text-[#E50914]">BD</span>
            </h1>

            <div className="mt-2.5 flex items-center gap-3 text-xs sm:text-sm font-medium tracking-wide text-zinc-300">
              <span className="h-px w-8 bg-white/20" aria-hidden="true" />
              <span>Watch · Stream · Enjoy</span>
              <span className="h-px w-8 bg-white/20" aria-hidden="true" />
            </div>

            <p className="mt-4 max-w-xl text-base sm:text-lg text-zinc-300 leading-relaxed">
              Movies, Web Series, Chorki &amp; Hoichoi originals, K-Drama, anime
              and Live Sports in one lightweight 1080p/4K Android cinema app.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href={latestRelease.latestApkUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleTrackDownload(latestRelease.tag, 'hero')}
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#E50914] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] min-h-[46px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>
                  Download MovieStream BD APK ({latestRelease.tag} · {latestSize})
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* 4-Column Quick Specs Strip */}
        <section
          aria-label="App Specifications"
          className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-white/10 rounded-2xl border border-white/10 bg-[#121216]"
        >
          <div className="p-5 text-center">
            <div className="font-mono text-xl font-bold text-white tabular-nums">
              {latestSize}
            </div>
            <div className="mt-1 text-xs text-zinc-400">Lightweight APK</div>
          </div>

          <div className="p-5 text-center">
            <div className="font-mono text-xl font-bold text-white tabular-nums">
              {latestRelease.tag}
            </div>
            <div className="mt-1 text-xs text-zinc-400">Latest Build</div>
          </div>

          <div className="p-5 text-center">
            <div className="font-display text-xl font-bold text-white">
              Android 7+
            </div>
            <div className="mt-1 text-xs text-zinc-400">Fast &amp; Smooth</div>
          </div>

          <div className="p-5 text-center">
            <div className="inline-flex items-center justify-center gap-1.5 font-display text-xl font-bold text-emerald-400">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              <span>Verified</span>
            </div>
            <div className="mt-1 text-xs text-zinc-400">SHA-256 Signed APK</div>
          </div>
        </section>

        {/* Community Ratings & App Reviews */}
        <AppReviewsSection
          reviews={reviews}
          summary={reviewSummary}
          releases={releases}
          helpfulVotedIds={helpfulVotedIds}
          isLoading={isLoadingReviews}
          syncError={reviewsSyncError}
          onSubmitReview={handleSubmitReview}
          onMarkHelpful={handleMarkHelpful}
          onRefresh={() => void refreshReviews()}
        />

        {/* Play-Store-Style Phone Previews using user's real screenshots */}
        <ScreenshotShowcase
          slides={PREVIEW_SLIDES}
          onSelectSlide={(index) => setLightboxIndex(index)}
        />

        {/* App Details, SHA-256 & Live Release History */}
        <ReleaseDetails
          releases={releases}
          selectedTag={selectedTag}
          onSelectTag={setSelectedTag}
          isLiveSynced={isLiveSynced}
          isSyncing={isSyncingReleases}
          onSyncReleases={() => void syncReleases(true)}
          releaseStatsMap={releaseStatsMap}
          onDownloadRelease={(tag) => handleTrackDownload(tag, 'release_details')}
        />

        {/* Live Firebase App Analytics Dashboard */}
        <AppAnalyticsCard
          overview={overview}
          dailyStats={dailyStats}
          activity={activity}
          releaseStatsMap={releaseStatsMap}
          releases={releases}
          recentEvents={recentEvents}
          isRefreshing={isRefreshingAnalytics}
          syncError={analyticsSyncError}
          onRefresh={() => {
            void registerDeviceHeartbeat(true)
              .catch(() => {})
              .finally(() => refreshAnalyticsSnapshots());
          }}
        />

        {/* Why MovieStream BD — Asymmetric Bento Grid */}
        <section id="features" className="scroll-mt-20 space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Why MovieStream BD?
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Built for fast streaming, offline caching, and zero clutter
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {FEATURES.map((item) => (
              <article
                key={item.index}
                className={`${item.span} rounded-2xl border border-white/10 bg-[#121216] p-6`}
              >
                <div className="font-mono text-xs font-medium text-zinc-500 tabular-nums">
                  {item.index}.
                </div>
                <h3 className="mt-2 font-display text-lg font-bold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Bilingual Install Guide */}
        <section
          id="install"
          className="scroll-mt-20 rounded-2xl border border-white/10 bg-[#121216] p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5 border-b border-white/10">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              How to Install
            </h2>
            <span className="text-sm font-medium text-zinc-400">
              ইনস্টল করার নিয়ম
            </span>
          </div>

          <div className="divide-y divide-white/10">
            {INSTALL_STEPS.map((item) => (
              <div key={item.step} className="flex items-start gap-4 py-5 first:pt-5 last:pb-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 font-mono text-sm font-bold text-white tabular-nums">
                  {item.step}
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    {item.step === '1'
                      ? `Tap Download MovieStream BD APK above. The universal build is ${latestSize} and downloads in a few seconds.`
                      : item.description}
                  </p>
                  <p className="text-xs text-zinc-400">{item.bangla}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-8 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <span>MovieStream BD Official · Safe, Fast &amp; Lightweight Android Release</span>
        </div>
      </footer>

      <LightboxModal
        slides={PREVIEW_SLIDES}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={(next) => setLightboxIndex(next)}
      />
    </div>
  );
}
