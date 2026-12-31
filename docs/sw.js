// 電波がなくても遊べるように、必要なファイルをこの機器に取っておく
const VERSION = '0bc7cd339ea5';
const CACHE = 'hakoniwa-yado-' + VERSION;
const FILES = ['./', './manifest.webmanifest', './fonts/DotGothic16-Regular.woff2', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('hakoniwa-yado-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || u.href.startsWith(self.registration.scope + 'tameshi/')) return;   // tameshi/ は、公開の前に見る画面。取っておいたものを出さない
  if (e.request.mode === 'navigate') return e.respondWith(page(e.request));
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
// 画面は、つながっていれば新しいものを取り、だめなら(3秒待っても来なければ)取っておいたものを出す
async function page(req) {
  const c = await caches.open(CACHE), old = await c.match('./', { ignoreSearch: true }), get = fetch(new URL('./', self.registration.scope).href, { cache: 'no-cache' }).then(async r => { if (!r.ok || r.redirected || !(r.headers.get('content-type') || '').includes('text/html')) throw 0; await c.put('./', r.clone()).catch(() => {}); return r; });
  if (!old) return get; return Promise.race([get.catch(() => old), new Promise(r => setTimeout(r, 3000, old))]);
}
