import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Pause, Play } from 'lucide-react';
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

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1
) {
  if (!img || !img.naturalWidth) return;
  const sc = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
  const dw = img.naturalWidth * sc;
  const dh = img.naturalHeight * sc;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawPhoneCard(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  pw: number,
  ph: number,
  tiltDeg: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(cx, cy);
  ctx.rotate((tiltDeg * Math.PI) / 180);
  const x = -pw / 2;
  const y = -ph / 2;
  const r = Math.round(pw * 0.12);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 16;
  drawRoundRect(ctx, x - 6, y - 6, pw + 12, ph + 12, r + 4);
  ctx.fillStyle = '#20222e';
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  drawRoundRect(ctx, x, y, pw, ph, r);
  ctx.clip();
  drawCoverImage(ctx, img, x, y, pw, ph, 1.01);
  ctx.restore();
  ctx.restore();
}

function drawMovieStreamLogoOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const half = size / 2;
  const x = cx - half;
  const y = cy - half;
  const r = size * 0.25;

  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  grad.addColorStop(0, '#FF3647');
  grad.addColorStop(0.55, '#E50914');
  grad.addColorStop(1, '#9E050E');

  ctx.shadowColor = 'rgba(229, 9, 20, 0.55)';
  ctx.shadowBlur = size * 0.35;
  drawRoundRect(ctx, x, y, size, size, r);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 168, 176, 0.36)';
  ctx.lineWidth = Math.max(1.5, size * 0.03);
  ctx.stroke();

  // Centered play triangle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.11, cy - size * 0.18);
  ctx.lineTo(cx + size * 0.2, cy);
  ctx.lineTo(cx - size * 0.11, cy + size * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function MotionPromoSection({
  lang,
  downloadHref,
}: MotionPromoSectionProps) {
  const t = PORTAL_I18N[lang];
  const shellRef = useRef<HTMLDivElement>(null);

  const [sceneIdx, setSceneIdx] = useState(0);
  const [animNonce, setAnimNonce] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [isTheaterOpen, setIsTheaterOpen] = useState(false);
  const [isVerticalTheater, setIsVerticalTheater] = useState(true);

  const [vidModalOpen, setVidModalOpen] = useState(false);
  const [vidMode, setVidMode] = useState<'reels' | 'wide'>('reels');
  const [vidProgress, setVidProgress] = useState(0);
  const [vidStatus, setVidStatus] = useState('');
  const [vidSaveUrl, setVidSaveUrl] = useState<string | null>(null);
  const [vidSaveExt, setVidSaveExt] = useState('mp4');

  const vidCanvasRef = useRef<HTMLCanvasElement>(null);
  const vidPlaybackRef = useRef<HTMLVideoElement>(null);
  const vidRafRef = useRef<number>(0);
  const vidRecorderRef = useRef<MediaRecorder | null>(null);
  const vidAudioCtxRef = useRef<AudioContext | null>(null);
  const vidCancelledRef = useRef(false);

  const selectScene = useCallback((nextIdx: number) => {
    setSceneIdx(((nextIdx % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT);
    setAnimNonce((n) => n + 1);
  }, []);

  const isPlaying = !userPaused && (inView || isTheaterOpen) && !vidModalOpen;

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setTimeout(() => {
      selectScene(sceneIdx + 1);
    }, SCENE_DURATION_MS);
    return () => window.clearTimeout(id);
  }, [isPlaying, sceneIdx, selectScene]);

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

  useEffect(() => {
    if (!isTheaterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTheaterOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isTheaterOpen]);

  const cleanupVideoExport = useCallback(() => {
    vidCancelledRef.current = true;
    if (vidRafRef.current) cancelAnimationFrame(vidRafRef.current);
    if (vidRecorderRef.current && vidRecorderRef.current.state === 'recording') {
      try {
        vidRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    if (vidAudioCtxRef.current) {
      try {
        void vidAudioCtxRef.current.close();
      } catch {
        // Ignore close errors
      }
      vidAudioCtxRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupVideoExport();
      if (vidSaveUrl) URL.revokeObjectURL(vidSaveUrl);
    };
  }, [cleanupVideoExport, vidSaveUrl]);

  const startVideoExport = useCallback(
    async (mode: 'reels' | 'wide') => {
      cleanupVideoExport();
      vidCancelledRef.current = false;
      setVidMode(mode);
      setVidModalOpen(true);
      setVidProgress(0);
      setVidStatus(t.vid_rendering);
      if (vidSaveUrl) {
        URL.revokeObjectURL(vidSaveUrl);
        setVidSaveUrl(null);
      }

      const canvas = vidCanvasRef.current;
      if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
        setVidStatus(t.vid_unsupported);
        return;
      }

      const W = mode === 'reels' ? 720 : 1280;
      const H = mode === 'reels' ? 1280 : 720;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setVidStatus(t.vid_unsupported);
        return;
      }

      const [bannerIm, reelsIm, p0, p1, p2, p4] = await Promise.all([
        loadCanvasImage(promoBannerImg),
        loadCanvasImage(promoReelsImg),
        loadCanvasImage(PREVIEW_SLIDES[0]?.image || ''),
        loadCanvasImage(PREVIEW_SLIDES[1]?.image || ''),
        loadCanvasImage(PREVIEW_SLIDES[2]?.image || ''),
        loadCanvasImage(PREVIEW_SLIDES[4]?.image || ''),
      ]);

      if (vidCancelledRef.current) return;

      const mimeCandidates = [
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const supportedMime =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const ext = supportedMime.includes('mp4') ? 'mp4' : 'webm';
      setVidSaveExt(ext);

      const stream = canvas.captureStream(30);
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ac = new AudioCtx();
          vidAudioCtxRef.current = ac;
          const dest = ac.createMediaStreamDestination();
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(62, ac.currentTime);
          gain.gain.setValueAtTime(0.04, ac.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 10);
          osc.connect(gain);
          gain.connect(dest);
          osc.start();
          osc.stop(ac.currentTime + 10);
          dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
        }
      } catch {
        // Proceed with video-only stream if Web Audio is blocked
      }

      const chunks: Blob[] = [];
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime, videoBitsPerSecond: 3_500_000 })
        : new MediaRecorder(stream);
      vidRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        if (vidCancelledRef.current) return;
        const blob = new Blob(chunks, { type: supportedMime || `video/${ext}` });
        const url = URL.createObjectURL(blob);
        setVidSaveUrl(url);
        setVidStatus(t.vid_ready);
        setVidProgress(100);
        if (vidPlaybackRef.current) {
          vidPlaybackRef.current.src = url;
        }
      };

      const TOTAL_MS = 10000;
      const SCENE_MS = 2500;
      const startAt = performance.now();
      recorder.start(250);

      const renderFrame = (now: number) => {
        if (vidCancelledRef.current) return;
        const elapsed = now - startAt;
        const pct = Math.min(100, Math.round((elapsed / TOTAL_MS) * 100));
        setVidProgress(pct);

        const sIdx = Math.min(3, Math.floor(elapsed / SCENE_MS));
        const localT = Math.min(1, (elapsed % SCENE_MS) / SCENE_MS);

        ctx.fillStyle = '#060608';
        ctx.fillRect(0, 0, W, H);

        if (sIdx === 0) {
          drawCoverImage(ctx, bannerIm, 0, 0, W, H, 1 + localT * 0.08);
          ctx.fillStyle = 'rgba(6, 6, 8, 0.58)';
          ctx.fillRect(0, 0, W, H);
        } else {
          const grad = ctx.createRadialGradient(
            W * 0.5,
            H * 0.45,
            40,
            W * 0.5,
            H * 0.45,
            Math.max(W, H) * 0.7
          );
          grad.addColorStop(0, 'rgba(229, 9, 20, 0.25)');
          grad.addColorStop(1, '#060608');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, W, H);
        }

        const ease = 1 - Math.pow(1 - Math.min(1, localT * 2.2), 3);

        if (sIdx === 1) {
          const ph = mode === 'reels' ? H * 0.36 : H * 0.58;
          const pw = ph * (540 / 1158);
          const cy = mode === 'reels' ? H * 0.65 : H * 0.52;
          const cx = mode === 'reels' ? W * 0.5 : W * 0.72;
          drawPhoneCard(ctx, p0, cx - pw * 0.48, cy + (1 - ease) * 40, pw, ph, -5, ease);
          drawPhoneCard(ctx, p1, cx + pw * 0.48, cy + 16 + (1 - ease) * 50, pw, ph, 5, ease);
        } else if (sIdx === 2) {
          const ph = mode === 'reels' ? H * 0.36 : H * 0.58;
          const pw = ph * (540 / 1158);
          const cy = mode === 'reels' ? H * 0.65 : H * 0.52;
          const cx = mode === 'reels' ? W * 0.5 : W * 0.72;
          drawPhoneCard(ctx, p2, cx - pw * 0.48, cy + (1 - ease) * 40, pw, ph, -5, ease);
          drawPhoneCard(ctx, p4, cx + pw * 0.48, cy + 16 + (1 - ease) * 50, pw, ph, 5, ease);
        } else if (sIdx === 3) {
          const ph = mode === 'reels' ? H * 0.34 : H * 0.56;
          const pw = ph * (9 / 16);
          const cy = mode === 'reels' ? H * 0.66 : H * 0.5;
          const cx = mode === 'reels' ? W * 0.5 : W * 0.75;
          drawPhoneCard(ctx, reelsIm, cx, cy + (1 - ease) * 30, pw, ph, 0, ease);

          // Draw MovieStream BD logo lockup inside Scene 4 card
          const cardCy = cy + (1 - ease) * 30;
          drawMovieStreamLogoOnCanvas(ctx, cx, cardCy - ph * 0.08, pw * 0.38, ease);
          ctx.save();
          ctx.globalAlpha = ease;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${Math.round(pw * 0.11)}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillText('MovieStreamBD', cx, cardCy + ph * 0.16);
          ctx.fillStyle = '#fca5a5';
          ctx.font = `700 ${Math.round(pw * 0.055)}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillText('WATCH · STREAM · ENJOY', cx, cardCy + ph * 0.25);
          ctx.restore();
        }

        // Scene 1 brand logo mark above badge
        if (sIdx === 0) {
          drawMovieStreamLogoOnCanvas(
            ctx,
            W * 0.5,
            H * (mode === 'reels' ? 0.31 : 0.27),
            mode === 'reels' ? 92 : 84,
            ease
          );
        }

        // Typography overlay
        ctx.save();
        ctx.globalAlpha = ease;
        const tx = mode === 'reels' || sIdx === 0 ? W * 0.5 : W * 0.08;
        const ty =
          sIdx === 0
            ? H * (mode === 'reels' ? 0.46 : 0.47)
            : mode === 'reels'
              ? H * 0.19
              : H * 0.38;
        ctx.textAlign = mode === 'reels' || sIdx === 0 ? 'center' : 'left';
        ctx.fillStyle = '#ff6b78';
        ctx.font = `800 ${mode === 'reels' ? 24 : 20}px "Plus Jakarta Sans", sans-serif`;
        const badges = [
          'MOVIESTREAM BD · OFFICIAL',
          'MASSIVE 1080P LIBRARY',
          'OFFLINE VAULT & BACKUP',
          'ANDROID MOBILE & TV',
        ];
        ctx.fillText(badges[sIdx], tx, ty);

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${mode === 'reels' ? 52 : 50}px "Plus Jakarta Sans", sans-serif`;
        const titles = [
          'Endless HD Cinema.',
          'Natok, K-Drama & Sports',
          'Offline Saves & JSON',
          'Download Free Today',
        ];
        ctx.fillText(titles[sIdx], tx, ty + (mode === 'reels' ? 62 : 58));

        ctx.fillStyle = '#d4d4d8';
        ctx.font = `600 ${mode === 'reels' ? 25 : 22}px "Plus Jakarta Sans", sans-serif`;
        const subs = [
          'Chorki · Hoichoi · Bongo · Live Sports',
          'Last 24h Drops & Trending Top 10',
          'Save titles & restore anytime',
          'No ads · No subscription · Android 7+',
        ];
        ctx.fillText(subs[sIdx], tx, ty + (mode === 'reels' ? 110 : 104));
        ctx.restore();

        if (elapsed < TOTAL_MS) {
          vidRafRef.current = requestAnimationFrame(renderFrame);
        } else {
          if (recorder.state === 'recording') recorder.stop();
        }
      };

      vidRafRef.current = requestAnimationFrame(renderFrame);
    },
    [cleanupVideoExport, t.vid_ready, t.vid_rendering, t.vid_unsupported, vidSaveUrl]
  );

  const stageContent = (inTheater: boolean) => (
    <div
      className={`motion-stage relative w-full overflow-hidden bg-[#050508] ${
        !isPlaying ? 'is-paused' : ''
      } ${
        inTheater && isVerticalTheater
          ? 'aspect-[9/16] max-h-[78vh] w-[min(370px,92vw)] rounded-[20px] border border-white/[0.14]'
          : 'min-h-[510px] sm:min-h-[380px] sm:aspect-video'
      } ${inTheater && !isVerticalTheater ? 'rounded-[20px] border border-white/[0.14]' : ''}`}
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
        <div
          className={`relative z-[3] grid w-full max-w-[860px] items-center gap-5 ${
            inTheater && isVerticalTheater
              ? 'grid-cols-1 text-center'
              : 'grid-cols-1 sm:grid-cols-[1.05fr_0.95fr] text-center sm:text-left'
          }`}
        >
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
            <div
              className={`motion-chips flex flex-wrap gap-2 opacity-0 ${
                inTheater && isVerticalTheater
                  ? 'justify-center'
                  : 'justify-center sm:justify-start'
              }`}
            >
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
        <div
          className={`relative z-[3] grid w-full max-w-[860px] items-center gap-5 ${
            inTheater && isVerticalTheater
              ? 'grid-cols-1 text-center'
              : 'grid-cols-1 sm:grid-cols-[1.05fr_0.95fr] text-center sm:text-left'
          }`}
        >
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
            <div
              className={`motion-chips flex flex-wrap gap-2 opacity-0 ${
                inTheater && isVerticalTheater
                  ? 'justify-center'
                  : 'justify-center sm:justify-start'
              }`}
            >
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

      {/* Scene 4: Mobile & Android TV CTA */}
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
        <div
          className={`relative z-[3] grid w-full max-w-[860px] items-center gap-5 ${
            inTheater && isVerticalTheater
              ? 'grid-cols-1 text-center'
              : 'grid-cols-1 sm:grid-cols-[1.05fr_0.95fr] text-center sm:text-left'
          }`}
        >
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
            <div
              className={`motion-chips flex flex-wrap gap-2 opacity-0 ${
                inTheater && isVerticalTheater
                  ? 'justify-center'
                  : 'justify-center sm:justify-start'
              }`}
            >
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
              onClick={() => {
                if (inTheater) setIsTheaterOpen(false);
              }}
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
  );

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
        {stageContent(false)}

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.085] bg-[#101118] px-4 py-3">
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 text-[0.77rem] font-bold text-white transition-colors hover:border-[#ff293b]/40 hover:bg-[#232632]"
            >
              {userPaused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{userPaused ? t.btn_play : t.btn_pause}</span>
            </button>
            <button
              type="button"
              onClick={() => selectScene(sceneIdx - 1)}
              aria-label="Previous scene"
              className="grid h-9 w-9 place-items-center rounded-[10px] border border-white/[0.16] bg-[#181a22] text-white transition-colors hover:border-[#ff293b]/40 hover:bg-[#232632]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => selectScene(sceneIdx + 1)}
              aria-label="Next scene"
              className="grid h-9 w-9 place-items-center rounded-[10px] border border-white/[0.16] bg-[#181a22] text-white transition-colors hover:border-[#ff293b]/40 hover:bg-[#232632]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="px-1 font-mono text-[0.74rem] font-bold text-zinc-400 tabular-nums">
              {sceneIdx + 1} / {SCENE_COUNT}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void startVideoExport('reels')}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 text-[0.77rem] font-bold text-white transition-colors hover:border-[#ff293b]/40 hover:bg-[#232632]"
            >
              {t.btn_dl_vid_reels}
            </button>
            <button
              type="button"
              onClick={() => void startVideoExport('wide')}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 text-[0.77rem] font-bold text-white transition-colors hover:border-[#ff293b]/40 hover:bg-[#232632]"
            >
              {t.btn_dl_vid_wide}
            </button>
            <button
              type="button"
              onClick={() => {
                setUserPaused(false);
                selectScene(0);
                setIsTheaterOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#ff293b]/40 bg-[#e50914]/15 px-3 text-[0.77rem] font-bold text-[#ff9ea6] transition-colors hover:bg-[#e50914] hover:text-white"
            >
              {t.btn_reels_mode}
            </button>
          </div>
        </div>
      </div>

      {/* Downloadable Social Promo Artwork Kit */}
      <div className="mt-3.5 grid gap-3 md:grid-cols-2">
        <div className="flex items-center gap-3.5 rounded-[16px] border border-white/[0.085] bg-[#121319] p-3">
          <div className="relative h-[54px] w-[84px] shrink-0 overflow-hidden rounded-[10px] border border-white/[0.16] bg-[#050508]">
            <img
              src={promoBannerImg}
              alt="MovieStream BD 16:9 Promo Banner"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-85"
            />
            <span className="absolute right-1.5 bottom-1.5 rounded-[5px] shadow-md">
              <MovieStreamLogoMark size={16} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[0.88rem] font-extrabold leading-tight text-white">
              {t.kit_banner_t}
            </div>
            <div className="mt-0.5 text-[0.74rem] text-zinc-400">
              {t.kit_banner_s}
            </div>
          </div>
          <a
            href={promoBannerImg}
            download="MovieStreamBD-Promo-Banner.jpg"
            className="shrink-0 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 py-2 text-[0.75rem] font-bold text-white transition-colors hover:border-[#e50914] hover:bg-[#e50914] whitespace-nowrap"
          >
            {t.kit_save}
          </a>
        </div>

        <div className="flex items-center gap-3.5 rounded-[16px] border border-white/[0.085] bg-[#121319] p-3">
          <div className="relative h-[74px] w-[44px] shrink-0 overflow-hidden rounded-[10px] border border-white/[0.16] bg-[#050508]">
            <img
              src={promoReelsImg}
              alt="MovieStream BD 9:16 Reels Poster"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-75"
            />
            <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25">
              <MovieStreamLogoMark size={20} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[0.88rem] font-extrabold leading-tight text-white">
              {t.kit_reels_t}
            </div>
            <div className="mt-0.5 text-[0.74rem] text-zinc-400">
              {t.kit_reels_s}
            </div>
          </div>
          <a
            href={promoReelsImg}
            download="MovieStreamBD-Reels-Poster.jpg"
            className="shrink-0 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 py-2 text-[0.75rem] font-bold text-white transition-colors hover:border-[#e50914] hover:bg-[#e50914] whitespace-nowrap"
          >
            {t.kit_save}
          </a>
        </div>
      </div>

      {/* Full-Stage Theater / 9:16 Reels Modal */}
      {isTheaterOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="MovieStream BD Motion Theater"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsTheaterOpen(false);
          }}
          className="fixed inset-0 z-[92] flex flex-col items-center justify-center gap-3.5 bg-[#040407] p-4"
        >
          <div className="flex w-full max-w-[960px] items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsVerticalTheater((v) => !v)}
                className="h-9 rounded-[10px] border border-[#ff293b]/40 bg-[#e50914]/15 px-3 text-[0.77rem] font-bold text-[#ff9ea6] transition-colors hover:bg-[#e50914] hover:text-white"
              >
                {isVerticalTheater ? t.btn_switch_wide : t.btn_switch_reels}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserPaused(false);
                  selectScene(0);
                }}
                className="h-9 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 text-[0.77rem] font-bold text-white transition-colors hover:bg-[#232632]"
              >
                {t.btn_restart}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsTheaterOpen(false)}
              className="h-9 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 text-[0.77rem] font-bold text-white transition-colors hover:bg-[#232632]"
            >
              {t.btn_close}
            </button>
          </div>

          <div className="flex w-full max-w-[960px] justify-center">
            {stageContent(true)}
          </div>
        </div>
      ) : null}

      {/* 1-Click HD Video Exporter Modal */}
      {vidModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="MovieStream BD Promo Video Export"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              cleanupVideoExport();
              setVidModalOpen(false);
            }
          }}
          className="fixed inset-0 z-[94] flex flex-col items-center justify-center bg-[#040408]/[0.96] p-4"
        >
          <div className="w-full max-w-[540px] rounded-[20px] border border-white/[0.16] bg-[#121319] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="font-display text-base font-extrabold text-white">
                {t.vid_modal_title} ({vidMode === 'reels' ? '9:16' : '16:9'})
              </div>
              <button
                type="button"
                onClick={() => {
                  cleanupVideoExport();
                  setVidModalOpen(false);
                }}
                className="h-9 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 text-[0.77rem] font-bold text-white"
              >
                {t.btn_close}
              </button>
            </div>

            <div className="overflow-hidden rounded-[14px] border border-white/[0.1] bg-[#050508]">
              <canvas
                ref={vidCanvasRef}
                className={`mx-auto block max-h-[54vh] w-auto ${
                  vidSaveUrl ? 'hidden' : 'block'
                }`}
              />
              <video
                ref={vidPlaybackRef}
                controls
                playsInline
                className={`mx-auto max-h-[54vh] w-full ${
                  vidSaveUrl ? 'block' : 'hidden'
                }`}
              />
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#ff293b] transition-[width] duration-150"
                style={{ width: `${vidProgress}%` }}
              />
            </div>

            <div className="text-xs font-semibold text-zinc-300">
              {vidStatus}
            </div>

            {vidSaveUrl ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={vidSaveUrl}
                  download={`MovieStreamBD-Promo-${vidMode}.${vidSaveExt}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#e50914] px-4 text-xs font-bold text-white transition-colors hover:bg-[#ff293b]"
                >
                  {t.vid_save_btn}
                </a>
                <button
                  type="button"
                  onClick={() => void startVideoExport(vidMode)}
                  className="h-9 rounded-[10px] border border-white/[0.16] bg-[#181a22] px-3 text-xs font-bold text-white"
                >
                  {t.btn_restart}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
