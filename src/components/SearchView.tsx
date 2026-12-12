import React, { useEffect, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import { getList } from '../lib/api.ts';
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  removeRecentSearch,
} from '../lib/storage.ts';
import type { CardItem } from '../types/imwbd.ts';
import { PosterCard, PosterCardSkeleton } from './PosterCard.tsx';

interface SearchViewProps {
  onSelect: (item: CardItem) => void;
}

export const SearchView: React.FC<SearchViewProps> = ({ onSelect }) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [recent, setRecent] = useState<string[]>(() => getRecentSearches());
  const [results, setResults] = useState<CardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!debouncedQuery) {
      setResults([]);
      setLoading(false);
      setError('');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    getList({ type: 'all', q: debouncedQuery, per_page: 30 })
      .then((res) => {
        if (cancelled) return;
        setResults(res.items);
        setRecent(addRecentSearch(debouncedQuery));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Search failed.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#e9edf0] mb-3">Search Catalog</h1>
        <div className="relative flex items-center">
          <Search className="w-5 h-5 text-[#8b959d] absolute left-4 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, anime, dual audio…"
            autoFocus
            className="w-full min-h-[48px] pl-12 pr-12 rounded-2xl bg-[#151a1e] border border-white/[0.08] text-sm sm:text-base text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute right-2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {!debouncedQuery ? (
        <div className="space-y-4">
          {recent.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between max-w-2xl">
                <h2 className="text-sm font-semibold text-[#8b959d]">Recent Searches</h2>
                <button
                  type="button"
                  onClick={() => {
                    clearRecentSearches();
                    setRecent([]);
                  }}
                  className="text-xs text-[#00b7ba] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-2 max-w-2xl">
                {recent.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center rounded-xl bg-[#151a1e] border border-white/[0.07] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setQuery(term)}
                      className="inline-flex items-center gap-2 min-h-[40px] pl-3 pr-2 text-sm text-[#e9edf0] hover:text-[#00b7ba] cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#8b959d]" />
                      {term}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${term}`}
                      onClick={() => setRecent(removeRecentSearch(term))}
                      className="min-h-[40px] px-2 text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-2xl bg-[#151a1e] border border-white/[0.06] max-w-2xl">
              <p className="text-sm text-[#8b959d]">
                Type a movie, series, or anime title to search directly across IMWBD.
              </p>
            </div>
          )}
        </div>
      ) : error ? (
        <div className="p-8 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center space-y-3">
          <p className="text-sm text-[#e9edf0]">{error}</p>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <PosterCardSkeleton key={i} />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center">
          <p className="text-base font-semibold text-[#e9edf0]">
            No matches for &ldquo;{debouncedQuery}&rdquo;
          </p>
          <p className="text-sm text-[#8b959d] mt-1">Check spelling or try a shorter title.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-[#8b959d] tabular-nums">
            Showing {results.length} results for &ldquo;{debouncedQuery}&rdquo;
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {results.map((item, idx) => (
              <PosterCard key={`${item.id}-${idx}`} item={item} onSelect={onSelect} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
