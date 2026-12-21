// Service worker de Abstract. Nunca guarda páginas, chats ni respuestas de la API:
// solo archivos estáticos y una pantalla para cuando no hay conexión.
const CACHE = 'abstract-v1';
const OFFLINE = '/offline.html';
const PRECACHE = [OFFLINE, '/icons/icon-192.png'];
const MAX_ENTRIES = 80;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('abstract-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function fromCache(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    const old = keys.filter(key => new URL(key.url).pathname.startsWith('/assets/'));
    await Promise.all(old.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map(key => cache.delete(key)));
  }
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
    return;
  }
  // Los archivos de /assets/ llevan un hash en el nombre: si cambian, cambia la URL.
  if (url.pathname.startsWith('/assets/')) event.respondWith(fromCache(request));
});

// Clic en "Tu respuesta está lista": enfoca la app abierta (sin recargarla) o la abre en ese chat.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const { url = '/', chatId } = event.notification.data || {};
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    const client = clients[0];
    if (!client) return self.clients.openWindow(url);
    await client.focus();
    client.postMessage({ type: 'open-chat', chatId });
  }));
});
