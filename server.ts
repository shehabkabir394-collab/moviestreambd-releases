import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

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
}

const GITHUB_REPO = 'shehabkabir394-collab/moviestreambd-releases';
const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=8`;
const GITHUB_RELEASES_ATOM = `https://github.com/${GITHUB_REPO}/releases.atom`;
const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
const LATEST_DIRECT_APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/MovieStreamBD-latest.apk`;

const CACHE_TTL_MS = 60 * 1000;
let cachedReleases: ServerAppRelease[] | null = null;
let cachedAt = 0;
let cachedSource = 'none';

function mapGitHubApiReleases(data: GitHubReleaseResponse[]): ServerAppRelease[] {
  return data
    .filter((item) => !item.draft && Boolean(item.tag_name))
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
      const latestAsset =
        apkAssets.find((a) => a.name?.toLowerCase().includes('latest.apk')) ??
        apkAssets[0] ??
        assets[0];
      const versionedAsset =
        apkAssets.find((a) => !a.name?.toLowerCase().includes('latest.apk')) ??
        latestAsset;

      const totalDownloads = assets.reduce(
        (sum, a) => sum + (a.download_count ?? 0),
        0
      );
      const rawDigest = versionedAsset?.digest ?? latestAsset?.digest ?? '';
      const sha256 = rawDigest.replace(/^sha256:/i, '');

      return {
        tag,
        name: item.name || `MovieStream BD ${tag}`,
        publishedAt: item.published_at || '',
        notes: (item.body || 'Automated Android APK build.').trim(),
        htmlUrl: item.html_url || `${GITHUB_RELEASES_URL}/tag/${tag}`,
        latestApkUrl: latestAsset?.browser_download_url || LATEST_DIRECT_APK_URL,
        versionedApkUrl:
          versionedAsset?.browser_download_url ||
          latestAsset?.browser_download_url ||
          `https://github.com/${GITHUB_REPO}/releases/download/${tag}/MovieStreamBD-${tag}.apk`,
        sizeBytes: versionedAsset?.size ?? latestAsset?.size ?? 2105124,
        totalDownloads,
        sha256,
      };
    });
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
    if (!tag) continue;

    const publishedAt = updatedMatch?.[1]?.trim() || '';
    const notes = contentMatch
      ? decodeXmlEntities(contentMatch[1]) || `Automated Android APK build.`
      : `Automated Android APK build.`;

    results.push({
      tag,
      name: rawTitle || `MovieStream BD ${tag}`,
      publishedAt,
      notes,
      htmlUrl: htmlUrl || `${GITHUB_RELEASES_URL}/tag/${tag}`,
      latestApkUrl:
        results.length === 0
          ? LATEST_DIRECT_APK_URL
          : `https://github.com/${GITHUB_REPO}/releases/download/${tag}/MovieStreamBD-latest.apk`,
      versionedApkUrl: `https://github.com/${GITHUB_REPO}/releases/download/${tag}/MovieStreamBD-${tag}.apk`,
      sizeBytes: 2105124,
      totalDownloads: 0,
      sha256: '',
    });
  }

  return results;
}

async function fetchLatestReleases(force = false): Promise<{
  releases: ServerAppRelease[];
  source: string;
}> {
  const now = Date.now();
  if (!force && cachedReleases && now - cachedAt < CACHE_TTL_MS) {
    return { releases: cachedReleases, source: 'cache' };
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MovieStreamBD-Releases-Portal',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const apiRes = await fetch(GITHUB_RELEASES_API, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (apiRes.ok) {
      const json = (await apiRes.json()) as GitHubReleaseResponse[];
      if (Array.isArray(json) && json.length > 0) {
        const mapped = mapGitHubApiReleases(json);
        if (mapped.length > 0) {
          cachedReleases = mapped;
          cachedAt = now;
          cachedSource = 'github-api';
          return { releases: mapped, source: 'github-api' };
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
        cachedReleases = parsed;
        cachedAt = now;
        cachedSource = 'github-atom';
        return { releases: parsed, source: 'github-atom' };
      }
    }
  } catch {
    // Fall through to stale cache if available
  }

  if (cachedReleases && cachedReleases.length > 0) {
    return { releases: cachedReleases, source: `${cachedSource}-stale` };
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
      const { releases, source } = await fetchLatestReleases(force);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, source, fetchedAt: new Date().toISOString(), releases });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to sync releases' });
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
