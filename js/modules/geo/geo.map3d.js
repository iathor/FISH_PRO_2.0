/**
 * @file js/modules/geo/geo.map3d.js
 * @description Изолированный 3D-модуль карты рельефа, изолиний, офлайн-тайлов (IndexedDB),
 * 3D-пролёта по построенному маршруту, живого 3D-ведения, интерактивных точек,
 * 3D-рисования маршрута и компаса для мобильных платформ
 * (Mobile Web, PWA, Telegram Mini App, Android APK).
 * Десктопный режим (data-desktop-web="1") не затрагивается.
 */

import { getMovingVehicleSvg } from './geo.transport-icons.js';

const MAP3D_IDB_NAME = 'klev_map3d_tiles_v1';
const MAP3D_IDB_STORE = 'tiles';
const MAP3D_IDB_MAX_TILES = 8000;
const MAP3D_STYLE_STORAGE_KEY = 'klev_map3d_style_v1';

const VENDOR_ASSETS = {
  js: [
    './js/vendor/maplibre-gl.js',
    'js/vendor/maplibre-gl.js',
    'https://cdn.jsdelivr.net/npm/maplibre-gl@6.21.0/dist/maplibre-gl.mjs'
  ],
  worker: [
    './js/vendor/maplibre-gl-worker.js',
    'js/vendor/maplibre-gl-worker.js',
    'https://cdn.jsdelivr.net/npm/maplibre-gl@6.21.0/dist/maplibre-gl-worker.mjs'
  ],
  css: [
    './js/vendor/maplibre-gl.css',
    'js/vendor/maplibre-gl.css',
    'https://cdn.jsdelivr.net/npm/maplibre-gl@6.21.0/dist/maplibre-gl.css'
  ],
  contour: [
    './js/vendor/maplibre-contour.min.js',
    'js/vendor/maplibre-contour.min.js',
    'https://cdn.jsdelivr.net/npm/maplibre-contour@0.0.7/dist/index.min.js'
  ]
};

export const MAP3D_STYLES = {
  terrain3d: {
    id: 'terrain3d',
    name: '3D Рельеф',
    shortName: '3D Рельеф',
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    bgColor: '#0f172a',
    exaggeration: 1.45,
    pitchDefault: 54,
    hillshadeShadow: '#1e293b',
    hillshadeHighlight: '#fefce8',
    hillshadeAccent: '#475569',
    hillshadeExaggeration: 0.62,
    contourColor: 'rgba(120, 82, 48, 0.52)',
    contourLabelColor: '#5c3a21',
    routeColor: '#ff5a1f',
    routeGlow: '#ff8a4c',
    buildingColor: '#cbd5e1',
    isDark: false
  },
  night3d: {
    id: 'night3d',
    name: 'Ночная 3D',
    shortName: 'Ночная 3D',
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    bgColor: '#263244',
    exaggeration: 1.45,
    pitchDefault: 54,
    hillshadeShadow: '#161f2e',
    hillshadeHighlight: '#64748b',
    hillshadeAccent: '#334155',
    hillshadeExaggeration: 0.42,
    contourColor: 'rgba(148, 163, 184, 0.32)',
    contourLabelColor: '#e2e8f0',
    routeColor: '#ff5a1f',
    routeGlow: '#ff8a4c',
    buildingColor: '#3b4a62',
    isDark: true
  },
  osm3d: {
    id: 'osm3d',
    name: 'Светлая OSM 3D',
    shortName: 'Светлая 3D',
    styleUrl: 'https://tiles.openfreemap.org/styles/positron',
    bgColor: '#e2e8f0',
    exaggeration: 1.25,
    pitchDefault: 46,
    hillshadeShadow: '#475569',
    hillshadeHighlight: '#ffffff',
    hillshadeAccent: '#94a3b8',
    hillshadeExaggeration: 0.42,
    contourColor: 'rgba(71, 85, 105, 0.38)',
    contourLabelColor: '#334155',
    routeColor: '#2563eb',
    routeGlow: '#60a5fa',
    buildingColor: '#cbd5e1',
    isDark: false
  }
};

const DEM_PRIMARY_URL = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
const DEM_FALLBACK_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

let _vendorLoadPromise = null;
let _protocolRegistered = false;
let _idbPromise = null;
let _tileWriteCounter = 0;

function _isDesktopShell() {
  try {
    if (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-desktop-web') === '1') {
      return true;
    }
  } catch (_e) {}
  return false;
}

function _openTileDb() {
  if (_idbPromise) return _idbPromise;
  _idbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; resolve(null); }
    }, 3500);
    try {
      const req = indexedDB.open(MAP3D_IDB_NAME, 1);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(MAP3D_IDB_STORE)) {
          const store = db.createObjectStore(MAP3D_IDB_STORE, { keyPath: 'key' });
          store.createIndex('ts', 'ts', { unique: false });
        }
      };
      req.onsuccess = (ev) => {
        clearTimeout(timer);
        if (!settled) { settled = true; resolve(ev.target.result); }
      };
      req.onerror = () => {
        clearTimeout(timer);
        if (!settled) { settled = true; resolve(null); }
      };
    } catch (_e) {
      clearTimeout(timer);
      if (!settled) { settled = true; resolve(null); }
    }
  });
  return _idbPromise;
}

async function _idbGetTile(key) {
  const db = await _openTileDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readonly');
      const req = tx.objectStore(MAP3D_IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (_e) {
      resolve(null);
    }
  });
}

async function _idbPutTile(key, buffer, contentType = 'application/octet-stream') {
  const db = await _openTileDb();
  if (!db || !buffer) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readwrite');
      tx.objectStore(MAP3D_IDB_STORE).put({
        key,
        data: buffer,
        ct: contentType,
        size: buffer.byteLength || 0,
        ts: Date.now()
      });
      tx.oncomplete = () => {
        _tileWriteCounter += 1;
        if (_tileWriteCounter % 120 === 0) {
          _pruneTileDbLru().catch(() => {});
        }
        resolve(true);
      };
      tx.onerror = () => resolve(false);
    } catch (_e) {
      resolve(false);
    }
  });
}

async function _pruneTileDbLru() {
  const db = await _openTileDb();
  if (!db) return;
  try {
    const tx = db.transaction(MAP3D_IDB_STORE, 'readwrite');
    const store = tx.objectStore(MAP3D_IDB_STORE);
    const countReq = store.count();
    countReq.onsuccess = () => {
      const total = Number(countReq.result || 0);
      if (total <= MAP3D_IDB_MAX_TILES) return;
      let toDelete = total - Math.floor(MAP3D_IDB_MAX_TILES * 0.85);
      const idx = store.index('ts');
      const cursorReq = idx.openCursor();
      cursorReq.onsuccess = (ev) => {
        const cursor = ev.target.result;
        if (cursor && toDelete > 0) {
          cursor.delete();
          toDelete -= 1;
          cursor.continue();
        }
      };
    };
  } catch (_e) {}
}

export async function getMap3dOfflineStats() {
  const db = await _openTileDb();
  if (!db) return { count: 0, totalBytes: 0, totalMb: '0.0' };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readonly');
      const store = tx.objectStore(MAP3D_IDB_STORE);
      let count = 0;
      let totalBytes = 0;
      const req = store.openCursor();
      req.onsuccess = (ev) => {
        const cursor = ev.target.result;
        if (cursor) {
          count += 1;
          totalBytes += Number(cursor.value?.size || cursor.value?.data?.byteLength || 0);
          cursor.continue();
        } else {
          resolve({
            count,
            totalBytes,
            totalMb: (totalBytes / (1024 * 1024)).toFixed(1)
          });
        }
      };
      req.onerror = () => resolve({ count: 0, totalBytes: 0, totalMb: '0.0' });
    } catch (_e) {
      resolve({ count: 0, totalBytes: 0, totalMb: '0.0' });
    }
  });
}

export async function clearMap3dOfflineCache() {
  const db = await _openTileDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readwrite');
      tx.objectStore(MAP3D_IDB_STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_e) {
      resolve(false);
    }
  });
}

function _loadCssCandidates(urls) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') { resolve(false); return; }
    if (document.getElementById('klevMaplibreCssLink')) { resolve(true); return; }
    let idx = 0;
    const tryNext = () => {
      if (idx >= urls.length) { resolve(false); return; }
      const link = document.createElement('link');
      link.id = 'klevMaplibreCssLink';
      link.rel = 'stylesheet';
      link.href = urls[idx++];
      link.onload = () => resolve(true);
      link.onerror = () => {
        try { link.remove(); } catch (_e) {}
        tryNext();
      };
      document.head.appendChild(link);
    };
    tryNext();
  });
}

function _loadScriptCandidates(urls, checkGlobal) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') { resolve(false); return; }
    if (checkGlobal()) { resolve(true); return; }
    let idx = 0;
    const tryNext = () => {
      if (idx >= urls.length) { resolve(false); return; }
      const s = document.createElement('script');
      s.src = urls[idx++];
      s.async = true;
      s.onload = () => {
        if (checkGlobal()) resolve(true);
        else tryNext();
      };
      s.onerror = () => {
        try { s.remove(); } catch (_e) {}
        tryNext();
      };
      document.head.appendChild(s);
    };
    tryNext();
  });
}

function _resolveAssetUrl(rawUrl) {
  try {
    const base = (typeof document !== 'undefined' && document.baseURI)
      ? document.baseURI
      : (typeof window !== 'undefined' && window.location ? window.location.href : undefined);
    return base ? new URL(rawUrl, base).href : rawUrl;
  } catch (_e) {
    return rawUrl;
  }
}

function _hasWebGL2Support() {
  try {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl2) return false;
    try {
      const loseExt = gl2.getExtension('WEBGL_lose_context');
      if (loseExt && typeof loseExt.loseContext === 'function') loseExt.loseContext();
    } catch (_e2) {}
    return true;
  } catch (_e) {
    return false;
  }
}

async function _loadMapLibreModuleCandidates(jsUrls, workerUrls) {
  if (typeof window === 'undefined') return null;
  if (window.maplibregl && typeof window.maplibregl.Map === 'function') return window.maplibregl;
  for (let i = 0; i < jsUrls.length; i++) {
    const absJsUrl = _resolveAssetUrl(jsUrls[i]);
    try {
      const mod = await import(/* webpackIgnore: true */ absJsUrl);
      const glBase = (mod && mod.default && typeof mod.default.Map === 'function') ? mod.default : mod;
      if (!glBase || typeof glBase.Map !== 'function') continue;
      const gl = Object.assign({}, glBase, mod);
      if (!gl.version && typeof gl.getVersion === 'function') {
        try { gl.version = gl.getVersion(); } catch (_e) {}
      }
      const rawWorker = Array.isArray(workerUrls) ? (workerUrls[i] || workerUrls[0]) : null;
      if (rawWorker && typeof gl.setWorkerUrl === 'function') {
        try { gl.setWorkerUrl(_resolveAssetUrl(rawWorker)); } catch (_e) {}
      }
      window.maplibregl = gl;
      return gl;
    } catch (_err) {
      // Переходим к следующему кандидату (локальный fallback или CDN)
    }
  }
  return null;
}

async function _ensureMapLibreLoaded() {
  if (typeof window !== 'undefined' && window.maplibregl && typeof window.maplibregl.Map === 'function') return window.maplibregl;
  if (_vendorLoadPromise) return _vendorLoadPromise;
  _vendorLoadPromise = (async () => {
    await _loadCssCandidates(VENDOR_ASSETS.css);
    const gl = await _loadMapLibreModuleCandidates(VENDOR_ASSETS.js, VENDOR_ASSETS.worker);
    if (!gl || typeof window === 'undefined' || !window.maplibregl) {
      _vendorLoadPromise = null;
      return null;
    }
    await _loadScriptCandidates(VENDOR_ASSETS.contour, () => typeof window !== 'undefined' && Boolean(window.mlcontour));
    return window.maplibregl;
  })();
  return _vendorLoadPromise;
}

function _ensureOfflineProtocolRegistered(maplibregl) {
  if (_protocolRegistered || !maplibregl || typeof maplibregl.addProtocol !== 'function') return;
  _protocolRegistered = true;
  try {
    maplibregl.addProtocol('klev-offline', async (params, abortController) => {
      const rawUrl = String(params?.url || '').replace(/^klev-offline:\/\//i, 'https://');
      const cacheKey = rawUrl.split('#')[0];
      const cached = await _idbGetTile(cacheKey);
      if (cached && cached.data) {
        return { data: cached.data instanceof ArrayBuffer ? cached.data.slice(0) : cached.data };
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('Offline tile not cached');
      }
      const fetchWithFallback = async (targetUrl) => {
        const resp = await fetch(targetUrl, {
          signal: abortController?.signal,
          mode: 'cors',
          credentials: 'omit'
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const ct = resp.headers.get('content-type') || 'application/octet-stream';
        const buf = await resp.arrayBuffer();
        return { buf, ct };
      };
      try {
        const res = await fetchWithFallback(rawUrl);
        _idbPutTile(cacheKey, res.buf.slice(0), res.ct).catch(() => {});
        return { data: res.buf };
      } catch (err) {
        if (rawUrl.includes('tiles.mapterhorn.com/')) {
          const m = rawUrl.match(/\/(\d+)\/(\d+)\/(\d+)\.webp/);
          if (m) {
            const fbUrl = DEM_FALLBACK_URL.replace('{z}', m[1]).replace('{x}', m[2]).replace('{y}', m[3]);
            const fbRes = await fetchWithFallback(fbUrl);
            _idbPutTile(cacheKey, fbRes.buf.slice(0), fbRes.ct).catch(() => {});
            return { data: fbRes.buf };
          }
        }
        throw err;
      }
    });
  } catch (_e) {}
}

function _lonLatToTileXY(lon, lat, z) {
  const n = Math.pow(2, z);
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n);
  return {
    x: Math.max(0, Math.min(n - 1, x)),
    y: Math.max(0, Math.min(n - 1, y))
  };
}

function _isValidCoord(lat, lon) {
  if (lat === null || lat === undefined || lat === '' || lon === null || lon === undefined || lon === '') return false;
  if (typeof lat === 'boolean' || typeof lon === 'boolean') return false;
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLon)) return false;
  if (Math.abs(nLat) > 90 || Math.abs(nLon) > 180) return false;
  if (Math.abs(nLat) < 1e-6 && Math.abs(nLon) < 1e-6) return false;
  return true;
}

function _haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

function _calcBearingDeg(lat1, lon1, lat2, lon2) {
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function _lerpAngleDeg(cur, target, alpha) {
  let diff = ((target - cur + 540) % 360) - 180;
  return (cur + diff * alpha + 360) % 360;
}

function _normalizeRouteCoords(points) {
  if (!Array.isArray(points)) return [];
  const out = [];
  for (const pt of points) {
    let lat = NaN;
    let lon = NaN;
    if (Array.isArray(pt) && pt.length >= 2) {
      lat = Number(pt[0]);
      lon = Number(pt[1]);
    } else if (pt && typeof pt === 'object') {
      lat = Number(pt.lat ?? pt.latitude);
      lon = Number(pt.lon ?? pt.lng ?? pt.longitude);
    }
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      out.push([lon, lat]);
    }
  }
  return out;
}

function _buildCumulativeDistancesKm(coordsLngLat) {
  const cum = [0];
  for (let i = 1; i < coordsLngLat.length; i++) {
    const prev = coordsLngLat[i - 1];
    const cur = coordsLngLat[i];
    cum.push(cum[i - 1] + _haversineKm(prev[1], prev[0], cur[1], cur[0]));
  }
  return cum;
}

function _sampleAlongRoute(coordsLngLat, cumKm, distKm) {
  const totalKm = cumKm[cumKm.length - 1] || 0;
  if (!coordsLngLat.length) return null;
  if (coordsLngLat.length === 1 || totalKm <= 0.0001) {
    return { lon: coordsLngLat[0][0], lat: coordsLngLat[0][1], bearing: 0, segIdx: 0 };
  }
  const target = Math.max(0, Math.min(totalKm, distKm));
  let lo = 0;
  let hi = cumKm.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumKm[mid] <= target) lo = mid;
    else hi = mid;
  }
  const segStartKm = cumKm[lo];
  const segEndKm = cumKm[hi];
  const segLen = Math.max(1e-6, segEndKm - segStartKm);
  const t = Math.max(0, Math.min(1, (target - segStartKm) / segLen));
  const a = coordsLngLat[lo];
  const b = coordsLngLat[hi];
  const lon = a[0] + (b[0] - a[0]) * t;
  const lat = a[1] + (b[1] - a[1]) * t;
  const bearing = _calcBearingDeg(a[1], a[0], b[1], b[0]);
  return { lon, lat, bearing, segIdx: lo };
}

function _buildInlineFallbackStyle(styleCfg) {
  const isDark = Boolean(styleCfg?.isDark);
  return {
    version: 8,
    sources: {
      'klev-osm-raster': {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: 'OpenStreetMap'
      }
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': styleCfg?.bgColor || (isDark ? '#070e1a' : '#e2e8f0') }
      },
      {
        id: 'klev-osm-raster-layer',
        type: 'raster',
        source: 'klev-osm-raster',
        paint: {
          'raster-opacity': isDark ? 0.72 : 0.94,
          'raster-saturation': isDark ? -0.45 : 0,
          'raster-brightness-max': isDark ? 0.55 : 1.0
        }
      }
    ]
  };
}

function _ensureFlyoverStylesInjected() {
  if (typeof document === 'undefined' || document.getElementById('klevMap3dStyles')) return;
  const st = document.createElement('style');
  st.id = 'klevMap3dStyles';
  st.textContent = `
    #klevMap3dContainer {
      position: absolute;
      inset: 0;
      z-index: 20;
      width: 100%;
      height: 100%;
      background: #070e1a;
      display: none;
    }
    #klevMap3dContainer.is-active {
      display: block;
    }
    #klevMap3dContainer .maplibregl-marker {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      z-index: 60 !important;
      opacity: 1 !important;
      visibility: visible !important;
      will-change: transform;
    }
    #klevMap3dContainer.is-antiglare canvas.maplibregl-canvas {
      filter: contrast(1.16) saturate(1.14) brightness(0.91);
    }
    #klevMap3dContainer.is-freehand-drawing {
      touch-action: none !important;
    }
    #klevMap3dContainer .maplibregl-ctrl-bottom-left,
    #klevMap3dContainer .maplibregl-ctrl-bottom-right {
      display: none !important;
    }
    #klev3dFlyoverHud {
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: calc(82px + env(safe-area-inset-bottom, 0px));
      z-index: 955;
      border-radius: 20px;
      padding: 12px;
      display: none;
      flex-direction: column;
      gap: 8px;
      pointer-events: auto;
      background: rgba(10, 18, 32, 0.86);
      border: 1px solid rgba(56, 189, 248, 0.35);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      color: #f8fafc;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.42);
    }
    #klev3dFlyoverHud.is-visible {
      display: flex;
    }
    .klev-3d-fly-header {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 8px;
      align-items: center;
    }
    .klev-3d-fly-metrics {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 13px;
      font-weight: 800;
      min-width: 0;
    }
    .klev-3d-fly-controls {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      align-items: stretch;
    }
    .klev-3d-fly-btn {
      min-height: 36px;
      border-radius: 10px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(30, 41, 59, 0.72);
      color: #f8fafc;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      padding: 4px 8px;
    }
    .klev-3d-fly-btn.is-active {
      background: rgba(56, 189, 248, 0.28);
      border-color: #38bdf8;
      color: #e0f2fe;
    }
    .klev-3d-fly-scrubber {
      width: 100%;
      accent-color: #38bdf8;
      margin: 0;
    }
    #klev3dLiveNavBadge {
      position: absolute;
      left: 12px;
      bottom: calc(206px + env(safe-area-inset-bottom, 0px));
      z-index: 935;
      display: none;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 14px;
      background: rgba(10, 18, 32, 0.84);
      border: 1px solid rgba(56, 189, 248, 0.42);
      color: #e0f2fe;
      font-size: 12px;
      font-weight: 800;
      pointer-events: auto;
    }
    #klev3dLiveNavBadge.is-visible {
      display: inline-flex;
    }
  `;
  document.head.appendChild(st);
}

/**
 * Создаёт изолированный контроллер 3D-карты для мобильного контейнера #klevArcMapStage.
 */
export function createMap3dController(adapter = {}) {
  let _map = null;
  let _maplibregl = null;
  let _containerEl = null;
  let _flyoverHudEl = null;
  let _liveNavBadgeEl = null;
  let _active = false;
  let _styleId = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(MAP3D_STYLE_STORAGE_KEY) : '';
      return saved && MAP3D_STYLES[saved] ? saved : 'terrain3d';
    } catch (_e) {
      return 'terrain3d';
    }
  })();
  let _appliedStyleId = null;
  let _styleLoaded = false;
  let _lastDataPayload = null;
  let _demContourSource = null;
  let _visualFilters = {
    hydro: false,
    labels: true,
    dim: false,
    riverFlow: false
  };
  let _origWaterPaintCache = new Map();
  let _spotsById = new Map();
  let _spotIconKeysReady = new Set();
  let _userGpsMarker = null;
  let _userGpsMarkerEl = null;
  let _userGpsLastMoving = null;
  let _userGpsLastHeading = 0;
  let _pickedSpotMarker = null;
  let _draftWaypointMarkers = [];
  let _freehandCanvasEl = null;
  let _freehandCommittedStrokes = [];
  let _routeCanvasEl = null;
  let _routeCanvasCoords = [];
  let _routeRoadCanvasCoords = [];
  let _lastRouteRoadSignature = '';
  let _routeSlipwayPoint = null;
  let _routeProgressCoords = [];
  let _liveNavBestSegIdx = 0;
  let _liveNavRoadBestSegIdx = 0;
  let _liveNavLastTrimTs = 0;

  function _sliceRemainingRouteFromGps(coords, userLon, userLat, minIdx = 0, maxSnapMeters = 260) {
    if (!Array.isArray(coords) || coords.length < 2) return null;
    if (!Number.isFinite(userLon) || !Number.isFinite(userLat)) return null;
    const cosLat = Math.max(0.15, Math.cos((userLat * Math.PI) / 180));
    const startIdx = Math.max(0, Math.min(coords.length - 2, Number(minIdx) || 0));
    let bestIdx = startIdx;
    let bestDistSq = Infinity;
    let bestProjLon = userLon;
    let bestProjLat = userLat;
    // Search forward from startIdx (plus up to 3 segments back for minor GPS jitter)
    const searchFrom = Math.max(0, startIdx - 3);
    for (let i = searchFrom; i < coords.length - 1; i++) {
      const a = coords[i];
      const b = coords[i + 1];
      if (!a || !b) continue;
      const ax = (a[0] - userLon) * cosLat * 111320;
      const ay = (a[1] - userLat) * 111320;
      const bx = (b[0] - userLon) * cosLat * 111320;
      const by = (b[1] - userLat) * 111320;
      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      let t = lenSq > 1e-6 ? (-(ax * dx + ay * dy) / lenSq) : 0;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const px = ax + dx * t;
      const py = ay + dy * t;
      const dSq = px * px + py * py;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
        bestProjLon = a[0] + (b[0] - a[0]) * t;
        bestProjLat = a[1] + (b[1] - a[1]) * t;
      }
    }
    if (Math.sqrt(bestDistSq) > maxSnapMeters) return null;
    const nextIdx = Math.max(startIdx, bestIdx);
    const tail = coords.slice(nextIdx + 1);
    if (tail.length === 0) {
      return { bestSeg: nextIdx, remainingCoords: [[bestProjLon, bestProjLat], coords[coords.length - 1]] };
    }
    return { bestSeg: nextIdx, remainingCoords: [[bestProjLon, bestProjLat], ...tail] };
  }

  function _trimLiveRouteBehindGps(userLon, userLat) {
    if (!_map || !_styleLoaded || _flyoverActive) return;
    const now = Date.now();
    if (now - _liveNavLastTrimTs < 280) return;
    _liveNavLastTrimTs = now;
    if (_routeCanvasCoords.length >= 2 && _map.getSource('klev-route-src')) {
      const sliced = _sliceRemainingRouteFromGps(_routeCanvasCoords, userLon, userLat, _liveNavBestSegIdx);
      if (sliced && sliced.remainingCoords.length >= 2) {
        _liveNavBestSegIdx = sliced.bestSeg;
        try {
          _map.getSource('klev-route-src').setData({
            type: 'FeatureCollection',
            features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: sliced.remainingCoords } }]
          });
        } catch (_e) {}
      }
    }
    if (_routeRoadCanvasCoords.length >= 2 && _map.getSource('klev-route-road-src')) {
      const slicedRoad = _sliceRemainingRouteFromGps(_routeRoadCanvasCoords, userLon, userLat, _liveNavRoadBestSegIdx);
      if (slicedRoad && slicedRoad.remainingCoords.length >= 2) {
        _liveNavRoadBestSegIdx = slicedRoad.bestSeg;
        try {
          _map.getSource('klev-route-road-src').setData({
            type: 'FeatureCollection',
            features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: slicedRoad.remainingCoords } }]
          });
        } catch (_e) {}
      }
    }
  }
  let _routeCanvasPalette = { line: '#ff5a1f', glow: '#ff8a4c', casing: '#0f172a' };
  let _lastRouteSignature = '';
  let _lastRouteColorKey = '';
  let _lastRouteMarkersKey = '';
  let _freehandTwoFingerMid = null;
  let _bearingTarget = null;
  let _bearingCurrent = 0;
  let _bearingRafId = 0;
  let _bearingLastTs = 0;
  let _progMoveTimer = 0;
  let _camAnimUntil = 0;

  function _markProgrammaticMove(ms = 950) {
    _programmaticMove = true;
    if (_progMoveTimer) clearTimeout(_progMoveTimer);
    _progMoveTimer = setTimeout(() => {
      _programmaticMove = false;
      _progMoveTimer = 0;
    }, ms);
  }

  function _stopBearingDamper() {
    if (_bearingRafId) {
      cancelAnimationFrame(_bearingRafId);
      _bearingRafId = 0;
    }
    _bearingTarget = null;
    _bearingLastTs = 0;
  }

  function _stepBearingDamper(ts) {
    _bearingRafId = 0;
    if (!_map || !_active || _bearingTarget === null || _flyoverActive || _liveNavActive) {
      _bearingTarget = null;
      return;
    }
    if (Date.now() < _camAnimUntil) {
      try { _bearingCurrent = ((Number(_map.getBearing() || 0) % 360) + 360) % 360; } catch (_eb) {}
      _bearingRafId = requestAnimationFrame(_stepBearingDamper);
      return;
    }
    const now = Number(ts) || performance.now();
    const dt = _bearingLastTs ? Math.min(0.06, Math.max(0.004, (now - _bearingLastTs) / 1000)) : 0.016;
    _bearingLastTs = now;
    const diff = (((_bearingTarget - _bearingCurrent) + 540) % 360) - 180;
    if (Math.abs(diff) < 0.12) {
      _bearingCurrent = _bearingTarget;
      _programmaticMove = true;
      try { _map.setBearing(_bearingCurrent); } catch (_e) {}
      _programmaticMove = false;
      _bearingLastTs = 0;
      return;
    }
    const alpha = 1 - Math.exp(-dt / 0.11);
    _bearingCurrent = ((_bearingCurrent + diff * alpha) % 360 + 360) % 360;
    _programmaticMove = true;
    try { _map.setBearing(_bearingCurrent); } catch (_e) {}
    _programmaticMove = false;
    _bearingRafId = requestAnimationFrame(_stepBearingDamper);
  }

  function _build3dUserGpsHtml(headingDeg = 0, isMoving = false) {
    const rot = Number.isFinite(Number(headingDeg)) ? Math.round(Number(headingDeg)) : 0;
    const mvDisp = isMoving ? 'flex' : 'none';
    const idDisp = isMoving ? 'none' : 'flex';
    return `
      <div class="klev-3d-user-gps-wrap" style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;pointer-events:none;">
        <div class="klev-3d-gps-moving-el" style="position:absolute;inset:0;display:${mvDisp};align-items:center;justify-content:center;">
          <div class="klev-3d-gps-cone" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(${rot}deg);transition:transform 0.12s linear;">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" style="filter:drop-shadow(0 2px 6px rgba(0,0,0,0.55));">
              <path d="M12 2L20 20L12 16L4 20L12 2Z" fill="#38bdf8" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
            </svg>
          </div>
        </div>
        <div class="klev-3d-gps-idle-el" style="position:absolute;inset:0;display:${idDisp};align-items:center;justify-content:center;">
          <div class="klev-3d-gps-cone" style="position:absolute;inset:0;display:flex;opacity:0.95;align-items:center;justify-content:center;transform:rotate(${rot}deg);transition:transform 0.12s linear;">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
              <defs>
                <radialGradient id="klev3dCompassConeGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#10b981" stop-opacity="0.58"/>
                  <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0"/>
                </radialGradient>
              </defs>
              <path d="M32 32 L14 4 A32 32 0 0 1 50 4 Z" fill="url(#klev3dCompassConeGrad)"/>
              <polygon points="32,5 36.5,16 32,13.5 27.5,16" fill="#10b981" stroke="#ffffff" stroke-width="1"/>
            </svg>
          </div>
          <div style="width:18px;height:18px;border-radius:999px;background:var(--good);border:3px solid #ffffff;box-shadow:0 0 0 5px rgba(16,185,129,0.28), 0 2px 8px rgba(0,0,0,0.65);position:relative;z-index:2;"></div>
        </div>
      </div>
    `;
  }

  let _userGpsLastLatLon = null;
  let _userGpsLastFixTs = 0;
  let _userGpsConeEls = null;
  let _userGpsRenderBound = false;
  let _userGpsLastTransport = null;
  let _userGpsUnderMode = false;

  function _apply3dUserGpsVisualState(el, isMoving, isStale = false, transport = null) {
    if (!el) return;
    const mv = Boolean(isMoving) && !isStale;
    const mvEl = el.querySelector('.klev-3d-gps-moving-el');
    const idEl = el.querySelector('.klev-3d-gps-idle-el');
    if (mv && mvEl) {
      const trKey = String(transport || _userGpsLastTransport || 'car');
      if (trKey !== _userGpsLastTransport) {
        _userGpsLastTransport = trKey;
        try {
          const vehicleSvg = getMovingVehicleSvg(trKey, { size: 42 });
          if (vehicleSvg) {
            const rot = Number.isFinite(Number(_userGpsLastHeading)) ? Math.round(Number(_userGpsLastHeading)) : 0;
            mvEl.innerHTML = `<div class="klev-3d-gps-cone" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(${rot}deg);transition:transform 0.12s linear;">${vehicleSvg}</div>`;
            _userGpsConeEls = null;
          }
        } catch (_et) {}
      }
    }
    if (mvEl) mvEl.style.display = mv ? 'flex' : 'none';
    if (idEl) idEl.style.display = mv ? 'none' : 'flex';
    el.classList.toggle('is-moving', mv);
    el.classList.toggle('is-stale', Boolean(isStale));
    el.style.opacity = isStale ? '0.58' : '1';
    el.style.filter = isStale ? 'grayscale(0.85)' : 'none';
  }

  function _syncUserGpsZOrder() {
    if (!_map) return;
    const zoom = typeof _map.getZoom === 'function' ? Number(_map.getZoom() || 0) : 0;
    const isTopMode = Boolean(_liveNavActive || zoom >= 14);
    const hasValidPos = Boolean(_userGpsLastLatLon && _isValidCoord(_userGpsLastLatLon.lat, _userGpsLastLatLon.lon));
    const underSrc = _styleLoaded ? _map.getSource('klev-user-gps-under-src') : null;

    if (isTopMode) {
      _userGpsUnderMode = false;
      if (_userGpsMarkerEl) {
        _userGpsMarkerEl.style.display = '';
      }
      if (underSrc && typeof underSrc.setData === 'function') {
        try { underSrc.setData({ type: 'FeatureCollection', features: [] }); } catch (_e) {}
      }
      if (hasValidPos) _repositionUnoccludedUserGpsEl();
    } else if (hasValidPos) {
      _userGpsUnderMode = true;
      if (_userGpsMarkerEl) {
        _userGpsMarkerEl.style.display = 'none';
      }
      if (underSrc && typeof underSrc.setData === 'function') {
        try {
          underSrc.setData({
            type: 'FeatureCollection',
            features: [{
              type: 'Feature',
              properties: {},
              geometry: { type: 'Point', coordinates: [_userGpsLastLatLon.lon, _userGpsLastLatLon.lat] }
            }]
          });
        } catch (_e) {}
      }
    } else {
      _userGpsUnderMode = false;
      if (_userGpsMarkerEl) {
        _userGpsMarkerEl.style.display = 'none';
      }
      if (underSrc && typeof underSrc.setData === 'function') {
        try { underSrc.setData({ type: 'FeatureCollection', features: [] }); } catch (_e) {}
      }
    }
  }

  function _clear3dUserGpsMarker() {
    try {
      if (_userGpsMarker && typeof _userGpsMarker.remove === 'function') _userGpsMarker.remove();
      else if (_userGpsMarkerEl && _userGpsMarkerEl.parentNode) _userGpsMarkerEl.parentNode.removeChild(_userGpsMarkerEl);
    } catch (_e) {}
    _userGpsMarker = null;
    _userGpsMarkerEl = null;
    _userGpsConeEls = null;
    _userGpsLastLatLon = null;
    _userGpsLastFixTs = 0;
    _userGpsLastTransport = null;
    _userGpsUnderMode = false;
    _syncUserGpsZOrder();
  }

  function _repositionUnoccludedUserGpsEl() {
    if (!_map || !_userGpsMarkerEl || !_userGpsLastLatLon) return;
    if (_userGpsUnderMode) {
      _userGpsMarkerEl.style.display = 'none';
      return;
    }
    if (!_isValidCoord(_userGpsLastLatLon.lat, _userGpsLastLatLon.lon)) {
      _userGpsMarkerEl.style.display = 'none';
      return;
    }
    try {
      const tr = _map.transform;
      if (tr && tr.mercatorMatrix && typeof _maplibregl?.MercatorCoordinate?.fromLngLat === 'function') {
        const mc = _maplibregl.MercatorCoordinate.fromLngLat([_userGpsLastLatLon.lon, _userGpsLastLatLon.lat], 0);
        const m = tr.mercatorMatrix;
        const cw = m[3] * mc.x + m[7] * mc.y + m[11] * (mc.z || 0) + m[15];
        if (!Number.isFinite(cw) || cw <= 1e-4) {
          _userGpsMarkerEl.style.display = 'none';
          return;
        }
      }
      const pt = _map.project([_userGpsLastLatLon.lon, _userGpsLastLatLon.lat]);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
        _userGpsMarkerEl.style.display = 'none';
        return;
      }
      const w = _containerEl?.clientWidth || 1000;
      const h = _containerEl?.clientHeight || 1000;
      const outOfBounds = pt.x < -80 || pt.y < -80 || pt.x > w + 80 || pt.y > h + 80;
      _userGpsMarkerEl.style.display = outOfBounds ? 'none' : 'block';
      if (outOfBounds) return;
      _userGpsMarkerEl.style.transform = `translate3d(${(pt.x - 32).toFixed(1)}px, ${(pt.y - 32).toFixed(1)}px, 0)`;
      const mapBrg = typeof _map.getBearing === 'function' ? Number(_map.getBearing() || 0) : 0;
      const relHeading = ((_userGpsLastHeading - mapBrg) % 360 + 360) % 360;
      const cones = _userGpsConeEls || (_userGpsConeEls = Array.from(_userGpsMarkerEl.querySelectorAll('.klev-3d-gps-cone')));
      const rotStr = `rotate(${Math.round(relHeading)}deg)`;
      for (let i = 0; i < cones.length; i++) {
        cones[i].style.transform = rotStr;
      }
    } catch (_e) {}
  }

  function _update3dUserGpsMarker(lat, lon, headingDeg = 0, isMoving = false, isStale = false, transport = null) {
    if (!_map || !_containerEl) return;
    if (!_isValidCoord(lat, lon)) return;
    const nLat = Number(lat);
    const nLon = Number(lon);
    const nowTs = Date.now();
    if (_userGpsLastLatLon && _userGpsLastFixTs > 0) {
      const dtMs = nowTs - _userGpsLastFixTs;
      if (dtMs >= 0 && dtMs < 2000) {
        const jumpKm = _haversineKm(_userGpsLastLatLon.lat, _userGpsLastLatLon.lon, nLat, nLon);
        if (jumpKm > 50) return;
      }
    }
    const h = (headingDeg !== null && headingDeg !== undefined && headingDeg !== '' && Number.isFinite(Number(headingDeg)))
      ? Number(headingDeg)
      : _userGpsLastHeading;
    _userGpsLastHeading = h;
    _userGpsLastLatLon = { lat: nLat, lon: nLon };
    _userGpsLastFixTs = nowTs;
    const mv = Boolean(isMoving) && !isStale;
    if (!_userGpsMarkerEl) {
      const el = document.createElement('div');
      el.className = 'klev-3d-user-gps-overlay';
      el.style.cssText = 'position:absolute;top:0;left:0;width:64px;height:64px;pointer-events:none;z-index:65;will-change:transform;';
      el.innerHTML = _build3dUserGpsHtml(h, mv);
      _userGpsLastTransport = null;
      _apply3dUserGpsVisualState(el, mv, isStale, transport);
      _containerEl.appendChild(el);
      _userGpsMarkerEl = el;
      _userGpsConeEls = Array.from(el.querySelectorAll('.klev-3d-gps-cone'));
      _userGpsLastMoving = mv;
      _userGpsMarker = {
        remove: () => {
          try { if (_userGpsMarkerEl && _userGpsMarkerEl.parentNode) _userGpsMarkerEl.parentNode.removeChild(_userGpsMarkerEl); } catch (_e) {}
          _userGpsMarkerEl = null;
          _userGpsConeEls = null;
          _userGpsLastLatLon = null;
          _userGpsLastFixTs = 0;
          _userGpsLastTransport = null;
          _userGpsUnderMode = false;
        }
      };
    } else {
      _userGpsLastMoving = mv;
      _apply3dUserGpsVisualState(_userGpsMarkerEl, mv, isStale, transport);
    }
    if (!_userGpsRenderBound && _map && typeof _map.on === 'function') {
      _userGpsRenderBound = true;
      _map.on('render', _repositionUnoccludedUserGpsEl);
      _map.on('move', _repositionUnoccludedUserGpsEl);
    }
    _syncUserGpsZOrder();
  }

  function _syncDraftWaypointMarkers(waypoints) {
    const gl = _maplibregl || (typeof window !== 'undefined' ? window.maplibregl : null);
    for (const mk of _draftWaypointMarkers) {
      try { mk.remove(); } catch (_e) {}
    }
    _draftWaypointMarkers = [];
    if (!_map || !gl || !Array.isArray(waypoints) || waypoints.length === 0) return;
    waypoints.forEach((pt, idx) => {
      const lat = Number(pt?.lat);
      const lon = Number(pt?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      const el = document.createElement('div');
      el.className = 'klev-3d-wp-badge';
      el.style.cssText = 'width:26px;height:26px;border-radius:50%;background:#0ea5e9;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.55);color:#ffffff;font-weight:800;font-size:12px;line-height:21px;text-align:center;pointer-events:none;z-index:55;user-select:none;';
      el.textContent = String(idx + 1);
      const mk = new gl.Marker({
        element: el,
        anchor: 'center',
        pitchAlignment: 'viewport',
        occludedOpacity: 1
      }).setLngLat([lon, lat]).addTo(_map);
      _draftWaypointMarkers.push(mk);
    });
  }

  function _ensureFreehandCanvas() {
    if (!_containerEl) return null;
    if (_freehandCanvasEl && _freehandCanvasEl.parentNode === _containerEl) {
      return _freehandCanvasEl;
    }
    const existing = _containerEl.querySelector('#klev3dFreehandCanvas');
    if (existing) {
      _freehandCanvasEl = existing;
      return _freehandCanvasEl;
    }
    const canvas = document.createElement('canvas');
    canvas.id = 'klev3dFreehandCanvas';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:45;pointer-events:none;';
    _containerEl.appendChild(canvas);
    _freehandCanvasEl = canvas;
    return canvas;
  }

  function _redrawFreehandCanvas() {
    if (!_containerEl || !_map) return;
    const hasLive = _freehandLiveCoords.length >= 2;
    const hasCommitted = _freehandCommittedStrokes.length > 0;
    if (!hasLive && !hasCommitted && !_freehandCanvasEl) return;
    const canvas = _ensureFreehandCanvas();
    if (!canvas) return;
    const rect = _containerEl.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!hasLive && !hasCommitted) return;

    const drawStroke = (coords, color, lineWidth, dashed) => {
      const segs = _projectClippedSegmentsToCanvas(coords, w, h);
      if (segs.length === 0) return;
      const traceSegs = () => {
        ctx.beginPath();
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          ctx.moveTo(s[0], s[1]);
          ctx.lineTo(s[2], s[3]);
        }
      };
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      traceSegs();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = lineWidth + 3;
      ctx.setLineDash(dashed ? [10, 6] : []);
      ctx.stroke();
      traceSegs();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.setLineDash(dashed ? [10, 6] : []);
      ctx.stroke();
      if (_active && _routeSlipwayPoint && Number.isFinite(_routeSlipwayPoint.lat) && Number.isFinite(_routeSlipwayPoint.lon)) {
      try {
        const sp = _map.project([_routeSlipwayPoint.lon, _routeSlipwayPoint.lat]);
        if (sp && sp.x >= -40 && sp.x <= w + 40 && sp.y >= -40 && sp.y <= h + 40) {
          ctx.globalAlpha = 1.0;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#06b6d4';
          ctx.beginPath(); ctx.arc(sp.x, sp.y, 9.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('С', sp.x, sp.y + 0.5);
          const lbl = String(_routeSlipwayPoint.name || 'Слип').slice(0, 22);
          ctx.font = 'bold 11px sans-serif';
          const tw = ctx.measureText(lbl).width + 12;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(sp.x - tw / 2, sp.y - 30, tw, 17);
          ctx.fillStyle = '#67e8f9';
          ctx.fillText(lbl, sp.x, sp.y - 21);
        }
      } catch (_es) {}
    }

    ctx.restore();
    };

    for (const stroke of _freehandCommittedStrokes) {
      drawStroke(stroke, '#38bdf8', 4.5, true);
    }
    if (hasLive) {
      drawStroke(_freehandLiveCoords, '#00e5ff', 5, false);
    }
  }

  function _computeRouteSignature(coords) {
    if (!Array.isArray(coords) || coords.length === 0) return 'empty';
    let sumLon = 0;
    let sumLat = 0;
    for (let i = 0; i < coords.length; i++) {
      sumLon += coords[i][0] * (i + 1);
      sumLat += coords[i][1] * (i + 1);
    }
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${coords.length}|${first[0].toFixed(5)},${first[1].toFixed(5)}|${last[0].toFixed(5)},${last[1].toFixed(5)}|${sumLon.toFixed(3)},${sumLat.toFixed(3)}`;
  }

  function _ensureRouteCanvas() {
    if (!_containerEl) return null;
    if (_routeCanvasEl && _routeCanvasEl.parentNode === _containerEl) {
      return _routeCanvasEl;
    }
    const existing = _containerEl.querySelector('#klev3dRouteCanvas');
    if (existing) {
      _routeCanvasEl = existing;
      return _routeCanvasEl;
    }
    const canvas = document.createElement('canvas');
    canvas.id = 'klev3dRouteCanvas';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:42;pointer-events:none;';
    _containerEl.appendChild(canvas);
    _routeCanvasEl = canvas;
    return canvas;
  }

  // Защита от артефактов 3D-проекции (гигантских диагональных линий при заходе вершин за камеру):
  // 1) Клиппинг в 3D clip-space против ближней плоскости камеры (w > eps) через mercatorMatrix MapLibre
  // 2) Клиппинг Liang-Barsky по границам экрана с буфером + защита от переворота знака за горизонтом
  function _clipSegment2D(x0, y0, x1, y1, xmin, ymin, xmax, ymax) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    let t0 = 0;
    let t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [x0 - xmin, xmax - x0, y0 - ymin, ymax - y0];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) {
        if (q[i] < 0) return null;
      } else {
        const r = q[i] / p[i];
        if (p[i] < 0) {
          if (r > t1) return null;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return null;
          if (r < t1) t1 = r;
        }
      }
    }
    return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
  }

  function _projectClippedSegmentsToCanvas(coords, w, h) {
    if (!_map || !Array.isArray(coords) || coords.length < 2) return [];
    const pad = 64;
    const xmin = -pad;
    const ymin = -pad;
    const xmax = w + pad;
    const ymax = h + pad;
    const segs = [];
    const tr = _map.transform;
    const m = tr && (tr.mercatorMatrix || tr.projMatrix);
    const useMatrix = Boolean(m && m.length >= 16);

    if (useMatrix) {
      const m0 = m[0], m1 = m[1], m3 = m[3];
      const m4 = m[4], m5 = m[5], m7 = m[7];
      const m12 = m[12], m13 = m[13], m15 = m[15];
      const halfW = w * 0.5;
      const halfH = h * 0.5;
      const EPS_W = 1e-5;
      const toClip = (lon, lat) => {
        const mx = (lon + 180) / 360;
        const sinLat = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180);
        const my = 0.5 - 0.25 * Math.log((1 + sinLat) / (1 - sinLat)) / Math.PI;
        return [
          m0 * mx + m4 * my + m12,
          m1 * mx + m5 * my + m13,
          m3 * mx + m7 * my + m15
        ];
      };
      // Дробим длинные отрезки (>0.035 град ~3.5 км), чтобы на 3D-наклоне линия не исчезала за плоскостью отсечения
      const denseCoords = [];
      for (let i = 0; i < coords.length; i++) {
        const c = coords[i];
        if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
          denseCoords.push(null);
          continue;
        }
        if (denseCoords.length > 0) {
          const p0 = denseCoords[denseCoords.length - 1];
          if (p0) {
            const spanDeg = Math.max(Math.abs(c[0] - p0[0]), Math.abs(c[1] - p0[1]));
            if (spanDeg > 0.035) {
              const steps = Math.min(64, Math.ceil(spanDeg / 0.035));
              for (let s = 1; s < steps; s++) {
                const t = s / steps;
                denseCoords.push([p0[0] + (c[0] - p0[0]) * t, p0[1] + (c[1] - p0[1]) * t]);
              }
            }
          }
        }
        denseCoords.push(c);
      }
      let prev = null;
      for (let i = 0; i < denseCoords.length; i++) {
        const c = denseCoords[i];
        if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
          prev = null;
          continue;
        }
        const cur = toClip(c[0], c[1]);
        if (prev) {
          let x0 = prev[0], y0 = prev[1], w0 = prev[2];
          let x1 = cur[0], y1 = cur[1], w1 = cur[2];
          if (w0 > EPS_W || w1 > EPS_W) {
            if (w0 <= EPS_W) {
              const t = (EPS_W - w0) / (w1 - w0);
              x0 = x0 + t * (x1 - x0);
              y0 = y0 + t * (y1 - y0);
              w0 = EPS_W;
            } else if (w1 <= EPS_W) {
              const t = (EPS_W - w0) / (w1 - w0);
              x1 = x0 + t * (x1 - x0);
              y1 = y0 + t * (y1 - y0);
              w1 = EPS_W;
            }
            const sx0 = (x0 / w0 + 1) * halfW;
            const sy0 = (1 - y0 / w0) * halfH;
            const sx1 = (x1 / w1 + 1) * halfW;
            const sy1 = (1 - y1 / w1) * halfH;
            if (Number.isFinite(sx0) && Number.isFinite(sy0) && Number.isFinite(sx1) && Number.isFinite(sy1)) {
              const clipped = _clipSegment2D(sx0, sy0, sx1, sy1, xmin, ymin, xmax, ymax);
              if (clipped) segs.push(clipped);
            }
          }
        }
        prev = cur;
      }
      return segs;
    }

    // Fallback если mercatorMatrix недоступен: _map.project + жесткий 2D-клиппинг и отсев выбросов за камеру
    const maxReasonable = Math.max(w, h) * 8;
    let prevPt = null;
    for (let i = 0; i < coords.length; i++) {
      let p = null;
      try {
        p = _map.project([coords[i][0], coords[i][1]]);
      } catch (_e) { p = null; }
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > maxReasonable || Math.abs(p.y) > maxReasonable) {
        prevPt = null;
        continue;
      }
      if (prevPt) {
        const clipped = _clipSegment2D(prevPt.x, prevPt.y, p.x, p.y, xmin, ymin, xmax, ymax);
        if (clipped) segs.push(clipped);
      }
      prevPt = p;
    }
    return segs;
  }

  function _redrawRouteCanvas() {
    if (!_containerEl || !_map) return;
    const hasFlyoverCursor = _active && _flyoverActive && Array.isArray(_flyoverCursorCoord) && _flyoverCursorCoord.length >= 2;
    if (!hasFlyoverCursor && !_routeCanvasEl) return;
    const canvas = _ensureRouteCanvas();
    if (!canvas) return;
    const rect = _containerEl.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!hasFlyoverCursor) return;

    ctx.save();

    // Синхронный курсор 3D-пролёта прямо на 2D-оверлее (без задержки WebWorker setData)
    if (_flyoverActive && Array.isArray(_flyoverCursorCoord) && _flyoverCursorCoord.length >= 2) {
      try {
        const pt = _map.project(_flyoverCursorCoord);
        if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
          const isCarPhase = _flyoverSplitKm > 0 && _flyoverCurKm < _flyoverSplitKm;
          const fillCol = isCarPhase ? '#38bdf8' : '#10b981';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = fillCol;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
          ctx.globalAlpha = 1.0;
          ctx.fillStyle = fillCol;
          ctx.fill();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      } catch (_e) {}
    }

    ctx.restore();
  }

  function _ensureSpotCategoryIconInMap(iconName, color, iconSvg) {
    if (!_map || !iconName || !iconSvg || _spotIconKeysReady.has(iconName)) return;
    if (_map.hasImage && _map.hasImage(iconName)) {
      _spotIconKeysReady.add(iconName);
      return;
    }
    _spotIconKeysReady.add(iconName);
    try {
      const rawSvg = String(iconSvg || '').trim();
      if (!rawSvg.startsWith('<svg')) return;
      const borderCol = String(color || '#38bdf8');
      const innerMatch = rawSvg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
      const vbMatch = rawSvg.match(/viewBox=["']([^"']+)["']/i);
      const vb = vbMatch ? vbMatch[1] : '0 0 24 24';
      const innerContent = innerMatch ? innerMatch[1] : '';
      const badgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
        <defs><filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.55"/></filter></defs>
        <circle cx="28" cy="28" r="22" fill="rgba(15,23,42,0.94)" stroke="${borderCol}" stroke-width="3.6" filter="url(#sh)"/>
        <svg x="15" y="15" width="26" height="26" viewBox="${vb}" color="${borderCol}" stroke="${borderCol}" fill="none">${innerContent}</svg>
      </svg>`;
      const img = new Image(56, 56);
      img.onload = () => {
        try {
          if (_map && !_map.hasImage(iconName)) {
            _map.addImage(iconName, img, { pixelRatio: 2 });
          }
        } catch (_ei) {}
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(badgeSvg);
    } catch (_e) {}
  }

  // Состояние 3D-пролёта (Flyover)
  let _flyoverActive = false;
  let _flyoverPaused = false;
  let _flyoverSpeedMult = 1;
  let _flyoverCoords = [];
  let _flyoverCumKm = [];
  let _flyoverTotalKm = 0;
  let _flyoverCurKm = 0;
  let _flyoverRafId = 0;
  let _flyoverLastFrameTs = 0;
  let _flyoverSmoothLat = NaN;
  let _flyoverSmoothLon = NaN;
  let _flyoverCursorCoord = null;
  let _flyoverSplitKm = 0;
  let _flyoverSlipName = '';
  let _flyoverOnEndCb = null;
  let _flyoverSmoothBearing = 0;

  // Состояние живого 3D-ведения
  let _liveNavActive = false;
  let _liveAdaptiveZoom = 15.2;
  let _liveNavPaddingAppliedH = 0;
  let _viewportResizeBound = false;
  let _viewportResizeTimer = null;
  let _liveSmoothBearing = 0;
  let _liveLastCameraTs = 0;

  // Режим свободного рисования маршрута пальцем на 3D-карте
  let _freehandActive = false;
  let _freehandOnCommit = null;
  let _freehandBound = false;
  let _freehandDrawing = false;
  let _freehandLiveCoords = [];
  let _programmaticMove = false;

  // Долгое нажатие для выбора точки на 3D-карте
  let _longPressTimer = null;
  let _longPressStartPt = null;

  function _notify(msg, type = 'info') {
    if (typeof adapter.onToast === 'function') {
      try { adapter.onToast(msg, type); } catch (_e) {}
    }
  }

  function _ensureDomNodes() {
    if (_isDesktopShell() || typeof document === 'undefined') return null;
    const stageEl = typeof adapter.getStageElement === 'function'
      ? adapter.getStageElement()
      : document.getElementById('klevArcMapStage');
    if (!stageEl) return null;

    _ensureFlyoverStylesInjected();

    let box = stageEl.querySelector('#klevMap3dContainer');
    if (!box) {
      box = document.createElement('div');
      box.id = 'klevMap3dContainer';
      box.setAttribute('aria-label', '3D карта рельефа');
      const uiMount = stageEl.querySelector('#klevArcUiOverlayMount');
      if (uiMount) stageEl.insertBefore(box, uiMount);
      else stageEl.appendChild(box);
    }
    _containerEl = box;

    if (!box.__klevMap3dPointerDownBound) {
      box.__klevMap3dPointerDownBound = true;
      box.addEventListener('pointerdown', (ev) => {
        if (typeof adapter.onMapPointerDown === 'function') {
          try { adapter.onMapPointerDown(ev); } catch (_e) {}
        }
      }, { passive: true });
    }

    let hud = stageEl.querySelector('#klev3dFlyoverHud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'klev3dFlyoverHud';
      hud.innerHTML = `
        <div class="klev-3d-fly-header">
          <span style="font-size:12px;font-weight:900;color:var(--ice);white-space:nowrap;">3D ПРОЛЁТ</span>
          <div class="klev-3d-fly-metrics">
            <span id="klev3dFlyDistText">0.0 / 0.0 км</span>
            <span id="klev3dFlyElevText">Высота: -- м</span>
          </div>
          <button type="button" class="klev-3d-fly-btn" id="klev3dFlyCloseBtn" style="min-height:44px;padding:2px 10px;">Закрыть</button>
        </div>
        <input type="range" class="klev-3d-fly-scrubber" id="klev3dFlyScrubber" min="0" max="1000" value="0" aria-label="Прогресс пролёта" />
        <div class="klev-3d-fly-controls">
          <button type="button" class="klev-3d-fly-btn is-active" id="klev3dFlyPlayPauseBtn">Пауза</button>
          <button type="button" class="klev-3d-fly-btn is-active" data-fly-speed="1">1x</button>
          <button type="button" class="klev-3d-fly-btn" data-fly-speed="2">2x</button>
          <button type="button" class="klev-3d-fly-btn" data-fly-speed="4">4x</button>
        </div>
      `;
      stageEl.appendChild(hud);
      _bindFlyoverHudEvents(hud);
    }
    _flyoverHudEl = hud;

    let badge = stageEl.querySelector('#klev3dLiveNavBadge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'klev3dLiveNavBadge';
      badge.innerHTML = `
        <span id="klev3dLiveNavLabel">3D-ведение активно</span>
        <button type="button" class="klev-3d-fly-btn" id="klev3dLiveNavStopBtn" style="min-height:44px;padding:2px 8px;">Выйти</button>
      `;
      stageEl.appendChild(badge);
      const stopBtn = badge.querySelector('#klev3dLiveNavStopBtn');
      if (stopBtn) {
        stopBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          stopLive3dNav();
        });
      }
    }
    _liveNavBadgeEl = badge;

    return _containerEl;
  }

  function _bindFlyoverHudEvents(hud) {
    const closeBtn = hud.querySelector('#klev3dFlyCloseBtn');
    const playPauseBtn = hud.querySelector('#klev3dFlyPlayPauseBtn');
    const scrubber = hud.querySelector('#klev3dFlyScrubber');
    const speedBtns = hud.querySelectorAll('[data-fly-speed]');

    if (closeBtn) {
      closeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        stopFlyover();
      });
    }
    if (playPauseBtn) {
      playPauseBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        toggleFlyoverPause();
      });
    }
    if (scrubber) {
      scrubber.addEventListener('input', (ev) => {
        ev.stopPropagation();
        const frac = Number(scrubber.value || 0) / 1000;
        seekFlyover(frac);
      });
    }
    speedBtns.forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const mult = Number(btn.getAttribute('data-fly-speed')) || 1;
        setFlyoverSpeed(mult);
      });
    });
  }

  function _updateFlyoverHudUi(elevMeters) {
    if (!_flyoverHudEl) return;
    const distEl = _flyoverHudEl.querySelector('#klev3dFlyDistText');
    const elevEl = _flyoverHudEl.querySelector('#klev3dFlyElevText');
    const scrubber = _flyoverHudEl.querySelector('#klev3dFlyScrubber');
    const ppBtn = _flyoverHudEl.querySelector('#klev3dFlyPlayPauseBtn');

    if (distEl) {
      const phasePrefix = _flyoverSplitKm > 0
        ? (_flyoverCurKm < _flyoverSplitKm ? 'Авто • ' : 'Лодка • ')
        : '';
      distEl.textContent = `${phasePrefix}${_flyoverCurKm.toFixed(1)} / ${_flyoverTotalKm.toFixed(1)} км`;
    }
    if (elevEl) {
      elevEl.textContent = Number.isFinite(elevMeters) ? `Высота: ${Math.round(elevMeters)} м` : 'Высота: -- м';
    }
    if (scrubber && _flyoverTotalKm > 0) {
      scrubber.value = String(Math.round((_flyoverCurKm / _flyoverTotalKm) * 1000));
    }
    if (ppBtn) {
      ppBtn.textContent = _flyoverPaused ? 'Старт' : 'Пауза';
      ppBtn.classList.toggle('is-active', !_flyoverPaused);
    }
    _flyoverHudEl.querySelectorAll('[data-fly-speed]').forEach((btn) => {
      const m = Number(btn.getAttribute('data-fly-speed')) || 1;
      btn.classList.toggle('is-active', m === _flyoverSpeedMult);
    });
  }

  function _applyVisualFiltersToMap() {
    if (_containerEl) {
      _containerEl.classList.toggle('is-antiglare', Boolean(_visualFilters.dim));
    }
    if (!_map || !_styleLoaded) return;
    const cfg = MAP3D_STYLES[_styleId] || MAP3D_STYLES.terrain3d;
    try {
      const layers = _map.getStyle()?.layers || [];
      for (const lyr of layers) {
        if (!lyr || !lyr.id || lyr.id.startsWith('klev-')) continue;
        const lid = String(lyr.id).toLowerCase();
        const srcLyr = String(lyr['source-layer'] || '').toLowerCase();
        const isWaterFill = lyr.type === 'fill' && (lid.includes('water') || srcLyr === 'water');
        const isWaterwayLine = lyr.type === 'line' && (lid.includes('waterway') || lid.includes('river') || srcLyr === 'waterway');
        const isWaterLabel = lyr.type === 'symbol' && (lid.includes('water') || lid.includes('river') || lid.includes('lake') || srcLyr === 'water_name' || srcLyr === 'waterway');

        if (isWaterFill) {
          if (!_origWaterPaintCache.has(lyr.id)) {
            _origWaterPaintCache.set(lyr.id, {
              fillColor: _map.getPaintProperty(lyr.id, 'fill-color')
            });
          }
          const orig = _origWaterPaintCache.get(lyr.id);
          if (_visualFilters.hydro) {
            _map.setPaintProperty(lyr.id, 'fill-color', cfg.isDark ? '#0369a1' : '#0284c7');
          } else if (orig && orig.fillColor !== undefined) {
            _map.setPaintProperty(lyr.id, 'fill-color', orig.fillColor);
          }
        }
        if (isWaterwayLine) {
          if (!_origWaterPaintCache.has(lyr.id)) {
            _origWaterPaintCache.set(lyr.id, {
              lineColor: _map.getPaintProperty(lyr.id, 'line-color'),
              lineWidth: _map.getPaintProperty(lyr.id, 'line-width')
            });
          }
          const orig = _origWaterPaintCache.get(lyr.id);
          if (_visualFilters.hydro) {
            _map.setPaintProperty(lyr.id, 'line-color', cfg.isDark ? '#38bdf8' : '#0369a1');
            _map.setPaintProperty(lyr.id, 'line-width', ['interpolate', ['linear'], ['zoom'], 8, 2.2, 13, 4.5, 16, 7.5]);
          } else if (orig) {
            if (orig.lineColor !== undefined) _map.setPaintProperty(lyr.id, 'line-color', orig.lineColor);
            if (orig.lineWidth !== undefined) _map.setPaintProperty(lyr.id, 'line-width', orig.lineWidth);
          }
        }
        if (isWaterLabel) {
          _map.setLayoutProperty(lyr.id, 'visibility', (_visualFilters.hydro || _visualFilters.labels) ? 'visible' : 'none');
        }
      }
      if (_map.getLayer('klev-river-flow-line')) {
        _map.setLayoutProperty('klev-river-flow-line', 'visibility', _visualFilters.riverFlow ? 'visible' : 'none');
      }
      if (_map.getLayer('klev-river-flow-arrows')) {
        _map.setLayoutProperty('klev-river-flow-arrows', 'visibility', _visualFilters.riverFlow ? 'visible' : 'none');
      }
    } catch (_e) {}
  }

  let _treesRefreshTimer = null;
  let _treesMoveBound = false;

  function _registerProceduralBiomeImages(isDark) {
    if (!_map || typeof document === 'undefined') return;
    const makeCanvasImg = (w, h, drawFn) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      drawFn(ctx, w, h);
      return ctx.getImageData(0, 0, w, h);
    };

    const addOrUpdate = (name, imgData) => {
      if (!imgData) return;
      try {
        if (_map.hasImage(name)) _map.removeImage(name);
        _map.addImage(name, imgData, { pixelRatio: 2 });
      } catch (_e) {}
    };

    // Болотная текстура (сине-оливковые кочки и вода)
    addOrUpdate('klev-pat-wetland', makeCanvasImg(32, 32, (ctx, w, h) => {
      ctx.fillStyle = isDark ? 'rgba(20, 62, 74, 0.55)' : 'rgba(134, 197, 178, 0.42)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.42)' : 'rgba(14, 116, 144, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(3, 10); ctx.lineTo(13, 10);
      ctx.moveTo(17, 22); ctx.lineTo(29, 22);
      ctx.moveTo(6, 28); ctx.lineTo(14, 28);
      ctx.stroke();
      ctx.fillStyle = isDark ? 'rgba(74, 222, 128, 0.35)' : 'rgba(63, 128, 72, 0.45)';
      ctx.fillRect(18, 8, 5, 2);
      ctx.fillRect(4, 18, 5, 2);
    }));

    // 2.5D спрайты деревьев: треугольная ель, круглая лиственная крона, смешанная пара, куст тундры
    addOrUpdate('klev-tree-conifer', makeCanvasImg(32, 40, (ctx) => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath(); ctx.ellipse(16, 36, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isDark ? '#5c4033' : '#6b4423';
      ctx.fillRect(14, 30, 4, 7);
      const greens = isDark ? ['#14532d', '#166534', '#15803d'] : ['#166534', '#15803d', '#228b22'];
      [[16, 4, 6, 18, 26, 18], [16, 11, 4, 25, 28, 25], [16, 18, 3, 32, 29, 32]].forEach((t, idx) => {
        ctx.fillStyle = greens[idx];
        ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(t[2], t[3]); ctx.lineTo(t[4], t[5]); ctx.closePath(); ctx.fill();
      });
    }));

    addOrUpdate('klev-tree-deciduous', makeCanvasImg(32, 40, (ctx) => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath(); ctx.ellipse(16, 36, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isDark ? '#5c4033' : '#71492c';
      ctx.fillRect(14, 26, 4, 10);
      ctx.fillStyle = isDark ? '#2d6a3e' : '#4d9a3e';
      ctx.beginPath(); ctx.arc(16, 18, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isDark ? '#3f8f54' : '#6ec254';
      ctx.beginPath(); ctx.arc(13, 14, 6, 0, Math.PI * 2); ctx.fill();
    }));

    addOrUpdate('klev-tree-mixed', makeCanvasImg(40, 40, (ctx) => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath(); ctx.ellipse(20, 36, 13, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      // Лиственное слева
      ctx.fillStyle = '#6b4423'; ctx.fillRect(11, 27, 3, 9);
      ctx.fillStyle = isDark ? '#2f7041' : '#58a846';
      ctx.beginPath(); ctx.arc(12, 20, 8.5, 0, Math.PI * 2); ctx.fill();
      // Ель справа
      ctx.fillStyle = '#5c4033'; ctx.fillRect(26, 30, 3, 7);
      ctx.fillStyle = isDark ? '#14532d' : '#15803d';
      ctx.beginPath(); ctx.moveTo(27.5, 6); ctx.lineTo(18, 31); ctx.lineTo(37, 31); ctx.closePath(); ctx.fill();
    }));

    addOrUpdate('klev-tree-shrub', makeCanvasImg(28, 24, (ctx) => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(14, 20, 9, 2.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isDark ? '#365314' : '#5c7c32';
      ctx.beginPath(); ctx.arc(10, 14, 6, 0, Math.PI * 2); ctx.arc(18, 14, 5.5, 0, Math.PI * 2); ctx.arc(14, 11, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isDark ? '#4d7c0f' : '#84a948';
      ctx.beginPath(); ctx.arc(12, 11, 3.5, 0, Math.PI * 2); ctx.fill();
    }));
  }

  function _applyBiomeAndRoadEnhancements(cfg) {
    if (!_map) return;
    const isDark = Boolean(cfg?.isDark);
    try {
      const layers = _map.getStyle()?.layers || [];
      for (const lyr of layers) {
        if (!lyr || !lyr.id || lyr.id.startsWith('klev-')) continue;
        const lid = String(lyr.id).toLowerCase();
        const srcLyr = String(lyr['source-layer'] || '').toLowerCase();

        // 1. Читаемая графитово-сумеречная палитра (на базе liberty: все дороги видны даже на солнце)
        if (isDark) {
          if (lyr.type === 'background') {
            _map.setPaintProperty(lyr.id, 'background-color', '#2b3648');
          } else if (lyr.type === 'fill' && (srcLyr === 'landuse' || srcLyr === 'landcover' || lid.includes('land') || lid.includes('park') || lid.includes('residential') || lid.includes('building'))) {
            if (!lid.includes('water') && !lid.includes('wood') && !lid.includes('forest') && !lid.includes('wetland')) {
              _map.setPaintProperty(lyr.id, 'fill-color', lid.includes('building') ? '#3b4a62' : '#324054');
            }
          } else if (lyr.type === 'fill' && (srcLyr === 'water' || lid.includes('water'))) {
            _map.setPaintProperty(lyr.id, 'fill-color', '#1e64c8');
          } else if (lyr.type === 'line' && (srcLyr === 'waterway' || lid.includes('waterway') || lid.includes('river'))) {
            _map.setPaintProperty(lyr.id, 'line-color', '#38bdf8');
          } else if (lyr.type === 'symbol' && _map.getLayoutProperty(lyr.id, 'text-field')) {
            try {
              _map.setPaintProperty(lyr.id, 'text-color', '#f8fafc');
              _map.setPaintProperty(lyr.id, 'text-halo-color', '#0f172a');
              _map.setPaintProperty(lyr.id, 'text-halo-width', 1.6);
            } catch (_et) {}
          }
        }

        // 2. Ясная дифференциация биомов (лес, болото, степь/луг, песок)
        if (lyr.type === 'fill' && (srcLyr === 'landcover' || lid.includes('wood') || lid.includes('forest') || lid.includes('wetland') || lid.includes('grass') || lid.includes('sand'))) {
          if (lid.includes('wood') || lid.includes('forest')) {
            _map.setPaintProperty(lyr.id, 'fill-color', isDark ? '#1b3b2b' : '#b7d9a8');
            _map.setPaintProperty(lyr.id, 'fill-opacity', isDark ? 0.72 : 0.68);
          } else if (lid.includes('wetland') || lid.includes('marsh') || lid.includes('swamp')) {
            if (_map.hasImage('klev-pat-wetland')) {
              _map.setPaintProperty(lyr.id, 'fill-pattern', 'klev-pat-wetland');
              _map.setPaintProperty(lyr.id, 'fill-opacity', 0.85);
            } else {
              _map.setPaintProperty(lyr.id, 'fill-color', isDark ? '#164e63' : '#99d5c9');
            }
          } else if (lid.includes('grass') || lid.includes('meadow') || lid.includes('steppe')) {
            _map.setPaintProperty(lyr.id, 'fill-color', isDark ? '#243528' : '#dde8c3');
          } else if (lid.includes('sand') || lid.includes('beach')) {
            _map.setPaintProperty(lyr.id, 'fill-color', isDark ? '#4a4232' : '#f1e3b8');
          }
        }

        // 3. Усиление видимости дорог (как на Яндекс Гибриде)
        if (lyr.type === 'line' && (srcLyr === 'transportation' || lid.includes('road') || lid.includes('highway') || lid.includes('motorway') || lid.includes('trunk') || lid.includes('primary') || lid.includes('secondary') || lid.includes('tertiary') || lid.includes('track'))) {
          if (lid.includes('casing')) {
            _map.setPaintProperty(lyr.id, 'line-color', isDark ? '#0f172a' : '#64748b');
            _map.setPaintProperty(lyr.id, 'line-opacity', 0.85);
          } else if (lid.includes('motorway') || lid.includes('trunk')) {
            _map.setPaintProperty(lyr.id, 'line-color', isDark ? '#fb923c' : '#ea580c');
            _map.setPaintProperty(lyr.id, 'line-opacity', 0.98);
          } else if (lid.includes('primary') || lid.includes('secondary')) {
            _map.setPaintProperty(lyr.id, 'line-color', isDark ? '#fde047' : '#eab308');
            _map.setPaintProperty(lyr.id, 'line-opacity', 0.96);
          } else if (lid.includes('tertiary') || lid.includes('minor') || lid.includes('street') || lid.includes('service') || lid.includes('road') || lid.includes('highway')) {
            _map.setPaintProperty(lyr.id, 'line-color', isDark ? '#cbd5e1' : '#ffffff');
            _map.setPaintProperty(lyr.id, 'line-opacity', isDark ? 0.92 : 0.94);
          } else if (lid.includes('track') || lid.includes('path')) {
            _map.setPaintProperty(lyr.id, 'line-color', isDark ? '#94a3b8' : '#78716c');
            _map.setPaintProperty(lyr.id, 'line-opacity', 0.86);
          }
        }
      }
    } catch (_e) {}
  }

  function _refreshProcedural3dTrees() {
    if (!_map || !_styleLoaded || !_active) return;
    const src = _map.getSource('klev-3d-trees-src');
    if (!src) return;
    const z = Number(_map.getZoom() || 0);
    if (z < 13.0) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    try {
      const styleSources = _map.getStyle()?.sources || {};
      const vecSourceKey = Object.keys(styleSources).find((k) => styleSources[k]?.type === 'vector' && k !== 'klev-contours');
      if (!vecSourceKey) return;
      const woodFeats = _map.querySourceFeatures(vecSourceKey, {
        sourceLayer: 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['wood', 'forest']]]
      }) || [];
      if (!woodFeats.length) {
        src.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      const b = _map.getBounds();
      const swLat = b.getSouth(), neLat = b.getNorth(), swLon = b.getWest(), neLon = b.getEast();
      const stepDeg = z >= 15.5 ? 0.0011 : (z >= 14.3 ? 0.0020 : 0.0034);
      const pipRing = (lon, lat, ring) => {
        let inside = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
          if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi)) inside = !inside;
        }
        return inside;
      };
      const polys = [];
      for (const f of woodFeats) {
        const g = f?.geometry;
        if (!g) continue;
        const ringsList = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
        for (const poly of ringsList) {
          if (!poly || !poly[0] || poly[0].length < 3) continue;
          let minLo = Infinity, maxLo = -Infinity, minLa = Infinity, maxLa = -Infinity;
          for (const p of poly[0]) {
            if (p[0] < minLo) minLo = p[0];
            if (p[0] > maxLo) maxLo = p[0];
            if (p[1] < minLa) minLa = p[1];
            if (p[1] > maxLa) maxLa = p[1];
          }
          if (maxLa < swLat || minLa > neLat || maxLo < swLon || minLo > neLon) continue;
          polys.push({ outer: poly[0], holes: poly.slice(1), minLo, maxLo, minLa, maxLa });
        }
      }
      const out = [];
      const maxTrees = 420;
      const laStart = Math.floor(swLat / stepDeg) * stepDeg;
      const loStart = Math.floor(swLon / stepDeg) * stepDeg;
      for (let la = laStart; la <= neLat && out.length < maxTrees; la += stepDeg) {
        for (let lo = loStart; lo <= neLon && out.length < maxTrees; lo += stepDeg * 1.45) {
          const h1 = Math.sin(la * 12989.13 + lo * 78233.71) * 43758.5453;
          const r1 = h1 - Math.floor(h1);
          const h2 = Math.sin(la * 39346.77 + lo * 11135.19) * 24634.6345;
          const r2 = h2 - Math.floor(h2);
          const jLat = la + (r1 - 0.5) * stepDeg * 0.72;
          const jLon = lo + (r2 - 0.5) * stepDeg * 1.05;
          let inWood = false;
          for (const pl of polys) {
            if (jLat < pl.minLa || jLat > pl.maxLa || jLon < pl.minLo || jLon > pl.maxLo) continue;
            if (pipRing(jLon, jLat, pl.outer)) {
              let inHole = false;
              for (const hl of pl.holes) {
                if (pipRing(jLon, jLat, hl)) { inHole = true; break; }
              }
              if (!inHole) { inWood = true; break; }
            }
          }
          if (!inWood) continue;
          let icon = 'klev-tree-conifer';
          let scale = 0.62 + r1 * 0.28;
          if (jLat >= 65.0) {
            icon = r2 < 0.62 ? 'klev-tree-shrub' : 'klev-tree-conifer';
            scale = r2 < 0.62 ? (0.55 + r1 * 0.22) : (0.50 + r1 * 0.22);
          } else if (jLat >= 55.0) {
            icon = r2 < 0.60 ? 'klev-tree-conifer' : (r2 < 0.82 ? 'klev-tree-mixed' : 'klev-tree-deciduous');
          } else if (jLat >= 48.0) {
            icon = r2 < 0.58 ? 'klev-tree-deciduous' : (r2 < 0.82 ? 'klev-tree-mixed' : 'klev-tree-conifer');
          } else {
            icon = r2 < 0.65 ? 'klev-tree-deciduous' : 'klev-tree-shrub';
            scale = 0.56 + r1 * 0.22;
          }
          out.push({
            type: 'Feature',
            properties: { icon, scale },
            geometry: { type: 'Point', coordinates: [jLon, jLat] }
          });
        }
      }
      src.setData({ type: 'FeatureCollection', features: out });
    } catch (_e) {}
  }

  function extractVisibleWaterElements(bbox = null) {
    if (!_map || !_styleLoaded) return null;
    try {
      const styleSources = _map.getStyle()?.sources || {};
      const vecSourceKey = Object.keys(styleSources).find((k) => styleSources[k]?.type === 'vector' && k !== 'klev-contours');
      if (!vecSourceKey) return null;
      const waterFeats = _map.querySourceFeatures(vecSourceKey, { sourceLayer: 'water' }) || [];
      const waterwayFeats = _map.querySourceFeatures(vecSourceKey, { sourceLayer: 'waterway' }) || [];
      if (!waterFeats.length && !waterwayFeats.length) return null;

      let swLat = -90, swLon = -180, neLat = 90, neLon = 180;
      if (bbox && Number.isFinite(bbox.south) && Number.isFinite(bbox.north) && Number.isFinite(bbox.west) && Number.isFinite(bbox.east)) {
        swLat = bbox.south; neLat = bbox.north; swLon = bbox.west; neLon = bbox.east;
      }

      const elements = [];
      let synthId = 900000000;
      const seenKeys = new Set();

      const ringIntersects = (ring) => {
        if (!Array.isArray(ring) || ring.length < 2) return false;
        let minLa = Infinity, maxLa = -Infinity, minLo = Infinity, maxLo = -Infinity;
        for (const p of ring) {
          if (p[1] < minLa) minLa = p[1];
          if (p[1] > maxLa) maxLa = p[1];
          if (p[0] < minLo) minLo = p[0];
          if (p[0] > maxLo) maxLo = p[0];
        }
        return !(maxLa < swLat || minLa > neLat || maxLo < swLon || minLo > neLon);
      };

      const toGeom = (ring) => ring.map((p) => ({ lat: Number(p[1]), lon: Number(p[0]) }));

      for (const f of waterFeats) {
        const g = f?.geometry;
        if (!g) continue;
        const cls = String(f?.properties?.class || 'river').toLowerCase();
        const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
        for (const poly of polys) {
          if (!poly || !poly[0] || poly[0].length < 3) continue;
          if (!ringIntersects(poly[0])) continue;
          const k = `w_${poly[0].length}_${poly[0][0][0].toFixed(4)}_${poly[0][0][1].toFixed(4)}`;
          if (seenKeys.has(k)) continue;
          seenKeys.add(k);
          elements.push({
            type: 'way',
            id: ++synthId,
            tags: { natural: 'water', water: cls === 'lake' || cls === 'pond' ? cls : 'river', _source: 'maplibre_mvt' },
            geometry: toGeom(poly[0])
          });
          // Острова внутри полигона реки (внутренние кольца)
          for (let hi = 1; hi < poly.length; hi++) {
            const hole = poly[hi];
            if (!hole || hole.length < 3 || !ringIntersects(hole)) continue;
            elements.push({
              type: 'way',
              id: ++synthId,
              tags: { place: 'island', _source: 'maplibre_mvt' },
              geometry: toGeom(hole)
            });
          }
        }
      }

      for (const f of waterwayFeats) {
        const g = f?.geometry;
        if (!g) continue;
        const cls = String(f?.properties?.class || 'river').toLowerCase();
        if (cls === 'ditch' || cls === 'drain') continue;
        const lines = g.type === 'LineString' ? [g.coordinates] : (g.type === 'MultiLineString' ? g.coordinates : []);
        for (const line of lines) {
          if (!line || line.length < 2 || !ringIntersects(line)) continue;
          const k = `ww_${line.length}_${line[0][0].toFixed(4)}_${line[0][1].toFixed(4)}`;
          if (seenKeys.has(k)) continue;
          seenKeys.add(k);
          elements.push({
            type: 'way',
            id: ++synthId,
            tags: { waterway: (cls === 'stream' || cls === 'canal') ? cls : 'river', _source: 'maplibre_mvt' },
            geometry: toGeom(line)
          });
        }
      }
      return elements.length > 0 ? elements : null;
    } catch (_e) {
      return null;
    }
  }

  function extractVisibleTerrainElements(bbox = null) {
    if (!_map || !_styleLoaded) return null;
    try {
      const styleSources = _map.getStyle()?.sources || {};
      const vecSourceKey = Object.keys(styleSources).find((k) => styleSources[k]?.type === 'vector' && k !== 'klev-contours');
      if (!vecSourceKey) return null;

      let swLat = -90, swLon = -180, neLat = 90, neLon = 180;
      if (bbox && Number.isFinite(bbox.south) && Number.isFinite(bbox.north) && Number.isFinite(bbox.west) && Number.isFinite(bbox.east)) {
        swLat = bbox.south; neLat = bbox.north; swLon = bbox.west; neLon = bbox.east;
      }

      const elements = extractVisibleWaterElements(bbox) || [];
      let synthId = 950000000;
      const seenKeys = new Set();

      const ringIntersects = (ring) => {
        if (!Array.isArray(ring) || ring.length < 2) return false;
        let minLa = Infinity, maxLa = -Infinity, minLo = Infinity, maxLo = -Infinity;
        for (const p of ring) {
          if (p[1] < minLa) minLa = p[1];
          if (p[1] > maxLa) maxLa = p[1];
          if (p[0] < minLo) minLo = p[0];
          if (p[0] > maxLo) maxLo = p[0];
        }
        return !(maxLa < swLat || minLa > neLat || maxLo < swLon || minLo > neLon);
      };
      const toGeom = (ring) => ring.map((p) => ({ lat: Number(p[1]), lon: Number(p[0]) }));

      // 1. Дороги, грунтовки, просеки (transportation)
      const roadFeats = _map.querySourceFeatures(vecSourceKey, { sourceLayer: 'transportation' }) || [];
      for (const f of roadFeats) {
        const g = f?.geometry;
        if (!g) continue;
        const cls = String(f?.properties?.class || 'track').toLowerCase();
        const lines = g.type === 'LineString' ? [g.coordinates] : (g.type === 'MultiLineString' ? g.coordinates : []);
        for (const line of lines) {
          if (!line || line.length < 2 || !ringIntersects(line)) continue;
          const k = `rd_${cls}_${line.length}_${line[0][0].toFixed(4)}_${line[0][1].toFixed(4)}`;
          if (seenKeys.has(k)) continue;
          seenKeys.add(k);
          elements.push({
            type: 'way',
            id: ++synthId,
            tags: { highway: cls, _source: 'maplibre_mvt' },
            geometry: toGeom(line)
          });
        }
      }

      // 2. Лес и болота (landcover)
      const lcFeats = _map.querySourceFeatures(vecSourceKey, { sourceLayer: 'landcover' }) || [];
      for (const f of lcFeats) {
        const g = f?.geometry;
        if (!g) continue;
        const cls = String(f?.properties?.class || '').toLowerCase();
        if (cls !== 'wood' && cls !== 'forest' && cls !== 'wetland') continue;
        const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
        for (const poly of polys) {
          if (!poly || !poly[0] || poly[0].length < 3 || !ringIntersects(poly[0])) continue;
          const k = `lc_${cls}_${poly[0].length}_${poly[0][0][0].toFixed(4)}_${poly[0][0][1].toFixed(4)}`;
          if (seenKeys.has(k)) continue;
          seenKeys.add(k);
          elements.push({
            type: 'way',
            id: ++synthId,
            tags: cls === 'wetland' ? { natural: 'wetland', _source: 'maplibre_mvt' } : { natural: 'wood', _source: 'maplibre_mvt' },
            geometry: toGeom(poly[0])
          });
        }
      }

      // 3. Здания (building) — жёсткий барьер для снегохода и квадрика
      const bldFeats = _map.querySourceFeatures(vecSourceKey, { sourceLayer: 'building' }) || [];
      let bldCount = 0;
      for (const f of bldFeats) {
        if (bldCount >= 600) break;
        const g = f?.geometry;
        if (!g) continue;
        const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
        for (const poly of polys) {
          if (!poly || !poly[0] || poly[0].length < 3 || !ringIntersects(poly[0])) continue;
          bldCount++;
          elements.push({
            type: 'way',
            id: ++synthId,
            tags: { building: 'yes', _source: 'maplibre_mvt' },
            geometry: toGeom(poly[0])
          });
        }
      }

      return elements.length > 0 ? elements : null;
    } catch (_e) {
      return null;
    }
  }

  function _attachTerrainAndCustomLayers() {
    if (!_map || !_maplibregl) return;
    _origWaterPaintCache = new Map();
    const cfg = MAP3D_STYLES[_styleId] || MAP3D_STYLES.terrain3d;

    // 1. Источник DEM рельефа (через офлайн-протокол klev-offline://)
    try {
      if (!_map.getSource('klev-dem')) {
        _map.addSource('klev-dem', {
          type: 'raster-dem',
          tiles: ['klev-offline://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
          encoding: 'terrarium',
          tileSize: 256,
          maxzoom: 12
        });
      }
      if (typeof _map.setTerrain === 'function') {
        _map.setTerrain({ source: 'klev-dem', exaggeration: cfg.exaggeration || 1.4 });
      }
    } catch (_e) {}

    // 2. Отмывка рельефа (hillshade)
    try {
      if (!_map.getLayer('klev-hillshade')) {
        const layers = _map.getStyle()?.layers || [];
        const firstSymbol = layers.find((l) => l.type === 'symbol');
        _map.addLayer({
          id: 'klev-hillshade',
          type: 'hillshade',
          source: 'klev-dem',
          layout: { visibility: 'visible' },
          paint: {
            'hillshade-shadow-color': cfg.hillshadeShadow,
            'hillshade-highlight-color': cfg.hillshadeHighlight,
            'hillshade-accent-color': cfg.hillshadeAccent,
            'hillshade-exaggeration': cfg.hillshadeExaggeration
          }
        }, firstSymbol ? firstSymbol.id : undefined);
      }
    } catch (_e) {}

    // 3. Изолинии высот (maplibre-contour, если загружен)
    try {
      if (typeof window !== 'undefined' && window.mlcontour && typeof window.mlcontour.DemSource === 'function') {
        if (!_demContourSource) {
          _demContourSource = new window.mlcontour.DemSource({
            url: DEM_FALLBACK_URL,
            encoding: 'terrarium',
            maxzoom: 12,
            worker: true,
            cacheSize: 100,
            timeoutMs: 8000
          });
          _demContourSource.setupMaplibre(_maplibregl);
        }
        if (!_map.getSource('klev-contours')) {
          _map.addSource('klev-contours', {
            type: 'vector',
            tiles: [
              _demContourSource.contourProtocolUrl({
                thresholds: {
                  9: [50, 200],
                  11: [20, 100],
                  12: [10, 50],
                  14: [5, 25]
                },
                contourLayer: 'contours',
                elevationKey: 'ele',
                levelKey: 'level'
              })
            ],
            maxzoom: 15
          });
        }
        if (!_map.getLayer('klev-contour-lines')) {
          _map.addLayer({
            id: 'klev-contour-lines',
            type: 'line',
            source: 'klev-contours',
            'source-layer': 'contours',
            paint: {
              'line-color': cfg.contourColor,
              'line-width': ['match', ['get', 'level'], 1, 1.35, 0.7]
            }
          });
        }
      }
    } catch (_e) {}

    // 4. 3D-здания (если векторный стиль OpenFreeMap содержит слой building)
    try {
      const styleSources = _map.getStyle()?.sources || {};
      const vecSourceKey = Object.keys(styleSources).find((k) => styleSources[k]?.type === 'vector' && k !== 'klev-contours');
      if (vecSourceKey && !_map.getLayer('klev-3d-buildings')) {
        _map.addLayer({
          id: 'klev-3d-buildings',
          source: vecSourceKey,
          'source-layer': 'building',
          type: 'fill-extrusion',
          minzoom: 14,
          paint: {
            'fill-extrusion-color': cfg.buildingColor,
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 10],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.72
          }
        });
      }
    } catch (_e) {}

    // 5. GeoJSON-слои приложения (Гексагоны, Течение, Батиметрия, Черновики маршрута, Маршрут, Точки, GPS)
    _ensureAppOverlaySourcesAndLayers(cfg);

    // 5.5 Процедурные биомы (лес/болото/степь), усиление дорог и сумеречная палитра
    _registerProceduralBiomeImages(Boolean(cfg.isDark));
    _applyBiomeAndRoadEnhancements(cfg);
    if (!_treesMoveBound && _map && typeof _map.on === 'function') {
      _treesMoveBound = true;
      const scheduleTrees = () => {
        if (_treesRefreshTimer) clearTimeout(_treesRefreshTimer);
        _treesRefreshTimer = setTimeout(_refreshProcedural3dTrees, 220);
      };
      _map.on('moveend', scheduleTrees);
      _map.on('idle', scheduleTrees);
    }
    setTimeout(_refreshProcedural3dTrees, 350);

    // 6. Применяем 3D-фильтры (Контраст русел, Названия рек, Антиблик, Течение рек)
    _applyVisualFiltersToMap();

    if (_lastDataPayload) {
      _applyDataPayloadToMap(_lastDataPayload);
    }
    _syncUserGpsZOrder();
  }

  function _ensureAppOverlaySourcesAndLayers(cfg) {
    const emptyFc = { type: 'FeatureCollection', features: [] };

    const ensureSource = (id) => {
      if (!_map.getSource(id)) {
        _map.addSource(id, { type: 'geojson', data: emptyFc });
      }
    };

    try {
      // Процедурные 2.5D-деревья и кусты тундры (zoom 13+)
      ensureSource('klev-3d-trees-src');
      if (!_map.getLayer('klev-3d-trees')) {
        _map.addLayer({
          id: 'klev-3d-trees',
          type: 'symbol',
          source: 'klev-3d-trees-src',
          minzoom: 13.0,
          layout: {
            'icon-image': ['get', 'icon'],
            'icon-size': ['coalesce', ['get', 'scale'], 0.72],
            'icon-anchor': 'bottom',
            'icon-pitch-alignment': 'viewport',
            'icon-rotation-alignment': 'viewport',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          },
          paint: {
            'icon-opacity': ['interpolate', ['linear'], ['zoom'], 13.0, 0.0, 13.6, 0.88, 16.5, 0.96]
          }
        });
      }

      // Офлайн-квадраты (приглушённый зелёный пунктир без лишнего свечения)
      const isDarkOff = Boolean(cfg?.isDark);
      ensureSource('klev-offline-squares-src');
      if (!_map.getLayer('klev-offline-squares-fill')) {
        _map.addLayer({
          id: 'klev-offline-squares-fill',
          type: 'fill',
          source: 'klev-offline-squares-src',
          paint: { 'fill-color': isDarkOff ? '#22c55e' : '#16a34a', 'fill-opacity': isDarkOff ? 0.02 : 0.025 }
        });
      }
      if (!_map.getLayer('klev-offline-squares-casing')) {
        _map.addLayer({
          id: 'klev-offline-squares-casing',
          type: 'line',
          source: 'klev-offline-squares-src',
          paint: { 'line-color': isDarkOff ? 'rgba(15,23,42,0.35)' : 'rgba(255,255,255,0.45)', 'line-width': 2.2, 'line-opacity': 0.30 }
        });
      }
      if (!_map.getLayer('klev-offline-squares-line')) {
        _map.addLayer({
          id: 'klev-offline-squares-line',
          type: 'line',
          source: 'klev-offline-squares-src',
          paint: { 'line-color': isDarkOff ? '#22c55e' : '#15803d', 'line-width': 1.5, 'line-dasharray': [5, 4], 'line-opacity': 0.42 }
        });
      }

      // Офлайн-коридоры (приглушённый бирюзовый пунктир без лишнего свечения)
      ensureSource('klev-offline-corridors-src');
      if (!_map.getLayer('klev-offline-corridors-fill')) {
        _map.addLayer({
          id: 'klev-offline-corridors-fill',
          type: 'fill',
          source: 'klev-offline-corridors-src',
          paint: { 'fill-color': isDarkOff ? '#06b6d4' : '#0891b2', 'fill-opacity': isDarkOff ? 0.02 : 0.025 }
        });
      }
      if (!_map.getLayer('klev-offline-corridors-casing')) {
        _map.addLayer({
          id: 'klev-offline-corridors-casing',
          type: 'line',
          source: 'klev-offline-corridors-src',
          paint: { 'line-color': isDarkOff ? 'rgba(15,23,42,0.35)' : 'rgba(255,255,255,0.45)', 'line-width': 2.4, 'line-opacity': 0.30 }
        });
      }
      if (!_map.getLayer('klev-offline-corridors-line')) {
        _map.addLayer({
          id: 'klev-offline-corridors-line',
          type: 'line',
          source: 'klev-offline-corridors-src',
          paint: { 'line-color': isDarkOff ? '#06b6d4' : '#0e7490', 'line-width': 1.6, 'line-dasharray': [5, 4], 'line-opacity': 0.45 }
        });
      }

      // Гексагоны Круга (14 дней с плавным затуханием)
      ensureSource('klev-hexagons-src');
      if (!_map.getLayer('klev-hexagons-fill')) {
        _map.addLayer({
          id: 'klev-hexagons-fill',
          type: 'fill',
          source: 'klev-hexagons-src',
          paint: {
            'fill-color': ['coalesce', ['get', 'color'], '#38bdf8'],
            'fill-opacity': ['coalesce', ['get', 'fillOpacity'], 0.16]
          }
        });
      }
      if (!_map.getLayer('klev-hexagons-line')) {
        _map.addLayer({
          id: 'klev-hexagons-line',
          type: 'line',
          source: 'klev-hexagons-src',
          paint: {
            'line-color': ['coalesce', ['get', 'color'], '#38bdf8'],
            'line-width': ['coalesce', ['get', 'weight'], 2],
            'line-opacity': ['coalesce', ['get', 'strokeOpacity'], 0.75]
          }
        });
      }

      // Течение рек (только для 3D-слоёв)
      ensureSource('klev-river-flow-src');
      if (!_map.getLayer('klev-river-flow-line')) {
        _map.addLayer({
          id: 'klev-river-flow-line',
          type: 'line',
          source: 'klev-river-flow-src',
          layout: {
            visibility: _visualFilters.riverFlow ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round'
          },
          paint: {
            'line-color': '#38bdf8',
            'line-width': 3.2,
            'line-dasharray': [2, 2],
            'line-opacity': 0.9
          }
        });
      }
      if (!_map.getLayer('klev-river-flow-arrows')) {
        _map.addLayer({
          id: 'klev-river-flow-arrows',
          type: 'symbol',
          source: 'klev-river-flow-src',
          layout: {
            visibility: _visualFilters.riverFlow ? 'visible' : 'none',
            'symbol-placement': 'line',
            'symbol-spacing': 75,
            'text-field': '>',
            'text-size': 15,
            'text-keep-upright': false,
            'text-allow-overlap': true
          },
          paint: {
            'text-color': '#e0f2fe',
            'text-halo-color': '#0369a1',
            'text-halo-width': 1.8
          }
        });
      }

      // Карты глубин (батиметрия / промеры эхолота)
      ensureSource('klev-bathy-src');
      if (!_map.getLayer('klev-bathy-circles')) {
        _map.addLayer({
          id: 'klev-bathy-circles',
          type: 'circle',
          source: 'klev-bathy-src',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 11],
            'circle-color': [
              'interpolate', ['linear'], ['coalesce', ['get', 'depth'], 2],
              1, '#38bdf8',
              4, '#0284c7',
              8, '#1d4ed8',
              14, '#1e1b4b'
            ],
            'circle-opacity': 0.58,
            'circle-stroke-width': 1,
            'circle-stroke-color': 'rgba(255,255,255,0.65)'
          }
        });
      }

      // Черновик рисования маршрута пальцем (завершённые мазки + живой мазок)
      ensureSource('klev-draft-freehand-src');
      if (!_map.getLayer('klev-draft-freehand-line')) {
        _map.addLayer({
          id: 'klev-draft-freehand-line',
          type: 'line',
          source: 'klev-draft-freehand-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#38bdf8',
            'line-width': 4.5,
            'line-dasharray': [2, 1.6],
            'line-opacity': 0.94
          }
        });
      }
      ensureSource('klev-draft-freehand-live-src');
      if (!_map.getLayer('klev-draft-freehand-live-line')) {
        _map.addLayer({
          id: 'klev-draft-freehand-live-line',
          type: 'line',
          source: 'klev-draft-freehand-live-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#0ea5e9',
            'line-width': 5.5,
            'line-opacity': 0.98
          }
        });
      }

      // Построенный маршрут (автоплечо + основной маршрут + GPU-прогресс пролёта) в нативном WebGL MapLibre v6:
      // жёстко драпируется на 3D-рельеф и дорожное полотно без параллакса z=0 и без дёргания
      ensureSource('klev-route-road-src');
      if (!_map.getLayer('klev-route-road-glow')) {
        _map.addLayer({
          id: 'klev-route-road-glow',
          type: 'line',
          source: 'klev-route-road-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#60a5fa',
            'line-width': 14,
            'line-opacity': 0.28
          }
        });
      }
      if (!_map.getLayer('klev-route-road-casing')) {
        _map.addLayer({
          id: 'klev-route-road-casing',
          type: 'line',
          source: 'klev-route-road-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': cfg.isDark ? '#020617' : '#0f172a',
            'line-width': 11.4,
            'line-opacity': 0.96
          }
        });
      }
      if (!_map.getLayer('klev-route-road-line')) {
        _map.addLayer({
          id: 'klev-route-road-line',
          type: 'line',
          source: 'klev-route-road-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#3b82f6',
            'line-width': 6.0,
            'line-opacity': 1.0
          }
        });
      }

      ensureSource('klev-route-src');
      if (!_map.getLayer('klev-route-glow')) {
        _map.addLayer({
          id: 'klev-route-glow',
          type: 'line',
          source: 'klev-route-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': cfg.routeGlow || '#ff8a4c',
            'line-width': 14,
            'line-opacity': 0.30
          }
        });
      }
      if (!_map.getLayer('klev-route-casing')) {
        _map.addLayer({
          id: 'klev-route-casing',
          type: 'line',
          source: 'klev-route-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': cfg.isDark ? '#020617' : '#0f172a',
            'line-width': 11.2,
            'line-opacity': 0.96
          }
        });
      }
      if (!_map.getLayer('klev-route-line')) {
        _map.addLayer({
          id: 'klev-route-line',
          type: 'line',
          source: 'klev-route-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': cfg.routeColor || '#ff5a1f',
            'line-width': 6.0,
            'line-opacity': 1.0
          }
        });
      }

      if (!_map.getSource('klev-route-progress-src')) {
        _map.addSource('klev-route-progress-src', {
          type: 'geojson',
          lineMetrics: true,
          data: { type: 'FeatureCollection', features: [] }
        });
      }
      if (!_map.getLayer('klev-route-progress-line')) {
        _map.addLayer({
          id: 'klev-route-progress-line',
          type: 'line',
          source: 'klev-route-progress-src',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#10b981',
            'line-width': 6.2,
            'line-opacity': 0.98
          }
        });
      }

      // Черновик маршрута «По точкам» (нумерованные пины)
      ensureSource('klev-draft-waypoints-src');
      if (!_map.getLayer('klev-draft-waypoints-circles')) {
        _map.addLayer({
          id: 'klev-draft-waypoints-circles',
          type: 'circle',
          source: 'klev-draft-waypoints-src',
          paint: {
            'circle-radius': 11,
            'circle-color': '#0ea5e9',
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff'
          }
        });
      }
      if (!_map.getLayer('klev-draft-waypoints-labels')) {
        _map.addLayer({
          id: 'klev-draft-waypoints-labels',
          type: 'symbol',
          source: 'klev-draft-waypoints-src',
          layout: {
            'text-field': ['get', 'num'],
            'text-size': 12,
            'text-allow-overlap': true
          },
          paint: {
            'text-color': '#ffffff'
          }
        });
      }

      // Нижний слой GPS-маркера пользователя (рисуется строго под точками и кластерами при zoom < 14)
      ensureSource('klev-user-gps-under-src');
      if (!_map.getLayer('klev-user-gps-under-halo')) {
        _map.addLayer({
          id: 'klev-user-gps-under-halo',
          type: 'circle',
          source: 'klev-user-gps-under-src',
          paint: {
            'circle-radius': 11,
            'circle-color': 'rgba(16,185,129,0.28)'
          }
        });
      }
      if (!_map.getLayer('klev-user-gps-under-dot')) {
        _map.addLayer({
          id: 'klev-user-gps-under-dot',
          type: 'circle',
          source: 'klev-user-gps-under-src',
          paint: {
            'circle-radius': 6.5,
            'circle-color': '#10b981',
            'circle-stroke-width': 2.2,
            'circle-stroke-color': '#ffffff'
          }
        });
      }

      // Точки водоёма (все активные категории: слипы, коряги, стоянки, опасности, клёв, магазины, экипаж, SOS)
      if (!_map.getSource('klev-spots-src')) {
        _map.addSource('klev-spots-src', {
          type: 'geojson',
          data: emptyFc,
          cluster: true,
          clusterMaxZoom: 13,
          clusterRadius: 42
        });
      }
      _spotIconKeysReady = new Set();
      if (!_map.getLayer('klev-spots-circles')) {
        _map.addLayer({
          id: 'klev-spots-circles',
          type: 'circle',
          source: 'klev-spots-src',
          filter: ['all', ['!', ['has', 'point_count']], ['!', ['has', 'iconName']]],
          paint: {
            'circle-radius': 9,
            'circle-color': ['coalesce', ['get', 'color'], '#f59e0b'],
            'circle-stroke-width': 2.2,
            'circle-stroke-color': '#ffffff'
          }
        });
      }
      if (!_map.getLayer('klev-spots-icons')) {
        _map.addLayer({
          id: 'klev-spots-icons',
          type: 'symbol',
          source: 'klev-spots-src',
          filter: ['all', ['!', ['has', 'point_count']], ['has', 'iconName']],
          layout: {
            'icon-image': ['get', 'iconName'],
            'icon-size': 0.96,
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          }
        });
      }
      if (!_map.getLayer('klev-spots-labels')) {
        _map.addLayer({
          id: 'klev-spots-labels',
          type: 'symbol',
          source: 'klev-spots-src',
          filter: ['!', ['has', 'point_count']],
          minzoom: 11.5,
          layout: {
            'text-field': ['get', 'title'],
            'text-size': 11.5,
            'text-offset': [0, 1.45],
            'text-anchor': 'top',
            'text-max-width': 12,
            'text-optional': true
          },
          paint: {
            'text-color': cfg.isDark ? '#f8fafc' : '#0f172a',
            'text-halo-color': cfg.isDark ? 'rgba(2, 6, 23, 0.92)' : 'rgba(255, 255, 255, 0.92)',
            'text-halo-width': 1.6
          }
        });
      }
      if (!_map.getLayer('klev-spots-clusters')) {
        _map.addLayer({
          id: 'klev-spots-clusters',
          type: 'circle',
          source: 'klev-spots-src',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': 'rgba(15, 23, 42, 0.90)',
            'circle-radius': ['step', ['get', 'point_count'], 15, 10, 18, 30, 21],
            'circle-stroke-width': 2.2,
            'circle-stroke-color': '#38bdf8'
          }
        });
      }
      if (!_map.getLayer('klev-spots-cluster-count')) {
        _map.addLayer({
          id: 'klev-spots-cluster-count',
          type: 'symbol',
          source: 'klev-spots-src',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-size': 12,
            'text-allow-overlap': true
          },
          paint: {
            'text-color': '#ffffff'
          }
        });
      }

      // Маркеры Старт А / Финиш Б и маркер пролёта
      ensureSource('klev-route-markers-src');
      if (!_map.getLayer('klev-route-markers-layer')) {
        _map.addLayer({
          id: 'klev-route-markers-layer',
          type: 'circle',
          source: 'klev-route-markers-src',
          paint: {
            'circle-radius': ['coalesce', ['get', 'radius'], 8],
            'circle-color': ['coalesce', ['get', 'color'], '#10b981'],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff'
          }
        });
      }

      // Живой GPS-маркер пользователя рендерится нативным maplibregl.Marker (единый вид с 2D Гибридом)
    } catch (_e) {}
  }

  function _applyDataPayloadToMap(payload) {
    if (!_map || !_styleLoaded || !payload) return;
    try {
      // Гексагоны
      if (Array.isArray(payload.hexagons) && _map.getSource('klev-hexagons-src')) {
        const features = payload.hexagons
          .filter((h) => Array.isArray(h?.ring) && h.ring.length >= 3)
          .map((h) => {
            const ring = h.ring.map((p) => [Number(p[1]), Number(p[0])]);
            if (ring.length >= 3 && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) {
              ring.push(ring[0]);
            }
            return {
              type: 'Feature',
              properties: {
                id: h.id || '',
                color: h.color || '#38bdf8',
                fillOpacity: Number.isFinite(h.fillOpacity) ? h.fillOpacity : 0.16,
                strokeOpacity: Number.isFinite(h.strokeOpacity) ? h.strokeOpacity : 0.75,
                weight: Number.isFinite(h.weight) ? h.weight : 2
              },
              geometry: { type: 'Polygon', coordinates: [ring] }
            };
          });
        _map.getSource('klev-hexagons-src').setData({ type: 'FeatureCollection', features });
      }

      // Офлайн-квадраты (зелёный пунктир)
      if (Array.isArray(payload.offlineSquares) && _map.getSource('klev-offline-squares-src')) {
        const sqFeats = payload.offlineSquares
          .filter((sq) => sq && Number.isFinite(sq.south) && Number.isFinite(sq.north) && Number.isFinite(sq.west) && Number.isFinite(sq.east))
          .map((sq) => ({
            type: 'Feature',
            properties: { id: sq.id || '' },
            geometry: {
              type: 'Polygon',
              coordinates: [[[sq.west, sq.south], [sq.east, sq.south], [sq.east, sq.north], [sq.west, sq.north], [sq.west, sq.south]]]
            }
          }));
        _map.getSource('klev-offline-squares-src').setData({ type: 'FeatureCollection', features: sqFeats });
      }

      // Офлайн-коридоры (бирюзовый пунктир)
      if (Array.isArray(payload.offlineCorridors) && _map.getSource('klev-offline-corridors-src')) {
        const corFeats = [];
        for (const c of payload.offlineCorridors) {
          if (!c) continue;
          if (Array.isArray(c.ring) && c.ring.length >= 4) {
            const ring = c.ring.map((p) => [Number(p[1]), Number(p[0])]);
            corFeats.push({ type: 'Feature', properties: { id: c.id || '' }, geometry: { type: 'Polygon', coordinates: [ring] } });
          } else if (c.bbox && Number.isFinite(c.bbox.south)) {
            const b = c.bbox;
            corFeats.push({
              type: 'Feature',
              properties: { id: c.id || '' },
              geometry: { type: 'Polygon', coordinates: [[[b.west, b.south], [b.east, b.south], [b.east, b.north], [b.west, b.north], [b.west, b.south]]] }
            });
          }
        }
        _map.getSource('klev-offline-corridors-src').setData({ type: 'FeatureCollection', features: corFeats });
      }

      // Сегменты течения рек
      if (Array.isArray(payload.riverFlowLines) && _map.getSource('klev-river-flow-src')) {
        const features = payload.riverFlowLines
          .map((seg) => _normalizeRouteCoords(seg))
          .filter((coords) => coords.length >= 2)
          .map((coords) => ({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords }
          }));
        _map.getSource('klev-river-flow-src').setData({ type: 'FeatureCollection', features });
      }

      // Батиметрия (промеры глубин)
      if (Array.isArray(payload.bathymetry) && _map.getSource('klev-bathy-src')) {
        const features = payload.bathymetry
          .filter((b) => _isValidCoord(b?.lat, b?.lon))
          .map((b) => ({
            type: 'Feature',
            properties: { depth: Number(b.depth || 0) },
            geometry: { type: 'Point', coordinates: [Number(b.lon), Number(b.lat)] }
          }));
        _map.getSource('klev-bathy-src').setData({ type: 'FeatureCollection', features });
      }

      // Все интерактивные точки на карте
      if (Array.isArray(payload.spots) && _map.getSource('klev-spots-src')) {
        _spotsById = new Map();
        const features = [];
        payload.spots.forEach((p, idx) => {
          const lat = Number(p?.lat);
          const lon = Number(p?.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
          const sid = String(p.id || `spot_${idx}_${lat.toFixed(5)}_${lon.toFixed(5)}`);
          _spotsById.set(sid, p);
          const cKey = String(p.catKey || 'spot');
          const col = String(p.color || '#f59e0b');
          const props = {
            id: sid,
            title: String(p.title || 'Точка'),
            color: col,
            catKey: cKey
          };
          if (p.iconSvg && String(p.iconSvg).trim().startsWith('<svg')) {
            const iconName = `klev-spot-${cKey}-${col.replace(/[^a-zA-Z0-9]/g, '')}`;
            _ensureSpotCategoryIconInMap(iconName, col, p.iconSvg);
            props.iconName = iconName;
          }
          features.push({
            type: 'Feature',
            properties: props,
            geometry: { type: 'Point', coordinates: [lon, lat] }
          });
        });
        _map.getSource('klev-spots-src').setData({ type: 'FeatureCollection', features });
      }

      // Черновик маршрута «По точкам» (нативные маркеры поверх 3D-рельефа + GeoJSON)
      if (Array.isArray(payload.draftWaypoints)) {
        _syncDraftWaypointMarkers(payload.draftWaypoints);
        if (_map.getSource('klev-draft-waypoints-src')) {
          const wpFeatures = payload.draftWaypoints
            .filter((pt) => _isValidCoord(pt?.lat, pt?.lon))
            .map((pt, idx) => ({
              type: 'Feature',
              properties: { num: String(idx + 1) },
              geometry: { type: 'Point', coordinates: [Number(pt.lon), Number(pt.lat)] }
            }));
          _map.getSource('klev-draft-waypoints-src').setData({ type: 'FeatureCollection', features: wpFeatures });
        }
      }

      // Черновик маршрута «Пальцем» (2D Canvas оверлей поверх 3D + GeoJSON)
      if (Array.isArray(payload.draftFreehand)) {
        _freehandCommittedStrokes = payload.draftFreehand
          .map((stroke) => _normalizeRouteCoords(stroke))
          .filter((coords) => coords.length >= 2);
        _redrawFreehandCanvas();
        if (_map.getSource('klev-draft-freehand-src')) {
          const fhFeatures = _freehandCommittedStrokes.map((coords) => ({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords }
          }));
          _map.getSource('klev-draft-freehand-src').setData({ type: 'FeatureCollection', features: fhFeatures });
        }
      }

      // Построенный маршрут (диффинг сигнатур + 2D Canvas рендерер без мерцания 3D-рельефа)
      if (Array.isArray(payload.routePoints) && _map.getSource('klev-route-src')) {
        const coords = _normalizeRouteCoords(payload.routePoints || []);
        const routeSig = _computeRouteSignature(coords);
        const routeChanged = routeSig !== _lastRouteSignature;
        const roadCoords = Array.isArray(payload.routeRoadPoints) ? _normalizeRouteCoords(payload.routeRoadPoints) : [];
        const roadSig = _computeRouteSignature(roadCoords);
        const roadChanged = roadSig !== _lastRouteRoadSignature;
        _routeRoadCanvasCoords = roadCoords;
        _routeSlipwayPoint = (payload.slipwayPoint && _isValidCoord(payload.slipwayPoint.lat, payload.slipwayPoint.lon))
          ? { lat: Number(payload.slipwayPoint.lat), lon: Number(payload.slipwayPoint.lon), name: String(payload.slipwayPoint.name || 'Слип') }
          : null;
        if (coords.length === 0) {
          _lastRouteSignature = '';
          _lastRouteRoadSignature = '';
          _liveNavBestSegIdx = 0;
          _liveNavRoadBestSegIdx = 0;
          _routeCanvasCoords = [];
          _routeRoadCanvasCoords = [];
          _routeSlipwayPoint = null;
          _map.getSource('klev-route-src').setData({ type: 'FeatureCollection', features: [] });
          if (_map.getSource('klev-route-road-src')) {
            _map.getSource('klev-route-road-src').setData({ type: 'FeatureCollection', features: [] });
          }
        } else {
          if (routeChanged) {
            _lastRouteSignature = routeSig;
            _liveNavBestSegIdx = 0;
            _routeCanvasCoords = coords;
            const routeFeatures = coords.length >= 2
              ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }]
              : [];
            _map.getSource('klev-route-src').setData({ type: 'FeatureCollection', features: routeFeatures });
          }
          if (roadChanged && _map.getSource('klev-route-road-src')) {
            _lastRouteRoadSignature = roadSig;
            _liveNavRoadBestSegIdx = 0;
            const roadFeatures = roadCoords.length >= 2
              ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: roadCoords } }]
              : [];
            _map.getSource('klev-route-road-src').setData({ type: 'FeatureCollection', features: roadFeatures });
          }
        }

        const trMode = String(payload.routeTransport || 'car');
        const isDarkNow = Boolean(MAP3D_STYLES[_styleId]?.isDark);
        const colorKey = `${trMode}|${isDarkNow ? 'dark' : 'light'}|gl3d`;
        if (colorKey !== _lastRouteColorKey) {
          _lastRouteColorKey = colorKey;
          try {
            const routePalette = {
              boat: { line: '#ff5a1f', glow: '#ff8a4c', casing: isDarkNow ? '#020617' : '#0f172a' },
              car: { line: isDarkNow ? '#38bdf8' : '#2563eb', glow: '#60a5fa', casing: isDarkNow ? '#020617' : '#0f172a' },
              walk: { line: '#10b981', glow: '#34d399', casing: isDarkNow ? '#020617' : '#0f172a' },
              bike: { line: '#22c55e', glow: '#4ade80', casing: isDarkNow ? '#020617' : '#0f172a' },
              snowmobile: { line: '#f59e0b', glow: '#fbbf24', casing: isDarkNow ? '#020617' : '#0f172a' },
              atv: { line: '#f59e0b', glow: '#fbbf24', casing: isDarkNow ? '#020617' : '#0f172a' }
            };
            const pal = routePalette[trMode] || routePalette.car;
            _routeCanvasPalette = pal;
            if (_map.getLayer('klev-route-line')) {
              _map.setPaintProperty('klev-route-line', 'line-color', pal.line);
              _map.setPaintProperty('klev-route-line', 'line-opacity', 1.0);
            }
            if (_map.getLayer('klev-route-glow')) {
              _map.setPaintProperty('klev-route-glow', 'line-color', pal.glow);
              _map.setPaintProperty('klev-route-glow', 'line-opacity', 0.30);
            }
            if (_map.getLayer('klev-route-casing')) {
              _map.setPaintProperty('klev-route-casing', 'line-color', pal.casing);
              _map.setPaintProperty('klev-route-casing', 'line-opacity', 0.96);
            }
            if (_map.getLayer('klev-route-progress-line')) {
              _map.setPaintProperty('klev-route-progress-line', 'line-opacity', 0.98);
            }
          } catch (_ec) {}
        }

        if (_map.getSource('klev-route-markers-src') && !_flyoverActive) {
          const markersKey = coords.length >= 2
            ? `${coords[0][0].toFixed(5)},${coords[0][1].toFixed(5)}|${coords[coords.length - 1][0].toFixed(5)},${coords[coords.length - 1][1].toFixed(5)}`
            : 'empty';
          if (markersKey !== _lastRouteMarkersKey) {
            _lastRouteMarkersKey = markersKey;
            const mkFeatures = [];
            if (coords.length >= 2) {
              mkFeatures.push({
                type: 'Feature',
                properties: { role: 'start', color: '#10b981', radius: 8 },
                geometry: { type: 'Point', coordinates: coords[0] }
              });
              mkFeatures.push({
                type: 'Feature',
                properties: { role: 'finish', color: '#ef4444', radius: 8 },
                geometry: { type: 'Point', coordinates: coords[coords.length - 1] }
              });
            }
            _map.getSource('klev-route-markers-src').setData({ type: 'FeatureCollection', features: mkFeatures });
          }
        }
        _redrawRouteCanvas();
      }

      // Живой GPS пользователя (единый вид с 2D Гибридом: зелёная точка + сектор/стрелка направления)
      if (payload.userGps && _isValidCoord(payload.userGps.lat, payload.userGps.lon)) {
        _update3dUserGpsMarker(
          Number(payload.userGps.lat),
          Number(payload.userGps.lon),
          Number(payload.userGps.heading || 0),
          Boolean(payload.userGps.isMoving),
          Boolean(payload.userGps.isStale),
          payload.userGps.transport || payload.routeTransport || null
        );
      } else if (payload.userGps === null) {
        _clear3dUserGpsMarker();
      }
    } catch (_e) {}
  }

  function _bindFreehandTouchHandlers() {
    if (_freehandBound || !_containerEl) return;
    _freehandBound = true;

    const updateLiveSource = () => {
      _redrawFreehandCanvas();
      if (!_map || !_styleLoaded || !_map.getSource('klev-draft-freehand-live-src')) return;
      const features = _freehandLiveCoords.length >= 2
        ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: _freehandLiveCoords } }]
        : [];
      try {
        _map.getSource('klev-draft-freehand-live-src').setData({ type: 'FeatureCollection', features });
      } catch (_e) {}
    };

    const clientXYToLngLat = (clientX, clientY) => {
      if (!_map || !_containerEl) return null;
      const rect = _containerEl.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      try {
        const ll = _map.unproject([x, y]);
        if (ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng)) {
          return [ll.lng, ll.lat];
        }
      } catch (_e) {}
      return null;
    };

    const finishStroke = () => {
      if (!_freehandDrawing) return;
      _freehandDrawing = false;
      const pts = _freehandLiveCoords.slice();
      _freehandLiveCoords = [];
      updateLiveSource();
      if (pts.length >= 2 && typeof _freehandOnCommit === 'function') {
        const step = Math.max(1, Math.floor(pts.length / 22));
        const sampled = [];
        for (let i = 0; i < pts.length; i += step) {
          sampled.push([pts[i][1], pts[i][0]]);
        }
        const last = pts[pts.length - 1];
        const lastLatLon = [last[1], last[0]];
        if (sampled[sampled.length - 1][0] !== lastLatLon[0] || sampled[sampled.length - 1][1] !== lastLatLon[1]) {
          sampled.push(lastLatLon);
        }
        try { _freehandOnCommit(sampled); } catch (_e) {}
      }
    };

    _containerEl.addEventListener('touchstart', (ev) => {
      if (!_freehandActive || !_active || !_map) return;
      if (ev.touches.length >= 2) {
        _freehandDrawing = false;
        _freehandLiveCoords = [];
        updateLiveSource();
        const t0 = ev.touches[0];
        const t1 = ev.touches[1];
        _freehandTwoFingerMid = {
          x: (t0.clientX + t1.clientX) / 2,
          y: (t0.clientY + t1.clientY) / 2
        };
        return;
      }
      if (ev.touches.length === 1) {
        _freehandTwoFingerMid = null;
        if (ev.cancelable) ev.preventDefault();
        try { _map.dragPan.disable(); } catch (_e) {}
        const t = ev.touches[0];
        const pt = clientXYToLngLat(t.clientX, t.clientY);
        if (!pt) return;
        _freehandDrawing = true;
        _freehandLiveCoords = [pt];
        updateLiveSource();
      }
    }, { passive: false });

    _containerEl.addEventListener('touchmove', (ev) => {
      if (!_freehandActive || !_active || !_map) return;
      if (ev.touches.length >= 2) {
        if (_freehandDrawing) {
          _freehandDrawing = false;
          _freehandLiveCoords = [];
          updateLiveSource();
        }
        const t0 = ev.touches[0];
        const t1 = ev.touches[1];
        const mx = (t0.clientX + t1.clientX) / 2;
        const my = (t0.clientY + t1.clientY) / 2;
        if (_freehandTwoFingerMid) {
          const dx = mx - _freehandTwoFingerMid.x;
          const dy = my - _freehandTwoFingerMid.y;
          if (Math.hypot(dx, dy) > 0.5) {
            try { _map.panBy([-dx, -dy], { animate: false }); } catch (_e) {}
          }
        }
        _freehandTwoFingerMid = { x: mx, y: my };
        return;
      }
      if (!_freehandDrawing || ev.touches.length !== 1) return;
      if (ev.cancelable) ev.preventDefault();
      const t = ev.touches[0];
      const pt = clientXYToLngLat(t.clientX, t.clientY);
      if (!pt) return;
      const prev = _freehandLiveCoords[_freehandLiveCoords.length - 1];
      if (!prev || _haversineKm(prev[1], prev[0], pt[1], pt[0]) >= 0.005) {
        _freehandLiveCoords.push(pt);
        updateLiveSource();
      }
    }, { passive: false });

    _containerEl.addEventListener('touchend', (ev) => {
      if (ev.touches.length < 2) _freehandTwoFingerMid = null;
      if (_freehandActive && ev.touches.length === 0) finishStroke();
    }, { passive: true });
    _containerEl.addEventListener('touchcancel', () => {
      _freehandTwoFingerMid = null;
      if (_freehandActive) {
        _freehandDrawing = false;
        _freehandLiveCoords = [];
        updateLiveSource();
      }
    }, { passive: true });
  }

  function _bindMapInteractions() {
    if (!_map) return;
    _ensureViewportResizeBound();
    _bindFreehandTouchHandlers();
    _map.on('move', _redrawFreehandCanvas);
    _map.on('resize', _redrawFreehandCanvas);
    _map.on('render', _redrawRouteCanvas);
    _map.on('move', _redrawRouteCanvas);
    _map.on('zoom', _redrawRouteCanvas);
    _map.on('zoom', _syncUserGpsZOrder);
    _map.on('resize', _redrawRouteCanvas);

    const cancelLongPress = () => {
      if (_longPressTimer) {
        clearTimeout(_longPressTimer);
        _longPressTimer = null;
      }
      _longPressStartPt = null;
    };

    _map.on('touchstart', (e) => {
      if (_freehandActive) { cancelLongPress(); return; }
      if (e.points && e.points.length > 1) { cancelLongPress(); return; }
      _longPressStartPt = e.point;
      _longPressTimer = setTimeout(() => {
        if (_longPressStartPt && !_freehandActive && typeof adapter.onLongPress === 'function') {
          try {
            adapter.onLongPress(e.lngLat.lat, e.lngLat.lng);
          } catch (_err) {}
        }
        cancelLongPress();
      }, 480);
    });
    _map.on('touchmove', (e) => {
      if (!_longPressStartPt || !e.point) return;
      const dx = e.point.x - _longPressStartPt.x;
      const dy = e.point.y - _longPressStartPt.y;
      if (Math.hypot(dx, dy) > 10) cancelLongPress();
    });
    _map.on('touchend', cancelLongPress);
    _map.on('touchcancel', cancelLongPress);
    _map.on('movestart', cancelLongPress);
    _map.on('dragstart', cancelLongPress);
    _map.on('zoomstart', cancelLongPress);
    _map.on('rotatestart', cancelLongPress);

    // Тап по кластерам, точкам или по свободной области 3D-карты
    _map.on('click', (e) => {
      if (_freehandActive) return;
      try {
        if (_map.getLayer('klev-spots-clusters')) {
          const clusterHit = _map.queryRenderedFeatures(e.point, { layers: ['klev-spots-clusters'] });
          if (clusterHit && clusterHit.length > 0) {
            const clusterId = clusterHit[0]?.properties?.cluster_id;
            const coords = clusterHit[0]?.geometry?.coordinates;
            const src = _map.getSource('klev-spots-src');
            if (src && coords && clusterId !== undefined && clusterId !== null) {
              let handled = false;
              const fallbackExpandZoom = () => {
                if (handled || typeof src.getClusterExpansionZoom !== 'function') return;
                const zoomToCluster = (expZoom) => {
                  if (handled) return;
                  handled = true;
                  try {
                    _markProgrammaticMove(500);
                    _map.easeTo({
                      center: coords,
                      zoom: Math.min(16.0, Number(expZoom || 14) + 0.5),
                      duration: 450
                    });
                  } catch (_ez) {}
                };
                try {
                  const pExp = src.getClusterExpansionZoom(clusterId, (err, expZoom) => {
                    if (!err) zoomToCluster(expZoom);
                  });
                  if (pExp && typeof pExp.then === 'function') {
                    pExp.then((expZoom) => zoomToCluster(expZoom)).catch(() => {});
                  }
                } catch (_eExp) {}
              };
              const fitLeavesBounds = (leaves) => {
                if (handled) return;
                if (!Array.isArray(leaves) || leaves.length === 0) {
                  fallbackExpandZoom();
                  return;
                }
                let minLo = Infinity, maxLo = -Infinity, minLa = Infinity, maxLa = -Infinity;
                for (const lf of leaves) {
                  const c = lf?.geometry?.coordinates;
                  if (!Array.isArray(c) || c.length < 2) continue;
                  const lo = Number(c[0]), la = Number(c[1]);
                  if (!Number.isFinite(lo) || !Number.isFinite(la)) continue;
                  if (lo < minLo) minLo = lo;
                  if (lo > maxLo) maxLo = lo;
                  if (la < minLa) minLa = la;
                  if (la > maxLa) maxLa = la;
                }
                if (!Number.isFinite(minLo) || Math.max(maxLo - minLo, maxLa - minLa) <= 0.00015) {
                  fallbackExpandZoom();
                  return;
                }
                handled = true;
                try {
                  _markProgrammaticMove(520);
                  _map.fitBounds([[minLo, minLa], [maxLo, maxLa]], {
                    padding: { top: 96, bottom: 130, left: 48, right: 48 },
                    maxZoom: 15.5,
                    duration: 480
                  });
                } catch (_efb) {
                  handled = false;
                  fallbackExpandZoom();
                }
              };
              if (typeof src.getClusterLeaves === 'function') {
                try {
                  const pLeaves = src.getClusterLeaves(clusterId, 100, 0, (err, leaves) => {
                    if (!err) fitLeavesBounds(leaves);
                    else fallbackExpandZoom();
                  });
                  if (pLeaves && typeof pLeaves.then === 'function') {
                    pLeaves.then((leaves) => fitLeavesBounds(leaves)).catch(() => fallbackExpandZoom());
                  }
                } catch (_eLf) {
                  fallbackExpandZoom();
                }
              } else {
                fallbackExpandZoom();
              }
            }
            return;
          }
        }
      } catch (_ecHit) {}
      try {
        const spotLayers = ['klev-spots-icons', 'klev-spots-circles', 'klev-spots-labels'].filter((id) => _map.getLayer(id));
        if (spotLayers.length > 0) {
          const hit = _map.queryRenderedFeatures(e.point, { layers: spotLayers });
          if (hit && hit.length > 0) {
            const sid = hit[0]?.properties?.id;
            const spotObj = sid ? _spotsById.get(String(sid)) : null;
            if (spotObj && typeof adapter.onSpotClick === 'function') {
              adapter.onSpotClick(spotObj);
              return;
            }
          }
        }
      } catch (_eh) {}
      if (typeof adapter.onMapClick === 'function' && e?.lngLat) {
        try { adapter.onMapClick(e.lngLat.lat, e.lngLat.lng); } catch (_ec) {}
      }
    });

    // Обратная связь в geo.module.js при ручном сдвиге и вращении 3D-карты
    _map.on('dragstart', () => {
      if (!_programmaticMove && typeof adapter.onUserPan === 'function') {
        try { adapter.onUserPan(); } catch (_e) {}
      }
    });
    _map.on('moveend', () => {
      if (typeof adapter.onViewportChange === 'function') {
        try { adapter.onViewportChange(); } catch (_e) {}
      }
    });
    _map.on('rotatestart', (ev) => {
      if (ev && ev.originalEvent) _stopBearingDamper();
    });
    _map.on('rotate', () => {
      if (!_programmaticMove) {
        try { _bearingCurrent = ((Number(_map.getBearing() || 0) % 360) + 360) % 360; } catch (_eb) {}
        if (typeof adapter.onUserRotate === 'function') {
          try { adapter.onUserRotate(_map.getBearing()); } catch (_e) {}
        }
      }
    });
  }

  async function _resolveStyleObject(styleId) {
    const cfg = MAP3D_STYLES[styleId] || MAP3D_STYLES.terrain3d;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return _buildInlineFallbackStyle(cfg);
    }
    return cfg.styleUrl;
  }

  async function activate(styleId = _styleId, viewOpts = {}) {
    if (_isDesktopShell()) return false;
    const targetStyle = MAP3D_STYLES[styleId] ? styleId : 'terrain3d';
    const prevApplied = _appliedStyleId;
    _styleId = targetStyle;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(MAP3D_STYLE_STORAGE_KEY, _styleId);
    } catch (_e) {}

    const container = _ensureDomNodes();
    if (!container) return false;

    const maplibregl = await _ensureMapLibreLoaded();
    if (!maplibregl) {
      _notify('Не удалось загрузить 3D-движок карты. Остаётся 2D-режим.', 'warn');
      return false;
    }
    _maplibregl = maplibregl;
    _ensureOfflineProtocolRegistered(maplibregl);

    container.classList.add('is-active');
    _active = true;

    const cfg = MAP3D_STYLES[_styleId];
    const hasValidView = _isValidCoord(viewOpts.lat, viewOpts.lon);
    const lat = hasValidView ? Number(viewOpts.lat) : 66.0833;
    const lon = hasValidView ? Number(viewOpts.lon) : 76.6800;
    const zoom = Number.isFinite(Number(viewOpts.zoom)) ? Math.max(4, Math.min(17.5, Number(viewOpts.zoom))) : 12.5;
    const pitch = Number.isFinite(Number(viewOpts.pitch)) ? Number(viewOpts.pitch) : cfg.pitchDefault;

    if (!_map) {
      if (!_hasWebGL2Support()) {
        _active = false;
        container.classList.remove('is-active');
        _notify('WebGL2 недоступен на устройстве. Используется 2D-карта.', 'warn');
        return false;
      }
      const styleObj = await _resolveStyleObject(_styleId);
      try {
        _map = new maplibregl.Map({
          container,
          style: styleObj,
          center: [lon, lat],
          zoom,
          pitch,
          bearing: Number(viewOpts.bearing || 0),
          maxPitch: 75,
          antialias: true,
          attributionControl: false
        });
        _appliedStyleId = _styleId;
      } catch (_err) {
        _active = false;
        container.classList.remove('is-active');
        _notify('WebGL недоступен на устройстве. Используется 2D-карта.', 'warn');
        return false;
      }

      _styleLoaded = false;
      _map.on('style.load', () => {
        _styleLoaded = true;
        _lastRouteSignature = '';
        _lastRouteColorKey = '';
        _lastRouteMarkersKey = '';
        _attachTerrainAndCustomLayers();
      });
      _map.on('error', (ev) => {
        if (!_styleLoaded && ev?.error && String(ev.error.message || '').includes('Failed to fetch')) {
          try {
            _map.setStyle(_buildInlineFallbackStyle(MAP3D_STYLES[_styleId]));
          } catch (_e) {}
        }
      });
      _bindMapInteractions();
    } else {
      _map.resize();
      if (prevApplied !== _styleId) {
        await setStyle(_styleId, true);
      }
      _programmaticMove = true;
      try {
        _map.jumpTo({ center: [lon, lat], zoom, pitch });
      } catch (_e) {}
      _programmaticMove = false;
    }

    if (typeof adapter.getSnapshotData === 'function') {
      try {
        syncData(adapter.getSnapshotData());
      } catch (_e) {}
    }
    return true;
  }

  function deactivate() {
    stopFlyover();
    stopLive3dNav();
    setFreehandMode(false);
    const view = getView();
    _active = false;
    if (_containerEl) _containerEl.classList.remove('is-active');
    return view;
  }

  async function setStyle(styleId, force = false) {
    if (!MAP3D_STYLES[styleId]) return false;
    const changed = force || _appliedStyleId !== styleId;
    _styleId = styleId;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(MAP3D_STYLE_STORAGE_KEY, _styleId);
    } catch (_e) {}
    if (_map && changed) {
      _styleLoaded = false;
      _appliedStyleId = _styleId;
      const styleObj = await _resolveStyleObject(_styleId);
      _map.setStyle(styleObj);
    }
    return true;
  }

  function setVisualFilters(filters = {}) {
    _visualFilters = {
      ..._visualFilters,
      ...(typeof filters.hydro === 'boolean' ? { hydro: filters.hydro } : {}),
      ...(typeof filters.labels === 'boolean' ? { labels: filters.labels } : {}),
      ...(typeof filters.dim === 'boolean' ? { dim: filters.dim } : {}),
      ...(typeof filters.riverFlow === 'boolean' ? { riverFlow: filters.riverFlow } : {})
    };
    _applyVisualFiltersToMap();
  }

  function setFreehandMode(enabled, onCommit = null) {
    _freehandActive = Boolean(enabled);
    _freehandOnCommit = _freehandActive ? onCommit : null;
    if (_containerEl) {
      _containerEl.classList.toggle('is-freehand-drawing', _freehandActive);
    }
    if (_map) {
      try {
        if (_freehandActive) {
          _map.dragPan.disable();
          _map.dragRotate.disable();
        } else {
          _map.dragPan.enable();
          _map.dragRotate.enable();
        }
      } catch (_e) {}
    }
    if (_freehandActive) {
      _ensureFreehandCanvas();
      _redrawFreehandCanvas();
    } else {
      _freehandDrawing = false;
      _freehandTwoFingerMid = null;
      _freehandLiveCoords = [];
      _redrawFreehandCanvas();
      if (_map && _styleLoaded && _map.getSource('klev-draft-freehand-live-src')) {
        try {
          _map.getSource('klev-draft-freehand-live-src').setData({ type: 'FeatureCollection', features: [] });
        } catch (_e) {}
      }
    }
  }

  function syncData(payload) {
    _lastDataPayload = { ...(_lastDataPayload || {}), ...(payload || {}) };
    if (_map && _lastDataPayload.userGps && _isValidCoord(_lastDataPayload.userGps.lat, _lastDataPayload.userGps.lon)) {
      _update3dUserGpsMarker(
        Number(_lastDataPayload.userGps.lat),
        Number(_lastDataPayload.userGps.lon),
        Number(_lastDataPayload.userGps.heading || 0),
        Boolean(_lastDataPayload.userGps.isMoving),
        Boolean(_lastDataPayload.userGps.isStale),
        _lastDataPayload.userGps.transport || _lastDataPayload.routeTransport || null
      );
    } else if (_map && _lastDataPayload.userGps === null) {
      _clear3dUserGpsMarker();
    }
    if (_map && _styleLoaded) {
      _applyDataPayloadToMap(_lastDataPayload);
      _redrawRouteCanvas();
    }
  }

  function _resampleFlyoverCoords(rawCoords, maxStepKm = 0.25) {
    if (!Array.isArray(rawCoords) || rawCoords.length < 2) return rawCoords || [];
    const out = [rawCoords[0]];
    for (let i = 1; i < rawCoords.length; i++) {
      const a = rawCoords[i - 1];
      const b = rawCoords[i];
      const segKm = _haversineKm(a[1], a[0], b[1], b[0]);
      if (segKm > maxStepKm) {
        const steps = Math.min(80, Math.ceil(segKm / maxStepKm));
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      out.push(b);
    }
    return out;
  }

  function _onFlyoverVisibilityChange() {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (_flyoverRafId) {
        cancelAnimationFrame(_flyoverRafId);
        _flyoverRafId = 0;
      }
    } else if (_flyoverActive && !_flyoverPaused && !_flyoverRafId) {
      _flyoverLastFrameTs = performance.now();
      _flyoverRafId = requestAnimationFrame(_updateFlyoverFrame);
    }
  }

  function _updateFlyoverFrame(nowTs) {
    if (!_flyoverActive || !_map || _flyoverPaused || (typeof document !== 'undefined' && document.hidden)) {
      _flyoverRafId = 0;
      return;
    }
    const dtSec = _flyoverLastFrameTs ? Math.min(0.08, Math.max(0.004, (nowTs - _flyoverLastFrameTs) / 1000)) : 0.016;
    const baseKmPerSec = Math.min(0.45, Math.max(0.04, _flyoverTotalKm / 180));
    _flyoverCurKm = Math.min(_flyoverTotalKm, _flyoverCurKm + dtSec * baseKmPerSec * _flyoverSpeedMult);
    _applyFlyoverCameraAt(_flyoverCurKm, dtSec, false);
    if (_flyoverCurKm >= _flyoverTotalKm) {
      _flyoverPaused = true;
      _updateFlyoverHudUi(null);
      _flyoverRafId = 0;
      return;
    }
    _flyoverLastFrameTs = nowTs;
    _flyoverRafId = requestAnimationFrame(_updateFlyoverFrame);
  }

  function _applyFlyoverCameraAt(distKm, dtSec = 0.016, snapImmediate = false) {
    if (!_map || !_flyoverCoords.length) return;
    const sample = _sampleAlongRoute(_flyoverCoords, _flyoverCumKm, distKm);
    if (!sample) return;

    const baseLookKm = Math.max(0.28, Math.min(2.4, _flyoverTotalKm * 0.02 * Math.sqrt(_flyoverSpeedMult)));
    const ahead1 = _sampleAlongRoute(_flyoverCoords, _flyoverCumKm, Math.min(_flyoverTotalKm, distKm + baseLookKm)) || sample;
    const ahead2 = _sampleAlongRoute(_flyoverCoords, _flyoverCumKm, Math.min(_flyoverTotalKm, distKm + baseLookKm * 2.0)) || ahead1;
    const bear1 = _calcBearingDeg(sample.lat, sample.lon, ahead1.lat, ahead1.lon);
    const bear2 = _calcBearingDeg(sample.lat, sample.lon, ahead2.lat, ahead2.lon);
    const targetBearing = _lerpAngleDeg(bear1, bear2, 0.42);

    const alphaPos = (snapImmediate || !Number.isFinite(_flyoverSmoothLat))
      ? 1.0
      : (1 - Math.exp(-dtSec * 5.0));
    const alphaBear = snapImmediate ? 1.0 : (1 - Math.exp(-dtSec * 1.6));

    _flyoverSmoothLat = Number.isFinite(_flyoverSmoothLat)
      ? (_flyoverSmoothLat + (sample.lat - _flyoverSmoothLat) * alphaPos)
      : sample.lat;
    _flyoverSmoothLon = Number.isFinite(_flyoverSmoothLon)
      ? (_flyoverSmoothLon + (sample.lon - _flyoverSmoothLon) * alphaPos)
      : sample.lon;
    if (snapImmediate || !Number.isFinite(_flyoverSmoothBearing)) {
      _flyoverSmoothBearing = targetBearing;
    } else {
      const rawNextBearing = _lerpAngleDeg(_flyoverSmoothBearing, targetBearing, alphaBear);
      let diffDeg = ((rawNextBearing - _flyoverSmoothBearing + 540) % 360) - 180;
      const maxTurnDeg = 28 * Math.sqrt(Math.max(1, _flyoverSpeedMult)) * dtSec;
      if (Math.abs(diffDeg) > maxTurnDeg) {
        diffDeg = Math.sign(diffDeg) * maxTurnDeg;
      }
      _flyoverSmoothBearing = (_flyoverSmoothBearing + diffDeg + 360) % 360;
    }

    let elevM = NaN;
    try {
      if (typeof _map.queryTerrainElevation === 'function') {
        const eVal = _map.queryTerrainElevation([sample.lon, sample.lat]);
        if (Number.isFinite(eVal)) elevM = eVal;
      }
    } catch (_e) {}

    // Обновляем прогресс на GPU через WebGL line-gradient (ноль setData в WebWorker, 100% драпировка на 3D-рельеф)
    _flyoverCursorCoord = [sample.lon, sample.lat];
    try {
      if (_map.getLayer('klev-route-progress-line')) {
        const progFrac = Math.max(0.0001, Math.min(0.9999, distKm / Math.max(0.001, _flyoverTotalKm)));
        _map.setPaintProperty('klev-route-progress-line', 'line-gradient', [
          'step',
          ['line-progress'],
          '#10b981',
          progFrac,
          'rgba(16, 185, 129, 0)'
        ]);
      }
    } catch (_eg) {}

    try {
      const h = _containerEl?.clientHeight || 640;
      const baseZ = _flyoverTotalKm > 40 ? 12.6 : (_flyoverTotalKm > 15 ? 13.4 : 14.6);
      const speedOffset = _flyoverSpeedMult >= 4 ? -1.1 : (_flyoverSpeedMult >= 2 ? -0.55 : 0);
      const targetZoom = Math.max(10.5, baseZ + speedOffset);
      _programmaticMove = true;
      _map.jumpTo({
        center: [_flyoverSmoothLon, _flyoverSmoothLat],
        zoom: targetZoom,
        pitch: 60,
        bearing: _flyoverSmoothBearing,
        padding: { top: Math.round(h * 0.22), bottom: 115, left: 0, right: 0 }
      });
      _programmaticMove = false;
    } catch (_e) {
      _programmaticMove = false;
    }

    if (snapImmediate) _redrawRouteCanvas();
    _updateFlyoverHudUi(elevM);
  }

  async function startFlyover(routePoints, opts = {}) {
    if (_isDesktopShell()) return false;
    const rawCoords = _normalizeRouteCoords(routePoints);
    if (rawCoords.length < 2) {
      _notify('Постройте маршрут минимум из 2 точек для 3D-пролёта.', 'warn');
      return false;
    }
    const coords = _resampleFlyoverCoords(rawCoords, 0.25);
    stopLive3dNav();
    const ok = await activate(opts.styleId || _styleId, {
      lat: coords[0][1],
      lon: coords[0][0],
      zoom: 13.6,
      pitch: 60
    });
    if (!ok) return false;

    _flyoverCoords = coords;
    _flyoverCumKm = _buildCumulativeDistancesKm(coords);
    _flyoverTotalKm = _flyoverCumKm[_flyoverCumKm.length - 1] || 0;
    _flyoverCurKm = 0;
    _flyoverPaused = false;
    _flyoverSpeedMult = Number(opts.speedMult) || 1;
    _flyoverSmoothBearing = _calcBearingDeg(coords[0][1], coords[0][0], coords[1][1], coords[1][0]);
    _flyoverSmoothLat = coords[0][1];
    _flyoverSmoothLon = coords[0][0];
    _flyoverCursorCoord = [coords[0][0], coords[0][1]];
    _flyoverSplitKm = Math.max(0, Number(opts.splitKm) || 0);
    _flyoverSlipName = String(opts.slipwayName || '');
    _flyoverOnEndCb = typeof opts.onEnd === 'function' ? opts.onEnd : null;
    _flyoverActive = true;
    _flyoverLastFrameTs = 0;

    if (!opts.skipSyncRoute) {
      syncData({ routePoints });
    }
    try {
      if (_map.getSource('klev-route-progress-src') && coords.length >= 2) {
        _map.getSource('klev-route-progress-src').setData({
          type: 'FeatureCollection',
          features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }]
        });
      }
    } catch (_ep) {}
    if (_flyoverHudEl) _flyoverHudEl.classList.add('is-visible');
    _applyFlyoverCameraAt(0, 0.016, true);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', _onFlyoverVisibilityChange);
      document.addEventListener('visibilitychange', _onFlyoverVisibilityChange);
    }
    if (_flyoverRafId) {
      cancelAnimationFrame(_flyoverRafId);
      _flyoverRafId = 0;
    }
    if (typeof document === 'undefined' || !document.hidden) {
      _flyoverRafId = requestAnimationFrame(_updateFlyoverFrame);
    }
    return true;
  }

  function stopFlyover() {
    const wasActive = _flyoverActive;
    const endCb = _flyoverOnEndCb;
    _flyoverActive = false;
    _flyoverPaused = false;
    _flyoverOnEndCb = null;
    _flyoverCursorCoord = null;
    _flyoverSplitKm = 0;
    _flyoverSlipName = '';
    _flyoverSmoothLat = NaN;
    _flyoverSmoothLon = NaN;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', _onFlyoverVisibilityChange);
    }
    if (_flyoverRafId) {
      cancelAnimationFrame(_flyoverRafId);
      _flyoverRafId = 0;
    }
    if (_flyoverHudEl) _flyoverHudEl.classList.remove('is-visible');
    _routeProgressCoords = [];
    _lastRouteMarkersKey = '';
    _redrawRouteCanvas();
    if (_map && _styleLoaded) {
      try {
        _programmaticMove = true;
        _map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 250 });
        _programmaticMove = false;
        if (_map.getSource('klev-route-progress-src')) {
          _map.getSource('klev-route-progress-src').setData({ type: 'FeatureCollection', features: [] });
        }
      } catch (_e) {
        _programmaticMove = false;
      }
    }
    if (wasActive && typeof endCb === 'function') {
      try { endCb(); } catch (_e) {}
    }
  }

  function toggleFlyoverPause() {
    if (!_flyoverActive) return;
    if (_flyoverCurKm >= _flyoverTotalKm) {
      _flyoverCurKm = 0;
      _flyoverPaused = false;
    } else {
      _flyoverPaused = !_flyoverPaused;
    }
    _flyoverLastFrameTs = performance.now();
    _updateFlyoverHudUi(null);
    if (_flyoverPaused) {
      if (_flyoverRafId) {
        cancelAnimationFrame(_flyoverRafId);
        _flyoverRafId = 0;
      }
    } else if (!_flyoverRafId && (typeof document === 'undefined' || !document.hidden)) {
      _flyoverRafId = requestAnimationFrame(_updateFlyoverFrame);
    }
  }

  function setFlyoverSpeed(mult) {
    _flyoverSpeedMult = [1, 2, 4].includes(Number(mult)) ? Number(mult) : 1;
    _updateFlyoverHudUi(null);
  }

  function seekFlyover(fraction) {
    if (!_flyoverActive) return;
    const f = Math.max(0, Math.min(1, Number(fraction) || 0));
    _flyoverCurKm = _flyoverTotalKm * f;
    _applyFlyoverCameraAt(_flyoverCurKm, 0.016, true);
  }

  function _syncLiveNavBadgeVisibility() {
    if (!_liveNavBadgeEl) return;
    if (!_liveNavActive) {
      _liveNavBadgeEl.classList.remove('is-visible');
      return;
    }
    // Если на экране уже показан верхний баннер маршрута с кнопкой «3D ВКЛ», нижнюю дублирующую плашку скрываем,
    // чтобы не перекрывать кнопки Пауза и Стоп в портретном режиме.
    const hasTop3dToggle = Boolean(
      typeof document !== 'undefined' &&
      document.getElementById('arcActiveRouteBanner') &&
      document.getElementById('arcRouteLiveNav3dBtn')
    );
    _liveNavBadgeEl.classList.toggle('is-visible', !hasTop3dToggle);
  }

  function _computeHysteresisAdaptiveZoom(speedKmh) {
    // Гистерезис +/- 2.5 км/ч на порогах 6 / 18 / 32 км/ч исключает рывки зума на границе скорости
    if (_liveAdaptiveZoom >= 15.3) {
      if (speedKmh > 8.5) _liveAdaptiveZoom = 15.0;
    } else if (_liveAdaptiveZoom >= 14.8) {
      if (speedKmh < 3.5) _liveAdaptiveZoom = 15.5;
      else if (speedKmh > 20.5) _liveAdaptiveZoom = 14.5;
    } else if (_liveAdaptiveZoom >= 14.2) {
      if (speedKmh < 15.5) _liveAdaptiveZoom = 15.0;
      else if (speedKmh > 34.5) _liveAdaptiveZoom = 13.8;
    } else {
      if (speedKmh < 29.5) _liveAdaptiveZoom = 14.5;
    }
    return _liveAdaptiveZoom;
  }

  function _scheduleViewportResizeSync() {
    if (!_map || !_active) return;
    const doSync = () => {
      if (!_map || !_active) return;
      try {
        _map.resize();
        _liveNavPaddingAppliedH = 0;
        if (_liveNavActive) {
          const h = _containerEl?.clientHeight || 640;
          _liveNavPaddingAppliedH = h;
          _markProgrammaticMove(180);
          _map.jumpTo({ padding: { top: Math.round(h * 0.42), bottom: 40, left: 0, right: 0 } });
        }
        _redrawRouteCanvas();
        _redrawFreehandCanvas();
        _syncLiveNavBadgeVisibility();
      } catch (_e) {}
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(doSync);
    else doSync();
    if (_viewportResizeTimer) clearTimeout(_viewportResizeTimer);
    _viewportResizeTimer = setTimeout(doSync, 200);
  }

  function _ensureViewportResizeBound() {
    if (_viewportResizeBound || typeof window === 'undefined') return;
    _viewportResizeBound = true;
    window.addEventListener('orientationchange', _scheduleViewportResizeSync, { passive: true });
    window.addEventListener('resize', _scheduleViewportResizeSync, { passive: true });
  }

  async function startLive3dNav(routePoints, gpsPos = null) {
    if (_isDesktopShell()) return false;
    stopFlyover();
    _ensureViewportResizeBound();
    const coords = _normalizeRouteCoords(routePoints || []);
    const hasValidGpsStart = _isValidCoord(gpsPos?.lat, gpsPos?.lon);
    const startLat = hasValidGpsStart ? Number(gpsPos.lat) : (coords[0]?.[1] ?? 66.0833);
    const startLon = hasValidGpsStart ? Number(gpsPos.lon) : (coords[0]?.[0] ?? 76.6800);
    const ok = await activate(_styleId, { lat: startLat, lon: startLon, zoom: 15.2, pitch: 58 });
    if (!ok) return false;
    _liveNavActive = true;
    _liveAdaptiveZoom = 15.2;
    _liveLastCameraTs = 0;
    _liveNavPaddingAppliedH = 0;
    if (coords.length >= 2) {
      _liveSmoothBearing = _calcBearingDeg(coords[0][1], coords[0][0], coords[1][1], coords[1][0]);
      syncData({ routePoints });
    }
    if (_map) {
      try {
        const h = _containerEl?.clientHeight || 640;
        _liveNavPaddingAppliedH = h;
        _markProgrammaticMove(260);
        _map.jumpTo({
          center: [startLon, startLat],
          bearing: _liveSmoothBearing,
          pitch: 58,
          zoom: _liveAdaptiveZoom,
          padding: { top: Math.round(h * 0.42), bottom: 40, left: 0, right: 0 }
        });
      } catch (_e) {}
    }
    _syncLiveNavBadgeVisibility();
    _syncUserGpsZOrder();
    if (gpsPos) updateLiveGps(gpsPos);
    return true;
  }

  function stopLive3dNav() {
    _liveNavActive = false;
    _liveNavPaddingAppliedH = 0;
    _syncLiveNavBadgeVisibility();
    if (_map && _styleLoaded) {
      try {
        _markProgrammaticMove(340);
        _map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, pitch: 48, duration: 300 });
      } catch (_e) {
        _programmaticMove = false;
      }
    }
    _syncUserGpsZOrder();
  }

  function updateLiveGps(gps) {
    if (!gps || !_isValidCoord(gps.lat, gps.lon)) return;
    syncData({ userGps: gps });
    if (!_active || !_map || _flyoverActive) return;
    if (_liveNavActive || gps.navActive) {
      _trimLiveRouteBehindGps(Number(gps.lon), Number(gps.lat));
      _syncLiveNavBadgeVisibility();
    }

    const now = Date.now();
    const minIntervalMs = _liveNavActive ? 650 : 480;
    if (now - _liveLastCameraTs < minIntervalMs) return;

    const speedMs = Math.max(0, Number(gps.speed || 0));
    const speedKmh = speedMs * 3.6;
    const rawHeading = Number(gps.heading);
    if (Number.isFinite(rawHeading) && rawHeading >= 0 && (speedMs >= 0.7 || gps.compassMode)) {
      const angDelta = ((rawHeading - _liveSmoothBearing + 540) % 360) - 180;
      const deadbandDeg = speedMs < 1.5 ? 5.0 : 2.5;
      if (Math.abs(angDelta) >= deadbandDeg) {
        _liveSmoothBearing = _lerpAngleDeg(_liveSmoothBearing, rawHeading, 0.22);
      }
    }

    // Режим 1: Активное 3D-ведение по маршруту (линейная интерполяция без сброса padding на каждом тике)
    if (_liveNavActive) {
      _liveLastCameraTs = now;
      const adaptiveZoom = _computeHysteresisAdaptiveZoom(speedKmh);
      const h = _containerEl?.clientHeight || 640;
      const easeOpts = {
        center: [Number(gps.lon), Number(gps.lat)],
        bearing: _liveSmoothBearing,
        pitch: 58,
        zoom: adaptiveZoom,
        duration: 580,
        easing: (t) => t,
        essential: true
      };
      if (Math.abs(h - _liveNavPaddingAppliedH) > 8) {
        _liveNavPaddingAppliedH = h;
        easeOpts.padding = { top: Math.round(h * 0.42), bottom: 40, left: 0, right: 0 };
      }
      try {
        _markProgrammaticMove(620);
        _map.easeTo(easeOpts);
      } catch (_e) {
        _programmaticMove = false;
      }
      return;
    }

    // Режим 2: Свободное следование за пользователем в 3D (аналогично 2D Яндекс Гибриду при включённом GPS/Компасе)
    if (gps.followCamera === true) {
      _liveLastCameraTs = now;
      try {
        _markProgrammaticMove(420);
        const easeOpts = {
          center: [Number(gps.lon), Number(gps.lat)],
          duration: 360,
          easing: (t) => t,
          essential: true
        };
        // Угол вращения (bearing) ведёт исключительно _stepBearingDamper (60 FPS), без конфликта с easeTo
        _map.easeTo(easeOpts);
      } catch (_e) {
        _programmaticMove = false;
      }
    }
  }

  async function prefetchOfflineArea(opts = {}, onProgress = null) {
    const view = getView();
    const hasOptCoord = _isValidCoord(opts.lat, opts.lon);
    const cLat = hasOptCoord ? Number(opts.lat) : view.lat;
    const cLon = hasOptCoord ? Number(opts.lon) : view.lon;
    const radiusKm = Math.max(5, Math.min(120, Number(opts.radiusKm) || 50));
    const dLat = radiusKm / 111;
    const dLon = radiusKm / (111 * Math.max(0.25, Math.cos((cLat * Math.PI) / 180)));

    const minLat = cLat - dLat;
    const maxLat = cLat + dLat;
    const minLon = cLon - dLon;
    const maxLon = cLon + dLon;

    // Для 50 км качаем Z7..Z11 (полный квадрат), для 120 км Z6..Z10 + ядро Z11
    const minZ = Number(opts.minZ) || (radiusKm >= 100 ? 6 : 7);
    const maxZ = Math.min(12, Number(opts.maxZ) || (radiusKm >= 100 ? 10 : 11));
    const urlSet = new Set();

    for (let z = minZ; z <= maxZ; z++) {
      const tl = _lonLatToTileXY(minLon, maxLat, z);
      const br = _lonLatToTileXY(maxLon, minLat, z);
      for (let x = tl.x; x <= br.x; x++) {
        for (let y = tl.y; y <= br.y; y++) {
          urlSet.add(DEM_PRIMARY_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y));
        }
      }
    }

    if (radiusKm >= 100) {
      // Дополнительно ядро 45 км на Z11 для детального рельефа вокруг центра
      const coreDLat = 45 / 111;
      const coreDLon = 45 / (111 * Math.max(0.25, Math.cos((cLat * Math.PI) / 180)));
      const tl11 = _lonLatToTileXY(cLon - coreDLon, cLat + coreDLat, 11);
      const br11 = _lonLatToTileXY(cLon + coreDLon, cLat - coreDLat, 11);
      for (let x = tl11.x; x <= br11.x; x++) {
        for (let y = tl11.y; y <= br11.y; y++) {
          urlSet.add(DEM_PRIMARY_URL.replace('{z}', 11).replace('{x}', x).replace('{y}', y));
        }
      }
    }

    const urls = Array.from(urlSet);
    const signal = opts.signal || null;
    const isApkEnv = typeof window !== 'undefined' && (
      window.location?.hostname === 'appassets.androidplatform.net' ||
      Boolean(window.Capacitor)
    );
    const fetchDemWithFallback = async (primaryUrl) => {
      const m = primaryUrl.match(/\/(\d+)\/(\d+)\/(\d+)\.webp/);
      const fbUrl = m ? DEM_FALLBACK_URL.replace('{z}', m[1]).replace('{x}', m[2]).replace('{y}', m[3]) : '';
      const candidates = [primaryUrl];
      if (isApkEnv) {
        candidates.push(`https://appassets.androidplatform.net/__klev_tile_proxy__?url=${encodeURIComponent(primaryUrl)}`);
      }
      if (fbUrl) {
        candidates.push(fbUrl);
        if (isApkEnv) {
          candidates.push(`https://appassets.androidplatform.net/__klev_tile_proxy__?url=${encodeURIComponent(fbUrl)}`);
        }
      }
      candidates.push(`https://klevprohbot.thorantony82.workers.dev/api/tile-proxy?url=${encodeURIComponent(primaryUrl)}`);
      if (fbUrl) {
        candidates.push(`https://klevprohbot.thorantony82.workers.dev/api/tile-proxy?url=${encodeURIComponent(fbUrl)}`);
      }
      for (const u of candidates) {
        if (signal?.aborted) return null;
        try {
          const resp = await fetch(u, { mode: 'cors', credentials: 'omit', signal });
          if (resp && resp.ok) {
            const buf = await resp.arrayBuffer();
            if (buf && buf.byteLength > 100) {
              return { buf, contentType: resp.headers.get('content-type') || (u.includes('.png') ? 'image/png' : 'image/webp') };
            }
          }
        } catch (_e) {}
      }
      return null;
    };

    let done = 0;
    let downloaded = 0;
    let cached = 0;
    let failed = 0;
    let bytes = 0;
    const urlKeys = [];
    const total = urls.length;
    const concurrency = 6;
    let cursor = 0;

    const worker = async () => {
      while (cursor < total) {
        if (signal?.aborted) break;
        const url = urls[cursor++];
        try {
          const exists = await _idbGetTile(url);
          if (exists && exists.data) {
            cached += 1;
            bytes += Number(exists.data.byteLength || 0);
            urlKeys.push(url);
          } else {
            const fetched = await fetchDemWithFallback(url);
            if (fetched) {
              await _idbPutTile(url, fetched.buf, fetched.contentType);
              downloaded += 1;
              bytes += Number(fetched.buf.byteLength || 0);
              urlKeys.push(url);
            } else if (!signal?.aborted) {
              failed += 1;
            }
          }
        } catch (_e) {
          if (!signal?.aborted) failed += 1;
        }
        done += 1;
        if (typeof onProgress === 'function') {
          try { onProgress({ done, total, downloaded, cached, failed, bytes, radiusKm }); } catch (_e) {}
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, total || 1) }, () => worker()));
    const savedTotal = downloaded + cached;
    return {
      ok: savedTotal > 0,
      aborted: Boolean(signal?.aborted),
      downloaded,
      cached,
      failed,
      saved: savedTotal,
      done,
      total,
      bytes,
      radiusKm,
      bbox: { south: minLat, west: minLon, north: maxLat, east: maxLon },
      urlKeys
    };
  }

  function getView() {
    if (_map) {
      try {
        const c = _map.getCenter();
        return { lat: c.lat, lon: c.lng, zoom: _map.getZoom(), pitch: _map.getPitch(), bearing: _map.getBearing() };
      } catch (_e) {}
    }
    return { lat: 66.0833, lon: 76.6800, zoom: 12, pitch: 0, bearing: 0 };
  }

  function getBounds() {
    if (!_map || !_active) return null;
    try {
      const b = _map.getBounds();
      if (!b) return null;
      const south = Number(b.getSouth());
      const north = Number(b.getNorth());
      const west = Number(b.getWest());
      const east = Number(b.getEast());
      if (Number.isFinite(south) && Number.isFinite(north) && Number.isFinite(west) && Number.isFinite(east)) {
        return { south, north, west, east };
      }
    } catch (_e) {}
    return null;
  }

  function setCenterZoom(lat, lon, zoom, animate = true, extraOpts = {}) {
    if (!_map || !_active) return;
    if (!_isValidCoord(lat, lon)) return;
    const tLat = Number(lat);
    const tLon = Number(lon);
    try {
      const opts = {
        center: [tLon, tLat],
        ...(Number.isFinite(Number(zoom)) ? { zoom: Math.max(4, Math.min(17.5, Number(zoom))) } : {}),
        ...(Number.isFinite(Number(extraOpts?.pitch)) ? { pitch: Number(extraOpts.pitch) } : {}),
        ...(Number.isFinite(Number(extraOpts?.bearing)) ? { bearing: Number(extraOpts.bearing) } : {})
      };
      if (animate) {
        const dur = Number.isFinite(Number(extraOpts?.duration)) ? Number(extraOpts.duration) : 850;
        const curC = _map.getCenter();
        const distApproxKm = curC ? _haversineKm(curC.lat, curC.lng, tLat, tLon) : 0;
        const actualDur = distApproxKm > 2.5 ? Math.min(1300, Math.max(850, dur)) : dur;
        _markProgrammaticMove(actualDur + 200);
        _camAnimUntil = Date.now() + actualDur + 60;
        if (distApproxKm > 2.5) {
          _map.flyTo({ ...opts, duration: actualDur, curve: 1.25, essential: true });
        } else {
          _map.easeTo({ ...opts, duration: actualDur, easing: (t) => 1 - Math.pow(1 - t, 3), essential: true });
        }
      } else {
        _markProgrammaticMove(120);
        _map.jumpTo(opts);
      }
    } catch (_e) {
      _programmaticMove = false;
    }
  }

  function focusPoint(lat, lon, opts = {}) {
    if (!_map || !_isValidCoord(lat, lon)) return;
    try {
      _markProgrammaticMove(480);
      _map.easeTo({
        center: [Number(lon), Number(lat)],
        zoom: Math.max(_map.getZoom(), Number(opts.minZoom || 13.5)),
        offset: [0, -(Number(opts.offsetYPx) || 70)],
        duration: 420
      });
    } catch (_e) {
      _programmaticMove = false;
    }
  }

  function restoreView(view) {
    if (!_map || !view || !_isValidCoord(view.lat, view.lon)) return;
    try {
      _markProgrammaticMove(480);
      _map.easeTo({
        center: [Number(view.lon), Number(view.lat)],
        zoom: Number(view.zoom || 12),
        pitch: Number(view.pitch || 0),
        bearing: Number(view.bearing || 0),
        offset: [0, 0],
        duration: 420
      });
    } catch (_e) {
      _programmaticMove = false;
    }
  }

  function setBearing(bearingDeg, animate = false) {
    if (!_map || !_active || _flyoverActive || _liveNavActive) return;
    const b = ((Number(bearingDeg) % 360) + 360) % 360;
    if (!Number.isFinite(b)) return;
    try {
      if (_bearingTarget === null) {
        _bearingCurrent = ((Number(_map.getBearing() || 0) % 360) + 360) % 360;
      }
      _bearingTarget = b;
      if (!_bearingRafId) {
        _bearingLastTs = 0;
        _bearingRafId = requestAnimationFrame(_stepBearingDamper);
      }
    } catch (_e) {}
  }

  function resetNorth() {
    if (!_map || !_active) return;
    _stopBearingDamper();
    try {
      _markProgrammaticMove(550);
      _bearingCurrent = 0;
      _map.easeTo({ bearing: 0, duration: 450, easing: (t) => 1 - Math.pow(1 - t, 3), essential: true });
    } catch (_e) {
      _programmaticMove = false;
    }
  }

  function updateUserHeading(headingDeg, isMoving = false, lat = null, lon = null, isStale = false, transport = null) {
    if (!_map || !_active) return;
    if (_isValidCoord(lat, lon)) {
      _update3dUserGpsMarker(Number(lat), Number(lon), Number(headingDeg || 0), Boolean(isMoving), Boolean(isStale), transport);
    } else if (_userGpsMarkerEl) {
      const h = (headingDeg !== null && headingDeg !== undefined && headingDeg !== '' && Number.isFinite(Number(headingDeg)))
        ? Number(headingDeg)
        : _userGpsLastHeading;
      _userGpsLastHeading = h;
      const mv = Boolean(isMoving) && !isStale;
      _userGpsLastMoving = mv;
      _apply3dUserGpsVisualState(_userGpsMarkerEl, mv, Boolean(isStale), transport);
      _repositionUnoccludedUserGpsEl();
    }
  }

  function setPickedSpot(spotObj = null) {
    if (_pickedSpotMarker) {
      try { _pickedSpotMarker.remove(); } catch (_e) {}
      _pickedSpotMarker = null;
    }
    const gl = _maplibregl || (typeof window !== 'undefined' ? window.maplibregl : null);
    if (!spotObj || !_map || !gl) return;
    if (!_isValidCoord(spotObj.lat, spotObj.lon)) return;
    const lat = Number(spotObj.lat);
    const lon = Number(spotObj.lon);
    const el = document.createElement('div');
    el.className = 'klev-picked-spot-pin';
    el.style.cssText = 'width:28px;height:28px;display:flex;align-items:center;justify-content:center;pointer-events:none;';
    el.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#ef4444" stroke="#ffffff" stroke-width="1.8"/><circle cx="12" cy="9" r="2.8" fill="#ffffff"/></svg>';
    _pickedSpotMarker = new gl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat([lon, lat])
      .addTo(_map);
  }

  function getBearing() {
    if (!_map) return 0;
    try { return Number(_map.getBearing() || 0); } catch (_e) { return 0; }
  }

  function resize() {
    if (_map && _active) {
      try { _map.resize(); } catch (_e) {}
    }
  }

  function destroy() {
    _stopBearingDamper();
    if (_progMoveTimer) { clearTimeout(_progMoveTimer); _progMoveTimer = 0; }
    if (_userGpsMarker) { try { _userGpsMarker.remove(); } catch (_e) {} _userGpsMarker = null; _userGpsMarkerEl = null; }
    if (_pickedSpotMarker) { try { _pickedSpotMarker.remove(); } catch (_e) {} _pickedSpotMarker = null; }
    for (const mk of _draftWaypointMarkers) { try { mk.remove(); } catch (_e) {} }
    _draftWaypointMarkers = [];
    _freehandCommittedStrokes = [];
    if (_freehandCanvasEl && _freehandCanvasEl.parentNode) { try { _freehandCanvasEl.parentNode.removeChild(_freehandCanvasEl); } catch (_e) {} }
    _freehandCanvasEl = null;
    if (_routeCanvasEl && _routeCanvasEl.parentNode) { try { _routeCanvasEl.parentNode.removeChild(_routeCanvasEl); } catch (_e) {} }
    _routeCanvasEl = null;
    _routeCanvasCoords = [];
    _routeProgressCoords = [];
    _lastRouteSignature = '';
    _lastRouteColorKey = '';
    _lastRouteMarkersKey = '';
    stopFlyover();
    stopLive3dNav();
    setFreehandMode(false);
    _active = false;
    _styleLoaded = false;
    _appliedStyleId = null;
    if (_map) {
      try { _map.remove(); } catch (_e) {}
      _map = null;
    }
    if (_containerEl) {
      _containerEl.classList.remove('is-active');
    }
  }

  return {
    activate,
    deactivate,
    setStyle,
    setVisualFilters,
    setFreehandMode,
    syncData,
    startFlyover,
    stopFlyover,
    toggleFlyoverPause,
    setFlyoverSpeed,
    seekFlyover,
    startLive3dNav,
    stopLive3dNav,
    updateLiveGps,
    prefetchOfflineArea,
    getOfflineStats: getMap3dOfflineStats,
    clearOfflineCache: clearMap3dOfflineCache,
    extractVisibleWaterElements,
    extractVisibleTerrainElements,
    getView,
    getBounds,
    setCenterZoom,
    focusPoint,
    restoreView,
    setBearing,
    resetNorth,
    getBearing,
    updateUserHeading,
    clearUserGpsMarker: _clear3dUserGpsMarker,
    setPickedSpot,
    resize,
    destroy,
    isActive: () => Boolean(_active),
    isFlyoverActive: () => Boolean(_flyoverActive),
    isLiveNavActive: () => Boolean(_liveNavActive),
    getStyleId: () => _styleId
  };
}
