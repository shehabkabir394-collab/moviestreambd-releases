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
const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=12`;
const GITHUB_RELEASES_ATOM = `https://github.com/${GITHUB_REPO}/releases.atom`;
const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
const LATEST_DIRECT_APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/MovieStreamBD-latest.apk`;

const CACHE_TTL_MS = 60 * 1000;
let cachedReleases: ServerAppRelease[] | null = null;
let cachedTvReleases: ServerAppRelease[] | null = null;
let cachedAt = 0;
let cachedSource = 'none';
let cachedTvSource: TvReleaseSource = 'universal-fallback';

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

function mapGitHubPhoneReleases(data: GitHubReleaseResponse[]): ServerAppRelease[] {
  return data
    .filter((item) => !item.draft && Boolean(item.tag_name) && !isTvOnlyRelease(item))
    .sort(
      (a, b) =>
        (Date.parse(b.published_at || '') || 0) -
        (Date.parse(a.published_at || '') || 0)
    )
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
    .sort(
      (a, b) =>
        (Date.parse(b.published_at || '') || 0) -
        (Date.parse(a.published_at || '') || 0)
    )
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
    const apiRes = await fetch(GITHUB_RELEASES_API, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (apiRes.ok) {
      const json = (await apiRes.json()) as GitHubReleaseResponse[];
      if (Array.isArray(json) && json.length > 0) {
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
          cachedAt = now;
          cachedSource = 'github-api';
          cachedTvSource = tvSource;
          return {
            releases: phoneReleases,
            tvReleases,
            source: 'github-api',
            tvSource,
          };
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
      source: `${cachedSource}-stale`,
      tvSource: cachedTvSource,
    };
  }

  throw new Error('Unable to fetch GitHub releases');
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

async function startServer() {
  const app = express();
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && fs.existsSync(distIndexPath));

  app.get('/api/releases', async (req, res) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    try {
      const { releases, tvReleases, source, tvSource } =
        await fetchLatestReleases(force);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        source,
        tvSource,
        fetchedAt: new Date().toISOString(),
        releases,
        tvReleases,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to sync releases' });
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

      if (!tvPrivateAssetCache.has(requestedTag)) {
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
