/* Background Push & Notification handler for 一日三秋 (FCM compatible) */
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { notification: { title: '一日三秋', body: event.data.text() } };
    }
  }

  const notificationData = payload.notification || {};
  const customData = payload.data || {};

  const title = notificationData.title || customData.title || '一日三秋';
  const body =
    notificationData.body ||
    customData.body ||
    (customData.type === 'INVITATION_ACCEPTED'
      ? 'ACEPTO, SALGAMOS'
      : customData.type === 'WALL_NOTE_ADDED'
        ? 'Dejaron una nueva nota en la pared.'
        : 'Tienes una actualización en 一日三秋.');

  const options = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `tres-otonos-${customData.type || 'notice'}`,
    renotify: true,
    data: {
      url: customData.url || '/',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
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
