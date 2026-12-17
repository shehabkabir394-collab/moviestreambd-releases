import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  PauseCircle,
  ShieldCheck,
  Smartphone,
  Tv,
} from 'lucide-react';
import {
  formatMegabytes,
  getReleaseApkInfo,
  PREVIEW_SLIDES,
  type AppEdition,
  type AppRelease,
} from '../data/releases';
import { TV_HOME_PREVIEW_IMAGE } from '../data/tvPreviews';
import {
  copyTextToClipboard,
  getApkFilename,
  resolveAbsoluteUrl,
} from '../lib/download';

interface PlatformDownloadSectionProps {
  mobileRelease: AppRelease;
  tvRelease: AppRelease;
  activeEdition: AppEdition;
  downloadsPaused?: boolean;
  onSelectEdition: (edition: AppEdition) => void;
  onDownload: (trackTag: string, edition: AppEdition) => void;
}

export function PlatformDownloadSection({
  mobileRelease,
  tvRelease,
  activeEdition,
  downloadsPaused = false,
  onSelectEdition,
  onDownload,
}: PlatformDownloadSectionProps) {
  const [copiedTvLink, setCopiedTvLink] = useState(false);

  const mobileApk = getReleaseApkInfo(mobileRelease, 'mobile');
  const tvApk = getReleaseApkInfo(tvRelease, 'tv');
  const mobileSize = formatMegabytes(mobileApk.sizeBytes);
  const tvSize = formatMegabytes(tvApk.sizeBytes);

  const mobileFilename = getApkFilename(
    mobileApk.latestUrl,
    mobileRelease.tag,
    'mobile'
  );
  const tvFilename = getApkFilename(tvApk.latestUrl, tvRelease.tag, 'tv');

  const handleCopyTvLink = async () => {
    const absUrl = resolveAbsoluteUrl(tvApk.latestUrl);
    const ok = await copyTextToClipboard(absUrl);
    if (ok) {
      setCopiedTvLink(true);
      window.setTimeout(() => setCopiedTvLink(false), 2200);
    }
  };

  return (
    <section id="apps" className="scroll-mt-20 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Two separate apps.
          </h2>
          <p className="mt-1.5 text-sm sm:text-base text-zinc-400">
            Dedicated APK builds for Android Phones and Android TV — pick the one for your device.
          </p>
        </div>
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Official verified builds · Independent Phone &amp; TV tracks</span>
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 items-stretch">
        {/* Card 1: Phone App */}
        <article
          className={`flex flex-col justify-between gap-6 rounded-2xl border bg-gradient-to-br from-[#16161C] via-[#121216] to-[#0D0D11] p-6 sm:p-8 transition-colors ${
            activeEdition === 'mobile'
              ? 'border-[#E50914]/50'
              : 'border-white/10'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium tracking-wide text-zinc-400">
                <span className="text-emerald-400 font-semibold">Phone App</span>
                <span aria-hidden="true" className="mx-2 text-zinc-600">
                  ·
                </span>
                <span>Android Phones &amp; Tablets</span>
              </p>
              <Smartphone className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
            </div>

            <div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-white">
                MovieStream BD Phone
              </h3>
              <p className="mt-1 text-xs font-medium text-zinc-400 tabular-nums">
                Android 7.0+ · Version{' '}
                <span className="font-mono text-zinc-200">{mobileRelease.tag}</span>
                <span aria-hidden="true" className="mx-1.5 text-zinc-600">
                  ·
                </span>
                <span className="font-mono text-zinc-200">{mobileSize}</span>
              </p>
            </div>

            <div className="flex items-center gap-5 rounded-xl border border-white/10 bg-[#0B0B0F] p-4">
              <div className="w-[74px] shrink-0 rounded-[14px] border border-white/15 bg-[#191922] p-1">
                <div className="aspect-[9/19.5] w-full overflow-hidden rounded-[10px] bg-[#09090B]">
                  <img
                    src={PREVIEW_SLIDES[0].image}
                    alt="MovieStream BD Phone app interface"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-zinc-300">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Touch cinema player &amp; A–Z catalog</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Offline saves &amp; JSON library backup</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Chorki, Hoichoi, K-Drama &amp; Live Sports</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {downloadsPaused ? (
              <span className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-3 text-sm font-semibold text-amber-200 min-h-[44px]">
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                <span>Downloads Paused</span>
              </span>
            ) : (
              <a
                href={mobileApk.latestUrl}
                download={mobileFilename}
                onClick={() => onDownload(mobileApk.trackTag, 'mobile')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E50914] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] min-h-[44px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download Phone APK</span>
              </a>
            )}

            <a
              href="#releases"
              onClick={() => onSelectEdition('mobile')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white min-h-[44px] whitespace-nowrap"
            >
              <span>Phone Releases</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </article>

        {/* Card 2: Android TV App */}
        <article
          className={`flex flex-col justify-between gap-6 rounded-2xl border bg-gradient-to-br from-[#16161C] via-[#121216] to-[#0D0D11] p-6 sm:p-8 transition-colors ${
            activeEdition === 'tv'
              ? 'border-[#E50914]/50'
              : 'border-white/10'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium tracking-wide text-zinc-400">
                <span className="text-cyan-400 font-semibold">Android TV App</span>
                <span aria-hidden="true" className="mx-2 text-zinc-600">
                  ·
                </span>
                <span>Smart TV · Google TV · TV Box</span>
              </p>
              <Tv className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
            </div>

            <div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-white">
                MovieStream BD TV
              </h3>
              <p className="mt-1 text-xs font-medium text-zinc-400 tabular-nums">
                {tvApk.isDedicatedTv ? 'Dedicated TV APK' : 'Sideload Ready'} · Version{' '}
                <span className="font-mono text-zinc-200">{tvRelease.tag}</span>
                <span aria-hidden="true" className="mx-1.5 text-zinc-600">
                  ·
                </span>
                <span className="font-mono text-zinc-200">{tvSize}</span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-white/10 bg-[#0B0B0F] p-4">
              <div className="w-full sm:w-[168px] shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#09090B]">
                <div className="aspect-video w-full overflow-hidden">
                  <img
                    src={TV_HOME_PREVIEW_IMAGE}
                    alt="MovieStream BD Android TV app interface"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-zinc-300">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>10-foot Leanback UI in 1080p &amp; 4K</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>D-Pad remote navigation support</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Built for Mi Box, Fire TV &amp; Android TV</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {downloadsPaused ? (
              <span className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-3 text-sm font-semibold text-amber-200 min-h-[44px]">
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                <span>Downloads Paused</span>
              </span>
            ) : (
              <a
                href={tvApk.latestUrl}
                download={tvFilename}
                onClick={() => onDownload(tvApk.trackTag, 'tv')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E50914] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#F41B26] min-h-[44px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download TV APK</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => void handleCopyTvLink()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white min-h-[44px] whitespace-nowrap"
            >
              {copiedTvLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy TV Link</span>
                </>
              )}
            </button>

            <a
              href="#releases"
              onClick={() => onSelectEdition('tv')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-3 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white min-h-[44px] whitespace-nowrap"
            >
              <span>TV Releases</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}
