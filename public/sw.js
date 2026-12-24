self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: '🔔 មានការកម្មង់ថ្មី! (ហាងខ្មែរ)',
    body: 'អតិថិជនបានបញ្ជាទិញទំនិញ — ចុចដើម្បីមើលឈ្មោះ & វិក្កយបត្រ',
    url: '/',
    tag: 'hkk-order',
  };
  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {
    // fallback defaults
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/app-logo.png',
      badge: '/app-logo.png',
      vibrate: [250, 100, 250, 100, 350],
      tag: data.tag || 'hkk-order',
      renotify: true,
      requireInteraction: true,
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
