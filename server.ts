import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleGetMe, handleLogin, handleRegister, verifyBearerToken } from './server/auth.ts';
import type {
  AppPageInfo,
  AppReviewItem,
  CardItem,
  CommentItem,
  ConfigResponse,
  DownloadLink,
  HomeResponse,
  ItemDetail,
  ListResponse,
  MediaType,
  MenuSection,
  NamedSlug,
  PersonInfo,
  ServerSource,
  TaxonomiesResponse,
  TaxonomyTerm,
} from './src/types/imwbd.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SITE_BASE = 'https://imwbd.zhlaundry.com';
const API_V1 = `${SITE_BASE}/wp-json/imwbd/v1`;
const WP_V2 = `${SITE_BASE}/wp-json/wp/v2`;
const CACHE_TTL_MS = 60_000;

const DEFAULT_MENU_SECTIONS: MenuSection[] = [
  {
    title: 'Movies',
    tax: 'collections',
    items: [
      'DC, Marvel or Superhero Movies & TV Series',
      'Oscar Winning Movies',
      'Bollywood Hindi',
      'English (Hollywood)',
      'Tamil',
      'Telugu',
      'Malayalam',
      'Kannada',
      'Korean',
      'Japanese & Chinese',
      'Turkish',
      'Spanish',
      'Dual Audio',
      'Hindi Dubbed',
      'HEVC Collection',
      'Tv & Web Series',
      'Pakistani Movies',
      'TV Show',
      'Others',
    ],
  },
  {
    title: 'Genres',
    tax: 'genres',
    items: [
      'Anime',
      'Animation & Cartoon Movies',
      'Action',
      'Adventure',
      'Biography',
      'Comedy',
      'Crime',
      'Documentary',
      'Drama',
      'Fantasy',
      'Horror',
      'Mystery',
      'Psychological',
      'Romance',
      'Sci-Fi',
      'Thriller',
      'Sports',
      'War',
      'Western',
    ],
  },
  {
    title: 'Special Categories',
    tax: 'collections',
    items: [
      'IMDb Top 250 Movies',
      'Oscar Winning Movies',
      'DC, Marvel or Superhero Movies & TV Series',
    ],
  },
];

interface CacheEntry {
  expires: number;
  value: unknown;
}

const memoryCache = new Map<string, CacheEntry>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached(key: string, value: unknown, ttlMs = CACHE_TTL_MS): void {
  if (memoryCache.size > 400) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { expires: Date.now() + ttlMs, value });
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, SITE_BASE);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeUrl(url: string): string {
  const trimmed = (url || '').trim();
  return isSafeHttpUrl(trimmed) ? trimmed : '';
}

function decodeEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function deriveBadgeLabel(q: string): string {
  const raw = (q || '').trim();
  if (!raw) return '';
  if (/\bdual\s*audio\b/i.test(raw) && /\borg\b/i.test(raw)) return 'Dual Audio ORG';
  if (/\bdual\s*audio\b/i.test(raw)) return 'Dual Audio';
  return raw;
}

function qualityRank(link: Pick<DownloadLink, 'quality' | 'label'>): number {
  const t = `${link.quality || ''} ${link.label || ''}`.toLowerCase();
  const resMatch = t.match(/(\d{3,4})\s?p/);
  if (resMatch) return parseInt(resMatch[1], 10);
  if (/\b(4k|uhd)\b/.test(t)) return 2160;
  if (/\b(2k|qhd)\b/.test(t)) return 1440;
  if (/\b(fhd|full\s?hd)\b/.test(t)) return 1080;
  if (/\bhd\b/.test(t)) return 720;
  return 0;
}

function qualityLabel(rank: number): string {
  if (rank >= 2160) return '4K 2160p';
  return rank > 0 ? `${rank}p` : 'Other';
}

function sortLinksLikeTheme(links: DownloadLink[], byQuality: boolean): DownloadLink[] {
  const rows = links.map((l, idx) => {
    const lab = l.label || '';
    let sn = 0;
    let en = 0;
    const seMatch = lab.match(/S(\d+)\s?E(\d+)/i);
    const sOnly = lab.match(/S(\d+)\b/i);
    if (seMatch) {
      sn = parseInt(seMatch[1], 10);
      en = parseInt(seMatch[2], 10);
    } else if (sOnly) {
      sn = parseInt(sOnly[1], 10);
    }
    const szMatch = (l.size || '').match(/(\d+(?:\.\d+)?)\s?(GB|MB)/i);
    const sz = szMatch
      ? parseFloat(szMatch[1]) * (szMatch[2].toUpperCase() === 'GB' ? 1024 : 1)
      : 0;
    const rk = qualityRank(l);
    return { sn, en, rk, sz, idx, link: { ...l, qualityGroup: l.qualityGroup || qualityLabel(rk) } };
  });

  rows.sort((a, b) => {
    if (byQuality) {
      if (a.rk !== b.rk) return b.rk - a.rk;
      if (a.sn !== b.sn) return a.sn - b.sn;
      if (a.en !== b.en) return a.en - b.en;
      return a.idx - b.idx;
    }
    if (a.sn !== b.sn) return a.sn - b.sn;
    if (a.en !== b.en) return a.en - b.en;
    if (a.rk !== b.rk) return b.rk - a.rk;
    if (a.sz !== b.sz) return b.sz - a.sz;
    return a.idx - b.idx;
  });

  return rows.map((r) => r.link);
}

function extractTitleMeta(rawTitle: string): {
  cleanTitle: string;
  year: string;
  quality: string;
  language: string;
} {
  const title = decodeEntities(rawTitle).trim();
  const yearMatch = title.match(/\b(19\d{2}|20\d{2})\b/);
  const qualityMatches = title.match(/\b(4K|2160p|1080p|720p|480p|WEB-DL|WEBRip|BluRay|HDRip|HEVC)\b/gi);
  let language = '';
  if (/dual\s*audio/i.test(title)) {
    const bracketMatch = title.match(/\[([^\]]+)\]/);
    language = bracketMatch ? bracketMatch[1] : 'Dual Audio';
  } else if (/hindi\s*dubbed/i.test(title)) {
    language = 'Hindi Dubbed';
  } else if (/bangla/i.test(title)) {
    language = 'Bangla';
  } else if (/english/i.test(title)) {
    language = 'English';
  }

  let quality = '';
  if (qualityMatches && qualityMatches.length > 0) {
    const unique = Array.from(new Set(qualityMatches.map((q) => q.toUpperCase())));
    quality = unique.includes('WEB-DL')
      ? 'WEB-DL'
      : unique.includes('BLURAY')
        ? 'BluRay'
        : unique[0];
  }

  return {
    cleanTitle: title,
    year: yearMatch ? yearMatch[1] : '',
    quality: deriveBadgeLabel(quality),
    language,
  };
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'IMWBD-App/2.0',
        Accept: 'application/json, text/html;q=0.9',
        Cookie: 'hc_js_gate=1',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function tryPrimaryApi<T>(endpoint: string): Promise<T | null> {
  try {
    const res = await fetchWithTimeout(`${API_V1}${endpoint}`, 4000);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface WpPostRaw {
  id: number;
  date: string;
  type: string;
  link: string;
  slug: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
  genres?: number[];
  collections?: number[];
  class_list?: string[];
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url?: string }>;
    'wp:term'?: Array<Array<{ id: number; name: string; slug: string; taxonomy: string }>>;
  };
}

function wpPostToCard(post: WpPostRaw, animeGenreId = 39): CardItem {
  const rawTitle = post.title?.rendered || 'Untitled';
  const meta = extractTitleMeta(rawTitle);
  const media = sanitizeUrl(post._embedded?.['wp:featuredmedia']?.[0]?.source_url || '');
  const classList = post.class_list || [];
  const isAnime =
    (post.genres || []).includes(animeGenreId) ||
    classList.some((c) => c.includes('genres-anime') || c.includes('collections-anime'));

  const mediaType: MediaType = post.type === 'tvshows' ? 'tvshows' : 'movies';

  return {
    id: post.id,
    type: mediaType,
    anime: isAnime,
    title: meta.cleanTitle,
    poster: media,
    year: meta.year,
    rating: '',
    quality: meta.quality || 'WEB-DL',
    language: meta.language,
    soon: false,
    date: post.date || '',
    web_url: sanitizeUrl(post.link || ''),
  };
}

async function getTaxonomiesData(): Promise<TaxonomiesResponse> {
  const cacheKey = 'taxonomies';
  const cached = getCached<TaxonomiesResponse>(cacheKey);
  if (cached) return cached;

  const primary = await tryPrimaryApi<TaxonomiesResponse>('/taxonomies');
  if (primary) {
    setCached(cacheKey, primary);
    return primary;
  }

  const [genresRes, catsRes] = await Promise.all([
    fetchWithTimeout(`${WP_V2}/genres?per_page=100`),
    fetchWithTimeout(`${WP_V2}/collections?per_page=100`),
  ]);

  const rawGenres = genresRes.ok ? ((await genresRes.json()) as TaxonomyTerm[]) : [];
  const rawCats = catsRes.ok ? ((await catsRes.json()) as TaxonomyTerm[]) : [];

  const result: TaxonomiesResponse = {
    genres: rawGenres
      .filter((g) => g.count > 0)
      .map((g) => ({ id: g.id, name: decodeEntities(g.name), slug: g.slug, count: g.count })),
    categories: rawCats
      .filter((c) => c.count > 0)
      .map((c) => ({ id: c.id, name: decodeEntities(c.name), slug: c.slug, count: c.count })),
  };

  setCached(cacheKey, result, 180_000);
  return result;
}

function parseHomepageSectionCards(sectionHtml: string, typeHint?: MediaType, isAnimeHint = false): CardItem[] {
  const cards: CardItem[] = [];
  const articleRegex = /<article\s+class="c"[^>]*>([\s\S]*?)<\/article>/gi;
  let match: RegExpExecArray | null;
  while ((match = articleRegex.exec(sectionHtml)) !== null) {
    const block = match[1];
    const hrefMatch = block.match(/<a\s+href="([^"]+)"/i);
    const imgMatch = block.match(/<img[^>]+src="([^"]+)"/i);
    const titleMatch = block.match(/<span\s+class="tt">([\s\S]*?)<\/span>/i);
    const qualityMatch = block.match(/<u>([\s\S]*?)<\/u>/i);
    const ratingMatch = block.match(/<s>[\s\S]*?<\/svg>\s*([\d.]+)<\/s>/i);
    const yearMatch = block.match(/\b(19\d{2}|20\d{2})\b/);

    const url = sanitizeUrl(hrefMatch ? hrefMatch[1] : '');
    const title = titleMatch ? stripTags(titleMatch[1]) : '';
    if (!url || !title) continue;

    const meta = extractTitleMeta(title);
    const inferredType: MediaType = typeHint
      ? typeHint
      : url.includes('/tvshows/')
        ? 'tvshows'
        : 'movies';

    cards.push({
      id: 0,
      type: inferredType,
      anime: isAnimeHint,
      title,
      poster: sanitizeUrl(imgMatch ? imgMatch[1] : ''),
      year: yearMatch ? yearMatch[1] : meta.year,
      rating: ratingMatch ? ratingMatch[1] : '',
      quality: deriveBadgeLabel(qualityMatch ? stripTags(qualityMatch[1]) : meta.quality || 'WEB-DL'),
      language: meta.language,
      soon: /coming\s*soon/i.test(block),
      date: '',
      web_url: url,
    });
  }
  return cards;
}

function parseSidebarUpdates(homeHtml: string, wpItems: CardItem[]): CardItem[] {
  const asideMatch = homeHtml.match(/<aside>([\s\S]*?)<\/aside>/i);
  if (!asideMatch) return [];
  const aside = asideMatch[1];
  const itemRegex = /<div class="li"><a href="([^"]+)">([\s\S]*?)<\/a><\/div>/gi;
  const items: CardItem[] = [];
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(aside)) !== null) {
    const url = sanitizeUrl(m[1]);
    const inner = m[2];
    const img = sanitizeUrl(inner.match(/<img[^>]+src="([^"]+)"/i)?.[1] || '');
    const title = stripTags(inner.match(/<b>([\s\S]*?)<\/b>/i)?.[1] || '');
    const ratingRaw = stripTags(inner.match(/<span>[\s\S]*?<\/svg>\s*([\d.]+)<\/span>/i)?.[1] || '');
    if (!url || !title) continue;
    const wpMatch = wpItems.find((w) => w.web_url?.replace(/\/$/, '') === url.replace(/\/$/, ''));
    const meta = extractTitleMeta(title);
    items.push({
      id: wpMatch?.id || 0,
      type: url.includes('/tvshows/') ? 'tvshows' : 'movies',
      anime: wpMatch?.anime || false,
      title,
      poster: wpMatch?.poster || img,
      year: meta.year,
      rating: ratingRaw && ratingRaw !== '0' ? ratingRaw : wpMatch?.rating || '',
      quality: wpMatch?.quality || meta.quality || 'WEB-DL',
      language: wpMatch?.language || meta.language,
      soon: false,
      date: wpMatch?.date || '',
      web_url: url,
    });
  }
  return items.slice(0, 6);
}

async function resolveIdsForCards(cards: CardItem[], wpItems: CardItem[]): Promise<CardItem[]> {
  const byUrl = new Map<string, CardItem>();
  for (const item of wpItems) {
    if (item.web_url) byUrl.set(item.web_url.replace(/\/$/, ''), item);
  }
  return cards.map((c) => {
    const cleanUrl = (c.web_url || '').replace(/\/$/, '');
    const found = byUrl.get(cleanUrl);
    if (found) {
      return {
        ...c,
        id: found.id,
        date: found.date,
        poster: found.poster || c.poster,
      };
    }
    return c;
  });
}

async function getConfigData(): Promise<ConfigResponse> {
  const cacheKey = 'config';
  const cached = getCached<ConfigResponse>(cacheKey);
  if (cached) return cached;

  const [primary, homeHtmlRes, appHtmlRes] = await Promise.all([
    tryPrimaryApi<ConfigResponse>('/config'),
    fetchWithTimeout(`${SITE_BASE}/`, 6000).catch(() => null),
    fetchWithTimeout(`${SITE_BASE}/app/`, 6000).catch(() => null),
  ]);

  const homeHtml = homeHtmlRes && homeHtmlRes.ok ? await homeHtmlRes.text().catch(() => '') : '';
  const appHtml = appHtmlRes && appHtmlRes.ok ? await appHtmlRes.text().catch(() => '') : '';

  const footerNotice = homeHtml
    ? stripTags(homeHtml.match(/<footer class="ft">[\s\S]*?<p>([\s\S]*?)<\/p>/i)?.[1] || '')
    : '';
  const footerEmail = homeHtml
    ? (homeHtml.match(/href="mailto:([^"]+)"/i)?.[1] || '').trim()
    : '';

  const appVersion = appHtml.match(/<small>Version<\/small>\s*<b>([^<]+)<\/b>/i)?.[1]?.trim() || '1.0.0';
  const appSize = appHtml.match(/<small>File size<\/small>\s*<b>([^<]+)<\/b>/i)?.[1]?.trim() || '';
  const appAndroid = appHtml.match(/<small>Requires<\/small>\s*<b>Android\s*([^<]+)<\/b>/i)?.[1]?.trim() || '7.0+';
  const appUpdated = appHtml.match(/<dt>Updated<\/dt>\s*<dd>([^<]+)<\/dd>/i)?.[1]?.trim() || '';
  const telegram = sanitizeUrl(appHtml.match(/href="(https?:\/\/t\.me\/[^"]+)"/i)?.[1] || '');
  const facebook = sanitizeUrl(appHtml.match(/href="(https?:\/\/(?:www\.)?facebook\.com\/[^"]+)"/i)?.[1] || '');

  const base: ConfigResponse = primary
    ? {
        ...primary,
        footer_email: primary.footer_email || footerEmail || 'contact@imwbd.com',
        footer_notice: primary.footer_notice || footerNotice,
        menu_sections: primary.menu_sections || DEFAULT_MENU_SECTIONS,
      }
    : {
        name: 'IMWBD',
        url: `${SITE_BASE}/`,
        accent: '#00b7ba',
        anime: { title: 'Anime', split: true },
        app: {
          version: appVersion,
          size: appSize,
          android: appAndroid,
          updated: appUpdated || '12 Dec 2026',
          download_page: `${SITE_BASE}/app/`,
          apk: `${SITE_BASE}/?imwbd_app_dl=1`,
        },
        telegram,
        facebook,
        footer_email: footerEmail || 'contact@imwbd.com',
        footer_notice:
          footerNotice ||
          "IMWBD.com does not rip or host any files on its servers. All contents are hosted on third-party websites.",
        menu_sections: DEFAULT_MENU_SECTIONS,
      };

  setCached(cacheKey, base, 180_000);
  return base;
}

async function getHomeData(): Promise<HomeResponse> {
  const cacheKey = 'home';
  const cached = getCached<HomeResponse>(cacheKey);
  if (cached) return cached;

  const primary = await tryPrimaryApi<HomeResponse>('/home');
  if (primary) {
    setCached(cacheKey, primary);
    return primary;
  }

  const tax = await getTaxonomiesData();
  const animeId = tax.genres.find((g) => g.slug === 'anime')?.id || 39;

  const [moviesRes, seriesRes, animeMoviesRes, animeSeriesRes, homeHtmlRes] = await Promise.all([
    fetchWithTimeout(`${WP_V2}/movies?_embed&genres_exclude=${animeId}&per_page=18`),
    fetchWithTimeout(`${WP_V2}/tvshows?_embed&genres_exclude=${animeId}&per_page=18`),
    fetchWithTimeout(`${WP_V2}/movies?_embed&genres=${animeId}&per_page=12`),
    fetchWithTimeout(`${WP_V2}/tvshows?_embed&genres=${animeId}&per_page=12`),
    fetchWithTimeout(`${SITE_BASE}/`),
  ]);

  const moviesRaw = moviesRes.ok ? ((await moviesRes.json()) as WpPostRaw[]) : [];
  const seriesRaw = seriesRes.ok ? ((await seriesRes.json()) as WpPostRaw[]) : [];
  const animeMoviesRaw = animeMoviesRes.ok ? ((await animeMoviesRes.json()) as WpPostRaw[]) : [];
  const animeSeriesRaw = animeSeriesRes.ok ? ((await animeSeriesRes.json()) as WpPostRaw[]) : [];

  const movies = moviesRaw.map((p) => wpPostToCard(p, animeId));
  const series = seriesRaw.map((p) => wpPostToCard(p, animeId));
  const anime = [...animeMoviesRaw, ...animeSeriesRaw]
    .map((p) => ({ ...wpPostToCard(p, animeId), anime: true }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14);

  const allWp = [...movies, ...series, ...anime];
  let featured: CardItem[] = [];
  let slider: CardItem[] = [];
  let updates: CardItem[] = [];

  const homeHtmlText = homeHtmlRes.ok ? await homeHtmlRes.text().catch(() => '') : '';

  if (homeHtmlText) {
    const featStart = homeHtmlText.indexOf('<h2>Featured</h2>');
    const latestMovStart = homeHtmlText.indexOf('<h2>Latest Movies</h2>');
    if (featStart !== -1 && latestMovStart > featStart) {
      featured = await resolveIdsForCards(
        parseHomepageSectionCards(homeHtmlText.slice(featStart, latestMovStart)),
        allWp,
      );
    }

    const heroStart =
      homeHtmlText.indexOf('class="hero-slider"') !== -1
        ? homeHtmlText.indexOf('class="hero-slider"')
        : homeHtmlText.indexOf('class="sl-track"');
    const slEndIdx = featStart !== -1 ? featStart : homeHtmlText.length;
    if (heroStart !== -1) {
      const slChunk = homeHtmlText.slice(heroStart, slEndIdx);
      const slideRegex = /<div\s+class="slide"[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/div>/gi;
      const legacySlideRegex = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      const activeRegex = slChunk.includes('class="slide"') ? slideRegex : legacySlideRegex;
      let sm: RegExpExecArray | null;
      while ((sm = activeRegex.exec(slChunk)) !== null) {
        const href = sanitizeUrl(sm[1]);
        const inner = sm[2];
        const imgMatch =
          inner.match(/<img[^>]+src="([^"]+)"/i) ||
          inner.match(/<img[^>]+data-src="([^"]+)"/i) ||
          inner.match(/url\(['"]?([^'")]+)['"]?\)/i);
        const typeBadge = stripTags(inner.match(/<em>([\s\S]*?)<\/em>/i)?.[1] || '').toUpperCase();
        const titleMatch = inner.match(/<b>([\s\S]*?)<\/b>/i);
        const yearSpan = stripTags(inner.match(/<div\s+class="cap">[\s\S]*?<span>([\s\S]*?)<\/span>/i)?.[1] || '');
        const title = titleMatch ? stripTags(titleMatch[1]) : '';
        if (!href || !title) continue;
        const meta = extractTitleMeta(title);
        const wpMatch = allWp.find((w) => w.web_url?.replace(/\/$/, '') === href.replace(/\/$/, ''));
        const slideImg = sanitizeUrl(imgMatch ? imgMatch[1] : '');
        const isSeries = typeBadge === 'SERIES' || href.includes('/tvshows/');
        slider.push({
          id: wpMatch?.id || 0,
          type: isSeries ? 'tvshows' : 'movies',
          anime: wpMatch?.anime || false,
          title,
          poster: wpMatch?.poster || slideImg,
          backdrop: slideImg || wpMatch?.poster || '',
          year: yearSpan.match(/\b(19\d{2}|20\d{2})\b/)?.[1] || meta.year,
          rating: wpMatch?.rating || '',
          quality: wpMatch?.quality || meta.quality || 'WEB-DL',
          language: wpMatch?.language || meta.language,
          soon: false,
          date: wpMatch?.date || '',
          web_url: href,
        });
      }
    }

    updates = parseSidebarUpdates(homeHtmlText, allWp);
  }

  if (featured.length === 0) featured = movies.slice(0, 10);
  if (slider.length === 0) slider = featured.slice(0, 5).map((item) => ({ ...item, backdrop: item.backdrop || item.poster }));
  if (updates.length === 0) {
    updates = [...movies, ...series]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }

  if (homeHtmlText) {
    const parsedAll = parseHomepageSectionCards(homeHtmlText);
    const ratingByUrl = new Map<string, { rating: string; quality: string }>();
    for (const p of parsedAll) {
      if (p.web_url) {
        ratingByUrl.set(p.web_url.replace(/\/$/, ''), {
          rating: p.rating,
          quality: p.quality,
        });
      }
    }
    const enrich = (list: CardItem[]) =>
      list.map((c) => {
        const hit = c.web_url ? ratingByUrl.get(c.web_url.replace(/\/$/, '')) : undefined;
        return hit
          ? {
              ...c,
              rating: c.rating || hit.rating,
              quality: hit.quality || c.quality,
            }
          : c;
      });
    const result: HomeResponse = {
      slider: enrich(slider),
      featured: enrich(featured),
      movies: enrich(movies),
      series: enrich(series),
      anime: enrich(anime),
      updates: enrich(updates),
    };
    setCached(cacheKey, result);
    return result;
  }

  const fallbackResult: HomeResponse = {
    slider,
    featured,
    movies,
    series,
    anime,
    updates,
  };
  setCached(cacheKey, fallbackResult);
  return fallbackResult;
}

async function getListData(query: Record<string, string>): Promise<ListResponse> {
  const type = query.type || 'all';
  const subtype = query.subtype || 'all'; // used when type === 'anime'
  const q = (query.q || '').trim().slice(0, 80);
  const genre = (query.genre || '').trim();
  const collection = (query.collection || '').trim();
  const year = (query.year || '').trim();
  const letterRaw = (query.letter || '').trim().toUpperCase().slice(0, 1);
  const letter = letterRaw === '#' || /^[A-Z]$/.test(letterRaw) ? letterRaw : '';
  const sort = letter ? 'title' : query.sort || 'latest';
  const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
  const perPage = Math.min(40, Math.max(1, parseInt(query.per_page || '24', 10) || 24));

  const cacheKey = `list:${type}:${subtype}:${q}:${genre}:${collection}:${year}:${letter}:${sort}:${page}:${perPage}`;
  const cached = getCached<ListResponse>(cacheKey);
  if (cached) return cached;

  const qs = new URLSearchParams({
    type: type === 'anime' && subtype !== 'all' ? subtype : type,
    q,
    genre: type === 'anime' ? 'anime' : genre,
    collection,
    year,
    letter,
    sort,
    page: String(page),
    per_page: String(perPage),
  });
  if (!letter && subtype === 'all') {
    const primary = await tryPrimaryApi<ListResponse>(`/list?${qs.toString()}`);
    if (primary) {
      setCached(cacheKey, primary);
      return primary;
    }
  }

  const tax = await getTaxonomiesData();
  const genreTerm = genre ? tax.genres.find((g) => g.slug === genre) : undefined;
  const catTerm = collection ? tax.categories.find((c) => c.slug === collection) : undefined;
  const animeTerm = tax.genres.find((g) => g.slug === 'anime');
  const animeId = animeTerm?.id || 39;

  // When letter filter is active, fetch a broader title-sorted batch and slice accurately
  const fetchLimit = letter ? 100 : perPage;
  const params = new URLSearchParams({
    _embed: '1',
    per_page: String(fetchLimit),
    page: letter ? '1' : String(page),
  });
  if (q) params.set('search', q);
  if (genreTerm) params.set('genres', String(genreTerm.id));
  if (catTerm) params.set('collections', String(catTerm.id));
  if (sort === 'title') {
    params.set('orderby', 'title');
    params.set('order', 'asc');
  } else {
    params.set('orderby', 'date');
    params.set('order', 'desc');
  }

  async function fetchType(
    endpoint: 'movies' | 'tvshows',
    extraGenreId?: number,
    excludeAnime = false,
  ) {
    const p = new URLSearchParams(params);
    if (extraGenreId && !p.has('genres')) {
      p.set('genres', String(extraGenreId));
    }
    if (excludeAnime && !p.has('genres')) {
      p.set('genres_exclude', String(animeId));
    }
    const res = await fetchWithTimeout(`${WP_V2}/${endpoint}?${p.toString()}`);
    if (!res.ok) return { items: [] as CardItem[], total: 0, pages: 1 };
    const total = parseInt(res.headers.get('X-WP-Total') || '0', 10) || 0;
    const pages = parseInt(res.headers.get('X-WP-TotalPages') || '1', 10) || 1;
    const raw = (await res.json()) as WpPostRaw[];
    return {
      items: raw.map((item) => wpPostToCard(item, animeId)),
      total,
      pages,
    };
  }

  let items: CardItem[] = [];
  let total = 0;
  let pages = 1;

  if (type === 'movies' && !letter) {
    const r = await fetchType('movies', undefined, !genre && !collection);
    items = r.items;
    total = r.total;
    pages = r.pages;
  } else if (type === 'tvshows' && !letter) {
    const r = await fetchType('tvshows', undefined, !genre && !collection);
    items = r.items;
    total = r.total;
    pages = r.pages;
  } else if (type === 'anime' && subtype === 'movies') {
    const r = await fetchType('movies', animeId);
    items = r.items;
    total = r.total;
    pages = r.pages;
  } else if (type === 'anime' && subtype === 'tvshows') {
    const r = await fetchType('tvshows', animeId);
    items = r.items;
    total = r.total;
    pages = r.pages;
  } else {
    const animeFilter = type === 'anime' ? animeId : undefined;
    if (!letter) {
      const half = Math.ceil(perPage / 2);
      params.set('per_page', String(half));
    }
    const wantMovies = type !== 'tvshows';
    const wantSeries = type !== 'movies';
    const [m, s] = await Promise.all([
      wantMovies ? fetchType('movies', animeFilter) : Promise.resolve({ items: [], total: 0, pages: 1 }),
      wantSeries ? fetchType('tvshows', animeFilter) : Promise.resolve({ items: [], total: 0, pages: 1 }),
    ]);
    items = [...m.items, ...s.items].sort((a, b) =>
      sort === 'title' ? a.title.localeCompare(b.title) : b.date.localeCompare(a.date),
    );
    total = m.total + s.total;
    pages = Math.max(m.pages, s.pages);
  }

  if (letter) {
    items = items.filter((item) => {
      const firstChar = (item.title || '').trim().charAt(0);
      if (letter === '#') {
        return !/^[A-Za-z]/.test(firstChar);
      }
      return firstChar.toUpperCase() === letter;
    });
    total = items.length;
    pages = Math.max(1, Math.ceil(total / perPage));
    const offset = (page - 1) * perPage;
    items = items.slice(offset, offset + perPage);
  }

  if (year && /^\d{4}$/.test(year)) {
    items = items.filter((item) => item.year === year || item.title.includes(year));
  }

  const result: ListResponse = {
    page,
    pages,
    total,
    items,
  };
  setCached(cacheKey, result);
  return result;
}

async function resolveIdBySlugUrl(url: string): Promise<number> {
  const clean = url.replace(/\/$/, '');
  const slug = clean.split('/').pop() || '';
  if (!slug) return 0;
  const endpoint = clean.includes('/tvshows/') ? 'tvshows' : 'movies';
  try {
    const res = await fetchWithTimeout(`${WP_V2}/${endpoint}?slug=${encodeURIComponent(slug)}`, 5000);
    if (!res.ok) return 0;
    const arr = (await res.json()) as Array<{ id: number }>;
    return arr[0]?.id || 0;
  } catch {
    return 0;
  }
}

async function getItemDetail(idOrSlug: string, typeHint?: string): Promise<ItemDetail | null> {
  const cacheKey = `item:${idOrSlug}:${typeHint || ''}`;
  const cached = getCached<ItemDetail>(cacheKey);
  if (cached) return cached;

  if (/^\d+$/.test(idOrSlug)) {
    const primary = await tryPrimaryApi<ItemDetail>(`/item/${idOrSlug}`);
    if (primary) {
      setCached(cacheKey, primary);
      return primary;
    }
  }

  let wpPost: WpPostRaw | null = null;
  if (/^\d+$/.test(idOrSlug)) {
    const order: Array<'movies' | 'tvshows'> =
      typeHint === 'tvshows' ? ['tvshows', 'movies'] : ['movies', 'tvshows'];
    for (const ep of order) {
      const res = await fetchWithTimeout(`${WP_V2}/${ep}/${idOrSlug}?_embed`);
      if (res.ok) {
        wpPost = (await res.json()) as WpPostRaw;
        break;
      }
    }
  } else {
    const order: Array<'movies' | 'tvshows'> =
      typeHint === 'tvshows' ? ['tvshows', 'movies'] : ['movies', 'tvshows'];
    for (const ep of order) {
      const res = await fetchWithTimeout(
        `${WP_V2}/${ep}?slug=${encodeURIComponent(idOrSlug)}&_embed`,
      );
      if (res.ok) {
        const list = (await res.json()) as WpPostRaw[];
        if (list[0]) {
          wpPost = list[0];
          break;
        }
      }
    }
  }

  if (!wpPost) return null;

  const baseCard = wpPostToCard(wpPost);
  const terms = wpPost._embedded?.['wp:term']?.flat() || [];
  const genres: NamedSlug[] = terms
    .filter((t) => t.taxonomy === 'genres')
    .map((t) => ({ name: decodeEntities(t.name), slug: t.slug }));
  const categories: NamedSlug[] = terms
    .filter((t) => t.taxonomy === 'collections')
    .map((t) => ({ name: decodeEntities(t.name), slug: t.slug }));

  let plot = stripTags(wpPost.content?.rendered || '');
  let backdrop = baseCard.poster;
  let runtime = '';
  let director = '';
  let cast = '';
  let original = '';
  let rating = baseCard.rating;
  let language = baseCard.language;
  let year = baseCard.year;
  const screenshots: string[] = [];
  let trailer = '';
  let trailerEmbed = '';
  const people: PersonInfo[] = [];
  const servers: ServerSource[] = [];
  let links: DownloadLink[] = [];
  let related: CardItem[] = [];

  if (wpPost.link) {
    try {
      const pageRes = await fetchWithTimeout(wpPost.link, 8000);
      if (pageRes.ok) {
        const html = await pageRes.text();

        const pgdMatch = html.match(/--pgd:url\(['"]?([^'")]+)['"]?\)/i);
        if (pgdMatch && isSafeHttpUrl(pgdMatch[1])) backdrop = pgdMatch[1];

        const chipRating = html.match(/class="chip rate"[\s\S]*?<b>([\d.]+)<\/b>/i);
        if (chipRating) rating = chipRating[1];

        const chipMatches = html.match(/<span class="chip">[\s\S]*?<\/span>/gi) || [];
        for (const chip of chipMatches) {
          const text = stripTags(chip);
          if (/^\d{4}$/.test(text)) year = text;
          else if (/\bmin\b/i.test(text)) runtime = text;
          else if (text && !language) language = text;
        }

        const otlRegex = /<div class="otl">\s*<span>([\s\S]*?)<\/span>\s*<span>([\s\S]*?)<\/span>\s*<\/div>/gi;
        let otlMatch: RegExpExecArray | null;
        while ((otlMatch = otlRegex.exec(html)) !== null) {
          const label = stripTags(otlMatch[1]).toLowerCase();
          const val = stripTags(otlMatch[2]);
          if (label.includes('original')) original = val;
          else if (label.includes('director') || label.includes('creator')) director = val;
          else if (label.includes('language')) language = val;
          else if (label.includes('year')) year = val;
          else if (label.includes('cast')) cast = val;
        }

        const shotRegex = /<div class="shot">\s*<img[^>]+src="([^"]+)"/gi;
        let shMatch: RegExpExecArray | null;
        while ((shMatch = shotRegex.exec(html)) !== null) {
          const shotUrl = sanitizeUrl(shMatch[1]);
          if (shotUrl && !screenshots.includes(shotUrl)) {
            screenshots.push(shotUrl);
          }
        }

        // Parse #tp-watch .srv button[data-src] for exact server names & URLs
        const watchIdx = html.indexOf('id="tp-watch"');
        if (watchIdx !== -1) {
          const watchEnd = html.indexOf('</div>\n\t<?php', watchIdx);
          const watchChunk = html.slice(watchIdx, watchEnd !== -1 ? watchEnd : watchIdx + 6000);
          const btnRegex = /<button[^>]+data-src="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gi;
          let bm: RegExpExecArray | null;
          while ((bm = btnRegex.exec(watchChunk)) !== null) {
            const src = sanitizeUrl(bm[1]);
            const name = stripTags(bm[2]) || `Server ${servers.length + 1}`;
            if (src && !servers.some((s) => s.url === src)) {
              servers.push({ name, url: src });
            }
          }
        }

        // Fallback/supplement iframe parsing (including trailer)
        const iframeRegex = /<iframe[^>]+src="([^"]+)"/gi;
        let ifMatch: RegExpExecArray | null;
        while ((ifMatch = iframeRegex.exec(html)) !== null) {
          const src = sanitizeUrl(ifMatch[1]);
          if (!src) continue;
          if (/youtube\.com\/embed\/([a-zA-Z0-9_-]+)/i.test(src)) {
            trailerEmbed = src;
            const ytId = src.match(/embed\/([a-zA-Z0-9_-]+)/i)?.[1];
            if (ytId) trailer = `https://youtu.be/${ytId}`;
          } else if (!servers.some((s) => s.url === src)) {
            servers.push({ name: `Server ${servers.length + 1}`, url: src });
          }
        }

        // Parse people inside #tp-cast (supporting Creator & Director headers matching single.php)
        const castStart = html.indexOf('id="tp-cast"');
        if (castStart !== -1) {
          const castEnd = html.indexOf('id="links"', castStart);
          const castChunk = html.slice(castStart, castEnd !== -1 ? castEnd : castStart + 12000);
          const ulRegex = /(?:<h2[^>]*>([\s\S]*?)<\/h2>)?\s*<ul class="ppl">([\s\S]*?)<\/ul>/gi;
          let um: RegExpExecArray | null;
          let parsedSections = false;
          while ((um = ulRegex.exec(castChunk)) !== null) {
            parsedSections = true;
            const heading = stripTags(um[1] || '').toLowerCase();
            const isDirHeading = /^(dir|cre)/i.test(heading);
            const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
            let pm: RegExpExecArray | null;
            while ((pm = liRegex.exec(um[2])) !== null) {
              const block = pm[1];
              const photo = sanitizeUrl(block.match(/<img[^>]+src="([^"]+)"/i)?.[1] || '');
              const name = stripTags(block.match(/<b>([\s\S]*?)<\/b>/i)?.[1] || '');
              const role = stripTags(block.match(/<small>([\s\S]*?)<\/small>/i)?.[1] || block.match(/<span>([\s\S]*?)<\/span>/i)?.[1] || '');
              if (name) {
                people.push({
                  name,
                  role,
                  photo,
                  group: isDirHeading || /^(dir|cre)/i.test(role) ? 'director' : 'cast',
                });
              }
            }
          }
          if (!parsedSections) {
            const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
            let pm: RegExpExecArray | null;
            while ((pm = liRegex.exec(castChunk)) !== null) {
              const block = pm[1];
              const photo = sanitizeUrl(block.match(/<img[^>]+src="([^"]+)"/i)?.[1] || '');
              const name = stripTags(block.match(/<b>([\s\S]*?)<\/b>/i)?.[1] || '');
              const role = stripTags(block.match(/<span>([\s\S]*?)<\/span>/i)?.[1] || '');
              if (name) {
                people.push({
                  name,
                  role,
                  photo,
                  group: /^(dir|cre)/i.test(role) ? 'director' : 'cast',
                });
              }
            }
          }
        }

        // Parse download links inside table.lt (preserving .qh quality header rows)
        const linksIdx = html.indexOf('class="lt"');
        if (linksIdx !== -1) {
          const tableEnd = html.indexOf('</table>', linksIdx);
          const tableChunk = html.slice(linksIdx, tableEnd !== -1 ? tableEnd : linksIdx + 24000);
          const rowRegex = /<tr([^>]*)>([\s\S]*?)<\/tr>/gi;
          let rm: RegExpExecArray | null;
          let activeQh = '';
          while ((rm = rowRegex.exec(tableChunk)) !== null) {
            const rowAttrs = rm[1] || '';
            const rowHtml = rm[2];
            if (/class="[^"]*qh[^"]*"/i.test(rowAttrs)) {
              activeQh = stripTags(rowHtml);
              continue;
            }
            const href = sanitizeUrl(rowHtml.match(/<a[^>]+href="([^"]+)"/i)?.[1] || '');
            if (!href) continue;
            const label = stripTags(rowHtml.match(/<a[^>]*>([\s\S]*?)<\/a>/i)?.[1] || 'Download');
            const tds = Array.from(rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)).map((m) =>
              stripTags(m[1]),
            );
            links.push({
              label: label || 'Download',
              url: href,
              quality: tds[1] || '',
              lang: tds[2] || '',
              size: tds[3] && tds[3] !== '----' ? tds[3] : '',
              qualityGroup: activeQh || undefined,
            });
          }
        }

        // Parse related items inside .sims
        const simsIdx = html.indexOf('class="sims"');
        if (simsIdx !== -1) {
          const simsChunk = html.slice(simsIdx, simsIdx + 8000);
          const simRegex = /<div class="sm c">\s*<a href="([^"]+)"[^>]*title="([^"]*)"[\s\S]*?<img[^>]+src="([^"]+)"/gi;
          let sm: RegExpExecArray | null;
          const rawSim: CardItem[] = [];
          while ((sm = simRegex.exec(simsChunk)) !== null) {
            const url = sanitizeUrl(sm[1]);
            const title = decodeEntities(sm[2]);
            const poster = sanitizeUrl(sm[3]);
            if (!url) continue;
            const meta = extractTitleMeta(title);
            rawSim.push({
              id: 0,
              type: url.includes('/tvshows/') ? 'tvshows' : 'movies',
              anime: false,
              title,
              poster,
              year: meta.year,
              rating: '',
              quality: meta.quality || 'WEB-DL',
              language: meta.language,
              soon: false,
              date: '',
              web_url: url,
            });
          }
          related = rawSim.slice(0, 10);
        }
      }
    } catch {
      // keep WP API fields even if HTML scrape fails
    }
  }

  links = sortLinksLikeTheme(links, baseCard.type === 'tvshows');

  const detail: ItemDetail = {
    ...baseCard,
    year,
    rating,
    language,
    soon: links.length === 0 && servers.length === 0,
    plot,
    original,
    runtime,
    director,
    cast,
    genres,
    categories,
    backdrop,
    screenshots,
    trailer,
    trailer_embed: trailerEmbed,
    people,
    servers,
    links,
    web_url: sanitizeUrl(wpPost.link || ''),
    related,
  };

  setCached(cacheKey, detail, 120_000);
  return detail;
}

async function getPostComments(postId: number): Promise<CommentItem[]> {
  const cacheKey = `comments:${postId}`;
  const cached = getCached<CommentItem[]>(cacheKey);
  if (cached) return cached;

  const res = await fetchWithTimeout(`${WP_V2}/comments?post=${postId}&per_page=30&orderby=date&order=desc`, 6000);
  if (!res.ok) return [];
  const raw = (await res.json()) as Array<{
    id: number;
    author_name?: string;
    date?: string;
    content?: { rendered?: string };
    author_avatar_urls?: Record<string, string>;
  }>;

  const items: CommentItem[] = raw.map((c) => ({
    id: c.id,
    author: decodeEntities(c.author_name || 'Visitor'),
    date: c.date ? new Date(c.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
    content: stripTags(c.content?.rendered || ''),
    avatar: sanitizeUrl(c.author_avatar_urls?.['48'] || ''),
  }));

  setCached(cacheKey, items, 30_000);
  return items;
}

async function getAppPageInfo(): Promise<AppPageInfo> {
  const cacheKey = 'app_info';
  const cached = getCached<AppPageInfo>(cacheKey);
  if (cached) return cached;

  const res = await fetchWithTimeout(`${SITE_BASE}/app/`, 8000);
  const html = res.ok ? await res.text().catch(() => '') : '';

  const name = stripTags(html.match(/<div class="ap-hd">[\s\S]*?<h1>([\s\S]*?)<\/h1>/i)?.[1] || 'IMWBD');
  const developer = stripTags(html.match(/<dt>Developer<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)?.[1] || 'IMWBD');
  const version = stripTags(html.match(/<small>Version<\/small>\s*<b>([\s\S]*?)<\/b>/i)?.[1] || '1.0.0');
  const size = stripTags(html.match(/<small>File size<\/small>\s*<b>([\s\S]*?)<\/b>/i)?.[1] || '');
  const android = stripTags(html.match(/<small>Requires<\/small>\s*<b>Android\s*([\s\S]*?)<\/b>/i)?.[1] || '7.0+');
  const updated = stripTags(html.match(/<dt>Updated<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)?.[1] || '');
  const downloadsStr = stripTags(html.match(/<dt>Downloads<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)?.[1] || '0');
  const downloads = parseInt(downloadsStr.replace(/[^\d]/g, ''), 10) || 0;

  const apk = sanitizeUrl(html.match(/<a class="ap-btn" href="([^"]+)"/i)?.[1] || `${SITE_BASE}/?imwbd_app_dl=1`);
  const telegram = sanitizeUrl(html.match(/href="(https?:\/\/t\.me\/[^"]+)"/i)?.[1] || '');
  const facebook = sanitizeUrl(html.match(/href="(https?:\/\/(?:www\.)?facebook\.com\/[^"]+)"/i)?.[1] || '');

  const avg = parseFloat(html.match(/<div class="ap-big">\s*<b>([\d.]+)<\/b>/i)?.[1] || '0') || 0;
  const count = parseInt(html.match(/<div class="ap-big">[\s\S]*?<small>(\d+)/i)?.[1] || '0', 10) || 0;
  const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const barRegex = /<div class="ap-bar"><span>(\d)\s*★<\/span>[\s\S]*?<em>(\d+)<\/em><\/div>/gi;
  let bm: RegExpExecArray | null;
  while ((bm = barRegex.exec(html)) !== null) {
    const star = parseInt(bm[1], 10);
    if (star >= 1 && star <= 5) dist[star] = parseInt(bm[2], 10) || 0;
  }

  const reviews: AppReviewItem[] = [];
  const rvRegex = /<article class="ap-rv" data-r="(\d+)" data-t="(\d+)">[\s\S]*?<b>([\s\S]*?)<\/b>[\s\S]*?<small>([\s\S]*?)<\/small><\/div>([\s\S]*?)<\/div>\s*<\/article>/gi;
  let rm: RegExpExecArray | null;
  while ((rm = rvRegex.exec(html)) !== null) {
    const textMatch = rm[5].match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    reviews.push({
      rating: parseInt(rm[1], 10) || 5,
      ts: parseInt(rm[2], 10) || 0,
      name: stripTags(rm[3]),
      date: stripTags(rm[4]),
      text: textMatch ? stripTags(textMatch[1]) : '',
    });
  }

  const info: AppPageInfo = {
    name,
    developer,
    version,
    size,
    android,
    updated,
    downloads,
    apk,
    download_page: `${SITE_BASE}/app/`,
    telegram,
    facebook,
    stats: { count, avg, dist },
    reviews,
  };

  setCached(cacheKey, info, 120_000);
  return info;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Auth routes (server-side verification; WP Admin email grants 'admin' role badge, never admin panel access)
  app.post('/api/auth/login', handleLogin);
  app.post('/api/auth/register', handleRegister);
  app.get('/api/auth/me', handleGetMe);
  app.post('/api/auth/logout', (_req, res) => res.json({ ok: true }));

  app.get('/api/imwbd/config', async (_req, res) => {
    try {
      const data = await getConfigData();
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: 'Unable to load config.', detail: String(err) });
    }
  });

  app.get('/api/imwbd/home', async (_req, res) => {
    try {
      const data = await getHomeData();
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: 'Unable to load catalog from IMWBD.', detail: String(err) });
    }
  });

  app.get('/api/imwbd/updates', async (_req, res) => {
    try {
      const home = await getHomeData();
      res.json({ items: home.updates || [] });
    } catch (err) {
      res.status(502).json({ error: 'Unable to load updates.', detail: String(err) });
    }
  });

  app.get('/api/imwbd/list', async (req, res) => {
    try {
      const query: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.query)) {
        if (typeof v === 'string') query[k] = v;
      }
      const data = await getListData(query);
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: 'Unable to load list from IMWBD.', detail: String(err) });
    }
  });

  app.get('/api/imwbd/taxonomies', async (_req, res) => {
    try {
      const data = await getTaxonomiesData();
      res.json(data);
    } catch (err) {
      res.status(502).json({ error: 'Unable to load genres and categories.', detail: String(err) });
    }
  });

  app.get('/api/imwbd/item/:id', async (req, res) => {
    try {
      const rawId = req.params.id;
      const typeHint = typeof req.query.type === 'string' ? req.query.type : undefined;
      const webUrl = typeof req.query.url === 'string' ? req.query.url : undefined;

      let targetId = rawId;
      if ((rawId === '0' || !rawId) && webUrl) {
        if (!isSafeHttpUrl(webUrl) || !webUrl.startsWith(SITE_BASE)) {
          return res.status(400).json({ error: 'Invalid item URL.' });
        }
        const resolved = await resolveIdBySlugUrl(webUrl);
        if (resolved > 0) targetId = String(resolved);
        else {
          const slug = webUrl.replace(/\/$/, '').split('/').pop() || '';
          targetId = slug;
        }
      }

      const detail = await getItemDetail(targetId, typeHint);
      if (!detail) {
        return res.status(404).json({ code: 'imwbd_not_found', message: 'Title not found.' });
      }
      res.json(detail);
    } catch (err) {
      res.status(502).json({ error: 'Unable to load title details.', detail: String(err) });
    }
  });

  app.get('/api/imwbd/comments/:id', async (req, res) => {
    const postId = parseInt(req.params.id, 10);
    if (!Number.isFinite(postId) || postId <= 0) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }
    try {
      const items = await getPostComments(postId);
      res.json({ items });
    } catch (err) {
      res.status(502).json({ error: 'Unable to load comments.', detail: String(err) });
    }
  });

  app.post('/api/imwbd/comments/:id', async (req, res) => {
    const postId = parseInt(req.params.id, 10);
    if (!Number.isFinite(postId) || postId <= 0) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }

    const authUser = verifyBearerToken(req.headers.authorization);
    const author = authUser?.name || (typeof req.body?.author === 'string' ? req.body.author.trim() : '');
    const email = authUser?.email || (typeof req.body?.email === 'string' ? req.body.email.trim() : '');
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

    if (author.length < 2 || author.length > 60) {
      return res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (content.length < 2 || content.length > 1000) {
      return res.status(400).json({ error: 'Comment must be between 2 and 1000 characters.' });
    }

    try {
      const form = new URLSearchParams({
        comment_post_ID: String(postId),
        comment_parent: '0',
        author,
        email,
        comment: content,
        submit: 'Post Comment',
      });
      const wpRes = await fetch(`${SITE_BASE}/wp-comments-post.php`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Cookie: 'hc_js_gate=1',
          'User-Agent': 'IMWBD-App/2.0',
        },
        body: form.toString(),
      });
      if (wpRes.status === 302 || wpRes.status === 200) {
        memoryCache.delete(`comments:${postId}`);
        return res.json({
          ok: true,
          message: 'Comment submitted. It will appear after moderation if required.',
        });
      }
      const errHtml = await wpRes.text().catch(() => '');
      const cleanErr = stripTags(errHtml).slice(0, 180) || 'Unable to post comment right now.';
      return res.status(400).json({ error: cleanErr });
    } catch {
      return res.status(502).json({ error: 'Unable to submit comment to IMWBD.' });
    }
  });

  app.get('/api/imwbd/app-info', async (_req, res) => {
    try {
      const info = await getAppPageInfo();
      res.json(info);
    } catch (err) {
      res.status(502).json({ error: 'Unable to load app page info.', detail: String(err) });
    }
  });

  app.post('/api/imwbd/app-review', async (req, res) => {
    const authUser = verifyBearerToken(req.headers.authorization);
    const rating = Number(req.body?.rating || 0);
    const name = (authUser?.name || (typeof req.body?.name === 'string' ? req.body.name.trim() : '')).slice(0, 40);
    const review = typeof req.body?.review === 'string' ? req.body.review.trim().slice(0, 600) : '';

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Please select a star rating (1–5).' });
    }
    if (name.length < 1) {
      return res.status(400).json({ error: 'Please enter your name.' });
    }

    try {
      const form = new URLSearchParams({
        action: 'imwbd_app_review',
        rating: String(rating),
        name,
        review,
      });
      const wpRes = await fetch(`${SITE_BASE}/wp-admin/admin-ajax.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Cookie: 'hc_js_gate=1',
          'User-Agent': 'IMWBD-App/2.0',
        },
        body: form.toString(),
      });
      const json = (await wpRes.json().catch(() => null)) as {
        success?: boolean;
        data?: { msg?: string };
      } | null;
      if (json && json.success) {
        memoryCache.delete('app_info');
        return res.json({ ok: true, message: json.data?.msg || 'Thank you for your review!' });
      }
      return res.status(400).json({ error: json?.data?.msg || 'Could not submit rating.' });
    } catch {
      return res.status(502).json({ error: 'Unable to submit review right now.' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-hmr-websocket-client',
          transform(code, id) {
            if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
              const target = 'const createWebSocketModuleRunnerTransport = (options) => {';
              if (code.includes(target)) {
                return {
                  code: code.replace(
                    target,
                    'const createWebSocketModuleRunnerTransport = () => ({ async connect() {}, disconnect() {}, send() {} });\nconst _disabledCreateWebSocketModuleRunnerTransport = (options) => {'
                  ),
                  map: null,
                };
              }
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`IMWBD server running at http://localhost:${port}`);
  });
}

startServer();
