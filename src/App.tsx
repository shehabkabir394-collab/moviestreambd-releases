import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Download,
  Megaphone,
  PauseCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import heroStage2027Img from './assets/images/ny2027_hero_cinema_stage_1798563470957.jpg';
import { Navbar } from './components/Navbar';
import { Icon3D } from './components/Icons3D';
import { NewYearFireworks } from './components/NewYearFireworks';
import { NewYearSpotlight } from './components/NewYearSpotlight';
import { MotionPromoSection } from './components/MotionPromoSection';
import { ScreenshotShowcase } from './components/ScreenshotShowcase';
import { FeaturesBentoSection } from './components/FeaturesBentoSection';
import { PlatformDownloadSection } from './components/PlatformDownloadSection';
import { ReleaseDetails } from './components/ReleaseDetails';
import { InstallGuideSection } from './components/InstallGuideSection';
import { AppReviewsSection } from './components/AppReviewsSection';
import { FaqSection } from './components/FaqSection';
import { LightboxModal } from './components/LightboxModal';
import { AdminPanel } from './components/AdminPanel';
import { MovieStreamLogoMark } from './components/MovieStreamLogo';
import { auth } from './lib/firebase';
import {
  fetchPortalConfig,
  getCachedPortalConfig,
  isOwnerAdminUser,
  type PortalConfigData,
} from './lib/admin';
import {
  fetchRecentReviews,
  getCachedReviewsSnapshot,
  getCachedReviewSummarySnapshot,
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
  isProjectQuotaBlocked,
  recordApkDownload,
  registerDeviceHeartbeat,
  saveCachedAnalyticsSnapshot,
  type ActivityCountsData,
  type AnalyticsOverviewData,
  type DailyStatsData,
  type DownloadEventRecord,
  type DownloadSource,
} from './lib/analytics';
import { PORTAL_I18N, type PortalLang } from './data/i18n';
import {
  compareSemverTagsDesc,
  formatMegabytes,
  getAutoLatestApkHref,
  getDesktopTrackTag,
  getReleaseApkInfo,
  GITHUB_LATEST_RELEASE_API,
  GITHUB_RELEASES_API,
  GITHUB_RELEASES_URL,
  isTvAssetName,
  LATEST_DIRECT_APK_URL,
  PC_RELEASES_TAG_API,
  PC_VERSION_MANIFEST_URL,
  PREVIEW_SLIDES,
  SEED_DESKTOP_RELEASE,
  SEED_RELEASES,
  SEED_TV_RELEASES,
  type AppEdition,
  type AppRelease,
  type DesktopReleaseInfo,
} from './data/releases';
import { TV_PREVIEW_SLIDES } from './data/tvPreviews';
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

const MOBILE_CACHE_KEY = 'msbd_cached_mobile_releases_v3';
const TV_CACHE_KEY = 'msbd_cached_tv_releases_v3';
const DESKTOP_CACHE_KEY = 'msbd_cached_desktop_release_v1';
const LANG_CACHE_KEY = 'msbd_lang';

function getInitialDesktopRelease(): DesktopReleaseInfo {
  try {
    const raw = localStorage.getItem(DESKTOP_CACHE_KEY);
    if (!raw) return SEED_DESKTOP_RELEASE;
    const parsed = JSON.parse(raw) as Partial<DesktopReleaseInfo>;
    if (!parsed || typeof parsed !== 'object' || !parsed.windowsSetupUrl) {
      return SEED_DESKTOP_RELEASE;
    }
    return { ...SEED_DESKTOP_RELEASE, ...parsed };
  } catch {
    return SEED_DESKTOP_RELEASE;
  }
}

function getInitialLang(): PortalLang {
  try {
    return localStorage.getItem(LANG_CACHE_KEY) === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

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
    const cachedDate = Date.parse(parsed[0].publishedAt || '') || 0;
    const seedDate = Date.parse(SEED_TV_RELEASES[0].publishedAt || '') || 0;
    return cachedDate >= seedDate ? parsed : SEED_TV_RELEASES;
  } catch {
    return SEED_TV_RELEASES;
  }
}

export default function App() {
  const [lang, setLang] = useState<PortalLang>(getInitialLang);
  const [mobileReleases, setMobileReleases] = useState<AppRelease[]>(
    getInitialMobileReleases
  );
  const [tvReleases, setTvReleases] = useState<AppRelease[]>(
    getInitialTvReleases
  );
  const [desktopRelease, setDesktopRelease] = useState<DesktopReleaseInfo>(
    getInitialDesktopRelease
  );
  const [selectedMobileTag, setSelectedMobileTag] = useState<string>(
    () => getInitialMobileReleases()[0].tag
  );
  const [selectedTvTag, setSelectedTvTag] = useState<string>(
    () => getInitialTvReleases()[0].tag
  );
  const [edition, setEdition] = useState<AppEdition>('mobile');
  const [heroSlideIdx, setHeroSlideIdx] = useState<number>(0);
  const [isLiveSynced, setIsLiveSynced] = useState<boolean>(false);
  const [hasApiBackend, setHasApiBackend] = useState<boolean>(false);
  const [isSyncingReleases, setIsSyncingReleases] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [toastMsg, setToastMsg] = useState<string>('');
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const [fireworkBurst, setFireworkBurst] = useState<number>(0);
  const [countdown, setCountdown] = useState<{
    arrived: boolean;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>(() => {
    const target = new Date(2027, 0, 1, 0, 0, 0).getTime();
    const diff = Math.max(0, target - Date.now());
    return {
      arrived: diff === 0,
      days: Math.floor(diff / 86_400_000),
      hours: Math.floor((diff % 86_400_000) / 3_600_000),
      minutes: Math.floor((diff % 3_600_000) / 60_000),
      seconds: Math.floor((diff % 60_000) / 1000),
    };
  });

  const [stickyVisible, setStickyVisible] = useState<boolean>(false);
  const heroActionRef = useRef<HTMLDivElement>(null);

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

  const [reviews, setReviews] = useState<AppReviewRecord[]>(
    getCachedReviewsSnapshot
  );
  const [reviewSummary, setReviewSummary] = useState<ReviewSummaryData>(
    getCachedReviewSummarySnapshot
  );
  const [helpfulVotedIds, setHelpfulVotedIds] = useState<string[]>(() =>
    getHelpfulVotedIds()
  );
  const [shouldLoadReviews, setShouldLoadReviews] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.hash === '#reviews' ||
      window.location.hash === '#admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1'
    );
  });
  const reviewsSectionRef = useRef<HTMLDivElement>(null);
  const prevReviewTotalRef = useRef<number | null>(null);
  const [isLoadingReviews, setIsLoadingReviews] = useState<boolean>(false);
  const [reviewsSyncError, setReviewsSyncError] = useState<string | null>(null);

  const t = PORTAL_I18N[lang];

  const handleChangeLang = useCallback((nextLang: PortalLang) => {
    setLang(nextLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = nextLang;
    }
    try {
      localStorage.setItem(LANG_CACHE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  useEffect(() => {
    const target = new Date(2027, 0, 1, 0, 0, 0).getTime();
    const update = () => {
      const diff = Math.max(0, target - Date.now());
      setCountdown({
        arrived: diff === 0,
        days: Math.floor(diff / 86_400_000),
        hours: Math.floor((diff % 86_400_000) / 3_600_000),
        minutes: Math.floor((diff % 3_600_000) / 60_000),
        seconds: Math.floor((diff % 60_000) / 1000),
      });
    };
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  }, []);

  useEffect(() => {
    const el = heroActionRef.current;
    if (!el || !('IntersectionObserver' in window) || isAdminOpen) return;
    const io = new IntersectionObserver(
      (entries) => {
        setStickyVisible(!(entries[0]?.isIntersecting ?? true));
      },
      { threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isAdminOpen]);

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
      const latestReviews = await fetchRecentReviews(true);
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
    if (isAdminOpen) {
      setShouldLoadReviews(true);
    }
  }, [isAdminOpen]);

  useEffect(() => {
    if (shouldLoadReviews || isAdminOpen) return;
    const el = reviewsSectionRef.current;
    if (!el || !('IntersectionObserver' in window)) {
      setShouldLoadReviews(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoadReviews(true);
          io.disconnect();
        }
      },
      { rootMargin: '450px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shouldLoadReviews, isAdminOpen]);

  useEffect(() => {
    if (!shouldLoadReviews) return;

    if (reviews.length === 0) {
      setIsLoadingReviews(true);
    }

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
            'Publish the updated firestore.rules in Firebase Console to enable live reviews.'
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
        if (
          prevReviewTotalRef.current !== null &&
          summary.totalReviews !== prevReviewTotalRef.current &&
          !isProjectQuotaBlocked()
        ) {
          void fetchRecentReviews(true)
            .then((latest) => {
              setReviews(latest);
            })
            .catch(() => {});
        }
        prevReviewTotalRef.current = summary.totalReviews;
      },
      () => {
        // Fallback summary computed client-side from reviews
      }
    );

    return () => {
      unsubReviews();
      unsubReviewSummary();
    };
  }, [shouldLoadReviews]);

  useEffect(() => {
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
      } else if (window.location.hash === '#reviews') {
        setShouldLoadReviews(true);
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

    const heartbeatTimer = window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        void registerDeviceHeartbeat().catch(() => {});
      }
    }, 3500);

    return () => {
      active = false;
      window.clearTimeout(heartbeatTimer);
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
        .sort((a, b) => {
          const dateDiff =
            (Date.parse(b.published_at || '') || 0) -
            (Date.parse(a.published_at || '') || 0);
          return dateDiff !== 0
            ? dateDiff
            : compareSemverTagsDesc(a.tag_name, b.tag_name);
        });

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
                setHasApiBackend(true);
                applySyncedTracks(payload.releases, payload.tvReleases);
                return;
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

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

        try {
          const [ghRes, latestRes] = await Promise.all([
            fetch(GITHUB_RELEASES_API, {
              signal,
              cache: 'no-store',
              headers: { Accept: 'application/vnd.github+json' },
            }),
            fetch(GITHUB_LATEST_RELEASE_API, {
              signal,
              cache: 'no-store',
              headers: { Accept: 'application/vnd.github+json' },
            }).catch(() => null),
          ]);
          if (ghRes.ok) {
            const data = (await ghRes.json()) as GitHubReleaseResponse[] | null;
            if (Array.isArray(data)) {
              if (latestRes && latestRes.ok) {
                try {
                  const latestItem = (await latestRes.json()) as GitHubReleaseResponse;
                  if (
                    latestItem?.tag_name &&
                    !latestItem.draft &&
                    !data.some((item) => item.tag_name === latestItem.tag_name)
                  ) {
                    data.unshift(latestItem);
                  }
                } catch {
                  // Ignore /releases/latest parse issue
                }
              }
              if (data.length > 0) {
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

  const syncDesktopRelease = useCallback(
    async (force = false, signal?: AbortSignal) => {
      try {
        try {
          const proxyRes = await fetch(
            `./api/desktop-release${force ? '?force=1' : ''}`,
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
                desktop?: DesktopReleaseInfo;
              };
              if (payload?.ok && payload.desktop?.windowsSetupUrl) {
                setDesktopRelease(payload.desktop);
                try {
                  localStorage.setItem(
                    DESKTOP_CACHE_KEY,
                    JSON.stringify(payload.desktop)
                  );
                } catch {
                  // Ignore storage errors
                }
                return;
              }
            }
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') throw err;
        }

        // Static fallback (e.g., GitHub Pages)
        const next: DesktopReleaseInfo = { ...SEED_DESKTOP_RELEASE };
        let updated = false;
        const [manifestRes, ghRes] = await Promise.all([
          fetch(PC_VERSION_MANIFEST_URL, {
            signal,
            cache: 'no-store',
          }).catch(() => null),
          fetch(PC_RELEASES_TAG_API, {
            signal,
            cache: 'no-store',
            headers: { Accept: 'application/vnd.github+json' },
          }).catch(() => null),
        ]);

        if (manifestRes && manifestRes.ok) {
          try {
            const m = (await manifestRes.json()) as {
              version?: string;
              publishedAt?: string;
            };
            if (typeof m.version === 'string' && m.version.trim()) {
              const clean = m.version.trim();
              next.version = /^v/i.test(clean) ? clean : `v${clean}`;
              updated = true;
            }
            if (typeof m.publishedAt === 'string' && m.publishedAt.trim()) {
              next.publishedAt = m.publishedAt.trim();
              updated = true;
            }
          } catch {
            // Ignore invalid manifest JSON
          }
        }

        if (ghRes && ghRes.ok) {
          try {
            const rel = (await ghRes.json()) as GitHubReleaseResponse;
            updated = true;
            if (rel.published_at && !next.publishedAt) {
              next.publishedAt = rel.published_at;
            }
            if (rel.html_url) {
              next.htmlUrl = rel.html_url;
            }
            const nameMatch = (rel.name || rel.body || '').match(/v?\d+\.\d+\.\d+/i);
            if (nameMatch && (!manifestRes || !manifestRes.ok)) {
              const matched = nameMatch[0];
              next.version = /^v/i.test(matched) ? matched : `v${matched}`;
            }
            const assets = Array.isArray(rel.assets) ? rel.assets : [];
            let dlSum = 0;
            for (const a of assets) {
              const lower = (a.name || '').toLowerCase();
              const sha = (a.digest || '').replace(/^sha256:/i, '');
              dlSum += Number(a.download_count ?? 0);
              if (lower === 'moviestreambd-setup.exe') {
                if (a.size) next.windowsSetupSizeBytes = a.size;
                if (sha) next.windowsSetupSha256 = sha;
              } else if (lower === 'moviestreambd-portable.exe') {
                if (a.size) next.windowsPortableSizeBytes = a.size;
                if (sha) next.windowsPortableSha256 = sha;
              } else if (lower === 'moviestreambd-linux.deb') {
                if (a.size) next.linuxDebSizeBytes = a.size;
                if (sha) next.linuxDebSha256 = sha;
              } else if (lower === 'moviestreambd-linux.appimage') {
                if (a.size) next.linuxAppImageSizeBytes = a.size;
                if (sha) next.linuxAppImageSha256 = sha;
              }
            }
            next.totalDownloads = dlSum;
          } catch {
            // Ignore parse error
          }
        }

        if (updated) {
          setDesktopRelease(next);
          try {
            localStorage.setItem(DESKTOP_CACHE_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage errors
          }
        }
      } catch {
        // Keep cached/seeded desktop release silently
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    let lastCheckedAt = Date.now();

    void syncReleases(false, controller.signal);
    void syncDesktopRelease(false, controller.signal);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastCheckedAt = Date.now();
        void syncReleases(false, controller.signal);
      }
    }, 15_000);

    const handleResumeSync = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastCheckedAt < 3_000) return;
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
  }, [syncReleases, syncDesktopRelease]);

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
  const mobileSize = formatMegabytes(latestMobileApk.sizeBytes);
  const tvSize = formatMegabytes(latestTvApk.sizeBytes);
  const mobileFilename = getApkFilename(
    latestMobileApk.latestUrl,
    latestMobileRelease.tag,
    'mobile'
  );
  const tvFilename = getApkFilename(
    latestTvApk.latestUrl,
    latestTvRelease.tag,
    'tv'
  );
  const activeLatestFilename = getApkFilename(
    activeLatestApk.latestUrl,
    activeLatestRelease.tag,
    edition
  );
  const autoLatestMobileHref = getAutoLatestApkHref({
    release: latestMobileRelease,
    edition: 'mobile',
    hasApiBackend,
    isLiveSynced,
  });
  const autoLatestTvHref = getAutoLatestApkHref({
    release: latestTvRelease,
    edition: 'tv',
    hasApiBackend,
    isLiveSynced,
    tvOverrideUrl: portalConfig.tvApkOverrideUrl,
  });
  const autoLatestActiveHref =
    edition === 'tv' ? autoLatestTvHref : autoLatestMobileHref;
  const isDynamicMobileHref = autoLatestMobileHref.includes('/api/download/latest');
  const isDynamicTvHref = autoLatestTvHref.includes('/api/download/latest');
  const isDynamicActiveHref = autoLatestActiveHref.includes('/api/download/latest');

  const handleOpenAdmin = () => {
    setIsAdminOpen((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        if (next) {
          window.history.replaceState(null, '', '#admin');
        } else if (window.location.hash === '#admin') {
          window.history.replaceState(null, '', '#home');
        }
      }
      return next;
    });
  };

  const handleCloseAdmin = () => {
    setIsAdminOpen(false);
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      window.history.replaceState(null, '', '#home');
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

  const handleCopyTvLink = useCallback(async () => {
    const absUrl = resolveAbsoluteUrl(autoLatestTvHref);
    const ok = await copyTextToClipboard(absUrl);
    if (ok) {
      showToast(t.toast_copied);
    }
  }, [autoLatestTvHref, showToast, t.toast_copied]);

  const handleCopyCommand = useCallback(
    async (command: string) => {
      const ok = await copyTextToClipboard(command);
      if (ok) {
        showToast(t.toast_cmd_copied);
      }
    },
    [showToast, t.toast_cmd_copied]
  );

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
  const currentHeroSlide = PREVIEW_SLIDES[heroSlideIdx] ?? PREVIEW_SLIDES[0];

  return (
    <div id="top" className="min-h-screen overflow-x-clip text-zinc-100">
      <Navbar
        latestTag={latestMobileRelease.tag}
        lang={lang}
        onChangeLang={handleChangeLang}
        isAdminOpen={isAdminOpen}
        showAdminButton={isOwnerAdmin || isAdminOpen}
        onToggleAdmin={handleOpenAdmin}
        onNavigateSection={handleCloseAdmin}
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
        <main>
          {portalConfig.bannerEnabled && portalConfig.bannerText ? (
            <div className="mx-auto max-w-[1180px] px-5 sm:px-7 pt-5">
              <div
                role="status"
                className={`flex items-center gap-3 rounded-[14px] border px-4 py-3 text-xs sm:text-sm font-medium ${bannerToneClasses}`}
              >
                <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{portalConfig.bannerText}</span>
              </div>
            </div>
          ) : null}

          {/* HERO SPOTLIGHT — Midnight Premiere 2027 */}
          <section
            id="home"
            className="relative overflow-hidden border-b border-[#E8C882]/14 bg-[#07070b]"
          >
            <img
              src={heroStage2027Img}
              alt="New Year 2027 champagne gold fireworks over midnight skyline"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-85"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07070b] via-[#07070b]/[0.86] to-[#07070b]/[0.28]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07070b] via-transparent to-[#07070b]/45"
            />
            <NewYearFireworks burstNonce={fireworkBurst} />

            <div className="relative z-[2] mx-auto grid max-w-[1180px] grid-cols-1 items-center gap-10 px-5 pt-10 pb-12 sm:px-7 md:grid-cols-[1.18fr_0.82fr] md:gap-12 md:pt-16 md:pb-16">
              <div className="flex flex-col items-start">
                {/* Clean unboxed editorial kicker */}
                <div className="mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.82rem] font-medium text-[#E8C882]">
                  <span>{t.status_base}</span>
                  <span aria-hidden="true" className="text-[#E8C882]/45">
                    ·
                  </span>
                  <span className="font-mono text-zinc-300 tabular-nums">
                    {latestMobileRelease.tag}
                  </span>
                </div>

                <h1 className="mb-4 max-w-[600px] font-display text-[clamp(2.35rem,5.2vw,3.9rem)] font-bold leading-[1.06] tracking-[-0.03em] text-white text-balance">
                  {t.hero_title_top}
                  <br />
                  <span className="font-serif-display italic font-semibold gold-text">
                    {t.hero_title_accent}
                  </span>
                </h1>

                <p className="mb-6 max-w-[520px] text-[0.98rem] leading-[1.66] text-zinc-300">
                  {t.hero_sub}
                </p>

                {/* Live New Year 2027 Countdown Strip */}
                <div className="mb-7 flex w-full max-w-[490px] flex-wrap items-center justify-between gap-4 border-y border-[#E8C882]/18 py-3.5">
                  {countdown.arrived ? (
                    <div className="font-serif-display text-lg italic text-[#F4DFB0]">
                      {t.ny_arrived}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <span className="text-[0.72rem] font-medium text-[#E8C882]/85">
                        {t.ny_countdown_label}
                      </span>
                      <div className="flex items-baseline gap-3 sm:gap-4 tabular-nums">
                        <span className="flex items-baseline gap-1">
                          <span className="font-mono text-[1.15rem] font-semibold text-white">
                            {String(countdown.days).padStart(2, '0')}
                          </span>
                          <span className="text-[0.72rem] text-zinc-400">
                            {t.ny_days}
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">
                          :
                        </span>
                        <span className="flex items-baseline gap-1">
                          <span className="font-mono text-[1.15rem] font-semibold text-white">
                            {String(countdown.hours).padStart(2, '0')}
                          </span>
                          <span className="text-[0.72rem] text-zinc-400">
                            {t.ny_hours}
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">
                          :
                        </span>
                        <span className="flex items-baseline gap-1">
                          <span className="font-mono text-[1.15rem] font-semibold text-white">
                            {String(countdown.minutes).padStart(2, '0')}
                          </span>
                          <span className="text-[0.72rem] text-zinc-400">
                            {t.ny_mins}
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">
                          :
                        </span>
                        <span className="flex items-baseline gap-1">
                          <span className="font-mono text-[1.15rem] font-semibold text-[#E8C882]">
                            {String(countdown.seconds).padStart(2, '0')}
                          </span>
                          <span className="text-[0.72rem] text-zinc-400">
                            {t.ny_secs}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setFireworkBurst((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C882]/35 bg-[#E8C882]/10 px-3.5 py-2 text-[0.76rem] font-semibold text-[#F4DFB0] transition-colors duration-150 hover:bg-[#E8C882]/20 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E8C882]" aria-hidden="true" />
                    <span>{t.ny_celebrate_btn}</span>
                  </button>
                </div>

                {/* Primary & Secondary Download Controls */}
                <div
                  ref={heroActionRef}
                  id="heroActionBlock"
                  className="mb-5 flex w-full max-w-[490px] flex-col gap-2.5"
                >
                  {portalConfig.downloadsPaused ? (
                    <span className="inline-flex w-full items-center justify-center gap-2 rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-5 py-4 text-sm font-bold text-amber-200">
                      <PauseCircle className="h-4 w-4" aria-hidden="true" />
                      <span>{t.downloads_paused}</span>
                    </span>
                  ) : (
                    <a
                      href={autoLatestMobileHref}
                      download={isDynamicMobileHref ? undefined : mobileFilename}
                      onClick={() => {
                        handleTrackDownload(latestMobileApk.trackTag, 'hero');
                        void syncReleases(true);
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-[14px] border border-[#ff7d89]/30 bg-gradient-to-r from-[#E50914] via-[#d90b15] to-[#b50710] px-5 py-3.5 text-white shadow-[0_14px_32px_-12px_rgba(229,9,20,0.65)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.99]"
                    >
                      <span className="flex min-w-0 items-center gap-3.5">
                        <Icon3D
                          name="android"
                          size="md"
                          className="ring-[#E8C882]/40"
                        />
                        <span>
                          <span className="block text-[0.74rem] font-medium text-white/85">
                            {t.dl_for}
                          </span>
                          <span className="block text-[1.06rem] font-bold leading-tight text-white">
                            {t.android_label}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-mono text-[0.78rem] font-semibold text-white/95 tabular-nums">
                        {mobileSize}
                      </span>
                    </a>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
                    <a
                      href={autoLatestTvHref}
                      download={isDynamicTvHref ? undefined : tvFilename}
                      onClick={() => {
                        setEdition('tv');
                        handleTrackDownload(latestTvApk.trackTag, 'hero');
                        void syncReleases(true);
                      }}
                      className="flex min-w-0 items-center gap-2.5 rounded-[12px] border border-white/[0.12] bg-[#11121a]/90 px-3 py-2.5 text-white transition-colors hover:border-[#E8C882]/40 hover:bg-[#171923]"
                    >
                      <Icon3D name="tv" size="sm" />
                      <span className="min-w-0">
                        <span className="block text-[0.85rem] font-semibold leading-tight">
                          {t.tv_label}
                        </span>
                        <span className="mt-0.5 block font-mono text-[0.7rem] leading-tight text-zinc-400 tabular-nums">
                          {t.tv_sub} · {tvSize}
                        </span>
                      </span>
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopyTvLink()}
                      className="flex min-w-0 items-center gap-2.5 rounded-[12px] border border-white/[0.12] bg-[#11121a]/90 px-3 py-2.5 text-left text-white transition-colors hover:border-[#E8C882]/40 hover:bg-[#171923]"
                    >
                      <Icon3D name="link" size="sm" />
                      <span className="min-w-0">
                        <span className="block text-[0.85rem] font-semibold leading-tight">
                          {t.copy_tv_short}
                        </span>
                        <span className="mt-0.5 block text-[0.7rem] leading-tight text-zinc-400">
                          {t.copy_tv_meta}
                        </span>
                      </span>
                    </button>
                  </div>

                  {!portalConfig.downloadsPaused ? (
                    <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
                      <a
                        href={
                          hasApiBackend
                            ? './api/download/desktop?target=windows-setup'
                            : desktopRelease.windowsSetupUrl
                        }
                        onClick={() =>
                          handleTrackDownload(
                            getDesktopTrackTag(desktopRelease.version, 'win'),
                            'hero'
                          )
                        }
                        className="flex min-w-0 items-center gap-2.5 rounded-[12px] border border-white/[0.1] bg-[#11121a]/85 px-3 py-2.5 text-white transition-colors hover:border-[#E8C882]/35 hover:bg-[#171923]"
                      >
                        <Icon3D name="windows" size="sm" />
                        <span className="min-w-0">
                          <span className="block text-[0.83rem] font-semibold leading-tight">
                            {t.win_label}
                          </span>
                          <span className="mt-0.5 block font-mono text-[0.69rem] leading-snug text-zinc-400 tabular-nums">
                            {t.win_sub} ·{' '}
                            {formatMegabytes(desktopRelease.windowsSetupSizeBytes)}
                          </span>
                        </span>
                      </a>

                      <a
                        href={
                          hasApiBackend
                            ? './api/download/desktop?target=linux-deb'
                            : desktopRelease.linuxDebUrl
                        }
                        onClick={() =>
                          handleTrackDownload(
                            getDesktopTrackTag(desktopRelease.version, 'linux'),
                            'hero'
                          )
                        }
                        className="flex min-w-0 items-center gap-2.5 rounded-[12px] border border-white/[0.1] bg-[#11121a]/85 px-3 py-2.5 text-white transition-colors hover:border-[#E8C882]/35 hover:bg-[#171923]"
                      >
                        <Icon3D name="linux" size="sm" />
                        <span className="min-w-0">
                          <span className="block text-[0.83rem] font-semibold leading-tight">
                            {t.linux_label}
                          </span>
                          <span className="mt-0.5 block font-mono text-[0.69rem] leading-snug text-zinc-400 tabular-nums">
                            {t.linux_sub} ·{' '}
                            {formatMegabytes(desktopRelease.linuxDebSizeBytes)}
                          </span>
                        </span>
                      </a>
                    </div>
                  ) : null}
                </div>

                {/* Unboxed metadata footer line */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8rem] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 text-zinc-300">
                    <ShieldCheck
                      className="h-[15px] w-[15px] shrink-0 text-[#E8C882]"
                      aria-hidden="true"
                    />
                    <span>{t.official_safe}</span>
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {mobileSize} · Android 7.0+
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">
                    ·
                  </span>
                  <a
                    href="#guide"
                    className="font-semibold text-[#E8C882] transition-colors hover:text-[#F4DFB0]"
                  >
                    {t.how_to_install}
                  </a>
                </div>
              </div>

              {/* Interactive Live App Preview Device */}
              <div className="flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setEdition('mobile');
                    setLightboxIndex(heroSlideIdx);
                  }}
                  aria-label="Zoom MovieStream BD preview"
                  className="group relative w-[min(276px,74vw)] rounded-[34px] border border-[#E8C882]/30 bg-gradient-to-br from-[#2a2730] via-[#12121a] to-[#2e161b] p-2 shadow-[0_32px_64px_-22px_rgba(0,0,0,0.95)] transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882]"
                >
                  <div className="relative aspect-[540/1158] w-full overflow-hidden rounded-[26px] bg-[#050507]">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2 left-1/2 z-[2] h-3 w-12 -translate-x-1/2 rounded-full border border-white/[0.08] bg-[#040406]"
                    />
                    <img
                      src={currentHeroSlide.image}
                      alt={`${currentHeroSlide.title} — ${currentHeroSlide.subtitle}`}
                      referrerPolicy="no-referrer"
                      className="block h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.015]"
                    />
                  </div>
                </button>

                <div
                  role="tablist"
                  aria-label="Switch preview screen"
                  className="flex max-w-[360px] flex-wrap justify-center gap-1 rounded-xl border border-white/[0.08] bg-[#0e0f16]/90 p-1"
                >
                  {PREVIEW_SLIDES.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setHeroSlideIdx(idx)}
                      className={`rounded-lg px-2.5 py-1.5 text-[0.72rem] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        heroSlideIdx === idx
                          ? 'bg-[#E8C882] text-[#0b0a07]'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {t.stage_labels[idx] || slide.kicker}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* EDITORIAL CONTENT CONTAINER */}
          <div className="mx-auto max-w-[1180px] px-5 sm:px-7">
            {/* Full-Width 4-Column Hairline Highlights Strip */}
            <section
              aria-label="MovieStream BD highlights"
              className="mb-16 grid grid-cols-2 divide-y divide-white/[0.08] border-b border-white/[0.08] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
            >
              <div className="flex flex-col gap-1 py-7 sm:pr-6">
                <span className="font-display text-[1.45rem] font-bold tracking-[-0.025em] text-white tabular-nums">
                  {t.stat_uhd_val}
                </span>
                <span className="text-[0.8rem] text-zinc-400">
                  {t.stat_uhd}
                </span>
              </div>

              <div className="flex flex-col gap-1 py-7 pl-4 sm:px-6">
                <span className="font-display text-[1.45rem] font-bold tracking-[-0.025em] text-white">
                  {t.stat_sports_val}
                </span>
                <span className="text-[0.8rem] text-zinc-400">
                  {t.stat_sports}
                </span>
              </div>

              <div className="flex flex-col gap-1 py-7 sm:px-6">
                <span className="font-display text-[1.45rem] font-bold tracking-[-0.025em] text-white">
                  {t.stat_vault_val}
                </span>
                <span className="text-[0.8rem] text-zinc-400">
                  {t.stat_vault}
                </span>
              </div>

              <div className="flex flex-col gap-1 py-7 pl-4 sm:pl-6">
                <span className="font-display text-[1.45rem] font-bold tracking-[-0.025em] text-[#E8C882]">
                  {t.stat_free_val}
                </span>
                <span className="text-[0.8rem] text-zinc-400">
                  {t.stat_free}
                </span>
              </div>
            </section>

            {/* MOTION PROMO REEL */}
            <MotionPromoSection lang={lang} downloadHref="#download" />

            {/* APP SCREENSHOTS TOUR */}
            <ScreenshotShowcase
              lang={lang}
              edition={edition}
              onChangeEdition={(next) => {
                setEdition(next);
                setLightboxIndex(null);
              }}
              mobileSlides={PREVIEW_SLIDES}
              tvSlides={TV_PREVIEW_SLIDES}
              onSelectSlide={(index) => setLightboxIndex(index)}
            />

            {/* NEW YEAR 2027 CINEMA LIVING ROOM SPOTLIGHT */}
            <NewYearSpotlight lang={lang} />

            {/* ALL FEATURES — BENTO GRID */}
            <FeaturesBentoSection lang={lang} />

            {/* CHOOSE YOUR PLATFORM — DOWNLOAD CARDS */}
            <PlatformDownloadSection
              lang={lang}
              mobileRelease={latestMobileRelease}
              tvRelease={latestTvRelease}
              desktopRelease={desktopRelease}
              mobileDownloadHref={autoLatestMobileHref}
              tvDownloadHref={autoLatestTvHref}
              hasApiBackend={hasApiBackend}
              downloadsPaused={portalConfig.downloadsPaused}
              onSelectEdition={(target) => {
                setEdition(target);
                setLightboxIndex(null);
              }}
              onDownload={(trackTag, targetEdition) => {
                setEdition(targetEdition);
                handleTrackDownload(trackTag, 'hero');
                void syncReleases(true);
              }}
              onDesktopDownload={(trackTag) => {
                handleTrackDownload(trackTag, 'release_details');
              }}
              onCopyTvLink={() => void handleCopyTvLink()}
            />

            {/* RELEASE HISTORY & VERIFICATION */}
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
              hasApiBackend={hasApiBackend}
              isSyncing={isSyncingReleases}
              onSyncReleases={() => void syncReleases(true)}
              releaseStatsMap={releaseStatsMap}
              onDownloadRelease={(trackTag) =>
                handleTrackDownload(trackTag, 'release_details')
              }
            />

            {/* INSTALL GUIDE */}
            <InstallGuideSection
              lang={lang}
              edition={edition}
              onCopyCommand={(cmd) => void handleCopyCommand(cmd)}
            />

            {/* COMMUNITY RATINGS & REVIEWS */}
            <div ref={reviewsSectionRef}>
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
            </div>

            {/* FAQ */}
            <FaqSection lang={lang} />

            {/* QUIET FOOTER */}
            <footer className="flex flex-col items-center justify-between gap-4 border-t border-[#E8C882]/14 pt-8 pb-[96px] text-center text-[0.82rem] text-zinc-400 sm:flex-row sm:text-left md:py-10">
              <div
                onClick={handleFooterSecretTap}
                className="inline-flex select-none cursor-default items-center gap-2.5"
              >
                <MovieStreamLogoMark size={22} className="shrink-0" />
                <span>
                  &copy; 2027 MovieStream BD ·{' '}
                  <span className="text-zinc-500">{t.ny_download_edition}</span>
                </span>
              </div>

              <div className="flex items-center gap-5 text-xs text-zinc-400">
                <a href="#download" className="hover:text-[#E8C882] transition-colors">
                  {t.nav_download}
                </a>
                <a href="#guide" className="hover:text-[#E8C882] transition-colors">
                  {t.nav_guide}
                </a>
                <a href="#reviews" className="hover:text-[#E8C882] transition-colors">
                  {t.nav_reviews}
                </a>
                <span className="font-serif-display italic text-[#E8C882]">
                  {t.ny_greeting} {t.ny_year}
                </span>
              </div>
            </footer>
          </div>
        </main>
      )}

      {/* Mobile Sticky Quick-Download Bar */}
      {!isAdminOpen && !portalConfig.downloadsPaused ? (
        <div
          className={`fixed bottom-3 left-3.5 right-3.5 z-[45] flex items-center justify-between gap-3 rounded-[16px] border border-[#E8C882]/25 bg-[#11121a]/96 backdrop-blur-md py-2.5 pr-3 pl-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.82)] transition-all duration-200 md:hidden ${
            stickyVisible
              ? 'translate-y-0 opacity-100 pointer-events-auto'
              : 'translate-y-[120%] opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <MovieStreamLogoMark size={32} className="shrink-0" />
            <div className="min-w-0">
              <div className="truncate text-[0.86rem] font-bold leading-tight text-white">
                MovieStream<span className="text-[#ff2d3e]">BD</span>
              </div>
              <div className="truncate text-[0.72rem] text-zinc-400 tabular-nums">
                {t.sticky_sub} · {activeLatestRelease.tag}
              </div>
            </div>
          </div>
          <a
            href={autoLatestActiveHref}
            download={isDynamicActiveHref ? undefined : activeLatestFilename}
            onClick={() => {
              handleTrackDownload(activeLatestApk.trackTag, 'navbar');
              void syncReleases(true);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[11px] bg-[#e50914] px-3.5 py-2 text-[0.82rem] font-bold text-white whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.sticky_dl}</span>
          </a>
        </div>
      ) : null}

      {/* Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-[84px] left-1/2 z-[95] max-w-[calc(100vw-28px)] -translate-x-1/2 truncate rounded-[12px] border border-[#E8C882]/30 bg-[#151620] px-4.5 py-2.5 text-[0.83rem] font-semibold text-[#F4DFB0] shadow-[0_12px_28px_rgba(0,0,0,0.65)] transition-all duration-200 ${
          toastVisible
            ? 'translate-y-0 opacity-100'
            : 'translate-y-3.5 opacity-0 pointer-events-none'
        }`}
      >
        {toastMsg}
      </div>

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
