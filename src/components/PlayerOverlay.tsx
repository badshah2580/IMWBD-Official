import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Maximize,
  Minimize,
  Play,
} from 'lucide-react';
import type { ItemDetail, ServerSource } from '../types/imwbd.ts';
import { getHistory, recordHistory } from '../lib/storage.ts';

interface PlayerOverlayProps {
  item: ItemDetail;
  initialServer?: string;
  onClose: () => void;
}

export const PlayerOverlay: React.FC<PlayerOverlayProps> = ({
  item,
  initialServer,
  onClose,
}) => {
  const servers: ServerSource[] = item.servers;
  const savedHistory = getHistory().find((h) => h.id === item.id);

  const defaultServer =
    servers.find((s) => s.name === (initialServer || savedHistory?.lastServer)) ||
    servers[0];

  const [activeServer, setActiveServer] = useState<ServerSource | undefined>(defaultServer);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const isDirectVideo = Boolean(
    activeServer?.url && /\.(mp4|m3u8|webm)(\?.*)?$/i.test(activeServer.url),
  );

  useEffect(() => {
    if (activeServer) {
      recordHistory(item, { lastServer: activeServer.name });
    }
  }, [activeServer, item]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen denied
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#0e1215] flex flex-col overflow-hidden"
    >
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 h-14 bg-[#151a1e] border-b border-white/[0.06] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit player"
            className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#e9edf0] hover:bg-[#1b2127] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#e9edf0] truncate">{item.title}</p>
            {activeServer && (
              <p className="text-[11px] text-[#00b7ba] truncate">{activeServer.name}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {item.web_url && (
            <a
              href={item.web_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-xs font-medium text-[#8b959d] hover:text-[#e9edf0] whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-[#f5b50a]" />
              <span className="hidden sm:inline">Report / Open on Site</span>
              <ExternalLink className="w-3.5 h-3.5 sm:hidden" />
            </a>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#1b2127] border border-white/[0.08] text-[#e9edf0] hover:border-[#00b7ba] cursor-pointer"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <div className="flex-1 bg-black flex items-center justify-center relative min-h-0">
        {!activeServer ? (
          <div className="text-center p-6 space-y-3">
            <Play className="w-10 h-10 text-[#00b7ba] mx-auto" />
            <p className="text-sm text-[#e9edf0]">No streaming server available for this title.</p>
            {item.web_url && (
              <a
                href={item.web_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold"
              >
                Open on Website
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        ) : isDirectVideo ? (
          <video
            ref={videoRef}
            key={activeServer.url}
            src={activeServer.url}
            controls
            autoPlay
            playsInline
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (savedHistory?.positionSec && savedHistory.positionSec > 5) {
                v.currentTime = savedHistory.positionSec;
              }
            }}
            onTimeUpdate={(e) => {
              const sec = Math.floor(e.currentTarget.currentTime);
              if (sec > 0 && sec % 10 === 0) {
                recordHistory(item, { positionSec: sec, lastServer: activeServer.name });
              }
            }}
            className="w-full h-full max-h-full object-contain"
          />
        ) : (
          <iframe
            key={activeServer.url}
            src={activeServer.url}
            title={`${item.title} — ${activeServer.name}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0"
          />
        )}
      </div>

      {(servers.length > 0 || isDirectVideo) && (
        <div className="px-4 sm:px-6 py-3 bg-[#151a1e] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-xs font-medium text-[#8b959d] shrink-0 mr-1">Servers:</span>
            {servers.map((srv) => {
              const selected = activeServer?.url === srv.url;
              return (
                <button
                  key={`${srv.name}-${srv.url}`}
                  type="button"
                  onClick={() => setActiveServer(srv)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#00b7ba] text-[#04171a]'
                      : 'bg-[#1b2127] text-[#e9edf0] border border-white/[0.08] hover:border-[#00b7ba]/50'
                  }`}
                >
                  {srv.name}
                </button>
              );
            })}
          </div>

          {isDirectVideo && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#8b959d]">Speed:</span>
              {[1, 1.25, 1.5, 2].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer ${
                    playbackRate === rate
                      ? 'bg-[#00b7ba] text-[#04171a]'
                      : 'bg-[#1b2127] text-[#8b959d] hover:text-[#e9edf0]'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
