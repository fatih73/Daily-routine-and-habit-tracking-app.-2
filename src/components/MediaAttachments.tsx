import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileAudio,
  FileText,
  Film,
  Image as ImageIcon,
  Maximize2,
  Paperclip,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  MediaAttachment,
  MediaTriggerOutcome,
} from '../types/planner';
import { formatBytes } from '../utils/scheduler';
import { readFileAsDataUrl } from '../utils/storage';
import { getTranslations } from '../i18n/translations';

interface MediaAttachmentsProps {
  attachments: MediaAttachment[];
  onAdd: (attachment: MediaAttachment) => void;
  onRemove: (attachmentId: string) => void;
  onUpdateTrigger?: (attachmentId: string, triggerOn: MediaTriggerOutcome) => void;
  defaultTriggerOn?: MediaTriggerOutcome;
  allowTriggerSelect?: boolean;
  compact?: boolean;
  label?: string;
  language?: AppLanguage;
}

export const MAX_MEDIA_FILE_MB = 20;
export const MAX_FILE_BYTES = MAX_MEDIA_FILE_MB * 1024 * 1024; // 20 MB limit (persisted via IndexedDB)

export function isGifMedia(att: MediaAttachment): boolean {
  return att.type === 'image/gif' || att.name.toLowerCase().endsWith('.gif');
}

export function isImageMedia(att: MediaAttachment): boolean {
  return att.type.startsWith('image/');
}

export function isVideoMedia(att: MediaAttachment): boolean {
  return att.type.startsWith('video/');
}

export function isAudioMedia(att: MediaAttachment): boolean {
  return att.type.startsWith('audio/');
}

export function isPlayableMediaUrl(att: MediaAttachment): boolean {
  return Boolean(att.dataUrl && !att.dataUrl.startsWith('idb://'));
}

const WAVEFORM_HEIGHTS = [
  28, 52, 82, 42, 95, 64, 38, 76, 92, 54, 70, 44, 88, 60, 35, 74, 48, 30,
];

export const AudioWaveformVisual: React.FC<{
  compact?: boolean;
  tone?: 'accent' | 'success' | 'danger';
}> = ({ compact = false, tone = 'accent' }) => {
  const barClass =
    tone === 'success'
      ? 'fill-emerald-500/80 dark:fill-emerald-400/80'
      : tone === 'danger'
      ? 'fill-rose-500/80 dark:fill-rose-400/80'
      : 'fill-[var(--accent)] opacity-80';

  const count = compact ? 12 : WAVEFORM_HEIGHTS.length;
  const heights = WAVEFORM_HEIGHTS.slice(0, count);

  return (
    <svg
      viewBox={`0 0 ${count * 6} 32`}
      className={compact ? 'w-14 h-5 shrink-0' : 'w-24 h-7 shrink-0'}
      aria-hidden="true"
    >
      {heights.map((pct, idx) => {
        const h = Math.max(4, Math.round((pct / 100) * 28));
        const y = Math.round((32 - h) / 2);
        return (
          <rect
            key={idx}
            x={idx * 6 + 1}
            y={y}
            width={3.5}
            height={h}
            rx={1.75}
            className={barClass}
          />
        );
      })}
    </svg>
  );
};

interface MediaLightboxProps {
  items: MediaAttachment[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
  language?: AppLanguage;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({
  items,
  activeIndex,
  onClose,
  onChangeIndex,
  language = 'en',
}) => {
  const t = getTranslations(language);
  const isOpen = activeIndex !== null && items[activeIndex] !== undefined;
  const current = isOpen && activeIndex !== null ? items[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((activeIndex - 1 + items.length) % items.length);
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((activeIndex + 1) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeIndex, items.length, onClose, onChangeIndex]);

  if (!isOpen || !current || activeIndex === null) return null;

  const badgeText = isVideoMedia(current)
    ? t.media.videoBadge
    : isAudioMedia(current)
    ? t.media.audioBadge
    : isGifMedia(current)
    ? t.media.gifBadge
    : t.media.imageBadge;

  const playable = isPlayableMediaUrl(current);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={current.name}
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 8 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="relative max-w-3xl w-full rounded-2xl border border-slate-800 bg-slate-900 text-slate-100 overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-slate-900/95">
            <div className="min-w-0 flex items-center gap-2.5">
              <span className="text-[11px] font-mono-num font-semibold text-slate-400">
                {badgeText}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-sm font-medium text-slate-100 truncate">
                {current.name}
              </span>
              <span className="hidden sm:inline text-xs font-mono-num text-slate-400 shrink-0">
                {formatBytes(current.size)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {items.length > 1 && (
                <span className="text-xs font-mono-num text-slate-400 mr-1">
                  {activeIndex + 1} / {items.length}
                </span>
              )}
              {playable && (
                <a
                  href={current.dataUrl}
                  download={current.name}
                  aria-label={`Download ${current.name}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={t.media.closePreview}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Stage */}
          <div className="relative bg-slate-950 flex items-center justify-center min-h-[240px] max-h-[75vh] p-4 sm:p-6">
            {playable && isImageMedia(current) && (
              <img
                src={current.dataUrl}
                alt={current.name}
                referrerPolicy="no-referrer"
                className="max-h-[68vh] w-auto object-contain rounded-xl"
              />
            )}

            {playable && isVideoMedia(current) && (
              <video
                key={current.id}
                src={current.dataUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[68vh] rounded-xl bg-black"
              />
            )}

            {playable && isAudioMedia(current) && (
              <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                      <FileAudio className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {current.name}
                      </p>
                      <p className="text-xs font-mono-num text-slate-400">
                        {formatBytes(current.size)}
                      </p>
                    </div>
                  </div>
                  <AudioWaveformVisual />
                </div>
                <audio
                  key={current.id}
                  src={current.dataUrl}
                  controls
                  autoPlay
                  className="w-full h-10"
                />
              </div>
            )}

            {items.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangeIndex((activeIndex - 1 + items.length) % items.length)
                  }
                  aria-label={t.media.previousItem}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/85 border border-slate-700 text-slate-100 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeIndex((activeIndex + 1) % items.length)}
                  aria-label={t.media.nextItem}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/85 border border-slate-700 text-slate-100 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export const MediaAttachments: React.FC<MediaAttachmentsProps> = ({
  attachments,
  onAdd,
  onRemove,
  onUpdateTrigger,
  defaultTriggerOn = 'always',
  allowTriggerSelect = false,
  compact = false,
  label,
  language = 'en',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const t = getTranslations(language);
  const displayLabel = label ?? t.media.attachments;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (const file of Array.from(files)) {
      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg(t.media.fileTooLargeError(file.name, MAX_MEDIA_FILE_MB));
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const newAttachment: MediaAttachment = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          type: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl,
          createdAt: new Date().toISOString(),
          triggerOn: defaultTriggerOn,
        };
        onAdd(newAttachment);
      } catch {
        setErrorMsg(t.media.readError(file.name));
      }
    }

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const images = attachments.filter(isImageMedia);
  const videos = attachments.filter(isVideoMedia);
  const audios = attachments.filter(isAudioMedia);
  const docs = attachments.filter(
    (a) => !isImageMedia(a) && !isVideoMedia(a) && !isAudioMedia(a)
  );
  const lightboxItems = [...images, ...videos, ...audios];

  const openInLightbox = (attId: string) => {
    const idx = lightboxItems.findIndex((item) => item.id === attId);
    if (idx !== -1) {
      setLightboxIndex(idx);
    }
  };

  const renderTriggerSelector = (att: MediaAttachment) => {
    if (!allowTriggerSelect || !onUpdateTrigger) return null;
    const current = att.triggerOn ?? 'always';
    return (
      <select
        aria-label={`${t.media.triggerLabel}: ${att.name}`}
        value={current}
        onChange={(e) =>
          onUpdateTrigger(att.id, e.target.value as MediaTriggerOutcome)
        }
        className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
      >
        <option value="always">{t.media.triggerAlways}</option>
        <option value="success">{t.media.triggerSuccess}</option>
        <option value="failure">{t.media.triggerFailure}</option>
      </select>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {displayLabel}
          {attachments.length > 0 ? ` (${attachments.length})` : ''}
        </span>
        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,image/gif,audio/*,video/*,.pdf,.txt,.md,.csv,.json,.doc,.docx"
            onChange={handleFileChange}
            className="hidden"
            aria-label={displayLabel}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.media.attachBtn}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {errorMsg}
        </p>
      )}

      {attachments.length === 0 && !compact && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.media.emptyHint}
        </p>
      )}

      {/* Photos & GIFs Studio Gallery */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {images.map((img) => {
            const hasPlayableUrl = isPlayableMediaUrl(img);
            return (
              <div
                key={img.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                <div className="group relative aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() => openInLightbox(img.id)}
                    className="w-full h-full block cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                    aria-label={img.name}
                  >
                    {hasPlayableUrl ? (
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <ImageIcon className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent flex items-end justify-between px-2 pb-1.5 opacity-95">
                      <span className="text-[10px] font-medium text-white/95 truncate max-w-[75%]">
                        {img.name}
                      </span>
                      <span className="text-[10px] font-mono-num font-semibold text-white/90 shrink-0">
                        {isGifMedia(img) ? t.media.gifBadge : formatBytes(img.size)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemove(img.id)}
                    aria-label={`Remove ${img.name}`}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-slate-950/75 text-white flex items-center justify-center opacity-90 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {allowTriggerSelect && onUpdateTrigger && (
                  <div className="p-1.5 border-t border-slate-100 dark:border-slate-800/80">
                    {renderTriggerSelector(img)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Video Clips Theater Frame */}
      {videos.length > 0 && (
        <div className="space-y-2.5">
          {videos.map((vid) => {
            const hasPlayableUrl = isPlayableMediaUrl(vid);
            return (
              <div
                key={vid.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                {hasPlayableUrl && (
                  <div className="relative bg-slate-950 aspect-video max-h-56 w-full flex items-center justify-center overflow-hidden">
                    <video
                      src={vid.dataUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain bg-black"
                    />
                  </div>
                )}
                <div className="px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Film
                        className="w-4 h-4 text-[var(--accent)] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {vid.name}
                      </span>
                      <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                        · {formatBytes(vid.size)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {hasPlayableUrl && (
                        <button
                          type="button"
                          onClick={() => openInLightbox(vid.id)}
                          aria-label={`${t.media.openMedia}: ${vid.name}`}
                          className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemove(vid.id)}
                        aria-label={`Remove ${vid.name}`}
                        className="p-1 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {renderTriggerSelector(vid)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Audio Clips Acoustic Cards */}
      {audios.length > 0 && (
        <div className="space-y-2">
          {audios.map((aud) => {
            const hasPlayableUrl = isPlayableMediaUrl(aud);
            return (
              <div
                key={aud.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
                      <FileAudio className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {aud.name}
                      </p>
                      <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                        {t.media.audioBadge} · {formatBytes(aud.size)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <AudioWaveformVisual compact />
                    {hasPlayableUrl && (
                      <button
                        type="button"
                        onClick={() => openInLightbox(aud.id)}
                        aria-label={`${t.media.openMedia}: ${aud.name}`}
                        className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemove(aud.id)}
                      aria-label={`Remove ${aud.name}`}
                      className="p-1 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {hasPlayableUrl && (
                  <audio
                    src={aud.dataUrl}
                    controls
                    preload="metadata"
                    className="w-full h-9"
                  />
                )}
                {renderTriggerSelector(aud)}
              </div>
            );
          })}
        </div>
      )}

      {/* Document Files */}
      {docs.length > 0 && (
        <ul className="divide-y divide-slate-200/80 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {docs.map((file) => (
            <li
              key={file.id}
              className="px-3 py-2 bg-white dark:bg-slate-900/60 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText
                    className="w-4 h-4 text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {file.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                      {formatBytes(file.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={file.dataUrl}
                    download={file.name}
                    aria-label={`Download ${file.name}`}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemove(file.id)}
                    aria-label={`Remove ${file.name}`}
                    className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {renderTriggerSelector(file)}
            </li>
          ))}
        </ul>
      )}

      {/* Multi-Media Lightbox */}
      <MediaLightbox
        items={lightboxItems}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
        language={language}
      />
    </div>
  );
};
