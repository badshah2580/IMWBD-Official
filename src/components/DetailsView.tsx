import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Film,
  MessageSquare,
  Play,
  Send,
  Share2,
  Star,
  X,
  Youtube,
} from 'lucide-react';
import { getComments, getItemDetail, postComment } from '../lib/api.ts';
import { isInWatchlist, recordHistory, toggleWatchlist } from '../lib/storage.ts';
import type {
  AuthUser,
  CardItem,
  CommentItem,
  DownloadLink,
  ItemDetail,
  PersonInfo,
} from '../types/imwbd.ts';
import { HorizontalRow } from './HorizontalRow.tsx';
import { PlayerOverlay } from './PlayerOverlay.tsx';

interface DetailsViewProps {
  card: CardItem;
  preferredServer: string;
  authUser: AuthUser | null;
  authToken: string | null;
  onBack: () => void;
  onSelectCard: (item: CardItem) => void;
  onBrowseGenre: (slug: string) => void;
  onBrowseCollection: (slug: string) => void;
  onWatchlistChange?: () => void;
}

function groupLinks(
  links: DownloadLink[],
  isSeries: boolean,
): Array<{ group: string; items: DownloadLink[] }> {
  if (isSeries) {
    const qSet = new Set(links.map((l) => l.qualityGroup || 'Other'));
    if (qSet.size > 1) {
      const groups = new Map<string, DownloadLink[]>();
      for (const link of links) {
        const key = link.qualityGroup || 'Other';
        const arr = groups.get(key) || [];
        arr.push(link);
        groups.set(key, arr);
      }
      return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
    }
  }

  const groups = new Map<string, DownloadLink[]>();
  for (const link of links) {
    const match = link.label.match(/\b(S\d{1,2})/i);
    const key = match ? `Season ${match[1].replace(/^S0?/i, '')}` : 'Download Links';
    const arr = groups.get(key) || [];
    arr.push(link);
    groups.set(key, arr);
  }
  return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
}

export const DetailsView: React.FC<DetailsViewProps> = ({
  card,
  preferredServer,
  authUser,
  authToken,
  onBack,
  onSelectCard,
  onBrowseGenre,
  onBrowseCollection,
  onWatchlistChange,
}) => {
  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [plotExpanded, setPlotExpanded] = useState(false);
  const [saved, setSaved] = useState(() => isInWatchlist(card.id));
  const [showPlayer, setShowPlayer] = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);
  const [lightboxShot, setLightboxShot] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [cAuthor, setCAuthor] = useState(authUser?.name || '');
  const [cEmail, setCEmail] = useState(authUser?.email || '');
  const [cContent, setCContent] = useState('');
  const [cSubmitting, setCSubmitting] = useState(false);
  const [cNotice, setCNotice] = useState('');
  const [cError, setCError] = useState('');

  useEffect(() => {
    if (authUser) {
      setCAuthor(authUser.name);
      setCEmail(authUser.email);
    }
  }, [authUser]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setPlotExpanded(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    getItemDetail(card.id, card.type, card.web_url)
      .then((res) => {
        if (cancelled) return;
        setDetail(res);
        setSaved(isInWatchlist(res.id));
        recordHistory(res);
        if (res.id > 0) {
          setCommentsLoading(true);
          getComments(res.id)
            .then((list) => {
              if (!cancelled) setComments(list);
            })
            .catch(() => {})
            .finally(() => {
              if (!cancelled) setCommentsLoading(false);
            });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load title details.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [card.id, card.type, card.web_url]);

  const item: ItemDetail | null = detail;
  const heroBg = item?.backdrop || item?.poster || card.backdrop || card.poster;
  const posterImg = item?.poster || card.poster;

  const groupedLinks = useMemo(() => {
    if (!item) return [];
    return groupLinks(item.links, item.type === 'tvshows');
  }, [item]);

  const { directors, castMembers } = useMemo(() => {
    const dirs: PersonInfo[] = [];
    const cast: PersonInfo[] = [];
    for (const p of item?.people || []) {
      if (p.group === 'director') dirs.push(p);
      else cast.push(p);
    }
    return { directors: dirs, castMembers: cast };
  }, [item]);

  const handleToggleWatchlist = () => {
    const target = item || card;
    const res = toggleWatchlist(target);
    setSaved(res.saved);
    onWatchlistChange?.();
  };

  const shareUrl = item?.web_url || card.web_url || window.location.href;
  const shareTitle = item?.title || card.title;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setShareNotice('Link copied');
      window.setTimeout(() => {
        setCopiedLink(false);
        setShareNotice('');
      }, 2500);
    } catch {
      // clipboard denied
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
      } else {
        await handleCopyLink();
      }
    } catch {
      // user cancelled
    }
  };

  const openExternalUrl = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadTap = (link: DownloadLink) => {
    const isDirect = /\.(mp4|mkv|zip|avi)(\?.*)?$/i.test(link.url);
    if (isDirect) {
      const a = document.createElement('a');
      a.href = link.url;
      a.download = '';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      openExternalUrl(link.url);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item?.id) return;
    setCError('');
    setCNotice('');
    setCSubmitting(true);
    try {
      const res = await postComment(
        item.id,
        { author: cAuthor, email: cEmail, content: cContent },
        authToken,
      );
      setCNotice(res.message);
      setCContent('');
      const refreshed = await getComments(item.id).catch(() => comments);
      setComments(refreshed);
    } catch (err) {
      setCError(err instanceof Error ? err.message : 'Unable to submit comment.');
    } finally {
      setCSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-3 rounded-xl text-sm font-medium text-[#e9edf0] hover:text-[#00b7ba] hover:bg-[#151a1e] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <div className="flex items-center gap-2">
          {shareNotice && <span className="text-xs text-[#00b7ba] font-medium">{shareNotice}</span>}
          <button
            type="button"
            onClick={handleCopyLink}
            aria-label="Copy link"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#151a1e] border border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer"
          >
            {copiedLink ? <Check className="w-4 h-4 text-[#00b7ba]" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share title"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#151a1e] border border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleWatchlist}
            aria-label={saved ? 'Remove from My List' : 'Save to My List'}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
              saved
                ? 'bg-[#00b7ba]/15 border-[#00b7ba] text-[#00b7ba]'
                : 'bg-[#151a1e] border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba]'
            }`}
          >
            {saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            <span>{saved ? 'Saved' : 'My List'}</span>
          </button>
        </div>
      </div>

      {/* Hero Section */}
      <section className="relative rounded-2xl overflow-hidden bg-[#151a1e] border border-white/[0.06]">
        {heroBg && (
          <div className="absolute inset-0">
            <img
              src={heroBg}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-25 blur-sm scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0e1215] via-[#0e1215]/80 to-[#0e1215]/50" />
          </div>
        )}

        <div className="relative p-5 sm:p-8 flex flex-col md:flex-row gap-6 md:gap-8 items-start">
          <div className="w-36 sm:w-48 md:w-56 shrink-0 aspect-[2/3] rounded-xl overflow-hidden bg-[#1b2127] border border-white/[0.1] mx-auto md:mx-0">
            {posterImg ? (
              <img
                src={posterImg}
                alt={item?.title || card.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Film className="w-10 h-10 text-[#00b7ba]/50" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#8b959d] tabular-nums mb-2">
                <span>{(item?.type || card.type) === 'tvshows' ? 'TV Series' : 'Movie'}</span>
                {(item?.year || card.year) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item?.year || card.year}</span>
                  </>
                )}
                {item?.runtime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item.runtime}</span>
                  </>
                )}
                {(item?.quality || card.quality) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#00b7ba] font-semibold">
                      {item?.quality || card.quality}
                    </span>
                  </>
                )}
                {(item?.rating || card.rating) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#f5b50a] font-semibold">
                      <Star className="w-3.5 h-3.5 fill-[#f5b50a]" />
                      {item?.rating || card.rating}/10
                    </span>
                  </>
                )}
              </div>

              <h1
                className="text-xl sm:text-3xl font-bold text-[#e9edf0] leading-snug"
                style={{ textWrap: 'balance' }}
              >
                {item?.title || card.title}
              </h1>

              {item?.original && item.original !== item.title && (
                <p className="text-sm text-[#8b959d] mt-1">Original title: {item.original}</p>
              )}
            </div>

            {/* Metadata text line (zero-pill discipline) */}
            {(item?.language ||
              item?.director ||
              (item?.genres && item.genres.length > 0) ||
              (item?.categories && item.categories.length > 0)) && (
              <div className="space-y-1.5 text-sm">
                {item.language && (
                  <p className="text-[#8b959d]">
                    Language: <span className="text-[#e9edf0]">{item.language}</span>
                  </p>
                )}
                {item.director && (
                  <p className="text-[#8b959d]">
                    {item.type === 'tvshows' ? 'Creator' : 'Director'}:{' '}
                    <span className="text-[#e9edf0]">{item.director}</span>
                  </p>
                )}
                {item.genres.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="text-[#8b959d]">Genres:</span>
                    {item.genres.map((g, i) => (
                      <React.Fragment key={g.slug}>
                        <button
                          type="button"
                          onClick={() => onBrowseGenre(g.slug)}
                          className="text-[#00b7ba] hover:underline cursor-pointer"
                        >
                          {g.name}
                        </button>
                        {i < item.genres.length - 1 && (
                          <span className="text-[#8b959d]" aria-hidden="true">
                            ·
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                )}
                {item.categories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="text-[#8b959d]">Categories:</span>
                    {item.categories.map((c, i) => (
                      <React.Fragment key={c.slug}>
                        <button
                          type="button"
                          onClick={() => onBrowseCollection(c.slug)}
                          className="text-[#e9edf0] hover:text-[#00b7ba] hover:underline cursor-pointer"
                        >
                          {c.name}
                        </button>
                        {i < item.categories.length - 1 && (
                          <span className="text-[#8b959d]" aria-hidden="true">
                            ·
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Plot */}
            {item?.plot && (
              <div className="max-w-2xl">
                <p
                  className={`text-sm sm:text-base text-[#e9edf0]/90 leading-relaxed ${
                    plotExpanded ? '' : 'line-clamp-3'
                  }`}
                >
                  {item.plot}
                </p>
                {item.plot.length > 180 && (
                  <button
                    type="button"
                    onClick={() => setPlotExpanded((v) => !v)}
                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#00b7ba] hover:underline cursor-pointer"
                  >
                    {plotExpanded ? (
                      <>
                        Show less <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        Read more <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Primary Actions */}
            {!loading && item && (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {item.servers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPlayer(true)}
                    className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold hover:bg-[#19c8cb] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Watch Now
                  </button>
                )}

                {item.links.length > 0 && (
                  <a
                    href="#downloads-section"
                    className={`inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                      item.servers.length === 0
                        ? 'bg-[#00b7ba] text-[#04171a] hover:bg-[#19c8cb]'
                        : 'bg-[#1b2127] border border-white/[0.1] text-[#e9edf0] hover:border-[#00b7ba]'
                    }`}
                  >
                    <Download className="w-4 h-4" />
                    Download ({item.links.length})
                  </a>
                )}

                {item.servers.length === 0 && item.links.length === 0 && (
                  <span className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-xl bg-[#232a31] text-[#f5b50a] text-sm font-semibold">
                    Coming Soon
                  </span>
                )}

                {(item.trailer_embed || item.trailer) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.trailer_embed) setShowTrailer(true);
                      else if (item.trailer) openExternalUrl(item.trailer);
                    }}
                    className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1b2127] border border-white/[0.1] text-sm font-medium text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer whitespace-nowrap"
                  >
                    <Youtube className="w-4 h-4 text-[#f5b50a]" />
                    Trailer
                  </button>
                )}

                {item.web_url && (
                  <a
                    href={item.web_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm font-medium text-[#8b959d] hover:text-[#e9edf0] whitespace-nowrap"
                  >
                    Open on Website
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {loading && (
        <div className="p-8 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center">
          <p className="text-sm text-[#8b959d]">Loading streams, screenshots, and download links…</p>
        </div>
      )}

      {error && !loading && (
        <div className="p-6 rounded-2xl bg-[#151a1e] border border-white/[0.06] text-center space-y-2">
          <p className="text-sm text-[#e9edf0]">{error}</p>
        </div>
      )}

      {/* Download Links (Quality grouped for TV series, Season grouped otherwise) */}
      {item && groupedLinks.length > 0 && (
        <section id="downloads-section" className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#e9edf0]">Download Links</h2>
          <div className="space-y-4">
            {groupedLinks.map(({ group, items }) => (
              <div
                key={group}
                className="rounded-2xl bg-[#151a1e] border border-white/[0.06] overflow-hidden"
              >
                {groupedLinks.length > 1 && (
                  <div className="px-4 py-2.5 bg-[#1b2127] border-b border-white/[0.06] text-xs font-semibold text-[#00b7ba]">
                    {group}
                  </div>
                )}
                <div className="divide-y divide-white/[0.06]">
                  {items.map((link, idx) => (
                    <div
                      key={`${link.url}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[#1b2127]/60 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-[#e9edf0]">{link.label}</p>
                        <div className="flex items-center gap-2 text-xs text-[#8b959d] tabular-nums">
                          {link.quality && <span className="text-[#00b7ba]">{link.quality}</span>}
                          {link.quality && link.lang && <span aria-hidden="true">·</span>}
                          {link.lang && <span>{link.lang}</span>}
                          {(link.quality || link.lang) && link.size && <span aria-hidden="true">·</span>}
                          {link.size && <span>{link.size}</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadTap(link)}
                        className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#00b7ba] text-[#04171a] text-xs sm:text-sm font-semibold hover:bg-[#19c8cb] active:scale-[0.98] transition-all cursor-pointer shrink-0"
                      >
                        <Download className="w-4 h-4" />
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Screenshots */}
      {item && item.screenshots.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg sm:text-xl font-bold text-[#e9edf0]">Screenshots</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {item.screenshots.map((shot, idx) => (
              <button
                key={`${shot}-${idx}`}
                type="button"
                onClick={() => setLightboxShot(shot)}
                className="aspect-video rounded-xl overflow-hidden bg-[#151a1e] border border-white/[0.06] hover:border-[#00b7ba] transition-colors cursor-pointer"
              >
                <img
                  src={shot}
                  alt={`Screenshot ${idx + 1}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Director / Creator & Cast */}
      {item && (directors.length > 0 || castMembers.length > 0) && (
        <section className="space-y-5">
          {directors.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg sm:text-xl font-bold text-[#e9edf0]">
                {item.type === 'tvshows' ? 'Creator' : 'Director'}
              </h2>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {directors.map((person, idx) => (
                  <div
                    key={`${person.name}-${idx}`}
                    className="w-28 shrink-0 rounded-xl bg-[#151a1e] border border-white/[0.06] p-2.5 text-center space-y-2"
                  >
                    <div className="w-16 h-16 mx-auto rounded-full overflow-hidden bg-[#232a31] flex items-center justify-center">
                      {person.photo ? (
                        <img
                          src={person.photo}
                          alt={person.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-sm font-semibold text-[#00b7ba]">
                          {person.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#e9edf0] line-clamp-1">{person.name}</p>
                      {person.role && (
                        <p className="text-[11px] text-[#8b959d] line-clamp-1">{person.role}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {castMembers.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg sm:text-xl font-bold text-[#e9edf0]">Cast</h2>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {castMembers.map((person, idx) => (
                  <div
                    key={`${person.name}-${idx}`}
                    className="w-28 shrink-0 rounded-xl bg-[#151a1e] border border-white/[0.06] p-2.5 text-center space-y-2"
                  >
                    <div className="w-16 h-16 mx-auto rounded-full overflow-hidden bg-[#232a31] flex items-center justify-center">
                      {person.photo ? (
                        <img
                          src={person.photo}
                          alt={person.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-sm font-semibold text-[#00b7ba]">
                          {person.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#e9edf0] line-clamp-1">{person.name}</p>
                      {person.role && (
                        <p className="text-[11px] text-[#8b959d] line-clamp-1">{person.role}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Share Strip */}
      {item?.web_url && (
        <section className="p-4 rounded-2xl bg-[#151a1e] border border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#e9edf0]">
            <Share2 className="w-4 h-4 text-[#00b7ba]" />
            Share this title
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-medium text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer"
            >
              {copiedLink ? 'Link Copied' : 'Copy Link'}
            </button>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-[38px] px-3.5 rounded-xl bg-[#3b5998] text-white text-xs font-semibold"
            >
              Facebook
            </a>
            <a
              href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareTitle)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-[38px] px-3.5 rounded-xl bg-[#14171a] border border-white/[0.12] text-white text-xs font-semibold"
            >
              X
            </a>
            <a
              href={`https://pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-[38px] px-3.5 rounded-xl bg-[#cb2027] text-white text-xs font-semibold"
            >
              Pinterest
            </a>
          </div>
        </section>
      )}

      {/* Related Titles */}
      {item && item.related.length > 0 && (
        <HorizontalRow title="Similar Titles" items={item.related} onSelect={onSelectCard} />
      )}

      {/* Comments Section */}
      {item && item.id > 0 && (
        <section className="p-5 rounded-2xl bg-[#151a1e] border border-white/[0.06] space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 text-lg font-bold text-[#e9edf0]">
              <MessageSquare className="w-5 h-5 text-[#00b7ba]" />
              Comments ({comments.length})
            </h2>
          </div>

          <form onSubmit={handleCommentSubmit} className="space-y-3">
            {!authUser && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={cAuthor}
                  onChange={(e) => setCAuthor(e.target.value)}
                  placeholder="Your name"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
                />
                <input
                  type="email"
                  required
                  value={cEmail}
                  onChange={(e) => setCEmail(e.target.value)}
                  placeholder="Your email"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
                />
              </div>
            )}
            <textarea
              required
              minLength={2}
              maxLength={1000}
              rows={3}
              value={cContent}
              onChange={(e) => setCContent(e.target.value)}
              placeholder={
                authUser
                  ? `Comment as ${authUser.name}…`
                  : 'Leave a comment or report a broken link…'
              }
              className="w-full p-3.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
            />
            {cError && <p className="text-xs text-[#f5b50a]">{cError}</p>}
            {cNotice && <p className="text-xs text-[#00b7ba]">{cNotice}</p>}
            <button
              type="submit"
              disabled={cSubmitting}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold hover:bg-[#19c8cb] disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {cSubmitting ? 'Posting…' : 'Post Comment'}
            </button>
          </form>

          {commentsLoading ? (
            <p className="text-xs text-[#8b959d]">Loading comments…</p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-[#8b959d]">No comments yet. Be the first to share your thoughts.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {comments.map((cm) => (
                <div key={cm.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#e9edf0]">{cm.author}</span>
                    {cm.date && <span className="text-xs text-[#8b959d]">{cm.date}</span>}
                  </div>
                  <p className="text-sm text-[#e9edf0]/90 leading-relaxed">{cm.content}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Player Overlay */}
      {showPlayer && item && (
        <PlayerOverlay
          item={item}
          initialServer={preferredServer}
          onClose={() => setShowPlayer(false)}
        />
      )}

      {/* Trailer Modal */}
      {showTrailer && item?.trailer_embed && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowTrailer(false)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-[#151a1e] border border-white/[0.1] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
              <p className="text-sm font-semibold text-[#e9edf0] truncate">
                Trailer — {item.title}
              </p>
              <div className="flex items-center gap-2">
                {item.trailer && (
                  <a
                    href={item.trailer}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[#00b7ba] hover:underline px-2 py-1"
                  >
                    Open in YouTube
                  </a>
                )}
                <button
                  type="button"
                  aria-label="Close trailer"
                  onClick={() => setShowTrailer(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={item.trailer_embed}
                title="Trailer"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Lightbox */}
      {lightboxShot && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxShot(null)}
        >
          <button
            type="button"
            aria-label="Close screenshot"
            onClick={() => setLightboxShot(null)}
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-[#151a1e] text-[#e9edf0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxShot}
            alt="Full screenshot"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90vh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
