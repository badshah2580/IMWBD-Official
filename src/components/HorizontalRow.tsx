import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CardItem } from '../types/imwbd.ts';
import { PosterCard } from './PosterCard.tsx';

interface HorizontalRowProps {
  title: string;
  items: CardItem[];
  onSelect: (item: CardItem) => void;
  onViewAll?: () => void;
}

export const HorizontalRow: React.FC<HorizontalRowProps> = ({
  title,
  items,
  onSelect,
  onViewAll,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scrollBy = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(300, el.clientWidth * 0.75);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg sm:text-xl font-bold text-[#e9edf0] tracking-tight">{title}</h2>
        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs sm:text-sm font-medium text-[#00b7ba] hover:text-[#33d4d7] px-2 py-1 min-h-[40px] flex items-center whitespace-nowrap cursor-pointer"
            >
              View all
            </button>
          )}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              aria-label={`Scroll ${title} left`}
              onClick={() => scrollBy(-1)}
              className="w-9 h-9 rounded-lg bg-[#151a1e] border border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={`Scroll ${title} right`}
              onClick={() => scrollBy(1)}
              className="w-9 h-9 rounded-lg bg-[#151a1e] border border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
      >
        {items.map((item, idx) => (
          <div
            key={`${item.id}-${item.title}-${idx}`}
            className="w-[140px] sm:w-[165px] lg:w-[180px] shrink-0 snap-start"
          >
            <PosterCard item={item} onSelect={onSelect} compact />
          </div>
        ))}
      </div>
    </section>
  );
};
