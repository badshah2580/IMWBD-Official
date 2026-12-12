export type MediaType = 'movies' | 'tvshows';

export type UserRole = 'admin' | 'user';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  provider: 'wordpress' | 'local';
}

export interface MenuSection {
  title: string;
  tax: 'collections' | 'genres';
  items: string[];
}

export interface ConfigResponse {
  name: string;
  url: string;
  accent: string;
  anime: {
    title: string;
    split: boolean;
  };
  app: {
    version: string;
    size?: string;
    android?: string;
    updated: string;
    download_page: string;
    apk: string;
  };
  telegram: string;
  facebook: string;
  footer_email?: string;
  footer_notice?: string;
  menu_sections?: MenuSection[];
  notice?: {
    text: string;
    link?: string;
  };
}

export interface CardItem {
  id: number;
  type: MediaType;
  anime: boolean;
  title: string;
  poster: string;
  backdrop?: string;
  year: string;
  rating: string;
  quality: string;
  language: string;
  soon: boolean;
  date: string;
  web_url?: string;
}

export interface HomeResponse {
  slider: CardItem[];
  featured: CardItem[];
  movies: CardItem[];
  series: CardItem[];
  anime: CardItem[];
  updates?: CardItem[];
}

export interface ListResponse {
  page: number;
  pages: number;
  total: number;
  items: CardItem[];
}

export interface TaxonomyTerm {
  id: number;
  name: string;
  slug: string;
  count: number;
}

export interface TaxonomiesResponse {
  genres: TaxonomyTerm[];
  categories: TaxonomyTerm[];
}

export interface NamedSlug {
  name: string;
  slug: string;
}

export interface PersonInfo {
  name: string;
  role: string;
  photo: string;
  group: 'director' | 'cast';
}

export interface ServerSource {
  name: string;
  url: string;
}

export interface DownloadLink {
  label: string;
  url: string;
  quality: string;
  lang: string;
  size: string;
  qualityGroup?: string;
}

export interface ItemDetail extends CardItem {
  plot: string;
  original: string;
  runtime: string;
  director: string;
  cast: string;
  genres: NamedSlug[];
  categories: NamedSlug[];
  backdrop: string;
  screenshots: string[];
  trailer: string;
  trailer_embed: string;
  people: PersonInfo[];
  servers: ServerSource[];
  links: DownloadLink[];
  web_url: string;
  related: CardItem[];
}

export interface CommentItem {
  id: number;
  author: string;
  date: string;
  content: string;
  avatar?: string;
}

export interface AppReviewItem {
  name: string;
  text: string;
  rating: number;
  ts: number;
  date: string;
}

export interface AppPageInfo {
  name: string;
  developer: string;
  version: string;
  size: string;
  android: string;
  updated: string;
  downloads: number;
  apk: string;
  download_page: string;
  telegram: string;
  facebook: string;
  stats: {
    count: number;
    avg: number;
    dist: Record<number, number>;
  };
  reviews: AppReviewItem[];
}

export interface WatchlistItem {
  id: number;
  type: MediaType;
  title: string;
  poster: string;
  year: string;
  rating: string;
  quality: string;
  addedAt: number;
}

export interface HistoryEntry {
  id: number;
  type: MediaType;
  title: string;
  poster: string;
  year: string;
  rating: string;
  quality: string;
  viewedAt: number;
  lastServer?: string;
  positionSec?: number;
}

export interface AppSettings {
  preferredServer: string;
  newTitleAlerts: boolean;
}
