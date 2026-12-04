const CACHE_NAME = 'learn-computer-v20261204';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json?v=20261204',
  '/icons/icon-192x192.png?v=20261204',
  '/icons/icon-512x512.png?v=20261204',
  '/icons/icon-maskable-512x512.png?v=20261204',
  '/icons/apple-touch-icon-180.png?v=20261204',
  '/icons/favicon-64.png?v=20261204',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  const isFreshPreferred =
    event.request.mode === 'navigate' ||
    reqUrl.pathname.endsWith('/manifest.json') ||
    reqUrl.pathname.startsWith('/icons/');

  if (isFreshPreferred) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((m) => m || caches.match('/'))),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
          return response;
        })
        .catch(() => caches.match('/'));
    }),
  );
});
