// Офлайн: спершу мережа (щоб оновлення доходили), без неї — кеш.
// На цьому ж домені живуть інші сайти, тому чистимо тільки свої старі кеші.
const PREFIX = 'miy2027-';
const CACHE = PREFIX + 'v4', LIB = PREFIX + 'lib';
const at = (dir, ...names) => names.map(n => `${dir}/${n}`);
const FILES = ['./', 'index.html', 'base.css', 'shell.css', 'app.js', 'shell.js', 'data.js', 'link.js', 'backup.js', 'copy.js', 'sync.js', 'manifest.webmanifest', 'icon.svg',
  ...at('plan', 'plan.css', 'app.js', 'schedule.js', 'entries.js', 'board.js', 'cloud.js', 'merge.js', 'ics.js', 'ui.js', 'logic.js', 'seed.js', 'store.js'),
  ...at('forma', 'forma.css', 'app.js', 'data.js', 'logic.js', 'analyze.js', 'videos.js', 'workout.js', 'qr.js', 'jsqr.js'),
  ...at('garderob', 'garderob.css', 'app.js', 'day.js', 'fit.js', 'photo.js', 'ui.js', 'store.js', 'logic.js', 'merge.js', 'cloud.js'),
  ...at('kontent', 'kontent.css', 'app.js', 'logic.js', 'cloud.js')];

self.addEventListener('install', e => {
  self.skipWaiting();
  // reload: не брати стару копію з HTTP-кешу браузера
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE && k !== LIB).map(k => caches.delete(k)))).then(() => clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // бібліотека аналізу постави: версія стоїть в адресі, тому після першого разу беремо з кешу
  if (/^https:\/\/(cdn\.jsdelivr\.net|storage\.googleapis\.com)\//.test(e.request.url)) return e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(LIB).then(c => c.put(e.request, copy))); }
    return r;
  })));
  if (!e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache', signal: AbortSignal.timeout(4000) }).then(async r => {
    if (!r.ok) throw new Error(r.status);
    const copy = r.clone();
    await r.clone().arrayBuffer(); // обірвалося на півдорозі — беремо з кешу
    e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
    return r;
  }).catch(async () => (await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true })) || Response.error()));
});
