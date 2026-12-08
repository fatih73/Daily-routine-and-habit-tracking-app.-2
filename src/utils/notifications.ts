import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import {
  LocalNotifications,
  LocalNotificationSchema,
} from '@capacitor/local-notifications';
import { TaskItem } from '../types/planner';
import {
  addDays,
  formatDateKey,
  formatTime12h,
  getSlotStatus,
  getSubtaskStatus,
  isTaskScheduledForDate,
} from './scheduler';
import {
  checkNativePermissionsStatus,
  isNativeAndroidBridgeAvailable,
  requestNativeNotificationPermission,
  syncNativeHabitAlarms,
} from './nativeAndroidBridge';

export type SystemNotificationState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported'
  | 'native';

export type ExactAlarmState = 'granted' | 'denied' | 'unsupported';

export interface NotificationDispatchPayload {
  title: string;
  body: string;
  tag?: string;
  image?: string;
  channelId?: 'cadence_reminders' | 'cadence_outcomes';
  requireInteraction?: boolean;
  data?: {
    alertId?: string;
    taskId?: string;
    slotId?: string;
    subtaskId?: string;
    dateStr?: string;
    kind?: 'exact' | 'advance';
    minutesBefore?: number;
  };
  actions?: { action: string; title: string }[];
}

export interface NativeInitLabels {
  channelRemindersName: string;
  channelRemindersDesc: string;
  channelOutcomesName: string;
  channelOutcomesDesc: string;
  startLabel: string;
  markDone: string;
  markFailed: string;
}

export interface NativeScheduleLabels {
  advanceTitle: (minutes: number, taskTitle: string) => string;
  exactTitle: (taskTitle: string) => string;
  successLabel?: string;
  failLabel?: string;
  dismissLabel?: string;
  channelName?: string;
  channelDesc?: string;
}

export function isNativeAndroidPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function isNativeCapacitorPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function hashToPositiveInt32(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = Math.abs(hash | 0);
  return positive === 0 ? 1 : positive;
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (isNativeCapacitorPlatform()) {
    return null;
  }
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function initNativeNotifications(
  labels: NativeInitLabels
): Promise<void> {
  if (!isNativeCapacitorPlatform()) return;

  try {
    if (Capacitor.getPlatform() === 'android') {
      await LocalNotifications.createChannel({
        id: 'cadence_reminders',
        name: labels.channelRemindersName,
        description: labels.channelRemindersDesc,
        importance: 5,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: '#3730a3',
      });

      await LocalNotifications.createChannel({
        id: 'cadence_outcomes',
        name: labels.channelOutcomesName,
        description: labels.channelOutcomesDesc,
        importance: 4,
        visibility: 1,
        vibration: true,
      });
    }

    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'REMINDER_ACTIONS',
          actions: [
            {
              id: 'start',
              title: labels.startLabel,
            },
            {
              id: 'complete',
              title: labels.markDone,
            },
            {
              id: 'fail',
              title: labels.markFailed,
              destructive: true,
            },
          ],
        },
      ],
    });
  } catch {
    // Safe fallback if native bridge does not support channels/actions
  }
}

export function getSystemNotificationState(): SystemNotificationState {
  if (isNativeCapacitorPlatform()) {
    return 'native';
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function refreshSystemNotificationState(): Promise<SystemNotificationState> {
  if (isNativeAndroidBridgeAvailable()) {
    const status = await checkNativePermissionsStatus();
    if (status) {
      return status.notificationsGranted ? 'granted' : 'default';
    }
  }
  if (isNativeCapacitorPlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'native';
    }
  }
  return getSystemNotificationState();
}

export async function checkExactAlarmPermission(): Promise<ExactAlarmState> {
  if (!isNativeAndroidPlatform()) {
    return 'unsupported';
  }
  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    return res.exact_alarm === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch {
    // Ignore if unavailable on older Android API levels
  }
}

export async function requestSystemNotificationPermission(): Promise<SystemNotificationState> {
  if (isNativeAndroidBridgeAvailable()) {
    const status = await requestNativeNotificationPermission();
    if (status) {
      return status.notificationsGranted ? 'granted' : 'denied';
    }
  }
  if (isNativeCapacitorPlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') return 'granted';
      const requested = await LocalNotifications.requestPermissions();
      if (requested.display === 'granted') return 'granted';
      if (requested.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'native';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  if (Notification.permission === 'granted') {
    await registerNotificationServiceWorker();
    return 'granted';
  }

  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await registerNotificationServiceWorker();
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function dispatchSystemNotification(
  payload: NotificationDispatchPayload
): Promise<boolean> {
  if (isNativeCapacitorPlatform()) {
    try {
      const perms = await LocalNotifications.checkPermissions();
      if (perms.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        if (req.display !== 'granted') return false;
      }

      const id = hashToPositiveInt32(
        payload.tag || `instant-${Date.now()}-${Math.random()}`
      );
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title: payload.title,
            body: payload.body,
            channelId: payload.channelId ?? 'cadence_reminders',
            actionTypeId:
              payload.actions && payload.actions.length > 0
                ? 'REMINDER_ACTIONS'
                : undefined,
            smallIcon: 'ic_stat_cadence',
            iconColor: '#3730a3',
            schedule: {
              at: new Date(Date.now() + 250),
              allowWhileIdle: true,
            },
            extra: {
              ...payload.data,
              title: payload.title,
              body: payload.body,
            },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    const reg = await registerNotificationServiceWorker();
    if (reg) {
      if (typeof reg.showNotification === 'function') {
        const swOptions: NotificationOptions & {
          image?: string;
          renotify?: boolean;
          actions?: { action: string; title: string }[];
        } = {
          body: payload.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: payload.tag,
          renotify: Boolean(payload.tag),
          requireInteraction: Boolean(payload.requireInteraction),
          data: payload.data,
        };
        if (payload.image) {
          swOptions.image = payload.image;
        }
        if (payload.actions && payload.actions.length > 0) {
          swOptions.actions = payload.actions;
        }
        await reg.showNotification(payload.title, swOptions);
        return true;
      }

      if (reg.active) {
        reg.active.postMessage({
          type: 'SHOW_NOTIFICATION',
          payload,
        });
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification constructor
  }

  try {
    new Notification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      tag: payload.tag,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncNativeScheduledNotifications(
  tasks: TaskItem[],
  globalAdvanceMinutes: number,
  labels: NativeScheduleLabels
): Promise<number> {
  if (!isNativeCapacitorPlatform()) return 0;

  if (isNativeAndroidBridgeAvailable()) {
    const status = await checkNativePermissionsStatus();
    if (status && !status.notificationsGranted) return 0;
    await clearAllNativePendingNotifications();
    return syncNativeHabitAlarms(tasks, globalAdvanceMinutes, {
      successLabel: labels.successLabel ?? 'Success',
      failLabel: labels.failLabel ?? 'Fail',
      dismissLabel: labels.dismissLabel ?? 'Dismiss',
      channelName: labels.channelName ?? 'Habit Reminders',
      channelDesc: labels.channelDesc ?? 'Persistent looping reminders',
      advanceTitle: labels.advanceTitle,
      exactTitle: labels.exactTitle,
    });
  }

  try {
    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== 'granted') {
      return 0;
    }

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    const nowMs = Date.now();
    const minScheduleMs = nowMs + 5000;
    const todayKey = formatDateKey(new Date());

    interface CandidateAlarm {
      atMs: number;
      schema: LocalNotificationSchema;
    }

    const candidates: CandidateAlarm[] = [];

    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      const dateKey = addDays(todayKey, dayOffset);
      const [yStr, mStr, dStr] = dateKey.split('-');
      const year = Number(yStr);
      const month = Number(mStr) - 1;
      const day = Number(dStr);

      for (const task of tasks) {
        if (!isTaskScheduledForDate(task, dateKey)) continue;
        const record = task.logs[dateKey];
        const taskAdvance =
          typeof task.advanceMinutes === 'number'
            ? Math.max(0, task.advanceMinutes)
            : Math.max(0, globalAdvanceMinutes);

        for (const slot of task.slots) {
          if (!slot.reminderEnabled) continue;
          if (getSlotStatus(record?.slots[slot.id]) !== 'pending') continue;

          const [hhStr, mmStr] = slot.time.split(':');
          const hh = Number(hhStr);
          const mm = Number(mmStr);
          if (Number.isNaN(hh) || Number.isNaN(mm)) continue;

          const exactDate = new Date(year, month, day, hh, mm, 0, 0);
          const exactMs = exactDate.getTime();
          const body = `${formatTime12h(slot.time)}${
            slot.label ? ` · ${slot.label}` : ''
          }`;

          if (exactMs > minScheduleMs) {
            const alertId = `${dateKey}__${task.id}__${slot.id}__${slot.time}`;
            candidates.push({
              atMs: exactMs,
              schema: {
                id: hashToPositiveInt32(alertId),
                title: labels.exactTitle(task.title),
                body,
                channelId: 'cadence_reminders',
                actionTypeId: 'REMINDER_ACTIONS',
                smallIcon: 'ic_stat_cadence',
                iconColor: '#3730a3',
                schedule: {
                  at: exactDate,
                  allowWhileIdle: true,
                },
                extra: {
                  alertId,
                  taskId: task.id,
                  slotId: slot.id,
                  slotTime: slot.time,
                  slotLabel: slot.label,
                  taskTitle: task.title,
                  dateStr: dateKey,
                  kind: 'exact',
                },
              },
            });
          }

          if (taskAdvance > 0) {
            const advMs = exactMs - taskAdvance * 60_000;
            if (advMs > minScheduleMs) {
              const alertId = `${dateKey}__${task.id}__${slot.id}__adv_${taskAdvance}__${slot.time}`;
              candidates.push({
                atMs: advMs,
                schema: {
                  id: hashToPositiveInt32(alertId),
                  title: labels.advanceTitle(taskAdvance, task.title),
                  body,
                  channelId: 'cadence_reminders',
                  actionTypeId: 'REMINDER_ACTIONS',
                  smallIcon: 'ic_stat_cadence',
                  iconColor: '#3730a3',
                  schedule: {
                    at: new Date(advMs),
                    allowWhileIdle: true,
                  },
                  extra: {
                    alertId,
                    taskId: task.id,
                    slotId: slot.id,
                    slotTime: slot.time,
                    slotLabel: slot.label,
                    taskTitle: task.title,
                    dateStr: dateKey,
                    kind: 'advance',
                    minutesBefore: String(taskAdvance),
                  },
                },
              });
            }
          }
        }

        for (const sub of task.subtasks ?? []) {
          if (!sub.reminderEnabled || !sub.reminderTime) continue;
          if (getSubtaskStatus(task, dateKey, sub.id) !== 'pending') continue;

          const [hhStr, mmStr] = sub.reminderTime.split(':');
          const hh = Number(hhStr);
          const mm = Number(mmStr);
          if (Number.isNaN(hh) || Number.isNaN(mm)) continue;

          const exactDate = new Date(year, month, day, hh, mm, 0, 0);
          const exactMs = exactDate.getTime();
          const body = `${formatTime12h(sub.reminderTime)} · ${sub.title}`;
          const fallbackSlotId = task.slots[0]?.id ?? 'subtask';

          if (exactMs > minScheduleMs) {
            const alertId = `${dateKey}__${task.id}__sub_${sub.id}__${sub.reminderTime}`;
            candidates.push({
              atMs: exactMs,
              schema: {
                id: hashToPositiveInt32(alertId),
                title: labels.exactTitle(task.title),
                body,
                channelId: 'cadence_reminders',
                actionTypeId: 'REMINDER_ACTIONS',
                smallIcon: 'ic_stat_cadence',
                iconColor: '#3730a3',
                schedule: {
                  at: exactDate,
                  allowWhileIdle: true,
                },
                extra: {
                  alertId,
                  taskId: task.id,
                  slotId: fallbackSlotId,
                  slotTime: sub.reminderTime,
                  slotLabel: sub.title,
                  subtaskId: sub.id,
                  subtaskTitle: sub.title,
                  taskTitle: task.title,
                  dateStr: dateKey,
                  kind: 'exact',
                },
              },
            });
          }

          if (taskAdvance > 0) {
            const advMs = exactMs - taskAdvance * 60_000;
            if (advMs > minScheduleMs) {
              const alertId = `${dateKey}__${task.id}__sub_${sub.id}__adv_${taskAdvance}__${sub.reminderTime}`;
              candidates.push({
                atMs: advMs,
                schema: {
                  id: hashToPositiveInt32(alertId),
                  title: labels.advanceTitle(taskAdvance, task.title),
                  body,
                  channelId: 'cadence_reminders',
                  actionTypeId: 'REMINDER_ACTIONS',
                  smallIcon: 'ic_stat_cadence',
                  iconColor: '#3730a3',
                  schedule: {
                    at: new Date(advMs),
                    allowWhileIdle: true,
                  },
                  extra: {
                    alertId,
                    taskId: task.id,
                    slotId: fallbackSlotId,
                    slotTime: sub.reminderTime,
                    slotLabel: sub.title,
                    subtaskId: sub.id,
                    subtaskTitle: sub.title,
                    taskTitle: task.title,
                    dateStr: dateKey,
                    kind: 'advance',
                    minutesBefore: String(taskAdvance),
                  },
                },
              });
            }
          }
        }
      }
    }

    candidates.sort((a, b) => a.atMs - b.atMs);
    const batch = candidates.slice(0, 60).map((c) => c.schema);
    if (batch.length > 0) {
      await LocalNotifications.schedule({ notifications: batch });
    }
    return batch.length;
  } catch {
    return 0;
  }
}

export async function clearAllNativePendingNotifications(): Promise<void> {
  if (!isNativeCapacitorPlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }
  } catch {
    // Ignore
  }
}

export function subscribeToNativeNotificationEvents(callbacks: {
  onAction: (actionId: string, extra: Record<string, string | undefined>) => void;
  onForegroundReceive?: (extra: Record<string, string | undefined>) => void;
}): () => void {
  if (!isNativeCapacitorPlatform()) {
    return () => {};
  }

  let disposed = false;
  const handles: PluginListenerHandle[] = [];

  void LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (event) => {
      if (disposed) return;
      const extra = (event.notification?.extra ?? {}) as Record<
        string,
        string | undefined
      >;
      callbacks.onAction(event.actionId || 'tap', extra);
    }
  ).then((h) => {
    if (disposed) {
      void h.remove();
    } else {
      handles.push(h);
    }
  });

  if (callbacks.onForegroundReceive) {
    const onReceive = callbacks.onForegroundReceive;
    void LocalNotifications.addListener(
      'localNotificationReceived',
      (notification) => {
        if (disposed) return;
        const extra = (notification.extra ?? {}) as Record<
          string,
          string | undefined
        >;
        onReceive(extra);
      }
    ).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handles.push(h);
      }
    });
  }

  return () => {
    disposed = true;
    handles.forEach((h) => {
      void h.remove();
    });
  };
}
