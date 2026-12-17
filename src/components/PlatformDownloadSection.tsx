import { useMemo } from 'react';
import {
  Archive,
  Check,
  PauseCircle,
  Smartphone,
  Tv,
} from 'lucide-react';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';
import {
  formatMegabytes,
  getReleaseApkInfo,
  type AppEdition,
  type AppRelease,
} from '../data/releases';
import { getApkFilename } from '../lib/download';

interface PlatformDownloadSectionProps {
  lang: PortalLang;
  mobileRelease: AppRelease;
  tvRelease: AppRelease;
  mobileDownloadHref?: string;
  tvDownloadHref?: string;
  downloadsPaused?: boolean;
  onSelectEdition: (edition: AppEdition) => void;
  onDownload: (trackTag: string, edition: AppEdition) => void;
  onCopyTvLink: () => void;
}

export function PlatformDownloadSection({
  lang,
  mobileRelease,
  tvRelease,
  mobileDownloadHref,
  tvDownloadHref,
  downloadsPaused = false,
  onSelectEdition,
  onDownload,
  onCopyTvLink,
}: PlatformDownloadSectionProps) {
  const t = PORTAL_I18N[lang];

  const isTvDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Android.*(TV|BRAVIA|AFT|MIBOX|Shield|GoogleTV)|SmartTV|Tizen|Web0S/i.test(
      navigator.userAgent || ''
    );
  }, []);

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
  const resolvedMobileHref = mobileDownloadHref || mobileApk.latestUrl;
  const resolvedTvHref = tvDownloadHref || tvApk.latestUrl;
  const isDynamicMobile = resolvedMobileHref.includes('/api/download/latest');
  const isDynamicTv = resolvedTvHref.includes('/api/download/latest');

  const mobileRec = !isTvDevice;
  const tvRec = isTvDevice;

  return (
    <section id="download" className="scroll-mt-[72px] pt-2 pb-14">
      <div className="mb-5 flex flex-col gap-2">
        <div className="cn-kicker">{t.devices_eyebrow}</div>
        <h2 className="font-display text-[clamp(1.55rem,4.5vw,2.15rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          {t.devices_title}
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {/* Android Mobile */}
        <article
          className={`flex flex-col gap-3.5 rounded-[22px] border p-5 ${
            mobileRec
              ? 'border-[#ff293b]/35 bg-gradient-to-b from-[#e50914]/[0.09] via-[#121319] to-[#121319]'
              : 'border-white/[0.085] bg-[#121319]'
          }`}
        >
          {mobileRec ? (
            <span className="inline-flex self-start rounded-full border border-[#22c55e]/35 bg-[#22c55e]/[0.14] px-2.5 py-1 text-[0.69rem] font-extrabold text-[#86efac]">
              {t.recommended}
            </span>
          ) : null}

          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] border border-[#ff293b]/35 bg-[#e50914]/[0.14] text-[#ff6b78]">
              <Smartphone className="h-[22px] w-[22px]" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[1.06rem] font-extrabold text-white">
                {t.dev_mobile_t}
              </div>
              <div className="text-[0.78rem] text-zinc-400">
                {t.dev_mobile_s}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              {mobileRelease.tag} · APK
            </span>
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              {mobileSize}
            </span>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {[t.mob_b1, t.mob_b2, t.mob_b3].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-[0.83rem] text-zinc-400"
              >
                <Check
                  className="mt-0.5 h-[15px] w-[15px] shrink-0 text-[#22c55e]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-1 flex flex-col gap-2">
            {downloadsPaused ? (
              <span className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-[0.86rem] font-bold text-amber-200">
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t.downloads_paused}</span>
              </span>
            ) : (
              <a
                href={resolvedMobileHref}
                download={isDynamicMobile ? undefined : mobileFilename}
                onClick={() => {
                  onSelectEdition('mobile');
                  onDownload(mobileApk.trackTag, 'mobile');
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-[#ffa0a8]/30 bg-[#e50914] px-3.5 py-3 text-[0.86rem] font-bold text-white transition-colors hover:bg-[#ff293b]"
              >
                {t.dl_mobile_btn}
              </a>
            )}
          </div>
        </article>

        {/* Android TV */}
        <article
          className={`flex flex-col gap-3.5 rounded-[22px] border p-5 ${
            tvRec
              ? 'border-[#ff293b]/35 bg-gradient-to-b from-[#e50914]/[0.09] via-[#121319] to-[#121319]'
              : 'border-white/[0.085] bg-[#121319]'
          }`}
        >
          {tvRec ? (
            <span className="inline-flex self-start rounded-full border border-[#22c55e]/35 bg-[#22c55e]/[0.14] px-2.5 py-1 text-[0.69rem] font-extrabold text-[#86efac]">
              {t.recommended}
            </span>
          ) : null}

          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] border border-[#38bdf8]/30 bg-[#38bdf8]/[0.12] text-[#38bdf8]">
              <Tv className="h-[22px] w-[22px]" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[1.06rem] font-extrabold text-white">
                {t.dev_tv_t}
              </div>
              <div className="text-[0.78rem] text-zinc-400">{t.dev_tv_s}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              {tvRelease.tag} · TV
            </span>
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              {tvSize}
            </span>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {[t.tv_b1, t.tv_b2, t.tv_b3].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-[0.83rem] text-zinc-400"
              >
                <Check
                  className="mt-0.5 h-[15px] w-[15px] shrink-0 text-[#22c55e]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-1 flex flex-col gap-2">
            {downloadsPaused ? (
              <span className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-[0.86rem] font-bold text-amber-200">
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t.downloads_paused}</span>
              </span>
            ) : (
              <a
                href={resolvedTvHref}
                download={isDynamicTv ? undefined : tvFilename}
                onClick={() => {
                  onSelectEdition('tv');
                  onDownload(tvApk.trackTag, 'tv');
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-white/[0.16] bg-[#181a22] px-3.5 py-3 text-[0.86rem] font-bold text-white transition-colors hover:bg-[#232632]"
              >
                {t.dl_tv_btn}
              </a>
            )}

            <button
              type="button"
              onClick={onCopyTvLink}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-white/[0.085] bg-transparent px-3 py-2.5 text-[0.78rem] font-bold text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              {t.copy_tv_link}
            </button>
          </div>
        </article>

        {/* Release Verification & Archive */}
        <article className="flex flex-col gap-3.5 rounded-[22px] border border-white/[0.085] bg-[#121319] p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] border border-[#818cf8]/30 bg-[#818cf8]/[0.14] text-[#818cf8]">
              <Archive className="h-[22px] w-[22px]" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[1.06rem] font-extrabold text-white">
                {t.dev_archive_t}
              </div>
              <div className="text-[0.78rem] text-zinc-400">
                {t.dev_archive_s}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 text-[0.72rem] font-bold text-zinc-200">
              SHA-256 Verified
            </span>
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 text-[0.72rem] font-bold text-zinc-200">
              GitHub Sync
            </span>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {[t.arc_b1, t.arc_b2, t.arc_b3].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-[0.83rem] text-zinc-400"
              >
                <Check
                  className="mt-0.5 h-[15px] w-[15px] shrink-0 text-[#22c55e]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-1 flex flex-col gap-2">
            <a
              href="#releases"
              className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-white/[0.16] bg-[#181a22] px-3.5 py-3 text-[0.86rem] font-bold text-white transition-colors hover:bg-[#232632]"
            >
              {t.dl_archive_btn}
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}
