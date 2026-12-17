import { useId } from 'react';

interface MovieStreamLogoMarkProps {
  className?: string;
  size?: number;
}

/**
 * Official MovieStream BD rounded-square crimson play icon
 * matching the Android Mobile & Android TV app icon.
 */
export function MovieStreamLogoMark({
  className = '',
  size = 34,
}: MovieStreamLogoMarkProps) {
  const gradId = useId();
  const shineId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="6" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF3647" />
          <stop offset="52%" stopColor="#E50914" />
          <stop offset="100%" stopColor="#9E050E" />
        </linearGradient>
        <linearGradient id={shineId} x1="32" y1="4" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${gradId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke="#FFA8B0"
        strokeOpacity="0.32"
        strokeWidth="1.5"
      />
      <rect x="4" y="4" width="56" height="28" rx="14" fill={`url(#${shineId})`} />
      <path
        d="M25.2 21.1C25.2 19.78 26.64 18.96 27.78 19.63L43.55 29.03C44.66 29.69 44.66 31.31 43.55 31.97L27.78 41.37C26.64 42.04 25.2 41.22 25.2 39.9V21.1Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

interface MovieStreamSplashBadgeProps {
  compact?: boolean;
}

/**
 * MovieStream BD splash screen emblem (dashed crimson ring + play screen + wordmark)
 * for Motion Promo Reel and branded promo cards.
 */
export function MovieStreamSplashBadge({
  compact = false,
}: MovieStreamSplashBadgeProps) {
  return (
    <div className="flex flex-col items-center text-center">
      <div
        className={`relative grid place-items-center ${
          compact ? 'h-[68px] w-[80px]' : 'h-[82px] w-[96px]'
        }`}
      >
        <svg
          viewBox="0 0 112 92"
          fill="none"
          aria-hidden="true"
          className="h-full w-full drop-shadow-[0_10px_24px_rgba(229,9,20,0.55)]"
        >
          {/* Outer dashed orbital film ring matching official splash */}
          <ellipse
            cx="56"
            cy="46"
            rx="46"
            ry="34"
            transform="rotate(-8 56 46)"
            stroke="#FF293B"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="16 8 7 8"
          />
          <ellipse
            cx="56"
            cy="46"
            rx="38"
            ry="27"
            transform="rotate(-8 56 46)"
            stroke="#E50914"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          {/* Inner rounded play screen */}
          <rect
            x="29"
            y="24"
            width="54"
            height="44"
            rx="12"
            fill="#0A0B12"
            stroke="#FF293B"
            strokeWidth="3"
          />
          <path
            d="M49 36.2C49 35.15 50.15 34.5 51.05 35.04L66.8 44.34C67.68 44.86 67.68 46.14 66.8 46.66L51.05 55.96C50.15 56.5 49 55.85 49 54.8V36.2Z"
            fill="#FF293B"
          />
        </svg>
      </div>

      <div
        className={`mt-2 font-display font-extrabold tracking-[-0.03em] text-white ${
          compact ? 'text-[0.98rem]' : 'text-[1.15rem]'
        }`}
      >
        MovieStream<span className="text-[#ff293b]">BD</span>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-[0.58rem] font-semibold tracking-[0.14em] uppercase text-zinc-300/90">
        <span>Watch</span>
        <span className="h-1 w-1 rounded-full bg-[#ff293b]" aria-hidden="true" />
        <span>Stream</span>
        <span className="h-1 w-1 rounded-full bg-[#ff293b]" aria-hidden="true" />
        <span>Enjoy</span>
      </div>
    </div>
  );
}
