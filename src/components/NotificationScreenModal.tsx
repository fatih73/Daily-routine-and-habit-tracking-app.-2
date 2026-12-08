import React, { useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  ExternalLink,
  FileAudio,
  Film,
  Maximize2,
  Play,
  X,
  XCircle,
} from 'lucide-react';
import {
  AppLanguage,
  MediaAttachment,
  ReminderAlert,
  TaskItem,
} from '../types/planner';
import {
  formatBytes,
  formatTime12h,
  gatherSlotAndTaskMedia,
  UpcomingReminderItem,
} from '../utils/scheduler';
import { getTranslations } from '../i18n/translations';
import { OutcomeMediaShowcase, OutcomeMediaState } from './OutcomeMediaPlayer';
import {
  AudioWaveformVisual,
  isAudioMedia,
  isGifMedia,
  isImageMedia,
  isLinkMedia,
  isPlayableMediaUrl,
  isVideoMedia,
  MediaLightbox,
} from './MediaAttachments';
import {
  getPlatformAccentClasses,
  SocialPlatformMark,
} from './SocialLinkPlayer';
import {
  canPlayLinkInApp,
  getExternalLinkUrl,
  getPlatformDisplayName,
  getSocialEmbedInfo,
  openExternalUrlDirectly,
} from '../utils/socialLinks';

interface NotificationScreenModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  alerts: ReminderAlert[];
  upcomingReminders: UpcomingReminderItem[];
  tasks: TaskItem[];
  outcomePreview: OutcomeMediaState | null;
  onClearOutcomePreview: () => void;
  onStartFromAlert: (alert: ReminderAlert, preferredMediaId?: string) => void;
  onCompleteFromAlert: (alert: ReminderAlert, preferredMediaId?: string) => void;
  onFailFromAlert: (alert: ReminderAlert) => void;
  onDismissAlert: (alertId: string) => void;
  onDismissAllAlerts: () => void;
  onInspectTask: (taskId: string) => void;
}

function gatherAlertMedia(task: TaskItem | undefined, alert: ReminderAlert): MediaAttachment[] {
  if (!task) return [];
  return gatherSlotAndTaskMedia(task, {
    dateKey: alert.dateStr,
    slotId: alert.slotId,
    subtaskId: alert.subtaskId,
  }).filter(
    (item) =>
      isPlayableMediaUrl(item) &&
      (isImageMedia(item) ||
        isVideoMedia(item) ||
        isAudioMedia(item) ||
        isLinkMedia(item))
  );
}

export const NotificationScreenModal: React.FC<NotificationScreenModalProps> = ({
  isOpen,
  onClose,
  language,
  alerts,
  upcomingReminders,
  tasks,
  outcomePreview,
  onClearOutcomePreview,
  onStartFromAlert,
  onCompleteFromAlert,
  onFailFromAlert,
  onDismissAlert,
  onDismissAllAlerts,
  onInspectTask,
}) => {
  const [activeTab, setActiveTab] = useState<'active' | 'upcoming'>('active');
  const [selectedMediaByAlert, setSelectedMediaByAlert] = useState<
    Record<string, string>
  >({});
  const [lightboxState, setLightboxState] = useState<{
    items: MediaAttachment[];
    index: number;
  } | null>(null);

  if (!isOpen) return null;

  const t = getTranslations(language);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-screen-title"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="notification-screen-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              {t.notifications.screenTitle}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {alerts.length > 0 && (
              <button
                type="button"
                onClick={onDismissAllAlerts}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                {t.notifications.dismissAll}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.settings.close}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'active'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.notifications.activeTab} ({alerts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'upcoming'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.notifications.upcomingTab} ({upcomingReminders.length})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Embedded Outcome Media Player right on the Notification Screen */}
          {outcomePreview && outcomePreview.media.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t.notifications.outcomeMediaHeading}
              </p>
              <OutcomeMediaShowcase
                outcomeState={outcomePreview}
                onClose={onClearOutcomePreview}
                language={language}
                variant="embedded"
              />
            </div>
          )}

          {activeTab === 'active' ? (
            alerts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {t.notifications.noActiveAlerts}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t.notifications.noActiveAlertsHint}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.map((alert) => {
                  const task = tasks.find((item) => item.id === alert.taskId);
                  const mediaItems = gatherAlertMedia(task, alert);
                  const chosenId = selectedMediaByAlert[alert.id];
                  const selectedItem =
                    mediaItems.find((m) => m.id === chosenId) ?? mediaItems[0];
                  const heroVisual =
                    selectedItem &&
                    (isImageMedia(selectedItem) ||
                      isVideoMedia(selectedItem) ||
                      isLinkMedia(selectedItem))
                      ? selectedItem
                      : mediaItems.find(
                          (m) =>
                            isImageMedia(m) || isVideoMedia(m) || isLinkMedia(m)
                        );
                  const activeAudio =
                    selectedItem && isAudioMedia(selectedItem)
                      ? selectedItem
                      : mediaItems.find(isAudioMedia);

                  const timingLabel =
                    alert.kind === 'advance' && alert.minutesBefore
                      ? t.notifications.advanceTag(alert.minutesBefore)
                      : t.notifications.exactTag;

                  return (
                    <div
                      key={alert.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
                            <Bell className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                              {timingLabel} · {formatTime12h(alert.slotTime)}
                              {alert.subtaskTitle
                                ? ` · ${t.notifications.subtaskTag}: ${alert.subtaskTitle}`
                                : alert.slotLabel
                                ? ` · ${alert.slotLabel}`
                                : ''}
                            </p>
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                              {alert.taskTitle}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDismissAlert(alert.id)}
                          aria-label={t.notifications.dismiss}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      {/* Aesthetic Media & Social Link Stage inside Notification Card */}
                      {heroVisual && (
                        isLinkMedia(heroVisual) ? (
                          (() => {
                            const info = getSocialEmbedInfo(
                              getExternalLinkUrl(heroVisual)
                            );
                            const platformName = getPlatformDisplayName(info.platform);
                            return (
                              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!canPlayLinkInApp(heroVisual)) {
                                      openExternalUrlDirectly(
                                        getExternalLinkUrl(heroVisual)
                                      );
                                      return;
                                    }
                                    onStartFromAlert(alert, heroVisual.id);
                                  }}
                                  className="w-full p-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    {info.thumbnailUrl ? (
                                      <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-slate-950 shrink-0">
                                        <img
                                          src={info.thumbnailUrl}
                                          alt={heroVisual.name}
                                          referrerPolicy="no-referrer"
                                          className="w-full h-full object-cover"
                                        />
                                        <span className="absolute inset-0 bg-slate-950/35 flex items-center justify-center text-white">
                                          <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
                                        </span>
                                      </div>
                                    ) : (
                                      <span
                                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${getPlatformAccentClasses(
                                          info.platform
                                        )}`}
                                      >
                                        <SocialPlatformMark
                                          platform={info.platform}
                                          className="w-4 h-4"
                                        />
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                        {heroVisual.name}
                                      </p>
                                      <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                                        {platformName} · {info.hostname}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] text-xs font-medium shrink-0">
                                    <Play className="w-3 h-3" aria-hidden="true" />
                                    <span>{t.media.openMedia}</span>
                                  </span>
                                </button>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxState({
                                  items: mediaItems,
                                  index: Math.max(0, mediaItems.indexOf(heroVisual)),
                                })
                              }
                              aria-label={`${t.media.openMedia}: ${heroVisual.name}`}
                              className="w-full block relative cursor-pointer"
                            >
                              {isImageMedia(heroVisual) ? (
                                <img
                                  src={heroVisual.dataUrl}
                                  alt={heroVisual.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full max-h-44 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                                />
                              ) : (
                                <div className="relative w-full h-36 bg-slate-950 flex items-center justify-center">
                                  <video
                                    src={heroVisual.dataUrl}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="w-full h-full object-cover opacity-85"
                                  />
                                  <span className="absolute w-10 h-10 rounded-full bg-slate-900/80 border border-white/20 text-white flex items-center justify-center">
                                    <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                                  </span>
                                </div>
                              )}

                              <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent flex items-center justify-between text-[11px] text-white">
                                <span className="truncate font-medium">
                                  {heroVisual.name}
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-mono-num shrink-0">
                                  {isVideoMedia(heroVisual)
                                    ? t.media.videoBadge
                                    : isGifMedia(heroVisual)
                                    ? t.media.gifBadge
                                    : t.media.imageBadge}
                                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                                </span>
                              </div>
                            </button>
                          </div>
                        )
                      )}

                      {/* Inline Acoustic Card when Audio is Attached */}
                      {activeAudio && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              <FileAudio
                                className="w-3.5 h-3.5 text-[var(--accent)] shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">{activeAudio.name}</span>
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <AudioWaveformVisual compact />
                              <span className="text-[11px] font-mono-num text-slate-400">
                                {formatBytes(activeAudio.size)}
                              </span>
                            </div>
                          </div>
                          <audio
                            src={activeAudio.dataUrl}
                            controls
                            preload="metadata"
                            className="w-full h-8"
                          />
                        </div>
                      )}

                      {/* Multi-Media Quick Selector Strip (selects which media opens in Floating Window) */}
                      {mediaItems.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {mediaItems.map((item) => {
                            const isChosen = selectedItem?.id === item.id;
                            const linkInfo = isLinkMedia(item)
                              ? getSocialEmbedInfo(getExternalLinkUrl(item))
                              : null;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() =>
                                  setSelectedMediaByAlert((prev) => ({
                                    ...prev,
                                    [alert.id]: item.id,
                                  }))
                                }
                                aria-label={`${t.notifications.selectedForNotification}: ${item.name}`}
                                aria-pressed={isChosen}
                                className={`w-11 h-11 rounded-lg overflow-hidden border flex items-center justify-center shrink-0 cursor-pointer bg-white dark:bg-slate-900 transition-all ${
                                  isChosen
                                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent-ring)]'
                                    : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                                }`}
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
                                    className="w-4 h-4 text-slate-500"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <FileAudio
                                    className="w-4 h-4 text-[var(--accent)]"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onStartFromAlert(alert, selectedItem?.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          <Play
                            className="w-3.5 h-3.5 text-[var(--accent)]"
                            aria-hidden="true"
                          />
                          <span>{t.notifications.startAction}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onCompleteFromAlert(alert, selectedItem?.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.notifications.markDone}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onFailFromAlert(alert)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-medium hover:bg-rose-100 dark:hover:bg-rose-950/70 cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.notifications.markFailed}</span>
                        </button>

                        {alert.taskId !== 'preview' && (
                          <button
                            type="button"
                            onClick={() => {
                              onInspectTask(alert.taskId);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.notifications.openTask}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : upcomingReminders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {t.notifications.noUpcomingToday}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {upcomingReminders.map((item) => {
                const task = tasks.find((tItem) => tItem.id === item.taskId);
                const thumb = task?.attachments?.find(
                  (a) => isImageMedia(a) && isPlayableMediaUrl(a)
                );
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3 bg-white dark:bg-slate-900 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {thumb && (
                        <img
                          src={thumb.dataUrl}
                          alt={thumb.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-800 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.subtaskTitle
                            ? `${t.notifications.subtaskTag}: ${item.subtaskTitle}`
                            : item.label || t.notifications.exactTag}
                          {item.advanceMinutes > 0
                            ? ` · ${t.notifications.advanceTag(item.advanceMinutes)}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num text-slate-600 dark:text-slate-300">
                        <Clock
                          className="w-3.5 h-3.5 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                        {formatTime12h(item.time)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onInspectTask(item.taskId);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                      >
                        {t.notifications.openTask}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox for inspecting notification media */}
      {lightboxState && (
        <MediaLightbox
          items={lightboxState.items}
          activeIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
          onChangeIndex={(nextIdx) =>
            setLightboxState((prev) =>
              prev ? { ...prev, index: nextIdx } : null
            )
          }
          language={language}
        />
      )}
    </div>
  );
};
