import { useEffect, useRef } from 'react';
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
  const touchStartXRef = useRef<number>(0);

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
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touchStartXRef.current;
        if (Math.abs(dx) > 45) {
          onChangeIndex(dx < 0 ? nextIndex : prevIndex);
        }
      }}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#07070b]/[0.95] px-3.5 py-5"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="fixed top-4 right-4 grid h-[42px] w-[42px] place-items-center rounded-[12px] border border-[#E8C882]/25 bg-[#171923] text-white transition-colors hover:border-[#E8C882] hover:text-[#F4DFB0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882]"
      >
        <X className="h-5 w-5" />
      </button>

      <div
        onClick={(event) => event.stopPropagation()}
        className={`flex w-full items-center justify-center gap-3 ${
          isTv ? 'max-w-[920px]' : 'max-w-[500px]'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeIndex(prevIndex)}
          aria-label="Previous preview"
          className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[12px] border border-[#E8C882]/20 bg-[#11121a] text-white transition-colors hover:border-[#E8C882] hover:bg-[#E8C882] hover:text-[#0b0a07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {isTv ? (
          <div className="w-[min(800px,76vw)] rounded-[22px] border border-[#E8C882]/25 bg-[#171923] p-2">
            <div className="relative aspect-video w-full overflow-hidden rounded-[16px] bg-[#07070b]">
              <img
                src={slide.image}
                alt={`${slide.title} — ${slide.subtitle}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        ) : (
          <div className="max-h-[74vh] rounded-[26px] border border-[#E8C882]/25 bg-[#171923] p-[7px]">
            <img
              src={slide.image}
              alt={`${slide.title} — ${slide.subtitle}`}
              referrerPolicy="no-referrer"
              className="block max-h-[calc(74vh-14px)] max-w-[min(70vw,326px)] w-auto h-auto rounded-[20px] bg-[#07070b]"
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => onChangeIndex(nextIndex)}
          aria-label="Next preview"
          className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[12px] border border-[#E8C882]/20 bg-[#11121a] text-white transition-colors hover:border-[#E8C882] hover:bg-[#E8C882] hover:text-[#0b0a07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C882]"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-3.5 max-w-[360px] text-center">
        <div className="text-[0.98rem] font-extrabold text-white">{slide.title}</div>
        <div className="mt-0.5 text-[0.82rem] text-zinc-400">{slide.subtitle}</div>
        <div className="mt-1.5 font-mono text-[0.72rem] font-bold text-zinc-500 tabular-nums">
          {activeIndex + 1} / {slides.length}
        </div>
      </div>
    </div>
  );
}
