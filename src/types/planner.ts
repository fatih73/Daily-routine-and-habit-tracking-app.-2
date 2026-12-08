export type ThemePolarity = 'light' | 'dark';

export type AccentThemeId =
  | 'indigo'
  | 'sage'
  | 'ochre'
  | 'cobalt'
  | 'rose'
  | 'graphite';

export type AppLanguage = 'en' | 'tr' | 'ku';

export type FrequencyType =
  | 'daily'
  | 'custom_days'
  | 'weekly_target'
  | 'monthly_target'
  | 'specific_date';

export type TaskKind = 'habit' | 'task';

export type TaskOutcomeStatus = 'pending' | 'completed' | 'failed';

export type MediaTriggerOutcome = 'always' | 'success' | 'failure';

export type SocialLinkPlatform =
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'x'
  | 'link';

export interface MediaAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  createdAt: string;
  triggerOn?: MediaTriggerOutcome;
  kind?: 'file' | 'link';
  externalUrl?: string;
  platform?: SocialLinkPlatform;
}

export interface SubtaskItem {
  id: string;
  title: string;
  reminderTime?: string; // Optional HH:MM
  reminderEnabled?: boolean;
  attachments?: MediaAttachment[];
}

export interface SubtaskLogEntry {
  status: TaskOutcomeStatus;
  updatedAt?: string;
}

export interface TimeSlot {
  id: string;
  time: string; // HH:MM (24h)
  label?: string;
  reminderEnabled: boolean;
  attachments?: MediaAttachment[];
}

export interface SlotLogEntry {
  completed: boolean;
  status?: TaskOutcomeStatus;
  completedAt?: string;
  note?: string;
  attachments?: MediaAttachment[];
}

export interface TaskCompletionRecord {
  slots: Record<string, SlotLogEntry>;
  subtasks?: Record<string, SubtaskLogEntry>;
  dayNote?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  kind: TaskKind;
  category: string;
  frequency: FrequencyType;
  customDays: number[]; // 0 (Sun) - 6 (Sat)
  targetCount: number; // Used for weekly_target or monthly_target
  specificDate?: string; // YYYY-MM-DD
  startDate: string; // YYYY-MM-DD
  dailyRepetitions: number;
  slots: TimeSlot[];
  subtasks?: SubtaskItem[];
  advanceMinutes?: number; // Optional per-task override (0 = none, or minutes before)
  generalNote: string;
  attachments: MediaAttachment[];
  logs: Record<string, TaskCompletionRecord>; // Keyed by YYYY-MM-DD
  createdAt: string;
  archived?: boolean;
}

export type ReminderAlertKind = 'exact' | 'advance';

export interface ReminderAlert {
  id: string;
  taskId: string;
  taskTitle: string;
  slotId: string;
  slotTime: string;
  slotLabel?: string;
  subtaskId?: string;
  subtaskTitle?: string;
  dateStr: string;
  triggeredAt: string;
  kind: ReminderAlertKind;
  minutesBefore?: number;
}

export interface AppPreferences {
  polarity: ThemePolarity;
  accent: AccentThemeId;
  language: AppLanguage;
  soundEnabled: boolean;
  soundVolume: number; // 0.0 - 1.0
  notificationsEnabled: boolean;
  advanceReminderMinutes: number; // 0, 5, 10, 15, 30, 60
  customAlarmSoundUri?: string;
  customAlarmSoundName?: string;
}

export type ActiveView = 'today' | 'calendar' | 'routines';
