/**
 * @file sw.js
 * @description Service Worker для PWA «Клёв ПРО 2.0: Круг» (Ревизия 2.9.2 r268).
 */

const CACHE_VERSION = 'klev-pro-v2.9.3-r369';
const STATIC_CACHE = `${CACHE_VERSION}-static`;

const CORE_ASSETS = [
  './',
  './index.html',
  './kp-control-89.html',
  './privacy.html',
  './manifest.json',
  './policy-version.json',
  './manifest.json?v=2.9.3-r369',
  './icon-192.png?v=2.9.3-r369',
  './apple-touch-icon.png?v=2.9.3-r369',
  './css/tokens.css?v=2.9.3-r369',
  './css/base.css?v=2.9.3-r369',
  './css/components.css?v=2.9.3-r369',
  './css/desktop-liquid-glass.css?v=2.9.3-r369',
  './css/layout.css?v=2.9.3-r369',
  './css/app-core.css?v=2.9.3-r369',
  './css/glass-lab.css?v=2.9.3-r369',
  './app-runtime.js?v=2.9.3-r369'
];

function isMapTileHostname(hostname = '') {
  return /(^|\.)(maps\.yandex\.net|arcgisonline\.com|openstreetmap\.org|openstreetmap\.fr|cartocdn\.com|opentopomap\.org|maps\.mail\.ru|openfreemap\.org|mapterhorn\.com|s3\.amazonaws\.com)$/i.test(String(hostname || ''));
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
          .filter(key => key !== STATIC_CACHE && key !== 'klev-bg-notify-state-v1')
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});


const BG_NOTIFY_CACHE_NAME = 'klev-bg-notify-state-v1';
const BG_NOTIFY_CACHE_KEY = '/__klev_bg_notify_state__.json';
const BG_CIPHER_SALT = 'KlevProCircle_v2.1_Salt_RU';
const BG_E2E_PREFIX = 'KPE2E_';
let _lastBgPollExecTs = 0;
let _bgPollInFlight = false;

function bgFnv1a32(str = '') {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function bgDecryptChatPayload(cipherStr, channelKey = 'default') {
  if (!cipherStr || typeof cipherStr !== 'string') return null;
  const clean = cipherStr.trim();
  const rawB64 = clean.startsWith(BG_E2E_PREFIX) ? clean.slice(BG_E2E_PREFIX.length) : clean;
  try {
    let b64 = rawB64.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const keyBytes = new TextEncoder().encode(`${BG_CIPHER_SALT}::${String(channelKey).toUpperCase()}`);
    const plain = new Uint8Array(bytes.length);
    let rolling = bgFnv1a32(channelKey) & 0xff;
    for (let i = 0; i < bytes.length; i++) {
      const k = keyBytes[i % keyBytes.length] ^ ((i * 53 + rolling) & 0xff);
      plain[i] = bytes[i] ^ k;
      rolling = (rolling + bytes[i] + 17) & 0xff;
    }
    const text = new TextDecoder().decode(plain);
    return JSON.parse(text);
  } catch (_e) {
    return null;
  }
}

async function readBgChatStateFromCache() {
  try {
    const cache = await caches.open(BG_NOTIFY_CACHE_NAME);
    const res = await cache.match(BG_NOTIFY_CACHE_KEY);
    if (!res) return null;
    return await res.json();
  } catch (_e) {
    return null;
  }
}

async function saveBgChatStateToCache(stateObj) {
  try {
    const cache = await caches.open(BG_NOTIFY_CACHE_NAME);
    await cache.put(
      BG_NOTIFY_CACHE_KEY,
      new Response(JSON.stringify(stateObj || {}), {
        headers: { 'Content-Type': 'application/json' }
      })
    );
  } catch (_e) {}
}

async function hasFocusedWindowClient() {
  try {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    return clientList.some(c => c && (c.focused === true || c.visibilityState === 'visible'));
  } catch (_e) {
    return false;
  }
}

async function pollBackgroundChatNotifications(forceEvenIfFocused = false) {
  if (_bgPollInFlight) return;
  const now = Date.now();
  if (!forceEvenIfFocused && now - _lastBgPollExecTs < 45000) return;
  _bgPollInFlight = true;
  _lastBgPollExecTs = now;
  try {
    if (!forceEvenIfFocused) {
      const isFocused = await hasFocusedWindowClient();
      if (isFocused) {
        _bgPollInFlight = false;
        return;
      }
    }
    const st = await readBgChatStateFromCache();
    if (!st || !st.fisherId || /^FP_\d{2}RZ\d{4}$/i.test(String(st.fisherId))) {
      _bgPollInFlight = false;
      return;
    }
    const fisherId = String(st.fisherId || '').trim().toUpperCase();
    const regionCode = String(st.regionCode || '89').trim();
    const apiBase = String(st.apiBase || 'https://klevprohbot.thorantony82.workers.dev').trim().replace(/\/+$/, '');
    let lastNotifiedTs = Number(st.lastNotifiedTs) || 0;
    const extraChannels = Array.isArray(st.channels) ? st.channels : [];
    const boxesSet = new Set([`DM_${fisherId}`, `CREW_REG-${regionCode}`]);
    for (const ch of extraChannels) {
      const cStr = String(ch || '').trim().toUpperCase();
      if (!cStr) continue;
      if (cStr.startsWith('CREW:')) boxesSet.add(`CREW_${cStr.slice(5)}`);
      else if (cStr.startsWith('CREW_')) boxesSet.add(cStr);
      else if (cStr.startsWith('KP-') || cStr.startsWith('REG-')) boxesSet.add(`CREW_${cStr}`);
    }
    const boxesParam = Array.from(boxesSet).slice(0, 20).join(',');
    const pollUrl = `${apiBase}/api/chat/poll?fid=${encodeURIComponent(fisherId)}&viewer=${encodeURIComponent(fisherId)}&region=${encodeURIComponent(regionCode)}&boxes=${encodeURIComponent(boxesParam)}&since=${encodeURIComponent(String(lastNotifiedTs))}`;
    const pollHeaders = { 'Accept': 'application/json' };
    if (st.authTokenHash) pollHeaders['X-Auth-Token'] = String(st.authTokenHash);
    if (st.deviceId) pollHeaders['X-Device-Id'] = String(st.deviceId);
    let res = await fetch(pollUrl, {
      method: 'GET',
      headers: pollHeaders,
      cache: 'no-store'
    }).catch(() => null);
    if (!res || !res.ok) {
      res = await fetch(`${apiBase}/api/chat/poll`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fid: fisherId,
          viewer: fisherId,
          region: regionCode,
          boxes: Array.from(boxesSet).slice(0, 20),
          since: lastNotifiedTs,
          deviceId: st.deviceId || '',
          authTokenHash: st.authTokenHash || ''
        })
      }).catch(() => null);
    }
    if (!res || !res.ok) {
      _bgPollInFlight = false;
      return;
    }
    const data = await res.json().catch(() => null);
    const packets = Array.isArray(data?.packets) ? data.packets : (Array.isArray(data?.messages) ? data.messages : []);
    let maxTs = lastNotifiedTs;
    for (const pkt of packets) {
      if (!pkt) continue;
      const pktTs = Number(pkt.ts) || 0;
      if (pktTs > maxTs) maxTs = pktTs;
      const pktSender = String(pkt.senderId || '').trim().toUpperCase();
      if (pktSender && pktSender === fisherId) continue;
      let msg = null;
      if (pkt.text && pkt.id) {
        msg = pkt;
      } else if (pkt.cipherPayload && (pkt.kind === 'dm_chat' || pkt.kind === 'crew_chat')) {
        const candidates = [];
        if (pkt.crewKey) candidates.push(pkt.crewKey);
        if (pkt.channelId && String(pkt.channelId).startsWith('CREW_')) candidates.push(String(pkt.channelId).slice(5));
        if (pkt.senderId) candidates.push([fisherId, String(pkt.senderId).toUpperCase()].sort().join(':'));
        if (pkt.peerId) candidates.push([fisherId, String(pkt.peerId).toUpperCase()].sort().join(':'));
        for (const k of candidates) {
          if (!k) continue;
          const dec = bgDecryptChatPayload(pkt.cipherPayload, k);
          if (dec && dec.id && dec.text) {
            msg = dec;
            break;
          }
        }
      }
      if (!msg || !msg.id || !msg.text) continue;
      if (msg.kind && msg.kind.startsWith('chat_')) continue;
      const msgSender = String(msg.senderId || pktSender || '').trim().toUpperCase();
      if (msgSender === fisherId) continue;
      const msgTs = Number(msg.ts || pktTs || Date.now());
      if (msgTs <= lastNotifiedTs) continue;
      if (msgTs > maxTs) maxTs = msgTs;
      const chanId = String(msg.channelId || (pkt.kind === 'crew_chat' ? `crew:${pkt.crewKey || ''}` : `dm:${[fisherId, msgSender].sort().join(':')}`));
      const isCrew = chanId.startsWith('crew:');
      const senderLabel = String(msg.senderName || msgSender || 'Рыболов').replace(/<[^>]+>/g, '').trim();
      const title = isCrew
        ? `Экипаж ${msg.crewKey || chanId.replace(/^crew:/i, '')} • Клёв ПРО`
        : `Сообщение от ${senderLabel}`;
      const body = `${senderLabel}: ${String(msg.text || '').replace(/<[^>]+>/g, '').trim().slice(0, 120)}`;
      if (self.registration && typeof self.registration.showNotification === 'function') {
        await self.registration.showNotification(title, {
          body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: 'klev-chat-' + msg.id,
          renotify: true,
          data: {
            url: './#circle',
            category: isCrew ? 'crew' : 'dm',
            subTab: 'chats',
            channelId: chanId
          }
        }).catch(() => {});
      }
    }
    if (maxTs > lastNotifiedTs) {
      st.lastNotifiedTs = maxTs;
      await saveBgChatStateToCache(st);
    }
  } catch (_e) {}
  _bgPollInFlight = false;
}

self.addEventListener('periodicsync', event => {
  if (event && event.tag === 'klev-chat-bg-sync') {
    event.waitUntil(pollBackgroundChatNotifications(false));
  }
});

self.addEventListener('sync', event => {
  if (event && event.tag === 'klev-chat-bg-sync') {
    event.waitUntil(pollBackgroundChatNotifications(false));
  }
});

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let pushedObj = null;
    if (event && event.data) {
      try {
        pushedObj = event.data.json();
      } catch (_e) {
        try {
          const txt = event.data.text();
          if (txt) pushedObj = { title: 'Клёв ПРО 2.0 • Чаты', body: txt };
        } catch (_e2) {}
      }
    }
    if (pushedObj && (pushedObj.title || pushedObj.body) && self.registration && typeof self.registration.showNotification === 'function') {
      const chanId = String(pushedObj.channelId || '');
      await self.registration.showNotification(pushedObj.title || 'Клёв ПРО 2.0 • Новое сообщение', {
        body: pushedObj.body || 'Откройте чат, чтобы прочитать сообщение',
        icon: './icon-192.png',
        badge: './icon-192.png',
        tag: 'klev-chat-' + (pushedObj.id || Date.now()),
        renotify: true,
        data: {
          url: './#circle',
          category: chanId.startsWith('crew:') ? 'crew' : 'dm',
          subTab: 'chats',
          channelId: chanId
        }
      }).catch(() => {});
    }
    await pollBackgroundChatNotifications(true);
  })());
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
  if (event.data && event.data.type === 'SYNC_BG_CHAT_STATE') {
    const incoming = (event.data.payload && typeof event.data.payload === 'object') ? event.data.payload : event.data;
    event.waitUntil((async () => {
      const prev = (await readBgChatStateFromCache()) || {};
      const merged = {
        ...prev,
        ...incoming,
        lastNotifiedTs: Math.max(Number(prev.lastNotifiedTs) || 0, Number(incoming.lastNotifiedTs) || 0)
      };
      await saveBgChatStateToCache(merged);
    })());
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (Date.now() - _lastBgPollExecTs >= 45000 && !_bgPollInFlight) {
    event.waitUntil(pollBackgroundChatNotifications(false).catch(() => {}));
  }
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
    caches.match(req).then(cached => {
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
  const payload = event.notification.data || {};
  const channelId = payload.channelId || '';
  const targetUrl = payload.url || './#circle';
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          client.postMessage({ type: "OPEN_CHAT_FROM_NOTIFICATION", channelId, payload });
          client.postMessage({ type: "KLEV_NOTIFICATION_CLICK", payload });
          return;
        }
      }
      if (self.clients.openWindow) {
        const q = channelId
          ? `?notif_action=${encodeURIComponent(JSON.stringify({ category: channelId.startsWith('crew:') ? 'crew' : 'dm', subTab: 'chats', channelId }))}#circle`
          : targetUrl;
        return self.clients.openWindow(q.startsWith('./') ? q : ('./' + q));
      }
    })
  );
});
