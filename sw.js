 
const CACHE_NAME = 'suzume-jan-v13';

// キャッシュするファイルのリスト
const urlsToCache = [
  './',
  './index.html',
  './guide.html',
  './style.css', './rules.js', './game.js', './cpu.js', './ui.js',
  './heroes.png', './DotGothic16-Regular.ttf',
  './tiles.png', './icon-192.png', './icon-512.png',
  './manifest.json',
  './sw.js'
];

// インストール時にファイルをキャッシュ
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache).then(() => self.skipWaiting());
      })
  );
});

// ネットワークリクエスト時にキャッシュを返す（オフライン対応）
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.open(CACHE_NAME).then(cache => cache.match(event.request))
      .then(response => {
        // キャッシュに存在する場合はそれを返す
        if (response) {
          return response;
        }
        return fetch(event.request);
      })
  );
});

// 古いキャッシュを削除
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName.startsWith('suzume-jan-') && cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});
