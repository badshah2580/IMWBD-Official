import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Star } from 'lucide-react';
import type { CardItem } from '../types/imwbd.ts';

interface HeroSliderProps {
  items: CardItem[];
  onSelect: (item: CardItem) => void;
}

export const HeroSlider: React.FC<HeroSliderProps> = ({ items, onSelect }) => {
  const slides = items.slice(0, 8);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  if (slides.length === 0) return null;
  const active = slides[index % slides.length];
  const heroImage = active.backdrop || active.poster;

  return (
    <section
      className="relative w-full rounded-2xl overflow-hidden bg-[#151a1e] border border-white/[0.06]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured spotlight"
    >
      <div className="relative aspect-[16/9] sm:aspect-[16/8] lg:aspect-[16/7] max-h-[460px] w-full overflow-hidden">
        {heroImage ? (
          <img
            key={heroImage}
            src={heroImage}
            alt={active.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-opacity duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1b2127] to-[#0e1215]" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#0e1215] via-[#0e1215]/55 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0e1215]/90 via-[#0e1215]/35 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-10 flex flex-col justify-end max-w-3xl">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#e9edf0]/85 tabular-nums mb-2">
            <span>{active.type === 'tvshows' ? 'TV Series' : 'Movie'}</span>
            {active.year && (
              <>
                <span aria-hidden="true">·</span>
                <span>{active.year}</span>
              </>
            )}
            {active.quality && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#00b7ba] font-semibold">{active.quality}</span>
              </>
            )}
            {active.rating && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#f5b50a] font-semibold">
                  <Star className="w-3.5 h-3.5 fill-[#f5b50a]" />
                  {active.rating}
                </span>
              </>
            )}
          </div>

          <h1
            className="text-xl sm:text-3xl lg:text-4xl font-bold text-[#e9edf0] leading-tight line-clamp-2"
            style={{ textWrap: 'balance' }}
          >
            {active.title}
          </h1>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelect(active)}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold hover:bg-[#19c8cb] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Watch &amp; Download
            </button>
          </div>
        </div>

        {slides.length > 1 && (
          <>
            <div className="hidden sm:flex items-center gap-2 absolute right-6 bottom-8 z-10">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => setIndex((prev) => (prev - 1 + slides.length) % slides.length)}
                className="min-h-[44px] min-w-[44px] rounded-full bg-[#151a1e]/80 border border-white/10 text-[#e9edf0] hover:border-[#00b7ba] flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => setIndex((prev) => (prev + 1) % slides.length)}
                className="min-h-[44px] min-w-[44px] rounded-full bg-[#151a1e]/80 border border-white/10 text-[#e9edf0] hover:border-[#00b7ba] flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 absolute right-5 top-4 sm:bottom-3 sm:top-auto sm:left-1/2 sm:-translate-x-1/2 sm:right-auto">
              {slides.map((s, i) => (
                <button
                  key={`${s.title}-${i}`}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setIndex(i)}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    i === index ? 'w-6 bg-[#00b7ba]' : 'w-1.5 bg-white/30 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
