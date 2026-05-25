const CACHE_VERSION = 'kaleta-v1';
const RUNTIME_CACHE = 'kaleta-runtime';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/menu.html',
  '/galerie.html',
  '/reservation.html',
  '/contact.html',
  '/style.css',
  '/script.js',
  '/manifest.json',
  '/logo.jpg',
  '/vid.mp4'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      return cache.addAll(CORE_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((k) => {
          if (k !== CACHE_VERSION && k !== RUNTIME_CACHE) return caches.delete(k);
        })
      );
    }).then(() => self.clients.claim())
  );
});

function isNavigationRequest(request) {
  return request.mode === 'navigate' ||
    (request.method === 'GET' && request.headers.get('accept')?.includes('text/html'));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!request || request.method !== 'GET') return;

  const url = new URL(request.url);

  // same-origin only
  if (url.origin !== location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const runtime = await caches.open(RUNTIME_CACHE);

      // Prefer cache for core assets
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;

      // Navigation fallback
      if (isNavigationRequest(request)) {
        const fallback = await cache.match('/index.html');
        try {
          const fresh = await fetch(request);
          runtime.put(request, fresh.clone());
          return fresh;
        } catch {
          return fallback;
        }
      }

      // Runtime caching: cache-first then network update
      try {
        const fresh = await fetch(request);
        // Don't cache opaque/cross-origin; here same-origin so ok.
        runtime.put(request, fresh.clone());
        return fresh;
      } catch {
        const hit = await runtime.match(request, { ignoreSearch: true });
        if (hit) return hit;
        // fallback to core shell if available
        return cache.match('/index.html') || Response.error();
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

