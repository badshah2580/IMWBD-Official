import type { AppSettings, CardItem, HistoryEntry, WatchlistItem } from '../types/imwbd.ts';

const WATCHLIST_KEY = 'imwbd_watchlist_v1';
const HISTORY_KEY = 'imwbd_history_v1';
const SEARCHES_KEY = 'imwbd_recent_searches_v1';
const SETTINGS_KEY = 'imwbd_settings_v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function getWatchlist(): WatchlistItem[] {
  return readJson<WatchlistItem[]>(WATCHLIST_KEY, []);
}

export function isInWatchlist(id: number): boolean {
  if (!id) return false;
  return getWatchlist().some((w) => w.id === id);
}

export function toggleWatchlist(item: CardItem): { saved: boolean; list: WatchlistItem[] } {
  const current = getWatchlist();
  const exists = current.some((w) => w.id === item.id && w.title === item.title);
  let next: WatchlistItem[];
  if (exists) {
    next = current.filter((w) => !(w.id === item.id && w.title === item.title));
  } else {
    const entry: WatchlistItem = {
      id: item.id,
      type: item.type,
      title: item.title,
      poster: item.poster,
      year: item.year,
      rating: item.rating,
      quality: item.quality,
      addedAt: Date.now(),
    };
    next = [entry, ...current].slice(0, 100);
  }
  writeJson(WATCHLIST_KEY, next);
  return { saved: !exists, list: next };
}

export function clearWatchlist(): void {
  writeJson(WATCHLIST_KEY, []);
}

export function getHistory(): HistoryEntry[] {
  return readJson<HistoryEntry[]>(HISTORY_KEY, []);
}

export function recordHistory(
  item: CardItem,
  updates?: { lastServer?: string; positionSec?: number },
): HistoryEntry[] {
  const current = getHistory();
  const existing = current.find((h) => h.id === item.id && h.title === item.title);
  const entry: HistoryEntry = {
    id: item.id,
    type: item.type,
    title: item.title,
    poster: item.poster,
    year: item.year,
    rating: item.rating,
    quality: item.quality,
    viewedAt: Date.now(),
    lastServer: updates?.lastServer ?? existing?.lastServer,
    positionSec: updates?.positionSec ?? existing?.positionSec,
  };
  const next = [entry, ...current.filter((h) => !(h.id === item.id && h.title === item.title))].slice(0, 40);
  writeJson(HISTORY_KEY, next);
  return next;
}

export function removeHistoryEntry(id: number): HistoryEntry[] {
  const next = getHistory().filter((h) => h.id !== id);
  writeJson(HISTORY_KEY, next);
  return next;
}

export function clearHistory(): void {
  writeJson(HISTORY_KEY, []);
}

export function getRecentSearches(): string[] {
  return readJson<string[]>(SEARCHES_KEY, []);
}

export function addRecentSearch(query: string): string[] {
  const clean = query.trim();
  if (!clean) return getRecentSearches();
  const next = [clean, ...getRecentSearches().filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
  writeJson(SEARCHES_KEY, next);
  return next;
}

export function removeRecentSearch(query: string): string[] {
  const next = getRecentSearches().filter((q) => q !== query);
  writeJson(SEARCHES_KEY, next);
  return next;
}

export function clearRecentSearches(): void {
  writeJson(SEARCHES_KEY, []);
}

const DEFAULT_SETTINGS: AppSettings = {
  preferredServer: 'Server 1',
  newTitleAlerts: true,
};

export function getSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...readJson<Partial<AppSettings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(settings: AppSettings): void {
  writeJson(SETTINGS_KEY, settings);
}
