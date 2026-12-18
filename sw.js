/* sw.js — يخلي روري يفتح بدون نت. الملفات: الشبكة أولاً (يوصلك آخر تعديل) وإذا ماكو نت من الكاش. */
importScripts('./files.js');
const CACHE = 'rory-v5';

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(self.RORY_FILES.map((f) => c.add(f).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;           // طلبات الذكاء وغيرها ما نلمسها

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; });
    const cached = await cache.match(req, { ignoreSearch: true });
    if (!cached) return net.catch(() => (req.mode === 'navigate' ? cache.match('./index.html') : Response.error()));
    // النت ضعيف؟ إذا ما رد خلال 3 ثواني نفتح من الكاش
    return Promise.race([net, new Promise((r) => setTimeout(() => r(cached), 3000))]).catch(() => cached);
  })());
});
