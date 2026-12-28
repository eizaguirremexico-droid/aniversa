// Muestra los avisos aunque la app esté cerrada y deja abrirla sin internet.
const CACHE = 'app-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Primero la red; sin ella, lo último que se vio.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname === '/api') return;
  const page = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      if (r.ok) await cache.put(page ? '/' : e.request, r.clone());
      return r;
    } catch (err) {
      const hit = await cache.match(page ? '/' : e.request);
      if (hit) return hit;
      throw err;
    }
  })());
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch {}
  e.waitUntil((async () => {
    // Un solo aviso a la vista: el nuevo reemplaza a los anteriores.
    for (const n of await self.registration.getNotifications()) n.close();
    await self.registration.showNotification(m.title || 'Píldora al día', { body: m.body || '', icon: '/icon-192.png', vibrate: [400, 200, 400] });
    for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage('aviso');
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    return open ? open.focus() : self.clients.openWindow('/');
  })());
});
