import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  Globe,
  Layers,
  Moon,
  Music,
  RotateCcw,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AccentThemeId, AppPreferences } from '../types/planner';
import { playCompletionChime, playSubtleClick } from '../utils/sound';
import { getTranslations, LANGUAGE_OPTIONS } from '../i18n/translations';
import {
  checkExactAlarmPermission,
  ExactAlarmState,
  getSystemNotificationState,
  openExactAlarmSettings,
  refreshSystemNotificationState,
  requestSystemNotificationPermission,
  SystemNotificationState,
} from '../utils/notifications';
import {
  checkNativePermissionsStatus,
  clearCustomAlarmSoundNative,
  getCustomAlarmSoundNative,
  isNativeAndroidBridgeAvailable,
  pickCustomAlarmSoundNative,
  requestNativeOverlayPermission,
} from '../utils/nativeAndroidBridge';
import { saveMediaBlob } from '../utils/mediaStore';
import { readFileAsDataUrl } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface ThemeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  preferences: AppPreferences;
  onUpdatePreferences: (next: AppPreferences) => void;
  onResetDemoData: () => void;
  onTestReminder: (kind?: 'exact' | 'advance') => void;
  onOpenNotificationScreen: () => void;
  nativeScheduledCount?: number;
}

const ACCENT_IDS: { id: AccentThemeId; swatch: string }[] = [
  { id: 'indigo', swatch: '#3730a3' },
  { id: 'sage', swatch: '#0f766e' },
  { id: 'ochre', swatch: '#b45309' },
  { id: 'cobalt', swatch: '#0369a1' },
  { id: 'rose', swatch: '#be123c' },
  { id: 'graphite', swatch: '#27272a' },
];

const ADVANCE_OPTIONS = [0, 5, 10, 15, 30, 60];

export const ThemeSettingsModal: React.FC<ThemeSettingsModalProps> = ({
  isOpen,
  onClose,
  preferences,
  onUpdatePreferences,
  onResetDemoData,
  onTestReminder,
  onOpenNotificationScreen,
  nativeScheduledCount = 0,
}) => {
  const [permState, setPermState] = useState<SystemNotificationState>(() =>
    getSystemNotificationState()
  );
  const [exactAlarmState, setExactAlarmState] =
    useState<ExactAlarmState>('unsupported');
  const [overlayGranted, setOverlayGranted] = useState<boolean | null>(null);
  const webAudioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void refreshSystemNotificationState().then((next) => {
      if (active) setPermState(next);
    });
    void checkExactAlarmPermission().then((next) => {
      if (active) setExactAlarmState(next);
    });
    if (isNativeAndroidBridgeAvailable()) {
      void checkNativePermissionsStatus().then((status) => {
        if (active && status) {
          setOverlayGranted(status.overlayGranted);
        }
      });
      void getCustomAlarmSoundNative().then((sound) => {
        if (
          active &&
          sound.uri &&
          (sound.uri !== preferences.customAlarmSoundUri ||
            sound.name !== preferences.customAlarmSoundName)
        ) {
          onUpdatePreferences({
            ...preferences,
            customAlarmSoundUri: sound.uri,
            customAlarmSoundName: sound.name || undefined,
          });
        }
      });
    } else {
      setOverlayGranted(null);
    }
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const t = getTranslations(preferences.language);

  const handleToggleNotifications = async () => {
    playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
    if (!preferences.notificationsEnabled) {
      const nextState = await requestSystemNotificationPermission();
      setPermState(nextState);
      onUpdatePreferences({
        ...preferences,
        notificationsEnabled: true,
      });
    } else {
      onUpdatePreferences({
        ...preferences,
        notificationsEnabled: false,
      });
    }
  };

  const handleExplicitRequestPermission = async () => {
    playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
    const nextState = await requestSystemNotificationPermission();
    setPermState(nextState);
    if (nextState === 'granted' || nextState === 'native') {
      onUpdatePreferences({
        ...preferences,
        notificationsEnabled: true,
      });
    }
  };

  const handleRequestOverlayPermission = async () => {
    playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
    const next = await requestNativeOverlayPermission();
    if (next) {
      setOverlayGranted(next.overlayGranted);
    }
  };

  const handleSelectCustomAudio = async () => {
    playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
    if (isNativeAndroidBridgeAvailable()) {
      const picked = await pickCustomAlarmSoundNative();
      if (!picked.cancelled && picked.uri) {
        onUpdatePreferences({
          ...preferences,
          customAlarmSoundUri: picked.uri,
          customAlarmSoundName: picked.name || 'Custom Audio',
        });
      }
      return;
    }
    webAudioInputRef.current?.click();
  };

  const handleWebCustomAudioChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      await saveMediaBlob('custom_alarm_sound_v1', dataUrl);
      onUpdatePreferences({
        ...preferences,
        customAlarmSoundUri: 'idb://custom_alarm_sound_v1',
        customAlarmSoundName: file.name,
      });
    } catch {
      // Ignore read errors
    } finally {
      if (webAudioInputRef.current) {
        webAudioInputRef.current.value = '';
      }
    }
  };

  const handleClearCustomAudio = async () => {
    playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
    if (isNativeAndroidBridgeAvailable()) {
      await clearCustomAlarmSoundNative();
    }
    onUpdatePreferences({
      ...preferences,
      customAlarmSoundUri: undefined,
      customAlarmSoundName: undefined,
    });
  };

  const permissionStatusText =
    permState === 'granted' || permState === 'native'
      ? t.settings.statusGranted
      : permState === 'denied'
      ? t.settings.statusDenied
      : permState === 'default'
      ? t.settings.statusDefault
      : t.settings.statusUnsupported;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-settings-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2
            id="theme-settings-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {t.settings.title}
          </h2>
          <button
            type="button"
            onClick={() => {
              playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
              onClose();
            }}
            aria-label={t.settings.close}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Language Switcher: English / Turkish / Northern Kurdish */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.settings.languageLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.settings.languageHint}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = preferences.language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
                      onUpdatePreferences({ ...preferences, language: opt.id });
                    }}
                    className={`px-3 py-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)]'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="block text-xs font-semibold">{opt.nativeName}</span>
                    <span className="block text-[10px] font-mono-num opacity-75 mt-0.5">
                      {opt.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Polarity Switch */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.settings.surfaceMode}
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
                  onUpdatePreferences({ ...preferences, polarity: 'light' });
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  preferences.polarity === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>{t.settings.lightMode}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
                  onUpdatePreferences({ ...preferences, polarity: 'dark' });
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  preferences.polarity === 'dark'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>{t.settings.darkMode}</span>
              </button>
            </div>
          </div>

          {/* Color Theme Swatches */}
          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.settings.colorTheme}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ACCENT_IDS.map((theme) => {
                const isActive = preferences.accent === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      playSubtleClick(
                        preferences.soundEnabled,
                        preferences.soundVolume
                      );
                      onUpdatePreferences({ ...preferences, accent: theme.id });
                    }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-white"
                      style={{ backgroundColor: theme.swatch }}
                      aria-hidden="true"
                    >
                      {isActive && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span className="truncate">{t.accents[theme.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtle Audio Interactions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {preferences.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
                )}
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {t.settings.soundTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.settings.soundHint}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.soundEnabled}
                aria-label={t.settings.soundTitle}
                onClick={() => {
                  const nextEnabled = !preferences.soundEnabled;
                  onUpdatePreferences({
                    ...preferences,
                    soundEnabled: nextEnabled,
                  });
                  if (nextEnabled) {
                    playCompletionChime(true, preferences.soundVolume);
                  }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  preferences.soundEnabled
                    ? 'bg-[var(--accent)]'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    preferences.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {preferences.soundEnabled && (
              <div className="flex items-center gap-3 pl-6">
                <label
                  htmlFor="sound-volume-range"
                  className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap"
                >
                  {t.settings.volume}
                </label>
                <input
                  id="sound-volume-range"
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={preferences.soundVolume}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      soundVolume: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
                <span className="text-xs font-mono-num text-slate-600 dark:text-slate-400 w-9 text-right">
                  {Math.round(preferences.soundVolume * 100)}%
                </span>
              </div>
            )}
          </div>

          {/* Notifications & Advance Reminders */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {t.settings.notificationsTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.settings.notificationsHint}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.notificationsEnabled}
                aria-label={t.settings.notificationsTitle}
                onClick={() => void handleToggleNotifications()}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  preferences.notificationsEnabled
                    ? 'bg-[var(--accent)]'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    preferences.notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Live Browser / App Info Permission Status */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  {permState === 'denied' ? (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                  )}
                  <span>{t.settings.permissionStatusLabel}</span>
                </span>
                <span
                  className={`font-medium ${
                    permState === 'granted' || permState === 'native'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : permState === 'denied'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {permissionStatusText}
                </span>
              </div>

              {permState === 'default' && (
                <button
                  type="button"
                  onClick={() => void handleExplicitRequestPermission()}
                  className="w-full py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium transition-colors cursor-pointer"
                >
                  {t.settings.enableSystemPermission}
                </button>
              )}

              {permState === 'denied' && (
                <div className="text-[11px] text-rose-700 dark:text-rose-300 space-y-0.5 pt-1">
                  <p className="font-semibold">{t.settings.blockedGuideTitle}</p>
                  <p className="opacity-90">{t.settings.blockedGuideBody}</p>
                </div>
              )}

              {exactAlarmState !== 'unsupported' && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    {t.settings.exactAlarmLabel}
                  </span>
                  {exactAlarmState === 'granted' ? (
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {t.settings.exactAlarmReady}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void openExactAlarmSettings()}
                      className="font-medium text-[var(--accent-strong)] dark:text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      {t.settings.openExactAlarmSettings}
                    </button>
                  )}
                </div>
              )}

              {overlayGranted !== null && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <Layers className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span>{t.settings.overlayPermissionLabel}</span>
                    </span>
                    {overlayGranted ? (
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {t.settings.overlayPermissionGranted}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleRequestOverlayPermission()}
                        className="font-medium text-[var(--accent-strong)] dark:text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        {t.settings.overlayPermissionGrant}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.settings.overlayPermissionHint}
                  </p>
                </div>
              )}

              {nativeScheduledCount > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  {t.settings.nativeScheduleSummary(nativeScheduledCount)}
                </p>
              )}
            </div>

            {/* Custom Looping Notification Sound */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <Music className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {t.settings.customAlarmTitle}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.settings.customAlarmHint}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                  {preferences.customAlarmSoundName || t.settings.customAlarmDefault}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={webAudioInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={(e) => void handleWebCustomAudioChange(e)}
                    className="hidden"
                    aria-label={t.settings.customAlarmSelect}
                  />
                  {preferences.customAlarmSoundUri && (
                    <button
                      type="button"
                      onClick={() => void handleClearCustomAudio()}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {t.settings.customAlarmClear}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSelectCustomAudio()}
                    className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium transition-colors cursor-pointer"
                  >
                    {t.settings.customAlarmSelect}
                  </button>
                </div>
              </div>
            </div>

            {/* Advance Notice Minutes */}
            <div className="space-y-1.5">
              <label
                htmlFor="advance-reminder-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.settings.advanceNoticeLabel}
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.settings.advanceNoticeHint}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ADVANCE_OPTIONS.map((mins) => {
                  const active = preferences.advanceReminderMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
                        onUpdatePreferences({
                          ...preferences,
                          advanceReminderMinutes: mins,
                        });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)] dark:text-[var(--accent)]'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {mins === 0 ? t.settings.advanceOff : t.form.minutesBefore(mins)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Test & Utility Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onTestReminder('exact')}
                  className="text-xs font-medium text-[var(--accent-strong)] dark:text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {t.settings.previewExactReminder}
                </button>
                <button
                  type="button"
                  onClick={() => onTestReminder('advance')}
                  className="text-xs font-medium text-[var(--accent-strong)] dark:text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {t.settings.previewAdvanceReminder}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNotificationScreen();
                }}
                className="text-xs font-medium text-slate-700 dark:text-slate-200 hover:underline cursor-pointer"
              >
                {t.settings.openNotificationScreen}
              </button>
            </div>

            <PWAInstallButton language={preferences.language} />

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  playSubtleClick(preferences.soundEnabled, preferences.soundVolume);
                  onResetDemoData();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.settings.restoreSampleData}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
