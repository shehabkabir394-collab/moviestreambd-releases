import { useMemo } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  PauseCircle,
} from 'lucide-react';
import { Icon3D } from './Icons3D';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';
import {
  formatMegabytes,
  getDesktopTrackTag,
  getReleaseApkInfo,
  PC_RELEASES_URL,
  type AppEdition,
  type AppRelease,
  type DesktopReleaseInfo,
} from '../data/releases';
import { getApkFilename } from '../lib/download';

interface PlatformDownloadSectionProps {
  lang: PortalLang;
  mobileRelease: AppRelease;
  tvRelease: AppRelease;
  desktopRelease: DesktopReleaseInfo;
  mobileDownloadHref?: string;
  tvDownloadHref?: string;
  downloadsPaused?: boolean;
  onSelectEdition: (edition: AppEdition) => void;
  onDownload: (trackTag: string, edition: AppEdition) => void;
  onDesktopDownload: (trackTag: string) => void;
  onCopyTvLink: () => void;
}

type DetectedPlatform = 'mobile' | 'tv' | 'windows' | 'linux';

export function PlatformDownloadSection({
  lang,
  mobileRelease,
  tvRelease,
  desktopRelease,
  mobileDownloadHref,
  tvDownloadHref,
  downloadsPaused = false,
  onSelectEdition,
  onDownload,
  onDesktopDownload,
  onCopyTvLink,
}: PlatformDownloadSectionProps) {
  const t = PORTAL_I18N[lang];

  const detectedPlatform = useMemo<DetectedPlatform>(() => {
    if (typeof navigator === 'undefined') return 'mobile';
    const ua = navigator.userAgent || '';
    if (
      /Android.*(TV|BRAVIA|AFT|MIBOX|Shield|GoogleTV)|SmartTV|Tizen|Web0S/i.test(
        ua
      )
    ) {
      return 'tv';
    }
    if (/android/i.test(ua)) return 'mobile';
    if (/windows/i.test(ua)) return 'windows';
    if (/linux/i.test(ua) && !/cros/i.test(ua)) return 'linux';
    return 'mobile';
  }, []);

  const mobileApk = getReleaseApkInfo(mobileRelease, 'mobile');
  const tvApk = getReleaseApkInfo(tvRelease, 'tv');
  const mobileSize = formatMegabytes(mobileApk.sizeBytes);
  const tvSize = formatMegabytes(tvApk.sizeBytes);

  const winSetupSize = formatMegabytes(desktopRelease.windowsSetupSizeBytes);
  const winPortableSize = formatMegabytes(
    desktopRelease.windowsPortableSizeBytes
  );
  const linuxDebSize = formatMegabytes(desktopRelease.linuxDebSizeBytes);
  const linuxAppImageSize = formatMegabytes(
    desktopRelease.linuxAppImageSizeBytes
  );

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

  const mobileRec = detectedPlatform === 'mobile';
  const tvRec = detectedPlatform === 'tv';
  const winRec = detectedPlatform === 'windows';
  const linuxRec = detectedPlatform === 'linux';

  const cardClass = (recommended: boolean) =>
    `flex flex-col gap-3.5 rounded-[22px] border p-5 ${
      recommended
        ? 'border-[#ff293b]/35 bg-gradient-to-b from-[#e50914]/[0.09] via-[#121319] to-[#121319]'
        : 'border-white/[0.085] bg-[#121319]'
    }`;

  const primaryBtnClass =
    'inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-[#ffa0a8]/30 bg-[#e50914] px-3.5 py-3 text-[0.86rem] font-bold text-white transition-colors hover:bg-[#ff293b]';
  const secondaryBtnClass =
    'inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-white/[0.16] bg-[#181a22] px-3.5 py-3 text-[0.86rem] font-bold text-white transition-colors hover:bg-[#232632]';
  const subtleBtnClass =
    'inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-white/[0.085] bg-transparent px-3 py-2.5 text-[0.78rem] font-bold text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-white';

  return (
    <section id="download" className="scroll-mt-[72px] pt-2 pb-14">
      <div className="mb-5 flex flex-col gap-2">
        <div className="cn-kicker">{t.devices_eyebrow}</div>
        <h2 className="font-display text-[clamp(1.55rem,4.5vw,2.15rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          {t.devices_title}
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {/* Android Mobile */}
        <article className={cardClass(mobileRec)}>
          {mobileRec ? (
            <span className="inline-flex self-start rounded-full border border-[#22c55e]/35 bg-[#22c55e]/[0.14] px-2.5 py-1 text-[0.69rem] font-extrabold text-[#86efac]">
              {t.recommended}
            </span>
          ) : null}

          <div className="flex items-center gap-3.5">
            <Icon3D name="android" size="lg" />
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
                className={mobileRec ? primaryBtnClass : secondaryBtnClass}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{t.dl_mobile_btn}</span>
              </a>
            )}
          </div>
        </article>

        {/* Android TV */}
        <article className={cardClass(tvRec)}>
          {tvRec ? (
            <span className="inline-flex self-start rounded-full border border-[#22c55e]/35 bg-[#22c55e]/[0.14] px-2.5 py-1 text-[0.69rem] font-extrabold text-[#86efac]">
              {t.recommended}
            </span>
          ) : null}

          <div className="flex items-center gap-3.5">
            <Icon3D name="tv" size="lg" />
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
                className={tvRec ? primaryBtnClass : secondaryBtnClass}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{t.dl_tv_btn}</span>
              </a>
            )}

            <button
              type="button"
              onClick={onCopyTvLink}
              className={subtleBtnClass}
            >
              {t.copy_tv_link}
            </button>
          </div>
        </article>

        {/* Windows PC */}
        <article className={cardClass(winRec)}>
          {winRec ? (
            <span className="inline-flex self-start rounded-full border border-[#22c55e]/35 bg-[#22c55e]/[0.14] px-2.5 py-1 text-[0.69rem] font-extrabold text-[#86efac]">
              {t.recommended}
            </span>
          ) : null}

          <div className="flex items-center gap-3.5">
            <Icon3D name="windows" size="lg" />
            <div>
              <div className="text-[1.06rem] font-extrabold text-white">
                {t.dev_win_t}
              </div>
              <div className="text-[0.78rem] text-zinc-400">{t.dev_win_s}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              {desktopRelease.version} · EXE
            </span>
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              Setup {winSetupSize}
            </span>
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              Portable {winPortableSize}
            </span>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {[t.win_b1, t.win_b2, t.win_b3].map((item) => (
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
              <>
                <a
                  href={desktopRelease.windowsSetupUrl}
                  onClick={() =>
                    onDesktopDownload(
                      getDesktopTrackTag(desktopRelease.version, 'win')
                    )
                  }
                  className={winRec ? primaryBtnClass : secondaryBtnClass}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{t.dl_win_setup_btn}</span>
                </a>
                <a
                  href={desktopRelease.windowsPortableUrl}
                  onClick={() =>
                    onDesktopDownload(
                      getDesktopTrackTag(desktopRelease.version, 'win')
                    )
                  }
                  className={subtleBtnClass}
                >
                  {t.dl_win_portable_btn} · {winPortableSize}
                </a>
              </>
            )}
          </div>
        </article>

        {/* Linux PC */}
        <article className={cardClass(linuxRec)}>
          {linuxRec ? (
            <span className="inline-flex self-start rounded-full border border-[#22c55e]/35 bg-[#22c55e]/[0.14] px-2.5 py-1 text-[0.69rem] font-extrabold text-[#86efac]">
              {t.recommended}
            </span>
          ) : null}

          <div className="flex items-center gap-3.5">
            <Icon3D name="linux" size="lg" />
            <div>
              <div className="text-[1.06rem] font-extrabold text-white">
                {t.dev_linux_t}
              </div>
              <div className="text-[0.78rem] text-zinc-400">
                {t.dev_linux_s}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              {desktopRelease.version} · DEB / AppImage
            </span>
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              .deb {linuxDebSize}
            </span>
            <span className="rounded-[8px] border border-white/[0.085] bg-[#181a22] px-2.5 py-1 font-mono text-[0.72rem] font-bold text-zinc-200 tabular-nums">
              AppImage {linuxAppImageSize}
            </span>
          </div>

          <ul className="flex flex-1 flex-col gap-2">
            {[t.linux_b1, t.linux_b2, t.linux_b3].map((item) => (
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
              <>
                <a
                  href={desktopRelease.linuxDebUrl}
                  onClick={() =>
                    onDesktopDownload(
                      getDesktopTrackTag(desktopRelease.version, 'linux')
                    )
                  }
                  className={linuxRec ? primaryBtnClass : secondaryBtnClass}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{t.dl_linux_deb_btn}</span>
                </a>
                <a
                  href={desktopRelease.linuxAppImageUrl}
                  onClick={() =>
                    onDesktopDownload(
                      getDesktopTrackTag(desktopRelease.version, 'linux')
                    )
                  }
                  className={subtleBtnClass}
                >
                  {t.dl_linux_appimage_btn} · {linuxAppImageSize}
                </a>
              </>
            )}
          </div>
        </article>
      </div>

      {/* Release Archive & Verification Strip */}
      <article className="mt-3.5 flex flex-col gap-4 rounded-[22px] border border-white/[0.085] bg-[#121319] p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3.5">
          <Icon3D name="archive" size="lg" />
          <div>
            <div className="text-[1.02rem] font-extrabold text-white">
              {t.dev_archive_t}
            </div>
            <div className="mt-0.5 text-[0.8rem] text-zinc-400">
              {t.dev_archive_s} · {t.arc_b1} · {t.arc_b3}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href="#releases"
            className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-white/[0.16] bg-[#181a22] px-4 py-2.5 text-[0.82rem] font-bold text-white transition-colors hover:bg-[#232632]"
          >
            <span>{t.dl_archive_btn}</span>
          </a>
          <a
            href={desktopRelease.htmlUrl || PC_RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-white/[0.085] bg-transparent px-4 py-2.5 text-[0.82rem] font-bold text-zinc-300 transition-colors hover:bg-white/[0.04] hover:text-white"
          >
            <span>PC Releases</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </article>
    </section>
  );
}
