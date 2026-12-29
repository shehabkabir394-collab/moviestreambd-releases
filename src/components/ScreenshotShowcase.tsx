import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Smartphone, Tv } from 'lucide-react';
import { PORTAL_I18N, type PortalLang } from '../data/i18n';
import type { AppEdition, PreviewSlide } from '../data/releases';

interface ScreenshotShowcaseProps {
  lang: PortalLang;
  edition: AppEdition;
  onChangeEdition: (edition: AppEdition) => void;
  mobileSlides: PreviewSlide[];
  tvSlides: PreviewSlide[];
  onSelectSlide: (index: number) => void;
}

export function ScreenshotShowcase({
  lang,
  edition,
  onChangeEdition,
  mobileSlides,
  tvSlides,
  onSelectSlide,
}: ScreenshotShowcaseProps) {
  const t = PORTAL_I18N[lang];
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollTrack = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = 240;
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  const slides = edition === 'tv' ? tvSlides : mobileSlides;

  return (
    <section id="preview" className="scroll-mt-[76px] pt-2 pb-16">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="cn-kicker">{t.preview_eyebrow}</div>
          <h2 className="mt-1.5 font-display text-[clamp(1.6rem,4vw,2.2rem)] font-bold leading-[1.15] tracking-[-0.025em] text-white text-balance">
            {t.preview_title}
          </h2>
          <p className="mt-1.5 max-w-[560px] text-[0.92rem] text-zinc-400">
            {t.preview_hint}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Switch app screenshots"
            className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-[#E8C882]/18 bg-[#11121a] p-1"
          >
            <button
              type="button"
              onClick={() => onChangeEdition('mobile')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                edition === 'mobile'
                  ? 'bg-[#E8C882] text-[#0b0a07]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.preview_phone_tab}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeEdition('tv')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                edition === 'tv'
                  ? 'bg-[#E8C882] text-[#0b0a07]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Tv className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.preview_tv_tab}</span>
            </button>
          </div>

          {edition === 'mobile' ? (
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollTrack('prev')}
                aria-label="Scroll left"
                className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.1] bg-[#11121a] text-white transition-colors hover:border-[#E8C882]/40 hover:bg-[#171923]"
              >
                <ChevronLeft className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack('next')}
                aria-label="Scroll right"
                className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.1] bg-[#11121a] text-white transition-colors hover:border-[#E8C882]/40 hover:bg-[#171923]"
              >
                <ChevronRight className="h-[18px] w-[18px]" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {edition === 'tv' ? (
        <div className="grid gap-4 md:grid-cols-3">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSelectSlide(index)}
              className="group flex flex-col rounded-[20px] border border-white/[0.085] bg-[#11121a] p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E8C882]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882]"
            >
              <div className="relative mb-3 aspect-video w-full overflow-hidden rounded-[12px] bg-[#050507]">
                <img
                  src={slide.image}
                  alt={`${slide.title} — ${slide.subtitle}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </div>
              <span className="mb-0.5 text-[0.72rem] font-semibold text-[#E8C882]">
                {slide.kicker}
              </span>
              <div className="text-[0.94rem] font-semibold leading-snug text-white">
                {slide.title}
              </div>
              <div className="mt-0.5 text-[0.78rem] text-zinc-400">
                {slide.subtitle}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div
          ref={trackRef}
          className="preview-scrollbar flex gap-3.5 overflow-x-auto pb-2 snap-x snap-mandatory"
        >
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSelectSlide(index)}
              className="group flex w-[188px] sm:w-[214px] shrink-0 snap-start flex-col rounded-[20px] border border-white/[0.085] bg-[#11121a] p-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E8C882]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882]"
            >
              <div className="relative mb-2.5 aspect-[540/1158] w-full overflow-hidden rounded-[14px] bg-[#050507]">
                <img
                  src={slide.image}
                  alt={`${slide.title} — ${slide.subtitle}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.015]"
                />
              </div>
              <span className="mb-0.5 text-[0.72rem] font-semibold text-[#E8C882]">
                {slide.kicker}
              </span>
              <div className="text-[0.9rem] font-semibold leading-snug text-white">
                {slide.title}
              </div>
              <div className="mt-0.5 text-[0.75rem] leading-snug text-zinc-400">
                {slide.subtitle}
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
