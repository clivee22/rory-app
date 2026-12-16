/* sw.js — يخلي روري يفتح بدون نت. الصفحة والملفات: الشبكة أولاً (يوصلك آخر تعديل) وإذا ماكو نت من الكاش. */
const CACHE = 'rory-v4';
const FILES = [
  './', './index.html', './app.css', './core.js', './ai.js', './lock.js', './chat.js', './photos.js',
  './voice.js', './games.js', './notes.js', './settings.js', './app.js', './manifest.json',
  './launchericon-192x192.png', './launchericon-512x512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => {}))))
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
  if (url.origin !== location.origin) return;           // طلبات Gemini وغيرها ما نلمسها

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; });
    const cached = await cache.match(req, { ignoreSearch: true });
    if (!cached) return net.catch(() => (req.mode === 'navigate' ? cache.match('./index.html') : Response.error()));
    // النت ضعيف؟ إذا ما رد خلال 3 ثواني نفتح من الكاش
    return Promise.race([net, new Promise((r) => setTimeout(() => r(cached), 3000))]).catch(() => cached);
  })());
});
