import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileAudio,
  Film,
  Image as ImageIcon,
  X,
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

export interface OutcomeMediaState {
  outcome: 'completed' | 'failed';
  taskTitle: string;
  subtitle?: string;
  media: MediaAttachment[];
  source: 'app' | 'notification';
}

interface OutcomeMediaShowcaseProps {
  outcomeState: OutcomeMediaState | null;
  onClose: () => void;
  language: AppLanguage;
  variant?: 'modal' | 'embedded';
}

export const OutcomeMediaShowcase: React.FC<OutcomeMediaShowcaseProps> = ({
  outcomeState,
  onClose,
  language,
  variant = 'modal',
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  const playableMedia = (outcomeState?.media ?? []).filter(isPlayableMediaUrl);

  useEffect(() => {
    setActiveIndex(0);
  }, [outcomeState]);

  if (!outcomeState || playableMedia.length === 0) return null;

  const safeIndex = Math.min(activeIndex, playableMedia.length - 1);
  const activeItem = playableMedia[safeIndex];

  const t = getTranslations(language);
  const isSuccess = outcomeState.outcome === 'completed';

  const headerTitle = isSuccess
    ? t.media.outcomeSuccessTitle
    : t.media.outcomeFailureTitle;
  const headerSubtitle = isSuccess
    ? t.media.outcomeSuccessSubtitle(outcomeState.taskTitle)
    : t.media.outcomeFailureSubtitle(outcomeState.taskTitle);

  const badgeForItem = (item: MediaAttachment) => {
    if (isLinkMedia(item)) {
      return getPlatformDisplayName(
        getSocialEmbedInfo(getExternalLinkUrl(item)).platform
      );
    }
    return isVideoMedia(item)
      ? t.media.videoBadge
      : isAudioMedia(item)
      ? t.media.audioBadge
      : isGifMedia(item)
      ? t.media.gifBadge
      : t.media.imageBadge;
  };

  const mediaStage = (
    <div className="space-y-3">
      {/* Studio Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
        {isLinkMedia(activeItem) && (
          <SocialLinkPlayer
            attachment={activeItem}
            language={language}
            autoPlay
            expanded={variant === 'modal'}
            tone={isSuccess ? 'success' : 'danger'}
          />
        )}

        {isImageMedia(activeItem) && (
          <div className="relative flex items-center justify-center bg-slate-950 min-h-[210px] max-h-80">
            <img
              key={activeItem.id}
              src={activeItem.dataUrl}
              alt={activeItem.name}
              referrerPolicy="no-referrer"
              className="max-h-80 w-full object-contain"
            />
          </div>
        )}

        {isVideoMedia(activeItem) && (
          <div className="bg-black flex items-center justify-center">
            <video
              key={activeItem.id}
              src={activeItem.dataUrl}
              controls
              autoPlay
              playsInline
              className="w-full max-h-80 bg-black"
            />
          </div>
        )}

        {isAudioMedia(activeItem) && (
          <div className="p-4 sm:p-5 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 text-slate-100 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isSuccess
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  <FileAudio className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {activeItem.name}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-400">
                    {t.media.audioBadge} · {formatBytes(activeItem.size)}
                  </p>
                </div>
              </div>
              <AudioWaveformVisual tone={isSuccess ? 'success' : 'danger'} />
            </div>
            <audio
              key={activeItem.id}
              src={activeItem.dataUrl}
              controls
              autoPlay
              className="w-full h-10"
            />
          </div>
        )}

        {/* Prev / Next Arrows for Multi-Clip Playback */}
        {playableMedia.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setActiveIndex(
                  (safeIndex - 1 + playableMedia.length) % playableMedia.length
                )
              }
              aria-label={t.media.previousItem}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/80 border border-slate-700 text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveIndex((safeIndex + 1) % playableMedia.length)
              }
              aria-label={t.media.nextItem}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/80 border border-slate-700 text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        )}

        {/* Caption Bar */}
        <div className="px-3.5 py-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="truncate font-medium">{activeItem.name}</span>
          <span className="font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
            {badgeForItem(activeItem)}
            {!isLinkMedia(activeItem) ? ` · ${formatBytes(activeItem.size)}` : ''}
            {playableMedia.length > 1
              ? ` · ${safeIndex + 1}/${playableMedia.length}`
              : ''}
          </span>
        </div>
      </div>

      {/* Multi-Media Switcher Strip */}
      {playableMedia.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {playableMedia.map((item, idx) => {
            const active = idx === safeIndex;
            const linkInfo = isLinkMedia(item)
              ? getSocialEmbedInfo(getExternalLinkUrl(item))
              : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative w-14 h-11 rounded-lg overflow-hidden border shrink-0 transition-all cursor-pointer flex items-center justify-center bg-slate-100 dark:bg-slate-950 ${
                  active
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent-ring)]'
                    : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                }`}
                aria-label={item.name}
              >
                {linkInfo ? (
                  linkInfo.thumbnailUrl ? (
                    <img
                      src={linkInfo.thumbnailUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <SocialPlatformMark
                      platform={linkInfo.platform}
                      className="w-4 h-4 text-slate-700 dark:text-slate-200"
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
                    className="w-4 h-4 text-slate-600 dark:text-slate-300"
                    aria-hidden="true"
                  />
                ) : isAudioMedia(item) ? (
                  <FileAudio
                    className="w-4 h-4 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                ) : (
                  <ImageIcon className="w-4 h-4 text-slate-400" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  if (variant === 'embedded') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={`rounded-2xl border p-4 space-y-3.5 ${
          isSuccess
            ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30'
            : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isSuccess
                  ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {headerTitle}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {headerSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.notifications.clearOutcomePreview}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-white/70 dark:hover:bg-slate-900 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {mediaStage}
      </motion.div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
        role="dialog"
        aria-modal="true"
        aria-label={headerTitle}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.18 }}
          className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          <div
            className={`px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 ${
              isSuccess
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'bg-rose-50/70 dark:bg-rose-950/30'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isSuccess
                    ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {headerTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                  {headerSubtitle}
                </p>
                {outcomeState.subtitle && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {outcomeState.subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.media.closeOutcomeModal}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-white/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 max-h-[75vh] overflow-y-auto space-y-4">
            {mediaStage}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium cursor-pointer"
              >
                {t.media.closeOutcomeModal}
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
