import { CapacitorCookies, CapacitorHttp } from '@capacitor/core';
import type { HttpResponse } from '@capacitor/core';
import type {
  AppPageInfo,
  AppReviewItem,
  AuthUser,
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
} from '../types/imwbd.ts';

const SITE_BASE = 'https://imwbd.zhlaundry.com';
const API_V1 = `${SITE_BASE}/wp-json/imwbd/v1`;
const WP_V2 = `${SITE_BASE}/wp-json/wp/v2`;
const LOCAL_USERS_KEY = 'imwbd_native_users_v1';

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

function getHeader(headers: Record<string, string> | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return v;
  }
  return '';
}

async function httpGet(url: string, timeoutMs = 9000): Promise<HttpResponse> {
  return CapacitorHttp.request({
    url,
    method: 'GET',
    connectTimeout: timeoutMs,
    readTimeout: timeoutMs,
    headers: {
      'User-Agent': 'IMWBD-App/2.0',
      Accept: 'application/json, text/html;q=0.9',
      Cookie: 'hc_js_gate=1',
    },
  });
}

async function tryPrimaryApi<T>(endpoint: string): Promise<T | null> {
  try {
    const res = await httpGet(`${API_V1}${endpoint}`, 4500);
    if (res.status < 200 || res.status >= 300) return null;
    if (typeof res.data === 'object' && res.data !== null) {
      return res.data as T;
    }
    if (typeof res.data === 'string' && res.data.trim().startsWith('{')) {
      return JSON.parse(res.data) as T;
    }
    return null;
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

function parseJsonData<T>(res: HttpResponse, fallback: T): T {
  if (res.status < 200 || res.status >= 300) return fallback;
  if (typeof res.data === 'string') {
    try {
      return JSON.parse(res.data) as T;
    } catch {
      return fallback;
    }
  }
  return (res.data as T) ?? fallback;
}

function parseTextData(res: HttpResponse): string {
  if (res.status < 200 || res.status >= 300) return '';
  return typeof res.data === 'string' ? res.data : JSON.stringify(res.data || '');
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

export async function nativeGetTaxonomies(): Promise<TaxonomiesResponse> {
  const primary = await tryPrimaryApi<TaxonomiesResponse>('/taxonomies');
  if (primary) return primary;

  const [genresRes, catsRes] = await Promise.all([
    httpGet(`${WP_V2}/genres?per_page=100`),
    httpGet(`${WP_V2}/collections?per_page=100`),
  ]);

  const rawGenres = parseJsonData<TaxonomyTerm[]>(genresRes, []);
  const rawCats = parseJsonData<TaxonomyTerm[]>(catsRes, []);

  return {
    genres: rawGenres
      .filter((g) => g.count > 0)
      .map((g) => ({ id: g.id, name: decodeEntities(g.name), slug: g.slug, count: g.count })),
    categories: rawCats
      .filter((c) => c.count > 0)
      .map((c) => ({ id: c.id, name: decodeEntities(c.name), slug: c.slug, count: c.count })),
  };
}

export async function nativeGetConfig(): Promise<ConfigResponse> {
  const [primary, homeHtmlRes, appHtmlRes] = await Promise.all([
    tryPrimaryApi<ConfigResponse>('/config'),
    httpGet(`${SITE_BASE}/`, 6000).catch(() => null),
    httpGet(`${SITE_BASE}/app/`, 6000).catch(() => null),
  ]);

  const homeHtml = homeHtmlRes ? parseTextData(homeHtmlRes) : '';
  const appHtml = appHtmlRes ? parseTextData(appHtmlRes) : '';

  const footerNotice = homeHtml
    ? stripTags(homeHtml.match(/<footer class="ft">[\s\S]*?<p>([\s\S]*?)<\/p>/i)?.[1] || '')
    : '';
  const footerEmail = homeHtml
    ? (homeHtml.match(/href="mailto:([^"]+)"/i)?.[1] || '').trim()
    : '';

  const appVersion = appHtml.match(/<small>Version<\/small>\s*<b>([^<]+)<\/b>/i)?.[1]?.trim() || '2.0.0';
  const appSize = appHtml.match(/<small>File size<\/small>\s*<b>([^<]+)<\/b>/i)?.[1]?.trim() || '';
  const appAndroid = appHtml.match(/<small>Requires<\/small>\s*<b>Android\s*([^<]+)<\/b>/i)?.[1]?.trim() || '7.0+';
  const appUpdated = appHtml.match(/<dt>Updated<\/dt>\s*<dd>([^<]+)<\/dd>/i)?.[1]?.trim() || '';
  const telegram = sanitizeUrl(appHtml.match(/href="(https?:\/\/t\.me\/[^"]+)"/i)?.[1] || '');
  const facebook = sanitizeUrl(appHtml.match(/href="(https?:\/\/(?:www\.)?facebook\.com\/[^"]+)"/i)?.[1] || '');

  if (primary) {
    return {
      ...primary,
      footer_email: primary.footer_email || footerEmail || 'contact@imwbd.com',
      footer_notice: primary.footer_notice || footerNotice,
      menu_sections: primary.menu_sections || DEFAULT_MENU_SECTIONS,
    };
  }

  return {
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
      'IMWBD.com does not rip or host any files on its servers. All contents are hosted on third-party websites.',
    menu_sections: DEFAULT_MENU_SECTIONS,
  };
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

function resolveIdsForCards(cards: CardItem[], wpItems: CardItem[]): CardItem[] {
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

export async function nativeGetHome(): Promise<HomeResponse> {
  const primary = await tryPrimaryApi<HomeResponse>('/home');
  if (primary) return primary;

  const tax = await nativeGetTaxonomies();
  const animeId = tax.genres.find((g) => g.slug === 'anime')?.id || 39;

  const [moviesRes, seriesRes, animeMoviesRes, animeSeriesRes, homeHtmlRes] = await Promise.all([
    httpGet(`${WP_V2}/movies?_embed&genres_exclude=${animeId}&per_page=18`),
    httpGet(`${WP_V2}/tvshows?_embed&genres_exclude=${animeId}&per_page=18`),
    httpGet(`${WP_V2}/movies?_embed&genres=${animeId}&per_page=12`),
    httpGet(`${WP_V2}/tvshows?_embed&genres=${animeId}&per_page=12`),
    httpGet(`${SITE_BASE}/`),
  ]);

  const movies = parseJsonData<WpPostRaw[]>(moviesRes, []).map((p) => wpPostToCard(p, animeId));
  const series = parseJsonData<WpPostRaw[]>(seriesRes, []).map((p) => wpPostToCard(p, animeId));
  const anime = [...parseJsonData<WpPostRaw[]>(animeMoviesRes, []), ...parseJsonData<WpPostRaw[]>(animeSeriesRes, [])]
    .map((p) => ({ ...wpPostToCard(p, animeId), anime: true }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14);

  const allWp = [...movies, ...series, ...anime];
  let featured: CardItem[] = [];
  let slider: CardItem[] = [];
  let updates: CardItem[] = [];

  const homeHtmlText = parseTextData(homeHtmlRes);

  if (homeHtmlText) {
    const featStart = homeHtmlText.indexOf('<h2>Featured</h2>');
    const latestMovStart = homeHtmlText.indexOf('<h2>Latest Movies</h2>');
    if (featStart !== -1 && latestMovStart > featStart) {
      featured = resolveIdsForCards(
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
    updates = [...movies, ...series].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  }

  if (homeHtmlText) {
    const parsedAll = parseHomepageSectionCards(homeHtmlText);
    const ratingByUrl = new Map<string, { rating: string; quality: string }>();
    for (const p of parsedAll) {
      if (p.web_url) {
        ratingByUrl.set(p.web_url.replace(/\/$/, ''), { rating: p.rating, quality: p.quality });
      }
    }
    const enrich = (list: CardItem[]) =>
      list.map((c) => {
        const hit = c.web_url ? ratingByUrl.get(c.web_url.replace(/\/$/, '')) : undefined;
        return hit ? { ...c, rating: c.rating || hit.rating, quality: hit.quality || c.quality } : c;
      });
    return {
      slider: enrich(slider),
      featured: enrich(featured),
      movies: enrich(movies),
      series: enrich(series),
      anime: enrich(anime),
      updates: enrich(updates),
    };
  }

  return { slider, featured, movies, series, anime, updates };
}

export async function nativeGetList(query: Record<string, string>): Promise<ListResponse> {
  const type = query.type || 'all';
  const subtype = query.subtype || 'all';
  const q = (query.q || '').trim().slice(0, 80);
  const genre = (query.genre || '').trim();
  const collection = (query.collection || '').trim();
  const year = (query.year || '').trim();
  const letterRaw = (query.letter || '').trim().toUpperCase().slice(0, 1);
  const letter = letterRaw === '#' || /^[A-Z]$/.test(letterRaw) ? letterRaw : '';
  const sort = letter ? 'title' : query.sort || 'latest';
  const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
  const perPage = Math.min(40, Math.max(1, parseInt(query.per_page || '24', 10) || 24));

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
    if (primary) return primary;
  }

  const tax = await nativeGetTaxonomies();
  const genreTerm = genre ? tax.genres.find((g) => g.slug === genre) : undefined;
  const catTerm = collection ? tax.categories.find((c) => c.slug === collection) : undefined;
  const animeId = tax.genres.find((g) => g.slug === 'anime')?.id || 39;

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

  async function fetchType(endpoint: 'movies' | 'tvshows', extraGenreId?: number, excludeAnime = false) {
    const p = new URLSearchParams(params);
    if (extraGenreId && !p.has('genres')) p.set('genres', String(extraGenreId));
    if (excludeAnime && !p.has('genres')) p.set('genres_exclude', String(animeId));
    const res = await httpGet(`${WP_V2}/${endpoint}?${p.toString()}`);
    if (res.status < 200 || res.status >= 300) {
      return { items: [] as CardItem[], total: 0, pages: 1 };
    }
    const total = parseInt(getHeader(res.headers, 'X-WP-Total') || '0', 10) || 0;
    const pages = parseInt(getHeader(res.headers, 'X-WP-TotalPages') || '1', 10) || 1;
    const raw = parseJsonData<WpPostRaw[]>(res, []);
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
      params.set('per_page', String(Math.ceil(perPage / 2)));
    }
    const [m, s] = await Promise.all([
      type !== 'tvshows' ? fetchType('movies', animeFilter) : Promise.resolve({ items: [], total: 0, pages: 1 }),
      type !== 'movies' ? fetchType('tvshows', animeFilter) : Promise.resolve({ items: [], total: 0, pages: 1 }),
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
      if (letter === '#') return !/^[A-Za-z]/.test(firstChar);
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

  return { page, pages, total, items };
}

export async function nativeGetItemDetail(
  id: number,
  typeHint?: string,
  webUrl?: string,
): Promise<ItemDetail> {
  if (id > 0) {
    const primary = await tryPrimaryApi<ItemDetail>(`/item/${id}`);
    if (primary) return primary;
  }

  let targetSlug = '';
  if ((!id || id <= 0) && webUrl) {
    targetSlug = webUrl.replace(/\/$/, '').split('/').pop() || '';
  }

  let wpPost: WpPostRaw | null = null;
  const order: Array<'movies' | 'tvshows'> =
    typeHint === 'tvshows' ? ['tvshows', 'movies'] : ['movies', 'tvshows'];

  if (id > 0) {
    for (const ep of order) {
      const res = await httpGet(`${WP_V2}/${ep}/${id}?_embed`);
      if (res.status >= 200 && res.status < 300) {
        wpPost = parseJsonData<WpPostRaw | null>(res, null);
        if (wpPost) break;
      }
    }
  } else if (targetSlug) {
    for (const ep of order) {
      const res = await httpGet(`${WP_V2}/${ep}?slug=${encodeURIComponent(targetSlug)}&_embed`);
      if (res.status >= 200 && res.status < 300) {
        const list = parseJsonData<WpPostRaw[]>(res, []);
        if (list[0]) {
          wpPost = list[0];
          break;
        }
      }
    }
  }

  if (!wpPost) {
    throw new Error('Title not found.');
  }

  const baseCard = wpPostToCard(wpPost);
  const terms = wpPost._embedded?.['wp:term']?.flat() || [];
  const genres: NamedSlug[] = terms
    .filter((t) => t.taxonomy === 'genres')
    .map((t) => ({ name: decodeEntities(t.name), slug: t.slug }));
  const categories: NamedSlug[] = terms
    .filter((t) => t.taxonomy === 'collections')
    .map((t) => ({ name: decodeEntities(t.name), slug: t.slug }));

  const plot = stripTags(wpPost.content?.rendered || '');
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
      const pageRes = await httpGet(wpPost.link, 9000);
      const html = parseTextData(pageRes);
      if (html) {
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
          if (shotUrl && !screenshots.includes(shotUrl)) screenshots.push(shotUrl);
        }

        const watchIdx = html.indexOf('id="tp-watch"');
        if (watchIdx !== -1) {
          const watchChunk = html.slice(watchIdx, watchIdx + 6000);
          const btnRegex = /<button[^>]+data-src="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gi;
          let bm: RegExpExecArray | null;
          while ((bm = btnRegex.exec(watchChunk)) !== null) {
            const src = sanitizeUrl(bm[1]);
            const name = stripTags(bm[2]) || `Server ${servers.length + 1}`;
            if (src && !servers.some((s) => s.url === src)) servers.push({ name, url: src });
          }
        }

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
      // Keep WP API fields even if HTML scrape fails
    }
  }

  links = sortLinksLikeTheme(links, baseCard.type === 'tvshows');

  return {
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
}

export async function nativeGetComments(postId: number): Promise<CommentItem[]> {
  if (!postId || postId <= 0) return [];
  const res = await httpGet(`${WP_V2}/comments?post=${postId}&per_page=30&orderby=date&order=desc`, 6000);
  const raw = parseJsonData<
    Array<{
      id: number;
      author_name?: string;
      date?: string;
      content?: { rendered?: string };
      author_avatar_urls?: Record<string, string>;
    }>
  >(res, []);

  return raw.map((c) => ({
    id: c.id,
    author: decodeEntities(c.author_name || 'Visitor'),
    date: c.date
      ? new Date(c.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
      : '',
    content: stripTags(c.content?.rendered || ''),
    avatar: sanitizeUrl(c.author_avatar_urls?.['48'] || ''),
  }));
}

export async function nativePostComment(
  postId: number,
  payload: { author: string; email: string; content: string },
): Promise<{ ok: boolean; message: string }> {
  const form = new URLSearchParams({
    comment_post_ID: String(postId),
    comment_parent: '0',
    author: payload.author.trim(),
    email: payload.email.trim(),
    comment: payload.content.trim(),
    submit: 'Post Comment',
  });
  const res = await CapacitorHttp.request({
    url: `${SITE_BASE}/wp-comments-post.php`,
    method: 'POST',
    disableRedirects: true,
    connectTimeout: 8000,
    readTimeout: 8000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: 'hc_js_gate=1',
      'User-Agent': 'IMWBD-App/2.0',
    },
    data: form.toString(),
  });
  if (res.status === 302 || res.status === 200) {
    return {
      ok: true,
      message: 'Comment submitted. It will appear after moderation if required.',
    };
  }
  const cleanErr = stripTags(parseTextData(res)).slice(0, 180) || 'Unable to post comment right now.';
  throw new Error(cleanErr);
}

export async function nativeGetAppPageInfo(): Promise<AppPageInfo> {
  const res = await httpGet(`${SITE_BASE}/app/`, 8000);
  const html = parseTextData(res);

  const name = stripTags(html.match(/<div class="ap-hd">[\s\S]*?<h1>([\s\S]*?)<\/h1>/i)?.[1] || 'IMWBD');
  const developer = stripTags(html.match(/<dt>Developer<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)?.[1] || 'IMWBD');
  const version = stripTags(html.match(/<small>Version<\/small>\s*<b>([\s\S]*?)<\/b>/i)?.[1] || '2.0.0');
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
  const rvRegex =
    /<article class="ap-rv" data-r="(\d+)" data-t="(\d+)">[\s\S]*?<b>([\s\S]*?)<\/b>[\s\S]*?<small>([\s\S]*?)<\/small><\/div>([\s\S]*?)<\/div>\s*<\/article>/gi;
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

  return {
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
}

export async function nativePostAppReview(payload: {
  rating: number;
  name: string;
  review: string;
}): Promise<{ ok: boolean; message: string }> {
  const form = new URLSearchParams({
    action: 'imwbd_app_review',
    rating: String(payload.rating),
    name: payload.name.trim().slice(0, 40),
    review: payload.review.trim().slice(0, 600),
  });
  const res = await CapacitorHttp.request({
    url: `${SITE_BASE}/wp-admin/admin-ajax.php`,
    method: 'POST',
    connectTimeout: 8000,
    readTimeout: 8000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: 'hc_js_gate=1',
      'User-Agent': 'IMWBD-App/2.0',
    },
    data: form.toString(),
  });
  const json = parseJsonData<{ success?: boolean; data?: { msg?: string } } | null>(res, null);
  if (json && json.success) {
    return { ok: true, message: json.data?.msg || 'Thank you for your review!' };
  }
  throw new Error(json?.data?.msg || 'Could not submit rating.');
}

interface NativeLocalUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readNativeLocalUsers(): NativeLocalUser[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeNativeLocalUsers(users: NativeLocalUser[]): void {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
}

export async function nativeLoginAccount(
  login: string,
  password: string,
): Promise<{ user: AuthUser; token: string }> {
  const normalized = login.trim().toLowerCase();
  const localUsers = readNativeLocalUsers();
  const localHash = await sha256Hex(`imwbd_local:${normalized}:${password}`);
  const localHit = localUsers.find((u) => u.email === normalized && u.passwordHash === localHash);
  if (localHit) {
    const user: AuthUser = {
      id: localHit.id,
      name: localHit.name,
      email: localHit.email,
      role: 'user',
      provider: 'local',
    };
    return { user, token: `native_local_${localHit.id}` };
  }

  await CapacitorCookies.clearCookies({ url: SITE_BASE }).catch(() => {});

  const form = new URLSearchParams({
    log: login.trim(),
    pwd: password,
    'wp-submit': 'Log In',
    redirect_to: `${SITE_BASE}/wp-admin/profile.php`,
    testcookie: '1',
  });

  const loginRes = await CapacitorHttp.request({
    url: `${SITE_BASE}/wp-login.php`,
    method: 'POST',
    disableRedirects: true,
    connectTimeout: 9000,
    readTimeout: 9000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: 'hc_js_gate=1; wordpress_test_cookie=WP%20Cookie%20check',
      'User-Agent': 'IMWBD-App/2.0',
    },
    data: form.toString(),
  });

  const rawSetCookie = getHeader(loginRes.headers, 'set-cookie');
  const headerCookiePairs = rawSetCookie
    .split(/,(?=\s*[a-zA-Z0-9_]+=)/)
    .map((c) => c.split(';')[0].trim())
    .filter((c) => c.includes('='));

  const storedCookies = await CapacitorCookies.getCookies({ url: SITE_BASE }).catch(() => ({}));
  const storedPairs = Object.entries(storedCookies).map(([k, v]) => `${k}=${v}`);
  const mergedCookies = Array.from(new Set(['hc_js_gate=1', ...headerCookiePairs, ...storedPairs]));
  const hasLoggedInCookie = mergedCookies.some((c) => c.startsWith('wordpress_logged_in_'));

  if (!hasLoggedInCookie || (loginRes.status !== 302 && loginRes.status !== 301)) {
    const body = parseTextData(loginRes);
    const errMsg = body
      .match(/id="login_error"[^>]*>([\s\S]*?)<\/div>/i)?.[1]
      ?.replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    throw new Error(errMsg || 'Invalid email/username or password.');
  }

  const cookieHeader = mergedCookies.join('; ');
  const [profileRes, settingsRes] = await Promise.all([
    CapacitorHttp.request({
      url: `${SITE_BASE}/wp-admin/profile.php`,
      method: 'GET',
      connectTimeout: 9000,
      readTimeout: 9000,
      headers: { Cookie: cookieHeader, 'User-Agent': 'IMWBD-App/2.0' },
    }),
    CapacitorHttp.request({
      url: `${SITE_BASE}/wp-admin/options-general.php`,
      method: 'GET',
      connectTimeout: 9000,
      readTimeout: 9000,
      headers: { Cookie: cookieHeader, 'User-Agent': 'IMWBD-App/2.0' },
    }),
  ]);

  const profileHtml = parseTextData(profileRes);
  const settingsHtml = parseTextData(settingsRes);

  const emailMatch =
    profileHtml.match(/<input[^>]+id="email"[^>]+value="([^"]+)"/i) ||
    profileHtml.match(/<input[^>]+name="email"[^>]+value="([^"]+)"/i);
  const nameMatch =
    profileHtml.match(/<input[^>]+id="display_name"[^>]+value="([^"]+)"/i) ||
    profileHtml.match(/<option[^>]+selected=['"]selected['"][^>]*>([^<]+)<\/option>/i) ||
    profileHtml.match(/<input[^>]+id="user_login"[^>]+value="([^"]+)"/i);

  const wpEmail = decodeEntities(emailMatch?.[1] || (login.includes('@') ? login : '')).trim().toLowerCase();
  const wpName = decodeEntities(nameMatch?.[1] || wpEmail.split('@')[0] || login).trim();

  const canManageOptions =
    settingsRes.status >= 200 &&
    settingsRes.status < 300 &&
    (settingsHtml.includes('name="new_admin_email"') || settingsHtml.includes('id="new_admin_email"'));

  const siteAdminEmailMatch =
    settingsHtml.match(/<input[^>]+id="new_admin_email"[^>]+value="([^"]+)"/i) ||
    settingsHtml.match(/<input[^>]+name="new_admin_email"[^>]+value="([^"]+)"/i);
  const wpSiteAdminEmail = decodeEntities(siteAdminEmailMatch?.[1] || '').trim().toLowerCase();

  const isAdmin = (wpSiteAdminEmail !== '' && wpEmail === wpSiteAdminEmail) || canManageOptions;
  const hash = (await sha256Hex(`wp:${wpEmail || login}`)).slice(0, 16);

  return {
    user: {
      id: `wp_${hash}`,
      name: wpName || 'IMWBD Member',
      email: wpEmail || login,
      role: isAdmin ? 'admin' : 'user',
      provider: 'wordpress',
    },
    token: `native_wp_${hash}`,
  };
}

export async function nativeRegisterAccount(
  name: string,
  email: string,
  password: string,
): Promise<{ user: AuthUser; token: string }> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2 || cleanName.length > 60) {
    throw new Error('Name must be between 2 and 60 characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const users = readNativeLocalUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const id = `usr_${crypto.randomUUID()}`;
  const passwordHash = await sha256Hex(`imwbd_local:${cleanEmail}:${password}`);
  users.push({ id, name: cleanName, email: cleanEmail, passwordHash });
  writeNativeLocalUsers(users);

  return {
    user: {
      id,
      name: cleanName,
      email: cleanEmail,
      role: 'user',
      provider: 'local',
    },
    token: `native_local_${id}`,
  };
}
