/*
 * Raveable POS service worker (scope /pos). Keeps the till openable offline:
 * - the POS page HTML: network first, falling back to the last copy;
 * - Next.js build assets (/_next/static): cache first, they never change;
 * - Clerk's browser script: cache first, refreshed in the background;
 * - API calls are never cached: sales go through the till's own outbox (IndexedDB).
 * Bump VERSION to drop old caches.
 */
const VERSION = 'v1';
const PAGES = `raveable-pos-pages-${VERSION}`;
const ASSETS = `raveable-pos-assets-${VERSION}`;
const LAST_POS_PAGE = '/__last-pos-page';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('raveable-pos-') && !key.endsWith(VERSION)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (
    request.mode === 'navigate' &&
    url.origin === self.location.origin &&
    url.pathname.startsWith('/pos')
  ) {
    event.respondWith(page(request, url));
  } else if (url.origin === self.location.origin && url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request));
  } else if (url.pathname.includes('/npm/@clerk/')) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

async function page(request, url) {
  const cache = await caches.open(PAGES);
  const key = url.origin + url.pathname;
  try {
    const response = await fetch(request);
    // Only real pages: not sign-in redirects or errors.
    if (
      response.ok &&
      !response.redirected &&
      response.headers.get('content-type')?.includes('text/html')
    ) {
      await cache.put(key, response.clone());
      if (/^\/pos\/[^/]+$/.test(url.pathname))
        await cache.put(url.origin + LAST_POS_PAGE, response.clone());
    }
    return response;
  } catch {
    return (
      (await cache.match(key)) ??
      // Opening the installed app at /pos offline: go to the last gate used.
      (await cache.match(url.origin + LAST_POS_PAGE)) ??
      new Response('<h1>Offline</h1><p>Open the POS once while online first.</p>', {
        status: 503,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      })
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  const fresh = fetch(request)
    .then(async (response) => {
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached ?? fresh;
}
