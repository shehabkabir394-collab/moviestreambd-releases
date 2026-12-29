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
  lang,
  onChangeLang,
  isAdminOpen = false,
  showAdminButton = false,
  onToggleAdmin,
  onNavigateSection,
}: NavbarProps) {
  const t = PORTAL_I18N[lang];

  return (
    <header className="sticky top-0 z-50 border-b border-[#E8C882]/12 bg-[#07070b]/92 backdrop-blur-md">
      <div className="mx-auto flex h-[64px] max-w-[1180px] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-7 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#home"
          onClick={onNavigateSection}
          aria-label="MovieStream BD Home"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882] sm:gap-2.5"
        >
          <MovieStreamLogoMark
            size={30}
            className="shrink-0 drop-shadow-[0_4px_14px_rgba(229,9,20,0.35)]"
          />
          <span className="font-display text-[1rem] sm:text-[1.08rem] font-extrabold tracking-[-0.025em] text-white whitespace-nowrap shrink-0">
            MovieStream<span className="text-[#ff2d3e]">BD</span>
          </span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Page sections"
          className="hidden lg:flex items-center gap-7"
        >
          {(
            [
              ['#preview', t.nav_preview],
              ['#features', t.nav_features],
              ['#download', t.nav_download],
              ['#reviews', t.nav_reviews],
              ['#faq', t.nav_faq],
            ] as const
          ).map(([href, label]) => (
            <a
              key={href}
              href={href}
              onClick={onNavigateSection}
              className="group relative py-1 text-[0.86rem] font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              <span>{label}</span>
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-0.5 h-[1px] origin-left scale-x-0 bg-[#E8C882] transition-transform duration-200 group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        {/* Zone 3: Language Switcher (+ optional Admin when signed in as owner) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {showAdminButton ? (
            <button
              type="button"
              onClick={onToggleAdmin}
              aria-pressed={isAdminOpen}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isAdminOpen
                  ? 'border-[#E8C882]/50 bg-[#E8C882]/15 text-[#F4DFB0]'
                  : 'border-white/[0.12] bg-[#11121a] text-zinc-300 hover:border-[#E8C882]/35 hover:text-white'
              }`}
            >
              <Shield className="h-3.5 w-3.5 text-[#E8C882]" aria-hidden="true" />
              <span>Admin</span>
            </button>
          ) : null}

          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex rounded-full border border-[#E8C882]/20 bg-[#11121a] p-[3px]"
          >
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`rounded-full px-3 py-1 text-[0.76rem] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                lang === 'en'
                  ? 'bg-[#E8C882] text-[#0b0a07]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('bn')}
              className={`rounded-full px-3 py-1 text-[0.76rem] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                lang === 'bn'
                  ? 'bg-[#E8C882] text-[#0b0a07]'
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
