import { Download } from 'lucide-react';
import type { AppEdition } from '../data/releases';
import { getApkFilename } from '../lib/download';

interface NavbarProps {
  latestDownloadUrl: string;
  latestTag?: string;
  edition?: AppEdition;
  onDownloadClick?: () => void;
}

export function Navbar({
  latestDownloadUrl,
  latestTag = 'latest',
  edition = 'mobile',
  onDownloadClick,
}: NavbarProps) {
  const filename = getApkFilename(latestDownloadUrl, latestTag, edition);

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-white/10 bg-[#09090B]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-sm"
        >
          MovieStream<span className="text-[#E50914]">BD</span>
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <a
            href="#apps"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Apps
          </a>
          <a
            href="#previews"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Previews
          </a>
          <a
            href="#reviews"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Reviews
          </a>
          <a
            href="#releases"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Releases
          </a>
          <a
            href="#install"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Install Guide
          </a>
        </nav>

        <a
          href={latestDownloadUrl}
          download={filename}
          onClick={onDownloadClick}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E50914] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#F41B26] whitespace-nowrap shrink-0 min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{edition === 'tv' ? 'Download TV APK' : 'Download Phone APK'}</span>
        </a>
      </div>
    </header>
  );
}
