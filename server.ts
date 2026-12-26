import crypto from 'node:crypto';
import os from 'node:os';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

interface GitHubAssetResponse {
  id?: number;
  url?: string;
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

export interface ServerAppRelease {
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
  hasDedicatedTvApk: boolean;
}

export type TvReleaseSource =
  | 'tv-repo'
  | 'main-repo-tv-asset'
  | 'tv-apk-url'
  | 'universal-fallback';

const GITHUB_REPO = 'shehabkabir394-collab/moviestreambd-releases';
const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=100`;
const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
const GITHUB_RELEASES_ATOM = `https://github.com/${GITHUB_REPO}/releases.atom`;
const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
const LATEST_DIRECT_APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/MovieStreamBD-latest.apk`;

const PC_GITHUB_REPO = 'shehabkabir394-collab/Pc-app';
const PC_RELEASES_TAG_API = `https://api.github.com/repos/${PC_GITHUB_REPO}/releases/tags/pc-latest`;
const PC_RELEASES_URL = `https://github.com/${PC_GITHUB_REPO}/releases/tag/pc-latest`;
const PC_WINDOWS_SETUP_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Setup.exe`;
const PC_WINDOWS_PORTABLE_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Portable.exe`;
const PC_LINUX_DEB_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Linux.deb`;
const PC_LINUX_APPIMAGE_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/MovieStreamBD-Linux.AppImage`;
const PC_VERSION_MANIFEST_URL = `https://github.com/${PC_GITHUB_REPO}/releases/download/pc-latest/desktop-version.json`;

interface ServerDesktopRelease {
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

const DESKTOP_CACHE_TTL_MS = 60 * 1000;
let cachedDesktopRelease: ServerDesktopRelease | null = null;
let cachedDesktopAt = 0;

const CACHE_TTL_MS = 15 * 1000;
let cachedReleases: ServerAppRelease[] | null = null;
let cachedTvReleases: ServerAppRelease[] | null = null;
let cachedGithubTotalDownloads: number | null = null;
let cachedAt = 0;
let cachedSource = 'none';
let cachedTvSource: TvReleaseSource = 'universal-fallback';

function sumGithubApkDownloads(data: GitHubReleaseResponse[]): number {
  let sum = 0;
  for (const item of data) {
    if (item.draft) continue;
    const assets = Array.isArray(item.assets) ? item.assets : [];
    for (const asset of assets) {
      if (asset.name?.toLowerCase().endsWith('.apk')) {
        sum += Number(asset.download_count ?? 0);
      }
    }
  }
  return sum;
}

function loadDotEnvFiles(): void {
  for (const filename of ['.env', '.env.local']) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (key && !(key in process.env)) {
          process.env[key] = val;
        }
      }
    } catch {
      // Ignore unreadable env file
    }
  }
}

loadDotEnvFiles();

function getConfiguredGitHubToken(): string {
  return (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim();
}

function normalizeGitHubRepo(raw?: string): string {
  if (!raw) return '';
  let clean = raw.trim().replace(/^['"]|['"]$/g, '');
  clean = clean.replace(/^https?:\/\/github\.com\//i, '');
  clean = clean.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  const parts = clean.split('/').filter(Boolean);
  return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : clean;
}

function getConfiguredTvRepo(): string {
  return normalizeGitHubRepo(process.env.TV_GITHUB_REPO || process.env.TV_REPO);
}

function isTvAssetName(name?: string): boolean {
  if (!name) return false;
  return /(?:^|[-_.])(tv|android-tv|androidtv|leanback)(?:[-_.]|$)/i.test(name);
}

function isTvOnlyRelease(item: GitHubReleaseResponse): boolean {
  const assets = Array.isArray(item.assets) ? item.assets : [];
  const apkAssets = assets.filter((a) => a.name?.toLowerCase().endsWith('.apk'));
  const mobileApks = apkAssets.filter((a) => !isTvAssetName(a.name));
  const tvApks = apkAssets.filter((a) => isTvAssetName(a.name));
  if (tvApks.length > 0 && mobileApks.length === 0) return true;
  if (isTvAssetName(item.tag_name) && mobileApks.length === 0) return true;
  return false;
}

function compareSemverTagsDesc(aTag?: string, bTag?: string): number {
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

function sortReleasesNewestFirst(a: GitHubReleaseResponse, b: GitHubReleaseResponse): number {
  const dateDiff =
    (Date.parse(b.published_at || '') || 0) -
    (Date.parse(a.published_at || '') || 0);
  if (dateDiff !== 0) return dateDiff;
  return compareSemverTagsDesc(a.tag_name, b.tag_name);
}

function mapGitHubPhoneReleases(data: GitHubReleaseResponse[]): ServerAppRelease[] {
  return data
    .filter((item) => !item.draft && Boolean(item.tag_name) && !isTvOnlyRelease(item))
    .sort(sortReleasesNewestFirst)
    .slice(0, 8)
    .map((item) => {
      const tag = item.tag_name ?? 'v1.0.0';
      const assets = Array.isArray(item.assets) ? item.assets : [];
      const apkAssets = assets.filter((a) =>
        a.name?.toLowerCase().endsWith('.apk')
      );
      const mobileApkAssets = apkAssets.filter((a) => !isTvAssetName(a.name));
      const primaryPool = mobileApkAssets.length > 0 ? mobileApkAssets : apkAssets;

      const latestAsset =
        primaryPool.find((a) => a.name?.toLowerCase().includes('latest.apk')) ??
        primaryPool[0] ??
        assets[0];
      const versionedAsset =
        primaryPool.find((a) => !a.name?.toLowerCase().includes('latest.apk')) ??
        latestAsset;

      const totalDownloads = primaryPool.reduce(
        (sum, a) => sum + (a.download_count ?? 0),
        0
      );
      const rawDigest = versionedAsset?.digest ?? latestAsset?.digest ?? '';
      const sha256 = rawDigest.replace(/^sha256:/i, '');

      const latestApkUrl =
        latestAsset?.browser_download_url || LATEST_DIRECT_APK_URL;
      const versionedApkUrl =
        versionedAsset?.browser_download_url ||
        latestAsset?.browser_download_url ||
        `https://github.com/${GITHUB_REPO}/releases/download/${tag}/MovieStreamBD-${tag}.apk`;
      const sizeBytes = versionedAsset?.size ?? latestAsset?.size ?? 2108178;

      return {
        tag,
        name: item.name || `MovieStream BD ${tag}`,
        publishedAt: item.published_at || '',
        notes: (item.body || 'Automated Android Phone APK build.').trim(),
        htmlUrl: item.html_url || `${GITHUB_RELEASES_URL}/tag/${tag}`,
        latestApkUrl,
        versionedApkUrl,
        sizeBytes,
        totalDownloads,
        sha256,
        hasDedicatedTvApk: false,
      };
    });
}

function mapMainRepoTvReleases(data: GitHubReleaseResponse[]): ServerAppRelease[] {
  return data
    .filter((item) => !item.draft && Boolean(item.tag_name))
    .sort(sortReleasesNewestFirst)
    .flatMap((item) => {
      const tag = item.tag_name ?? 'v1.0.0';
      const assets = Array.isArray(item.assets) ? item.assets : [];
      const tvApkAssets = assets.filter(
        (a) => a.name?.toLowerCase().endsWith('.apk') && isTvAssetName(a.name)
      );
      const releaseMatchesTv =
        isTvAssetName(item.tag_name) || isTvAssetName(item.name);

      const pool =
        tvApkAssets.length > 0
          ? tvApkAssets
          : releaseMatchesTv
            ? assets.filter((a) => a.name?.toLowerCase().endsWith('.apk'))
            : [];

      if (pool.length === 0) return [];

      const latestAsset =
        pool.find((a) => a.name?.toLowerCase().includes('latest.apk')) ?? pool[0];
      const versionedAsset =
        pool.find((a) => !a.name?.toLowerCase().includes('latest.apk')) ??
        latestAsset;
      const sha256 = (
        versionedAsset?.digest ??
        latestAsset?.digest ??
        ''
      ).replace(/^sha256:/i, '');
      const totalDownloads = pool.reduce(
        (sum, a) => sum + (a.download_count ?? 0),
        0
      );

      return [
        {
          tag,
          name: item.name || `MovieStream BD TV ${tag}`,
          publishedAt: item.published_at || '',
          notes: (item.body || 'Dedicated Android TV APK build.').trim(),
          htmlUrl: item.html_url || `${GITHUB_RELEASES_URL}/tag/${tag}`,
          latestApkUrl: latestAsset?.browser_download_url || '',
          versionedApkUrl:
            versionedAsset?.browser_download_url ||
            latestAsset?.browser_download_url ||
            '',
          sizeBytes: versionedAsset?.size ?? latestAsset?.size ?? 2108178,
          totalDownloads,
          sha256,
          hasDedicatedTvApk: true,
        },
      ];
    })
    .slice(0, 8);
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, '')
    .trim();
}

function parseAtomReleases(xml: string): ServerAppRelease[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  const results: ServerAppRelease[] = [];

  for (const entry of entries.slice(0, 8)) {
    const linkMatch = entry.match(/<link[^>]+href="([^"]+)"/);
    const titleMatch = entry.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    const updatedMatch = entry.match(/<updated>([\s\S]*?)<\/updated>/);
    const contentMatch = entry.match(/<content[^>]*>([\s\S]*?)<\/content>/);

    const htmlUrl = linkMatch?.[1] || '';
    const tagFromUrl = htmlUrl.split('/releases/tag/')[1]?.trim();
    const rawTitle = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const tagMatch = rawTitle.match(/v[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9._-]+)?/);
    const tag = tagFromUrl || tagMatch?.[0] || '';
    if (!tag || isTvAssetName(tag)) continue;

    const publishedAt = updatedMatch?.[1]?.trim() || '';
    const notes = contentMatch
      ? decodeXmlEntities(contentMatch[1]) || `Automated Android Phone APK build.`
      : `Automated Android Phone APK build.`;

    const latestApkUrl =
      results.length === 0
        ? LATEST_DIRECT_APK_URL
        : `https://github.com/${GITHUB_REPO}/releases/download/${tag}/MovieStreamBD-latest.apk`;
    const versionedApkUrl = `https://github.com/${GITHUB_REPO}/releases/download/${tag}/MovieStreamBD-${tag}.apk`;

    results.push({
      tag,
      name: rawTitle || `MovieStream BD ${tag}`,
      publishedAt,
      notes,
      htmlUrl: htmlUrl || `${GITHUB_RELEASES_URL}/tag/${tag}`,
      latestApkUrl,
      versionedApkUrl,
      sizeBytes: 2108178,
      totalDownloads: 0,
      sha256: '',
      hasDedicatedTvApk: false,
    });
  }

  return results;
}

const tvPrivateAssetCache = new Map<string, { id: number; name: string }>();

async function buildTvReleases(
  phoneReleases: ServerAppRelease[],
  mainRepoTvReleases: ServerAppRelease[],
  headers: Record<string, string>
): Promise<{ tvReleases: ServerAppRelease[]; tvSource: TvReleaseSource }> {
  const tvRepo = getConfiguredTvRepo();
  const configuredTvUrl = (process.env.TV_APK_URL || '').trim();

  if (tvRepo) {
    try {
      const [repoRes, tvRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${tvRepo}`, {
          headers,
          signal: AbortSignal.timeout(5000),
        }),
        fetch(`https://api.github.com/repos/${tvRepo}/releases?per_page=8`, {
          headers,
          signal: AbortSignal.timeout(5000),
        }),
      ]);

      if (tvRes.ok) {
        const repoMeta = repoRes.ok
          ? ((await repoRes.json()) as { private?: boolean })
          : null;
        const isPrivate = Boolean(repoMeta?.private);

        const tvData = (await tvRes.json()) as GitHubReleaseResponse[];
        if (Array.isArray(tvData) && tvData.length > 0) {
          const validTvReleases = tvData
            .filter((r) => !r.draft && Boolean(r.tag_name))
            .sort(
              (a, b) =>
                (Date.parse(b.published_at || '') || 0) -
                (Date.parse(a.published_at || '') || 0)
            )
            .slice(0, 8);

          const mappedTv: ServerAppRelease[] = [];
          for (let i = 0; i < validTvReleases.length; i += 1) {
            const rel = validTvReleases[i];
            const relTag = rel.tag_name ?? `v1.0.${i}`;
            const assets = Array.isArray(rel.assets) ? rel.assets : [];
            const apkAssets = assets.filter((a) =>
              a.name?.toLowerCase().endsWith('.apk')
            );
            const latestTv =
              apkAssets.find((a) =>
                a.name?.toLowerCase().includes('latest.apk')
              ) ?? apkAssets[0];
            const versionedTv =
              apkAssets.find(
                (a) => !a.name?.toLowerCase().includes('latest.apk')
              ) ?? latestTv;

            if (!latestTv?.browser_download_url) continue;

            if (isPrivate && versionedTv?.id) {
              tvPrivateAssetCache.set(relTag, {
                id: versionedTv.id,
                name: versionedTv.name || `MovieStreamBD-TV-${relTag}.apk`,
              });
              if (i === 0 && latestTv.id) {
                tvPrivateAssetCache.set('latest', {
                  id: latestTv.id,
                  name: latestTv.name || 'MovieStreamBD-TV-latest.apk',
                });
              }
            }

            const tvSha256 = (
              versionedTv?.digest ??
              latestTv?.digest ??
              ''
            ).replace(/^sha256:/i, '');

            const proxyLatestUrl =
              isPrivate && latestTv.id
                ? './api/tv-apk'
                : latestTv.browser_download_url;
            const proxyVersionedUrl =
              isPrivate && versionedTv?.id
                ? `./api/tv-apk?tag=${encodeURIComponent(relTag)}`
                : versionedTv?.browser_download_url ||
                  latestTv.browser_download_url;

            const totalDownloads = apkAssets.reduce(
              (sum, a) => sum + (a.download_count ?? 0),
              0
            );

            mappedTv.push({
              tag: relTag,
              name: rel.name || `MovieStream BD TV ${relTag}`,
              publishedAt: rel.published_at || '',
              notes: (rel.body || 'Dedicated Android TV APK build.').trim(),
              htmlUrl:
                rel.html_url ||
                `https://github.com/${tvRepo}/releases/tag/${relTag}`,
              latestApkUrl: proxyLatestUrl,
              versionedApkUrl: proxyVersionedUrl,
              sizeBytes: versionedTv?.size ?? latestTv.size ?? 2108178,
              totalDownloads,
              sha256: tvSha256,
              hasDedicatedTvApk: true,
            });
          }

          if (mappedTv.length > 0) {
            return { tvReleases: mappedTv, tvSource: 'tv-repo' };
          }
        }
      }
    } catch {
      // Fall through to main repo TV assets / configured URL / fallback
    }
  }

  if (mainRepoTvReleases.length > 0) {
    return {
      tvReleases: mainRepoTvReleases,
      tvSource: 'main-repo-tv-asset',
    };
  }

  if (configuredTvUrl) {
    const base = phoneReleases[0];
    return {
      tvReleases: [
        {
          tag: base?.tag || 'v1.0.30',
          name: 'MovieStream BD TV',
          publishedAt: base?.publishedAt || new Date().toISOString(),
          notes: 'Dedicated Android TV APK build.',
          htmlUrl: base?.htmlUrl || GITHUB_RELEASES_URL,
          latestApkUrl: configuredTvUrl,
          versionedApkUrl: configuredTvUrl,
          sizeBytes: base?.sizeBytes ?? 2108178,
          totalDownloads: 0,
          sha256: '',
          hasDedicatedTvApk: true,
        },
      ],
      tvSource: 'tv-apk-url',
    };
  }

  const fallbackTv = phoneReleases.slice(0, 4).map((rel) => ({
    ...rel,
    name: `MovieStream BD TV ${rel.tag}`,
    notes: 'Android TV & TV Box sideload build (universal APK).',
    hasDedicatedTvApk: false,
  }));

  return {
    tvReleases: fallbackTv,
    tvSource: 'universal-fallback',
  };
}

async function fetchLatestReleases(force = false): Promise<{
  releases: ServerAppRelease[];
  tvReleases: ServerAppRelease[];
  githubTotalDownloads: number | null;
  source: string;
  tvSource: TvReleaseSource;
}> {
  const now = Date.now();
  if (
    !force &&
    cachedReleases &&
    cachedTvReleases &&
    now - cachedAt < CACHE_TTL_MS
  ) {
    return {
      releases: cachedReleases,
      tvReleases: cachedTvReleases,
      githubTotalDownloads: cachedGithubTotalDownloads,
      source: 'cache',
      tvSource: cachedTvSource,
    };
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MovieStreamBD-Releases-Portal',
  };
  const ghToken = getConfiguredGitHubToken();
  if (ghToken) {
    headers.Authorization = `Bearer ${ghToken}`;
  }

  try {
    const [apiRes, latestRes] = await Promise.all([
      fetch(GITHUB_RELEASES_API, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      }),
      fetch(GITHUB_LATEST_RELEASE_API, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      }).catch(() => null),
    ]);
    if (apiRes.ok) {
      const json = (await apiRes.json()) as GitHubReleaseResponse[];
      if (Array.isArray(json)) {
        if (latestRes && latestRes.ok) {
          try {
            const latestItem = (await latestRes.json()) as GitHubReleaseResponse;
            if (
              latestItem?.tag_name &&
              !latestItem.draft &&
              !json.some((item) => item.tag_name === latestItem.tag_name)
            ) {
              json.unshift(latestItem);
            }
          } catch {
            // Ignore /releases/latest parse error
          }
        }
        if (json.length > 0) {
          const githubTotalDownloads = sumGithubApkDownloads(json);
          const phoneReleases = mapGitHubPhoneReleases(json);
          const mainRepoTvReleases = mapMainRepoTvReleases(json);
          if (phoneReleases.length > 0) {
            const { tvReleases, tvSource } = await buildTvReleases(
              phoneReleases,
              mainRepoTvReleases,
              headers
            );
            cachedReleases = phoneReleases;
            cachedTvReleases = tvReleases;
            cachedGithubTotalDownloads = githubTotalDownloads;
            cachedAt = now;
            cachedSource = 'github-api';
            cachedTvSource = tvSource;
            return {
              releases: phoneReleases,
              tvReleases,
              githubTotalDownloads,
              source: 'github-api',
              tvSource,
            };
          }
        }
      }
    }
  } catch {
    // Fall through to Atom feed fallback
  }

  try {
    const atomRes = await fetch(GITHUB_RELEASES_ATOM, {
      headers: {
        Accept: 'application/atom+xml, application/xml, text/xml',
        'User-Agent': 'MovieStreamBD-Releases-Portal',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (atomRes.ok) {
      const xml = await atomRes.text();
      const parsed = parseAtomReleases(xml);
      if (parsed.length > 0) {
        const { tvReleases, tvSource } = await buildTvReleases(
          parsed,
          [],
          headers
        );
        cachedReleases = parsed;
        cachedTvReleases = tvReleases;
        cachedAt = now;
        cachedSource = 'github-atom';
        cachedTvSource = tvSource;
        return {
          releases: parsed,
          tvReleases,
          githubTotalDownloads: cachedGithubTotalDownloads,
          source: 'github-atom',
          tvSource,
        };
      }
    }
  } catch {
    // Fall through to stale cache if available
  }

  if (cachedReleases && cachedReleases.length > 0 && cachedTvReleases) {
    return {
      releases: cachedReleases,
      tvReleases: cachedTvReleases,
      githubTotalDownloads: cachedGithubTotalDownloads,
      source: `${cachedSource}-stale`,
      tvSource: cachedTvSource,
    };
  }

  throw new Error('Unable to fetch GitHub releases');
}

async function fetchDesktopRelease(force = false): Promise<ServerDesktopRelease> {
  const now = Date.now();
  if (!force && cachedDesktopRelease && now - cachedDesktopAt < DESKTOP_CACHE_TTL_MS) {
    return cachedDesktopRelease;
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MovieStreamBD-Releases-Portal',
  };
  const ghToken = getConfiguredGitHubToken();
  if (ghToken) {
    headers.Authorization = `Bearer ${ghToken}`;
  }

  const next: ServerDesktopRelease = {
    tag: 'pc-latest',
    version: cachedDesktopRelease?.version || 'v1.0.5',
    publishedAt: cachedDesktopRelease?.publishedAt || '',
    htmlUrl: PC_RELEASES_URL,
    windowsSetupUrl: PC_WINDOWS_SETUP_URL,
    windowsSetupSizeBytes: cachedDesktopRelease?.windowsSetupSizeBytes || Math.round(89.4 * 1024 * 1024),
    windowsSetupSha256: cachedDesktopRelease?.windowsSetupSha256 || '',
    windowsPortableUrl: PC_WINDOWS_PORTABLE_URL,
    windowsPortableSizeBytes: cachedDesktopRelease?.windowsPortableSizeBytes || Math.round(82.0 * 1024 * 1024),
    windowsPortableSha256: cachedDesktopRelease?.windowsPortableSha256 || '',
    linuxDebUrl: PC_LINUX_DEB_URL,
    linuxDebSizeBytes: cachedDesktopRelease?.linuxDebSizeBytes || Math.round(86.6 * 1024 * 1024),
    linuxDebSha256: cachedDesktopRelease?.linuxDebSha256 || '',
    linuxAppImageUrl: PC_LINUX_APPIMAGE_URL,
    linuxAppImageSizeBytes: cachedDesktopRelease?.linuxAppImageSizeBytes || Math.round(109.5 * 1024 * 1024),
    linuxAppImageSha256: cachedDesktopRelease?.linuxAppImageSha256 || '',
    totalDownloads: cachedDesktopRelease?.totalDownloads || 0,
  };

  let fetchedAny = false;
  const [releaseRes, manifestRes] = await Promise.all([
    fetch(PC_RELEASES_TAG_API, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    }).catch(() => null),
    fetch(PC_VERSION_MANIFEST_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MovieStreamBD-Releases-Portal',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    }).catch(() => null),
  ]);

  if (manifestRes && manifestRes.ok) {
    try {
      const m = (await manifestRes.json()) as {
        version?: string;
        tag?: string;
        publishedAt?: string;
      };
      if (typeof m.version === 'string' && m.version.trim()) {
        const clean = m.version.trim();
        next.version = /^v/i.test(clean) ? clean : `v${clean}`;
        fetchedAny = true;
      }
      if (typeof m.publishedAt === 'string' && m.publishedAt.trim()) {
        next.publishedAt = m.publishedAt.trim();
        fetchedAny = true;
      }
    } catch {
      // Ignore invalid manifest JSON
    }
  }

  if (releaseRes && releaseRes.ok) {
    try {
      const rel = (await releaseRes.json()) as GitHubReleaseResponse;
      fetchedAny = true;
      if (rel.published_at && !next.publishedAt) {
        next.publishedAt = rel.published_at;
      }
      if (rel.html_url) {
        next.htmlUrl = rel.html_url;
      }
      const nameVerMatch = (rel.name || rel.body || '').match(/v?\d+\.\d+\.\d+/i);
      if (nameVerMatch && (!manifestRes || !manifestRes.ok)) {
        const matched = nameVerMatch[0];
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

  if (fetchedAny) {
    cachedDesktopRelease = next;
    cachedDesktopAt = now;
  }

  return next;
}

function getCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

const OWNER_ADMIN_EMAILS = new Set([
  'shehabkhan267@gmail.com',
  'shehabkabir394@gmail.com',
  'islamshehab845@gmail.com',
]);

interface PortalConfigState {
  bannerEnabled: boolean;
  bannerText: string;
  bannerTone: 'info' | 'warning' | 'crimson';
  defaultEdition: 'mobile' | 'tv';
  downloadsPaused: boolean;
  tvApkOverrideUrl: string;
  updatedAtMs: number;
  updatedBy: string;
}

const PORTAL_CONFIG_FILE = path.join(
  os.tmpdir(),
  'moviestreambd-portal-config.json'
);

function loadPersistedPortalConfig(): PortalConfigState {
  const fallback: PortalConfigState = {
    bannerEnabled: false,
    bannerText: '',
    bannerTone: 'info',
    defaultEdition: 'mobile',
    downloadsPaused: false,
    tvApkOverrideUrl: '',
    updatedAtMs: 0,
    updatedBy: '',
  };
  try {
    if (!fs.existsSync(PORTAL_CONFIG_FILE)) return fallback;
    const raw = fs.readFileSync(PORTAL_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortalConfigState>;
    const tone = parsed.bannerTone;
    return {
      bannerEnabled: Boolean(parsed.bannerEnabled),
      bannerText:
        typeof parsed.bannerText === 'string'
          ? parsed.bannerText.trim().slice(0, 240)
          : '',
      bannerTone:
        tone === 'warning' || tone === 'crimson' ? tone : 'info',
      defaultEdition: parsed.defaultEdition === 'tv' ? 'tv' : 'mobile',
      downloadsPaused: Boolean(parsed.downloadsPaused),
      tvApkOverrideUrl:
        typeof parsed.tvApkOverrideUrl === 'string'
          ? parsed.tvApkOverrideUrl.trim().slice(0, 500)
          : '',
      updatedAtMs: Number(parsed.updatedAtMs ?? 0),
      updatedBy:
        typeof parsed.updatedBy === 'string' ? parsed.updatedBy : '',
    };
  } catch {
    return fallback;
  }
}

function persistPortalConfig(next: PortalConfigState): void {
  try {
    fs.writeFileSync(PORTAL_CONFIG_FILE, JSON.stringify(next), 'utf8');
  } catch {
    // Ignore filesystem errors in read-only containers
  }
}

let portalConfigState: PortalConfigState = loadPersistedPortalConfig();

let firebaseConfigCache: { projectId: string; firestoreDatabaseId: string } | null = null;
function getFirebaseProjectConfig(): { projectId: string; firestoreDatabaseId: string } {
  if (firebaseConfigCache) return firebaseConfigCache;
  try {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      'utf8'
    );
    const parsed = JSON.parse(raw) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    firebaseConfigCache = {
      projectId: parsed.projectId || 'nomadic-house-gc43l',
      firestoreDatabaseId: parsed.firestoreDatabaseId || '(default)',
    };
  } catch {
    firebaseConfigCache = {
      projectId: 'nomadic-house-gc43l',
      firestoreDatabaseId: '(default)',
    };
  }
  return firebaseConfigCache;
}

let googleCertsCache: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < googleCertsCache.expiresAt && Object.keys(googleCertsCache.certs).length > 0) {
    return googleCertsCache.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(5000) }
  );
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase token verification certificates');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  googleCertsCache = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

async function verifyAdminFirebaseToken(
  tokenOrHeader: string | undefined
): Promise<{ uid: string; email: string } | null> {
  if (!tokenOrHeader) return null;
  const token = tokenOrHeader.startsWith('Bearer ')
    ? tokenOrHeader.slice(7).trim()
    : tokenOrHeader.trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeBase64UrlJson<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) return null;
    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const sigNorm = parts[2].replace(/-/g, '+').replace(/_/g, '/');
    const sigBuf = Buffer.from(
      sigNorm.padEnd(Math.ceil(sigNorm.length / 4) * 4, '='),
      'base64'
    );
    if (!verifier.verify(cert, sigBuf)) return null;

    const { projectId } = getFirebaseProjectConfig();
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300 ||
      payload.email_verified !== true
    ) {
      return null;
    }

    const email = (payload.email || '').toLowerCase();
    if (OWNER_ADMIN_EMAILS.has(email)) {
      return { uid: payload.sub, email };
    }

    return null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && fs.existsSync(distIndexPath));

  let portalConfigHydratedAt = 0;
  const PORTAL_CONFIG_SERVER_TTL_MS = 10 * 60 * 1000;

  async function hydratePortalConfigFromFirestore(): Promise<void> {
    if (Date.now() - portalConfigHydratedAt < PORTAL_CONFIG_SERVER_TTL_MS) {
      return;
    }
    portalConfigHydratedAt = Date.now();
    try {
      const { projectId, firestoreDatabaseId } = getFirebaseProjectConfig();
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/portal_config/settings`;
      const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!r.ok) return;
      const docJson = (await r.json()) as {
        fields?: Record<
          string,
          { stringValue?: string; booleanValue?: boolean; timestampValue?: string }
        >;
      };
      const f = docJson.fields;
      if (!f) return;
      const rawTone = f.bannerTone?.stringValue;
      const updatedTs = f.updatedAt?.timestampValue
        ? Date.parse(f.updatedAt.timestampValue)
        : 0;
      if (updatedTs > portalConfigState.updatedAtMs || portalConfigState.updatedAtMs === 0) {
        portalConfigState = {
          bannerEnabled: Boolean(f.bannerEnabled?.booleanValue),
          bannerText: (f.bannerText?.stringValue || '').trim().slice(0, 240),
          bannerTone:
            rawTone === 'warning' || rawTone === 'crimson' ? rawTone : 'info',
          defaultEdition:
            f.defaultEdition?.stringValue === 'tv' ? 'tv' : 'mobile',
          downloadsPaused: Boolean(f.downloadsPaused?.booleanValue),
          tvApkOverrideUrl: (f.tvApkOverrideUrl?.stringValue || '')
            .trim()
            .slice(0, 500),
          updatedAtMs: updatedTs || Date.now(),
          updatedBy: f.updatedBy?.stringValue || '',
        };
        persistPortalConfig(portalConfigState);
      }
    } catch {
      // Fall back to persisted/default state
    }
  }

  app.get('/api/portal-config', async (_req, res) => {
    await hydratePortalConfigFromFirestore();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, hydrated: true, config: portalConfigState });
  });

  app.post('/api/portal-config', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawAuthToken =
      (typeof body.idToken === 'string' ? body.idToken : undefined) ||
      (typeof req.headers['x-firebase-auth'] === 'string'
        ? req.headers['x-firebase-auth']
        : undefined) ||
      req.headers.authorization;
    const admin = await verifyAdminFirebaseToken(rawAuthToken);
    if (!admin) {
      res.status(403).json({ ok: false, error: 'Verified administrator token required' });
      return;
    }

    const bannerEnabled = Boolean(body.bannerEnabled);
    const bannerText =
      typeof body.bannerText === 'string'
        ? body.bannerText.trim().slice(0, 240)
        : '';
    const rawTone = body.bannerTone;
    const bannerTone: 'info' | 'warning' | 'crimson' =
      rawTone === 'warning' || rawTone === 'crimson' ? rawTone : 'info';
    const defaultEdition: 'mobile' | 'tv' =
      body.defaultEdition === 'tv' ? 'tv' : 'mobile';
    const downloadsPaused = Boolean(body.downloadsPaused);
    const tvApkOverrideUrl =
      typeof body.tvApkOverrideUrl === 'string'
        ? body.tvApkOverrideUrl.trim().slice(0, 500)
        : '';

    if (tvApkOverrideUrl && !/^https:\/\/.+/i.test(tvApkOverrideUrl)) {
      res
        .status(400)
        .json({ ok: false, error: 'TV APK override URL must start with https://' });
      return;
    }

    portalConfigState = {
      bannerEnabled,
      bannerText,
      bannerTone,
      defaultEdition,
      downloadsPaused,
      tvApkOverrideUrl,
      updatedAtMs: Date.now(),
      updatedBy: admin.uid,
    };
    persistPortalConfig(portalConfigState);

    res.json({ ok: true, config: portalConfigState });
  });

  app.get('/api/releases', async (req, res) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    try {
      const { releases, tvReleases, githubTotalDownloads, source, tvSource } =
        await fetchLatestReleases(force);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.json({
        ok: true,
        source,
        tvSource,
        fetchedAt: new Date().toISOString(),
        githubTotalDownloads,
        releases,
        tvReleases,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to sync releases' });
    }
  });

  app.get('/api/github-stats', async (req, res) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    try {
      const { githubTotalDownloads, source } = await fetchLatestReleases(force);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.json({
        ok: true,
        source,
        githubTotalDownloads,
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to fetch GitHub stats' });
    }
  });

  app.get('/api/desktop-release', async (req, res) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    try {
      const desktop = await fetchDesktopRelease(force);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.json({ ok: true, desktop });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to sync desktop release' });
    }
  });

  app.get('/api/download/latest', async (req, res) => {
    const edition = req.query.edition === 'tv' ? 'tv' : 'mobile';
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');

    if (edition === 'tv' && portalConfigState.tvApkOverrideUrl) {
      res.redirect(302, portalConfigState.tvApkOverrideUrl);
      return;
    }

    try {
      const { releases, tvReleases } = await fetchLatestReleases(true);
      const target = edition === 'tv' ? tvReleases[0] ?? releases[0] : releases[0];
      if (!target) {
        res.redirect(302, LATEST_DIRECT_APK_URL);
        return;
      }

      const targetUrl =
        target.versionedApkUrl || target.latestApkUrl || LATEST_DIRECT_APK_URL;

      if (targetUrl.startsWith('./api/tv-apk')) {
        res.redirect(302, targetUrl.replace(/^\./, ''));
        return;
      }

      res.redirect(302, targetUrl);
    } catch {
      res.redirect(302, LATEST_DIRECT_APK_URL);
    }
  });

  app.get('/api/download/release', async (req, res) => {
    const edition = req.query.edition === 'tv' ? 'tv' : 'mobile';
    const requestedTag =
      typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');

    if (edition === 'tv' && !requestedTag && portalConfigState.tvApkOverrideUrl) {
      res.redirect(302, portalConfigState.tvApkOverrideUrl);
      return;
    }

    try {
      let { releases, tvReleases } = await fetchLatestReleases(false);
      let list = edition === 'tv' ? tvReleases : releases;
      let target = requestedTag
        ? list.find((r) => r.tag === requestedTag)
        : list[0];

      if (!target && requestedTag) {
        const fresh = await fetchLatestReleases(true);
        releases = fresh.releases;
        tvReleases = fresh.tvReleases;
        list = edition === 'tv' ? tvReleases : releases;
        target = list.find((r) => r.tag === requestedTag) ?? list[0];
      }

      if (!target) {
        res.redirect(302, LATEST_DIRECT_APK_URL);
        return;
      }

      const targetUrl =
        edition === 'tv'
          ? target.tvVersionedApkUrl ||
            target.tvLatestApkUrl ||
            target.versionedApkUrl ||
            target.latestApkUrl ||
            LATEST_DIRECT_APK_URL
          : target.versionedApkUrl ||
            target.latestApkUrl ||
            LATEST_DIRECT_APK_URL;

      if (targetUrl.startsWith('./api/tv-apk')) {
        res.redirect(302, targetUrl.replace(/^\./, ''));
        return;
      }

      res.redirect(302, targetUrl);
    } catch {
      res.redirect(302, LATEST_DIRECT_APK_URL);
    }
  });

  app.get('/api/download/desktop', async (req, res) => {
    const target =
      typeof req.query.target === 'string' ? req.query.target.trim() : '';
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');

    const fallbackMap: Record<string, string> = {
      'windows-setup': PC_WINDOWS_SETUP_URL,
      'windows-portable': PC_WINDOWS_PORTABLE_URL,
      'linux-deb': PC_LINUX_DEB_URL,
      'linux-appimage': PC_LINUX_APPIMAGE_URL,
    };

    if (!(target in fallbackMap)) {
      res.status(400).json({ ok: false, error: 'Invalid desktop target' });
      return;
    }

    try {
      const desktop = await fetchDesktopRelease(false);
      const urlMap: Record<string, string> = {
        'windows-setup': desktop.windowsSetupUrl || PC_WINDOWS_SETUP_URL,
        'windows-portable':
          desktop.windowsPortableUrl || PC_WINDOWS_PORTABLE_URL,
        'linux-deb': desktop.linuxDebUrl || PC_LINUX_DEB_URL,
        'linux-appimage': desktop.linuxAppImageUrl || PC_LINUX_APPIMAGE_URL,
      };
      res.redirect(302, urlMap[target]);
    } catch {
      res.redirect(302, fallbackMap[target]);
    }
  });

  app.get('/api/tv-apk', async (req, res) => {
    const tvRepo = getConfiguredTvRepo();
    const token = getConfiguredGitHubToken();
    if (!tvRepo || !token) {
      res.status(404).json({ ok: false, error: 'TV repository not configured' });
      return;
    }

    try {
      const requestedTag =
        typeof req.query.tag === 'string' && req.query.tag.trim()
          ? req.query.tag.trim()
          : 'latest';

      if (requestedTag === 'latest' || !tvPrivateAssetCache.has(requestedTag)) {
        await fetchLatestReleases(true);
      }

      const targetAsset =
        tvPrivateAssetCache.get(requestedTag) ??
        tvPrivateAssetCache.get('latest');

      if (!targetAsset) {
        res.status(404).json({ ok: false, error: 'TV APK asset not found' });
        return;
      }

      const assetRes = await fetch(
        `https://api.github.com/repos/${tvRepo}/releases/assets/${targetAsset.id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/octet-stream',
            'User-Agent': 'MovieStreamBD-Releases-Portal',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(30000),
        }
      );

      if (!assetRes.ok || !assetRes.body) {
        res.status(502).json({ ok: false, error: 'Failed to download TV APK' });
        return;
      }

      const safeFilename = targetAsset.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFilename}"`
      );
      const len = assetRes.headers.get('content-length');
      if (len) res.setHeader('Content-Length', len);

      Readable.fromWeb(assetRes.body as unknown as NodeReadableStream).pipe(res);
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to proxy TV APK' });
    }
  });

  let vite: Awaited<ReturnType<typeof import('vite').createServer>> | null = null;
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  }

  const cliPort = getCliArg('--port');
  const cliHost = getCliArg('--host');
  const port = Number(cliPort || process.env.PORT) || 3000;
  const host = cliHost || '0.0.0.0';

  const server = app.listen(port, host, () => {
    console.log(`Server listening on http://${host}:${port}`);
  });

  server.on('error', (err) => {
    console.error('Server failed to start:', err);
    process.exit(1);
  });

  const shutdown = () => {
    server.close(() => {
      if (vite) {
        void vite.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
