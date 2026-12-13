// Filled by Vite. Only immutable output files can enter Cache Storage.
const assets = new Set(__ASSETS__.map(file => new URL(file, self.registration.scope).pathname));
const prefix = 'hustorbit-static-';
const version = prefix + '__VERSION__';

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function staticFile(request) {
  const cached = await caches.match(request, { cacheName: version }).catch(() => undefined);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.status === 200 && !response.redirected &&
      !response.headers.get('content-type')?.includes('text/html') &&
      !response.headers.get('cache-control')?.includes('no-store')) {
    const copy = response.clone();
    await caches.open(version).then(cache => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      url.href.startsWith(self.registration.scope + 'api/') || request.headers.has('range')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => new Response(__OFFLINE__, {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    })));
  } else if (!url.search && assets.has(url.pathname)) {
    event.respondWith(staticFile(request));
  }
});
