import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Smartphone, Tv } from 'lucide-react';
import type { AppEdition, PreviewSlide } from '../data/releases';

interface ScreenshotShowcaseProps {
  edition: AppEdition;
  onChangeEdition: (edition: AppEdition) => void;
  mobileSlides: PreviewSlide[];
  tvSlides: PreviewSlide[];
  onSelectSlide: (index: number) => void;
}

const TONE_GRADIENTS: Record<PreviewSlide['tone'], string> = {
  red: 'from-[#E50914]/15 via-[#131318] to-[#0D0D11]',
  gold: 'from-amber-400/12 via-[#131318] to-[#0D0D11]',
  blue: 'from-sky-400/12 via-[#131318] to-[#0D0D11]',
  green: 'from-emerald-400/12 via-[#131318] to-[#0D0D11]',
  neutral: 'from-white/8 via-[#131318] to-[#0D0D11]',
};

const KICKER_COLORS: Record<PreviewSlide['tone'], string> = {
  red: 'text-rose-300',
  gold: 'text-amber-200',
  blue: 'text-sky-200',
  green: 'text-emerald-200',
  neutral: 'text-zinc-300',
};

export function ScreenshotShowcase({
  edition,
  onChangeEdition,
  mobileSlides,
  tvSlides,
  onSelectSlide,
}: ScreenshotShowcaseProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollTrack = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = 280;
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  return (
    <section id="previews" className="scroll-mt-20 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {edition === 'tv' ? 'Inside Android TV App' : 'Inside Phone App'}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {edition === 'tv'
              ? 'Real MovieStream BD screenshots · Tap any TV screen to inspect full-size'
              : 'Real Phone app screenshots · Tap any screen to inspect full-size'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Switch screenshot previews between Phone and Android TV"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121216] p-1"
          >
            <button
              type="button"
              onClick={() => onChangeEdition('mobile')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                edition === 'mobile'
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phone App</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeEdition('tv')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                edition === 'tv'
                  ? 'bg-[#E50914] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Tv className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Android TV App</span>
            </button>
          </div>

          {edition === 'mobile' ? (
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollTrack('prev')}
                aria-label="Scroll previews left"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#141418] text-zinc-300 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack('next')}
                aria-label="Scroll previews right"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#141418] text-zinc-300 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {edition === 'tv' ? (
        <div className="grid gap-5 lg:grid-cols-3">
          {tvSlides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSelectSlide(index)}
              className={`group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b ${TONE_GRADIENTS[slide.tone]} p-4 text-left transition-transform duration-200 hover:-translate-y-1 hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]`}
            >
              <div className="space-y-1 pb-4">
                <div className={`text-xs font-semibold tracking-wide ${KICKER_COLORS[slide.tone]}`}>
                  {slide.kicker}
                </div>
                <div className="font-display text-base font-bold leading-snug text-white">
                  {slide.title}
                </div>
                <p className="text-xs text-zinc-400">{slide.subtitle}</p>
              </div>

              <div className="overflow-hidden rounded-xl border border-white/20 bg-[#09090B] shadow-2xl">
                <div className="relative aspect-video w-full overflow-hidden bg-[#09090B]">
                  <img
                    src={slide.image}
                    alt={`${slide.title} — ${slide.subtitle}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  <span className="pointer-events-none absolute right-2 bottom-2 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-200 tabular-nums backdrop-blur-sm">
                    {index + 1} / {tvSlides.length}
                  </span>
                </div>
                <div className="flex items-center justify-center border-t border-white/10 bg-[#141418] py-1">
                  <span className="h-0.5 w-8 rounded-full bg-white/20" />
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div
          ref={trackRef}
          className="preview-scrollbar flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory"
        >
          {mobileSlides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onSelectSlide(index)}
              className={`group relative flex w-[238px] sm:w-[254px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b ${TONE_GRADIENTS[slide.tone]} px-4 pt-5 pb-0 text-left transition-transform duration-200 hover:-translate-y-1 hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]`}
            >
              <div className="space-y-1 pb-4">
                <div className={`text-xs font-semibold tracking-wide ${KICKER_COLORS[slide.tone]}`}>
                  {slide.kicker}
                </div>
                <div className="font-display text-base font-bold leading-snug text-white">
                  {slide.title}
                </div>
                <p className="text-xs text-zinc-400 truncate">{slide.subtitle}</p>
              </div>

              <div className="rounded-t-[24px] border border-b-0 border-white/20 bg-gradient-to-b from-[#1E1E26] to-[#0E0E12] px-2 pt-2 shadow-2xl">
                <div className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-white/15" />
                <div className="relative aspect-[9/19.5] w-full overflow-hidden rounded-t-[16px] border border-b-0 border-white/10 bg-[#09090B]">
                  <img
                    src={slide.image}
                    alt={`${slide.title} — ${slide.subtitle}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  <div className="sr-only flex h-full w-full flex-col items-center justify-center gap-2 bg-zinc-900 p-4 text-center">
                    <Smartphone className="h-6 w-6 text-zinc-500" />
                    <span className="text-xs text-zinc-400">{slide.title}</span>
                  </div>
                  <span className="pointer-events-none absolute right-2 bottom-2 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-200 tabular-nums backdrop-blur-sm">
                    {index + 1} / {mobileSlides.length}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
