import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tv,
} from 'lucide-react';
import {
  formatMegabytes,
  formatReleaseDate,
  getReleaseApkInfo,
  getTvTrackTag,
  type AppEdition,
  type AppRelease,
} from '../data/releases';
import {
  copyTextToClipboard,
  getApkFilename,
  resolveAbsoluteUrl,
} from '../lib/download';

interface ReleaseDetailsProps {
  mobileReleases: AppRelease[];
  tvReleases: AppRelease[];
  selectedMobileTag: string;
  onSelectMobileTag: (tag: string) => void;
  selectedTvTag: string;
  onSelectTvTag: (tag: string) => void;
  edition: AppEdition;
  onChangeEdition: (edition: AppEdition) => void;
  isLiveSynced: boolean;
  hasApiBackend?: boolean;
  isSyncing?: boolean;
  onSyncReleases?: () => void;
  releaseStatsMap: Record<string, number>;
  onDownloadRelease: (trackTag: string) => void;
}

export function ReleaseDetails({
  mobileReleases,
  tvReleases,
  selectedMobileTag,
  onSelectMobileTag,
  selectedTvTag,
  onSelectTvTag,
  edition,
  onChangeEdition,
  isLiveSynced,
  hasApiBackend = false,
  isSyncing = false,
  onSyncReleases,
  releaseStatsMap,
  onDownloadRelease,
}: ReleaseDetailsProps) {
  const [copiedTvUrl, setCopiedTvUrl] = useState(false);

  const currentList = edition === 'tv' ? tvReleases : mobileReleases;
  const currentSelectedTag = edition === 'tv' ? selectedTvTag : selectedMobileTag;
  const activeRelease =
    currentList.find((rel) => rel.tag === currentSelectedTag) ?? currentList[0];
  const activeApk = getReleaseApkInfo(activeRelease, edition);

  const versionedFilename = getApkFilename(
    activeApk.versionedUrl,
    activeRelease.tag,
    edition
  );
  const latestFilename = getApkFilename(
    activeApk.latestUrl,
    activeRelease.tag,
    edition
  );
  const versionedHref = hasApiBackend
    ? `./api/download/release?edition=${edition}&tag=${encodeURIComponent(activeRelease.tag)}`
    : activeApk.versionedUrl;
  const latestHref = hasApiBackend
    ? `./api/download/latest?edition=${edition}`
    : activeApk.latestUrl;

  const handleSelectTag = (tag: string) => {
    if (edition === 'tv') {
      onSelectTvTag(tag);
    } else {
      onSelectMobileTag(tag);
    }
  };

  const handleCopyTvUrl = async (value: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok) {
      setCopiedTvUrl(true);
      window.setTimeout(() => {
        setCopiedTvUrl(false);
      }, 2200);
    }
  };

  return (
    <section id="releases" className="scroll-mt-[72px] pt-2 pb-14">
      <div className="mb-5 flex flex-col gap-2">
        <div className="cn-kicker">RELEASES &amp; VERIFICATION</div>
        <h2 className="font-display text-[clamp(1.55rem,4.5vw,2.15rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          Release History &amp; Build Details
        </h2>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
      {/* App Details & Security Verification */}
      <div className="lg:col-span-7 rounded-[22px] border border-white/[0.085] bg-[#121319] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.085]">
          <div>
            <h3 className="font-display text-xl font-bold text-white">
              {edition === 'tv'
                ? 'Android TV App Details'
                : 'Phone App Details'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {edition === 'tv'
                ? 'Separate Android TV APK release & verification'
                : 'Separate Android Phone APK release & verification'}
            </p>
          </div>

          <div
            role="group"
            aria-label="Select app edition"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#09090B] p-1"
          >
            <button
              type="button"
              onClick={() => onChangeEdition('mobile')}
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
              onClick={() => onChangeEdition('tv')}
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

        <dl className="divide-y divide-white/10 text-sm">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-zinc-400">Application</dt>
            <dd className="inline-flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>
                {edition === 'tv'
                  ? 'MovieStream BD TV'
                  : 'MovieStream BD Phone'}
              </span>
            </dd>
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
              {formatMegabytes(activeApk.sizeBytes)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-zinc-400">Device Compatibility</dt>
            <dd className="font-medium text-zinc-200 text-right">
              {edition === 'tv'
                ? activeApk.isDedicatedTv
                  ? 'Android TV / Google TV / Fire TV (7.0+)'
                  : 'Android TV / TV Box (Universal Sideload)'
                : 'Android 7.0+ (Phones & Tablets)'}
            </dd>
          </div>

        </dl>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
          <a
            href={versionedHref}
            download={hasApiBackend ? undefined : versionedFilename}
            onClick={() => onDownloadRelease(activeApk.trackTag)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E50914] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] min-h-[42px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>
              {edition === 'tv'
                ? `Download ${activeRelease.tag} TV APK`
                : `Download ${activeRelease.tag} Phone APK`}
            </span>
          </a>

          {edition === 'tv' ? (
            <button
              type="button"
              onClick={() => {
                const absUrl = resolveAbsoluteUrl(latestHref);
                void handleCopyTvUrl(absUrl);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white min-h-[42px] whitespace-nowrap"
            >
              {copiedTvUrl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>TV Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy TV Link</span>
                </>
              )}
            </button>
          ) : (
            <a
              href={latestHref}
              download={hasApiBackend ? undefined : latestFilename}
              onClick={() => onDownloadRelease(activeApk.trackTag)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white min-h-[42px] whitespace-nowrap"
            >
              <span>Latest Direct Link</span>
            </a>
          )}
        </div>
      </div>

      {/* Separate Release History Switcher */}
      <div className="lg:col-span-5 rounded-[22px] border border-white/[0.085] bg-[#121319] p-6">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.085]">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              {edition === 'tv' ? 'TV Release History' : 'Phone Release History'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {edition === 'tv'
                ? activeApk.isDedicatedTv
                  ? 'Synced from dedicated Android TV repository'
                  : 'Android TV sideload track · auto-syncs TV repo'
                : isLiveSynced
                  ? 'Synced live with official releases'
                  : 'Cached Phone APK release builds'}
            </p>
          </div>
          {onSyncReleases ? (
            <button
              type="button"
              onClick={onSyncReleases}
              disabled={isSyncing}
              aria-label="Sync latest releases"
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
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
          {currentList.map((rel, idx) => {
            const isSelected = rel.tag === activeRelease.tag;
            const trackKey =
              edition === 'tv' ? getTvTrackTag(rel.tag) : rel.tag;
            const portalDownloads = releaseStatsMap[trackKey] ?? 0;
            return (
              <button
                key={`${edition}-${rel.tag}`}
                type="button"
                onClick={() => handleSelectTag(rel.tag)}
                className={`w-full rounded-[14px] border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] ${
                  isSelected
                    ? 'border-[#ff293b]/45 bg-[#e50914]/10'
                    : 'border-white/[0.085] bg-[#181a22]/60 hover:border-white/20 hover:bg-[#181a22]'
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
                    {portalDownloads > 0
                      ? `${portalDownloads.toLocaleString()} dl · ${formatReleaseDate(rel.publishedAt)}`
                      : formatReleaseDate(rel.publishedAt)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      </div>
    </section>
  );
}
