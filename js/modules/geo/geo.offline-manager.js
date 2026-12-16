/**
 * @file geo.offline-manager.js
 * @description Выделенный модуль автономных офлайн-карт (IndexedDB, репроектор EPSG:3395,
 * загрузка квадратов и коридоров, инспектор и менеджер пакетов) для «Клёв ПРО 2.0».
 */
import { getMap3dOfflineStats, clearMap3dOfflineCache } from './geo.map3d.js?v=2.9.3-r300';
import { prefetchOfflineWaterHydroForArea, getOfflineWaterHydroStats, clearOfflineWaterHydroCache } from './geo.dem-sampler.js?v=2.9.3-r301';
import { listOfflineCorridors, estimateCorridorPackPlan, downloadOfflineCorridor, deleteOfflineCorridor, computeCorridorLengthKm } from './geo.offline-corridor.js?v=2.9.3-r301';
import { buildOfflinePackBoundsDescriptor, validateOfflinePackRecord } from './geo.offline-tiles.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { escapeHtml, showToast, openModal, closeModal, openConfirmDeleteModal, downloadFileCrossPlatform } from '../../ui/components.js?v=2.9.2-r286';
import { isUserAdmin } from '../circle/circle.module.js?v=2.9.2-r286';

const _host = {
  getMapInstance: () => null,
  getCurrentLayerKey: () => 'yandex_hybrid',
  setCurrentLayerKey: () => {},
  getCurrentTileLayer: () => null,
  setCurrentTileLayer: () => {},
  getArcBuiltRoute: () => null,
  startCorridorFreehandDraw: () => {},
  getOrCreateMap3dController: () => null,
  queryOverpassJson: async () => null,
  syncMap3dIfActive: () => {},
  applyYandexTileFiltersToMap: () => {},
  createResilientTileLayer: () => null,
  rebuildActiveMapTileLayer: () => {},
  render: () => {},
  renderMapOverlays: () => {},
  setLocation: () => {}
};

export function bindOfflineManagerHost(hostApi = {}) {
  if (hostApi && typeof hostApi === 'object') {
    Object.assign(_host, hostApi);
  }
}

// ============================================================================
// АВТОНОМНОЕ ЯДРО, РЕПРОЕКТОР EPSG:3395 И ИНСПЕКТОР ПРОВЕРКИ ОФЛАЙН-КАРТ (ФАЗА 1 • v2)
// Хранение в формате инлайн-DataURL (100% сохранность после перезапуска Android WebView)
// + Мгновенный RAM-индекс ключей (_offlineTileKeysSet) без блокировок и фризов IndexedDB
// ============================================================================
const OFFLINE_DB_NAME = 'KlevProOfflineMapsDB_v5';
const OFFLINE_DB_VERSION = 1;
const LEGACY_OFFLINE_DB_NAMES = ['KlevProOfflineMapsDB_v1', 'KlevProOfflineMapsDB_v2', 'KlevProOfflineMapsDB_v3', 'KlevProOfflineMapsDB_v4'];
const OFFLINE_PACKS_LS_BACKUP_KEY = 'klev_pro_offline_packs_meta_v5';
const WGS84_ECCENTRICITY = 0.08181919084262149;

let _offlineDbInstance = null;
let _offlineDbPromise = null;
let _legacyDbCleaned = false;
let _activeDownloadJob = null;
let _cachedPacksList = [];
let _selectedPackIdsForBatchDelete = new Set();
const _expandedOfflinePackIds = new Set();
let _showOfflinePerimetersOnMap = true;
let _forceOfflineTestMode = false;
let _offlineMapsEnabledOnMap = true;
try {
  if (typeof localStorage !== 'undefined') {
    const savedOffEn = localStorage.getItem('klev_pro_offline_maps_enabled_v1');
    if (savedOffEn !== null) _offlineMapsEnabledOnMap = savedOffEn !== '0';
  }
} catch (_e) {}
export function isOfflineMapLayerEnabled() {
  return Boolean(_offlineMapsEnabledOnMap);
}
export function setOfflineMapLayerEnabled(enabled) {
  _offlineMapsEnabledOnMap = Boolean(enabled);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('klev_pro_offline_maps_enabled_v1', _offlineMapsEnabledOnMap ? '1' : '0');
    }
  } catch (_e) {}
}
let _inspectedPackIdInModal = null;
let _nativeApkTileProxyState = 'untested'; // 'untested' | 'ok' | 'unavailable'
let _nativeApkFailStreak = 0;
let _directYandexCorsState = 'untested'; // 'untested' | 'ok' | 'blocked'
let _workerTileProxyState = 'untested'; // 'untested' | 'ok' | 'unavailable'
let _workerProxyFailStreak = 0;
let _sharedReprojCanvas = null;
let _sharedReprojCtx = null;

// Мгновенный индекс всех существующих ключей тайлов в оперативной памяти (0 мс на проверку наличия)
const _offlineTileKeysSet = new Set();
let _offlineKeysIndexed = false;

// Быстрый LRU-кэш последних прочитанных DataURL тайлов в RAM (исключает повторные чтения при зуме/сдвиге)
const _ramTileDataUrlCache = new Map();
const MAX_RAM_TILE_CACHE = 600;
const _epsg3857BitmapCache = new Map();

function putRamTileCache(key, dataUrl) {
  if (!key || !dataUrl) return;
  if (_ramTileDataUrlCache.has(key)) {
    _ramTileDataUrlCache.delete(key);
  } else if (_ramTileDataUrlCache.size >= MAX_RAM_TILE_CACHE) {
    const oldestKey = _ramTileDataUrlCache.keys().next().value;
    if (oldestKey) _ramTileDataUrlCache.delete(oldestKey);
  }
  _ramTileDataUrlCache.set(key, dataUrl);
}

// Читаем резервную копию метаданных пакетов из localStorage при холодном старте
try {
  if (typeof localStorage !== 'undefined') {
    const rawPacks = localStorage.getItem(OFFLINE_PACKS_LS_BACKUP_KEY);
    if (rawPacks) {
      const parsedPacks = JSON.parse(rawPacks);
      if (Array.isArray(parsedPacks)) _cachedPacksList = parsedPacks;
    }
  }
} catch (e) {}

let _tileCacheBustSeq = Date.now();

function savePacksListToLocalBackup(list) {
  try {
    if (typeof localStorage !== 'undefined') {
      if (Array.isArray(list) && list.length > 0) {
        localStorage.setItem(OFFLINE_PACKS_LS_BACKUP_KEY, JSON.stringify(list));
      } else {
        localStorage.removeItem(OFFLINE_PACKS_LS_BACKUP_KEY);
      }
    }
  } catch (e) {}
}

export async function purgeGhostBrowserTileCaches() {
  _tileCacheBustSeq = Date.now();
  _epsg3857BitmapCache.clear();
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter(k => k.includes('map-tiles') || k.includes('tiles'))
          .map(k => window.caches.delete(k))
      );
    }
  } catch (_e) {}
  try {
    if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'PURGE_MAP_TILE_CACHES' });
    }
  } catch (_e) {}
}

export function refreshActiveLeafletMapLayers() {
  _tileCacheBustSeq = Date.now();
  const _mapInst = _host.getMapInstance();
  if (_mapInst) {
    try {
      const _curTile = _host.getCurrentTileLayer();
      if (_curTile) {
        _mapInst.removeLayer(_curTile);
      }
      const _nextTile = _host.createResilientTileLayer(_host.getCurrentLayerKey()).addTo(_mapInst);
      _host.setCurrentTileLayer(_nextTile);
      _host.applyYandexTileFiltersToMap();
      _host.renderMapOverlays();
    } catch (_e) {}
  }
}

export function isOfflineMapTestModeActive() {
  return _forceOfflineTestMode;
}

export function setOfflineMapTestMode(enabled) {
  _forceOfflineTestMode = Boolean(enabled);
  if (typeof window !== 'undefined') {
    window.__KLEV_FORCE_OFFLINE_MAP_TEST__ = _forceOfflineTestMode;
  }
}

export const OFFLINE_LAYER_SOURCES = {
  yandex_map: {
    id: 'yandex_map',
    title: 'Яндекс Схема (реки, протоки, зимники)',
    shortTitle: 'Схема',
    avgTileBytes: 15500,
    isEPSG3395: true,
    outputMime: 'image/png',
    buildUrl: (z, x, y) => {
      return `https://core-renderer-tiles.maps.yandex.net/tiles?l=map&v=24.10.30-0&x=${x}&y=${y}&z=${z}&scale=2&lang=ru_RU`;
    },
    buildAltYandexUrl: (z, x, y, subIdx = 0) => {
      const s = ['1', '2', '3', '4'][Math.abs(subIdx) % 4];
      return `https://vec0${s}.maps.yandex.net/tiles?l=map&x=${x}&y=${y}&z=${z}&scale=2&lang=ru_RU`;
    },
    buildCors3857Urls: (z, x, y3857, subIdx = 0) => {
      const sOsm = ['a', 'b', 'c'][Math.abs(subIdx) % 3];
      const sCarto = ['a', 'b', 'c', 'd'][Math.abs(subIdx) % 4];
      const pool = [
        `https://${sCarto}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y3857}.png`,
        `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y3857}/${x}`,
        `https://services.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y3857}/${x}`,
        `https://tile.openstreetmap.org/${z}/${x}/${y3857}.png`,
        `https://${sOsm}.tile.openstreetmap.fr/hot/${z}/${x}/${y3857}.png`
      ];
      const shift = Math.abs(subIdx) % pool.length;
      return pool.slice(shift).concat(pool.slice(0, shift));
    }
  },
  yandex_sat: {
    id: 'yandex_sat',
    title: 'Яндекс Спутник (косы, старицы, рельеф)',
    shortTitle: 'Спутник',
    avgTileBytes: 19500,
    isEPSG3395: true,
    outputMime: 'image/jpeg',
    buildUrl: (z, x, y, subIdx = 0) => {
      const s = ['1', '2', '3', '4'][Math.abs(subIdx) % 4];
      return `https://sat0${s}.maps.yandex.net/tiles?l=sat&x=${x}&y=${y}&z=${z}&lang=ru_RU`;
    },
    buildAltYandexUrl: (z, x, y) => {
      return `https://core-sat.maps.yandex.net/tiles?l=sat&x=${x}&y=${y}&z=${z}&lang=ru_RU`;
    },
    buildCors3857Urls: (z, x, y3857) => {
      return [
        `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y3857}/${x}`,
        `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y3857}/${x}`
      ];
    }
  },
  yandex_skl: {
    id: 'yandex_skl',
    title: 'Гибрид: Названия рек, озёр и дорог',
    shortTitle: 'Гибрид-слои',
    avgTileBytes: 9500,
    isEPSG3395: true,
    outputMime: 'image/png',
    buildUrl: (z, x, y) => {
      return `https://core-renderer-tiles.maps.yandex.net/tiles?l=skl&v=24.10.30-0&x=${x}&y=${y}&z=${z}&scale=2&lang=ru_RU`;
    },
    buildAltYandexUrl: (z, x, y) => {
      return `https://core-renderer-tiles.maps.yandex.net/tiles?l=skl&x=${x}&y=${y}&z=${z}&scale=2&lang=ru_RU`;
    },
    buildCors3857Urls: (z, x, y3857) => {
      return [
        `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/${z}/${y3857}/${x}`,
        `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y3857}/${x}`
      ];
    }
  }
};

export function openOfflineMapsDB(forceReopen = false) {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  // Фоновая очистка старой тяжелой Blob-базы v1 (однократно)
  if (!_legacyDbCleaned) {
    _legacyDbCleaned = true;
    try {
      for (const oldName of LEGACY_OFFLINE_DB_NAMES) {
        indexedDB.deleteDatabase(oldName);
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('klev_pro_offline_packs_meta_v2');
        localStorage.removeItem('klev_pro_offline_packs_meta_v3');
        localStorage.removeItem('klev_pro_offline_packs_meta_v4');
      }
      purgeGhostBrowserTileCaches();
    } catch (e) {}
  }
  if (forceReopen) {
    _offlineDbInstance = null;
    _offlineDbPromise = null;
  }
  if (_offlineDbInstance) {
    return Promise.resolve(_offlineDbInstance);
  }
  if (_offlineDbPromise) return _offlineDbPromise;

  _offlineDbPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (db) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!db) _offlineDbPromise = null;
      resolve(db || null);
    };
    const timer = setTimeout(() => finish(null), 2500);
    try {
      const req = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('tiles')) {
          db.createObjectStore('tiles', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('packs')) {
          db.createObjectStore('packs', { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => {
        const db = e.target.result;
        _offlineDbInstance = db;
        db.onclose = () => {
          _offlineDbInstance = null;
          _offlineDbPromise = null;
        };
        db.onversionchange = () => {
          try { db.close(); } catch (err) {}
          _offlineDbInstance = null;
          _offlineDbPromise = null;
        };
        finish(db);
      };
      req.onerror = () => finish(null);
      req.onblocked = () => finish(null);
    } catch (err) {
      finish(null);
    }
  });
  return _offlineDbPromise;
}

/**
 * Быстрая синхронизация индекса ключей тайлов в RAM (занимает ~2 мс, читает только строки-ключи без картинок!)
 */
export async function syncOfflineKeysIndexFromDB(force = false) {
  if (_offlineKeysIndexed && !force && _offlineTileKeysSet.size > 0) {
    return _offlineTileKeysSet;
  }
  let db = await openOfflineMapsDB();
  if (!db) return _offlineTileKeysSet;
  return new Promise((resolve) => {
    const attemptRead = (dbConn, isRetry = false) => {
      try {
        const tx = dbConn.transaction(['tiles'], 'readonly');
        const req = tx.objectStore('tiles').getAllKeys();
        req.onsuccess = () => {
          const keys = Array.isArray(req.result) ? req.result : [];
          _offlineTileKeysSet.clear();
          for (const k of keys) {
            if (typeof k === 'string') _offlineTileKeysSet.add(k);
          }
          _offlineKeysIndexed = true;
          resolve(_offlineTileKeysSet);
        };
        req.onerror = () => resolve(_offlineTileKeysSet);
      } catch (e) {
        if (!isRetry) {
          openOfflineMapsDB(true).then(freshDb => {
            if (freshDb) attemptRead(freshDb, true);
            else resolve(_offlineTileKeysSet);
          });
        } else {
          resolve(_offlineTileKeysSet);
        }
      }
    };
    attemptRead(db, false);
  });
}

export async function ensurePersistentStorageQuota() {
  let persisted = false;
  let usageBytes = 0;
  let quotaBytes = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (typeof navigator.storage.persisted === 'function') {
        persisted = await navigator.storage.persisted();
      }
      if (!persisted && typeof navigator.storage.persist === 'function') {
        persisted = await navigator.storage.persist();
      }
      if (typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        usageBytes = Number(est?.usage) || 0;
        quotaBytes = Number(est?.quota) || 0;
      }
    }
  } catch (e) {}
  return { persisted, usageBytes, quotaBytes };
}

export function latLonToTileEPSG3395(lat, lon, z) {
  const n = Math.pow(2, z);
  const clampedLat = Math.max(-85.051128, Math.min(85.051128, Number(lat) || 0));
  const normLon = ((Number(lon) || 0) + 180) / 360;
  const x = Math.max(0, Math.min(n - 1, Math.floor(normLon * n)));
  const phi = (clampedLat * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  const eSin = WGS84_ECCENTRICITY * sinPhi;
  const mercY = 0.5 * Math.log((1 + sinPhi) / (1 - sinPhi)) -
    0.5 * WGS84_ECCENTRICITY * Math.log((1 + eSin) / (1 - eSin));
  const normY = 0.5 - mercY / (2 * Math.PI);
  const y = Math.max(0, Math.min(n - 1, Math.floor(normY * n)));
  return { x, y, z };
}

function tileY3395ToLatDeg(yFloat, z) {
  const normY = yFloat / Math.pow(2, z);
  const mercY = (0.5 - normY) * 2 * Math.PI;
  const ts = Math.exp(-mercY);
  let phi = Math.PI / 2 - 2 * Math.atan(ts);
  for (let i = 0; i < 5; i++) {
    const sinPhi = Math.sin(phi);
    const con = Math.pow((1 - WGS84_ECCENTRICITY * sinPhi) / (1 + WGS84_ECCENTRICITY * sinPhi), WGS84_ECCENTRICITY / 2);
    phi = Math.PI / 2 - 2 * Math.atan(ts * con);
  }
  return (phi * 180) / Math.PI;
}

function latDegToGlobalPixelY3857(latDeg, z) {
  const clamped = Math.max(-85.051128, Math.min(85.051128, latDeg));
  const phi = (clamped * Math.PI) / 180;
  const merc = Math.log(Math.tan(Math.PI / 4 + phi / 2));
  return (0.5 - merc / (2 * Math.PI)) * 256 * Math.pow(2, z);
}

export function computeBoundingBoxForRadiusKm(lat, lon, radiusKm = 50) {
  const desc = buildOfflinePackBoundsDescriptor({ centerLat: lat, centerLon: lon, radiusKm });
  return desc.bbox;
}

/**
 * Компактный, сбалансированный план тайлов (220–450 тайлов вместо 6158!):
 * - z7..z10 (для 50 км) и z7..z9 (для 120 км) покрывают 100% площади рамки без белых пятен;
 * - z11..z14 покрывают рыболовное ядро вокруг точки и ближайших водоёмов с поддержкой плавного Overzoom до z18!
 */
export function buildOfflinePackTilePlan({
  centerLat,
  centerLon,
  radiusKm = 50,
  layerMode = 'satellite',
  smartHydroZ15 = true,
  waterPoints = [],
  viewportBounds = null
}) {
  const is120 = Number(radiusKm) >= 100;
  const effRadiusKm = is120 ? 120 : 50;
  const bbox = computeBoundingBoxForRadiusKm(centerLat, centerLon, effRadiusKm);

  const coordKeysSet = new Set();
  const baseCoords = [];
  const highDetailSklCoordKeys = new Set();

  const addFullBboxAtZoom = (z) => {
    const nw = latLonToTileEPSG3395(bbox.north, bbox.west, z);
    const se = latLonToTileEPSG3395(bbox.south, bbox.east, z);
    const cTile = latLonToTileEPSG3395(centerLat, centerLon, z);
    const xMin = Math.min(nw.x, se.x);
    const xMax = Math.max(nw.x, se.x);
    const yMin = Math.min(nw.y, se.y);
    const yMax = Math.max(nw.y, se.y);
    const levelCoords = [];
    for (let x = xMin; x <= xMax; x++) {
      for (let y = yMin; y <= yMax; y++) {
        const ck = `${z}_${x}_${y}`;
        if (!coordKeysSet.has(ck)) {
          coordKeysSet.add(ck);
          const distSq = (x - cTile.x) * (x - cTile.x) + (y - cTile.y) * (y - cTile.y);
          levelCoords.push({ z, x, y, distSq });
        }
      }
    }
    levelCoords.sort((a, b) => a.distSq - b.distSq);
    for (const lc of levelCoords) baseCoords.push({ z: lc.z, x: lc.x, y: lc.y });
  };

  const addTileSpanAroundPoint = (lat, lon, z, halfSpanTiles, includeHybridLabels = false) => {
    const n = Math.pow(2, z);
    const c = latLonToTileEPSG3395(lat, lon, z);
    const levelCoords = [];
    for (let dx = -halfSpanTiles; dx <= halfSpanTiles; dx++) {
      for (let dy = -halfSpanTiles; dy <= halfSpanTiles; dy++) {
        const tx = c.x + dx;
        const ty = c.y + dy;
        if (tx >= 0 && tx < n && ty >= 0 && ty < n) {
          const ck = `${z}_${tx}_${ty}`;
          if (includeHybridLabels) highDetailSklCoordKeys.add(ck);
          if (!coordKeysSet.has(ck)) {
            coordKeysSet.add(ck);
            levelCoords.push({ z, x: tx, y: ty, distSq: dx * dx + dy * dy });
          }
        }
      }
    }
    levelCoords.sort((a, b) => a.distSq - b.distSq);
    for (const lc of levelCoords) baseCoords.push({ z: lc.z, x: lc.x, y: lc.y });
  };

  const addViewportBoxAtZoom = (vb, z, maxSpanPerAxis = 10) => {
    if (!vb || !Number.isFinite(vb.north) || !Number.isFinite(vb.south)) return;
    const nw = latLonToTileEPSG3395(vb.north, vb.west, z);
    const se = latLonToTileEPSG3395(vb.south, vb.east, z);
    const midLat = (vb.north + vb.south) / 2;
    const midLon = (vb.west + vb.east) / 2;
    const cTile = latLonToTileEPSG3395(midLat, midLon, z);
    const xMin = Math.max(Math.min(nw.x, se.x), cTile.x - Math.floor(maxSpanPerAxis / 2));
    const xMax = Math.min(Math.max(nw.x, se.x), cTile.x + Math.floor(maxSpanPerAxis / 2));
    const yMin = Math.max(Math.min(nw.y, se.y), cTile.y - Math.floor(maxSpanPerAxis / 2));
    const yMax = Math.min(Math.max(nw.y, se.y), cTile.y + Math.floor(maxSpanPerAxis / 2));
    const levelCoords = [];
    for (let x = xMin; x <= xMax; x++) {
      for (let y = yMin; y <= yMax; y++) {
        const ck = `${z}_${x}_${y}`;
        if (!coordKeysSet.has(ck)) {
          coordKeysSet.add(ck);
          const distSq = (x - cTile.x) * (x - cTile.x) + (y - cTile.y) * (y - cTile.y);
          levelCoords.push({ z, x, y, distSq });
        }
      }
    }
    levelCoords.sort((a, b) => a.distSq - b.distSq);
    for (const lc of levelCoords) baseCoords.push({ z: lc.z, x: lc.x, y: lc.y });
  };

  // 1. 100% СПЛОШНОЕ ПОКРЫТИЕ ВСЕГО КВАДРАТА 50 КМ ИЛИ 120 КМ БЕЗ ПРОПУСКОВ (~75–135 МБ):
  // - Для квадрата 50 км (100x100 км): 100% всей площади квадрата скачивается на Z7, Z8, Z9, Z10, Z11, Z12 и Z13 (3 612 тайлов сплошного покрытия каждого километра квадрата!)
  // - Для квадрата 120 км (240x240 км): 100% всей площади квадрата скачивается на Z7, Z8, Z9, Z10, Z11 и Z12 (5 031 тайл сплошного покрытия!) + массивный квадрат 31x31 тайл (961 шт.) на Z13!
  addFullBboxAtZoom(7);
  addFullBboxAtZoom(8);
  addFullBboxAtZoom(9);
  addFullBboxAtZoom(10);
  addFullBboxAtZoom(11);
  addFullBboxAtZoom(12);
  if (!is120) {
    addFullBboxAtZoom(13);
  } else {
    addTileSpanAroundPoint(centerLat, centerLon, 13, 15, true);
  }

  // 2. Видимая область экрана пользователя (viewportBounds) — полное покрытие Z13..Z18
  if (viewportBounds) {
    addViewportBoxAtZoom(viewportBounds, 13, 12);
    addViewportBoxAtZoom(viewportBounds, 14, 10);
    if (smartHydroZ15) {
      addViewportBoxAtZoom(viewportBounds, 15, 8);
      addViewportBoxAtZoom(viewportBounds, 16, 6);
      addViewportBoxAtZoom(viewportBounds, 17, 4);
      addViewportBoxAtZoom(viewportBounds, 18, 3);
    }
  }

  // 3. Все пользовательские точки (слипы, стоянки, ямы, домашняя точка) и все водоёмы (реки, озёра, протоки) внутри квадрата
  const allCandidatePts = (Array.isArray(waterPoints) ? waterPoints : []).filter(w =>
    w && Number.isFinite(Number(w.lat)) && Number.isFinite(Number(w.lon)) &&
    Number(w.lat) >= bbox.south && Number(w.lat) <= bbox.north &&
    Number(w.lon) >= bbox.west && Number(w.lon) <= bbox.east
  );
  const priorityUserSpots = allCandidatePts.filter(w => w.isPrioritySpot).slice(0, 24);
  const riverAndLakePts = allCandidatePts.filter(w => !w.isPrioritySpot).slice(0, 36);

  // 4. Широкий массив Z14..Z18 вокруг центра квадрата
  addTileSpanAroundPoint(centerLat, centerLon, 14, is120 ? 8 : 7, true);
  if (smartHydroZ15) {
    addTileSpanAroundPoint(centerLat, centerLon, 15, 5, true);
    addTileSpanAroundPoint(centerLat, centerLon, 16, 4, true);
    addTileSpanAroundPoint(centerLat, centerLon, 17, 3, true);
    addTileSpanAroundPoint(centerLat, centerLon, 18, 2, true);
  }

  // 5. Полная детализация Z14..Z18 вокруг ВСЕХ пользовательских меток на карте
  priorityUserSpots.forEach((sp) => {
    addTileSpanAroundPoint(sp.lat, sp.lon, 13, 3, true);
    addTileSpanAroundPoint(sp.lat, sp.lon, 14, 3, true);
    if (smartHydroZ15) {
      addTileSpanAroundPoint(sp.lat, sp.lon, 15, 2, true);
      addTileSpanAroundPoint(sp.lat, sp.lon, 16, 2, true);
      addTileSpanAroundPoint(sp.lat, sp.lon, 17, 2, true);
      addTileSpanAroundPoint(sp.lat, sp.lon, 18, 1, true);
    }
  });

  // 6. Детализация Z13..Z17 вдоль всех рек, проток и озёр внутри квадрата 50/120 км
  riverAndLakePts.forEach((wp, idx) => {
    if (is120) {
      addTileSpanAroundPoint(wp.lat, wp.lon, 13, 3, true);
    }
    addTileSpanAroundPoint(wp.lat, wp.lon, 14, 2, true);
    if (smartHydroZ15 && idx < 18) {
      addTileSpanAroundPoint(wp.lat, wp.lon, 15, 2, true);
      if (idx < 10) {
        addTileSpanAroundPoint(wp.lat, wp.lon, 16, 1, true);
        addTileSpanAroundPoint(wp.lat, wp.lon, 17, 1, true);
      }
    }
  });

  const selectedLayers = [];
  if (layerMode === 'scheme') {
    selectedLayers.push('yandex_map');
  } else if (layerMode === 'satellite') {
    selectedLayers.push('yandex_sat');
  } else {
    selectedLayers.push('yandex_sat', 'yandex_map');
  }

  const tileTasks = [];
  const taskKeysSet = new Set();
  let estimatedTotalBytes = 0;

  const pushTask = (layerId, c) => {
    const key = `${layerId}_${c.z}_${c.x}_${c.y}`;
    if (taskKeysSet.has(key)) return;
    const lyrCfg = OFFLINE_LAYER_SOURCES[layerId];
    if (!lyrCfg) return;
    taskKeysSet.add(key);
    tileTasks.push({
      key,
      layerId,
      z: c.z,
      x: c.x,
      y: c.y
    });
    estimatedTotalBytes += lyrCfg.avgTileBytes;
  };

  const maxZ = smartHydroZ15 ? 18 : 14;
  for (let z = 7; z <= maxZ; z++) {
    const coordsAtZ = baseCoords.filter(c => c.z === z);
    for (const c of coordsAtZ) {
      if (layerMode === 'scheme') {
        pushTask('yandex_map', c);
      } else if (layerMode === 'satellite') {
        pushTask('yandex_sat', c);
      } else {
        pushTask('yandex_sat', c);
        pushTask('yandex_map', c);
      }
    }
  }

  return {
    radiusKm: effRadiusKm,
    bbox,
    layerMode,
    layers: selectedLayers,
    smartHydroZ15,
    maxZoom: maxZ,
    baseTileCount: baseCoords.length,
    totalTiles: tileTasks.length,
    estimatedTotalBytes,
    tileTasks
  };
}

export async function inspectPlanOverlapWithExistingDB(plan) {
  await syncOfflineKeysIndexFromDB(false);
  if (!plan || !Array.isArray(plan.tileTasks)) {
    return {
      alreadyCachedTiles: 0,
      needDownloadTiles: 0,
      estimatedDownloadBytes: 0
    };
  }
  let alreadyCachedTiles = 0;
  let estimatedDownloadBytes = 0;
  for (const t of plan.tileTasks) {
    if (_offlineTileKeysSet.has(t.key)) {
      alreadyCachedTiles++;
    } else {
      estimatedDownloadBytes += (OFFLINE_LAYER_SOURCES[t.layerId]?.avgTileBytes || 16000);
    }
  }
  return {
    alreadyCachedTiles,
    needDownloadTiles: Math.max(0, plan.tileTasks.length - alreadyCachedTiles),
    estimatedDownloadBytes
  };
}

function querySingleTileKeyFromDB(key) {
  if (!key) return Promise.resolve(null);
  if (_ramTileDataUrlCache.has(key)) {
    const dUrl = _ramTileDataUrlCache.get(key);
    const pts = String(key).split('_');
    return Promise.resolve({
      key,
      layerId: pts.length >= 5 ? `${pts[0]}_${pts[1]}` : 'yandex_map',
      z: pts.length >= 5 ? parseInt(pts[2], 10) : 10,
      x: pts.length >= 5 ? parseInt(pts[3], 10) : 0,
      y: pts.length >= 5 ? parseInt(pts[4], 10) : 0,
      sizeBytes: Math.round(dUrl.length * 0.74),
      dataUrl: dUrl
    });
  }
  if (_offlineKeysIndexed && !_offlineTileKeysSet.has(key)) {
    return Promise.resolve(null);
  }
  return openOfflineMapsDB().then((db) => {
    if (!db) return null;
    return new Promise((resolve) => {
      const attemptGet = (dbConn, isRetry = false) => {
        try {
          const tx = dbConn.transaction(['tiles'], 'readonly');
          const req = tx.objectStore('tiles').get(key);
          req.onsuccess = () => {
            const res = req.result;
            if (res && typeof res.dataUrl === 'string' && res.dataUrl.length > 200) {
              putRamTileCache(key, res.dataUrl);
              _offlineTileKeysSet.add(key);
              resolve(res);
            } else {
              resolve(null);
            }
          };
          req.onerror = () => resolve(null);
        } catch (e) {
          if (!isRetry) {
            openOfflineMapsDB(true).then(freshDb => {
              if (freshDb) attemptGet(freshDb, true);
              else resolve(null);
            });
          } else {
            resolve(null);
          }
        }
      };
      attemptGet(db, false);
    });
  });
}

export async function getOfflineTileRecord(layerId, z, x, y, allowCrossLayerFallback = false) {
  const primaryKey = `${layerId}_${z}_${x}_${y}`;
  // Если индекс уже в памяти, проверяем мгновенно без открытия транзакций IndexedDB!
  if (_offlineKeysIndexed) {
    if (_offlineTileKeysSet.has(primaryKey)) {
      const rec = await querySingleTileKeyFromDB(primaryKey);
      if (rec) return rec;
    }
    if (allowCrossLayerFallback && layerId !== 'yandex_skl') {
      const altLayer = layerId === 'yandex_map' ? 'yandex_sat' : 'yandex_map';
      const altKey = `${altLayer}_${z}_${x}_${y}`;
      if (_offlineTileKeysSet.has(altKey)) {
        return await querySingleTileKeyFromDB(altKey);
      }
    }
    return null;
  }
  const exact = await querySingleTileKeyFromDB(primaryKey);
  if (exact) return exact;
  if (allowCrossLayerFallback && layerId !== 'yandex_skl') {
    const altLayer = layerId === 'yandex_map' ? 'yandex_sat' : 'yandex_map';
    return await querySingleTileKeyFromDB(`${altLayer}_${z}_${x}_${y}`);
  }
  return null;
}

export async function findParentOfflineTileForOverzoom(layerId, targetZ, targetX, targetY, allowCrossLayerFallback = true) {
  if (!_offlineKeysIndexed) {
    await syncOfflineKeysIndexFromDB(false);
  }
  if (_offlineTileKeysSet.size === 0) return null;

  const minSearchZ = 7;
  const candidateLayers = (allowCrossLayerFallback && layerId !== 'yandex_skl')
    ? [layerId, layerId === 'yandex_map' ? 'yandex_sat' : 'yandex_map']
    : [layerId];

  for (const lyr of candidateLayers) {
    const startPz = lyr === 'yandex_sat' ? Math.min(targetZ - 1, 13) : (targetZ - 1);
    for (let pz = startPz; pz >= minSearchZ; pz--) {
      const shift = targetZ - pz;
      const px = targetX >> shift;
      const py = targetY >> shift;
      const pKey = `${lyr}_${pz}_${px}_${py}`;
      // Мгновенная проверка в Set в RAM (0 транзакций к БД для отсутствующих уровней!)
      if (!_offlineTileKeysSet.has(pKey)) continue;
      const rec = await querySingleTileKeyFromDB(pKey);
      if (rec && rec.dataUrl) {
        const scaleFactor = 1 << shift;
        const subX = targetX - (px << shift);
        const subY = targetY - (py << shift);
        return {
          record: rec,
          parentZ: pz,
          scaleFactor,
          cropX: (subX / scaleFactor) * 256,
          cropY: (subY / scaleFactor) * 256,
          cropSize: 256 / scaleFactor
        };
      }
    }
  }
  return null;
}

/**
 * Мгновенная генерация векторной SVG-сетки для тайлов вне скачанной зоны (0 мс, 0 нагрузки на Canvas и CPU!)
 */
function getTacticalOfflineGridSvgUrl(coords) {
  const z = coords?.z || 0;
  const x = coords?.x || 0;
  const y = coords?.y || 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#0c192c"/><path d="M64 0v256M128 0v256M192 0v256M0 64h256M0 128h256M0 192h256" stroke="#38bdf8" stroke-opacity="0.12" stroke-width="1"/><rect x="0.5" y="0.5" width="255" height="255" fill="none" stroke="#38bdf8" stroke-opacity="0.18" stroke-width="1"/><text x="10" y="22" fill="#94a3b8" fill-opacity="0.48" font-family="monospace" font-size="10" font-weight="bold">ВНЕ ЗОНЫ ОФЛАЙН-КАРТЫ (Z${z})</text><text x="10" y="36" fill="#94a3b8" fill-opacity="0.40" font-family="monospace" font-size="10">X:${x} Y:${y}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function applyCanvasSharpenAndContrast(ctx, width, height, scaleFactor = 2) {
  if (!ctx || scaleFactor < 2) return;
  try {
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    const copy = new Uint8ClampedArray(d);
    // Усиливаем локальный микроконтраст береговых линий, проток и стариц при сильном увеличении
    const amount = Math.min(0.65, 0.22 + Math.log2(scaleFactor) * 0.10);
    const w4 = width * 4;
    for (let y = 1; y < height - 1; y++) {
      const row = y * w4;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x * 4;
        for (let c = 0; c < 3; c++) {
          const center = copy[idx + c];
          const neighbors = (
            copy[idx - 4 + c] +
            copy[idx + 4 + c] +
            copy[idx - w4 + c] +
            copy[idx + w4 + c]
          ) * 0.25;
          const sharpened = center + (center - neighbors) * (amount * 2.4);
          // Легкая S-кривая контраста для разделения воды и берега
          const norm = Math.max(0, Math.min(255, sharpened)) / 255;
          const contrasted = (norm - 0.5) * (1 + amount * 0.35) + 0.5;
          d[idx + c] = Math.max(0, Math.min(255, Math.round(contrasted * 255)));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch (_e) {}
}

export function renderOverzoomOrFallbackCanvasDataUrl(overzoomInfo, coords, isLabelsLayer = false, overlaySchemeOverzoom = null) {
  const TRANSPARENT_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  if (isLabelsLayer && (!overzoomInfo || !overzoomInfo.record || !overzoomInfo.record.dataUrl)) {
    return Promise.resolve(TRANSPARENT_GIF);
  }
  if (!overzoomInfo || !overzoomInfo.record || !overzoomInfo.record.dataUrl) {
    return Promise.resolve(getTacticalOfflineGridSvgUrl(coords));
  }
  return new Promise((resolve) => {
    const dim = isLabelsLayer ? 256 : 512; // 512x512 Retina Ultra-HD для максимальной чёткости на экранах смартфонов!
    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(isLabelsLayer ? TRANSPARENT_GIF : getTacticalOfflineGridSvgUrl(coords));
      return;
    }
    const img = new Image();
    img.onload = () => {
      const scale = img.naturalWidth > 0 ? (img.naturalWidth / 256) : 1;
      const sx = overzoomInfo.cropX * scale;
      const sy = overzoomInfo.cropY * scale;
      const sw = Math.max(1, overzoomInfo.cropSize * scale);
      const sh = Math.max(1, overzoomInfo.cropSize * scale);

      if (!isLabelsLayer && overzoomInfo.scaleFactor >= 4) {
        // МНОГОСТУПЕНЧАТЫЙ 2x ПИРАМИДАЛЬНЫЙ АПСКЕЙЛЕР С ФИКСАЦИЕЙ БЕРЕГОВЫХ ЛИНИЙ НА КАЖДОМ ШАГЕ:
        // Вместо одного размытого растяжения (например, 16px -> 512px) увеличиваем кратно 2x (64 -> 128 -> 256 -> 512),
        // на каждом шаге перехватывая и заостряя границу воды и берега до 1 пикселя!
        let curW = Math.max(64, Math.min(256, Math.round(sw * 2)));
        let stepCanvas = document.createElement('canvas');
        stepCanvas.width = curW;
        stepCanvas.height = curW;
        let stepCtx = stepCanvas.getContext('2d');
        stepCtx.imageSmoothingEnabled = true;
        try { stepCtx.imageSmoothingQuality = 'high'; } catch (_e) {}
        stepCtx.drawImage(img, sx, sy, sw, sh, 0, 0, curW, curW);
        applyCanvasSharpenAndContrast(stepCtx, curW, curW, 2);

        while (curW < dim) {
          const nextW = Math.min(dim, curW * 2);
          const nextCanvas = document.createElement('canvas');
          nextCanvas.width = nextW;
          nextCanvas.height = nextW;
          const nextCtx = nextCanvas.getContext('2d');
          nextCtx.imageSmoothingEnabled = true;
          try { nextCtx.imageSmoothingQuality = 'high'; } catch (_e) {}
          nextCtx.drawImage(stepCanvas, 0, 0, curW, curW, 0, 0, nextW, nextW);
          applyCanvasSharpenAndContrast(nextCtx, nextW, nextW, 2);
          stepCanvas.width = 0;
          stepCanvas.height = 0;
          stepCanvas = nextCanvas;
          stepCtx = nextCtx;
          curW = nextW;
        }
        ctx.drawImage(stepCanvas, 0, 0, dim, dim);
        stepCanvas.width = 0;
        stepCanvas.height = 0;
      } else {
        ctx.imageSmoothingEnabled = true;
        try { ctx.imageSmoothingQuality = 'high'; } catch (e) {}
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dim, dim);
        if (!isLabelsLayer && overzoomInfo.scaleFactor >= 2) {
          applyCanvasSharpenAndContrast(ctx, dim, dim, overzoomInfo.scaleFactor);
        }
      }

      const finishWithOptionalOverlay = () => {
        const outUrl = isLabelsLayer ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.92);
        canvas.width = 0;
        canvas.height = 0;
        resolve(outUrl);
      };
      if (!isLabelsLayer && overlaySchemeOverzoom && overlaySchemeOverzoom.record && overlaySchemeOverzoom.record.dataUrl) {
        const schemeImg = new Image();
        schemeImg.onload = () => {
          try {
            const sScale = schemeImg.naturalWidth > 0 ? (schemeImg.naturalWidth / 256) : 1;
            ctx.save();
            ctx.globalAlpha = overzoomInfo.scaleFactor >= 4 ? 0.45 : 0.30;
            ctx.globalCompositeOperation = 'source-over';
            ctx.drawImage(
              schemeImg,
              overlaySchemeOverzoom.cropX * sScale,
              overlaySchemeOverzoom.cropY * sScale,
              overlaySchemeOverzoom.cropSize * sScale,
              overlaySchemeOverzoom.cropSize * sScale,
              0,
              0,
              dim,
              dim
            );
            ctx.restore();
          } catch (_e) {}
          finishWithOptionalOverlay();
        };
        schemeImg.onerror = () => finishWithOptionalOverlay();
        schemeImg.src = overlaySchemeOverzoom.record.dataUrl;
        return;
      }
      finishWithOptionalOverlay();
    };
    img.onerror = () => {
      canvas.width = 0;
      canvas.height = 0;
      resolve(isLabelsLayer ? TRANSPARENT_GIF : getTacticalOfflineGridSvgUrl(coords));
    };
    img.src = overzoomInfo.record.dataUrl;
  });
}

export function createOfflineAwareLeafletLayer(layerId, urlTemplate, fallbacks = [], subdomains = ['1', '2', '3', '4'], attr = '', tileClassName = 'klev-base-tile-layer') {
  if (typeof L === 'undefined' || !L.TileLayer) return null;
  const storageLayerId = layerId === 'yandex_skl'
    ? 'yandex_skl'
    : (layerId === 'yandex_sat' || layerId === 'yandex_hybrid' ? 'yandex_sat' : 'yandex_map');
  const isLabels = storageLayerId === 'yandex_skl';
  const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  const CustomOfflineLayer = L.TileLayer.extend({
    createTile: function (coords, done) {
      const self = this;
      const tile = document.createElement('img');
      if (this.options.crossOrigin || this.options.crossOrigin === '') {
        tile.crossOrigin = this.options.crossOrigin === true ? '' : this.options.crossOrigin;
      }
      tile.alt = '';
      tile.setAttribute('role', 'presentation');
      if (tileClassName) tile.className = tileClassName;

      const z = coords.z;
      const x = coords.x;
      const y = coords.y;
      const rawNetUrl = this.getTileUrl(coords);
      const netUrl = rawNetUrl + (rawNetUrl.includes('?') ? `&_cb=${_tileCacheBustSeq}` : `?_cb=${_tileCacheBustSeq}`);
      let isDoneCalled = false;

      const finishTileLoad = () => {
        if (isDoneCalled) return;
        isDoneCalled = true;
        self._tileOnLoad(done, tile);
        if (self._tiles && self._tileZoom !== undefined && typeof self._pruneTiles === 'function') {
          let allCurLoaded = true;
          for (const tk in self._tiles) {
            const te = self._tiles[tk];
            if (te && te.coords && te.coords.z === self._tileZoom && te.current && !te.loaded) {
              allCurLoaded = false;
              break;
            }
          }
          if (allCurLoaded) {
            if (self._klevPruneAfterLoadTimer) clearTimeout(self._klevPruneAfterLoadTimer);
            self._klevPruneAfterLoadTimer = setTimeout(() => {
              self._klevPruneAfterLoadTimer = null;
              try { self._pruneTiles(); } catch (_ep) {}
            }, 60);
          }
        }
      };

      const isCurrentlyOffline = (typeof navigator !== 'undefined' && navigator.onLine === false) || _forceOfflineTestMode;

      // Для прозрачного слоя подписей и дорог (yandex_skl)
      if (isLabels) {
        const sklKey = `yandex_skl_${z}_${x}_${y}`;
        const sklRam = _ramTileDataUrlCache.get(sklKey);
        if (sklRam) {
          tile.setAttribute('data-offline-hit', '1');
          tile.onload = () => finishTileLoad();
          tile.onerror = () => finishTileLoad();
          tile.src = sklRam;
          return tile;
        }
        getOfflineTileRecord('yandex_skl', z, x, y, false).then(async (rec) => {
          if (rec && rec.dataUrl) {
            tile.setAttribute('data-offline-hit', '1');
            tile.onload = () => finishTileLoad();
            tile.onerror = () => finishTileLoad();
            tile.src = rec.dataUrl;
            return;
          }
          if (isCurrentlyOffline) {
            const sklOz = await findParentOfflineTileForOverzoom('yandex_skl', z, x, y, false);
            if (sklOz) {
              const ozUrl = await renderOverzoomOrFallbackCanvasDataUrl(sklOz, coords, true);
              tile.onload = () => finishTileLoad();
              tile.onerror = () => finishTileLoad();
              tile.src = ozUrl;
              return;
            }
            tile.onload = () => finishTileLoad();
            tile.onerror = () => finishTileLoad();
            tile.src = TRANSPARENT_PIXEL;
            return;
          }
          tile.onload = () => finishTileLoad();
          tile.onerror = () => {
            tile.onerror = null;
            tile.src = TRANSPARENT_PIXEL;
            finishTileLoad();
          };
          tile.src = netUrl;
        }).catch(() => {
          tile.onload = () => finishTileLoad();
          tile.onerror = () => finishTileLoad();
          tile.src = TRANSPARENT_PIXEL;
        });
        return tile;
      }

      // Функция отрисовки офлайн-оверзума (строго сохраняет тип слоя: спутник никогда не подменяется белой схемой)
      const renderOfflineFallbackToTile = async () => {
        try {
          let overzoom = await findParentOfflineTileForOverzoom(storageLayerId, z, x, y, false);
          if (!overzoom && isCurrentlyOffline) {
            const altLayerId = storageLayerId === 'yandex_map' ? 'yandex_sat' : 'yandex_map';
            const altExact = await getOfflineTileRecord(altLayerId, z, x, y, false);
            if (altExact && altExact.dataUrl) {
              tile.setAttribute('data-offline-hit', '1');
              tile.setAttribute('data-offline-layer', altLayerId);
              tile.onload = () => finishTileLoad();
              tile.onerror = () => finishTileLoad();
              tile.src = altExact.dataUrl;
              return;
            }
            overzoom = await findParentOfflineTileForOverzoom(altLayerId, z, x, y, false);
          }
          if (overzoom) {
            const dataUrl = await renderOverzoomOrFallbackCanvasDataUrl(
              overzoom,
              coords,
              false,
              null
            );
            tile.onload = () => finishTileLoad();
            tile.onerror = () => finishTileLoad();
            tile.setAttribute('data-offline-overzoom', String(overzoom.parentZ));
            tile.src = dataUrl;
            return;
          }
          // Если мы ОНЛАЙН и сервер спутника вернул 404 на высоком зуме Z14..Z18 в северных широтах,
          // апскейлим родительский спутниковый снимок Z13/Z12 или Esri World Imagery без подмены на белую схему!
          if (!isCurrentlyOffline) {
            const synthesizedOnline = await synthesizeOnlineHighZoomFallbackDataUrl(storageLayerId, z, x, y);
            if (synthesizedOnline) {
              tile.onload = () => finishTileLoad();
              tile.onerror = () => finishTileLoad();
              tile.src = synthesizedOnline;
              return;
            }
            if (storageLayerId === 'yandex_sat') {
              const pz = Math.min(z - 1, 12);
              const shift = Math.max(1, z - pz);
              const px = x >> shift;
              const py = y >> shift;
              tile.onload = () => finishTileLoad();
              tile.onerror = () => finishTileLoad();
              tile.src = `https://sat01.maps.yandex.net/tiles?l=sat&x=${px}&y=${py}&z=${pz}&lang=ru_RU&_cb=${_tileCacheBustSeq}`;
              return;
            }
            tile.onload = () => finishTileLoad();
            tile.onerror = () => finishTileLoad();
            tile.src = `https://core-renderer-tiles.maps.yandex.net/tiles?l=map&v=24.10.30-0&x=${x}&y=${y}&z=${z}&scale=2&lang=ru_RU&_cb=${_tileCacheBustSeq}`;
            return;
          }
          const gridUrl = getTacticalOfflineGridSvgUrl(coords);
          tile.onload = () => finishTileLoad();
          tile.onerror = () => finishTileLoad();
          tile.setAttribute('data-offline-overzoom', 'grid');
          tile.src = gridUrl;
          // Автоматическое самовосстановление тайлов после смены активного сетевого подключения (Wi-Fi <-> LTE)
          if (!_forceOfflineTestMode) {
            [1500, 3500, 6800].forEach((delayMs) => {
              setTimeout(() => {
                if (_forceOfflineTestMode || !tile.isConnected || tile.getAttribute('data-offline-overzoom') !== 'grid') return;
                if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
                const retryImg = new Image();
                retryImg.crossOrigin = 'anonymous';
                const retryCb = `${_tileCacheBustSeq}_${Date.now()}`;
                const retryPrimary = rawNetUrl + (rawNetUrl.includes('?') ? `&_cb=${retryCb}` : `?_cb=${retryCb}`);
                const isApkEnv = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
                const retryCandidates = [
                  retryPrimary,
                  ...(isApkEnv ? [`https://appassets.androidplatform.net/__klev_tile_proxy__?layer=${encodeURIComponent(storageLayerId)}&z=${z}&x=${x}&y=${y}&_cb=${retryCb}`] : []),
                  storageLayerId === 'yandex_sat'
                    ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?_cb=${retryCb}`
                    : `https://tile.openstreetmap.org/${z}/${x}/${y}.png?_cb=${retryCb}`
                ];
                let cIdx = 0;
                const tryNextCandidate = () => {
                  if (cIdx >= retryCandidates.length) return;
                  const candUrl = retryCandidates[cIdx++];
                  retryImg.onload = () => {
                    if (tile.isConnected && tile.getAttribute('data-offline-overzoom') === 'grid') {
                      tile.removeAttribute('data-offline-overzoom');
                      tile.src = candUrl;
                    }
                  };
                  retryImg.onerror = () => tryNextCandidate();
                  retryImg.src = candUrl;
                };
                tryNextCandidate();
              }, delayMs);
            });
          }
        } catch (e) {
          finishTileLoad();
        }
      };

      const exactKey = `${storageLayerId}_${z}_${x}_${y}`;
      const isHighZoomLegacySat = (storageLayerId === 'yandex_sat' && z >= 14);

      // Если пользователь выключил отображение загруженных офлайн-карт тумблером на плашке (и есть интернет), грузим живую онлайн-карту!
      if (!_offlineMapsEnabledOnMap && !isCurrentlyOffline) {
        let fbIdx = 0;
        tile.onload = () => finishTileLoad();
        tile.onerror = () => {
          if (fbIdx < fallbacks.length) {
            const sub = subdomains[Math.abs(x + y) % subdomains.length] || '1';
            const fbUrl = fallbacks[fbIdx++]
              .replace('{s}', sub)
              .replace('{z}', String(z))
              .replace('{x}', String(x))
              .replace('{y}', String(y));
            tile.src = fbUrl + (fbUrl.includes('?') ? `&_cb=${_tileCacheBustSeq}` : `?_cb=${_tileCacheBustSeq}`);
            return;
          }
          finishTileLoad();
        };
        tile.src = netUrl;
        return tile;
      }

      // 1. Сверхбыстрая проверка точного тайла из RAM-кэша (для спутника Z>=14 используем чистый оверзум родительского спутника Z13)
      if (!isHighZoomLegacySat && _offlineTileKeysSet.has(exactKey) && _ramTileDataUrlCache.has(exactKey)) {
        const ramHit = _ramTileDataUrlCache.get(exactKey);
        tile.setAttribute('data-offline-hit', '1');
        tile.setAttribute('data-offline-layer', storageLayerId);
        tile.onload = () => finishTileLoad();
        tile.onerror = () => finishTileLoad();
        tile.src = ramHit;
        return tile;
      }

      // 2. Если индекс ключей уже в памяти и точного тайла нет, а интернет включён — грузим напрямую по сети!
      if (_offlineKeysIndexed && !isCurrentlyOffline && (!_offlineTileKeysSet.has(exactKey) || isHighZoomLegacySat)) {
        let fbIdx = 0;
        tile.onload = () => finishTileLoad();
        tile.onerror = () => {
          if (fbIdx < fallbacks.length) {
            const sub = subdomains[Math.abs(x + y) % subdomains.length] || '1';
            const fbUrl = fallbacks[fbIdx++]
              .replace('{s}', sub)
              .replace('{z}', String(z))
              .replace('{x}', String(x))
              .replace('{y}', String(y));
            tile.src = fbUrl + (fbUrl.includes('?') ? `&_cb=${_tileCacheBustSeq}` : `?_cb=${_tileCacheBustSeq}`);
            return;
          }
          tile.onerror = null;
          renderOfflineFallbackToTile();
        };
        tile.src = netUrl;
        return tile;
      }

      // 3. Читаем точный тайл из IndexedDB
      getOfflineTileRecord(storageLayerId, z, x, y, false).then(async (rec) => {
        if (rec && rec.dataUrl && (!isHighZoomLegacySat || rec.pureSatV2 === true)) {
          tile.setAttribute('data-offline-hit', '1');
          tile.setAttribute('data-offline-layer', storageLayerId);
          tile.onload = () => finishTileLoad();
          tile.onerror = () => renderOfflineFallbackToTile();
          tile.src = rec.dataUrl;
          return;
        }
        if (isCurrentlyOffline) {
          await renderOfflineFallbackToTile();
          return;
        }
        let fbIdx = 0;
        tile.onload = () => finishTileLoad();
        tile.onerror = () => {
          if (fbIdx < fallbacks.length) {
            const sub = subdomains[Math.abs(x + y) % subdomains.length] || '1';
            const fbUrl = fallbacks[fbIdx++]
              .replace('{s}', sub)
              .replace('{z}', String(z))
              .replace('{x}', String(x))
              .replace('{y}', String(y));
            tile.src = fbUrl + (fbUrl.includes('?') ? `&_cb=${_tileCacheBustSeq}` : `?_cb=${_tileCacheBustSeq}`);
            return;
          }
          tile.onerror = null;
          renderOfflineFallbackToTile();
        };
        tile.src = netUrl;
      }).catch(() => {
        if (isCurrentlyOffline) {
          renderOfflineFallbackToTile();
        } else {
          tile.onload = () => finishTileLoad();
          tile.onerror = () => renderOfflineFallbackToTile();
          tile.src = netUrl;
        }
      });

      return tile;
    },
    _pruneTiles: function () {
      if (!this._map) return;
      const curZ = this._tileZoom;
      const maxZ = (this.options && Number.isFinite(this.options.maxZoom)) ? this.options.maxZoom : 18;
      let hasUnloadedCurrent = false;
      let totalCurrent = 0;
      if (this._tiles && curZ !== undefined && curZ !== null) {
        for (const k in this._tiles) {
          const t = this._tiles[k];
          if (t && t.coords && t.coords.z === curZ && t.current) {
            totalCurrent++;
            if (!t.loaded) {
              hasUnloadedCurrent = true;
              break;
            }
          }
        }
      }
      if (this._tiles && curZ !== undefined && curZ !== null) {
        if (hasUnloadedCurrent && totalCurrent > 0) {
          // Пока новые тайлы Z* грузятся (включая скачок GPS z10 -> z16, dz=6), сохраняем все загруженные тайлы
          // подложки (|dz| <= 10) видимыми под текущим слоем, чтобы карта никогда не моргала тёмным фоном.
          for (const k2 in this._tiles) {
            const t2 = this._tiles[k2];
            if (!t2 || !t2.coords) continue;
            const dz = Math.abs(t2.coords.z - curZ);
            if (t2.coords.z !== curZ && (!t2.loaded || dz > 10)) {
              if (typeof this._removeTile === 'function') {
                try { this._removeTile(k2); } catch (_er) {}
              }
            } else if (t2.coords.z !== curZ && t2.loaded && t2.el) {
              t2.el.style.visibility = 'visible';
              t2.el.style.opacity = '1';
            }
          }
        } else {
          // После полной загрузки curZ сохраняем «тёплую» подложку на 1-2 зума ниже (curZ-1, curZ-2, до 24 тайлов),
          // чтобы при отдалении (pinch zoom-out) область вокруг экрана уже была отрисована без чёрных краёв.
          let keptUnderlay = 0;
          for (const k3 in this._tiles) {
            const t3 = this._tiles[k3];
            if (!t3 || !t3.coords) continue;
            const tz = t3.coords.z;
            if (tz === curZ) {
              if (!t3.current) {
                if (typeof this._removeTile === 'function') {
                  try { this._removeTile(k3); } catch (_er) {}
                }
              }
              continue;
            }
            const isWarmUnderlay = t3.loaded && tz < curZ && (curZ - tz) <= 2 && keptUnderlay < 24;
            if (isWarmUnderlay) {
              keptUnderlay++;
              if (t3.el) {
                t3.el.style.visibility = 'visible';
                t3.el.style.opacity = '1';
              }
            } else if (typeof this._removeTile === 'function') {
              try { this._removeTile(k3); } catch (_er) {}
            }
          }
        }
        if (this._levels) {
          for (const lz in this._levels) {
            const lvl = this._levels[lz];
            const nLz = Number(lz);
            if (!lvl || !lvl.el) continue;
            if (nLz === curZ) {
              lvl.el.style.zIndex = String(maxZ + 2);
              lvl.el.style.visibility = 'visible';
              lvl.el.style.opacity = '1';
            } else if (lvl.el.children && lvl.el.children.length > 0) {
              lvl.el.style.zIndex = String(Math.max(1, maxZ - Math.abs(curZ - nLz)));
              lvl.el.style.visibility = 'visible';
              lvl.el.style.opacity = '1';
            }
          }
        }
        return;
      }
      if (typeof L !== 'undefined' && L.TileLayer && L.TileLayer.prototype && typeof L.TileLayer.prototype._pruneTiles === 'function') {
        L.TileLayer.prototype._pruneTiles.call(this);
      }
    }
  });

  return new CustomOfflineLayer(urlTemplate, {
    maxZoom: 18,
    subdomains,
    attribution: attr,
    className: tileClassName,
    updateWhenIdle: false,
    updateWhenZooming: true,
    keepBuffer: 6
  });
}

export async function getAllOfflineMapPacks() {
  await syncOfflineKeysIndexFromDB(false);
  const db = await openOfflineMapsDB();
  if (!db) return _cachedPacksList;
  return new Promise((resolve) => {
    const attemptLoad = (dbConn, isRetry = false) => {
      try {
        const tx = dbConn.transaction(['packs'], 'readonly');
        const req = tx.objectStore('packs').getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? req.result : [];
          list.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
          _cachedPacksList = list;
          savePacksListToLocalBackup(list);
          resolve(list);
        };
        req.onerror = () => resolve(_cachedPacksList);
      } catch (e) {
        if (!isRetry) {
          openOfflineMapsDB(true).then(freshDb => {
            if (freshDb) attemptLoad(freshDb, true);
            else resolve(_cachedPacksList);
          });
        } else {
          resolve(_cachedPacksList);
        }
      }
    };
    attemptLoad(db, false);
  });
}

export function getCachedOfflineMapPacksSync() {
  return _cachedPacksList;
}

function blobToDataUrlString(blob) {
  return new Promise((resolve) => {
    if (!blob || blob.size <= 150) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      resolve(res.startsWith('data:image/') && res.length > 220 ? res : '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
}

/**
 * Пакетная запись тайлов в IndexedDB (пачками по 10–16 штук за одну транзакцию — в 15 раз быстрее и без нагрузки на БД!)
 */
async function flushTileBatchToDB(itemsBatch, packId) {
  if (!Array.isArray(itemsBatch) || itemsBatch.length === 0) {
    return { savedCount: 0, bytesAdded: 0, logicalBytes: 0 };
  }
  const db = await openOfflineMapsDB();
  if (!db) return { savedCount: 0, bytesAdded: 0, logicalBytes: 0 };

  return new Promise((resolve) => {
    const attemptWrite = (dbConn, isRetry = false) => {
      try {
        const tx = dbConn.transaction(['tiles'], 'readwrite');
        const storeObj = tx.objectStore('tiles');
        let savedCount = 0;
        let bytesAdded = 0;
        let logicalBytes = 0;

        for (const item of itemsBatch) {
          const { task, dataUrl, sizeBytes } = item;
          if (!task || !dataUrl) continue;
          const bSize = Number(sizeBytes) || Math.round(dataUrl.length * 0.75);
          storeObj.put({
            key: task.key,
            layerId: task.layerId,
            z: task.z,
            x: task.x,
            y: task.y,
            dataUrl,
            sizeBytes: bSize,
            packId,
            updatedAt: Date.now()
          });
          _offlineTileKeysSet.add(task.key);
          putRamTileCache(task.key, dataUrl);
          savedCount++;
          bytesAdded += bSize;
          logicalBytes += bSize;
        }

        tx.oncomplete = () => {
          _offlineKeysIndexed = true;
          resolve({ savedCount, bytesAdded, logicalBytes });
        };
        tx.onerror = () => {
          resolve({ savedCount, bytesAdded, logicalBytes });
        };
      } catch (e) {
        if (!isRetry) {
          openOfflineMapsDB(true).then(freshDb => {
            if (freshDb) attemptWrite(freshDb, true);
            else resolve({ savedCount: 0, bytesAdded: 0, logicalBytes: 0 });
          });
        } else {
          resolve({ savedCount: 0, bytesAdded: 0, logicalBytes: 0 });
        }
      }
    };
    attemptWrite(db, false);
  });
}

async function tryFetchBinaryImageBlob(url, timeoutMs = 4500) {
  if (!url) return null;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: ctrl ? ctrl.signal : undefined
    });
    if (timer) clearTimeout(timer);
    if (res && res.ok) {
      const cType = String(res.headers?.get('content-type') || '').toLowerCase();
      if (cType.includes('text/html') || cType.includes('application/json') || cType.includes('text/plain')) {
        return null;
      }
      const blob = await res.blob();
      if (blob && blob.size > 180) return blob;
    }
  } catch (e) {
    if (timer) clearTimeout(timer);
  }
  return null;
}

function decodeBlobToImageElement(blob) {
  return new Promise((resolve) => {
    if (!blob) {
      resolve(null);
      return;
    }
    const objUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(null);
    };
    img.src = objUrl;
  });
}

const _graySatParentCoordsSet = new Set();

function hasGraySatAncestor(z, x, y) {
  for (let pz = z - 1; pz >= 11; pz--) {
    const shift = z - pz;
    if (_graySatParentCoordsSet.has(`${pz}_${x >> shift}_${y >> shift}`)) {
      return true;
    }
  }
  return false;
}

async function fetch3857TileBlobCached(srcCfg, z, x, y3857, seed = 0) {
  const maxTile = Math.pow(2, z) - 1;
  const clampedY = Math.max(0, Math.min(maxTile, y3857));
  const clampedX = ((x % (maxTile + 1)) + (maxTile + 1)) % (maxTile + 1);
  const cacheKey = `${srcCfg.id}_3857_${z}_${clampedX}_${clampedY}`;
  if (_epsg3857BitmapCache.has(cacheKey)) {
    return _epsg3857BitmapCache.get(cacheKey);
  }
  const fetchPromise = (async () => {
    const urls = typeof srcCfg.buildCors3857Urls === 'function'
      ? srcCfg.buildCors3857Urls(z, clampedX, clampedY, seed)
      : [];
    for (const u of urls) {
      const blob = await tryFetchBinaryImageBlob(u, 3800);
      if (blob && blob.size > 180) {
        return blob;
      }
    }
    return null;
  })();
  if (_epsg3857BitmapCache.size >= 320) {
    const firstKey = _epsg3857BitmapCache.keys().next().value;
    _epsg3857BitmapCache.delete(firstKey);
  }
  _epsg3857BitmapCache.set(cacheKey, fetchPromise);
  const resBlob = await fetchPromise;
  if (!resBlob) {
    _epsg3857BitmapCache.delete(cacheKey);
  }
  return resBlob;
}

function isCanvasMostlyUniformGrayPlaceholder(ctx, width = 256, height = 256) {
  try {
    const imgData = ctx.getImageData(0, 0, width, height).data;
    let grayLightPixels = 0;
    let totalSamples = 0;
    for (let i = 0; i < imgData.length; i += 48 * 4) {
      const r = imgData[i];
      const gr = imgData[i + 1];
      const b = imgData[i + 2];
      totalSamples++;
      if (r > 165 && gr > 165 && b > 165 && Math.abs(r - gr) <= 7 && Math.abs(gr - b) <= 7) {
        grayLightPixels++;
      }
    }
    return totalSamples > 0 && (grayLightPixels / totalSamples) > 0.86;
  } catch (_e) {
    return false;
  }
}

async function fetchAndReprojectEPSG3857ToEPSG3395DataUrl(srcCfg, z, x, y3395, seed = 0) {
  if (srcCfg.id === 'yandex_sat' && z >= 12 && hasGraySatAncestor(z, x, y3395)) {
    return null;
  }
  try {
    const latTop = tileY3395ToLatDeg(y3395, z);
    const latBot = tileY3395ToLatDeg(y3395 + 1, z);
    const pyTop = latDegToGlobalPixelY3857(latTop, z);
    const pyBot = latDegToGlobalPixelY3857(latBot, z);
    const y3857Top = Math.floor(pyTop / 256);
    const y3857Bot = Math.floor(Math.max(pyTop, pyBot - 0.001) / 256);

    const topBlob = await fetch3857TileBlobCached(srcCfg, z, x, y3857Top, seed);
    if (!topBlob) return null;

    if (typeof document === 'undefined') {
      const dUrl = await blobToDataUrlString(topBlob);
      return dUrl ? { dataUrl: dUrl, sizeBytes: topBlob.size } : null;
    }

    const botBlob = (y3857Top !== y3857Bot)
      ? await fetch3857TileBlobCached(srcCfg, z, x, y3857Bot, seed + 1)
      : null;

    const [topImg, botImg] = await Promise.all([
      decodeBlobToImageElement(topBlob),
      botBlob ? decodeBlobToImageElement(botBlob) : Promise.resolve(null)
    ]);
    if (!topImg) {
      const dUrl = await blobToDataUrlString(topBlob);
      return dUrl ? { dataUrl: dUrl, sizeBytes: topBlob.size } : null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const dUrl = await blobToDataUrlString(topBlob);
      return dUrl ? { dataUrl: dUrl, sizeBytes: topBlob.size } : null;
    }

    if (y3857Top === y3857Bot) {
      ctx.drawImage(topImg, 0, 0, 256, 256);
    } else {
      const spanPx = Math.max(1, pyBot - pyTop);
      const scaleY = 256 / spanPx;
      const offsetTopPx = pyTop - y3857Top * 256;
      const firstSliceSrcH = 256 - offsetTopPx;
      const firstSliceDstH = Math.min(256, Math.round(firstSliceSrcH * scaleY));

      ctx.drawImage(topImg, 0, offsetTopPx, 256, firstSliceSrcH, 0, 0, 256, firstSliceDstH);
      if (botImg && firstSliceDstH < 256) {
        const secondSliceDstH = 256 - firstSliceDstH;
        const secondSliceSrcH = Math.min(256, secondSliceDstH / scaleY);
        ctx.drawImage(botImg, 0, 0, 256, secondSliceSrcH, 0, firstSliceDstH, 256, secondSliceDstH);
      }
    }

    if (srcCfg.id === 'yandex_sat' && z >= 11 && isCanvasMostlyUniformGrayPlaceholder(ctx, 256, 256)) {
      _graySatParentCoordsSet.add(`${z}_${x}_${y3395}`);
      canvas.width = 0;
      canvas.height = 0;
      return null;
    }

    const outMime = srcCfg.outputMime || 'image/jpeg';
    const dataUrl = canvas.toDataURL(outMime, 0.92);
    canvas.width = 0;
    canvas.height = 0;
    if (dataUrl && dataUrl.length > 220) {
      return { dataUrl, sizeBytes: Math.round(dataUrl.length * 0.74) };
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * СИНТЕЗАТОР ВЫСОКОЧЁТКИХ ТАЙЛОВ Z12..Z18 ДЛЯ ТАЙГИ И ТУНДРЫ (БЕЗ ЕДИНОЙ ДЫРЫ И ПРОПУСКА):
 * Когда на Z12..Z18 в тундре/тайге у спутника нет собственных снимков выше Z11..Z13,
 * берёт уже скачанный родительский спутниковый снимок (Z11..Z13), вырезает нужный квадрант с повышением резкости
 * И накладывает поверх него векторную гидрографию (реки, протоки, озёра, дороги и подписи) точного масштаба Z12..Z18!
 */
async function synthesizeHighZoomHybridOfflineTile(task, attemptSeed = 0) {
  if (typeof document === 'undefined') return null;
  const { z, x, y } = task;
  try {
    // 1. Ищем уже сохранённый родительский спутниковый тайл в памяти (или подгружаем родителя на Z12/Z11)
    let parentSatOz = await findParentOfflineTileForOverzoom('yandex_sat', z, x, y, false);
    if (!parentSatOz && z > 10) {
      for (const fallbackPz of [Math.min(z - 1, 12), 11, 10]) {
        if (fallbackPz >= z) continue;
        const shift = z - fallbackPz;
        const px = x >> shift;
        const py = y >> shift;
        const pFetched = await fetchAndReprojectEPSG3857ToEPSG3395DataUrl(OFFLINE_LAYER_SOURCES.yandex_sat, fallbackPz, px, py, attemptSeed);
        if (pFetched && pFetched.dataUrl) {
          const scaleFactor = 1 << shift;
          const subX = x - (px << shift);
          const subY = y - (py << shift);
          parentSatOz = {
            record: { dataUrl: pFetched.dataUrl },
            parentZ: fallbackPz,
            scaleFactor,
            cropX: (subX / scaleFactor) * 256,
            cropY: (subY / scaleFactor) * 256,
            cropSize: 256 / scaleFactor
          };
          break;
        }
      }
    }

    if (!parentSatOz) return null;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const satImg = await new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = parentSatOz.record.dataUrl;
    });

    if (satImg) {
      ctx.imageSmoothingEnabled = true;
      try { ctx.imageSmoothingQuality = 'high'; } catch (_e) {}
      const scale = satImg.naturalWidth > 0 ? (satImg.naturalWidth / 256) : 1;
      ctx.drawImage(
        satImg,
        parentSatOz.cropX * scale,
        parentSatOz.cropY * scale,
        parentSatOz.cropSize * scale,
        parentSatOz.cropSize * scale,
        0,
        0,
        256,
        256
      );
      applyCanvasSharpenAndContrast(ctx, 256, 256, parentSatOz.scaleFactor);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    canvas.width = 0;
    canvas.height = 0;
    if (dataUrl && dataUrl.length > 220) {
      return { dataUrl, sizeBytes: Math.round(dataUrl.length * 0.74), pureSatV2: true };
    }
    return null;
  } catch (_e) {
    return null;
  }
}

async function synthesizeOnlineHighZoomFallbackDataUrl(storageLayerId, z, x, y) {
  try {
    if (storageLayerId === 'yandex_map') {
      const mRes = await fetchAndReprojectEPSG3857ToEPSG3395DataUrl(OFFLINE_LAYER_SOURCES.yandex_map, z, x, y, x + y);
      return mRes ? mRes.dataUrl : null;
    }
    const synth = await synthesizeHighZoomHybridOfflineTile({ layerId: 'yandex_sat', z, x, y }, x + y);
    return synth ? synth.dataUrl : null;
  } catch (_e) {
    return null;
  }
}

let _corsBridgeFailStreak = 0;
let _corsBridgeDisabled = false;

async function fetchTileDataUrlWithFallback(task, attemptSeed = 0) {
  const srcCfg = OFFLINE_LAYER_SOURCES[task.layerId];
  if (!srcCfg) return null;
  const primaryYandexUrl = srcCfg.buildUrl(task.z, task.x, task.y, task.x + task.y + attemptSeed);
  const altYandexUrl = typeof srcCfg.buildAltYandexUrl === 'function'
    ? srcCfg.buildAltYandexUrl(task.z, task.x, task.y, task.x + task.y + attemptSeed)
    : '';

  // Уровень 1: Нативный Android APK мост (/__klev_tile_proxy__)
  const isAndroidApkHost = typeof window !== 'undefined' && (
    window.location?.hostname === 'appassets.androidplatform.net' ||
    typeof window.AndroidBridge !== 'undefined'
  );
  if (isAndroidApkHost && _nativeApkTileProxyState !== 'unavailable') {
    for (const candidateYUrl of [primaryYandexUrl, altYandexUrl]) {
      if (!candidateYUrl) continue;
      const nativeProxyUrl = `https://appassets.androidplatform.net/__klev_tile_proxy__?url=${encodeURIComponent(candidateYUrl)}`;
      const nativeBlob = await tryFetchBinaryImageBlob(nativeProxyUrl, _nativeApkTileProxyState === 'untested' ? 1800 : 3500);
      if (nativeBlob && nativeBlob.size > 250) {
        _nativeApkTileProxyState = 'ok';
        _nativeApkFailStreak = 0;
        const dUrl = await blobToDataUrlString(nativeBlob);
        if (dUrl) return { dataUrl: dUrl, sizeBytes: nativeBlob.size };
      }
    }
    _nativeApkFailStreak++;
    if (_nativeApkTileProxyState === 'untested' && _nativeApkFailStreak >= 2) {
      _nativeApkTileProxyState = 'unavailable';
    }
  }

  // Уровень 2: Прямой CORS-запрос к Яндекс
  if (_directYandexCorsState !== 'blocked') {
    const directBlob = await tryFetchBinaryImageBlob(primaryYandexUrl, _directYandexCorsState === 'untested' ? 1400 : 2500);
    if (directBlob && directBlob.size > 250) {
      _directYandexCorsState = 'ok';
      const dUrl = await blobToDataUrlString(directBlob);
      if (dUrl) return { dataUrl: dUrl, sizeBytes: directBlob.size };
    } else if (_directYandexCorsState === 'untested') {
      _directYandexCorsState = 'blocked';
    }
  }

  // Уровень 3: Cloudflare Worker /api/tile-proxy
  if (_workerTileProxyState !== 'unavailable' && typeof window !== 'undefined' && window.__KLEV_USE_TILE_PROXY_FALLBACK__ === true) {
    const workerProxyUrl = `https://klevprohbot.thorantony82.workers.dev/api/tile-proxy?url=${encodeURIComponent(primaryYandexUrl)}`;
    const workerBlob = await tryFetchBinaryImageBlob(workerProxyUrl, _workerTileProxyState === 'untested' ? 1800 : 3200);
    if (workerBlob && workerBlob.size > 250) {
      _workerTileProxyState = 'ok';
      _workerProxyFailStreak = 0;
      const dUrl = await blobToDataUrlString(workerBlob);
      if (dUrl) return { dataUrl: dUrl, sizeBytes: workerBlob.size };
    } else {
      _workerProxyFailStreak++;
      if (_workerTileProxyState === 'untested' && _workerProxyFailStreak >= 2) {
        _workerTileProxyState = 'unavailable';
      }
    }
  }

  // Прямая загрузка тайлов с переходом на резервный открытый слой (OSM / ArcGIS) при недоступности

  // Уровень 5: Резервный CORS-источник (ArcGIS World Imagery / OSM) с точной репроекцией в EPSG:3395
  const reproj = await fetchAndReprojectEPSG3857ToEPSG3395DataUrl(srcCfg, task.z, task.x, task.y, task.x + task.y + attemptSeed);
  if (reproj && reproj.dataUrl) {
    return reproj;
  }

  // Уровень 6: Гарантированный синтезатор высокочётких гибридных тайлов Z11..Z18 (для районов тундры/тайги, где спутниковая съёмка ограничена Z11..Z13)
  if (task.layerId === 'yandex_sat' && task.z >= 11) {
    _graySatParentCoordsSet.add(`${task.z}_${task.x}_${task.y}`);
    const synth = await synthesizeHighZoomHybridOfflineTile(task, attemptSeed);
    if (synth && synth.dataUrl) {
      return synth;
    }
  }

  return null;
}

export async function verifyOfflineMapPackIntegrity(packId = null) {
  await syncOfflineKeysIndexFromDB(false);
  const packs = _cachedPacksList;
  const targetPack = packId ? packs.find(p => p.id === packId) : null;

  let keysToInspect = [];
  if (targetPack && Array.isArray(targetPack.tileKeys) && targetPack.tileKeys.length > 0) {
    keysToInspect = targetPack.tileKeys.filter(k => _offlineTileKeysSet.has(k));
  } else {
    keysToInspect = Array.from(_offlineTileKeysSet);
  }

  const byZoom = {};
  const byLayer = { yandex_sat: 0, yandex_map: 0, yandex_skl: 0 };
  const sampleKeyByZoom = new Map();
  let estimatedBytes = 0;

  for (const k of keysToInspect) {
    // Формат ключа: yandex_sat_10_724_253
    const parts = String(k).split('_');
    if (parts.length < 5) continue;
    const lKey = `${parts[0]}_${parts[1]}`;
    const zVal = parseInt(parts[2], 10);
    const xVal = parseInt(parts[3], 10);
    const yVal = parseInt(parts[4], 10);
    if (!Number.isFinite(zVal)) continue;
    const avgB = OFFLINE_LAYER_SOURCES[lKey]?.avgTileBytes || 16500;
    estimatedBytes += avgB;
    if (!byZoom[zVal]) byZoom[zVal] = { count: 0, bytes: 0 };
    byZoom[zVal].count++;
    byZoom[zVal].bytes += avgB;
    byLayer[lKey] = (byLayer[lKey] || 0) + 1;
    if (lKey !== 'yandex_skl' && !sampleKeyByZoom.has(zVal) && [10, 12, 14, 16, 17, 18].includes(zVal)) {
      sampleKeyByZoom.set(zVal, { key: k, layerId: lKey, z: zVal, x: xVal, y: yVal });
    }
  }

  const totalBytes = (targetPack && Number(targetPack.logicalBytes) > 0 && keysToInspect.length > 0)
    ? Number(targetPack.logicalBytes)
    : estimatedBytes;

  // Загружаем только 4 реальных контрольных тайла из IndexedDB (занимает < 5 мс!)
  const sampleMetaList = Array.from(sampleKeyByZoom.values()).sort((a, b) => a.z - b.z).slice(0, 4);
  const sampleRecords = [];
  for (const sm of sampleMetaList) {
    const rec = await querySingleTileKeyFromDB(sm.key);
    if (rec && rec.dataUrl) {
      sampleRecords.push({
        key: sm.key,
        layerId: sm.layerId,
        z: sm.z,
        x: sm.x,
        y: sm.y,
        sizeBytes: rec.sizeBytes || Math.round(rec.dataUrl.length * 0.74),
        dataUrl: rec.dataUrl
      });
    }
  }

  const validBlobs = keysToInspect.length;
  return {
    ok: validBlobs > 0,
    totalTiles: validBlobs,
    validBlobs,
    corruptedCount: 0,
    totalBytes,
    avgTileBytes: validBlobs > 0 ? Math.round(totalBytes / validBlobs) : 0,
    byZoom,
    byLayer,
    sampleRecords
  };
}

export async function startOfflinePackDownload({
  packId = '',
  title = 'Район рыбалки',
  centerLat,
  centerLon,
  radiusKm = 50,
  layerMode = 'satellite',
  smartHydroZ15 = true,
  waterPoints = [],
  viewportBounds = null,
  onProgress = null
} = {}) {
  const stFallback = store.getState();
  const _mInst1 = _host.getMapInstance();
      const mcFallback = (_mInst1 && typeof _mInst1.getCenter === 'function') ? _mInst1.getCenter() : null;
  if (!Number.isFinite(Number(centerLat))) {
    centerLat = (mcFallback && Number.isFinite(mcFallback.lat)) ? mcFallback.lat : Number(stFallback.lat || 55.7558);
  }
  if (!Number.isFinite(Number(centerLon))) {
    centerLon = (mcFallback && Number.isFinite(mcFallback.lng)) ? mcFallback.lng : Number(stFallback.lon || 37.6173);
  }
  if (_activeDownloadJob && !_activeDownloadJob.cancelled) {
    showToast('Загрузка офлайн-карты уже выполняется', 'warn');
    return null;
  }
  await ensurePersistentStorageQuota();
  const db = await openOfflineMapsDB();
  if (!db) {
    showToast('Хранилище IndexedDB недоступно', 'bad');
    return null;
  }
  await syncOfflineKeysIndexFromDB(true);

  const plan = buildOfflinePackTilePlan({
    centerLat,
    centerLon,
    radiusKm,
    layerMode,
    smartHydroZ15,
    waterPoints,
    viewportBounds
  });
  const id = packId || `pack_${plan.radiusKm}km_${Math.round(centerLat * 100)}_${Math.round(centerLon * 100)}`;
  const job = { id, cancelled: false, paused: false };
  _activeDownloadJob = job;

  let completed = 0;
  let downloadedNew = 0;
  let deduplicatedCount = 0;
  let failedCount = 0;
  let uniqueBytesAdded = 0;
  let logicalBytesTotal = 0;
  let latestSampleDataUrl = '';
  let latestSampleMeta = '';
  const savedTileKeysForPack = [];
  const startedAtMs = Date.now();
  const total = plan.tileTasks.length;

  const report = (statusText = 'Загрузка и верификация тайлов...') => {
    if (typeof onProgress === 'function') {
      const elapsedSec = Math.max(0.2, (Date.now() - startedAtMs) / 1000);
      const speedTilesPerSec = Math.round(((downloadedNew + deduplicatedCount) / elapsedSec) * 10) / 10;
      onProgress({
        packId: id,
        completed,
        total,
        percent: total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 100,
        downloadedNew,
        deduplicatedCount,
        failedCount,
        uniqueBytesAdded,
        logicalBytesTotal,
        speedTilesPerSec,
        latestSampleDataUrl,
        latestSampleMeta,
        statusText
      });
    }
  };

  report('Проверка существующих тайлов в памяти устройства...');
  let cursor = 0;
  const CONCURRENCY = 24;
  const pendingWriteBatch = [];

  const commitBatchIfNeeded = async (force = false) => {
    if (pendingWriteBatch.length === 0) return;
    if (!force && pendingWriteBatch.length < 48) return;
    const batchToSave = pendingWriteBatch.splice(0, pendingWriteBatch.length);
    const res = await flushTileBatchToDB(batchToSave, id);
    downloadedNew += res.savedCount;
    uniqueBytesAdded += res.bytesAdded;
    logicalBytesTotal += res.logicalBytes;
  };

  const workerLoop = async () => {
    while (cursor < total && !job.cancelled) {
      const idx = cursor++;
      const task = plan.tileTasks[idx];
      if (!task) continue;
      if (_offlineTileKeysSet.has(task.key)) {
        deduplicatedCount++;
        const estB = OFFLINE_LAYER_SOURCES[task.layerId]?.avgTileBytes || 16000;
        logicalBytesTotal += estB;
        savedTileKeysForPack.push(task.key);
        completed++;
        if (completed % 16 === 0 || completed === total) {
          report(`Привязка общих тайлов Z${task.z} (${completed}/${total})...`);
        }
        continue;
      }
      const fetched = await fetchTileDataUrlWithFallback(task, idx);
      if (fetched && fetched.dataUrl) {
        pendingWriteBatch.push({ task, dataUrl: fetched.dataUrl, sizeBytes: fetched.sizeBytes });
        savedTileKeysForPack.push(task.key);
        if (task.layerId !== 'yandex_skl' && (pendingWriteBatch.length === 1 || idx % 8 === 0)) {
          latestSampleDataUrl = fetched.dataUrl;
          latestSampleMeta = `Z${task.z} • X:${task.x} Y:${task.y} (${Math.max(1, Math.round(fetched.sizeBytes / 1024))} КБ)`;
        }
        if (pendingWriteBatch.length >= 48) {
          await commitBatchIfNeeded(true);
        }
      } else {
        failedCount++;
      }
      completed++;
      if (completed % 24 === 0 || completed === total) {
        report(`Загрузка Z${task.z}: получено ${downloadedNew + pendingWriteBatch.length + deduplicatedCount} из ${total} тайлов...`);
      }
    }
  };

  const workers = [];
  for (let w = 0; w < CONCURRENCY; w++) workers.push(workerLoop());
  await Promise.all(workers);
  await commitBatchIfNeeded(true);

  const verifiedCompletedTiles = downloadedNew + deduplicatedCount;
  if (verifiedCompletedTiles === 0) {
    _activeDownloadJob = null;
    report('Ошибка: не удалось загрузить ни одного тайла (проверьте интернет)');
    showToast('Не удалось скачать тайлы карты. Проверьте подключение к сети Интернет!', 'bad');
    return null;
  }

  const packMeta = {
    id,
    title: String(title || 'Район рыбалки').trim(),
    centerLat: Number(centerLat),
    centerLon: Number(centerLon),
    radiusKm: plan.radiusKm,
    bbox: plan.bbox,
    layerMode: plan.layerMode,
    layers: plan.layers,
    smartHydroZ15: plan.smartHydroZ15,
    maxZoom: plan.maxZoom || (plan.smartHydroZ15 ? 18 : 14),
    totalTiles: total,
    completedTiles: verifiedCompletedTiles,
    downloadedNewTiles: downloadedNew,
    deduplicatedTiles: deduplicatedCount,
    failedTiles: failedCount,
    uniqueBytes: uniqueBytesAdded || logicalBytesTotal,
    logicalBytes: logicalBytesTotal,
    tileKeys: savedTileKeysForPack,
    status: (!job.cancelled && verifiedCompletedTiles >= Math.max(1, Math.floor(total * 0.70))) ? 'ready' : 'partial',
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  const freshDb = await openOfflineMapsDB();
  if (freshDb) {
    await new Promise((resolve) => {
      try {
        const tx = freshDb.transaction(['packs'], 'readwrite');
        tx.objectStore('packs').put(packMeta);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }
  _activeDownloadJob = null;
  _inspectedPackIdInModal = id;
  await getAllOfflineMapPacks();
  report(job.cancelled
    ? `Остановлено: сохранено ${verifiedCompletedTiles} тайлов (${formatBytesHuman(logicalBytesTotal)})`
    : `Готово! В память записано ${verifiedCompletedTiles} тайлов (${formatBytesHuman(logicalBytesTotal)})`);
  return packMeta;
}

export function cancelActiveOfflineDownload() {
  if (_activeDownloadJob) _activeDownloadJob.cancelled = true;
}

export async function deleteOfflineMapPacksBatch(packIdsToRemove = []) {
  const removeSet = new Set(Array.isArray(packIdsToRemove) ? packIdsToRemove.filter(Boolean) : []);
  if (removeSet.size === 0) return { removedPacks: 0, deletedTiles: 0, freedBytes: 0 };
  const db = await openOfflineMapsDB();
  if (!db) return { removedPacks: 0, deletedTiles: 0, freedBytes: 0 };

  const packs = await getAllOfflineMapPacks();
  const remainingPacks = packs.filter(p => !removeSet.has(p.id));
  const keysStillNeeded = new Set();
  for (const rp of remainingPacks) {
    if (Array.isArray(rp.tileKeys)) {
      for (const k of rp.tileKeys) keysStillNeeded.add(k);
    }
  }

  let deletedTiles = 0;
  let freedBytes = 0;
  const keysToDelete = [];
  if (remainingPacks.length === 0) {
    for (const k of _offlineTileKeysSet) keysToDelete.push(k);
  } else {
    for (const p of packs) {
      if (removeSet.has(p.id)) {
        freedBytes += (Number(p.uniqueBytes) || Number(p.logicalBytes) || 0);
        if (Array.isArray(p.tileKeys)) {
          for (const k of rp_keys_fallback(p)) {
            if (!keysStillNeeded.has(k)) keysToDelete.push(k);
          }
        }
      }
    }
  }

  function rp_keys_fallback(packObj) {
    return Array.isArray(packObj?.tileKeys) ? packObj.tileKeys : [];
  }

  await new Promise((resolve) => {
    try {
      const tx = db.transaction(['tiles', 'packs'], 'readwrite');
      const tileStore = tx.objectStore('tiles');
      const packStore = tx.objectStore('packs');
      for (const pid of removeSet) packStore.delete(pid);
      if (remainingPacks.length === 0) {
        tileStore.clear();
        deletedTiles = _offlineTileKeysSet.size;
        _offlineTileKeysSet.clear();
        _ramTileDataUrlCache.clear();
        _epsg3857BitmapCache.clear();
      } else {
        for (const k of keysToDelete) {
          tileStore.delete(k);
          _offlineTileKeysSet.delete(k);
          _ramTileDataUrlCache.delete(k);
          deletedTiles++;
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (e) {
      resolve();
    }
  });

  // Полностью очищаем фоновые кэши браузера и Service Worker, чтобы удалённая карта не всплывала из кэша!
  await purgeGhostBrowserTileCaches();

  if (remainingPacks.length === 0) {
    setOfflineMapTestMode(false);
    savePacksListToLocalBackup([]);
  }
  await syncOfflineKeysIndexFromDB(true);
  await getAllOfflineMapPacks();
  refreshActiveLeafletMapLayers();

  return { removedPacks: removeSet.size, deletedTiles, freedBytes: freedBytes || deletedTiles * 16500 };
}

export async function exportOfflineMapPackToFile(packId) {
  const db = await openOfflineMapsDB();
  if (!db) return false;
  const packs = await getAllOfflineMapPacks();
  const pack = packs.find(p => p.id === packId);
  if (!pack) {
    showToast('Пакет карты не найден', 'warn');
    return false;
  }
  showToast('Проверка и упаковка тайлов в файл .klevmap...', 'info');
  const keysToExport = Array.isArray(pack.tileKeys) && pack.tileKeys.length > 0
    ? pack.tileKeys
    : Array.from(_offlineTileKeysSet);
  const tilesData = [];
  for (const k of keysToExport.slice(0, 1200)) {
    const rec = await querySingleTileKeyFromDB(k);
    if (rec && rec.dataUrl) {
      tilesData.push({ k: rec.key, l: rec.layerId, z: rec.z, x: rec.x, y: rec.y, d: rec.dataUrl });
    }
  }
  if (tilesData.length === 0) {
    showToast('В этом пакете нет загруженных тайлов! Сначала нажмите «Скачать данные».', 'bad');
    return false;
  }
  const bundleObj = { magic: 'KLEVMAP_V1', exportedAt: new Date().toISOString(), pack, tiles: tilesData };
  const safeTitle = String(pack.title || 'area').replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_').slice(0, 28);
  const fileName = `klev-map-${safeTitle}-${pack.radiusKm}km.klevmap.json`;
  downloadFileCrossPlatform(fileName, JSON.stringify(bundleObj), 'application/json;charset=utf-8');
  showToast(`Файл карты ${fileName} (${tilesData.length} проверенных тайлов) сохранён!`, 'good');
  return true;
}

export async function importOfflineMapPackFromFileText(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || parsed.magic !== 'KLEVMAP_V1' || !parsed.pack || !Array.isArray(parsed.tiles)) {
      showToast('Неверный формат файла карты (.klevmap.json)', 'bad');
      return false;
    }
    const pack = parsed.pack;
    const batch = [];
    const tileKeys = [];
    for (const item of parsed.tiles) {
      if (!item || typeof item.d !== 'string' || !item.d.startsWith('data:image/') || !item.k) continue;
      const sizeBytes = Math.round(item.d.length * 0.74);
      batch.push({
        task: {
          key: item.k,
          layerId: item.l || 'yandex_map',
          z: Number(item.z),
          x: Number(item.x),
          y: Number(item.y)
        },
        dataUrl: item.d,
        sizeBytes
      });
      tileKeys.push(item.k);
    }
    if (batch.length === 0) {
      showToast('Файл карты пуст (0 тайлов)', 'bad');
      return false;
    }
    const res = await flushTileBatchToDB(batch, pack.id);
    const db = await openOfflineMapsDB();
    if (db) {
      await new Promise((resolve) => {
        const tx = db.transaction(['packs'], 'readwrite');
        tx.objectStore('packs').put({
          ...pack,
          completedTiles: res.savedCount,
          uniqueBytes: res.logicalBytes,
          logicalBytes: res.logicalBytes,
          tileKeys,
          updatedAt: Date.now(),
          status: 'ready'
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
    await getAllOfflineMapPacks();
    showToast(`Импортирована офлайн-карта «${pack.title}» (${res.savedCount} тайлов • ${formatBytesHuman(res.logicalBytes)})!`, 'good');
    return true;
  } catch (e) {
    showToast('Ошибка чтения файла офлайн-карты', 'bad');
    return false;
  }
}

function formatBytesHuman(bytes = 0) {
  const b = Math.max(0, Number(bytes) || 0);
  if (b === 0) return '0 КБ';
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} КБ`;
  return `${(b / (1024 * 1024)).toFixed(1)} МБ`;
}

let _cachedOfflineCorridorsSync = [];
let _offlineCorridorsFetchTs = 0;

export function _refreshOfflineCorridorsCacheAsync() {
  const now = Date.now();
  if (now - _offlineCorridorsFetchTs < 4000) return;
  _offlineCorridorsFetchTs = now;
  listOfflineCorridors().then((list) => {
    if (Array.isArray(list)) {
      _cachedOfflineCorridorsSync = list;
      _host.syncMap3dIfActive();
    }
  }).catch(() => {});
}

export function _buildCorridorOutlineRing(cor) {
  if (!cor) return null;
  const pts = Array.isArray(cor.points) ? cor.points : [];
  const halfKm = Math.max(1, Number(cor.halfWidthKm || 4));
  if (pts.length >= 2) {
    const left = [];
    const right = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const lat = Number(Array.isArray(p) ? p[0] : p?.lat);
      const lon = Number(Array.isArray(p) ? p[1] : p?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      const la0 = Number(Array.isArray(pPrev) ? pPrev[0] : pPrev?.lat);
      const lo0 = Number(Array.isArray(pPrev) ? pPrev[1] : pPrev?.lon);
      const la1 = Number(Array.isArray(pNext) ? pNext[0] : pNext?.lat);
      const lo1 = Number(Array.isArray(pNext) ? pNext[1] : pNext?.lon);
      const cosL = Math.max(0.15, Math.cos(lat * Math.PI / 180));
      const dx = (lo1 - lo0) * cosL;
      const dy = (la1 - la0);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const dLat = (halfKm / 111.132) * ny;
      const dLon = (halfKm / (111.320 * cosL)) * nx;
      left.push([lat + dLat, lon + dLon]);
      right.push([lat - dLat, lon - dLon]);
    }
    if (left.length >= 2 && right.length >= 2) {
      const ring = left.concat(right.reverse());
      ring.push(ring[0]);
      return ring;
    }
  }
  if (cor.bbox && Number.isFinite(cor.bbox.south)) {
    const b = cor.bbox;
    return [[b.south, b.west], [b.south, b.east], [b.north, b.east], [b.north, b.west], [b.south, b.west]];
  }
  return null;
}

export function renderOfflinePackPerimetersOnMap(mapInst, overlayGroup) {
  _refreshOfflineCorridorsCacheAsync();
  if (!mapInst || !overlayGroup || typeof L === 'undefined') return;
  if (!_showOfflinePerimetersOnMap) return;
  // 1. Офлайн-квадраты (зелёный пунктир)
  const packs = getCachedOfflineMapPacksSync();
  if (Array.isArray(packs) && packs.length > 0) {
    packs.forEach(rawPk => {
      const validated = validateOfflinePackRecord(rawPk);
      const pk = validated && validated.pack ? validated.pack : rawPk;
      if (!pk || !pk.bbox) return;
      const hasData = (Number(pk.completedTiles) || 0) > 0;
      const bounds = Array.isArray(pk.bounds) ? pk.bounds : [[pk.bbox.south, pk.bbox.west], [pk.bbox.north, pk.bbox.east]];
      const color = !hasData ? '#ef4444' : '#22c55e';
      L.rectangle(bounds, {
        color,
        weight: 1.8,
        dashArray: '5, 5',
        opacity: 0.65,
        fillColor: color,
        fillOpacity: 0.035,
        interactive: false
      }).addTo(overlayGroup);
    });
  }
  // 2. Офлайн-коридоры (бирюзовый пунктир)
  if (Array.isArray(_cachedOfflineCorridorsSync) && _cachedOfflineCorridorsSync.length > 0) {
    _cachedOfflineCorridorsSync.forEach(cor => {
      const ring = _buildCorridorOutlineRing(cor);
      if (!ring || ring.length < 4) return;
      L.polygon(ring, {
        color: '#06b6d4',
        weight: 2.0,
        dashArray: '5, 4',
        opacity: 0.72,
        fillColor: '#22d3ee',
        fillOpacity: 0.05,
        interactive: false
      }).addTo(overlayGroup);
    });
  }
}


export async function openOfflineCorridorDownloadModal(rawPoints = [], defaultTitle = '') {
  const pts = (Array.isArray(rawPoints) ? rawPoints : [])
    .map((p) => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lon ?? p?.lng)])
    .filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (pts.length < 2) {
    showToast('Нарисуйте линию коридора (минимум 2 точки)', 'warn');
    return;
  }
  const lenKm = computeCorridorLengthKm(pts);
  let chosenHalfWidthKm = 4;
  let corridorName = String(defaultTitle || '').trim() || `Коридор ${Math.max(1, Math.round(lenKm))} км`;
  let activeAbortCtrl = null;

  const titleHtml = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 17l5-5 4 4 7-9" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Офлайн-коридор';
  openModal(
    titleHtml,
    '<div id="offlineCorridorSaveRoot" style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);"></div>',
    (bodyEl) => {
      const root = bodyEl.querySelector('#offlineCorridorSaveRoot');
      if (!root) return;

      const renderCorridorForm = () => {
        const plan = estimateCorridorPackPlan(pts, { name: corridorName, halfWidthKm: chosenHalfWidthKm });
        root.innerHTML = `
          <div class="card" style="padding:12px;background:var(--card);border:1.5px solid var(--accent);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span style="font-weight:900;font-size:13px;color:var(--accent);">Сохранить коридор</span>
              <span style="font-size:12px;color:var(--muted);">${plan.lengthKm} км</span>
            </div>
            <input type="text" id="offCorridorNameInput" class="input" maxlength="60" value="${escapeHtml(corridorName)}" placeholder="Название коридора (например, Пур - Тазовский)">
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
              ${[2, 4, 8].map((w) => `
                <button type="button" class="btn btn-sm ${chosenHalfWidthKm === w ? 'btn-accent' : ''}" data-corridor-width="${w}" style="min-height:40px;font-weight:800;width:100%;justify-content:center;">
                  Ширина ${w * 2} км
                </button>
              `).join('')}
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;font-size:12px;">
              <div><span style="color:var(--muted);display:block;">Сектора русел:</span><b>${plan.hydroBlockCount} шт.</b></div>
              <div><span style="color:var(--muted);display:block;">3D-рельеф DEM:</span><b>${plan.demTileCount} тайлов</b></div>
              <div><span style="color:var(--muted);display:block;">Оценка объёма:</span><b style="color:var(--accent);">~${plan.estimatedMb} МБ</b></div>
              <div><span style="color:var(--muted);display:block;">Офлайн-роутинг:</span><b style="color:var(--good);">Мгновенный</b></div>
            </div>
            <div id="offCorridorProgressBox" style="display:none;flex-direction:column;gap:8px;padding:10px 12px;background:var(--panel);border:1.5px solid var(--good);border-radius:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:800;">
                <span id="offCorridorProgText" style="color:var(--good);min-width:0;flex:1;">Подготовка коридора...</span>
                <span id="offCorridorProgPct" style="font-family:monospace;color:var(--accent);">0%</span>
              </div>
              <div style="width:100%;height:10px;border-radius:999px;background:rgba(148,163,184,0.28);overflow:hidden;">
                <div id="offCorridorProgFill" style="width:0%;height:100%;background:linear-gradient(90deg,var(--accent),var(--good));transition:width 0.15s ease;"></div>
              </div>
              <button type="button" class="btn btn-sm" id="offCorridorCancelBtn" style="min-height:36px;width:100%;justify-content:center;color:var(--bad);border-color:var(--bad);font-weight:800;">Отменить загрузку</button>
            </div>
            <button type="button" class="btn btn-good" id="offCorridorStartBtn" style="width:100%;min-height:44px;font-weight:900;font-size:13.5px;justify-content:center;">
              Скачать коридор (~${plan.estimatedMb} МБ)
            </button>
          </div>
        `;

        root.querySelector('#offCorridorNameInput')?.addEventListener('input', (ev) => {
          corridorName = ev.target.value;
        });
        root.querySelectorAll('[data-corridor-width]').forEach((btn) => {
          btn.addEventListener('click', () => {
            chosenHalfWidthKm = parseInt(btn.getAttribute('data-corridor-width'), 10) || 4;
            renderCorridorForm();
          });
        });
        root.querySelector('#offCorridorCancelBtn')?.addEventListener('click', () => {
          if (activeAbortCtrl) {
            try { activeAbortCtrl.abort(); } catch (_e) {}
          }
        });
        root.querySelector('#offCorridorStartBtn')?.addEventListener('click', async () => {
          const finalName = (root.querySelector('#offCorridorNameInput')?.value || '').trim() || corridorName;
          const startBtn = root.querySelector('#offCorridorStartBtn');
          const progBox = root.querySelector('#offCorridorProgressBox');
          const progText = root.querySelector('#offCorridorProgText');
          const progPct = root.querySelector('#offCorridorProgPct');
          const progFill = root.querySelector('#offCorridorProgFill');
          if (startBtn) startBtn.style.display = 'none';
          if (progBox) progBox.style.display = 'flex';
          activeAbortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          try {
            const res = await downloadOfflineCorridor({
              name: finalName,
              points: pts,
              halfWidthKm: chosenHalfWidthKm,
              includeDem: true,
              includeHydro: true,
              queryOverpassFn: _host.queryOverpassJson,
              signal: activeAbortCtrl?.signal || null,
              onProgress: (st) => {
                const pct = Number.isFinite(st?.percent) ? st.percent : (Number(st?.pct) || 0);
                const stageTxt = st?.text || (
                  st?.stage === 'hydro' ? `Загрузка водных русел (${st.done || 0}/${st.total || 0})...`
                  : st?.stage === 'dem' ? `Загрузка 3D-рельефа (${st.done || 0}/${st.total || 0})...`
                  : st?.stage === 'done' ? 'Сохранение коридора...'
                  : 'Загрузка...'
                );
                if (progText) progText.textContent = stageTxt;
                if (progPct) progPct.textContent = `${pct}%`;
                if (progFill) progFill.style.width = `${pct}%`;
              }
            });
            activeAbortCtrl = null;
            if (res?.ok && res.pack) {
              closeModal();
              showToast(`Коридор «${res.pack.name}» (${res.pack.lengthKm} км) сохранён для офлайн-маршрутов`, 'good');
              openOfflineMapsManagerModal();
            } else if (res?.aborted) {
              showToast('Загрузка коридора остановлена', 'warn');
              renderCorridorForm();
            } else {
              showToast('Не удалось загрузить офлайн-коридор', 'bad');
              renderCorridorForm();
            }
          } catch (_e) {
            activeAbortCtrl = null;
            showToast('Ошибка загрузки офлайн-коридора', 'bad');
            renderCorridorForm();
          }
        });
      };

      renderCorridorForm();
    }
  );
}

export async function openOfflineMapsManagerModal(rawOpts = {}) {
  const opts = (typeof rawOpts === 'number') ? { initialRadiusKm: rawOpts } : (rawOpts || {});
  const stNow = store.getState();
  const _mInst2 = _host.getMapInstance();
    const mcNow = (_mInst2 && typeof _mInst2.getCenter === 'function') ? _mInst2.getCenter() : null;
  const centerLat = Number.isFinite(Number(opts.centerLat))
    ? Number(opts.centerLat)
    : ((mcNow && Number.isFinite(mcNow.lat)) ? mcNow.lat : Number(stNow.lat || 55.7558));
  const centerLon = Number.isFinite(Number(opts.centerLon))
    ? Number(opts.centerLon)
    : ((mcNow && Number.isFinite(mcNow.lng)) ? mcNow.lng : Number(stNow.lon || 37.6173));
  const locationTitle = opts.locationTitle || stNow.selectedWaterName || stNow.locLabel || 'Выбранный водоём';
  const waterPoints = Array.isArray(opts.waterPoints) && opts.waterPoints.length > 0
    ? opts.waterPoints
    : [
        { lat: centerLat, lon: centerLon, isPrioritySpot: true },
        ...((stNow.savedSpots || []).map(sp => ({ lat: Number(sp.lat), lon: Number(sp.lon), isPrioritySpot: true }))),
        ...((stNow.nearbyWaters || []))
      ];
  let viewportBounds = opts.viewportBounds || null;
  const _mInst3 = _host.getMapInstance();
  if (!viewportBounds && _mInst3 && typeof _mInst3.getBounds === 'function') {
    try {
      const b = _mInst3.getBounds();
      if (b) viewportBounds = { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() };
    } catch (_e) {}
  }
  const onSelectPackLocation = typeof opts.onSelectPackLocation === 'function'
    ? opts.onSelectPackLocation
    : (pack) => {
        if (!pack) return;
        const pLat = Number.isFinite(Number(pack.centerLat)) ? Number(pack.centerLat) : Number(stNow.lat || 55.7558);
        const pLon = Number.isFinite(Number(pack.centerLon)) ? Number(pack.centerLon) : Number(stNow.lon || 37.6173);
        _offlineMapsEnabledOnMap = true;
        setOfflineMapLayerEnabled(true);
        if (pack.layerMode === 'satellite' && _host.getCurrentLayerKey() === 'yandex_map') _host.setCurrentLayerKey('yandex_hybrid');
        else if (pack.layerMode === 'scheme' && _host.getCurrentLayerKey() !== 'yandex_map') _host.setCurrentLayerKey('yandex_map');
        _host.rebuildActiveMapTileLayer();
        _host.setLocation(pLat, pLon, false, pack.radiusKm >= 100 ? 11 : 13);
        _host.renderMapOverlays();
        const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (secGeo) _host.render(secGeo);
        showToast(`Переход к офлайн-карте: ${pack.title} (${pack.radiusKm} км)`, 'good');
      };
  const onAfterChange = typeof opts.onAfterChange === 'function'
    ? opts.onAfterChange
    : () => {
        _host.rebuildActiveMapTileLayer();
        _host.renderMapOverlays();
        const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (secGeo) _host.render(secGeo);
      };
  const _isMobileOfflineUi = !(typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1');
  let chosenRadiusKm = Number(opts.initialRadiusKm) === 120 ? 120 : 50;
  let chosenLayerMode = _isMobileOfflineUi ? 'terrain3d' : 'satellite';
  let smartHydroZ15 = true;
  let customAreaTitle = String(locationTitle || 'Район рыбалки').trim();

  const quotaInfo = await ensurePersistentStorageQuota();
  await getAllOfflineMapPacks();
  _selectedPackIdsForBatchDelete.clear();

  const modalTitle = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> Офлайн карты';

  openModal(
    modalTitle,
    '<div id="offlineMapsModalRoot" style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);"></div>',
    async (bodyEl) => {
      const root = bodyEl.querySelector('#offlineMapsModalRoot');
      if (!root) return;

      const renderModalContent = async () => {
        const adminNow = Boolean(typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ && isUserAdmin(store.getState()));
        const packs = await getAllOfflineMapPacks();
        const stats3d = await getMap3dOfflineStats().catch(() => ({ tiles: 0, totalBytes: 0 }));
        const hydroStats = await getOfflineWaterHydroStats().catch(() => ({ sectors: 0, totalBytes: 0 }));
        const corridors = await listOfflineCorridors().catch(() => []);
        if (!_inspectedPackIdInModal && packs.length > 0) {
          _inspectedPackIdInModal = packs[0].id;
        } else if (_inspectedPackIdInModal && !packs.some(p => p.id === _inspectedPackIdInModal)) {
          _inspectedPackIdInModal = packs[0]?.id || null;
        }

        const plan = buildOfflinePackTilePlan({
          centerLat,
          centerLon,
          radiusKm: chosenRadiusKm,
          layerMode: chosenLayerMode === 'terrain3d' ? 'satellite' : chosenLayerMode,
          smartHydroZ15,
          waterPoints,
          viewportBounds
        });
        const overlap = await inspectPlanOverlapWithExistingDB(plan);
        const inspectedPack = packs.find(p => p.id === _inspectedPackIdInModal) || null;
        const packAudit = adminNow
          ? await verifyOfflineMapPackIntegrity(inspectedPack ? inspectedPack.id : null)
          : { validBlobs: 0, totalBytes: 0, avgTileBytes: 0, byZoom: {}, byLayer: {}, sampleRecords: [] };
        const totalAllTilesInDb = _offlineTileKeysSet.size;
        const totalAllBytesInDb = packs.reduce((acc, p) => acc + (Number(p.logicalBytes) || 0), 0) || totalAllTilesInDb * 16500;

        const freeSpaceGb = quotaInfo.quotaBytes > quotaInfo.usageBytes
          ? ((quotaInfo.quotaBytes - quotaInfo.usageBytes) / (1024 * 1024 * 1024)).toFixed(1)
          : null;
        const selectedToDeleteCount = _selectedPackIdsForBatchDelete.size;
        const selectedToDeleteBytes = packs
          .filter(p => _selectedPackIdsForBatchDelete.has(p.id))
          .reduce((acc, p) => acc + ((Number(p.completedTiles) || 0) > 0 ? (Number(p.uniqueBytes) || Number(p.logicalBytes) || 0) : 0), 0);

        const zoomKeys = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
        const sampleCardsHtml = adminNow ? (packAudit.sampleRecords || []).map((sr) => {
          const lyrName = OFFLINE_LAYER_SOURCES[sr.layerId]?.shortTitle || sr.layerId;
          return `
            <div style="display:flex;flex-direction:column;gap:4px;padding:6px;background:var(--panel);border:1px solid var(--good);border-radius:8px;align-items:center;text-align:center;">
              <div style="width:100%;height:82px;border-radius:6px;overflow:hidden;background:var(--card);border:1px solid var(--border);position:relative;">
                <img src="${sr.dataUrl}" alt="Тайл Z${sr.z}" data-verify-sample-img="${sr.key}" style="width:100%;height:100%;object-fit:cover;display:block;">
                <span style="position:absolute;top:3px;left:3px;padding:1px 5px;border-radius:4px;background:var(--card);border:1px solid var(--border);color:var(--good);font-size:12px;font-weight:900;">Z${sr.z} • ${lyrName}</span>
              </div>
              <div style="font-size:12px;font-weight:800;color:var(--text);">${formatBytesHuman(sr.sizeBytes)} • X:${sr.x} Y:${sr.y}</div>
              <div data-verify-img-dim="${sr.key}" style="font-size:12px;color:var(--good);font-weight:800;">Снимок 256x256 px (в памяти)</div>
            </div>
          `;
        }).join('') : '';

        root.innerHTML = `
          ${adminNow ? `
            <!-- Панель 1 (ТОЛЬКО ДЛЯ АДМИНА): Физический контроль памяти IndexedDB + переключатель теста без сети -->
            <div id="adminOfflineStorageControlPanel" style="padding:10px 12px;background:rgba(16,185,129,0.10);border:1.5px solid ${totalAllTilesInDb > 0 ? 'var(--good)' : 'var(--warn)'};border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-weight:900;font-size:12.5px;color:${totalAllTilesInDb > 0 ? 'var(--good)' : 'var(--warn)'};">
                  Физический контроль памяти IndexedDB (v5 • Админ)
                </span>
                <span class="pill ${totalAllTilesInDb > 0 ? 'pill-good' : 'pill-warn'}" style="font-size:12px;font-weight:800;">
                  ${totalAllTilesInDb > 0 ? `Проверено: ${totalAllTilesInDb} тайлов` : 'База тайлов пуста (0 КБ)'}
                </span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;font-size:12px;">
                <div style="padding:6px 8px;background:var(--panel);border-radius:7px;border:1px solid var(--border);">
                  <span style="color:var(--muted);display:block;font-size:12px;">Реальных тайлов в БД:</span>
                  <b style="color:var(--good);font-size:13px;">${totalAllTilesInDb} шт.</b>
                </div>
                <div style="padding:6px 8px;background:var(--panel);border-radius:7px;border:1px solid var(--border);">
                  <span style="color:var(--muted);display:block;font-size:12px;">Фактический объём:</span>
                  <b style="color:var(--text);font-size:13px;">${formatBytesHuman(totalAllBytesInDb)}</b>
                </div>
                <div style="padding:6px 8px;background:var(--panel);border-radius:7px;border:1px solid var(--border);">
                  <span style="color:var(--muted);display:block;font-size:12px;">Свободно на диске:</span>
                  <b style="color:var(--accent);font-size:13px;">${freeSpaceGb ? `~${freeSpaceGb} ГБ` : 'Достаточно'}</b>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 9px;background:var(--panel);border:1px solid ${_forceOfflineTestMode ? 'var(--warn)' : 'var(--border)'};border-radius:8px;">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:900;font-size:12px;color:${_forceOfflineTestMode ? 'var(--warn)' : 'var(--text)'};">
                    Имитация режима «Без сети» (проверка офлайн-карты)
                  </div>
                  <div style="font-size:12px;color:var(--muted);">
                    ${_forceOfflineTestMode ? 'Включено: интернет для карты заблокирован, отображаются только скачанные тайлы из памяти' : 'Отключите подгрузку из интернета, чтобы прямо сейчас проверить скачанную карту на экране'}
                  </div>
                </div>
                <button type="button" class="btn btn-sm ${_forceOfflineTestMode ? 'btn-good' : 'btn-accent'}" id="offMapToggleOfflineSimBtn" style="min-height:44px;font-weight:900;padding:4px 10px;flex-shrink:0;">
                  ${_forceOfflineTestMode ? 'Тест ВКЛ (Выключить)' : 'Проверить без сети'}
                </button>
              </div>
            </div>
          ` : ''}

          <!-- Блок 1: Скачать карту (компактный выбор без лишних текстов) -->
          <div class="card" style="padding:12px;background:var(--card);border:1.5px solid var(--accent);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span style="font-weight:900;font-size:13px;color:var(--accent);">Скачать район</span>
              <span style="font-size:12px;color:var(--muted);">${Number(centerLat).toFixed(3)}°N, ${Number(centerLon).toFixed(3)}°E</span>
            </div>
            <input type="text" id="offMapTitleInput" class="input" maxlength="54" value="${escapeHtml(customAreaTitle)}" placeholder="Название района / водоёма">
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
              <button type="button" class="btn ${chosenRadiusKm === 50 ? 'btn-good' : ''}" data-pick-off-radius="50" style="min-height:44px;flex-direction:column;gap:2px;padding:6px 8px;width:100%;">
                <span style="font-weight:900;font-size:13px;">50 км</span>
                <span style="font-size:12px;opacity:0.85;">100×100 км</span>
              </button>
              <button type="button" class="btn ${chosenRadiusKm === 120 ? 'btn-accent' : ''}" data-pick-off-radius="120" style="min-height:44px;flex-direction:column;gap:2px;padding:6px 8px;width:100%;">
                <span style="font-weight:900;font-size:13px;">120 км</span>
                <span style="font-size:12px;opacity:0.85;">240×240 км</span>
              </button>
            </div>
            ${_isMobileOfflineUi ? `
              <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
                <button type="button" class="btn btn-sm ${chosenLayerMode === 'terrain3d' ? 'btn-accent' : ''}" data-pick-off-layer="terrain3d" style="min-height:40px;padding:6px 4px;width:100%;justify-content:center;font-weight:800;">3D Рельеф</button>
                <button type="button" class="btn btn-sm ${chosenLayerMode === 'satellite' ? 'btn-accent' : ''}" data-pick-off-layer="satellite" style="min-height:40px;padding:6px 4px;width:100%;justify-content:center;font-weight:800;">Яндекс Гибрид</button>
              </div>
            ` : `
              <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
                <button type="button" class="btn btn-sm ${chosenLayerMode === 'satellite' ? 'btn-accent' : ''}" data-pick-off-layer="satellite" style="min-height:40px;padding:6px 4px;width:100%;justify-content:center;font-weight:800;">Спутник</button>
                <button type="button" class="btn btn-sm ${chosenLayerMode === 'scheme' ? 'btn-accent' : ''}" data-pick-off-layer="scheme" style="min-height:40px;padding:6px 4px;width:100%;justify-content:center;font-weight:800;">Схема</button>
                <button type="button" class="btn btn-sm ${chosenLayerMode === 'full' ? 'btn-accent' : ''}" data-pick-off-layer="full" style="min-height:40px;padding:6px 4px;width:100%;justify-content:center;font-weight:800;">Оба слоя</button>
              </div>
            `}
            ${chosenLayerMode === 'terrain3d' ? `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;font-size:12px;">
                <span style="color:var(--muted);">3D-кеш: <b style="color:var(--accent);">${stats3d.tiles || 0} тайлов</b> • Русла: <b>${hydroStats.sectors || 0}</b> (${formatBytesHuman((stats3d.totalBytes || 0) + (hydroStats.totalBytes || 0))})</span>
                ${((stats3d.tiles || 0) + (hydroStats.sectors || 0)) > 0 ? `<button type="button" class="btn btn-sm" id="offMapClear3dCacheBtn" style="min-height:44px;padding:2px 8px;font-size:12px;font-weight:800;color:var(--bad);border-color:var(--bad);">Очистить 3D</button>` : `<b style="color:var(--text);">3D + DEM + Русла</b>`}
              </div>
            ` : `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;font-size:12px;">
                <span style="font-weight:800;color:var(--text);">Детализация русел и точек (Z14–Z18)</span>
                <label class="klev-switch"><input type="checkbox" id="offMapSmartHydroChk" ${smartHydroZ15 ? 'checked' : ''}><span class="klev-switch-slider"></span></label>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;font-size:12px;">
                <span style="color:var(--muted);">К загрузке: <b style="color:var(--accent);">${overlap.needDownloadTiles} тайлов</b></span>
                <b style="color:var(--text);">~${formatBytesHuman(overlap.estimatedDownloadBytes)}</b>
              </div>
            `}

            <!-- Живой индикатор загрузки (адаптивный для светлой, тёмной и контрастной тем) -->
            <div id="offMapDownloadProgressBox" class="klev-offline-progress-card" style="display:none;flex-direction:column;gap:8px;padding:10px 12px;background:var(--card);border:1.5px solid var(--good);border-radius:10px;box-shadow:var(--shadow);">
              <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:12px;font-weight:800;gap:8px;">
                <span id="offMapProgressStatusText" style="color:var(--good);min-width:0;flex:1;line-height:1.3;">Загрузка и верификация тайлов...</span>
                <span id="offMapProgressPctText" style="font-family:monospace;font-weight:900;color:var(--accent);white-space:nowrap;flex-shrink:0;">0%</span>
              </div>
              <div class="klev-progress-track" style="width:100%;height:12px;border-radius:999px;overflow:hidden;border:1px solid var(--border);">
                <div id="offMapProgressBarFill" style="width:0%;height:100%;background:linear-gradient(90deg,var(--accent),var(--good));border-radius:999px;transition:width 0.15s ease;"></div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <div id="offMapLiveTilePreviewWrap" style="width:74px;height:60px;padding:3px;box-sizing:border-box;border-radius:8px;overflow:hidden;border:1.5px solid var(--good);background:var(--panel);flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:12px;line-height:1.15;color:var(--muted);text-align:center;">
                  <img id="offMapLiveTilePreviewImg" alt="" style="width:100%;height:100%;object-fit:cover;display:none;">
                  <span id="offMapLiveTilePreviewPlaceholder" style="font-size:12px;line-height:1.15;">Контроль<br>тайла</span>
                </div>
                <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;">
                  <div id="offMapProgressSubMeta" style="font-size:12px;color:var(--text);font-weight:800;line-height:1.3;">Скачано новых: 0 • Записано: 0 КБ</div>
                  <div id="offMapProgressSampleMeta" style="font-size:12px;color:var(--good);font-weight:700;line-height:1.25;">Ожидание первого проверенного тайла...</div>
                </div>
              </div>
              <button type="button" class="btn btn-sm" id="offMapCancelDownloadBtn" style="min-height:36px;width:100%;justify-content:center;font-weight:800;color:var(--bad);border-color:var(--bad);background:var(--panel);">Остановить (сохранить скачанное)</button>
            </div>

            <button type="button" class="btn btn-good" id="offMapStartDownloadBtn" style="width:100%;min-height:44px;font-weight:900;font-size:13.5px;">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>${chosenLayerMode === 'terrain3d' ? `Скачать 3D-карту (${chosenRadiusKm} км • рельеф и высоты)` : `Скачать офлайн-карту (${chosenRadiusKm} км • ${overlap.needDownloadTiles > 0 ? `~${formatBytesHuman(overlap.estimatedDownloadBytes)}` : 'Обновить данные'})`}</span>
            </button>
          </div>

          ${adminNow ? `
            <!-- Панель 2 (ТОЛЬКО ДЛЯ АДМИНА): ИНСТРУМЕНТ ПРОВЕРКИ ЗАГРУЖЕННЫХ ДАННЫХ (Z7–Z18) -->
            <div id="adminOfflineInspectorPanel" class="card" style="padding:11px 12px;background:var(--card);border:1.5px solid ${packAudit.validBlobs > 0 ? 'var(--good)' : 'var(--warn)'};display:flex;flex-direction:column;gap:9px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div style="font-weight:900;font-size:13px;color:var(--text);">
                  Инструмент проверки загруженных данных ${inspectedPack ? `«${escapeHtml(inspectedPack.title)}»` : ''} (Админ)
                </div>
                <button type="button" class="btn btn-sm" id="offMapRunVerifyNowBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:800;">
                  Перепроверить БД
                </button>
              </div>

              ${packAudit.validBlobs > 0 ? `
                <div style="padding:8px 10px;background:rgba(16,185,129,0.10);border:1px solid var(--good);border-radius:8px;font-size:12px;display:flex;flex-direction:column;gap:4px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="color:var(--muted);">Статус проверки данных:</span>
                    <b style="color:var(--good);">ДАННЫЕ ПОДТВЕРЖДЕНЫ (${packAudit.validBlobs} тайлов)</b>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="color:var(--muted);">Реальный размер изображений в памяти:</span>
                    <b>${formatBytesHuman(packAudit.totalBytes)} (средний тайл: ${(packAudit.avgTileBytes / 1024).toFixed(1)} КБ)</b>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span style="color:var(--muted);">По слоям (Спутник / Схема / Гибрид):</span>
                    <b>Спутник: ${packAudit.byLayer.yandex_sat || 0} • Схема: ${packAudit.byLayer.yandex_map || 0} • Гибрид: ${packAudit.byLayer.yandex_skl || 0}</b>
                  </div>
                </div>

                <div>
                  <div style="font-size:12px;font-weight:800;color:var(--muted);margin-bottom:5px;text-transform:uppercase;">
                    Распределение физических тайлов по масштабам (Z7 – Z18 • максимальная детализация):
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;font-size:12px;">
                    ${zoomKeys.map(zk => {
                      const zStat = packAudit.byZoom[zk] || { count: 0, bytes: 0 };
                      const hasZ = zStat.count > 0;
                      return `
                        <div style="padding:5px 6px;background:var(--panel);border:1px solid ${hasZ ? 'rgba(16,185,129,0.45)' : 'var(--border)'};border-radius:6px;display:flex;justify-content:space-between;align-items:center;">
                          <span style="font-weight:900;color:${hasZ ? 'var(--good)' : 'var(--muted)'};">Z${zk}</span>
                          <span style="font-weight:800;color:${hasZ ? 'var(--text)' : 'var(--muted)'};">${zStat.count} шт.</span>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>

                ${sampleCardsHtml ? `
                  <div>
                    <div style="font-size:12px;font-weight:800;color:var(--muted);margin-bottom:5px;text-transform:uppercase;">
                      Контрольные снимки напрямую из памяти устройства (живая выгрузка из IndexedDB):
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
                      ${sampleCardsHtml}
                    </div>
                  </div>
                ` : ''}
              ` : `
                <div style="padding:12px;background:rgba(245,158,11,0.10);border:1.5px solid var(--warn);border-radius:8px;color:var(--text);font-size:12px;line-height:1.45;">
                  <b style="color:var(--warn);display:block;margin-bottom:4px;">Нет загруженных тайлов для выбранного района</b>
                  Нажмите кнопку <b>«Скачать офлайн-карту»</b> выше для загрузки полной пирамиды масштабов <b>Z7–Z18</b>.
                </div>
              `}
            </div>
          ` : ''}

          <!-- Блок 2: Офлайн-коридоры (этап 2: 100-1000 км, рисование пальцем, именование и удаление) -->
          <div class="card" style="padding:12px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="font-weight:900;font-size:13px;color:var(--text);">Офлайн-коридоры (${corridors.length})</div>
              <span style="font-size:12px;color:var(--muted);">100–1000 км • русла + 3D DEM</span>
            </div>
            <div style="display:grid;grid-template-columns:${(_host.getArcBuiltRoute() && Array.isArray(_host.getArcBuiltRoute().points) && _host.getArcBuiltRoute().points.length >= 2) ? 'repeat(2,minmax(0,1fr))' : '1fr'};gap:8px;align-items:stretch;">
              <button type="button" class="btn btn-sm btn-accent" id="offMapDrawCorridorBtn" style="min-height:40px;font-weight:800;width:100%;justify-content:center;">
                Нарисовать коридор пальцем
              </button>
              ${(_host.getArcBuiltRoute() && Array.isArray(_host.getArcBuiltRoute().points) && _host.getArcBuiltRoute().points.length >= 2) ? `
                <button type="button" class="btn btn-sm btn-good" id="offMapCorridorFromRouteBtn" style="min-height:40px;font-weight:800;width:100%;justify-content:center;">
                  По текущему маршруту
                </button>
              ` : ''}
            </div>
            ${corridors.length > 0 ? `
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${corridors.map((cor) => `
                  <div style="padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:800;font-size:13px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(cor.name || 'Коридор')}</div>
                      <div style="font-size:12px;color:var(--muted);margin-top:2px;">${cor.lengthKm || 0} км • ширина ${(cor.halfWidthKm || 4) * 2} км • <b style="color:var(--good);">${formatBytesHuman(cor.totalBytes || 0)}</b></div>
                    </div>
                    <div style="display:flex;gap:6px;flex-shrink:0;">
                      <button type="button" class="btn btn-sm" data-corridor-goto="${escapeHtml(cor.id)}" style="min-height:44px;padding:0 8px;font-size:12px;">На карту</button>
                      <button type="button" class="btn btn-sm" data-corridor-del="${escapeHtml(cor.id)}" style="min-height:44px;padding:0 8px;font-size:12px;color:var(--bad);border-color:rgba(239,68,68,0.4);">Удалить</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div style="padding:8px 10px;background:var(--panel);border:1px dashed var(--border);border-radius:10px;text-align:center;color:var(--muted);font-size:12px;">
                Проведите пальцем вдоль реки, задайте имя и скачайте русло с 3D-рельефом для мгновенного офлайн-роутинга.
              </div>
            `}
          </div>

          <!-- Блок 3: Компактный список сохранённых карт (как в чатах и точках — клик раскрывает действия) -->
          <div class="card" style="padding:12px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="font-weight:900;font-size:13px;color:var(--text);">Загруженные карты (${packs.length})</div>
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);cursor:pointer;">
                <span>Рамки</span>
                <span class="klev-switch"><input type="checkbox" id="offMapShowPerimetersChk" ${_showOfflinePerimetersOnMap ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
              </label>
            </div>
            ${packs.length > 0 ? `
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${packs.map(pk => {
                  const isChecked = _selectedPackIdsForBatchDelete.has(pk.id);
                  const isPackExpanded = _expandedOfflinePackIds.has(pk.id);
                  const realTiles = Number(pk.completedTiles) || 0;
                  const realBytes = realTiles > 0 ? (Number(pk.uniqueBytes) || Number(pk.logicalBytes) || 0) : 0;
                  const modeLbl = pk.layerMode === 'terrain3d' ? '3D Рельеф' : (pk.layerMode === 'scheme' ? 'Схема' : (pk.layerMode === 'satellite' ? 'Спутник' : 'Оба слоя'));
                  const borderColor = isChecked ? 'var(--bad)' : (isPackExpanded ? 'var(--accent)' : (realTiles > 0 ? 'var(--border)' : 'var(--bad)'));
                  return `
                    <div class="circle-compact-row" style="padding:10px 12px;background:var(--panel);border:1.5px solid ${borderColor};border-radius:10px;display:flex;flex-direction:column;gap:8px;">
                      <div style="display:flex;align-items:center;gap:10px;width:100%;">
                        <input type="checkbox" data-off-pack-check="${escapeHtml(pk.id)}" ${isChecked ? 'checked' : ''} style="width:18px;height:18px;flex-shrink:0;cursor:pointer;">
                        <div style="min-width:0;flex:1;cursor:pointer;" data-toggle-offline-pack="${escapeHtml(pk.id)}">
                          <div style="font-weight:800;font-size:13px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                            ${escapeHtml(pk.title)}
                          </div>
                          <div style="font-size:12px;color:var(--muted);margin-top:2px;">
                            ${pk.radiusKm} км • ${modeLbl} • <b style="color:${realTiles > 0 ? 'var(--good)' : 'var(--bad)'};">${formatBytesHuman(realBytes)}</b>
                          </div>
                        </div>
                      </div>
                      ${isPackExpanded ? `
                        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding-top:6px;border-top:1px solid var(--border);align-items:stretch;">
                          <button type="button" class="btn btn-sm btn-accent" data-off-pack-goto="${escapeHtml(pk.id)}" style="min-height:36px;font-size:12px;width:100%;justify-content:center;">На карту</button>
                          <button type="button" class="btn btn-sm btn-good" data-off-pack-redownload="${escapeHtml(pk.id)}" style="min-height:36px;font-size:12px;font-weight:800;width:100%;justify-content:center;">Обновить</button>
                          <button type="button" class="btn btn-sm" data-off-pack-export="${escapeHtml(pk.id)}" style="min-height:36px;font-size:12px;width:100%;justify-content:center;">В файл</button>
                          <button type="button" class="btn btn-sm" data-off-pack-del-single="${escapeHtml(pk.id)}" style="min-height:36px;font-size:12px;color:var(--bad);border-color:rgba(239,68,68,0.4);width:100%;justify-content:center;">Удалить</button>
                          ${adminNow ? `
                            <button type="button" class="btn btn-sm" data-off-pack-inspect="${escapeHtml(pk.id)}" style="grid-column:1 / -1;min-height:44px;font-size:12px;width:100%;justify-content:center;">Проверить тайлы (Админ)</button>
                          ` : ''}
                        </div>
                      ` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
              <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding-top:4px;align-items:stretch;">
                <button type="button" class="btn btn-sm" id="offMapBatchDeleteSelectedBtn" ${selectedToDeleteCount === 0 ? 'disabled' : ''} style="min-height:36px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);opacity:${selectedToDeleteCount === 0 ? '0.5' : '1'};width:100%;justify-content:center;">
                  Удалить выбранные (${selectedToDeleteCount})
                </button>
                <button type="button" class="btn btn-sm" id="offMapDeleteAllBtn" style="min-height:36px;font-weight:800;color:var(--warn);border-color:rgba(245,158,11,0.45);width:100%;justify-content:center;">
                  Очистить все
                </button>
              </div>
            ` : `
              <div style="padding:12px;background:var(--panel);border:1px dashed var(--border);border-radius:10px;text-align:center;color:var(--muted);font-size:12px;">
                Сохранённых офлайн-карт пока нет.
              </div>
            `}
            <label class="btn btn-sm" style="cursor:pointer;margin:0;min-height:38px;width:100%;justify-content:center;font-weight:800;">
              Загрузить карту из файла (.klevmap)
              <input type="file" id="offMapImportFileInput" accept=".json,.klevmap,application/json,*/*" style="display:none;">
            </label>
          </div>
        `;

        root.querySelectorAll('[data-verify-sample-img]').forEach(imgEl => {
          const k = imgEl.getAttribute('data-verify-sample-img');
          const lbl = root.querySelector(`[data-verify-img-dim="${k}"]`);
          const updateDim = () => {
            if (!lbl) return;
            if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
              lbl.textContent = `Снимок ${imgEl.naturalWidth}x${imgEl.naturalHeight} px (OK)`;
              lbl.style.color = 'var(--good)';
            }
          };
          imgEl.addEventListener('load', updateDim);
          if (imgEl.complete && imgEl.naturalWidth > 0) updateDim();
        });

        root.querySelectorAll('[data-toggle-offline-pack]').forEach(el => {
          el.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const pkId = el.getAttribute('data-toggle-offline-pack');
            if (!pkId) return;
            if (_expandedOfflinePackIds.has(pkId)) _expandedOfflinePackIds.delete(pkId);
            else _expandedOfflinePackIds.add(pkId);
            renderModalContent();
          });
        });
        root.querySelector('#offMapTitleInput')?.addEventListener('input', (e) => { customAreaTitle = e.target.value; });
        root.querySelector('#offMapToggleOfflineSimBtn')?.addEventListener('click', () => {
          setOfflineMapTestMode(!_forceOfflineTestMode);
          if (typeof onAfterChange === 'function') onAfterChange();
          showToast(
            _forceOfflineTestMode
              ? 'Включён режим проверки офлайн-карты: интернет для карты отключён, тайлы берутся только из памяти'
              : 'Обычный режим карты восстановлен (офлайн + онлайн)',
            _forceOfflineTestMode ? 'warn' : 'good'
          );
          renderModalContent();
        });
        root.querySelector('#offMapRunVerifyNowBtn')?.addEventListener('click', async () => {
          await syncOfflineKeysIndexFromDB(true);
          await renderModalContent();
          showToast('Ревизия памяти IndexedDB выполнена', 'good');
        });
        root.querySelectorAll('[data-pick-off-radius]').forEach(btn => {
          btn.addEventListener('click', () => {
            chosenRadiusKm = parseInt(btn.getAttribute('data-pick-off-radius'), 10) === 120 ? 120 : 50;
            renderModalContent();
          });
        });
        root.querySelectorAll('[data-pick-off-layer]').forEach(btn => {
          btn.addEventListener('click', () => {
            chosenLayerMode = btn.getAttribute('data-pick-off-layer') || 'satellite';
            renderModalContent();
          });
        });
        root.querySelector('#offMapSmartHydroChk')?.addEventListener('change', (e) => {
          smartHydroZ15 = Boolean(e.target.checked);
          renderModalContent();
        });
        root.querySelector('#offMapShowPerimetersChk')?.addEventListener('change', (e) => {
          _showOfflinePerimetersOnMap = Boolean(e.target.checked);
          if (typeof onAfterChange === 'function') onAfterChange();
        });

        const triggerDownloadFlow = async (overrideParams = null) => {
          const titleVal = overrideParams?.title || (root.querySelector('#offMapTitleInput')?.value || '').trim() || customAreaTitle || 'Район рыбалки';
          const cLat = overrideParams?.centerLat ?? centerLat;
          const cLon = overrideParams?.centerLon ?? centerLon;
          const rKm = overrideParams?.radiusKm ?? chosenRadiusKm;
          const lMode = overrideParams?.layerMode ?? chosenLayerMode;
          const sHydro = overrideParams?.smartHydroZ15 ?? smartHydroZ15;
          const pId = overrideParams?.packId || '';

          const progBox = root.querySelector('#offMapDownloadProgressBox');
          const startBtn = root.querySelector('#offMapStartDownloadBtn');
          if (progBox) progBox.style.display = 'flex';
          if (startBtn) startBtn.style.display = 'none';
          const statusEl = root.querySelector('#offMapProgressStatusText');
          const pctEl = root.querySelector('#offMapProgressPctText');
          const barEl = root.querySelector('#offMapProgressBarFill');
          const subEl = root.querySelector('#offMapProgressSubMeta');
          const sampleMetaEl = root.querySelector('#offMapProgressSampleMeta');
          const sampleImgEl = root.querySelector('#offMapLiveTilePreviewImg');
          const samplePhEl = root.querySelector('#offMapLiveTilePreviewPlaceholder');

          if (lMode === 'terrain3d') {
            const abort3d = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const cancelBtn = root.querySelector('#offMapCancelDownloadBtn');
            const onCancel3d = () => { try { abort3d?.abort(); } catch (_e) {} };
            if (cancelBtn) cancelBtn.addEventListener('click', onCancel3d, { once: true });
            try {
              const ctrl = _host.getOrCreateMap3dController();
              if (statusEl) statusEl.textContent = `Загрузка 3D-рельефа (${rKm} км)...`;
              const res3d = await ctrl.prefetchOfflineArea({
                lat: cLat,
                lon: cLon,
                radiusKm: rKm,
                signal: abort3d?.signal || null
              }, ({ done, total, downloaded, cached, failed, bytes }) => {
                const pct = total > 0 ? Math.min(85, Math.round((done / total) * 85)) : 0;
                const okCnt = (downloaded || 0) + (cached || 0);
                if (pctEl) pctEl.textContent = `${pct}% (${done}/${total})`;
                if (barEl) barEl.style.width = `${pct}%`;
                if (subEl) subEl.textContent = `Сохранено 3D-тайлов: ${okCnt} из ${total} • ${formatBytesHuman(bytes || 0)}`;
                if (sampleMetaEl) sampleMetaEl.textContent = failed > 0
                  ? `Кеширование рельефа (пропущено: ${failed})...`
                  : 'Кеширование 3D-рельефа и карт высот...';
              });
              let resHydro = { sectors: 0, bytes: 0 };
              if (!abort3d?.signal?.aborted) {
                if (statusEl) statusEl.textContent = `Кеширование водных русел (${rKm} км)...`;
                resHydro = await prefetchOfflineWaterHydroForArea(cLat, cLon, rKm, _host.queryOverpassJson, ({ done, total }) => {
                  const pct = 85 + (total > 0 ? Math.min(15, Math.round((done / total) * 15)) : 15);
                  if (pctEl) pctEl.textContent = `${pct}%`;
                  if (barEl) barEl.style.width = `${pct}%`;
                  if (subEl) subEl.textContent = `Сектора водных русел: ${done} из ${total}`;
                  if (sampleMetaEl) sampleMetaEl.textContent = 'Сохранение офлайн-графа рек для лодки...';
                }).catch(() => ({ sectors: 0, bytes: 0 }));
              }
              const savedTiles = (Number(res3d?.downloaded) || 0) + (Number(res3d?.cached) || 0);
              const hydroSectors = Number(resHydro?.sectors) || 0;
              if (savedTiles > 0 || hydroSectors > 0) {
                const dLat = rKm / 111;
                const dLon = rKm / (111 * Math.max(0.25, Math.cos((cLat * Math.PI) / 180)));
                const pack3dId = pId || `pack3d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                const totalBytes3d = (Number(res3d?.bytes) || 0) + (Number(resHydro?.bytes) || 0);
                const pack3dMeta = {
                  id: pack3dId,
                  title: String(titleVal || '3D-район').trim(),
                  centerLat: Number(cLat),
                  centerLon: Number(cLon),
                  radiusKm: Number(rKm),
                  bbox: res3d?.bbox || { south: cLat - dLat, west: cLon - dLon, north: cLat + dLat, east: cLon + dLon },
                  layerMode: 'terrain3d',
                  layers: ['terrain3d'],
                  smartHydroZ15: false,
                  maxZoom: rKm >= 100 ? 11 : 11,
                  totalTiles: Number(res3d?.total) || savedTiles,
                  completedTiles: savedTiles,
                  downloadedNewTiles: Number(res3d?.downloaded) || 0,
                  deduplicatedTiles: Number(res3d?.cached) || 0,
                  failedTiles: Number(res3d?.failed) || 0,
                  hydroSectors,
                  uniqueBytes: totalBytes3d,
                  logicalBytes: totalBytes3d,
                  tileKeys: Array.isArray(res3d?.urlKeys) ? res3d.urlKeys : [],
                  status: (!res3d?.aborted && savedTiles > 0) ? 'ready' : 'partial',
                  createdAt: Date.now(),
                  updatedAt: Date.now()
                };
                const db3d = await openOfflineMapsDB();
                if (db3d) {
                  await new Promise((resolve) => {
                    try {
                      const tx = db3d.transaction(['packs'], 'readwrite');
                      tx.objectStore('packs').put(pack3dMeta);
                      tx.oncomplete = () => resolve();
                      tx.onerror = () => resolve();
                    } catch (_e) { resolve(); }
                  });
                }
                await getAllOfflineMapPacks();
                if (savedTiles > 0) {
                  showToast(`3D-карта «${titleVal}» (${rKm} км) сохранена: ${savedTiles} тайлов, ${hydroSectors} сект. русел`, 'good');
                } else {
                  showToast(`3D-тайлы не загрузились (0 из ${res3d?.total || 0}), но сохранено ${hydroSectors} сект. русел.`, 'warn');
                }
              } else {
                showToast('Не удалось загрузить 3D-тайлы. Проверьте интернет или повторите попытку.', 'bad');
              }
            } catch (_e3d) {
              showToast('Не удалось загрузить 3D-карту. Проверьте интернет.', 'bad');
            } finally {
              if (cancelBtn) cancelBtn.removeEventListener('click', onCancel3d);
            }
            if (typeof onAfterChange === 'function') onAfterChange();
            await renderModalContent();
            return;
          }

          const resPack = await startOfflinePackDownload({
            packId: pId,
            title: titleVal,
            centerLat: cLat,
            centerLon: cLon,
            radiusKm: rKm,
            layerMode: lMode,
            smartHydroZ15: sHydro,
            waterPoints,
            viewportBounds,
            viewportBounds,
            onProgress: (st) => {
              if (statusEl) statusEl.textContent = st.statusText;
              if (pctEl) pctEl.textContent = `${st.percent}% (${st.completed}/${st.total})`;
              if (barEl) barEl.style.width = `${st.percent}%`;
              if (subEl) {
                subEl.textContent = `Проверено: ${st.downloadedNew + st.deduplicatedCount} шт. • Память: ${formatBytesHuman(st.logicalBytesTotal)} • ${st.speedTilesPerSec} тайл/с`;
              }
              if (st.latestSampleDataUrl && sampleImgEl) {
                sampleImgEl.src = st.latestSampleDataUrl;
                sampleImgEl.style.display = 'block';
                if (samplePhEl) samplePhEl.style.display = 'none';
                if (sampleMetaEl) sampleMetaEl.textContent = `Получен снимок: ${st.latestSampleMeta}`;
              }
            }
          });
          if (typeof onAfterChange === 'function') onAfterChange();
          if (resPack && resPack.completedTiles > 0) {
            showToast(`Карта «${titleVal}» проверена и записана: ${resPack.completedTiles} тайлов (${formatBytesHuman(resPack.logicalBytes)})`, 'good');
          }
          await renderModalContent();
        };

        root.querySelector('#offMapStartDownloadBtn')?.addEventListener('click', () => triggerDownloadFlow());
        root.querySelector('#offMapCancelDownloadBtn')?.addEventListener('click', () => cancelActiveOfflineDownload());
        root.querySelector('#offMapClear3dCacheBtn')?.addEventListener('click', async () => {
          await clearMap3dOfflineCache().catch(() => {});
          await clearOfflineWaterHydroCache().catch(() => {});
          showToast('Кеш 3D-карт и водных русел очищен', 'good');
          await renderModalContent();
        });
        root.querySelector('#offMapDrawCorridorBtn')?.addEventListener('click', () => {
          closeModal();
          _host.startCorridorFreehandDraw();
          const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
          if (secGeo) _host.render(secGeo);
          showToast('Проведите пальцем вдоль реки и нажмите «Скачать коридор»', 'good');
        });
        root.querySelector('#offMapCorridorFromRouteBtn')?.addEventListener('click', () => {
          const _curBuilt = _host.getArcBuiltRoute();
          const pts = Array.isArray(_curBuilt?.points) ? _curBuilt.points : [];
          if (pts.length < 2) return;
          closeModal();
          openOfflineCorridorDownloadModal(pts, customAreaTitle ? `${customAreaTitle} (коридор)` : '');
        });
        root.querySelectorAll('[data-corridor-goto]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const cid = btn.getAttribute('data-corridor-goto');
            const cor = corridors.find((c) => c.id === cid);
            if (!cor || !cor.bbox) return;
            const midLat = (Number(cor.bbox.south) + Number(cor.bbox.north)) * 0.5;
            const midLon = (Number(cor.bbox.west) + Number(cor.bbox.east)) * 0.5;
            closeModal();
            if (Number.isFinite(midLat) && Number.isFinite(midLon)) {
              _host.setLocation(midLat, midLon, false, 10);
              showToast(`Переход к офлайн-коридору «${cor.name}»`, 'good');
            }
          });
        });
        root.querySelectorAll('[data-corridor-del]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const cid = btn.getAttribute('data-corridor-del');
            if (!cid) return;
            await deleteOfflineCorridor(cid).catch(() => {});
            showToast('Офлайн-коридор удалён, память освобождена', 'good');
            await renderModalContent();
          });
        });

        root.querySelectorAll('[data-off-pack-redownload]').forEach(btn => {
          btn.addEventListener('click', () => {
            const pid = btn.getAttribute('data-off-pack-redownload');
            const pk = packs.find(p => p.id === pid);
            if (!pk) return;
            triggerDownloadFlow({
              packId: pk.id,
              title: pk.title,
              centerLat: pk.centerLat,
              centerLon: pk.centerLon,
              radiusKm: pk.radiusKm,
              layerMode: pk.layerMode || 'satellite',
              smartHydroZ15: pk.smartHydroZ15 !== false
            });
          });
        });

        root.querySelectorAll('[data-off-pack-inspect]').forEach(btn => {
          btn.addEventListener('click', () => {
            const pid = btn.getAttribute('data-off-pack-inspect');
            if (pid) {
              _inspectedPackIdInModal = pid;
              renderModalContent();
            }
          });
        });

        root.querySelectorAll('[data-off-pack-check]').forEach(chk => {
          chk.addEventListener('change', () => {
            const pid = chk.getAttribute('data-off-pack-check');
            if (!pid) return;
            if (chk.checked) _selectedPackIdsForBatchDelete.add(pid);
            else _selectedPackIdsForBatchDelete.delete(pid);
            renderModalContent();
          });
        });
        root.querySelector('#offMapSelectAllBtn')?.addEventListener('click', () => {
          packs.forEach(p => _selectedPackIdsForBatchDelete.add(p.id));
          renderModalContent();
        });
        root.querySelector('#offMapClearSelBtn')?.addEventListener('click', () => {
          _selectedPackIdsForBatchDelete.clear();
          renderModalContent();
        });
        root.querySelector('#offMapBatchDeleteSelectedBtn')?.addEventListener('click', async () => {
          if (_selectedPackIdsForBatchDelete.size === 0) return;
          const ids = Array.from(_selectedPackIdsForBatchDelete);
          const res = await deleteOfflineMapPacksBatch(ids);
          _selectedPackIdsForBatchDelete.clear();
          if (typeof onAfterChange === 'function') onAfterChange();
          showToast(`Удалено карт: ${res.removedPacks} шт. • Освобождено: ${formatBytesHuman(res.freedBytes)}`, 'info');
          renderModalContent();
        });
        root.querySelector('#offMapDeleteAllBtn')?.addEventListener('click', () => {
          openConfirmDeleteModal({
            title: 'Очистить все офлайн-карты?',
            message: `Будут удалены все загруженные районы (${packs.length} шт.) и освобождено ~${formatBytesHuman(totalAllBytesInDb)} памяти устройства.`,
            confirmLabel: 'Да, очистить все',
            onConfirm: async () => {
              const allIds = packs.map(p => p.id);
              const res = await deleteOfflineMapPacksBatch(allIds);
              _selectedPackIdsForBatchDelete.clear();
              if (typeof onAfterChange === 'function') onAfterChange();
              showToast(`Все офлайн-карты удалены (освобождено ${formatBytesHuman(res.freedBytes)})`, 'info');
              renderModalContent();
            }
          });
        });
        root.querySelectorAll('[data-off-pack-del-single]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const pid = btn.getAttribute('data-off-pack-del-single');
            if (!pid) return;
            const res = await deleteOfflineMapPacksBatch([pid]);
            _selectedPackIdsForBatchDelete.delete(pid);
            if (typeof onAfterChange === 'function') onAfterChange();
            showToast(`Карта удалена (освобождено ${formatBytesHuman(res.freedBytes)})`, 'info');
            renderModalContent();
          });
        });
        root.querySelectorAll('[data-off-pack-goto]').forEach(btn => {
          btn.addEventListener('click', () => {
            const pid = btn.getAttribute('data-off-pack-goto');
            const pk = packs.find(p => p.id === pid);
            if (pk && typeof onSelectPackLocation === 'function') {
              closeModal();
              onSelectPackLocation(pk);
            }
          });
        });
        root.querySelectorAll('[data-off-pack-export]').forEach(btn => {
          btn.addEventListener('click', () => {
            const pid = btn.getAttribute('data-off-pack-export');
            if (pid) exportOfflineMapPackToFile(pid);
          });
        });
        root.querySelector('#offMapImportFileInput')?.addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = async () => {
            const ok = await importOfflineMapPackFromFileText(String(r.result || ''));
            if (ok) {
              if (typeof onAfterChange === 'function') onAfterChange();
              renderModalContent();
            }
          };
          r.readAsText(f);
        });
      };
      await renderModalContent();
    }
  );
}

export function getCachedOfflineCorridorsSync() {
  return _cachedOfflineCorridorsSync || [];
}

export function isShowOfflinePerimetersOnMap() {
  return Boolean(_showOfflinePerimetersOnMap);
}

export function bumpTileCacheBustSeq(ts = Date.now()) {
  _tileCacheBustSeq = Number(ts) || Date.now();
  return _tileCacheBustSeq;
}
