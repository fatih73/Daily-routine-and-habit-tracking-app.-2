import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Check,
  FileAudio,
  Film,
  Maximize2,
  Play,
  X,
  XCircle,
} from 'lucide-react';
import { AppLanguage, ReminderAlert, TaskItem } from '../types/planner';
import { formatTime12h, gatherSlotAndTaskMedia } from '../utils/scheduler';
import { getTranslations } from '../i18n/translations';
import {
  isAudioMedia,
  isImageMedia,
  isLinkMedia,
  isPlayableMediaUrl,
  isVideoMedia,
} from './MediaAttachments';
import { SocialPlatformMark } from './SocialLinkPlayer';
import { getExternalLinkUrl, getSocialEmbedInfo } from '../utils/socialLinks';

interface ReminderToastStackProps {
  alerts: ReminderAlert[];
  tasks: TaskItem[];
  language: AppLanguage;
  onDismiss: (alertId: string) => void;
  onStartFromAlert: (alert: ReminderAlert, preferredMediaId?: string) => void;
  onCompleteFromAlert: (alert: ReminderAlert, preferredMediaId?: string) => void;
  onFailFromAlert: (alert: ReminderAlert) => void;
  onOpenNotificationScreen: () => void;
}

export const ReminderToastStack: React.FC<ReminderToastStackProps> = ({
  alerts,
  tasks,
  language,
  onDismiss,
  onStartFromAlert,
  onCompleteFromAlert,
  onFailFromAlert,
  onOpenNotificationScreen,
}) => {
  if (alerts.length === 0) return null;

  const t = getTranslations(language);

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-4 z-40 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)]"
      aria-live="polite"
      aria-label={t.notifications.screenTitle}
    >
      <AnimatePresence initial={false}>
        {alerts.slice(0, 3).map((alert) => {
          const task = tasks.find((item) => item.id === alert.taskId);
          const allTaskMedia = task
            ? gatherSlotAndTaskMedia(task, {
                dateKey: alert.dateStr,
                slotId: alert.slotId,
                subtaskId: alert.subtaskId,
              }).filter(isPlayableMediaUrl)
            : [];

          const thumbImg = allTaskMedia.find(isImageMedia);
          const thumbLink = allTaskMedia.find(isLinkMedia);
          const thumbVideo = allTaskMedia.find(isVideoMedia);
          const thumbAudio = allTaskMedia.find(isAudioMedia);
          const primaryMediaId = (
            allTaskMedia[0] ??
            thumbImg ??
            thumbLink ??
            thumbVideo ??
            thumbAudio
          )?.id;
          const thumbLinkInfo = thumbLink
            ? getSocialEmbedInfo(getExternalLinkUrl(thumbLink))
            : null;

          const kindLabel =
            alert.kind === 'advance' && alert.minutesBefore
              ? t.notifications.advanceTag(alert.minutesBefore)
              : t.notifications.exactTag;

          return (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 ring-1 ring-slate-900/5 dark:ring-white/10 bg-white dark:bg-slate-900 shadow-2xl p-4 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                {thumbImg ? (
                  <button
                    type="button"
                    onClick={() => onStartFromAlert(alert, thumbImg.id)}
                    className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 cursor-pointer"
                    aria-label={`${t.notifications.startAction}: ${thumbImg.name}`}
                  >
                    <img
                      src={thumbImg.dataUrl}
                      alt={thumbImg.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : thumbLink && thumbLinkInfo ? (
                  <button
                    type="button"
                    onClick={() => onStartFromAlert(alert, thumbLink.id)}
                    className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 text-white border border-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label={`${t.notifications.startAction}: ${thumbLink.name}`}
                  >
                    {thumbLinkInfo.thumbnailUrl ? (
                      <img
                        src={thumbLinkInfo.thumbnailUrl}
                        alt={thumbLink.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <SocialPlatformMark
                        platform={thumbLinkInfo.platform}
                        className="w-5 h-5"
                      />
                    )}
                  </button>
                ) : thumbVideo ? (
                  <button
                    type="button"
                    onClick={() => onStartFromAlert(alert, thumbVideo.id)}
                    className="w-12 h-12 rounded-xl bg-slate-950 text-white border border-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label={`${t.notifications.startAction}: ${thumbVideo.name}`}
                  >
                    <Film className="w-5 h-5" aria-hidden="true" />
                  </button>
                ) : thumbAudio ? (
                  <button
                    type="button"
                    onClick={() => onStartFromAlert(alert, thumbAudio.id)}
                    className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label={`${t.notifications.startAction}: ${thumbAudio.name}`}
                  >
                    <FileAudio className="w-5 h-5" aria-hidden="true" />
                  </button>
                ) : (
                  <span className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" aria-hidden="true" />
                  </span>
                )}

                <div className="min-w-0">
                  <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                    {kindLabel} · {formatTime12h(alert.slotTime)}
                    {alert.subtaskTitle
                      ? ` · ${alert.subtaskTitle}`
                      : alert.slotLabel
                      ? ` · ${alert.slotLabel}`
                      : ''}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {alert.taskTitle}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onStartFromAlert(alert, primaryMediaId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 text-[var(--accent)]" aria-hidden="true" />
                      <span>{t.notifications.startAction}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCompleteFromAlert(alert, primaryMediaId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3 h-3" aria-hidden="true" />
                      <span>{t.notifications.markDone}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFailFromAlert(alert)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-medium hover:bg-rose-100 dark:hover:bg-rose-950/70 cursor-pointer whitespace-nowrap"
                    >
                      <XCircle className="w-3 h-3" aria-hidden="true" />
                      <span>{t.notifications.markFailed}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenNotificationScreen}
                      aria-label={t.header.openNotificationScreen}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(alert.id)}
                aria-label={t.notifications.dismiss}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
