/**
 * ART INSIGHT Service Worker — v13
 * · 버전이 붙은 하나의 캐시(art-insight-v13)만 유지한다.
 * · HTML · JS · CSS · JSON 은 네트워크 우선(항상 새 코드), 실패하면 캐시.
 * · 폰트 · 이미지 · 외부 CDN 은 캐시 우선(두 번째 방문부터 즉시).
 */
const VERSION = 'art-insight-v17';

const CORE_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/ai-docent.js',
  './js/catalog.js',
  './js/slideshow.js',
  './js/db.js',
  './js/print.js',
  './js/crop.js',
  './manifest.json',
  './assets/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => { /* 일부 자산이 없어도 설치는 계속 */ })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!/^https?:$/.test(url.protocol)) return;

  const sameOrigin = url.origin === self.location.origin;
  const isShell = request.mode === 'navigate'
    || (sameOrigin && /\.(?:html|js|css|json|webmanifest)$/i.test(url.pathname));

  if (isShell) {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const shell = await cache.match('./index.html', { ignoreSearch: true });
      if (shell) return shell;
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (err) {
    return cached || Response.error();
  }
}
