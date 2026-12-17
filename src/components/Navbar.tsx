import { Shield } from 'lucide-react';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';
import { MovieStreamLogoMark } from './MovieStreamLogo';

interface NavbarProps {
  latestTag?: string;
  lang: PortalLang;
  onChangeLang: (lang: PortalLang) => void;
  isAdminOpen?: boolean;
  showAdminButton?: boolean;
  onToggleAdmin?: () => void;
  onNavigateSection?: () => void;
}

export function Navbar({
  latestTag = 'v1.0.30',
  lang,
  onChangeLang,
  isAdminOpen = false,
  showAdminButton = false,
  onToggleAdmin,
  onNavigateSection,
}: NavbarProps) {
  const t = PORTAL_I18N[lang];

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.085] bg-[#060608]/[0.94]">
      <div className="mx-auto flex h-[60px] max-w-[1080px] items-center justify-between gap-4 px-[18px]">
        <a
          href="#home"
          onClick={onNavigateSection}
          aria-label="MovieStream BD Home"
          className="inline-flex shrink-0 items-center gap-2.5 text-decoration-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914] rounded-lg"
        >
          <MovieStreamLogoMark size={34} className="shrink-0 drop-shadow-[0_4px_12px_rgba(229,9,20,0.4)]" />
          <span className="font-display text-[1.05rem] font-extrabold tracking-[-0.02em] text-white whitespace-nowrap">
            MovieStream<span className="text-[#ff293b]">BD</span>
          </span>
          <span className="hidden sm:inline-flex items-center rounded-full border border-white/[0.085] bg-[#181a22] px-2 py-0.5 font-mono text-[0.7rem] font-bold text-zinc-400 tabular-nums">
            {latestTag}
          </span>
        </a>

        <nav
          aria-label="Page sections"
          className="hidden lg:flex items-center gap-1.5"
        >
          {(
            [
              ['#trailer', t.nav_trailer],
              ['#preview', t.nav_preview],
              ['#features', t.nav_features],
              ['#download', t.nav_download],
              ['#guide', t.nav_guide],
              ['#reviews', t.nav_reviews],
              ['#faq', t.nav_faq],
            ] as const
          ).map(([href, label]) => (
            <a
              key={href}
              href={href}
              onClick={onNavigateSection}
              className="rounded-[10px] px-3 py-1.5 text-[0.84rem] font-semibold text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap shrink-0"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {showAdminButton ? (
            <button
              type="button"
              onClick={onToggleAdmin}
              aria-pressed={isAdminOpen}
              className={`inline-flex items-center justify-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                isAdminOpen
                  ? 'border-[#ff293b]/50 bg-[#e50914]/15 text-white'
                  : 'border-white/[0.12] bg-[#121319] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Shield className="h-3.5 w-3.5 text-[#ff293b]" aria-hidden="true" />
              <span>Admin</span>
            </button>
          ) : null}

          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex rounded-[10px] border border-white/[0.085] bg-[#121319] p-[3px]"
          >
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`rounded-[7px] px-2.5 py-1 text-[0.78rem] font-bold transition-colors ${
                lang === 'en'
                  ? 'bg-[#e50914] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('bn')}
              className={`rounded-[7px] px-2.5 py-1 text-[0.78rem] font-bold transition-colors ${
                lang === 'bn'
                  ? 'bg-[#e50914] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              বাং
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
