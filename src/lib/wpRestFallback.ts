import type {
  CardItem,
  CommentItem,
  ConfigResponse,
  HomeResponse,
  ItemDetail,
  ListResponse,
  MediaType,
  NamedSlug,
  TaxonomiesResponse,
  TaxonomyTerm,
} from '../types/imwbd.ts';

const SITE_BASE = 'https://imwbd.zhlaundry.com';
const WP_V2 = `${SITE_BASE}/wp-json/wp/v2`;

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

function extractMeta(rawTitle: string) {
  const title = decodeEntities(rawTitle).trim();
  const year = title.match(/\b(19\d{2}|20\d{2})\b/)?.[1] || '';
  const bracket = title.match(/\[([^\]]+)\]/)?.[1] || '';
  const language = /dual\s*audio/i.test(title)
    ? bracket || 'Dual Audio'
    : /hindi\s*dubbed/i.test(title)
      ? 'Hindi Dubbed'
      : /bangla/i.test(title)
        ? 'Bangla'
        : /english/i.test(title)
          ? 'English'
          : '';
  const quality = /\bdual\s*audio\b/i.test(title) ? 'Dual Audio' : 'WEB-DL';
  return { title, year, quality, language };
}

function toCard(post: WpPostRaw, animeId = 39): CardItem {
  const meta = extractMeta(post.title?.rendered || 'Untitled');
  const poster = post._embedded?.['wp:featuredmedia']?.[0]?.source_url || '';
  const classList = post.class_list || [];
  const isAnime =
    (post.genres || []).includes(animeId) ||
    classList.some((c) => c.includes('genres-anime') || c.includes('collections-anime'));
  const type: MediaType = post.type === 'tvshows' ? 'tvshows' : 'movies';

  return {
    id: post.id,
    type,
    anime: isAnime,
    title: meta.title,
    poster,
    year: meta.year,
    rating: '',
    quality: meta.quality,
    language: meta.language,
    soon: false,
    date: post.date || '',
    web_url: post.link || '',
  };
}

export async function wpFallbackConfig(): Promise<ConfigResponse> {
  return {
    name: 'IMWBD',
    url: `${SITE_BASE}/`,
    accent: '#00b7ba',
    anime: { title: 'Anime', split: true },
    app: {
      version: '2.0.0',
      android: '7.0+',
      updated: '12 Dec 2026',
      download_page: `${SITE_BASE}/app/`,
      apk: `${SITE_BASE}/?imwbd_app_dl=1`,
    },
    telegram: '',
    facebook: '',
    footer_email: 'contact@imwbd.com',
    footer_notice:
      'IMWBD.com does not rip or host any files on its servers. All contents are hosted on third-party websites.',
  };
}

export async function wpFallbackTaxonomies(): Promise<TaxonomiesResponse> {
  const [gRes, cRes] = await Promise.all([
    fetch(`${WP_V2}/genres?per_page=100`),
    fetch(`${WP_V2}/collections?per_page=100`),
  ]);
  const genres = gRes.ok ? ((await gRes.json()) as TaxonomyTerm[]) : [];
  const categories = cRes.ok ? ((await cRes.json()) as TaxonomyTerm[]) : [];
  return {
    genres: genres.filter((g) => g.count > 0).map((g) => ({ ...g, name: decodeEntities(g.name) })),
    categories: categories.filter((c) => c.count > 0).map((c) => ({ ...c, name: decodeEntities(c.name) })),
  };
}

export async function wpFallbackHome(): Promise<HomeResponse> {
  const tax = await wpFallbackTaxonomies().catch(() => ({ genres: [], categories: [] }));
  const animeId = tax.genres.find((g) => g.slug === 'anime')?.id || 39;

  const [mRes, sRes, amRes, asRes] = await Promise.all([
    fetch(`${WP_V2}/movies?_embed&genres_exclude=${animeId}&per_page=18`),
    fetch(`${WP_V2}/tvshows?_embed&genres_exclude=${animeId}&per_page=18`),
    fetch(`${WP_V2}/movies?_embed&genres=${animeId}&per_page=12`),
    fetch(`${WP_V2}/tvshows?_embed&genres=${animeId}&per_page=12`),
  ]);

  const movies = (mRes.ok ? ((await mRes.json()) as WpPostRaw[]) : []).map((p) => toCard(p, animeId));
  const series = (sRes.ok ? ((await sRes.json()) as WpPostRaw[]) : []).map((p) => toCard(p, animeId));
  const anime = [
    ...(amRes.ok ? ((await amRes.json()) as WpPostRaw[]) : []),
    ...(asRes.ok ? ((await asRes.json()) as WpPostRaw[]) : []),
  ]
    .map((p) => ({ ...toCard(p, animeId), anime: true }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14);

  const featured = movies.slice(0, 10);
  const slider = featured.slice(0, 5).map((item) => ({ ...item, backdrop: item.poster }));
  const updates = [...movies, ...series].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  return { slider, featured, movies, series, anime, updates };
}

export async function wpFallbackList(params: {
  type?: string;
  q?: string;
  genre?: string;
  collection?: string;
  sort?: string;
  page?: number;
  per_page?: number;
}): Promise<ListResponse> {
  const tax = await wpFallbackTaxonomies().catch(() => ({ genres: [], categories: [] }));
  const animeId = tax.genres.find((g) => g.slug === 'anime')?.id || 39;
  const genreTerm = params.genre ? tax.genres.find((g) => g.slug === params.genre) : undefined;
  const catTerm = params.collection ? tax.categories.find((c) => c.slug === params.collection) : undefined;
  const page = Math.max(1, params.page || 1);
  const perPage = Math.min(40, Math.max(1, params.per_page || 24));

  const qs = new URLSearchParams({
    _embed: '1',
    per_page: String(perPage),
    page: String(page),
  });
  if (params.q) qs.set('search', params.q);
  if (genreTerm) qs.set('genres', String(genreTerm.id));
  if (catTerm) qs.set('collections', String(catTerm.id));
  if (params.sort === 'title') {
    qs.set('orderby', 'title');
    qs.set('order', 'asc');
  } else {
    qs.set('orderby', 'date');
    qs.set('order', 'desc');
  }

  const ep = params.type === 'tvshows' ? 'tvshows' : 'movies';
  const res = await fetch(`${WP_V2}/${ep}?${qs.toString()}`);
  if (!res.ok) return { page, pages: 1, total: 0, items: [] };
  const total = parseInt(res.headers.get('X-WP-Total') || '0', 10) || 0;
  const pages = parseInt(res.headers.get('X-WP-TotalPages') || '1', 10) || 1;
  const raw = (await res.json()) as WpPostRaw[];
  return { page, pages, total, items: raw.map((p) => toCard(p, animeId)) };
}

export async function wpFallbackDetail(id: number, type?: string): Promise<ItemDetail> {
  const order: Array<'movies' | 'tvshows'> = type === 'tvshows' ? ['tvshows', 'movies'] : ['movies', 'tvshows'];
  let post: WpPostRaw | null = null;
  for (const ep of order) {
    const res = await fetch(`${WP_V2}/${ep}/${id}?_embed`);
    if (res.ok) {
      post = (await res.json()) as WpPostRaw;
      break;
    }
  }
  if (!post) throw new Error('Title not found.');
  const card = toCard(post);
  const terms = post._embedded?.['wp:term']?.flat() || [];
  const genres: NamedSlug[] = terms
    .filter((t) => t.taxonomy === 'genres')
    .map((t) => ({ name: decodeEntities(t.name), slug: t.slug }));
  const categories: NamedSlug[] = terms
    .filter((t) => t.taxonomy === 'collections')
    .map((t) => ({ name: decodeEntities(t.name), slug: t.slug }));
  return {
    ...card,
    plot: stripTags(post.content?.rendered || ''),
    original: '',
    runtime: '',
    director: '',
    cast: '',
    genres,
    categories,
    backdrop: card.poster,
    screenshots: [],
    trailer: '',
    trailer_embed: '',
    people: [],
    servers: [],
    links: [],
    web_url: post.link || '',
    related: [],
  };
}

export async function wpFallbackComments(postId: number): Promise<CommentItem[]> {
  const res = await fetch(`${WP_V2}/comments?post=${postId}&per_page=30&orderby=date&order=desc`);
  if (!res.ok) return [];
  const raw = (await res.json()) as Array<{
    id: number;
    author_name?: string;
    date?: string;
    content?: { rendered?: string };
    author_avatar_urls?: Record<string, string>;
  }>;
  return raw.map((c) => ({
    id: c.id,
    author: decodeEntities(c.author_name || 'Visitor'),
    date: c.date ? new Date(c.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
    content: stripTags(c.content?.rendered || ''),
    avatar: c.author_avatar_urls?.['48'] || '',
  }));
}
