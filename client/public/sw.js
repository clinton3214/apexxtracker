// Service Worker for Apexx Tracker Web Push & browser notifications
// Works on Android Chrome, Desktop browsers, and iOS 16.4+ PWAs installed to Home Screen.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Receive real server-side Web Push messages even when the app is completely closed
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: 'Apexx Tracker', body: event.data.text() };
    }
  }

  const title = data.title || 'Apexx Tracker';
  const options = {
    body: data.body || 'Time for your hourly check-in.',
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/favicon.png',
    tag: data.tag || 'apexx-hourly',
    renotify: true,
    data: { url: data.url || '/' }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Handle clicking a notification -> focus existing app window or open it
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if (client.url && !client.url.endsWith(targetUrl) && 'navigate' in client) {
            return client.navigate(targetUrl).catch(() => {});
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
