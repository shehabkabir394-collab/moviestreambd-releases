import { Download, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  formatMegabytes,
  formatReleaseDate,
  type AppRelease,
} from '../data/releases';

interface ReleaseDetailsProps {
  releases: AppRelease[];
  selectedTag: string;
  onSelectTag: (tag: string) => void;
  isLiveSynced: boolean;
  isSyncing?: boolean;
  onSyncReleases?: () => void;
  releaseStatsMap: Record<string, number>;
  onDownloadRelease: (tag: string) => void;
}

export function ReleaseDetails({
  releases,
  selectedTag,
  onSelectTag,
  isLiveSynced,
  isSyncing = false,
  onSyncReleases,
  releaseStatsMap,
  onDownloadRelease,
}: ReleaseDetailsProps) {
  const activeRelease =
    releases.find((rel) => rel.tag === selectedTag) ?? releases[0];

  return (
    <section id="releases" className="scroll-mt-20 grid gap-6 lg:grid-cols-12 items-start">
      {/* App Details & Security Verification */}
      <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#121216] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
          <h2 className="font-display text-xl font-bold text-white">
            App Details &amp; Verification
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Verified APK</span>
          </span>
        </div>

        <dl className="divide-y divide-white/10 text-sm">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-zinc-400">Application</dt>
            <dd className="font-semibold text-white">MovieStream BD</dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-zinc-400">Selected Version</dt>
            <dd className="font-mono font-semibold text-white tabular-nums">
              {activeRelease.tag}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-zinc-400">Published Date</dt>
            <dd className="font-medium text-zinc-200 tabular-nums">
              {formatReleaseDate(activeRelease.publishedAt)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-zinc-400">APK Package Size</dt>
            <dd className="font-mono font-medium text-zinc-200 tabular-nums">
              {formatMegabytes(activeRelease.sizeBytes)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 pt-3">
            <dt className="text-zinc-400">Android Compatibility</dt>
            <dd className="font-medium text-zinc-200">Android 7.0+ (Universal APK)</dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
          <a
            href={activeRelease.versionedApkUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onDownloadRelease(activeRelease.tag)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E50914] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download {activeRelease.tag} APK</span>
          </a>
        </div>
      </div>

      {/* Live Release History Switcher */}
      <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#121216] p-6">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
          <div>
            <h3 className="font-display text-lg font-bold text-white">Release History</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isLiveSynced
                ? 'Synced live with GitHub Releases'
                : 'Cached official release builds'}
            </p>
          </div>
          {onSyncReleases ? (
            <button
              type="button"
              onClick={onSyncReleases}
              disabled={isSyncing}
              aria-label="Sync releases from GitHub"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? 'Syncing' : 'Sync'}</span>
            </button>
          ) : null}
        </div>

        <div className="mt-3 space-y-2">
          {releases.map((rel, idx) => {
            const isSelected = rel.tag === activeRelease.tag;
            const fbDownloads = releaseStatsMap[rel.tag] ?? 0;
            return (
              <button
                key={rel.tag}
                type="button"
                onClick={() => onSelectTag(rel.tag)}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] ${
                  isSelected
                    ? 'border-[#E50914]/60 bg-[#E50914]/10'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-white tabular-nums">
                    {rel.tag}
                    {idx === 0 ? (
                      <span className="ml-2 font-sans text-xs font-medium text-rose-300">
                        Latest
                      </span>
                    ) : null}
                  </span>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                    {formatMegabytes(rel.sizeBytes)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span className="truncate">{rel.notes}</span>
                  <span className="shrink-0 tabular-nums">
                    {fbDownloads > 0
                      ? `${fbDownloads.toLocaleString()} dl · ${formatReleaseDate(rel.publishedAt)}`
                      : formatReleaseDate(rel.publishedAt)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
