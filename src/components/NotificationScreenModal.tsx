import React, { useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  ExternalLink,
  X,
  XCircle,
} from 'lucide-react';
import { AppLanguage, ReminderAlert, TaskItem } from '../types/planner';
import { formatTime12h, UpcomingReminderItem } from '../utils/scheduler';
import { getTranslations } from '../i18n/translations';
import { OutcomeMediaShowcase, OutcomeMediaState } from './OutcomeMediaPlayer';
import { isImageMedia } from './MediaAttachments';

interface NotificationScreenModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  alerts: ReminderAlert[];
  upcomingReminders: UpcomingReminderItem[];
  tasks: TaskItem[];
  outcomePreview: OutcomeMediaState | null;
  onClearOutcomePreview: () => void;
  onCompleteFromAlert: (alert: ReminderAlert) => void;
  onFailFromAlert: (alert: ReminderAlert) => void;
  onDismissAlert: (alertId: string) => void;
  onDismissAllAlerts: () => void;
  onInspectTask: (taskId: string) => void;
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
  onCompleteFromAlert,
  onFailFromAlert,
  onDismissAlert,
  onDismissAllAlerts,
  onInspectTask,
}) => {
  const [activeTab, setActiveTab] = useState<'active' | 'upcoming'>('active');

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
                  const previewImg = task?.attachments?.find(
                    (a) =>
                      isImageMedia(a) &&
                      a.dataUrl &&
                      !a.dataUrl.startsWith('idb://')
                  );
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
                          {previewImg ? (
                            <img
                              src={previewImg.dataUrl}
                              alt={previewImg.name}
                              className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-800 shrink-0"
                            />
                          ) : (
                            <span className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
                              <Bell className="w-4 h-4" aria-hidden="true" />
                            </span>
                          )}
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

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onCompleteFromAlert(alert)}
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
              {upcomingReminders.map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-3 bg-white dark:bg-slate-900 flex items-center justify-between gap-3"
                >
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
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 text-xs font-mono-num text-slate-600 dark:text-slate-300">
                      <Clock className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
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
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
