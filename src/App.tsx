import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Film,
  Home,
  LayoutGrid,
  LogIn,
  Mail,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Star,
  Tv,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal.tsx';
import { BrowseView } from './components/BrowseView.tsx';
import { DetailsView } from './components/DetailsView.tsx';
import { HeroSlider } from './components/HeroSlider.tsx';
import { HorizontalRow } from './components/HorizontalRow.tsx';
import { LibraryView } from './components/LibraryView.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PosterCardSkeleton } from './components/PosterCard.tsx';
import { SearchView } from './components/SearchView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { getConfig, getHome, getTaxonomies } from './lib/api.ts';
import { logoutAccount, type AuthSession } from './lib/auth.ts';
import { getHistory, getSettings } from './lib/storage.ts';
import type {
  AppSettings,
  CardItem,
  ConfigResponse,
  HistoryEntry,
  HomeResponse,
  TaxonomiesResponse,
} from './types/imwbd.ts';

type NavTab = 'home' | 'all' | 'movies' | 'tvshows' | 'anime' | 'search' | 'library' | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedCard, setSelectedCard] = useState<CardItem | null>(null);
  const [genreFilter, setGenreFilter] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('');
  const [letterFilter, setLetterFilter] = useState('');

  // Auth session stored strictly in React memory (never localStorage/sessionStorage)
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [homeData, setHomeData] = useState<HomeResponse | null>(null);
  const [taxonomies, setTaxonomies] = useState<TaxonomiesResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [noticeDismissed, setNoticeDismissed] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => getHistory());
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());

  const loadInitial = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setHomeLoading(true);
    setHomeError('');

    try {
      const [cfg, home, tax] = await Promise.all([
        getConfig().catch(() => null),
        getHome(forceRefresh),
        getTaxonomies().catch(() => null),
      ]);
      if (cfg) setConfig(cfg);
      if (tax) setTaxonomies(tax);
      setHomeData(home);
    } catch (err) {
      setHomeError(err instanceof Error ? err.message : 'Unable to connect to IMWBD.');
    } finally {
      setHomeLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadInitial(false);
  }, [loadInitial]);

  const refreshHistoryState = () => {
    setHistory(getHistory());
  };

  const handleSelectCard = (item: CardItem) => {
    setSelectedCard(item);
  };

  const handleTabChange = (tab: NavTab) => {
    setSelectedCard(null);
    if (tab !== 'all' && tab !== 'movies') {
      setGenreFilter('');
      setCollectionFilter('');
      setLetterFilter('');
    } else if (tab === 'movies') {
      setCollectionFilter('');
      setLetterFilter('');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBrowseGenre = (slug: string) => {
    setSelectedCard(null);
    setCollectionFilter('');
    setLetterFilter('');
    setGenreFilter(slug);
    setActiveTab('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBrowseCollection = (slug: string) => {
    setSelectedCard(null);
    setGenreFilter('');
    setLetterFilter('');
    setCollectionFilter(slug);
    setActiveTab('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await logoutAccount(authSession?.token || null);
    setAuthSession(null);
  };

  const hasAnime = !homeData || homeData.anime.length > 0;

  const historyAsCards: CardItem[] = history.slice(0, 12).map((h) => ({
    id: h.id,
    type: h.type,
    anime: false,
    title: h.title,
    poster: h.poster,
    year: h.year,
    rating: h.rating,
    quality: h.quality,
    language: '',
    soon: false,
    date: '',
  }));

  const mobileTabs: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'movies', label: 'Movies', icon: <Film className="w-5 h-5" /> },
    { id: 'tvshows', label: 'Series', icon: <Tv className="w-5 h-5" /> },
    ...(hasAnime
      ? [{ id: 'anime' as NavTab, label: 'Anime', icon: <Sparkles className="w-5 h-5" /> }]
      : []),
    { id: 'search', label: 'Search', icon: <Search className="w-5 h-5" /> },
  ];

  const featuredCollections = (taxonomies?.categories || []).slice(0, 14);

  return (
    <div className="min-h-screen bg-[#0e1215] text-[#e9edf0] flex flex-col">
      {/* Desktop Top Navigation (Centered Logo) */}
      <header className="hidden md:block sticky top-0 z-40 bg-[#0e1215]/92 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-5 lg:px-6 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Left: Primary navigation links */}
          <nav className="flex items-center gap-3.5 lg:gap-5 text-sm font-medium min-w-0 justify-self-start">
            {(
              [
                ['home', 'Home'],
                ['movies', 'Movies'],
                ['tvshows', 'Series'],
                ...(hasAnime ? [['anime', config?.anime.title || 'Anime']] : []),
                ['all', 'A–Z'],
              ] as Array<[NavTab, string]>
            ).map(([tabId, label]) => {
              const isActive = !selectedCard && activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => handleTabChange(tabId)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#00b7ba] border-[#00b7ba]'
                      : 'text-[#8b959d] border-transparent hover:text-[#e9edf0]'
                  }`}
                >
                  {tabId === 'all' ? (
                    <>
                      <span className="xl:hidden">{label}</span>
                      <span className="hidden xl:inline">A–Z &amp; Genres</span>
                    </>
                  ) : (
                    label
                  )}
                </button>
              );
            })}
          </nav>

          {/* Center: Brand Logo */}
          <button
            type="button"
            onClick={() => handleTabChange('home')}
            className="flex items-center justify-center shrink-0 cursor-pointer focus:outline-none justify-self-center"
            aria-label={config?.name || 'IMWBD'}
          >
            <img
              src="/logo.svg"
              alt={config?.name || 'IMWBD'}
              className="h-8 lg:h-9 w-auto object-contain select-none"
              draggable={false}
            />
          </button>

          {/* Right: My List, Settings, Search + Account */}
          <div className="flex items-center gap-2 shrink-0 justify-self-end">
            <button
              type="button"
              onClick={() => handleTabChange('library')}
              aria-label="My List"
              title="My List"
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 xl:px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !selectedCard && activeTab === 'library'
                  ? 'bg-[#00b7ba]/15 border-[#00b7ba]/50 text-[#00b7ba]'
                  : 'bg-[#151a1e] border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba]/60'
              }`}
            >
              <Bookmark className="w-4 h-4 text-[#00b7ba]" />
              <span className="hidden xl:inline">My List</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('settings')}
              aria-label="Settings"
              title="Settings"
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 xl:px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !selectedCard && activeTab === 'settings'
                  ? 'bg-[#00b7ba]/15 border-[#00b7ba]/50 text-[#00b7ba]'
                  : 'bg-[#151a1e] border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba]/60'
              }`}
            >
              <Settings className="w-4 h-4 text-[#00b7ba]" />
              <span className="hidden xl:inline">Settings</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('search')}
              aria-label="Search"
              title="Search"
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 lg:px-3.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !selectedCard && activeTab === 'search'
                  ? 'bg-[#00b7ba]/15 border-[#00b7ba]/50 text-[#00b7ba]'
                  : 'bg-[#151a1e] border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba]/60'
              }`}
            >
              <Search className="w-4 h-4 text-[#00b7ba]" />
              <span className="hidden lg:inline">Search</span>
            </button>

            {authSession ? (
              <button
                type="button"
                onClick={() => handleTabChange('settings')}
                className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl bg-[#151a1e] border border-[#00b7ba]/40 text-xs font-semibold text-[#e9edf0] hover:border-[#00b7ba] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="w-5 h-5 rounded-full bg-[#00b7ba] text-[#04171a] flex items-center justify-center text-[10px] font-bold">
                  {authSession.user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden lg:inline max-w-[88px] truncate">
                  {authSession.user.name}
                </span>
                <span className="text-[#00b7ba]">
                  {authSession.user.role === 'admin' ? 'Admin' : 'User'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#00b7ba] text-[#04171a] text-xs font-semibold hover:bg-[#19c8cb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Header (Centered Logo) */}
      <header className="md:hidden sticky top-0 z-40 h-14 bg-[#111519]/95 border-b border-white/[0.08] px-2 grid grid-cols-[1fr_auto_1fr] items-center">
        {/* Left Controls */}
        <div className="flex items-center gap-0.5 justify-self-start">
          <button
            type="button"
            aria-label="A–Z & Genres"
            onClick={() => handleTabChange('all')}
            className={`min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
              activeTab === 'all' && !selectedCard ? 'text-[#00b7ba]' : 'text-[#e9edf0]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="My List"
            onClick={() => handleTabChange('library')}
            className={`min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
              activeTab === 'library' && !selectedCard ? 'text-[#00b7ba]' : 'text-[#e9edf0]'
            }`}
          >
            <Bookmark className="w-5 h-5" />
          </button>
        </div>

        {/* Center Logo */}
        <button
          type="button"
          onClick={() => handleTabChange('home')}
          className="flex items-center justify-center px-1 shrink-0 cursor-pointer focus:outline-none justify-self-center"
          aria-label={config?.name || 'IMWBD'}
        >
          <img
            src="/logo.svg"
            alt={config?.name || 'IMWBD'}
            className="h-7 sm:h-8 w-auto object-contain select-none"
            draggable={false}
          />
        </button>

        {/* Right Controls */}
        <div className="flex items-center gap-1 justify-self-end">
          {authSession ? (
            <button
              type="button"
              aria-label="Account"
              onClick={() => handleTabChange('settings')}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#151a1e] border border-[#00b7ba]/40 text-[11px] font-semibold text-[#00b7ba] flex items-center gap-1 cursor-pointer"
            >
              <span>{authSession.user.role === 'admin' ? 'Admin' : 'User'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#00b7ba] text-[#04171a] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            aria-label="Settings"
            onClick={() => handleTabChange('settings')}
            className={`min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
              activeTab === 'settings' && !selectedCard ? 'text-[#00b7ba]' : 'text-[#e9edf0]'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 md:pb-10">
        {config?.notice?.text && !noticeDismissed && (
          <div className="mb-5 p-3.5 rounded-xl bg-[#151a1e] border border-[#00b7ba]/30 flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#e9edf0]">
              {config.notice.text}{' '}
              {config.notice.link && (
                <a
                  href={config.notice.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00b7ba] font-semibold hover:underline ml-1"
                >
                  Learn more
                </a>
              )}
            </p>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setNoticeDismissed(true)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {selectedCard ? (
          <DetailsView
            card={selectedCard}
            preferredServer={settings.preferredServer}
            authUser={authSession?.user || null}
            authToken={authSession?.token || null}
            onBack={() => {
              setSelectedCard(null);
              refreshHistoryState();
            }}
            onSelectCard={handleSelectCard}
            onBrowseGenre={handleBrowseGenre}
            onBrowseCollection={handleBrowseCollection}
            onWatchlistChange={refreshHistoryState}
          />
        ) : activeTab === 'home' ? (
          <div className="space-y-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#8b959d]">
                Dual Audio, Hindi Dubbed Movies, Series &amp; Anime
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadInitial(true)}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#151a1e] border border-white/[0.08] text-xs font-medium text-[#8b959d] hover:text-[#e9edf0] hover:border-[#00b7ba]/50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#00b7ba]' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            {homeLoading ? (
              <div className="space-y-8">
                <div className="w-full aspect-[16/10] sm:aspect-[16/8] lg:aspect-[21/8] rounded-2xl bg-[#151a1e] animate-pulse" />
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <PosterCardSkeleton key={i} />
                  ))}
                </div>
              </div>
            ) : homeError ? (
              <div className="p-10 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center space-y-4">
                <p className="text-base font-semibold text-[#e9edf0]">
                  Could not load the catalog
                </p>
                <p className="text-sm text-[#8b959d]">{homeError}</p>
                <button
                  type="button"
                  onClick={() => loadInitial(true)}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : homeData ? (
              <>
                <HeroSlider items={homeData.slider} onSelect={handleSelectCard} />

                {/* Quick Categories & Special Collections Strip */}
                {featuredCollections.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-[#8b959d]">
                        Browse Categories &amp; Collections
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleTabChange('all')}
                        className="text-xs font-semibold text-[#00b7ba] hover:underline cursor-pointer"
                      >
                        A–Z Index
                      </button>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                      {featuredCollections.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleBrowseCollection(cat.slug)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#151a1e] border border-white/[0.07] text-xs font-medium text-[#e9edf0] hover:border-[#00b7ba] hover:text-[#00b7ba] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {historyAsCards.length > 0 && (
                  <HorizontalRow
                    title="Continue Watching"
                    items={historyAsCards}
                    onSelect={handleSelectCard}
                    onViewAll={() => handleTabChange('library')}
                  />
                )}

                <HorizontalRow
                  title="Featured"
                  items={homeData.featured}
                  onSelect={handleSelectCard}
                />

                <HorizontalRow
                  title="Latest Movies"
                  items={homeData.movies}
                  onSelect={handleSelectCard}
                  onViewAll={() => handleTabChange('movies')}
                />

                <HorizontalRow
                  title="TV & Web Series"
                  items={homeData.series}
                  onSelect={handleSelectCard}
                  onViewAll={() => handleTabChange('tvshows')}
                />

                {homeData.anime.length > 0 && (
                  <HorizontalRow
                    title="Latest Anime"
                    items={homeData.anime}
                    onSelect={handleSelectCard}
                    onViewAll={() => handleTabChange('anime')}
                  />
                )}

                {/* Latest Updates compact grid (Sidebar parity) */}
                {homeData.updates && homeData.updates.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg sm:text-xl font-bold text-[#e9edf0]">
                        Latest Updates
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleTabChange('all')}
                        className="text-xs font-semibold text-[#00b7ba] hover:underline cursor-pointer"
                      >
                        Browse All
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {homeData.updates.map((upd, idx) => (
                        <button
                          key={`${upd.id}-${upd.web_url || idx}`}
                          type="button"
                          onClick={() => handleSelectCard(upd)}
                          className="flex items-center gap-3 p-2.5 rounded-xl bg-[#151a1e] border border-white/[0.06] hover:border-[#00b7ba]/60 text-left transition-colors cursor-pointer"
                        >
                          <div className="w-12 h-16 rounded-lg overflow-hidden bg-[#1b2127] shrink-0">
                            {upd.poster ? (
                              <img
                                src={upd.poster}
                                alt={upd.title}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#00b7ba]">
                                <Film className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs sm:text-sm font-semibold text-[#e9edf0] line-clamp-2">
                              {upd.title}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] text-[#8b959d] tabular-nums">
                              <span>{upd.type === 'tvshows' ? 'Series' : 'Movie'}</span>
                              {upd.rating && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 text-[#f5b50a] font-semibold">
                                    <Star className="w-3 h-3 fill-[#f5b50a]" />
                                    {upd.rating}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Compact App Footer */}
                <footer className="pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#8b959d]">
                  <div className="space-y-2 max-w-xl">
                    <img
                      src="/logo.svg"
                      alt={config?.name || 'IMWBD'}
                      className="h-7 w-auto object-contain select-none"
                      draggable={false}
                    />
                    <p className="font-semibold text-[#e9edf0]">
                      © {new Date().getFullYear()} {config?.name || 'IMWBD'}
                    </p>
                    {config?.footer_notice && (
                      <p className="leading-relaxed">{config.footer_notice}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {config?.footer_email && (
                      <a
                        href={`mailto:${config.footer_email}`}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#151a1e] border border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba]"
                      >
                        <Mail className="w-3.5 h-3.5 text-[#00b7ba]" />
                        Contact / Report
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleTabChange('settings')}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#151a1e] border border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer"
                    >
                      Settings
                    </button>
                  </div>
                </footer>
              </>
            ) : null}
          </div>
        ) : activeTab === 'all' ||
          activeTab === 'movies' ||
          activeTab === 'tvshows' ||
          activeTab === 'anime' ? (
          <BrowseView
            mediaType={activeTab}
            initialGenre={activeTab === 'all' || activeTab === 'movies' ? genreFilter : ''}
            initialCollection={activeTab === 'all' ? collectionFilter : ''}
            initialLetter={activeTab === 'all' ? letterFilter : ''}
            menuSections={config?.menu_sections}
            onSelect={handleSelectCard}
          />
        ) : activeTab === 'search' ? (
          <SearchView onSelect={handleSelectCard} />
        ) : activeTab === 'library' ? (
          <LibraryView onSelect={handleSelectCard} />
        ) : (
          <SettingsView
            config={config}
            authUser={authSession?.user || null}
            authToken={authSession?.token || null}
            onOpenAuth={() => setShowAuthModal(true)}
            onLogout={handleLogout}
            onDataCleared={refreshHistoryState}
            onSettingsChanged={setSettings}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#151a1e]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div
          className={`grid h-16 items-center ${
            mobileTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {mobileTabs.map((tab) => {
            const isActive = !selectedCard && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                  isActive ? 'text-[#00b7ba]' : 'text-[#8b959d] hover:text-[#e9edf0]'
                }`}
              >
                {tab.icon}
                <span className="text-[10px] font-medium tracking-tight mt-1 whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={(session) => setAuthSession(session)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
