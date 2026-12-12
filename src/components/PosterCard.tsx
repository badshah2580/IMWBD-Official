import React, { useState } from 'react';
import { Film, Star, Tv } from 'lucide-react';
import type { CardItem } from '../types/imwbd.ts';

interface PosterCardProps {
  item: CardItem;
  onSelect: (item: CardItem) => void;
  compact?: boolean;
}

export const PosterCard: React.FC<PosterCardProps> = ({ item, onSelect, compact = false }) => {
  const [imgError, setImgError] = useState(false);

  const showFallback = !item.poster || imgError;
  const typeLabel = item.anime ? 'Anime' : item.type === 'tvshows' ? 'Series' : 'Movie';

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group text-left flex flex-col w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00b7ba] active:scale-[0.98] transition-transform duration-150"
    >
      <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#151a1e] border border-white/[0.06] group-hover:border-[#00b7ba]/50 transition-colors duration-200">
        {!showFallback ? (
          <img
            src={item.poster}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-[#1b2127] via-[#151a1e] to-[#0e1215]">
            {item.type === 'tvshows' ? (
              <Tv className="w-8 h-8 text-[#00b7ba]/60 mb-2" />
            ) : (
              <Film className="w-8 h-8 text-[#00b7ba]/60 mb-2" />
            )}
            <span className="text-xs font-medium text-[#8b959d] line-clamp-3">{item.title}</span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0e1215]/95 via-[#0e1215]/50 to-transparent pointer-events-none" />

        {item.soon && (
          <span className="absolute top-2 right-2 px-2 py-0.5 text-[10px] font-semibold tracking-wide bg-[#0e1215]/85 text-[#f5b50a] rounded border border-[#f5b50a]/30">
            Soon
          </span>
        )}

        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-[11px] font-medium tabular-nums">
          <span className="text-[#e9edf0]/90 truncate">{item.quality || 'WEB-DL'}</span>
          {item.rating && (
            <span className="inline-flex items-center gap-1 text-[#f5b50a] shrink-0">
              <Star className="w-3 h-3 fill-[#f5b50a] text-[#f5b50a]" />
              {item.rating}
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 px-0.5">
        <h3
          className={`${
            compact ? 'text-xs' : 'text-[13px]'
          } font-semibold text-[#e9edf0] leading-snug line-clamp-2 group-hover:text-[#00b7ba] transition-colors duration-150`}
        >
          {item.title}
        </h3>
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#8b959d] tabular-nums truncate">
          {item.year && <span>{item.year}</span>}
          {item.year && <span aria-hidden="true">·</span>}
          <span>{typeLabel}</span>
          {item.language && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{item.language}</span>
            </>
          )}
        </div>
      </div>
    </button>
  );
};

export const PosterCardSkeleton: React.FC = () => (
  <div className="flex flex-col w-full animate-pulse">
    <div className="w-full aspect-[2/3] rounded-xl bg-[#151a1e] border border-white/[0.04]" />
    <div className="mt-2 h-3.5 w-4/5 rounded bg-[#1b2127]" />
    <div className="mt-1.5 h-3 w-1/2 rounded bg-[#151a1e]" />
  </div>
);
