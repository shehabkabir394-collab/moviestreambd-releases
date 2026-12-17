import { Download, PauseCircle, Shield } from 'lucide-react';
import type { AppEdition } from '../data/releases';
import { getApkFilename } from '../lib/download';

interface NavbarProps {
  latestDownloadUrl: string;
  latestTag?: string;
  edition?: AppEdition;
  isAdminOpen?: boolean;
  showAdminButton?: boolean;
  downloadsPaused?: boolean;
  onToggleAdmin?: () => void;
  onNavigateSection?: () => void;
  onDownloadClick?: () => void;
}

export function Navbar({
  latestDownloadUrl,
  latestTag = 'latest',
  edition = 'mobile',
  isAdminOpen = false,
  showAdminButton = false,
  downloadsPaused = false,
  onToggleAdmin,
  onNavigateSection,
  onDownloadClick,
}: NavbarProps) {
  const filename = getApkFilename(latestDownloadUrl, latestTag, edition);

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-white/10 bg-[#09090B]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <a
          href="#top"
          onClick={onNavigateSection}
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
            onClick={onNavigateSection}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Apps
          </a>
          <a
            href="#previews"
            onClick={onNavigateSection}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Previews
          </a>
          <a
            href="#reviews"
            onClick={onNavigateSection}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Reviews
          </a>
          <a
            href="#releases"
            onClick={onNavigateSection}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Releases
          </a>
          <a
            href="#install"
            onClick={onNavigateSection}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Install Guide
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {showAdminButton ? (
            <button
              type="button"
              onClick={onToggleAdmin}
              aria-pressed={isAdminOpen}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isAdminOpen
                  ? 'border-[#E50914]/50 bg-[#E50914]/15 text-white'
                  : 'border-white/15 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white'
              }`}
            >
              <Shield className="h-3.5 w-3.5 text-[#E50914]" aria-hidden="true" />
              <span>Admin</span>
            </button>
          ) : null}

          {downloadsPaused ? (
            <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 whitespace-nowrap shrink-0 min-h-[38px]">
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Maintenance</span>
            </span>
          ) : (
            <a
              href={latestDownloadUrl}
              download={filename}
              onClick={onDownloadClick}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E50914] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#F41B26] whitespace-nowrap shrink-0 min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {edition === 'tv' ? 'Download TV APK' : 'Download Phone APK'}
              </span>
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
