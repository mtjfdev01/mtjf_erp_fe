/**
 * VAPID push handler for MTJF DMS (imported by Workbox SW).
 * Shares the same subscription endpoints as ChatTask (`/chat/push/*`).
 */
/* eslint-disable no-restricted-globals */
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch (_) {
    try {
      payload = { body: event.data.text() };
    } catch {
      payload = {};
    }
  }

  const title = payload.title || 'MTJF ERP';
  const options = {
    body: payload.body || 'You have a new notification',
    icon: payload.icon || '/icons/icon-192.png',
    badge: payload.badge || '/icons/icon-192.png',
    tag: payload.tag || `dms-${Date.now()}`,
    renotify: payload.renotify !== false,
    data: {
      url: payload.url || '/',
      taskId: payload.taskId || null,
      chatId: payload.chatId || null,
    },
    actions: [{ action: 'open', title: 'Open' }],
  };

  event.waitUntil(
    (async () => {
      if (
        typeof payload.badgeCount === 'number' &&
        self.registration &&
        typeof self.registration.setAppBadge === 'function'
      ) {
        try {
          await self.registration.setAppBadge(payload.badgeCount);
        } catch (_) {
          /* ignore */
        }
      }
      await self.registration.showNotification(title, options);
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  const action = event.action || '';
  if (action && action !== 'open') {
    event.notification.close();
    return;
  }

  event.notification.close();
  const data = event.notification.data || {};
  let targetUrl = data.url || '/';
  if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
    try {
      const parsed = new URL(targetUrl);
      targetUrl = `${parsed.pathname}${parsed.search}${parsed.hash}` || '/';
    } catch (_) {
      targetUrl = '/';
    }
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.postMessage({ type: 'NAVIGATE_TO', url: targetUrl });
          if (typeof client.navigate === 'function') {
            return client.navigate(targetUrl).then(() => client.focus());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
