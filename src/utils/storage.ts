import { AppLanguage, AppPreferences, TaskItem } from '../types/planner';
import { createSeedTasks, DEFAULT_PREFERENCES } from '../data/seedData';
import { dehydrateTasksForLocalStorage, hydrateTasksMedia } from './mediaStore';

const TASKS_STORAGE_KEY = 'cadence_planner_tasks_v1';
const PREFS_STORAGE_KEY = 'cadence_planner_prefs_v1';
const TRIGGERED_REMINDERS_KEY = 'cadence_triggered_reminders_v1';

const VALID_LANGUAGES: AppLanguage[] = ['en', 'tr', 'ku'];

export function loadTasks(): TaskItem[] {
  if (typeof window === 'undefined') return createSeedTasks();
  try {
    const raw = window.localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedTasks();
      saveTasks(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return createSeedTasks();
  } catch {
    return createSeedTasks();
  }
}

export async function hydrateStoredTasks(tasks: TaskItem[]): Promise<TaskItem[]> {
  return hydrateTasksMedia(tasks);
}

export function saveTasks(tasks: TaskItem[]): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    const compactTasks = dehydrateTasksForLocalStorage(tasks);
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(compactTasks));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? 'Storage limit reached. Try removing oversized files.'
          : 'Unable to persist data to local storage.',
    };
  }
}

export function loadPreferences(): AppPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    const lang = VALID_LANGUAGES.includes(parsed.language as AppLanguage)
      ? (parsed.language as AppLanguage)
      : DEFAULT_PREFERENCES.language;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      language: lang,
      advanceReminderMinutes:
        typeof parsed.advanceReminderMinutes === 'number'
          ? parsed.advanceReminderMinutes
          : DEFAULT_PREFERENCES.advanceReminderMinutes,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore preference storage errors
  }
}

export function loadTriggeredReminderIds(todayKey: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(TRIGGERED_REMINDERS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; ids?: string[] };
    if (parsed.date !== todayKey || !Array.isArray(parsed.ids)) {
      return new Set();
    }
    return new Set(parsed.ids);
  } catch {
    return new Set();
  }
}

export function saveTriggeredReminderIds(todayKey: string, ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const list = Array.from(ids).slice(-250);
    window.localStorage.setItem(
      TRIGGERED_REMINDERS_KEY,
      JSON.stringify({ date: todayKey, ids: list })
    );
  } catch {
    // Ignore storage errors
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}
