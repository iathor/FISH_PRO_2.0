/**
 * @file sw.js
 * @description Service Worker для PWA «Клёв ПРО 2.0: Круг» (Ревизия 2.9.2 r267).
 */

const CACHE_VERSION = 'klev-pro-v2.9.2-r267';
const STATIC_CACHE = `${CACHE_VERSION}-static`;

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './version.json',
  './policy-version.json',
  './manifest.json?v=2.9.2-r267',
  './icon-192.png?v=2.9.2-r267',
  './apple-touch-icon.png?v=2.9.2-r267',
  './css/tokens.css?v=2.9.2-r267',
  './css/base.css?v=2.9.2-r267',
  './css/components.css?v=2.9.2-r267',
  './css/layout.css?v=2.9.2-r267',
  './app-runtime.js?v=2.9.2-r267'
];

function isMapTileHostname(hostname = '') {
  return /(^|\.)(maps\.yandex\.net|arcgisonline\.com|openstreetmap\.org|openstreetmap\.fr|cartocdn\.com|opentopomap\.org|maps\.mail\.ru)$/i.test(String(hostname || ''));
}

self.addEventListener('install', event => {
  if (self.location && self.location.hostname === 'appassets.androidplatform.net') {
    self.skipWaiting();
    return;
  }
  event.waitUntil(
    caches.open(STATIC_CACHE).then(cache => {
      return Promise.allSettled(
        CORE_ASSETS.map(url =>
          fetch(url, { cache: 'no-cache' }).then(res => {
            if (res && res.ok) return cache.put(url, res);
          }).catch(() => {})
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== STATIC_CACHE)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'PURGE_MAP_TILE_CACHES') {
    caches.keys().then(keys => {
      keys.forEach(k => {
        if (k.includes('map-tiles')) caches.delete(k);
      });
    }).catch(() => {});
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (
    url.hostname.includes('workers.dev') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/relay/') ||
    url.pathname.startsWith('/weather') ||
    isMapTileHostname(url.hostname)
  ) {
    return;
  }

  if (url.hostname === 'appassets.androidplatform.net') {
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  if (url.pathname.includes('/apk/') || url.pathname.endsWith('.apk') || url.pathname.endsWith('version.json')) {
    return;
  }

  if (req.mode === 'navigate') {
    const navCacheKey = url.pathname.endsWith('kp-control-89.html') ? './kp-control-89.html' : './index.html';
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const navTimer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_e) {} }, 3500) : null;
    event.respondWith(
      fetch(req, ctrl ? { signal: ctrl.signal } : undefined)
        .then(res => {
          if (navTimer) clearTimeout(navTimer);
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then(c => c.put(navCacheKey, copy)).catch(() => {});
            return res;
          }
          return caches.match(navCacheKey, { ignoreSearch: true }).then(r => r || caches.match('./index.html', { ignoreSearch: true }) || caches.match('./') || res);
        })
        .catch(() => {
          if (navTimer) clearTimeout(navTimer);
          return caches.match(navCacheKey, { ignoreSearch: true }).then(r => r || caches.match('./index.html', { ignoreSearch: true }) || caches.match('./'));
        })
    );
    return;
  }

  const isCodeOrDoc = /\.(js|css|html|json)(\?|$)/i.test(url.pathname + url.search);
  if (isCodeOrDoc) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(async res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then(cache => cache.put(req, copy)).catch(() => {});
            return res;
          }
          const cached = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
          return cached || res;
        })
        .catch(async () => {
          const cached = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
          return cached || new Response('', { status: 503 });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => {
      const networkFetch = fetch(req)
        .then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || new Response('', { status: 503 }));

      return cached || networkFetch;
    })
  );
});


self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const payload = event.notification.data || null;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if (payload) {
            client.postMessage({ type: "KLEV_NOTIFICATION_CLICK", payload });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        const q = payload ? `?notif_action=${encodeURIComponent(JSON.stringify(payload))}` : "";
        return self.clients.openWindow("./" + q);
      }
    })
  );
});
