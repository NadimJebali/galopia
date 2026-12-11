/*
 * Galopia's service worker: keeps the officials' app working with no signal at the gates.
 * Officials' pages come from the network when there is one, and from the cache otherwise; the
 * app's scripts and styles (whose URLs change with every release) come from the cache first.
 * Pages ask it to keep what they need with a { type: 'keep', urls } message, answered on the
 * port they send once it is all kept.
 */
const CACHE = 'galopia-officials-v1';
const OFFICIALS = /^\/(en|fr|ar)\/officials(\/|$)/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'keep') return;
  const urls = event.data.urls.filter((u) => new URL(u, location.href).origin === location.origin);
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(urls.map((u) => keep(cache, u))))
      .then((kept) => event.ports[0]?.postMessage(kept.every((k) => k.status === 'fulfilled'))),
  );
});

async function keep(cache, url) {
  if (url.includes('/_next/static/') && (await cache.match(url))) return;
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok || response.redirected) throw new Error(`Not kept: ${url}`);
  await cache.put(url, response);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request));
  } else if (
    (request.mode === 'navigate' && OFFICIALS.test(url.pathname)) ||
    url.pathname.startsWith('/officials/') ||
    url.pathname.endsWith('/officials/manifest.webmanifest')
  ) {
    event.respondWith(networkFirst(request));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      (await caches.open(CACHE)).put(request, response.clone());
    }
    return response;
  } catch (error) {
    // Next varies pages on its own router headers; this worker only serves page loads.
    const cached = await caches.match(request, { ignoreVary: true });
    if (cached) return cached;
    throw error;
  }
}
