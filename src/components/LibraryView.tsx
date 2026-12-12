import React, { useState } from 'react';
import { Bookmark, History, Trash2 } from 'lucide-react';
import {
  clearHistory,
  clearWatchlist,
  getHistory,
  getWatchlist,
  removeHistoryEntry,
} from '../lib/storage.ts';
import type { CardItem, HistoryEntry, WatchlistItem } from '../types/imwbd.ts';
import { PosterCard } from './PosterCard.tsx';

interface LibraryViewProps {
  onSelect: (item: CardItem) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ onSelect }) => {
  const [tab, setTab] = useState<'watchlist' | 'history'>('watchlist');
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => getWatchlist());
  const [history, setHistory] = useState<HistoryEntry[]>(() => getHistory());

  const toCard = (entry: WatchlistItem | HistoryEntry): CardItem => ({
    id: entry.id,
    type: entry.type,
    anime: false,
    title: entry.title,
    poster: entry.poster,
    year: entry.year,
    rating: entry.rating,
    quality: entry.quality,
    language: '',
    soon: false,
    date: '',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#151a1e] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => setTab('watchlist')}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'watchlist'
                ? 'bg-[#00b7ba] text-[#04171a]'
                : 'text-[#8b959d] hover:text-[#e9edf0]'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            My List ({watchlist.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'history'
                ? 'bg-[#00b7ba] text-[#04171a]'
                : 'text-[#8b959d] hover:text-[#e9edf0]'
            }`}
          >
            <History className="w-4 h-4" />
            History ({history.length})
          </button>
        </div>

        {tab === 'watchlist' && watchlist.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearWatchlist();
              setWatchlist([]);
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#151a1e] border border-white/[0.08] text-xs font-medium text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear My List
          </button>
        )}

        {tab === 'history' && history.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearHistory();
              setHistory([]);
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#151a1e] border border-white/[0.08] text-xs font-medium text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear History
          </button>
        )}
      </div>

      {tab === 'watchlist' ? (
        watchlist.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center space-y-2">
            <Bookmark className="w-8 h-8 text-[#00b7ba]/60 mx-auto" />
            <p className="text-base font-semibold text-[#e9edf0]">Your watchlist is empty</p>
            <p className="text-sm text-[#8b959d]">
              Open any movie or series and tap &ldquo;My List&rdquo; to save it here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {watchlist.map((entry) => (
              <PosterCard key={entry.id} item={toCard(entry)} onSelect={onSelect} />
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center space-y-2">
          <History className="w-8 h-8 text-[#00b7ba]/60 mx-auto" />
          <p className="text-base font-semibold text-[#e9edf0]">No watch history yet</p>
          <p className="text-sm text-[#8b959d]">
            Titles you open or stream will show up here for quick access.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {history.map((entry) => (
            <div key={entry.id} className="relative group">
              <PosterCard item={toCard(entry)} onSelect={onSelect} />
              <button
                type="button"
                aria-label={`Remove ${entry.title} from history`}
                onClick={() => setHistory(removeHistoryEntry(entry.id))}
                className="absolute top-2 left-2 w-8 h-8 rounded-lg bg-[#0e1215]/80 text-[#e9edf0] opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center hover:text-[#f5b50a] transition-opacity cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
