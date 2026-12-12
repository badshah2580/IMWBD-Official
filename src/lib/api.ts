import type {
  AppPageInfo,
  CommentItem,
  ConfigResponse,
  HomeResponse,
  ItemDetail,
  ListResponse,
  TaxonomiesResponse,
} from '../types/imwbd.ts';

interface ClientCacheEntry<T> {
  expires: number;
  data: T;
}

const CACHE_MS = 60_000;
const clientCache = new Map<string, ClientCacheEntry<unknown>>();

async function fetchJson<T>(url: string, cacheKey?: string): Promise<T> {
  if (cacheKey) {
    const hit = clientCache.get(cacheKey);
    if (hit && Date.now() < hit.expires) {
      return hit.data as T;
    }
  }

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Request failed (${res.status})`);
  }
  const data = (await res.json()) as T;
  if (cacheKey) {
    clientCache.set(cacheKey, { expires: Date.now() + CACHE_MS, data });
  }
  return data;
}

export function clearApiCache(): void {
  clientCache.clear();
}

export function getConfig(): Promise<ConfigResponse> {
  return fetchJson<ConfigResponse>('/api/imwbd/config', 'config');
}

export function getHome(forceRefresh = false): Promise<HomeResponse> {
  if (forceRefresh) clientCache.delete('home');
  return fetchJson<HomeResponse>('/api/imwbd/home', 'home');
}

export function getTaxonomies(): Promise<TaxonomiesResponse> {
  return fetchJson<TaxonomiesResponse>('/api/imwbd/taxonomies', 'taxonomies');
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
  return fetchJson<ListResponse>(`/api/imwbd/list?${queryStr}`, `list:${queryStr}`);
}

export function getItemDetail(id: number, type?: string, webUrl?: string): Promise<ItemDetail> {
  const qs = new URLSearchParams();
  if (type) qs.set('type', type);
  if (webUrl) qs.set('url', webUrl);
  const queryStr = qs.toString();
  const key = `item:${id}:${webUrl || ''}`;
  return fetchJson<ItemDetail>(
    `/api/imwbd/item/${id}${queryStr ? `?${queryStr}` : ''}`,
    key,
  );
}

export async function getComments(postId: number): Promise<CommentItem[]> {
  if (!postId || postId <= 0) return [];
  const data = await fetchJson<{ items: CommentItem[] }>(`/api/imwbd/comments/${postId}`);
  return data.items || [];
}

export async function postComment(
  postId: number,
  payload: { author: string; email: string; content: string },
  authToken?: string | null,
): Promise<{ ok: boolean; message: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`/api/imwbd/comments/${postId}`, {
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
  return fetchJson<AppPageInfo>('/api/imwbd/app-info', 'app_info');
}

export async function postAppReview(
  payload: { rating: number; name: string; review: string },
  authToken?: string | null,
): Promise<{ ok: boolean; message: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch('/api/imwbd/app-review', {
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
