import React, { useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  FileAudio,
  FileText,
  Paperclip,
  Play,
  Plus,
  X,
  XCircle,
} from 'lucide-react';
import {
  AppLanguage,
  MediaAttachment,
  TaskItem,
  TaskOutcomeStatus,
} from '../types/planner';
import {
  addDays,
  collectNotificationMedia,
  formatDateKey,
  formatDisplayDate,
  formatTime12h,
  formatWeekdayShort,
  getFrequencySummary,
  getPeriodQuotaProgress,
  getSlotStatus,
  getSubtasksProgress,
  getSubtaskStatus,
  getTaskDayOutcomeSummary,
  getTaskDayProgress,
  getWeekDateKeys,
  isTaskScheduledForDate,
  parseDateKey,
} from '../utils/scheduler';
import { getTranslations, translateCategory } from '../i18n/translations';
import {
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
  getSocialEmbedInfo,
  openExternalUrlDirectly,
} from '../utils/socialLinks';

interface TodayViewProps {
  tasks: TaskItem[];
  selectedDateKey: string;
  language: AppLanguage;
  onSelectDateKey: (dateKey: string) => void;
  inspectedTaskId: string | null;
  onInspectTask: (taskId: string) => void;
  onToggleSlot: (taskId: string, dateKey: string, slotId: string) => void;
  onSetSlotOutcome: (
    taskId: string,
    dateKey: string,
    slotId: string,
    status: TaskOutcomeStatus
  ) => void;
  onToggleWholeTask: (taskId: string, dateKey: string) => void;
  onSetWholeTaskOutcome: (
    taskId: string,
    dateKey: string,
    status: TaskOutcomeStatus
  ) => void;
  onSetSubtaskOutcome: (
    taskId: string,
    dateKey: string,
    subtaskId: string,
    status: TaskOutcomeStatus
  ) => void;
  onOpenNewTask: (presetDate?: string) => void;
  onOpenFloatingPlayer?: (
    task: TaskItem,
    options?: {
      dateKey?: string;
      slotId?: string;
      preferredMediaId?: string;
    }
  ) => void;
  onUiClick?: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  tasks,
  selectedDateKey,
  language,
  onSelectDateKey,
  inspectedTaskId,
  onInspectTask,
  onToggleSlot,
  onSetSlotOutcome,
  onToggleWholeTask,
  onSetWholeTaskOutcome,
  onSetSubtaskOutcome,
  onOpenNewTask,
  onOpenFloatingPlayer,
  onUiClick,
}) => {
  const [lightboxState, setLightboxState] = useState<{
    items: MediaAttachment[];
    index: number;
  } | null>(null);

  const t = getTranslations(language);
  const todayKey = formatDateKey(new Date());
  const weekKeys = getWeekDateKeys(selectedDateKey);

  const scheduledForDate = tasks.filter((item) =>
    isTaskScheduledForDate(item, selectedDateKey)
  );

  const primaryScheduled = scheduledForDate.filter(
    (item) => item.frequency !== 'weekly_target' && item.frequency !== 'monthly_target'
  );
  const flexibleTemplates = scheduledForDate.filter(
    (item) => item.frequency === 'weekly_target' || item.frequency === 'monthly_target'
  );

  let totalSlots = 0;
  let completedSlots = 0;
  for (const item of primaryScheduled) {
    const p = getTaskDayProgress(item, selectedDateKey);
    totalSlots += p.totalCount;
    completedSlots += p.doneCount;
  }

  const completedTasksCount = primaryScheduled.filter(
    (item) => getTaskDayProgress(item, selectedDateKey).isComplete
  ).length;

  const upcomingDatedPlans = tasks.filter(
    (item) =>
      !item.archived &&
      item.frequency === 'specific_date' &&
      item.specificDate &&
      item.specificDate >= todayKey
  ).length;

  const activeQuotas = tasks.filter(
    (item) =>
      !item.archived &&
      (item.frequency === 'weekly_target' || item.frequency === 'monthly_target')
  );
  const metQuotas = activeQuotas.filter(
    (item) => getPeriodQuotaProgress(item, selectedDateKey, language)?.isQuotaMet
  ).length;

  const renderTaskRow = (task: TaskItem) => {
    const dayProgress = getTaskDayProgress(task, selectedDateKey);
    const dayOutcome = getTaskDayOutcomeSummary(task, selectedDateKey);
    const subProgress = getSubtasksProgress(task, selectedDateKey);
    const quota = getPeriodQuotaProgress(task, selectedDateKey, language);
    const record = task.logs[selectedDateKey];
    const isSelected = inspectedTaskId === task.id;
    const isFailed = dayOutcome.status === 'failed';

    const totalAttachments =
      (task.attachments?.length || 0) +
      task.slots.reduce((acc, s) => acc + (s.attachments?.length || 0), 0) +
      (task.subtasks || []).reduce((acc, s) => acc + (s.attachments?.length || 0), 0) +
      Object.values(record?.slots || {}).reduce(
        (acc, s) => acc + (s.attachments?.length || 0),
        0
      );
    const hasNotes =
      Boolean(task.generalNote.trim()) ||
      Object.values(record?.slots || {}).some((s) => Boolean(s.note?.trim()));

    const previewMedia: MediaAttachment[] = [];
    const seenMediaIds = new Set<string>();
    const addPreviewMedia = (items?: MediaAttachment[]) => {
      if (!items) return;
      for (const att of items) {
        if (seenMediaIds.has(att.id) || !isPlayableMediaUrl(att)) continue;
        if (
          isImageMedia(att) ||
          isVideoMedia(att) ||
          isAudioMedia(att) ||
          isLinkMedia(att)
        ) {
          seenMediaIds.add(att.id);
          previewMedia.push(att);
        }
      }
    };
    addPreviewMedia(task.attachments);
    task.slots.forEach((s) => addPreviewMedia(s.attachments));
    (task.subtasks ?? []).forEach((s) => addPreviewMedia(s.attachments));
    Object.values(record?.slots ?? {}).forEach((s) =>
      addPreviewMedia(s.attachments)
    );

    return (
      <div
        key={task.id}
        data-testid={`task-row-${task.id}`}
        className={`rounded-2xl border transition-colors bg-white dark:bg-slate-900 ${
          isSelected
            ? 'border-[var(--accent)] ring-1 ring-[var(--accent-ring)]'
            : isFailed
            ? 'border-rose-300 dark:border-rose-900/70'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        {/* Top Row: Whole-task checkbox + Title + Metadata + Outcome/Notes controls */}
        <div className="px-4 py-3.5 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onToggleWholeTask(task.id, selectedDateKey)}
              aria-label={`${task.title} ${dayProgress.isComplete ? t.today.markIncomplete : t.today.markSuccess}`}
              aria-pressed={dayProgress.isComplete}
              className={`mt-0.5 w-6 h-6 min-w-[24px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                dayProgress.isComplete
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                  : isFailed
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'border-slate-300 dark:border-slate-600 hover:border-[var(--accent)] bg-white dark:bg-slate-950'
              }`}
            >
              {dayProgress.isComplete && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              {!dayProgress.isComplete && isFailed && (
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  onUiClick?.();
                  onInspectTask(task.id);
                }}
                className="text-left group cursor-pointer focus-visible:outline-none"
              >
                <h3
                  className={`text-sm font-semibold transition-colors ${
                    dayProgress.isComplete
                      ? 'line-through text-slate-400 dark:text-slate-500'
                      : isFailed
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-slate-900 dark:text-slate-100 group-hover:text-[var(--accent)]'
                  }`}
                >
                  {task.title}
                </h3>
              </button>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span>{translateCategory(task.category, language)}</span>
                <span aria-hidden="true">·</span>
                <span>{getFrequencySummary(task, language)}</span>
                {task.slots.length > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-slate-700 dark:text-slate-300">
                      {dayProgress.doneCount}/{dayProgress.totalCount} {t.today.doneRatio}
                    </span>
                  </>
                )}
                {subProgress.totalCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-slate-600 dark:text-slate-300">
                      {subProgress.doneCount}/{subProgress.totalCount} {t.today.subtasksProgress}
                    </span>
                  </>
                )}
                {typeof task.advanceMinutes === 'number' && task.advanceMinutes > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {t.today.advanceLabel(task.advanceMinutes)}
                    </span>
                  </>
                )}
                {quota && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[var(--accent-strong)] dark:text-[var(--accent)] font-medium">
                      {quota.completedSessions}/{quota.targetCount} {quota.periodLabel}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onSetWholeTaskOutcome(
                  task.id,
                  selectedDateKey,
                  isFailed ? 'pending' : 'failed'
                )
              }
              aria-label={`${t.today.markFail}: ${task.title}`}
              title={t.today.markFail}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                isFailed
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-400'
              }`}
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.today.markFail}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                onInspectTask(task.id);
              }}
              aria-label={`${t.today.notes} ${task.title}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isSelected
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.today.notes}</span>
              {totalAttachments > 0 && (
                <span className="inline-flex items-center gap-0.5 font-mono-num text-[11px]">
                  <Paperclip className="w-3 h-3" aria-hidden="true" />
                  {totalAttachments}
                </span>
              )}
              {hasNotes && totalAttachments === 0 && (
                <span className="text-[11px] text-slate-400">· {t.today.saved}</span>
              )}
            </button>
          </div>
        </div>

        {/* Aesthetic Inline Media Preview Strip */}
        {previewMedia.length > 0 && (
          <div className="px-4 pb-3 pl-12 flex items-center gap-2 overflow-x-auto">
            {previewMedia.slice(0, 6).map((media, idx) => (
              <button
                key={media.id}
                type="button"
                onClick={() => {
                  onUiClick?.();
                  if (isLinkMedia(media) && !canPlayLinkInApp(media)) {
                    openExternalUrlDirectly(getExternalLinkUrl(media));
                    return;
                  }
                  if (onOpenFloatingPlayer) {
                    onOpenFloatingPlayer(task, {
                      dateKey: selectedDateKey,
                      preferredMediaId: media.id,
                    });
                    return;
                  }
                  setLightboxState({ items: previewMedia, index: idx });
                }}
                aria-label={`${t.media.openMedia}: ${media.name}`}
                className="group relative shrink-0 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                {isImageMedia(media) ? (
                  <div className="relative w-16 h-12">
                    <img
                      src={media.dataUrl}
                      alt={media.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    {isGifMedia(media) && (
                      <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-slate-950/75 text-[9px] font-mono-num font-semibold text-white">
                        {t.media.gifBadge}
                      </span>
                    )}
                  </div>
                ) : isLinkMedia(media) ? (
                  (() => {
                    const linkInfo = getSocialEmbedInfo(getExternalLinkUrl(media));
                    return (
                      <div className="h-12 px-2.5 flex items-center gap-2 bg-slate-50 dark:bg-slate-900 max-w-[175px]">
                        {linkInfo.thumbnailUrl ? (
                          <div className="relative w-10 h-8 rounded-md overflow-hidden bg-slate-950 shrink-0">
                            <img
                              src={linkInfo.thumbnailUrl}
                              alt={media.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-slate-950/35 flex items-center justify-center text-white">
                              <Play className="w-2.5 h-2.5 ml-0.5" aria-hidden="true" />
                            </span>
                          </div>
                        ) : (
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${getPlatformAccentClasses(
                              linkInfo.platform
                            )}`}
                          >
                            <SocialPlatformMark
                              platform={linkInfo.platform}
                              className="w-3.5 h-3.5"
                            />
                          </span>
                        )}
                        <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">
                          {media.name}
                        </span>
                      </div>
                    );
                  })()
                ) : isVideoMedia(media) ? (
                  <div className="relative w-16 h-12 bg-slate-950 flex items-center justify-center">
                    <video
                      src={media.dataUrl}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover opacity-80"
                    />
                    <span className="absolute w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center">
                      <Play className="w-3 h-3 ml-0.5" aria-hidden="true" />
                    </span>
                  </div>
                ) : (
                  <div className="h-12 px-2.5 flex items-center gap-2 bg-slate-50 dark:bg-slate-900 max-w-[160px]">
                    <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)] flex items-center justify-center shrink-0">
                      <FileAudio className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">
                      {media.name}
                    </span>
                  </div>
                )}
              </button>
            ))}
            {previewMedia.length > 6 && (
              <button
                type="button"
                onClick={() => {
                  onUiClick?.();
                  setLightboxState({ items: previewMedia, index: 6 });
                }}
                className="h-12 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono-num font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                +{previewMedia.length - 6}
              </button>
            )}
          </div>
        )}

        {/* Time Slots List */}
        <div className="border-t border-slate-100 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/70">
          {task.slots.map((slot) => {
            const slotLog = record?.slots[slot.id];
            const slotStatus = getSlotStatus(slotLog);
            const isSlotDone = slotStatus === 'completed';
            const isSlotFailed = slotStatus === 'failed';
            const slotNote = slotLog?.note?.trim();
            const slotAttCount =
              (slot.attachments?.length || 0) + (slotLog?.attachments?.length || 0);

            return (
              <div
                key={slot.id}
                className="px-4 py-2.5 pl-12 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onToggleSlot(task.id, selectedDateKey, slot.id)}
                  aria-label={`${task.title} ${formatTime12h(slot.time)} ${slot.label || ''}`}
                  aria-pressed={isSlotDone}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer min-h-[36px]"
                >
                  <span
                    className={`w-4 h-4 min-w-[16px] rounded-sm border flex items-center justify-center transition-colors ${
                      isSlotDone
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                        : isSlotFailed
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950'
                    }`}
                  >
                    {isSlotDone && <Check className="w-3 h-3" aria-hidden="true" />}
                    {isSlotFailed && <X className="w-3 h-3" aria-hidden="true" />}
                  </span>

                  <span
                    className={`text-xs font-mono-num font-medium shrink-0 ${
                      isSlotDone
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : isSlotFailed
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {formatTime12h(slot.time)}
                  </span>

                  {slot.label && (
                    <span
                      className={`text-xs truncate ${
                        isSlotDone
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : isSlotFailed
                          ? 'text-rose-500 dark:text-rose-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {slot.label}
                    </span>
                  )}

                  {slotNote && (
                    <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500 truncate">
                      — {slotNote}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-1.5 shrink-0 text-xs text-slate-400 dark:text-slate-500">
                  {onOpenFloatingPlayer &&
                    collectNotificationMedia(task, 'start', {
                      dateKey: selectedDateKey,
                      slotId: slot.id,
                    }).some(isPlayableMediaUrl) && (
                      <button
                        type="button"
                        onClick={() => {
                          onUiClick?.();
                          onOpenFloatingPlayer(task, {
                            dateKey: selectedDateKey,
                            slotId: slot.id,
                          });
                        }}
                        aria-label={`${t.notifications.openInFloatingWindow}: ${formatTime12h(slot.time)}`}
                        title={t.notifications.openInFloatingWindow}
                        className="p-1 rounded-md text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() =>
                      onSetSlotOutcome(
                        task.id,
                        selectedDateKey,
                        slot.id,
                        isSlotFailed ? 'pending' : 'failed'
                      )
                    }
                    aria-label={`${t.today.markFail} ${formatTime12h(slot.time)}`}
                    className={`p-1 rounded-md transition-colors cursor-pointer ${
                      isSlotFailed
                        ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50'
                        : 'hover:text-rose-600 dark:hover:text-rose-400'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {slotAttCount > 0 && (
                    <span className="inline-flex items-center gap-0.5 font-mono-num">
                      <Paperclip className="w-3 h-3" aria-hidden="true" />
                      {slotAttCount}
                    </span>
                  )}
                  {slot.reminderEnabled && (
                    <Bell
                      className={`w-3.5 h-3.5 ${
                        isSlotDone
                          ? 'text-slate-300 dark:text-slate-700'
                          : 'text-[var(--accent)]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Subtasks */}
        {task.subtasks && task.subtasks.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800/80 px-4 py-2.5 pl-12 space-y-1.5 bg-slate-50/40 dark:bg-slate-950/20">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.today.subtasksTitle} ({subProgress.doneCount}/{subProgress.totalCount})
            </p>
            <div className="space-y-1">
              {task.subtasks.map((sub) => {
                const subStatus = getSubtaskStatus(task, selectedDateKey, sub.id);
                const subDone = subStatus === 'completed';
                const subFailed = subStatus === 'failed';
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-2 py-0.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSetSubtaskOutcome(
                          task.id,
                          selectedDateKey,
                          sub.id,
                          subDone ? 'pending' : 'completed'
                        )
                      }
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 ${
                          subDone
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                            : subFailed
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {subDone && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                        {subFailed && <X className="w-2.5 h-2.5" aria-hidden="true" />}
                      </span>
                      <span
                        className={`text-xs truncate ${
                          subDone
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : subFailed
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {sub.title}
                      </span>
                      {sub.reminderTime && (
                        <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                          {formatTime12h(sub.reminderTime)}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSetSubtaskOutcome(
                          task.id,
                          selectedDateKey,
                          sub.id,
                          subFailed ? 'pending' : 'failed'
                        )
                      }
                      aria-label={`${t.today.markFail}: ${sub.title}`}
                      className={`p-1 rounded transition-colors cursor-pointer shrink-0 ${
                        subFailed
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-400 hover:text-rose-600'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Compact Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="bg-white dark:bg-slate-900 px-4 sm:px-5 py-4 flex flex-col justify-between">
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {t.today.completedMetric} (
            {selectedDateKey === todayKey
              ? t.today.todayLabel
              : formatDisplayDate(selectedDateKey, language)}
            )
          </p>
          <p className="mt-1.5 text-xl font-semibold font-mono-num text-slate-900 dark:text-slate-100">
            {completedTasksCount} / {primaryScheduled.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 px-4 sm:px-5 py-4 flex flex-col justify-between">
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {t.today.slotsChecked}
          </p>
          <p className="mt-1.5 text-xl font-semibold font-mono-num text-slate-900 dark:text-slate-100">
            {completedSlots} / {totalSlots}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 px-4 sm:px-5 py-4 flex flex-col justify-between">
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {t.today.periodQuotas}
          </p>
          <p className="mt-1.5 text-xl font-semibold font-mono-num text-slate-900 dark:text-slate-100">
            {metQuotas} / {activeQuotas.length} {t.today.metSuffix}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 px-4 sm:px-5 py-4 flex flex-col justify-between">
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {t.today.upcomingPlans}
          </p>
          <p className="mt-1.5 text-xl font-semibold font-mono-num text-slate-900 dark:text-slate-100">
            {upcomingDatedPlans}
          </p>
        </div>
      </div>

      {/* Horizontal 7-Day Scroller */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            onUiClick?.();
            onSelectDateKey(addDays(selectedDateKey, -7));
          }}
          aria-label={t.today.previousWeek}
          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-7 gap-1 sm:gap-2 flex-1">
          {weekKeys.map((key) => {
            const d = parseDateKey(key);
            const weekdayShort = formatWeekdayShort(d, language);
            const dayNum = d.getDate();
            const isSelected = key === selectedDateKey;
            const isToday = key === todayKey;

            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onUiClick?.();
                  onSelectDateKey(key);
                }}
                aria-label={formatDisplayDate(key, language)}
                aria-current={isSelected ? 'date' : undefined}
                className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center transition-colors cursor-pointer min-h-[48px] ${
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : isToday
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-[11px] font-medium">{weekdayShort}</span>
                <span className="text-sm font-semibold font-mono-num mt-0.5">
                  {dayNum}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {selectedDateKey !== todayKey && (
            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                onSelectDateKey(todayKey);
              }}
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {t.today.todayLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              onSelectDateKey(addDays(selectedDateKey, 7));
            }}
            aria-label={t.today.nextWeek}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scheduled Items */}
      <section className="space-y-3" aria-label={t.today.scheduleFor}>
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.today.scheduleFor} {formatDisplayDate(selectedDateKey, language)}
          </h2>
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              onOpenNewTask(
                selectedDateKey !== todayKey ? selectedDateKey : undefined
              );
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-strong)] dark:text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
          >
            <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.today.planForThisDay}</span>
          </button>
        </div>

        {primaryScheduled.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 p-8 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.today.noFixedTasks} {formatDisplayDate(selectedDateKey, language)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.today.noFixedTasksHint}
            </p>
            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                onOpenNewTask(selectedDateKey);
              }}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.today.createTask}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {primaryScheduled.map((task) => renderTaskRow(task))}
          </div>
        )}
      </section>

      {/* Flexible Period Templates */}
      {flexibleTemplates.length > 0 && (
        <section className="space-y-3 pt-2" aria-label={t.today.flexibleQuotasTitle}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.today.flexibleQuotasTitle}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.today.flexibleQuotasHint}
            </span>
          </div>
          <div className="space-y-3">
            {flexibleTemplates.map((task) => renderTaskRow(task))}
          </div>
        </section>
      )}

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
