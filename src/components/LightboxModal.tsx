import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { AppEdition, PreviewSlide } from '../data/releases';

interface LightboxModalProps {
  slides: PreviewSlide[];
  activeIndex: number | null;
  edition?: AppEdition;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function LightboxModal({
  slides,
  activeIndex,
  edition = 'mobile',
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  const isOpen = activeIndex !== null && slides[activeIndex] !== undefined;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') {
        onChangeIndex((activeIndex - 1 + slides.length) % slides.length);
      }
      if (event.key === 'ArrowRight') {
        onChangeIndex((activeIndex + 1) % slides.length);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeIndex, slides.length, onClose, onChangeIndex]);

  if (!isOpen || activeIndex === null) return null;

  const slide = slides[activeIndex];
  const prevIndex = (activeIndex - 1 + slides.length) % slides.length;
  const nextIndex = (activeIndex + 1) % slides.length;
  const isTv = edition === 'tv';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="App Screenshot Preview"
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <X className="h-5 w-5" />
      </button>

      <div
        onClick={(event) => event.stopPropagation()}
        className="flex items-center gap-3 sm:gap-5 max-w-full"
      >
        <button
          type="button"
          onClick={() => onChangeIndex(prevIndex)}
          aria-label="Previous preview"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {isTv ? (
          <div className="w-[min(860px,78vw,calc(72vh*16/9))] rounded-2xl border border-white/20 bg-[#121216] p-2.5 shadow-2xl">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#09090B]">
              <img
                src={slide.image}
                alt={`${slide.title} — ${slide.subtitle}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center justify-center pt-2 pb-0.5">
              <span className="h-1 w-12 rounded-full bg-white/20" />
            </div>
          </div>
        ) : (
          <div className="w-[min(315px,68vw)] rounded-[32px] border border-white/20 bg-[#121216] p-2.5 shadow-2xl">
            <div className="mx-auto mb-2 h-1 w-12 rounded-full bg-white/15" />
            <div className="relative aspect-[9/19.5] max-h-[72vh] w-full overflow-hidden rounded-[22px] bg-[#09090B]">
              <img
                src={slide.image}
                alt={`${slide.title} — ${slide.subtitle}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain object-top"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => onChangeIndex(nextIndex)}
          aria-label="Next preview"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 text-center">
        <div className="font-display text-base font-bold text-white">{slide.title}</div>
        <div className="mt-0.5 text-xs text-zinc-400">
          {slide.subtitle} ·{' '}
          <span className="font-mono tabular-nums">
            {activeIndex + 1} / {slides.length}
          </span>
        </div>
      </div>
    </div>
  );
}
