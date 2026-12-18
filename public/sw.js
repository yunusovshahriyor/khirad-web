/*
 * Service worker-и Маркази Хирад (PWA).
 *
 * - Саҳифаҳо (navigation): аввал аз интернет, агар интернет набошад — нусхаи охирин.
 * - Файлҳои сохтаи сайт (/assets/*, номҳояшон hash доранд): аз cache, баъд аз интернет.
 * - Обложкаҳо ва суратҳо: аз cache фавран, дар пасманзар нав карда мешаванд.
 * - Firebase, PDF ва аудио дастнорас намемонанд: ин дархостҳо бевосита ба интернет мераванд.
 *
 * Агар мантиқи ин файл тағйир ёбад, VERSION-ро зиёд кунед.
 */
const VERSION = 'v1';
const SHELL_CACHE = `khirad-shell-${VERSION}`;
const ASSET_CACHE = `khirad-assets-${VERSION}`;
const IMAGE_CACHE = `khirad-images-${VERSION}`;
const KNOWN_CACHES = [SHELL_CACHE, ASSET_CACHE, IMAGE_CACHE];

const SHELL_URLS = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
// Рӯйхати файлҳои сайт (JS/CSS) ҳангоми сохтан аз ҷониби scripts/prerender.mjs пур мешавад,
// то ҳар саҳифа бе интернет ҳам кушода шавад. BUILD_ID барои он ки браузер версияи навро бинад.
const BUILD_ID = 'dev';
const PRECACHE_ASSETS = [];
const MAX_ASSETS = 150;
// Суратҳои бе CORS (opaque) дар Chrome ҷои зиёд мегиранд — шумораашон маҳдуд аст
const MAX_IMAGES = 60;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .catch(() => undefined)
      .then(() => caches.open(ASSET_CACHE))
      // Ҳар файл алоҳида: агар яке бор нашавад, дигарон боз нигоҳ дошта мешаванд
      .then((cache) => Promise.all(PRECACHE_ASSETS.map((url) =>
        cache.match(url).then((hit) => hit || cache.add(url)).catch(() => undefined))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('khirad-') && !KNOWN_CACHES.includes(name))
            .map((name) => caches.delete(name))
        )
      )
      // Файлҳои версияҳои кӯҳна дигар лозим нестанд
      .then(() => PRECACHE_ASSETS.length && caches.open(ASSET_CACHE).then(async (cache) => {
        const keep = new Set(PRECACHE_ASSETS.map((u) => new URL(u, self.location.origin).href));
        for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
      }))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

async function safePut(cacheName, request, response, max) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(request, response);
    await trim(cacheName, max);
  } catch {
    // ҷои хотира тамом шуд — cache-ро намерасонем, сайт бе он ҳам кор мекунад
  }
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function networkFirstPage(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put('/', response.clone()).catch(() => undefined);
    return response;
  } catch {
    // Ҳамаи саҳифаҳо як index.html доранд (SPA)
    return (await cache.match('/')) || Response.error();
  }
}

async function cacheFirst(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await safePut(cacheName, request, response.clone(), max);
  return response;
}

async function staleWhileRevalidate(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      // response.type === 'opaque' — суратҳо бе CORS; онҳоро ҳам нигоҳ медорем
      if (response.ok || response.type === 'opaque') {
        await safePut(cacheName, request, response.clone(), max);
      }
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

const isImage = (url, request) =>
  request.destination === 'image' || /\.(png|jpe?g|webp|gif|svg|ico)$/i.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  // Аудио ва PDF бо Range бор мешаванд — ба онҳо даст намезанем
  if (request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(cacheFirst(request, ASSET_CACHE, MAX_ASSETS));
      return;
    }
    if (url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') {
      event.respondWith(staleWhileRevalidate(request, SHELL_CACHE, 50));
    }
    return;
  }

  // Обложкаҳо (Yandex Object Storage ва ғ.)
  if (isImage(url, request) && !/\.pdf$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE, MAX_IMAGES));
  }
});
