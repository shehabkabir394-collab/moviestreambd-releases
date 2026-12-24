export type AppEdition = 'mobile' | 'tv';

export interface ReleaseAsset {
  name: string;
  size: number;
  downloads: number;
  url: string;
  sha256: string;
}

export interface AppRelease {
  tag: string;
  name: string;
  publishedAt: string;
  notes: string;
  htmlUrl: string;
  latestApkUrl: string;
  versionedApkUrl: string;
  sizeBytes: number;
  totalDownloads: number;
  sha256: string;
  tvLatestApkUrl?: string;
  tvVersionedApkUrl?: string;
  tvSizeBytes?: number;
  tvSha256?: string;
  hasDedicatedTvApk?: boolean;
}

export interface PreviewSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  image: string;
  tone: 'red' | 'gold' | 'blue' | 'green' | 'neutral';
  objectPosition?: string;
}

export const GITHUB_REPO = 'shehabkabir394-collab/moviestreambd-releases';
export const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=8`;
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const LATEST_DIRECT_APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/MovieStreamBD-latest.apk`;

export const PC_GITHUB_REPO = 'shehabkabir394-collab/Pc-app';
export const PC_RELEASES_TAG_API = `https://api.github.com/repos/${PC_GITHUB_REPO}/releases/tags/pc-latest`;
export const PC_RELEASES_URL = `https://github.com/${PC_GITHUB_REPO}/releases/tag/pc-latest`;
export const PC_WINDOWS_SETUP_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Setup.exe`;
export const PC_WINDOWS_PORTABLE_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Portable.exe`;
export const PC_LINUX_DEB_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Linux.deb`;
export const PC_LINUX_APPIMAGE_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Linux.AppImage`;
export const PC_VERSION_MANIFEST_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/desktop-version.json`;

export interface DesktopReleaseInfo {
  tag: string;
  version: string;
  publishedAt: string;
  htmlUrl: string;
  windowsSetupUrl: string;
  windowsSetupSizeBytes: number;
  windowsSetupSha256: string;
  windowsPortableUrl: string;
  windowsPortableSizeBytes: number;
  windowsPortableSha256: string;
  linuxDebUrl: string;
  linuxDebSizeBytes: number;
  linuxDebSha256: string;
  linuxAppImageUrl: string;
  linuxAppImageSizeBytes: number;
  linuxAppImageSha256: string;
  totalDownloads: number;
}

export const SEED_DESKTOP_RELEASE: DesktopReleaseInfo = {
  tag: 'pc-latest',
  version: 'v1.0.5',
  publishedAt: '',
  htmlUrl: PC_RELEASES_URL,
  windowsSetupUrl: PC_WINDOWS_SETUP_URL,
  windowsSetupSizeBytes: Math.round(89.4 * 1024 * 1024),
  windowsSetupSha256: '',
  windowsPortableUrl: PC_WINDOWS_PORTABLE_URL,
  windowsPortableSizeBytes: Math.round(82.0 * 1024 * 1024),
  windowsPortableSha256: '',
  linuxDebUrl: PC_LINUX_DEB_URL,
  linuxDebSizeBytes: Math.round(86.6 * 1024 * 1024),
  linuxDebSha256: '',
  linuxAppImageUrl: PC_LINUX_APPIMAGE_URL,
  linuxAppImageSizeBytes: Math.round(109.5 * 1024 * 1024),
  linuxAppImageSha256: '',
  totalDownloads: 0,
};

export function getDesktopTrackTag(
  version: string,
  platform: 'win' | 'linux'
): string {
  const clean = (version || '').trim();
  const semverMatch = clean.match(/v?([0-9]+\.[0-9]+\.[0-9]+)/i);
  const base = semverMatch ? `v${semverMatch[1]}` : 'v1.0.5';
  const suffix = platform === 'linux' ? 'linux' : 'win';
  return `${base}-${suffix}`.slice(0, 32);
}

const BASE = import.meta.env.BASE_URL || './';

export const PREVIEW_SLIDES: PreviewSlide[] = [
  {
    id: 'home-spotlight',
    kicker: 'Phone · Home & Live Sports',
    title: 'Spotlight, Platforms & Matches',
    subtitle: 'Chorki, Bongo, Hoichoi & live football',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185523_a151fa47.png`,
    tone: 'red',
  },
  {
    id: 'updates-trending',
    kicker: 'Phone · Fresh Drops',
    title: 'Last 24h & Trending Top 10',
    subtitle: '1080p uploads, C-Drama & J-Drama hubs',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185845_c0661c94.png`,
    tone: 'gold',
  },
  {
    id: 'az-catalog',
    kicker: 'Phone · Full Catalog',
    title: 'A–Z Instant Filter Grid',
    subtitle: 'Browse every 1080p movie alphabetically',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185646_95823c30.png`,
    tone: 'blue',
  },
  {
    id: 'hindi-request',
    kicker: 'Phone · Dubbed & Requests',
    title: 'WEB-DL Hits & Title Request',
    subtitle: 'Hindi dubbed drops & 1-tap requests',
    image: `${BASE}assets/aistudio/Screenshot_20261212-202558_e64a2951.jpg`,
    tone: 'red',
  },
  {
    id: 'offline-saves',
    kicker: 'Phone · Offline Vault',
    title: 'Offline Saves & JSON Backup',
    subtitle: 'Watchlist, Favorites & local restore',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185630_a947a8f8.png`,
    tone: 'green',
  },
  {
    id: 'library-settings',
    kicker: 'Phone · Preferences',
    title: 'Library & Stream Quality',
    subtitle: 'Family Safe Mode & 1080p/4K defaults',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185540_e776389a.png`,
    tone: 'neutral',
  },
];

// Pre-seeded Phone App releases fetched from shehabkabir394-collab/moviestreambd-releases
export const SEED_RELEASES: AppRelease[] = [
  {
    tag: 'v1.0.33',
    name: 'MovieStream BD v1.0.33',
    publishedAt: '2026-12-17T10:05:11Z',
    notes: 'Automated Android APK build #33.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.33`,
    latestApkUrl: LATEST_DIRECT_APK_URL,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.33/MovieStreamBD-v1.0.33.apk`,
    sizeBytes: 2149355,
    totalDownloads: 60,
    sha256: 'fb5a4fee5b9a744e8250dc0f9ba6b096e93a3c154dcd16a84172552a455d8532',
    hasDedicatedTvApk: false,
  },
  {
    tag: 'v1.0.32',
    name: 'MovieStream BD v1.0.32',
    publishedAt: '2026-12-15T15:58:58Z',
    notes: 'Automated Android APK build #32.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.32`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.32/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.32/MovieStreamBD-v1.0.32.apk`,
    sizeBytes: 2143459,
    totalDownloads: 281,
    sha256: '222bcf30a90cdbf6d01e764b62e03d618e76e27672e461a8c895eda6258b39fb',
    hasDedicatedTvApk: false,
  },
  {
    tag: 'v1.0.30',
    name: 'MovieStream BD v1.0.30',
    publishedAt: '2026-12-13T16:03:00Z',
    notes: 'Automated Android Phone APK build #30.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.30`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.30/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.30/MovieStreamBD-v1.0.30.apk`,
    sizeBytes: 2108178,
    totalDownloads: 1,
    sha256: '039dbf92dcf87da296f342fd88fad6e5204d94ea3f7f3f59d91de0bb96abf073',
    hasDedicatedTvApk: false,
  },
  {
    tag: 'v1.0.29',
    name: 'MovieStream BD v1.0.29',
    publishedAt: '2026-12-13T14:15:00Z',
    notes: 'Automated Android Phone APK build #29.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.29`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.29/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.29/MovieStreamBD-v1.0.29.apk`,
    sizeBytes: 2106137,
    totalDownloads: 1,
    sha256: '862667cc38e3aa375b58e645e5242472385030d11416129684fbc7ab3d982fb5',
    hasDedicatedTvApk: false,
  },
  {
    tag: 'v1.0.28',
    name: 'MovieStream BD v1.0.28',
    publishedAt: '2026-12-13T11:30:00Z',
    notes: 'Automated Android Phone APK build #28.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.28`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.28/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.28/MovieStreamBD-v1.0.28.apk`,
    sizeBytes: 2106151,
    totalDownloads: 1,
    sha256: '2a83638e439ed2aac04166d5c3452f574b1355ba489fbad117e0754c8e6f115f',
    hasDedicatedTvApk: false,
  },
  {
    tag: 'v1.0.26',
    name: 'MovieStream BD v1.0.26',
    publishedAt: '2026-12-12T14:55:35Z',
    notes: 'Automated Android Phone APK build #26.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.26`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.26/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.26/MovieStreamBD-v1.0.26.apk`,
    sizeBytes: 2102124,
    totalDownloads: 11,
    sha256: 'ca74c3527b6d1476da8a10d7dea455d6d214ea1e495576feb0d583a7802fd840',
    hasDedicatedTvApk: false,
  },
];

// Separate Android TV release track (auto-populated from TV_GITHUB_REPO / TV assets when synced)
export const SEED_TV_RELEASES: AppRelease[] = [
  {
    tag: 'v1.0.33',
    name: 'MovieStream BD TV',
    publishedAt: '2026-12-17T10:05:11Z',
    notes: 'Android TV & TV Box sideload build (auto-updates when TV repository releases are synced).',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.33`,
    latestApkUrl: LATEST_DIRECT_APK_URL,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.33/MovieStreamBD-v1.0.33.apk`,
    sizeBytes: 2149355,
    totalDownloads: 0,
    sha256: 'fb5a4fee5b9a744e8250dc0f9ba6b096e93a3c154dcd16a84172552a455d8532',
    hasDedicatedTvApk: false,
  },
];

export function isTvAssetName(name?: string): boolean {
  if (!name) return false;
  return /(?:^|[-_.])(tv|android-tv|androidtv|leanback)(?:[-_.]|$)/i.test(name);
}

/**
 * Normalizes any TV release tag to satisfy Firestore security rules:
 * ^v[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9._-]+)?$ (max length 32)
 */
export function getTvTrackTag(tag: string): string {
  const clean = tag.trim();
  if (!clean) return 'v1.0.30-tv';
  const semverMatch = clean.match(/v?[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9._-]+)?/i);
  if (semverMatch) {
    const rawSemver = semverMatch[0].startsWith('v') || semverMatch[0].startsWith('V')
      ? `v${semverMatch[0].slice(1)}`
      : `v${semverMatch[0]}`;
    if (rawSemver.toLowerCase().endsWith('-tv')) {
      return rawSemver.slice(0, 32);
    }
    const candidate = `${rawSemver}-tv`;
    return candidate.length <= 32 ? candidate : rawSemver.slice(0, 32);
  }
  const safeSlug = clean.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 20) || 'latest';
  return `v1.0.0-${safeSlug}-tv`.slice(0, 32);
}

export function getReleaseApkInfo(
  release: AppRelease,
  edition: AppEdition
): {
  latestUrl: string;
  versionedUrl: string;
  sizeBytes: number;
  sha256: string;
  trackTag: string;
  isDedicatedTv: boolean;
} {
  if (edition === 'tv') {
    return {
      latestUrl: release.tvLatestApkUrl || release.latestApkUrl,
      versionedUrl: release.tvVersionedApkUrl || release.versionedApkUrl,
      sizeBytes: release.tvSizeBytes ?? release.sizeBytes,
      sha256: release.tvSha256 || release.sha256,
      trackTag: getTvTrackTag(release.tag),
      isDedicatedTv: Boolean(release.hasDedicatedTvApk),
    };
  }
  return {
    latestUrl: release.latestApkUrl,
    versionedUrl: release.versionedApkUrl,
    sizeBytes: release.sizeBytes,
    sha256: release.sha256,
    trackTag: release.tag,
    isDedicatedTv: false,
  };
}

export function compareSemverTagsDesc(aTag?: string, bTag?: string): number {
  const parse = (tag?: string): [number, number, number] | null => {
    if (!tag) return null;
    const m = tag.match(/(\d+)\.(\d+)\.(\d+)/);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const a = parse(aTag);
  const b = parse(bTag);
  if (!a || !b) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (b[i] !== a[i]) return b[i] - a[i];
  }
  return 0;
}

export function getAutoLatestApkHref(options: {
  release: AppRelease;
  edition: AppEdition;
  hasApiBackend: boolean;
  isLiveSynced: boolean;
  tvOverrideUrl?: string;
}): string {
  const { release, edition, hasApiBackend, isLiveSynced, tvOverrideUrl } = options;
  if (edition === 'tv' && tvOverrideUrl) {
    return tvOverrideUrl;
  }
  if (hasApiBackend) {
    return `./api/download/latest?edition=${edition}`;
  }
  const apk = getReleaseApkInfo(release, edition);
  if (isLiveSynced) {
    return apk.versionedUrl || apk.latestUrl || LATEST_DIRECT_APK_URL;
  }
  return edition === 'tv' && release.hasDedicatedTvApk
    ? apk.versionedUrl || apk.latestUrl || LATEST_DIRECT_APK_URL
    : LATEST_DIRECT_APK_URL;
}

export function formatMegabytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '2.05 MB';
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatReleaseDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
