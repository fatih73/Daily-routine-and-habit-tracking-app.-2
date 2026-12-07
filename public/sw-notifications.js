/* Îro Dîsa Notification Service Worker Script */
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'SHOW_NOTIFICATION') return;

  const payload = data.payload || {};
  const title = payload.title || 'Îro Dîsa';
  const options = {
    body: payload.body || '',
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    image: payload.image || undefined,
    tag: payload.tag || undefined,
    renotify: true,
    requireInteraction: Boolean(payload.requireInteraction),
    data: payload.data || {},
    actions: Array.isArray(payload.actions) ? payload.actions : [],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action || 'open';
  const data = notification.data || {};
  notification.close();

  const params = new URLSearchParams();
  if (action === 'start' || action === 'complete' || action === 'fail' || action === 'open') {
    params.set('notifAction', action);
  }
  if (data.taskId) params.set('taskId', String(data.taskId));
  if (data.slotId) params.set('slotId', String(data.slotId));
  if (data.subtaskId) params.set('subtaskId', String(data.subtaskId));
  if (data.dateStr) params.set('dateStr', String(data.dateStr));
  if (data.alertId) params.set('alertId', String(data.alertId));

  const targetUrl = `/${params.toString() ? `?${params.toString()}` : ''}`;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({
              type: 'NOTIFICATION_ACTION',
              action,
              data,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
