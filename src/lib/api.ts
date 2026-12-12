import { Capacitor } from '@capacitor/core';
import type {
  AppPageInfo,
  CommentItem,
  ConfigResponse,
  HomeResponse,
  ItemDetail,
  ListResponse,
  TaxonomiesResponse,
} from '../types/imwbd.ts';
import {
  nativeGetAppPageInfo,
  nativeGetComments,
  nativeGetConfig,
  nativeGetHome,
  nativeGetItemDetail,
  nativeGetList,
  nativeGetTaxonomies,
  nativePostAppReview,
  nativePostComment,
} from './nativeWpClient.ts';
import {
  wpFallbackComments,
  wpFallbackConfig,
  wpFallbackDetail,
  wpFallbackHome,
  wpFallbackList,
  wpFallbackTaxonomies,
} from './wpRestFallback.ts';

interface ClientCacheEntry<T> {
  expires: number;
  data: T;
}

const CACHE_MS = 60_000;
const clientCache = new Map<string, ClientCacheEntry<unknown>>();
const API_BASE = (import.meta.env.VITE_API_BASE || '').trim().replace(/\/$/, '');

class NonJsonResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonJsonResponseError';
  }
}

function useNativeDirect(): boolean {
  return Capacitor.isNativePlatform() && !API_BASE;
}

function buildApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function withCache<T>(cacheKey: string | undefined, loader: () => Promise<T>): Promise<T> {
  if (cacheKey) {
    const hit = clientCache.get(cacheKey);
    if (hit && Date.now() < hit.expires) {
      return hit.data as T;
    }
  }
  const data = await loader();
  if (cacheKey) {
    clientCache.set(cacheKey, { expires: Date.now() + CACHE_MS, data });
  }
  return data;
}

async function fetchJson<T>(
  url: string,
  cacheKey?: string,
  fallbackLoader?: () => Promise<T>,
): Promise<T> {
  return withCache(cacheKey, async () => {
    const targetUrl = buildApiUrl(url);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(targetUrl, {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        const text = await res.text();
        const trimmed = text.trimStart();
        const looksHtml = !contentType.includes('application/json') && trimmed.startsWith('<');

        if (looksHtml) {
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 600));
            continue;
          }
          throw new NonJsonResponseError('Server returned HTML instead of JSON.');
        }

        if (!res.ok) {
          let errMsg = '';
          try {
            const parsedErr = JSON.parse(text) as { error?: string; message?: string };
            errMsg = parsedErr.error || parsedErr.message || '';
          } catch {
            errMsg = trimmed.startsWith('<') ? `Server unavailable (${res.status})` : text;
          }
          throw new Error(errMsg || `Request failed (${res.status})`);
        }

        return JSON.parse(text) as T;
      } catch (err) {
        if (err instanceof NonJsonResponseError && fallbackLoader) {
          return fallbackLoader();
        }
        if (attempt === 0 && (err instanceof NonJsonResponseError || err instanceof TypeError)) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
        if (fallbackLoader && err instanceof NonJsonResponseError) {
          return fallbackLoader();
        }
        throw err;
      }
    }
    if (fallbackLoader) return fallbackLoader();
    throw new Error('Unable to load data.');
  });
}

export function clearApiCache(): void {
  clientCache.clear();
}

export function getConfig(): Promise<ConfigResponse> {
  if (useNativeDirect()) {
    return withCache('config', () => nativeGetConfig());
  }
  return fetchJson<ConfigResponse>('/api/imwbd/config', 'config', wpFallbackConfig);
}

export function getHome(forceRefresh = false): Promise<HomeResponse> {
  if (forceRefresh) clientCache.delete('home');
  if (useNativeDirect()) {
    return withCache('home', () => nativeGetHome());
  }
  return fetchJson<HomeResponse>('/api/imwbd/home', 'home', wpFallbackHome);
}

export function getTaxonomies(): Promise<TaxonomiesResponse> {
  if (useNativeDirect()) {
    return withCache('taxonomies', () => nativeGetTaxonomies());
  }
  return fetchJson<TaxonomiesResponse>('/api/imwbd/taxonomies', 'taxonomies', wpFallbackTaxonomies);
}

export interface ListParams {
  type?: 'all' | 'movies' | 'tvshows' | 'anime';
  subtype?: 'all' | 'movies' | 'tvshows';
  q?: string;
  genre?: string;
  collection?: string;
  year?: string;
  letter?: string;
  sort?: 'latest' | 'rating' | 'title';
  page?: number;
  per_page?: number;
}

export function getList(params: ListParams): Promise<ListResponse> {
  const qs = new URLSearchParams();
  if (params.type) qs.set('type', params.type);
  if (params.subtype) qs.set('subtype', params.subtype);
  if (params.q) qs.set('q', params.q);
  if (params.genre) qs.set('genre', params.genre);
  if (params.collection) qs.set('collection', params.collection);
  if (params.year) qs.set('year', params.year);
  if (params.letter) qs.set('letter', params.letter);
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.per_page) qs.set('per_page', String(params.per_page));
  const queryStr = qs.toString();

  if (useNativeDirect()) {
    const queryRecord: Record<string, string> = {};
    qs.forEach((v, k) => {
      queryRecord[k] = v;
    });
    return withCache(`list:${queryStr}`, () => nativeGetList(queryRecord));
  }
  return fetchJson<ListResponse>(`/api/imwbd/list?${queryStr}`, `list:${queryStr}`, () =>
    wpFallbackList(params),
  );
}

export function getItemDetail(id: number, type?: string, webUrl?: string): Promise<ItemDetail> {
  const qs = new URLSearchParams();
  if (type) qs.set('type', type);
  if (webUrl) qs.set('url', webUrl);
  const queryStr = qs.toString();
  const key = `item:${id}:${webUrl || ''}`;

  if (useNativeDirect()) {
    return withCache(key, () => nativeGetItemDetail(id, type, webUrl));
  }
  return fetchJson<ItemDetail>(
    `/api/imwbd/item/${id}${queryStr ? `?${queryStr}` : ''}`,
    key,
    id > 0 ? () => wpFallbackDetail(id, type) : undefined,
  );
}

export async function getComments(postId: number): Promise<CommentItem[]> {
  if (!postId || postId <= 0) return [];
  if (useNativeDirect()) {
    return nativeGetComments(postId);
  }
  const data = await fetchJson<{ items: CommentItem[] }>(`/api/imwbd/comments/${postId}`, undefined, async () => ({
    items: await wpFallbackComments(postId),
  }));
  return data.items || [];
}

export async function postComment(
  postId: number,
  payload: { author: string; email: string; content: string },
  authToken?: string | null,
): Promise<{ ok: boolean; message: string }> {
  if (useNativeDirect()) {
    return nativePostComment(postId, payload);
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(buildApiUrl(`/api/imwbd/comments/${postId}`), {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Could not post comment.');
  }
  return { ok: true, message: data.message || 'Comment submitted.' };
}

export function getAppPageInfo(): Promise<AppPageInfo> {
  if (useNativeDirect()) {
    return withCache('app_info', () => nativeGetAppPageInfo());
  }
  return fetchJson<AppPageInfo>('/api/imwbd/app-info', 'app_info', async () => ({
    name: 'IMWBD',
    developer: 'IMWBD',
    version: '2.0.0',
    size: '',
    android: '7.0+',
    updated: '12 Dec 2026',
    downloads: 0,
    apk: 'https://imwbd.zhlaundry.com/?imwbd_app_dl=1',
    download_page: 'https://imwbd.zhlaundry.com/app/',
    telegram: '',
    facebook: '',
    stats: { count: 0, avg: 0, dist: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
    reviews: [],
  }));
}

export async function postAppReview(
  payload: { rating: number; name: string; review: string },
  authToken?: string | null,
): Promise<{ ok: boolean; message: string }> {
  if (useNativeDirect()) {
    const res = await nativePostAppReview(payload);
    clientCache.delete('app_info');
    return res;
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(buildApiUrl('/api/imwbd/app-review'), {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Could not submit rating.');
  }
  clientCache.delete('app_info');
  return { ok: true, message: data.message || 'Thank you for your review!' };
}
