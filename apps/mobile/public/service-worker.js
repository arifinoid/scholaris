/* global self */
/*
 * Scholaris web push service worker.
 *
 * Push-only on purpose: there is no `fetch` listener, so this worker never
 * intercepts navigation or asset requests. It only renders incoming push
 * messages and routes notification taps.
 */

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Scholaris';
  const body = typeof payload.body === 'string' ? payload.body : '';
  const url = typeof payload.url === 'string' && payload.url ? payload.url : '/';

  event.waitUntil(self.registration.showNotification(title, { body, data: { url } }));
});

self.addEventListener('notificationclick', (event) => {
  event.preventDefault();
  event.notification.close();

  const rawUrl = event.notification.data && event.notification.data.url;
  const targetUrl = new URL(
    typeof rawUrl === 'string' && rawUrl ? rawUrl : '/',
    self.location.origin,
  );

  event.waitUntil(openOrFocus(targetUrl.toString()));
});

/**
 * Focuses an existing window on the target URL, navigating it when the URL
 * differs, and opens a new window when the origin has no client yet.
 */
async function openOrFocus(targetUrl) {
  const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const target = new URL(targetUrl);

  for (const client of clientList) {
    if (client.url === targetUrl) {
      return client.focus();
    }
  }

  for (const client of clientList) {
    let clientUrl;
    try {
      clientUrl = new URL(client.url);
    } catch {
      continue;
    }
    if (clientUrl.origin === target.origin) {
      try {
        await client.navigate(targetUrl);
      } catch {
        // A client that cannot be navigated can still be focused.
      }
      return client.focus();
    }
  }

  return self.clients.openWindow(targetUrl);
}
