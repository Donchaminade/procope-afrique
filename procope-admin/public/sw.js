/* Service worker de la console PROCOPE Admin.
 * Cache uniquement le shell statique. Aucune requête API, authentifiée
 * ou non-GET n'est interceptée ni mise en cache. */

const CACHE_NAME = 'procope-admin-shell-v1';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/logo.png',
  '/apple-touch-icon.png',
  '/favicon.ico',
  '/favicon-32.png',
  '/favicon-48.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-512-maskable.png',
];

function isApiUrl(url) {
  if (url.origin !== self.location.origin) return true;
  return url.pathname === '/api' || url.pathname.startsWith('/api/');
}

function isStaticShellUrl(url) {
  if (url.origin !== self.location.origin) return false;
  const path = url.pathname;
  if (path === '/' || path === '/index.html') return true;
  if (path === '/manifest.webmanifest' || path === '/sw.js') return true;
  if (path === '/logo.png' || path === '/apple-touch-icon.png') return true;
  if (path === '/favicon.ico' || path === '/favicon-32.png' || path === '/favicon-48.png') return true;
  if (path.startsWith('/icons/')) return true;
  if (path.startsWith('/assets/')) return true;
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.headers.has('Authorization')) return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (isApiUrl(url)) return;
  if (request.mode !== 'navigate' && !isStaticShellUrl(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  event.respondWith(cacheFirstStatic(request));
});

async function networkFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put('/index.html', response.clone());
    }
    return response;
  } catch {
    return (await cache.match('/index.html')) || (await cache.match('/')) || Response.error();
  }
}

async function cacheFirstStatic(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok && response.type === 'basic') {
    cache.put(request, response.clone());
  }
  return response;
}
