import { AccentThemeId, AppLanguage, FrequencyType, MediaTriggerOutcome } from '../types/planner';

export interface LanguageOption {
  id: AppLanguage;
  code: string;
  name: string;
  nativeName: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: 'en', code: 'EN', name: 'English', nativeName: 'English' },
  { id: 'tr', code: 'TR', name: 'Turkish', nativeName: 'Türkçe' },
  { id: 'ku', code: 'KU', name: 'Northern Kurdish (Kurmanji)', nativeName: 'Kurdî (Kurmancî)' },
];

export const LOCALE_TAGS: Record<AppLanguage, string> = {
  en: 'en-US',
  tr: 'tr-TR',
  ku: 'ku-TR',
};

export interface Translations {
  appName: string;
  nav: {
    today: string;
    calendar: string;
    routines: string;
    themes: string;
    alerts: string;
    themesAndAudio: string;
  };
  header: {
    todayPrefix: string;
    calendarTitle: string;
    routinesTitle: string;
    newTask: string;
    enableNotifications: string;
    notificationsActive: string;
    openNotificationScreen: string;
  };
  sidebar: {
    todaysReminders: string;
    allRemindersDone: string;
    dark: string;
    light: string;
    language: string;
  };
  today: {
    completedMetric: string;
    todayLabel: string;
    slotsChecked: string;
    periodQuotas: string;
    metSuffix: string;
    upcomingPlans: string;
    previousWeek: string;
    nextWeek: string;
    scheduleFor: string;
    planForThisDay: string;
    noFixedTasks: string;
    noFixedTasksHint: string;
    createTask: string;
    flexibleQuotasTitle: string;
    flexibleQuotasHint: string;
    notes: string;
    saved: string;
    doneRatio: string;
    subtasksProgress: string;
    subtasksTitle: string;
    markSuccess: string;
    markFail: string;
    markIncomplete: string;
    failedBadge: string;
    completedBadge: string;
    pendingBadge: string;
    advanceLabel: (minutes: number) => string;
  };
  calendar: {
    selectedDate: string;
    planForDate: string;
    noScheduledItems: string;
    noScheduledHint: string;
    todayBtn: string;
    prevMonth: string;
    nextMonth: string;
  };
  routines: {
    searchPlaceholder: string;
    filterAll: string;
    filterDaily: string;
    filterCustom: string;
    filterQuotas: string;
    filterDated: string;
    noMatches: string;
    noMatchesHint: string;
    newRoutine: string;
    habitLabel: string;
    taskLabel: string;
    targetPrefix: string;
    todayPrefix: string;
    loggedToday: string;
    logToday: string;
    failedToday: string;
    deleteBtn: string;
    cancelBtn: string;
  };
  inspector: {
    emptyTitle: string;
    emptyHint: string;
    edit: string;
    delete: string;
    confirm: string;
    cancel: string;
    progressFor: string;
    slotsUnit: string;
    templateQuota: string;
    outcomeActions: string;
    markSuccess: string;
    markFailed: string;
    generalNotes: string;
    generalNotesPlaceholder: string;
    taskMedia: string;
    subtasksSection: string;
    addSubtaskPlaceholder: string;
    addSubtaskTimePlaceholder: string;
    addSubtaskBtn: string;
    subtaskMediaLabel: string;
    noSubtasksHint: string;
    timeSlotLogs: string;
    slotSingular: string;
    slotPlural: string;
    alertActive: string;
    alertMuted: string;
    slotNotePlaceholder: (time: string) => string;
    slotMediaLabel: (index: number) => string;
    slotTemplateMediaLabel: (index: number) => string;
    slotTemplateFallbackHint: string;
    previewOutcomeMedia: string;
  };
  form: {
    editTitle: (title: string) => string;
    createTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    entryType: string;
    habitType: string;
    taskType: string;
    category: string;
    frequencyLabel: string;
    selectDaysHint: string;
    flexibleTarget: string;
    flexibleTargetWeekly: string;
    flexibleTargetMonthly: string;
    scheduledDate: string;
    repetitionsLabel: string;
    repetitionsHint: string;
    slotLabelPlaceholder: string;
    slotMediaLabel: (index: number) => string;
    slotMediaFallbackHint: string;
    remind: string;
    muted: string;
    advanceOverrideLabel: string;
    advanceOverrideHint: string;
    useGlobalAdvance: string;
    noAdvance: string;
    minutesBefore: (m: number) => string;
    subtasksTitle: string;
    subtasksHint: string;
    subtaskTitlePlaceholder: string;
    addSubtask: string;
    subtaskMedia: string;
    generalNotes: string;
    generalNotesPlaceholder: string;
    generalMediaTitle: string;
    successMediaTitle: string;
    failureMediaTitle: string;
    cancel: string;
    saveChanges: string;
    createEntry: string;
    errNameRequired: string;
    errDaysRequired: string;
    errDateRequired: string;
  };
  media: {
    attachments: string;
    attachBtn: string;
    pickDeviceMediaBtn: string;
    addLinkBtn: string;
    linkUrlPlaceholder: string;
    linkTitlePlaceholder: string;
    saveLinkBtn: string;
    invalidLinkError: string;
    openExternalLink: string;
    autoplayHint: string;
    directOpenHint: string;
    emptyHint: string;
    fileTooLargeError: (name: string, maxMb: number) => string;
    readError: (name: string) => string;
    triggerLabel: string;
    triggerFilterAll: string;
    triggerAlways: string;
    triggerSuccess: string;
    triggerFailure: string;
    videoBadge: string;
    audioBadge: string;
    gifBadge: string;
    imageBadge: string;
    linkBadge: string;
    closePreview: string;
    outcomeSuccessTitle: string;
    outcomeFailureTitle: string;
    outcomeSuccessSubtitle: (taskName: string) => string;
    outcomeFailureSubtitle: (taskName: string) => string;
    noOutcomeMedia: string;
    closeOutcomeModal: string;
    playInNotificationScreen: string;
    previousItem: string;
    nextItem: string;
    openMedia: string;
    mediaCount: (n: number) => string;
  };
  settings: {
    title: string;
    surfaceMode: string;
    lightMode: string;
    darkMode: string;
    colorTheme: string;
    languageLabel: string;
    languageHint: string;
    soundTitle: string;
    soundHint: string;
    volume: string;
    notificationsTitle: string;
    notificationsHint: string;
    permissionStatusLabel: string;
    statusGranted: string;
    statusDenied: string;
    statusDefault: string;
    statusUnsupported: string;
    enableSystemPermission: string;
    blockedGuideTitle: string;
    blockedGuideBody: string;
    exactAlarmLabel: string;
    exactAlarmReady: string;
    exactAlarmNeedsAction: string;
    openExactAlarmSettings: string;
    nativeScheduleSummary: (count: number) => string;
    advanceNoticeLabel: string;
    advanceNoticeHint: string;
    advanceOff: string;
    previewExactReminder: string;
    previewAdvanceReminder: string;
    openNotificationScreen: string;
    customAlarmTitle: string;
    customAlarmHint: string;
    customAlarmSelect: string;
    customAlarmClear: string;
    customAlarmDefault: string;
    overlayPermissionLabel: string;
    overlayPermissionGranted: string;
    overlayPermissionMissing: string;
    overlayPermissionGrant: string;
    overlayPermissionHint: string;
    restoreSampleData: string;
    installApp: string;
    installOnIos: string;
    iosTitle: string;
    iosSteps1: string;
    iosSteps2: string;
    close: string;
  };
  notifications: {
    screenTitle: string;
    activeTab: string;
    upcomingTab: string;
    noActiveAlerts: string;
    noActiveAlertsHint: string;
    noUpcomingToday: string;
    reminderPrefix: string;
    advanceTag: (minutes: number) => string;
    exactTag: string;
    subtaskTag: string;
    markDone: string;
    startAction: string;
    markFailed: string;
    dismiss: string;
    dismissAll: string;
    openTask: string;
    outcomeMediaHeading: string;
    clearOutcomePreview: string;
    startedFloatingTitle: string;
    failedFloatingTitle: string;
    floatingWindowTitle: string;
    openInFloatingWindow: string;
    minimizeWindow: string;
    expandWindow: string;
    restoreWindow: string;
    dragToMove: string;
    selectedForNotification: string;
    systemNotificationSuccessTitle: (taskTitle: string) => string;
    systemNotificationAdvanceTitle: (minutes: number, taskTitle: string) => string;
    systemNotificationExactTitle: (taskTitle: string) => string;
    storageWarningDismiss: string;
    channelRemindersName: string;
    channelRemindersDesc: string;
    channelOutcomesName: string;
    channelOutcomesDesc: string;
  };
  categories: Record<string, string>;
  accents: Record<AccentThemeId, string>;
  frequencies: Record<FrequencyType, string>;
  weekdaysShortMonFirst: string[];
  weekdaysShortSunFirst: string[];
  monthsLong: string[];
  monthsShort: string[];
  frequencySummary: {
    daily: string;
    noDays: string;
    perWeek: (n: number) => string;
    perMonth: (n: number) => string;
    scheduledDate: (dateLabel: string) => string;
    scheduledFallback: string;
    timesPerDay: (n: number) => string;
    thisWeek: string;
    thisMonth: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en: {
    appName: 'Îro Dîsa',
    nav: {
      today: 'Today',
      calendar: 'Calendar',
      routines: 'Routines',
      themes: 'Themes',
      alerts: 'Alerts',
      themesAndAudio: 'Settings & Themes',
    },
    header: {
      todayPrefix: 'Today',
      calendarTitle: 'Calendar & Future Plans',
      routinesTitle: 'Routines & Period Templates',
      newTask: 'New Task',
      enableNotifications: 'Enable Alerts',
      notificationsActive: 'Alerts Active',
      openNotificationScreen: 'Notification Screen',
    },
    sidebar: {
      todaysReminders: "Today's Reminders",
      allRemindersDone: 'All active reminders completed for today.',
      dark: 'Dark',
      light: 'Light',
      language: 'Language',
    },
    today: {
      completedMetric: 'Completed',
      todayLabel: 'Today',
      slotsChecked: 'Time Slots Checked',
      periodQuotas: 'Period Quotas',
      metSuffix: 'met',
      upcomingPlans: 'Upcoming Plans',
      previousWeek: 'Previous week',
      nextWeek: 'Next week',
      scheduleFor: 'Schedule for',
      planForThisDay: 'Plan for this day',
      noFixedTasks: 'No fixed tasks scheduled for',
      noFixedTasksHint: 'Add a routine, custom-day habit, or future date plan to get started.',
      createTask: 'Create Task',
      flexibleQuotasTitle: 'Flexible Weekly & Monthly Quotas',
      flexibleQuotasHint: 'Log on any day to count toward target',
      notes: 'Notes',
      saved: 'Saved',
      doneRatio: 'done',
      subtasksProgress: 'subtasks',
      subtasksTitle: 'Subtasks',
      markSuccess: 'Done',
      markFail: 'Failed',
      markIncomplete: 'Reset',
      failedBadge: 'Failed',
      completedBadge: 'Completed',
      pendingBadge: 'Pending',
      advanceLabel: (m) => `${m}m before`,
    },
    calendar: {
      selectedDate: 'Selected Date',
      planForDate: 'Plan for Date',
      noScheduledItems: 'No scheduled items on this day',
      noScheduledHint: 'Use "Plan for Date" to add an event or task with reminder alerts.',
      todayBtn: 'Today',
      prevMonth: 'Previous month',
      nextMonth: 'Next month',
    },
    routines: {
      searchPlaceholder: 'Search tasks, routines, notes...',
      filterAll: 'All',
      filterDaily: 'Daily',
      filterCustom: 'Custom Days',
      filterQuotas: 'Weekly & Monthly',
      filterDated: 'Dated Plans',
      noMatches: 'No routines or tasks match your filter',
      noMatchesHint: 'Adjust your search or create a new recurring routine.',
      newRoutine: 'New Routine',
      habitLabel: 'Habit',
      taskLabel: 'Task',
      targetPrefix: 'Target',
      todayPrefix: 'Today',
      loggedToday: 'Completed Today',
      logToday: 'Complete',
      failedToday: 'Failed Today',
      deleteBtn: 'Delete',
      cancelBtn: 'Cancel',
    },
    inspector: {
      emptyTitle: 'Select a task or habit to inspect',
      emptyHint: 'View and edit notes, subtasks, outcome media, and slot logs for',
      edit: 'Edit',
      delete: 'Delete',
      confirm: 'Confirm',
      cancel: 'Cancel',
      progressFor: 'Progress for',
      slotsUnit: 'slots',
      templateQuota: 'Template quota',
      outcomeActions: 'Day Outcome',
      markSuccess: 'Completed',
      markFailed: 'Failed',
      generalNotes: 'General Notes',
      generalNotesPlaceholder: 'Add overarching instructions, links, or guidelines...',
      taskMedia: 'Task Media & Outcome Clips',
      subtasksSection: 'Subtasks',
      addSubtaskPlaceholder: 'Add a subtask step...',
      addSubtaskTimePlaceholder: 'Time',
      addSubtaskBtn: 'Add',
      subtaskMediaLabel: 'Subtask Media',
      noSubtasksHint: 'Break this entry into smaller checkable steps with optional reminder times and media.',
      timeSlotLogs: 'Time Slot Logs',
      slotSingular: 'slot',
      slotPlural: 'slots',
      alertActive: 'Alert',
      alertMuted: 'Muted',
      slotNotePlaceholder: (time) => `Notes for ${time} session...`,
      slotMediaLabel: (i) => `Slot ${i} Day Media & Links`,
      slotTemplateMediaLabel: (i) => `Slot ${i} Recurring Media & Links`,
      slotTemplateFallbackHint: 'Plays for this time slot; falls back to general task media when empty.',
      previewOutcomeMedia: 'Play Outcome Media',
    },
    form: {
      editTitle: (t) => `Edit "${t}"`,
      createTitle: 'Create Task or Habit',
      nameLabel: 'Task or Habit Name',
      namePlaceholder: 'e.g., Sonda, Evening Reading, Hydration',
      entryType: 'Entry Type',
      habitType: 'Habit / Routine',
      taskType: 'Task / Plan',
      category: 'Category',
      frequencyLabel: 'Frequency & Calendar Rule',
      selectDaysHint: 'Select active days of the week',
      flexibleTarget: 'Flexible Target Count',
      flexibleTargetWeekly: 'Complete on any days within each week',
      flexibleTargetMonthly: 'Complete on any days within each month',
      scheduledDate: 'Scheduled Date',
      repetitionsLabel: 'Daily Repetitions & Time-Based Reminders',
      repetitionsHint: 'Set how many times per day with separate reminder times',
      slotLabelPlaceholder: 'Optional label (e.g., Morning)',
      slotMediaLabel: (i) => `Slot #${i} Media & Links`,
      slotMediaFallbackHint: 'Plays specifically for this time slot; leave empty to use general task media.',
      remind: 'Remind',
      muted: 'Muted',
      advanceOverrideLabel: 'Advance Notification',
      advanceOverrideHint: 'Notify ahead of scheduled time as well as at the exact time',
      useGlobalAdvance: 'Use global setting',
      noAdvance: 'Exact time only',
      minutesBefore: (m) => `${m} min before`,
      subtasksTitle: 'Subtasks & Step Reminders',
      subtasksHint: 'Add subtasks with optional reminder time and media (GIF, photo, audio, video, social links)',
      subtaskTitlePlaceholder: 'Subtask title...',
      addSubtask: 'Add Subtask',
      subtaskMedia: 'Subtask Media',
      generalNotes: 'General Notes',
      generalNotesPlaceholder: 'Instructions, checklist guidelines, or context...',
      generalMediaTitle: 'General Media & Links (Always / Default fallback)',
      successMediaTitle: 'On Success Media & Links (Plays when completed)',
      failureMediaTitle: 'On Failure Media & Links (Plays when marked failed)',
      cancel: 'Cancel',
      saveChanges: 'Save Changes',
      createEntry: 'Create Entry',
      errNameRequired: 'Please enter a name for this task or habit.',
      errDaysRequired: 'Select at least one day of the week.',
      errDateRequired: 'Choose a target calendar date.',
    },
    media: {
      attachments: 'Attachments',
      attachBtn: 'Attach Media / File',
      pickDeviceMediaBtn: 'Pick Device Video/Audio',
      addLinkBtn: 'Add Link',
      linkUrlPlaceholder: 'Paste YouTube, TikTok, Instagram, X link...',
      linkTitlePlaceholder: 'Optional title...',
      saveLinkBtn: 'Add',
      invalidLinkError: 'Enter a valid link (e.g., https://youtube.com/... or instagram.com/...).',
      openExternalLink: 'Open Link',
      autoplayHint: 'Embedded playback ready. Open link externally if blocked by platform.',
      directOpenHint: 'Opens directly without confirmation.',
      emptyHint: 'Attach GIFs, photos, audio, video, or social media links (YouTube, TikTok, Instagram, X).',
      fileTooLargeError: (name, maxMb) => `"${name}" exceeds the ${maxMb} MB storage limit.`,
      readError: (name) => `Could not attach "${name}".`,
      triggerLabel: 'Play trigger',
      triggerFilterAll: 'All',
      triggerAlways: 'Always / Start',
      triggerSuccess: 'On Success',
      triggerFailure: 'On Failure',
      videoBadge: 'VIDEO',
      audioBadge: 'AUDIO',
      gifBadge: 'GIF',
      imageBadge: 'IMAGE',
      linkBadge: 'LINK',
      closePreview: 'Close media preview',
      outcomeSuccessTitle: 'Completed Successfully',
      outcomeFailureTitle: 'Task Marked as Failed',
      outcomeSuccessSubtitle: (t) => `Playing completion media for "${t}"`,
      outcomeFailureSubtitle: (t) => `Playing failure feedback media for "${t}"`,
      noOutcomeMedia: 'No outcome media attached for this result.',
      closeOutcomeModal: 'Close',
      playInNotificationScreen: 'Opened from Notification Screen',
      previousItem: 'Previous',
      nextItem: 'Next',
      openMedia: 'Open',
      mediaCount: (n) => `${n} media`,
    },
    settings: {
      title: 'Appearance, Language & Notifications',
      surfaceMode: 'Surface Mode',
      lightMode: 'Light Mode',
      darkMode: 'Dark Mode',
      colorTheme: 'Color Theme',
      languageLabel: 'Language',
      languageHint: 'Switch workspace language (English, Turkish, Northern Kurdish)',
      soundTitle: 'Subtle Sound Feedback',
      soundHint: 'Soft low-volume tones on clicks, completions, and failures',
      volume: 'Volume',
      notificationsTitle: 'Notifications & Advance Reminders',
      notificationsHint: 'System + in-app alerts before and at exact scheduled times',
      permissionStatusLabel: 'Browser / App Permission',
      statusGranted: 'Granted & Active',
      statusDenied: 'Blocked in Browser / App Info',
      statusDefault: 'Not Yet Requested',
      statusUnsupported: 'In-App Alerts Only',
      enableSystemPermission: 'Request Notification Permission',
      blockedGuideTitle: 'Notifications are blocked by your browser or device',
      blockedGuideBody:
        'Open Site Settings or Android App Info > Notifications and set permission to Allow, then reload.',
      exactAlarmLabel: 'Exact Timing Alarms (Android)',
      exactAlarmReady: 'Allowed',
      exactAlarmNeedsAction: 'Needs Permission',
      openExactAlarmSettings: 'Allow Exact Alarms',
      nativeScheduleSummary: (count) => `${count} upcoming background reminders synced`,
      advanceNoticeLabel: 'Default Advance Reminder',
      advanceNoticeHint: 'Send an early alert before every scheduled routine, event, or subtask',
      advanceOff: 'Off (Exact time only)',
      previewExactReminder: 'Test Exact Reminder',
      previewAdvanceReminder: 'Test Advance Reminder',
      openNotificationScreen: 'Open Notification Screen',
      customAlarmTitle: 'Looping Notification Sound',
      customAlarmHint: 'Select a custom audio file from device storage to loop until Success, Fail, or Dismiss',
      customAlarmSelect: 'Select Audio File',
      customAlarmClear: 'Use Default',
      customAlarmDefault: 'Default system alarm sound',
      overlayPermissionLabel: 'Floating Overlay Window',
      overlayPermissionGranted: 'Overlay Allowed',
      overlayPermissionMissing: 'Permission Needed',
      overlayPermissionGrant: 'Allow Overlay',
      overlayPermissionHint: 'Allows outcome video/YouTube playback in a draggable floating window from notifications',
      restoreSampleData: 'Restore sample data',
      installApp: 'Install App',
      installOnIos: 'Install on iOS',
      iosTitle: 'Install on iPhone / iPad',
      iosSteps1: '1. Tap the Share button in Safari toolbar.',
      iosSteps2: '2. Scroll down and tap Add to Home Screen.',
      close: 'Close',
    },
    notifications: {
      screenTitle: 'Notification Screen',
      activeTab: 'Active Alerts',
      upcomingTab: 'Upcoming Today',
      noActiveAlerts: 'No active alerts right now',
      noActiveAlertsHint: 'Scheduled advance and exact-time alerts will appear here with outcome media.',
      noUpcomingToday: 'No pending timed reminders left for today.',
      reminderPrefix: 'Reminder',
      advanceTag: (m) => `${m}m early`,
      exactTag: 'Exact time',
      subtaskTag: 'Subtask',
      markDone: 'Successful',
      startAction: 'Start',
      markFailed: 'Failed',
      dismiss: 'Dismiss',
      dismissAll: 'Clear All',
      openTask: 'Inspect',
      outcomeMediaHeading: 'Outcome Media Playback',
      clearOutcomePreview: 'Clear playback',
      startedFloatingTitle: 'Started',
      failedFloatingTitle: 'Failed',
      floatingWindowTitle: 'Floating Player',
      openInFloatingWindow: 'Floating Player',
      minimizeWindow: 'Minimize',
      expandWindow: 'Expand',
      restoreWindow: 'Restore',
      dragToMove: 'Drag to move',
      selectedForNotification: 'Selected',
      systemNotificationSuccessTitle: (t) => `Successful: ${t}`,
      systemNotificationAdvanceTitle: (m, t) => `In ${m} min: ${t}`,
      systemNotificationExactTitle: (t) => `Now: ${t}`,
      storageWarningDismiss: 'Dismiss storage warning',
      channelRemindersName: 'Task & Routine Reminders',
      channelRemindersDesc: 'Scheduled advance and exact-time alerts',
      channelOutcomesName: 'Completion Feedback',
      channelOutcomesDesc: 'Notifications when tasks are completed',
    },
    categories: {
      'Care & Health': 'Care & Health',
      Focus: 'Focus',
      Movement: 'Movement',
      Home: 'Home',
      Admin: 'Admin',
      Personal: 'Personal',
      Health: 'Health',
    },
    accents: {
      indigo: 'Indigo',
      sage: 'Forest Sage',
      ochre: 'Amber Ochre',
      cobalt: 'Ocean Cobalt',
      rose: 'Rose Clay',
      graphite: 'Graphite',
    },
    frequencies: {
      daily: 'Daily',
      custom_days: 'Custom Days',
      weekly_target: 'Weekly Quota',
      monthly_target: 'Monthly Quota',
      specific_date: 'Specific Date',
    },
    weekdaysShortMonFirst: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    weekdaysShortSunFirst: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    monthsLong: [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    frequencySummary: {
      daily: 'Daily',
      noDays: 'No days',
      perWeek: (n) => `${n}x per week`,
      perMonth: (n) => `${n}x per month`,
      scheduledDate: (d) => `Scheduled ${d}`,
      scheduledFallback: 'Scheduled date',
      timesPerDay: (n) => `${n}x/day`,
      thisWeek: 'this week',
      thisMonth: 'this month',
    },
  },

  tr: {
    appName: 'Îro Dîsa',
    nav: {
      today: 'Bugün',
      calendar: 'Takvim',
      routines: 'Rutinler',
      themes: 'Temalar',
      alerts: 'Bildirimler',
      themesAndAudio: 'Ayarlar & Temalar',
    },
    header: {
      todayPrefix: 'Bugün',
      calendarTitle: 'Takvim ve Gelecek Planlar',
      routinesTitle: 'Rutinler ve Dönem Hedefleri',
      newTask: 'Yeni Görev',
      enableNotifications: 'Bildirimleri Aç',
      notificationsActive: 'Bildirimler Açık',
      openNotificationScreen: 'Bildirim Ekranı',
    },
    sidebar: {
      todaysReminders: 'Bugünün Hatırlatıcıları',
      allRemindersDone: 'Bugün için aktif tüm hatırlatıcılar tamamlandı.',
      dark: 'Koyu',
      light: 'Açık',
      language: 'Dil',
    },
    today: {
      completedMetric: 'Tamamlanan',
      todayLabel: 'Bugün',
      slotsChecked: 'Zaman Dilimleri',
      periodQuotas: 'Dönem Kotaları',
      metSuffix: 'tamam',
      upcomingPlans: 'Yaklaşan Planlar',
      previousWeek: 'Önceki hafta',
      nextWeek: 'Sonraki hafta',
      scheduleFor: 'Program:',
      planForThisDay: 'Bu güne planla',
      noFixedTasks: 'Bu tarih için sabit görev yok:',
      noFixedTasksHint: 'Başlamak için bir rutin, özel gün alışkanlığı veya tarihli plan ekleyin.',
      createTask: 'Görev Oluştur',
      flexibleQuotasTitle: 'Esnek Haftalık ve Aylık Kotalar',
      flexibleQuotasHint: 'Hedefe sayılması için herhangi bir günde işaretleyin',
      notes: 'Notlar',
      saved: 'Kayıtlı',
      doneRatio: 'tamam',
      subtasksProgress: 'alt görev',
      subtasksTitle: 'Alt Görevler',
      markSuccess: 'Başarılı',
      markFail: 'Başarısız',
      markIncomplete: 'Sıfırla',
      failedBadge: 'Başarısız',
      completedBadge: 'Tamamlandı',
      pendingBadge: 'Bekliyor',
      advanceLabel: (m) => `${m} dk önce`,
    },
    calendar: {
      selectedDate: 'Seçili Tarih',
      planForDate: 'Tarihe Planla',
      noScheduledItems: 'Bu günde planlı öğe yok',
      noScheduledHint: 'Hatırlatmalı etkinlik veya görev eklemek için "Tarihe Planla"yı kullanın.',
      todayBtn: 'Bugün',
      prevMonth: 'Önceki ay',
      nextMonth: 'Sonraki ay',
    },
    routines: {
      searchPlaceholder: 'Görev, rutin veya not ara...',
      filterAll: 'Tümü',
      filterDaily: 'Günlük',
      filterCustom: 'Özel Günler',
      filterQuotas: 'Haftalık & Aylık',
      filterDated: 'Tarihli Planlar',
      noMatches: 'Filtrenizle eşleşen rutin veya görev yok',
      noMatchesHint: 'Aramanızı değiştirin veya yeni bir tekrarlayan rutin oluşturun.',
      newRoutine: 'Yeni Rutin',
      habitLabel: 'Alışkanlık',
      taskLabel: 'Görev',
      targetPrefix: 'Hedef',
      todayPrefix: 'Bugün',
      loggedToday: 'Bugün Tamamlandı',
      logToday: 'Tamamla',
      failedToday: 'Bugün Başarısız',
      deleteBtn: 'Sil',
      cancelBtn: 'İptal',
    },
    inspector: {
      emptyTitle: 'İncelemek için bir görev veya rutin seçin',
      emptyHint: 'Notları, alt görevleri, sonuç medyasını ve saat dilimlerini görüntüleyin:',
      edit: 'Düzenle',
      delete: 'Sil',
      confirm: 'Onayla',
      cancel: 'İptal',
      progressFor: 'İlerleme:',
      slotsUnit: 'dilim',
      templateQuota: 'Dönem kotası',
      outcomeActions: 'Gün Sonucu',
      markSuccess: 'Tamamlandı',
      markFailed: 'Başarısız',
      generalNotes: 'Genel Notlar',
      generalNotesPlaceholder: 'Genel yönergeler, bağlantılar veya açıklamalar ekleyin...',
      taskMedia: 'Görev Medyası ve Sonuç Klipleri',
      subtasksSection: 'Alt Görevler',
      addSubtaskPlaceholder: 'Alt görev adımı ekle...',
      addSubtaskTimePlaceholder: 'Saat',
      addSubtaskBtn: 'Ekle',
      subtaskMediaLabel: 'Alt Görev Medyası',
      noSubtasksHint: 'Bu görevi isteğe bağlı hatırlatma saati ve medya içeren küçük adımlara bölün.',
      timeSlotLogs: 'Zaman Dilimi Kayıtları',
      slotSingular: 'dilim',
      slotPlural: 'dilim',
      alertActive: 'Uyarı',
      alertMuted: 'Sessiz',
      slotNotePlaceholder: (time) => `${time} oturumu için notlar...`,
      slotMediaLabel: (i) => `Dilim ${i} Günlük Medya ve Bağlantılar`,
      slotTemplateMediaLabel: (i) => `Dilim ${i} Tekrarlayan Medya ve Bağlantılar`,
      slotTemplateFallbackHint: 'Bu saat diliminde oynatılır; boş bırakılırsa görevin genel medyası kullanılır.',
      previewOutcomeMedia: 'Sonuç Medyasını Oynat',
    },
    form: {
      editTitle: (t) => `"${t}" Düzenle`,
      createTitle: 'Görev veya Alışkanlık Oluştur',
      nameLabel: 'Görev veya Alışkanlık Adı',
      namePlaceholder: 'Örn: Sonda, Akşam Okuması, Su Takibi',
      entryType: 'Kayıt Türü',
      habitType: 'Alışkanlık / Rutin',
      taskType: 'Görev / Plan',
      category: 'Kategori',
      frequencyLabel: 'Sıklık ve Takvim Kuralı',
      selectDaysHint: 'Haftanın aktif günlerini seçin',
      flexibleTarget: 'Esnek Hedef Sayısı',
      flexibleTargetWeekly: 'Hafta içinde herhangi bir günlerde tamamlayın',
      flexibleTargetMonthly: 'Ay içinde herhangi bir günlerde tamamlayın',
      scheduledDate: 'Planlanan Tarih',
      repetitionsLabel: 'Günlük Tekrar ve Saatli Hatırlatmalar',
      repetitionsHint: 'Günde kaç kez yapılacağını ve ayrı bildirim saatlerini belirleyin',
      slotLabelPlaceholder: 'İsteğe bağlı etiket (Örn: Sabah)',
      slotMediaLabel: (i) => `#${i} Dilim Medya ve Bağlantıları`,
      slotMediaFallbackHint: 'Yalnızca bu saat için oynatılır; boşsa görevin genel medya/bağlantıları oynatılır.',
      remind: 'Hatırlat',
      muted: 'Sessiz',
      advanceOverrideLabel: 'Önceden Bildirim',
      advanceOverrideHint: 'Tam saatin yanında planlanan zamandan önce de bildirim gönder',
      useGlobalAdvance: 'Genel ayarı kullan',
      noAdvance: 'Yalnızca tam saatinde',
      minutesBefore: (m) => `${m} dk önce`,
      subtasksTitle: 'Alt Görevler ve Adım Hatırlatmaları',
      subtasksHint: 'İsteğe bağlı saat ve medya (GIF, fotoğraf, ses, video, sosyal medya bağlantıları) ile alt görevler ekleyin',
      subtaskTitlePlaceholder: 'Alt görev başlığı...',
      addSubtask: 'Alt Görev Ekle',
      subtaskMedia: 'Alt Görev Medyası',
      generalNotes: 'Genel Notlar',
      generalNotesPlaceholder: 'Talimatlar, kontrol listesi notları veya bağlam...',
      generalMediaTitle: 'Genel Medya ve Bağlantılar (Her zaman / Varsayılan)',
      successMediaTitle: 'Başarı Medyası ve Bağlantıları (Tamamlanınca oynatılır)',
      failureMediaTitle: 'Başarısızlık Medyası ve Bağlantıları (Başarısız olunca oynatılır)',
      cancel: 'İptal',
      saveChanges: 'Değişiklikleri Kaydet',
      createEntry: 'Kaydı Oluştur',
      errNameRequired: 'Lütfen görev veya alışkanlık için bir ad girin.',
      errDaysRequired: 'Haftanın en az bir gününü seçin.',
      errDateRequired: 'Hedef takvim tarihini seçin.',
    },
    media: {
      attachments: 'Ekler',
      attachBtn: 'Medya / Dosya Ekle',
      pickDeviceMediaBtn: 'Cihazdan Video/Ses Seç',
      addLinkBtn: 'Bağlantı Ekle',
      linkUrlPlaceholder: 'YouTube, TikTok, Instagram, X bağlantısı yapıştırın...',
      linkTitlePlaceholder: 'İsteğe bağlı başlık...',
      saveLinkBtn: 'Ekle',
      invalidLinkError: 'Geçerli bir bağlantı girin (örn. https://youtube.com/... veya instagram.com/...).',
      openExternalLink: 'Bağlantıyı Aç',
      autoplayHint: 'Uygulama içi oynatıcı hazır. Platform engellerse bağlantıyı dışarıda açın.',
      directOpenHint: 'Onay istemeden doğrudan açılır.',
      emptyHint: 'GIF, fotoğraf, ses, video veya sosyal medya bağlantıları (YouTube, TikTok, Instagram, X) ekleyin.',
      fileTooLargeError: (name, maxMb) => `"${name}" dosyası ${maxMb} MB depolama sınırını aşıyor.`,
      readError: (name) => `"${name}" eklenemedi.`,
      triggerLabel: 'Oynatma zamanı',
      triggerFilterAll: 'Tümü',
      triggerAlways: 'Her zaman / Başlat',
      triggerSuccess: 'Başarılı Olunca',
      triggerFailure: 'Başarısız Olunca',
      videoBadge: 'VİDEO',
      audioBadge: 'SES',
      gifBadge: 'GIF',
      imageBadge: 'GÖRSEL',
      linkBadge: 'BAĞLANTI',
      closePreview: 'Medya önizlemesini kapat',
      outcomeSuccessTitle: 'Başarıyla Tamamlandı',
      outcomeFailureTitle: 'Görev Başarısız İşaretlendi',
      outcomeSuccessSubtitle: (t) => `"${t}" için tamamlama medyası oynatılıyor`,
      outcomeFailureSubtitle: (t) => `"${t}" için başarısızlık medyası oynatılıyor`,
      noOutcomeMedia: 'Bu sonuç için eklenmiş medya yok.',
      closeOutcomeModal: 'Kapat',
      playInNotificationScreen: 'Bildirim Ekranından Açıldı',
      previousItem: 'Önceki',
      nextItem: 'Sonraki',
      openMedia: 'Aç',
      mediaCount: (n) => `${n} medya`,
    },
    settings: {
      title: 'Görünüm, Dil ve Bildirimler',
      surfaceMode: 'Tema Modu',
      lightMode: 'Açık Mod',
      darkMode: 'Koyu Mod',
      colorTheme: 'Renk Teması',
      languageLabel: 'Uygulama Dili',
      languageHint: 'Çalışma alanı dilini değiştirin (İngilizce, Türkçe, Kürtçe Kurmancî)',
      soundTitle: 'Hafif Ses Geri Bildirimi',
      soundHint: 'Tıklama, tamamlama ve başarısızlık durumlarında yumuşak tonlar',
      volume: 'Ses Düzeyi',
      notificationsTitle: 'Bildirimler ve Önceden Hatırlatma',
      notificationsHint: 'Planlı saatten önce ve tam saatinde sistem + uygulama içi uyarılar',
      permissionStatusLabel: 'Tarayıcı / Uygulama İzni',
      statusGranted: 'İzin Verildi ve Aktif',
      statusDenied: 'Uygulama Bilgisi / Tarayıcıda Engelli',
      statusDefault: 'Henüz İzin İstenmedi',
      statusUnsupported: 'Yalnızca Uygulama İçi Uyarılar',
      enableSystemPermission: 'Bildirim İznini Etkinleştir',
      blockedGuideTitle: 'Bildirimler tarayıcı veya cihaz ayarlarında engellenmiş',
      blockedGuideBody:
        'Site Ayarları veya Android Uygulama Bilgisi > Bildirimler bölümünden izni Açık yapıp sayfayı yenileyin.',
      exactAlarmLabel: 'Tam Zamanlı Alarmlar (Android)',
      exactAlarmReady: 'İzin Verildi',
      exactAlarmNeedsAction: 'İzin Gerekli',
      openExactAlarmSettings: 'Tam Zamanlı Alarmlara İzin Ver',
      nativeScheduleSummary: (count) => `${count} yaklaşan arka plan hatırlatıcısı senkronize edildi`,
      advanceNoticeLabel: 'Varsayılan Önceden Bildirim',
      advanceNoticeHint: 'Her rutin, takvim etkinliği veya alt görevden önce erken uyarı gönder',
      advanceOff: 'Kapalı (Yalnızca tam saat)',
      previewExactReminder: 'Tam Saat Bildirimini Test Et',
      previewAdvanceReminder: 'Önceden Bildirimi Test Et',
      openNotificationScreen: 'Bildirim Ekranını Aç',
      customAlarmTitle: 'Döngülü Bildirim Sesi',
      customAlarmHint: 'Başarılı, Başarısız veya Kapat seçilene kadar çalacak özel bir ses dosyası seçin',
      customAlarmSelect: 'Ses Dosyası Seç',
      customAlarmClear: 'Varsayılanı Kullan',
      customAlarmDefault: 'Varsayılan sistem alarm sesi',
      overlayPermissionLabel: 'Yüzen Pencere İzni (Ekran Üstü)',
      overlayPermissionGranted: 'İzin Verildi',
      overlayPermissionMissing: 'İzin Gerekli',
      overlayPermissionGrant: 'İzin Ver',
      overlayPermissionHint: 'Bildirimlerden sonra video/YouTube medyasını sürüklenebilir yüzen pencerede oynatır',
      restoreSampleData: 'Örnek verileri geri yükle',
      installApp: 'Uygulamayı Yükle',
      installOnIos: "iOS'a Yükle",
      iosTitle: "iPhone / iPad'e Yükle",
      iosSteps1: '1. Safari araç çubuğundaki Paylaş düğmesine dokunun.',
      iosSteps2: '2. Aşağı kaydırıp Ana Ekrana Ekle seçeneğine dokunun.',
      close: 'Kapat',
    },
    notifications: {
      screenTitle: 'Bildirim Ekranı',
      activeTab: 'Aktif Uyarılar',
      upcomingTab: 'Bugün Yaklaşanlar',
      noActiveAlerts: 'Şu anda aktif uyarı yok',
      noActiveAlertsHint: 'Önceden ve tam saatli plan uyarıları sonuç medyasıyla burada görünür.',
      noUpcomingToday: 'Bugün için bekleyen saatli hatırlatıcı kalmadı.',
      reminderPrefix: 'Hatırlatma',
      advanceTag: (m) => `${m} dk kala`,
      exactTag: 'Tam saat',
      subtaskTag: 'Alt görev',
      markDone: 'Başarılı',
      startAction: 'Başlat',
      markFailed: 'Başarısız',
      dismiss: 'Kapat',
      dismissAll: 'Tümünü Temizle',
      openTask: 'İncele',
      outcomeMediaHeading: 'Sonuç Medyası Oynatıcı',
      clearOutcomePreview: 'Oynatmayı temizle',
      startedFloatingTitle: 'Başlatıldı',
      failedFloatingTitle: 'Başarısız',
      floatingWindowTitle: 'Yüzen Pencere',
      openInFloatingWindow: 'Yüzen Pencere',
      minimizeWindow: 'Küçült',
      expandWindow: 'Genişlet',
      restoreWindow: 'Büyüt',
      dragToMove: 'Taşımak için sürükle',
      selectedForNotification: 'Seçili',
      systemNotificationSuccessTitle: (t) => `Başarılı: ${t}`,
      systemNotificationAdvanceTitle: (m, t) => `${m} dk kaldı: ${t}`,
      systemNotificationExactTitle: (t) => `Şimdi: ${t}`,
      storageWarningDismiss: 'Depolama uyarısını kapat',
      channelRemindersName: 'Görev ve Rutin Hatırlatıcıları',
      channelRemindersDesc: 'Planlı erken ve tam saatli bildirimler',
      channelOutcomesName: 'Tamamlama Geri Bildirimi',
      channelOutcomesDesc: 'Görev tamamlandığında gönderilen bildirimler',
    },
    categories: {
      'Care & Health': 'Bakım ve Sağlık',
      Focus: 'Odak',
      Movement: 'Hareket',
      Home: 'Ev',
      Admin: 'Yönetim',
      Personal: 'Kişisel',
      Health: 'Sağlık',
    },
    accents: {
      indigo: 'Çivit',
      sage: 'Adaçayı Yeşili',
      ochre: 'Kehribar',
      cobalt: 'Okyanus Mavisi',
      rose: 'Gül Kurusu',
      graphite: 'Grafit',
    },
    frequencies: {
      daily: 'Günlük',
      custom_days: 'Özel Günler',
      weekly_target: 'Haftalık Kota',
      monthly_target: 'Aylık Kota',
      specific_date: 'Belirli Tarih',
    },
    weekdaysShortMonFirst: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
    weekdaysShortSunFirst: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
    monthsLong: [
      'Ocak',
      'Şubat',
      'Mart',
      'Nisan',
      'Mayıs',
      'Haziran',
      'Temmuz',
      'Ağustos',
      'Eylül',
      'Ekim',
      'Kasım',
      'Aralık',
    ],
    monthsShort: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
    frequencySummary: {
      daily: 'Günlük',
      noDays: 'Gün yok',
      perWeek: (n) => `Haftada ${n} kez`,
      perMonth: (n) => `Ayda ${n} kez`,
      scheduledDate: (d) => `Plan: ${d}`,
      scheduledFallback: 'Belirli tarih',
      timesPerDay: (n) => `Günde ${n} kez`,
      thisWeek: 'bu hafta',
      thisMonth: 'bu ay',
    },
  },

  ku: {
    appName: 'Îro Dîsa',
    nav: {
      today: 'Îro',
      calendar: 'Salname',
      routines: 'Rûtîn',
      themes: 'Dirb',
      alerts: 'Agahdarî',
      themesAndAudio: 'Mîheng & Dirb',
    },
    header: {
      todayPrefix: 'Îro',
      calendarTitle: 'Salname û Planên Pêşerojê',
      routinesTitle: 'Rûtîn û Armancên Demî',
      newTask: 'Erkê Nû',
      enableNotifications: 'Agahdariyan Çalak Bike',
      notificationsActive: 'Agahdarî Çalak in',
      openNotificationScreen: 'Ekrana Agahdariyê',
    },
    sidebar: {
      todaysReminders: 'Bîranînên Îro',
      allRemindersDone: 'Hemû bîranînên çalak ên îro temam bûn.',
      dark: 'Tarî',
      light: 'Ronî',
      language: 'Ziman',
    },
    today: {
      completedMetric: 'Temambûyî',
      todayLabel: 'Îro',
      slotsChecked: 'Beşên Demê',
      periodQuotas: 'Kotayên Demê',
      metSuffix: 'temam',
      upcomingPlans: 'Planên Pêş',
      previousWeek: 'Hefteya berê',
      nextWeek: 'Hefteya bê',
      scheduleFor: 'Bernameya bo',
      planForThisDay: 'Bo vê rojê plan bike',
      noFixedTasks: 'Bo vê rojê tu erkên sabît nînin:',
      noFixedTasksHint: 'Bo destpêkirinê rûtînek, edeteke rojane an planeke tarîxî lê zêde bike.',
      createTask: 'Erk Biafirîne',
      flexibleQuotasTitle: 'Kotayên Nerm ên Heftane û Mehane',
      flexibleQuotasHint: 'Bo ku li ser armancê were hesibandin di her rojê de nîşan bike',
      notes: 'Nîşe',
      saved: 'Tomarkirî',
      doneRatio: 'temam',
      subtasksProgress: 'binerk',
      subtasksTitle: 'Binerk',
      markSuccess: 'Serkeftî',
      markFail: 'Biserneket',
      markIncomplete: 'Sifir bike',
      failedBadge: 'Biserneket',
      completedBadge: 'Temam bû',
      pendingBadge: 'Li bendê ye',
      advanceLabel: (m) => `${m} xulek berê`,
    },
    calendar: {
      selectedDate: 'Roja Hilbijartî',
      planForDate: 'Bo Rojê Plan Bike',
      noScheduledItems: 'Di vê rojê de tu tiştê plankirî nîne',
      noScheduledHint: 'Bo zêdekirina bûyer an erkekê bi agahdarî "Bo Rojê Plan Bike" bi kar bîne.',
      todayBtn: 'Îro',
      prevMonth: 'Meha berê',
      nextMonth: 'Meha bê',
    },
    routines: {
      searchPlaceholder: 'Li erk, rûtîn an nîşeyan bigere...',
      filterAll: 'Hemû',
      filterDaily: 'Rojane',
      filterCustom: 'Rojên Taybet',
      filterQuotas: 'Heftane & Mehane',
      filterDated: 'Planên Tarîxî',
      noMatches: 'Tu rûtîn an erk li gorî fîltreya te nehatin dîtin',
      noMatchesHint: 'Lêgerîna xwe biguherîne an rûtîneke nû ya dubarekirî biafirîne.',
      newRoutine: 'Rûtîna Nû',
      habitLabel: 'Edet',
      taskLabel: 'Erk',
      targetPrefix: 'Armanc',
      todayPrefix: 'Îro',
      loggedToday: 'Îro Temam Bû',
      logToday: 'Temam Bike',
      failedToday: 'Îro Biserneket',
      deleteBtn: 'Jê bibe',
      cancelBtn: 'Betal bike',
    },
    inspector: {
      emptyTitle: 'Bo lêkolînê erkekî an rûtînekê hilbijêre',
      emptyHint: 'Nîşe, binerk, medyaya encamê û tomarên demê bibîne bo:',
      edit: 'Biguhêre',
      delete: 'Jê bibe',
      confirm: 'Erê bike',
      cancel: 'Betal bike',
      progressFor: 'Pêşveçûn bo',
      slotsUnit: 'beş',
      templateQuota: 'Kotaya demê',
      outcomeActions: 'Encama Rojê',
      markSuccess: 'Temam bû',
      markFailed: 'Biserneket',
      generalNotes: 'Nîşeyên Giştî',
      generalNotesPlaceholder: 'Rêbername, lînk an agahiyên giştî lê zêde bike...',
      taskMedia: 'Medyaya Erkê û Klîbên Encamê',
      subtasksSection: 'Binerk',
      addSubtaskPlaceholder: 'Gava binerkê lê zêde bike...',
      addSubtaskTimePlaceholder: 'Dem',
      addSubtaskBtn: 'Lê zêde bike',
      subtaskMediaLabel: 'Medyaya Binerkê',
      noSubtasksHint: 'Vî erkî bike gavên biçûktir bi dema bîranînê û medyaya vebijarkî.',
      timeSlotLogs: 'Tomarên Beşên Demê',
      slotSingular: 'beş',
      slotPlural: 'beş',
      alertActive: 'Agahdarî',
      alertMuted: 'Bêdeng',
      slotNotePlaceholder: (time) => `Nîşe bo rûniştina ${time}...`,
      slotMediaLabel: (i) => `Medya û Lînkên Rojane yên Beşa ${i}`,
      slotTemplateMediaLabel: (i) => `Medya û Lînkên Dubare yên Beşa ${i}`,
      slotTemplateFallbackHint: 'Bo vê saetê tê lîstin; heke vala bimîne medyaya giştî ya erkê tê lîstin.',
      previewOutcomeMedia: 'Medyaya Encamê Bide Lîstin',
    },
    form: {
      editTitle: (t) => `"${t}" Biguhêre`,
      createTitle: 'Erk an Edet Biafirîne',
      nameLabel: 'Navê Erk an Edetê',
      namePlaceholder: 'Mînak: Sonda, Xwendina Êvarê, Avvexwarin',
      entryType: 'Cureyê Tomarê',
      habitType: 'Edet / Rûtîn',
      taskType: 'Erk / Plan',
      category: 'Kategorî',
      frequencyLabel: 'Dubarebûn û Rêgeza Salnameyê',
      selectDaysHint: 'Rojên çalak ên hefteyê hilbijêre',
      flexibleTarget: 'Hejmara Armanca Nerm',
      flexibleTargetWeekly: 'Di nav hefteyê de di her rojan de temam bike',
      flexibleTargetMonthly: 'Di nav mehê de di her rojan de temam bike',
      scheduledDate: 'Dîroka Plankirî',
      repetitionsLabel: 'Dubareyên Rojane û Bîranînên Demî',
      repetitionsHint: 'Diyar bike ku di rojê de çend caran û kîjan saetan bîranîn were şandin',
      slotLabelPlaceholder: 'Etîketa vebijarkî (Mînak: Sibeh)',
      slotMediaLabel: (i) => `Medya û Lînkên Beşa #${i}`,
      slotMediaFallbackHint: 'Tenê bo vê saetê tê lîstin; heke vala bimîne medya û lînkên giştî tên lîstin.',
      remind: 'Bîr bîne',
      muted: 'Bêdeng',
      advanceOverrideLabel: 'Agahdariya Pêşwext',
      advanceOverrideHint: 'Ji bilî dema rast, berî wextê jî agahdarî bişîne',
      useGlobalAdvance: 'Mîhenga giştî bi kar bîne',
      noAdvance: 'Tenê di wextê xwe de',
      minutesBefore: (m) => `${m} xulek berê`,
      subtasksTitle: 'Binerk û Bîranînên Gavan',
      subtasksHint: 'Binerkan bi saeta bîranînê û medya (GIF, wêne, deng, vîdyo, lînkên medya civakî) lê zêde bike',
      subtaskTitlePlaceholder: 'Sernavê binerkê...',
      addSubtask: 'Binerk Lê Zêde Bike',
      subtaskMedia: 'Medyaya Binerkê',
      generalNotes: 'Nîşeyên Giştî',
      generalNotesPlaceholder: 'Rêbername, lîsteya kontrolê an naverok...',
      generalMediaTitle: 'Medya û Lînkên Giştî (Her tim / Standard)',
      successMediaTitle: 'Medya û Lînkên Serkeftinê (Dema temam bibe tê lîstin)',
      failureMediaTitle: 'Medya û Lînkên Biserneketinê (Dema bisernekeve tê lîstin)',
      cancel: 'Betal bike',
      saveChanges: 'Guhertinan Tomar Bike',
      createEntry: 'Tomar Biafirîne',
      errNameRequired: 'Ji kerema xwe navekî bo vî erkî an edetî binivîse.',
      errDaysRequired: 'Bi kêmanî rojeke hefteyê hilbijêre.',
      errDateRequired: 'Dîroka armancê ya salnameyê hilbijêre.',
    },
    media: {
      attachments: 'Pêvek',
      attachBtn: 'Medya / Pel Lê Zêde Bike',
      pickDeviceMediaBtn: 'Ji Cîhazê Vîdyo/Deng Hilbijêre',
      addLinkBtn: 'Lînk Lê Zêde Bike',
      linkUrlPlaceholder: 'Lînka YouTube, TikTok, Instagram, X pêve bike...',
      linkTitlePlaceholder: 'Sernavê vebijarkî...',
      saveLinkBtn: 'Lê zêde bike',
      invalidLinkError: 'Lînkeke derbasdar binivîse (mînak: https://youtube.com/... an instagram.com/...).',
      openExternalLink: 'Lînkê Veke',
      autoplayHint: 'Lîstikvana nav-sepanê amade ye. Heke platform asteng bike lînkê li derve veke.',
      directOpenHint: 'Bêyî erêkirinê rasterast tê vekirin.',
      emptyHint: 'GIF, wêne, deng, vîdyo an lînkên medya civakî (YouTube, TikTok, Instagram, X) lê zêde bike.',
      fileTooLargeError: (name, maxMb) => `Pelê "${name}" ji sînorê hilanînê yê ${maxMb} MB derbas dibe.`,
      readError: (name) => `"${name}" nehate lêzêdekirin.`,
      triggerLabel: 'Dema lîstinê',
      triggerFilterAll: 'Hemû',
      triggerAlways: 'Her tim / Destpêk',
      triggerSuccess: 'Li ser Serkeftinê',
      triggerFailure: 'Li ser Biserneketinê',
      videoBadge: 'VÎDYO',
      audioBadge: 'DENG',
      gifBadge: 'GIF',
      imageBadge: 'WÊNE',
      linkBadge: 'LÎNK',
      closePreview: 'Pêşdîtina medyayê bigire',
      outcomeSuccessTitle: 'Bi Serkeftî Temam Bû',
      outcomeFailureTitle: 'Erk Wek Biserneket Hate Nîşankirin',
      outcomeSuccessSubtitle: (t) => `Medyaya serkeftinê bo "${t}" tê lîstin`,
      outcomeFailureSubtitle: (t) => `Medyaya biserneketinê bo "${t}" tê lîstin`,
      noOutcomeMedia: 'Bo vê encamê tu medya nehatiye lêzêdekirin.',
      closeOutcomeModal: 'Bigire',
      playInNotificationScreen: 'Ji Ekrana Agahdariyê Vebû',
      previousItem: 'Berê',
      nextItem: 'Pêş',
      openMedia: 'Veke',
      mediaCount: (n) => `${n} medya`,
    },
    settings: {
      title: 'Xuyang, Ziman û Agahdarî',
      surfaceMode: 'Moda Rûkarê',
      lightMode: 'Moda Ronî',
      darkMode: 'Moda Tarî',
      colorTheme: 'Dirbê Rengîn',
      languageLabel: 'Zimanê Sepanê',
      languageHint: 'Zimanê xebatê biguherîne (Îngilîzî, Tirkî, Kurdî Kurmancî)',
      soundTitle: 'Dengê Nerm ê Têkiliyan',
      soundHint: 'Dengên sivik li ser klîk, temamkirin û biserneketinê',
      volume: 'Asta Deng',
      notificationsTitle: 'Agahdarî û Bîranînên Pêşwext',
      notificationsHint: 'Hişyariyên pergalê û nav-sepanê berî wextê û di wextê rast de',
      permissionStatusLabel: 'Destûra Gerok / Sepanê',
      statusGranted: 'Destûr Hate Dayîn û Çalak e',
      statusDenied: 'Di Agahiyên Sepanê / Gerokê de Astengkirî ye',
      statusDefault: 'Hîn Nehatiye Xwestin',
      statusUnsupported: 'Tenê Hişyariyên Nav-Sepanê',
      enableSystemPermission: 'Destûra Agahdariyê Çalak Bike',
      blockedGuideTitle: 'Agahdarî di mîhengên gerok an cîhazê de hatine astengkirin',
      blockedGuideBody:
        'Herin Mîhengên Malperê an Agahiyên Sepana Android > Agahdarî û destûrê bikin Erê, paşê rûpelê nû bikin.',
      exactAlarmLabel: 'Alarmên Dema Rast (Android)',
      exactAlarmReady: 'Destûr Hate Dayîn',
      exactAlarmNeedsAction: 'Destûr Pêwîst e',
      openExactAlarmSettings: 'Destûrê Bide Alarmên Rast',
      nativeScheduleSummary: (count) => `${count} bîranînên paşrûyê yên pêş hatin hevdemkirin`,
      advanceNoticeLabel: 'Bîranîna Pêşwext a Standard',
      advanceNoticeHint: 'Berî her rûtîn, bûyera salnameyê an binerkê hişyariyeke pêşwext bişîne',
      advanceOff: 'Girtî (Tenê di wextê rast de)',
      previewExactReminder: 'Bîranîna Wextê Rast Biceribîne',
      previewAdvanceReminder: 'Bîranîna Pêşwext Biceribîne',
      openNotificationScreen: 'Ekrana Agahdariyê Veke',
      customAlarmTitle: 'Dengê Agahdariya Dubarekirî',
      customAlarmHint: 'Pelekî dengê taybet ji cîhazê hilbijêre ku heta Serkeftî, Biserneket an Bigire biçe berdewam lêde',
      customAlarmSelect: 'Pelê Deng Hilbijêre',
      customAlarmClear: 'Standard Bi Kar Bîne',
      customAlarmDefault: 'Dengê alarmê yê standard',
      overlayPermissionLabel: 'Destûra Pencereya Şemitok (Ser Ekranê)',
      overlayPermissionGranted: 'Destûr Hate Dayîn',
      overlayPermissionMissing: 'Destûr Pêwîst e',
      overlayPermissionGrant: 'Destûrê Bide',
      overlayPermissionHint: 'Piştî agahdariyan vîdyo/YouTube di pencereyeke şemitok de dide lîstin',
      restoreSampleData: 'Daneyên mînak vegerîne',
      installApp: 'Sepanê Saz Bike',
      installOnIos: 'Li ser iOS Saz Bike',
      iosTitle: 'Li ser iPhone / iPad Saz Bike',
      iosSteps1: '1. Di darika Safari de bişkoka Parvekirinê bitikîne.',
      iosSteps2: '2. Dakêşe jêr û "Li Ekrana Sereke Zêde Bike" bitikîne.',
      close: 'Bigire',
    },
    notifications: {
      screenTitle: 'Ekrana Agahdariyê',
      activeTab: 'Hişyariyên Çalak',
      upcomingTab: 'Îro yên Pêş',
      noActiveAlerts: 'Niha tu hişyariyên çalak nînin',
      noActiveAlertsHint: 'Hişyariyên pêşwext û yên wextê rast dê li vir bi medyaya encamê re xuya bibin.',
      noUpcomingToday: 'Bo îro tu bîranînên demî yên li bendê neman.',
      reminderPrefix: 'Bîranîn',
      advanceTag: (m) => `${m} xul berê`,
      exactTag: 'Wextê rast',
      subtaskTag: 'Binerk',
      markDone: 'Serkeftî',
      startAction: 'Dest pê bike',
      markFailed: 'Biserneket',
      dismiss: 'Bigire',
      dismissAll: 'Hemûyan Paqij Bike',
      openTask: 'Bibîne',
      outcomeMediaHeading: 'Lîstikvana Medyaya Encamê',
      clearOutcomePreview: 'Lîstinê paqij bike',
      startedFloatingTitle: 'Hate destpêkirin',
      failedFloatingTitle: 'Biserneket',
      floatingWindowTitle: 'Pencereya Şemitok',
      openInFloatingWindow: 'Pencereya Şemitok',
      minimizeWindow: 'Biçûk bike',
      expandWindow: 'Fireh bike',
      restoreWindow: 'Mezin bike',
      dragToMove: 'Bikişîne bo livandinê',
      selectedForNotification: 'Hilbijartî',
      systemNotificationSuccessTitle: (t) => `Serkeftî: ${t}`,
      systemNotificationAdvanceTitle: (m, t) => `Piştî ${m} xulekan: ${t}`,
      systemNotificationExactTitle: (t) => `Niha: ${t}`,
      storageWarningDismiss: 'Hişyariya hilanînê bigire',
      channelRemindersName: 'Bîranînên Erk û Rûtînan',
      channelRemindersDesc: 'Hişyariyên pêşwext û yên wextê rast',
      channelOutcomesName: 'Bersiva Temamkirinê',
      channelOutcomesDesc: 'Agahdarî dema erk temam dibin',
    },
    categories: {
      'Care & Health': 'Lênihêrîn û Tenduristî',
      Focus: 'Balkêşî',
      Movement: 'Livîn',
      Home: 'Mal',
      Admin: 'Rêveberî',
      Personal: 'Kesane',
      Health: 'Tenduristî',
    },
    accents: {
      indigo: 'Şînê Nîl',
      sage: 'Keskê Merîyê',
      ochre: 'Zerê Kehrebar',
      cobalt: 'Şînê Okyanûsê',
      rose: 'Sorê Gulê',
      graphite: 'Grafît',
    },
    frequencies: {
      daily: 'Rojane',
      custom_days: 'Rojên Taybet',
      weekly_target: 'Kotaya Heftane',
      monthly_target: 'Kotaya Mehane',
      specific_date: 'Dîroka Taybet',
    },
    weekdaysShortMonFirst: ['Duş', 'Sêş', 'Çar', 'Pên', 'În', 'Şem', 'Yek'],
    weekdaysShortSunFirst: ['Yek', 'Duş', 'Sêş', 'Çar', 'Pên', 'În', 'Şem'],
    monthsLong: [
      'Rêbendan',
      'Reşemî',
      'Adar',
      'Avrêl',
      'Gulan',
      'Pûşper',
      'Tîrmeh',
      'Tebax',
      'Îlon',
      'Cotmeh',
      'Mijdar',
      'Berfanbar',
    ],
    monthsShort: ['Rêb', 'Reş', 'Ada', 'Avr', 'Gul', 'Pûş', 'Tîr', 'Teb', 'Îlo', 'Cot', 'Mij', 'Ber'],
    frequencySummary: {
      daily: 'Rojane',
      noDays: 'Tu roj nîne',
      perWeek: (n) => `Hefteyê ${n} car`,
      perMonth: (n) => `Mehê ${n} car`,
      scheduledDate: (d) => `Plankirî: ${d}`,
      scheduledFallback: 'Dîroka plankirî',
      timesPerDay: (n) => `${n}x/roj`,
      thisWeek: 'vê hefteyê',
      thisMonth: 'vê mehê',
    },
  },
};

export function getTranslations(language: AppLanguage): Translations {
  return TRANSLATIONS[language] ?? TRANSLATIONS.en;
}

export function translateCategory(category: string, language: AppLanguage): string {
  return getTranslations(language).categories[category] ?? category;
}

export function translateTriggerOutcome(
  triggerOn: MediaTriggerOutcome | undefined,
  language: AppLanguage
): string {
  const t = getTranslations(language).media;
  if (triggerOn === 'success') return t.triggerSuccess;
  if (triggerOn === 'failure') return t.triggerFailure;
  return t.triggerAlways;
}
