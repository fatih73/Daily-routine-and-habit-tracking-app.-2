export type SystemNotificationState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported'
  | 'native';

export interface NotificationDispatchPayload {
  title: string;
  body: string;
  tag?: string;
  image?: string;
  requireInteraction?: boolean;
  data?: {
    alertId?: string;
    taskId?: string;
    slotId?: string;
    subtaskId?: string;
    dateStr?: string;
  };
  actions?: { action: string; title: string }[];
}

interface CapacitorLocalNotifications {
  checkPermissions?: () => Promise<{ display: string }>;
  requestPermissions?: () => Promise<{ display: string }>;
  schedule?: (opts: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule?: { at: Date };
      extra?: Record<string, unknown>;
    }>;
  }) => Promise<unknown>;
}

function getCapacitorLocalNotifications(): CapacitorLocalNotifications | null {
  if (typeof window === 'undefined') return null;
  const cap = (
    window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: { LocalNotifications?: CapacitorLocalNotifications };
      };
    }
  ).Capacitor;
  if (cap?.Plugins?.LocalNotifications) {
    return cap.Plugins.LocalNotifications;
  }
  return null;
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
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

export function getSystemNotificationState(): SystemNotificationState {
  if (getCapacitorLocalNotifications()) {
    return 'native';
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestSystemNotificationPermission(): Promise<SystemNotificationState> {
  const capLocal = getCapacitorLocalNotifications();
  if (capLocal?.requestPermissions) {
    try {
      const res = await capLocal.requestPermissions();
      return res.display === 'granted' ? 'granted' : 'denied';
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
  const capLocal = getCapacitorLocalNotifications();
  if (capLocal?.schedule) {
    try {
      await capLocal.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2147483647),
            title: payload.title,
            body: payload.body,
            schedule: { at: new Date(Date.now() + 250) },
            extra: payload.data,
          },
        ],
      });
      return true;
    } catch {
      // Fall through to web notifications
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  if (Notification.permission !== 'granted') {
    return false;
  }

  // Prefer ServiceWorkerRegistration.showNotification so mobile Chrome, PWA & action buttons work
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
