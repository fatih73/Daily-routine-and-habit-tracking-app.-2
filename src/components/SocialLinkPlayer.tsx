import React, { useEffect, useRef } from 'react';
import {
  ExternalLink,
  FileAudio,
  Globe,
  Link2,
  Play,
} from 'lucide-react';
import {
  AppLanguage,
  MediaAttachment,
  SocialLinkPlatform,
} from '../types/planner';
import {
  getExternalLinkUrl,
  getPlatformDisplayName,
  getSocialEmbedInfo,
} from '../utils/socialLinks';
import { getTranslations } from '../i18n/translations';

export const SocialPlatformMark: React.FC<{
  platform: SocialLinkPlatform;
  className?: string;
}> = ({ platform, className = 'w-4 h-4' }) => {
  switch (platform) {
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81ZM10 15.1V8.9l5.2 3.1-5.2 3.1Z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M16.7 3h-2.8v11.6a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6.04.88.12V9a5.7 5.7 0 1 0 4.82 5.63V8.76a7.3 7.3 0 0 0 4.3 1.4V7.35A4.46 4.46 0 0 1 16.7 3Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect width="18" height="18" x="3" y="3" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    default:
      return <Link2 className={className} aria-hidden="true" />;
  }
};

export function getPlatformAccentClasses(platform: SocialLinkPlatform): string {
  switch (platform) {
    case 'youtube':
      return 'bg-rose-500/15 text-rose-600 dark:text-rose-400';
    case 'tiktok':
      return 'bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-100';
    case 'instagram':
      return 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400';
    case 'x':
      return 'bg-slate-800 text-slate-100 dark:bg-slate-700 dark:text-white';
    default:
      return 'bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)]';
  }
}

interface SocialLinkPlayerProps {
  attachment: MediaAttachment;
  language: AppLanguage;
  autoPlay?: boolean;
  expanded?: boolean;
  tone?: 'accent' | 'success' | 'danger';
}

export const SocialLinkPlayer: React.FC<SocialLinkPlayerProps> = ({
  attachment,
  language,
  autoPlay = true,
  expanded = false,
}) => {
  const t = getTranslations(language);
  const url = getExternalLinkUrl(attachment);
  const info = getSocialEmbedInfo(url);
  const platformName = getPlatformDisplayName(info.platform);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!autoPlay) return;
    const mediaEl = videoRef.current ?? audioRef.current;
    if (!mediaEl) return;

    mediaEl.play().catch(() => {
      if (videoRef.current) {
        videoRef.current.muted = true;
        void videoRef.current.play().catch(() => undefined);
      }
    });
  }, [attachment.id, autoPlay, info.directMediaKind]);

  if (info.directMediaKind === 'image') {
    return (
      <div className="flex items-center justify-center bg-slate-950 min-h-[170px]">
        <img
          key={attachment.id}
          src={info.originalUrl}
          alt={attachment.name}
          referrerPolicy="no-referrer"
          className={`w-full object-contain ${expanded ? 'max-h-[55vh]' : 'max-h-64'}`}
        />
      </div>
    );
  }

  if (info.directMediaKind === 'video') {
    return (
      <video
        ref={videoRef}
        key={attachment.id}
        src={info.originalUrl}
        controls
        autoPlay={autoPlay}
        playsInline
        className={`w-full bg-black ${expanded ? 'max-h-[55vh]' : 'max-h-64'}`}
      />
    );
  }

  if (info.directMediaKind === 'audio') {
    return (
      <div className="p-4 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 text-slate-100 space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <FileAudio className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {attachment.name}
            </p>
            <p className="text-[11px] font-mono-num text-slate-400 truncate">
              {info.hostname}
            </p>
          </div>
        </div>
        <audio
          ref={audioRef}
          key={attachment.id}
          src={info.originalUrl}
          controls
          autoPlay={autoPlay}
          className="w-full h-9"
        />
      </div>
    );
  }

  if (info.embedUrl) {
    const heightClass = info.isVerticalEmbed
      ? expanded
        ? 'h-[420px]'
        : 'h-[310px]'
      : expanded
      ? 'h-[360px]'
      : 'h-[230px]';

    return (
      <div className="bg-slate-950 flex flex-col">
        <div className={`w-full ${heightClass} bg-black relative`}>
          <iframe
            key={`${attachment.id}-${autoPlay ? 'play' : 'idle'}`}
            src={info.embedUrl}
            title={attachment.name}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0"
          />
        </div>
        <div className="px-3 py-2 bg-slate-900/95 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <SocialPlatformMark platform={info.platform} className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{platformName} · {info.hostname}</span>
          </span>
          <a
            href={info.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium shrink-0 transition-colors"
          >
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
            <span>{t.media.openExternalLink}</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 text-slate-100 space-y-3.5">
      <div className="flex items-start gap-3 min-w-0">
        <span
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${getPlatformAccentClasses(
            info.platform
          )}`}
        >
          {info.platform === 'link' ? (
            <Globe className="w-5 h-5" aria-hidden="true" />
          ) : (
            <SocialPlatformMark platform={info.platform} className="w-5 h-5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-mono-num text-slate-400">
            {platformName} · {info.hostname}
          </p>
          <p className="text-sm font-semibold text-white truncate mt-0.5">
            {attachment.name}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 break-all line-clamp-2">
            {info.originalUrl}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-slate-400 truncate">
          {t.media.directOpenHint}
        </span>
        <a
          href={info.originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium shrink-0 transition-colors"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.media.openExternalLink}</span>
        </a>
      </div>
    </div>
  );
};
