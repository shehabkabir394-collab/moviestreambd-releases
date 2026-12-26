import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Globe,
  KeyRound,
  LogIn,
  LogOut,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Save,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Smartphone,
  Star,
  Trash2,
  Tv,
  Users,
} from 'lucide-react';
import {
  checkIsUserAdmin,
  deleteReviewWithSummaryUpdate,
  fetchAdminDownloadEvents,
  fetchAdminReviews,
  fetchDailyStatsHistory,
  fetchOverviewForAdmin,
  fetchPlatformBreakdown,
  fetchPortalConfig,
  fetchRecentDevices,
  fetchReleaseStatsForAdmin,
  isLegacyMigrationMarkedDone,
  isOwnerAdminUser,
  migrateLegacyDataToPrimary,
  OWNER_ADMIN_EMAILS,
  recalculateReviewSummary,
  savePortalConfig,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeToAdminLiveDocs,
  updateAnalyticsOverview,
  updateDailyStatsEntry,
  updateReleaseStatCount,
  type AdminCheckResult,
  type BannerTone,
  type DeviceSessionRecord,
  type LegacyMigrationResult,
  type PlatformBreakdownItem,
  type PortalConfigData,
} from '../lib/admin';
import {
  fetchActivityCounts,
  getCachedAnalyticsSnapshot,
  getTodayDateKey,
  isProjectQuotaBlocked,
  isQuotaExceededError,
  markProjectQuotaBlocked,
  saveCachedAnalyticsSnapshot,
  type ActivityCountsData,
  type AnalyticsOverviewData,
  type DailyStatsData,
  type DownloadEventRecord,
} from '../lib/analytics';
import type { AppReviewRecord, ReviewSummaryData } from '../lib/reviews';
import {
  formatMegabytes,
  formatReleaseDate,
  getTvTrackTag,
  GITHUB_REPO,
  type AppEdition,
  type AppRelease,
} from '../data/releases';
import { copyTextToClipboard } from '../lib/download';

type AdminTab = 'analytics' | 'counters' | 'portal' | 'reviews' | 'access';
type DailyMetricKey = 'downloads' | 'activeDevices' | 'newDevices';

interface AdminPanelProps {
  authReady: boolean;
  user: User | null;
  mobileReleases: AppRelease[];
  tvReleases: AppRelease[];
  activity: ActivityCountsData;
  reviewSummary: ReviewSummaryData;
  portalConfig: PortalConfigData;
  isLiveSynced: boolean;
  isSyncingReleases: boolean;
  onSyncReleases: () => Promise<void> | void;
  onClearReleaseCache: () => void;
  onPortalConfigSaved: (next: PortalConfigData) => void;
  onRefreshPublicAnalytics: () => Promise<void> | void;
  onRefreshPublicReviews: () => Promise<void> | void;
  onClose: () => void;
}

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}

function parseErrorMessage(err: unknown): string {
  if (!(err instanceof Error)) return 'Operation failed. Please try again.';
  if (err.message.startsWith('{')) {
    try {
      const parsed = JSON.parse(err.message) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed.error?.includes('Missing or insufficient permissions')) {
        const target = parsed.path ? ` (${parsed.operationType || 'access'} on ${parsed.path})` : '';
        return `Permission denied by Firestore rules${target}. Ensure firestore.rules is published in Firebase Console and your account is a verified admin.`;
      }
      if (parsed.error) return parsed.error;
    } catch {
      // Fall through
    }
  }
  if (err.message.includes('Missing or insufficient permissions')) {
    return 'Permission denied by Firestore rules. Ensure firestore.rules is published in Firebase Console and your account is a verified admin.';
  }
  return err.message;
}

export function AdminPanel({
  authReady,
  user,
  mobileReleases,
  tvReleases,
  activity,
  reviewSummary,
  portalConfig,
  isLiveSynced,
  isSyncingReleases,
  onSyncReleases,
  onClearReleaseCache,
  onPortalConfigSaved,
  onRefreshPublicAnalytics,
  onRefreshPublicReviews,
  onClose,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [adminStatus, setAdminStatus] = useState<AdminCheckResult | null>(null);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [quotaReachedNotice, setQuotaReachedNotice] = useState<boolean>(() =>
    isProjectQuotaBlocked()
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [migratingLegacy, setMigratingLegacy] = useState<boolean>(false);
  const [legacyMigrated, setLegacyMigrated] = useState<boolean>(() =>
    isLegacyMigrationMarkedDone()
  );
  const [liveReviewSummary, setLiveReviewSummary] =
    useState<ReviewSummaryData>(reviewSummary);
  const reviewsLoadedRef = useRef<boolean>(false);
  const activeTabRef = useRef<AdminTab>(activeTab);
  activeTabRef.current = activeTab;

  // Analytics state
  const [overview, setOverview] = useState<AnalyticsOverviewData>(
    () =>
      getCachedAnalyticsSnapshot()?.overview ?? {
        totalDownloads: 0,
        uniqueDevices: 0,
      }
  );
  const [adminActivity, setAdminActivity] =
    useState<ActivityCountsData>(activity);
  const [dailyHistory, setDailyHistory] = useState<DailyStatsData[]>(
    () => getCachedAnalyticsSnapshot()?.dailyHistory ?? []
  );
  const [chartMetric, setChartMetric] = useState<DailyMetricKey>('downloads');
  const [chartRange, setChartRange] = useState<7 | 14 | 30>(14);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | null>(null);
  const [platformBreakdown, setPlatformBreakdown] = useState<
    PlatformBreakdownItem[]
  >([]);
  const [recentDevices, setRecentDevices] = useState<DeviceSessionRecord[]>([]);
  const [events, setEvents] = useState<DownloadEventRecord[]>(
    () => getCachedAnalyticsSnapshot()?.recentEvents ?? []
  );
  const [eventEditionFilter, setEventEditionFilter] = useState<
    'all' | 'mobile' | 'tv'
  >('all');
  const [releaseStatsMap, setReleaseStatsMap] = useState<
    Record<string, number>
  >(() => getCachedAnalyticsSnapshot()?.releaseStatsMap ?? {});

  // Counters editor state
  const [githubTotalDownloads, setGithubTotalDownloads] = useState<
    number | null
  >(() => {
    try {
      const raw = Number(localStorage.getItem('msbd_gh_total_dl_v1') || '');
      return Number.isFinite(raw) && raw > 0 ? raw : null;
    } catch {
      return null;
    }
  });
  const [editTotalDownloads, setEditTotalDownloads] = useState<string>('0');
  const [editUniqueDevices, setEditUniqueDevices] = useState<string>('0');
  const [savingOverview, setSavingOverview] = useState<boolean>(false);

  const [editDateKey, setEditDateKey] = useState<string>(() =>
    getTodayDateKey()
  );
  const [editDailyDownloads, setEditDailyDownloads] = useState<string>('0');
  const [editDailyNewDevices, setEditDailyNewDevices] = useState<string>('0');
  const [editDailyActiveDevices, setEditDailyActiveDevices] =
    useState<string>('0');
  const [savingDaily, setSavingDaily] = useState<boolean>(false);

  const [releaseEdits, setReleaseEdits] = useState<Record<string, string>>({});
  const [savingReleaseTag, setSavingReleaseTag] = useState<string | null>(null);

  // Portal config form state
  const [bannerEnabled, setBannerEnabled] = useState<boolean>(
    portalConfig.bannerEnabled
  );
  const [bannerText, setBannerText] = useState<string>(portalConfig.bannerText);
  const [bannerTone, setBannerTone] = useState<BannerTone>(
    portalConfig.bannerTone
  );
  const [defaultEdition, setDefaultEdition] = useState<AppEdition>(
    portalConfig.defaultEdition
  );
  const [downloadsPaused, setDownloadsPaused] = useState<boolean>(
    portalConfig.downloadsPaused
  );
  const [tvApkOverrideUrl, setTvApkOverrideUrl] = useState<string>(
    portalConfig.tvApkOverrideUrl
  );
  const [savingPortalConfig, setSavingPortalConfig] = useState<boolean>(false);

  // Reviews moderation state
  const [adminReviews, setAdminReviews] = useState<AppReviewRecord[]>([]);
  const [reviewSearch, setReviewSearch] = useState<string>('');
  const [reviewAppFilter, setReviewAppFilter] = useState<
    'all' | 'mobile' | 'tv'
  >('all');
  const [reviewStarFilter, setReviewStarFilter] = useState<number | 'all'>('all');
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<
    string | null
  >(null);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [recalculatingSummary, setRecalculatingSummary] =
    useState<boolean>(false);

  // Owner-only access lock state
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);
  const [copiedHost, setCopiedHost] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Verify admin privileges whenever auth state changes
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAdminStatus({ isAdmin: false, reason: 'Sign in to continue.' });
      return;
    }
    let cancelled = false;
    setCheckingAdmin(true);
    setAuthError(null);
    void checkIsUserAdmin(user)
      .then((res) => {
        if (!cancelled) setAdminStatus(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setAdminStatus({
            isAdmin: false,
            reason: parseErrorMessage(err),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingAdmin(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Sync portal config draft when external prop updates
  useEffect(() => {
    setBannerEnabled(portalConfig.bannerEnabled);
    setBannerText(portalConfig.bannerText);
    setBannerTone(portalConfig.bannerTone);
    setDefaultEdition(portalConfig.defaultEdition);
    setDownloadsPaused(portalConfig.downloadsPaused);
    setTvApkOverrideUrl(portalConfig.tvApkOverrideUrl);
  }, [portalConfig]);

  useEffect(() => {
    setLiveReviewSummary(reviewSummary);
  }, [reviewSummary]);

  const mobileReleasesRef = useRef(mobileReleases);
  mobileReleasesRef.current = mobileReleases;
  const tvReleasesRef = useRef(tvReleases);
  tvReleasesRef.current = tvReleases;
  const onPortalConfigSavedRef = useRef(onPortalConfigSaved);
  onPortalConfigSavedRef.current = onPortalConfigSaved;

  const loadAllAdminData = useCallback(
    async (force = false) => {
      if (!adminStatus?.isAdmin) return;
      setLoadingData(true);
      setPanelError(null);

      try {
        const fetchGithubTotalDownloads = async (): Promise<number | null> => {
          try {
            const apiStatsRes = await fetch('./api/github-stats', {
              cache: 'no-store',
              headers: { Accept: 'application/json' },
            });
            if (apiStatsRes.ok) {
              const ct = apiStatsRes.headers.get('content-type') || '';
              if (ct.includes('application/json')) {
                const payload = (await apiStatsRes.json()) as {
                  ok?: boolean;
                  githubTotalDownloads?: number | null;
                };
                if (
                  payload?.ok &&
                  typeof payload.githubTotalDownloads === 'number' &&
                  Number.isFinite(payload.githubTotalDownloads)
                ) {
                  try {
                    localStorage.setItem(
                      'msbd_gh_total_dl_v1',
                      String(payload.githubTotalDownloads)
                    );
                  } catch {
                    // Ignore storage failures
                  }
                  return payload.githubTotalDownloads;
                }
              }
            }
          } catch {
            // Fall back to direct GitHub API
          }

          try {
            const res = await fetch(
              `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=100`,
              {
                cache: 'no-store',
                headers: { Accept: 'application/vnd.github+json' },
              }
            );
            if (!res.ok) return null;
            const items = (await res.json()) as Array<{
              draft?: boolean;
              assets?: Array<{ name?: string; download_count?: number }>;
            }>;
            if (!Array.isArray(items)) return null;
            let sum = 0;
            for (const rel of items) {
              if (rel.draft) continue;
              for (const asset of rel.assets ?? []) {
                if (asset.name?.toLowerCase().endsWith('.apk')) {
                  sum += Number(asset.download_count ?? 0);
                }
              }
            }
            try {
              localStorage.setItem('msbd_gh_total_dl_v1', String(sum));
            } catch {
              // Ignore storage failures
            }
            return sum;
          } catch {
            return null;
          }
        };

        const shouldRefreshReviews =
          activeTabRef.current === 'reviews' || reviewsLoadedRef.current;

        const [
          overviewRes,
          dailyRes,
          platformRes,
          devicesRes,
          eventsRes,
          releaseRes,
          configRes,
          activityRes,
          ghTotalRes,
          reviewsRes,
        ] = await Promise.allSettled([
          fetchOverviewForAdmin(force),
          fetchDailyStatsHistory(14, force),
          fetchPlatformBreakdown(force),
          fetchRecentDevices(15, force),
          fetchAdminDownloadEvents(20, force),
          fetchReleaseStatsForAdmin(force),
          fetchPortalConfig(),
          fetchActivityCounts(force),
          fetchGithubTotalDownloads(),
          shouldRefreshReviews
            ? fetchAdminReviews(20, force)
            : Promise.resolve<AppReviewRecord[] | null>(null),
        ]);

        const warnings: string[] = [];
        let quotaHit = false;

        if (overviewRes.status === 'fulfilled') {
          setOverview(overviewRes.value);
          setEditTotalDownloads(String(overviewRes.value.totalDownloads));
          setEditUniqueDevices(String(overviewRes.value.uniqueDevices));
        } else {
          if (isQuotaExceededError(overviewRes.reason)) quotaHit = true;
          warnings.push(`Overview: ${parseErrorMessage(overviewRes.reason)}`);
        }

        if (dailyRes.status === 'fulfilled') {
          setDailyHistory(dailyRes.value);
          const todayEntry = dailyRes.value.find(
            (d) => d.dateKey === editDateKey
          );
          if (todayEntry) {
            setEditDailyDownloads(String(todayEntry.downloads));
            setEditDailyNewDevices(String(todayEntry.newDevices));
            setEditDailyActiveDevices(String(todayEntry.activeDevices));
          }
        } else {
          if (isQuotaExceededError(dailyRes.reason)) quotaHit = true;
          warnings.push(`Daily stats: ${parseErrorMessage(dailyRes.reason)}`);
        }

        if (platformRes.status === 'fulfilled') {
          setPlatformBreakdown(platformRes.value);
        } else if (isQuotaExceededError(platformRes.reason)) {
          quotaHit = true;
        }

        if (devicesRes.status === 'fulfilled') {
          setRecentDevices(devicesRes.value);
        } else if (isQuotaExceededError(devicesRes.reason)) {
          quotaHit = true;
        }

        if (eventsRes.status === 'fulfilled') {
          setEvents(eventsRes.value);
        } else if (isQuotaExceededError(eventsRes.reason)) {
          quotaHit = true;
        }

        if (activityRes.status === 'fulfilled') {
          setAdminActivity(activityRes.value);
        }

        if (releaseRes.status === 'fulfilled') {
          setReleaseStatsMap(releaseRes.value);
          const nextEdits: Record<string, string> = {};
          for (const rel of mobileReleasesRef.current) {
            nextEdits[rel.tag] = String(releaseRes.value[rel.tag] ?? 0);
          }
          for (const rel of tvReleasesRef.current) {
            const tvTag = getTvTrackTag(rel.tag);
            nextEdits[tvTag] = String(releaseRes.value[tvTag] ?? 0);
          }
          setReleaseEdits(nextEdits);
        } else if (isQuotaExceededError(releaseRes.reason)) {
          quotaHit = true;
        }

        if (reviewsRes.status === 'fulfilled' && reviewsRes.value !== null) {
          setAdminReviews(reviewsRes.value);
          reviewsLoadedRef.current = true;
        } else if (reviewsRes.status === 'rejected') {
          if (isQuotaExceededError(reviewsRes.reason)) quotaHit = true;
          warnings.push(`Reviews: ${parseErrorMessage(reviewsRes.reason)}`);
        }

        if (configRes.status === 'fulfilled') {
          onPortalConfigSavedRef.current(configRes.value);
        }

        if (ghTotalRes.status === 'fulfilled' && ghTotalRes.value !== null) {
          setGithubTotalDownloads(ghTotalRes.value);
        }

        if (quotaHit || isProjectQuotaBlocked()) {
          setQuotaReachedNotice(true);
          setPanelError(
            'Firestore daily free-tier read quota (50,000 read units/day) is currently reached for project nomadic-house-gc43l. Showing cached stats where available; quota resets daily at midnight Pacific.'
          );
        } else if (warnings.length > 0) {
          setQuotaReachedNotice(false);
          setPanelError(warnings[0]);
        } else {
          setQuotaReachedNotice(false);
        }
      } finally {
        setLoadingData(false);
      }
    },
    [adminStatus?.isAdmin, editDateKey]
  );

  useEffect(() => {
    if (adminStatus?.isAdmin) {
      void loadAllAdminData(false);
    }
  }, [adminStatus?.isAdmin, loadAllAdminData]);

  // Real-time single-doc listeners for instant Admin dashboard updates (4 docs total)
  useEffect(() => {
    if (!authReady || !adminStatus?.isAdmin) return;
    const todayKey = getTodayDateKey();
    const unsub = subscribeToAdminLiveDocs(todayKey, {
      onOverview: (next) => {
        setOverview(next);
        setEditTotalDownloads(String(next.totalDownloads));
        setEditUniqueDevices(String(next.uniqueDevices));
        setQuotaReachedNotice(false);
      },
      onTodayStats: (todayEntry) => {
        setDailyHistory((prev) => {
          const idx = prev.findIndex((d) => d.dateKey === todayEntry.dateKey);
          const next =
            idx >= 0
              ? prev.map((d, i) => (i === idx ? todayEntry : d))
              : [...prev, todayEntry].sort((a, b) =>
                  a.dateKey.localeCompare(b.dateKey)
                );
          saveCachedAnalyticsSnapshot({ dailyHistory: next });
          return next;
        });
      },
      onReviewSummary: (summary) => {
        setLiveReviewSummary(summary);
      },
      onPortalConfig: (cfg) => {
        onPortalConfigSavedRef.current(cfg);
      },
      onQuotaError: () => {
        setQuotaReachedNotice(true);
      },
    });
    return () => {
      unsub();
    };
  }, [authReady, adminStatus?.isAdmin]);

  // Lazy-load review list only when the Reviews tab is opened
  useEffect(() => {
    if (!adminStatus?.isAdmin || activeTab !== 'reviews') return;
    if (reviewsLoadedRef.current) return;
    let cancelled = false;
    void fetchAdminReviews(20, false)
      .then((items) => {
        if (!cancelled) {
          setAdminReviews(items);
          reviewsLoadedRef.current = true;
        }
      })
      .catch((err) => {
        if (!cancelled && isQuotaExceededError(err)) {
          markProjectQuotaBlocked();
          setQuotaReachedNotice(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [adminStatus?.isAdmin, activeTab]);

  // Update daily counter inputs when selected date changes
  useEffect(() => {
    const match = dailyHistory.find((d) => d.dateKey === editDateKey);
    if (match) {
      setEditDailyDownloads(String(match.downloads));
      setEditDailyNewDevices(String(match.newDevices));
      setEditDailyActiveDevices(String(match.activeDevices));
    } else {
      setEditDailyDownloads('0');
      setEditDailyNewDevices('0');
      setEditDailyActiveDevices('0');
    }
  }, [editDateKey, dailyHistory]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    setUnauthorizedHost(null);
    try {
      const signedUser = await signInAdminWithGoogle();
      if (!isOwnerAdminUser(signedUser)) {
        await signOutAdmin().catch(() => {});
        setAdminStatus({
          isAdmin: false,
          reason: 'Access denied. Only the portal owner account can sign in here.',
        });
        setAuthError(
          `Access denied for ${signedUser.email || 'this account'}. Only the portal owner can enter.`
        );
      }
    } catch (err) {
      const msg = parseErrorMessage(err);
      if (msg.includes('unauthorized-domain')) {
        const host =
          typeof window !== 'undefined' ? window.location.hostname : '';
        setUnauthorizedHost(host);
        setAuthError(
          'This domain is not yet authorized in Firebase Authentication for this project.'
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutAdmin();
      setAdminStatus(null);
    } finally {
      setAuthBusy(false);
    }
  };

  const saveOverviewValues = async (
    nextDownloads: number,
    nextUniqueDevices: number
  ) => {
    const safeDownloads = Math.max(0, Math.round(Number(nextDownloads) || 0));
    const safeDevices = Math.max(0, Math.round(Number(nextUniqueDevices) || 0));
    setSavingOverview(true);
    setPanelError(null);
    try {
      await updateAnalyticsOverview(safeDownloads, safeDevices);
      const savedOverview: AnalyticsOverviewData = {
        totalDownloads: safeDownloads,
        uniqueDevices: safeDevices,
      };
      setOverview(savedOverview);
      setEditTotalDownloads(String(safeDownloads));
      setEditUniqueDevices(String(safeDevices));
      saveCachedAnalyticsSnapshot({
        overview: savedOverview,
        source: 'primary',
      });
      showToast(
        `Saved Unified DB Total Downloads (${safeDownloads.toLocaleString()}).`
      );
    } catch (err) {
      if (isQuotaExceededError(err)) {
        markProjectQuotaBlocked();
        setQuotaReachedNotice(true);
        setPanelError(
          'Firestore daily free-tier quota is currently exceeded for project nomadic-house-gc43l. Wait until midnight Pacific for quota reset (or upgrade billing) to save to the database.'
        );
      } else {
        setPanelError(parseErrorMessage(err));
      }
    } finally {
      setSavingOverview(false);
    }
  };

  const handleSaveOverview = async (e: FormEvent) => {
    e.preventDefault();
    await saveOverviewValues(
      Number(editTotalDownloads),
      Number(editUniqueDevices)
    );
  };

  const handleSaveDaily = async (e: FormEvent) => {
    e.preventDefault();
    setSavingDaily(true);
    setPanelError(null);
    try {
      const dl = Math.max(0, Math.round(Number(editDailyDownloads) || 0));
      const nd = Math.max(0, Math.round(Number(editDailyNewDevices) || 0));
      const ad = Math.max(0, Math.round(Number(editDailyActiveDevices) || 0));
      await updateDailyStatsEntry(editDateKey, dl, nd, ad);
      const entry: DailyStatsData = {
        dateKey: editDateKey,
        downloads: dl,
        newDevices: nd,
        activeDevices: ad,
      };
      setDailyHistory((prev) => {
        const idx = prev.findIndex((d) => d.dateKey === editDateKey);
        const next =
          idx >= 0
            ? prev.map((d, i) => (i === idx ? entry : d))
            : [...prev, entry].sort((a, b) =>
                a.dateKey.localeCompare(b.dateKey)
              );
        saveCachedAnalyticsSnapshot({ dailyHistory: next });
        return next;
      });
      showToast(`Daily stats saved for ${editDateKey}.`);
    } catch (err) {
      setPanelError(parseErrorMessage(err));
    } finally {
      setSavingDaily(false);
    }
  };

  const handleSaveReleaseCount = async (tag: string) => {
    setSavingReleaseTag(tag);
    setPanelError(null);
    try {
      const nextCount = Math.max(0, Math.round(Number(releaseEdits[tag] ?? 0)));
      await updateReleaseStatCount(tag, nextCount);
      setReleaseStatsMap((prev) => {
        const next = { ...prev, [tag]: nextCount };
        saveCachedAnalyticsSnapshot({ releaseStatsMap: next });
        return next;
      });
      showToast(`Updated ${tag} portal download count to ${nextCount}.`);
    } catch (err) {
      setPanelError(parseErrorMessage(err));
    } finally {
      setSavingReleaseTag(null);
    }
  };

  const handleMergeLegacyData = async () => {
    setMigratingLegacy(true);
    setPanelError(null);
    try {
      const result: LegacyMigrationResult =
        await migrateLegacyDataToPrimary(githubTotalDownloads);
      setLegacyMigrated(true);
      reviewsLoadedRef.current = false;
      setOverview({
        totalDownloads: result.totalDownloads,
        uniqueDevices: result.uniqueDevices,
      });
      setEditTotalDownloads(String(result.totalDownloads));
      setEditUniqueDevices(String(result.uniqueDevices));
      showToast(
        `Merged into Unified DB: ${result.totalDownloads.toLocaleString()} downloads, ${result.mergedDaily} daily logs, ${result.mergedReleases} release stats, ${result.migratedReviews} reviews.`
      );
      void loadAllAdminData(true);
      void onRefreshPublicReviews();
      void onRefreshPublicAnalytics();
    } catch (err) {
      setPanelError(parseErrorMessage(err));
    } finally {
      setMigratingLegacy(false);
    }
  };

  const handleSavePortalSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPortalConfig(true);
    setPanelError(null);
    try {
      const saved = await savePortalConfig({
        bannerEnabled,
        bannerText,
        bannerTone,
        defaultEdition,
        downloadsPaused,
        tvApkOverrideUrl,
      });
      onPortalConfigSaved(saved);
      showToast('Portal configuration saved and applied live.');
    } catch (err) {
      setPanelError(parseErrorMessage(err));
    } finally {
      setSavingPortalConfig(false);
    }
  };

  const handleDeleteReview = async (review: AppReviewRecord) => {
    setDeletingReviewId(review.reviewId);
    setPanelError(null);
    try {
      await deleteReviewWithSummaryUpdate(review);
      setAdminReviews((prev) =>
        prev.filter((r) => r.reviewId !== review.reviewId)
      );
      setConfirmDeleteReviewId(null);
      showToast(`Deleted review by ${review.reviewerName}.`);
      await onRefreshPublicReviews();
    } catch (err) {
      setPanelError(parseErrorMessage(err));
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleRecalculateSummary = async () => {
    setRecalculatingSummary(true);
    setPanelError(null);
    try {
      await recalculateReviewSummary();
      showToast('Review rating summary recalculated from live reviews.');
      await onRefreshPublicReviews();
    } catch (err) {
      setPanelError(parseErrorMessage(err));
    } finally {
      setRecalculatingSummary(false);
    }
  };

  const handleExportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: 'unified-primary',
      overview,
      activity: adminActivity,
      platformBreakdown,
      dailyHistory,
      releaseStatsMap,
      recentEvents: events,
      reviewSummary: liveReviewSummary,
      reviewsCount: adminReviews.length,
      portalConfig,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `moviestreambd-admin-report-${getTodayDateKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Exported analytics JSON report.');
  };

  // Derived analytics metrics
  const visibleChartDays = useMemo(
    () => dailyHistory.slice(-chartRange),
    [dailyHistory, chartRange]
  );

  const chartMax = useMemo(() => {
    let maxVal = 1;
    for (const d of visibleChartDays) {
      maxVal = Math.max(maxVal, d[chartMetric]);
    }
    return maxVal;
  }, [visibleChartDays, chartMetric]);

  const windowTotals = useMemo(() => {
    return visibleChartDays.reduce(
      (acc, d) => ({
        downloads: acc.downloads + d.downloads,
        activeDevices: acc.activeDevices + d.activeDevices,
        newDevices: acc.newDevices + d.newDevices,
      }),
      { downloads: 0, activeDevices: 0, newDevices: 0 }
    );
  }, [visibleChartDays]);

  const totalPlatformDevices = useMemo(
    () => platformBreakdown.reduce((sum, p) => sum + p.count, 0),
    [platformBreakdown]
  );

  const sourceBreakdown = useMemo(() => {
    const counts = { hero: 0, navbar: 0, release_details: 0, mobile: 0, tv: 0 };
    for (const ev of events) {
      if (ev.source === 'hero') counts.hero += 1;
      else if (ev.source === 'navbar') counts.navbar += 1;
      else if (ev.source === 'release_details') counts.release_details += 1;
      if (ev.releaseTag.endsWith('-tv')) counts.tv += 1;
      else counts.mobile += 1;
    }
    return counts;
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (eventEditionFilter === 'all') return events;
    return events.filter((ev) =>
      eventEditionFilter === 'tv'
        ? ev.releaseTag.endsWith('-tv')
        : !ev.releaseTag.endsWith('-tv')
    );
  }, [events, eventEditionFilter]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return adminReviews.filter((rev) => {
      if (reviewAppFilter === 'tv' && !rev.appVersion.endsWith('-tv')) {
        return false;
      }
      if (reviewAppFilter === 'mobile' && rev.appVersion.endsWith('-tv')) {
        return false;
      }
      if (
        reviewStarFilter !== 'all' &&
        Math.round(rev.rating) !== reviewStarFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        rev.reviewerName.toLowerCase().includes(q) ||
        rev.comment.toLowerCase().includes(q) ||
        rev.appVersion.toLowerCase().includes(q)
      );
    });
  }, [adminReviews, reviewSearch, reviewAppFilter, reviewStarFilter]);

  const todayStats = useMemo(() => {
    const today = getTodayDateKey();
    return (
      dailyHistory.find((d) => d.dateKey === today) ?? {
        dateKey: today,
        downloads: 0,
        newDevices: 0,
        activeDevices: 0,
      }
    );
  }, [dailyHistory]);

  const avgRating =
    liveReviewSummary.totalReviews > 0
      ? (liveReviewSummary.ratingSum / liveReviewSummary.totalReviews).toFixed(1)
      : '0.0';

  const allEditableReleases = useMemo(() => {
    const items: Array<{
      key: string;
      tag: string;
      label: string;
      edition: AppEdition;
      githubDownloads: number;
    }> = [];
    for (const rel of mobileReleases) {
      items.push({
        key: `m-${rel.tag}`,
        tag: rel.tag,
        label: rel.tag,
        edition: 'mobile',
        githubDownloads: rel.totalDownloads,
      });
    }
    for (const rel of tvReleases) {
      const tvTag = getTvTrackTag(rel.tag);
      items.push({
        key: `tv-${tvTag}`,
        tag: tvTag,
        label: `${rel.tag} (TV)`,
        edition: 'tv',
        githubDownloads: rel.totalDownloads,
      });
    }
    return items;
  }, [mobileReleases, tvReleases]);

  // --- Auth Gate Rendering ---
  if (!authReady || checkingAdmin) {
    return (
      <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-white/10 bg-[#121216] p-10 text-center space-y-3">
          <RefreshCw
            className="mx-auto h-6 w-6 animate-spin text-zinc-400"
            aria-hidden="true"
          />
          <p className="text-sm text-zinc-300">
            Verifying administrator session...
          </p>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-xl px-4 sm:px-6 py-14 space-y-6">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Releases Portal</span>
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#121216] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E50914]/30 bg-[#E50914]/15 text-[#E50914]">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                MovieStream BD Admin Panel
              </h1>
              <p className="text-xs text-zinc-400">
                Sign in with an authorized Google administrator account
              </p>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">
            Access live Phone &amp; Android TV analytics, daily traffic charts,
            device telemetry, counter calibration, review moderation, and live
            portal configuration.
          </p>

          {authError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-200 space-y-2.5"
            >
              <p>{authError}</p>
              {unauthorizedHost ? (
                <div className="space-y-2 pt-1 border-t border-rose-500/20">
                  <p className="text-[11px] text-rose-100/90 leading-relaxed">
                    Add this domain under{' '}
                    <span className="font-semibold">
                      Firebase Console → Authentication → Settings → Authorized
                      domains
                    </span>
                    :
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-md border border-white/15 bg-[#09090B] px-2.5 py-1.5">
                    <code className="font-mono text-[11px] text-cyan-300 truncate">
                      {unauthorizedHost}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextToClipboard(unauthorizedHost);
                        if (ok) {
                          setCopiedHost(true);
                          window.setTimeout(() => setCopiedHost(false), 2000);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-zinc-200 hover:text-white shrink-0"
                    >
                      {copiedHost ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={authBusy}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#E50914] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] disabled:opacity-60 min-h-[44px]"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>
              {authBusy ? 'Opening Google Sign-In...' : 'Sign in with Google'}
            </span>
          </button>
        </div>
      </section>
    );
  }

  if (!adminStatus?.isAdmin) {
    return (
      <section className="mx-auto max-w-xl px-4 sm:px-6 py-14 space-y-6">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Releases Portal</span>
        </button>

        <div className="rounded-2xl border border-rose-500/30 bg-[#121216] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                Owner Access Only
              </h1>
              <p className="text-xs text-zinc-400">
                Signed in as {user.email || 'Unknown user'}
              </p>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">
            {adminStatus?.reason ||
              'Access denied. Only the portal owner can enter this admin panel.'}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={authBusy}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-white hover:border-white/30"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Switch Google Account</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E50914] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#F41B26]"
            >
              <span>Return to Portal</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Admin Control Center"
      className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-20 space-y-6"
    >
      {/* Top Admin Header */}
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#16161C] via-[#111116] to-[#0B0B0E] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-white/30 hover:text-white transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Portal</span>
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verified Admin</span>
              </span>
              <span className="font-mono text-xs text-zinc-400">
                {user.email}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white pt-1">
              Admin Command Center
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Unified Real-Time DB Status */}
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unified Live DB</span>
            </span>

            <button
              type="button"
              onClick={() => void loadAllAdminData(true)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Reload</span>
            </button>

            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-rose-400/40 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-4"
        >
          {(
            [
              { id: 'analytics', label: 'Analytics & Telemetry', icon: BarChart3 },
              { id: 'counters', label: 'Counters & Calibration', icon: Sliders },
              { id: 'portal', label: 'Portal & Releases', icon: Globe },
              {
                id: 'reviews',
                label: `Reviews (${liveReviewSummary.totalReviews || adminReviews.length})`,
                icon: MessageSquare,
              },
              { id: 'access', label: 'Admin Access', icon: KeyRound },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E50914] text-white'
                    : 'border border-white/10 bg-[#09090B] text-zinc-400 hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {toastMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      ) : null}

      {panelError ? (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-200"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{panelError}</span>
          </div>
          {quotaReachedNotice ? (
            <a
              href="https://console.firebase.google.com/project/nomadic-house-gc43l/firestore/databases/ai-studio-moviestreambdrel-13771541-9a92-4a3f-9075-4d551f2a1281/data?openUpgradeDialog=true"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
            >
              View Firebase Quota / Upgrade
            </a>
          ) : null}
        </div>
      ) : null}

      {/* TAB 1: ANALYTICS & TELEMETRY */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* 6-Card KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                label: 'Total Downloads',
                value:
                  overview.totalDownloads > 0
                    ? overview.totalDownloads.toLocaleString()
                    : githubTotalDownloads !== null
                      ? githubTotalDownloads.toLocaleString()
                      : '0',
                sub:
                  overview.totalDownloads > 0
                    ? githubTotalDownloads !== null
                      ? `Unified Live DB · Releases: ${githubTotalDownloads.toLocaleString()}`
                      : 'Unified Live DB'
                    : githubTotalDownloads !== null
                      ? `Releases Live (${quotaReachedNotice ? 'DB quota reached' : 'DB empty'})`
                      : 'Unified Live DB',
                color: 'text-[#22D3EE]',
              },
              {
                label: 'Unique Devices',
                value: overview.uniqueDevices.toLocaleString(),
                sub: 'All-time tracked',
                color: 'text-[#818CF8]',
              },
              {
                label: 'Active Now (5m)',
                value: adminActivity.activeNow.toLocaleString(),
                sub: 'Live heartbeat',
                color: 'text-[#34D399]',
              },
              {
                label: 'Active 24h',
                value: adminActivity.active24h.toLocaleString(),
                sub: 'Unique in 24h',
                color: 'text-white',
              },
              {
                label: 'Downloads Today',
                value: todayStats.downloads.toLocaleString(),
                sub: `${todayStats.activeDevices} active · ${todayStats.newDevices} new`,
                color: 'text-[#A3E635]',
              },
              {
                label: 'Community Rating',
                value: `${avgRating} ★`,
                sub: `${liveReviewSummary.totalReviews} reviews`,
                color: 'text-amber-300',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-white/10 bg-[#121216] p-4"
              >
                <div className="text-[11px] font-medium text-zinc-400">
                  {kpi.label}
                </div>
                <div
                  className={`mt-1.5 font-display text-2xl font-extrabold tabular-nums ${kpi.color}`}
                >
                  {kpi.value}
                </div>
                <div className="mt-1 text-[11px] text-zinc-500">{kpi.sub}</div>
              </div>
            ))}
          </div>

          {/* Daily Trend Bar Chart */}
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Daily Traffic &amp; Download Trends
                </h2>
                <p className="text-xs text-zinc-400">
                  Last {chartRange} recorded days · Total:{' '}
                  <span className="font-mono text-zinc-200">
                    {windowTotals[chartMetric].toLocaleString()}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-white/10 bg-[#09090B] p-1">
                  {(
                    [
                      ['downloads', 'Downloads'],
                      ['activeDevices', 'Active Devices'],
                      ['newDevices', 'New Devices'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setChartMetric(key)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        chartMetric === key
                          ? 'bg-[#E50914] text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex rounded-lg border border-white/10 bg-[#09090B] p-1">
                  {([7, 14, 30] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        setChartRange(days);
                        setSelectedDayIndex(null);
                      }}
                      className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                        chartRange === days
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {days}D
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {visibleChartDays.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-400">
                No daily stats recorded in the Unified DB yet.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-[repeat(auto-fit,minmax(20px,1fr))] items-end gap-2 h-44 rounded-xl border border-white/10 bg-[#09090B] px-4 pt-6 pb-3">
                  {visibleChartDays.map((day, idx) => {
                    const val = day[chartMetric];
                    const heightPct = Math.max(
                      6,
                      Math.round((val / chartMax) * 100)
                    );
                    const isSelected = selectedDayIndex === idx;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => setSelectedDayIndex(idx)}
                        title={`${day.dateKey}: ${day.downloads} downloads, ${day.activeDevices} active, ${day.newDevices} new`}
                        className="group flex h-full flex-col items-center justify-end gap-1.5 focus-visible:outline-none"
                      >
                        <span className="font-mono text-[10px] text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                          {val}
                        </span>
                        <div
                          className={`w-full max-w-[26px] rounded-t-md transition-all ${
                            isSelected
                              ? 'bg-[#E50914]'
                              : chartMetric === 'downloads'
                                ? 'bg-cyan-400/75 group-hover:bg-cyan-300'
                                : chartMetric === 'activeDevices'
                                  ? 'bg-emerald-400/75 group-hover:bg-emerald-300'
                                  : 'bg-indigo-400/75 group-hover:bg-indigo-300'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="font-mono text-[10px] text-zinc-500">
                          {day.dateKey.slice(5)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedDayIndex !== null && visibleChartDays[selectedDayIndex] ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D0E13] px-4 py-2.5 text-xs">
                    <span className="font-mono font-semibold text-white">
                      {visibleChartDays[selectedDayIndex].dateKey}
                    </span>
                    <div className="flex flex-wrap items-center gap-4 tabular-nums">
                      <span className="text-cyan-300">
                        Downloads:{' '}
                        {visibleChartDays[selectedDayIndex].downloads}
                      </span>
                      <span className="text-emerald-300">
                        Active:{' '}
                        {visibleChartDays[selectedDayIndex].activeDevices}
                      </span>
                      <span className="text-indigo-300">
                        New: {visibleChartDays[selectedDayIndex].newDevices}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Platform Breakdown + Source & Edition Split */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white">
                  Device OS Breakdown
                </h2>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">
                  {totalPlatformDevices.toLocaleString()} devices
                </span>
              </div>
              <div className="space-y-3">
                {platformBreakdown.map((item) => {
                  const pct =
                    totalPlatformDevices > 0
                      ? Math.round((item.count / totalPlatformDevices) * 100)
                      : 0;
                  return (
                    <div key={item.platform} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">
                          {item.platform}
                        </span>
                        <span className="font-mono text-zinc-400 tabular-nums">
                          {item.count.toLocaleString()} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#E50914] to-cyan-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white">
                  Download Channel &amp; Edition Split
                </h2>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">
                  Last {events.length} events
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-[#09090B] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <Smartphone className="h-3.5 w-3.5 text-cyan-300" />
                    <span>Phone APK</span>
                  </div>
                  <div className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                    {sourceBreakdown.mobile}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#09090B] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <Tv className="h-3.5 w-3.5 text-rose-300" />
                    <span>Android TV APK</span>
                  </div>
                  <div className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                    {sourceBreakdown.tv}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1 text-xs">
                {[
                  { label: 'Hero & Platform Cards', val: sourceBreakdown.hero },
                  { label: 'Top Navbar Button', val: sourceBreakdown.navbar },
                  {
                    label: 'Release History Table',
                    val: sourceBreakdown.release_details,
                  },
                ].map((row) => {
                  const pct =
                    events.length > 0
                      ? Math.round((row.val / events.length) * 100)
                      : 0;
                  return (
                    <div
                      key={row.label}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0D0E13] px-3 py-2"
                    >
                      <span className="text-zinc-300">{row.label}</span>
                      <span className="font-mono text-zinc-200 tabular-nums">
                        {row.val} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Events + Recent Devices */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Events Log */}
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Activity className="h-4 w-4 text-cyan-400" />
                  <span>Download Audit Feed</span>
                </h2>
                <div className="inline-flex rounded-lg border border-white/10 bg-[#09090B] p-1">
                  {(['all', 'mobile', 'tv'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setEventEditionFilter(f)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                        eventEditionFilter === f
                          ? 'bg-[#E50914] text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {f === 'all' ? 'All' : f === 'mobile' ? 'Phone' : 'TV'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredEvents.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-400">
                  No download events matching filter.
                </p>
              ) : (
                <div className="divide-y divide-white/10 max-h-80 overflow-y-auto pr-1 text-xs">
                  {filteredEvents.map((ev) => (
                    <div
                      key={ev.eventId}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono font-semibold ${
                              ev.releaseTag.endsWith('-tv')
                                ? 'text-rose-300'
                                : 'text-cyan-300'
                            }`}
                          >
                            {ev.releaseTag}
                          </span>
                          <span className="text-zinc-400">· {ev.platform}</span>
                          <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                            {ev.source}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-zinc-500 truncate">
                          {ev.deviceId}
                        </div>
                      </div>
                      <span className="shrink-0 text-zinc-400 tabular-nums">
                        {formatDateTime(ev.createdAtMs)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Devices Table */}
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-400" />
                  <span>Recent Visitor Devices</span>
                </h2>
                <span className="font-mono text-xs text-zinc-400">
                  Latest {recentDevices.length}
                </span>
              </div>

              {recentDevices.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-400">
                  No device sessions found.
                </p>
              ) : (
                <div className="divide-y divide-white/10 max-h-80 overflow-y-auto pr-1 text-xs">
                  {recentDevices.map((dev) => (
                    <div
                      key={dev.deviceId}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-zinc-200">
                            {dev.platform}
                          </span>
                          <span className="font-mono text-[11px] text-cyan-300">
                            {dev.downloadCount} dl
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400">
                            last: {dev.lastReleaseTag}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-zinc-500 truncate">
                          {dev.deviceId}
                        </div>
                      </div>
                      <span className="shrink-0 text-zinc-400 tabular-nums">
                        {formatDateTime(dev.lastSeenAtMs)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COUNTERS & CALIBRATION */}
      {activeTab === 'counters' && (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Global Overview Calibration */}
            <form
              onSubmit={handleSaveOverview}
              className="rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Global Overview Counters
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Directly calibrate <code className="font-mono">analytics/overview</code> in Primary DB.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-total-downloads"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Total Downloads
                  </label>
                  <input
                    id="admin-total-downloads"
                    type="number"
                    min={0}
                    required
                    value={editTotalDownloads}
                    onChange={(e) => setEditTotalDownloads(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2.5 font-mono text-sm text-white focus:border-[#E50914] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-unique-devices"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Unique Devices
                  </label>
                  <input
                    id="admin-unique-devices"
                    type="number"
                    min={0}
                    required
                    value={editUniqueDevices}
                    onChange={(e) => setEditUniqueDevices(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2.5 font-mono text-sm text-white focus:border-[#E50914] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={savingOverview}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E50914] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#F41B26] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {savingOverview ? 'Saving...' : 'Save Global Counters'}
                  </span>
                </button>
                {githubTotalDownloads !== null ? (
                  <button
                    type="button"
                    disabled={savingOverview}
                    onClick={() => {
                      setEditTotalDownloads(String(githubTotalDownloads));
                      void saveOverviewValues(
                        githubTotalDownloads,
                        Number(editUniqueDevices) || 0
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-60"
                  >
                    {savingOverview
                      ? 'Syncing...'
                      : `Use Release Total (${githubTotalDownloads.toLocaleString()})`}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={migratingLegacy}
                  onClick={() => void handleMergeLegacyData()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-60"
                >
                  <Database className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {migratingLegacy
                      ? 'Merging Legacy...'
                      : legacyMigrated
                        ? 'Re-check & Merge Legacy Data'
                        : 'Merge Legacy Data (One-Time)'}
                  </span>
                </button>
              </div>
            </form>

            {/* Daily Stats Calibration */}
            <form
              onSubmit={handleSaveDaily}
              className="rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Daily Stats Entry
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Create or adjust counters for any UTC date (<code className="font-mono">YYYY-MM-DD</code>).
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-date-key"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Date (UTC)
                  </label>
                  <input
                    id="admin-date-key"
                    type="date"
                    required
                    value={editDateKey}
                    onChange={(e) => setEditDateKey(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2.5 font-mono text-sm text-white focus:border-[#E50914] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-daily-dl"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Downloads
                  </label>
                  <input
                    id="admin-daily-dl"
                    type="number"
                    min={0}
                    required
                    value={editDailyDownloads}
                    onChange={(e) => setEditDailyDownloads(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2.5 font-mono text-sm text-white focus:border-[#E50914] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-daily-active"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Active Devices
                  </label>
                  <input
                    id="admin-daily-active"
                    type="number"
                    min={0}
                    required
                    value={editDailyActiveDevices}
                    onChange={(e) => setEditDailyActiveDevices(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2.5 font-mono text-sm text-white focus:border-[#E50914] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-daily-new"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    New Devices
                  </label>
                  <input
                    id="admin-daily-new"
                    type="number"
                    min={0}
                    required
                    value={editDailyNewDevices}
                    onChange={(e) => setEditDailyNewDevices(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2.5 font-mono text-sm text-white focus:border-[#E50914] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingDaily}
                className="inline-flex items-center gap-2 rounded-xl bg-[#E50914] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#F41B26] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{savingDaily ? 'Saving...' : 'Save Daily Entry'}</span>
              </button>
            </form>
          </div>

          {/* Per-Release Counter Editor */}
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Per-Version Release Counters
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Adjust Portal download counts per Phone &amp; Android TV release tag.
              </p>
            </div>

            <div className="divide-y divide-white/10">
              {allEditableReleases.map((item) => (
                <div
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-mono text-xs font-semibold px-2 py-1 rounded ${
                        item.edition === 'tv'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-cyan-500/15 text-cyan-300'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      Releases: {item.githubDownloads.toLocaleString()} · Portal:{' '}
                      {(releaseStatsMap[item.tag] ?? 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      aria-label={`Portal count for ${item.tag}`}
                      value={releaseEdits[item.tag] ?? '0'}
                      onChange={(e) =>
                        setReleaseEdits((prev) => ({
                          ...prev,
                          [item.tag]: e.target.value,
                        }))
                      }
                      className="w-28 rounded-lg border border-white/10 bg-[#09090B] px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#E50914] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveReleaseCount(item.tag)}
                      disabled={savingReleaseTag === item.tag}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-white/30 hover:text-white disabled:opacity-50"
                    >
                      <Save className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {savingReleaseTag === item.tag ? 'Saving' : 'Update'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PORTAL & RELEASES */}
      {activeTab === 'portal' && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Portal Settings Form */}
          <form
            onSubmit={handleSavePortalSettings}
            className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Live Portal Controls
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Configure public announcement banner, default edition, download lock, and TV APK override.
              </p>
            </div>

            {/* Banner Toggle */}
            <div className="rounded-xl border border-white/10 bg-[#09090B] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Public Announcement Banner
                  </div>
                  <div className="text-xs text-zinc-400">
                    Shown at the top of the portal for all visitors
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={bannerEnabled}
                  onClick={() => setBannerEnabled((prev) => !prev)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    bannerEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-white/5 text-zinc-400 border border-white/10'
                  }`}
                >
                  {bannerEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="admin-banner-text"
                    className="block text-xs font-medium text-zinc-300 mb-1"
                  >
                    Banner Message ({bannerText.length}/240)
                  </label>
                  <input
                    id="admin-banner-text"
                    type="text"
                    maxLength={240}
                    value={bannerText}
                    onChange={(e) => setBannerText(e.target.value)}
                    placeholder="e.g. New v1.0.31 update rolling out with Champions League Live!"
                    className="w-full rounded-lg border border-white/10 bg-[#121216] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#E50914] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-banner-tone"
                    className="block text-xs font-medium text-zinc-300 mb-1"
                  >
                    Banner Tone
                  </label>
                  <select
                    id="admin-banner-tone"
                    value={bannerTone}
                    onChange={(e) =>
                      setBannerTone(e.target.value as BannerTone)
                    }
                    className="w-full rounded-lg border border-white/10 bg-[#121216] px-3 py-2 text-xs text-white focus:border-[#E50914] focus:outline-none"
                  >
                    <option value="info">Info (Cyan)</option>
                    <option value="warning">Warning (Amber)</option>
                    <option value="crimson">Highlight (Red)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Default Edition & Maintenance Mode */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#09090B] p-4 space-y-2">
                <div className="text-xs font-semibold text-white">
                  Default Landing Edition
                </div>
                <div className="inline-flex w-full rounded-lg border border-white/10 bg-[#121216] p-1">
                  <button
                    type="button"
                    onClick={() => setDefaultEdition('mobile')}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                      defaultEdition === 'mobile'
                        ? 'bg-[#E50914] text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Phone App
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultEdition('tv')}
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
                      defaultEdition === 'tv'
                        ? 'bg-[#E50914] text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Android TV
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#09090B] p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Pause APK Downloads
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Maintenance lock for download buttons
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDownloadsPaused((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    downloadsPaused
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'bg-white/5 text-zinc-300 border border-white/10'
                  }`}
                >
                  {downloadsPaused ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" />
                      <span>Paused</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>Active</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* TV APK Override URL */}
            <div>
              <label
                htmlFor="admin-tv-override"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Optional Android TV APK Override URL (HTTPS only)
              </label>
              <input
                id="admin-tv-override"
                type="url"
                maxLength={500}
                value={tvApkOverrideUrl}
                onChange={(e) => setTvApkOverrideUrl(e.target.value)}
                placeholder="https://example.com/.../MovieStreamBD-TV-latest.apk (leave empty to use synced release)"
                className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-[#E50914] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingPortalConfig}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E50914] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#F41B26] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {savingPortalConfig ? 'Saving Settings...' : 'Save Portal Settings'}
              </span>
            </button>
          </form>

          {/* GitHub Releases & Cache Controls */}
          <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">
                Release Pipeline Status
              </h2>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  isLiveSynced
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {isLiveSynced ? 'Live Synced' : 'Seeded / Cached'}
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-white/10 bg-[#09090B] p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-cyan-300">
                    Phone Release Track
                  </span>
                  <span className="font-mono text-white">
                    {mobileReleases[0]?.tag}
                  </span>
                </div>
                <div className="text-zinc-400">
                  {mobileReleases.length} builds ·{' '}
                  {formatMegabytes(mobileReleases[0]?.sizeBytes ?? 0)} ·{' '}
                  {formatReleaseDate(mobileReleases[0]?.publishedAt || '')}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#09090B] p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-rose-300">
                    Android TV Track
                  </span>
                  <span className="font-mono text-white">
                    {tvReleases[0]?.tag}
                  </span>
                </div>
                <div className="text-zinc-400">
                  {tvReleases.length} builds ·{' '}
                  {tvReleases[0]?.hasDedicatedTvApk
                    ? 'Dedicated TV APK'
                    : 'Universal Sideload'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => void onSyncReleases()}
                disabled={isSyncingReleases}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isSyncingReleases ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {isSyncingReleases ? 'Syncing...' : 'Force Sync Releases'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClearReleaseCache();
                  showToast('Cleared browser release cache.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:border-white/30 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Local Cache</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REVIEWS MODERATION */}
      {activeTab === 'reviews' && (
        <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Review Moderation ({filteredReviews.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Average: {avgRating} ★ across {liveReviewSummary.totalReviews}{' '}
                reviews · Deleting a review updates the aggregate rating summary
                atomically.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleRecalculateSummary()}
              disabled={recalculatingSummary}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  recalculatingSummary ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span>Recalculate Rating Summary</span>
            </button>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={reviewSearch}
                onChange={(e) => setReviewSearch(e.target.value)}
                placeholder="Search reviewer name, comment, or version..."
                className="w-full rounded-lg border border-white/10 bg-[#09090B] pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#E50914] focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-lg border border-white/10 bg-[#09090B] p-1">
              {(['all', 'mobile', 'tv'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setReviewAppFilter(opt)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    reviewAppFilter === opt
                      ? 'bg-[#E50914] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt === 'all' ? 'All' : opt === 'mobile' ? 'Phone' : 'TV'}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-white/10 bg-[#09090B] p-1">
              {(['all', 5, 4, 3, 2, 1] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setReviewStarFilter(opt)}
                  className={`rounded-md px-2 py-1 text-xs font-medium ${
                    reviewStarFilter === opt
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt === 'all' ? 'All ★' : `${opt}★`}
                </button>
              ))}
            </div>
          </div>

          {filteredReviews.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-400">
              No reviews match the current filters.
            </p>
          ) : (
            <div className="divide-y divide-white/10 max-h-[540px] overflow-y-auto pr-1">
              {filteredReviews.map((review) => {
                const isConfirming = confirmDeleteReviewId === review.reviewId;
                const isDeleting = deletingReviewId === review.reviewId;
                return (
                  <article key={review.reviewId} className="py-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-white">
                            {review.reviewerName}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= review.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-zinc-700'
                                }`}
                                aria-hidden="true"
                              />
                            ))}
                          </span>
                          <span className="font-mono text-xs text-cyan-300">
                            {review.appVersion}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {review.platform} · {formatDateTime(review.createdAtMs)}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                          {review.comment}
                        </p>
                        <div className="font-mono text-[10px] text-zinc-500">
                          ID: {review.reviewId} · Helpful: {review.helpfulCount}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDeleteReview(review)}
                              disabled={isDeleting}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReviewId(null)}
                              className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteReviewId(review.reviewId)
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ADMIN ACCESS */}
      {activeTab === 'access' && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Current Owner Session
            </h2>
            <div className="rounded-xl border border-white/10 bg-[#09090B] p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Name</span>
                <span className="font-medium text-white">
                  {user.displayName || 'Portal Owner'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Email</span>
                <span className="font-mono text-zinc-200">{user.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Security Mode</span>
                <span className="text-emerald-300 font-semibold">
                  Owner-Only Lock Active
                </span>
              </div>
              <div className="flex justify-between gap-2 items-center pt-1 border-t border-white/10">
                <span className="text-zinc-400">UID</span>
                <span className="font-mono text-zinc-300 truncate">
                  {user.uid}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Authorized Owner Emails
              </h3>
              <ul className="space-y-1.5 text-xs">
                {OWNER_ADMIN_EMAILS.map((email) => (
                  <li
                    key={email}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 font-mono text-zinc-200"
                  >
                    <span>{email}</span>
                    <span className="text-[10px] text-emerald-300">Owner</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#121216] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className="h-5 w-5 text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-bold text-white">
                Private Access Controls
              </h2>
            </div>
            <ul className="space-y-2.5 text-xs text-zinc-300 leading-relaxed">
              <li className="rounded-xl border border-white/10 bg-[#09090B] p-3">
                Public visitors do not see any Admin button in the navigation
                bar.
              </li>
              <li className="rounded-xl border border-white/10 bg-[#09090B] p-3">
                Only verified owner Google accounts listed on the left can enter
                or send admin API requests; all other accounts are signed out
                and blocked immediately.
              </li>
              <li className="rounded-xl border border-white/10 bg-[#09090B] p-3">
                Quick private ways to open this panel anytime: visit{' '}
                <code className="font-mono text-cyan-300">#admin</code>, press{' '}
                <code className="font-mono text-cyan-300">Ctrl+Shift+A</code>,
                or tap the footer title 5 times on mobile.
              </li>
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
