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
    <section id="preview" className="scroll-mt-[72px] pt-2 pb-14">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="cn-kicker">{t.preview_eyebrow}</div>
          <h2 className="mt-1.5 font-display text-[clamp(1.55rem,4.5vw,2.15rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white">
            {t.preview_title}
          </h2>
          <p className="mt-1.5 max-w-[560px] text-[0.9rem] text-zinc-400">
            {t.preview_hint}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Switch app screenshots"
            className="inline-flex items-center gap-1 rounded-[12px] border border-white/[0.085] bg-[#121319] p-1"
          >
            <button
              type="button"
              onClick={() => onChangeEdition('mobile')}
              className={`inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                edition === 'mobile'
                  ? 'bg-[#e50914] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.preview_phone_tab}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeEdition('tv')}
              className={`inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                edition === 'tv'
                  ? 'bg-[#e50914] text-white'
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
                className="grid h-10 w-10 place-items-center rounded-[12px] border border-white/[0.085] bg-[#121319] text-white transition-colors hover:border-white/[0.18] hover:bg-[#181a22]"
              >
                <ChevronLeft className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack('next')}
                aria-label="Scroll right"
                className="grid h-10 w-10 place-items-center rounded-[12px] border border-white/[0.085] bg-[#121319] text-white transition-colors hover:border-white/[0.18] hover:bg-[#181a22]"
              >
                <ChevronRight className="h-[18px] w-[18px]" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {edition === 'tv' ? (
        <div className="grid gap-3.5 md:grid-cols-3">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSelectSlide(index)}
              className="group flex flex-col rounded-[22px] border border-white/[0.085] bg-[#121319] p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#ff293b]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
            >
              <div className="relative mb-3 aspect-video w-full overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#050507]">
                <img
                  src={slide.image}
                  alt={`${slide.title} — ${slide.subtitle}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </div>
              <span className="mb-0.5 text-[0.67rem] font-extrabold uppercase tracking-[0.08em] text-[#ff293b]">
                {slide.kicker}
              </span>
              <div className="text-[0.9rem] font-bold leading-snug text-white">
                {slide.title}
              </div>
              <div className="mt-0.5 text-[0.76rem] text-zinc-400">
                {slide.subtitle}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div
          ref={trackRef}
          className="preview-scrollbar flex gap-3 overflow-x-auto pb-1.5 snap-x snap-mandatory"
        >
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSelectSlide(index)}
              className="group flex w-[186px] sm:w-[212px] shrink-0 snap-start flex-col rounded-[20px] border border-white/[0.085] bg-[#121319] p-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#ff293b]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
            >
              <div className="relative mb-2.5 aspect-[540/1158] w-full overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#050507]">
                <img
                  src={slide.image}
                  alt={`${slide.title} — ${slide.subtitle}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <span className="mb-0.5 text-[0.67rem] font-extrabold uppercase tracking-[0.08em] text-[#ff293b]">
                {slide.kicker}
              </span>
              <div className="text-[0.88rem] font-bold leading-snug text-white">
                {slide.title}
              </div>
              <div className="mt-0.5 text-[0.74rem] leading-snug text-zinc-400">
                {slide.subtitle}
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
