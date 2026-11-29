// scripts/build.mjs stamps VERSION (a hash of every file) and ASSETS, so any change ships as a new worker.
const VERSION = '__VERSION__';
const ASSETS = ['__ASSETS__'];
const CACHE = `ascend-${VERSION}`;

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the HTTP cache, so a new version can't be filled with stale files.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ascend-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || request.cache === 'no-store' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) =>
      (await cache.match(request, { ignoreSearch: true }))
      || (request.mode === 'navigate' && (await cache.match('./index.html')))
      || fetch(request)),
  );
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
