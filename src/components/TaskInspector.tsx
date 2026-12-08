import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Edit3,
  Play,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AppLanguage,
  MediaAttachment,
  MediaTriggerOutcome,
  TaskItem,
  TaskOutcomeStatus,
  TimeSlot,
} from '../types/planner';
import {
  addSlotAttachment,
  collectOutcomeMedia,
  formatDisplayDate,
  formatTime12h,
  getFrequencySummary,
  getPeriodQuotaProgress,
  getSlotStatus,
  getSubtaskStatus,
  getTaskDayOutcomeSummary,
  getTaskDayProgress,
  removeSlotAttachment,
  updateSlotNote,
} from '../utils/scheduler';
import { MediaAttachments } from './MediaAttachments';
import { getTranslations, translateCategory } from '../i18n/translations';

interface TaskInspectorProps {
  task: TaskItem | null;
  selectedDateKey: string;
  language: AppLanguage;
  onUpdateTask: (updated: TaskItem) => void;
  onToggleSlot: (taskId: string, dateKey: string, slotId: string) => void;
  onSetSlotOutcome: (
    taskId: string,
    dateKey: string,
    slotId: string,
    status: TaskOutcomeStatus
  ) => void;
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
  onPreviewOutcomeMedia?: (
    task: TaskItem,
    outcome: 'completed' | 'failed',
    slotId?: string
  ) => void;
  onOpenFloatingMedia?: (
    task: TaskItem,
    options?: {
      slotId?: string;
      subtaskId?: string;
      preferredMediaId?: string;
    }
  ) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onCloseMobile?: () => void;
  onUiClick?: () => void;
}

export const TaskInspector: React.FC<TaskInspectorProps> = ({
  task,
  selectedDateKey,
  language,
  onUpdateTask,
  onToggleSlot,
  onSetSlotOutcome,
  onSetWholeTaskOutcome,
  onSetSubtaskOutcome,
  onPreviewOutcomeMedia,
  onOpenFloatingMedia,
  onEditTask,
  onDeleteTask,
  onCloseMobile,
  onUiClick,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newSubtaskTime, setNewSubtaskTime] = useState('');

  const t = getTranslations(language);

  if (!task) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          {t.inspector.emptyTitle}
        </p>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {t.inspector.emptyHint} {formatDisplayDate(selectedDateKey, language)}.
        </p>
      </div>
    );
  }

  const dayRecord = task.logs[selectedDateKey];
  const dayProgress = getTaskDayProgress(task, selectedDateKey);
  const dayOutcome = getTaskDayOutcomeSummary(task, selectedDateKey);
  const quota = getPeriodQuotaProgress(task, selectedDateKey, language);
  const taskSuccessMedia = collectOutcomeMedia(task, 'completed');
  const previewSuccessSlot =
    taskSuccessMedia.length > 0
      ? undefined
      : task.slots.find(
          (s) =>
            collectOutcomeMedia(task, 'completed', {
              dateKey: selectedDateKey,
              slotId: s.id,
            }).length > 0
        );
  const hasSuccessMedia =
    taskSuccessMedia.length > 0 || Boolean(previewSuccessSlot);

  const taskFailureMedia = collectOutcomeMedia(task, 'failed');
  const previewFailureSlot =
    taskFailureMedia.length > 0
      ? undefined
      : task.slots.find(
          (s) =>
            collectOutcomeMedia(task, 'failed', {
              dateKey: selectedDateKey,
              slotId: s.id,
            }).length > 0
        );
  const hasFailureMedia =
    taskFailureMedia.length > 0 || Boolean(previewFailureSlot);

  const handleGeneralNoteChange = (value: string) => {
    onUpdateTask({
      ...task,
      generalNote: value,
    });
  };

  const handleAddGeneralAttachment = (att: MediaAttachment) => {
    onUpdateTask({
      ...task,
      attachments: [...(task.attachments || []), att],
    });
  };

  const handleRemoveGeneralAttachment = (attId: string) => {
    onUpdateTask({
      ...task,
      attachments: (task.attachments || []).filter((a) => a.id !== attId),
    });
  };

  const handleUpdateGeneralTrigger = (
    attId: string,
    triggerOn: MediaTriggerOutcome
  ) => {
    onUpdateTask({
      ...task,
      attachments: (task.attachments || []).map((a) =>
        a.id === attId ? { ...a, triggerOn } : a
      ),
    });
  };

  const handleAddSubtaskInline = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    onUiClick?.();
    const nextSubtasks = [
      ...(task.subtasks || []),
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        reminderTime: newSubtaskTime || undefined,
        reminderEnabled: Boolean(newSubtaskTime),
        attachments: [],
      },
    ];
    onUpdateTask({ ...task, subtasks: nextSubtasks });
    setNewSubtaskTitle('');
    setNewSubtaskTime('');
  };

  const handleAddSubtaskAttachment = (subId: string, att: MediaAttachment) => {
    onUpdateTask({
      ...task,
      subtasks: (task.subtasks || []).map((sub) =>
        sub.id === subId
          ? { ...sub, attachments: [...(sub.attachments || []), att] }
          : sub
      ),
    });
  };

  const handleRemoveSubtaskAttachment = (subId: string, attId: string) => {
    onUpdateTask({
      ...task,
      subtasks: (task.subtasks || []).map((sub) =>
        sub.id === subId
          ? {
              ...sub,
              attachments: (sub.attachments || []).filter((a) => a.id !== attId),
            }
          : sub
      ),
    });
  };

  const handleUpdateSubtaskTrigger = (
    subId: string,
    attId: string,
    triggerOn: MediaTriggerOutcome
  ) => {
    onUpdateTask({
      ...task,
      subtasks: (task.subtasks || []).map((sub) =>
        sub.id === subId
          ? {
              ...sub,
              attachments: (sub.attachments || []).map((a) =>
                a.id === attId ? { ...a, triggerOn } : a
              ),
            }
          : sub
      ),
    });
  };

  const handleRemoveSubtask = (subId: string) => {
    onUiClick?.();
    onUpdateTask({
      ...task,
      subtasks: (task.subtasks || []).filter((sub) => sub.id !== subId),
    });
  };

  const handleUpdateSlotTemplate = (slotId: string, patch: Partial<TimeSlot>) => {
    onUpdateTask({
      ...task,
      slots: task.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col max-h-[calc(100vh-112px)]">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{translateCategory(task.category, language)}</span>
            <span aria-hidden="true">·</span>
            <span>{getFrequencySummary(task, language)}</span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            {task.title}
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              onEditTask(task);
            }}
            aria-label={`${t.inspector.edit} ${task.title}`}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Edit3 className="w-4 h-4" aria-hidden="true" />
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                setConfirmDelete(true);
              }}
              aria-label={`${t.inspector.delete} ${task.title}`}
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onDeleteTask(task.id);
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer whitespace-nowrap"
              >
                {t.inspector.confirm}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {t.inspector.cancel}
              </button>
            </div>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t.inspector.cancel}
              className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Daily Progress & Quick Success/Fail Actions */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {t.inspector.progressFor} {formatDisplayDate(selectedDateKey, language)}
            </span>
            <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
              {dayProgress.doneCount} / {dayProgress.totalCount} {t.inspector.slotsUnit}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSetWholeTaskOutcome(
                  task.id,
                  selectedDateKey,
                  dayOutcome.status === 'completed' ? 'pending' : 'completed'
                )
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                dayOutcome.status === 'completed'
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.inspector.markSuccess}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSetWholeTaskOutcome(
                  task.id,
                  selectedDateKey,
                  dayOutcome.status === 'failed' ? 'pending' : 'failed'
                )
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                dayOutcome.status === 'failed'
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70'
              }`}
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.inspector.markFailed}</span>
            </button>

            {onPreviewOutcomeMedia && (hasSuccessMedia || hasFailureMedia) && (
              <button
                type="button"
                onClick={() => {
                  const outcome =
                    dayOutcome.status === 'failed' ||
                    (!hasSuccessMedia && hasFailureMedia)
                      ? 'failed'
                      : 'completed';
                  const slotId =
                    outcome === 'failed'
                      ? previewFailureSlot?.id
                      : previewSuccessSlot?.id;
                  onPreviewOutcomeMedia(task, outcome, slotId);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3" aria-hidden="true" />
                <span>{t.inspector.previewOutcomeMedia}</span>
              </button>
            )}
          </div>
        </div>

        {quota && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                {t.inspector.templateQuota} ({quota.periodLabel})
              </span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {quota.completedSessions} / {quota.targetCount}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((quota.completedSessions / quota.targetCount) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Subtasks Section */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {t.inspector.subtasksSection}
            {(task.subtasks?.length || 0) > 0 ? ` (${task.subtasks?.length})` : ''}
          </h4>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="text"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtaskInline();
                }
              }}
              placeholder={t.inspector.addSubtaskPlaceholder}
              className="flex-1 min-w-[130px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
            />
            <input
              type="time"
              value={newSubtaskTime}
              onChange={(e) => setNewSubtaskTime(e.target.value)}
              aria-label={t.inspector.addSubtaskTimePlaceholder}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 px-2 py-1.5 text-xs font-mono-num text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleAddSubtaskInline}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.inspector.addSubtaskBtn}</span>
            </button>
          </div>

          {!task.subtasks || task.subtasks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.inspector.noSubtasksHint}
            </p>
          ) : (
            <div className="space-y-3">
              {task.subtasks.map((sub) => {
                const subStatus = getSubtaskStatus(task, selectedDateKey, sub.id);
                const isDone = subStatus === 'completed';
                const isFailed = subStatus === 'failed';
                return (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 bg-slate-50/40 dark:bg-slate-950/30"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-medium ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : isFailed
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {sub.title}
                        </p>
                        {sub.reminderTime && (
                          <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatTime12h(sub.reminderTime)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onSetSubtaskOutcome(
                              task.id,
                              selectedDateKey,
                              sub.id,
                              isDone ? 'pending' : 'completed'
                            )
                          }
                          aria-label={`${t.today.markSuccess}: ${sub.title}`}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            isDone
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSetSubtaskOutcome(
                              task.id,
                              selectedDateKey,
                              sub.id,
                              isFailed ? 'pending' : 'failed'
                            )
                          }
                          aria-label={`${t.today.markFail}: ${sub.title}`}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            isFailed
                              ? 'border-rose-500 bg-rose-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600'
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubtask(sub.id)}
                          aria-label={`${t.inspector.delete}: ${sub.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <MediaAttachments
                      attachments={sub.attachments || []}
                      label={t.inspector.subtaskMediaLabel}
                      language={language}
                      compact
                      allowTriggerSelect
                      onAdd={(att) => handleAddSubtaskAttachment(sub.id, att)}
                      onRemove={(attId) =>
                        handleRemoveSubtaskAttachment(sub.id, attId)
                      }
                      onUpdateTrigger={(attId, triggerOn) =>
                        handleUpdateSubtaskTrigger(sub.id, attId, triggerOn)
                      }
                      onOpenInFloating={
                        onOpenFloatingMedia
                          ? (att) =>
                              onOpenFloatingMedia(task, {
                                subtaskId: sub.id,
                                preferredMediaId: att.id,
                              })
                          : undefined
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* General Task Notes & Media */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <label
            htmlFor={`inspector-general-note-${task.id}`}
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {t.inspector.generalNotes}
          </label>
          <textarea
            id={`inspector-general-note-${task.id}`}
            rows={3}
            value={task.generalNote}
            onChange={(e) => handleGeneralNoteChange(e.target.value)}
            placeholder={t.inspector.generalNotesPlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 px-3 py-2 text-xs leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] focus:border-[var(--accent)]"
          />

          <MediaAttachments
            attachments={task.attachments || []}
            label={t.inspector.taskMedia}
            language={language}
            compact
            allowTriggerSelect
            onAdd={handleAddGeneralAttachment}
            onRemove={handleRemoveGeneralAttachment}
            onUpdateTrigger={handleUpdateGeneralTrigger}
            onOpenInFloating={
              onOpenFloatingMedia
                ? (att) =>
                    onOpenFloatingMedia(task, {
                      preferredMediaId: att.id,
                    })
                : undefined
            }
          />
        </div>

        {/* Per-Slot Notes & Per-Slot Media for Selected Date */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {t.inspector.timeSlotLogs} ({formatDisplayDate(selectedDateKey, language)})
            </h4>
            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              {task.slots.length}{' '}
              {task.slots.length === 1
                ? t.inspector.slotSingular
                : t.inspector.slotPlural}
            </span>
          </div>

          <div className="space-y-4">
            {task.slots.map((slot, idx) => {
              const slotLog = dayRecord?.slots[slot.id];
              const slotStatus = getSlotStatus(slotLog);
              const isDone = slotStatus === 'completed';
              const isFailed = slotStatus === 'failed';
              const slotNote = slotLog?.note ?? '';
              const slotAttachments = slotLog?.attachments ?? [];

              return (
                <div
                  key={slot.id}
                  className="pt-3 border-t border-slate-100 dark:border-slate-800/70 first:border-t-0 first:pt-0 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleSlot(task.id, selectedDateKey, slot.id)}
                      aria-label={`Toggle ${task.title} ${formatTime12h(slot.time)}`}
                      className="flex items-center gap-2.5 text-left group cursor-pointer min-h-[36px] min-w-0"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                          isDone
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                            : isFailed
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 group-hover:border-[var(--accent)]'
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        {isFailed && <X className="w-3.5 h-3.5" aria-hidden="true" />}
                      </span>
                      <span
                        className={`text-xs font-mono-num font-medium shrink-0 ${
                          isDone
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : isFailed
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {formatTime12h(slot.time)}
                      </span>
                      {slot.label && (
                        <span
                          className={`text-xs truncate ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : isFailed
                              ? 'text-rose-500 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {slot.label}
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSetSlotOutcome(
                            task.id,
                            selectedDateKey,
                            slot.id,
                            isFailed ? 'pending' : 'failed'
                          )
                        }
                        aria-label={`${t.today.markFail} ${formatTime12h(slot.time)}`}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                          isFailed
                            ? 'border-rose-500 bg-rose-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600'
                        }`}
                      >
                        {t.today.markFail}
                      </button>

                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {slot.reminderEnabled ? (
                          <Bell className="w-3 h-3 text-[var(--accent)]" aria-hidden="true" />
                        ) : (
                          <BellOff className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>
                          {slot.reminderEnabled
                            ? t.inspector.alertActive
                            : t.inspector.alertMuted}
                        </span>
                      </span>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    aria-label={t.inspector.slotNotePlaceholder(formatTime12h(slot.time))}
                    value={slotNote}
                    onChange={(e) =>
                      onUpdateTask(
                        updateSlotNote(task, selectedDateKey, slot.id, e.target.value)
                      )
                    }
                    placeholder={t.inspector.slotNotePlaceholder(formatTime12h(slot.time))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] focus:border-[var(--accent)]"
                  />

                  <div className="space-y-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-950/30 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t.inspector.slotTemplateFallbackHint}
                    </p>
                    <MediaAttachments
                      attachments={slot.attachments ?? []}
                      label={t.inspector.slotTemplateMediaLabel(idx + 1)}
                      language={language}
                      compact
                      allowTriggerSelect
                      onAdd={(att) =>
                        handleUpdateSlotTemplate(slot.id, {
                          attachments: [...(slot.attachments ?? []), att],
                        })
                      }
                      onRemove={(attId) =>
                        handleUpdateSlotTemplate(slot.id, {
                          attachments: (slot.attachments ?? []).filter(
                            (a) => a.id !== attId
                          ),
                        })
                      }
                      onUpdateTrigger={(attId, triggerOn) =>
                        handleUpdateSlotTemplate(slot.id, {
                          attachments: (slot.attachments ?? []).map((a) =>
                            a.id === attId ? { ...a, triggerOn } : a
                          ),
                        })
                      }
                      onOpenInFloating={
                        onOpenFloatingMedia
                          ? (att) =>
                              onOpenFloatingMedia(task, {
                                slotId: slot.id,
                                preferredMediaId: att.id,
                              })
                          : undefined
                      }
                    />
                  </div>

                  <MediaAttachments
                    attachments={slotAttachments}
                    label={t.inspector.slotMediaLabel(idx + 1)}
                    language={language}
                    compact
                    allowTriggerSelect
                    onAdd={(att) =>
                      onUpdateTask(
                        addSlotAttachment(task, selectedDateKey, slot.id, att)
                      )
                    }
                    onRemove={(attId) =>
                      onUpdateTask(
                        removeSlotAttachment(task, selectedDateKey, slot.id, attId)
                      )
                    }
                    onUpdateTrigger={(attId, triggerOn) => {
                      const nextAttachments = slotAttachments.map((a) =>
                        a.id === attId ? { ...a, triggerOn } : a
                      );
                      const record = task.logs[selectedDateKey] ?? { slots: {} };
                      onUpdateTask({
                        ...task,
                        logs: {
                          ...task.logs,
                          [selectedDateKey]: {
                            ...record,
                            slots: {
                              ...record.slots,
                              [slot.id]: {
                                ...(record.slots[slot.id] ?? { completed: false }),
                                attachments: nextAttachments,
                              },
                            },
                          },
                        },
                      });
                    }}
                    onOpenInFloating={
                      onOpenFloatingMedia
                        ? (att) =>
                            onOpenFloatingMedia(task, {
                              slotId: slot.id,
                              preferredMediaId: att.id,
                            })
                        : undefined
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
