import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar as CalendarIcon,
  CheckCircle2,
  Layers,
  Moon,
  Palette,
  Plus,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ActiveView,
  AppLanguage,
  AppPreferences,
  ReminderAlert,
  TaskItem,
  TaskOutcomeStatus,
} from './types/planner';
import {
  collectNotificationMedia,
  findDueReminders,
  formatDateKey,
  formatDisplayDate,
  formatTime12h,
  gatherSlotAndTaskMedia,
  getSlotStatus,
  getUpcomingRemindersForDate,
  setSlotOutcome,
  setSubtaskOutcome,
  setWholeTaskOutcome,
  toggleSlotCompletion,
  toggleWholeTaskCompletion,
} from './utils/scheduler';
import {
  hydrateStoredTasks,
  loadPreferences,
  loadTasks,
  loadTriggeredReminderIds,
  savePreferences,
  saveTasks,
  saveTriggeredReminderIds,
} from './utils/storage';
import {
  playCompletionChime,
  playFailureTone,
  playReminderTone,
  playSubtleClick,
} from './utils/sound';
import { createSeedTasks } from './data/seedData';
import { getTranslations, LANGUAGE_OPTIONS } from './i18n/translations';
import {
  clearAllNativePendingNotifications,
  dispatchSystemNotification,
  getSystemNotificationState,
  initNativeNotifications,
  isNativeCapacitorPlatform,
  refreshSystemNotificationState,
  registerNotificationServiceWorker,
  requestSystemNotificationPermission,
  subscribeToNativeNotificationEvents,
  syncNativeScheduledNotifications,
  SystemNotificationState,
} from './utils/notifications';
import { TodayView } from './components/TodayView';
import { CalendarView } from './components/CalendarView';
import { RoutinesView } from './components/RoutinesView';
import { TaskInspector } from './components/TaskInspector';
import { TaskFormModal } from './components/TaskFormModal';
import { ThemeSettingsModal } from './components/ThemeSettingsModal';
import { ReminderToastStack } from './components/ReminderToastStack';
import { NotificationScreenModal } from './components/NotificationScreenModal';
import {
  OutcomeMediaShowcase,
  OutcomeMediaState,
} from './components/OutcomeMediaPlayer';
import {
  FloatingMediaState,
  FloatingMediaWindow,
} from './components/FloatingMediaWindow';
import {
  isImageMedia,
  isLinkMedia,
  isPlayableMediaUrl,
} from './components/MediaAttachments';
import {
  canPlayLinkInApp,
  getExternalLinkUrl,
  getSocialEmbedInfo,
  openExternalUrlDirectly,
} from './utils/socialLinks';
import { hydrateAttachment } from './utils/mediaStore';
import {
  attachmentToNativeMediaEntry,
  consumePendingNativeOutcomes,
  isNativeAndroidBridgeAvailable,
  NativeOutcomeActionEvent,
  openNativeFloatingOverlay,
  stopNativeAlarmSound,
  subscribeNativeOutcomeActions,
  triggerNativeTestAlarm,
} from './utils/nativeAndroidBridge';

function pickNotificationPreviewImage(
  attachments: TaskItem['attachments'] | undefined
): string | undefined {
  if (!attachments || attachments.length === 0) return undefined;
  const localImg = attachments.find(
    (a) => isImageMedia(a) && a.dataUrl && !a.dataUrl.startsWith('idb://')
  );
  if (localImg?.dataUrl) return localImg.dataUrl;

  for (const att of attachments) {
    if (!isLinkMedia(att)) continue;
    const thumb = getSocialEmbedInfo(getExternalLinkUrl(att)).thumbnailUrl;
    if (thumb) return thumb;
  }
  return undefined;
}

export function App() {
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadTasks());
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    loadPreferences()
  );
  const [activeView, setActiveView] = useState<ActiveView>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    formatDateKey(new Date())
  );
  const [inspectedTaskId, setInspectedTaskId] = useState<string | null>(() => {
    const initial = loadTasks();
    return initial[0]?.id ?? null;
  });
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [presetDate, setPresetDate] = useState<string | undefined>(undefined);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [notificationScreenOpen, setNotificationScreenOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [activeAlerts, setActiveAlerts] = useState<ReminderAlert[]>([]);
  const [inAppOutcomeModal, setInAppOutcomeModal] =
    useState<OutcomeMediaState | null>(null);
  const [notificationOutcomePreview, setNotificationOutcomePreview] =
    useState<OutcomeMediaState | null>(null);
  const [floatingMedia, setFloatingMedia] =
    useState<FloatingMediaState | null>(null);
  const [permState, setPermState] = useState<SystemNotificationState>(() =>
    getSystemNotificationState()
  );
  const [nativeScheduledCount, setNativeScheduledCount] = useState<number>(0);

  const triggeredReminderIds = useRef<Set<string>>(
    loadTriggeredReminderIds(formatDateKey(new Date()))
  );
  const triggeredDateRef = useRef<string>(formatDateKey(new Date()));
  const tasksRef = useRef<TaskItem[]>(tasks);
  tasksRef.current = tasks;

  const t = useMemo(() => getTranslations(preferences.language), [preferences.language]);

  // Hydrate oversized media attachments from IndexedDB & initialize notification channels/permissions on boot
  useEffect(() => {
    let active = true;
    void hydrateStoredTasks(tasksRef.current).then((hydrated) => {
      if (!active) return;
      setTasks(hydrated);
    });
    void registerNotificationServiceWorker();

    void refreshSystemNotificationState().then(async (state) => {
      if (!active) return;
      setPermState(state);
      if (
        isNativeCapacitorPlatform() &&
        preferences.notificationsEnabled &&
        state === 'default'
      ) {
        const next = await requestSystemNotificationPermission();
        if (active) setPermState(next);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Keep native Android notification channels & action buttons localized
  useEffect(() => {
    void initNativeNotifications({
      channelRemindersName: t.notifications.channelRemindersName,
      channelRemindersDesc: t.notifications.channelRemindersDesc,
      channelOutcomesName: t.notifications.channelOutcomesName,
      channelOutcomesDesc: t.notifications.channelOutcomesDesc,
      startLabel: t.notifications.startAction,
      markDone: t.notifications.markDone,
      markFailed: t.notifications.markFailed,
    });
  }, [t.notifications]);

  // Sync 7-day native background alarm schedule whenever tasks, advance settings, or permissions change
  useEffect(() => {
    if (!isNativeCapacitorPlatform()) return;
    let active = true;

    if (
      preferences.notificationsEnabled &&
      (permState === 'granted' || permState === 'native')
    ) {
      void syncNativeScheduledNotifications(
        tasks,
        preferences.advanceReminderMinutes,
        {
          advanceTitle: t.notifications.systemNotificationAdvanceTitle,
          exactTitle: t.notifications.systemNotificationExactTitle,
          successLabel: t.notifications.markDone,
          failLabel: t.notifications.markFailed,
          dismissLabel: t.notifications.dismiss,
          channelName: t.notifications.channelRemindersName,
          channelDesc: t.notifications.channelRemindersDesc,
        }
      ).then((count) => {
        if (active) setNativeScheduledCount(count);
      });
    } else {
      void clearAllNativePendingNotifications().then(() => {
        if (active) setNativeScheduledCount(0);
      });
    }

    return () => {
      active = false;
    };
  }, [
    tasks,
    preferences.notificationsEnabled,
    preferences.advanceReminderMinutes,
    permState,
    t.notifications,
  ]);

  // Sync theme polarity, accent palette & language to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', preferences.polarity === 'dark');
    root.setAttribute('data-accent', preferences.accent);
    root.setAttribute('lang', preferences.language);
    savePreferences(preferences);
  }, [preferences]);

  // Persist tasks to LocalStorage + IndexedDB
  useEffect(() => {
    const result = saveTasks(tasks);
    if (!result.ok && result.error) {
      setStorageWarning(result.error);
    } else if (result.ok && storageWarning) {
      setStorageWarning(null);
    }
  }, [tasks, storageWarning]);

  const clickSound = useCallback(() => {
    playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
  }, [preferences.soundEnabled, preferences.soundVolume]);

  const launchMediaOrDirectLink = useCallback(
    (
      task: TaskItem,
      mode: 'start' | 'completed' | 'failed',
      source: 'app' | 'notification',
      options?: {
        dateKey?: string;
        slotId?: string;
        subtaskId?: string;
        subtitle?: string;
        preferredMediaId?: string;
      }
    ) => {
      const rawMedia = collectNotificationMedia(task, mode, options);
      if (rawMedia.length === 0) return;

      const openWebFloatingOrFallback = (playable: typeof rawMedia) => {
        const primary =
          (options?.preferredMediaId
            ? playable.find((m) => m.id === options.preferredMediaId)
            : undefined) ?? playable[0];

        if (isLinkMedia(primary) && !canPlayLinkInApp(primary)) {
          openExternalUrlDirectly(getExternalLinkUrl(primary));
        }

        const embeddableOrLocal = playable.filter(
          (m) => !isLinkMedia(m) || canPlayLinkInApp(m)
        );
        if (embeddableOrLocal.length === 0 && playable.length === 1) {
          return;
        }

        setFloatingMedia({
          mode,
          taskId: task.id,
          slotId: options?.slotId,
          subtaskId: options?.subtaskId,
          dateStr: options?.dateKey,
          taskTitle: task.title,
          subtitle: options?.subtitle,
          media: playable,
          initialMediaId: options?.preferredMediaId,
          initialExpanded: source === 'notification',
        });
      };

      const openWithMedia = (resolvedMedia: typeof rawMedia) => {
        const playable = resolvedMedia.filter(isPlayableMediaUrl);
        if (playable.length === 0) return;

        const primary =
          (options?.preferredMediaId
            ? playable.find((m) => m.id === options.preferredMediaId)
            : undefined) ?? playable[0];

        if (source === 'notification') {
          setNotificationScreenOpen(false);
          setNotificationOutcomePreview(null);
        }

        if (source === 'notification' && isNativeAndroidBridgeAvailable()) {
          void stopNativeAlarmSound();
          const nativeEntry = attachmentToNativeMediaEntry(primary);
          if (nativeEntry) {
            void openNativeFloatingOverlay({
              habitTitle: task.title,
              outcome: mode === 'failed' ? 'failed' : 'completed',
              mediaUrl: nativeEntry.url,
              mediaKind: nativeEntry.kind,
              mediaTitle: nativeEntry.title,
              respectSilent: true,
            }).then((res) => {
              if (!res.opened && res.reason !== 'silent_mode_active') {
                openWebFloatingOrFallback(playable);
              }
            });
            return;
          }
        }

        openWebFloatingOrFallback(playable);
      };

      const hasPendingIdb = rawMedia.some((att) =>
        att.dataUrl?.startsWith('idb://')
      );
      if (hasPendingIdb) {
        const readyNow = rawMedia.filter(isPlayableMediaUrl);
        if (readyNow.length > 0) {
          openWithMedia(readyNow);
        }
        void Promise.all(rawMedia.map(hydrateAttachment)).then((hydrated) => {
          const hydratedPlayable = hydrated.filter(isPlayableMediaUrl);
          if (hydratedPlayable.length === 0) return;
          if (readyNow.length === 0) {
            openWithMedia(hydratedPlayable);
            return;
          }
          setFloatingMedia((prev) =>
            prev && prev.taskId === task.id && prev.mode === mode
              ? { ...prev, media: hydratedPlayable }
              : prev
          );
        });
        return;
      }

      openWithMedia(rawMedia);
    },
    []
  );

  const triggerOutcomeFeedback = useCallback(
    (
      task: TaskItem,
      outcome: 'completed' | 'failed',
      source: 'app' | 'notification',
      options?: {
        dateKey?: string;
        slotId?: string;
        subtaskId?: string;
        subtitle?: string;
        preferredMediaId?: string;
      }
    ) => {
      if (outcome === 'completed') {
        playCompletionChime(preferences.soundEnabled, preferences.soundVolume);
      } else {
        playFailureTone(preferences.soundEnabled, preferences.soundVolume);
      }

      const media = collectNotificationMedia(task, outcome, options);
      if (media.length > 0) {
        launchMediaOrDirectLink(task, outcome, source, options);
      }

      if (outcome === 'completed' && preferences.notificationsEnabled) {
        const previewImage = pickNotificationPreviewImage(media);
        void dispatchSystemNotification({
          title: t.notifications.systemNotificationSuccessTitle(task.title),
          body: options?.subtitle || t.media.outcomeSuccessTitle,
          image: previewImage,
          channelId: 'cadence_outcomes',
          tag: `outcome-${task.id}`,
        });
      }
    },
    [
      launchMediaOrDirectLink,
      preferences.soundEnabled,
      preferences.soundVolume,
      preferences.notificationsEnabled,
      t.notifications,
      t.media.outcomeSuccessTitle,
    ]
  );

  // Real-time reminder scheduler (checks every 10 seconds for advance + exact alerts)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const todayKey = formatDateKey(now);
      if (triggeredDateRef.current !== todayKey) {
        triggeredDateRef.current = todayKey;
        triggeredReminderIds.current = new Set();
      }

      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;

      const due = findDueReminders(
        tasksRef.current,
        todayKey,
        currentHHMM,
        triggeredReminderIds.current,
        { globalAdvanceMinutes: preferences.advanceReminderMinutes }
      );

      if (due.length > 0) {
        due.forEach((alert) => triggeredReminderIds.current.add(alert.id));
        saveTriggeredReminderIds(todayKey, triggeredReminderIds.current);
        setActiveAlerts((prev) => [...prev, ...due]);
        playReminderTone(preferences.soundEnabled, preferences.soundVolume);

        if (preferences.notificationsEnabled) {
          due.forEach((alert) => {
            const matchedTask = tasksRef.current.find(
              (item) => item.id === alert.taskId
            );
            const alertMediaPool = matchedTask
              ? gatherSlotAndTaskMedia(matchedTask, {
                  dateKey: alert.dateStr,
                  slotId: alert.slotId,
                  subtaskId: alert.subtaskId,
                })
              : [];
            const previewImage = pickNotificationPreviewImage(alertMediaPool);
            const title =
              alert.kind === 'advance' && alert.minutesBefore
                ? t.notifications.systemNotificationAdvanceTitle(
                    alert.minutesBefore,
                    alert.taskTitle
                  )
                : t.notifications.systemNotificationExactTitle(alert.taskTitle);

            const body = `${formatTime12h(alert.slotTime)}${
              alert.subtaskTitle
                ? ` · ${alert.subtaskTitle}`
                : alert.slotLabel
                ? ` · ${alert.slotLabel}`
                : ''
            }`;

            void dispatchSystemNotification({
              title,
              body,
              tag: alert.id,
              image: previewImage,
              requireInteraction: alert.kind === 'exact',
              data: {
                alertId: alert.id,
                taskId: alert.taskId,
                slotId: alert.slotId,
                subtaskId: alert.subtaskId,
                dateStr: alert.dateStr,
              },
              actions: [
                { action: 'start', title: t.notifications.startAction },
                { action: 'complete', title: t.notifications.markDone },
                { action: 'fail', title: t.notifications.markFailed },
              ],
            });
          });
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 10000);
    return () => window.clearInterval(timer);
  }, [
    tasks,
    preferences.soundEnabled,
    preferences.soundVolume,
    preferences.notificationsEnabled,
    preferences.advanceReminderMinutes,
    t.notifications,
  ]);

  const handleSetSlotOutcome = useCallback(
    (
      taskId: string,
      dateKey: string,
      slotId: string,
      status: TaskOutcomeStatus,
      source: 'app' | 'notification' = 'app',
      preferredMediaId?: string
    ) => {
      const targetTask = tasksRef.current.find((item) => item.id === taskId);
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId
            ? setSlotOutcome(task, dateKey, slotId, status)
            : task
        )
      );
      if (targetTask && (status === 'completed' || status === 'failed')) {
        const slot = targetTask.slots.find((s) => s.id === slotId);
        triggerOutcomeFeedback(targetTask, status, source, {
          dateKey,
          slotId,
          preferredMediaId,
          subtitle: slot
            ? `${formatTime12h(slot.time)}${slot.label ? ` · ${slot.label}` : ''}`
            : undefined,
        });
      } else {
        clickSound();
      }
    },
    [clickSound, triggerOutcomeFeedback]
  );

  const handleToggleSlot = useCallback(
    (taskId: string, dateKey: string, slotId: string) => {
      const targetTask = tasksRef.current.find((item) => item.id === taskId);
      const currentStatus = targetTask
        ? getSlotStatus(targetTask.logs[dateKey]?.slots[slotId])
        : 'pending';
      const nextCompleted = currentStatus !== 'completed';

      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? toggleSlotCompletion(task, dateKey, slotId) : task
        )
      );

      if (targetTask && nextCompleted) {
        const slot = targetTask.slots.find((s) => s.id === slotId);
        triggerOutcomeFeedback(targetTask, 'completed', 'app', {
          dateKey,
          slotId,
          subtitle: slot
            ? `${formatTime12h(slot.time)}${slot.label ? ` · ${slot.label}` : ''}`
            : undefined,
        });
      } else {
        clickSound();
      }
    },
    [clickSound, triggerOutcomeFeedback]
  );

  const handleSetWholeTaskOutcome = useCallback(
    (
      taskId: string,
      dateKey: string,
      status: TaskOutcomeStatus,
      source: 'app' | 'notification' = 'app'
    ) => {
      const targetTask = tasksRef.current.find((item) => item.id === taskId);
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId
            ? setWholeTaskOutcome(task, dateKey, status)
            : task
        )
      );
      if (targetTask && (status === 'completed' || status === 'failed')) {
        triggerOutcomeFeedback(targetTask, status, source, { dateKey });
      } else {
        clickSound();
      }
    },
    [clickSound, triggerOutcomeFeedback]
  );

  const handleToggleWholeTask = useCallback(
    (taskId: string, dateKey: string) => {
      const targetTask = tasksRef.current.find((item) => item.id === taskId);
      let becameDone = false;
      setTasks((prev) =>
        prev.map((task) => {
          if (task.id !== taskId) return task;
          const next = toggleWholeTaskCompletion(task, dateKey);
          becameDone = next.slots.every(
            (s) => next.logs[dateKey]?.slots[s.id]?.completed
          );
          return next;
        })
      );

      if (targetTask && becameDone) {
        triggerOutcomeFeedback(targetTask, 'completed', 'app', { dateKey });
      } else {
        clickSound();
      }
    },
    [clickSound, triggerOutcomeFeedback]
  );

  const handleSetSubtaskOutcome = useCallback(
    (
      taskId: string,
      dateKey: string,
      subtaskId: string,
      status: TaskOutcomeStatus,
      source: 'app' | 'notification' = 'app',
      preferredMediaId?: string
    ) => {
      const targetTask = tasksRef.current.find((item) => item.id === taskId);
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId
            ? setSubtaskOutcome(task, dateKey, subtaskId, status)
            : task
        )
      );
      if (targetTask && (status === 'completed' || status === 'failed')) {
        const sub = targetTask.subtasks?.find((s) => s.id === subtaskId);
        triggerOutcomeFeedback(targetTask, status, source, {
          dateKey,
          subtaskId,
          preferredMediaId,
          subtitle: sub?.title,
        });
      } else {
        clickSound();
      }
    },
    [clickSound, triggerOutcomeFeedback]
  );

  const handleOpenFloatingPlayer = useCallback(
    (
      task: TaskItem,
      options?: {
        dateKey?: string;
        slotId?: string;
        subtaskId?: string;
        preferredMediaId?: string;
      }
    ) => {
      clickSound();
      const slot = options?.slotId
        ? task.slots.find((s) => s.id === options.slotId)
        : undefined;
      const sub = options?.subtaskId
        ? task.subtasks?.find((s) => s.id === options.subtaskId)
        : undefined;
      const subtitle = sub?.title
        ? sub.title
        : slot
        ? `${formatTime12h(slot.time)}${slot.label ? ` · ${slot.label}` : ''}`
        : undefined;
      launchMediaOrDirectLink(task, 'start', 'app', {
        dateKey: options?.dateKey ?? selectedDateKey,
        slotId: options?.slotId,
        subtaskId: options?.subtaskId,
        preferredMediaId: options?.preferredMediaId,
        subtitle,
      });
    },
    [clickSound, launchMediaOrDirectLink, selectedDateKey]
  );

  const handleStartFromAlert = useCallback(
    (alert: ReminderAlert, preferredMediaId?: string) => {
      clickSound();
      const matchedTask =
        alert.taskId !== 'preview'
          ? tasksRef.current.find((item) => item.id === alert.taskId)
          : tasksRef.current.find(
              (item) =>
                collectNotificationMedia(item, 'start', {
                  dateKey: alert.dateStr,
                  preferredMediaId,
                }).length > 0
            ) ?? tasksRef.current[0];

      if (matchedTask) {
        setInspectedTaskId(matchedTask.id);
        launchMediaOrDirectLink(matchedTask, 'start', 'notification', {
          dateKey: alert.dateStr,
          slotId: alert.slotId,
          subtaskId: alert.subtaskId,
          preferredMediaId,
          subtitle: `${formatTime12h(alert.slotTime)}${
            alert.subtaskTitle
              ? ` · ${alert.subtaskTitle}`
              : alert.slotLabel
              ? ` · ${alert.slotLabel}`
              : ''
          }`,
        });
      }
      setActiveAlerts((prev) => prev.filter((a) => a.id !== alert.id));
    },
    [clickSound, launchMediaOrDirectLink]
  );

  const handleCompleteFromAlert = useCallback(
    (alert: ReminderAlert, preferredMediaId?: string) => {
      if (alert.taskId !== 'preview') {
        if (alert.subtaskId) {
          handleSetSubtaskOutcome(
            alert.taskId,
            alert.dateStr,
            alert.subtaskId,
            'completed',
            'notification',
            preferredMediaId
          );
        } else if (alert.slotId) {
          handleSetSlotOutcome(
            alert.taskId,
            alert.dateStr,
            alert.slotId,
            'completed',
            'notification',
            preferredMediaId
          );
        } else {
          handleSetWholeTaskOutcome(
            alert.taskId,
            alert.dateStr,
            'completed',
            'notification'
          );
        }
      } else {
        playCompletionChime(preferences.soundEnabled, preferences.soundVolume);
        const sample =
          tasksRef.current.find((item) =>
            collectNotificationMedia(item, 'completed', {
              dateKey: alert.dateStr,
              preferredMediaId,
            }).some(isPlayableMediaUrl)
          ) ?? tasksRef.current[0];
        if (sample) {
          launchMediaOrDirectLink(sample, 'completed', 'notification', {
            dateKey: alert.dateStr,
            slotId: alert.slotId,
            subtaskId: alert.subtaskId,
            preferredMediaId,
            subtitle: `${formatTime12h(alert.slotTime)}${
              alert.slotLabel ? ` · ${alert.slotLabel}` : ''
            }`,
          });
        }
      }
      setActiveAlerts((prev) => prev.filter((a) => a.id !== alert.id));
    },
    [
      handleSetSlotOutcome,
      handleSetSubtaskOutcome,
      handleSetWholeTaskOutcome,
      launchMediaOrDirectLink,
      preferences.soundEnabled,
      preferences.soundVolume,
    ]
  );

  const handleFailFromAlert = useCallback(
    (alert: ReminderAlert) => {
      if (alert.taskId !== 'preview') {
        if (alert.subtaskId) {
          handleSetSubtaskOutcome(
            alert.taskId,
            alert.dateStr,
            alert.subtaskId,
            'failed',
            'notification'
          );
        } else if (alert.slotId) {
          handleSetSlotOutcome(
            alert.taskId,
            alert.dateStr,
            alert.slotId,
            'failed',
            'notification'
          );
        } else {
          handleSetWholeTaskOutcome(
            alert.taskId,
            alert.dateStr,
            'failed',
            'notification'
          );
        }
      } else {
        playFailureTone(preferences.soundEnabled, preferences.soundVolume);
        const sample =
          tasksRef.current.find((item) =>
            collectNotificationMedia(item, 'failed', {
              dateKey: alert.dateStr,
            }).some(isPlayableMediaUrl)
          ) ?? tasksRef.current[0];
        if (sample) {
          launchMediaOrDirectLink(sample, 'failed', 'notification', {
            dateKey: alert.dateStr,
            slotId: alert.slotId,
            subtaskId: alert.subtaskId,
            subtitle: `${formatTime12h(alert.slotTime)}${
              alert.slotLabel ? ` · ${alert.slotLabel}` : ''
            }`,
          });
        }
      }
      setActiveAlerts((prev) => prev.filter((a) => a.id !== alert.id));
    },
    [
      handleSetSlotOutcome,
      handleSetSubtaskOutcome,
      handleSetWholeTaskOutcome,
      launchMediaOrDirectLink,
      preferences.soundEnabled,
      preferences.soundVolume,
    ]
  );

  // Handle Service Worker & Native Capacitor notification click/action events
  useEffect(() => {
    const processAction = (
      action: string,
      data: {
        alertId?: string;
        taskId?: string;
        slotId?: string;
        subtaskId?: string;
        dateStr?: string;
      }
    ) => {
      const dateStr = data.dateStr || formatDateKey(new Date());
      if (data.alertId) {
        setActiveAlerts((prev) => prev.filter((a) => a.id !== data.alertId));
      }
      if (data.taskId) {
        setInspectedTaskId(data.taskId);
      }
      if (action === 'start' && data.taskId) {
        const matched = tasksRef.current.find((item) => item.id === data.taskId);
        const slot = matched?.slots.find((s) => s.id === data.slotId);
        const sub = matched?.subtasks?.find((s) => s.id === data.subtaskId);
        handleStartFromAlert({
          id: data.alertId || `start-${Date.now()}`,
          taskId: data.taskId,
          taskTitle: matched?.title || '',
          slotId: data.slotId || matched?.slots[0]?.id || '',
          slotTime: sub?.reminderTime || slot?.time || '09:00',
          slotLabel: sub?.title || slot?.label,
          subtaskId: data.subtaskId,
          subtaskTitle: sub?.title,
          dateStr,
          triggeredAt: new Date().toISOString(),
          kind: 'exact',
        });
      } else if (action === 'complete' && data.taskId) {
        if (data.subtaskId) {
          handleSetSubtaskOutcome(
            data.taskId,
            dateStr,
            data.subtaskId,
            'completed',
            'notification'
          );
        } else if (data.slotId) {
          handleSetSlotOutcome(
            data.taskId,
            dateStr,
            data.slotId,
            'completed',
            'notification'
          );
        } else {
          handleSetWholeTaskOutcome(
            data.taskId,
            dateStr,
            'completed',
            'notification'
          );
        }
      } else if (action === 'fail' && data.taskId) {
        if (data.subtaskId) {
          handleSetSubtaskOutcome(
            data.taskId,
            dateStr,
            data.subtaskId,
            'failed',
            'notification'
          );
        } else if (data.slotId) {
          handleSetSlotOutcome(
            data.taskId,
            dateStr,
            data.slotId,
            'failed',
            'notification'
          );
        } else {
          handleSetWholeTaskOutcome(
            data.taskId,
            dateStr,
            'failed',
            'notification'
          );
        }
      } else {
        setNotificationScreenOpen(true);
      }
    };

    const unsubNative = subscribeToNativeNotificationEvents({
      onAction: (actionId, extra) => {
        processAction(actionId, {
          alertId: extra.alertId,
          taskId: extra.taskId,
          slotId: extra.slotId,
          subtaskId: extra.subtaskId,
          dateStr: extra.dateStr,
        });
      },
      onForegroundReceive: (extra) => {
        if (!extra.alertId || !extra.taskId) return;
        const alertId = extra.alertId;
        const mins = extra.minutesBefore ? Number(extra.minutesBefore) : undefined;
        setActiveAlerts((prev) => {
          if (prev.some((a) => a.id === alertId)) return prev;
          return [
            ...prev,
            {
              id: alertId,
              taskId: extra.taskId || '',
              taskTitle: extra.taskTitle || '',
              slotId: extra.slotId || '',
              slotTime: extra.slotTime || '09:00',
              slotLabel: extra.slotLabel,
              subtaskId: extra.subtaskId,
              subtaskTitle: extra.subtaskTitle,
              dateStr: extra.dateStr || formatDateKey(new Date()),
              triggeredAt: new Date().toISOString(),
              kind: extra.kind === 'advance' ? 'advance' : 'exact',
              minutesBefore: mins,
            },
          ];
        });
      },
    });

    const applyNativeOutcomeEvent = (ev: NativeOutcomeActionEvent) => {
      if (!ev.taskId) return;
      const dateStr = ev.dateStr || formatDateKey(new Date());
      if (ev.alertId) {
        setActiveAlerts((prev) => prev.filter((a) => a.id !== ev.alertId));
      }
      setTasks((prev) =>
        prev.map((task) => {
          if (task.id !== ev.taskId) return task;
          if (ev.subtaskId) {
            return setSubtaskOutcome(task, dateStr, ev.subtaskId, ev.outcome);
          }
          if (ev.slotId) {
            return setSlotOutcome(task, dateStr, ev.slotId, ev.outcome);
          }
          return setWholeTaskOutcome(task, dateStr, ev.outcome);
        })
      );
    };

    const syncPendingNative = () => {
      if (!isNativeAndroidBridgeAvailable()) return;
      void consumePendingNativeOutcomes().then((events) => {
        events.forEach(applyNativeOutcomeEvent);
      });
    };

    syncPendingNative();
    const unsubNativeOutcome = subscribeNativeOutcomeActions(applyNativeOutcomeEvent);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncPendingNative();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const onSwMessage = (event: MessageEvent) => {
        const msg = event.data;
        if (msg?.type === 'NOTIFICATION_ACTION') {
          processAction(msg.action || 'open', msg.data || {});
        }
      };
      navigator.serviceWorker.addEventListener('message', onSwMessage);

      const params = new URLSearchParams(window.location.search);
      const notifAction = params.get('notifAction');
      if (notifAction) {
        processAction(notifAction, {
          alertId: params.get('alertId') || undefined,
          taskId: params.get('taskId') || undefined,
          slotId: params.get('slotId') || undefined,
          subtaskId: params.get('subtaskId') || undefined,
          dateStr: params.get('dateStr') || undefined,
        });
        window.history.replaceState({}, '', window.location.pathname);
      }

      return () => {
        unsubNative();
        unsubNativeOutcome();
        document.removeEventListener('visibilitychange', onVisibility);
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      };
    }
    return () => {
      unsubNative();
      unsubNativeOutcome();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    handleSetSlotOutcome,
    handleSetSubtaskOutcome,
    handleSetWholeTaskOutcome,
    handleStartFromAlert,
  ]);

  const inspectedTask = useMemo(
    () => tasks.find((item) => item.id === inspectedTaskId) ?? null,
    [tasks, inspectedTaskId]
  );

  const upcomingTodayReminders = useMemo(() => {
    const todayKey = formatDateKey(new Date());
    return getUpcomingRemindersForDate(
      tasks,
      todayKey,
      preferences.advanceReminderMinutes
    );
  }, [tasks, preferences.advanceReminderMinutes]);

  const handleUpdateTask = (updated: TaskItem) => {
    setTasks((prev) =>
      prev.map((task) => (task.id === updated.id ? updated : task))
    );
  };

  const handleSaveTaskForm = (saved: TaskItem) => {
    playCompletionChime(preferences.soundEnabled, preferences.soundVolume);
    setTasks((prev) => {
      const exists = prev.some((item) => item.id === saved.id);
      if (exists) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [saved, ...prev];
    });
    setInspectedTaskId(saved.id);
    if (saved.frequency === 'specific_date' && saved.specificDate) {
      setSelectedDateKey(saved.specificDate);
    }
  };

  const handleDeleteTask = (taskId: string) => {
    clickSound();
    setTasks((prev) => {
      const remaining = prev.filter((item) => item.id !== taskId);
      if (inspectedTaskId === taskId) {
        setInspectedTaskId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    setMobileInspectorOpen(false);
  };

  const handleOpenNewTask = (datePreset?: string) => {
    clickSound();
    setEditingTask(null);
    setPresetDate(datePreset);
    setFormOpen(true);
  };

  const handleEditTask = (task: TaskItem) => {
    setEditingTask(task);
    setPresetDate(undefined);
    setFormOpen(true);
  };

  const handleInspectTask = (taskId: string) => {
    setInspectedTaskId(taskId);
    if (activeView !== 'today' || window.innerWidth < 1280) {
      setMobileInspectorOpen(true);
    }
  };

  const handleTestReminder = (kind: 'exact' | 'advance' = 'exact') => {
    const sample = tasks[0];
    const slot = sample?.slots[0];
    const mins = preferences.advanceReminderMinutes || 15;
    playReminderTone(preferences.soundEnabled, preferences.soundVolume);
    const previewAlert: ReminderAlert = {
      id: `preview-${kind}-${Date.now()}`,
      taskId: sample?.id ?? 'preview',
      taskTitle: sample?.title ?? 'Sonda',
      slotId: slot?.id ?? 'preview-slot',
      slotTime: slot?.time ?? '09:00',
      slotLabel: slot?.label || t.today.todayLabel,
      dateStr: formatDateKey(new Date()),
      triggeredAt: new Date().toISOString(),
      kind,
      minutesBefore: kind === 'advance' ? mins : undefined,
    };
    setActiveAlerts((prev) => [...prev, previewAlert]);

    if (preferences.notificationsEnabled) {
      const titleText =
        kind === 'advance'
          ? t.notifications.systemNotificationAdvanceTitle(
              mins,
              previewAlert.taskTitle
            )
          : t.notifications.systemNotificationExactTitle(previewAlert.taskTitle);
      const bodyText = `${formatTime12h(previewAlert.slotTime)}${
        previewAlert.slotLabel ? ` · ${previewAlert.slotLabel}` : ''
      }`;

      if (isNativeAndroidBridgeAvailable()) {
        const successMedia = sample
          ? attachmentToNativeMediaEntry(
              collectNotificationMedia(sample, 'completed', {
                dateKey: previewAlert.dateStr,
                slotId: slot?.id,
              })[0]
            )
          : undefined;
        const failMedia = sample
          ? attachmentToNativeMediaEntry(
              collectNotificationMedia(sample, 'failed', {
                dateKey: previewAlert.dateStr,
                slotId: slot?.id,
              })[0]
            )
          : undefined;
        void triggerNativeTestAlarm({
          alertId: previewAlert.id,
          taskId: previewAlert.taskId,
          slotId: previewAlert.slotId,
          dateStr: previewAlert.dateStr,
          title: titleText,
          body: bodyText,
          successMedia,
          failMedia,
        });
        return;
      }

      const samplePool = sample
        ? gatherSlotAndTaskMedia(sample, {
            dateKey: previewAlert.dateStr,
            slotId: slot?.id,
          })
        : [];
      void dispatchSystemNotification({
        title: titleText,
        body: bodyText,
        tag: previewAlert.id,
        image: pickNotificationPreviewImage(samplePool),
        actions: [
          { action: 'start', title: t.notifications.startAction },
          { action: 'complete', title: t.notifications.markDone },
          { action: 'fail', title: t.notifications.markFailed },
        ],
      });
    }
  };

  const handleRequestQuickPermission = async () => {
    clickSound();
    const nextState = await requestSystemNotificationPermission();
    setPermState(nextState);
    if (nextState === 'granted' || nextState === 'native') {
      setPreferences((p) => ({ ...p, notificationsEnabled: true }));
    }
  };

  const handleLanguageChange = (lang: AppLanguage) => {
    clickSound();
    setPreferences((p) => ({ ...p, language: lang }));
  };

  const handleResetDemoData = () => {
    const fresh = createSeedTasks();
    setTasks(fresh);
    setInspectedTaskId(fresh[0]?.id ?? null);
    setSelectedDateKey(formatDateKey(new Date()));
  };

  const navItems: {
    id: ActiveView;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'today', label: t.nav.today, icon: CheckCircle2 },
    { id: 'calendar', label: t.nav.calendar, icon: CalendarIcon },
    { id: 'routines', label: t.nav.routines, icon: Layers },
  ];

  const viewTitle =
    activeView === 'today'
      ? `${t.header.todayPrefix} · ${formatDisplayDate(selectedDateKey, preferences.language)}`
      : activeView === 'calendar'
      ? t.header.calendarTitle
      : t.header.routinesTitle;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:justify-between border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen overflow-y-auto">
        <div className="p-5 space-y-6">
          <div className="px-2 flex items-center justify-between gap-2">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {t.appName}
            </span>

            {/* Quick Language Switcher (EN / TR / KU) */}
            <div
              className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5"
              role="group"
              aria-label={t.sidebar.language}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLanguageChange(opt.id)}
                  aria-pressed={preferences.language === opt.id}
                  title={opt.nativeName}
                  className={`px-1.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    preferences.language === opt.id
                      ? 'bg-white dark:bg-slate-900 text-[var(--accent)] shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.code}
                </button>
              ))}
            </div>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    clickSound();
                    setActiveView(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                clickSound();
                setNotificationScreenOpen(true);
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="flex items-center gap-3 min-w-0">
                <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.header.openNotificationScreen}</span>
              </span>
              {activeAlerts.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-mono-num font-semibold">
                  {activeAlerts.length}
                </span>
              )}
            </button>
          </nav>

          {/* Upcoming Slot & Subtask Reminders */}
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="px-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.sidebar.todaysReminders}
              </span>
              <Bell className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            </div>

            {upcomingTodayReminders.length === 0 ? (
              <p className="px-2 text-xs text-slate-500 dark:text-slate-400">
                {t.sidebar.allRemindersDone}
              </p>
            ) : (
              <ul className="space-y-1">
                {upcomingTodayReminders.slice(0, 5).map((rem) => (
                  <li key={rem.id}>
                    <button
                      type="button"
                      onClick={() => {
                        clickSound();
                        setActiveView('today');
                        setSelectedDateKey(formatDateKey(new Date()));
                        setInspectedTaskId(rem.taskId);
                      }}
                      className="w-full px-2 py-1.5 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
                        {rem.subtaskTitle ? `${rem.title}: ${rem.subtaskTitle}` : rem.title}
                      </span>
                      <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                        {formatTime12h(rem.time)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Sidebar Footer: Quick Polarity, Sound & Settings Drawer Trigger */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                clickSound();
                setPreferences((p) => ({
                  ...p,
                  polarity: p.polarity === 'light' ? 'dark' : 'light',
                }));
              }}
              aria-label={
                preferences.polarity === 'light' ? t.sidebar.dark : t.sidebar.light
              }
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {preferences.polarity === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.sidebar.dark}</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.sidebar.light}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const nextSound = !preferences.soundEnabled;
                setPreferences((p) => ({ ...p, soundEnabled: nextSound }));
                if (nextSound) {
                  playSubtleClick(true, preferences.soundVolume);
                }
              }}
              aria-label={t.settings.soundTitle}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {preferences.soundEnabled ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              clickSound();
              setThemeModalOpen(true);
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800/90 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.nav.themesAndAudio}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              {t.appName}
            </span>
            <span
              className="lg:hidden text-slate-300 dark:text-slate-700"
              aria-hidden="true"
            >
              /
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {viewTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Mobile / Header Language Switcher */}
            <div
              className="lg:hidden inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5"
              role="group"
              aria-label={t.sidebar.language}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLanguageChange(opt.id)}
                  aria-pressed={preferences.language === opt.id}
                  className={`px-1.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    preferences.language === opt.id
                      ? 'bg-white dark:bg-slate-900 text-[var(--accent)] shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {opt.code}
                </button>
              ))}
            </div>

            {permState === 'default' && (
              <button
                type="button"
                onClick={() => void handleRequestQuickPermission()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>{t.header.enableNotifications}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                clickSound();
                setNotificationScreenOpen(true);
              }}
              aria-label={t.header.openNotificationScreen}
              className="relative p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {activeAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-mono-num font-bold flex items-center justify-center">
                  {activeAlerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOpenNewTask()}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.header.newTask}</span>
            </button>
          </div>
        </header>

        {/* Storage Quota Alert if needed */}
        {storageWarning && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <span>{storageWarning}</span>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              aria-label={t.notifications.storageWarningDismiss}
              className="p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto">
          {activeView === 'today' && (
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
              <TodayView
                tasks={tasks}
                selectedDateKey={selectedDateKey}
                language={preferences.language}
                onSelectDateKey={setSelectedDateKey}
                inspectedTaskId={inspectedTaskId}
                onInspectTask={handleInspectTask}
                onToggleSlot={handleToggleSlot}
                onSetSlotOutcome={(id, dk, sid, st) =>
                  handleSetSlotOutcome(id, dk, sid, st, 'app')
                }
                onToggleWholeTask={handleToggleWholeTask}
                onSetWholeTaskOutcome={(id, dk, st) =>
                  handleSetWholeTaskOutcome(id, dk, st, 'app')
                }
                onSetSubtaskOutcome={(id, dk, subId, st) =>
                  handleSetSubtaskOutcome(id, dk, subId, st, 'app')
                }
                onOpenNewTask={handleOpenNewTask}
                onOpenFloatingPlayer={handleOpenFloatingPlayer}
                onUiClick={clickSound}
              />

              {/* Desktop Sticky Inspector */}
              <div className="hidden xl:block sticky top-24">
                <TaskInspector
                  task={inspectedTask}
                  selectedDateKey={selectedDateKey}
                  language={preferences.language}
                  onUpdateTask={handleUpdateTask}
                  onToggleSlot={handleToggleSlot}
                  onSetSlotOutcome={(id, dk, sid, st) =>
                    handleSetSlotOutcome(id, dk, sid, st, 'app')
                  }
                  onSetWholeTaskOutcome={(id, dk, st) =>
                    handleSetWholeTaskOutcome(id, dk, st, 'app')
                  }
                  onSetSubtaskOutcome={(id, dk, subId, st) =>
                    handleSetSubtaskOutcome(id, dk, subId, st, 'app')
                  }
                  onPreviewOutcomeMedia={(task, outcome, slotId) =>
                    triggerOutcomeFeedback(task, outcome, 'app', {
                      dateKey: selectedDateKey,
                      slotId,
                    })
                  }
                  onOpenFloatingMedia={(task, opts) =>
                    handleOpenFloatingPlayer(task, {
                      dateKey: selectedDateKey,
                      slotId: opts?.slotId,
                      subtaskId: opts?.subtaskId,
                      preferredMediaId: opts?.preferredMediaId,
                    })
                  }
                  onEditTask={handleEditTask}
                  onDeleteTask={handleDeleteTask}
                  onUiClick={clickSound}
                />
              </div>
            </div>
          )}

          {activeView === 'calendar' && (
            <CalendarView
              tasks={tasks}
              selectedDateKey={selectedDateKey}
              language={preferences.language}
              onSelectDateKey={setSelectedDateKey}
              onInspectTask={handleInspectTask}
              onToggleSlot={handleToggleSlot}
              onSetSlotOutcome={(id, dk, sid, st) =>
                handleSetSlotOutcome(id, dk, sid, st, 'app')
              }
              onPlanForDate={(dateKey) => handleOpenNewTask(dateKey)}
              onUiClick={clickSound}
            />
          )}

          {activeView === 'routines' && (
            <RoutinesView
              tasks={tasks}
              language={preferences.language}
              onEditTask={handleEditTask}
              onDeleteTask={handleDeleteTask}
              onInspectTask={handleInspectTask}
              onToggleWholeTask={handleToggleWholeTask}
              onSetWholeTaskOutcome={(id, dk, st) =>
                handleSetWholeTaskOutcome(id, dk, st, 'app')
              }
              onOpenNewTask={() => handleOpenNewTask()}
              onUiClick={clickSound}
            />
          )}
        </main>
      </div>

      {/* Mobile & Tablet Slide-Over Inspector Drawer */}
      {mobileInspectorOpen && inspectedTask && (
        <div
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-end bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={inspectedTask.title}
        >
          <div className="w-full sm:max-w-md h-[88vh] sm:h-full bg-white dark:bg-slate-900 sm:border-l border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-none overflow-hidden flex flex-col">
            <TaskInspector
              task={inspectedTask}
              selectedDateKey={selectedDateKey}
              language={preferences.language}
              onUpdateTask={handleUpdateTask}
              onToggleSlot={handleToggleSlot}
              onSetSlotOutcome={(id, dk, sid, st) =>
                handleSetSlotOutcome(id, dk, sid, st, 'app')
              }
              onSetWholeTaskOutcome={(id, dk, st) =>
                handleSetWholeTaskOutcome(id, dk, st, 'app')
              }
              onSetSubtaskOutcome={(id, dk, subId, st) =>
                handleSetSubtaskOutcome(id, dk, subId, st, 'app')
              }
              onPreviewOutcomeMedia={(task, outcome, slotId) =>
                triggerOutcomeFeedback(task, outcome, 'app', {
                  dateKey: selectedDateKey,
                  slotId,
                })
              }
              onOpenFloatingMedia={(task, opts) =>
                handleOpenFloatingPlayer(task, {
                  dateKey: selectedDateKey,
                  slotId: opts?.slotId,
                  subtaskId: opts?.subtaskId,
                  preferredMediaId: opts?.preferredMediaId,
                })
              }
              onEditTask={(item) => {
                setMobileInspectorOpen(false);
                handleEditTask(item);
              }}
              onDeleteTask={handleDeleteTask}
              onCloseMobile={() => setMobileInspectorOpen(false)}
              onUiClick={clickSound}
            />
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                clickSound();
                setActiveView(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                isActive
                  ? 'text-[var(--accent)]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium truncate max-w-full px-1">
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            clickSound();
            setNotificationScreenOpen(true);
          }}
          className="relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Bell className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-medium truncate max-w-full px-1">
            {t.nav.alerts}
          </span>
          {activeAlerts.length > 0 && (
            <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-mono-num font-bold flex items-center justify-center">
              {activeAlerts.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            clickSound();
            setThemeModalOpen(true);
          }}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Palette className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-medium truncate max-w-full px-1">
            {t.nav.themes}
          </span>
        </button>
      </nav>

      {/* Modals & Notification / Outcome Overlays */}
      <TaskFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveTaskForm}
        initialTask={editingTask}
        presetDate={presetDate}
        language={preferences.language}
        onUiClick={clickSound}
      />

      <ThemeSettingsModal
        isOpen={themeModalOpen}
        onClose={() => {
          setThemeModalOpen(false);
          void refreshSystemNotificationState().then(setPermState);
        }}
        preferences={preferences}
        onUpdatePreferences={setPreferences}
        onResetDemoData={handleResetDemoData}
        onTestReminder={handleTestReminder}
        onOpenNotificationScreen={() => setNotificationScreenOpen(true)}
        nativeScheduledCount={nativeScheduledCount}
      />

      <NotificationScreenModal
        isOpen={notificationScreenOpen}
        onClose={() => setNotificationScreenOpen(false)}
        language={preferences.language}
        alerts={activeAlerts}
        upcomingReminders={upcomingTodayReminders}
        tasks={tasks}
        outcomePreview={notificationOutcomePreview}
        onClearOutcomePreview={() => setNotificationOutcomePreview(null)}
        onStartFromAlert={handleStartFromAlert}
        onCompleteFromAlert={handleCompleteFromAlert}
        onFailFromAlert={handleFailFromAlert}
        onDismissAlert={(alertId) =>
          setActiveAlerts((prev) => prev.filter((a) => a.id !== alertId))
        }
        onDismissAllAlerts={() => setActiveAlerts([])}
        onInspectTask={(taskId) => {
          setActiveView('today');
          handleInspectTask(taskId);
        }}
      />

      <OutcomeMediaShowcase
        outcomeState={inAppOutcomeModal}
        onClose={() => setInAppOutcomeModal(null)}
        language={preferences.language}
        variant="modal"
      />

      <FloatingMediaWindow
        floatingState={floatingMedia}
        language={preferences.language}
        onClose={() => setFloatingMedia(null)}
        onMarkSuccessful={
          floatingMedia?.mode === 'start' && floatingMedia.taskId
            ? () => {
                const dateStr =
                  floatingMedia.dateStr || formatDateKey(new Date());
                if (floatingMedia.subtaskId) {
                  handleSetSubtaskOutcome(
                    floatingMedia.taskId!,
                    dateStr,
                    floatingMedia.subtaskId,
                    'completed',
                    'notification',
                    floatingMedia.initialMediaId
                  );
                } else if (floatingMedia.slotId) {
                  handleSetSlotOutcome(
                    floatingMedia.taskId!,
                    dateStr,
                    floatingMedia.slotId,
                    'completed',
                    'notification',
                    floatingMedia.initialMediaId
                  );
                } else {
                  handleSetWholeTaskOutcome(
                    floatingMedia.taskId!,
                    dateStr,
                    'completed',
                    'notification'
                  );
                }
              }
            : undefined
        }
        onMarkFailed={
          floatingMedia?.mode === 'start' && floatingMedia.taskId
            ? () => {
                const dateStr =
                  floatingMedia.dateStr || formatDateKey(new Date());
                if (floatingMedia.subtaskId) {
                  handleSetSubtaskOutcome(
                    floatingMedia.taskId!,
                    dateStr,
                    floatingMedia.subtaskId,
                    'failed',
                    'notification',
                    floatingMedia.initialMediaId
                  );
                } else if (floatingMedia.slotId) {
                  handleSetSlotOutcome(
                    floatingMedia.taskId!,
                    dateStr,
                    floatingMedia.slotId,
                    'failed',
                    'notification',
                    floatingMedia.initialMediaId
                  );
                } else {
                  handleSetWholeTaskOutcome(
                    floatingMedia.taskId!,
                    dateStr,
                    'failed',
                    'notification'
                  );
                }
              }
            : undefined
        }
      />

      <ReminderToastStack
        alerts={activeAlerts}
        tasks={tasks}
        language={preferences.language}
        onDismiss={(alertId) =>
          setActiveAlerts((prev) => prev.filter((a) => a.id !== alertId))
        }
        onStartFromAlert={handleStartFromAlert}
        onCompleteFromAlert={handleCompleteFromAlert}
        onFailFromAlert={handleFailFromAlert}
        onOpenNotificationScreen={() => setNotificationScreenOpen(true)}
      />
    </div>
  );
}

export default App;
