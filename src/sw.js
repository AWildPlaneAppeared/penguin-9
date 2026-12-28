// Built by the offline plugin in vite.config.ts, which fills in the cache name and the file list.
const CACHE = '__CACHE__';
const FILES = [/* files */];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  // Other project sites share this origin, so only this app's caches are removed.
  for (const k of await caches.keys()) if (k.startsWith('penguin9-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'switch') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true, ignoreVary: true });
    return hit ?? fetch(r);
  })());
});
