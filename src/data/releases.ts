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
}

export interface PreviewSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  image: string;
  tone: 'red' | 'gold' | 'blue' | 'green' | 'neutral';
}

export const GITHUB_REPO = 'shehabkabir394-collab/moviestreambd-releases';
export const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=8`;
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const LATEST_DIRECT_APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/MovieStreamBD-latest.apk`;

const BASE = import.meta.env.BASE_URL || './';

export const PREVIEW_SLIDES: PreviewSlide[] = [
  {
    id: 'home-spotlight',
    kicker: 'Home & Live Sports',
    title: 'Spotlight, Platforms & Matches',
    subtitle: 'Chorki, Bongo, Hoichoi & live football',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185523_a151fa47.png`,
    tone: 'red',
  },
  {
    id: 'updates-trending',
    kicker: 'Fresh Drops',
    title: 'Last 24h & Trending Top 10',
    subtitle: '1080p uploads, C-Drama & J-Drama hubs',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185845_c0661c94.png`,
    tone: 'gold',
  },
  {
    id: 'az-catalog',
    kicker: 'Full Catalog',
    title: 'A–Z Instant Filter Grid',
    subtitle: 'Browse every 1080p movie alphabetically',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185646_95823c30.png`,
    tone: 'blue',
  },
  {
    id: 'hindi-request',
    kicker: 'Dubbed & Requests',
    title: 'WEB-DL Hits & Title Request',
    subtitle: 'Hindi dubbed drops & 1-tap requests',
    image: `${BASE}assets/aistudio/Screenshot_20261212-202558_e64a2951.jpg`,
    tone: 'red',
  },
  {
    id: 'offline-saves',
    kicker: 'Offline Vault',
    title: 'Offline Saves & JSON Backup',
    subtitle: 'Watchlist, Favorites & local restore',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185630_a947a8f8.png`,
    tone: 'green',
  },
  {
    id: 'library-settings',
    kicker: 'Preferences',
    title: 'Library & Stream Quality',
    subtitle: 'Family Safe Mode & 1080p/4K defaults',
    image: `${BASE}assets/aistudio/Screenshot_20261212-185540_e776389a.png`,
    tone: 'neutral',
  },
];

// Pre-seeded with actual releases fetched from shehabkabir394-collab/moviestreambd-releases
export const SEED_RELEASES: AppRelease[] = [
  {
    tag: 'v1.0.27',
    name: 'MovieStream BD v1.0.27',
    publishedAt: '2026-12-13T09:12:37Z',
    notes: 'Automated Android APK build #27.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.27`,
    latestApkUrl: LATEST_DIRECT_APK_URL,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.27/MovieStreamBD-v1.0.27.apk`,
    sizeBytes: 2105124,
    totalDownloads: 1,
    sha256: 'be1e23df51e350fee28a6c5c577c03d747c48f9c4128382dd718993777e52ba2',
  },
  {
    tag: 'v1.0.26',
    name: 'MovieStream BD v1.0.26',
    publishedAt: '2026-12-12T14:55:35Z',
    notes: 'Automated Android APK build #26.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.26`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.26/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.26/MovieStreamBD-v1.0.26.apk`,
    sizeBytes: 2102124,
    totalDownloads: 11,
    sha256: 'ca74c3527b6d1476da8a10d7dea455d6d214ea1e495576feb0d583a7802fd840',
  },
  {
    tag: 'v1.0.22',
    name: 'MovieStream BD v1.0.22',
    publishedAt: '2026-12-09T20:17:29Z',
    notes: 'Automated Android APK build #22.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.22`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.22/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.22/MovieStreamBD-v1.0.22.apk`,
    sizeBytes: 5390232,
    totalDownloads: 20,
    sha256: '72d07110f46e8f3dffe02dfad21ceee27165ebc247cbf159652d4288a59d16dd',
  },
  {
    tag: 'v1.0.21',
    name: 'MovieStream BD v1.0.21',
    publishedAt: '2026-12-09T19:49:03Z',
    notes: 'Automated Android APK build #21.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.21`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.21/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.21/MovieStreamBD-v1.0.21.apk`,
    sizeBytes: 5390249,
    totalDownloads: 1,
    sha256: '22067a641d55dcad68df685e396b5ce0c1c48a1e0b752bc1a0de8eb8fcc22058',
  },
  {
    tag: 'v1.0.20',
    name: 'MovieStream BD v1.0.20',
    publishedAt: '2026-12-09T18:08:44Z',
    notes: 'Automated Android APK build #20.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.20`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.20/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.20/MovieStreamBD-v1.0.20.apk`,
    sizeBytes: 5389844,
    totalDownloads: 1,
    sha256: '949cda3f477baaaba2bcd3c0a1e5b8e10033c94b5c6d2421aac312f6b8528113',
  },
  {
    tag: 'v1.0.19',
    name: 'MovieStream BD v1.0.19',
    publishedAt: '2026-12-09T16:13:15Z',
    notes: 'Automated Android APK build #19.',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.19`,
    latestApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.19/MovieStreamBD-latest.apk`,
    versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/v1.0.19/MovieStreamBD-v1.0.19.apk`,
    sizeBytes: 5389002,
    totalDownloads: 5,
    sha256: '62cf986ff8fed5356dbcf4a14d1664c910dfc9ab41b8d2649078fb0d52ff1304',
  },
];

export function formatMegabytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '5.14 MB';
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
