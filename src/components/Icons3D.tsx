import iconAndroid from '../assets/images/icon_3d_android_1798105865865.jpg';
import iconTv from '../assets/images/icon_3d_tv_1798105865431.jpg';
import iconWindows from '../assets/images/icon_3d_windows_1798105865512.jpg';
import iconLinux from '../assets/images/icon_3d_linux_1798105866028.jpg';
import iconArchive from '../assets/images/icon_3d_archive_1798105866439.jpg';
import iconLink from '../assets/images/icon_3d_link_1798105866930.jpg';

export type Icon3DName =
  | 'android'
  | 'tv'
  | 'windows'
  | 'linux'
  | 'archive'
  | 'link';

const ICON_MAP: Record<
  Icon3DName,
  { src: string; alt: string; ringClass: string; glowClass: string; scaleClass: string }
> = {
  android: {
    src: iconAndroid,
    alt: 'Android',
    ringClass: 'ring-emerald-400/35',
    glowClass: 'shadow-[0_8px_20px_-6px_rgba(34,197,94,0.55)]',
    scaleClass: 'scale-[1.45]',
  },
  tv: {
    src: iconTv,
    alt: 'Android TV',
    ringClass: 'ring-sky-400/35',
    glowClass: 'shadow-[0_8px_20px_-6px_rgba(56,189,248,0.55)]',
    scaleClass: 'scale-[1.42]',
  },
  windows: {
    src: iconWindows,
    alt: 'Windows PC',
    ringClass: 'ring-blue-400/35',
    glowClass: 'shadow-[0_8px_20px_-6px_rgba(59,130,246,0.55)]',
    scaleClass: 'scale-[1.4]',
  },
  linux: {
    src: iconLinux,
    alt: 'Linux PC',
    ringClass: 'ring-amber-400/35',
    glowClass: 'shadow-[0_8px_20px_-6px_rgba(245,158,11,0.5)]',
    scaleClass: 'scale-[1.36]',
  },
  archive: {
    src: iconArchive,
    alt: 'Verified Archive',
    ringClass: 'ring-violet-400/35',
    glowClass: 'shadow-[0_8px_20px_-6px_rgba(139,92,246,0.55)]',
    scaleClass: 'scale-[1.38]',
  },
  link: {
    src: iconLink,
    alt: 'Copy Link',
    ringClass: 'ring-fuchsia-400/35',
    glowClass: 'shadow-[0_8px_20px_-6px_rgba(217,70,239,0.5)]',
    scaleClass: 'scale-[1.34]',
  },
};

interface Icon3DProps {
  name: Icon3DName;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<Icon3DProps['size']>, string> = {
  sm: 'h-9 w-9 rounded-[11px]',
  md: 'h-11 w-11 rounded-[13px]',
  lg: 'h-[54px] w-[54px] rounded-[15px]',
};

export function Icon3D({ name, size = 'md', className = '' }: Icon3DProps) {
  const cfg = ICON_MAP[name];
  return (
    <span
      aria-hidden="true"
      className={`relative inline-block shrink-0 overflow-hidden bg-[#0e1016] ring-1 ${SIZE_CLASSES[size]} ${cfg.ringClass} ${cfg.glowClass} ${className}`}
    >
      <img
        src={cfg.src}
        alt={cfg.alt}
        loading="eager"
        decoding="async"
        className={`h-full w-full object-cover object-center ${cfg.scaleClass}`}
      />
    </span>
  );
}
