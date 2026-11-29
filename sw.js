// scripts/build.mjs stamps VERSION (a hash of every file) and ASSETS, so any change ships as a new worker.
const VERSION = '9bc559443b4d';
const ASSETS = ["./","./icons/apple-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./js/app.js","./js/cfa.js","./js/content.js","./js/db.js","./js/diet.js","./js/fitness.js","./js/game.js","./js/state.js","./js/ui/cfa.js","./js/ui/diet.js","./js/ui/fitness.js","./js/ui/settings.js","./js/ui/shared.js","./js/ui/stats.js","./js/ui/today.js","./js/util.js","./manifest.webmanifest","./styles.css"];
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
