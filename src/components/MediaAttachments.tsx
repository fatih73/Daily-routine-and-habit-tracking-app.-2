import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileAudio,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Paperclip,
  Play,
  Smartphone,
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
import {
  canPlayLinkInApp,
  createLinkAttachment,
  getExternalLinkUrl,
  getPlatformDisplayName,
  getSocialEmbedInfo,
  isSocialLinkAttachment,
  openExternalUrlDirectly,
} from '../utils/socialLinks';
import {
  getPlatformAccentClasses,
  SocialLinkPlayer,
  SocialPlatformMark,
} from './SocialLinkPlayer';
import {
  isNativeAndroidBridgeAvailable,
  pickOutcomeMediaNative,
} from '../utils/nativeAndroidBridge';

interface MediaAttachmentsProps {
  attachments: MediaAttachment[];
  onAdd: (attachment: MediaAttachment) => void;
  onRemove: (attachmentId: string) => void;
  onUpdateTrigger?: (attachmentId: string, triggerOn: MediaTriggerOutcome) => void;
  onOpenInFloating?: (attachment: MediaAttachment) => void;
  defaultTriggerOn?: MediaTriggerOutcome;
  allowTriggerSelect?: boolean;
  compact?: boolean;
  label?: string;
  language?: AppLanguage;
}

export const MAX_MEDIA_FILE_MB = 20;
export const MAX_FILE_BYTES = MAX_MEDIA_FILE_MB * 1024 * 1024; // 20 MB limit (persisted via IndexedDB)

export function isLinkMedia(att: MediaAttachment): boolean {
  return isSocialLinkAttachment(att);
}

export function isGifMedia(att: MediaAttachment): boolean {
  return att.type === 'image/gif' || att.name.toLowerCase().endsWith('.gif');
}

export function isImageMedia(att: MediaAttachment): boolean {
  return !isLinkMedia(att) && att.type.startsWith('image/');
}

export function isVideoMedia(att: MediaAttachment): boolean {
  return !isLinkMedia(att) && att.type.startsWith('video/');
}

export function isAudioMedia(att: MediaAttachment): boolean {
  return !isLinkMedia(att) && att.type.startsWith('audio/');
}

export function isPlayableMediaUrl(att: MediaAttachment): boolean {
  if (isLinkMedia(att)) {
    return Boolean(getExternalLinkUrl(att));
  }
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

  const isLink = isLinkMedia(current);
  const linkInfo = isLink ? getSocialEmbedInfo(getExternalLinkUrl(current)) : null;

  const badgeText = isLink && linkInfo
    ? getPlatformDisplayName(linkInfo.platform)
    : isVideoMedia(current)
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
              {!isLink && (
                <span className="hidden sm:inline text-xs font-mono-num text-slate-400 shrink-0">
                  {formatBytes(current.size)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {items.length > 1 && (
                <span className="text-xs font-mono-num text-slate-400 mr-1">
                  {activeIndex + 1} / {items.length}
                </span>
              )}
              {playable && isLink && (
                <a
                  href={getExternalLinkUrl(current)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${t.media.openExternalLink}: ${current.name}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
              {playable && !isLink && (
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
            {playable && isLink && (
              <div className="w-full rounded-xl overflow-hidden border border-slate-800">
                <SocialLinkPlayer
                  attachment={current}
                  language={language}
                  autoPlay
                  expanded
                />
              </div>
            )}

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
  onOpenInFloating,
  defaultTriggerOn = 'always',
  allowTriggerSelect = false,
  compact = false,
  label,
  language = 'en',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [linkComposerOpen, setLinkComposerOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkTitleInput, setLinkTitleInput] = useState('');
  const [activeOutcomeTab, setActiveOutcomeTab] = useState<
    'all' | MediaTriggerOutcome
  >('all');

  const t = getTranslations(language);
  const displayLabel = label ?? t.media.attachments;

  const targetTriggerOn: MediaTriggerOutcome =
    allowTriggerSelect && activeOutcomeTab !== 'all'
      ? activeOutcomeTab
      : defaultTriggerOn;

  const handleAddLinkSubmit = () => {
    setErrorMsg(null);
    const created = createLinkAttachment({
      url: linkUrlInput,
      title: linkTitleInput,
      triggerOn: targetTriggerOn,
    });
    if (!created) {
      setErrorMsg(t.media.invalidLinkError);
      return;
    }
    onAdd(created);
    setLinkUrlInput('');
    setLinkTitleInput('');
    setLinkComposerOpen(false);
  };

  const handlePickNativeDeviceMedia = async () => {
    setErrorMsg(null);
    const picked = await pickOutcomeMediaNative();
    if (picked.cancelled || !picked.uri) return;
    onAdd({
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: picked.name || 'Device Media',
      type: picked.mimeType || 'video/mp4',
      size: 0,
      dataUrl: picked.uri,
      createdAt: new Date().toISOString(),
      triggerOn: targetTriggerOn,
      kind: 'file',
    });
  };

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
          triggerOn: targetTriggerOn,
          kind: 'file',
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

  const filteredAttachments =
    allowTriggerSelect && activeOutcomeTab !== 'all'
      ? attachments.filter(
          (a) => (a.triggerOn ?? 'always') === activeOutcomeTab
        )
      : attachments;

  const alwaysCount = attachments.filter(
    (a) => !a.triggerOn || a.triggerOn === 'always'
  ).length;
  const successCount = attachments.filter(
    (a) => a.triggerOn === 'success'
  ).length;
  const failureCount = attachments.filter(
    (a) => a.triggerOn === 'failure'
  ).length;

  const images = filteredAttachments.filter(isImageMedia);
  const videos = filteredAttachments.filter(isVideoMedia);
  const audios = filteredAttachments.filter(isAudioMedia);
  const links = filteredAttachments.filter(isLinkMedia);
  const docs = filteredAttachments.filter(
    (a) =>
      !isImageMedia(a) &&
      !isVideoMedia(a) &&
      !isAudioMedia(a) &&
      !isLinkMedia(a)
  );
  const lightboxItems = [...images, ...videos, ...audios, ...links];

  const openInLightbox = (attId: string) => {
    const target = lightboxItems.find((item) => item.id === attId);
    if (target && isLinkMedia(target) && !canPlayLinkInApp(target)) {
      openExternalUrlDirectly(getExternalLinkUrl(target));
      return;
    }
    if (target && onOpenInFloating) {
      onOpenInFloating(target);
      return;
    }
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {displayLabel}
          {attachments.length > 0 ? ` (${attachments.length})` : ''}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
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
            onClick={() => {
              setErrorMsg(null);
              setLinkComposerOpen((prev) => !prev);
            }}
            aria-expanded={linkComposerOpen}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              linkComposerOpen
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)]'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.media.addLinkBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.media.attachBtn}</span>
          </button>
          {isNativeAndroidBridgeAvailable() && (
            <button
              type="button"
              onClick={() => void handlePickNativeDeviceMedia()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.media.pickDeviceMediaBtn}</span>
            </button>
          )}
        </div>
      </div>

      {allowTriggerSelect && (
        <div
          role="tablist"
          aria-label={t.media.triggerLabel}
          className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1"
        >
          {(
            [
              { id: 'all', label: t.media.triggerFilterAll, count: attachments.length, tone: 'neutral' },
              { id: 'always', label: t.media.triggerAlways, count: alwaysCount, tone: 'neutral' },
              { id: 'success', label: t.media.triggerSuccess, count: successCount, tone: 'success' },
              { id: 'failure', label: t.media.triggerFailure, count: failureCount, tone: 'danger' },
            ] as const
          ).map((tab) => {
            const active = activeOutcomeTab === tab.id;
            const activeClasses =
              tab.tone === 'success'
                ? 'bg-emerald-600 text-white shadow-xs'
                : tab.tone === 'danger'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs';
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveOutcomeTab(tab.id)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? activeClasses
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono-num text-[10px] ${
                    active ? 'opacity-90' : 'opacity-65'
                  }`}
                >
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {linkComposerOpen && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-2">
            <input
              type="url"
              value={linkUrlInput}
              onChange={(e) => {
                setLinkUrlInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddLinkSubmit();
                }
              }}
              placeholder={t.media.linkUrlPlaceholder}
              aria-label={t.media.linkUrlPlaceholder}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
            />
            <input
              type="text"
              value={linkTitleInput}
              onChange={(e) => setLinkTitleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddLinkSubmit();
                }
              }}
              placeholder={t.media.linkTitlePlaceholder}
              aria-label={t.media.linkTitlePlaceholder}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setLinkComposerOpen(false);
                setErrorMsg(null);
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.media.closeOutcomeModal}
            </button>
            <button
              type="button"
              onClick={handleAddLinkSubmit}
              className="px-3 py-1 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium cursor-pointer"
            >
              {t.media.saveLinkBtn}
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {errorMsg}
        </p>
      )}

      {attachments.length === 0 && !compact && !linkComposerOpen && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.media.emptyHint}
        </p>
      )}

      {/* Social Media & External Content Links */}
      {links.length > 0 && (
        <div className="space-y-2">
          {links.map((linkItem) => {
            const url = getExternalLinkUrl(linkItem);
            const info = getSocialEmbedInfo(url);
            const platformName = getPlatformDisplayName(info.platform);
            return (
              <div
                key={linkItem.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => openInLightbox(linkItem.id)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    {info.thumbnailUrl ? (
                      <div className="relative w-12 h-9 rounded-lg overflow-hidden bg-slate-950 shrink-0">
                        <img
                          src={info.thumbnailUrl}
                          alt={linkItem.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-slate-950/35 flex items-center justify-center text-white">
                          <Play className="w-3 h-3 ml-0.5" aria-hidden="true" />
                        </span>
                      </div>
                    ) : (
                      <span
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${getPlatformAccentClasses(
                          info.platform
                        )}`}
                      >
                        <SocialPlatformMark platform={info.platform} className="w-4 h-4" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-[var(--accent)]">
                        {linkItem.name}
                      </p>
                      <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                        {platformName} · {info.hostname}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openInLightbox(linkItem.id)}
                      aria-label={`${t.media.openMedia}: ${linkItem.name}`}
                      className="p-1.5 rounded-md text-slate-500 hover:text-[var(--accent)] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <a
                      href={info.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${t.media.openExternalLink}: ${linkItem.name}`}
                      className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemove(linkItem.id)}
                      aria-label={`Remove ${linkItem.name}`}
                      className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {renderTriggerSelector(linkItem)}
              </div>
            );
          })}
        </div>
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
