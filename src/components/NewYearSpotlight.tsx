import { ArrowRight } from 'lucide-react';
import spotlightBannerImg from '../assets/images/ny2027_spotlight_banner_1798563472832.jpg';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';

interface NewYearSpotlightProps {
  lang: PortalLang;
}

export function NewYearSpotlight({ lang }: NewYearSpotlightProps) {
  const t = PORTAL_I18N[lang];

  return (
    <section
      aria-label={t.ny_spotlight_kicker}
      className="mb-16"
    >
      <div className="relative overflow-hidden rounded-[24px] border border-[#E8C882]/20 bg-[#0d0e15] min-h-[290px] sm:min-h-[320px] flex items-end">
        <img
          src={spotlightBannerImg}
          alt="Luxury midnight cinema living room celebrating New Year 2027"
          loading="lazy"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#07070b]/[0.94] via-[#07070b]/[0.72] to-[#07070b]/[0.18]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#07070b]/90 via-transparent to-[#07070b]/25"
        />

        <div className="relative z-[2] w-full max-w-[600px] p-6 sm:p-10">
          <div className="cn-kicker mb-3">{t.ny_spotlight_kicker}</div>
          <h2 className="font-display text-[clamp(1.55rem,3.6vw,2.35rem)] font-bold leading-[1.15] tracking-[-0.025em] text-white text-balance">
            {t.ny_spotlight_title}
          </h2>
          <p className="mt-3 max-w-[490px] text-[0.92rem] leading-relaxed text-zinc-300">
            {t.ny_spotlight_sub}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-5">
            <a
              href="#download"
              className="inline-flex items-center gap-2 rounded-full bg-[#E8C882] px-5 py-2.5 text-[0.84rem] font-bold text-[#0b0a07] transition-all duration-150 hover:bg-[#F4DFB0] active:scale-[0.98] whitespace-nowrap"
            >
              <span>{t.ny_spotlight_cta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <span className="font-serif-display text-lg italic text-[#E8C882]">
              {t.ny_greeting} {t.ny_year}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
