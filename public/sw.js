/* Lughmani Perfume — Service Worker for Native Mobile & Desktop Push Notifications */

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'New Perfume Order',
    body: 'A customer just placed an order on Lughmani Perfume.',
    url: '/admin/orders',
    tag: 'lughmani-order',
    icon: '/pwa-icon.svg',
    badge: '/pwa-icon.svg'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) data.body = text;
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/pwa-icon.svg',
    badge: data.badge || '/pwa-icon.svg',
    tag: data.tag || 'lughmani-order',
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [250, 100, 250, 100, 400],
    timestamp: data.timestamp || Date.now(),
    data: {
      url: data.url || '/admin/orders',
      orderId: data.orderId || null
    }
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || 'New Perfume Order', options),
      // Also notify any open admin tabs so they can chime immediately
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => {
          if (client.url && client.url.includes('/admin')) {
            client.postMessage({ type: 'LUGHMANI_PUSH_RECEIVED', payload: data });
          }
        });
      })
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/admin/orders';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url && client.url.includes('/admin')) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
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
