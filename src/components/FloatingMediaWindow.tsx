import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileAudio,
  Film,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Play,
  X,
  XCircle,
} from 'lucide-react';
import { AppLanguage, MediaAttachment } from '../types/planner';
import { formatBytes } from '../utils/scheduler';
import { getTranslations } from '../i18n/translations';
import {
  AudioWaveformVisual,
  isAudioMedia,
  isGifMedia,
  isImageMedia,
  isLinkMedia,
  isPlayableMediaUrl,
  isVideoMedia,
} from './MediaAttachments';
import { SocialLinkPlayer, SocialPlatformMark } from './SocialLinkPlayer';
import {
  getExternalLinkUrl,
  getPlatformDisplayName,
  getSocialEmbedInfo,
} from '../utils/socialLinks';

export interface FloatingMediaState {
  mode: 'start' | 'completed' | 'failed';
  taskId?: string;
  slotId?: string;
  subtaskId?: string;
  dateStr?: string;
  taskTitle: string;
  subtitle?: string;
  media: MediaAttachment[];
  initialMediaId?: string;
  initialExpanded?: boolean;
}

interface FloatingMediaWindowProps {
  floatingState: FloatingMediaState | null;
  language: AppLanguage;
  onClose: () => void;
  onMarkSuccessful?: () => void;
  onMarkFailed?: () => void;
}

export const FloatingMediaWindow: React.FC<FloatingMediaWindowProps> = ({
  floatingState,
  language,
  onClose,
  onMarkSuccessful,
  onMarkFailed,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    maxLeft: number;
    maxTop: number;
  } | null>(null);

  const playableMedia = (floatingState?.media ?? []).filter(isPlayableMediaUrl);

  useEffect(() => {
    if (!floatingState) return;
    setMinimized(false);
    setExpanded(Boolean(floatingState.initialExpanded));
    setDragOffset({ x: 0, y: 0 });
    const list = floatingState.media.filter(isPlayableMediaUrl);
    if (floatingState.initialMediaId) {
      const idx = list.findIndex((m) => m.id === floatingState.initialMediaId);
      setActiveIndex(idx >= 0 ? idx : 0);
    } else {
      setActiveIndex(0);
    }
  }, [floatingState]);

  const safeIndex =
    playableMedia.length > 0
      ? Math.min(activeIndex, playableMedia.length - 1)
      : 0;
  const activeItem = playableMedia[safeIndex];

  // Ensure HTML5 video/audio starts unmuted cleanly, falling back only if browser blocks unmuted autoplay
  useEffect(() => {
    if (!activeItem || isLinkMedia(activeItem)) return;
    const el = isVideoMedia(activeItem)
      ? videoRef.current
      : isAudioMedia(activeItem)
      ? audioRef.current
      : null;
    if (!el) return;

    el.muted = false;
    el.volume = 1;
    el.play().catch(() => {
      if (videoRef.current && isVideoMedia(activeItem)) {
        videoRef.current.muted = true;
        void videoRef.current.play().catch(() => undefined);
      }
    });
  }, [activeItem?.id]);

  const t = getTranslations(language);

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const width = wrapperRef.current?.offsetWidth ?? 390;
    const height = wrapperRef.current?.offsetHeight ?? 320;
    const maxLeft = -Math.max(0, window.innerWidth - Math.min(width, 200));
    const maxTop = -Math.max(0, window.innerHeight - Math.min(height, 140));

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore environments without pointer capture
    }

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
      maxLeft,
      maxTop,
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setDragOffset({
      x: Math.min(20, Math.max(dragRef.current.maxLeft, dragRef.current.origX + dx)),
      y: Math.min(20, Math.max(dragRef.current.maxTop, dragRef.current.origY + dy)),
    });
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    dragRef.current = null;
  };

  const isVisible = Boolean(floatingState && playableMedia.length > 0 && activeItem);

  const isStart = floatingState?.mode === 'start';
  const isSuccess = floatingState?.mode === 'completed';

  const modeLabel = isStart
    ? t.notifications.startedFloatingTitle
    : isSuccess
    ? t.media.outcomeSuccessTitle
    : t.notifications.failedFloatingTitle;

  const isLink = activeItem ? isLinkMedia(activeItem) : false;
  const linkInfo =
    activeItem && isLink
      ? getSocialEmbedInfo(getExternalLinkUrl(activeItem))
      : null;

  const badgeText = !activeItem
    ? ''
    : isLink && linkInfo
    ? getPlatformDisplayName(linkInfo.platform)
    : isVideoMedia(activeItem)
    ? t.media.videoBadge
    : isAudioMedia(activeItem)
    ? t.media.audioBadge
    : isGifMedia(activeItem)
    ? t.media.gifBadge
    : t.media.imageBadge;

  const widthClass = minimized
    ? 'w-[min(calc(100vw-2rem),320px)]'
    : expanded
    ? 'w-[min(calc(100vw-2rem),560px)]'
    : 'w-[min(calc(100vw-2rem),390px)]';

  return (
    <AnimatePresence>
      {isVisible && floatingState && activeItem && (
        <div
          ref={wrapperRef}
          style={{
            transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
          }}
          className={`fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-[70] ${widthClass}`}
        >
          <motion.aside
            key="floating-media-window"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            aria-label={`${t.notifications.floatingWindowTitle}: ${floatingState.taskTitle}`}
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 ring-1 ring-slate-900/10 dark:ring-white/10 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          >
            {/* Draggable Window Title Bar */}
            <div
              onPointerDown={handleHeaderPointerDown}
              onPointerMove={handleHeaderPointerMove}
              onPointerUp={handleHeaderPointerUp}
              onPointerCancel={handleHeaderPointerUp}
              title={t.notifications.dragToMove}
              className={`px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 select-none touch-none cursor-grab active:cursor-grabbing ${
                isStart
                  ? 'bg-slate-50/95 dark:bg-slate-900'
                  : isSuccess
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/35'
                  : 'bg-rose-50/80 dark:bg-rose-950/35'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isStart
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)]'
                      : isSuccess
                      ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {isStart ? (
                    <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
                  ) : isSuccess ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {modeLabel}
                    {floatingState.subtitle ? ` · ${floatingState.subtitle}` : ''}
                  </p>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {floatingState.taskTitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <GripHorizontal
                  className="hidden sm:block w-3.5 h-3.5 text-slate-400 mr-1"
                  aria-hidden="true"
                />
                {!minimized && (
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => !prev)}
                    aria-label={
                      expanded
                        ? t.notifications.restoreWindow
                        : t.notifications.expandWindow
                    }
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {expanded ? (
                      <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMinimized((prev) => !prev)}
                  aria-label={
                    minimized
                      ? t.notifications.restoreWindow
                      : t.notifications.minimizeWindow
                  }
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {minimized ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.media.closeOutcomeModal}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Media Viewport (kept mounted while minimized so audio/video keeps playing) */}
            <div className={minimized ? 'sr-only' : 'block'}>
              <div className="relative bg-slate-950">
                {isLink && (
                  <SocialLinkPlayer
                    attachment={activeItem}
                    language={language}
                    autoPlay
                    expanded={expanded}
                    tone={isStart ? 'accent' : isSuccess ? 'success' : 'danger'}
                  />
                )}

                {isImageMedia(activeItem) && (
                  <div className="flex items-center justify-center bg-slate-950 min-h-[170px]">
                    <img
                      key={activeItem.id}
                      src={activeItem.dataUrl}
                      alt={activeItem.name}
                      referrerPolicy="no-referrer"
                      className={`w-full object-contain ${
                        expanded ? 'max-h-[55vh]' : 'max-h-60'
                      }`}
                    />
                  </div>
                )}

                {isVideoMedia(activeItem) && (
                  <video
                    ref={videoRef}
                    key={activeItem.id}
                    src={activeItem.dataUrl}
                    controls
                    autoPlay
                    playsInline
                    className={`w-full bg-black ${
                      expanded ? 'max-h-[55vh]' : 'max-h-64'
                    }`}
                  />
                )}

                {isAudioMedia(activeItem) && (
                  <div className="p-4 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 text-slate-100 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                          <FileAudio className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white truncate">
                            {activeItem.name}
                          </p>
                          <p className="text-[11px] font-mono-num text-slate-400">
                            {t.media.audioBadge} · {formatBytes(activeItem.size)}
                          </p>
                        </div>
                      </div>
                      <AudioWaveformVisual
                        compact
                        tone={
                          isStart ? 'accent' : isSuccess ? 'success' : 'danger'
                        }
                      />
                    </div>
                    <audio
                      ref={audioRef}
                      key={activeItem.id}
                      src={activeItem.dataUrl}
                      controls
                      autoPlay
                      className="w-full h-9"
                    />
                  </div>
                )}

                {playableMedia.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex(
                          (safeIndex - 1 + playableMedia.length) %
                            playableMedia.length
                        )
                      }
                      aria-label={t.media.previousItem}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-900/80 border border-slate-700 text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((safeIndex + 1) % playableMedia.length)
                      }
                      aria-label={t.media.nextItem}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-900/80 border border-slate-700 text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              {/* Caption + Multi-Media Strip + Start->Outcome Actions */}
              <div className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="truncate font-medium">{activeItem.name}</span>
                  <span className="font-mono-num text-slate-400 shrink-0">
                    {badgeText}
                    {!isLink ? ` · ${formatBytes(activeItem.size)}` : ''}
                    {playableMedia.length > 1
                      ? ` · ${safeIndex + 1}/${playableMedia.length}`
                      : ''}
                  </span>
                </div>

                {playableMedia.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {playableMedia.map((item, idx) => {
                      const active = idx === safeIndex;
                      const itemLinkInfo = isLinkMedia(item)
                        ? getSocialEmbedInfo(getExternalLinkUrl(item))
                        : null;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          aria-label={item.name}
                          className={`w-11 h-9 rounded-lg overflow-hidden border shrink-0 flex items-center justify-center bg-slate-100 dark:bg-slate-950 cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] ring-2 ring-[var(--accent-ring)]'
                              : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                          }`}
                        >
                          {itemLinkInfo ? (
                            itemLinkInfo.thumbnailUrl ? (
                              <img
                                src={itemLinkInfo.thumbnailUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <SocialPlatformMark
                                platform={itemLinkInfo.platform}
                                className="w-3.5 h-3.5 text-slate-700 dark:text-slate-200"
                              />
                            )
                          ) : isImageMedia(item) ? (
                            <img
                              src={item.dataUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : isVideoMedia(item) ? (
                            <Film
                              className="w-3.5 h-3.5 text-slate-500"
                              aria-hidden="true"
                            />
                          ) : (
                            <FileAudio
                              className="w-3.5 h-3.5 text-[var(--accent)]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {isStart && (onMarkSuccessful || onMarkFailed) && (
                  <div className="pt-1 flex items-center justify-end gap-2">
                    {onMarkFailed && (
                      <button
                        type="button"
                        onClick={onMarkFailed}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-medium cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.notifications.markFailed}</span>
                      </button>
                    )}
                    {onMarkSuccessful && (
                      <button
                        type="button"
                        onClick={onMarkSuccessful}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.notifications.markDone}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
