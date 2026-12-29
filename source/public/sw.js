// BudgetFlow service worker: keeps the app files on the phone so it opens offline.
const CACHE = '__CACHE__';
const FILES = "__FILES__";

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll((Array.isArray(FILES) ? FILES : []).map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Open the newest app when online, the saved copy when offline.
    // Only a good answer replaces the saved copy; on a server error the saved copy is shown.
    e.respondWith(fetch(req).then((r) => {
      if (!r.ok) return caches.match(self.registration.scope).then((hit) => hit || r);
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put(self.registration.scope, copy)); return r;
    }).catch(() => caches.match(self.registration.scope)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })));
});
