// 一式の取得が完了するまで、現在のバージョンで対局を続ける。
const PREFIX = 'suzume-jan-';
const CACHE = PREFIX + 'v16';
const root = self.registration.scope;
const files = [
  'index.html', 'guide.html', 'manifest.json', 'style.css',
  'rules.js', 'cpu.js', 'game.js', 'ui.js',
  'heroes.png', 'tiles.png', 'DotGothic16-Regular.ttf',
  'icon-192.png', 'icon-512.png'
];
const urls = new Set(files.map(file => new URL(file, root).href));
const home = new URL('index.html', root).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 更新時にブラウザの古い HTTP キャッシュを再利用しない。
    await cache.addAll([...urls].map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // トップとホーム画面からの起動に同じ HTML を使う。
  url.search = '';
  url.hash = '';
  const key = url.href === root ? home : url.href;
  if (!urls.has(key)) return;
  event.respondWith((async () => {
    const cached = await caches.match(key, {cacheName: CACHE});
    return cached || fetch(request);
  })());
});
