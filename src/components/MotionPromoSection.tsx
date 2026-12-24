import { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import promoBannerImg from '../assets/images/moviestream_promo_banner_1797530299802.jpg';
import promoReelsImg from '../assets/images/moviestream_reels_poster_1797530300984.jpg';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';
import { PREVIEW_SLIDES } from '../data/releases';
import {
  MovieStreamLogoMark,
  MovieStreamSplashBadge,
} from './MovieStreamLogo';

interface MotionPromoSectionProps {
  lang: PortalLang;
  downloadHref: string;
}

const SCENE_DURATION_MS = 4500;
const SCENE_COUNT = 4;

export function MotionPromoSection({
  lang,
  downloadHref,
}: MotionPromoSectionProps) {
  const t = PORTAL_I18N[lang];
  const shellRef = useRef<HTMLDivElement>(null);

  const [sceneIdx, setSceneIdx] = useState(0);
  const [animNonce, setAnimNonce] = useState(0);
  const [inView, setInView] = useState(true);

  const selectScene = useCallback((nextIdx: number) => {
    setSceneIdx(((nextIdx % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT);
    setAnimNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!inView) return;
    const id = window.setTimeout(() => {
      selectScene(sceneIdx + 1);
    }, SCENE_DURATION_MS);
    return () => window.clearTimeout(id);
  }, [inView, sceneIdx, selectScene]);

  useEffect(() => {
    const node = shellRef.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="trailer" className="scroll-mt-[72px] pt-2 pb-14">
      <div className="mb-5 flex flex-col gap-2">
        <div className="cn-kicker">{t.trailer_eyebrow}</div>
        <h2 className="font-display text-[clamp(1.55rem,4.5vw,2.15rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
          {t.trailer_title}
        </h2>
        <p className="max-w-[580px] text-[0.9rem] text-zinc-400">
          {t.trailer_sub}
        </p>
      </div>

      <div
        ref={shellRef}
        className="overflow-hidden rounded-[24px] border border-white/[0.16] bg-[#0a0b10] shadow-[0_22px_44px_-22px_rgba(0,0,0,0.9)]"
      >
        <div
          className={`motion-stage relative w-full overflow-hidden bg-[#050508] min-h-[510px] sm:min-h-[380px] sm:aspect-video ${
            !inView ? 'is-paused' : ''
          }`}
          aria-live="polite"
        >
          {/* Top 4-Segment Progress Bars */}
          <div
            className="absolute top-3 left-3.5 right-3.5 z-10 grid grid-cols-4 gap-1.5"
            role="tablist"
            aria-label="Promo scenes"
          >
            {[0, 1, 2, 3].map((idx) => {
              const stateClass =
                idx < sceneIdx ? 'done' : idx === sceneIdx ? 'active' : '';
              return (
                <button
                  key={`${idx}-${idx === sceneIdx ? animNonce : 'idle'}`}
                  type="button"
                  onClick={() => selectScene(idx)}
                  aria-label={`Scene ${idx + 1}`}
                  className={`motion-bar h-1 overflow-hidden rounded-full bg-white/20 cursor-pointer ${stateClass}`}
                >
                  <span className="motion-bar-fill" />
                </button>
              );
            })}
          </div>

          {/* Scene 1: Brand Hero Reveal */}
          <div
            key={`s0-${sceneIdx === 0 ? animNonce : 0}`}
            className={`motion-scene absolute inset-0 flex items-center justify-center px-5 pt-11 pb-14 transition-opacity duration-500 ${
              sceneIdx === 0 ? 'active opacity-100 z-[2]' : 'opacity-0 pointer-events-none'
            }`}
          >
            <img
              src={promoBannerImg}
              alt="MovieStream BD Cinema Banner"
              referrerPolicy="no-referrer"
              className="motion-bg-img absolute inset-0 h-full w-full object-cover opacity-75"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[1] bg-gradient-to-b from-[#06060a]/75 via-[#06060a]/30 to-[#06060a]/95"
            />
            <div
              aria-hidden="true"
              className="motion-sweep pointer-events-none absolute -inset-y-[20%] -inset-x-[40%] z-[1] bg-gradient-to-r from-transparent via-[#ff4152]/20 to-transparent -translate-x-[65%]"
            />
            <div className="relative z-[3] w-full max-w-[860px] text-center">
              <div className="motion-badge mb-3 flex justify-center opacity-0">
                <div className="inline-flex items-center gap-2.5 rounded-[14px] border border-white/[0.14] bg-[#0d0e14]/85 px-3.5 py-2 shadow-[0_12px_28px_rgba(0,0,0,0.65)]">
                  <MovieStreamLogoMark size={30} className="shrink-0" />
                  <span className="font-display text-[0.95rem] font-extrabold tracking-[-0.02em] text-white">
                    MovieStream<span className="text-[#ff293b]">BD</span>
                  </span>
                </div>
              </div>
              <div className="motion-badge mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#ff505f]/45 bg-[#e50914]/20 px-3 py-1 text-[0.7rem] font-extrabold tracking-[0.08em] uppercase text-[#ffd5d9] opacity-0">
                {t.m1_badge}
              </div>
              <h3 className="motion-heading mb-2 text-[clamp(1.4rem,3.8vw,2.35rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-white opacity-0">
                {t.m1_title_pre}{' '}
                <span className="text-[#ff293b]">{t.m1_title_acc}</span>
              </h3>
              <p className="motion-copy mx-auto mb-3.5 max-w-[460px] text-[clamp(0.84rem,1.9vw,0.96rem)] text-zinc-300 opacity-0">
                {t.m1_copy}
              </p>
              <div className="motion-chips flex flex-wrap justify-center gap-2 opacity-0">
                <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                  1080p · 4K
                </span>
                <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                  Chorki &amp; Hoichoi
                </span>
                <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                  {t.stat_free_val}
                </span>
              </div>
            </div>
          </div>

          {/* Scene 2: Library & Live Sports */}
          <div
            key={`s1-${sceneIdx === 1 ? animNonce : 0}`}
            className={`motion-scene absolute inset-0 flex items-center justify-center px-5 pt-11 pb-12 transition-opacity duration-500 ${
              sceneIdx === 1 ? 'active opacity-100 z-[2]' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[1] bg-[radial-gradient(ellipse_75%_65%_at_50%_45%,rgba(229,9,20,0.22),rgba(7,8,13,0.96)_72%)] bg-[#07080d]"
            />
            <div
              aria-hidden="true"
              className="motion-sweep pointer-events-none absolute -inset-y-[20%] -inset-x-[40%] z-[1] bg-gradient-to-r from-transparent via-[#ff4152]/20 to-transparent -translate-x-[65%]"
            />
            <div className="relative z-[3] grid w-full max-w-[860px] grid-cols-1 items-center gap-5 text-center sm:grid-cols-[1.05fr_0.95fr] sm:text-left">
              <div>
                <div className="motion-badge mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#ff505f]/45 bg-[#e50914]/20 px-3 py-1 text-[0.7rem] font-extrabold tracking-[0.08em] uppercase text-[#ffd5d9] opacity-0">
                  {t.m2_badge}
                </div>
                <h3 className="motion-heading mb-2 text-[clamp(1.38rem,3.6vw,2.25rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-white opacity-0">
                  {t.m2_title_pre}{' '}
                  <span className="text-[#ff293b]">{t.m2_title_acc}</span>
                </h3>
                <p className="motion-copy mb-3.5 max-w-[430px] text-[clamp(0.82rem,1.8vw,0.95rem)] text-zinc-300 opacity-0 mx-auto sm:mx-0">
                  {t.m2_copy}
                </p>
                <div className="motion-chips flex flex-wrap justify-center gap-2 opacity-0 sm:justify-start">
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    Bangla Natok
                  </span>
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    K-Drama &amp; Anime
                  </span>
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    Live Sports
                  </span>
                </div>
              </div>

              <div aria-hidden="true" className="flex items-center justify-center gap-3">
                <div className="motion-phone--a w-[clamp(88px,22vw,148px)] aspect-[540/1158] rounded-[18px] border border-white/[0.16] bg-gradient-to-br from-[#323544] to-[#14151c] p-1 opacity-0">
                  <img
                    src={PREVIEW_SLIDES[0]?.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-[14px] object-cover object-top"
                  />
                </div>
                <div className="motion-phone--b w-[clamp(88px,22vw,148px)] aspect-[540/1158] rounded-[18px] border border-white/[0.16] bg-gradient-to-br from-[#323544] to-[#14151c] p-1 opacity-0">
                  <img
                    src={PREVIEW_SLIDES[1]?.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-[14px] object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Scene 3: Offline Vault & JSON Backup */}
          <div
            key={`s2-${sceneIdx === 2 ? animNonce : 0}`}
            className={`motion-scene absolute inset-0 flex items-center justify-center px-5 pt-11 pb-12 transition-opacity duration-500 ${
              sceneIdx === 2 ? 'active opacity-100 z-[2]' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[1] bg-[radial-gradient(ellipse_75%_65%_at_50%_45%,rgba(229,9,20,0.22),rgba(7,8,13,0.96)_72%)] bg-[#07080d]"
            />
            <div
              aria-hidden="true"
              className="motion-sweep pointer-events-none absolute -inset-y-[20%] -inset-x-[40%] z-[1] bg-gradient-to-r from-transparent via-[#ff4152]/20 to-transparent -translate-x-[65%]"
            />
            <div className="relative z-[3] grid w-full max-w-[860px] grid-cols-1 items-center gap-5 text-center sm:grid-cols-[1.05fr_0.95fr] sm:text-left">
              <div>
                <div className="motion-badge mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#ff505f]/45 bg-[#e50914]/20 px-3 py-1 text-[0.7rem] font-extrabold tracking-[0.08em] uppercase text-[#ffd5d9] opacity-0">
                  {t.m3_badge}
                </div>
                <h3 className="motion-heading mb-2 text-[clamp(1.38rem,3.6vw,2.25rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-white opacity-0">
                  {t.m3_title_pre}{' '}
                  <span className="text-[#ff293b]">{t.m3_title_acc}</span>
                </h3>
                <p className="motion-copy mb-3.5 max-w-[430px] text-[clamp(0.82rem,1.8vw,0.95rem)] text-zinc-300 opacity-0 mx-auto sm:mx-0">
                  {t.m3_copy}
                </p>
                <div className="motion-chips flex flex-wrap justify-center gap-2 opacity-0 sm:justify-start">
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    A–Z Catalog
                  </span>
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    Offline Vault
                  </span>
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    JSON Backup
                  </span>
                </div>
              </div>

              <div aria-hidden="true" className="flex items-center justify-center gap-3">
                <div className="motion-phone--a w-[clamp(88px,22vw,148px)] aspect-[540/1158] rounded-[18px] border border-white/[0.16] bg-gradient-to-br from-[#323544] to-[#14151c] p-1 opacity-0">
                  <img
                    src={PREVIEW_SLIDES[2]?.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-[14px] object-cover object-top"
                  />
                </div>
                <div className="motion-phone--b w-[clamp(88px,22vw,148px)] aspect-[540/1158] rounded-[18px] border border-white/[0.16] bg-gradient-to-br from-[#323544] to-[#14151c] p-1 opacity-0">
                  <img
                    src={PREVIEW_SLIDES[4]?.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-[14px] object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Scene 4: Multi-Platform CTA */}
          <div
            key={`s3-${sceneIdx === 3 ? animNonce : 0}`}
            className={`motion-scene absolute inset-0 flex items-center justify-center px-5 pt-11 pb-12 transition-opacity duration-500 ${
              sceneIdx === 3 ? 'active opacity-100 z-[2]' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[1] bg-[radial-gradient(ellipse_75%_65%_at_50%_45%,rgba(229,9,20,0.22),rgba(7,8,13,0.96)_72%)] bg-[#07080d]"
            />
            <div
              aria-hidden="true"
              className="motion-sweep pointer-events-none absolute -inset-y-[20%] -inset-x-[40%] z-[1] bg-gradient-to-r from-transparent via-[#ff4152]/20 to-transparent -translate-x-[65%]"
            />
            <div className="relative z-[3] grid w-full max-w-[860px] grid-cols-1 items-center gap-5 text-center sm:grid-cols-[1.05fr_0.95fr] sm:text-left">
              <div>
                <div className="motion-badge mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#ff505f]/45 bg-[#e50914]/20 px-3 py-1 text-[0.7rem] font-extrabold tracking-[0.08em] uppercase text-[#ffd5d9] opacity-0">
                  {t.m4_badge}
                </div>
                <h3 className="motion-heading mb-2 text-[clamp(1.38rem,3.6vw,2.25rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-white opacity-0">
                  {t.m4_title_pre}{' '}
                  <span className="text-[#ff293b]">{t.m4_title_acc}</span>
                </h3>
                <p className="motion-copy mb-3.5 max-w-[430px] text-[clamp(0.82rem,1.8vw,0.95rem)] text-zinc-300 opacity-0 mx-auto sm:mx-0">
                  {t.m4_copy}
                </p>
                <div className="motion-chips flex flex-wrap justify-center gap-2 opacity-0 sm:justify-start">
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    Android Mobile
                  </span>
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    Android TV
                  </span>
                  <span className="rounded-[9px] border border-white/[0.16] bg-[#14161e]/90 px-2.5 py-1 text-[0.71rem] font-bold text-zinc-100">
                    Family Safe
                  </span>
                </div>
                <a
                  href={downloadHref}
                  className="motion-cta mt-3.5 inline-flex items-center gap-2 rounded-[12px] border border-[#ffaab2]/35 bg-gradient-to-br from-[#ff293b] to-[#e50914] px-4 py-2.5 text-[0.86rem] font-extrabold text-white opacity-0"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{t.m4_cta}</span>
                </a>
              </div>

              <div
                aria-hidden="true"
                className="motion-poster-card relative mx-auto w-[clamp(130px,32vw,182px)] aspect-[9/16] overflow-hidden rounded-[20px] border border-[#ff4152]/45 bg-[#090a10] shadow-[0_22px_44px_-12px_rgba(229,9,20,0.52)] opacity-0"
              >
                <img
                  src={promoReelsImg}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(12,13,22,0.55),rgba(6,6,10,0.92)_80%)]" />
                <div className="relative z-[2] flex h-full flex-col items-center justify-between px-3 py-4">
                  <span className="rounded-full border border-[#ff293b]/40 bg-[#e50914]/20 px-2.5 py-0.5 text-[0.58rem] font-extrabold tracking-[0.12em] uppercase text-[#ffd5d9]">
                    Official App
                  </span>

                  <MovieStreamSplashBadge compact />

                  <div className="flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-[#12131c]/90 px-2.5 py-1 text-[0.6rem] font-bold text-zinc-200">
                    <MovieStreamLogoMark size={14} className="shrink-0" />
                    <span>Android &amp; TV</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
