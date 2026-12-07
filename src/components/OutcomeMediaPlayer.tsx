import React from 'react';
import { AlertTriangle, CheckCircle2, FileAudio, Film, X } from 'lucide-react';
import { AppLanguage, MediaAttachment } from '../types/planner';
import { getTranslations } from '../i18n/translations';
import { isAudioMedia, isGifMedia, isImageMedia, isVideoMedia } from './MediaAttachments';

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
  if (!outcomeState || outcomeState.media.length === 0) return null;

  const t = getTranslations(language);
  const isSuccess = outcomeState.outcome === 'completed';

  const headerTitle = isSuccess
    ? t.media.outcomeSuccessTitle
    : t.media.outcomeFailureTitle;
  const headerSubtitle = isSuccess
    ? t.media.outcomeSuccessSubtitle(outcomeState.taskTitle)
    : t.media.outcomeFailureSubtitle(outcomeState.taskTitle);

  const mediaBody = (
    <div className="space-y-3">
      {outcomeState.media.map((item) => {
        const playableUrl = item.dataUrl && !item.dataUrl.startsWith('idb://');
        if (!playableUrl) return null;

        if (isImageMedia(item)) {
          return (
            <div
              key={item.id}
              className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex flex-col items-center"
            >
              <img
                src={item.dataUrl}
                alt={item.name}
                referrerPolicy="no-referrer"
                className="max-h-72 w-auto object-contain"
              />
              <div className="w-full px-3 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">{item.name}</span>
                <span className="font-mono-num shrink-0">
                  {isGifMedia(item) ? t.media.gifBadge : t.media.imageBadge}
                </span>
              </div>
            </div>
          );
        }

        if (isVideoMedia(item)) {
          return (
            <div
              key={item.id}
              className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950"
            >
              <video
                src={item.dataUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-72 bg-black"
              />
              <div className="px-3 py-1.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono-num shrink-0">{t.media.videoBadge}</span>
              </div>
            </div>
          );
        }

        if (isAudioMedia(item)) {
          return (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 space-y-2"
            >
              <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium truncate">
                  <FileAudio className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                  {t.media.audioBadge}
                </span>
              </div>
              <audio
                src={item.dataUrl}
                controls
                autoPlay
                className="w-full h-10"
              />
            </div>
          );
        }

        return null;
      })}
    </div>
  );

  if (variant === 'embedded') {
    return (
      <div
        className={`rounded-2xl border p-4 space-y-3 ${
          isSuccess
            ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30'
            : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {isSuccess ? (
              <CheckCircle2
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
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
        {mediaBody}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div
          className={`px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 ${
            isSuccess
              ? 'bg-emerald-50/60 dark:bg-emerald-950/30'
              : 'bg-rose-50/60 dark:bg-rose-950/30'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            {isSuccess ? (
              <CheckCircle2
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {headerTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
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
          {mediaBody}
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
      </div>
    </div>
  );
};
