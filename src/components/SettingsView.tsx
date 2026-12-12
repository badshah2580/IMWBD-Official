import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  LogIn,
  LogOut,
  Mail,
  Send,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { clearApiCache, getAppPageInfo, postAppReview } from '../lib/api.ts';
import { clearHistory, clearWatchlist, getSettings, saveSettings } from '../lib/storage.ts';
import type { AppPageInfo, AppSettings, AuthUser, ConfigResponse } from '../types/imwbd.ts';

interface SettingsViewProps {
  config: ConfigResponse | null;
  authUser: AuthUser | null;
  authToken: string | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onDataCleared: () => void;
  onSettingsChanged: (settings: AppSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  authUser,
  authToken,
  onOpenAuth,
  onLogout,
  onDataCleared,
  onSettingsChanged,
}) => {
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());
  const [feedback, setFeedback] = useState('');

  // Community ratings & reviews
  const [appInfo, setAppInfo] = useState<AppPageInfo | null>(null);
  const [reviewSort, setReviewSort] = useState<'new' | 'hi' | 'lo'>('new');
  const [ratingVal, setRatingVal] = useState(5);
  const [revName, setRevName] = useState(authUser?.name || '');
  const [revText, setRevText] = useState('');
  const [revSending, setRevSending] = useState(false);
  const [revMessage, setRevMessage] = useState('');
  const [revError, setRevError] = useState('');

  useEffect(() => {
    if (authUser) setRevName(authUser.name);
  }, [authUser]);

  useEffect(() => {
    getAppPageInfo()
      .then(setAppInfo)
      .catch(() => {});
  }, []);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 3000);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
    onSettingsChanged(next);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError('');
    setRevMessage('');
    setRevSending(true);
    try {
      const res = await postAppReview(
        { rating: ratingVal, name: revName, review: revText },
        authToken,
      );
      setRevMessage(res.message);
      setRevText('');
      const refreshed = await getAppPageInfo().catch(() => appInfo);
      if (refreshed) setAppInfo(refreshed);
    } catch (err) {
      setRevError(err instanceof Error ? err.message : 'Could not send rating.');
    } finally {
      setRevSending(false);
    }
  };

  const sortedReviews = useMemo(() => {
    const list = [...(appInfo?.reviews || [])];
    if (reviewSort === 'hi') return list.sort((a, b) => b.rating - a.rating || b.ts - a.ts);
    if (reviewSort === 'lo') return list.sort((a, b) => a.rating - b.rating || b.ts - a.ts);
    return list.sort((a, b) => b.ts - a.ts);
  }, [appInfo, reviewSort]);

  return (
    <div className="max-w-3xl space-y-6 pb-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#e9edf0]">Account &amp; Settings</h1>
          <p className="text-sm text-[#8b959d] mt-1">
            Sign in, playback preferences, ratings, and site links
          </p>
        </div>
        {feedback && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00b7ba]">
            <Check className="w-4 h-4" />
            {feedback}
          </span>
        )}
      </div>

      {/* Account & Role Card (View-Only — No Admin Dashboard Access) */}
      <section className="p-5 rounded-2xl bg-[#151a1e] border border-white/[0.06]">
        {authUser ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[#00b7ba]/15 border border-[#00b7ba]/40 flex items-center justify-center text-[#00b7ba] font-bold text-base shrink-0">
                {authUser.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base font-bold text-[#e9edf0] truncate">{authUser.name}</p>
                  <span
                    className={`text-xs font-semibold ${
                      authUser.role === 'admin' ? 'text-[#00b7ba]' : 'text-[#8b959d]'
                    }`}
                  >
                    · {authUser.role === 'admin' ? 'Admin' : 'User'}
                  </span>
                </div>
                <p className="text-xs text-[#8b959d] truncate">{authUser.email}</p>
                {authUser.role === 'admin' && (
                  <p className="text-[11px] text-[#00b7ba]">
                    WordPress Admin email verified (view-only app mode — admin panel stays hidden)
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-semibold text-[#e9edf0] hover:border-[#f5b50a] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#1b2127] border border-white/[0.08] flex items-center justify-center text-[#8b959d]">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#e9edf0]">Sign In / Account</h2>
                <p className="text-xs text-[#8b959d]">
                  Sign in with your WordPress email or create an IMWBD User account.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold hover:bg-[#19c8cb] cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
          </div>
        )}
      </section>

      {/* Playback & Cache */}
      <section className="rounded-2xl bg-[#151a1e] border border-white/[0.06] divide-y divide-white/[0.06]">
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#e9edf0]">Preferred Stream Server</h2>
            <p className="text-xs text-[#8b959d] mt-0.5">
              Default server selected first when opening a title
            </p>
          </div>
          <select
            value={settings.preferredServer}
            onChange={(e) => updateSettings({ preferredServer: e.target.value })}
            className="min-h-[42px] px-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] focus:outline-none focus:border-[#00b7ba]"
          >
            <option value="Server 1">Server 1</option>
            <option value="Server 2">Server 2</option>
            <option value="Server 3">Server 3</option>
          </select>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#e9edf0]">Clear Watch History &amp; Cache</h2>
            <p className="text-xs text-[#8b959d] mt-0.5">
              Removes recently watched titles and refreshes catalog data
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                clearHistory();
                clearApiCache();
                onDataCleared();
                showToast('History and cache cleared');
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-medium text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear History
            </button>
            <button
              type="button"
              onClick={() => {
                clearWatchlist();
                onDataCleared();
                showToast('My List cleared');
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-medium text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
            >
              Clear List
            </button>
          </div>
        </div>
      </section>

      {/* Community Ratings & Reviews */}
      <section className="p-5 rounded-2xl bg-[#151a1e] border border-white/[0.06] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#e9edf0]">Ratings &amp; Feedback</h2>
          {appInfo && appInfo.stats.count > 0 && (
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f5b50a] tabular-nums">
              <Star className="w-4 h-4 fill-[#f5b50a]" />
              {appInfo.stats.avg.toFixed(1)}
              <span className="text-xs text-[#8b959d] font-normal">
                ({appInfo.stats.count} ratings)
              </span>
            </div>
          )}
        </div>

        {appInfo && appInfo.stats.count > 0 && (
          <div className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const cnt = appInfo.stats.dist[star] || 0;
              const pct = Math.round((cnt / appInfo.stats.count) * 100);
              return (
                <div key={star} className="flex items-center gap-2.5 text-xs tabular-nums">
                  <span className="w-7 text-[#8b959d]">{star} ★</span>
                  <div className="flex-1 h-2 rounded-full bg-[#1b2127] overflow-hidden">
                    <div
                      className="h-full bg-[#00b7ba] rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-[#8b959d]">{cnt}</span>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleReviewSubmit} className="p-4 rounded-xl bg-[#0e1215] border border-white/[0.06] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#e9edf0]">Rate your experience</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-label={`${v} star`}
                  onClick={() => setRatingVal(v)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      v <= ratingVal ? 'text-[#f5b50a] fill-[#f5b50a]' : 'text-[#8b959d]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
          {!authUser && (
            <input
              type="text"
              required
              maxLength={40}
              value={revName}
              onChange={(e) => setRevName(e.target.value)}
              placeholder="Your name"
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#151a1e] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
            />
          )}
          <textarea
            rows={2}
            maxLength={600}
            value={revText}
            onChange={(e) => setRevText(e.target.value)}
            placeholder="Share your experience (optional)…"
            className="w-full p-3 rounded-xl bg-[#151a1e] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
          />
          {revError && <p className="text-xs text-[#f5b50a]">{revError}</p>}
          {revMessage && <p className="text-xs text-[#00b7ba]">{revMessage}</p>}
          <button
            type="submit"
            disabled={revSending}
            className="min-h-[40px] px-4 rounded-xl bg-[#00b7ba] text-[#04171a] text-xs font-semibold hover:bg-[#19c8cb] disabled:opacity-60 cursor-pointer"
          >
            {revSending ? 'Sending…' : 'Submit Rating'}
          </button>
        </form>

        {sortedReviews.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#8b959d]">User Reviews</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['new', 'Latest'],
                    ['hi', 'Highest'],
                    ['lo', 'Lowest'],
                  ] as const
                ).map(([s, label]) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setReviewSort(s)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                      reviewSort === s
                        ? 'bg-[#00b7ba] text-[#04171a]'
                        : 'bg-[#1b2127] text-[#8b959d] hover:text-[#e9edf0]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {sortedReviews.slice(0, 6).map((rv, idx) => (
                <div key={`${rv.name}-${idx}`} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#e9edf0]">{rv.name}</span>
                    <span className="text-[11px] text-[#f5b50a]">
                      {'★'.repeat(rv.rating)}
                      <span className="text-[#8b959d] ml-1.5">{rv.date}</span>
                    </span>
                  </div>
                  {rv.text && <p className="text-xs text-[#8b959d] leading-relaxed">{rv.text}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Site Links, Contact & Notice */}
      <section className="p-5 rounded-2xl bg-[#151a1e] border border-white/[0.06] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-[#8b959d]">Contact or Report</span>
          {config?.footer_email && (
            <a
              href={`mailto:${config.footer_email}`}
              className="inline-flex items-center gap-1.5 text-[#00b7ba] font-medium hover:underline"
            >
              <Mail className="w-4 h-4" />
              {config.footer_email}
            </a>
          )}
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <a
            href={config?.url || 'https://imwbd.zhlaundry.com/'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-medium text-[#e9edf0] hover:border-[#00b7ba]"
          >
            IMWBD Website
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {(appInfo?.telegram || config?.telegram) && (
            <a
              href={appInfo?.telegram || config?.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-medium text-[#e9edf0] hover:border-[#00b7ba]"
            >
              <Send className="w-3.5 h-3.5 text-[#00b7ba]" />
              Telegram
            </a>
          )}

          {(appInfo?.facebook || config?.facebook) && (
            <a
              href={appInfo?.facebook || config?.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-medium text-[#e9edf0] hover:border-[#00b7ba]"
            >
              Facebook
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {config?.footer_notice && (
          <p className="text-xs text-[#8b959d] leading-relaxed pt-2 border-t border-white/[0.06]">
            {config.footer_notice}
          </p>
        )}
      </section>
    </div>
  );
};
