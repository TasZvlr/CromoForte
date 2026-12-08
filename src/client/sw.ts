/// <reference lib="webworker" />

declare const self: ServiceWorkerGlobalScope;

const STATIC_CACHE = 'cromoforte-static-v2';
const PAGES_CACHE = 'cromoforte-pages-v2';
const OFFLINE_URL = '/offline.html';

const PRECACHE_URLS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== PAGES_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStrictlyNetworkOnly(url: URL, method: string): boolean {
  if (method !== 'GET') return true;
  if (url.pathname.startsWith('/api/')) return true;
  if (url.pathname.startsWith('/admin')) return true;
  return false;
}

function isStaticAsset(url: URL): boolean {
  if (url.origin === 'https://fonts.gstatic.com') return true;
  if (url.origin !== self.location.origin) return false;
  return (
    url.pathname.startsWith('/build/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest'
  );
}

async function networkFirstWithTimeout(request: Request, timeoutMs = 3500): Promise<Response> {
  const cache = await caches.open(PAGES_CACHE);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const fresh = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);

    if (fresh.ok && fresh.status === 200) {
      void cache.put(request, fresh.clone());
    }
    return fresh;
  } catch {
    const offlineFallback = await caches.match(OFFLINE_URL);
    if (offlineFallback) return offlineFallback;
    const cachedPage = await cache.match(request);
    if (cachedPage) return cachedPage;
    return new Response('Você está offline.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

self.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Network-Only absoluto para /api/*, /admin/* e rastreio de pedidos
  if (isStrictlyNetworkOnly(url, request.method)) {
    return;
  }

  // 2. Cache-First para bundles hash, icones e fontes estaticas
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // 3. Network-First com fallback offline amigavel nas paginas publicas
  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(networkFirstWithTimeout(request));
  }
});

export {};
