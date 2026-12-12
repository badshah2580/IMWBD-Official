import React, { useEffect, useRef, useState } from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { getList, getTaxonomies } from '../lib/api.ts';
import type { CardItem, MenuSection, TaxonomiesResponse } from '../types/imwbd.ts';
import { PosterCard, PosterCardSkeleton } from './PosterCard.tsx';

interface BrowseViewProps {
  mediaType: 'all' | 'movies' | 'tvshows' | 'anime';
  initialGenre?: string;
  initialCollection?: string;
  initialLetter?: string;
  menuSections?: MenuSection[];
  onSelect: (item: CardItem) => void;
}

const AZ_CHARS = '#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const BrowseView: React.FC<BrowseViewProps> = ({
  mediaType,
  initialGenre = '',
  initialCollection = '',
  initialLetter = '',
  menuSections = [],
  onSelect,
}) => {
  const [genre, setGenre] = useState(initialGenre);
  const [collection, setCollection] = useState(initialCollection);
  const [letter, setLetter] = useState(initialLetter);
  const [animeSubtype, setAnimeSubtype] = useState<'all' | 'tvshows' | 'movies'>('all');
  const [sort, setSort] = useState<'latest' | 'title'>(initialLetter ? 'title' : 'latest');
  const [year, setYear] = useState('');
  const [taxonomies, setTaxonomies] = useState<TaxonomiesResponse | null>(null);

  const [items, setItems] = useState<CardItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(Boolean(initialGenre || initialCollection));

  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setGenre(initialGenre);
    setCollection(initialCollection);
    setLetter(initialLetter);
    if (initialLetter) setSort('title');
    if (initialGenre || initialCollection) setShowFilters(true);
  }, [initialGenre, initialCollection, initialLetter, mediaType]);

  useEffect(() => {
    getTaxonomies()
      .then(setTaxonomies)
      .catch(() => {});
  }, []);

  const loadPage = async (targetPage: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      setError('');
    }
    try {
      const res = await getList({
        type: mediaType,
        subtype: mediaType === 'anime' ? animeSubtype : undefined,
        genre,
        collection,
        year,
        letter,
        sort: letter ? 'title' : sort,
        page: targetPage,
        per_page: 24,
      });
      setItems((prev) => (append ? [...prev, ...res.items] : res.items));
      setPage(res.page);
      setPages(res.pages);
      setTotal(res.total);
    } catch (err) {
      if (!append) {
        setError(err instanceof Error ? err.message : 'Could not load titles.');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadPage(1, false);
  }, [mediaType, animeSubtype, genre, collection, year, letter, sort]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || loading || loadingMore || page >= pages) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMore && page < pages) {
          loadPage(page + 1, true);
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, loadingMore, page, pages, mediaType, animeSubtype, genre, collection, year, letter, sort]);

  const titleMap: Record<BrowseViewProps['mediaType'], string> = {
    all: 'All Titles',
    movies: 'Movies',
    tvshows: 'TV & Web Series',
    anime: 'Anime',
  };

  const hasActiveFilters = Boolean(
    genre || collection || year || letter || sort !== 'latest' || (mediaType === 'anime' && animeSubtype !== 'all'),
  );
  const years = ['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019'];

  const specialSection = menuSections.find((s) => /special/i.test(s.title));
  const findCollectionSlug = (name: string): string | undefined => {
    const match = taxonomies?.categories.find(
      (c) => c.name.toLowerCase() === name.toLowerCase(),
    );
    return match?.slug;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#e9edf0]">
            {letter ? `Index: ${letter}` : titleMap[mediaType]}
          </h1>
          <p className="text-xs sm:text-sm text-[#8b959d] mt-1 tabular-nums">
            {loading ? 'Loading catalog…' : `${total} titles available`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setGenre('');
                setCollection('');
                setYear('');
                setLetter('');
                setAnimeSubtype('all');
                setSort('latest');
              }}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl bg-[#151a1e] border border-white/[0.08] text-xs font-medium text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
              showFilters || hasActiveFilters
                ? 'bg-[#00b7ba]/15 border-[#00b7ba]/50 text-[#00b7ba]'
                : 'bg-[#151a1e] border-white/[0.08] text-[#e9edf0] hover:border-white/20'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Anime Sub-Tabs (All / TV Series / Movies) */}
      {mediaType === 'anime' && (
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#151a1e] border border-white/[0.06] w-fit">
          {(
            [
              ['all', 'All Anime'],
              ['tvshows', 'TV Series'],
              ['movies', 'Movies'],
            ] as const
          ).map(([sub, label]) => (
            <button
              key={sub}
              type="button"
              onClick={() => setAnimeSubtype(sub)}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                animeSubtype === sub
                  ? 'bg-[#00b7ba] text-[#04171a]'
                  : 'text-[#8b959d] hover:text-[#e9edf0]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* A–Z Letter Index Bar */}
      <div
        aria-label="A to Z index"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1"
      >
        <button
          type="button"
          onClick={() => {
            setLetter('');
            setSort('latest');
          }}
          className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            letter === ''
              ? 'bg-[#00b7ba] text-[#04171a]'
              : 'bg-[#151a1e] border border-white/[0.06] text-[#8b959d] hover:text-[#e9edf0]'
          }`}
        >
          All
        </button>
        {AZ_CHARS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => {
              const next = letter === ch ? '' : ch;
              setLetter(next);
              if (next) setSort('title');
            }}
            className={`min-h-[36px] min-w-[36px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              letter === ch
                ? 'bg-[#00b7ba] text-[#04171a]'
                : 'bg-[#151a1e] border border-white/[0.06] text-[#8b959d] hover:text-[#e9edf0] hover:border-[#00b7ba]/40'
            }`}
          >
            {ch}
          </button>
        ))}
      </div>

      {showFilters && (
        <div className="p-4 rounded-2xl bg-[#151a1e] border border-white/[0.06] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1.5 text-xs text-[#8b959d]">
              <span>Genre</span>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] focus:outline-none focus:border-[#00b7ba]"
              >
                <option value="">All Genres</option>
                {taxonomies?.genres.map((g) => (
                  <option key={g.id} value={g.slug}>
                    {g.name} ({g.count})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-[#8b959d]">
              <span>Category / Collection</span>
              <select
                value={collection}
                onChange={(e) => setCollection(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] focus:outline-none focus:border-[#00b7ba]"
              >
                <option value="">All Categories</option>
                {taxonomies?.categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.count})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-[#8b959d]">
              <span>Release Year</span>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] focus:outline-none focus:border-[#00b7ba]"
              >
                <option value="">Any Year</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-[#8b959d]">
              <span>Sort By</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as 'latest' | 'title')}
                className="min-h-[44px] px-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] focus:outline-none focus:border-[#00b7ba]"
              >
                <option value="latest">Latest Added</option>
                <option value="title">Title (A–Z)</option>
              </select>
            </label>
          </div>

          {specialSection && specialSection.items.length > 0 && taxonomies && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[#8b959d]">Special Categories</p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {specialSection.items.map((name) => {
                  const slug = findCollectionSlug(name);
                  if (!slug) return null;
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => setCollection(collection === slug ? '' : slug)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        collection === slug
                          ? 'bg-[#00b7ba] text-[#04171a]'
                          : 'bg-[#1b2127] text-[#e9edf0] border border-white/[0.06] hover:border-[#00b7ba]/50'
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {taxonomies && taxonomies.genres.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[#8b959d]">Genres</p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setGenre('')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    genre === ''
                      ? 'bg-[#00b7ba] text-[#04171a]'
                      : 'bg-[#1b2127] text-[#8b959d] hover:text-[#e9edf0]'
                  }`}
                >
                  All
                </button>
                {taxonomies.genres.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGenre(g.slug === genre ? '' : g.slug)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      genre === g.slug
                        ? 'bg-[#00b7ba] text-[#04171a]'
                        : 'bg-[#1b2127] text-[#8b959d] hover:text-[#e9edf0]'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {error ? (
        <div className="p-8 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center space-y-3">
          <p className="text-sm text-[#e9edf0]">{error}</p>
          <button
            type="button"
            onClick={() => loadPage(1, false)}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <PosterCardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center space-y-2">
          <p className="text-base font-semibold text-[#e9edf0]">No titles found</p>
          <p className="text-sm text-[#8b959d]">Try clearing a filter or switching letter/category.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {items.map((item, idx) => (
              <PosterCard key={`${item.id}-${item.web_url || idx}`} item={item} onSelect={onSelect} />
            ))}
          </div>

          <div ref={sentinelRef} className="pt-4 flex justify-center">
            {loadingMore ? (
              <p className="text-sm text-[#8b959d]">Loading more…</p>
            ) : page < pages ? (
              <button
                type="button"
                onClick={() => loadPage(page + 1, true)}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm font-medium text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer"
              >
                Load more ({page} of {pages})
              </button>
            ) : (
              <p className="text-xs text-[#8b959d]">End of list</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};
