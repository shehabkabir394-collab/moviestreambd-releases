import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  Copy,
  Download,
  Megaphone,
  PauseCircle,
  Smartphone,
  Tv,
} from 'lucide-react';
import { Navbar } from './components/Navbar';
import { PlatformDownloadSection } from './components/PlatformDownloadSection';
import { ScreenshotShowcase } from './components/ScreenshotShowcase';
import { LightboxModal } from './components/LightboxModal';
import { ReleaseDetails } from './components/ReleaseDetails';
import { AppReviewsSection } from './components/AppReviewsSection';
import { AdminPanel } from './components/AdminPanel';
import { auth } from './lib/firebase';
import {
  fetchPortalConfig,
  getCachedPortalConfig,
  isOwnerAdminUser,
  type PortalConfigData,
} from './lib/admin';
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
  ANALYTICS_CACHE_TTL_MS,
  fetchActivityCounts,
  fetchOverviewAndDailyStats,
  fetchRecentDownloadEvents,
  fetchReleaseStatsMap,
  getCachedAnalyticsSnapshot,
  getTodayDateKey,
  recordApkDownload,
  registerDeviceHeartbeat,
  saveCachedAnalyticsSnapshot,
  type ActivityCountsData,
  type AnalyticsOverviewData,
  type DailyStatsData,
  type DownloadEventRecord,
  type DownloadSource,
} from './lib/analytics';
import {
  formatMegabytes,
  getReleaseApkInfo,
  GITHUB_RELEASES_API,
  GITHUB_RELEASES_URL,
  isTvAssetName,
  LATEST_DIRECT_APK_URL,
  PREVIEW_SLIDES,
  SEED_RELEASES,
  SEED_TV_RELEASES,
  type AppEdition,
  type AppRelease,
} from './data/releases';
import { TV_HOME_PREVIEW_IMAGE, TV_PREVIEW_SLIDES } from './data/tvPreviews';
import {
  copyTextToClipboard,
  getApkFilename,
  resolveAbsoluteUrl,
} from './lib/download';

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

const PHONE_FEATURES = [
  {
    index: '01',
    title: 'Live Sports & Regional Platforms',
    description:
      'Stream Chorki, Bongo, Hoichoi, C-Drama, J-Drama, and live football fixtures including LaLiga and Serie A right from the mobile hub.',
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
      'Save titles offline, organize Favorites and Watch Later shelves, and back up or restore your entire phone library in one JSON file.',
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

const TV_FEATURES = [
  {
    index: '01',
    title: '10-Foot Leanback Home Hub',
    description:
      'Built from the ground up for large TV screens with bold focus highlights across Chorki, Hoichoi, Bangla Natok, K-Drama, and Live Sports.',
    span: 'md:col-span-7',
  },
  {
    index: '02',
    title: 'D-Pad & Remote Control Ready',
    description:
      'Navigate categories, search titles, switch episodes, and adjust playback effortlessly with any Android TV, Mi Box, or Fire TV remote.',
    span: 'md:col-span-5',
  },
  {
    index: '03',
    title: '1080p & 4K Big-Screen Player',
    description:
      'Hardware-accelerated video playback with instant resolution switching, Bangla/English subtitles, and multi-audio track support.',
    span: 'md:col-span-5',
  },
  {
    index: '04',
    title: 'Easy Downloader & Box Sideloading',
    description:
      'Install directly on Android TV, Google TV, Mi TV Stick, or TV Boxes using Downloader link copy or Send Files to TV.',
    span: 'md:col-span-7',
  },
];

const INSTALL_STEPS = [
  {
    step: '1',
    title: 'Download the Phone APK',
    description:
      'Tap Download Phone APK above. The mobile build downloads directly in a few seconds.',
    bangla: 'উপরের Download Phone APK বাটনে ট্যাপ করে ফাইলটি ডাউনলোড করুন।',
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

const TV_INSTALL_STEPS = [
  {
    step: '1',
    title: 'Download TV APK or Copy Link',
    description:
      'Download the Android TV APK on your phone, or click Copy TV Link above and paste it into the Downloader app on your Android TV / Fire TV.',
    bangla: 'ফোনে TV APK ডাউনলোড করুন অথবা Copy TV Link চেপে টিভির Downloader অ্যাপে পেস্ট করুন।',
  },
  {
    step: '2',
    title: 'Send to TV & Allow Unknown Apps',
    description:
      'Transfer via Send Files to TV or a USB pen drive, then enable Install unknown apps for Downloader / File Manager in TV Settings → Security.',
    bangla: 'Send Files to TV বা পেনড্রাইভে টিভিতে পাঠান এবং TV Settings থেকে Install unknown apps অনুমতি দিন।',
  },
  {
    step: '3',
    title: 'Install & Stream on Big Screen',
    description:
      'Open the .apk from your TV File Manager or Downloader, select Install, and enjoy 1080p/4K movies and Live Sports with your TV remote.',
    bangla: 'টিভির ফাইল ম্যানেজার থেকে APK ইনস্টল করে টিভি রিমোট দিয়েই বড় পর্দায় উপভোগ করুন।',
  },
];

const MOBILE_CACHE_KEY = 'msbd_cached_mobile_releases_v3';
const TV_CACHE_KEY = 'msbd_cached_tv_releases_v3';

function getInitialMobileReleases(): AppRelease[] {
  try {
    const raw = localStorage.getItem(MOBILE_CACHE_KEY);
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

function getInitialTvReleases(): AppRelease[] {
  try {
    const raw = localStorage.getItem(TV_CACHE_KEY);
    if (!raw) return SEED_TV_RELEASES;
    const parsed = JSON.parse(raw) as AppRelease[];
    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed[0]?.tag) {
      return SEED_TV_RELEASES;
    }
    return parsed;
  } catch {
    return SEED_TV_RELEASES;
  }
}

export default function App() {
  const [mobileReleases, setMobileReleases] = useState<AppRelease[]>(
    getInitialMobileReleases
  );
  const [tvReleases, setTvReleases] = useState<AppRelease[]>(
    getInitialTvReleases
  );
  const [selectedMobileTag, setSelectedMobileTag] = useState<string>(
    () => getInitialMobileReleases()[0].tag
  );
  const [selectedTvTag, setSelectedTvTag] = useState<string>(
    () => getInitialTvReleases()[0].tag
  );
  const [edition, setEdition] = useState<AppEdition>('mobile');
  const [copiedHeroTvLink, setCopiedHeroTvLink] = useState<boolean>(false);
  const [isLiveSynced, setIsLiveSynced] = useState<boolean>(false);
  const [isSyncingReleases, setIsSyncingReleases] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.hash === '#admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1'
    );
  });
  const [portalConfig, setPortalConfig] = useState<PortalConfigData>(
    getCachedPortalConfig
  );
  const hasAppliedDefaultEditionRef = useRef<boolean>(false);

  const [todayKey] = useState<string>(() => getTodayDateKey());
  const [activity, setActivity] = useState<ActivityCountsData>(
    () =>
      getCachedAnalyticsSnapshot()?.activity ?? {
        activeNow: 0,
        active24h: 0,
      }
  );
  const [releaseStatsMap, setReleaseStatsMap] = useState<Record<string, number>>(
    () => getCachedAnalyticsSnapshot()?.releaseStatsMap ?? {}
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

  const refreshAnalyticsSnapshots = useCallback(
    async (options?: { force?: boolean; includeDetails?: boolean }) => {
      const force = options?.force ?? false;
      const includeDetails = options?.includeDetails ?? false;
      if (!includeDetails) {
        return;
      }
      const cached = getCachedAnalyticsSnapshot();

      if (
        !force &&
        cached?.overview &&
        cached?.dailyStats?.dateKey === todayKey &&
        Date.now() - cached.savedAtMs < ANALYTICS_CACHE_TTL_MS &&
        (!includeDetails || cached.releaseStatsMap)
      ) {
        return;
      }

      try {
        const [core, activityCounts] = await Promise.all([
          fetchOverviewAndDailyStats(todayKey),
          fetchActivityCounts(),
        ]);

        setActivity(activityCounts);

        const cachePatch: {
          overview: AnalyticsOverviewData;
          dailyStats: DailyStatsData;
          activity: ActivityCountsData;
          releaseStatsMap?: Record<string, number>;
          recentEvents?: DownloadEventRecord[];
        } = {
          overview: core.overview,
          dailyStats: core.dailyStats,
          activity: activityCounts,
        };

        if (includeDetails) {
          const [perRelease, events] = await Promise.all([
            fetchReleaseStatsMap(),
            fetchRecentDownloadEvents(),
          ]);
          setReleaseStatsMap(perRelease);
          cachePatch.releaseStatsMap = perRelease;
          cachePatch.recentEvents = events;
        }

        saveCachedAnalyticsSnapshot(cachePatch);
      } catch {
        // Keep cached analytics silently while APK downloads remain active
      }
    },
    [todayKey]
  );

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

    let active = true;
    void fetchPortalConfig().then((cfg) => {
      if (!active) return;
      setPortalConfig(cfg);
      if (!hasAppliedDefaultEditionRef.current) {
        setEdition(cfg.defaultEdition);
        hasAppliedDefaultEditionRef.current = true;
      }
    });

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      setAuthReady(true);
    });

    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setIsAdminOpen(true);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsAdminOpen(true);
        window.history.replaceState(null, '', '#admin');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('keydown', handleKeyDown);

    void registerDeviceHeartbeat().catch(() => {});

    return () => {
      active = false;
      unsubReviews();
      unsubReviewSummary();
      unsubAuth();
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleTrackDownload = useCallback(
    (tag: string, source: DownloadSource) => {
      void recordApkDownload(tag, source).catch(() => {});
    },
    []
  );

  const handleSubmitReview = useCallback(async (input: SubmitReviewInput) => {
    const created = await submitAppReview(input);
    setReviews((prev) => [created, ...prev].slice(0, 30));
    setReviewSummary((prev) => ({
      totalReviews: prev.totalReviews + 1,
      ratingSum: prev.ratingSum + created.rating,
      star1: prev.star1 + (created.rating === 1 ? 1 : 0),
      star2: prev.star2 + (created.rating === 2 ? 1 : 0),
      star3: prev.star3 + (created.rating === 3 ? 1 : 0),
      star4: prev.star4 + (created.rating === 4 ? 1 : 0),
      star5: prev.star5 + (created.rating === 5 ? 1 : 0),
    }));
    setReviewsSyncError(null);
  }, []);

  const handleMarkHelpful = useCallback(async (reviewId: string) => {
    await markReviewHelpful(reviewId);
    setHelpfulVotedIds(getHelpfulVotedIds());
    setReviews((prev) =>
      prev.map((r) =>
        r.reviewId === reviewId
          ? { ...r, helpfulCount: r.helpfulCount + 1 }
          : r
      )
    );
  }, []);

  const parseGitHubPayload = useCallback(
    (
      data: GitHubReleaseResponse[]
    ): { mobile: AppRelease[]; tv: AppRelease[] } => {
      const sorted = data
        .filter((item) => !item.draft && item.tag_name)
        .sort(
          (a, b) =>
            (Date.parse(b.published_at || '') || 0) -
            (Date.parse(a.published_at || '') || 0)
        );

      const mobile: AppRelease[] = [];
      const tv: AppRelease[] = [];

      for (const item of sorted) {
        const tag = item.tag_name ?? 'v1.0.0';
        const assets = Array.isArray(item.assets) ? item.assets : [];
        const apkAssets = assets.filter((a) =>
          a.name?.toLowerCase().endsWith('.apk')
        );
        const mobileApkAssets = apkAssets.filter((a) => !isTvAssetName(a.name));
        const tvApkAssets = apkAssets.filter((a) => isTvAssetName(a.name));

        if (
          mobile.length < 6 &&
          !(tvApkAssets.length > 0 && mobileApkAssets.length === 0) &&
          !(isTvAssetName(tag) && mobileApkAssets.length === 0)
        ) {
          const pool = mobileApkAssets.length > 0 ? mobileApkAssets : apkAssets;
          const latestAsset =
            pool.find((a) => a.name?.toLowerCase().includes('latest.apk')) ??
            pool[0] ??
            assets[0];
          const versionedAsset =
            pool.find((a) => !a.name?.toLowerCase().includes('latest.apk')) ??
            latestAsset;

          mobile.push({
            tag,
            name: item.name || `MovieStream BD ${tag}`,
            publishedAt: item.published_at || '',
            notes: (item.body || 'Automated Android Phone APK build.').trim(),
            htmlUrl: item.html_url || GITHUB_RELEASES_URL,
            latestApkUrl:
              latestAsset?.browser_download_url || LATEST_DIRECT_APK_URL,
            versionedApkUrl:
              versionedAsset?.browser_download_url ||
              latestAsset?.browser_download_url ||
              LATEST_DIRECT_APK_URL,
            sizeBytes: versionedAsset?.size ?? latestAsset?.size ?? 2108178,
            totalDownloads: pool.reduce(
              (sum, a) => sum + (a.download_count ?? 0),
              0
            ),
            sha256: (
              versionedAsset?.digest ??
              latestAsset?.digest ??
              ''
            ).replace(/^sha256:/i, ''),
            hasDedicatedTvApk: false,
          });
        }

        const hasTvTagOrName =
          isTvAssetName(item.tag_name) || isTvAssetName(item.name);
        const tvPool =
          tvApkAssets.length > 0
            ? tvApkAssets
            : hasTvTagOrName
              ? apkAssets
              : [];

        if (tv.length < 6 && tvPool.length > 0) {
          const tvLatest =
            tvPool.find((a) => a.name?.toLowerCase().includes('latest.apk')) ??
            tvPool[0];
          const tvVersioned =
            tvPool.find((a) => !a.name?.toLowerCase().includes('latest.apk')) ??
            tvLatest;

          tv.push({
            tag,
            name: item.name || `MovieStream BD TV ${tag}`,
            publishedAt: item.published_at || '',
            notes: (item.body || 'Dedicated Android TV APK build.').trim(),
            htmlUrl: item.html_url || GITHUB_RELEASES_URL,
            latestApkUrl: tvLatest?.browser_download_url || LATEST_DIRECT_APK_URL,
            versionedApkUrl:
              tvVersioned?.browser_download_url ||
              tvLatest?.browser_download_url ||
              LATEST_DIRECT_APK_URL,
            sizeBytes: tvVersioned?.size ?? tvLatest?.size ?? 2108178,
            totalDownloads: tvPool.reduce(
              (sum, a) => sum + (a.download_count ?? 0),
              0
            ),
            sha256: (tvVersioned?.digest ?? tvLatest?.digest ?? '').replace(
              /^sha256:/i,
              ''
            ),
            hasDedicatedTvApk: true,
          });
        }
      }

      const fallbackTv =
        tv.length > 0
          ? tv
          : mobile.slice(0, 4).map((rel) => ({
              ...rel,
              name: `MovieStream BD TV ${rel.tag}`,
              notes: 'Android TV & TV Box sideload build (universal APK).',
              hasDedicatedTvApk: false,
            }));

      return { mobile, tv: fallbackTv };
    },
    []
  );

  const applySyncedTracks = useCallback(
    (nextMobile: AppRelease[], nextTv?: AppRelease[]) => {
      if (nextMobile.length > 0) {
        setMobileReleases((prev) => {
          const prevLatestTag = prev[0]?.tag;
          setSelectedMobileTag((current) =>
            current === prevLatestTag ||
            !nextMobile.some((item) => item.tag === current)
              ? nextMobile[0].tag
              : current
          );
          return nextMobile;
        });
        try {
          localStorage.setItem(MOBILE_CACHE_KEY, JSON.stringify(nextMobile));
        } catch {
          // Ignore storage errors
        }
      }

      if (nextTv && nextTv.length > 0) {
        setTvReleases((prev) => {
          const prevLatestTag = prev[0]?.tag;
          setSelectedTvTag((current) =>
            current === prevLatestTag ||
            !nextTv.some((item) => item.tag === current)
              ? nextTv[0].tag
              : current
          );
          return nextTv;
        });
        try {
          localStorage.setItem(TV_CACHE_KEY, JSON.stringify(nextTv));
        } catch {
          // Ignore storage errors
        }
      }

      setIsLiveSynced(true);
    },
    []
  );

  const syncReleases = useCallback(
    async (force = false, signal?: AbortSignal) => {
      setIsSyncingReleases(true);
      try {
        // 1. Try local full-stack proxy (/api/releases) — serves separate mobile & TV tracks + private TV repo proxy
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
                tvReleases?: AppRelease[];
              };
              if (
                payload?.ok &&
                Array.isArray(payload.releases) &&
                payload.releases.length > 0
              ) {
                applySyncedTracks(payload.releases, payload.tvReleases);
                return;
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

        // 2. Static hosting path (e.g. GitHub Pages): load dedicated CI-baked ./tv-releases.json first if present
        let staticTvReleases: AppRelease[] | undefined;
        try {
          const tvSnapRes = await fetch('./tv-releases.json', {
            signal,
            cache: 'no-store',
          });
          if (tvSnapRes.ok) {
            const ct = tvSnapRes.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              const tvData = (await tvSnapRes.json()) as AppRelease[] | null;
              if (Array.isArray(tvData) && tvData.length > 0 && tvData[0]?.tag) {
                staticTvReleases = tvData;
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

        // 3. Fallback to GitHub REST API directly for Phone releases
        try {
          const ghRes = await fetch(GITHUB_RELEASES_API, {
            signal,
            cache: 'no-store',
            headers: { Accept: 'application/vnd.github+json' },
          });
          if (ghRes.ok) {
            const data = (await ghRes.json()) as GitHubReleaseResponse[] | null;
            if (Array.isArray(data) && data.length > 0) {
              const { mobile, tv } = parseGitHubPayload(data);
              if (mobile.length > 0) {
                applySyncedTracks(
                  mobile,
                  staticTvReleases && staticTvReleases.length > 0
                    ? staticTvReleases
                    : tv
                );
                return;
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

        // 4. Fallback to CI-baked static snapshot (./releases.json) if GitHub REST API failed/rate-limited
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
                const { mobile, tv } = parseGitHubPayload(data);
                if (mobile.length > 0) {
                  applySyncedTracks(
                    mobile,
                    staticTvReleases && staticTvReleases.length > 0
                      ? staticTvReleases
                      : tv
                  );
                  return;
                }
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

        if (staticTvReleases && staticTvReleases.length > 0) {
          applySyncedTracks([], staticTvReleases);
        }
      } catch {
        // Keep cached/seeded real release data silently
      } finally {
        setIsSyncingReleases(false);
      }
    },
    [applySyncedTracks, parseGitHubPayload]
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

  const latestMobileRelease = mobileReleases[0];
  const baseLatestTvRelease = tvReleases[0];
  const latestTvRelease: AppRelease = portalConfig.tvApkOverrideUrl
    ? {
        ...baseLatestTvRelease,
        latestApkUrl: portalConfig.tvApkOverrideUrl,
        tvLatestApkUrl: portalConfig.tvApkOverrideUrl,
        hasDedicatedTvApk: true,
      }
    : baseLatestTvRelease;
  const latestMobileApk = getReleaseApkInfo(latestMobileRelease, 'mobile');
  const latestTvApk = getReleaseApkInfo(latestTvRelease, 'tv');
  const activeLatestRelease =
    edition === 'tv' ? latestTvRelease : latestMobileRelease;
  const activeLatestApk = edition === 'tv' ? latestTvApk : latestMobileApk;
  const activeLatestSize = formatMegabytes(activeLatestApk.sizeBytes);
  const activeLatestFilename = getApkFilename(
    activeLatestApk.latestUrl,
    activeLatestRelease.tag,
    edition
  );

  const handleOpenAdmin = () => {
    setIsAdminOpen((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        if (next) {
          window.history.replaceState(null, '', '#admin');
        } else if (window.location.hash === '#admin') {
          window.history.replaceState(null, '', '#top');
        }
      }
      return next;
    });
  };

  const handleCloseAdmin = () => {
    setIsAdminOpen(false);
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      window.history.replaceState(null, '', '#top');
    }
  };

  const handleClearReleaseCache = () => {
    try {
      localStorage.removeItem(MOBILE_CACHE_KEY);
      localStorage.removeItem(TV_CACHE_KEY);
    } catch {
      // Ignore storage errors
    }
    setMobileReleases(SEED_RELEASES);
    setTvReleases(SEED_TV_RELEASES);
    void syncReleases(true);
  };

  const handleCopyHeroTvLink = async () => {
    const absUrl = resolveAbsoluteUrl(latestTvApk.latestUrl);
    const ok = await copyTextToClipboard(absUrl);
    if (ok) {
      setCopiedHeroTvLink(true);
      window.setTimeout(() => setCopiedHeroTvLink(false), 2200);
    }
  };

  const activeFeatures = edition === 'tv' ? TV_FEATURES : PHONE_FEATURES;
  const activeLightboxSlides =
    edition === 'tv' ? TV_PREVIEW_SLIDES : PREVIEW_SLIDES;

  const bannerToneClasses =
    portalConfig.bannerTone === 'warning'
      ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
      : portalConfig.bannerTone === 'crimson'
        ? 'border-[#E50914]/40 bg-[#E50914]/15 text-rose-100'
        : 'border-cyan-400/30 bg-cyan-500/10 text-cyan-100';

  const footerTapRef = useRef<{ count: number; lastAt: number }>({
    count: 0,
    lastAt: 0,
  });

  const handleFooterSecretTap = () => {
    const now = Date.now();
    if (now - footerTapRef.current.lastAt > 2000) {
      footerTapRef.current = { count: 1, lastAt: now };
      return;
    }
    const nextCount = footerTapRef.current.count + 1;
    footerTapRef.current = { count: nextCount, lastAt: now };
    if (nextCount >= 5) {
      footerTapRef.current = { count: 0, lastAt: 0 };
      setIsAdminOpen(true);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#admin');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const isOwnerAdmin = isOwnerAdminUser(authUser);

  return (
    <div id="top" className="min-h-screen bg-[#09090B] text-zinc-100">
      <Navbar
        latestDownloadUrl={activeLatestApk.latestUrl}
        latestTag={activeLatestRelease.tag}
        edition={edition}
        isAdminOpen={isAdminOpen}
        showAdminButton={isOwnerAdmin || isAdminOpen}
        downloadsPaused={portalConfig.downloadsPaused}
        onToggleAdmin={handleOpenAdmin}
        onNavigateSection={handleCloseAdmin}
        onDownloadClick={() =>
          handleTrackDownload(activeLatestApk.trackTag, 'navbar')
        }
      />

      {isAdminOpen ? (
        <main>
          <AdminPanel
            authReady={authReady}
            user={authUser}
            mobileReleases={mobileReleases}
            tvReleases={tvReleases}
            activity={activity}
            reviewSummary={reviewSummary}
            portalConfig={portalConfig}
            isLiveSynced={isLiveSynced}
            isSyncingReleases={isSyncingReleases}
            onSyncReleases={() => syncReleases(true)}
            onClearReleaseCache={handleClearReleaseCache}
            onPortalConfigSaved={setPortalConfig}
            onRefreshPublicAnalytics={() =>
              refreshAnalyticsSnapshots({ force: true, includeDetails: true })
            }
            onRefreshPublicReviews={refreshReviews}
            onClose={handleCloseAdmin}
          />
        </main>
      ) : (
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-20 space-y-16">
        {portalConfig.bannerEnabled && portalConfig.bannerText ? (
          <div
            role="status"
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${bannerToneClasses}`}
          >
            <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{portalConfig.bannerText}</span>
          </div>
        ) : null}

        {/* Split Hero Section — Dedicated Phone App vs Android TV App Stage */}
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#16161C] via-[#101014] to-[#0B0B0E] px-6 py-10 sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-80 w-[520px] rounded-full bg-[#E50914]/15 blur-3xl"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-12">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-5">
              {/* App Edition Switcher */}
              <div
                role="group"
                aria-label="Choose MovieStream BD Phone App or Android TV App"
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#09090B]/90 p-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setEdition('mobile');
                    setLightboxIndex(null);
                  }}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    edition === 'mobile'
                      ? 'bg-[#E50914] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  <span>Phone App</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEdition('tv');
                    setLightboxIndex(null);
                  }}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    edition === 'tv'
                      ? 'bg-[#E50914] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Tv className="h-4 w-4" aria-hidden="true" />
                  <span>Android TV App</span>
                </button>
              </div>

              {edition === 'tv' ? (
                <>
                  <h1 className="font-display text-[clamp(2.2rem,4.1vw,3.5rem)] font-extrabold tracking-tight text-white leading-[1.06] text-balance">
                    Big screen cinema.
                    <br />
                    <span className="text-[#E50914]">Built for your TV.</span>
                  </h1>

                  <p className="max-w-xl text-base sm:text-lg text-zinc-300 leading-relaxed">
                    Dedicated Android TV &amp; Google TV app with D-Pad remote
                    navigation, 1080p &amp; 4K playback, Bangla Natok, Chorki,
                    Hoichoi, K-Drama, and Live Football.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {portalConfig.downloadsPaused ? (
                      <span className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-6 py-3.5 text-sm font-semibold text-amber-200 min-h-[46px]">
                        <PauseCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Downloads Temporarily Paused</span>
                      </span>
                    ) : (
                      <a
                        href={activeLatestApk.latestUrl}
                        download={activeLatestFilename}
                        onClick={() =>
                          handleTrackDownload(activeLatestApk.trackTag, 'hero')
                        }
                        className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#E50914] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] min-h-[46px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Download TV APK</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyHeroTvLink()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/30 hover:text-white min-h-[46px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      {copiedHeroTvLink ? (
                        <>
                          <Check
                            className="h-4 w-4 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>TV Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          <span>Copy TV Link</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm font-medium text-zinc-400 tabular-nums">
                    <span className="font-mono text-zinc-200">
                      {activeLatestSize}
                    </span>
                    <span aria-hidden="true" className="mx-2 text-zinc-600">
                      ·
                    </span>
                    <span className="font-mono text-zinc-200">
                      TV {activeLatestRelease.tag}
                    </span>
                    <span aria-hidden="true" className="mx-2 text-zinc-600">
                      ·
                    </span>
                    <span>
                      {activeLatestApk.isDedicatedTv
                        ? 'Dedicated Android TV Build'
                        : 'Android TV 7.0+ (Sideload Ready)'}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-display text-[clamp(2.2rem,4.1vw,3.5rem)] font-extrabold tracking-tight text-white leading-[1.06] text-balance">
                    No ads. No subscription.
                    <br />
                    <span className="text-[#E50914]">Just press play.</span>
                  </h1>

                  <p className="max-w-xl text-base sm:text-lg text-zinc-300 leading-relaxed">
                    Lightweight MovieStream BD mobile app for Android phones &amp;
                    tablets — watch HD movies, Bangla natok, Chorki, Hoichoi,
                    K-Drama, anime &amp; Live Sports offline or online.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {portalConfig.downloadsPaused ? (
                      <span className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-6 py-3.5 text-sm font-semibold text-amber-200 min-h-[46px]">
                        <PauseCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Downloads Temporarily Paused</span>
                      </span>
                    ) : (
                      <a
                        href={activeLatestApk.latestUrl}
                        download={activeLatestFilename}
                        onClick={() =>
                          handleTrackDownload(activeLatestApk.trackTag, 'hero')
                        }
                        className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#E50914] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] min-h-[46px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Download Phone APK</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEdition('tv');
                        setLightboxIndex(null);
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/30 hover:text-white min-h-[46px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <Tv className="h-4 w-4" aria-hidden="true" />
                      <span>Need Android TV App?</span>
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm font-medium text-zinc-400 tabular-nums">
                    <span className="font-mono text-zinc-200">
                      {activeLatestSize}
                    </span>
                    <span aria-hidden="true" className="mx-2 text-zinc-600">
                      ·
                    </span>
                    <span className="font-mono text-zinc-200">
                      Phone {activeLatestRelease.tag}
                    </span>
                    <span aria-hidden="true" className="mx-2 text-zinc-600">
                      ·
                    </span>
                    <span>Android 7.0+ Phones &amp; Tablets</span>
                  </p>
                </>
              )}
            </div>

            {/* Right Column: Dedicated Device Stage (Phone OR Android TV) */}
            <div className="lg:col-span-6 flex items-center justify-center">
              {edition === 'tv' ? (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  aria-label="Inspect MovieStream BD Android TV app preview"
                  className="group w-full overflow-hidden rounded-xl border border-white/15 bg-[#09090B] shadow-[0_24px_70px_rgba(0,0,0,0.75)] transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
                >
                  <div className="aspect-video w-full overflow-hidden bg-[#09090B]">
                    <img
                      src={TV_HOME_PREVIEW_IMAGE}
                      alt="MovieStream BD on Android TV"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex items-center justify-center border-t border-white/10 bg-[#111115] py-2">
                    <span className="h-1 w-12 rounded-full bg-white/20" />
                  </div>
                </button>
              ) : (
                <div className="flex items-end justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(0)}
                    aria-label="Inspect MovieStream BD phone home preview"
                    className="group w-[195px] sm:w-[220px] rounded-[28px] border border-white/20 bg-gradient-to-b from-[#23232C] to-[#0B0B0E] p-2 shadow-[0_24px_65px_rgba(0,0,0,0.8)] transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
                  >
                    <div className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-white/15" />
                    <div className="aspect-[9/19.5] w-full overflow-hidden rounded-[20px] border border-white/10 bg-[#09090B]">
                      <img
                        src={PREVIEW_SLIDES[0].image}
                        alt="MovieStream BD Phone home screen"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLightboxIndex(1)}
                    aria-label="Inspect MovieStream BD phone trending preview"
                    className="hidden sm:block group w-[155px] rounded-[24px] border border-white/15 bg-gradient-to-b from-[#1D1D25] to-[#0B0B0E] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
                  >
                    <div className="mx-auto mb-1 h-1 w-8 rounded-full bg-white/15" />
                    <div className="aspect-[9/19.5] w-full overflow-hidden rounded-[16px] border border-white/10 bg-[#09090B]">
                      <img
                        src={PREVIEW_SLIDES[1].image}
                        alt="MovieStream BD Phone trending screen"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Two Separate Apps — Phone App & Android TV App Cards */}
        <PlatformDownloadSection
          mobileRelease={latestMobileRelease}
          tvRelease={latestTvRelease}
          activeEdition={edition}
          downloadsPaused={portalConfig.downloadsPaused}
          onSelectEdition={(target) => {
            setEdition(target);
            setLightboxIndex(null);
          }}
          onDownload={(trackTag, targetEdition) => {
            setEdition(targetEdition);
            handleTrackDownload(trackTag, 'hero');
          }}
        />

        {/* Separate Phone vs Android TV Previews */}
        <ScreenshotShowcase
          edition={edition}
          onChangeEdition={(next) => {
            setEdition(next);
            setLightboxIndex(null);
          }}
          mobileSlides={PREVIEW_SLIDES}
          tvSlides={TV_PREVIEW_SLIDES}
          onSelectSlide={(index) => setLightboxIndex(index)}
        />

        {/* Community Ratings & App Reviews */}
        <AppReviewsSection
          reviews={reviews}
          summary={reviewSummary}
          mobileReleases={mobileReleases}
          tvReleases={tvReleases}
          edition={edition}
          helpfulVotedIds={helpfulVotedIds}
          isLoading={isLoadingReviews}
          syncError={reviewsSyncError}
          onSubmitReview={handleSubmitReview}
          onMarkHelpful={handleMarkHelpful}
          onRefresh={() => void refreshReviews()}
        />

        {/* Separate Phone & TV App Details, SHA-256 & Release History */}
        <ReleaseDetails
          mobileReleases={mobileReleases}
          tvReleases={tvReleases}
          selectedMobileTag={selectedMobileTag}
          onSelectMobileTag={setSelectedMobileTag}
          selectedTvTag={selectedTvTag}
          onSelectTvTag={setSelectedTvTag}
          edition={edition}
          onChangeEdition={(next) => {
            setEdition(next);
            setLightboxIndex(null);
          }}
          isLiveSynced={isLiveSynced}
          isSyncing={isSyncingReleases}
          onSyncReleases={() => void syncReleases(true)}
          releaseStatsMap={releaseStatsMap}
          onDownloadRelease={(trackTag) =>
            handleTrackDownload(trackTag, 'release_details')
          }
        />

        {/* Why MovieStream BD — Adapts to Phone App vs Android TV App */}
        <section id="features" className="scroll-mt-20 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {edition === 'tv'
                  ? 'Why MovieStream BD TV?'
                  : 'Why MovieStream BD Phone?'}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                {edition === 'tv'
                  ? 'Engineered for Smart TVs, Google TV, and D-Pad remote streaming'
                  : 'Built for fast mobile streaming, offline saves, and zero clutter'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {activeFeatures.map((item) => (
              <article
                key={`${edition}-${item.index}`}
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
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/10">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                {edition === 'tv'
                  ? 'How to Install on Android TV'
                  : 'How to Install on Phone'}
              </h2>
              <span className="mt-0.5 block text-sm font-medium text-zinc-400">
                {edition === 'tv'
                  ? 'টিভিতে ইনস্টল করার নিয়ম'
                  : 'ফোনে ইনস্টল করার নিয়ম'}
              </span>
            </div>

            <div
              role="group"
              aria-label="Select install guide device"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#09090B] p-1"
            >
              <button
                type="button"
                onClick={() => setEdition('mobile')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  edition === 'mobile'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Phone App</span>
              </button>
              <button
                type="button"
                onClick={() => setEdition('tv')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  edition === 'tv'
                    ? 'bg-[#E50914] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Android TV App</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-white/10">
            {(edition === 'tv' ? TV_INSTALL_STEPS : INSTALL_STEPS).map(
              (item) => (
                <div
                  key={`${edition}-${item.step}`}
                  className="flex items-start gap-4 py-5 first:pt-5 last:pb-0"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 font-mono text-sm font-bold text-white tabular-nums">
                    {item.step}
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-zinc-300 leading-relaxed">
                      {edition === 'mobile' && item.step === '1'
                        ? `Tap Download Phone APK above. The universal phone build is ${formatMegabytes(latestMobileApk.sizeBytes)} and downloads in a few seconds.`
                        : item.description}
                    </p>
                    <p className="text-xs text-zinc-400">{item.bangla}</p>
                  </div>
                </div>
              )
            )}
          </div>
        </section>
      </main>
      )}

      <footer className="border-t border-white/10 py-8 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <span
            onClick={handleFooterSecretTap}
            className="select-none cursor-default"
          >
            MovieStream BD Official · Separate Phone &amp; Android TV Releases
          </span>
        </div>
      </footer>

      <LightboxModal
        slides={activeLightboxSlides}
        activeIndex={lightboxIndex}
        edition={edition}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={(next) => setLightboxIndex(next)}
      />
    </div>
  );
}
