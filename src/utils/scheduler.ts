import {
  AppLanguage,
  MediaAttachment,
  ReminderAlert,
  SlotLogEntry,
  TaskCompletionRecord,
  TaskItem,
  TaskOutcomeStatus,
  TimeSlot,
} from '../types/planner';
import { getTranslations } from '../i18n/translations';

const DEFAULT_SLOT_TIMES = [
  '09:00',
  '14:00',
  '20:00',
  '12:00',
  '17:00',
  '21:30',
  '07:30',
  '10:30',
  '15:30',
  '18:30',
  '22:00',
  '08:00',
];

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return formatDateKey(date);
}

export function formatDisplayDate(
  dateKey: string,
  language: AppLanguage = 'en'
): string {
  const date = parseDateKey(dateKey);
  const t = getTranslations(language);
  const weekday = t.weekdaysShortSunFirst[date.getDay()] ?? '';
  const month = t.monthsShort[date.getMonth()] ?? '';
  return `${weekday}, ${month} ${date.getDate()}`;
}

export function formatMonthYear(
  year: number,
  monthIndex: number,
  language: AppLanguage = 'en'
): string {
  const t = getTranslations(language);
  const monthName = t.monthsLong[monthIndex] ?? '';
  return `${monthName} ${year}`;
}

export function formatWeekdayShort(
  date: Date,
  language: AppLanguage = 'en'
): string {
  const t = getTranslations(language);
  return t.weekdaysShortSunFirst[date.getDay()] ?? '';
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function getWeekDateKeys(dateKey: string): string[] {
  const date = parseDateKey(dateKey);
  const dayOfWeek = date.getDay(); // 0=Sun..6=Sat
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(date);
  monday.setDate(date.getDate() + mondayOffset);

  const keys: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    keys.push(formatDateKey(d));
  }
  return keys;
}

export function getMonthDateKeys(year: number, monthIndex: number): string[] {
  const keys: string[] = [];
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day += 1) {
    keys.push(formatDateKey(new Date(year, monthIndex, day)));
  }
  return keys;
}

export function isTaskScheduledForDate(task: TaskItem, dateKey: string): boolean {
  if (task.archived) return false;
  if (task.frequency === 'specific_date') {
    return task.specificDate === dateKey;
  }
  if (dateKey < task.startDate) {
    return false;
  }
  const date = parseDateKey(dateKey);
  const dayOfWeek = date.getDay();

  switch (task.frequency) {
    case 'daily':
      return true;
    case 'custom_days':
      return task.customDays.includes(dayOfWeek);
    case 'weekly_target':
    case 'monthly_target':
      return true;
    default:
      return false;
  }
}

export function getSlotStatus(entry?: SlotLogEntry): TaskOutcomeStatus {
  if (!entry) return 'pending';
  if (entry.status) return entry.status;
  return entry.completed ? 'completed' : 'pending';
}

export function getTaskDayProgress(
  task: TaskItem,
  dateKey: string
): { doneCount: number; totalCount: number; isComplete: boolean } {
  const totalCount = Math.max(1, task.slots.length);
  const record = task.logs[dateKey];
  if (!record) {
    return { doneCount: 0, totalCount, isComplete: false };
  }
  let doneCount = 0;
  for (const slot of task.slots) {
    if (getSlotStatus(record.slots[slot.id]) === 'completed') {
      doneCount += 1;
    }
  }
  return {
    doneCount,
    totalCount,
    isComplete: doneCount >= totalCount,
  };
}

export function getTaskDayOutcomeSummary(
  task: TaskItem,
  dateKey: string
): {
  doneCount: number;
  failedCount: number;
  totalCount: number;
  status: TaskOutcomeStatus;
} {
  const totalCount = Math.max(1, task.slots.length);
  const record = task.logs[dateKey];
  if (!record) {
    return { doneCount: 0, failedCount: 0, totalCount, status: 'pending' };
  }
  let doneCount = 0;
  let failedCount = 0;
  for (const slot of task.slots) {
    const st = getSlotStatus(record.slots[slot.id]);
    if (st === 'completed') doneCount += 1;
    else if (st === 'failed') failedCount += 1;
  }
  let status: TaskOutcomeStatus = 'pending';
  if (doneCount >= totalCount) status = 'completed';
  else if (failedCount > 0 && doneCount + failedCount >= totalCount) status = 'failed';
  else if (failedCount > 0 && doneCount === 0) status = 'failed';

  return { doneCount, failedCount, totalCount, status };
}

export interface PeriodQuotaProgress {
  completedSessions: number;
  targetCount: number;
  periodLabel: string;
  isQuotaMet: boolean;
}

export function getPeriodQuotaProgress(
  task: TaskItem,
  dateKey: string,
  language: AppLanguage = 'en'
): PeriodQuotaProgress | null {
  const t = getTranslations(language);

  if (task.frequency === 'weekly_target') {
    const weekKeys = getWeekDateKeys(dateKey);
    let completedSessions = 0;
    for (const key of weekKeys) {
      const progress = getTaskDayProgress(task, key);
      if (progress.isComplete) {
        completedSessions += 1;
      }
    }
    const target = Math.max(1, task.targetCount || 1);
    return {
      completedSessions,
      targetCount: target,
      periodLabel: t.frequencySummary.thisWeek,
      isQuotaMet: completedSessions >= target,
    };
  }

  if (task.frequency === 'monthly_target') {
    const date = parseDateKey(dateKey);
    const monthKeys = getMonthDateKeys(date.getFullYear(), date.getMonth());
    let completedSessions = 0;
    for (const key of monthKeys) {
      const progress = getTaskDayProgress(task, key);
      if (progress.isComplete) {
        completedSessions += 1;
      }
    }
    const target = Math.max(1, task.targetCount || 1);
    return {
      completedSessions,
      targetCount: target,
      periodLabel: t.frequencySummary.thisMonth,
      isQuotaMet: completedSessions >= target,
    };
  }

  return null;
}

function ensureRecord(task: TaskItem, dateKey: string): TaskCompletionRecord {
  const existing = task.logs[dateKey];
  if (existing) {
    return {
      dayNote: existing.dayNote,
      slots: { ...existing.slots },
      subtasks: existing.subtasks ? { ...existing.subtasks } : {},
    };
  }
  return { slots: {}, subtasks: {} };
}

export function setSlotOutcome(
  task: TaskItem,
  dateKey: string,
  slotId: string,
  status: TaskOutcomeStatus,
  nowIso: string = new Date().toISOString()
): TaskItem {
  const record = ensureRecord(task, dateKey);
  const currentEntry = record.slots[slotId] ?? { completed: false };
  const isCompleted = status === 'completed';

  record.slots[slotId] = {
    ...currentEntry,
    completed: isCompleted,
    status,
    completedAt: status !== 'pending' ? nowIso : undefined,
  };

  return {
    ...task,
    logs: {
      ...task.logs,
      [dateKey]: record,
    },
  };
}

export function toggleSlotCompletion(
  task: TaskItem,
  dateKey: string,
  slotId: string,
  nowIso: string = new Date().toISOString()
): TaskItem {
  const record = ensureRecord(task, dateKey);
  const currentStatus = getSlotStatus(record.slots[slotId]);
  const nextStatus: TaskOutcomeStatus =
    currentStatus === 'completed' ? 'pending' : 'completed';
  return setSlotOutcome(task, dateKey, slotId, nextStatus, nowIso);
}

export function setWholeTaskOutcome(
  task: TaskItem,
  dateKey: string,
  status: TaskOutcomeStatus,
  nowIso: string = new Date().toISOString()
): TaskItem {
  const record = ensureRecord(task, dateKey);
  const isCompleted = status === 'completed';

  for (const slot of task.slots) {
    const existing = record.slots[slot.id] ?? { completed: false };
    record.slots[slot.id] = {
      ...existing,
      completed: isCompleted,
      status,
      completedAt: status !== 'pending' ? nowIso : undefined,
    };
  }

  return {
    ...task,
    logs: {
      ...task.logs,
      [dateKey]: record,
    },
  };
}

export function toggleWholeTaskCompletion(
  task: TaskItem,
  dateKey: string,
  nowIso: string = new Date().toISOString()
): TaskItem {
  const { isComplete } = getTaskDayProgress(task, dateKey);
  const targetStatus: TaskOutcomeStatus = isComplete ? 'pending' : 'completed';
  return setWholeTaskOutcome(task, dateKey, targetStatus, nowIso);
}

export function getSubtaskStatus(
  task: TaskItem,
  dateKey: string,
  subtaskId: string
): TaskOutcomeStatus {
  return task.logs[dateKey]?.subtasks?.[subtaskId]?.status ?? 'pending';
}

export function setSubtaskOutcome(
  task: TaskItem,
  dateKey: string,
  subtaskId: string,
  status: TaskOutcomeStatus,
  nowIso: string = new Date().toISOString()
): TaskItem {
  const record = ensureRecord(task, dateKey);
  const subtasks = { ...(record.subtasks ?? {}) };
  subtasks[subtaskId] = {
    status,
    updatedAt: status !== 'pending' ? nowIso : undefined,
  };
  record.subtasks = subtasks;

  return {
    ...task,
    logs: {
      ...task.logs,
      [dateKey]: record,
    },
  };
}

export function getSubtasksProgress(
  task: TaskItem,
  dateKey: string
): { doneCount: number; failedCount: number; totalCount: number } {
  const list = task.subtasks ?? [];
  const totalCount = list.length;
  if (totalCount === 0) {
    return { doneCount: 0, failedCount: 0, totalCount: 0 };
  }
  let doneCount = 0;
  let failedCount = 0;
  for (const sub of list) {
    const st = getSubtaskStatus(task, dateKey, sub.id);
    if (st === 'completed') doneCount += 1;
    else if (st === 'failed') failedCount += 1;
  }
  return { doneCount, failedCount, totalCount };
}

export function updateSlotNote(
  task: TaskItem,
  dateKey: string,
  slotId: string,
  note: string
): TaskItem {
  const record = ensureRecord(task, dateKey);
  const existing = record.slots[slotId] ?? { completed: false };
  record.slots[slotId] = {
    ...existing,
    note,
  };

  return {
    ...task,
    logs: {
      ...task.logs,
      [dateKey]: record,
    },
  };
}

export function addSlotAttachment(
  task: TaskItem,
  dateKey: string,
  slotId: string,
  attachment: MediaAttachment
): TaskItem {
  const record = ensureRecord(task, dateKey);
  const existing = record.slots[slotId] ?? { completed: false };
  const currentAttachments = existing.attachments ?? [];

  record.slots[slotId] = {
    ...existing,
    attachments: [...currentAttachments, attachment],
  };

  return {
    ...task,
    logs: {
      ...task.logs,
      [dateKey]: record,
    },
  };
}

export function removeSlotAttachment(
  task: TaskItem,
  dateKey: string,
  slotId: string,
  attachmentId: string
): TaskItem {
  const record = ensureRecord(task, dateKey);
  const existing = record.slots[slotId] ?? { completed: false };
  const currentAttachments = existing.attachments ?? [];

  record.slots[slotId] = {
    ...existing,
    attachments: currentAttachments.filter((a) => a.id !== attachmentId),
  };

  return {
    ...task,
    logs: {
      ...task.logs,
      [dateKey]: record,
    },
  };
}

function dedupeAttachments(items: MediaAttachment[]): MediaAttachment[] {
  const seen = new Set<string>();
  const out: MediaAttachment[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export function gatherSpecificAttachments(
  task: TaskItem,
  options?: { dateKey?: string; slotId?: string; subtaskId?: string }
): MediaAttachment[] {
  const collected: MediaAttachment[] = [];

  if (options?.subtaskId && task.subtasks) {
    const sub = task.subtasks.find((s) => s.id === options.subtaskId);
    if (sub?.attachments) {
      collected.push(...sub.attachments);
    }
  }

  if (options?.dateKey && options?.slotId) {
    const slotEntry = task.logs[options.dateKey]?.slots[options.slotId];
    if (slotEntry?.attachments) {
      collected.push(...slotEntry.attachments);
    }
  }

  if (options?.slotId) {
    const slotTemplate = task.slots.find((s) => s.id === options.slotId);
    if (slotTemplate?.attachments) {
      collected.push(...slotTemplate.attachments);
    }
  }

  return dedupeAttachments(collected);
}

export function gatherSlotAndTaskMedia(
  task: TaskItem,
  options?: { dateKey?: string; slotId?: string; subtaskId?: string }
): MediaAttachment[] {
  const specific = gatherSpecificAttachments(task, options);
  return dedupeAttachments([...specific, ...(task.attachments ?? [])]);
}

export function collectOutcomeMedia(
  task: TaskItem,
  outcome: 'completed' | 'failed',
  options?: { dateKey?: string; slotId?: string; subtaskId?: string }
): MediaAttachment[] {
  const targetTrigger = outcome === 'completed' ? 'success' : 'failure';
  const specific = gatherSpecificAttachments(task, options);
  const specificMatched = specific.filter(
    (item) => item.triggerOn === targetTrigger
  );

  // Preserve subtask untriggered attachment behavior when resolving subtask outcome
  const subtaskUntriggered =
    options?.subtaskId && task.subtasks
      ? (task.subtasks.find((s) => s.id === options.subtaskId)?.attachments ?? [])
          .filter((att) => !att.triggerOn || att.triggerOn === 'always')
      : [];

  if (specificMatched.length > 0 || subtaskUntriggered.length > 0) {
    return dedupeAttachments([...specificMatched, ...subtaskUntriggered]);
  }

  // Fallback to overall task outcome attachments
  return dedupeAttachments(
    (task.attachments ?? []).filter((item) => item.triggerOn === targetTrigger)
  );
}

export function collectNotificationMedia(
  task: TaskItem,
  mode: 'start' | 'completed' | 'failed',
  options?: {
    dateKey?: string;
    slotId?: string;
    subtaskId?: string;
    preferredMediaId?: string;
  }
): MediaAttachment[] {
  const specificPool = gatherSpecificAttachments(task, options);
  const generalPool = dedupeAttachments(task.attachments ?? []);
  const combinedPool = dedupeAttachments([...specificPool, ...generalPool]);

  const isAlways = (item: MediaAttachment) =>
    !item.triggerOn || item.triggerOn === 'always';

  let resolved: MediaAttachment[] = [];

  if (mode === 'completed') {
    const specificSuccess = specificPool.filter(
      (item) => item.triggerOn === 'success'
    );
    const specificAlways = specificPool.filter(isAlways);
    const generalSuccess = generalPool.filter(
      (item) => item.triggerOn === 'success'
    );
    const generalAlways = generalPool.filter(isAlways);

    if (specificSuccess.length > 0) {
      resolved = specificSuccess;
    } else if (specificAlways.length > 0) {
      resolved = specificAlways;
    } else if (generalSuccess.length > 0) {
      resolved = generalSuccess;
    } else if (generalAlways.length > 0) {
      resolved = generalAlways;
    } else {
      resolved = combinedPool.filter((item) => item.triggerOn !== 'failure');
    }
  } else if (mode === 'failed') {
    resolved = collectOutcomeMedia(task, 'failed', options);
  } else {
    // 'start' mode: slot/subtask-specific general media first, then overall task general media
    const specificAlways = specificPool.filter(isAlways);
    const generalAlways = generalPool.filter(isAlways);
    const specificNonFailure = specificPool.filter(
      (item) => item.triggerOn !== 'failure'
    );
    const generalNonFailure = generalPool.filter(
      (item) => item.triggerOn !== 'failure'
    );

    if (specificAlways.length > 0) {
      resolved = specificAlways;
    } else if (specificNonFailure.length > 0) {
      resolved = specificNonFailure;
    } else if (generalAlways.length > 0) {
      resolved = generalAlways;
    } else if (generalNonFailure.length > 0) {
      resolved = generalNonFailure;
    } else {
      resolved = combinedPool;
    }
  }

  if (options?.preferredMediaId) {
    const preferred = combinedPool.find((m) => m.id === options.preferredMediaId);
    if (preferred) {
      resolved = [
        preferred,
        ...resolved.filter((m) => m.id !== preferred.id),
      ];
    }
  }

  return resolved;
}

export function normalizeSlotsForCount(
  existingSlots: TimeSlot[],
  count: number
): TimeSlot[] {
  const safeCount = Math.min(12, Math.max(1, Math.floor(count)));
  const result: TimeSlot[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    if (existingSlots[i]) {
      result.push(existingSlots[i]);
    } else {
      const defaultTime = DEFAULT_SLOT_TIMES[i % DEFAULT_SLOT_TIMES.length];
      result.push({
        id: `slot-${i + 1}-${Math.random().toString(36).slice(2, 7)}`,
        time: defaultTime,
        label: safeCount > 1 ? `Session ${i + 1}` : '',
        reminderEnabled: true,
      });
    }
  }

  return result;
}

function parseMinutesOfDay(hhmm: string): number | null {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (
    Number.isNaN(h) ||
    Number.isNaN(m) ||
    h < 0 ||
    h > 23 ||
    m < 0 ||
    m > 59
  ) {
    return null;
  }
  return h * 60 + m;
}

function formatMinutesAsHHMM(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface FindDueRemindersOptions {
  globalAdvanceMinutes?: number;
}

export function findDueReminders(
  tasks: TaskItem[],
  dateKey: string,
  currentHHMM: string,
  alreadyTriggeredIds: Set<string>,
  options?: FindDueRemindersOptions
): ReminderAlert[] {
  const alerts: ReminderAlert[] = [];
  const nowIso = new Date().toISOString();
  const currentMins = parseMinutesOfDay(currentHHMM);
  const defaultAdvance = Math.max(0, options?.globalAdvanceMinutes ?? 0);
  const nextDateKey = addDays(dateKey, 1);

  for (const task of tasks) {
    const taskAdvance =
      typeof task.advanceMinutes === 'number'
        ? Math.max(0, task.advanceMinutes)
        : defaultAdvance;

    // 1. Exact reminders on dateKey
    if (isTaskScheduledForDate(task, dateKey)) {
      const record = task.logs[dateKey];

      for (const slot of task.slots) {
        if (!slot.reminderEnabled) continue;
        const status = getSlotStatus(record?.slots[slot.id]);
        if (status !== 'pending') continue;

        if (slot.time === currentHHMM) {
          const alertId = `${dateKey}__${task.id}__${slot.id}__${slot.time}`;
          if (!alreadyTriggeredIds.has(alertId)) {
            alerts.push({
              id: alertId,
              taskId: task.id,
              taskTitle: task.title,
              slotId: slot.id,
              slotTime: slot.time,
              slotLabel: slot.label,
              dateStr: dateKey,
              triggeredAt: nowIso,
              kind: 'exact',
            });
          }
        }
      }

      // Timed subtasks exact reminders on dateKey
      for (const sub of task.subtasks ?? []) {
        if (!sub.reminderEnabled || !sub.reminderTime) continue;
        if (getSubtaskStatus(task, dateKey, sub.id) !== 'pending') continue;
        if (sub.reminderTime === currentHHMM) {
          const alertId = `${dateKey}__${task.id}__sub_${sub.id}__${sub.reminderTime}`;
          if (!alreadyTriggeredIds.has(alertId)) {
            alerts.push({
              id: alertId,
              taskId: task.id,
              taskTitle: task.title,
              slotId: task.slots[0]?.id ?? 'subtask',
              slotTime: sub.reminderTime,
              slotLabel: sub.title,
              subtaskId: sub.id,
              subtaskTitle: sub.title,
              dateStr: dateKey,
              triggeredAt: nowIso,
              kind: 'exact',
            });
          }
        }
      }
    }

    // 2. Advance reminders (same day and cross-midnight into tomorrow)
    if (taskAdvance > 0 && currentMins !== null) {
      const targetMins = currentMins + taskAdvance;
      const targetDateKey = targetMins >= 1440 ? nextDateKey : dateKey;
      const targetHHMM = formatMinutesAsHHMM(targetMins);

      if (isTaskScheduledForDate(task, targetDateKey)) {
        const record = task.logs[targetDateKey];

        for (const slot of task.slots) {
          if (!slot.reminderEnabled) continue;
          const status = getSlotStatus(record?.slots[slot.id]);
          if (status !== 'pending') continue;

          if (slot.time === targetHHMM) {
            const alertId = `${targetDateKey}__${task.id}__${slot.id}__adv_${taskAdvance}__${slot.time}`;
            if (!alreadyTriggeredIds.has(alertId)) {
              alerts.push({
                id: alertId,
                taskId: task.id,
                taskTitle: task.title,
                slotId: slot.id,
                slotTime: slot.time,
                slotLabel: slot.label,
                dateStr: targetDateKey,
                triggeredAt: nowIso,
                kind: 'advance',
                minutesBefore: taskAdvance,
              });
            }
          }
        }

        for (const sub of task.subtasks ?? []) {
          if (!sub.reminderEnabled || !sub.reminderTime) continue;
          if (getSubtaskStatus(task, targetDateKey, sub.id) !== 'pending') continue;
          if (sub.reminderTime === targetHHMM) {
            const alertId = `${targetDateKey}__${task.id}__sub_${sub.id}__adv_${taskAdvance}__${sub.reminderTime}`;
            if (!alreadyTriggeredIds.has(alertId)) {
              alerts.push({
                id: alertId,
                taskId: task.id,
                taskTitle: task.title,
                slotId: task.slots[0]?.id ?? 'subtask',
                slotTime: sub.reminderTime,
                slotLabel: sub.title,
                subtaskId: sub.id,
                subtaskTitle: sub.title,
                dateStr: targetDateKey,
                triggeredAt: nowIso,
                kind: 'advance',
                minutesBefore: taskAdvance,
              });
            }
          }
        }
      }
    }
  }

  return alerts;
}

export interface UpcomingReminderItem {
  id: string;
  taskId: string;
  title: string;
  slotId: string;
  time: string;
  label?: string;
  subtaskId?: string;
  subtaskTitle?: string;
  dateStr: string;
  advanceMinutes: number;
}

export function getUpcomingRemindersForDate(
  tasks: TaskItem[],
  dateKey: string,
  globalAdvanceMinutes = 0
): UpcomingReminderItem[] {
  const items: UpcomingReminderItem[] = [];

  for (const task of tasks) {
    if (!isTaskScheduledForDate(task, dateKey)) continue;
    const record = task.logs[dateKey];
    const adv =
      typeof task.advanceMinutes === 'number'
        ? task.advanceMinutes
        : globalAdvanceMinutes;

    for (const slot of task.slots) {
      if (!slot.reminderEnabled) continue;
      if (getSlotStatus(record?.slots[slot.id]) !== 'pending') continue;
      items.push({
        id: `${task.id}-${slot.id}`,
        taskId: task.id,
        title: task.title,
        slotId: slot.id,
        time: slot.time,
        label: slot.label,
        dateStr: dateKey,
        advanceMinutes: adv,
      });
    }

    for (const sub of task.subtasks ?? []) {
      if (!sub.reminderEnabled || !sub.reminderTime) continue;
      if (getSubtaskStatus(task, dateKey, sub.id) !== 'pending') continue;
      items.push({
        id: `${task.id}-sub-${sub.id}`,
        taskId: task.id,
        title: task.title,
        slotId: task.slots[0]?.id ?? 'subtask',
        time: sub.reminderTime,
        label: sub.title,
        subtaskId: sub.id,
        subtaskTitle: sub.title,
        dateStr: dateKey,
        advanceMinutes: adv,
      });
    }
  }

  return items.sort((a, b) => a.time.localeCompare(b.time));
}

export function getFrequencySummary(
  task: TaskItem,
  language: AppLanguage = 'en'
): string {
  const t = getTranslations(language);
  const fs = t.frequencySummary;
  const repLabel =
    task.slots.length > 1 ? ` · ${fs.timesPerDay(task.slots.length)}` : '';

  switch (task.frequency) {
    case 'daily':
      return `${fs.daily}${repLabel}`;
    case 'custom_days': {
      const sorted = [...task.customDays].sort((a, b) => a - b);
      const names =
        sorted.length > 0
          ? sorted.map((d) => t.weekdaysShortSunFirst[d]).join(', ')
          : fs.noDays;
      return `${names}${repLabel}`;
    }
    case 'weekly_target':
      return `${fs.perWeek(task.targetCount)}${repLabel}`;
    case 'monthly_target':
      return `${fs.perMonth(task.targetCount)}${repLabel}`;
    case 'specific_date':
      return task.specificDate
        ? fs.scheduledDate(formatDisplayDate(task.specificDate, language))
        : fs.scheduledFallback;
    default:
      return fs.scheduledFallback;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
