import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';
import { MediaAttachment, TaskItem } from '../types/planner';
import {
  addDays,
  collectNotificationMedia,
  formatDateKey,
  formatTime12h,
  getSlotStatus,
  getSubtaskStatus,
  isTaskScheduledForDate,
} from './scheduler';

export interface NativePermissionsStatus {
  notificationsGranted: boolean;
  overlayGranted: boolean;
  exactAlarmGranted: boolean;
}

export interface NativeOutcomeMediaEntry {
  url: string;
  kind: 'video' | 'audio' | 'youtube' | 'link';
  title: string;
}

export interface NativeScheduledAlarmPayload {
  alertId: string;
  taskId: string;
  slotId: string;
  subtaskId: string;
  dateStr: string;
  title: string;
  body: string;
  triggerAtMillis: number;
  successMedia?: NativeOutcomeMediaEntry;
  failMedia?: NativeOutcomeMediaEntry;
}

export interface NativeOutcomeActionEvent {
  taskId: string;
  slotId: string;
  subtaskId: string;
  dateStr: string;
  outcome: 'completed' | 'failed';
  alertId: string;
}

interface HabitNativePluginInterface {
  checkPermissionsStatus(): Promise<NativePermissionsStatus>;
  requestNotificationPermission(): Promise<NativePermissionsStatus>;
  requestOverlayPermission(): Promise<NativePermissionsStatus>;
  pickCustomAlarmSound(): Promise<{ cancelled?: boolean; uri?: string; name?: string }>;
  getCustomAlarmSound(): Promise<{ uri?: string | null; name?: string | null }>;
  clearCustomAlarmSound(): Promise<void>;
  pickOutcomeMedia(): Promise<{
    cancelled?: boolean;
    uri?: string;
    name?: string;
    mimeType?: string;
  }>;
  syncHabitReminders(options: {
    labels: {
      successLabel: string;
      failLabel: string;
      dismissLabel: string;
      channelName: string;
      channelDesc: string;
    };
    mediaMap: Record<
      string,
      { success?: NativeOutcomeMediaEntry; fail?: NativeOutcomeMediaEntry }
    >;
    alarms: NativeScheduledAlarmPayload[];
  }): Promise<{ scheduledCount: number }>;
  triggerImmediateTestAlarm(options: {
    alertId: string;
    taskId: string;
    slotId: string;
    subtaskId: string;
    dateStr: string;
    title: string;
    body: string;
    successMediaUrl?: string;
    successMediaKind?: string;
    successMediaTitle?: string;
    failMediaUrl?: string;
    failMediaKind?: string;
    failMediaTitle?: string;
  }): Promise<void>;
  stopAlarmSound(): Promise<void>;
  isSilentMode(): Promise<{ silent: boolean }>;
  openFloatingOutcomeOverlay(options: {
    habitTitle: string;
    outcome: 'completed' | 'failed';
    mediaUrl: string;
    mediaKind: string;
    mediaTitle?: string;
    respectSilent?: boolean;
  }): Promise<{ opened: boolean; reason?: string }>;
  consumePendingOutcomes(): Promise<{ outcomes: NativeOutcomeActionEvent[] }>;
  addListener(
    eventName: 'habitOutcomeAction',
    listenerFunc: (event: NativeOutcomeActionEvent) => void
  ): Promise<PluginListenerHandle>;
}

const HabitNative = registerPlugin<HabitNativePluginInterface>('HabitNative');

export function isNativeAndroidBridgeAvailable(): boolean {
  try {
    return (
      Capacitor.isNativePlatform() &&
      Capacitor.getPlatform() === 'android' &&
      Capacitor.isPluginAvailable('HabitNative')
    );
  } catch {
    return false;
  }
}

export function attachmentToNativeMediaEntry(
  att: MediaAttachment | undefined
): NativeOutcomeMediaEntry | undefined {
  if (!att) return undefined;
  const rawUrl =
    att.kind === 'link' ? att.externalUrl || att.dataUrl : att.dataUrl;
  if (!rawUrl || rawUrl.startsWith('idb://')) return undefined;

  const isYouTube = /(?:youtube\.com|youtu\.be)/i.test(rawUrl);
  const isDirectAudio =
    att.type.startsWith('audio/') ||
    /\.(mp3|wav|ogg|m4a|aac|flac)(?:$|[?#])/i.test(rawUrl);
  const isDirectVideo =
    /\.(mp4|webm|mov|m4v)(?:$|[?#])/i.test(rawUrl);
  const isExternalLink =
    att.kind === 'link' ||
    Boolean(att.externalUrl) ||
    att.type === 'text/uri-list' ||
    att.type.startsWith('link/') ||
    (/^https?:\/\//i.test(rawUrl) && !isDirectAudio && !isDirectVideo);

  const kind: NativeOutcomeMediaEntry['kind'] = isYouTube
    ? 'youtube'
    : isDirectAudio
    ? 'audio'
    : isExternalLink
    ? 'link'
    : 'video';

  return {
    url: rawUrl,
    kind,
    title: att.name,
  };
}

export async function checkNativePermissionsStatus(): Promise<NativePermissionsStatus | null> {
  if (!isNativeAndroidBridgeAvailable()) return null;
  try {
    return await HabitNative.checkPermissionsStatus();
  } catch {
    return null;
  }
}

export async function requestNativeNotificationPermission(): Promise<NativePermissionsStatus | null> {
  if (!isNativeAndroidBridgeAvailable()) return null;
  try {
    return await HabitNative.requestNotificationPermission();
  } catch {
    return null;
  }
}

export async function requestNativeOverlayPermission(): Promise<NativePermissionsStatus | null> {
  if (!isNativeAndroidBridgeAvailable()) return null;
  try {
    return await HabitNative.requestOverlayPermission();
  } catch {
    return null;
  }
}

export async function pickCustomAlarmSoundNative(): Promise<{
  cancelled: boolean;
  uri?: string;
  name?: string;
}> {
  if (!isNativeAndroidBridgeAvailable()) {
    return { cancelled: true };
  }
  try {
    const res = await HabitNative.pickCustomAlarmSound();
    return {
      cancelled: Boolean(res.cancelled || !res.uri),
      uri: res.uri,
      name: res.name,
    };
  } catch {
    return { cancelled: true };
  }
}

export async function getCustomAlarmSoundNative(): Promise<{
  uri?: string | null;
  name?: string | null;
}> {
  if (!isNativeAndroidBridgeAvailable()) return {};
  try {
    return await HabitNative.getCustomAlarmSound();
  } catch {
    return {};
  }
}

export async function clearCustomAlarmSoundNative(): Promise<void> {
  if (!isNativeAndroidBridgeAvailable()) return;
  try {
    await HabitNative.clearCustomAlarmSound();
  } catch {
    // Ignore
  }
}

export async function pickOutcomeMediaNative(): Promise<{
  cancelled: boolean;
  uri?: string;
  name?: string;
  mimeType?: string;
}> {
  if (!isNativeAndroidBridgeAvailable()) {
    return { cancelled: true };
  }
  try {
    const res = await HabitNative.pickOutcomeMedia();
    return {
      cancelled: Boolean(res.cancelled || !res.uri),
      uri: res.uri,
      name: res.name,
      mimeType: res.mimeType,
    };
  } catch {
    return { cancelled: true };
  }
}

export async function syncNativeHabitAlarms(
  tasks: TaskItem[],
  globalAdvanceMinutes: number,
  labels: {
    successLabel: string;
    failLabel: string;
    dismissLabel: string;
    channelName: string;
    channelDesc: string;
    advanceTitle: (minutes: number, taskTitle: string) => string;
    exactTitle: (taskTitle: string) => string;
  }
): Promise<number> {
  if (!isNativeAndroidBridgeAvailable()) return 0;

  try {
    const todayKey = formatDateKey(new Date());
    const minTriggerMs = Date.now() + 2000;
    const mediaMap: Record<
      string,
      { success?: NativeOutcomeMediaEntry; fail?: NativeOutcomeMediaEntry }
    > = {};
    const alarms: NativeScheduledAlarmPayload[] = [];

    for (const task of tasks) {
      const genSuccess = attachmentToNativeMediaEntry(
        collectNotificationMedia(task, 'completed', { dateKey: todayKey })[0]
      );
      const genFail = attachmentToNativeMediaEntry(
        collectNotificationMedia(task, 'failed', { dateKey: todayKey })[0]
      );
      if (genSuccess || genFail) {
        mediaMap[`${task.id}::__general__`] = {
          success: genSuccess,
          fail: genFail,
        };
      }

      for (const slot of task.slots) {
        const sWin = attachmentToNativeMediaEntry(
          collectNotificationMedia(task, 'completed', {
            dateKey: todayKey,
            slotId: slot.id,
          })[0]
        );
        const sFail = attachmentToNativeMediaEntry(
          collectNotificationMedia(task, 'failed', {
            dateKey: todayKey,
            slotId: slot.id,
          })[0]
        );
        if (sWin || sFail) {
          mediaMap[`${task.id}::slot::${slot.id}`] = {
            success: sWin,
            fail: sFail,
          };
        }
      }

      for (const sub of task.subtasks ?? []) {
        const subWin = attachmentToNativeMediaEntry(
          collectNotificationMedia(task, 'completed', {
            dateKey: todayKey,
            subtaskId: sub.id,
          })[0]
        );
        const subFail = attachmentToNativeMediaEntry(
          collectNotificationMedia(task, 'failed', {
            dateKey: todayKey,
            subtaskId: sub.id,
          })[0]
        );
        if (subWin || subFail) {
          mediaMap[`${task.id}::sub::${sub.id}`] = {
            success: subWin,
            fail: subFail,
          };
        }
      }
    }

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

          const exactMs = new Date(year, month, day, hh, mm, 0, 0).getTime();
          const body = `${formatTime12h(slot.time)}${
            slot.label ? ` · ${slot.label}` : ''
          }`;
          const successMedia = attachmentToNativeMediaEntry(
            collectNotificationMedia(task, 'completed', {
              dateKey,
              slotId: slot.id,
            })[0]
          );
          const failMedia = attachmentToNativeMediaEntry(
            collectNotificationMedia(task, 'failed', {
              dateKey,
              slotId: slot.id,
            })[0]
          );

          if (exactMs > minTriggerMs) {
            alarms.push({
              alertId: `${dateKey}__${task.id}__${slot.id}__${slot.time}`,
              taskId: task.id,
              slotId: slot.id,
              subtaskId: '',
              dateStr: dateKey,
              title: labels.exactTitle(task.title),
              body,
              triggerAtMillis: exactMs,
              successMedia,
              failMedia,
            });
          }

          if (taskAdvance > 0) {
            const advMs = exactMs - taskAdvance * 60_000;
            if (advMs > minTriggerMs) {
              alarms.push({
                alertId: `${dateKey}__${task.id}__${slot.id}__adv_${taskAdvance}__${slot.time}`,
                taskId: task.id,
                slotId: slot.id,
                subtaskId: '',
                dateStr: dateKey,
                title: labels.advanceTitle(taskAdvance, task.title),
                body,
                triggerAtMillis: advMs,
                successMedia,
                failMedia,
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

          const exactMs = new Date(year, month, day, hh, mm, 0, 0).getTime();
          const body = `${formatTime12h(sub.reminderTime)} · ${sub.title}`;
          const fallbackSlotId = task.slots[0]?.id ?? '';
          const successMedia = attachmentToNativeMediaEntry(
            collectNotificationMedia(task, 'completed', {
              dateKey,
              subtaskId: sub.id,
            })[0]
          );
          const failMedia = attachmentToNativeMediaEntry(
            collectNotificationMedia(task, 'failed', {
              dateKey,
              subtaskId: sub.id,
            })[0]
          );

          if (exactMs > minTriggerMs) {
            alarms.push({
              alertId: `${dateKey}__${task.id}__sub_${sub.id}__${sub.reminderTime}`,
              taskId: task.id,
              slotId: fallbackSlotId,
              subtaskId: sub.id,
              dateStr: dateKey,
              title: labels.exactTitle(task.title),
              body,
              triggerAtMillis: exactMs,
              successMedia,
              failMedia,
            });
          }
        }
      }
    }

    alarms.sort((a, b) => a.triggerAtMillis - b.triggerAtMillis);
    const res = await HabitNative.syncHabitReminders({
      labels: {
        successLabel: labels.successLabel,
        failLabel: labels.failLabel,
        dismissLabel: labels.dismissLabel,
        channelName: labels.channelName,
        channelDesc: labels.channelDesc,
      },
      mediaMap,
      alarms: alarms.slice(0, 60),
    });
    return res.scheduledCount;
  } catch {
    return 0;
  }
}

export async function triggerNativeTestAlarm(options: {
  alertId: string;
  taskId: string;
  slotId: string;
  subtaskId?: string;
  dateStr: string;
  title: string;
  body: string;
  successMedia?: NativeOutcomeMediaEntry;
  failMedia?: NativeOutcomeMediaEntry;
}): Promise<boolean> {
  if (!isNativeAndroidBridgeAvailable()) return false;
  try {
    await HabitNative.triggerImmediateTestAlarm({
      alertId: options.alertId,
      taskId: options.taskId,
      slotId: options.slotId,
      subtaskId: options.subtaskId ?? '',
      dateStr: options.dateStr,
      title: options.title,
      body: options.body,
      successMediaUrl: options.successMedia?.url,
      successMediaKind: options.successMedia?.kind,
      successMediaTitle: options.successMedia?.title,
      failMediaUrl: options.failMedia?.url,
      failMediaKind: options.failMedia?.kind,
      failMediaTitle: options.failMedia?.title,
    });
    return true;
  } catch {
    return false;
  }
}

export async function stopNativeAlarmSound(): Promise<void> {
  if (!isNativeAndroidBridgeAvailable()) return;
  try {
    await HabitNative.stopAlarmSound();
  } catch {
    // Ignore
  }
}

export async function isNativeSilentMode(): Promise<boolean> {
  if (!isNativeAndroidBridgeAvailable()) return false;
  try {
    const res = await HabitNative.isSilentMode();
    return Boolean(res.silent);
  } catch {
    return false;
  }
}

export async function openNativeFloatingOverlay(options: {
  habitTitle: string;
  outcome: 'completed' | 'failed';
  mediaUrl: string;
  mediaKind: string;
  mediaTitle?: string;
  respectSilent?: boolean;
}): Promise<{ opened: boolean; reason?: string }> {
  if (!isNativeAndroidBridgeAvailable()) {
    return { opened: false, reason: 'unavailable' };
  }
  try {
    const res = await HabitNative.openFloatingOutcomeOverlay(options);
    return { opened: Boolean(res.opened), reason: res.reason };
  } catch {
    return { opened: false, reason: 'error' };
  }
}

export async function consumePendingNativeOutcomes(): Promise<
  NativeOutcomeActionEvent[]
> {
  if (!isNativeAndroidBridgeAvailable()) return [];
  try {
    const res = await HabitNative.consumePendingOutcomes();
    return Array.isArray(res.outcomes) ? res.outcomes : [];
  } catch {
    return [];
  }
}

export function subscribeNativeOutcomeActions(
  listener: (event: NativeOutcomeActionEvent) => void
): () => void {
  if (!isNativeAndroidBridgeAvailable()) return () => {};
  let disposed = false;
  let handle: PluginListenerHandle | null = null;
  void HabitNative.addListener('habitOutcomeAction', (event) => {
    if (!disposed) listener(event);
  }).then((h) => {
    if (disposed) {
      void h.remove();
    } else {
      handle = h;
    }
  });
  return () => {
    disposed = true;
    if (handle) void handle.remove();
  };
}
