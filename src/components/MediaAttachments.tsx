import React, { useRef, useState } from 'react';
import {
  Download,
  FileAudio,
  FileText,
  Film,
  Image as ImageIcon,
  Paperclip,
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
  return (
    att.type === 'image/gif' || att.name.toLowerCase().endsWith('.gif')
  );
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
  const [previewItem, setPreviewItem] = useState<MediaAttachment | null>(null);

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
        className="mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
      >
        <option value="always">{t.media.triggerAlways}</option>
        <option value="success">{t.media.triggerSuccess}</option>
        <option value="failure">{t.media.triggerFailure}</option>
      </select>
    );
  };

  return (
    <div className="space-y-2.5">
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

      {/* Photos & GIFs Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {images.map((img) => {
            const hasPlayableUrl = img.dataUrl && !img.dataUrl.startsWith('idb://');
            return (
              <div key={img.id} className="space-y-1">
                <div className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(img)}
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
                  </button>

                  {isGifMedia(img) && (
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/75 text-[10px] font-mono-num font-semibold text-white">
                      {t.media.gifBadge}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemove(img.id)}
                    aria-label={`Remove ${img.name}`}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-slate-950/75 text-white flex items-center justify-center opacity-90 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                {renderTriggerSelector(img)}
              </div>
            );
          })}
        </div>
      )}

      {/* Video Clips */}
      {videos.length > 0 && (
        <div className="space-y-2">
          {videos.map((vid) => {
            const hasPlayableUrl = vid.dataUrl && !vid.dataUrl.startsWith('idb://');
            return (
              <div
                key={vid.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Film className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {vid.name}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                      {formatBytes(vid.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(vid.id)}
                    aria-label={`Remove ${vid.name}`}
                    className="p-1 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                {hasPlayableUrl && (
                  <video
                    src={vid.dataUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-52 rounded-lg bg-slate-950"
                  />
                )}
                {renderTriggerSelector(vid)}
              </div>
            );
          })}
        </div>
      )}

      {/* Audio Clips */}
      {audios.length > 0 && (
        <div className="space-y-2">
          {audios.map((aud) => {
            const hasPlayableUrl = aud.dataUrl && !aud.dataUrl.startsWith('idb://');
            return (
              <div
                key={aud.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileAudio className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {aud.name}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                      {formatBytes(aud.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(aud.id)}
                    aria-label={`Remove ${aud.name}`}
                    className="p-1 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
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
        <ul className="divide-y divide-slate-200/80 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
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

      {/* Image/GIF Lightbox Preview */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={previewItem.name}
        >
          <div className="relative max-w-2xl w-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <ImageIcon className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {previewItem.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label={t.media.closePreview}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center max-h-[75vh]">
              <img
                src={previewItem.dataUrl}
                alt={previewItem.name}
                referrerPolicy="no-referrer"
                className="max-h-[68vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
