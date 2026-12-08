import React, { useEffect, useState } from 'react';
import { Bell, BellOff, ChevronDown, ChevronUp, Minus, Paperclip, Plus, Trash2, X } from 'lucide-react';
import {
  AppLanguage,
  FrequencyType,
  MediaAttachment,
  SubtaskItem,
  TaskItem,
  TaskKind,
  TimeSlot,
} from '../types/planner';
import { formatDateKey, normalizeSlotsForCount } from '../utils/scheduler';
import { MediaAttachments } from './MediaAttachments';
import { getTranslations, translateCategory } from '../i18n/translations';

interface TaskFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: TaskItem) => void;
  initialTask?: TaskItem | null;
  presetDate?: string;
  language: AppLanguage;
  onUiClick?: () => void;
}

const CATEGORIES = [
  'Care & Health',
  'Focus',
  'Movement',
  'Home',
  'Admin',
  'Personal',
];

const WEEKDAY_NUMS = [1, 2, 3, 4, 5, 6, 0];

const FREQUENCY_IDS: FrequencyType[] = [
  'daily',
  'custom_days',
  'weekly_target',
  'monthly_target',
  'specific_date',
];

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialTask,
  presetDate,
  language,
  onUiClick,
}) => {
  const todayKey = formatDateKey(new Date());
  const t = getTranslations(language);

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<TaskKind>('habit');
  const [category, setCategory] = useState('Care & Health');
  const [frequency, setFrequency] = useState<FrequencyType>('daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [targetCount, setTargetCount] = useState<number>(4);
  const [specificDate, setSpecificDate] = useState<string>(todayKey);
  const [dailyRepetitions, setDailyRepetitions] = useState<number>(1);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [advanceMinutes, setAdvanceMinutes] = useState<number | undefined>(undefined);
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newSubtaskTime, setNewSubtaskTime] = useState('');
  const [generalNote, setGeneralNote] = useState('');
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);
  const [expandedSlotMedia, setExpandedSlotMedia] = useState<Record<string, boolean>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    setNewSubtaskTitle('');
    setNewSubtaskTime('');
    if (initialTask) {
      setTitle(initialTask.title);
      setKind(initialTask.kind);
      setCategory(initialTask.category);
      setFrequency(initialTask.frequency);
      setCustomDays(
        initialTask.customDays.length > 0 ? initialTask.customDays : [1, 3, 5]
      );
      setTargetCount(initialTask.targetCount || 4);
      setSpecificDate(initialTask.specificDate || presetDate || todayKey);
      const count = Math.max(1, initialTask.slots.length);
      setDailyRepetitions(count);
      setSlots(initialTask.slots);
      setAdvanceMinutes(initialTask.advanceMinutes);
      setSubtasks(initialTask.subtasks || []);
      setGeneralNote(initialTask.generalNote);
      setAttachments(initialTask.attachments || []);
      const openSlots: Record<string, boolean> = {};
      initialTask.slots.forEach((s) => {
        if ((s.attachments?.length || 0) > 0) {
          openSlots[s.id] = true;
        }
      });
      setExpandedSlotMedia(openSlots);
    } else {
      setTitle('');
      setKind(presetDate ? 'task' : 'habit');
      setCategory('Care & Health');
      setFrequency(presetDate ? 'specific_date' : 'daily');
      setCustomDays([1, 3, 5]);
      setTargetCount(4);
      setSpecificDate(presetDate || todayKey);
      setDailyRepetitions(1);
      setSlots(normalizeSlotsForCount([], 1));
      setAdvanceMinutes(undefined);
      setSubtasks([]);
      setGeneralNote('');
      setAttachments([]);
      setExpandedSlotMedia({});
    }
  }, [isOpen, initialTask, presetDate, todayKey]);

  if (!isOpen) return null;

  const handleRepetitionsChange = (nextCount: number) => {
    onUiClick?.();
    const clamped = Math.min(12, Math.max(1, nextCount));
    setDailyRepetitions(clamped);
    setSlots((prev) => normalizeSlotsForCount(prev, clamped));
  };

  const handleToggleDay = (dayNum: number) => {
    onUiClick?.();
    setCustomDays((prev) =>
      prev.includes(dayNum) ? prev.filter((d) => d !== dayNum) : [...prev, dayNum]
    );
  };

  const handleSlotChange = (slotId: string, patch: Partial<TimeSlot>) => {
    setSlots((prev) =>
      prev.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot))
    );
  };

  const handleAddSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    onUiClick?.();
    setSubtasks((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        reminderTime: newSubtaskTime || undefined,
        reminderEnabled: Boolean(newSubtaskTime),
        attachments: [],
      },
    ]);
    setNewSubtaskTitle('');
    setNewSubtaskTime('');
  };

  const handleUpdateSubtask = (id: string, patch: Partial<SubtaskItem>) => {
    setSubtasks((prev) =>
      prev.map((sub) => (sub.id === id ? { ...sub, ...patch } : sub))
    );
  };

  const handleRemoveSubtask = (id: string) => {
    onUiClick?.();
    setSubtasks((prev) => prev.filter((sub) => sub.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError(t.form.errNameRequired);
      return;
    }
    if (frequency === 'custom_days' && customDays.length === 0) {
      setValidationError(t.form.errDaysRequired);
      return;
    }
    if (frequency === 'specific_date' && !specificDate) {
      setValidationError(t.form.errDateRequired);
      return;
    }

    const nowIso = new Date().toISOString();
    const savedTask: TaskItem = {
      id:
        initialTask?.id ||
        `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      kind,
      category,
      frequency,
      customDays:
        frequency === 'custom_days'
          ? [...customDays].sort((a, b) => a - b)
          : [],
      targetCount:
        frequency === 'weekly_target' || frequency === 'monthly_target'
          ? Math.max(1, targetCount)
          : 1,
      specificDate: frequency === 'specific_date' ? specificDate : undefined,
      startDate:
        frequency === 'specific_date'
          ? specificDate
          : initialTask?.startDate || todayKey,
      dailyRepetitions: slots.length,
      slots,
      subtasks,
      advanceMinutes,
      generalNote: generalNote.trim(),
      attachments,
      logs: initialTask?.logs || {},
      createdAt: initialTask?.createdAt || nowIso,
      archived: initialTask?.archived || false,
    };

    onSave(savedTask);
    onClose();
  };

  const generalMedia = attachments.filter(
    (a) => !a.triggerOn || a.triggerOn === 'always'
  );
  const successMedia = attachments.filter((a) => a.triggerOn === 'success');
  const failureMedia = attachments.filter((a) => a.triggerOn === 'failure');

  const removeAttachmentById = (id: string) =>
    setAttachments((prev) => prev.filter((a) => a.id !== id));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-form-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2
            id="task-form-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {initialTask
              ? t.form.editTitle(initialTask.title)
              : t.form.createTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              onUiClick?.();
              onClose();
            }}
            aria-label={t.form.cancel}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {validationError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {validationError}
            </div>
          )}

          {/* Name & Kind */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="task-title-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.form.nameLabel}
              </label>
              <input
                id="task-title-input"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={t.form.namePlaceholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.form.entryType}
              </span>
              <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setKind('habit');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    kind === 'habit'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.form.habitType}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setKind('task');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    kind === 'task'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.form.taskType}
                </button>
              </div>
            </div>
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.form.category}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onUiClick?.();
                    setCategory(cat);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    category === cat
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {translateCategory(cat, language)}
                </button>
              ))}
            </div>
          </div>

          {/* Frequency & Schedule */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.form.frequencyLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FREQUENCY_IDS.map((freqId) => (
                  <button
                    key={freqId}
                    type="button"
                    onClick={() => {
                      onUiClick?.();
                      setFrequency(freqId);
                    }}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      frequency === freqId
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {t.frequencies[freqId]}
                  </button>
                ))}
              </div>
            </div>

            {frequency === 'custom_days' && (
              <div className="space-y-1.5">
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  {t.form.selectDaysHint}
                </span>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_NUMS.map((dayNum) => {
                    const active = customDays.includes(dayNum);
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => handleToggleDay(dayNum)}
                        aria-pressed={active}
                        className={`py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {t.weekdaysShortSunFirst[dayNum]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(frequency === 'weekly_target' || frequency === 'monthly_target') && (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 bg-slate-50/70 dark:bg-slate-950/40">
                <div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {t.form.flexibleTarget}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {frequency === 'weekly_target'
                      ? t.form.flexibleTargetWeekly
                      : t.form.flexibleTargetMonthly}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onUiClick?.();
                      setTargetCount((c) => Math.max(1, c - 1));
                    }}
                    aria-label="Decrease target count"
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-16 text-center text-xs font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                    {targetCount}x
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onUiClick?.();
                      setTargetCount((c) =>
                        Math.min(frequency === 'weekly_target' ? 7 : 31, c + 1)
                      );
                    }}
                    aria-label="Increase target count"
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {frequency === 'specific_date' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="specific-date-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.form.scheduledDate}
                </label>
                <input
                  id="specific-date-input"
                  type="date"
                  value={specificDate}
                  onChange={(e) => setSpecificDate(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                />
              </div>
            )}
          </div>

          {/* Multiple Daily Repetitions & Time-Based Reminders */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {t.form.repetitionsLabel}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.form.repetitionsHint}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRepetitionsChange(dailyRepetitions - 1)}
                  aria-label="Decrease daily repetitions"
                  className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="w-14 text-center text-sm font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {dailyRepetitions}x
                </span>
                <button
                  type="button"
                  onClick={() => handleRepetitionsChange(dailyRepetitions + 1)}
                  aria-label="Increase daily repetitions"
                  className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {slots.map((slot, index) => {
                const slotAtts = slot.attachments ?? [];
                const isSlotMediaOpen = Boolean(expandedSlotMedia[slot.id]);
                return (
                  <div
                    key={slot.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 bg-slate-50/50 dark:bg-slate-950/30 space-y-2.5"
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                      <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400 w-7 shrink-0">
                        #{index + 1}
                      </span>
                      <input
                        type="time"
                        value={slot.time}
                        aria-label={`Time for slot ${index + 1}`}
                        onChange={(e) =>
                          handleSlotChange(slot.id, { time: e.target.value })
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                      />
                      <input
                        type="text"
                        value={slot.label || ''}
                        aria-label={`Label for slot ${index + 1}`}
                        onChange={(e) =>
                          handleSlotChange(slot.id, { label: e.target.value })
                        }
                        placeholder={t.form.slotLabelPlaceholder}
                        className="flex-1 min-w-[130px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUiClick?.();
                          handleSlotChange(slot.id, {
                            reminderEnabled: !slot.reminderEnabled,
                          });
                        }}
                        aria-pressed={slot.reminderEnabled}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          slot.reminderEnabled
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {slot.reminderEnabled ? (
                          <>
                            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.form.remind}</span>
                          </>
                        ) : (
                          <>
                            <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.form.muted}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUiClick?.();
                          setExpandedSlotMedia((prev) => ({
                            ...prev,
                            [slot.id]: !prev[slot.id],
                          }));
                        }}
                        aria-expanded={isSlotMediaOpen}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isSlotMediaOpen || slotAtts.length > 0
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)]'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="font-mono-num">
                          {slotAtts.length}
                          {slotAtts.some((a) => a.triggerOn === 'success') ||
                          slotAtts.some((a) => a.triggerOn === 'failure')
                            ? ` (${slotAtts.filter((a) => a.triggerOn === 'success').length}✓/${
                                slotAtts.filter((a) => a.triggerOn === 'failure').length
                              }✕)`
                            : ''}
                        </span>
                        {isSlotMediaOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {isSlotMediaOpen && (
                      <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t.form.slotMediaFallbackHint}
                        </p>
                        <MediaAttachments
                          attachments={slotAtts}
                          label={t.form.slotMediaLabel(index + 1)}
                          language={language}
                          compact
                          allowTriggerSelect
                          onAdd={(att) =>
                            handleSlotChange(slot.id, {
                              attachments: [...slotAtts, att],
                            })
                          }
                          onRemove={(attId) =>
                            handleSlotChange(slot.id, {
                              attachments: slotAtts.filter((a) => a.id !== attId),
                            })
                          }
                          onUpdateTrigger={(attId, triggerOn) =>
                            handleSlotChange(slot.id, {
                              attachments: slotAtts.map((a) =>
                                a.id === attId ? { ...a, triggerOn } : a
                              ),
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Per-Task Advance Notification Override */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-3 bg-slate-50/50 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {t.form.advanceOverrideLabel}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.form.advanceOverrideHint}
                </p>
              </div>
              <select
                aria-label={t.form.advanceOverrideLabel}
                value={advanceMinutes === undefined ? 'global' : String(advanceMinutes)}
                onChange={(e) => {
                  const val = e.target.value;
                  setAdvanceMinutes(val === 'global' ? undefined : Number(val));
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
              >
                <option value="global">{t.form.useGlobalAdvance}</option>
                <option value="0">{t.form.noAdvance}</option>
                <option value="5">{t.form.minutesBefore(5)}</option>
                <option value="10">{t.form.minutesBefore(10)}</option>
                <option value="15">{t.form.minutesBefore(15)}</option>
                <option value="30">{t.form.minutesBefore(30)}</option>
                <option value="60">{t.form.minutesBefore(60)}</option>
              </select>
            </div>
          </div>

          {/* Subtasks Editor (with optional reminder time & subtask media) */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                {t.form.subtasksTitle}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.form.subtasksHint}
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder={t.form.subtaskTitlePlaceholder}
                className="flex-1 min-w-[160px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]"
              />
              <input
                type="time"
                value={newSubtaskTime}
                onChange={(e) => setNewSubtaskTime(e.target.value)}
                aria-label={t.inspector.addSubtaskTimePlaceholder}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono-num text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.form.addSubtask}</span>
              </button>
            </div>

            {subtasks.length > 0 && (
              <div className="space-y-3">
                {subtasks.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <input
                        type="text"
                        value={sub.title}
                        onChange={(e) =>
                          handleUpdateSubtask(sub.id, { title: e.target.value })
                        }
                        className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="time"
                        value={sub.reminderTime || ''}
                        onChange={(e) =>
                          handleUpdateSubtask(sub.id, {
                            reminderTime: e.target.value || undefined,
                            reminderEnabled: Boolean(e.target.value),
                          })
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-mono-num text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSubtask(sub.id)}
                        aria-label={`Remove ${sub.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <MediaAttachments
                      attachments={sub.attachments || []}
                      label={t.form.subtaskMedia}
                      language={language}
                      compact
                      allowTriggerSelect
                      onAdd={(att) =>
                        handleUpdateSubtask(sub.id, {
                          attachments: [...(sub.attachments || []), att],
                        })
                      }
                      onRemove={(attId) =>
                        handleUpdateSubtask(sub.id, {
                          attachments: (sub.attachments || []).filter(
                            (a) => a.id !== attId
                          ),
                        })
                      }
                      onUpdateTrigger={(attId, triggerOn) =>
                        handleUpdateSubtask(sub.id, {
                          attachments: (sub.attachments || []).map((a) =>
                            a.id === attId ? { ...a, triggerOn } : a
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* General Notes & Outcome-Tagged Media */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="task-general-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.form.generalNotes}
              </label>
              <textarea
                id="task-general-note"
                rows={3}
                value={generalNote}
                onChange={(e) => setGeneralNote(e.target.value)}
                placeholder={t.form.generalNotesPlaceholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] resize-y"
              />
            </div>

            <MediaAttachments
              attachments={generalMedia}
              label={t.form.generalMediaTitle}
              language={language}
              defaultTriggerOn="always"
              onAdd={(att) =>
                setAttachments((prev) => [...prev, { ...att, triggerOn: 'always' }])
              }
              onRemove={removeAttachmentById}
            />

            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5">
              <MediaAttachments
                attachments={successMedia}
                label={t.form.successMediaTitle}
                language={language}
                compact
                defaultTriggerOn="success"
                onAdd={(att) =>
                  setAttachments((prev) => [...prev, { ...att, triggerOn: 'success' }])
                }
                onRemove={removeAttachmentById}
              />
            </div>

            <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-3.5">
              <MediaAttachments
                attachments={failureMedia}
                label={t.form.failureMediaTitle}
                language={language}
                compact
                defaultTriggerOn="failure"
                onAdd={(att) =>
                  setAttachments((prev) => [...prev, { ...att, triggerOn: 'failure' }])
                }
                onRemove={removeAttachmentById}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                onUiClick?.();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.form.cancel}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              {initialTask ? t.form.saveChanges : t.form.createEntry}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
