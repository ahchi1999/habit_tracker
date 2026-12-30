// 閱讀書架：離線時也能打開。資料由頁面存在這台裝置，這裡只存畫面檔案和看過的書封。
// 改了 index.html 記得把這裡的版本和 index.html 的 app-version 一起加 1，手機才會自己換新版。
const CACHE = 'ht-shell-v5', COVERS = 'ht-covers';
const SHELL = ['./', './index.html', './kobo.js', './manifest.webmanifest', './icon-192.png', './icon-180.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => u.startsWith('./') ? new Request(u, { cache: 'reload' }) : u))).then(() => self.skipWaiting())); });
// 同一個網域還有旅行手帳、小荷包，只清自己的舊快取
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ht-') && k !== CACHE && k !== COVERS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('.supabase.co')) return; // 資料永遠走網路
  if (req.mode === 'navigate') {
    // GitHub Pages 會讓瀏覽器留舊畫面 10 分鐘，這裡每次都問有沒有新的
    e.respondWith(fetch(req.url, { cache: 'no-cache' }).then(r => r.redirected ? fetch(req) : r).then(async r => { if (!r.ok) return (await caches.match('./')) || r; const c = r.clone(); caches.open(CACHE).then(x => x.put('./', c)); return r; }).catch(() => caches.match('./')));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; }).catch(() => caches.match(req)));
    return;
  }
  // 書店的書封：看過一次就留著，沒網路也看得到
  if (req.destination === 'image') {
    e.respondWith(caches.open(COVERS).then(c => c.match(req.url).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req.url, r.clone()); return r; }))));
    return;
  }
  if (url.hostname !== 'cdn.jsdelivr.net') return;
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
