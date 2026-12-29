import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  radius: number;
  color: string;
}

interface NewYearFireworksProps {
  burstNonce: number;
}

const COLORS = ['#F4DFB0', '#E8C882', '#D4AF61', '#FF5A67', '#FFF6E0'];

export function NewYearFireworks({ burstNonce }: NewYearFireworksProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const spawnBurstRef = useRef<((cx?: number, cy?: number, count?: number) => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnBurst = (cx?: number, cy?: number, count = 34) => {
      if (width < 40 || height < 40) return;
      const x = cx ?? width * (0.54 + Math.random() * 0.36);
      const y = cy ?? height * (0.14 + Math.random() * 0.36);
      const primary = COLORS[Math.floor(Math.random() * 3)];
      const accent = Math.random() > 0.65 ? '#FF5A67' : '#FFF6E0';
      const arr = particlesRef.current;

      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const speed = 0.7 + Math.random() * 2.1;
        arr.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.25,
          alpha: 0.92,
          decay: 0.011 + Math.random() * 0.01,
          radius: 1 + Math.random() * 1.4,
          color: i % 5 === 0 ? accent : primary,
        });
      }

      if (arr.length > 260) {
        arr.splice(0, arr.length - 260);
      }
    };

    spawnBurstRef.current = spawnBurst;
    resize();
    window.addEventListener('resize', resize);

    // One gentle opening bloom after mount
    const openTimer = window.setTimeout(() => {
      spawnBurst(width * 0.74, height * 0.28, 32);
    }, 350);

    // Occasional quiet midnight shimmer
    const ambientId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (particlesRef.current.length < 40) {
        spawnBurst(
          width * (0.58 + Math.random() * 0.34),
          height * (0.14 + Math.random() * 0.34),
          22
        );
      }
    }, 4600);

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      const arr = particlesRef.current;
      for (let i = arr.length - 1; i >= 0; i -= 1) {
        const p = arr[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.022;
        p.alpha -= p.decay;
        if (p.alpha <= 0.02) {
          arr.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(openTimer);
      window.clearInterval(ambientId);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      spawnBurstRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (burstNonce <= 0) return;
    const spawn = spawnBurstRef.current;
    if (!spawn) return;
    spawn(undefined, undefined, 42);
    const t1 = window.setTimeout(() => spawn(undefined, undefined, 36), 190);
    const t2 = window.setTimeout(() => spawn(undefined, undefined, 32), 400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [burstNonce]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
    />
  );
}
