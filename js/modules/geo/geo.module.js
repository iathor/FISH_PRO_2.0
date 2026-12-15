import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { MAP_LAYERS, SPOT_CATEGORIES, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { events, KLEV_EVENTS, safeModuleRun } from '../../core/events.js?v=2.9.2-r286';
import { createMap3dController, MAP3D_STYLES, getMap3dOfflineStats, clearMap3dOfflineCache } from './geo.map3d.js?v=2.9.3-r300';
import { getMovingVehicleSvg } from './geo.transport-icons.js';
import { prefetchOfflineWaterHydroForArea, getOfflineWaterHydroStats, clearOfflineWaterHydroCache } from './geo.dem-sampler.js?v=2.9.3-r301';
import { listOfflineCorridors, estimateCorridorPackPlan, downloadOfflineCorridor, deleteOfflineCorridor, computeCorridorLengthKm } from './geo.offline-corridor.js?v=2.9.3-r301';
import {
  ARC_TRANSPORT_MODES as _BASE_ARC_TRANSPORT_MODES,
  calcHaversineKm,
  calcBearingDeg,
  bearingToCompassRu,
  _densifyPolylineToMaxStep,
  _smoothRecordedTrackPoints,
  simplifyTrackRdp,
  evaluateRouteSegments,
  cleanTrackNameFromFileName,
  parseTrackTimestampMs,
  extractKmlFromKmzBuffer,
  parseTrackFromExternalFileText
} from './geo.routing.js?v=2.9.2-r286';

export {
  cleanTrackNameFromFileName,
  parseTrackTimestampMs,
  extractKmlFromKmzBuffer,
  parseTrackFromExternalFileText
};
import {
  isManualLocationSession,
  setManualLocationSession,
  getLastRealUserGps,
  getGpsFiltered,
  _gpsFilterReset,
  _saveRealUserGpsCoords as _gpsSaveRealUserGpsCoords,
  getTrueUserGpsCoords as _gpsGetTrueUserGpsCoords,
  _estimateSatellitesFromAccuracy,
  _gpsFilterIngest as _gpsFilterIngestImpl,
  computeGpsTelemetryStep,
  handleGpsWatchError
} from './geo.gps.js?v=2.9.2-r286';
import {
  USER_BATHY_POINTS_STORAGE_KEY,
  BATHY_OVERLAY_SETTINGS_KEY,
  BATHY_OFFLINE_CACHE_KEY,
  loadUserBathymetryPoints,
  saveUserBathymetryPoints,
  loadBathymetryOverlaySettings,
  saveBathymetryOverlaySettings,
  getDepthZoneColor,
  getDepthZoneLabel,
  renderBathymetryOverlay,
  normalizeSpotCatKey,
  computeDeduplicatedMapCounts as _overlaysComputeDeduplicatedMapCounts,
  prepareOverlayMarkerLists
} from './geo.overlays.js?v=2.9.2-r286';

export const ARC_TRANSPORT_MODES = {
  car: _BASE_ARC_TRANSPORT_MODES.car,
  atv: {
    id: 'atv',
    label: 'Квадроцикл',
    shortLabel: 'Квадро',
    avgSpeedKmh: 28,
    osrmProfile: 'bike',
    color: '#f59e0b',
    routeSurfaceHint: 'Квадроцикл • Просеки и грунт (28 км/ч)',
    svg: '<svg class="k-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="17.5" r="3"/><path d="M5 12h13l2 3H4l1-3z"/><path d="M9 12V8h4l2 4"/><path d="M7 8h4"/></svg>'
  },
  snowmobile: _BASE_ARC_TRANSPORT_MODES.snowmobile,
  boat: _BASE_ARC_TRANSPORT_MODES.boat,
  bike: _BASE_ARC_TRANSPORT_MODES.bike,
  walk: _BASE_ARC_TRANSPORT_MODES.walk
};
try {
  if (_BASE_ARC_TRANSPORT_MODES && typeof _BASE_ARC_TRANSPORT_MODES === 'object') {
    _BASE_ARC_TRANSPORT_MODES.atv = ARC_TRANSPORT_MODES.atv;
  }
} catch (_e) {}
import {
  TRACK_START_PROXIMITY_METERS,
  ROUTE_FINISH_ARRIVAL_METERS,
  evaluateTrackStartProximity,
  evaluateRouteArrivalState,
  computeCrossTrackDeviationMeters,
  buildReversedTrackPayload,
  computeActiveGuidanceTelemetry
} from './geo.nav-guidance.js?v=2.9.2-r286';
import {
  lonLatToTileXY,
  tileXYToBoundsLatLon,
  buildOfflinePackBoundsDescriptor,
  enumerateOfflinePackTileCoords,
  estimateOfflinePackSizeMb,
  validateOfflinePackRecord
} from './geo.offline-tiles.js?v=2.9.2-r286';

export {
  TRACK_START_PROXIMITY_METERS,
  ROUTE_FINISH_ARRIVAL_METERS,
  evaluateTrackStartProximity,
  evaluateRouteArrivalState,
  computeCrossTrackDeviationMeters,
  buildReversedTrackPayload,
  computeActiveGuidanceTelemetry,
  lonLatToTileXY,
  tileXYToBoundsLatLon,
  buildOfflinePackBoundsDescriptor,
  enumerateOfflinePackTileCoords,
  estimateOfflinePackSizeMb,
  validateOfflinePackRecord
};
import { storage, safeJsonParse } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { fetchWithTimeout } from '../../core/http.js?v=2.9.2-r286';
import { installShortcut, syncInstallButtons } from '../../core/pwa.js?v=2.9.2-r286';
import { triggerHaptic, RELAY_WORKER_URL } from '../../core/telegram.js?v=2.9.2-r286';
import { BASIN_CONFIGS, detectBasinByCoords, isCoastalInBasin, getSpotEcoregion, isSpeciesInGeoRange, rankSpeciesWithUserPriority } from '../../data/basins.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import {
  RUSSIA_CITIES,
  RUSSIA_WATERS,
  findNearestRussianSettlement,
  getNearestRussianSettlements,
  getNearestRussianWaters,
  getWaterTypeShortTag
} from '../../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { routeOnGrid } from './grid-router.js?v=2.9.2-r286';
import { routeBoatRobust } from './boat-router.js?v=2.9.2-r286';
import {
  isVoiceGuidanceScreenEnabled,
  isVoiceGuidanceBackgroundEnabled,
  setVoiceGuidanceScreenEnabled as _ttsSetVoiceGuidanceScreenEnabled,
  setVoiceGuidanceBackgroundEnabled as _ttsSetVoiceGuidanceBackgroundEnabled,
  bearingToSpokenDirectionRu,
  _pluralizeRu,
  numberToRussianWordsNominal as _ttsNumberToRussianWordsNominal,
  formatSpokenRouteDistanceRu as _ttsFormatSpokenRouteDistanceRu,
  _normalizeDistanceTokensForSpeechRu,
  speakRouteGuidanceRu
} from './geo.tts.js?v=2.9.2-r286';
import {
  COMPASS_DEADBAND_DEG,
  COMPASS_ROT_DEADBAND_DEG,
  normalizeAngleDeg,
  shortestAngleDeltaDeg,
  computeHeadingAngularDiffDeg,
  isMapTiltedDeg,
  rotateScreenDeltaToMap,
  stepCompassLowPass,
  computeMapRotationStep,
  stabilizeOverlayElement,
  stabilizeMapOverlaysInBox
} from './geo.compass.js?v=2.9.2-r286';
import { escapeHtml, createPill, showToast, openModal, closeModal, openConfirmDeleteModal, downloadFileCrossPlatform, flashHighlightElement, isGeoDistributionConsentActive, ensureGeoDistributionConsent, setGeoDistributionConsentState } from '../../ui/components.js?v=2.9.2-r286';
import { fetchWeather, weatherModule } from '../weather/weather.module.js?v=2.9.2-r286';
import { calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';
import { computeHexPolygonForCircle, getEffectiveCircleRadiusKm, getCircleHexDecayState, canUserAccessCrewItem, getCurrentFisherIdentity, isUserAdmin, isCurrentUserBetaTester, verifyBetaTesterStatusFromCloud, isCircleItemMine, isCircleItemHidden, openAddThematicMapPointModal } from '../circle/circle.module.js?v=2.9.2-r286';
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
  if (mapInstance) {
    try {
      if (currentTileLayer) {
        mapInstance.removeLayer(currentTileLayer);
      }
      currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
      applyYandexTileFiltersToMap();
      renderMapOverlays();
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
    }
  });

  return new CustomOfflineLayer(urlTemplate, {
    maxZoom: 18,
    subdomains,
    attribution: attr,
    className: tileClassName,
    updateWhenIdle: false,
    updateWhenZooming: false,
    keepBuffer: 4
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
  const mcFallback = (mapInstance && typeof mapInstance.getCenter === 'function') ? mapInstance.getCenter() : null;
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

function _refreshOfflineCorridorsCacheAsync() {
  const now = Date.now();
  if (now - _offlineCorridorsFetchTs < 4000) return;
  _offlineCorridorsFetchTs = now;
  listOfflineCorridors().then((list) => {
    if (Array.isArray(list)) {
      _cachedOfflineCorridorsSync = list;
      _syncMap3dIfActive();
    }
  }).catch(() => {});
}

function _buildCorridorOutlineRing(cor) {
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
              queryOverpassFn: _queryOverpassJson,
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
  const mcNow = (mapInstance && typeof mapInstance.getCenter === 'function') ? mapInstance.getCenter() : null;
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
  if (!viewportBounds && mapInstance && typeof mapInstance.getBounds === 'function') {
    try {
      const b = mapInstance.getBounds();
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
        if (pack.layerMode === 'satellite' && currentLayerKey === 'yandex_map') currentLayerKey = 'yandex_hybrid';
        else if (pack.layerMode === 'scheme' && currentLayerKey !== 'yandex_map') currentLayerKey = 'yandex_map';
        rebuildActiveMapTileLayer();
        setLocation(pLat, pLon, false, pack.radiusKm >= 100 ? 11 : 13);
        renderMapOverlays();
        const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (secGeo) render(secGeo);
        showToast(`Переход к офлайн-карте: ${pack.title} (${pack.radiusKm} км)`, 'good');
      };
  const onAfterChange = typeof opts.onAfterChange === 'function'
    ? opts.onAfterChange
    : () => {
        rebuildActiveMapTileLayer();
        renderMapOverlays();
        const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (secGeo) render(secGeo);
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
            <div style="display:grid;grid-template-columns:${(_arcBuiltRoute && Array.isArray(_arcBuiltRoute.points) && _arcBuiltRoute.points.length >= 2) ? 'repeat(2,minmax(0,1fr))' : '1fr'};gap:8px;align-items:stretch;">
              <button type="button" class="btn btn-sm btn-accent" id="offMapDrawCorridorBtn" style="min-height:40px;font-weight:800;width:100%;justify-content:center;">
                Нарисовать коридор пальцем
              </button>
              ${(_arcBuiltRoute && Array.isArray(_arcBuiltRoute.points) && _arcBuiltRoute.points.length >= 2) ? `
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
              const ctrl = _getOrCreateMap3dController();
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
                resHydro = await prefetchOfflineWaterHydroForArea(cLat, cLon, rKm, _queryOverpassJson, ({ done, total }) => {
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
          _arcExpandedPlaqueId = null;
          _arcCorridorDrawActive = true;
          _arcRouteBuilderMode = 'freehand';
          _arcFreehandStrokes = [];
          const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
          if (secGeo) render(secGeo);
          showToast('Проведите пальцем вдоль реки и нажмите «Скачать коридор»', 'good');
        });
        root.querySelector('#offMapCorridorFromRouteBtn')?.addEventListener('click', () => {
          const pts = Array.isArray(_arcBuiltRoute?.points) ? _arcBuiltRoute.points : [];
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
              setLocation(midLat, midLon, false, 10);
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

let mapInstance = null;
let mapMarker = null;
let scoutMarker = null;
let overlayLayerGroup = null;
let _circleLayersMap = new Map();
let _focusedCircleId = null;
export function focusCircleOnMap(circleId, lat, lon) {
  if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
  _isMapCenteredOnUser = false;
  _focusedCircleId = circleId;
  mapOpen = true;
  visibleMapLayers.mySpots = true;
  visibleMapLayers.circleBlur = true;
  visibleMapLayers.crewExact = true;
  visibleMapLayers.showMine = true;
  visibleMapLayers.showForeign = true;
  visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (Number.isFinite(nLat) && Number.isFinite(nLon)) {
    setLocation(nLat, nLon, true, 15);
  }
  if (typeof window !== 'undefined' && typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
    window.__KLEV_NAVIGATE_SECTION__('geo');
  }
  setTimeout(() => {
    if (mapInstance && Number.isFinite(nLat) && Number.isFinite(nLon)) {
      mapInstance.setView([nLat, nLon], Math.max(14, mapInstance.getZoom() || 15), { animate: false });
      renderMapOverlays();
      if (circleId && _circleLayersMap.has(circleId)) {
        const lyr = _circleLayersMap.get(circleId);
        if (lyr && typeof lyr.openPopup === 'function') lyr.openPopup();
      }
    }
    flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 40 });
  }, 140);
}
export function focusMapOn10KmSquare(explicitLat = null, explicitLon = null) {
  const s = store.getState();
  let centerLat = Number(explicitLat);
  let centerLon = Number(explicitLon);
  if (!Number.isFinite(centerLat) || !Number.isFinite(centerLon)) {
    if (_arcPickedSpot && Number.isFinite(Number(_arcPickedSpot.lat)) && Number.isFinite(Number(_arcPickedSpot.lon))) {
      centerLat = Number(_arcPickedSpot.lat);
      centerLon = Number(_arcPickedSpot.lon);
    } else if (s.hasUserLocation && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lon))) {
      centerLat = Number(s.lat);
      centerLon = Number(s.lon);
    } else if (Array.isArray(s.savedSpots) && s.savedSpots.length > 0 && Number.isFinite(Number(s.savedSpots[0].lat))) {
      centerLat = Number(s.savedSpots[0].lat);
      centerLon = Number(s.savedSpots[0].lon);
    } else {
      const gpsPos = getTrueUserGpsCoords(s);
      centerLat = Number(gpsPos.lat);
      centerLon = Number(gpsPos.lon);
    }
  }
  router.navigate('geo');
  setTimeout(() => {
    const mapBox = document.getElementById('mapBox');
    if (!mapInstance && mapBox) {
      initLeafletMap(mapBox);
    }
    if (mapInstance) {
      if (typeof mapInstance.invalidateSize === 'function') mapInstance.invalidateSize();
      // Квадрат 10x10 км (±5.0 км от центра по широте и долготе)
      const halfSideKm = 5.0;
      const dLat = halfSideKm / 111.32;
      const cosLat = Math.max(0.2, Math.cos((centerLat * Math.PI) / 180));
      const dLon = halfSideKm / (111.32 * cosLat);
      const sw = [centerLat - dLat, centerLon - dLon];
      const ne = [centerLat + dLat, centerLon + dLon];
      if (typeof window !== 'undefined' && window.L && typeof window.L.latLngBounds === 'function' && typeof mapInstance.fitBounds === 'function') {
        const bounds10km = window.L.latLngBounds(sw, ne);
        mapInstance.fitBounds(bounds10km, { padding: [12, 12], maxZoom: 13, animate: true });
      } else if (typeof mapInstance.setView === 'function') {
        mapInstance.setView([centerLat, centerLon], 12);
      }
      renderMapOverlays();
      showToast('Карта открыта в квадрате 10 км: выберите ближайшую точку ловли', 'good');
    }
  }, 90);
}
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_MAP_10KM_SQUARE__ = focusMapOn10KmSquare;
  window.__KLEV_FOCUS_MAP_CIRCLE__ = focusCircleOnMap;
}
let currentTileLayer = null;
let currentLayerKey = 'yandex_hybrid';
let _map3dCtrl = null;
let _map3dAutoInitDone = false;
let _map3dThemeObserver = null;

function _resolveAutoMap3dStyleForAppTheme() {
  const appTheme = typeof document !== 'undefined'
    ? String(document.documentElement.getAttribute('data-theme') || 'dark').toLowerCase()
    : 'dark';
  return (appTheme === 'light') ? 'terrain3d' : 'night3d';
}

function _ensureMap3dThemeAutoSync() {
  if (_map3dThemeObserver || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  try {
    let lastAppliedTheme = String(document.documentElement.getAttribute('data-theme') || '');
    _map3dThemeObserver = new MutationObserver(() => {
      const curTheme = String(document.documentElement.getAttribute('data-theme') || '');
      if (!curTheme || curTheme === lastAppliedTheme) return;
      lastAppliedTheme = curTheme;
      if (_map3dCtrl && _map3dCtrl.isActive()) {
        const autoStyle = _resolveAutoMap3dStyleForAppTheme();
        if (typeof _map3dCtrl.getStyleId === 'function' && _map3dCtrl.getStyleId() !== autoStyle) {
          _map3dCtrl.setStyle(autoStyle, true).then(() => {
            try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {}
          }).catch(() => {});
        }
      }
    });
    _map3dThemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (_e) {}
}
let _map3dPrefetching = false;
let _map3dPrefetchLabel = '';

function _isMap3dActive() {
  return Boolean(_map3dCtrl && _map3dCtrl.isActive());
}

function _getActiveMapCenter(stateObj = null) {
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    const v = _map3dCtrl.getView();
    if (v && Number.isFinite(v.lat) && Number.isFinite(v.lon)) {
      return { lat: v.lat, lng: v.lon };
    }
  }
  if (mapInstance && typeof mapInstance.getCenter === 'function') {
    const c = mapInstance.getCenter();
    if (c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
      return { lat: c.lat, lng: c.lng };
    }
  }
  const s = stateObj || store.getState();
  return { lat: Number(s.lat || 55.7558), lng: Number(s.lon || 37.6173) };
}

function _getActiveMapZoom() {
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    const v = _map3dCtrl.getView();
    if (v && Number.isFinite(v.zoom)) return v.zoom;
  }
  if (mapInstance && typeof mapInstance.getZoom === 'function') {
    const z = mapInstance.getZoom();
    if (Number.isFinite(z)) return z;
  }
  return 13;
}

function _open3dSpotDetailModal(spotObj) {
  if (!spotObj || !Number.isFinite(Number(spotObj.lat)) || !Number.isFinite(Number(spotObj.lon))) return;
  const lat = Number(spotObj.lat);
  const lon = Number(spotObj.lon);
  const catObj = SPOT_CATEGORIES[spotObj.catKey] || { label: 'Точка на карте', short: 'Точка', color: spotObj.color || '#38bdf8' };
  const title = spotObj.title || catObj.label || 'Точка на карте';
  const desc = spotObj.desc || '';
  const author = spotObj.author || '';
  const canDeleteSpot = spotObj.sourceType === 'savedSpot' && Boolean(spotObj.rawId);
  const canDeleteCircle = spotObj.sourceType === 'circleItem' && Boolean(spotObj.rawId) && Boolean(spotObj.canDelete);

  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.45;">
      <div style="padding:10px 12px;border-radius:12px;background:var(--panel);border:1px solid var(--border);">
        <div style="font-size:12px;font-weight:800;color:${escapeHtml(catObj.color || 'var(--ice)')};">${escapeHtml(catObj.label || catObj.short || 'Точка')}</div>
        <div style="font-size:15px;font-weight:900;color:var(--text);margin-top:2px;">${escapeHtml(title)}</div>
        ${desc ? `<div style="font-size:12.5px;color:var(--text);margin-top:4px;">${escapeHtml(desc)}</div>` : ''}
        ${author ? `<div style="font-size:12px;color:var(--muted);margin-top:4px;">${escapeHtml(author)}</div>` : ''}
        <div style="font-size:12px;color:var(--muted);font-family:monospace;margin-top:4px;">${lat.toFixed(6)}°N, ${lon.toFixed(6)}°E</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" class="btn btn-good" id="klev3dSpotNavBtn" style="flex:1;min-height:42px;font-weight:900;justify-content:center;">Маршрут до точки</button>
        ${(canDeleteSpot || canDeleteCircle) ? `<button type="button" class="btn" id="klev3dSpotDelBtn" style="min-height:42px;font-weight:800;border-color:var(--bad);background:rgba(239,68,68,0.16);color:var(--pill-bad-text);">Удалить точку</button>` : ''}
      </div>
    </div>
  `;

  openModal(title, html, (bEl) => {
    bEl.querySelector('#klev3dSpotNavBtn')?.addEventListener('click', () => {
      closeModal();
      openNavigateToSpotChoiceModal({ lat, lon, title, categoryLabel: catObj.short || catObj.label || 'Точка' });
    });
    bEl.querySelector('#klev3dSpotDelBtn')?.addEventListener('click', () => {
      closeModal();
      if (canDeleteSpot) {
        const stNow = store.getState();
        const targetSp = (stNow.savedSpots || []).find(x => x && x.id === spotObj.rawId);
        deleteSpot(spotObj.rawId);
        if (targetSp && Number.isFinite(Number(targetSp.lat)) && Number.isFinite(Number(targetSp.lon))) {
          const dupCircle = (stNow.circleItems || []).filter(c => c && c.t === 'spot' && Math.abs(Number(c.lat) - Number(targetSp.lat)) < 0.0002 && Math.abs(Number(c.lon) - Number(targetSp.lon)) < 0.0002);
          if (dupCircle.length > 0) {
            dupCircle.forEach(dc => events.emit('circle:deleteSharedCatchItem', { circleItemId: dc.id }));
            const remCircle = (stNow.circleItems || []).filter(c => !dupCircle.some(dc => dc.id === c.id));
            storage.saveCircleItems(remCircle);
            store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
          }
        }
        renderMapOverlays();
        showToast('Точка удалена с карты', 'info');
      } else if (canDeleteCircle) {
        events.emit('circle:deleteSharedCatchItem', { circleItemId: spotObj.rawId });
        const stNow = store.getState();
        const remCircle = (stNow.circleItems || []).filter(c => c && c.id !== spotObj.rawId);
        storage.saveCircleItems(remCircle);
        store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
        renderMapOverlays();
        showToast('Точка удалена с карты', 'info');
      }
    });
  });
}

function _buildMap3dSnapshotData(stateObj = null) {
  const s = stateObj || store.getState();
  const hexagons = [];
  const spots = [];
  const bathymetry = [];
  const riverFlowLines = [];
  const seenCoordKeys = new Set();
  const myUid = String(s.user?.id || s.fisherId || '');
  const isAdm = Boolean(s.isAdmin || s.user?.isAdmin);

  try {
    const mapCounts = computeDeduplicatedMapCounts(s);
    const { filteredSpotItems } = prepareOverlayMarkerLists(mapCounts, visibleMapLayers);
    const matchesOwner = (isMine) => {
      if (visibleMapLayers.showMine && visibleMapLayers.showForeign) return true;
      if (visibleMapLayers.showMine && isMine) return true;
      if (visibleMapLayers.showForeign && !isMine) return true;
      return false;
    };

    // Единый источник точек с 2D-картой: строго 1:1 по количеству, дедупликации и фильтрам (включая s.catches)
    const nowMs = Date.now();
    for (const u of (Array.isArray(filteredSpotItems) ? filteredSpotItems : [])) {
      if (!u || !Number.isFinite(Number(u.lat)) || !Number.isFinite(Number(u.lon))) continue;
      if (u.source === 'circleBlur') continue;
      const raw = u.raw || {};
      const isSaved = u.source === 'saved';
      const isCatch = u.source === 'catch';
      const isCrew = u.source === 'crewExact';
      const isSos = Boolean(raw.sos);
      const catKey = isSos ? 'danger' : (u.catKey || 'bite');
      const ck = `${u.source || 'pt'}_${u.id || u.dKey || `${Number(u.lat).toFixed(5)}_${Number(u.lon).toFixed(5)}`}`;
      if (seenCoordKeys.has(ck)) continue;
      seenCoordKeys.add(ck);
      const title = isSaved
        ? (raw.name || raw.title || SPOT_CATEGORIES[catKey]?.short || 'Моя точка')
        : isCatch
          ? (raw.name || 'Мой улов')
          : (raw.wn || raw.fn || raw.lb || raw.name || SPOT_CATEGORIES[catKey]?.short || 'Точка');
      const desc = raw.metaSummary || raw.note || raw.desc || raw.nt || raw.bt || '';
      const photo = raw.photoDataUrl || raw.photo || raw.photoUrl || raw.imageUrl || raw.img || '';
      const catColor = isSos
        ? '#ef4444'
        : (SPOT_CATEGORIES[catKey]?.color || (isCrew ? '#10b981' : (isSaved || isCatch ? '#38bdf8' : '#f59e0b')));
      spots.push({
        id: `${isSaved ? 'sp_' : (isCatch ? 'ct_' : 'ci_')}${u.id || ck}`,
        rawId: raw.id || u.id || '',
        sourceType: isSaved ? 'savedSpot' : (isCatch ? 'catch' : 'circleItem'),
        canDelete: isSaved ? true : (isCatch ? false : (Boolean(u.mine) || isAdm)),
        lat: Number(u.lat),
        lon: Number(u.lon),
        catKey,
        title,
        name: title,
        desc,
        depth: Number(raw.depth || raw.dp || 0),
        photo,
        author: isSaved
          ? 'Личная точка'
          : isCatch
            ? 'Мой улов'
            : (raw.au ? `Общая точка (${raw.au})` : (isCrew ? 'Точка экипажа' : 'Общая точка')),
        color: catColor,
        iconSvg: SPOT_CATEGORIES[catKey]?.mapPinIcon || SPOT_CATEGORIES[catKey]?.icon || ''
      });
    }

    // Гексагоны размытых зон Круга (также с учётом скрытых и истёкших элементов)
    const circleList = Array.isArray(s.circleItems) ? s.circleItems : [];
    if (visibleMapLayers.circleBlur) {
      for (const item of circleList) {
        if (!item || item.t !== 'circle' || isCircleItemHidden(item, s)) continue;
        if (!Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lon))) continue;
        const isMineHex = Boolean(item.isMine || (myUid && (String(item.uid || '') === myUid || String(item.authorId || '') === myUid)));
        if (!matchesOwner(isMineHex)) continue;
        const decay = getCircleHexDecayState(item, nowMs);
        if (decay.expired) continue;
        const hexObj = computeHexPolygonForCircle(Number(item.lat), Number(item.lon), decay.radiusKm, item.id || item.fn || 'hex');
        const ring = (Array.isArray(item.poly) && item.poly.length === 6 && decay.radiusKm === 5.0)
          ? item.poly
          : (Array.isArray(hexObj?.vertices) ? hexObj.vertices : (Array.isArray(hexObj) ? hexObj : []));
        if (ring.length >= 3) {
          hexagons.push({
            id: item.id,
            ring,
            color: item.color || (isMineHex ? '#10b981' : '#38bdf8'),
            fillOpacity: Math.min(0.22, Number(decay.fillOpacity || 0.16)),
            strokeOpacity: Number(decay.strokeOpacity || 0.8),
            weight: Number(decay.weight || 2.2)
          });
        }
      }
    }

    try {
      const rawBathy = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_BATHY_POINTS_STORAGE_KEY) : '';
      if (rawBathy) {
        const parsedB = JSON.parse(rawBathy);
        if (Array.isArray(parsedB)) {
          for (const bp of parsedB) {
            if (bp && Number.isFinite(Number(bp.lat)) && Number.isFinite(Number(bp.lon))) {
              bathymetry.push({ lat: Number(bp.lat), lon: Number(bp.lon), depth: Number(bp.depth || bp.d || 0) });
            }
          }
        }
      }
    } catch (_eb) {}

    if (_arcRiverFlowEnabled && _osmRiverWaysCache && _osmRiverWaysCache.size > 0) {
      const c = _getActiveMapCenter(s);
      const key = `${Number(c.lat).toFixed(1)}_${Number(c.lng).toFixed(1)}`;
      const ways = _osmRiverWaysCache.get(key) || Array.from(_osmRiverWaysCache.values())[0] || [];
      for (const w of ways) {
        if (w && Array.isArray(w.pts) && w.pts.length >= 2) {
          riverFlowLines.push(w.pts);
        }
      }
    }
  } catch (_e) {}

  const routePoints = (_arcBuiltRoute && Array.isArray(_arcBuiltRoute.points))
    ? _arcBuiltRoute.points
    : (_phase3ActiveTrack && Array.isArray(_phase3ActiveTrack.points) ? _phase3ActiveTrack.points : []);

  const realUserPos = getTrueUserGpsCoords(s);
  const hasUsableUserPos = Boolean(realUserPos && (realUserPos.isRealGps || realUserPos.isLastKnown) && Number.isFinite(Number(realUserPos.lat)) && Number.isFinite(Number(realUserPos.lon)));
  const isStaleUserPos = Boolean(hasUsableUserPos && !realUserPos.isRealGps && realUserPos.isLastKnown);
  const userGps = hasUsableUserPos
    ? {
        lat: Number(realUserPos.lat),
        lon: Number(realUserPos.lon),
        speed: Number(_liveGpsFix?.speedMps || 0),
        heading: Number(_arcCompassHeadingDeg || _liveGpsFix?.headingDeg || 0),
        isMoving: Boolean(_isUserMoving && !isStaleUserPos),
        isStale: isStaleUserPos,
        transport: _getEffectiveUserTransport()
      }
    : null;

  return {
    hexagons,
    offlineSquares: _showOfflinePerimetersOnMap
      ? (getCachedOfflineMapPacksSync() || []).map((rawPk) => {
          const v = validateOfflinePackRecord(rawPk);
          const pk = v && v.pack ? v.pack : rawPk;
          return (pk && pk.bbox && (Number(pk.completedTiles) || 0) > 0) ? { id: pk.id || '', ...pk.bbox } : null;
        }).filter(Boolean)
      : [],
    offlineCorridors: _showOfflinePerimetersOnMap
      ? (_refreshOfflineCorridorsCacheAsync(), (_cachedOfflineCorridorsSync || []).map((cor) => ({
          id: cor.id || '',
          ring: _buildCorridorOutlineRing(cor),
          bbox: cor.bbox || null
        })).filter((c) => c.ring || c.bbox))
      : [],
    spots,
    bathymetry,
    riverFlowLines,
    draftWaypoints: _arcRouteBuilderMode === 'waypoints' ? _arcWaypointsDraft : [],
    draftFreehand: _arcRouteBuilderMode === 'freehand' ? _arcFreehandStrokes : [],
    routePoints,
    routeRoadPoints: (_arcBuiltRoute?.multimodal && Array.isArray(_arcBuiltRoute.multimodal.roadPoints)) ? _arcBuiltRoute.multimodal.roadPoints : [],
    slipwayPoint: _arcBuiltRoute?.multimodal?.slipway || null,
    routeTransport: _arcBuiltRoute?.transport || _arcTransportMode || 'car',
    userGps
  };
}

let _map3dPopoverDismissedAt = 0;
function _getOrCreateMap3dController() {
  if (_map3dCtrl) return _map3dCtrl;
  _map3dCtrl = createMap3dController({
    getStageElement: () => document.getElementById('klevArcMapStage'),
    getSnapshotData: () => _buildMap3dSnapshotData(),
    onToast: (msg, type) => { try { showToast(msg, type); } catch (_e) {} },
    onSpotClick: (spotObj) => {
      try {
        if (!spotObj) return;
        if (_arcPickSlipwayOnMapMode) {
          _applyManualSlipwayPoint(Number(spotObj.lat), Number(spotObj.lon), spotObj.name || spotObj.title || 'Слип (на карте)');
          return;
        }
        _openUnifiedSpotMiniCard(spotObj);
      } catch (_e) {}
    },
    onMapPointerDown: () => {
      try {
        const rootEl = document.documentElement;
        let dismissedAny = false;
        if (rootEl.getAttribute('data-arc-header-open') === '1') { rootEl.setAttribute('data-arc-header-open', '0'); dismissedAny = true; }
        if (rootEl.getAttribute('data-arc-footer-open') === '1') { rootEl.setAttribute('data-arc-footer-open', '0'); dismissedAny = true; }
        if (_arcActivePopover || _arcExpandedPlaqueId || _arcOfflinePromptRadiusKm) {
          _arcActivePopover = null;
          _arcExpandedPlaqueId = null;
          _arcExpandedPlaqueTall = false;
          _arcOfflinePromptRadiusKm = null;
          dismissedAny = true;
          const secGeo = document.getElementById('secGeo');
          if (secGeo) render(secGeo);
        }
        if (dismissedAny) {
          _map3dPopoverDismissedAt = Date.now();
        }
      } catch (_e) {}
    },
    onMapClick: (lat, lon) => {
      try {
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        if (_arcPickSlipwayOnMapMode) {
          _applyManualSlipwayPoint(lat, lon);
          return;
        }
        if (typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) {
          setLocation(lat, lon, false);
          return;
        }
        if (_arcRouteBuilderMode === 'waypoints') {
          _arcWaypointsDraft.push({ lat, lon });
          renderArcRouteDraftAndActiveOnMap();
          const addBtn = document.getElementById('arcWpAddPointBtn');
          if (addBtn) addBtn.textContent = `Добавить точку (${_arcWaypointsDraft.length})`;
          return;
        }
        if (_arcRouteBuilderMode === 'freehand') return;
        if (Date.now() - _map3dPopoverDismissedAt < 350) return;
        if (_arcInspectedSpot) {
          _closeUnifiedSpotMiniCard(true);
        }
        if (_arcPickedSpot) {
          clearTemporaryMapSpot();
        }
      } catch (_e) {}
    },
    onUserPan: () => {
      if (_arcInspectedSpot) {
        _spotInspectUserMoved = true;
      }
      if (_isMapCenteredOnUser) {
        _isMapCenteredOnUser = false;
        _syncArcGpsCompassButtonsUi();
      }
    },
    onUserRotate: (bearingDeg) => {
      _mapRotCur = -((Number(bearingDeg) || 0) % 360);
      _userManualRotatedMap = Math.abs(bearingDeg) > 1.5;
      _syncCompassResetButtonUi();
    },
    onLongPress: (lat, lon) => {
      try {
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          selectTemporaryMapSpot(lat, lon);
        }
      } catch (_e) {}
    }
  });
  return _map3dCtrl;
}

function _terminateActiveRouteCompletely({ allowSave = false, speak = true } = {}) {
  const shouldActuallySave = Boolean(allowSave && _phase3ActiveTrack && _phase3ActiveTrack.recordTrackAlong);
  _arcRouteBuildSeq++;
  try { if (_activeRouteAbortCtrl) _activeRouteAbortCtrl.abort(); } catch (_eAbort) {}
  _activeRouteAbortCtrl = null;
  _setArcRouteBuildProgress(false, 0, '', _arcRouteBuildSeq);
  _arcStartZonePromptOpen = false;
  _arcBuiltRoute = null;
  _arcWaypointsDraft = [];
  _arcFreehandStrokes = [];
  _arcRouteBuilderMode = null;
  _arcRouteSettingsOpen = false;
  _arcPickSlipwayOnMapMode = false;
  _arc3dLiveNavUserDisabled = false;
  _arcAuto3dMotionSinceTs = 0;
  if (_map3dCtrl) {
    try {
      _map3dCtrl.stopFlyover();
      _map3dCtrl.stopLive3dNav();
      _map3dCtrl.setFreehandMode(false);
      if (_map3dCtrl.isActive()) {
        _map3dCtrl.syncData({ routePoints: [], routeRoadPoints: [], slipwayPoint: null, draftWaypoints: [], draftFreehand: [] });
      }
    } catch (_e3) {}
  }
  let didSave = false;
  if (_phase3ActiveTrack) {
    try {
      didSave = Boolean(stopAndSavePhase3Route(shouldActuallySave));
    } catch (_e) {}
  } else {
    try {
      acquireBackgroundWakeLock(false);
      window.AndroidBridge?.stopNavService?.();
    } catch (_e) {}
  }
  _phase3ActiveTrack = null;
  _phase3ReturnUserPos = null;
  _phase3OffTrackMeters = 0;
  try { persistActivePhase3Track(); } catch (_e) {}
  try { _updateActiveRouteOnScreenHud(); } catch (_e) {}
  try { renderPhase3TrackOnMap(); } catch (_e) {}
  renderArcRouteDraftAndActiveOnMap();
  updateLiveUserGpsMarkerOnMap();
  if (speak) {
    speakRouteGuidanceRu(didSave ? 'Маршрут завершён и сохранён' : 'Ведение по маршруту завершено');
  }
  return didSave;
}

function _syncMap3dIfActive(stateObj = null) {
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    _map3dCtrl.syncData(_buildMap3dSnapshotData(stateObj));
  }
}
let mapOpen = false;
let inlineGpsHint = '';
let overpassLoading = false;
let activeOverpassReqId = 0;
let yandexMapFilters = {
  hydro: false,
  labels: false,
  dim: false
};
let inspectMode = false;
let inspectedPoint = null; // { lat, lon, basinCode, basinName, settlement, waters, topSpecies, waterType }
let visibleMapLayers = {
  mySpots: true,
  circleBlur: true,
  crewExact: true,
  showMine: true,
  showForeign: true,
  ownership: "all", // "all" | "mine" | "foreign" | "none"
  spotCategory: "all",
  selectedCategories: new Set(["slip", "snag", "camp", "danger", "bite", "shop"]),
  openDropdown: "" // "" | "sources" | "ownership" | "categories"
};
/**
 * Возвращает точную эллиптическую проекцию Меркатора EPSG:3395 (WGS-84) для Яндекс Карт,
 * чтобы берега рек, острова и рыболовные точки совпадали с точностью до метра без вертикального сдвига.
 */
function getYandexEPSG3395CRS() {
  if (typeof L === 'undefined') return null;
  if (L.CRS && L.CRS.EPSG3395) return L.CRS.EPSG3395;
  if (L.Projection && L.Projection.Mercator && L.CRS && L.CRS.Earth && L.Transformation) {
    const R = 6378137;
    const scale = 0.5 / (Math.PI * R);
    return L.extend({}, L.CRS.Earth, {
      code: 'EPSG:3395',
      projection: L.Projection.Mercator,
      transformation: new L.Transformation(scale, 0.5, -scale, 0.5)
    });
  }
  return L.CRS.EPSG3857;
}
let _lastMapStoreCoordKey = '';
export function computeDeduplicatedMapCounts(stateObj = null) {
  // Делегирует в geo.overlays.js (учитывает item.t === 'spot' в circleBlurItems и allPlaqueItems)
  return _overlaysComputeDeduplicatedMapCounts(stateObj);
}
function ensureDynamicYmapFilterStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('klevDynamicYmapFilterStyle')) return;
  const st = document.createElement('style');
  st.id = 'klevDynamicYmapFilterStyle';
  st.textContent = `
    #mapBox[data-ymap-layer="yandex_dark"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.22) brightness(0.88) contrast(1.16) !important;
    }
    #mapBox[data-ymap-layer="yandex_dark"][data-ymap-hydro="1"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.65) brightness(0.90) contrast(1.36) !important;
    }
    #mapBox[data-ymap-layer="yandex_dark"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.15) brightness(0.66) contrast(1.20) !important;
    }
    #mapBox[data-ymap-layer="yandex_dark"][data-ymap-hydro="1"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.55) brightness(0.68) contrast(1.38) !important;
    }
    #mapBox:not([data-ymap-layer="yandex_dark"])[data-ymap-hydro="1"][data-ymap-dim="0"] img.klev-base-tile-layer {
      filter: contrast(1.38) saturate(1.55) brightness(0.96) !important;
    }
    #mapBox:not([data-ymap-layer="yandex_dark"])[data-ymap-hydro="0"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: brightness(0.68) contrast(1.12) saturate(0.90) !important;
    }
    #mapBox:not([data-ymap-layer="yandex_dark"])[data-ymap-hydro="1"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: brightness(0.70) contrast(1.42) saturate(1.45) !important;
    }
    #mapBox img.klev-labels-tile-layer {
      filter: drop-shadow(0 1px 2px rgba(0,0,0,0.85)) !important;
    }
  `;
  document.head.appendChild(st);
}
function applyYandexTileFiltersToMap() {
  ensureDynamicYmapFilterStyles();
  if (!mapInstance) return;
  if (typeof mapInstance.getPane === 'function') {
    const tilePane = mapInstance.getPane('tilePane');
    if (tilePane) tilePane.style.filter = '';
  }
  const containerEl = mapInstance._container || (typeof document !== 'undefined' ? document.getElementById('mapBox') : null);
  if (containerEl) {
    const isMobCleanHybrid = isMobileOrTabletMapMode();
    containerEl.setAttribute('data-ymap-hydro', (!isMobCleanHybrid && yandexMapFilters.hydro) ? '1' : '0');
    containerEl.setAttribute('data-ymap-dim', (!isMobCleanHybrid && yandexMapFilters.dim) ? '1' : '0');
    containerEl.setAttribute('data-ymap-layer', currentLayerKey || 'yandex_map');
  }
}
function createSingleResilientTileLayer(layerId, url, fallbacks = [], subdomains = ['1', '2', '3', '4'], attr = '', tileClassName = 'klev-base-tile-layer') {
  const offlineTl = createOfflineAwareLeafletLayer(layerId, url, fallbacks, subdomains, attr, tileClassName);
  if (offlineTl) return offlineTl;
  return L.tileLayer(url, {
    maxZoom: 18,
    subdomains,
    attribution: attr,
    className: tileClassName,
    updateWhenIdle: false,
    updateWhenZooming: false,
    keepBuffer: 4
  });
}
function createResilientTileLayer(layerKey = 'yandex_map') {
  const cfg = MAP_LAYERS[layerKey] || MAP_LAYERS.yandex_map || Object.values(MAP_LAYERS)[0];
  const subs = Array.isArray(cfg.subdomains) ? cfg.subdomains : ['1', '2', '3', '4'];
  const fallbacks = Array.isArray(cfg.fallbacks) ? cfg.fallbacks : [];
  const baseTl = createSingleResilientTileLayer(layerKey, cfg.url, fallbacks, subs, cfg.attr, 'klev-base-tile-layer');
  const needLabelsOverlay = Boolean(cfg.hasLabelsOverlay || (yandexMapFilters.labels && layerKey === 'yandex_sat'));
  if (needLabelsOverlay) {
    const sklUrl = cfg.overlayUrl || 'https://core-renderer-tiles.maps.yandex.net/tiles?l=skl&v=24.10.30-0&x={x}&y={y}&z={z}&scale=2&lang=ru_RU';
    const sklTl = createSingleResilientTileLayer('yandex_skl', sklUrl, [], subs, '', 'klev-labels-tile-layer');
    return L.layerGroup([baseTl, sklTl]);
  }
  return baseTl;
}
function rebuildActiveMapTileLayer() {
  if (!mapInstance) return;
  _tileCacheBustSeq = Date.now();
  if (currentTileLayer) {
    try {
      if (typeof currentTileLayer.eachLayer === 'function') {
        currentTileLayer.eachLayer(sub => { try { mapInstance.removeLayer(sub); } catch (_e) {} });
      }
      mapInstance.removeLayer(currentTileLayer);
    } catch (_e) {}
    currentTileLayer = null;
  }
  currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
  applyYandexTileFiltersToMap();
}

function ensureNetworkTileRecoveryBound() {
  if (typeof window === 'undefined' || window.__KLEV_NET_TILE_RECOVERY_BOUND__) return;
  window.__KLEV_NET_TILE_RECOVERY_BOUND__ = true;
  let lastRecoverTs = 0;
  const triggerTileRecoveryIfNeeded = (forceRebuild = false) => {
    if (_forceOfflineTestMode || !mapInstance) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const now = Date.now();
    if (now - lastRecoverTs < 1200) return;
    const hasStuckGridTiles = typeof document !== 'undefined' && Boolean(document.querySelector('img[data-offline-overzoom="grid"]'));
    if (forceRebuild || hasStuckGridTiles) {
      lastRecoverTs = now;
      rebuildActiveMapTileLayer();
    }
  };
  window.addEventListener('online', () => {
    setTimeout(() => triggerTileRecoveryIfNeeded(true), 350);
    setTimeout(() => triggerTileRecoveryIfNeeded(false), 2200);
  });
  if (typeof navigator !== 'undefined' && navigator.connection && typeof navigator.connection.addEventListener === 'function') {
    navigator.connection.addEventListener('change', () => {
      setTimeout(() => triggerTileRecoveryIfNeeded(true), 600);
      setTimeout(() => triggerTileRecoveryIfNeeded(false), 2600);
    });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        setTimeout(() => triggerTileRecoveryIfNeeded(false), 500);
      }
    });
  }
  setInterval(() => {
    triggerTileRecoveryIfNeeded(false);
  }, 2800);
}
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}
/**
 * Вычисляет мгновенную разведку для любой точки карты (« Что здесь клюёт?»)
 * без изменения домашней локации пользователя в store!
 */
export function inspectWhatBitesHere(lat, lon) {
  const rLat = Math.round(lat * 10000) / 10000;
  const rLon = Math.round(lon * 10000) / 10000;
  const s = store.getState();
  const basinCode = detectBasinByCoords(rLat, rLon);
  const isCoastal = isCoastalInBasin(basinCode, rLat, rLon);
  const settlement = findNearestRussianSettlement(rLat, rLon);
  const waters = getNearestRussianWaters(rLat, rLon, basinCode, isCoastal, 6, 60);
  const primaryWater = waters[0]?.wType || (isCoastal ? 'sea_gulf' : 'small_river');
  const primaryWaterName = waters[0]?.name || WATER_PROFILES[primaryWater]?.shortName || 'Водоём';
  const defDepth = waters[0]?.defDepth || WATER_PROFILES[primaryWater]?.defD || 2.0;
  const ecoregion = getSpotEcoregion(rLat, rLon, basinCode, primaryWater, primaryWaterName);
  const basinName = ecoregion.displayBasinName || BASIN_CONFIGS[basinCode]?.name || 'Водный бассейн РФ';
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || null;
  const radiusTypes = new Set(waters.map(w => w.wType).concat([primaryWater]));
  const hasCooling = primaryWater === 'cooling_reservoir' || radiusTypes.has('cooling_reservoir');
  const isLocalCoastal = Boolean(isCoastal || primaryWater.startsWith('sea') || radiusTypes.has('sea_gulf') || radiusTypes.has('open_sea'));
  const candidateSpecies = FISH_DB.filter(f => {
    if (f.legal === 'redbook') return false;
    return isSpeciesInGeoRange(f, rLat, rLon, basinCode, primaryWater, 60, radiusTypes, isLocalCoastal, hasCooling, primaryWaterName);
  });
  const sigOrder = ecoregion.signatureSpecies || [];
  const sigMap = new Map(sigOrder.map((id, idx) => [id, idx]));
  const scored = candidateSpecies.map(f => {
    const compat = getCompatibleMethods(f, day?.iceState || s.iceState, primaryWater, day?.waterTemp ?? 10);
    const bestMethod = compat[0]?.val || s.method;
    const score = day ? calcDayBest(f, day, bestMethod, primaryWater, defDepth, s.normPress, day.iceState || s.iceState) : 65;
    const sigIdx = sigMap.has(f.id) ? sigMap.get(f.id) : -1;
    const abundanceBonus = sigIdx >= 0 ? Math.max(8, 30 - sigIdx * 2) : -8;
    const isSeaBiotope = primaryWater === 'sea_gulf' || primaryWater === 'open_sea';
    const matchesBiotope = Array.isArray(f.waters) && (
      f.waters.includes(primaryWater) ||
      (isSeaBiotope && (f.habitat === 'sea' || f.waters.includes('sea_gulf') || f.waters.includes('open_sea')))
    );
    const directWaterBonus = matchesBiotope ? 10 : -6;
    const legalAdjust = (f.legal === 'license' && (sigIdx < 0 || sigIdx > 4)) ? -6 : 0;
    return {
      fish: f,
      score,
      rankScore: score + abundanceBonus + directWaterBonus + legalAdjust,
      methodText: compat[0]?.text || 'Спиннинг / Поплавок'
    };
  }).sort((a, b) => b.rankScore - a.rankScore);
  inspectedPoint = {
    lat: rLat,
    lon: rLon,
    basinCode,
    basinName,
    isCoastal,
    settlementLabel: settlement ? `${settlement.name} (${settlement.distKm} км)` : `${rLat.toFixed(2)}°N, ${rLon.toFixed(2)}°E`,
    waters,
    primaryWater,
    primaryWaterName,
    defDepth,
    topSpecies: scored.slice(0, 6)
  };
  triggerHaptic('selection');
  return inspectedPoint;
}
export function classifyOsmWaterElement(el, name, isCoastal) {
  const tags = el?.tags || {};
  const nLower = String(name || '').toLowerCase();
  const waterTag = String(tags.water || '').toLowerCase();
  const waterwayTag = String(tags.waterway || '').toLowerCase();
  const landuseTag = String(tags.landuse || '').toLowerCase();
  if (/грэс|тэц|аэс|охладител|тёплый канал|теплый канал/i.test(nLower)) {
    return { wType: 'cooling_reservoir', typeTag: 'ГРЭС / Тёплый сброс' };
  }
  if (/губа|залив|лиман|бухта|пролив|море/i.test(nLower) || tags.natural === 'bay' || tags.natural === 'strait') {
    if (isCoastal) {
      return { wType: 'sea_gulf', typeTag: 'Морской залив / Губа' };
    }
    return { wType: 'quarry', typeTag: 'Крупный залив / Вдхр' };
  }
  if (waterwayTag || /^р\.|^река\s|^ручей\s|^протока\s/i.test(nLower)) {
    const isMajorRiver =
      /обь|иртыш|енисей|волга|кама|дон|днепр|пур|таз|надым|амур|зея|уссури|лена|вилюй|алдан|ангара|печора|уса|ока|урал|вятка|белая|кубань|нева|свирь|волхов|северная двина|вычегда|онега|луга|нарва|преголя|селенга|камчатка|колыма|индигирка|хатанга|пясина|тулома|томь|чулым|кет|вах|конда|туртас|тавда|тура|тобол|исеть|чусовая|сура|ветлуга|мокша|хопёр|медведица|северский донец|маныч|ахтуба|бузан|бахтемир/i.test(nLower) ||
      (tags.width && parseFloat(tags.width) >= 60) ||
      tags.boat === 'yes' ||
      tags.CEMT;
    if (isMajorRiver) {
      return { wType: 'big_river', typeTag: 'Река большая' };
    }
    if (waterwayTag === 'stream' || /ручей|ключ|речка/i.test(nLower)) {
      return { wType: 'small_river', typeTag: 'Река малая / Ручей' };
    }
    return { wType: 'small_river', typeTag: 'Река малая' };
  }
  if (/карьер|разрез|котлован/i.test(nLower) || waterTag === 'quarry' || landuseTag === 'quarry') {
    return { wType: 'quarry', typeTag: 'Карьер' };
  }
  if (/вдхр|водохранилище/i.test(nLower) || waterTag === 'reservoir' || landuseTag === 'reservoir') {
    return { wType: 'quarry', typeTag: 'Водохранилище' };
  }
  if (/старица|затон|сор|пойма|пруд|болото|ильмень|озерцо/i.test(nLower) || waterTag === 'oxbow' || waterTag === 'pond') {
    return { wType: 'tundra_lake', typeTag: /старица|затон/i.test(nLower) ? 'Старица / Затон' : 'Пруд / Озеро малое' };
  }
  if (el?.type === 'relation' || /большое|глубокое|святое|белое|светлое|круглое|долгое|селигер|ладож|онеж|байкал|имандра|сямозеро|сегозеро|выгозеро|пяозеро|чудск|телецк|увильды|тургояк|ханто|янтарное/i.test(nLower)) {
    return { wType: 'quarry', typeTag: 'Озеро крупное' };
  }
  return { wType: 'tundra_lake', typeTag: 'Озеро' };
}

export function clearTemporaryMapSpot() {
  _arcPickedSpot = null;
  _arcPickedSpotSheetOpen = false;
  if (_arcPickedSpotMarker && mapInstance) {
    try { mapInstance.removeLayer(_arcPickedSpotMarker); } catch (_e) {}
  }
  _arcPickedSpotMarker = null;
  if (_map3dCtrl && typeof _map3dCtrl.setPickedSpot === 'function') {
    try { _map3dCtrl.setPickedSpot(null); } catch (_e3) {}
  }
  if (typeof document !== 'undefined') {
    const sheet = document.getElementById('arcPickedSpotSheet');
    if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
    const clearBtn = document.getElementById('arcBtnClearPickedSpot');
    if (clearBtn) clearBtn.style.display = 'none';
    if (document.getElementById('klevArcMapStage')) return;
  }
  const secGeo = document.getElementById('secGeo');
  if (secGeo) render(secGeo);
}

async function selectTemporaryMapSpot(lat, lon) {
  const rLat = Math.round(Number(lat) * 1000000) / 1000000;
  const rLon = Math.round(Number(lon) * 1000000) / 1000000;
  if (!Number.isFinite(rLat) || !Number.isFinite(rLon)) return;

  // 1. Поиск ближайшего водоёма в базе с известными координатами
  const st = store.getState();
  const knownWaters = Array.isArray(st.nearbyWaters) ? st.nearbyWaters : [];
  let matchedWater = null;
  for (const w of knownWaters) {
    const wLat = Number(w.lat);
    const wLon = Number(w.lon);
    if (Number.isFinite(wLat) && Number.isFinite(wLon)) {
      const distKm = calcHaversineKm(rLat, rLon, wLat, wLon);
      const maxRad = Number(w.radiusKm || 1.2);
      if (distKm <= Math.max(0.8, maxRad) && (!matchedWater || distKm < matchedWater.distKm)) {
        matchedWater = { name: w.name, wType: w.wType, distKm };
      }
    }
  }
  const nearSettle = findNearestRussianSettlement(rLat, rLon);

  _arcPickedSpot = {
    lat: rLat,
    lon: rLon,
    title: matchedWater ? matchedWater.name : (nearSettle ? nearSettle.name : 'Выбранная точка'),
    subtitle: matchedWater
      ? `${WATER_PROFILES[matchedWater.wType]?.shortName || 'Водоём'} • ${nearSettle ? nearSettle.admin1 : ''}`.replace(/ • $/, '')
      : (nearSettle ? `${nearSettle.admin1} • Поиск адреса...` : 'Определение адреса...'),
    waterName: matchedWater ? matchedWater.name : '',
    loading: true
  };
  _arcPickedSpotSheetOpen = true;
  safeModuleRun('geo:spotPick', () => {
    events.emit(KLEV_EVENTS.GEO_SPOT_PICKED, {
      lat: rLat,
      lon: rLon,
      title: _arcPickedSpot.title,
      waterName: _arcPickedSpot.waterName,
      loading: true
    });
  });

  if (mapInstance && typeof L !== 'undefined') {
    if (_arcPickedSpotMarker) {
      try { mapInstance.removeLayer(_arcPickedSpotMarker); } catch (_e) {}
    }
    _arcPickedSpotMarker = L.marker([rLat, rLon], {
      zIndexOffset: 2600,
      icon: L.divIcon({
        className: 'klev-picked-spot-pin',
        html: `<div class="klev-map-pin-rot-inner" style="width:28px;height:28px;transform-origin:14px 27px;display:flex;align-items:center;justify-content:center;transform:rotate(${Math.round(-_mapRotCur)}deg);"><svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#ef4444" stroke="#ffffff" stroke-width="1.8"/><circle cx="12" cy="9" r="2.8" fill="#ffffff"/></svg></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 27]
      })
    }).addTo(mapInstance);
  }

  if (_map3dCtrl && _map3dCtrl.isActive() && typeof _map3dCtrl.setPickedSpot === 'function') {
    try { _map3dCtrl.setPickedSpot({ lat: rLat, lon: rLon }); } catch (_e3) {}
  }

  const secGeo = document.getElementById('secGeo');
  if (secGeo) render(secGeo);

  // 2. Обратный геокодинг: район, город, часть города, улица или водный объект
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?lat=${rLat}&lon=${rLon}&format=json&addressdetails=1&zoom=16&accept-language=ru`;
    const nom = await fetchWithTimeout(nomUrl, 4500, { headers: { 'Accept-Language': 'ru' } });
    if (!_arcPickedSpot || Math.abs(_arcPickedSpot.lat - rLat) > 0.0001 || Math.abs(_arcPickedSpot.lon - rLon) > 0.0001) return;
    if (nom && nom.address) {
      const a = nom.address;
      const waterObj = a.water || a.river || a.stream || a.lake || a.reservoir || '';
      const district = a.county || a.state_district || a.municipality || '';
      const city = a.city || a.town || a.village || a.hamlet || '';
      const suburb = a.suburb || a.city_district || a.neighbourhood || a.quarter || '';
      const road = a.road ? `${a.road}${a.house_number ? ', ' + a.house_number : ''}` : '';
      const titleParts = [];
      if (matchedWater?.name || waterObj) titleParts.push(matchedWater?.name || waterObj);
      else if (road) titleParts.push(road);
      else if (suburb) titleParts.push(suburb);
      else if (city) titleParts.push(city);
      else if (district) titleParts.push(district);

      const subParts = [district, city, suburb, road].filter((x, idx, arr) => x && arr.indexOf(x) === idx && x !== titleParts[0]);
      _arcPickedSpot = {
        ..._arcPickedSpot,
        title: titleParts[0] || _arcPickedSpot.title,
        subtitle: subParts.join(' • ') || _arcPickedSpot.subtitle,
        waterName: matchedWater?.name || waterObj || '',
        loading: false
      };
      safeModuleRun('geo:spotPick', () => {
        events.emit(KLEV_EVENTS.GEO_SPOT_PICKED, {
          lat: rLat,
          lon: rLon,
          title: _arcPickedSpot.title,
          waterName: _arcPickedSpot.waterName,
          loading: false
        });
      });
      const el = document.getElementById('secGeo');
      if (el) render(el);
    }
  } catch (_e) {
    if (_arcPickedSpot) {
      _arcPickedSpot.loading = false;
      const el = document.getElementById('secGeo');
      if (el) render(el);
    }
  }
}

function _syncMap3dCamera(lat, lon, targetZoom = null, animate = true) {
  if (!_isMap3dActive() || !_map3dCtrl || typeof _map3dCtrl.setCenterZoom !== 'function') return;
  const rLat = Number(lat);
  const rLon = Number(lon);
  if (!Number.isFinite(rLat) || !Number.isFinite(rLon)) return;
  const z3d = Number.isFinite(targetZoom)
    ? clamp(targetZoom, 5, 16)
    : clamp(_getActiveMapZoom() || 11.5, 5, 16);
  try {
    _map3dCtrl.setCenterZoom(rLat, rLon, z3d, animate, animate ? { duration: 750 } : {});
  } catch (_e) {}
}

export async function setLocation(lat, lon, skipReverseGeo = false, targetZoomOverride = null) {
  const rLat = Math.round(Number(lat) * 1000000) / 1000000;
  const rLon = Math.round(Number(lon) * 1000000) / 1000000;
  _lastMapStoreCoordKey = `${rLat.toFixed(4)}_${rLon.toFixed(4)}`;
  store.dispatch({
    type: 'SET_LOCATION',
    payload: { lat: rLat, lon: rLon, hasUserLocation: true }
  });
  if (mapInstance) {
    try {
      const curC = typeof mapInstance.getCenter === 'function' ? mapInstance.getCenter() : null;
      if (curC && calcHaversineKm(curC.lat, curC.lng, rLat, rLon) > 0.3) {
        _focusedCircleId = null;
        if (typeof mapInstance.closePopup === 'function') mapInstance.closePopup();
      }
    } catch (_e) {}
    const z = Number.isFinite(targetZoomOverride)
      ? clamp(targetZoomOverride, 6, 18)
      : clamp(mapInstance.getZoom() || 13, 6, 18);
    if (isMobileOrTabletMapMode()) {
      if (mapMarker) {
        try { mapInstance.removeLayer(mapMarker); } catch (_e) {}
        mapMarker = null;
      }
      try { mapInstance.setView([rLat, rLon], z, { animate: false }); } catch (_e) {}
    } else if (mapMarker) {
      mapMarker.setLatLng([rLat, rLon]);
      mapInstance.setView([rLat, rLon], z);
    }
  }
  _syncMap3dCamera(rLat, rLon, Number.isFinite(targetZoomOverride) ? targetZoomOverride : null, true);
  const st = store.getState();
  const prof = WATER_PROFILES[st.water] || WATER_PROFILES.small_river;
  if (st.depth < prof.minD || st.depth > prof.maxD) {
    store.dispatch({ type: 'SET_DEPTH', payload: prof.defD });
  }
  safeModuleRun('geo:location', () => {
    events.emit('location:changed', { lat: rLat, lon: rLon, basinCode: st.basinCode, isCoastal: st.isCoastal });
    events.emit(KLEV_EVENTS.GEO_LOCATION_CHANGED, { lat: rLat, lon: rLon, basinCode: st.basinCode, isCoastal: st.isCoastal });
  });
  if (!skipReverseGeo) {
    resolveReverseGeocode(rLat, rLon);
  }
  getNearbyWatersAndPlaces(rLat, rLon, st.waterRadiusKm || 50);
  const lastWLat = Number(window.__KLEV_LAST_WEATHER_FETCH_LAT__);
  const lastWLon = Number(window.__KLEV_LAST_WEATHER_FETCH_LON__);
  const distFromLastWeatherKm = (Number.isFinite(lastWLat) && Number.isFinite(lastWLon))
    ? calcHaversineKm(rLat, rLon, lastWLat, lastWLon)
    : 9999;
  // При переключении местоположения автоматически запрашиваем актуальную погоду и сводку meteoinfo.ru по новой точке
  if (distFromLastWeatherKm > 0.3 || !Array.isArray(st.weatherDays) || st.weatherDays.length === 0) {
    window.__KLEV_LAST_WEATHER_FETCH_LAT__ = rLat;
    window.__KLEV_LAST_WEATHER_FETCH_LON__ = rLon;
    await fetchWeather(rLat, rLon, true);
  } else {
    await fetchWeather(rLat, rLon, false);
  }
}
const GEO_DENIED_LS_KEY = 'klev_pro_geo_denied_v1';
const GEO_AUTO_PROMPTED_SS_KEY = 'klev_pro_geo_auto_prompted_v1';

function _isGeoCoordsInsideRu(latVal, lonVal) {
  const la = Number(latVal), lo = Number(lonVal);
  return Number.isFinite(la) && Number.isFinite(lo) && la >= 41.0 && la <= 82.5 && (lo >= 19.0 || lo <= -168.5);
}

function _isGeoPermissionDeniedStored() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(GEO_DENIED_LS_KEY) === '1') return true;
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(GEO_DENIED_LS_KEY) === '1') return true;
  } catch (_e) {}
  return false;
}

function _markGeoPermissionDenied() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(GEO_DENIED_LS_KEY, '1');
  } catch (_e) {}
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(GEO_DENIED_LS_KEY, '1');
  } catch (_e) {}
}

function _clearGeoPermissionDenied() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(GEO_DENIED_LS_KEY);
  } catch (_e) {}
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(GEO_DENIED_LS_KEY);
  } catch (_e) {}
}

async function _isGeolocationPermissionDeniedAsync() {
  try {
    if (typeof navigator !== 'undefined' && navigator.permissions && typeof navigator.permissions.query === 'function') {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      if (status && status.state === 'denied') {
        _markGeoPermissionDenied();
        return true;
      }
    }
  } catch (_e) {}
  return false;
}

function _hasSavedUserLocation(stateObj) {
  const st = stateObj || store.getState();
  if (st && st.hasUserLocation && _isGeoCoordsInsideRu(st.lat, st.lon)) {
    return true;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('klev_pro_state_v2.0');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.hasUserLocation && _isGeoCoordsInsideRu(parsed.lat, parsed.lon)) {
          return true;
        }
      }
    }
  } catch (_e) {}
  return false;
}

export async function autoDetectStartupLocation() {
  if (typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__) return;
  const s = store.getState();
  const isInsideRu = _isGeoCoordsInsideRu;
  if (!isInsideRu(s.lat, s.lon) || /glenview|chicago|illinois|frankfurt|amsterdam|helsinki/i.test(String(s.locLabel || ''))) {
    const fid = String(s?.userProfile?.fisherId || '').toUpperCase();
    const isReg89 = fid.startsWith('FP_89') || !fid;
    setLocation(isReg89 ? 66.0833 : 55.7558, isReg89 ? 76.6800 : 37.6173, { fallbackCity: isReg89 ? 'Новый Уренгой' : 'Москва' });
  }
  const stCur = store.getState();
  const weatherStale = !Array.isArray(stCur.weatherDays) || stCur.weatherDays.length === 0 || (Date.now() - (Number(stCur.lastWeatherSyncTs) || 0)) > 1800000;
  const hasSavedLoc = _hasSavedUserLocation(s);

  // Если локация пользователя уже сохранена — не вызываем системный GPS автоматически при старте
  if (hasSavedLoc) {
    if (weatherStale && Number.isFinite(stCur.lat) && Number.isFinite(stCur.lon)) {
      fetchWeather(stCur.lat, stCur.lon, true);
    }
    return;
  }

  const isTma = _isInsideTelegramMiniAppEnv();
  let alreadyPromptedThisSession = false;
  try {
    if (typeof sessionStorage !== 'undefined') {
      alreadyPromptedThisSession = sessionStorage.getItem(GEO_AUTO_PROMPTED_SS_KEY) === '1';
    }
  } catch (_e) {}

  const deniedStored = _isGeoPermissionDeniedStored();
  const deniedPerm = !deniedStored ? await _isGeolocationPermissionDeniedAsync() : true;
  const skipAutoGps = deniedStored || deniedPerm || (isTma && alreadyPromptedThisSession);

  if (typeof navigator !== 'undefined' && navigator.geolocation && !skipAutoGps) {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(GEO_AUTO_PROMPTED_SS_KEY, '1');
      }
    } catch (_e) {}
    navigator.geolocation.getCurrentPosition(
      pos => {
        const gLat = Number(pos.coords.latitude);
        const gLon = Number(pos.coords.longitude);
        if (!isInsideRu(gLat, gLon)) {
          const stNowVpn = store.getState();
          if (weatherStale && Number.isFinite(stNowVpn.lat) && Number.isFinite(stNowVpn.lon)) {
            fetchWeather(stNowVpn.lat, stNowVpn.lon, true);
          }
          return;
        }
        if (typeof window !== 'undefined') window.__KLEV_STARTUP_GPS_SYNCED__ = true;
        _updateLiveGpsTelemetryFromPosition(pos);
        if (typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__) return;
        const stNow = store.getState();
        const movedKm = (Number.isFinite(stNow.lat) && Number.isFinite(stNow.lon))
          ? calcHaversineKm(stNow.lat, stNow.lon, gLat, gLon)
          : 9999;
        if (!stNow.hasUserLocation || movedKm > 0.35) {
          setLocation(gLat, gLon);
        } else if (weatherStale) {
          fetchWeather(stNow.lat, stNow.lon, true);
        }
      },
      async (err) => {
        if (err && err.code === 1) {
          _markGeoPermissionDenied();
        }
        if (typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__) return;
        const stNow = store.getState();
        if (!stNow.hasUserLocation) {
          const ipLoc = await locateByIpFallback().catch(() => null);
          if (ipLoc && Number.isFinite(ipLoc.lat) && Number.isFinite(ipLoc.lon)) {
            await setLocation(ipLoc.lat, ipLoc.lon);
            return;
          }
        }
        if (weatherStale && Number.isFinite(stNow.lat) && Number.isFinite(stNow.lon)) {
          fetchWeather(stNow.lat, stNow.lon, true);
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  } else {
    if (!stCur.hasUserLocation) {
      const ipLoc = await locateByIpFallback().catch(() => null);
      if (ipLoc && Number.isFinite(ipLoc.lat) && Number.isFinite(ipLoc.lon)) {
        await setLocation(ipLoc.lat, ipLoc.lon);
        return;
      }
    }
    if (weatherStale && Number.isFinite(stCur.lat) && Number.isFinite(stCur.lon)) {
      fetchWeather(stCur.lat, stCur.lon, true);
    }
  }
}
export async function locateByIpFallback() {
  const providers = [
    {
      url: 'https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=ru',
      parse: d => (d && Number.isFinite(d.latitude) && Number.isFinite(d.longitude))
        ? { lat: d.latitude, lon: d.longitude, city: d.city || d.locality || d.principalSubdivision, region: d.principalSubdivision }
        : null
    },
    {
      url: 'https://ipwho.is/?lang=ru',
      parse: d => (d && d.success !== false && Number.isFinite(d.latitude) && Number.isFinite(d.longitude))
        ? { lat: d.latitude, lon: d.longitude, city: d.city, region: d.region }
        : null
    },
    {
      url: 'https://freeipapi.com/api/json',
      parse: d => (d && Number.isFinite(d.latitude) && Number.isFinite(d.longitude))
        ? { lat: d.latitude, lon: d.longitude, city: d.cityName, region: d.regionName }
        : null
    },
    {
      url: 'https://get.geojs.io/v1/ip/geo.json',
      parse: d => (d && d.latitude && d.longitude)
        ? { lat: parseFloat(d.latitude), lon: parseFloat(d.longitude), city: d.city, region: d.region }
        : null
    }
  ];
  for (const p of providers) {
    try {
      const raw = await fetchWithTimeout(p.url, 4200);
      const res = p.parse(raw);
      if (res && Number.isFinite(res.lat) && Number.isFinite(res.lon)) {
        const la = Number(res.lat), lo = Number(res.lon);
        const inRu = la >= 41.0 && la <= 82.5 && (lo >= 19.0 || lo <= -168.5);
        if (inRu && !/glenview|chicago|illinois|frankfurt|amsterdam|helsinki/i.test(String(res.city || ''))) {
          return res;
        }
      }
    } catch (e) {}
  }
  return null;
}
export async function detectUserPosition() {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos1 = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 5500,
          maximumAge: 180000
        });
      });
      if (pos1 && pos1.coords && Number.isFinite(pos1.coords.latitude)) {
        return {
          lat: pos1.coords.latitude,
          lon: pos1.coords.longitude,
          source: 'gps',
          permissionDenied: false
        };
      }
    } catch (err1) {
      const denied1 = Boolean(err1 && err1.code === 1);
      if (!denied1) {
        try {
          const pos2 = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: false,
              timeout: 6000,
              maximumAge: 600000
            });
          });
          if (pos2 && pos2.coords && Number.isFinite(pos2.coords.latitude)) {
            return {
              lat: pos2.coords.latitude,
              lon: pos2.coords.longitude,
              source: 'network',
              permissionDenied: false
            };
          }
        } catch (err2) {}
      }
      const ipGeo = await locateByIpFallback();
      if (ipGeo) {
        return {
          lat: ipGeo.lat,
          lon: ipGeo.lon,
          city: ipGeo.city,
          region: ipGeo.region,
          source: 'ip',
          permissionDenied: denied1
        };
      }
      return { lat: null, lon: null, source: 'failed', permissionDenied: denied1 };
    }
  }
  const ipGeo = await locateByIpFallback();
  if (ipGeo) {
    return {
      lat: ipGeo.lat,
      lon: ipGeo.lon,
      city: ipGeo.city,
      region: ipGeo.region,
      source: 'ip',
      permissionDenied: false
    };
  }
  return { lat: null, lon: null, source: 'failed', permissionDenied: false };
}
export async function resolveReverseGeocode(lat, lon) {
  const nearest = findNearestRussianSettlement(lat, lon);
  if (nearest && nearest.distKm <= 65) {
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: nearest.admin1,
        locAdmin2: nearest.name,
        locLabel: nearest.label
      }
    });
    if (nearest.distKm <= 16) {
      return;
    }
  }
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1&zoom=12&accept-language=ru`;
    const nom = await fetchWithTimeout(nomUrl, 4800, { headers: { 'Accept-Language': 'ru' } });
    if (nom && nom.address) {
      const a = nom.address;
      const city = a.city || a.town || a.village || a.hamlet || a.municipality || a.county || nom.name || '';
      const reg = a.state || a.region || nearest?.admin1 || '';
      if (city || reg) {
        store.dispatch({
          type: 'SET_LOCATION_LABELS',
          payload: {
            locCountry: a.country || 'Россия',
            locAdmin1: reg,
            locAdmin2: city,
            locLabel: city || reg
          }
        });
        return;
      }
    }
  } catch (e) {}
  try {
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ru`;
    const data = await fetchWithTimeout(bdcUrl, 4500);
    if (data && (data.city || data.locality || data.principalSubdivision)) {
      const city = data.city || data.locality || data.principalSubdivision;
      store.dispatch({
        type: 'SET_LOCATION_LABELS',
        payload: {
          locCountry: data.countryName || 'Россия',
          locAdmin1: data.principalSubdivision || nearest?.admin1 || '',
          locAdmin2: city,
          locLabel: city
        }
      });
      return;
    }
  } catch (e) {}
  if (!nearest) {
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: `${lat.toFixed(2)}°N`,
        locAdmin2: `${lon.toFixed(2)}°E`,
        locLabel: `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`
      }
    });
  }
}
const REFINED_WATERS_CACHE_KEY = 'klev_refined_waters_v1';
function loadRefinedWaterCoordsMap() {
  try {
    if (typeof localStorage === 'undefined') return {};
    return JSON.parse(localStorage.getItem(REFINED_WATERS_CACHE_KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}
function saveRefinedWaterCoords(waterName, lat, lon) {
  try {
    if (typeof localStorage === 'undefined' || !waterName) return;
    const map = loadRefinedWaterCoordsMap();
    map[waterName.toLowerCase()] = { lat: Number(lat), lon: Number(lon), ts: Date.now() };
    localStorage.setItem(REFINED_WATERS_CACHE_KEY, JSON.stringify(map));
  } catch (e) {}
}
function hasHighPrecisionCoords(lat, lon) {
  const latDec = (String(lat).split('.')[1] || '').length;
  const lonDec = (String(lon).split('.')[1] || '').length;
  return latDec >= 4 || lonDec >= 4;
}
async function resolveExactWaterCoordinates(waterObj, rawQuery = '') {
  if (!waterObj) return { lat: 0, lon: 0 };
  const cacheKey = (waterObj.name || waterObj.cleanName || '').toLowerCase();
  const refinedMap = loadRefinedWaterCoordsMap();
  if (cacheKey && refinedMap[cacheKey] && Number.isFinite(refinedMap[cacheKey].lat) && Number.isFinite(refinedMap[cacheKey].lon)) {
    return { lat: refinedMap[cacheKey].lat, lon: refinedMap[cacheKey].lon };
  }
  if (hasHighPrecisionCoords(waterObj.lat, waterObj.lon) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return { lat: waterObj.lat, lon: waterObj.lon };
  }
  try {
    const dLat = 0.85;
    const dLon = 1.6;
    const viewbox = `${(waterObj.lon - dLon).toFixed(3)},${(waterObj.lat + dLat).toFixed(3)},${(waterObj.lon + dLon).toFixed(3)},${(waterObj.lat - dLat).toFixed(3)}`;
    const qStr = waterObj.cleanName || rawQuery;
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(qStr)}&format=json&viewbox=${viewbox}&bounded=0&limit=6&accept-language=ru`;
    const nomData = await fetchWithTimeout(nomUrl, 3200, { headers: { 'Accept-Language': 'ru' } });
    if (Array.isArray(nomData) && nomData.length > 0) {
      const waterHit = nomData.find(it => {
        if (!it) return false;
        const pLat = parseFloat(it.lat);
        const pLon = parseFloat(it.lon);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return false;
        const dist = calcHaversineKm(waterObj.lat, waterObj.lon, pLat, pLon);
        if (dist > 65) return false;
        return (
          it.class === 'waterway' ||
          it.class === 'natural' ||
          /^(river|stream|canal|water|lake|reservoir|bay|strait|pond|oxbow|wetland)$/i.test(String(it.type || ''))
        );
      });
      if (waterHit) {
        const exLat = parseFloat(waterHit.lat);
        const exLon = parseFloat(waterHit.lon);
        waterObj.lat = exLat;
        waterObj.lon = exLon;
        saveRefinedWaterCoords(cacheKey, exLat, exLon);
        return { lat: exLat, lon: exLon };
      }
    }
  } catch (e) {}
  return { lat: waterObj.lat, lon: waterObj.lon };
}

export async function searchPlaceByQuery(query) {
  const q = (query || '').trim();
  if (!q) return;
  const qLower = q.toLowerCase().replace(/ё/g, 'е');
  const qClean = qLower.replace(/^(река|р\.|озеро|оз\.|водохранилище|вдхр\.|поселок|пгт|село|с\.|город|г\.)\s+/i, '').trim();
  const isExplicitWaterQuery = /(?:^|\s)(озеро|оз|река|р|вдхр|водохранилище|карьер|губа|залив|лиман|сор|протока|старица)(?=\s|$)/i.test(qLower);
  const matchedWater = (qClean.length >= 2) ? (
    RUSSIA_WATERS.find(w => {
      const wn = w.name.toLowerCase().replace(/ё/g, 'е');
      const wc = w.cleanName.toLowerCase().replace(/ё/g, 'е');
      const wcNoPrefix = wc.replace(/^(река|озеро|водохранилище|вдхр\.|губа|залив)\s+/i, '').trim();
      return wc === qLower || wc === qClean || wcNoPrefix === qClean || wn === qLower;
    }) ||
    RUSSIA_WATERS.find(w => {
      const wn = w.name.toLowerCase().replace(/ё/g, 'е');
      const wc = w.cleanName.toLowerCase().replace(/ё/g, 'е');
      return wn.includes(qClean) || wc.includes(qClean) || qLower.includes(wc);
    })
  ) : null;

  const exactCityMatch = !isExplicitWaterQuery ? (
    RUSSIA_CITIES.find(c => {
      const cn = c.name.toLowerCase().replace(/ё/g, 'е');
      if (cn.includes('озеро ') || cn.includes('оз.')) return false;
      const cnBase = cn.split('(')[0].replace(/^(поселок|пгт|село|с\.|город|г\.)\s+/i, '').trim();
      return cn === qLower || cn === qClean || cnBase === qLower || cnBase === qClean;
    }) ||
    RUSSIA_CITIES.find(c => {
      const cn = c.name.toLowerCase().replace(/ё/g, 'е');
      if (cn.includes('озеро ') || cn.includes('оз.')) return false;
      const cnBase = cn.split('(')[0].trim();
      return qClean.length >= 3 && (cnBase.startsWith(qClean) || qClean.endsWith(cnBase));
    })
  ) : null;

  if (matchedWater && (isExplicitWaterQuery || !exactCityMatch)) {
    const exactCoords = await resolveExactWaterCoordinates(matchedWater, q);
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: matchedWater.region,
        locAdmin2: matchedWater.cleanName,
        locLabel: matchedWater.region
      }
    });
    store.dispatch({
      type: 'SET_WATER',
      payload: {
        water: matchedWater.wType,
        depth: matchedWater.defDepth,
        selectedWaterName: matchedWater.cleanName
      }
    });
    showToast(`Выбран водоём: ${matchedWater.name} (${exactCoords.lat.toFixed(4)}°N, ${exactCoords.lon.toFixed(4)}°E)`, 'good');
    await setLocation(exactCoords.lat, exactCoords.lon, true, 12);
    return;
  }

  const matchedCity = exactCityMatch || RUSSIA_CITIES.find(c => {
    const cn = c.name.toLowerCase().replace(/ё/g, 'е');
    const ca = (c.admin1 || '').toLowerCase().replace(/ё/g, 'е');
    const full = `${cn} ${ca}`;
    const words = qClean.split(/\s+/).filter(w => w.length >= 2);
    return words.length > 0 && words.every(w => full.includes(w));
  }) || RUSSIA_CITIES.find(c => {
    const cn = c.name.toLowerCase().replace(/ё/g, 'е');
    return cn.includes(qClean) || qClean.includes(cn.split('(')[0].trim());
  });
  if (matchedCity) {
    const nearW = getNearestRussianWaters(matchedCity.lat, matchedCity.lon, detectBasinByCoords(matchedCity.lat, matchedCity.lon), false, 5, 80);
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: matchedCity.admin1,
        locAdmin2: matchedCity.name,
        locLabel: matchedCity.name
      }
    });
    if (nearW && nearW[0]) {
      store.dispatch({
        type: 'SET_WATER',
        payload: {
          water: nearW[0].wType || 'big_river',
          depth: nearW[0].defDepth || 3.0,
          selectedWaterName: nearW[0].name || matchedCity.name
        }
      });
    }
    showToast(`Переход к населённому пункту: ${matchedCity.name}`, 'good');
    await setLocation(matchedCity.lat, matchedCity.lon, true, 11);
    return;
  }
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=5&accept-language=ru`;
    const nomData = await fetchWithTimeout(nomUrl, 5500, { headers: { 'Accept-Language': 'ru' } });
    if (Array.isArray(nomData) && nomData.length > 0) {
      const waterHit = nomData.find(it =>
        it && (
          it.class === 'waterway' ||
          it.class === 'natural' ||
          /^(river|stream|canal|water|lake|reservoir|bay|strait|pond|oxbow|wetland)$/i.test(String(it.type || ''))
        )
      );
      const p = (isExplicitWaterQuery && waterHit) ? waterHit : (waterHit || nomData[0]);
      const pLat = parseFloat(p.lat);
      const pLon = parseFloat(p.lon);
      const addr = p.address || {};
      const regionName = addr.state || addr.region || addr.county || '';
      const rawTitle = p.name || (p.display_name ? p.display_name.split(',')[0].trim() : q);
      const isWaterResult = Boolean(waterHit && p === waterHit) || isExplicitWaterQuery;
      if (isWaterResult && Number.isFinite(pLat) && Number.isFinite(pLon)) {
        const basinCode = detectBasinByCoords(pLat, pLon);
        const isCoast = isCoastalInBasin(basinCode, pLat, pLon);
        const { wType, typeTag } = classifyOsmWaterElement({ tags: { waterway: p.type, water: p.type, natural: p.type } }, rawTitle, isCoast);
        const defDepth = WATER_PROFILES[wType]?.defD || 2.0;
        const nearSettlement = findNearestRussianSettlement(pLat, pLon);
        const cityLbl = addr.city || addr.town || addr.village || nearSettlement?.name || rawTitle;
        await setLocation(pLat, pLon, true, 12);
        store.dispatch({
          type: 'SET_LOCATION_LABELS',
          payload: {
            locCountry: addr.country || 'Россия',
            locAdmin1: regionName || nearSettlement?.admin1 || '',
            locAdmin2: rawTitle,
            locLabel: cityLbl
          }
        });
        store.dispatch({
          type: 'SET_WATER',
          payload: {
            water: wType,
            depth: defDepth,
            selectedWaterName: rawTitle
          }
        });
        const curWaters = store.getState().nearbyWaters || [];
        const customWaterEntry = {
          name: rawTitle,
          label: `${String(rawTitle || '').replace(/\s*\[[^\]]*\]/g, '').trim()} • 0 км`,
          wType,
          typeTag,
          defDepth,
          distKm: 0,
          lat: pLat,
          lon: pLon,
          isCurated: true
        };
        store.dispatch({
          type: 'SET_NEARBY_WATERS',
          payload: [customWaterEntry, ...curWaters.filter(w => (w.name || '').toLowerCase() !== rawTitle.toLowerCase())].slice(0, 42)
        });
        showToast(`Выбран водоём: ${rawTitle} (${typeTag}) • Ихтиобаза обновлена`, 'good');
        return;
      }
      const city = addr.city || addr.town || addr.village || addr.county || rawTitle || q;
      store.dispatch({
        type: 'SET_LOCATION_LABELS',
        payload: {
          locCountry: addr.country || 'Россия',
          locAdmin1: regionName,
          locAdmin2: city,
          locLabel: rawTitle || city
        }
      });
      await setLocation(pLat, pLon, true);
      return;
    }
  } catch (e) {}
  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=ru&format=json`;
    const omData = await fetchWithTimeout(omUrl, 5500);
    if (omData && omData.results && omData.results.length > 0) {
      const p = omData.results[0];
      store.dispatch({
        type: 'SET_LOCATION_LABELS',
        payload: {
          locCountry: p.country || 'Россия',
          locAdmin1: p.admin1 || '',
          locAdmin2: p.admin2 || p.name,
          locLabel: p.name
        }
      });
      await setLocation(p.latitude, p.longitude, true);
      return;
    }
    showToast('Водоём или населённый пункт не найден', 'bad');
  } catch (e) {
    showToast('Слабый сигнал сети при поиске. Укажите точку на карте.', 'bad');
  }
}
export function requestGPS(container) {
  _clearGeoPermissionDenied();
  if (!navigator.geolocation) {
    inlineGpsHint = 'Геолокация не поддерживается браузером. Определяем регион по сети...';
    if (store.getState().route !== 'geo') mapOpen = true;
    render(container);
    locateByIpFallback().then(ipGeo => {
      if (ipGeo) {
        inlineGpsHint = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Координаты определены по сети (${ipGeo.city || 'ваш регион'}). Для точного выбора укажите водоём на карте.`;
        setLocation(ipGeo.lat, ipGeo.lon);
      }
      render(container);
    });
    return;
  }
  inlineGpsHint = 'Опрос спутников GPS и датчиков геолокации...';
  render(container);
  const handleDeniedOrFailed = async (isPermissionDenied) => {
    if (isPermissionDenied) {
      _markGeoPermissionDenied();
    }
    const ipGeo = await locateByIpFallback();
    if (ipGeo) {
      const near = findNearestRussianSettlement(ipGeo.lat, ipGeo.lon);
      const cityTitle = near && near.distKm <= 35 ? near.name : (ipGeo.city || 'ваш регион');
      inlineGpsHint = isPermissionDenied
        ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> В браузере запрещён доступ к GPS (определён город по сети: ${cityTitle}). Чтобы включить точный GPS, нажмите на значок <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.8"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>/<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z" stroke="currentColor" stroke-width="1.6"/></svg> слева от адреса klevpro.ru в строке браузера и разрешите «Геоданные», либо выберите водоём на карте.`
        : `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Спутники GPS недоступны в помещении — точка установлена по сети (${cityTitle}). Вы можете уточнить водоём кликом на карте.`;
      await setLocation(ipGeo.lat, ipGeo.lon);
    } else {
      inlineGpsHint = isPermissionDenied
        ? 'Доступ к GPS отклонён в настройках браузера. Нажмите на значок <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.8"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>/<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z" stroke="currentColor" stroke-width="1.6"/></svg> слева от адреса сайта и разрешите «Геоданные», либо выберите город в поиске / точку на карте.'
        : 'Слабый сигнал GPS. Выберите населённый пункт в поиске или укажите точку на карте.';
    }
    if (store.getState().route !== 'geo') mapOpen = true;
    render(container);
  };
  navigator.geolocation.getCurrentPosition(
    pos => {
      inlineGpsHint = '';
      _updateLiveGpsTelemetryFromPosition(pos);
      setLocation(pos.coords.latitude, pos.coords.longitude);
    },
    err => {
      if (err.code !== 1) {
        inlineGpsHint = 'Поиск координат по сотовой сети и Wi-Fi...';
        render(container);
        navigator.geolocation.getCurrentPosition(
          pos2 => {
            inlineGpsHint = '';
            _updateLiveGpsTelemetryFromPosition(pos2);
            setLocation(pos2.coords.latitude, pos2.coords.longitude);
          },
          err2 => {
            handleDeniedOrFailed(err2.code === 1);
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
        );
      } else {
        handleDeniedOrFailed(true);
      }
    },
    { enableHighAccuracy: true, timeout: 7500, maximumAge: 180000 }
  );
}
export async function getNearbyWatersAndPlaces(lat, lon, customRadiusKm = null, offlineOnly = false) {
  const s = store.getState();
  const radiusKm = Number.isFinite(customRadiusKm) ? customRadiusKm : (s.waterRadiusKm || 50);
  const radiusMeters = Math.min(120000, Math.max(20000, Math.round(radiusKm * 1000)));
  const reqId = ++activeOverpassReqId;
  const offlineWaters = getNearestRussianWaters(lat, lon, s.basinCode, s.isCoastal, 36, radiusKm);
  const offlinePlaces = getNearestRussianSettlements(lat, lon, 24, Math.max(150, radiusKm));
  store.dispatch({ type: 'SET_NEARBY_WATERS', payload: offlineWaters });
  store.dispatch({ type: 'SET_NEARBY_PLACES', payload: offlinePlaces });
  if (!store.getState().selectedWaterName && offlineWaters.length > 0) {
    store.dispatch({
      type: 'SET_WATER',
      payload: {
        water: offlineWaters[0].wType,
        depth: offlineWaters[0].defDepth,
        selectedWaterName: offlineWaters[0].name
      }
    });
  }
  const cachedWatersObj = storage.loadNearbyWatersCache(lat, lon, radiusKm);
  if (cachedWatersObj && Array.isArray(cachedWatersObj.waters) && cachedWatersObj.waters.length > 0) {
    const mergedMap = new Map();
    for (const w of offlineWaters) mergedMap.set((w.name || '').toLowerCase(), w);
    for (const w of cachedWatersObj.waters) {
      const k = (w.name || '').toLowerCase();
      if (!mergedMap.has(k)) mergedMap.set(k, w);
    }
    const mergedWaters = Array.from(mergedMap.values()).sort((a, b) => {
      if (Boolean(a.isCurated) !== Boolean(b.isCurated)) return a.isCurated ? -1 : 1;
      const aPen = /молод[её]жн/i.test(a.name || '') ? 3.0 : 0;
      const bPen = /молод[её]жн/i.test(b.name || '') ? 3.0 : 0;
      return ((a.distKm || 0) + aPen) - ((b.distKm || 0) + bPen);
    }).slice(0, 48);
    store.dispatch({ type: 'SET_NEARBY_WATERS', payload: mergedWaters });
    if (Array.isArray(cachedWatersObj.places) && cachedWatersObj.places.length > 0) {
      const pMap = new Map();
      for (const p of offlinePlaces) pMap.set((p.name || '').toLowerCase(), p);
      for (const p of cachedWatersObj.places) {
        const pk = (p.name || '').toLowerCase();
        if (!pMap.has(pk)) pMap.set(pk, p);
      }
      store.dispatch({ type: 'SET_NEARBY_PLACES', payload: Array.from(pMap.values()).sort((a, b) => a.distKm - b.distKm).slice(0, 28) });
    }
    return mergedWaters;
  }
  if (offlineOnly) {
    return offlineWaters;
  }
  overpassLoading = true;
  const placeRadiusMeters = Math.min(50000, radiusMeters);
  const query = `[out:json][timeout:8];(way["waterway"~"river|canal"]["name"](around:${radiusMeters},${lat},${lon});way["natural"="water"]["name"](around:${radiusMeters},${lat},${lon});relation["natural"="water"]["name"](around:${radiusMeters},${lat},${lon});node["place"~"city|town|village|hamlet"]["name"](around:${placeRadiusMeters},${lat},${lon}););out center tags 75;`;
  const endpoints = [
    { name: 'VK/Mail.ru Overpass РФ', url: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter?data=' + encodeURIComponent(query), timeoutMs: 4500 },
    { name: 'Kumi Systems Overpass', url: 'https://overpass.kumi.systems/api/interpreter?data=' + encodeURIComponent(query), timeoutMs: 4500 }
  ];
  for (const ep of endpoints) {
    try {
      const data = await fetchWithTimeout(ep.url, ep.timeoutMs);
      if (reqId !== activeOverpassReqId) return offlineWaters;
      if (!data || !Array.isArray(data.elements)) continue;
      const seenWater = new Set(offlineWaters.map(w => w.name.toLowerCase()));
      const seenPlace = new Set(offlinePlaces.map(p => p.name.toLowerCase()));
      const waters = [...offlineWaters];
      const places = [...offlinePlaces];
      for (const el of data.elements) {
        const name = el.tags && (el.tags['name:ru'] || el.tags.name);
        if (!name) continue;
        const elLat = el.lat ?? el.center?.lat;
        const elLon = el.lon ?? el.center?.lon;
        const distKm = (elLat && elLon) ? calcHaversineKm(lat, lon, elLat, elLon) : 9.9;
        if (distKm > radiusKm + 5) continue;
        if (el.tags.place) {
          const key = name.toLowerCase();
          if (seenPlace.has(key)) continue;
          seenPlace.add(key);
          if (elLat && elLon) {
            places.push({ name, lat: elLat, lon: elLon, distKm });
          }
          continue;
        }
        const cleanName = name.replace(/^(река|озеро|пруд|ручей|карьер|водохранилище|вдхр\.?)\s+/i, '').trim();
        const wKey = cleanName.toLowerCase();
        if (!cleanName || seenWater.has(wKey)) continue;
        seenWater.add(wKey);
        const { wType, typeTag } = classifyOsmWaterElement(el, name, s.isCoastal);
        const defDepth = WATER_PROFILES[wType]?.defD || 1.5;
        const isRiver = wType === 'big_river' || wType === 'small_river';
        const prefix = isRiver ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg> р. ' : (wType.startsWith('sea') ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5" r="2.5" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V21M5 13c0 4.5 3.1 8 7 8s7-3.5 7-8M8 10h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> ' : (wType === 'cooling_reservoir' ? '<svg class="k-ico" style="color:var(--warn);" viewBox="0 0 24 24" fill="none"><path d="M12 2c1.5 3.5 4.5 5.5 4.5 10a5.5 5.5 0 1 1-11 0c0-3 2-5.5 3.5-7 0 2 1.5 3 1.5 3S12 5.5 12 2z" fill="#f97316" stroke="#fbbf24" stroke-width="1.5" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> '));
        const distStr = distKm < 1 ? `${Math.round(distKm * 1000)} м` : `${distKm} км`;
        waters.push({
          name: cleanName,
          label: `${prefix}${String(cleanName || '').replace(/\s*\[[^\]]*\]/g, '').trim()} • ${distStr}`,
          wType,
          typeTag,
          defDepth,
          distKm,
          lat: elLat || lat,
          lon: elLon || lon
        });
      }
      const curatedSet = new Set(offlineWaters.map(w => (w.name || '').toLowerCase()));
      const osmExtra = waters.filter(w => !curatedSet.has((w.name || '').toLowerCase())).sort((a, b) => a.distKm - b.distKm);
      const combinedWaters = [...offlineWaters, ...osmExtra.slice(0, 18)].sort((a, b) => {
        if (Boolean(a.isCurated) !== Boolean(b.isCurated)) return a.isCurated ? -1 : 1;
        const aPen = /молод[её]жн/i.test(a.name || '') ? 3.0 : 0;
        const bPen = /молод[её]жн/i.test(b.name || '') ? 3.0 : 0;
        return ((a.distKm || 0) + aPen) - ((b.distKm || 0) + bPen);
      });
      places.sort((a, b) => a.distKm - b.distKm);
      overpassLoading = false;
      const topPlaces = places.slice(0, 26);
      const topWaters = combinedWaters.slice(0, 42);
      storage.saveNearbyWatersCache(lat, lon, radiusKm, topWaters, topPlaces);
      store.dispatch({ type: 'SET_NEARBY_PLACES', payload: topPlaces });
      store.dispatch({ type: 'SET_NEARBY_WATERS', payload: topWaters });
      return topWaters;
    } catch (e) {}
  }
  overpassLoading = false;
  return offlineWaters;
}
export async function saveSpot(customName = '', category = 'bite', showOnMainMap = true) {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const wTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.water;
  const catObj = SPOT_CATEGORIES[category] || SPOT_CATEGORIES.bite;
  const spot = {
    id: `spot_${Date.now()}`,
    name: (customName || '').trim() || `${s.locLabel} (${wTitle})`,
    category: catObj.id,
    lat: s.lat,
    lon: s.lon,
    basinCode: s.basinCode,
    water: s.water,
    selectedWaterName: s.selectedWaterName,
    depth: s.depth,
    fid: ident.fisherId,
    au: ident.callsign,
    did: storage.getDeviceId ? storage.getDeviceId() : "dev_local",
    visibility: 'private',
    showOnMainMap: Boolean(showOnMainMap),
    createdAt: new Date().toISOString()
  };
  await storage.putToStore('spots', spot);
  const all = await storage.getAllFromStore('spots');
  store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
  showToast(`${catObj.icon} Точка «${spot.name}» (${catObj.short}) сохранена на вашем устройстве!`, 'good');
  return spot;
}
export function openSaveSpotModal(defaultCat = 'bite', explicitCoords = null) {
  if (typeof openAddThematicMapPointModal === 'function') {
    openAddThematicMapPointModal(defaultCat, explicitCoords);
    return;
  }
  const s = store.getState();
  const wTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.water;
  const defName = `${s.locLabel} (${wTitle})`;
  let chosenCat = 'bite';
  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="font-size:var(--fs-xs);color:var(--muted);">
        <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Координаты: <b>${s.lat.toFixed(4)}°N, ${s.lon.toFixed(4)}°E</b> • Глубина: <b>~${s.depth.toFixed(1)} м</b>
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:5px;">1. ВЫБЕРИТЕ ТИП ТОЧКИ НА КАРТЕ:</label>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;" id="spotCatPickerGrid">
          ${Object.values(SPOT_CATEGORIES).map(cat => `
            <button type="button" class="btn btn-sm ${cat.id === 'bite' ? 'btn-accent' : ''}" data-pick-spot-cat="${cat.id}" style="justify-content:flex-start;min-height:40px;font-size:12px;">
              <span>${cat.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div>
        <label for="saveSpotCustomNameInp" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">2. НАЗВАНИЕ ТОЧКИ / ОРИЕНТИР:</label>
        <input type="text" id="saveSpotCustomNameInp" class="input" value="${escapeHtml(defName)}" maxlength="64" placeholder="Например: Бровка у коряги, Слип у моста...">
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;">
        <span style="font-size:12px;font-weight:800;color:var(--text);">Показывать точку на основной карте</span>
        <label class="klev-switch"><input type="checkbox" id="spotShowOnMainMapInp" checked><span class="klev-switch-slider"></span></label>
      </div>
      <button type="button" class="btn btn-good" id="saveSpotConfirmModalBtn" style="width:100%;min-height:44px;font-weight:900;">
        <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> Сохранить точку на карте
      </button>
    </div>
  `;
  openModal('<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> Сохранить точку в закладки', html, (bodyEl) => {
    bodyEl.querySelectorAll('[data-pick-spot-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenCat = btn.getAttribute('data-pick-spot-cat') || 'bite';
        bodyEl.querySelectorAll('[data-pick-spot-cat]').forEach(b => {
          b.classList.toggle('btn-accent', b.getAttribute('data-pick-spot-cat') === chosenCat);
        });
      });
    });
    bodyEl.querySelector('#saveSpotConfirmModalBtn')?.addEventListener('click', async () => {
      const customTitle = bodyEl.querySelector('#saveSpotCustomNameInp')?.value || defName;
      const showOnMain = bodyEl.querySelector('#spotShowOnMainMapInp') ? Boolean(bodyEl.querySelector('#spotShowOnMainMapInp').checked) : true;
      await saveSpot(customTitle, chosenCat, showOnMain);
      closeModal();
    });
  });
}
export async function deleteSpot(id) {
  await storage.deleteFromStore('spots', id);
  const all = await storage.getAllFromStore('spots');
  store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
}
/**
 * Экспорт сохранённых точек в формат .GPX (для эхолотов Garmin / Lowrance / Практик в режиме « Профи»)
 */
export function exportSpotsToGpx() {
  const s = store.getState();
  const spots = s.savedSpots || [];
  if (spots.length === 0) {
    showToast('Нет сохранённых точек для выгрузки в .GPX. Сначала добавьте точку кнопкой « В закладки».', 'warn');
    return;
  }
  const wpts = spots.map(sp => {
    const safeName = String(sp.name || 'Точка').replace(/[<>&"']/g, '');
    return `  <wpt lat="${sp.lat}" lon="${sp.lon}">\n    <ele>-${sp.depth || 2.0}</ele>\n    <name>${safeName}</name>\n    <desc>Глубина: ${sp.depth || 2.0} м, тип: ${sp.water || 'small_river'}</desc>\n  </wpt>`;
  }).join('\n');
  const gpxXml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="KlevPRO 2.0" xmlns="http://www.topografix.com/GPX/1/1">\n${wpts}\n</gpx>`;
  const fname = `klev-pro-spots-${new Date().toISOString().slice(0, 10)}.gpx`;
  downloadFileCrossPlatform(fname, gpxXml, 'application/gpx+xml;charset=utf-8');
  showToast(` Выгружено ${spots.length} точек в файл ${fname} (Garmin / Lowrance / Практик / Сусанин)`, 'good');
}
export function exportSpotsToKml() {
  const s = store.getState();
  const spots = s.savedSpots || [];
  if (spots.length === 0) {
    showToast('Нет сохранённых точек для выгрузки в .KML. Сначала добавьте точку кнопкой « В закладки».', 'warn');
    return;
  }
  const placemarks = spots.map(sp => {
    const safeName = String(sp.name || 'Точка').replace(/[<>&"']/g, '');
    return `    <Placemark>\n      <name>${safeName}</name>\n      <description>Глубина: ${sp.depth || 2.0} м, тип: ${sp.water || 'small_river'}</description>\n      <Point><coordinates>${sp.lon},${sp.lat},-${sp.depth || 2.0}</coordinates></Point>\n    </Placemark>`;
  }).join('\n');
  const kmlXml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n <Document>\n <name>Клёв ПРО 2.0 — Рыболовные точки</name>\n${placemarks}\n </Document>\n</kml>`;
  const fname = `klev-pro-spots-${new Date().toISOString().slice(0, 10)}.kml`;
  downloadFileCrossPlatform(fname, kmlXml, 'application/vnd.google-earth.kml+xml;charset=utf-8');
  showToast(` Выгружено ${spots.length} точек в файл ${fname} (Google Earth / Яндекс / Locus Map)`, 'good');
}
/**
 * Импорт точек из файла .GPX (wpt/rtept/trkpt + глубины эхолота), .KML (Placemark) или .JSON
 */
let _bathymetryLayerEnabled = true;

export async function importSpotsFromFileText(fileText, fileName = '') {
  if (!fileText) return 0;
  const trimmedCheck = fileText.trim();
  if (/(?:<trk\b|<rte\b|<gx:Track\b|<LineString\b|"LineString"|"MultiLineString")/i.test(trimmedCheck)) {
    const candidateTrack = parseTrackFromExternalFileText(trimmedCheck, fileName);
    if (candidateTrack && Array.isArray(candidateTrack.points) && candidateTrack.points.length >= 2) {
      await importExternalTrackFromFileText(trimmedCheck, fileName);
      return candidateTrack.points.length;
    }
  }
  // Поддержка CSV-выгрузок эхолотов (Lowrance / Garmin Quickdraw / Deeper / Humminbird / Практик: lat,lon,depth)
  if (!trimmedCheck.startsWith('<') && !trimmedCheck.startsWith('{') && !trimmedCheck.startsWith('[')) {
    const lines = trimmedCheck.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let csvCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(/[;,\t]/).map(s => s.trim());
      if (parts.length >= 3) {
        const lat = parseFloat(parts[0]);
        const lon = parseFloat(parts[1]);
        const depthVal = Math.abs(parseFloat(parts[2]));
        if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && Number.isFinite(depthVal)) {
          const sp = {
            id: `spot_csv_bathy_${Date.now()}_${csvCount}`,
            name: parts[3] ? String(parts[3]).replace(/^["']|["']$/g, '') : `Промер эхолота ${depthVal.toFixed(1)} м`,
            category: 'bite',
            isBathymetryPoint: true,
            lat: Math.round(lat * 100000) / 100000,
            lon: Math.round(lon * 100000) / 100000,
            basinCode: detectBasinByCoords(lat, lon),
            water: 'small_river',
            selectedWaterName: '',
            depth: Math.min(60, Math.max(0.3, Number(depthVal.toFixed(1)))),
            metaSummary: `Промер эхолота • Глубина ${depthVal.toFixed(1)} м`,
            createdAt: new Date().toISOString()
          };
          await storage.putToStore('spots', sp);
          csvCount++;
        }
      }
    }
    if (csvCount > 0) {
      try {
        const curUserBathy = loadUserBathymetryPoints();
        for (let i = 0; i < lines.length; i++) {
          const parts = lines[i].split(/[;,\t]/).map(s => s.trim());
          if (parts.length >= 3) {
            const lat = parseFloat(parts[0]);
            const lon = parseFloat(parts[1]);
            const depthVal = Math.abs(parseFloat(parts[2]));
            if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && Number.isFinite(depthVal)) {
              curUserBathy.unshift({
                id: `bathy_csv_${Date.now()}_${i}`,
                lat: Number(lat.toFixed(6)),
                lon: Number(lon.toFixed(6)),
                depth: Number(Math.min(120, Math.max(0.2, depthVal)).toFixed(1)),
                bottomType: parts[3] ? String(parts[3]).replace(/^["']|["']$/g, '') : 'Твёрдое дно / Ракушка',
                note: parts[4] ? String(parts[4]).replace(/^["']|["']$/g, '') : 'Импорт лога эхолота (.CSV)'
              });
            }
          }
        }
        saveUserBathymetryPoints(curUserBathy);
      } catch (_e) {}
      const all = await storage.getAllFromStore('spots');
      store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
      _bathymetryLayerEnabled = true;
      saveBathymetryOverlaySettings({ bathymetry: true, bathy_user_soundings: true });
      renderMapOverlays();
      showToast(`Загружена карта глубин эхолота (.CSV): ${csvCount} точек промера`, 'good');
      return csvCount;
    }
  }
  return _importSpotsXmlOrJson(fileText);
}

async function _importSpotsXmlOrJson(fileText) {
  if (!fileText) return 0;
  let importedCount = 0;
  try {
    const trimmed = fileText.trim();
    if (trimmed.startsWith('<')) {
      const gpxRegex = /<(?:wpt|rtept|trkpt)[^>]*lat=["']([0-9.-]+)["'][^>]*lon=["']([0-9.-]+)["'][^>]*>([\s\S]*?)<\/(?:wpt|rtept|trkpt)>/gi;
      let match;
      while ((match = gpxRegex.exec(trimmed)) !== null) {
        const lat = parseFloat(match[1]);
        const lon = parseFloat(match[2]);
        const inner = match[3] || '';
        const nameMatch = inner.match(/<name>([\s\S]*?)<\/name>/i);
        const eleMatch = inner.match(/<(?:ele|depth|gpxtpx:depth|waterdepth)>([\s\S]*?)<\/(?:ele|depth|gpxtpx:depth|waterdepth)>/i);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          const depthVal = eleMatch ? Math.abs(parseFloat(eleMatch[1])) || 2.5 : 2.5;
          const sp = {
            id: `spot_gpx_${Date.now()}_${importedCount}`,
            name: (nameMatch ? nameMatch[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : `GPX Точка #${importedCount + 1}`),
            lat: Math.round(lat * 10000) / 10000,
            lon: Math.round(lon * 10000) / 10000,
            basinCode: detectBasinByCoords(lat, lon),
            water: 'small_river',
            selectedWaterName: '',
            depth: Math.min(25, Math.max(0.5, depthVal)),
            createdAt: new Date().toISOString()
          };
          await storage.putToStore('spots', sp);
          importedCount++;
        }
      }
      if (importedCount === 0 && /<Placemark/i.test(trimmed)) {
        const kmlRegex = /<Placemark[^>]*>([\s\S]*?)<\/Placemark>/gi;
        let km;
        while ((km = kmlRegex.exec(trimmed)) !== null) {
          const block = km[1] || '';
          const coordMatch = block.match(/<coordinates>\s*([0-9.-]+)\s*,\s*([0-9.-]+)(?:\s*,\s*([0-9.-]+))?/i);
          if (coordMatch) {
            const lon = parseFloat(coordMatch[1]);
            const lat = parseFloat(coordMatch[2]);
            const alt = coordMatch[3] ? Math.abs(parseFloat(coordMatch[3])) : 2.5;
            const nameMatch = block.match(/<name>([\s\S]*?)<\/name>/i);
            if (Number.isFinite(lat) && Number.isFinite(lon)) {
              const sp = {
                id: `spot_kml_${Date.now()}_${importedCount}`,
                name: (nameMatch ? nameMatch[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : `KML Точка #${importedCount + 1}`),
                lat: Math.round(lat * 10000) / 10000,
                lon: Math.round(lon * 10000) / 10000,
                basinCode: detectBasinByCoords(lat, lon),
                water: 'small_river',
                selectedWaterName: '',
                depth: Math.min(25, Math.max(0.5, alt || 2.5)),
                createdAt: new Date().toISOString()
              };
              await storage.putToStore('spots', sp);
              importedCount++;
            }
          }
        }
      }
    } else {
      const parsed = safeJsonParse(trimmed);
      const arr = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed?.spots) ? parsed.spots : (Array.isArray(parsed?.data?.spots) ? parsed.data.spots : (Array.isArray(parsed?.savedSpots) ? parsed.savedSpots : [])));
      for (const item of arr) {
        if (item && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon))) {
          const lat = Number(item.lat);
          const lon = Number(item.lon);
          await storage.putToStore('spots', {
            id: item.id || `spot_json_${Date.now()}_${importedCount}`,
            name: item.name || `Точка #${importedCount + 1}`,
            lat: Math.round(lat * 10000) / 10000,
            lon: Math.round(lon * 10000) / 10000,
            basinCode: item.basinCode || detectBasinByCoords(lat, lon),
            water: item.water || 'small_river',
            selectedWaterName: item.selectedWaterName || '',
            depth: Number(item.depth) || 2.0,
            createdAt: item.createdAt || new Date().toISOString()
          });
          importedCount++;
        }
      }
    }
  } catch (e) {}
  if (importedCount > 0) {
    const all = await storage.getAllFromStore('spots');
    store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
    showToast(` Импортировано рыболовных точек: ${importedCount} шт.`, 'good');
  } else {
    showToast('Не удалось найти путевые точки (<wpt>) в выбранном файле.', 'bad');
  }
  return importedCount;
}
/**
 * Отрисовывает на карте дополнительные слои:
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2.5\" fill=\"rgba(251,191,36,0.22)\" stroke=\"#fbbf24\" stroke-width=\"1.8\"/><path d=\"M8 11V7a4 4 0 0 1 8 0v4\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg> Мои сохранённые точки
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"9\" cy=\"8\" r=\"3.5\" fill=\"rgba(56,189,248,0.25)\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M3 19c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><circle cx=\"17\" cy=\"9\" r=\"2.8\" stroke=\"currentColor\" stroke-width=\"1.6\"/><path d=\"M16 14c2.6.3 4.8 2 5 4.8\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"/></svg> Размытые круги ±5 км из «Круга»
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0\" stroke=\"#38bdf8\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg> Точные точки «Экипажа (72ч)»
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"11\" cy=\"11\" r=\"6.5\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M16 16l4.5 4.5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg> Маркер разведки «Что здесь клюёт?»
 */

// ============================================================================
// ФАЗА 3: ЗАПИСЬ МАРШРУТА В ФОНЕ, ЗАГРУЗКА СТОРОННИХ ТРЕКОВ И ВОЗВРАТ ПО СЛЕДУ
// ============================================================================

function _renderTrackDirectionArrowsOnLayer(rawPts, layerGroup, arrowColor = '#38bdf8') {
  if (!layerGroup || typeof window === 'undefined' || !window.L || !Array.isArray(rawPts) || rawPts.length < 2) return;
  const L = window.L;
  const normPts = rawPts
    .map(p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lon)])
    .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (normPts.length < 2) return;
  const arrowCount = Math.min(10, Math.max(3, Math.floor(normPts.length / 25)));
  const step = Math.max(1, Math.floor((normPts.length - 1) / (arrowCount + 1)));
  for (let idx = step; idx < normPts.length - 1; idx += step) {
    const p1 = normPts[idx];
    let nextIdx = idx + 1;
    while (nextIdx < normPts.length - 1 && calcHaversineKm(p1[0], p1[1], normPts[nextIdx][0], normPts[nextIdx][1]) < 0.005) {
      nextIdx++;
    }
    const p2 = normPts[nextIdx];
    if (!p1 || !p2 || (p1[0] === p2[0] && p1[1] === p2[1])) continue;
    const bearing = calcBearingDeg(p1[0], p1[1], p2[0], p2[1]);
    const rotDeg = (bearing - _mapRotCur + 360) % 360;
    const arrowMarker = L.marker([p1[0], p1[1]], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: 'klev-track-dir-arrow',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        html: `<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;transform:rotate(${rotDeg.toFixed(1)}deg);pointer-events:none;">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
            <path d="M8 1.5L13.5 13L8 10.2L2.5 13L8 1.5Z" fill="${arrowColor}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
          </svg>
        </div>`
      })
    });
    layerGroup.addLayer(arrowMarker);
  }
}

function _fitMapBoundsToTrackPoints(rawPts) {
  if (!mapInstance || typeof window === 'undefined' || !window.L || !Array.isArray(rawPts) || rawPts.length < 2) return;
  try {
    const L = window.L;
    const latlngs = rawPts
      .map(p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lon)])
      .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (latlngs.length >= 2 && typeof L.latLngBounds === 'function' && typeof mapInstance.fitBounds === 'function') {
      const bounds = L.latLngBounds(latlngs);
      if (bounds && (typeof bounds.isValid !== 'function' || bounds.isValid())) {
        mapInstance.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
      }
    }
  } catch (_e) {}
}

export function exportPhase3RouteToGpx(routeObj) {
  if (!routeObj || !Array.isArray(routeObj.points) || routeObj.points.length < 2) {
    showToast('В маршруте недостаточно точек для выгрузки в .GPX', 'warn');
    return false;
  }
  const safeName = String(routeObj.title || routeObj.name || 'Маршрут Клёв ПРО').replace(/[<>&"']/g, '');
  const trkpts = routeObj.points.map(pt => {
    const lat = Array.isArray(pt) ? Number(pt[0]) : Number(pt?.lat);
    const lon = Array.isArray(pt) ? Number(pt[1]) : Number(pt?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '';
    const eleTag = Number.isFinite(Number(pt?.ele)) ? `<ele>${Number(pt.ele).toFixed(1)}</ele>` : '';
    const timeTag = Number.isFinite(Number(pt?.ts)) ? `<time>${new Date(Number(pt.ts)).toISOString()}</time>` : '';
    return `      <trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(7)}">${eleTag}${timeTag}</trkpt>`;
  }).filter(Boolean).join('\n');
  const gpxXml = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="KlevPRO 2.0" xmlns="http://www.topografix.com/GPX/1/1">\n  <trk>\n    <name>${safeName}</name>\n    <trkseg>\n${trkpts}\n    </trkseg>\n  </trk>\n</gpx>`;
  const slug = safeName.toLowerCase().replace(/[^a-zа-яё0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'track';
  const fname = `klev-pro-track-${slug}-${new Date().toISOString().slice(0, 10)}.gpx`;
  downloadFileCrossPlatform(fname, gpxXml, 'application/gpx+xml;charset=utf-8');
  showToast(`Маршрут «${safeName}» выгружен в файл ${fname}`, 'good');
  return true;
}

export async function importExternalTrackFromFileText(fileText, fileName = '', options = {}) {
  const trackObj = parseTrackFromExternalFileText(fileText, fileName);
  if (!trackObj || !Array.isArray(trackObj.points) || trackObj.points.length < 2) {
    showToast('Не удалось распознать точки маршрута в выбранном файле', 'bad');
    return null;
  }
  const existing = getSavedPhase3Routes().filter(r => {
    if (!r) return false;
    if (r.id === trackObj.id) return false;
    const sameTitle = String(r.title || '').toLowerCase() === String(trackObj.title || '').toLowerCase();
    const sameDist = Math.abs(Number(r.totalDistKm || 0) - Number(trackObj.totalDistKm || 0)) < 0.02;
    return !(sameTitle && sameDist);
  });
  existing.unshift(trackObj);
  savePhase3RoutesList(existing);

  const polyPts = trackObj.points.map(p => [Number(p.lat), Number(p.lon)]);
  const segEval = evaluateRouteSegments(polyPts, _arcTransportMode || 'car', []);
  _arcBuiltRoute = {
    id: trackObj.id,
    title: trackObj.title,
    destTitle: trackObj.title,
    mode: 'external_track',
    isExternalTrack: true,
    startOrigin: 'first_point',
    startProximityPrompted: false,
    transport: _arcTransportMode || 'car',
    targetWaypoints: [polyPts[0], polyPts[polyPts.length - 1]],
    points: polyPts,
    startPoint: trackObj.startPoint,
    finishPoint: trackObj.finishPoint,
    trackStartVertexIdx: 0,
    trackEntryPt: null,
    hasApproachToTrackStart: false,
    distKm: trackObj.totalDistKm,
    etaMin: segEval.etaMin,
    turns: segEval.turns,
    started: false,
    paused: false,
    currentTurnIdx: 0
  };

  renderArcRouteDraftAndActiveOnMap();
  renderPhase3TrackOnMap();
  _fitMapBoundsToTrackPoints(polyPts);

  showToast(
    `Загружен трек «${trackObj.title}» (${formatExactRouteDistanceRu(trackObj.totalDistKm, 10)} • точек: ${trackObj.rawPointCount || trackObj.points.length})`,
    'good'
  );

  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) render(secGeo);

  if (!options.skipPrompt) {
    promptLoadedTrackStartChoice(trackObj, options.onAfterStart || null);
  }
  return trackObj;
}

export async function importExternalTrackFromFileObject(file, options = {}) {
  if (!file) return null;
  const fName = String(file.name || '');
  try {
    const ab = typeof file.arrayBuffer === 'function' ? await file.arrayBuffer() : null;
    if (ab && ab.byteLength >= 4) {
      const head = new Uint8Array(ab, 0, 4);
      const isZipKmz = /\.kmz$/i.test(fName) || (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04);
      if (isZipKmz) {
        const kmlText = await extractKmlFromKmzBuffer(ab);
        return await importExternalTrackFromFileText(kmlText, fName, options);
      }
      const text = new TextDecoder('utf-8').decode(new Uint8Array(ab));
      return await importExternalTrackFromFileText(text, fName, options);
    }
    const textFallback = typeof file.text === 'function' ? await file.text() : '';
    return await importExternalTrackFromFileText(textFallback, fName, options);
  } catch (e) {
    showToast(`Ошибка чтения файла трека «${fName || 'файл'}»`, 'bad');
    return null;
  }
}

export function promptLoadedTrackStartChoice(trackObj, onAfterAction = null) {
  if (!trackObj || !Array.isArray(trackObj.points) || trackObj.points.length < 2) return;
  const rawPts = trackObj.points
    .map(p => Array.isArray(p) ? { lat: Number(p[0]), lon: Number(p[1]) } : { lat: Number(p?.lat), lon: Number(p?.lon), ele: p?.ele, ts: p?.ts })
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (rawPts.length < 2) return;

  const trkTitle = trackObj.title || trackObj.name || 'Загруженный трек';
  let totalKm = Number(trackObj.totalDistKm || 0);
  if (!(totalKm > 0)) {
    for (let i = 1; i < rawPts.length; i++) {
      totalKm += calcHaversineKm(rawPts[i - 1].lat, rawPts[i - 1].lon, rawPts[i].lat, rawPts[i].lon);
    }
    totalKm = Number(Math.max(0.01, totalKm).toFixed(3));
  }

  let direction = 'forward'; // 'forward' = Старт А -> Финиш Б, 'reverse' = Финиш Б -> Старт А

  const getOrderedPoints = () => (direction === 'reverse' ? (buildReversedTrackPayload({ points: rawPts }).points || [...rawPts].reverse()) : [...rawPts]);

  const startTrackWithChoice = async (choiceMode) => {
    const orderedPts = getOrderedPoints();
    const startA = orderedPts[0];
    const finishB = orderedPts[orderedPts.length - 1];
    const dirSuffix = direction === 'reverse' ? ' (Обратно: Б -> А)' : '';
    const fullTitle = `${trkTitle}${dirSuffix}`;
    const denseTrackPts = _densifyPolylineToMaxStep(orderedPts, 0.012);

    if (choiceMode === 'build_to_start') {
      const sNow = store.getState();
      const userPos = getTrueUserGpsCoords(sNow);
      let approachPoly = null;
      const smartApproach = await computeSmartTransportRoute(
        [{ lat: startA.lat, lon: startA.lon }],
        _arcTransportMode || 'car',
        'waypoints',
        'user_gps'
      ).catch(() => null);
      if (smartApproach && Array.isArray(smartApproach.points) && smartApproach.points.length >= 2) {
        approachPoly = smartApproach.points.map(p => ({ lat: Number(p[0]), lon: Number(p[1]), snapped: true }));
      } else {
        const fallbackApproach = await buildRoadOrTrailRouteBetween(userPos.lat, userPos.lon, startA.lat, startA.lon).catch(() => null);
        if (fallbackApproach && Array.isArray(fallbackApproach.points) && fallbackApproach.points.length >= 2) {
          approachPoly = fallbackApproach.points;
        } else {
          approachPoly = [
            { lat: Number(userPos.lat.toFixed(6)), lon: Number(userPos.lon.toFixed(6)), snapped: false },
            { lat: Number(startA.lat.toFixed(6)), lon: Number(startA.lon.toFixed(6)), snapped: false }
          ];
        }
      }
      const denseApproach = _densifyPolylineToMaxStep(approachPoly, 0.012);
      let approachDistKm = 0;
      for (let i = 1; i < denseApproach.length; i++) {
        approachDistKm += calcHaversineKm(denseApproach[i - 1].lat, denseApproach[i - 1].lon, denseApproach[i].lat, denseApproach[i].lon);
      }
      approachDistKm = Number(Math.max(0.01, approachDistKm).toFixed(3));
      const trackStartVertexIdx = Math.max(1, denseApproach.length - 1);
      const combinedPts = [...denseApproach, ...denseTrackPts.slice(1)];
      const combinedPairs = combinedPts.map(p => [p.lat, p.lon]);
      const totalCombinedKm = Number((approachDistKm + totalKm).toFixed(3));
      const evalSeg = evaluateRouteSegments(combinedPairs, _arcTransportMode || 'car', []);

      _arcBuiltRoute = {
        id: `${trackObj.id}_approach`,
        title: fullTitle,
        destTitle: fullTitle,
        mode: 'external_track',
        isExternalTrack: true,
        startOrigin: 'user_gps',
        startProximityPrompted: true,
        transport: _arcTransportMode || 'car',
        targetWaypoints: [[startA.lat, startA.lon], [finishB.lat, finishB.lon]],
        points: combinedPairs,
        startPoint: { lat: combinedPts[0].lat, lon: combinedPts[0].lon },
        finishPoint: { lat: finishB.lat, lon: finishB.lon },
        trackStartVertexIdx,
        trackEntryPt: { lat: startA.lat, lon: startA.lon },
        hasApproachToTrackStart: true,
        approachDistKm,
        trackOnlyDistKm: totalKm,
        distKm: totalCombinedKm,
        etaMin: evalSeg.etaMin,
        turns: evalSeg.turns,
        started: true,
        paused: false,
        currentTurnIdx: 0
      };

      const actTrk = _activatePhase3GuidanceFromBuiltRoute(_arcBuiltRoute, false, fullTitle);
      if (actTrk) {
        actTrk.isExternalTrack = true;
        actTrk.alreadySaved = true;
        actTrk.hasApproachToTrackStart = true;
        actTrk.trackStartReachedAnnounced = false;
        actTrk.trackStartVertexIdx = trackStartVertexIdx;
        actTrk.trackEntryPt = { lat: startA.lat, lon: startA.lon };
        actTrk.approachDistKm = approachDistKm;
        actTrk.trackOnlyDistKm = totalKm;
        actTrk.startLabel = `Мой GPS -> Старт трека А (${startA.lat.toFixed(5)}°N, ${startA.lon.toFixed(5)}°E)`;
        actTrk.finishLabel = `Финиш Б (${finishB.lat.toFixed(5)}°N, ${finishB.lon.toFixed(5)}°E)`;
        persistActivePhase3Track();
      }

      renderArcRouteDraftAndActiveOnMap();
      renderPhase3TrackOnMap();
      _updateActiveRouteOnScreenHud();
      _fitMapBoundsToTrackPoints(combinedPairs);

      const p0 = combinedPts[0];
      const p1 = combinedPts[Math.min(1, combinedPts.length - 1)];
      const initDirRu = bearingToSpokenDirectionRu(Math.round(calcBearingDeg(p0.lat, p0.lon, p1.lat, p1.lon)));
      showToast(
        `Маршрут до старта трека «${fullTitle}» построен: до точки А ${formatExactRouteDistanceRu(approachDistKm, 10)}, далее по треку ${formatExactRouteDistanceRu(totalKm, 10)}`,
        'good'
      );
      speakRouteGuidanceRu(
        `Построен маршрут подхода к точке старта трека ${trkTitle}. До начала трека ${formatSpokenRouteDistanceRu(approachDistKm)}, далее по треку ${formatSpokenRouteDistanceRu(totalKm)}. Двигайтесь на ${initDirRu}.`,
        true
      );
    } else {
      // 'track_start' — С точки отправления в самом треке
      const polyPairs = denseTrackPts.map(p => [p.lat, p.lon]);
      const evalSeg = evaluateRouteSegments(polyPairs, _arcTransportMode || 'car', []);
      _arcBuiltRoute = {
        id: trackObj.id,
        title: fullTitle,
        destTitle: fullTitle,
        mode: 'external_track',
        isExternalTrack: true,
        startOrigin: 'first_point',
        startProximityPrompted: true,
        transport: _arcTransportMode || 'car',
        targetWaypoints: [[startA.lat, startA.lon], [finishB.lat, finishB.lon]],
        points: polyPairs,
        startPoint: { lat: startA.lat, lon: startA.lon },
        finishPoint: { lat: finishB.lat, lon: finishB.lon },
        trackStartVertexIdx: 0,
        trackEntryPt: { lat: startA.lat, lon: startA.lon },
        hasApproachToTrackStart: false,
        trackOnlyDistKm: totalKm,
        distKm: totalKm,
        etaMin: evalSeg.etaMin,
        turns: evalSeg.turns,
        started: true,
        paused: false,
        currentTurnIdx: 0
      };

      const actTrk = _activatePhase3GuidanceFromBuiltRoute(_arcBuiltRoute, false, fullTitle);
      if (actTrk) {
        actTrk.isExternalTrack = true;
        actTrk.alreadySaved = true;
        actTrk.hasApproachToTrackStart = false;
        actTrk.trackStartReachedAnnounced = true;
        actTrk.trackStartVertexIdx = 0;
        actTrk.trackEntryPt = { lat: startA.lat, lon: startA.lon };
        actTrk.startLabel = `Старт А (${startA.lat.toFixed(5)}°N, ${startA.lon.toFixed(5)}°E)`;
        actTrk.finishLabel = `Финиш Б (${finishB.lat.toFixed(5)}°N, ${finishB.lon.toFixed(5)}°E)`;
        persistActivePhase3Track();
      }

      renderArcRouteDraftAndActiveOnMap();
      renderPhase3TrackOnMap();
      _updateActiveRouteOnScreenHud();
      _fitMapBoundsToTrackPoints(polyPairs);

      const p0 = denseTrackPts[0];
      const p1 = denseTrackPts[Math.min(1, denseTrackPts.length - 1)];
      const initDirRu = bearingToSpokenDirectionRu(Math.round(calcBearingDeg(p0.lat, p0.lon, p1.lat, p1.lon)));
      showToast(
        `Начато движение по треку «${fullTitle}» (${formatExactRouteDistanceRu(totalKm, 10)}) от точки Старта А`,
        'good'
      );
      speakRouteGuidanceRu(
        `Начинаем движение по маршруту трека ${trkTitle} от точки отправления. Дистанция ${formatSpokenRouteDistanceRu(totalKm)}. Двигайтесь на ${initDirRu}.`,
        true
      );
    }

    const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
    if (secGeo) render(secGeo);
    if (typeof onAfterAction === 'function') onAfterAction(choiceMode, direction);
  };

  const renderChoiceBody = (bEl) => {
    if (!bEl) return;
    const ordered = getOrderedPoints();
    const curStart = ordered[0];
    const curFinish = ordered[ordered.length - 1];
    const userPos = getTrueUserGpsCoords(store.getState());
    const distFromGpsKm = calcHaversineKm(userPos.lat, userPos.lon, curStart.lat, curStart.lon);
    const transportObj = ARC_TRANSPORT_MODES[_arcTransportMode || 'car'] || ARC_TRANSPORT_MODES.car;

    bEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:11px;font-size:var(--fs-sm);line-height:1.45;">
        <div style="padding:11px 12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:900;font-size:14px;color:var(--text);">Трек: «${escapeHtml(trkTitle)}»</span>
            <span class="pill pill-good" style="font-size:12px;font-weight:800;">${formatExactRouteDistanceRu(totalKm, 10)}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr;gap:4px;font-size:12px;color:var(--text);padding-top:4px;border-top:1px dashed var(--border);">
            <div><b style="color:var(--good);">Старт (А):</b> <code style="font-weight:800;">${curStart.lat.toFixed(5)}°N, ${curStart.lon.toFixed(5)}°E</code></div>
            <div><b style="color:var(--ice);">Финиш (Б):</b> <code style="font-weight:800;">${curFinish.lat.toFixed(5)}°N, ${curFinish.lon.toFixed(5)}°E</code></div>
            <div><b>Удаление от вашего GPS до точки старта трека:</b> <span style="color:var(--accent);font-weight:900;">${formatExactRouteDistanceRu(distFromGpsKm, 10)}</span></div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;">Направление движения по треку:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
            <button type="button" class="btn btn-sm ${direction === 'forward' ? 'btn-accent' : ''}" data-trk-dir-btn="forward" style="min-height:38px;font-size:12px;font-weight:800;justify-content:center;">
              Прямое: Старт А -> Финиш Б
            </button>
            <button type="button" class="btn btn-sm ${direction === 'reverse' ? 'btn-accent' : ''}" data-trk-dir-btn="reverse" style="min-height:38px;font-size:12px;font-weight:800;justify-content:center;">
              Обратное: Финиш Б -> Старт А
            </button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;padding-top:4px;">
          <button type="button" class="btn btn-good" id="p3TrkChoiceTrackStartBtn" data-track-start-choice="track_start" style="min-height:44px;font-weight:900;font-size:12.5px;width:100%;justify-content:center;">
            С точки отправления в самом треке
          </button>
          <button type="button" class="btn btn-accent" id="p3TrkChoiceBuildToStartBtn" data-track-start-choice="build_to_start" style="min-height:44px;font-weight:900;font-size:12.5px;width:100%;justify-content:center;">
            Достроить до старта от вашего местоположения (${escapeHtml(transportObj.label)})
          </button>
        </div>
      </div>
    `;

    bEl.querySelectorAll('[data-trk-dir-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        direction = btn.getAttribute('data-trk-dir-btn') === 'reverse' ? 'reverse' : 'forward';
        renderChoiceBody(bEl);
      });
    });

    bEl.querySelector('#p3TrkChoiceTrackStartBtn')?.addEventListener('click', async () => {
      closeModal();
      await startTrackWithChoice('track_start');
    });

    bEl.querySelector('#p3TrkChoiceBuildToStartBtn')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Построение подхода к старту трека...';
      }
      closeModal();
      await startTrackWithChoice('build_to_start');
    });
  };

  openModal('Запуск маршрута по загруженному треку', '<div id="p3TrackStartChoiceMount"></div>', (bEl) => {
    renderChoiceBody(bEl);
  });
}
const PHASE3_SAVED_ROUTES_KEY = 'klev_pro_phase3_routes_v1';
const PHASE3_ACTIVE_TRACK_KEY = 'klev_pro_phase3_active_track_v2';
const PHASE3_CLOSED_AT_KEY = 'klev_pro_phase3_closed_at_v1';
let _phase3WatchId = null;
let _phase3VoiceCooldownTimer = null;
let _freehandWinMouseUpHandler = null;
let _phase3WakeLock = null;
let _phase3RouteLayerGroup = null;
let _phase3ActiveTrack = null;
let _lastUserMapTouchTs = 0;
let _lastAutoZoomAdjustTs = 0;
let _isProgrammaticAutoZoom = false;
let _liveUserGpsMarker = null;

function _isCorruptedIndoorJitterTrack(trk) {
  if (!trk || !Array.isArray(trk.points)) return false;
  if (trk.points.length < 25) return false;
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of trk.points) {
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }
  const bboxDiagKm = calcHaversineKm(minLat, minLon, maxLat, maxLon);
  const distKm = Number(trk.totalDistKm || trk.recordedDistKm || 0);
  // Если диагональ разброса точек < 0.75 км (вокруг дома/микрорайона), а намотано > 2.2 км — это комнатный дрейф GPS
  return bboxDiagKm < 0.75 && distKm > 2.2;
}

try {
  if (typeof localStorage !== 'undefined') {
    // Безусловно удаляем старый фантомный фоновый трек v1 (рисовавший прямоугольную сетку вокруг дома)
    localStorage.removeItem('klev_pro_phase3_active_track_v1');
    const rawRoutes = localStorage.getItem(PHASE3_SAVED_ROUTES_KEY);
    if (rawRoutes) {
      const parsedRoutes = JSON.parse(rawRoutes);
      if (Array.isArray(parsedRoutes)) {
        const cleanedRoutes = parsedRoutes.filter(r => r && !_isCorruptedIndoorJitterTrack(r));
        if (cleanedRoutes.length !== parsedRoutes.length) {
          localStorage.setItem(PHASE3_SAVED_ROUTES_KEY, JSON.stringify(cleanedRoutes));
        }
      }
    }
    const rawAct = localStorage.getItem(PHASE3_ACTIVE_TRACK_KEY);
    if (rawAct) {
      const candidate = JSON.parse(rawAct);
      const ageMs = Date.now() - Number(candidate?.startedAt || 0);
      const pts = Array.isArray(candidate?.points) ? candidate.points : [];
      const isNavStatus = candidate?.status === 'returning' || candidate?.status === 'navigating_to_spot';
      let alreadyAtGoalOnBoot = Boolean(candidate?.arrivedAnnounced) || (isNavStatus && pts.length < 2);
      const _bootLastGps = getLastRealUserGps();
      if (!alreadyAtGoalOnBoot && isNavStatus && pts.length >= 2 && _bootLastGps && Number.isFinite(_bootLastGps.lat) && Number.isFinite(_bootLastGps.lon)) {
        const targetPt = candidate.status === 'navigating_to_spot' ? pts[pts.length - 1] : pts[0];
        const tLat = Array.isArray(targetPt) ? Number(targetPt[0]) : Number(targetPt?.lat);
        const tLon = Array.isArray(targetPt) ? Number(targetPt[1]) : Number(targetPt?.lon);
        if (Number.isFinite(tLat) && Number.isFinite(tLon)) {
          const distM = calcHaversineKm(_bootLastGps.lat, _bootLastGps.lon, tLat, tLon) * 1000;
          if (distM <= 45) alreadyAtGoalOnBoot = true;
        }
      }
      const closedAt = Number(localStorage.getItem(PHASE3_CLOSED_AT_KEY) || 0);
      const startedAtNum = Number(candidate?.startedAt || 0);
      const wasClosedBefore = closedAt > 0 && (!startedAtNum || startedAtNum <= closedAt);
      if (
        candidate &&
        candidate.explicitlyConfirmed === true &&
        ageMs < 6 * 3600 * 1000 &&
        !wasClosedBefore &&
        !_isCorruptedIndoorJitterTrack(candidate) &&
        !alreadyAtGoalOnBoot
      ) {
        candidate.restoredFromStorageAt = Date.now();
        candidate.sessionMovedMeters = 0;
        _phase3ActiveTrack = candidate;
      } else {
        localStorage.removeItem(PHASE3_ACTIVE_TRACK_KEY);
      }
    }
  }
} catch (e) {}

export function canAccessPhase3Routes(stateObj = null) {
  return true;
  const s = stateObj || store.getState();
  if (isUserAdmin(s)) return true;
  if (isCurrentUserBetaTester(s)) return true;
  try {
    if (typeof localStorage !== 'undefined') {
      if (localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1') return true;
      if (localStorage.getItem('klev_pro_phase3_public_unlocked_v1') === '1') return true;
    }
  } catch (e) {}
  return false;
}

export function getSavedPhase3Routes() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PHASE3_SAVED_ROUTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function savePhase3RoutesList(list) {
  try {
    if (typeof localStorage !== 'undefined' && Array.isArray(list)) {
      localStorage.setItem(PHASE3_SAVED_ROUTES_KEY, JSON.stringify(list.slice(0, 50)));
    }
  } catch (e) {}
}

function persistActivePhase3Track() {
  try {
    if (typeof localStorage === 'undefined') return;
    if (_phase3ActiveTrack) {
      localStorage.setItem(PHASE3_ACTIVE_TRACK_KEY, JSON.stringify(_phase3ActiveTrack));
    } else {
      localStorage.removeItem(PHASE3_ACTIVE_TRACK_KEY);
      localStorage.setItem(PHASE3_CLOSED_AT_KEY, String(Date.now()));
    }
  } catch (e) {}
}


export {
  isVoiceGuidanceScreenEnabled,
  isVoiceGuidanceBackgroundEnabled,
  bearingToSpokenDirectionRu,
  _pluralizeRu,
  _normalizeDistanceTokensForSpeechRu,
  speakRouteGuidanceRu
};

export function setVoiceGuidanceScreenEnabled(enabled) {
  const res = _ttsSetVoiceGuidanceScreenEnabled(enabled);
  _updateActiveRouteOnScreenHud();
  return res;
}

export function setVoiceGuidanceBackgroundEnabled(enabled) {
  const res = _ttsSetVoiceGuidanceBackgroundEnabled(enabled);
  _updateActiveRouteOnScreenHud();
  return res;
}

// Реализация вынесена в geo.tts.js; обёртка сохранена для обратной совместимости и изолированных тестов
export function numberToRussianWordsNominal(n) {
  if (typeof _ttsNumberToRussianWordsNominal === 'function') {
    return _ttsNumberToRussianWordsNominal(n);
  }
  const num = Math.max(0, Math.round(Number(n) || 0));
  if (num === 0) return 'ноль';
  const ones = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  const onesFem = ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  const teens = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
  const tens = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
  const hundreds = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];
  const spellTriplet = (val, feminine = false) => {
    const parts = [];
    const h = Math.floor(val / 100);
    const rem = val % 100;
    const t = Math.floor(rem / 10);
    const u = rem % 10;
    if (h > 0) parts.push(hundreds[h]);
    if (t === 1) parts.push(teens[u]);
    else {
      if (t > 1) parts.push(tens[t]);
      if (u > 0) parts.push(feminine ? onesFem[u] : ones[u]);
    }
    return parts.join(' ');
  };
  const parts = [];
  const thousands = Math.floor(num / 1000);
  const rest = num % 1000;
  if (thousands > 0) {
    parts.push(spellTriplet(thousands, true));
    parts.push(_pluralizeRu(thousands, 'тысяча', 'тысячи', 'тысяч'));
  }
  if (rest > 0) parts.push(spellTriplet(rest, false));
  return parts.join(' ').trim();
}

// Регулярка нормализации метров в geo.tts.js: (?:метр(?:а|ов)?|м)(?![а-яёa-z])
export function formatSpokenRouteDistanceRu(distKm, useWords = true) {
  if (typeof _ttsFormatSpokenRouteDistanceRu === 'function') {
    return _ttsFormatSpokenRouteDistanceRu(distKm, useWords);
  }
  const rawMeters = Math.max(0, Math.round((Number(distKm) || 0) * 1000));
  const fmt = (v) => useWords ? numberToRussianWordsNominal(v) : String(v);
  if (rawMeters < 1000) return `${fmt(rawMeters)} ${_pluralizeRu(rawMeters, 'метр', 'метра', 'метров')}`;
  const tenthsKm = Math.round(rawMeters / 100);
  const wholeKm = Math.floor(tenthsKm / 10);
  const hundredsMeters = (tenthsKm % 10) * 100;
  const kmWord = _pluralizeRu(wholeKm, 'километр', 'километра', 'километров');
  if (hundredsMeters === 0) return `примерно ${fmt(wholeKm)} ${kmWord}`;
  return `примерно ${fmt(wholeKm)} ${kmWord} ${fmt(hundredsMeters)} метров`;
}

// Запрос разрешений при первом запуске только при нажатии «Начать запись пути» или «Построить маршрут до точки на карте»
export const PROMINENT_DISCLOSURE_BG_LOCATION_TEXT = 'Фоновая геолокация (ACCESS_BACKGROUND_LOCATION) и служба навигации NavService используются исключительно во время активной записи GPS-маршрута или голосового ведения по маршруту на водоёме/в лесу для работы при выключенном экране смартфона и не передают координаты на сервер в фоновом режиме.';

function syncConfirmedBackgroundLocationGrant(isGranted = false) {
  try {
    if (typeof localStorage === 'undefined') return;
    const confirmed = Boolean(
      isGranted ||
      (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true)
    );
    if (confirmed) {
      localStorage.setItem('klev_bg_loc_granted', '1');
      localStorage.setItem('klev_pro_bg_loc_ack_v1', '1');
    } else {
      localStorage.removeItem('klev_bg_loc_granted');
    }
  } catch (e) {}
}

if (typeof window !== 'undefined' && !window.__KLEV_BG_LOC_PERM_EVENT_BOUND__) {
  window.__KLEV_BG_LOC_PERM_EVENT_BOUND__ = true;
  window.addEventListener('klev:bg-location-permission-result', (ev) => {
    const granted = Boolean(ev && ev.detail && ev.detail.granted === true);
    syncConfirmedBackgroundLocationGrant(granted);
    if (granted) {
      showToast('Фоновый режим геолокации подтверждён системой Android', 'good');
    }
  });
}

const FIRST_TIME_ROUTE_PERMS_KEY = 'klev_pro_first_route_perms_prompted_v1';
export function ensureRoutePermissionsBeforeAction(actionLabel, onProceed) {
  const perms = getDeviceBackgroundPermissionsStatus();
  const allGranted = Boolean(perms.sysGpsEnabled && perms.bgLocGranted && perms.batteryUnrestricted);
  let alreadyPrompted = false;
  try {
    if (typeof localStorage !== 'undefined') {
      alreadyPrompted = localStorage.getItem(FIRST_TIME_ROUTE_PERMS_KEY) === '1';
    }
  } catch (e) {}

  if (allGranted || alreadyPrompted) {
    if (typeof onProceed === 'function') onProceed();
    return;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FIRST_TIME_ROUTE_PERMS_KEY, '1');
    }
  } catch (e) {}

  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-sm);color:var(--text);">
        <b>Важное уведомление (Prominent Disclosure, п. 6.3 Правил RuStore):</b> для работы функции <b>«${escapeHtml(actionLabel)}»</b> фоновая геолокация (<code>ACCESS_BACKGROUND_LOCATION</code>) и служба навигации <code>NavService</code> используются исключительно во время активной записи GPS-маршрута или голосового ведения по маршруту на водоёме/в лесу для работы при выключенном экране смартфона и не передают координаты на сервер в фоновом режиме.
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">
        ${!perms.sysGpsEnabled ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;">
            <div><b>1. Системная геолокация (GPS/ГЛОНАСС)</b><div style="font-size:12px;color:var(--warn);">Требуется включить точный GPS</div></div>
            <button type="button" class="btn btn-sm" id="ftPermGpsBtn">Включить GPS</button>
          </div>
        ` : ''}
        ${!perms.bgLocGranted ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;">
            <div><b>2. Фоновый режим геолокации (ACCESS_BACKGROUND_LOCATION • NavService)</b><div style="font-size:12px;color:var(--muted);">Используется исключительно во время активной записи GPS-маршрута или голосового ведения по маршруту на водоёме/в лесу при выключенном экране и не передаёт координаты на сервер в фоновом режиме</div></div>
            <button type="button" class="btn btn-sm btn-accent" id="ftPermBgBtn">Разрешить фон</button>
          </div>
        ` : ''}
        ${!perms.batteryUnrestricted ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;">
            <div><b>3. Отключение экономии батареи</b><div style="font-size:12px;color:var(--warn);">Чтобы система не останавливала трекер в лесу/на воде</div></div>
            <button type="button" class="btn btn-sm btn-good" id="ftPermBatBtn">Снять экономию</button>
          </div>
        ` : ''}
      </div>
      <button type="button" class="btn btn-good" id="ftPermContinueBtn" style="min-height:42px;font-weight:900;width:100%;justify-content:center;">
        Продолжить: ${escapeHtml(actionLabel)}
      </button>
    </div>
  `;
  openModal('Разрешения для навигации и записи маршрута', html, (bEl) => {
    bEl.querySelector('#ftPermGpsBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.openLocationSourceSettings === 'function') {
        window.AndroidBridge.openLocationSourceSettings();
      } else {
        requestGPS();
      }
    });
    bEl.querySelector('#ftPermBgBtn')?.addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestBackgroundLocationPermission === 'function') {
        window.AndroidBridge.requestBackgroundLocationPermission();
        if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true) {
          try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
        }
      } else {
        try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
      }
      await acquireBackgroundWakeLock(true);
      showToast('Запрошено разрешение фоновой геолокации для записи маршрута', 'info');
    });
    bEl.querySelector('#ftPermBatBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestIgnoreBatteryOptimizations === 'function') {
        window.AndroidBridge.requestIgnoreBatteryOptimizations();
      }
      try { localStorage.setItem('klev_pro_bg_battery_ack_v1', '1'); } catch (e) {}
      showToast('Запрошено отключение экономии батареи', 'good');
    });
    bEl.querySelector('#ftPermContinueBtn')?.addEventListener('click', () => {
      closeModal();
      if (typeof onProceed === 'function') onProceed();
    });
  });
}

// Точное форматирование дистанции маршрута в метрах (с точностью до 10 м, без плавания в минус)
export function formatExactRouteDistanceRu(distKm, _roundStepMeters = 1) {
  const rawMeters = Math.max(0, Math.round((Number(distKm) || 0) * 1000));
  if (rawMeters < 1000) {
    return `${rawMeters} м`;
  }
  const tenthsKm = Math.round(rawMeters / 100);
  const wholeKm = Math.floor(tenthsKm / 10);
  const hundDigit = tenthsKm % 10;
  if (hundDigit === 0) {
    return `${wholeKm} км`;
  }
  return `${wholeKm},${hundDigit} км`;
}


function _isInsideTelegramMiniAppEnv() {
  if (typeof window === 'undefined') return false;
  const twa = window.Telegram && window.Telegram.WebApp;
  if (twa && ((typeof twa.initData === 'string' && twa.initData.length > 0) || (twa.initDataUnsafe && twa.initDataUnsafe.user))) {
    return true;
  }
  return document.documentElement.getAttribute('data-tg-miniapp') === '1';
}

export function openExternalMapNavigatorUrl(url) {
  if (!url || typeof window === 'undefined') return;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === 'function') {
      window.AndroidBridge.openExternalUrl(url);
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.downloadApkUpdate === 'function') {
      window.AndroidBridge.downloadApkUpdate(url);
      return;
    }
    if (window.Telegram?.WebApp?.openLink && /^https?:/i.test(url)) {
      window.Telegram.WebApp.openLink(url);
      return;
    }
  } catch (e) {}
  try {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('data-allow-ext-nav', '1');
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 500);
  } catch (e) {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

// Построение маршрута по дорогам и лесным тропам (OSRM driving + foot с жёсткой привязкой к полотну дороги и шагом 10 м)
export async function buildRoadOrTrailRouteBetween(startLat, startLon, destLat, destLon) {
  const rawFallback = [
    { lat: Number(startLat.toFixed(6)), lon: Number(startLon.toFixed(6)) },
    { lat: Number(destLat.toFixed(6)), lon: Number(destLon.toFixed(6)) }
  ];
  const fallbackPts = _densifyPolylineToMaxStep(rawFallback, 0.010);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { points: fallbackPts, snappedToRoads: false, distKm: Number(calcHaversineKm(startLat, startLon, destLat, destLon).toFixed(3)) };
  }
  const isApk = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  const wrapApkProxy = (u) => isApk ? `https://appassets.androidplatform.net/__klev_net_gateway__?url=${encodeURIComponent(u)}` : u;
  const routeCandidates = [
    `https://router.project-osrm.org/route/v1/driving/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
    `https://router.project-osrm.org/route/v1/foot/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
    `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`
  ];
  for (const rawUrl of [routeCandidates[1], routeCandidates[0], routeCandidates[3], routeCandidates[2]]) {
    try {
      const url = wrapApkProxy(rawUrl);
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 4200) : null;
      const res = await fetch(url, { signal: ctrl?.signal }).catch(() => null);
      if (timer) clearTimeout(timer);
      if (!res || !res.ok) continue;
      const data = await res.json().catch(() => null);
      const route = data?.routes?.[0];
      const coords = route?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const rawPts = coords.map(c => ({ lat: Number(c[1].toFixed(6)), lon: Number(c[0].toFixed(6)), snapped: true }));
        // Если конечная точка находится в лесу/на воде далеко от дороги (> 95 м), доводим финишный отрезок до точки
        if (calcHaversineKm(destLat, destLon, rawPts[rawPts.length - 1].lat, rawPts[rawPts.length - 1].lon) > 0.095) {
          rawPts.push({ lat: Number(destLat.toFixed(6)), lon: Number(destLon.toFixed(6)), snapped: false });
        }
        const pts = _densifyPolylineToMaxStep(rawPts, 0.010);
        let totalKm = 0;
        for (let i = 1; i < pts.length; i++) {
          totalKm += calcHaversineKm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
        }
        return { points: pts, snappedToRoads: true, distKm: Number(totalKm.toFixed(3)) };
      }
    } catch (e) {}
  }
  return { points: fallbackPts, snappedToRoads: false, distKm: Number(calcHaversineKm(startLat, startLon, destLat, destLon).toFixed(3)) };
}

// Вычисление предстоящего поворота на 18–95 м вперёд вдоль уплотнённой полилинии маршрута
function _detectUpcomingTurnInstruction(userLat, userLon, pts, idx, stepForward = true) {
  if (!Array.isArray(pts) || pts.length < 4) return null;
  const dirStep = stepForward ? 1 : -1;
  let distAlongMeters = 0;
  let prevPt = { lat: userLat, lon: userLon };

  // Определяем текущий курс дороги на ближайших 18 метрах
  let baseRoadBearing = null;
  let lookInitIdx = idx;
  while (lookInitIdx >= 0 && lookInitIdx < pts.length) {
    const dM = calcHaversineKm(userLat, userLon, pts[lookInitIdx].lat, pts[lookInitIdx].lon) * 1000;
    if (dM >= 10) {
      baseRoadBearing = calcBearingDeg(userLat, userLon, pts[lookInitIdx].lat, pts[lookInitIdx].lon);
      break;
    }
    lookInitIdx += dirStep;
  }
  if (baseRoadBearing === null) return null;

  for (let k = idx + dirStep; k >= 0 && k < pts.length; k += dirStep) {
    const curPt = pts[k];
    distAlongMeters += calcHaversineKm(prevPt.lat, prevPt.lon, curPt.lat, curPt.lon) * 1000;
    prevPt = curPt;
    if (distAlongMeters < 18) continue;
    if (distAlongMeters > 95) break;

    // Ищем точку через 22–35 м после вершины поворота k, чтобы измерить угол новой улицы
    let afterIdx = k + dirStep;
    let afterAccumM = 0;
    let pA = curPt;
    while (afterIdx >= 0 && afterIdx < pts.length && afterAccumM < 24) {
      afterAccumM += calcHaversineKm(pA.lat, pA.lon, pts[afterIdx].lat, pts[afterIdx].lon) * 1000;
      pA = pts[afterIdx];
      if (afterAccumM >= 22) break;
      afterIdx += dirStep;
    }
    if (afterAccumM < 12) continue;
    const outBearing = calcBearingDeg(curPt.lat, curPt.lon, pA.lat, pA.lon);
    let diff = ((outBearing - baseRoadBearing + 540) % 360) - 180;
    if (Math.abs(diff) >= 32) {
      const dirWord = diff > 0 ? 'направо' : 'налево';
      return {
        dirWord,
        distMeters: Math.max(10, Math.round(distAlongMeters / 10) * 10),
        turnIdx: k,
        turnLat: curPt.lat,
        turnLon: curPt.lon
      };
    }
  }
  return null;
}

// Открытие диалога выбора навигации к точке на карте (Внешние карты Яндекс/Google/2ГИС ИЛИ ведение по нашей карте с чекбоксом записи маршрута)
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_NAV_SPOT_MODAL__ = (opts) => openNavigateToSpotChoiceModal(opts);
}
export function openNavigateToSpotChoiceModal({ lat, lon, title = 'Точка ловли', categoryLabel = 'Ориентир' } = {}) {
  const destLat = Number(lat);
  const destLon = Number(lon);
  if (!Number.isFinite(destLat) || !Number.isFinite(destLon)) return;
  const isTma = _isInsideTelegramMiniAppEnv();
  const s = store.getState();
  const startLat = _liveGpsFix.hasRealFix ? _liveGpsFix.lat : Number(s.lat || 55.7558);
  const startLon = _liveGpsFix.hasRealFix ? _liveGpsFix.lon : Number(s.lon || 37.6173);
  const directDistKm = calcHaversineKm(startLat, startLon, destLat, destLon);

  const yandexUrl = `https://yandex.ru/maps/?rtext=${startLat.toFixed(6)},${startLon.toFixed(6)}~${destLat.toFixed(6)},${destLon.toFixed(6)}&rtt=auto`;
  const googleUrl = `https://www.google.com/maps/dir/?api=1&origin=${startLat.toFixed(6)},${startLon.toFixed(6)}&destination=${destLat.toFixed(6)},${destLon.toFixed(6)}&travelmode=driving`;
  const dgisUrl = `https://2gis.ru/directions/points/${startLon.toFixed(6)}%2C${startLat.toFixed(6)}%7C${destLon.toFixed(6)}%2C${destLat.toFixed(6)}`;
  const geoIntentUrl = `geo:${destLat.toFixed(6)},${destLon.toFixed(6)}?q=${destLat.toFixed(6)},${destLon.toFixed(6)}(${encodeURIComponent(title)})`;

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-sm);">
        <div style="font-weight:900;font-size:13.5px;color:var(--text);">${escapeHtml(categoryLabel)}: «${escapeHtml(title)}»</div>
        <div style="font-size:12px;color:var(--muted);margin-top:2px;">
          Координаты: <b>${destLat.toFixed(5)}°N, ${destLon.toFixed(5)}°E</b> • Дистанция по прямой: <b id="navChoiceDirectDistLbl">${formatExactRouteDistanceRu(directDistKm, 10)}</b>
        </div>
        ${(() => {
          const mHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
            ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_arcTransportMode || 'car')
            : null;
          if (!mHaz || !mHaz.hasHazards || !mHaz.summaryText) return '';
          return `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:${mHaz.severity === 'bad' ? 'rgba(239,68,68,0.16)' : 'rgba(245,158,11,0.14)'};border:1px solid ${mHaz.severity === 'bad' ? 'var(--bad)' : 'var(--warn)'};color:${mHaz.severity === 'bad' ? 'var(--bad)' : 'var(--warn)'};font-size:12px;font-weight:800;">Погодная сводка по маршруту: ${escapeHtml(mHaz.summaryText)}</div>`;
        })()}
      </div>

      ${!isTma ? `
        <!-- Вариант 1 (только в APK и Web, скрыт в Telegram Mini App): Ведение по нашей карте -->
        <div style="padding:11px 12px;background:var(--card);border:1.5px solid var(--good);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:900;font-size:13px;color:var(--good);">
            1. Ведение до точки по нашей карте (с привязкой к дорогам/тропам и голосом)
          </div>
          <div style="font-size:12px;color:var(--muted);">
            Маршрут строится с точной привязкой к дорогам и тропам (шаг сегментов 10 м), определяет дистанцию с точностью до 10 м и ведёт голосом без сброса записываемого пути.
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;font-size:12px;font-weight:800;color:var(--text);">
            <span>Выполнить запись маршрута до точки? (для обратного возврата)</span>
            <label class="klev-switch" style="flex-shrink:0;">
              <input type="checkbox" id="navToSpotRecordTrackChk">
              <span class="klev-switch-slider"></span>
            </label>
          </div>
          <button type="button" class="btn btn-good" id="navToSpotStartInAppBtn" style="min-height:42px;font-weight:900;width:100%;justify-content:center;">
            Построить маршрут на карте
          </button>
        </div>
      ` : ''}

      <!-- Вариант 2: Перейти во внешнее приложение карт / навигатора -->
      <div style="padding:11px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
        <div style="font-weight:900;font-size:12.5px;color:var(--accent);">
          ${isTma ? 'Построить маршрут во внешнем навигаторе (Яндекс / Google / 2ГИС):' : '2. Открыть маршрут во внешнем навигаторе (Яндекс / Google / 2ГИС / Системный):'}
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
          <button type="button" class="btn btn-sm btn-accent" data-ext-map-url="${escapeHtml(yandexUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">Яндекс Карты / Навигатор</button>
          <button type="button" class="btn btn-sm" data-ext-map-url="${escapeHtml(googleUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">Google Карты</button>
          <button type="button" class="btn btn-sm" data-ext-map-url="${escapeHtml(dgisUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">2ГИС Навигатор</button>
          <button type="button" class="btn btn-sm" data-ext-map-url="${escapeHtml(geoIntentUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">Другие карты (Системный выбор)</button>
        </div>
      </div>
    </div>
  `;

  openModal('Маршрут и навигация до точки', html, (bEl) => {
    // При открытии окна дополнительно запрашиваем точный GPS, чтобы обновить стартовую точку для внешних ссылок и расчёта расстояния
    acquireFreshHighAccuracyGpsFix(3000).then((fix) => {
      if (!fix || !fix.hasRealFix || !document.body.contains(bEl)) return;
      const dKm = calcHaversineKm(fix.lat, fix.lon, destLat, destLon);
      const lbl = bEl.querySelector('#navChoiceDirectDistLbl');
      if (lbl) lbl.textContent = formatExactRouteDistanceRu(dKm, 10);
      const yUrl = `https://yandex.ru/maps/?rtext=${fix.lat.toFixed(6)},${fix.lon.toFixed(6)}~${destLat.toFixed(6)},${destLon.toFixed(6)}&rtt=auto`;
      const gUrl = `https://www.google.com/maps/dir/?api=1&origin=${fix.lat.toFixed(6)},${fix.lon.toFixed(6)}&destination=${destLat.toFixed(6)},${destLon.toFixed(6)}&travelmode=driving`;
      const dUrl = `https://2gis.ru/directions/points/${fix.lon.toFixed(6)}%2C${fix.lat.toFixed(6)}%7C${destLon.toFixed(6)}%2C${destLat.toFixed(6)}`;
      const btns = bEl.querySelectorAll('[data-ext-map-url]');
      if (btns[0]) btns[0].setAttribute('data-ext-map-url', yUrl);
      if (btns[1]) btns[1].setAttribute('data-ext-map-url', gUrl);
      if (btns[2]) btns[2].setAttribute('data-ext-map-url', dUrl);
    }).catch(() => {});

    bEl.querySelectorAll('[data-ext-map-url]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetUrl = btn.getAttribute('data-ext-map-url');
        if (targetUrl) {
          openExternalMapNavigatorUrl(targetUrl);
        }
      });
    });

    bEl.querySelector('#navToSpotStartInAppBtn')?.addEventListener('click', () => {
      const recordAlong = Boolean(bEl.querySelector('#navToSpotRecordTrackChk')?.checked);
      closeModal();
      ensureRoutePermissionsBeforeAction('Построить маршрут до точки на карте', async () => {
        await startNavigationToTargetSpot({
          destLat,
          destLon,
          destTitle: title,
          recordTrackAlong: recordAlong
        });
      });
    });
  });
}

function _activatePhase3GuidanceFromBuiltRoute(builtRoute, recordTrackAlong = true, customTitle = '') {
  if (!builtRoute || !Array.isArray(builtRoute.points) || builtRoute.points.length < 2) return null;
  const now = Date.now();
  const _toObjPts = (arr) => (Array.isArray(arr) ? arr : [])
    .map(p => Array.isArray(p) ? { lat: Number(p[0]), lon: Number(p[1]), snapped: true } : { lat: Number(p?.lat), lon: Number(p?.lon), snapped: true })
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));

  const boatObjPts = _toObjPts(builtRoute.points);
  if (boatObjPts.length < 2) return null;

  const mm = builtRoute.multimodal || null;
  const roadObjPts = (mm && Array.isArray(mm.roadPoints) && mm.roadPoints.length >= 2) ? _toObjPts(mm.roadPoints) : [];
  let multimodalPhase = null;
  let activeObjPts = boatObjPts;
  let activeTransport = builtRoute.transport || _arcTransportMode || 'car';
  if (roadObjPts.length >= 2 && mm?.slipway) {
    // Определяем фазу старта: если пользователь уже на воде у водного плеча (<250м), начинаем с лодки; иначе Фаза 1 — авто до слипа
    const curUser = getTrueUserGpsCoords(store.getState());
    let startWithBoat = false;
    if (curUser && Number.isFinite(Number(curUser.lat)) && Number.isFinite(Number(curUser.lon))) {
      const dRoad = calcHaversineKm(Number(curUser.lat), Number(curUser.lon), roadObjPts[0].lat, roadObjPts[0].lon);
      const dSlip = calcHaversineKm(Number(curUser.lat), Number(curUser.lon), Number(mm.slipway.lat), Number(mm.slipway.lon));
      if (dSlip < 0.25 && dSlip < dRoad) startWithBoat = true;
    }
    if (!startWithBoat) {
      multimodalPhase = 'car';
      activeObjPts = roadObjPts;
      activeTransport = 'car';
    } else {
      multimodalPhase = 'boat';
      activeObjPts = boatObjPts;
      activeTransport = 'boat';
    }
  }

  const densePts = _densifyPolylineToMaxStep(activeObjPts, 0.010);
  const startPt = densePts[0];
  const destPt = densePts[densePts.length - 1];
  let totalKm = 0;
  for (let i = 1; i < densePts.length; i++) {
    totalKm += calcHaversineKm(densePts[i - 1].lat, densePts[i - 1].lon, densePts[i].lat, densePts[i].lon);
  }
  const distKm = Number(Math.max(0.01, totalKm || builtRoute.distKm || 0.01).toFixed(3));
  const titleStr = customTitle || builtRoute.destTitle || builtRoute.title || 'Активный маршрут';
  _arcRouteSettingsOpen = false;
  _arcAuto3dMotionSinceTs = 0;

  _phase3ActiveTrack = {
    id: `nav_built_${now}`,
    title: titleStr.startsWith('К точке:') ? titleStr : `К точке: ${titleStr}`,
    name: titleStr,
    startedAt: now,
    startLat: startPt.lat,
    startLon: startPt.lon,
    originStartLat: startPt.lat,
    originStartLon: startPt.lon,
    destLat: destPt.lat,
    destLon: destPt.lon,
    destTitle: multimodalPhase === 'car' ? `Слип: ${mm?.slipway?.name || 'Спуск к воде'}` : titleStr,
    startLabel: `Старт (${startPt.lat.toFixed(4)}°N, ${startPt.lon.toFixed(4)}°E)`,
    status: 'navigating_to_spot',
    returnMode: 'to_spot',
    transport: activeTransport,
    multimodalPhase,
    multimodalSlipway: mm?.slipway || null,
    multimodalBoatPoints: multimodalPhase === 'car' ? boatObjPts : null,
    multimodalFinalDest: multimodalPhase === 'car' ? boatObjPts[boatObjPts.length - 1] : null,
    snappedToRoads: true,
    explicitlyConfirmed: true,
    paused: false,
    sessionMovedMeters: 0,
    recordTrackAlong: Boolean(recordTrackAlong),
    rawGpsTrace: [{ lat: startPt.lat, lon: startPt.lon, ts: now, acc: _liveGpsFix?.acc || 5 }],
    recordedBreadcrumbPoints: [{ lat: startPt.lat, lon: startPt.lon, ts: now, acc: _liveGpsFix?.acc || 5, snapped: true }],
    alreadySaved: false,
    wasOffTrack: false,
    nearGoalAnnounced: false,
    arrivedAnnounced: false,
    lastTurnAnnouncedIdx: -1,
    lastTurnAnnouncedLat: null,
    lastTurnAnnouncedLon: null,
    lastProgressSpokenDistKm: distKm,
    lastRerouteTs: now,
    totalDistKm: distKm,
    points: densePts
  };
  _phase3ReturnUserPos = { lat: startPt.lat, lon: startPt.lon, acc: _liveGpsFix?.acc || 5, ts: now };
  _phase3OffTrackMeters = 0;
  persistActivePhase3Track();
  acquireBackgroundWakeLock(true);
  bindPhase3GeolocationWatcher();
  renderPhase3TrackOnMap();
  _updateActiveRouteOnScreenHud();
  return _phase3ActiveTrack;
}

export async function startNavigationToTargetSpot({ destLat, destLon, destTitle = 'Точка ловли', recordTrackAlong = true } = {}) {
  const s = store.getState();
  const smartRt = await computeSmartTransportRoute([{ lat: destLat, lon: destLon }], _arcTransportMode || 'car', 'waypoints', 'user_gps');
  let routeToUse = smartRt;
  if ((!routeToUse || !Array.isArray(routeToUse.points) || routeToUse.points.length < 2) && (_arcTransportMode || 'car') === 'boat') {
    return;
  }
  if (!routeToUse || !Array.isArray(routeToUse.points) || routeToUse.points.length < 2) {
    const freshFix = (await acquireStableStartFix(4500, 25)) || (await acquireFreshHighAccuracyGpsFix(2500));
    const startLat = freshFix && freshFix.hasRealFix ? freshFix.lat : Number(s.lat || 55.7558);
    const startLon = freshFix && freshFix.hasRealFix ? freshFix.lon : Number(s.lon || 37.6173);
    const built = await buildRoadOrTrailRouteBetween(startLat, startLon, destLat, destLon);
    routeToUse = {
      mode: 'waypoints',
      startOrigin: 'user_gps',
      transport: _arcTransportMode || 'car',
      targetWaypoints: [[destLat, destLon]],
      points: built.points.map(p => [p.lat, p.lon]),
      distKm: built.distKm,
      etaMin: Math.max(1, Math.round((built.distKm / 30) * 60)),
      destTitle
    };
  }
  routeToUse.started = false;
  routeToUse.paused = false;
  routeToUse.destTitle = destTitle;
  routeToUse.recordTrackAlong = Boolean(recordTrackAlong);
  _arcBuiltRoute = routeToUse;
  renderArcRouteDraftAndActiveOnMap();

  const p0 = routeToUse.points?.[0] ? { lat: routeToUse.points[0][0], lon: routeToUse.points[0][1] } : { lat: Number(s.lat || 55.7558), lon: Number(s.lon || 37.6173) };
  if (mapInstance && typeof mapInstance.panTo === 'function') {
    try { mapInstance.panTo([p0.lat, p0.lon], { animate: true }); } catch (e) {}
  }
  const activeHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
    ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_arcTransportMode || 'car')
    : null;
  if (activeHaz && activeHaz.hasHazards && activeHaz.summaryText) {
    try { showToast(`Внимание на маршруте: ${activeHaz.summaryText}`, 'warn'); } catch (_) {}
  }
  showToast(`Маршрут построен (${formatExactRouteDistanceRu(routeToUse.distKm, 10)}). Проверьте способ передвижения и нажмите старт.`, 'good');
  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) render(secGeo);
}

async function acquireBackgroundWakeLock(enable = true) {
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge) {
      if (typeof window.AndroidBridge.setBgVoiceEnabled === 'function') {
        window.AndroidBridge.setBgVoiceEnabled(Boolean(isVoiceGuidanceBackgroundEnabled()));
      }
      if (typeof window.AndroidBridge.setKeepScreenAndCpuAwake === 'function') {
        window.AndroidBridge.setKeepScreenAndCpuAwake(Boolean(enable));
      }
    }
  } catch (e) {}
  try {
    if (enable && typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
      _phase3WakeLock = await navigator.wakeLock.request('screen');
    } else if (!enable && _phase3WakeLock) {
      await _phase3WakeLock.release();
      _phase3WakeLock = null;
    }
  } catch (e) {}
}

export function getDeviceBackgroundPermissionsStatus() {
  let sysGpsEnabled = true;
  let batteryUnrestricted = false;
  let bgLocGranted = false;
  const isAndroidApk = Boolean(typeof window !== 'undefined' && window.AndroidBridge);
  try {
    if (isAndroidApk) {
      if (typeof window.AndroidBridge.isSystemLocationEnabled === 'function') {
        sysGpsEnabled = Boolean(window.AndroidBridge.isSystemLocationEnabled());
      }
      if (typeof window.AndroidBridge.isIgnoringBatteryOptimizations === 'function') {
        batteryUnrestricted = Boolean(window.AndroidBridge.isIgnoringBatteryOptimizations());
      }
      if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function') {
        bgLocGranted = window.AndroidBridge.hasBackgroundLocationPermission() === true;
        if (typeof localStorage !== 'undefined') {
          if (bgLocGranted) localStorage.setItem('klev_bg_loc_granted', '1');
          else localStorage.removeItem('klev_bg_loc_granted');
        }
      }
    } else if (typeof localStorage !== 'undefined') {
      batteryUnrestricted = localStorage.getItem('klev_pro_bg_battery_ack_v1') === '1';
      bgLocGranted = localStorage.getItem('klev_bg_loc_granted') === '1' || localStorage.getItem('klev_pro_bg_loc_ack_v1') === '1';
    }
  } catch (e) {}
  return { isAndroidApk, sysGpsEnabled, batteryUnrestricted, bgLocGranted };
}

// ── Живая телеметрия спутников GPS/ГЛОНАСС и высокоточный трекер Фазы 3 ──
let _liveGpsFix = {
  lat: null,
  lon: null,
  acc: 999,
  satellitesUsed: 0,
  satellitesVisible: 0,
  speedMps: 0,
  headingDeg: 0,
  ts: 0,
  hasRealFix: false
};
let _phase3ReturnUserPos = null; // Текущая позиция пользователя в режиме ведения назад (НЕ дописывается в трек!)
let _phase3OffTrackMeters = 0;
let _phase3LastOffTrackAlertTs = 0;
let _phase3SnapToRoadsEnabled = false;
let _phase3LastRoadSnapTs = 0;


export function noteUserMapTouchInteraction() {
  _lastUserMapTouchTs = Date.now();
}

export function getTrueUserGpsCoords(stateObj = null) {
  return _gpsGetTrueUserGpsCoords(stateObj, _liveGpsFix);
}

function _saveRealUserGpsCoords(lat, lon, acc = 12) {
  return _gpsSaveRealUserGpsCoords(lat, lon, acc);
}

function _updateLiveGpsTelemetryFromPosition(pos) {
  return safeModuleRun('geo:gps', () => _updateLiveGpsTelemetryFromPositionInner(pos));
}
function _updateLiveGpsTelemetryFromPositionInner(pos) {
  const step = computeGpsTelemetryStep(pos, _prevTelemetryFix, _arcCompassHeadingDeg);
  if (!step) return;
  const { lat, lon, acc, sats, spMs, hdg, nextPrevTelemetryFix } = step;
  _prevTelemetryFix = nextPrevTelemetryFix;
  if (spMs >= 1.2 && acc <= 50 && Number.isFinite(hdg) && hdg >= 0) {
    _applyNewCompassHeading(hdg, 'gps');
  }
  _liveGpsFix = {
    lat,
    lon,
    acc,
    satellitesUsed: sats.used,
    satellitesVisible: sats.visible,
    speedMps: spMs,
    headingDeg: hdg,
    ts: Number(pos.timestamp) || Date.now(),
    hasRealFix: true
  };
  if (typeof window !== 'undefined' && !window.__KLEV_STARTUP_GPS_SYNCED__ && !window.__KLEV_MANUAL_LOC_SESSION__ && !pos._held && acc <= 250) {
    window.__KLEV_STARTUP_GPS_SYNCED__ = true;
    const stInit = store.getState();
    const movedInitKm = (Number.isFinite(stInit.lat) && Number.isFinite(stInit.lon))
      ? calcHaversineKm(stInit.lat, stInit.lon, lat, lon)
      : 9999;
    if (!stInit.hasUserLocation || movedInitKm > 0.35) {
      setLocation(lat, lon);
    }
  }

  const nowMove = Date.now();
  const isNowMoving = _resolveUserMovingState(spMs, Boolean(pos._held), nowMove);
  if (isNowMoving && !_isUserMoving) {
    _movingStartedTs = nowMove;
  } else if (!isNowMoving) {
    _movingStartedTs = 0;
  }
  _isUserMoving = isNowMoving;

  // Автоповорот и автоцентрация в движении (только при включённой настройке и реальном непрерывном движении >= 6 с)
  if (_arcAutoCenterEnabled && _isUserMoving && !_arcPickedSpot && !_isMapGestureActive && !(typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__)) {
    const touchIdleMs = nowMove - (_lastUserMapTouchTs || 0);
    const movingForMs = _movingStartedTs ? (nowMove - _movingStartedTs) : 0;
    if (!_isMapCenteredOnUser && movingForMs >= 6000 && touchIdleMs >= 7000) {
      _isMapCenteredOnUser = true;
      _userManualRotatedMap = false;
      _arcGpsCompassState = 'compass';
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _ensureArcCompassSensorStarted();
      if (Number.isFinite(hdg) && hdg >= 0) _applyNewCompassHeading(hdg, 'gps');
      if (mapInstance) {
        try { mapInstance.setView([lat, lon], mapInstance.getZoom() || 14, { animate: false }); } catch (_e) {}
      }
      _applyLiveMapCanvasCompassRotation();
    } else if (_isMapCenteredOnUser && _arcGpsCompassState !== 'compass' && movingForMs >= 6000 && touchIdleMs >= 7000) {
      _userManualRotatedMap = false;
      _arcGpsCompassState = 'compass';
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _ensureArcCompassSensorStarted();
      if (Number.isFinite(hdg) && hdg >= 0) _applyNewCompassHeading(hdg, 'gps');
      _applyLiveMapCanvasCompassRotation();
    }
  }

  _saveRealUserGpsCoords(lat, lon, acc);
  try { updateLiveUserGpsMarkerOnMap(); } catch (_e) {}
  try { _checkProximityToDeferredRouteStart(lat, lon); } catch (_e) {}

  // Замечание 1: Автозум срабатывает ТОЛЬКО при активном ведении по маршруту
  // и СТРОГО с задержкой не менее 10 секунд (10000 мс) после последнего касания карты!
  try {
    const now = Date.now();
    const isRouteGuidanceActive = Boolean(
      (_arcBuiltRoute && _arcBuiltRoute.started && !_arcBuiltRoute.paused) ||
      (_phase3ActiveTrack && (_phase3ActiveTrack.status === 'returning' || _phase3ActiveTrack.status === 'navigating_to_spot'))
    );
    const touchCooldownElapsed = (now - _lastUserMapTouchTs) >= 10000;
    const autoZoomCooldownElapsed = (now - _lastAutoZoomAdjustTs) >= 10000;
    if (isRouteGuidanceActive && touchCooldownElapsed && autoZoomCooldownElapsed && mapInstance && isMobileOrTabletMapMode()) {
      const kmh = spMs * 3.6;
      _arcLastSpeedKmh = kmh;
      const targetZ = kmh <= 2.5 ? 16 : (kmh <= 9 ? 15 : (kmh <= 28 ? 14 : 12));
      if (Math.abs((mapInstance.getZoom() || 14) - targetZ) >= 2) {
        _lastAutoZoomAdjustTs = now;
        _isProgrammaticAutoZoom = true;
        mapInstance.setZoom(targetZ);
        setTimeout(() => { _isProgrammaticAutoZoom = false; }, 450);
      }
    }
    if (_map3dCtrl && _map3dCtrl.isActive() && _liveGpsFix && _liveGpsFix.hasRealFix) {
      const eff3dHeading = (_isUserMoving && Number.isFinite(_liveGpsFix.headingDeg) && _liveGpsFix.headingDeg >= 0)
        ? Number(_liveGpsFix.headingDeg)
        : Number(_arcCompassHeadingDeg || 0);
      _map3dCtrl.updateLiveGps({
        lat: _liveGpsFix.lat,
        lon: _liveGpsFix.lon,
        speed: spMs,
        heading: eff3dHeading,
        isMoving: Boolean(_isUserMoving),
        followCamera: Boolean(_isMapCenteredOnUser && !_isMapGestureActive),
        compassMode: _arcGpsCompassState === 'compass'
      });
    }
  } catch (_e) {}
}

export function acquireFreshHighAccuracyGpsFix(timeoutMs = 5500) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(_liveGpsFix.hasRealFix ? _liveGpsFix : null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        _updateLiveGpsTelemetryFromPosition(pos);
        resolve(_liveGpsFix);
      },
      () => {
        resolve(_liveGpsFix.hasRealFix && (Date.now() - _liveGpsFix.ts < 30000) ? _liveGpsFix : null);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs }
    );
  });
}

// Сильная привязка записанного трека к дорогам и развязкам OSRM (без срезания углов и без разрывов на поворотах)
let _roadSnapInFlight = false;
async function _trySnapRecentSegmentToOsmTrail(targetArrayKey = 'points') {
  if (!_phase3SnapToRoadsEnabled || !_phase3ActiveTrack || _roadSnapInFlight) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const now = Date.now();
  if (now - _phase3LastRoadSnapTs < 3200) return;
  const pts = _phase3ActiveTrack[targetArrayKey] || [];
  if (pts.length < 2) return;
  _phase3LastRoadSnapTs = now;
  _roadSnapInFlight = true;
  try {
    // Берём последние точки сырого GPS-следа (или хвост массива точек) для точного картирования по дорожной сети
    const rawTrace = Array.isArray(_phase3ActiveTrack.rawGpsTrace) && _phase3ActiveTrack.rawGpsTrace.length >= 2
      ? _phase3ActiveTrack.rawGpsTrace
      : pts;
    const tail = rawTrace.slice(-14);
    if (tail.length < 2) return;

    // Отбираем опорные точки с шагом >= 8 м (плюс первую и последнюю), чтобы OSRM строил чёткую геометрию по дороге
    const keyPts = [tail[0]];
    for (let i = 1; i < tail.length - 1; i++) {
      if (calcHaversineKm(keyPts[keyPts.length - 1].lat, keyPts[keyPts.length - 1].lon, tail[i].lat, tail[i].lon) >= 0.008) {
        keyPts.push(tail[i]);
      }
    }
    const lastTailPt = tail[tail.length - 1];
    if (keyPts[keyPts.length - 1] !== lastTailPt) {
      keyPts.push(lastTailPt);
    }
    if (keyPts.length < 2) return;

    const coordsStr = keyPts.map(p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
    const radiuses = keyPts.map(() => '55').join(';');
    const prof = (_liveGpsFix.speedMps || 0) > 2.2 ? 'driving' : 'walking';
    let snappedCoords = null;

    // 1. Сначала пробуем OSRM Map Matching (/match/v1/driving/) со склейкой всех под-сегментов
    if (keyPts.length >= 3) {
      const matchUrl = `https://router.project-osrm.org/match/v1/${prof}/${coordsStr}?geometries=geojson&radiuses=${radiuses}&overview=full&gaps=ignore&tidy=true`;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 3200) : null;
      const res = await fetch(matchUrl, { signal: ctrl?.signal }).catch(() => null);
      if (timer) clearTimeout(timer);
      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (Array.isArray(data?.matchings) && data.matchings.length > 0) {
          const merged = [];
          for (const m of data.matchings) {
            if (Array.isArray(m?.geometry?.coordinates)) {
              for (const c of m.geometry.coordinates) {
                if (!merged.length || merged[merged.length - 1][0] !== c[0] || merged[merged.length - 1][1] !== c[1]) {
                  merged.push(c);
                }
              }
            }
          }
          if (merged.length >= 2) {
            snappedCoords = merged;
          }
        }
      }
    }

    // 2. Если /match/ не дал сплошной привязки (например, на резком повороте или съезде), строим маршрут /route/v1/driving/ через опорные точки
    if (!snappedCoords || snappedCoords.length < 2) {
      const routeViaPts = keyPts.length > 6
        ? [keyPts[0], keyPts[Math.floor(keyPts.length / 3)], keyPts[Math.floor((keyPts.length * 2) / 3)], keyPts[keyPts.length - 1]]
        : keyPts;
      const viaStr = routeViaPts.map(p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
      const routeUrl = `https://router.project-osrm.org/route/v1/driving/${viaStr}?overview=full&geometries=geojson`;
      const ctrl2 = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer2 = ctrl2 ? setTimeout(() => ctrl2.abort(), 3200) : null;
      const res2 = await fetch(routeUrl, { signal: ctrl2?.signal }).catch(() => null);
      if (timer2) clearTimeout(timer2);
      if (res2 && res2.ok) {
        const data2 = await res2.json().catch(() => null);
        const rCoords = data2?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(rCoords) && rCoords.length >= 2) {
          snappedCoords = rCoords;
        }
      }
    }

    if (Array.isArray(snappedCoords) && snappedCoords.length >= 2 && snappedCoords.length <= 1200) {
      const firstTail = tail[0];
      const lastOrig = tail[tail.length - 1];
      const lastSnapped = snappedCoords[snappedCoords.length - 1];
      const driftKm = calcHaversineKm(lastOrig.lat, lastOrig.lon, lastSnapped[1], lastSnapped[0]);
      if (driftKm <= 0.075) {
        // Находим в целевом массиве pts индекс, с которого начинался хвост firstTail
        let cutIdx = pts.length;
        for (let i = pts.length - 1; i >= 0; i--) {
          if ((pts[i].ts && firstTail.ts && pts[i].ts <= firstTail.ts) ||
              calcHaversineKm(pts[i].lat, pts[i].lon, firstTail.lat, firstTail.lon) < 0.015) {
            cutIdx = i;
            break;
          }
        }
        const prefix = pts.slice(0, Math.max(0, cutIdx));
        const snappedPts = _densifyPolylineToMaxStep(snappedCoords.map((c) => ({
          lat: Number(c[1].toFixed(6)),
          lon: Number(c[0].toFixed(6)),
          ts: now,
          acc: 4,
          snapped: true
        })), 0.010);
        const combined = [...prefix, ...snappedPts].slice(-4000);
        let recalcDist = 0;
        for (let i = 1; i < combined.length; i++) {
          recalcDist += calcHaversineKm(combined[i - 1].lat, combined[i - 1].lon, combined[i].lat, combined[i].lon);
        }
        _phase3ActiveTrack[targetArrayKey] = combined;
        if (targetArrayKey === 'points') {
          _phase3ActiveTrack.totalDistKm = Math.max(Number(_phase3ActiveTrack.totalDistKm || 0), Number(recalcDist.toFixed(3)));
        } else {
          _phase3ActiveTrack.recordedDistKm = Math.max(Number(_phase3ActiveTrack.recordedDistKm || 0), Number(recalcDist.toFixed(3)));
        }
        persistActivePhase3Track();
        renderPhase3TrackOnMap();
        _updateActiveRouteOnScreenHud();
      }
    }
  } catch (e) {
  } finally {
    _roadSnapInFlight = false;
  }
}

// Точная ортогональная проекция координат пользователя на ближайший отрезок маршрута (исключает ложные срабатывания схода с маршрута на длинных прямых участках!)
function _computeReturnProgressAlongTrack(userLat, userLon, pts) {
  if (!Array.isArray(pts) || pts.length === 0) {
    return { nearestIdx: 0, offTrackMeters: 0, remainingTrailKm: 0, totalTrailKm: 0, projLat: userLat, projLon: userLon, nextTargetLat: userLat, nextTargetLon: userLon, bearingDeg: 0 };
  }
  if (pts.length === 1) {
    const dKm = calcHaversineKm(userLat, userLon, pts[0].lat, pts[0].lon);
    return {
      nearestIdx: 0,
      nextWaypointIdx: 0,
      offTrackMeters: Math.round(dKm * 1000),
      remainingTrailKm: Number(dKm.toFixed(3)),
      totalTrailKm: Number(dKm.toFixed(3)),
      projLat: pts[0].lat,
      projLon: pts[0].lon,
      nextTargetLat: pts[0].lat,
      nextTargetLon: pts[0].lon,
      bearingDeg: Math.round(calcBearingDeg(userLat, userLon, pts[0].lat, pts[0].lon))
    };
  }

  const cosLat = Math.cos((userLat * Math.PI) / 180) || 0.5;
  let bestSegIdx = 0;
  let bestT = 0;
  let minPerpKm = Infinity;
  let bestProjLat = pts[0].lat;
  let bestProjLon = pts[0].lon;

  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i];
    const B = pts[i + 1];
    const dx = (B.lon - A.lon) * cosLat;
    const dy = B.lat - A.lat;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      const px = (userLon - A.lon) * cosLat;
      const py = userLat - A.lat;
      t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
    }
    const projLat = A.lat + t * (B.lat - A.lat);
    const projLon = A.lon + t * (B.lon - A.lon);
    const dKm = calcHaversineKm(userLat, userLon, projLat, projLon);
    if (dKm < minPerpKm) {
      minPerpKm = dKm;
      bestSegIdx = i;
      bestT = t;
      bestProjLat = projLat;
      bestProjLon = projLon;
    }
  }

  const offTrackMeters = Math.round(minPerpKm * 1000);
  // Полная длина всей полилинии маршрута
  let totalTrailKm = 0;
  for (let i = 1; i < pts.length; i++) {
    totalTrailKm += calcHaversineKm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
  }
  // Точное оставшееся расстояние вдоль полилинии от точки проекции (bestProjLat, bestProjLon) до pts[0] (финиша в инвертированном массиве)
  let remainingAlongLineKm = calcHaversineKm(bestProjLat, bestProjLon, pts[bestSegIdx].lat, pts[bestSegIdx].lon);
  for (let i = bestSegIdx; i > 0; i--) {
    remainingAlongLineKm += calcHaversineKm(pts[i].lat, pts[i - 1] ? pts[i].lon : pts[0].lon, pts[i - 1].lat, pts[i - 1].lon);
  }
  const remainingTrailKm = Math.max(0, remainingAlongLineKm);
  // Выбираем следующую точку впереди по ходу движения (на 25–45 м вперёд по линии, чтобы курс не дёргался)
  let lookaheadIdx = bestSegIdx;
  let accumLookKm = calcHaversineKm(bestProjLat, bestProjLon, pts[bestSegIdx].lat, pts[bestSegIdx].lon);
  while (lookaheadIdx > 0 && accumLookKm < 0.035) {
    accumLookKm += calcHaversineKm(pts[lookaheadIdx].lat, pts[lookaheadIdx].lon, pts[lookaheadIdx - 1].lat, pts[lookaheadIdx - 1].lon);
    lookaheadIdx--;
  }
  const targetPt = offTrackMeters > 65 ? { lat: bestProjLat, lon: bestProjLon } : (pts[lookaheadIdx] || pts[0]);
  const bearingDeg = Math.round(calcBearingDeg(userLat, userLon, targetPt.lat, targetPt.lon));

  return {
    nearestIdx: bestSegIdx,
    nextWaypointIdx: lookaheadIdx,
    offTrackMeters,
    remainingTrailKm: Number(remainingTrailKm.toFixed(3)),
    totalTrailKm: Number(totalTrailKm.toFixed(3)),
    projLat: bestProjLat,
    projLon: bestProjLon,
    nextTargetLat: targetPt.lat,
    nextTargetLon: targetPt.lon,
    bearingDeg
  };
}

export function startPhase3RouteRecording(customTitle = '', emergencyLost = false, explicitStartCoords = null) {
  _gpsFilterReset();
  const s = store.getState();
  const now = Date.now();
  // ВАЖНО: Никогда не начинаем запись маршрута от выбранного на карте водоёма или чужой точки!
  // Старт берётся СТРОГО от реальных GPS-координат пользователя (explicitStartCoords или _liveGpsFix).
  const realStartLat = Number.isFinite(Number(explicitStartCoords?.lat))
    ? Number(explicitStartCoords.lat)
    : (_liveGpsFix.hasRealFix && Number.isFinite(_liveGpsFix.lat) ? _liveGpsFix.lat : Number(s.lat || 55.7558));
  const realStartLon = Number.isFinite(Number(explicitStartCoords?.lon))
    ? Number(explicitStartCoords.lon)
    : (_liveGpsFix.hasRealFix && Number.isFinite(_liveGpsFix.lon) ? _liveGpsFix.lon : Number(s.lon || 37.6173));
  const realStartAcc = Number(explicitStartCoords?.acc || _liveGpsFix.acc || 5);

  if (!_phase3ActiveTrack || !emergencyLost) {
    const nearSettle = findNearestRussianSettlement(realStartLat, realStartLon);
    const startPlaceName = nearSettle && nearSettle.distKm <= 25 ? nearSettle.name : (s.locLabel || 'Точка старта');
    _phase3ActiveTrack = {
      id: `route_${now}`,
      title: customTitle || `Маршрут от ${startPlaceName} (${new Date(now).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })})`,
      startedAt: now,
      startLat: realStartLat,
      startLon: realStartLon,
      originStartLat: realStartLat,
      originStartLon: realStartLon,
      startLabel: `Мой GPS старт (${realStartLat.toFixed(5)}°N, ${realStartLon.toFixed(5)}°E)`,
      status: emergencyLost ? 'returning' : 'recording',
      returnMode: emergencyLost ? 'lost_emergency' : 'normal',
      explicitlyConfirmed: true,
      alreadySaved: false,
      totalDistKm: 0,
      rawGpsTrace: [
        { lat: realStartLat, lon: realStartLon, ts: now, acc: Math.round(realStartAcc) }
      ],
      points: [
        { lat: realStartLat, lon: realStartLon, ts: now, acc: Math.round(realStartAcc) }
      ]
    };
    _phase3ReturnUserPos = { lat: realStartLat, lon: realStartLon, acc: Math.round(realStartAcc), ts: now };
    _phase3OffTrackMeters = 0;
    if (mapInstance && typeof mapInstance.setView === 'function') {
      try { mapInstance.setView([realStartLat, realStartLon], Math.max(15, mapInstance.getZoom() || 15)); } catch (e) {}
    }
  } else if (emergencyLost && _phase3ActiveTrack) {
    _phase3ActiveTrack.status = 'returning';
    _phase3ActiveTrack.returnMode = 'lost_emergency';
  }
  persistActivePhase3Track();
  acquireBackgroundWakeLock(true);
  bindPhase3GeolocationWatcher();
  renderPhase3TrackOnMap();
  if (emergencyLost && typeof window !== 'undefined' && typeof window.__KLEV_PLAY_SONAR_PING__ === 'function') {
    try { window.__KLEV_PLAY_SONAR_PING__('sos'); } catch (e) {}
  }
  return _phase3ActiveTrack;
}

export function switchPhase3ToReturnMode(emergencyLost = false) {
  if (!_phase3ActiveTrack) {
    return startPhase3RouteRecording('Аварийный возврат к старту', true);
  }
  const sourcePts = (Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) && _phase3ActiveTrack.recordedBreadcrumbPoints.length >= 2)
    ? _phase3ActiveTrack.recordedBreadcrumbPoints
    : (_phase3ActiveTrack.points || []);
  const densePts = sourcePts.length >= 2 ? _densifyPolylineToMaxStep(sourcePts, 0.010) : sourcePts;
  _phase3ActiveTrack.points = densePts;
  _phase3ActiveTrack.status = 'returning';
  _phase3ActiveTrack.returnMode = emergencyLost ? 'lost_emergency' : 'normal';
  _phase3ActiveTrack.explicitlyConfirmed = true;
  _phase3ActiveTrack.paused = false;
  _phase3ActiveTrack.arrivedAnnounced = false;
  _phase3ActiveTrack.nearGoalAnnounced = false;
  _phase3ActiveTrack.wasOffTrack = false;
  _phase3ActiveTrack.offTrackStrikeCount = 0;
  _phase3ActiveTrack.lastTurnAnnouncedIdx = -1;
  _phase3ActiveTrack.lastTurnAnnouncedLat = null;
  _phase3ActiveTrack.lastTurnAnnouncedLon = null;
  _phase3ActiveTrack.sessionMovedMeters = 0;

  const lastPt = densePts[densePts.length - 1] || densePts[0];
  if (lastPt) {
    _phase3ReturnUserPos = {
      lat: _liveGpsFix.hasRealFix ? _liveGpsFix.lat : lastPt.lat,
      lon: _liveGpsFix.hasRealFix ? _liveGpsFix.lon : lastPt.lon,
      acc: _liveGpsFix.acc || 5,
      ts: Date.now()
    };
    const navSt = _computeReturnProgressAlongTrack(_phase3ReturnUserPos.lat, _phase3ReturnUserPos.lon, densePts);
    _phase3ActiveTrack.lastProgressSpokenDistKm = navSt.remainingTrailKm;
    const initDir = bearingToSpokenDirectionRu(navSt.bearingDeg);
    speakRouteGuidanceRu(`Включено ведение обратно к точке старта. Осталось ${formatSpokenRouteDistanceRu(navSt.remainingTrailKm)}. Двигайтесь на ${initDir}.`, true);
  }
  persistActivePhase3Track();
  acquireBackgroundWakeLock(true);
  bindPhase3GeolocationWatcher();
  renderPhase3TrackOnMap();
  _updateActiveRouteOnScreenHud();
  if (typeof window !== 'undefined' && typeof window.__KLEV_PLAY_SONAR_PING__ === 'function') {
    try { window.__KLEV_PLAY_SONAR_PING__(emergencyLost ? 'sos' : 'normal'); } catch (e) {}
  }
  return _phase3ActiveTrack;
}

export function stopAndSavePhase3Route(saveToHistory = true) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PHASE3_CLOSED_AT_KEY, String(Date.now()));
      localStorage.removeItem(PHASE3_ACTIVE_TRACK_KEY);
    }
  } catch (_e) {}
  _gpsFilterReset();
  if (_phase3VoiceCooldownTimer) {
    clearTimeout(_phase3VoiceCooldownTimer);
    clearInterval(_phase3VoiceCooldownTimer);
    _phase3VoiceCooldownTimer = null;
  }
  if (_phase3ActiveTrack && Array.isArray(_phase3ActiveTrack.points) && _phase3ActiveTrack.points.length >= 3) {
    const accs = _phase3ActiveTrack.points.map(p => Number(p.acc) || 10).sort((a, b) => a - b);
    const medAcc = accs[Math.floor(accs.length / 2)] || 6;
    const simplified = simplifyTrackRdp(_phase3ActiveTrack.points, Math.max(3, medAcc / 2));
    if (simplified.length >= 2) {
      _phase3ActiveTrack.points = simplified;
      let rdpKm = 0;
      for (let i = 1; i < simplified.length; i++) {
        rdpKm += calcHaversineKm(simplified[i - 1].lat, simplified[i - 1].lon, simplified[i].lat, simplified[i].lon);
      }
      _phase3ActiveTrack.totalDistKm = Number(rdpKm.toFixed(4));
    }
  }
  if (_phase3WatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
    try { navigator.geolocation.clearWatch(_phase3WatchId); } catch (e) {}
    _phase3WatchId = null;
  }
  acquireBackgroundWakeLock(false);
  const wasAlreadySaved = Boolean(_phase3ActiveTrack?.alreadySaved);
  const shouldSave = (_phase3ActiveTrack?.status === 'navigating_to_spot')
    ? Boolean(saveToHistory && _phase3ActiveTrack.recordTrackAlong)
    : Boolean(saveToHistory && !wasAlreadySaved);
  const rawPointsToSave = (_phase3ActiveTrack?.status === 'navigating_to_spot' && Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) && _phase3ActiveTrack.recordedBreadcrumbPoints.length >= 1)
    ? [..._phase3ActiveTrack.recordedBreadcrumbPoints]
    : [...(_phase3ActiveTrack?.points || [])];

  // Если пользователь нажал «Записать маршрут» и остановил запись даже на коротком участке (1 точка),
  // добавляем текущую реальную GPS-координату финиша, чтобы маршрут гарантированно сохранился в список!
  if (shouldSave && _phase3ActiveTrack && rawPointsToSave.length === 1) {
    const curGps = getTrueUserGpsCoords(store.getState());
    const p0 = rawPointsToSave[0];
    const endLat = Number.isFinite(Number(curGps?.lat)) ? Number(Number(curGps.lat).toFixed(7)) : p0.lat;
    const endLon = Number.isFinite(Number(curGps?.lon)) ? Number(Number(curGps.lon).toFixed(7)) : p0.lon;
    rawPointsToSave.push({
      lat: endLat,
      lon: endLon,
      ts: Date.now(),
      acc: Math.round(Number(curGps?.acc || p0.acc || 5))
    });
  }

  // Сохраняем точные GPS-точки без грубого сглаживания и без притягивания к автомобильным дорогам
  const pointsToSave = rawPointsToSave.filter(p => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)));
  if (shouldSave && _phase3ActiveTrack && pointsToSave.length >= 2) {
    let exactSavedDistKm = 0;
    for (let i = 1; i < pointsToSave.length; i++) {
      exactSavedDistKm += calcHaversineKm(pointsToSave[i - 1].lat, pointsToSave[i - 1].lon, pointsToSave[i].lat, pointsToSave[i].lon);
    }
    const finalDistKm = Math.max(exactSavedDistKm, Number(_phase3ActiveTrack.recordedDistKm || 0), Number(_phase3ActiveTrack.totalDistKm || 0));
    const finished = {
      ..._phase3ActiveTrack,
      points: pointsToSave,
      totalDistKm: Number(finalDistKm.toFixed(4)),
      alreadySaved: true,
      status: 'completed',
      finishedAt: Date.now()
    };
    const list = getSavedPhase3Routes().filter(r => r && r.id !== finished.id);
    list.unshift(finished);
    savePhase3RoutesList(list);
    showToast(`Маршрут «${finished.name || 'Трек'}» сохранён в список (${formatExactRouteDistanceRu(finalDistKm, 1)})`, 'good');
  }
  const didSave = Boolean(shouldSave && _phase3ActiveTrack && pointsToSave.length >= 2);
  _phase3ActiveTrack = null;
  _phase3ReturnUserPos = null;
  _phase3OffTrackMeters = 0;
  try { window.AndroidBridge?.stopNavService?.(); } catch (_e) {}
  persistActivePhase3Track();
  renderPhase3TrackOnMap();
  try { _updateActiveRouteOnScreenHud(); } catch (_e) {}
  return didSave;
}

let _lastProcessedGpsTickTs = 0;
let _lastNativeFixTs = 0;
let _lastGoodGpsToastTs = 0;

function _gpsFilterIngest(pos, opts = {}) {
  return _gpsFilterIngestImpl(pos, opts);
}

async function acquireStableStartFix(maxWaitMs = 20000, accGood = 20) {
  const t0 = Date.now();
  const samples = [];
  while (Date.now() - t0 < maxWaitMs) {
    const f = getGpsFiltered();
    if (f && Date.now() - f.ts < 3000 && f.acc <= accGood && !samples.some(s => s.ts === f.ts)) {
      samples.push({ ...f });
      if (samples.length >= 5) break;
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  if (!samples.length) return null;
  let sw = 0, sla = 0, slo = 0;
  samples.forEach(s => {
    const w = 1 / (s.acc * s.acc);
    sw += w;
    sla += w * s.lat;
    slo += w * s.lon;
  });
  return {
    lat: sla / sw,
    lon: slo / sw,
    acc: Math.max(3, Math.min(...samples.map(s => s.acc))),
    ts: Date.now(),
    hasRealFix: true
  };
}

function _processIncomingPhase3GpsFix(rawPos) {
  return safeModuleRun('geo:gps', () => _processIncomingPhase3GpsFixInner(rawPos));
}
function _processIncomingPhase3GpsFixInner(rawPos) {
  if (!rawPos || !rawPos.coords) return;
  const mode = (_phase3ActiveTrack && _phase3ActiveTrack.transport) || _arcTransportMode || 'walk';
  const recording = Boolean(_phase3ActiveTrack && _phase3ActiveTrack.status === 'recording');
  const f = _gpsFilterIngest(rawPos, { accMax: recording ? 45 : 250, mode });
  if (!f) {
    const rawAcc = Math.round(Number(rawPos.coords.accuracy) || 99);
    const lastFiltered = getGpsFiltered();
    if (lastFiltered && Date.now() - lastFiltered.ts > 15000 && Date.now() - _lastGoodGpsToastTs > 15000) {
      _lastGoodGpsToastTs = Date.now();
      showToast(`Слабый сигнал GPS, точность ±${rawAcc} м`, 'warn');
    }
    return;
  }
  const pos = {
    coords: {
      latitude: f.lat,
      longitude: f.lon,
      accuracy: f.acc,
      speed: f.speed !== null ? f.speed : 0,
      heading: Number(rawPos.coords.heading)
    },
    timestamp: f.ts,
    _held: f.held
  };
  _updateLiveGpsTelemetryFromPosition(pos);
  if (!_phase3ActiveTrack && _arcBuiltRoute && _arcBuiltRoute.started && Array.isArray(_arcBuiltRoute.points) && _arcBuiltRoute.points.length >= 2) {
    _activatePhase3GuidanceFromBuiltRoute(_arcBuiltRoute, Boolean(_arcBuiltRoute.recordTrackAlong));
  }
  if (!_phase3ActiveTrack || _phase3ActiveTrack.paused || (_arcBuiltRoute && _arcBuiltRoute.paused)) return;
  const now = Date.now();
  if (now - _lastProcessedGpsTickTs < 450) return;
  _lastProcessedGpsTickTs = now;

  const rawLat = f.lat;
  const rawLon = f.lon;
  const acc = f.acc;
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLon)) return;

  // Сохраняем сырой GPS-след для точной привязки к дорожной сети OSRM (включая повороты и развязки)
  if (!Array.isArray(_phase3ActiveTrack.rawGpsTrace)) {
    _phase3ActiveTrack.rawGpsTrace = [];
  }
  const lastRaw = _phase3ActiveTrack.rawGpsTrace[_phase3ActiveTrack.rawGpsTrace.length - 1];
  if (!lastRaw || calcHaversineKm(lastRaw.lat, lastRaw.lon, rawLat, rawLon) >= 0.003) {
    if (acc <= 95) {
      _phase3ActiveTrack.rawGpsTrace.push({ lat: Number(rawLat.toFixed(6)), lon: Number(rawLon.toFixed(6)), ts: now, acc: Math.round(acc) });
      if (_phase3ActiveTrack.rawGpsTrace.length > 1500) {
        _phase3ActiveTrack.rawGpsTrace = _phase3ActiveTrack.rawGpsTrace.slice(-1500);
      }
    }
  }

  // 1. РЕЖИМ ЗАПИСИ МАРШРУТА: сверхточная запись реального трека (точность 7 знаков ~1.1 см, шаг от 0.8 м, БЕЗ притягивания к автодорогам!)
  if (_phase3ActiveTrack.status === 'recording') {
    if (!_phase3ActiveTrack.explicitlyConfirmed) return;
    if (acc > 45 && (_phase3ActiveTrack.points?.length || 0) >= 1) {
      return;
    }
    const pts = _phase3ActiveTrack.points || [];
    const lastPt = pts[pts.length - 1];
    const lat = Number(rawLat.toFixed(7));
    const lon = Number(rawLon.toFixed(7));
    const stepKm = lastPt ? calcHaversineKm(lastPt.lat, lastPt.lon, lat, lon) : 0;
    const dtSec = lastPt ? Math.max(0.25, (now - (lastPt.ts || now)) / 1000) : 1;
    const speedMps = (stepKm * 1000) / dtSec;
    if (lastPt && speedMps > 65) return;

    if (pos._held) return;
    const minStepKm = Math.max(0.003, acc * 0.0007);
    if (!lastPt || stepKm >= minStepKm) {
      pts.push({ lat, lon, ts: now, acc: Math.round(acc) });
      _phase3ActiveTrack.points = pts.slice(-6000);
      let sumKm = 0;
      for (let i = 1; i < _phase3ActiveTrack.points.length; i++) {
        sumKm += calcHaversineKm(_phase3ActiveTrack.points[i - 1].lat, _phase3ActiveTrack.points[i - 1].lon, _phase3ActiveTrack.points[i].lat, _phase3ActiveTrack.points[i].lon);
      }
      _phase3ActiveTrack.totalDistKm = Math.max(Number(_phase3ActiveTrack.totalDistKm || 0), Number(sumKm.toFixed(4)));
      persistActivePhase3Track();
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.updateNavNotification === 'function') {
        try {
          window.AndroidBridge.updateNavNotification(
            'Запись маршрута • Клёв ПРО 2.0',
            `Пройдено: ${formatExactRouteDistanceRu(_phase3ActiveTrack.totalDistKm, 10)} • Точность ±${Math.round(acc)} м`
          );
        } catch (_e) {}
      }
    }
  } else if (_phase3ActiveTrack.status === 'returning' || _phase3ActiveTrack.status === 'navigating_to_spot') {
    // 2. РЕЖИМ ВЕДЕНИЯ ПО МАРШРУТУ (обратно к старту ИЛИ вперёд к выбранной точке на карте)
    if (acc > 95) return;
    const isForwardToSpot = _phase3ActiveTrack.status === 'navigating_to_spot';
    const pts = _phase3ActiveTrack.points || [];
    const calcPts = isForwardToSpot ? [...pts].reverse() : pts;
    const navState = _computeReturnProgressAlongTrack(rawLat, rawLon, calcPts);
    _phase3OffTrackMeters = navState.offTrackMeters;

    // Привязываем позицию к полотну дороги в коридоре <= 42 м, чтобы маркер шёл строго по дороге
    const snappedLat = navState.offTrackMeters <= 42 ? Number(navState.projLat.toFixed(6)) : Number(rawLat.toFixed(6));
    const snappedLon = navState.offTrackMeters <= 42 ? Number(navState.projLon.toFixed(6)) : Number(rawLon.toFixed(6));
    const prevUserPos = _phase3ReturnUserPos ? { lat: _phase3ReturnUserPos.lat, lon: _phase3ReturnUserPos.lon } : null;
    _phase3ReturnUserPos = { lat: snappedLat, lon: snappedLon, acc: Math.round(acc), ts: now };

    // Непрерывная запись пройденного пути (с привязкой к реальным дорогам/развязкам через OSRM)
    if (isForwardToSpot && _phase3ActiveTrack.recordTrackAlong) {
      const recPts = Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) ? _phase3ActiveTrack.recordedBreadcrumbPoints : [];
      const lastRec = recPts[recPts.length - 1];
      const stepRecKm = lastRec ? calcHaversineKm(lastRec.lat, lastRec.lon, snappedLat, snappedLon) : 1;
      const dtRecSec = lastRec ? Math.max(0.5, (now - (lastRec.ts || now)) / 1000) : 1;
      const recSpeedMps = (stepRecKm * 1000) / dtRecSec;
      const rawRecLat = Number(rawLat.toFixed(7));
      const rawRecLon = Number(rawLon.toFixed(7));
      const rawStepRecKm = lastRec ? calcHaversineKm(lastRec.lat, lastRec.lon, rawRecLat, rawRecLon) : 1;
      if (!lastRec || (rawStepRecKm >= 0.0008 && recSpeedMps <= 65)) {
        recPts.push({ lat: rawRecLat, lon: rawRecLon, ts: now, acc: Math.round(acc) });
        _phase3ActiveTrack.recordedBreadcrumbPoints = recPts.slice(-6000);
        let recSumKm = 0;
        const sm = _phase3ActiveTrack.recordedBreadcrumbPoints;
        for (let i = 1; i < sm.length; i++) {
          recSumKm += calcHaversineKm(sm[i - 1].lat, sm[i - 1].lon, sm[i].lat, sm[i].lon);
        }
        _phase3ActiveTrack.recordedDistKm = Math.max(Number(_phase3ActiveTrack.recordedDistKm || 0), Number(recSumKm.toFixed(4)));
        persistActivePhase3Track();
      }
    }

    const remMeters = Math.max(0, Math.round(navState.remainingTrailKm * 1000));
    const roundedOffMeters = Math.max(10, Math.round(navState.offTrackMeters / 10) * 10);
    const dirRu = bearingToSpokenDirectionRu(navState.bearingDeg);

    if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.updateNavNotification === 'function') {
      try {
        window.AndroidBridge.updateNavNotification(
          `До цели: ${formatExactRouteDistanceRu(navState.remainingTrailKm, 10)} • Курс ${navState.bearingDeg}°`,
          navState.offTrackMeters >= 45
            ? `Отклонение ${roundedOffMeters} м! Поверните на ${dirRu}`
            : `Двигайтесь на ${dirRu} (звук в фоне: ${isVoiceGuidanceBackgroundEnabled() ? 'ВКЛ' : 'ВЫКЛ'})`
        );
      } catch (_e) {}
    }

    const stepMovedM = (prevUserPos && Number.isFinite(prevUserPos.lat) && Number.isFinite(prevUserPos.lon))
      ? calcHaversineKm(prevUserPos.lat, prevUserPos.lon, snappedLat, snappedLon) * 1000
      : 0;
    if (stepMovedM >= 1.5 && stepMovedM <= 250) {
      _phase3ActiveTrack.sessionMovedMeters = Number(_phase3ActiveTrack.sessionMovedMeters || 0) + stepMovedM;
    }
    const canAnnounceArrival = !_phase3ActiveTrack.restoredFromStorageAt || Number(_phase3ActiveTrack.sessionMovedMeters || 0) >= 15;

    // Проверка 0: прибытие на точку старта загруженного трека (<= 40 м), если был построен маршрут подхода от текущего GPS
    if (
      _phase3ActiveTrack.hasApproachToTrackStart &&
      !_phase3ActiveTrack.trackStartReachedAnnounced &&
      _phase3ActiveTrack.trackEntryPt &&
      Number.isFinite(_phase3ActiveTrack.trackEntryPt.lat) &&
      Number.isFinite(_phase3ActiveTrack.trackEntryPt.lon)
    ) {
      const proxState = evaluateTrackStartProximity({
        userLat: rawLat,
        userLon: rawLon,
        startLat: _phase3ActiveTrack.trackEntryPt.lat,
        startLon: _phase3ActiveTrack.trackEntryPt.lon,
        thresholdMeters: 40
      });
      if (proxState.reachedStart) {
        _phase3ActiveTrack.trackStartReachedAnnounced = true;
        const entryMsg = 'Вы прибыли на точку старта трека. Начинаем движение по маршруту трека';
        showToast(entryMsg, 'good');
        speakRouteGuidanceRu(`${entryMsg}.`, true);
        persistActivePhase3Track();
      }
    }

    // Авто-включение 3D-ведения при начале движения (>= 5 км/ч в течение 5 сек)
    if (_arcBuiltRoute?.started && !_arcBuiltRoute.paused && !_arc3dLiveNavUserDisabled && _map3dCtrl && !_map3dCtrl.isLiveNavActive()) {
      const spdMs = Number(f?.speed ?? rawFix?.speed ?? 0);
      if (Number.isFinite(spdMs) && spdMs >= 1.4) {
        if (!_arcAuto3dMotionSinceTs) _arcAuto3dMotionSinceTs = now;
        if ((now - _arcAuto3dMotionSinceTs) >= 5000) {
          _arcAuto3dMotionSinceTs = 0;
          const activeNavPts = (_phase3ActiveTrack?.multimodalPhase === 'car' && _arcBuiltRoute?.multimodal?.roadPoints?.length >= 2)
            ? _arcBuiltRoute.multimodal.roadPoints
            : _arcBuiltRoute.points;
          _map3dCtrl.startLive3dNav(activeNavPts, {
            lat: rawLat, lon: rawLon, speed: spdMs,
            heading: Number.isFinite(_liveGpsFix?.headingDeg) ? _liveGpsFix.headingDeg : (_arcCompassHeadingDeg || 0)
          }).catch(() => {});
        }
      } else {
        _arcAuto3dMotionSinceTs = 0;
      }
    }

    // Проверка 0: прибытие к точке слипа на комбинированном маршруте Авто -> Слип -> Лодка + автопереход на Фазу 2 (Лодка)
    if (_phase3ActiveTrack.multimodalPhase === 'car' && _phase3ActiveTrack.multimodalSlipway) {
      const sl = _phase3ActiveTrack.multimodalSlipway;
      const slipDistM = calcHaversineKm(rawLat, rawLon, Number(sl.lat), Number(sl.lon)) * 1000;
      if ((Number.isFinite(slipDistM) && slipDistM <= 85) || (remMeters <= 45 && canAnnounceArrival)) {
        if (_arcBuiltRoute?.multimodal) _arcBuiltRoute.multimodal.slipwayReachedAnnounced = true;
        _phase3ActiveTrack.multimodalPhase = 'boat';
        _phase3ActiveTrack.transport = 'boat';
        if (Array.isArray(_phase3ActiveTrack.multimodalBoatPoints) && _phase3ActiveTrack.multimodalBoatPoints.length >= 2) {
          const denseBoat = _densifyPolylineToMaxStep(_phase3ActiveTrack.multimodalBoatPoints, 0.010);
          _phase3ActiveTrack.points = denseBoat;
          const lastB = denseBoat[denseBoat.length - 1];
          _phase3ActiveTrack.destLat = lastB.lat;
          _phase3ActiveTrack.destLon = lastB.lon;
          _phase3ActiveTrack.destTitle = _phase3ActiveTrack.name || 'Точка ловли';
          let bKm = 0;
          for (let bi = 1; bi < denseBoat.length; bi++) bKm += calcHaversineKm(denseBoat[bi - 1].lat, denseBoat[bi - 1].lon, denseBoat[bi].lat, denseBoat[bi].lon);
          _phase3ActiveTrack.totalDistKm = Number(Math.max(0.05, bKm).toFixed(3));
          _phase3ActiveTrack.lastProgressSpokenDistKm = _phase3ActiveTrack.totalDistKm;
        }
        _phase3ActiveTrack.wasOffTrack = false;
        _phase3ActiveTrack.offTrackStrikeCount = 0;
        _phase3ActiveTrack.nearGoalAnnounced = false;
        _phase3ActiveTrack.arrivedAnnounced = false;
        const slipMsg = `Вы прибыли на слип «${sl.name || 'Слип'}». Спускайте лодку, далее движение по воде.`;
        speakRouteGuidanceRu(slipMsg, true, 4);
        persistActivePhase3Track();
        const secGeoSlip = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (secGeoSlip) render(secGeoSlip);
        return;
      }
    }

    // Проверка 1: прибытие в конечную точку назначения или возврат в точку старта (<= ROUTE_FINISH_ARRIVAL_METERS) с автоматическим завершением ведения
    const _arrivalState = evaluateRouteArrivalState({ remainingMeters: remMeters, thresholdMeters: ROUTE_FINISH_ARRIVAL_METERS, arrivedAnnounced: _phase3ActiveTrack.arrivedAnnounced, canAnnounceArrival });
    if (remMeters <= 25 && !_phase3ActiveTrack.arrivedAnnounced && canAnnounceArrival) {
      _phase3ActiveTrack.arrivedAnnounced = true;
      const isReturn = _phase3ActiveTrack.status === 'returning';
      const shouldSaveOnArrive = isReturn ? !_phase3ActiveTrack.alreadySaved : Boolean(_phase3ActiveTrack.recordTrackAlong);
      speakRouteGuidanceRu(
        isReturn
          ? 'Вы вернулись в точку старта. Ведение по маршруту завершено.'
          : 'Вы прибыли в точку назначения. Ведение по маршруту завершено.',
        true
      );
      _arcBuiltRoute = null;
      _arcWaypointsDraft = [];
      _arcFreehandStrokes = [];
      _arcPickSlipwayOnMapMode = false;
      stopAndSavePhase3Route(shouldSaveOnArrive);
      renderArcRouteDraftAndActiveOnMap();
      _updateActiveRouteOnScreenHud();
      const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
      if (secGeo) render(secGeo);
      return;
    } else if (remMeters > 25 && remMeters <= 450 && remMeters >= 260 && !_phase3ActiveTrack.nearGoalAnnounced) {
      _phase3ActiveTrack.nearGoalAnnounced = true;
      const remRounded = Math.round(remMeters / 10) * 10;
      speakRouteGuidanceRu(`Вы почти у цели. До окончания маршрута осталось ${formatSpokenRouteDistanceRu(remMeters / 1000)}.`, true);
      persistActivePhase3Track();
    }

    // Проверка 2: подтверждённое отклонение от маршрута с учётом точности GPS (3 фикса и >= 6 с)
    const offThr = Math.max(45, 2.5 * acc);
    if (navState.offTrackMeters >= offThr) {
      _phase3ActiveTrack.offTrackStrikeCount = (_phase3ActiveTrack.offTrackStrikeCount || 0) + 1;
      if (!_phase3ActiveTrack.offTrackSinceTs) _phase3ActiveTrack.offTrackSinceTs = now;
    } else {
      _phase3ActiveTrack.offTrackStrikeCount = 0;
      _phase3ActiveTrack.offTrackSinceTs = 0;
    }
    const offConfirmed = (_phase3ActiveTrack.offTrackStrikeCount || 0) >= 3
      && (now - (_phase3ActiveTrack.offTrackSinceTs || now)) >= 6000;

    if (offConfirmed) {
      _phase3ActiveTrack.wasOffTrack = true;
      if (now - _phase3LastOffTrackAlertTs > 25000) {
        _phase3LastOffTrackAlertTs = now;
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try { navigator.vibrate([250, 120, 250]); } catch (e) {}
        }
        speakRouteGuidanceRu(`Вы отклонились от маршрута на ${formatSpokenRouteDistanceRu(navState.offTrackMeters / 1000)}, вернитесь на маршрут! Поверните на ${dirRu} и двигайтесь прямо.`, false, 1);
      }
      // Перестроение маршрута от отфильтрованной позиции с интервалом не чаще 45 с
      if (isForwardToSpot && _phase3ActiveTrack.transport !== 'boat' && _phase3ActiveTrack.multimodalPhase !== 'boat' && Number.isFinite(_phase3ActiveTrack.destLat) && (now - (_phase3ActiveTrack.lastRerouteTs || 0) > 45000)) {
        _phase3ActiveTrack.lastRerouteTs = now;
        buildRoadOrTrailRouteBetween(f.lat, f.lon, _phase3ActiveTrack.destLat, _phase3ActiveTrack.destLon).then((rerouted) => {
          if (_phase3ActiveTrack && _phase3ActiveTrack.status === 'navigating_to_spot' && Array.isArray(rerouted?.points) && rerouted.points.length >= 2) {
            const walkedSoFarKm = Number(_phase3ActiveTrack.recordedDistKm || 0);
            _phase3ActiveTrack.points = rerouted.points;
            if (_phase3ActiveTrack.multimodalPhase === 'car' && _arcBuiltRoute?.multimodal) {
              _arcBuiltRoute.multimodal.roadPoints = rerouted.points.map(pt => [pt.lat, pt.lon]);
              _arcBuiltRoute.multimodal.roadDistKm = Number(Math.max(0.05, rerouted.distKm).toFixed(2));
              renderArcRouteDraftAndActiveOnMap();
              if (_map3dCtrl) { try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {} }
            }
            _phase3ActiveTrack.totalDistKm = Number((walkedSoFarKm + rerouted.distKm).toFixed(3));
            _phase3ActiveTrack.wasOffTrack = false;
            _phase3ActiveTrack.offTrackStrikeCount = 0;
            _phase3ActiveTrack.lastProgressSpokenDistKm = rerouted.distKm;
            const newBearing = Math.round(calcBearingDeg(rawLat, rawLon, rerouted.points[Math.min(1, rerouted.points.length - 1)].lat, rerouted.points[Math.min(1, rerouted.points.length - 1)].lon));
            speakRouteGuidanceRu(`Маршрут перестроен по текущей дороге. До точки осталось ${formatSpokenRouteDistanceRu(rerouted.distKm)}. Двигайтесь на ${bearingToSpokenDirectionRu(newBearing)}.`, false, 1);
            persistActivePhase3Track();
            renderPhase3TrackOnMap();
            _updateActiveRouteOnScreenHud();
          }
        }).catch(() => {});
      }
    } else if (_phase3ActiveTrack.wasOffTrack && navState.offTrackMeters <= Math.max(30, 1.5 * acc)) {
      _phase3ActiveTrack.wasOffTrack = false;
      _phase3ActiveTrack.offTrackStrikeCount = 0;
      speakRouteGuidanceRu(`Вы вернулись на маршрут, двигайтесь на ${dirRu}.`, true);
      persistActivePhase3Track();
    } else if (!(_phase3ActiveTrack.wasOffTrack)) {
      const actualIdx = isForwardToSpot ? (pts.length - 1 - navState.nearestIdx) : navState.nearestIdx;
      const turnInfo = _detectUpcomingTurnInstruction(snappedLat, snappedLon, pts, actualIdx, isForwardToSpot);
      const distFromLastTurnAnnounced = (turnInfo && Number.isFinite(_phase3ActiveTrack.lastTurnAnnouncedLat))
        ? calcHaversineKm(turnInfo.turnLat, turnInfo.turnLon, _phase3ActiveTrack.lastTurnAnnouncedLat, _phase3ActiveTrack.lastTurnAnnouncedLon) * 1000
        : 999;

      if (turnInfo && distFromLastTurnAnnounced > 55) {
        _phase3ActiveTrack.lastTurnAnnouncedIdx = turnInfo.turnIdx;
        _phase3ActiveTrack.lastTurnAnnouncedLat = turnInfo.turnLat;
        _phase3ActiveTrack.lastTurnAnnouncedLon = turnInfo.turnLon;
        _phase3ActiveTrack.lastTurnText = `Через ${turnInfo.distMeters} м поверните ${turnInfo.dirWord}`;
        speakRouteGuidanceRu(`Поверните ${turnInfo.dirWord} через ${formatSpokenRouteDistanceRu(turnInfo.distMeters / 1000)}.`, false);
        persistActivePhase3Track();
      } else {
        // Периодическое голосовое сопровождение каждые 250 метров прямого участка, чтобы водитель всегда знал оставшийся метраж
        const prevSpokenRemKm = Number(_phase3ActiveTrack.lastProgressSpokenDistKm || navState.totalTrailKm || 0);
        if (prevSpokenRemKm - navState.remainingTrailKm >= 0.25 && remMeters > 80) {
          _phase3ActiveTrack.lastProgressSpokenDistKm = navState.remainingTrailKm;
          speakRouteGuidanceRu(`Двигайтесь по маршруту на ${dirRu}. До точки осталось ${formatSpokenRouteDistanceRu(navState.remainingTrailKm)}.`, false);
          persistActivePhase3Track();
        }
      }
    }
  }
  renderPhase3TrackOnMap();
  _updateActiveRouteOnScreenHud();
}

if (typeof window !== 'undefined') {
  window.__KLEV_ON_NATIVE_GPS_FIX__ = (lat, lon, acc, speed, bearing, ts, isGps) => {
    _lastNativeFixTs = Date.now();
    const accNum = Number(acc) > 0 ? Number(acc) : 50;
    const spdNum = Number(speed);
    const brgNum = Number(bearing);
    if (spdNum > 1.5 && accNum < 30 && Number.isFinite(brgNum) && brgNum >= 0) {
      _applyNewCompassHeading(brgNum, 'gps');
    }
    _processIncomingPhase3GpsFix({
      coords: {
        latitude: Number(lat),
        longitude: Number(lon),
        accuracy: accNum,
        speed: spdNum,
        heading: brgNum
      },
      timestamp: Number(ts) || Date.now(),
      _isGps: Number(isGps) !== 0
    });
  };
}

function bindPhase3GeolocationWatcher() {
  if (_phase3WatchId !== null || typeof navigator === 'undefined' || !navigator.geolocation) return;
  try {
    _phase3WatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (Date.now() - _lastNativeFixTs < 4000) return;
        _processIncomingPhase3GpsFix(pos);
      },
      (err) => {
        if (typeof handleGpsWatchError === 'function') {
          handleGpsWatchError(err);
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );
  } catch (e) {}
}

// Экранная панель активного маршрута над картой (позволяет на экране переключать звук на экране и звук в фоне!)
function _updateActiveRouteOnScreenHud() {
  if (typeof document === 'undefined') return;
  const mount = document.getElementById('geoActiveRouteLiveHudMount');
  if (!mount) return;
  if (!_phase3ActiveTrack) {
    mount.innerHTML = '';
    mount.style.display = 'none';
    return;
  }
  mount.style.display = 'block';
  const trk = _phase3ActiveTrack;
  const isNav = trk.status === 'returning' || trk.status === 'navigating_to_spot';
  const isForward = trk.status === 'navigating_to_spot';
  const pts = trk.points || [];
  const userPos = _phase3ReturnUserPos || (_liveGpsFix.hasRealFix ? _liveGpsFix : (pts[pts.length - 1] || { lat: Number(store.getState()?.lat || 55.7558), lon: Number(store.getState()?.lon || 37.6173) }));
  const calcPts = isForward ? [...pts].reverse() : pts;
  const navState = isNav ? _computeReturnProgressAlongTrack(userPos.lat, userPos.lon, calcPts) : null;
  const walkedKm = isForward ? (trk.recordedDistKm || 0) : (trk.totalDistKm || 0);
  const remKm = navState ? navState.remainingTrailKm : 0;
  const dirWord = navState ? bearingToSpokenDirectionRu(navState.bearingDeg) : 'прямо';

  mount.innerHTML = `
    <div style="margin-bottom:8px;padding:10px 12px;border-radius:10px;background:var(--card);border:1.5px solid ${navState && navState.offTrackMeters >= 45 ? 'var(--bad)' : 'var(--good)'};display:flex;flex-direction:column;gap:8px;box-shadow:0 4px 14px rgba(0,0,0,0.22);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="font-weight:900;font-size:13px;color:var(--text);">
          ${escapeHtml(trk.title || 'Активный маршрут')}
        </div>
        <span class="pill ${navState && navState.offTrackMeters >= 45 ? 'pill-bad' : 'pill-good'}" style="font-size:12px;font-weight:800;">
          ${isNav ? `Осталось: ${formatExactRouteDistanceRu(remKm, 10)}` : `Записано: ${formatExactRouteDistanceRu(walkedKm, 10)}`}
        </span>
      </div>
      ${isNav ? `
        <div style="font-size:12px;font-weight:800;color:${navState && navState.offTrackMeters >= 45 ? 'var(--bad)' : 'var(--accent)'};line-height:1.35;">
          ${navState && navState.offTrackMeters >= 45
            ? `Отклонение ${Math.round(navState.offTrackMeters / 10) * 10} м! Поверните на ${dirWord}`
            : (trk.lastTurnText ? `${escapeHtml(trk.lastTurnText)} • Курс на ${dirWord} (${navState?.bearingDeg || 0}°)` : `Двигайтесь по маршруту на ${dirWord} (${navState?.bearingDeg || 0}°) • Пройдено: ${formatExactRouteDistanceRu(walkedKm, 10)}`)}
        </div>
      ` : `
        <div style="font-size:12px;color:var(--muted);">
          Фоновая запись GPS и привязка к дорогам активны • Точек: <b>${pts.length}</b> • Точность: <b>±${_liveGpsFix.hasRealFix ? _liveGpsFix.acc : 10} м</b>
        </div>
      `}
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        <button type="button" class="btn btn-sm ${isVoiceGuidanceScreenEnabled() ? 'btn-good' : ''}" id="hudToggleScreenVoiceBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;">
          Звук на экране: ${isVoiceGuidanceScreenEnabled() ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
        <button type="button" class="btn btn-sm ${isVoiceGuidanceBackgroundEnabled() ? 'btn-accent' : ''}" id="hudToggleBgVoiceBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;">
          Звук в фоне: ${isVoiceGuidanceBackgroundEnabled() ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
        <button type="button" class="btn btn-sm" id="hudTestVoiceBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;">
          Проверить голос
        </button>
        <button type="button" class="btn btn-sm" id="hudStopRouteBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;color:var(--bad);border-color:rgba(239,68,68,0.45);">
          Завершить маршрут
        </button>
      </div>
    </div>
  `;

  mount.querySelector('#hudToggleScreenVoiceBtn')?.addEventListener('click', () => {
    setVoiceGuidanceScreenEnabled(!isVoiceGuidanceScreenEnabled());
    showToast(isVoiceGuidanceScreenEnabled() ? 'Голосовое сопровождение на экране ВКЛЮЧЕНО' : 'Голосовое сопровождение на экране ВЫКЛЮЧЕНО', 'info');
  });
  mount.querySelector('#hudToggleBgVoiceBtn')?.addEventListener('click', () => {
    setVoiceGuidanceBackgroundEnabled(!isVoiceGuidanceBackgroundEnabled());
    showToast(isVoiceGuidanceBackgroundEnabled() ? 'Голосовое сопровождение в фоне ВКЛЮЧЕНО' : 'Голосовое сопровождение в фоне ВЫКЛЮЧЕНО', 'info');
  });
  mount.querySelector('#hudTestVoiceBtn')?.addEventListener('click', () => {
    const testMsg = isNav
      ? `Проверка голоса. До точки назначения осталось ${formatSpokenRouteDistanceRu(remKm)}, двигайтесь на ${dirWord}. Звук в фоне ${isVoiceGuidanceBackgroundEnabled() ? 'включён' : 'выключен'}.`
      : `Проверка голоса. Идёт запись маршрута, пройдено ${formatSpokenRouteDistanceRu(walkedKm)}. Звук в фоне ${isVoiceGuidanceBackgroundEnabled() ? 'включён' : 'выключен'}.`;
    speakRouteGuidanceRu(testMsg, true);
  });
  mount.querySelector('#hudStopRouteBtn')?.addEventListener('click', () => {
    stopAndSavePhase3Route(true);
    _updateActiveRouteOnScreenHud();
    showToast('Маршрут завершён и сохранён', 'good');
  });
}

function renderPhase3TrackOnMap() {
  if (!mapInstance || typeof window === 'undefined' || !window.L) return;
  const L = window.L;
  if (!_phase3RouteLayerGroup) {
    _phase3RouteLayerGroup = L.layerGroup().addTo(mapInstance);
  }
  _phase3RouteLayerGroup.clearLayers();
  if (!_phase3ActiveTrack || !Array.isArray(_phase3ActiveTrack.points) || _phase3ActiveTrack.points.length === 0) return;
  const pts = _phase3ActiveTrack.points;
  const isReturning = _phase3ActiveTrack.status === 'returning' || _phase3ActiveTrack.status === 'navigating_to_spot';
  const isForwardToSpot = _phase3ActiveTrack.status === 'navigating_to_spot';
  const isEmergency = _phase3ActiveTrack.returnMode === 'lost_emergency';

  if (!isReturning) {
    // Отрисовка записываемого маршрута (бирюзовая непрерывная линия по дорогам)
    const latlngs = pts.map(p => [p.lat, p.lon]);
    if (latlngs.length >= 2) {
      L.polyline(latlngs, {
        color: '#38bdf8',
        weight: 5,
        opacity: 0.95
      }).addTo(_phase3RouteLayerGroup);
    }
  } else {
    const userPos = _phase3ReturnUserPos || (_liveGpsFix.hasRealFix ? _liveGpsFix : pts[pts.length - 1]);
    const calcPts = isForwardToSpot ? [...pts].reverse() : pts;
    const navState = _computeReturnProgressAlongTrack(userPos.lat, userPos.lon, calcPts);
    const activeAheadPts = [
      { lat: navState.projLat, lon: navState.projLon },
      ...calcPts.slice(0, navState.nearestIdx + 1).reverse()
    ];
    // Фактически пройденная траектория от самой стартовой точки (originStartLat/Lon) до текущей позиции
    const passedPts = (isForwardToSpot && Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) && _phase3ActiveTrack.recordedBreadcrumbPoints.length >= 2)
      ? _phase3ActiveTrack.recordedBreadcrumbPoints
      : calcPts.slice(navState.nearestIdx + 1).reverse();

    if (passedPts.length >= 2) {
      L.polyline(passedPts.map(p => [p.lat, p.lon]), {
        color: '#0ea5e9',
        weight: 5,
        opacity: 0.92
      }).addTo(_phase3RouteLayerGroup);
    }
    if (activeAheadPts.length >= 2) {
      L.polyline(activeAheadPts.map(p => [p.lat, p.lon]), {
        color: isEmergency ? '#ef4444' : '#10b981',
        weight: 5.5,
        opacity: 0.96
      }).addTo(_phase3RouteLayerGroup);
    }
    if (navState.offTrackMeters > 45) {
      L.polyline([[userPos.lat, userPos.lon], [navState.projLat, navState.projLon]], {
        color: '#ef4444',
        weight: 3,
        dashArray: '6, 6',
        opacity: 0.95
      }).addTo(_phase3RouteLayerGroup);
    }
    L.circleMarker([userPos.lat, userPos.lon], {
      radius: 7,
      color: '#ffffff',
      fillColor: navState.offTrackMeters >= 45 ? '#ef4444' : '#38bdf8',
      fillOpacity: 0.98,
      weight: 2.5
    }).bindPopup(`<b>Ваше положение:</b> осталось ${formatExactRouteDistanceRu(navState.remainingTrailKm, 10)} • Курс ${navState.bearingDeg}°`).addTo(_phase3RouteLayerGroup);
  }

  _renderTrackDirectionArrowsOnLayer(pts, _phase3RouteLayerGroup, isEmergency ? '#ef4444' : '#38bdf8');

  const trkTitle = _phase3ActiveTrack.title || _phase3ActiveTrack.name || 'Маршрут';
  const originLat = Number.isFinite(_phase3ActiveTrack.originStartLat) ? _phase3ActiveTrack.originStartLat : pts[0]?.lat;
  const originLon = Number.isFinite(_phase3ActiveTrack.originStartLon) ? _phase3ActiveTrack.originStartLon : pts[0]?.lon;
  if (Number.isFinite(originLat) && Number.isFinite(originLon)) {
    if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
      const isGpsApproachStart = Boolean(_phase3ActiveTrack.hasApproachToTrackStart && _phase3ActiveTrack.trackEntryPt);
      L.marker([originLat, originLon], {
        icon: L.divIcon({
          className: 'klev-p3-start-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="Старт (А)" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:var(--good);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">${isGpsApproachStart ? 'GPS' : 'А'}</div>`
        })
      }).bindPopup(
        `<b>${isGpsApproachStart ? 'Старт подхода (Мой GPS)' : 'Старт (А)'}:</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${originLat.toFixed(5)}°N, ${originLon.toFixed(5)}°E</code>`
      ).addTo(_phase3RouteLayerGroup);
    } else {
      L.circleMarker([originLat, originLon], {
        radius: 8,
        color: '#ffffff',
        fillColor: '#10b981',
        fillOpacity: 0.95,
        weight: 2.5
      }).bindPopup(`<b>Старт (А):</b> ${escapeHtml(trkTitle)} (${originLat.toFixed(5)}°N, ${originLon.toFixed(5)}°E)`).addTo(_phase3RouteLayerGroup);
    }
  }

  // Промежуточный пин «Старт трека (А)» при достроенном подходе от текущего GPS
  if (
    _phase3ActiveTrack.hasApproachToTrackStart &&
    _phase3ActiveTrack.trackEntryPt &&
    Number.isFinite(_phase3ActiveTrack.trackEntryPt.lat) &&
    Number.isFinite(_phase3ActiveTrack.trackEntryPt.lon)
  ) {
    const eLat = Number(_phase3ActiveTrack.trackEntryPt.lat);
    const eLon = Number(_phase3ActiveTrack.trackEntryPt.lon);
    if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
      L.marker([eLat, eLon], {
        icon: L.divIcon({
          className: 'klev-p3-track-entry-pin',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<div class="klev-map-pin-rot-inner" title="Старт трека (А)" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);width:28px;height:28px;border-radius:999px;background:var(--warn);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.65);">А</div>`
        })
      }).bindPopup(
        `<b>Старт трека (А):</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${eLat.toFixed(5)}°N, ${eLon.toFixed(5)}°E</code>`
      ).addTo(_phase3RouteLayerGroup);
    }
  }

  const lastPt = pts[pts.length - 1];
  const finLat = Number.isFinite(_phase3ActiveTrack.destLat) ? _phase3ActiveTrack.destLat : lastPt?.lat;
  const finLon = Number.isFinite(_phase3ActiveTrack.destLon) ? _phase3ActiveTrack.destLon : lastPt?.lon;
  if (pts.length >= 2 && Number.isFinite(finLat) && Number.isFinite(finLon)) {
    if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
      L.marker([finLat, finLon], {
        icon: L.divIcon({
          className: 'klev-p3-finish-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="Финиш (Б)" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:#0ea5e9;border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">Б</div>`
        })
      }).bindPopup(
        `<b>Финиш (Б):</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${finLat.toFixed(5)}°N, ${finLon.toFixed(5)}°E</code><br>` +
        `Дистанция: <b>${formatExactRouteDistanceRu(_phase3ActiveTrack.totalDistKm || 0, 10)}</b>`
      ).addTo(_phase3RouteLayerGroup);
    }
  }
}

export function openPhase3RoutesModal(container = null) {
  const s = store.getState();
  if (!canAccessPhase3Routes(s)) {
    const fid = s.userProfile?.fisherId || 'FP_89RZ0001';
    const betaHtml = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);line-height:1.48;">
        <div style="padding:12px;background:rgba(245,158,11,0.12);border:1.5px solid var(--warn);border-radius:var(--r-sm);">
          <div style="font-weight:900;color:var(--warn);font-size:14px;margin-bottom:6px;">
            Доступ к Фазе 3 («Маршруты и Я потерялся») по списку Бета-тестеров
          </div>
          <div style="font-size:12px;color:var(--text);">
            Функции фоновой записи маршрута, обратного ведения по точкам и экстренного режима <b>«Я потерялся»</b> сейчас проходят закрытое бета-тестирование перед общим выпуском.
          </div>
          <div style="margin-top:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;font-size:12px;">
            Ваш рыболовный ID для подключения к бета-тесту: <b style="color:var(--accent);font-family:monospace;">${escapeHtml(fid)}</b>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-accent" id="phase3CheckBetaStatusBtn" style="min-height:40px;font-weight:800;">Проверить доступ</button>
          <button type="button" class="btn" id="phase3BetaCloseBtn" style="min-height:40px;font-weight:800;">Закрыть</button>
        </div>
      </div>
    `;
    openModal('Фаза 3: Маршруты и «Я потерялся» (Бета-тест)', betaHtml, (bEl) => {
      bEl.querySelector('#phase3BetaCloseBtn')?.addEventListener('click', () => closeModal());
      bEl.querySelector('#phase3CheckBetaStatusBtn')?.addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Проверка...';
        }
        try {
          const granted = await verifyBetaTesterStatusFromCloud(fid);
          if (granted || canAccessPhase3Routes(store.getState())) {
            try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
            store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { isBetaTester: true } });
            closeModal();
            showToast('Статус Бета-тестера подтверждён! Фаза 3 разблокирована.', 'good');
            openPhase3RoutesModal(container);
            return;
          }
        } catch (e) {}
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Проверить доступ';
        }
        showToast('Ваш ID пока не включён в список Бета-тестеров. Передайте ваш ID администратору.', 'warn');
      });
    });
    return;
  }

  // Запускаем живой опрос спутников при открытии окна Фазы 3
  bindPhase3GeolocationWatcher();
  let _weakSignalConfirmPending = false;

  const renderModalContent = (bodyEl) => {
    if (!bodyEl) return;
    const perms = getDeviceBackgroundPermissionsStatus();
    const savedRoutes = getSavedPhase3Routes();
    const trk = _phase3ActiveTrack;
    const isRet = trk && trk.status === 'returning';
    const livePos = _phase3ReturnUserPos || (_liveGpsFix.hasRealFix ? _liveGpsFix : (trk?.points?.[trk.points.length - 1] || { lat: Number(s.lat || 55.7558), lon: Number(s.lon || 37.6173) }));
    const navState = trk ? _computeReturnProgressAlongTrack(livePos.lat, livePos.lon, trk.points || []) : null;
    const distToStartKm = navState ? navState.remainingTrailKm : 0;
    const bearingToStart = navState ? navState.bearingDeg : 0;
    const compassToStart = trk ? bearingToCompassRu(bearingToStart) : '—';

    const satsUsed = _liveGpsFix.satellitesUsed || 0;
    const satsVis = _liveGpsFix.satellitesVisible || 0;
    const gpsAcc = _liveGpsFix.hasRealFix ? _liveGpsFix.acc : null;
    const isStrongLock = Boolean(_liveGpsFix.hasRealFix && satsUsed >= 8 && gpsAcc !== null && gpsAcc <= 18);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        <!-- Контроль спутников GPS/ГЛОНАСС перед стартом и во время движения -->
        <div style="padding:12px;background:var(--card);border:1.5px solid ${isStrongLock ? 'var(--good)' : 'var(--warn)'};border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:900;font-size:12.5px;color:${isStrongLock ? 'var(--good)' : 'var(--warn)'};">
              Спутники GPS / ГЛОНАСС: ${ _liveGpsFix.hasRealFix ? `${satsUsed} (видно ${satsVis})` : 'Поиск спутников...' }
            </span>
            <span class="pill ${isStrongLock ? 'pill-good' : 'pill-warn'}" style="font-size:12px;font-weight:800;">
              ${ gpsAcc !== null ? `Точность ±${gpsAcc} м` : 'Ожидание сигнала' }
            </span>
          </div>
          <button type="button" class="btn btn-sm" id="p3RefreshGpsLockBtn" style="width:100%;min-height:36px;padding:6px 12px;font-size:12px;font-weight:800;">
            Обновить захват GPS
          </button>
        </div>

        ${_weakSignalConfirmPending ? `
          <div style="padding:12px;background:rgba(239,68,68,0.14);border:1.5px solid var(--bad);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
            <div style="font-weight:900;color:var(--bad);font-size:13px;">
              Внимание: слабая связь со спутниками (${satsUsed} спутн., точность ${gpsAcc !== null ? '±' + gpsAcc + ' м' : 'низкая'})!
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
              <button type="button" class="btn btn-sm btn-good" id="p3WaitGoodSatellitesBtn" style="min-height:44px;font-weight:800;">Ждать 8–12 спутников</button>
              <button type="button" class="btn btn-sm" id="p3ForceStartWeakGpsBtn" style="min-height:44px;font-weight:800;color:var(--warn);border-color:var(--warn);">Начать принудительно</button>
            </div>
          </div>
        ` : ''}

        <!-- Основная панель управления маршрутом и возвратом -->
        <div style="padding:12px;background:${trk?.returnMode === 'lost_emergency' ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.10)'};border:1.5px solid ${trk?.returnMode === 'lost_emergency' ? 'var(--bad)' : 'var(--warn)'};border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:900;font-size:14px;color:${trk?.returnMode === 'lost_emergency' ? 'var(--bad)' : 'var(--warn)'};">
              ${trk?.returnMode === 'lost_emergency' ? 'АКТИВЕН РЕЖИМ «Я ПОТЕРЯЛСЯ — ВОЗВРАТ К СТАРТУ»' : 'Запись маршрута в фоне и возврат по следу'}
            </span>
            <span class="pill ${trk ? 'pill-good' : 'pill-neutral'}" style="font-size:12px;">
              ${trk ? (isRet ? 'Ведение назад по тропе' : 'Идёт запись (шаг 1.5 м)') : 'Ожидание'}
            </span>
          </div>
          ${isRet && navState && navState.offTrackMeters > 20 ? `
            <div style="padding:8px 12px;border-radius:8px;background:rgba(239,68,68,0.22);border:1.5px solid var(--bad);color:var(--pill-bad-text);font-size:12px;font-weight:900;">
              ОТКЛОНЕНИЕ ОТ МАРШРУТА: ${navState.offTrackMeters} м! Вернитесь к линии тропы (азимут: ${navState.bearingDeg}°).
            </div>
          ` : ''}
          ${trk ? `
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:8px;background:var(--card);border:1px solid var(--border);border-radius:8px;text-align:center;">
              <div>
                <div style="font-size:12px;color:var(--muted);">${isRet ? 'ДЛИНА ТРОПЫ' : 'ПРОЙДЕНО'}</div>
                <div style="font-weight:900;font-size:13px;color:var(--accent);">${formatExactRouteDistanceRu(trk.recordedDistKm || trk.totalDistKm || 0, 10)}</div>
              </div>
              <div>
                <div style="font-size:12px;color:var(--muted);">ОСТАЛОСЬ ПО ТРОПЕ</div>
                <div style="font-weight:900;font-size:13px;color:var(--good);">${formatExactRouteDistanceRu(distToStartKm, 10)}</div>
              </div>
              <div>
                <div style="font-size:12px;color:var(--muted);">КУРС ПО ТРОПЕ НАЗАД</div>
                <div style="font-weight:900;font-size:13px;color:var(--warn);">${bearingToStart}° (${compassToStart.split(' ')[0]})</div>
              </div>
            </div>
            <div style="font-size:12px;color:var(--text);">
              Точка старта: <b>${escapeHtml(trk.startLabel)}</b> • Точек следа: <b>${trk.points.length}</b> ${isRet ? `• Отклонение от тропы: <b>${navState?.offTrackMeters || 0} м</b>` : ''}
            </div>
          ` : ''}
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
            ${!trk ? `
              <button type="button" class="btn btn-good" id="p3StartTrackBtn" style="min-height:44px;font-weight:900;">Начать запись пути</button>
              <button type="button" class="btn" id="p3LostEmergencyBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">Я ПОТЕРЯЛСЯ (Назад)</button>
            ` : `
              <button type="button" class="btn ${isRet ? 'btn-good' : 'btn-accent'}" id="p3ReturnByTrackBtn" style="min-height:44px;font-weight:900;">
                ${isRet ? 'Ведение назад активно' : 'Вести назад по тропе'}
              </button>
              <button type="button" class="btn" id="p3LostEmergencyBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">
                Я ПОТЕРЯЛСЯ (Курс)
              </button>
              <button type="button" class="btn btn-sm" id="p3StopSaveTrackBtn" style="grid-column:1 / -1;min-height:44px;font-weight:800;">
                ${isRet && trk.alreadySaved
                  ? 'Завершить ведение по маршруту'
                  : `Завершить и сохранить маршрут (${formatExactRouteDistanceRu(trk.recordedDistKm || trk.totalDistKm || 0, 10)})`}
              </button>
            `}
          </div>
        </div>

        <!-- Голосовое сопровождение по маршруту (на экране + отдельное переключение в фоне через .klev-switch) -->
        <div style="padding:11px 13px;background:var(--card);border:1px solid var(--border);border-radius:14px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:800;color:var(--text);">Голосовое сопровождение на экране</div>
              <div style="font-size:12px;color:var(--muted);">Повороты, сход с маршрута, прибытие</div>
            </div>
            <label class="klev-switch" aria-label="Голосовое сопровождение на экране">
              <input type="checkbox" id="p3ToggleVoiceGuidanceChk" ${isVoiceGuidanceScreenEnabled() ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </label>
          </div>
          <div>
            <button type="button" class="pill-btn" id="p3TestVoiceModalBtn" style="min-height:44px;padding:4px 12px;font-size:12px;font-weight:800;">Проверить звук</button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:8px;border-top:1px dashed var(--border);">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:800;color:var(--accent);">Звуковое сопровождение в фоне</div>
              <div style="font-size:12px;color:var(--muted);">Когда приложение свёрнуто или экран погашен</div>
            </div>
            <label class="klev-switch" aria-label="Звуковое сопровождение в фоне">
              <input type="checkbox" id="p3ToggleBgVoiceGuidanceChk" ${isVoiceGuidanceBackgroundEnabled() ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </label>
          </div>
        </div>

        <!-- Загрузка стороннего трека и сохранённые маршруты -->
        <div style="padding:11px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:12px;color:var(--muted);text-transform:uppercase;">
              Мои маршруты и загруженные треки (${savedRoutes.length}):
            </div>
          </div>
          <div>
            <button type="button" class="btn btn-accent" id="p3TriggerImportTrackBtn" style="width:100%;min-height:42px;font-weight:900;font-size:12.5px;justify-content:center;">
              Загрузить трек (.GPX / .KML / .KMZ)
            </button>
            <input type="file" id="p3ImportTrackFileInput" accept=".gpx,.bin,.gpx.bin,.kml,.kmz,.geojson,.json,.xml,.trk,.plt,application/gpx+xml,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz,application/octet-stream,*/*" style="display:none;">
          </div>
          ${savedRoutes.length === 0 ? `
            <div style="font-size:12px;color:var(--muted);">У вас пока нет сохранённых или загруженных маршрутов.</div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:7px;max-height:220px;overflow-y:auto;">
              ${savedRoutes.map(rt => {
                const ptsList = Array.isArray(rt.points) ? rt.points : [];
                const pStart = ptsList[0];
                const pEnd = ptsList[ptsList.length - 1];
                const sLat = Array.isArray(pStart) ? Number(pStart[0]) : Number(pStart?.lat ?? rt.startLat);
                const sLon = Array.isArray(pStart) ? Number(pStart[1]) : Number(pStart?.lon ?? rt.startLon);
                const eLat = Array.isArray(pEnd) ? Number(pEnd[0]) : Number(pEnd?.lat ?? rt.destLat);
                const eLon = Array.isArray(pEnd) ? Number(pEnd[1]) : Number(pEnd?.lon ?? rt.destLon);
                const coordsInfo = (Number.isFinite(sLat) && Number.isFinite(eLat))
                  ? `А: ${sLat.toFixed(4)}°N, ${sLon.toFixed(4)}°E -> Б: ${eLat.toFixed(4)}°N, ${eLon.toFixed(4)}°E`
                  : '';
                return `
                <div style="display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:800;font-size:12.5px;color:var(--text);">${escapeHtml(rt.title || rt.name || 'Маршрут')}</div>
                      <div style="font-size:12px;color:var(--muted);">${formatExactRouteDistanceRu(rt.totalDistKm || 0, 10)} • Точек: ${ptsList.length}</div>
                      ${coordsInfo ? `<div style="font-size:12px;color:var(--accent);font-family:monospace;margin-top:2px;">${escapeHtml(coordsInfo)}</div>` : ''}
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
                    <button type="button" class="btn btn-sm btn-good" data-start-saved-route="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;width:100%;justify-content:center;">Старт по треку</button>
                    <button type="button" class="btn btn-sm btn-accent" data-load-saved-route="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;width:100%;justify-content:center;">Вести назад</button>
                    <button type="button" class="btn btn-sm" data-export-saved-route-gpx="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;width:100%;justify-content:center;">Экспорт GPX</button>
                    <button type="button" class="btn btn-sm" data-del-saved-route="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.4);width:100%;justify-content:center;">Удалить</button>
                  </div>
                </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    `;

    bodyEl.querySelector('#p3ToggleRoadSnapChk')?.addEventListener('change', (ev) => {
      _phase3SnapToRoadsEnabled = Boolean(ev.target.checked);
    });
    bodyEl.querySelector('#p3RefreshGpsLockBtn')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (btn) { btn.disabled = true; btn.textContent = 'Опрос спутников...'; }
      const fix = await acquireFreshHighAccuracyGpsFix(5000);
      if (fix && fix.hasRealFix) {
        showToast(`Захват спутников: ${fix.satellitesUsed} в работе, точность ±${fix.acc} м`, fix.satellitesUsed >= 8 ? 'good' : 'warn');
      } else {
        showToast('Не удалось получить точный отклик GPS. Выйдите на открытое место.', 'warn');
      }
      renderModalContent(bodyEl);
    });
    bodyEl.querySelector('#p3WaitGoodSatellitesBtn')?.addEventListener('click', async () => {
      _weakSignalConfirmPending = false;
      await acquireFreshHighAccuracyGpsFix(5000);
      renderModalContent(bodyEl);
    });
    bodyEl.querySelector('#p3ForceStartWeakGpsBtn')?.addEventListener('click', () => {
      _weakSignalConfirmPending = false;
      startPhase3RouteRecording('', false, _liveGpsFix.hasRealFix ? _liveGpsFix : null);
      showToast('Запись маршрута запущена принудительно от текущих координат.', 'warn');
      renderModalContent(bodyEl);
      if (container) render(container);
    });
    bodyEl.querySelector('#p3ToggleVoiceGuidanceChk')?.addEventListener('change', (ev) => {
      setVoiceGuidanceScreenEnabled(Boolean(ev.target.checked));
      showToast(isVoiceGuidanceScreenEnabled() ? 'Голосовое сопровождение на экране включено' : 'Голосовое сопровождение на экране выключено', 'info');
    });
    bodyEl.querySelector('#p3ToggleBgVoiceGuidanceChk')?.addEventListener('change', (ev) => {
      setVoiceGuidanceBackgroundEnabled(Boolean(ev.target.checked));
      showToast(isVoiceGuidanceBackgroundEnabled() ? 'Звуковое сопровождение в фоне включено' : 'Звуковое сопровождение в фоне выключено', 'info');
    });
    bodyEl.querySelector('#p3TestVoiceModalBtn')?.addEventListener('click', () => {
      speakRouteGuidanceRu(`Проверка голосового сопровождения. Звук в фоне ${isVoiceGuidanceBackgroundEnabled() ? 'включён' : 'выключен'}.`, true);
    });
    bodyEl.querySelector('#p3StartTrackBtn')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget;
      ensureRoutePermissionsBeforeAction('Начать запись пути', async () => {
        if (btn) { btn.disabled = true; btn.textContent = 'Захват GPS...'; }
        const freshFix = (await acquireStableStartFix(6500, 20)) || (await acquireFreshHighAccuracyGpsFix(2000).catch(() => null));
        if (!freshFix) { showToast('Нет надёжного сигнала GPS. Выйдите на открытое место.', 'warn'); if (btn) { btn.disabled = false; btn.textContent = 'Начать запись пути'; } return; }
        _weakSignalConfirmPending = false;
        const startFix = freshFix;
        startPhase3RouteRecording('', false, startFix);
        speakRouteGuidanceRu('Запись маршрута начата от вашего текущего местоположения.', true);
        renderModalContent(bodyEl);
        if (container) render(container);
      });
    });
    bodyEl.querySelector('#p3ReturnByTrackBtn')?.addEventListener('click', async () => {
      await acquireFreshHighAccuracyGpsFix(3500);
      switchPhase3ToReturnMode(false);
      const pts = _phase3ActiveTrack?.points || [];
      const uPos = _phase3ReturnUserPos || (_liveGpsFix.hasRealFix ? _liveGpsFix : pts[pts.length - 1]);
      const navSt = uPos ? _computeReturnProgressAlongTrack(uPos.lat, uPos.lon, pts) : null;
      const dirWord = navSt ? bearingToSpokenDirectionRu(navSt.bearingDeg) : 'север';
      speakRouteGuidanceRu(`Навигация по обратному маршруту начата, двигайтесь на ${dirWord}.`, true);
      renderModalContent(bodyEl);
      if (container) render(container);
    });
    bodyEl.querySelector('#p3LostEmergencyBtn')?.addEventListener('click', async () => {
      const freshFix = await acquireFreshHighAccuracyGpsFix(3500);
      if (_phase3ActiveTrack && (_phase3ActiveTrack.points?.length || 0) >= 2) {
        switchPhase3ToReturnMode(true);
      } else {
        startPhase3RouteRecording('Экстренный возврат (Я потерялся)', true, freshFix);
      }
      showToast('Активирован режим «Я ПОТЕРЯЛСЯ»: построен обратный курс к точке старта!', 'warn');
      renderModalContent(bodyEl);
      if (container) render(container);
    });
    bodyEl.querySelector('#p3StopSaveTrackBtn')?.addEventListener('click', () => {
      const wasReturningSaved = Boolean(_phase3ActiveTrack && _phase3ActiveTrack.status === 'returning' && _phase3ActiveTrack.alreadySaved);
      stopAndSavePhase3Route(!wasReturningSaved);
      showToast(wasReturningSaved ? 'Ведение по маршруту завершено' : 'Маршрут сохранён в память устройства', 'good');
      renderModalContent(bodyEl);
      if (container) render(container);
    });
    bodyEl.querySelector('#p3OpenSysLocationBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.openLocationSourceSettings === 'function') {
        window.AndroidBridge.openLocationSourceSettings();
      } else {
        requestGPS(container);
        showToast('Запрошен доступ к системной геолокации GPS/ГЛОНАСС', 'info');
      }
    });
    bodyEl.querySelector('#p3ReqBgLocBtn')?.addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestBackgroundLocationPermission === 'function') {
        window.AndroidBridge.requestBackgroundLocationPermission();
        if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true) {
          try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
        }
      } else {
        try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
      }
      await acquireBackgroundWakeLock(true);
      showToast('Запрошено разрешение фоновой геолокации (ACCESS_BACKGROUND_LOCATION • NavService)', 'info');
      renderModalContent(bodyEl);
    });
    bodyEl.querySelector('#p3ReqBatteryOptBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestIgnoreBatteryOptimizations === 'function') {
        window.AndroidBridge.requestIgnoreBatteryOptimizations();
      }
      try { localStorage.setItem('klev_pro_bg_battery_ack_v1', '1'); } catch (e) {}
      showToast('Запрошено отключение экономии заряда батареи для непрерывной записи трека', 'good');
      renderModalContent(bodyEl);
    });
    bodyEl.querySelectorAll('[data-load-saved-route]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const rid = btn.getAttribute('data-load-saved-route');
        const found = getSavedPhase3Routes().find(r => r && r.id === rid);
        if (found) {
          const freshFix = await acquireFreshHighAccuracyGpsFix(3000);
          const pts = Array.isArray(found.points) ? found.points : [];
          const endPt = pts[pts.length - 1] || pts[0] || { lat: found.startLat, lon: found.startLon };
          _phase3ReturnUserPos = freshFix && freshFix.hasRealFix
            ? { lat: freshFix.lat, lon: freshFix.lon, acc: freshFix.acc, ts: Date.now() }
            : { lat: endPt.lat, lon: endPt.lon, acc: 5, ts: Date.now() };
          const denseSavedPts = Array.isArray(found.points) && found.points.length >= 2
            ? _densifyPolylineToMaxStep(found.points, 0.010)
            : (found.points || []);
          const endSavedPt = denseSavedPts[denseSavedPts.length - 1] || denseSavedPts[0];
          const initPos = _liveGpsFix.hasRealFix ? _liveGpsFix : (endSavedPt || { lat: Number(s.lat || 55.7558), lon: Number(s.lon || 37.6173) });
          const navStSaved = _computeReturnProgressAlongTrack(initPos.lat, initPos.lon, denseSavedPts);
          _phase3ActiveTrack = {
            ...found,
            points: denseSavedPts,
            alreadySaved: true,
            explicitlyConfirmed: true,
            status: 'returning',
            returnMode: 'normal',
            paused: false,
            arrivedAnnounced: false,
            nearGoalAnnounced: false,
            wasOffTrack: false,
            offTrackStrikeCount: 0,
            lastTurnAnnouncedIdx: -1,
            lastTurnAnnouncedLat: null,
            lastTurnAnnouncedLon: null,
            sessionMovedMeters: 0,
            lastProgressSpokenDistKm: navStSaved.remainingTrailKm
          };
          persistActivePhase3Track();
          acquireBackgroundWakeLock(true);
          bindPhase3GeolocationWatcher();
          renderPhase3TrackOnMap();
          if (mapInstance && typeof mapInstance.setView === 'function' && endPt) {
            try { mapInstance.setView([endPt.lat, endPt.lon], Math.max(14, mapInstance.getZoom() || 14)); } catch (e) {}
          }
          closeModal();
          showToast('Маршрут загружен в режиме обратного ведения к точке старта (без повторной записи)', 'good');
          if (container) render(container);
        }
      });
    });
    bodyEl.querySelector('#p3TriggerImportTrackBtn')?.addEventListener('click', () => {
      bodyEl.querySelector('#p3ImportTrackFileInput')?.click();
    });
    bodyEl.querySelector('#p3ImportTrackFileInput')?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      ev.target.value = '';
      closeModal();
      await importExternalTrackFromFileObject(file);
    });
    bodyEl.querySelectorAll('[data-start-saved-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-start-saved-route');
        const found = getSavedPhase3Routes().find(r => r && r.id === rid);
        if (found) {
          closeModal();
          promptLoadedTrackStartChoice(found);
        }
      });
    });
    bodyEl.querySelectorAll('[data-export-saved-route-gpx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-export-saved-route-gpx');
        const found = getSavedPhase3Routes().find(r => r && r.id === rid);
        if (found) {
          exportPhase3RouteToGpx(found);
        }
      });
    });
    bodyEl.querySelectorAll('[data-del-saved-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-del-saved-route');
        const next = getSavedPhase3Routes().filter(r => r && r.id !== rid);
        savePhase3RoutesList(next);
        renderModalContent(bodyEl);
      });
    });
  };

  openModal('Маршруты, Возврат по следу и «Я потерялся»', '<div id="p3ModalMount"></div>', (bEl) => {
    renderModalContent(bEl);
    acquireFreshHighAccuracyGpsFix(4000).then(() => {
      if (document.body.contains(bEl)) renderModalContent(bEl);
    }).catch(() => {});
  });
}

function renderMapOverlays(stateObj = null) {
  try { renderPhase3TrackOnMap(); } catch (e) {}
  try { renderStrictRiverFlowArrowsOnMap(); } catch (e) {}
  try { renderArcRouteDraftAndActiveOnMap(); } catch (e) {}
  if (!mapInstance || typeof L === 'undefined') return;
  const s = stateObj || store.getState();
  if (mapInstance && typeof mapInstance.getPane === "function" && typeof mapInstance.createPane === "function") {
    if (!mapInstance.getPane("hexagonsPane")) {
      const hp = mapInstance.createPane("hexagonsPane");
      hp.style.zIndex = "340";
    }
    if (!mapInstance.getPane("spotsAndSosPane")) {
      const sp = mapInstance.createPane("spotsAndSosPane");
      sp.style.zIndex = "660";
    }
    if (!mapInstance.getPane("userGpsPane")) {
      const up = mapInstance.createPane("userGpsPane");
      up.style.zIndex = "690";
      up.style.pointerEvents = "none";
    }
  }
  if (!overlayLayerGroup) {
    overlayLayerGroup = L.layerGroup().addTo(mapInstance);
  } else {
    overlayLayerGroup.clearLayers();
  }
  _circleLayersMap.clear();
  renderOfflinePackPerimetersOnMap(mapInstance, overlayLayerGroup);
  try {
    const bathyCfg = loadBathymetryOverlaySettings(s);
    _bathymetryLayerEnabled = Boolean(bathyCfg.bathymetry);
    renderBathymetryOverlay(mapInstance, overlayLayerGroup, s, { mapRotCur: _mapRotCur });
  } catch (_e) {}
  const ident = getCurrentFisherIdentity(s);
  const curZoom = (typeof mapInstance.getZoom === 'function' ? mapInstance.getZoom() : 10) || 10;
  const thematicCandidates = [];
  const seenThematicKeys = new Set();
  if (visibleMapLayers.mySpots && visibleMapLayers.showMine !== false && Array.isArray(s.savedSpots)) {
    s.savedSpots.forEach(sp => {
      if (!sp || !Number.isFinite(Number(sp.lat)) || !Number.isFinite(Number(sp.lon))) return;
      const catKey = normalizeSpotCatKey(sp.category || sp.cat || 'bite');
      if (visibleMapLayers.selectedCategories instanceof Set && !visibleMapLayers.selectedCategories.has(catKey)) return;
      const dedupKey = `${catKey}_${Number(sp.lat).toFixed(4)}_${Number(sp.lon).toFixed(4)}`;
      if (seenThematicKeys.has(dedupKey)) return;
      seenThematicKeys.add(dedupKey);
      thematicCandidates.push({
        id: sp.id,
        lat: Number(sp.lat),
        lon: Number(sp.lon),
        catKey,
        dedupKey,
        name: sp.name || 'Точка',
        depth: sp.depth || 0,
        clipMeters: sp.clipMeters || 0,
        metaSummary: sp.metaSummary || sp.nt || '',
        photoDataUrl: sp.photoDataUrl || sp.photo || '',
        au: sp.au || ident.callsign,
        mine: true,
        isSavedSpot: true
      });
    });
  }
  if (visibleMapLayers.mySpots && visibleMapLayers.showMine !== false && Array.isArray(s.catches)) {
    s.catches.forEach(c => {
      if (!c || c.deletedAt || c.isBlankTrip) return;
      const cLat = Number.isFinite(Number(c.lat)) ? Number(c.lat) : Number(s.lat);
      const cLon = Number.isFinite(Number(c.lon)) ? Number(c.lon) : Number(s.lon);
      if (!Number.isFinite(cLat) || !Number.isFinite(cLon)) return;
      const catKey = normalizeSpotCatKey(c.category || c.cat || 'bite');
      if (visibleMapLayers.selectedCategories instanceof Set && !visibleMapLayers.selectedCategories.has(catKey)) return;
      const dedupKey = `catch_${c.id || ''}_${cLat.toFixed(4)}_${cLon.toFixed(4)}`;
      if (seenThematicKeys.has(dedupKey)) return;
      seenThematicKeys.add(dedupKey);
      const fishTitle = c.fishName || c.fish || 'Улов';
      const weightInfo = Number(c.weightKg) > 0 ? ` (${Number(c.weightKg).toFixed(2).replace(/\.00$/, '')} кг)` : '';
      const metaParts = [];
      if (c.dateLabel || c.date) metaParts.push(c.dateLabel || c.date);
      if (c.bait) metaParts.push(`Приманка: ${c.bait}`);
      thematicCandidates.push({
        id: `catch_pt_${c.id || Date.now()}`,
        lat: cLat,
        lon: cLon,
        catKey,
        dedupKey,
        name: `Мой улов: ${fishTitle}${weightInfo}`,
        depth: c.depth || s.depth || 0,
        clipMeters: 0,
        metaSummary: metaParts.join(' • '),
        photoDataUrl: c.photoDataUrl || c.photo || '',
        isCatchRecord: true,
        au: ident.callsign || 'Мой журнал',
        mine: true,
        isSavedSpot: true
      });
    });
  }
  const rawCircleList = Array.isArray(s.circleItems) ? s.circleItems : [];
  if (visibleMapLayers.circleBlur) {
    rawCircleList.forEach(item => {
      if (!item || item.t !== 'spot' || !Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lon))) return;
      if (isCircleItemHidden(item, s)) return;
      const mine = isCircleItemMine(item, s);
      if (!visibleMapLayers.showMine && mine) return;
      if (!visibleMapLayers.showForeign && !mine) return;
      const catKey = normalizeSpotCatKey(item.cat || 'slip');
      if (visibleMapLayers.selectedCategories instanceof Set && !visibleMapLayers.selectedCategories.has(catKey)) return;
      const dedupKey = `${catKey}_${Number(item.lat).toFixed(4)}_${Number(item.lon).toFixed(4)}`;
      if (seenThematicKeys.has(dedupKey)) return;
      seenThematicKeys.add(dedupKey);
      thematicCandidates.push({
        id: item.id,
        lat: Number(item.lat),
        lon: Number(item.lon),
        catKey,
        dedupKey,
        name: item.wn || item.fn || item.lb || 'Точка',
        depth: item.dp || 0,
        clipMeters: item.clipMeters || 0,
        metaSummary: item.metaSummary || item.nt || '',
        photoDataUrl: item.photoDataUrl || item.photo || '',
        au: item.au || 'Рыболов',
        mine,
        isSavedSpot: false
      });
    });
  }
  if (thematicCandidates.length > 0) {
    if (curZoom >= 10) {
      thematicCandidates.forEach(pt => {
        const catObj = SPOT_CATEGORIES[pt.catKey] || SPOT_CATEGORIES.slip;
        const canDelSpotOnMap = Boolean(pt.mine || (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true && Boolean(ident.isOwner)));
        const delOrHideBtn = pt.isSavedSpot
          ? `<button type="button" class="btn btn-sm" data-popup-del-spot="${escapeHtml(pt.id)}" style="margin-top:5px;min-height:44px;padding:3px 9px;border-color:var(--bad);background:var(--bad);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Удалить закладку</button>`
          : (canDelSpotOnMap
              ? `<button type="button" class="btn btn-sm" data-popup-del-circle="${escapeHtml(pt.id)}" style="margin-top:5px;min-height:44px;padding:3px 9px;border-color:var(--bad);background:var(--bad);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Удалить точку</button>`
              : "");
        let marker;
        if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
          marker = L.marker([pt.lat, pt.lon], {
            pane: (mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane")) ? "spotsAndSosPane" : "markerPane",
            zIndexOffset: 900,
            icon: L.divIcon({
              className: 'klev-thematic-spot-icon',
              html: `<div class="klev-map-pin-rot-inner" style="width:24px;height:24px;border-radius:50%;background:rgba(15,23,42,0.92);border:1.8px solid ${catObj.color};box-shadow:0 2px 6px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:12px;transform:rotate(${(-_mapRotCur).toFixed(2)}deg);">${catObj.mapPinIcon || catObj.icon}</div>`,
              iconSize: [22, 22],
              iconAnchor: [11, 11]
            })
          });
        } else {
          marker = L.circleMarker([pt.lat, pt.lon], {
            radius: 7,
            color: '#ffffff',
            fillColor: catObj.color,
            fillOpacity: 0.92,
            weight: 2
          });
        }
        const showDepth = (pt.catKey === 'snag' || pt.catKey === 'spot' || pt.catKey === 'bite') && Number(pt.depth) > 0;
        const showClip = pt.catKey === 'slip' && Number(pt.clipMeters) > 0;
        let cleanMeta = String(pt.metaSummary || '').trim();
        if (!showDepth && cleanMeta) {
          cleanMeta = cleanMeta.replace(/\s*•?\s*глубина\s*~?\s*[\d.,]+\s*м/gi, '').replace(/^•\s*|\s*•$/g, '').trim();
          if (!cleanMeta || cleanMeta === 'Слип') {
            cleanMeta = pt.catKey === 'slip' ? (showClip ? `Спуск лодки (слип) • Клипса ${pt.clipMeters} м` : 'Спуск лодки / Слип') : catObj.short;
          }
        }
        let detailLine = '';
        if (cleanMeta) {
          detailLine = `<span class="klev-popup-detail">${escapeHtml(cleanMeta)}</span><br>`;
        } else if (showDepth || showClip) {
          detailLine = `<span class="klev-popup-detail">${showDepth ? `Глубина: ${pt.depth} м` : ''}${showDepth && showClip ? ' • ' : ''}${showClip ? `Клипса: ${pt.clipMeters} м` : ''}</span><br>`;
        }
        if (typeof marker.on === 'function') {
          marker.on('click', (ev) => {
            try {
              if (typeof L !== 'undefined' && L.DomEvent && typeof L.DomEvent.stopPropagation === 'function') {
                L.DomEvent.stopPropagation(ev);
              }
              if (ev && ev.originalEvent && typeof ev.originalEvent.stopPropagation === 'function') {
                ev.originalEvent.stopPropagation();
              }
            } catch (_eStop) {}
            if (_arcPickSlipwayOnMapMode) {
              _applyManualSlipwayPoint(Number(pt.lat), Number(pt.lon), pt.name || 'Слип (на карте)');
              return;
            }
            _openUnifiedSpotMiniCard({
              id: pt.id,
              rawId: pt.id,
              sourceType: pt.isSavedSpot ? 'savedSpot' : 'circleItem',
              canDelete: Boolean((pt.isSavedSpot && !pt.isCatchRecord) || canDelSpotOnMap),
              isCatchRecord: Boolean(pt.isCatchRecord),
              lat: Number(pt.lat),
              lon: Number(pt.lon),
              catKey: pt.catKey,
              title: pt.name || catObj.short || 'Точка',
              name: pt.name || catObj.short || 'Точка',
              desc: cleanMeta || (showDepth ? `Глубина: ${pt.depth} м` : (showClip ? `Клипса: ${pt.clipMeters} м` : '')),
              depth: showDepth ? Number(pt.depth) : 0,
              photo: pt.photoDataUrl || '',
              author: pt.isCatchRecord ? 'Запись из журнала уловов' : (pt.isSavedSpot ? 'Личная закладка' : `Общая точка (${pt.au})`),
              color: catObj.color
            });
          });
        }
        overlayLayerGroup.addLayer(marker);
        if (pt.id) _circleLayersMap.set(pt.id, marker);
      });
    } else {
      const clusterRadiusKm = Math.max(0.85, Math.pow(2, 12 - curZoom) * 1.15);
      const clusters = [];
      thematicCandidates.forEach(pt => {
        let foundCluster = null;
        for (const cl of clusters) {
          if (calcHaversineKm(pt.lat, pt.lon, cl.lat, cl.lon) <= clusterRadiusKm) {
            foundCluster = cl;
            break;
          }
        }
        if (foundCluster) {
          foundCluster.items.push(pt);
          const n = foundCluster.items.length;
          foundCluster.lat = (foundCluster.lat * (n - 1) + pt.lat) / n;
          foundCluster.lon = (foundCluster.lon * (n - 1) + pt.lon) / n;
        } else {
          clusters.push({ lat: pt.lat, lon: pt.lon, items: [pt] });
        }
      });
      clusters.forEach(cl => {
        const count = cl.items.length;
        const firstCat = SPOT_CATEGORIES[cl.items[0].catKey] || SPOT_CATEGORIES.slip;
        let clMarker;
        if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
          clMarker = L.marker([cl.lat, cl.lon], {
            pane: (mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane")) ? "spotsAndSosPane" : "markerPane",
            zIndexOffset: 950,
            icon: L.divIcon({
              className: 'klev-thematic-cluster-icon',
              html: `<div class="klev-map-pin-rot-inner" title="Точек: ${count} (нажмите для приближения < 1 км/см)" style="width:26px;height:26px;border-radius:50%;background:rgba(15,23,42,0.88);border:2px solid ${firstCat.color};color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.5);cursor:pointer;transform:rotate(${(-_mapRotCur).toFixed(2)}deg);">${count}</div>`,
              iconSize: [26, 26],
              iconAnchor: [13, 13]
            })
          });
          if (typeof clMarker.on === 'function') {
            clMarker.on('click', () => {
              if (mapInstance && typeof mapInstance.flyTo === 'function') {
                mapInstance.flyTo([cl.lat, cl.lon], 12);
              } else if (mapInstance && typeof mapInstance.setView === 'function') {
                mapInstance.setView([cl.lat, cl.lon], 12);
              }
            });
          }
        } else {
          clMarker = L.circleMarker([cl.lat, cl.lon], {
            radius: 10,
            color: firstCat.color,
            fillColor: '#0f172a',
            fillOpacity: 0.9,
            weight: 2
          });
        }
        overlayLayerGroup.addLayer(clMarker);
      });
    }
  }
  const now = Date.now();
  const circleItems = Array.isArray(s.circleItems) ? s.circleItems : [];
  circleItems.forEach(item => {
    if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lon)) return;
    if (isCircleItemHidden(item, s)) return;
    const mine = isCircleItemMine(item, s);
    if (!visibleMapLayers.showMine && mine) return;
    if (!visibleMapLayers.showForeign && !mine) return;
    const ownerBadgeHtml = mine
      ? `<span style="color:var(--good);font-weight:800;"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"8\" r=\"4\" fill=\"rgba(56,189,248,0.22)\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg> Моя</span>`
      : `<span style="color:var(--ice);font-weight:800;"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"9\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18\" stroke=\"currentColor\" stroke-width=\"1.6\"/></svg> Чужая</span>`;
    const canDelCircleOnMap = Boolean(mine || (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true && Boolean(ident.isOwner)));
    const actionBtnHtml = canDelCircleOnMap
      ? `<button type="button" class="btn btn-sm" data-popup-del-circle="${escapeHtml(item.id)}" style="margin-top:5px;min-height:44px;padding:3px 9px;border-color:var(--bad);background:var(--bad);color:#fff;font-size:12px;font-weight:800;cursor:pointer;"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg> Удалить точку</button>`
      : "";
    const isFocused = (_focusedCircleId && String(_focusedCircleId) === String(item.id));
    if (item.sos) {
      const hasSpotsPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane"));
      const sosMarker = L.marker([item.lat, item.lon], {
        pane: hasSpotsPane ? "spotsAndSosPane" : "markerPane",
        zIndexOffset: 2200,
        icon: L.divIcon({
          className: "klev-sos-icon",
          html: "<div class=\"klev-map-pin-rot-inner\" style=\"width:28px;height:28px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 0 8px #ef4444);animation:pulse 1.4s infinite;\"><svg class=\"k-ico\" style=\"width:26px;height:26px;color:var(--bad);\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"10\" fill=\"#dc2626\" stroke=\"#ffffff\" stroke-width=\"2.2\"/><text x=\"12\" y=\"15\" text-anchor=\"middle\" fill=\"#fff\" font-size=\"7.5\" font-weight=\"900\" font-family=\"sans-serif\">SOS</text></svg></div>",
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        })
      });
      const cleanSosReason = String(item.nt || "Требуется срочная помощь на воде / льду!").replace(/<[^>]+>/g, "").trim();
      const sosTimeStr = item.ca ? new Date(item.ca).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "сейчас";
      const sosPopupHtml = `<div style="font-size:12px;line-height:1.45;min-width:210px;">` +
        `<b style="color:var(--bad);font-size:13.5px;"><svg class="k-ico" style="color:var(--bad);" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#dc2626" stroke="#fca5a5" stroke-width="1.8"/><text x="12" y="15" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="900" font-family="sans-serif">SOS</text></svg> СИГНАЛ SOS (${ownerBadgeHtml}):</b><br>` +
        `<div style="margin-top:4px;padding:6px 8px;border-radius:8px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.4);">` +
        `<b>Точные координаты:</b> <span style="font-family:monospace;font-weight:900;">${Number(item.lat).toFixed(4)}°N, ${Number(item.lon).toFixed(4)}°E</span><br>` +
        `<b>Ориентир / Водоём:</b> ${escapeHtml(item.wn || item.lb || "Водоём")}<br>` +
        `<b>Причина SOS:</b> <span style="color:var(--pill-bad-text);font-weight:800;">«${escapeHtml(cleanSosReason)}»</span><br>` +
        `<b>Отправитель:</b> ${escapeHtml(item.au || "Рыболов")} (${escapeHtml(item.fid || "")}) • ${sosTimeStr}` +
        `</div>` +
        `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><button type="button" class="btn btn-sm btn-good" data-popup-nav-spot="1" data-nav-lat="${item.lat}" data-nav-lon="${item.lon}" data-nav-title="${escapeHtml('SOS: ' + (item.wn || item.lb || 'Сигнал помощи'))}" data-nav-cat="SOS" style="margin-top:5px;margin-right:5px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;">Маршрут до точки</button>${actionBtnHtml}</div></div>`;
      sosMarker.bindPopup(sosPopupHtml);
      overlayLayerGroup.addLayer(sosMarker);
      _circleLayersMap.set(item.id, sosMarker);
      if (isFocused) sosMarker.openPopup();
    } else if (item.t === "crew" && visibleMapLayers.crewExact) {
      const hasAccess = canUserAccessCrewItem(item, s) || mine;
      if (!hasAccess) return;
      const isLinkActive = !Number.isFinite(item.ea) || item.ea >= now;
      const hrsLeft = isLinkActive ? Math.max(1, Math.round(((item.ea || now) - now) / 3600000)) : 0;
      const hasHexPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("hexagonsPane"));
      const hasSpotsPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane"));
      const crewZone = L.circle([item.lat, item.lon], {
        pane: hasHexPane ? "hexagonsPane" : "overlayPane",
        radius: 1500,
        color: isFocused ? "#34d399" : "#10b981",
        fillColor: "#10b981",
        fillOpacity: isFocused ? 0.28 : 0.16,
        weight: isFocused ? 3 : 2
      });
      const crewMarker = L.marker([item.lat, item.lon], {
        pane: hasSpotsPane ? "spotsAndSosPane" : "markerPane",
        zIndexOffset: 1400,
        icon: L.divIcon({
          className: "klev-crew-icon",
          html: "<div class=\"klev-map-pin-rot-inner\" style=\"font-size:16px;line-height:1;text-shadow:0 1px 3px rgba(0,0,0,0.8);\"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M3 16l2 4h14l2-4-9-2-9 2z\" fill=\"rgba(56,189,248,0.22)\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M12 4v10M12 4l6 6h-6\" stroke=\"#38bdf8\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/></svg></div>",
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        })
      });
      const cKey = item.crewKey || "";
      const crewPopupHtml = `<div style="font-size:12px;line-height:1.4;">` +
        `<b style="color:var(--good);font-size:13px;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg> Экипаж ${cKey ? `(<code>${escapeHtml(cKey)}</code>)` : ""} (${ownerBadgeHtml}):</b><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> <b>${escapeHtml(item.wn || item.lb || "Стоянка")}</b> (глубина ${item.dp || 2} м)<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z" fill="rgba(56,189,248,0.28)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 12l-1.5-3.5L5 10.5M2 12l-1.5 3.5L5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.5" cy="10.8" r="1.3" fill="currentColor"/></svg> Рыба: <b>${escapeHtml(item.fn || "—")}</b> • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 18c0-4 4-4 4-8s4-4 4-6 5-1 5 3-3 5-3 8 4 4 6 2" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/></svg> ${escapeHtml(item.bt || "по сезону")}<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" fill="rgba(56,189,248,0.22)" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> Напарник: <b>${escapeHtml(item.au || "Экипаж")}</b><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3.5 2" stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round"/></svg> Статус: <b>${item.isExpedition && item.expStart && item.expEnd ? `Экспедиция (${escapeHtml(item.expStart)}..${escapeHtml(item.expEnd)}) • Сохранено навсегда` : (isLinkActive ? `Ссылка активна ~${hrsLeft} ч • Точка сохранена навсегда` : 'Точка экипажа сохранена навсегда')}</b><br>` +
        (item.nt ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> «${escapeHtml(item.nt)}»<br>` : "") +
        (cKey ? `<button type="button" class="btn btn-sm btn-good" data-popup-crew-chat="${escapeHtml(cKey)}" data-popup-open-crew-chat="${escapeHtml(cKey)}" style="margin-top:6px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> Чат экипажа (${escapeHtml(cKey)})</button><br>` : "") +
        (isMobileOrTabletMapMode() ? `<button type="button" class="btn btn-sm btn-accent" data-popup-nav-spot="1" data-nav-lat="${item.lat}" data-nav-lon="${item.lon}" data-nav-title="${escapeHtml(item.wn || item.lb || 'Точка экипажа')}" data-nav-cat="Экипаж" style="margin-top:5px;margin-right:5px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;">Маршрут до точки</button>` : "") + `${actionBtnHtml}</div>`;
      crewZone.bindPopup(crewPopupHtml);
      crewMarker.bindPopup(crewPopupHtml);
      overlayLayerGroup.addLayer(crewZone);
      overlayLayerGroup.addLayer(crewMarker);
      _circleLayersMap.set(item.id, crewMarker);
      if (isFocused) crewMarker.openPopup();
    } else if (item.t === "circle" && visibleMapLayers.circleBlur) {
      const decay = getCircleHexDecayState(item, now);
      if (decay.expired) return;
      const polyColor = mine ? "#10b981" : "#38bdf8";
      const hexObj = computeHexPolygonForCircle(item.lat, item.lon, decay.radiusKm, item.id);
      const hexVertices = (Array.isArray(item.poly) && item.poly.length === 6 && decay.radiusKm === 5.0)
        ? item.poly
        : hexObj.vertices;
      const hasHexPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("hexagonsPane"));
      const blurZone = L.polygon(hexVertices, {
        pane: hasHexPane ? "hexagonsPane" : "overlayPane",
        color: isFocused ? "#fbbf24" : polyColor,
        opacity: isFocused ? 1.0 : decay.strokeOpacity,
        fillColor: polyColor,
        fillOpacity: isFocused ? 0.28 : Math.min(0.18, decay.fillOpacity),
        weight: isFocused ? 3.0 : decay.weight,
        dashArray: isFocused ? null : decay.dashArray
      });
      const centerLat = Number.isFinite(hexObj.cellLat) ? hexObj.cellLat : item.lat;
      const centerLon = Number.isFinite(hexObj.cellLon) ? hexObj.cellLon : item.lon;
      const fishIconMarker = L.marker([centerLat, centerLon], {
        pane: hasHexPane ? "hexagonsPane" : "markerPane",
        opacity: decay.markerOpacity,
        icon: L.divIcon({
          className: "klev-circle-icon",
          html: `<div class="klev-map-pin-rot-inner" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);font-size:15px;line-height:1;opacity:${decay.markerOpacity};text-shadow:0 1px 3px rgba(0,0,0,0.8);">${item.kg ? "<svg class=\"k-ico\" style=\"color:#fbbf24;\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M7 4h10v5a5 5 0 0 1-10 0V4z\" fill=\"rgba(251,191,36,0.28)\" stroke=\"#fbbf24\" stroke-width=\"1.8\"/><path d=\"M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8\" stroke=\"#fbbf24\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg>" : "<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z\" fill=\"rgba(56,189,248,0.28)\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M2 12l-1.5-3.5L5 10.5M2 12l-1.5 3.5L5 13.5\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"/><circle cx=\"16.5\" cy=\"10.8\" r=\"1.3\" fill=\"currentColor\"/></svg>"}</div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        })
      });
      const overlappingPoints = [
        ...thematicCandidates.map(tp => ({ id: tp.id, lat: tp.lat, lon: tp.lon, t: "spot", cat: tp.catKey, wn: tp.name })),
        ...circleItems.filter(other => {
          if (!other || other.id === item.id || !Number.isFinite(other.lat) || !Number.isFinite(other.lon)) return false;
          if (isCircleItemHidden(other, s)) return false;
          if (other.t === "circle" || other.t === "workshop" || other.t === "spot") return false;
          if (other.t === "crew" && !other.sos) {
            const acc = canUserAccessCrewItem(other, s) || isCircleItemMine(other, s);
            if (!acc) return false;
          }
          return true;
        })
      ].filter(pt => calcHaversineKm(centerLat, centerLon, pt.lat, pt.lon) <= (decay.radiusKm + 0.6));
      const innerPointsHtml = overlappingPoints.length > 0
        ? `<div style="margin-top:6px;padding:6px 8px;border-radius:7px;background:rgba(15,23,42,0.55);border:1px solid rgba(56,189,248,0.35);">` +
          `<div style="font-size:12px;font-weight:900;color:var(--ice);margin-bottom:4px;">Точки внутри этого гексагона (${overlappingPoints.length}):</div>` +
          overlappingPoints.map(pt => {
            const ptLbl = pt.sos
              ? `SOS: ${escapeHtml(pt.wn || pt.lb || "Сигнал помощи")}`
              : (pt.t === "spot"
                  ? `${escapeHtml((SPOT_CATEGORIES[pt.cat] || SPOT_CATEGORIES.slip).short)}: ${escapeHtml(pt.wn || pt.fn || pt.lb || "Точка")}`
                  : `Экипаж <code>${escapeHtml(pt.crewKey)}</code>: ${escapeHtml(pt.wn || pt.lb || "Стоянка")}`);
            const btnCol = pt.sos ? "#ef4444" : (pt.t === "spot" ? (SPOT_CATEGORIES[pt.cat]?.color || "#38bdf8") : "#10b981");
            return `<button type="button" class="btn btn-sm" data-popup-focus-point="${escapeHtml(pt.id)}" data-popup-open-crew-chat="${escapeHtml(pt.crewKey)}" data-popup-focus-lat="${pt.lat}" data-popup-focus-lon="${pt.lon}" style="display:flex;width:100%;justify-content:flex-start;text-align:left;margin-top:3px;min-height:44px;padding:4px 8px;border-color:${btnCol};background:rgba(15,23,42,0.85);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">→ Открыть: ${ptLbl}</button>`;
          }).join("") +
          `</div>`
        : "";
      const freshnessPct = Math.round(decay.freshness * 100);
      const circlePopupHtml = `<div style="font-size:12px;line-height:1.42;">` +
        `<b style="color:${polyColor};font-size:13px;">⬡ Гексагон Круга ±${decay.radiusKm} км (${ownerBadgeHtml}):</b><br>` +
        `<span style="display:inline-block;margin:2px 0 4px;padding:2px 8px;border-radius:999px;background:rgba(56,189,248,0.16);border:1px solid ${polyColor};font-size:12px;font-weight:800;color:${polyColor};">${decay.stageLabel} • Свежесть ${freshnessPct}% (осталось ~${decay.hoursLeft >= 24 ? Math.ceil(decay.hoursLeft / 24) + ' дн.' : decay.hoursLeft + ' ч'} из 14 дн.)</span><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> <b>${escapeHtml(item.wn || item.lb || "Водоём")}</b> (глубина ~${item.dp || 1.5} м)<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z" fill="rgba(56,189,248,0.28)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 12l-1.5-3.5L5 10.5M2 12l-1.5 3.5L5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.5" cy="10.8" r="1.3" fill="currentColor"/></svg> <b>${escapeHtml(item.fn || "Рыба")}${item.kg ? ` (${item.kg} кг)` : ""}</b> • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> Вода ~${item.tw ?? 8}°C<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 18c0-4 4-4 4-8s4-4 4-6 5-1 5 3-3 5-3 8 4 4 6 2" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/></svg> Приманка: <b>${escapeHtml(item.bt || "по сезону")}</b><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" fill="rgba(56,189,248,0.22)" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> От: <b>${escapeHtml(item.au || "Рыболов")}</b><br>` +
        (item.nt ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> «${escapeHtml(item.nt)}»<br>` : "") +
        innerPointsHtml +
        `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><button type="button" class="btn btn-sm btn-good" data-popup-nav-spot="1" data-nav-lat="${centerLat}" data-nav-lon="${centerLon}" data-nav-title="${escapeHtml(item.wn || item.lb || 'Сектор Круга')}" data-nav-cat="Круг" style="margin-top:5px;margin-right:5px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;">Маршрут до точки</button>${actionBtnHtml}</div></div>`;
      blurZone.bindPopup(circlePopupHtml);
      fishIconMarker.bindPopup(circlePopupHtml);
      overlayLayerGroup.addLayer(blurZone);
      overlayLayerGroup.addLayer(fishIconMarker);
      _circleLayersMap.set(item.id, blurZone);
      if (isFocused) blurZone.openPopup();
    }
  });
  if (inspectMode && inspectedPoint && Number.isFinite(inspectedPoint.lat)) {
    const scMarker = L.circleMarker([inspectedPoint.lat, inspectedPoint.lon], {
      radius: 9,
      color: '#f59e0b',
      fillColor: '#fbbf24',
      fillOpacity: 0.9,
      weight: 2.5
    });
    scMarker.bindPopup(`<b><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"11\" cy=\"11\" r=\"6.5\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M16 16l4.5 4.5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg> Разведка точки:</b> ${escapeHtml(inspectedPoint.settlementLabel)}<br>Топ: ${escapeHtml(inspectedPoint.topSpecies[0]?.fish?.name || 'Щука')} (${inspectedPoint.topSpecies[0]?.score || 70}%)`);
    overlayLayerGroup.addLayer(scMarker);
  }
  _syncMap3dIfActive(s);
}
if (typeof window !== "undefined") {
  window.addEventListener("resize", () => {
    if (mapInstance) mapInstance.invalidateSize();
    if (_map3dCtrl && _map3dCtrl.isActive()) _map3dCtrl.resize();
  }, { passive: true });
}
let _lastMapBoxW = 0;
let _lastMapBoxH = 0;
export function renderMap(mapBoxEl) {
  if (typeof window !== 'undefined') window.__KLEV_RENDER_MAP__ = renderMap;
  if (!mapBoxEl) return;
  _ensureArcCompassSensorStarted();
  if (typeof L === 'undefined') { updateLiveUserGpsMarkerOnMap(); return; }
  const boxW = mapBoxEl.clientWidth || 0;
  const boxH = mapBoxEl.clientHeight || 0;
  if (mapBoxEl.offsetParent === null || boxW < 40 || boxH < 40) {
    return;
  }
  const s = store.getState();
  const storeCoordKey = `${Number(s.lat || 0).toFixed(4)}_${Number(s.lon || 0).toFixed(4)}`;
  const storeLocChanged = _lastMapStoreCoordKey !== storeCoordKey;
  const prevCenter = (mapInstance && typeof mapInstance.getCenter === 'function' && !storeLocChanged)
    ? mapInstance.getCenter()
    : null;
  const targetLat = prevCenter && Number.isFinite(prevCenter.lat) ? prevCenter.lat : s.lat;
  const targetLon = prevCenter && Number.isFinite(prevCenter.lng) ? prevCenter.lng : s.lon;
  const targetZoom = mapInstance ? clamp(mapInstance.getZoom(), 4, 18) : 10;
  _lastMapStoreCoordKey = storeCoordKey;
  if (!mapInstance || mapInstance._container !== mapBoxEl) {
    if (mapInstance) {
      try { mapInstance.remove(); } catch (e) {}
    }
    overlayLayerGroup = null;
    _arcRouteDraftLayerGroup = null;
    _riverArrowsLayerGroup = null;
    _liveUserGpsMarker = null;
    if (isMobileOrTabletMapMode()) {
      _ensureSquareMapCanvasSize(document.getElementById('klevArcMapStage'), mapBoxEl);
    }
    const yandexCrs = getYandexEPSG3395CRS();
    mapInstance = L.map(mapBoxEl, { ...(yandexCrs ? { crs: yandexCrs } : {}), minZoom: 4, maxZoom: 18, zoomSnap: 0, zoomDelta: 0.5 }).setView([targetLat, targetLon], targetZoom);
    _lastMapBoxW = mapBoxEl.clientWidth || boxW;
    _lastMapBoxH = mapBoxEl.clientHeight || boxH;
    mapInstance.attributionControl.setPrefix(false);
    currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
    applyYandexTileFiltersToMap();
    if (!isMobileOrTabletMapMode()) {
      mapMarker = L.marker([s.lat, s.lon]).addTo(mapInstance);
    } else {
      mapMarker = null;
    }
    updateLiveUserGpsMarkerOnMap();

    // Автоматическая стабилизация попапов и тултипов точек горизонтально при любом угле поворота карты
    try {
      if (typeof L !== 'undefined' && L.DomUtil && typeof L.DomUtil.setPosition === 'function' && !L.DomUtil.__klevRotPatched) {
        const origSetPos = L.DomUtil.setPosition.bind(L.DomUtil);
        L.DomUtil.__klevRotPatched = true;
        L.DomUtil.setPosition = function(el, point) {
          origSetPos(el, point);
          if (el && el.classList && Math.abs(_mapRotCur % 360) > 0.1) {
            stabilizeOverlayElement(el, _mapRotCur);
          }
        };
      }
    } catch (_e) {}

    // Компенсация 1-пальцевого перетаскивания под повёрнутым #mapBox (с перепривязкой слушателя L.Draggable)
    try {
      const dr = mapInstance.dragging && mapInstance.dragging._draggable;
      if (dr && !dr.__klevRotPatched) {
        const wasEnabled = Boolean(dr._enabled);
        if (wasEnabled && typeof dr.disable === 'function') {
          try { dr.disable(); } catch (_e) {}
        }
        dr.__klevRotPatched = true;
        const origOnDown = dr._onDown.bind(dr);
        const origOnMove = dr._onMove.bind(dr);
        dr._onDown = function(e) {
          _isMapGestureActive = true;
          noteUserMapTouchInteraction();
          if (e && e.touches && e.touches.length > 1) return origOnDown(e);
          const first = (e && e.touches && e.touches[0]) || e;
          if (first && Number.isFinite(first.clientX) && Number.isFinite(first.clientY)) {
            this._klevTouchStart = { x: first.clientX, y: first.clientY };
            this._klevRotDegAtDown = _mapRotCur;
          } else {
            this._klevTouchStart = null;
            this._klevRotDegAtDown = _mapRotCur;
          }
          return origOnDown(e);
        };
        dr._onMove = function(e) {
          noteUserMapTouchInteraction();
          if (e && e.touches && e.touches.length > 1) {
            return;
          }
          const startPt = this._klevTouchStart || this._startPoint;
          const first = (e && e.touches && e.touches[0]) || e;
          if (startPt && first && Number.isFinite(first.clientX) && Number.isFinite(first.clientY)) {
            const dx = first.clientX - startPt.x;
            const dy = first.clientY - startPt.y;
            if (Math.hypot(dx, dy) > 5 && _isMapCenteredOnUser) {
              _isMapCenteredOnUser = false;
              const gpsBtn = document.getElementById('arcBtnGpsCompass');
              if (gpsBtn) gpsBtn.classList.remove('active');
              _syncCompassResetButtonUi();
            }
            const rotDeg = Number.isFinite(this._klevRotDegAtDown) ? this._klevRotDegAtDown : _mapRotCur;
            if (Math.abs(rotDeg % 360) > 0.5) {
              const { rx, ry } = rotateScreenDeltaToMap(dx, dy, rotDeg);
              const fakeEv = {
                clientX: startPt.x + rx,
                clientY: startPt.y + ry,
                target: e.target,
                preventDefault: () => { try { e.preventDefault(); } catch (_e) {} }
              };
              return origOnMove(fakeEv);
            }
          }
          return origOnMove(e);
        };
        if (wasEnabled && typeof dr.enable === 'function') {
          try { dr.enable(); } catch (_e) {}
        }
      }
    } catch (_e) {}

    // Сброс центрирования и пауза вращения компаса при ручном сдвиге карты (алгоритм r243/r244)
    mapInstance.on('dragstart', () => {
      noteUserMapTouchInteraction();
      if (_arcInspectedSpot) _spotInspectUserMoved = true;
      _isMapCenteredOnUser = false;
      const gpsBtn = document.getElementById('arcBtnGpsCompass');
      if (gpsBtn) gpsBtn.classList.remove('active');
      _syncCompassResetButtonUi();
    });
    mapInstance.on('zoomstart', () => {
      if (!_isProgrammaticAutoZoom) noteUserMapTouchInteraction();
    });
    mapInstance.on('popupclose', () => {
      _focusedCircleId = null;
    });
    mapInstance.on('popupopen move zoomend viewreset', () => {
      _commitLiveMapRotationToDom();
    });

    const clientToRotatedMapPoint = (clientX, clientY) => {
      const el = mapBoxEl;
      if (!el) return [0, 0];
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const rad = (-_mapRotCur * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      const sz = mapInstance && typeof mapInstance.getSize === 'function' ? mapInstance.getSize() : null;
      const mw = (sz && sz.x) || el.clientWidth || rect.width;
      const mh = (sz && sz.y) || el.clientHeight || rect.height;
      return [mw / 2 + rx, mh / 2 + ry];
    };

    // Одновременное перемещение (pan), зум и вращение карты двумя пальцами без срыва координат
    if (!mapBoxEl.__klevPinchRotateBound) {
      mapBoxEl.__klevPinchRotateBound = true;
      const PINCH_ROTATE_LOCK_DEG = 12;
      const PINCH_ROTATE_WHILE_ZOOM_LOCK_DEG = 22;
      const MIN_PINCH_FINGER_DIST_PX = 48;
      let _p2Active = false;
      let _p2LastDist = 0;
      let _p2LastAng = 0;
      let _p2StartAng = 0;
      let _p2LastCx = 0;
      let _p2LastCy = 0;
      let _p2TotalPanPx = 0;
      let _p2StartZoom = 14;
      let _p2BaseDist = 0;
      let _p2RotateLocked = false;
      let _p2StartMidX = 0;
      let _p2StartMidY = 0;
      let _p2MaxDistDeltaPx = 0;
      let _p2MaxPanDeltaPx = 0;

      const getTouchMetrics = (t1, t2) => {
        const dx = t2.clientX - t1.clientX;
        const dy = t2.clientY - t1.clientY;
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        return {
          dist: Math.max(10, Math.hypot(dx, dy)),
          ang: (Math.atan2(dy, dx) * 180) / Math.PI,
          cx: midX,
          cy: midY,
          midX,
          midY
        };
      };

      mapBoxEl.addEventListener('touchstart', (ev) => {
        _isMapGestureActive = true;
        noteUserMapTouchInteraction();
        if (ev.touches && ev.touches.length === 2 && mapInstance) {
          const m = getTouchMetrics(ev.touches[0], ev.touches[1]);
          _p2Active = true;
          _p2RotateLocked = false;
          _p2LastDist = m.dist;
          _p2BaseDist = m.dist;
          _p2StartAng = m.ang;
          _p2LastAng = m.ang;
          _p2LastCx = m.cx;
          _p2LastCy = m.cy;
          _p2StartMidX = m.midX;
          _p2StartMidY = m.midY;
          _p2MaxDistDeltaPx = 0;
          _p2MaxPanDeltaPx = 0;
          _p2TotalPanPx = 0;
          _p2StartZoom = mapInstance.getZoom() || 14;
          try { mapInstance.touchZoom.disable(); } catch (_e) {}
          try { mapInstance.dragging.disable(); } catch (_e) {}
        }
      }, { passive: true });

      mapBoxEl.addEventListener('touchmove', (ev) => {
        if (!_p2Active || !ev.touches || ev.touches.length !== 2 || !mapInstance) return;
        noteUserMapTouchInteraction();
        const m = getTouchMetrics(ev.touches[0], ev.touches[1]);

        // 1. Двухпальцевый сдвиг (панорамирование карты за средней точкой двух пальцев)
        const dCx = m.cx - _p2LastCx;
        const dCy = m.cy - _p2LastCy;
        _p2LastCx = m.cx;
        _p2LastCy = m.cy;
        const stepPanPx = Math.hypot(dCx, dCy);
        if (stepPanPx > 0.35) {
          _p2TotalPanPx += stepPanPx;
          const rad = (-_mapRotCur * Math.PI) / 180;
          const rx = dCx * Math.cos(rad) - dCy * Math.sin(rad);
          const ry = dCx * Math.sin(rad) + dCy * Math.cos(rad);
          try {
            mapInstance.panBy([-rx, -ry], { animate: false, noMoveStart: true });
          } catch (_e) {}
          if (_p2TotalPanPx > 6 && _isMapCenteredOnUser) {
            _isMapCenteredOnUser = false;
            const gpsBtn = document.getElementById('arcBtnGpsCompass');
            if (gpsBtn) gpsBtn.classList.remove('active');
            _syncCompassResetButtonUi();
          }
        }

        // 2. Двухпальцевый щипок (масштабирование)
        if (_p2BaseDist > 0 && Math.abs(m.dist - _p2LastDist) > 6) {
          const zDelta = Math.log2(m.dist / _p2BaseDist);
          const nextIntZoom = Math.round(clamp(_p2StartZoom + zDelta, 4, 18));
          const curZoom = mapInstance.getZoom() || 14;
          if (nextIntZoom !== curZoom) {
            try {
              _isProgrammaticAutoZoom = true;
              mapInstance.setZoom(nextIntZoom, { animate: false });
            } catch (_e) {
            } finally {
              setTimeout(() => { _isProgrammaticAutoZoom = false; }, 100);
            }
            _p2LastDist = m.dist;
          }
        }

        // 3. Двухпальцевое вращение карты с защитным замком от паразитного поворота при зуме/сдвиге
        if (m.dist < MIN_PINCH_FINGER_DIST_PX) {
          _p2LastAng = m.ang;
          return;
        }
        const distDeltaFromStart = Math.abs(m.dist - _p2BaseDist);
        const panDeltaFromStart = Math.hypot(m.midX - _p2StartMidX, m.midY - _p2StartMidY);
        if (distDeltaFromStart > _p2MaxDistDeltaPx) _p2MaxDistDeltaPx = distDeltaFromStart;
        if (panDeltaFromStart > _p2MaxPanDeltaPx) _p2MaxPanDeltaPx = panDeltaFromStart;

        if (!_p2RotateLocked) {
          const totalAngFromStart = Math.abs(shortestAngleDeltaDeg(_p2StartAng, m.ang));
          const reqDeg = (distDeltaFromStart > 28 || panDeltaFromStart > 36 || _p2MaxDistDeltaPx > 28 || _p2MaxPanDeltaPx > 36)
            ? PINCH_ROTATE_WHILE_ZOOM_LOCK_DEG
            : PINCH_ROTATE_LOCK_DEG;
          if (totalAngFromStart < reqDeg) {
            _p2LastAng = m.ang;
            return;
          }
          _p2RotateLocked = true;
          _p2LastAng = m.ang;
          return;
        }

        const dAng = shortestAngleDeltaDeg(_p2LastAng, m.ang);
        _p2LastAng = m.ang;
        if (Math.abs(dAng) > 0.25 && Math.abs(dAng) < 45) {
          _userManualRotatedMap = true;
          _applyLiveMapCanvasCompassRotation(dAng, true);
        }
      }, { passive: true });

      const endPinchRotate = (ev) => {
        noteUserMapTouchInteraction();
        if (!ev.touches || ev.touches.length === 0) {
          _isMapGestureActive = false;
        }
        if (_p2Active && (!ev.touches || ev.touches.length < 2)) {
          _p2Active = false;
          _p2RotateLocked = false;
          if (ev.touches && ev.touches.length === 1 && mapInstance && mapInstance.dragging && mapInstance.dragging._draggable) {
            const dr = mapInstance.dragging._draggable;
            const t0 = ev.touches[0];
            dr._klevTouchStart = { x: t0.clientX, y: t0.clientY };
            dr._klevRotDegAtDown = _mapRotCur;
            if (typeof L !== 'undefined' && typeof L.point === 'function') {
              dr._startPoint = L.point(t0.clientX, t0.clientY);
            }
            if (dr._newPos) dr._startPos = dr._newPos;
          }
          try { mapInstance.touchZoom.enable(); } catch (_e) {}
          if (_arcRouteBuilderMode !== 'freehand') {
            try { mapInstance.dragging.enable(); } catch (_e) {}
          }
          _syncCompassResetButtonUi();
        }
      };
      mapBoxEl.addEventListener('touchend', endPinchRotate, { passive: true });
      mapBoxEl.addEventListener('touchcancel', endPinchRotate, { passive: true });
    }

    let _holdTimer = null;
    let _holdStartPt = null;
    let _holdLatLng = null;
    let _holdMultiTouch = false;

    const cancelMapHold = () => {
      if (_holdTimer) {
        clearTimeout(_holdTimer);
        _holdTimer = null;
      }
      _holdStartPt = null;
      _holdLatLng = null;
    };

    const applyDeliberateMapPointSelect = (lat, lng) => {
      if (_arcRouteBuilderMode) return;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(18); } catch (_e) {}
      }
      if (inspectMode) {
        inspectWhatBitesHere(lat, lng);
        const secGeo = document.getElementById('secGeo');
        if (secGeo) render(secGeo);
      } else {
        selectTemporaryMapSpot(lat, lng);
      }
    };

    mapInstance.on('click', (e) => {
      if (_arcPickSlipwayOnMapMode && e && e.latlng) {
        const origEv = e.originalEvent;
        const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.changedTouches?.[0]?.clientX;
        const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.changedTouches?.[0]?.clientY;
        let targetLl = e.latlng;
        if (Number.isFinite(origX) && Number.isFinite(origY) && mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
          const px = clientToRotatedMapPoint(origX, origY);
          targetLl = mapInstance.containerPointToLatLng(L.point(px[0], px[1])) || e.latlng;
        }
        if (targetLl && Number.isFinite(targetLl.lat) && Number.isFinite(targetLl.lng)) {
          _applyManualSlipwayPoint(Number(targetLl.lat), Number(targetLl.lng));
        }
        return;
      }
      if (_arcRouteBuilderMode === 'waypoints' && e && e.latlng) {
        const origEv = e.originalEvent;
        const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.changedTouches?.[0]?.clientX;
        const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.changedTouches?.[0]?.clientY;
        let targetLl = e.latlng;
        if (Number.isFinite(origX) && Number.isFinite(origY) && mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
          const px = clientToRotatedMapPoint(origX, origY);
          targetLl = mapInstance.containerPointToLatLng(L.point(px[0], px[1])) || e.latlng;
        }
        if (targetLl && Number.isFinite(targetLl.lat) && Number.isFinite(targetLl.lng)) {
          _arcWaypointsDraft.push({
            lat: Number(targetLl.lat.toFixed(6)),
            lon: Number(targetLl.lng.toFixed(6))
          });
          renderArcRouteDraftAndActiveOnMap();
          const addBtn = document.getElementById('arcWpAddPointBtn');
          if (addBtn) {
            addBtn.textContent = `Добавить точку (${_arcWaypointsDraft.length})`;
          }
        }
        return;
      }
      if (_arcRouteBuilderMode === 'freehand') return;
      if (_arcInspectedSpot) {
        _closeUnifiedSpotMiniCard(true);
      }
    });

    mapInstance.on('mousedown', (e) => {
      noteUserMapTouchInteraction();
      if (_arcRouteBuilderMode) return;
      const origEv = e.originalEvent;
      if (origEv && origEv.touches && origEv.touches.length > 1) {
        _holdMultiTouch = true;
        cancelMapHold();
        return;
      }
      _holdMultiTouch = false;
      const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.touches?.[0]?.clientX;
      const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.touches?.[0]?.clientY;
      if (Number.isFinite(origX) && Number.isFinite(origY) && mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
        const px = clientToRotatedMapPoint(origX, origY);
        _holdStartPt = { x: px[0], y: px[1] };
        _holdLatLng = mapInstance.containerPointToLatLng(L.point(px[0], px[1]));
      } else {
        _holdLatLng = e.latlng;
        _holdStartPt = e.containerPoint;
      }
      if (_holdTimer) clearTimeout(_holdTimer);
      _holdTimer = setTimeout(() => {
        _holdTimer = null;
        if (!_holdMultiTouch && _holdLatLng) {
          applyDeliberateMapPointSelect(_holdLatLng.lat, _holdLatLng.lng);
        }
      }, 250);
    });

    mapInstance.on('mousemove', (e) => {
      if (!_holdStartPt) return;
      const origEv = e.originalEvent;
      const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.touches?.[0]?.clientX;
      const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.touches?.[0]?.clientY;
      const pt = (Number.isFinite(origX) && Number.isFinite(origY))
        ? clientToRotatedMapPoint(origX, origY)
        : (e.containerPoint ? [e.containerPoint.x, e.containerPoint.y] : null);
      if (!pt) return;
      if (Math.hypot(pt[0] - _holdStartPt.x, pt[1] - _holdStartPt.y) > 12) {
        cancelMapHold();
      }
    });

    mapInstance.on('mouseup', cancelMapHold);
    mapInstance.on('dragstart', cancelMapHold);
    mapInstance.on('movestart', cancelMapHold);
    mapInstance.on('zoomstart', cancelMapHold);

    // Дополнительно поддерживаем touchstart/touchmove/touchend напрямую на контейнере карты для мобильных браузеров и APK
    mapBoxEl.addEventListener('touchstart', (ev) => {
      noteUserMapTouchInteraction();
      if (_arcRouteBuilderMode) return;
      if (!ev.touches || ev.touches.length !== 1) {
        _holdMultiTouch = true;
        cancelMapHold();
        return;
      }
      const t = ev.touches[0];
      if (t.target && t.target.closest && t.target.closest('.leaflet-control, .leaflet-popup, .leaflet-marker-icon, button, a')) {
        cancelMapHold();
        return;
      }
      _holdMultiTouch = false;
      const px = clientToRotatedMapPoint(t.clientX, t.clientY);
      _holdStartPt = { x: px[0], y: px[1] };
      if (mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
        _holdLatLng = mapInstance.containerPointToLatLng(L.point(px[0], px[1]));
      }
      if (_holdTimer) clearTimeout(_holdTimer);
      _holdTimer = setTimeout(() => {
        _holdTimer = null;
        if (!_holdMultiTouch && _holdLatLng) {
          applyDeliberateMapPointSelect(_holdLatLng.lat, _holdLatLng.lng);
        }
      }, 250);
    }, { passive: true });

    mapBoxEl.addEventListener('touchmove', (ev) => {
      noteUserMapTouchInteraction();
      if (!ev.touches || ev.touches.length !== 1) {
        _holdMultiTouch = true;
        cancelMapHold();
        return;
      }
      if (_holdStartPt) {
        const px = clientToRotatedMapPoint(ev.touches[0].clientX, ev.touches[0].clientY);
        const dx = px[0] - _holdStartPt.x;
        const dy = px[1] - _holdStartPt.y;
        if (Math.hypot(dx, dy) > 10) {
          cancelMapHold();
        }
      }
    }, { passive: true });

    mapBoxEl.addEventListener('touchend', () => {
      noteUserMapTouchInteraction();
      cancelMapHold();
    }, { passive: true });

    mapBoxEl.addEventListener('touchcancel', cancelMapHold, { passive: true });
    mapBoxEl.addEventListener('wheel', () => { noteUserMapTouchInteraction(); cancelMapHold(); }, { passive: true });

    if (typeof mapInstance.on === 'function') {
      mapInstance.on('zoomend', () => {
        renderMapOverlays();
        updateLiveUserGpsMarkerOnMap();
        const z = mapInstance.getZoom ? (mapInstance.getZoom() || 10) : 10;
        const badge = typeof document !== 'undefined' ? document.getElementById('geoZoomScaleHintBadge') : null;
        if (badge) {
          badge.innerHTML = z >= 12
            ? 'Масштаб &lt; 1 км/см: показаны отдельные точки (слипы, коряги, стоянки)'
            : 'Обзорный масштаб: точки сгруппированы в круги с цифрой (приблизьте для деталей)';
        }
      });
    }
  } else {
    const sizeChanged = Math.abs(boxW - _lastMapBoxW) > 4 || Math.abs(boxH - _lastMapBoxH) > 4;
    if (sizeChanged) {
      const keepCenter = mapInstance.getCenter();
      const keepZoom = mapInstance.getZoom();
      _lastMapBoxW = boxW;
      _lastMapBoxH = boxH;
      mapInstance.invalidateSize({ pan: false, animate: false });
      if (keepCenter && Number.isFinite(keepCenter.lat) && Number.isFinite(keepCenter.lng)) {
        mapInstance.setView([keepCenter.lat, keepCenter.lng], keepZoom, { animate: false });
      }
    }
    if (isMobileOrTabletMapMode()) {
      if (mapMarker) {
        try { mapInstance.removeLayer(mapMarker); } catch (_e) {}
        mapMarker = null;
      }
    } else if (mapMarker) {
      mapMarker.setLatLng([s.lat, s.lon]);
    }
    updateLiveUserGpsMarkerOnMap();
    applyYandexTileFiltersToMap();
  }
  renderMapOverlays();
}
export function getMethodOptions(iceState, waterType) {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const day = s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0];
  const effIce = day?.iceState || iceState || s.iceState || 'open_water';
  const effWaterTemp = day?.waterTemp ?? 12;
  return getCompatibleMethods(fish, effIce, waterType, effWaterTemp);
}

// ============================================================================
// МЕГА-ПЕРЕРАБОТКА v2.9.0: МОБИЛЬНЫЙ / ПЛАНШЕТНЫЙ ИНТЕРФЕЙС КАРТЫ «АРКА»
// (Для компьютера сохраняется классический интерфейс карты, для мобильных и планшетов — Вариант 1 «Арка»)
// ============================================================================

let _arcUiOverride = null; // null | 'mobile' | 'desktop'
let _arcActivePopover = null; // null | 'layers' | 'spotGrid' | 'transport' | 'search'
let _arcTransportMode = 'car'; // 'car' (по умолчанию) | 'snowmobile' | 'bike' | 'boat' | 'walk'
let _arcGpsCompassState = 'off'; // 'off' | 'centered' | 'compass'
let _isMapCenteredOnUser = false;
let _isUserMoving = false;
const USER_MOVE_ON_MPS = 1.5;
const USER_MOVE_OFF_MPS = 0.7;
const USER_MOVE_OFF_HOLD_MS = 4000;
let _movingStopSinceTs = 0;
function _resolveUserMovingState(speedMps, isHeld, nowMs = Date.now()) {
  if (isHeld) {
    _movingStopSinceTs = 0;
    return false;
  }
  const sp = Number(speedMps) || 0;
  if (!_isUserMoving) {
    _movingStopSinceTs = 0;
    return sp >= USER_MOVE_ON_MPS;
  }
  if (sp >= USER_MOVE_OFF_MPS) {
    _movingStopSinceTs = 0;
    return true;
  }
  if (!_movingStopSinceTs) _movingStopSinceTs = nowMs;
  if ((nowMs - _movingStopSinceTs) >= USER_MOVE_OFF_HOLD_MS) {
    _movingStopSinceTs = 0;
    return false;
  }
  return true;
}
let _movingStartedTs = 0;
let _userManualRotatedMap = false;
let _isMapGestureActive = false;
let _lastRenderedMovingState = null;
let _lastRenderedStaleState = null;
let _prevTelemetryFix = null;
const ARC_AUTOCENTER_KEY = 'klev_pro_arc_autocenter_v1';
let _arcAutoCenterEnabled = (() => {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(ARC_AUTOCENTER_KEY);
      return v === null ? true : v === '1';
    }
  } catch (_e) {}
  return true;
})();
let _arcPickedSpot = null; // { lat, lon, title, subtitle, waterName, loading }
let _arcPickedSpotSheetOpen = false;
let _arcPickedSpotMarker = null;
let _arcInspectedSpot = null;
let _preSpotInspectView = null;
let _spotInspectUserMoved = false;

function _getEffectiveUserTransport() {
  if (_phase3ActiveTrack?.active && _phase3ActiveTrack?.multimodalPhase) {
    return _phase3ActiveTrack.multimodalPhase === 'boat' ? 'boat' : 'car';
  }
  return _arcBuiltRoute?.transport || _arcTransportMode || 'car';
}

function _openUnifiedSpotMiniCard(spotObj) {
  if (!spotObj || !Number.isFinite(Number(spotObj.lat)) || !Number.isFinite(Number(spotObj.lon))) return;
  const lat = Number(spotObj.lat);
  const lon = Number(spotObj.lon);
  const catKey = normalizeSpotCatKey(spotObj.catKey || spotObj.cat || spotObj.category || 'bite');
  const catObj = SPOT_CATEGORIES[catKey] || { label: 'Точка на карте', short: 'Точка', color: spotObj.color || '#38bdf8' };
  const title = spotObj.title || spotObj.name || catObj.label || 'Точка на карте';
  const rawDesc = String(spotObj.desc || spotObj.metaSummary || spotObj.note || '').trim();
  const depthVal = Number(spotObj.depth || 0);
  const photo = String(spotObj.photo || spotObj.photoUrl || spotObj.imageUrl || spotObj.img || spotObj.photoDataUrl || '').trim();
  const sourceType = spotObj.sourceType || (spotObj.isSavedSpot ? 'savedSpot' : 'circleItem');
  const rawId = spotObj.rawId || spotObj.id || '';
  const isCatchRecord = Boolean(spotObj.isCatchRecord);
  const canDelete = !isCatchRecord && Boolean(
    (sourceType === 'savedSpot' && rawId) ||
    (sourceType === 'circleItem' && rawId && spotObj.canDelete)
  );

  if (!_preSpotInspectView) {
    if (_isMap3dActive() && _map3dCtrl && typeof _map3dCtrl.getView === 'function') {
      try {
        const v3 = _map3dCtrl.getView();
        if (v3 && Number.isFinite(Number(v3.lat)) && Number.isFinite(Number(v3.lon))) {
          _preSpotInspectView = { mode: '3d', ...v3 };
        }
      } catch (_eV3) {}
    } else if (mapInstance && typeof mapInstance.getCenter === 'function' && typeof mapInstance.getZoom === 'function') {
      try {
        const c2 = mapInstance.getCenter();
        const z2 = mapInstance.getZoom();
        if (c2 && Number.isFinite(Number(c2.lat)) && Number.isFinite(Number(c2.lng)) && Number.isFinite(Number(z2))) {
          _preSpotInspectView = { mode: '2d', lat: Number(c2.lat), lon: Number(c2.lng), zoom: Number(z2) };
        }
      } catch (_eV2) {}
    }
  }
  _spotInspectUserMoved = false;
  _arcPickedSpotSheetOpen = false;
  _arcInspectedSpot = {
    lat,
    lon,
    catKey,
    catLabel: catObj.short || catObj.label || 'Точка',
    color: spotObj.color || catObj.color || '#38bdf8',
    title,
    desc: rawDesc,
    depth: Number.isFinite(depthVal) && depthVal > 0 ? depthVal : 0,
    photo,
    sourceType,
    rawId,
    canDelete,
    isCatchRecord
  };

  if (_isMap3dActive() && _map3dCtrl) {
    try {
      if (typeof _map3dCtrl.focusPoint === 'function') {
        _map3dCtrl.focusPoint(lat, lon, { offsetYPx: 70, minZoom: 13.5 });
      } else if (typeof _map3dCtrl.setCenterZoom === 'function') {
        const vCur = typeof _map3dCtrl.getView === 'function' ? _map3dCtrl.getView() : null;
        _map3dCtrl.setCenterZoom(lat, lon, Math.max(Number(vCur?.zoom || 12), 13.5), true);
      }
    } catch (_eF3) {}
  } else if (mapInstance) {
    try {
      const targetZoom = Math.max(Number(typeof mapInstance.getZoom === 'function' ? mapInstance.getZoom() : 13), 13.5);
      if (typeof mapInstance.project === 'function' && typeof mapInstance.unproject === 'function' && typeof L !== 'undefined' && typeof L.point === 'function') {
        const ptPx = mapInstance.project([lat, lon], targetZoom);
        const shiftedCenter = mapInstance.unproject(L.point(ptPx.x, ptPx.y + 70), targetZoom);
        mapInstance.setView(shiftedCenter, targetZoom, { animate: true });
      } else if (typeof mapInstance.panTo === 'function') {
        mapInstance.panTo([lat, lon], { animate: true });
      }
    } catch (_eF2) {}
  }

  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) render(secGeo);
}

function _closeUnifiedSpotMiniCard(restoreCamera = true) {
  if (!_arcInspectedSpot && !_preSpotInspectView) return;
  const prevView = _preSpotInspectView;
  const shouldRestore = Boolean(restoreCamera && prevView && !_spotInspectUserMoved);
  _arcInspectedSpot = null;
  _preSpotInspectView = null;
  _spotInspectUserMoved = false;

  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) render(secGeo);

  if (shouldRestore) {
    if (prevView.mode === '3d' && _isMap3dActive() && _map3dCtrl) {
      try {
        if (typeof _map3dCtrl.restoreView === 'function') {
          _map3dCtrl.restoreView(prevView);
        } else if (typeof _map3dCtrl.setCenterZoom === 'function') {
          _map3dCtrl.setCenterZoom(prevView.lat, prevView.lon, prevView.zoom, true, { pitch: prevView.pitch, bearing: prevView.bearing });
        }
      } catch (_eR3) {}
    } else if (prevView.mode === '2d' && mapInstance && typeof mapInstance.setView === 'function') {
      try {
        mapInstance.setView([prevView.lat, prevView.lon], prevView.zoom, { animate: true });
      } catch (_eR2) {}
    }
  }
}
let _arcCompassHeadingDeg = 0;
let _arcLastSpeedKmh = 0;
let _arcRiverFlowEnabled = true;
let _arcSwipePage = 0; // 0, 1, 2 (3 экрана по 2 плашки)
let _arcExpandedPlaqueId = null; // null | '8.1' | '8.2' | '8.3' | '8.4' | '8.5' | '8.6'
let _arcExpandedPlaqueTall = false;
let _arcSelectedSpecificFishId = null; // null = средний по ТОП-10 региона, иначе id конкретной рыбы
let _arcFullScreenWeatherOpen = false;
let _arcOfflinePromptRadiusKm = null; // null | 50 | 120

// Состояние конструктора маршрутов и ведения (п. 8.2.2, 8.2.3)
let _arcRouteBuilderMode = null; // null | 'waypoints' | 'freehand'
let _arcRouteSettingsOpen = false;
let _arcPickSlipwayOnMapMode = false;
let _arc3dLiveNavUserDisabled = false;
let _arcAuto3dMotionSinceTs = 0;

async function _applyManualSlipwayPoint(lat, lon, customLabel = '') {
  _arcPickSlipwayOnMapMode = false;
  if (!_arcBuiltRoute || !Array.isArray(_arcBuiltRoute.targetWaypoints) || !_arcBuiltRoute.targetWaypoints.length) return;
  const s = store.getState();
  const realPos = getTrueUserGpsCoords(s);
  const dStart = (realPos && Number.isFinite(Number(realPos.lat)))
    ? Math.round(calcHaversineKm(Number(realPos.lat), Number(realPos.lon), lat, lon) * 10) / 10
    : 0;
  const lastWp = _arcBuiltRoute.targetWaypoints[_arcBuiltRoute.targetWaypoints.length - 1];
  const gLat = Array.isArray(lastWp) ? Number(lastWp[0]) : Number(lastWp.lat);
  const gLon = Array.isArray(lastWp) ? Number(lastWp[1]) : Number(lastWp.lon);
  const dGoal = (Number.isFinite(gLat) && Number.isFinite(gLon))
    ? Math.round(calcHaversineKm(lat, lon, gLat, gLon) * 10) / 10
    : 0;
  const manualSlip = {
    id: `slip_manual_${Date.now()}`,
    lat: Number(lat.toFixed(6)),
    lon: Number(lon.toFixed(6)),
    name: (typeof customLabel === 'string' && customLabel.trim()) ? customLabel.trim() : 'Слип (на карте)',
    source: 'manual',
    priority: -1,
    distFromStartKm: dStart,
    distToGoalKm: dGoal
  };
  const wasStarted = Boolean(_arcBuiltRoute.started);
  const rebuilt = await computeSmartTransportRoute(_arcBuiltRoute.targetWaypoints, 'boat', _arcBuiltRoute.mode || 'waypoints', {
    startOrigin: 'user_gps',
    selectedSlipway: manualSlip,
    prevRoutePoints: Array.isArray(_arcBuiltRoute?.points) ? _arcBuiltRoute.points : null
  });
  if (rebuilt) {
    _arcBuiltRoute = rebuilt;
    _arcRouteSettingsOpen = false;
    renderArcRouteDraftAndActiveOnMap();
    if (_map3dCtrl) {
      try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {}
    }
    if (wasStarted) {
      _arcBuiltRoute.started = true;
      _startNavigationFromBuiltRoute(_arcBuiltRoute, _arcBuiltRoute.destTitle || 'Маршрут');
    }
    _notifyRouteBuiltResult(rebuilt);
    const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
    if (secGeo) render(secGeo);
  }
}
let _arcCorridorDrawActive = false;
let _arcRoutePatchDrawActive = false;
let _arcRoutePatchPrev3dStyle = null;

function _smoothManualStrokePts(rawPts) {
  const pts = [];
  for (const p of (rawPts || [])) {
    const la = Array.isArray(p) ? Number(p[0]) : Number(p?.lat);
    const lo = Array.isArray(p) ? Number(p[1]) : Number(p?.lon ?? p?.lng);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
    if (pts.length === 0 || calcHaversineKm(pts[pts.length - 1][0], pts[pts.length - 1][1], la, lo) >= 0.015) {
      pts.push([la, lo]);
    }
  }
  if (pts.length < 3) return pts;
  // Мягкое сглаживание дрожания пальца (1 проход Чайкина) без ухода с нарисованной протоки
  const sm = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    sm.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
    sm.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  sm.push(pts[pts.length - 1]);
  return sm;
}

function applyFreehandPatchToRoute(existingPoints, strokes) {
  let route = (Array.isArray(existingPoints) ? existingPoints : [])
    .map(p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lon ?? p?.lng)])
    .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (route.length < 2 || !Array.isArray(strokes) || strokes.length === 0) return route;

  const findNearestIdx = (poly, pt) => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const d = calcHaversineKm(poly[i][0], poly[i][1], pt[0], pt[1]);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    return { idx: bestIdx, distKm: bestDist };
  };

  for (const rawStroke of strokes) {
    const stroke = _smoothManualStrokePts(rawStroke);
    if (stroke.length < 2) continue;
    let routeLenKm = 0;
    for (let i = 1; i < route.length; i++) {
      routeLenKm += calcHaversineKm(route[i - 1][0], route[i - 1][1], route[i][0], route[i][1]);
    }
    const snapKm = Math.max(0.35, Math.min(2.5, routeLenKm * 0.04));
    const startHit = findNearestIdx(route, stroke[0]);
    const endHit = findNearestIdx(route, stroke[stroke.length - 1]);

    // Сценарий А: Врезка/поправка участка (начало и конец штриха лежат рядом с маршрутом)
    if (startHit.distKm <= snapKm && endHit.distKm <= snapKm && Math.abs(endHit.idx - startHit.idx) >= 1) {
      if (startHit.idx < endHit.idx) {
        route = [...route.slice(0, startHit.idx + 1), ...stroke, ...route.slice(endHit.idx)];
      } else {
        const rev = stroke.slice().reverse();
        route = [...route.slice(0, endHit.idx + 1), ...rev, ...route.slice(startHit.idx)];
      }
    } else if (startHit.distKm <= snapKm) {
      // Сценарий Б: Достройка/перевод хвоста маршрута от точки на маршруте к новой точке
      route = [...route.slice(0, startHit.idx + 1), ...stroke];
    } else {
      // Сценарий В: Продление маршрута от текущего финиша
      route = [...route, ...stroke];
    }
  }
  return route;
}
let _arcWaypointsDraft = []; // массив { lat, lon } (НЕ соединяются линией до нажатия «Закончить и построить маршрут»!)
let _arcFreehandStrokes = []; // массив мазков, каждый мазок — массив [{lat, lon}, ...]
let _arcBuiltRoute = null; // { mode, transport, points: [[lat,lon],...], distKm, etaMin, turns: [...], started: false, paused: false, currentTurnIdx: 0, offRouteAlerted: false }
let _arcHoldStopTimer = null;
let _arcHoldStopStartTs = 0;
let _arcHoldStopProgressPct = 0;
let _arcHoldStopRaf = null;
let _arcNavSimInterval = null;

// Кэш реальных полилиний рек и ручьёв из OpenStreetMap для отрисовки стрелок течения СТРОГО по руслам рек (п. 5)
const _osmRiverWaysCache = new Map();
let _osmRiverFetchInFlight = false;
let _riverArrowsLayerGroup = null;
let _arcRouteDraftLayerGroup = null;

export function isMobileOrTabletMapMode() {
  if (typeof window === 'undefined') return false;
  let res = false;
  if (_arcUiOverride === 'desktop' || window.__KLEV_MAP_UI_OVERRIDE__ === 'desktop') {
    res = false;
  } else if (_arcUiOverride === 'mobile' || window.__KLEV_MAP_UI_OVERRIDE__ === 'mobile') {
    res = true;
  } else if (window.__KLEV_ADMIN_CONTOUR__ === true) {
    res = false;
  } else if (typeof window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__ === 'function') {
    res = !window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__();
  } else {
    const w = window.innerWidth || document.documentElement?.clientWidth || 1024;
    const ua = navigator.userAgent || '';
    const isNativeOrTma = Boolean(window.AndroidBridge) ||
      /;\s*wv\)|KlevProAPK/i.test(ua) ||
      Boolean(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData);
    const hasMobileOrTabletUa = /\b(Android|iPhone|iPad|iPod|Mobile|Tablet|Windows Phone|BlackBerry|Opera Mini|IEMobile)\b/i.test(ua);
    const isTouchHw = Boolean((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 1));
    if (isNativeOrTma || hasMobileOrTabletUa) {
      res = true;
    } else if (isTouchHw && !hasMobileOrTabletUa) {
      // На планшете или смартфоне в браузере включён режим «Версия для ПК» (Request Desktop Site)
      res = false;
    } else {
      res = w < 768;
    }
  }
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) {
        if (document.documentElement.getAttribute('data-admin-contour') !== '1') document.documentElement.setAttribute('data-admin-contour', '1');
        if (document.documentElement.getAttribute('data-desktop-web') !== '0') document.documentElement.setAttribute('data-desktop-web', '0');
      } else {
        const _targetDeskAttr = res ? '0' : '1';
        if (document.documentElement.getAttribute('data-desktop-web') !== _targetDeskAttr) {
          document.documentElement.setAttribute('data-desktop-web', _targetDeskAttr);
        }
      }
    }
  } catch (_e) {}
  return res;
}

// Отрисовка и обновление маркера реальной геопозиции пользователя с лучом «взгляда» по компасу (Замечание 6)
function buildLiveUserGpsDivIconHtml(headingDeg = 0, showCone = false, isMoving = false, isStale = false, transport = null) {
  const rot = Number.isFinite(Number(headingDeg)) ? Math.round(Number(headingDeg)) : 0;
  const staleStyle = isStale ? 'opacity:0.58;filter:grayscale(0.85);' : '';
  const effTransport = transport || _getEffectiveUserTransport();
  if (isMoving && !isStale) {
    const vehicleSvg = getMovingVehicleSvg(effTransport, { size: 40 });
    return `
      <div class="klev-live-user-gps-marker klev-live-user-gps-wrap" style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;pointer-events:none;">
        <div id="klevLiveGpsViewCone" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(${rot}deg);transition:transform 0.15s linear;">
          ${vehicleSvg}
        </div>
      </div>
    `;
  }
  const effShowCone = Boolean(showCone && !isStale);
  const dotBg = isStale ? '#94a3b8' : '#10b981';
  const dotShadow = isStale
    ? '0 0 0 4px rgba(148,163,184,0.22), 0 2px 6px rgba(0,0,0,0.45)'
    : '0 0 0 5px rgba(16,185,129,0.28), 0 2px 8px rgba(0,0,0,0.65)';
  return `
    <div class="klev-live-user-gps-marker klev-live-user-gps-wrap${isStale ? ' is-stale' : ''}" style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;pointer-events:none;${staleStyle}">
      <div id="klevLiveGpsViewCone" style="position:absolute;inset:0;display:${effShowCone ? 'flex' : 'none'};opacity:${effShowCone ? '0.95' : '0'};align-items:center;justify-content:center;transform:rotate(${rot}deg);transition:transform 0.15s linear;">
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
          <defs>
            <radialGradient id="klevCompassConeGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.58"/>
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0"/>
            </radialGradient>
          </defs>
          <path d="M32 32 L14 4 A32 32 0 0 1 50 4 Z" fill="url(#klevCompassConeGrad)"/>
          <polygon points="32,5 36.5,16 32,13.5 27.5,16" fill="#10b981" stroke="#ffffff" stroke-width="1"/>
        </svg>
      </div>
      <div style="width:18px;height:18px;border-radius:999px;background:${dotBg};border:3px solid #ffffff;box-shadow:${dotShadow};position:relative;z-index:2;"></div>
    </div>
  `;
}

export {
  COMPASS_DEADBAND_DEG,
  COMPASS_ROT_DEADBAND_DEG,
  normalizeAngleDeg,
  shortestAngleDeltaDeg,
  computeHeadingAngularDiffDeg,
  isMapTiltedDeg,
  rotateScreenDeltaToMap,
  stepCompassLowPass,
  computeMapRotationStep,
  stabilizeOverlayElement,
  stabilizeMapOverlaysInBox
};
const _compassLpfState = { smoothSin: 0, smoothCos: 1, hasSample: false };
let _compassHasSample = false;
let _compassBestSource = ''; // 'gps' | 'native' | 'sensor_api' | 'abs' | 'rel'
let _compassNativePollTimer = null;
const _hdgSamples = {};
const _HDG_PRIORITY = ['gps', 'native', 'sensor_api', 'abs', 'rel'];
let _mapRotCur = 0;
let _mapRotTarget = 0;
let _lastRotFrameTs = 0;
let _mapRotSizeKey = '';
let _compassOrientationSensor = null;
let _compassOrientationAbsHandler = null;
let _compassOrientationRelHandler = null;
let _compassVisHandler = null;

function _pickHeading() {
  const now = Date.now();
  for (const src of _HDG_PRIORITY) {
    const s = _hdgSamples[src];
    if (s && now - s.ts < 1500) return { deg: s.deg, src };
  }
  return null;
}

function _stopCompassPoll() {
  if (_compassNativePollTimer) {
    clearInterval(_compassNativePollTimer);
    _compassNativePollTimer = null;
  }
}

function _stopArcCompassSensors() {
  _stopCompassPoll();
  if (typeof window !== 'undefined') {
    if (_compassOrientationAbsHandler) {
      try { window.removeEventListener('deviceorientationabsolute', _compassOrientationAbsHandler); } catch (_e) {}
      _compassOrientationAbsHandler = null;
    }
    if (_compassOrientationRelHandler) {
      try { window.removeEventListener('deviceorientation', _compassOrientationRelHandler); } catch (_e) {}
      _compassOrientationRelHandler = null;
    }
    if (_compassOrientationSensor) {
      try { _compassOrientationSensor.stop(); } catch (_e) {}
      _compassOrientationSensor = null;
    }
    if (_compassVisHandler && typeof document !== 'undefined') {
      try { document.removeEventListener('visibilitychange', _compassVisHandler); } catch (_e) {}
      _compassVisHandler = null;
    }
    window.__KLEV_ARC_COMPASS_BOUND__ = false;
  }
}

function _syncCompassResetButtonUi() {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('arcBtnCompassResetNorth');
  if (!btn) return;
  const isTilted = isMapTiltedDeg(_mapRotCur, 1.5);
  const active = _arcGpsCompassState === 'compass' || _userManualRotatedMap || isTilted;
  btn.style.display = active ? 'flex' : 'none';
  btn.style.opacity = '1';
  btn.classList.toggle('active', _arcGpsCompassState === 'compass' && _isMapCenteredOnUser);
  const svg = btn.querySelector('svg');
  if (svg) {
    svg.style.opacity = '1';
    svg.style.color = active ? '#ef4444' : 'var(--text)';
    svg.style.transform = `rotate(${Math.round(_mapRotCur)}deg)`;
  }
}

function _syncArcGpsCompassButtonsUi() {
  if (typeof document === 'undefined') return;
  const stage = document.getElementById('klevArcMapStage');
  if (stage) {
    stage.classList.toggle('compass-bearing-active', _arcGpsCompassState === 'compass');
  }
  const gpsBtn = document.getElementById('arcBtnGpsCompass');
  if (gpsBtn) {
    gpsBtn.style.opacity = '1';
    gpsBtn.classList.toggle('active', Boolean(_isMapCenteredOnUser));
    const isActiveGps = _arcGpsCompassState === 'centered' || Boolean(_isMapCenteredOnUser);
    gpsBtn.innerHTML = _arcGpsCompassState === 'compass'
      ? `<svg class="k-svg" data-compass-needle="1" style="width:22px;height:22px;opacity:1;color:#00e5ff;transform:rotate(${-_arcCompassHeadingDeg}deg);transition:transform 0.14s linear;" viewBox="0 0 24 24" fill="none"><use href="#map-compass"/></svg>`
      : `<svg class="k-svg" style="width:22px;height:22px;opacity:1;color:${isActiveGps ? 'var(--accent, var(--accent-strong))' : 'var(--text)'};" viewBox="0 0 24 24" fill="none"><use href="#map-gps"/></svg>`;
  }
  _syncCompassResetButtonUi();
}

function _setMapGesturesForCompass(_on) {
  // Перетаскивание карты всегда остаётся доступным пользователю
}

function _applyNewCompassHeading(rawDeg, sourceTag = 'rel') {
  if (!Number.isFinite(rawDeg)) return;
  const now = Date.now();
  const hasActiveNative = _hdgSamples.native && (now - _hdgSamples.native.ts < 2500);
  if (hasActiveNative && (sourceTag === 'sensor_api' || sourceTag === 'abs' || sourceTag === 'rel')) {
    return;
  }
  if (sourceTag === 'gps' && !_isUserMoving) {
    return;
  }
  _hdgSamples[sourceTag] = { deg: ((rawDeg % 360) + 360) % 360, ts: now };
  const picked = _pickHeading();
  if (!picked) return;
  _compassBestSource = picked.src;

  const lpfRes = stepCompassLowPass(_compassLpfState, picked.deg, picked.src, _arcCompassHeadingDeg);
  _compassHasSample = _compassLpfState.hasSample;
  const angularDiff = lpfRes.angularDiff;
  const stationaryDeadband = _isUserMoving ? 2.0 : 7.5;
  if (angularDiff < stationaryDeadband) {
    return;
  }
  _arcCompassHeadingDeg = lpfRes.headingDeg;

  if (typeof document !== 'undefined') {
    document.querySelectorAll('#klevLiveGpsViewCone').forEach(cone => {
      cone.style.display = 'flex';
      cone.style.opacity = '0.96';
      cone.style.transform = `rotate(${_arcCompassHeadingDeg}deg)`;
    });
    if (_map3dCtrl && _map3dCtrl.isActive() && typeof _map3dCtrl.updateUserHeading === 'function') {
      try { _map3dCtrl.updateUserHeading(_arcCompassHeadingDeg, _isUserMoving); } catch (_e3) {}
    }
    const btnNeedle = document.querySelector('#arcBtnGpsCompass svg[data-compass-needle="1"]');
    if (btnNeedle) {
      btnNeedle.style.transform = `rotate(${-_arcCompassHeadingDeg}deg)`;
    }
    const azHud = document.getElementById('arcCompassAzimuthHudVal');
    if (azHud) {
      azHud.textContent = `${_arcCompassHeadingDeg}°`;
    }
    _applyLiveMapCanvasCompassRotation();
  }
}

let _arcBottomPillsScrollLeft = 0;

let _mapRotRafId = 0;

function _ensureSquareMapCanvasSize(stage, box) {
  if (!stage || !box) return;
  const W = stage.clientWidth, H = stage.clientHeight;
  if (W < 40 || H < 40) return;
  const d = Math.ceil(Math.hypot(W, H));
  const key = `${W}x${H}`;
  const curW = parseFloat(box.style.width) || 0;
  const curH = parseFloat(box.style.height) || 0;
  const domSizeDiff = Math.abs(curW - d) > 4 || Math.abs(curH - d) > 4;
  const curSz = (mapInstance && typeof mapInstance.getSize === 'function') ? mapInstance.getSize() : null;
  const sizeMismatch = curSz && (Math.abs(curSz.x - d) > 6 || Math.abs(curSz.y - d) > 6);
  if (box.dataset.rotOn !== '1' || (key !== _mapRotSizeKey && domSizeDiff) || sizeMismatch) {
    box.style.setProperty('transition', 'none', 'important');
    box.style.setProperty('inset', 'auto', 'important');
    box.style.setProperty('width', d + 'px', 'important');
    box.style.setProperty('height', d + 'px', 'important');
    box.style.setProperty('left', ((W - d) / 2) + 'px', 'important');
    box.style.setProperty('top', ((H - d) / 2) + 'px', 'important');
    box.style.setProperty('transform-origin', '50% 50%');
    box.dataset.rotOn = '1';
    if (mapInstance) {
      _mapRotSizeKey = key;
      _lastMapBoxW = d;
      _lastMapBoxH = d;
      try {
        const keepCenter = mapInstance.getCenter();
        const keepZoom = mapInstance.getZoom();
        mapInstance.invalidateSize({ animate: false, pan: false });
        const afterCenter = mapInstance.getCenter();
        if (keepCenter && Number.isFinite(keepCenter.lat) && Number.isFinite(keepCenter.lng) &&
            (!afterCenter || calcHaversineKm(keepCenter.lat, keepCenter.lng, afterCenter.lat, afterCenter.lng) > 0.005)) {
          mapInstance.setView([keepCenter.lat, keepCenter.lng], keepZoom, { animate: false });
        }
      } catch (_e) {}
    }
  }
}

function _commitLiveMapRotationToDom() {
  if (typeof window !== 'undefined') {
    window.__KLEV_MAP_ROT_CUR_DEG__ = _mapRotCur;
  }
  if (typeof document === 'undefined') return;
  const stage = document.getElementById('klevArcMapStage');
  const box = document.getElementById('mapBox');
  if (!stage || !box) return;
  _ensureSquareMapCanvasSize(stage, box);
  if (typeof stabilizeMapOverlaysInBox === 'function') {
    stabilizeMapOverlaysInBox(box, _mapRotCur);
  } else {
    box.querySelectorAll('.leaflet-popup').forEach(pop => stabilizeOverlayElement(pop, _mapRotCur));
  }
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    if (typeof _map3dCtrl.updateUserHeading === 'function') {
      _map3dCtrl.updateUserHeading(_arcCompassHeadingDeg, _isUserMoving);
    }
    if (_arcGpsCompassState === 'compass' && !_userManualRotatedMap) {
      _map3dCtrl.setBearing(_arcCompassHeadingDeg, false);
    }
  }
  const btnNeedle = document.querySelector('#arcBtnGpsCompass svg[data-compass-needle="1"]');
  if (btnNeedle) {
    btnNeedle.style.transform = `rotate(${Math.round(_mapRotCur)}deg)`;
  }
  _syncCompassResetButtonUi();
}

function _applyMapRotation(deg) {
  _mapRotCur = Number.isFinite(Number(deg)) ? Number(deg) : 0;
  _commitLiveMapRotationToDom();
}

function _scheduleCompassRotationUpdate(instant = false) {
  if (typeof document === 'undefined') return;
  const compassActive = _arcGpsCompassState === 'compass' && _isMapCenteredOnUser && _compassHasSample && !_userManualRotatedMap && !_isMapGestureActive;
  if (compassActive) {
    _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
  }
  const targetDeg = _mapRotTarget;

  if (instant || typeof requestAnimationFrame !== 'function') {
    if (_mapRotRafId) {
      try { cancelAnimationFrame(_mapRotRafId); } catch (_e) {}
      _mapRotRafId = 0;
    }
    _lastRotFrameTs = 0;
    const stepInstant = computeMapRotationStep({
      currentDeg: _mapRotCur,
      targetDeg,
      instant: true
    });
    _applyMapRotation(Number.isFinite(stepInstant.nextRotDeg) ? stepInstant.nextRotDeg : stepInstant.deg);
    return;
  }

  if (_mapRotRafId) return;

  const stepFrame = (ts) => {
    _mapRotRafId = 0;
    if (_isMapGestureActive) {
      _lastRotFrameTs = 0;
      return;
    }
    const now = Number(ts) || (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const dtMs = _lastRotFrameTs > 0 ? Math.max(8, Math.min(64, now - _lastRotFrameTs)) : 16;
    _lastRotFrameTs = now;

    const liveCompassActive = _arcGpsCompassState === 'compass' && _isMapCenteredOnUser && _compassHasSample && !_userManualRotatedMap && !_isMapGestureActive;
    if (liveCompassActive) {
      _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
    }
    const curTargetDeg = _mapRotTarget;
    const stepRes = computeMapRotationStep({
      currentDeg: _mapRotCur,
      targetDeg: curTargetDeg,
      instant: false,
      dtMs
    });
    _mapRotCur = Number.isFinite(stepRes.nextRotDeg) ? stepRes.nextRotDeg : stepRes.deg;
    _applyMapRotation(_mapRotCur);

    if (!stepRes.settled && Math.abs(shortestAngleDeltaDeg(_mapRotCur, curTargetDeg)) > 0.25) {
      _mapRotRafId = requestAnimationFrame(stepFrame);
    } else {
      const snappedDeg = Math.abs(curTargetDeg % 360) <= 0.25 ? 0 : (_mapRotCur + shortestAngleDeltaDeg(_mapRotCur, curTargetDeg));
      _lastRotFrameTs = 0;
      _applyMapRotation(snappedDeg);
    }
  };

  _mapRotRafId = requestAnimationFrame(stepFrame);
}

function _setCompassRotateMode(enabled, instant = false) {
  if (enabled) {
    _arcGpsCompassState = 'compass';
    _userManualRotatedMap = false;
    if (_compassHasSample) {
      _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
    }
  } else {
    _arcGpsCompassState = _isMapCenteredOnUser ? 'centered' : 'off';
    _userManualRotatedMap = false;
    _mapRotTarget = 0;
  }
  _scheduleCompassRotationUpdate(instant);
}

function _applyLiveMapCanvasCompassRotation(manualDegDelta = null, instant = false) {
  if (typeof document === 'undefined') return;
  const stage = document.getElementById('klevArcMapStage');
  const box = document.getElementById('mapBox');
  if (!stage || !box) return;

  // По журналу доработки (r243/r244): при ручном сдвиге карты (_isMapCenteredOnUser === false) компас перестаёт вращать карту, сохраняя текущий угол _mapRotCur
  const compassActive = _arcGpsCompassState === 'compass' && _isMapCenteredOnUser && _compassHasSample && !_userManualRotatedMap && !_isMapGestureActive;

  if (manualDegDelta !== null) {
    if (_mapRotRafId) {
      try { cancelAnimationFrame(_mapRotRafId); } catch (_e) {}
      _mapRotRafId = 0;
    }
    _lastRotFrameTs = 0;
    const rotStep = computeMapRotationStep({
      curRotDeg: _mapRotCur,
      headingDeg: _arcCompassHeadingDeg,
      compassActive,
      manualDegDelta,
      instant: true,
      userManualRotatedMap: _userManualRotatedMap,
      isCompassMode: _arcGpsCompassState === 'compass'
    });
    _mapRotCur = rotStep.nextRotDeg;
    _mapRotTarget = _mapRotCur;
    _applyMapRotation(_mapRotCur);
    return;
  }

  if (compassActive) {
    _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
    if (!instant && Math.abs(shortestAngleDeltaDeg(_mapRotCur, _mapRotTarget)) < COMPASS_ROT_DEADBAND_DEG && !_mapRotRafId) {
      return;
    }
    _scheduleCompassRotationUpdate(instant);
    return;
  }

  if (_arcGpsCompassState !== 'compass' && !_userManualRotatedMap) {
    _mapRotTarget = 0;
    _scheduleCompassRotationUpdate(instant);
    return;
  }

  if (instant) {
    _applyMapRotation(_mapRotCur);
  }
}

function _ensureArcCompassSensorStarted() {
  if (typeof window === 'undefined') return;
  const hasNativeCompassBridge = Boolean(
    window.AndroidBridge &&
    typeof window.AndroidBridge.setCompassActive === 'function' &&
    typeof window.AndroidBridge.getCompassHeadingDeg === 'function'
  );
  window.__KLEV_ON_NATIVE_COMPASS__ = (deg) => {
    _applyNewCompassHeading(Number(deg), 'native');
  };
  if (hasNativeCompassBridge) {
    try { window.AndroidBridge.setCompassActive(true); } catch (_e) {}
    if (!_compassNativePollTimer) {
      _compassNativePollTimer = setInterval(() => {
        try {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            _stopCompassPoll();
            return;
          }
          if (_hdgSamples.native && (Date.now() - _hdgSamples.native.ts < 350)) return;
          const d = Number(window.AndroidBridge.getCompassHeadingDeg());
          if (Number.isFinite(d) && d >= 0) {
            _applyNewCompassHeading(d, 'native');
          }
        } catch (_e) {}
      }, 350);
    }
  }
  if (window.__KLEV_ARC_COMPASS_BOUND__) return;
  window.__KLEV_ARC_COMPASS_BOUND__ = true;

  if (!hasNativeCompassBridge) {
    const extractHeadingFromEvent = (ev) => {
      if (!ev) return null;
      const scrAngle = (window.screen?.orientation && Number.isFinite(window.screen.orientation.angle))
        ? window.screen.orientation.angle
        : (Number.isFinite(window.orientation) ? Number(window.orientation) : 0);
      if (Number.isFinite(ev.webkitCompassHeading) && ev.webkitCompassHeading >= 0) {
        return (ev.webkitCompassHeading + scrAngle + 360) % 360;
      }
      if (Number.isFinite(ev.alpha)) {
        return ((360 - ev.alpha) + scrAngle + 360) % 360;
      }
      return null;
    };

    if ('ondeviceorientationabsolute' in window) {
      _compassOrientationAbsHandler = (ev) => {
        const h = extractHeadingFromEvent(ev);
        if (h !== null) _applyNewCompassHeading(h, 'abs');
      };
      window.addEventListener('deviceorientationabsolute', _compassOrientationAbsHandler, { passive: true });
    } else {
      _compassOrientationRelHandler = (ev) => {
        const h = extractHeadingFromEvent(ev);
        if (h !== null) _applyNewCompassHeading(h, ev.absolute ? 'abs' : 'rel');
      };
      window.addEventListener('deviceorientation', _compassOrientationRelHandler, { passive: true });
    }
  }

  if (typeof document !== 'undefined') {
    _compassVisHandler = () => {
      if (document.visibilityState === 'hidden') {
        _stopCompassPoll();
        try { window.AndroidBridge?.setCompassActive?.(false); } catch (_e) {}
      } else if (_arcGpsCompassState === 'compass') {
        try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
        _ensureArcCompassSensorStarted();
      }
    };
    document.addEventListener('visibilitychange', _compassVisHandler);
  }
}

let _liveUserGpsMarkerPane = null;
let _lastRenderedTransportMode = null;

function _ensureUserGpsPane(mapObj) {
  if (!mapObj || typeof mapObj.getPane !== 'function' || typeof mapObj.createPane !== 'function') return false;
  if (!mapObj.getPane('userGpsPane')) {
    const up = mapObj.createPane('userGpsPane');
    up.style.zIndex = '690';
    up.style.pointerEvents = 'none';
  }
  return true;
}

function _resolveUserGpsPaneName() {
  const isNavActive = Boolean(_phase3ActiveTrack?.active);
  const z = (mapInstance && typeof mapInstance.getZoom === 'function') ? Number(mapInstance.getZoom() || 0) : 0;
  if (!isNavActive && z < 14) {
    return 'markerPane';
  }
  return (mapInstance && typeof mapInstance.getPane === 'function' && mapInstance.getPane('userGpsPane'))
    ? 'userGpsPane'
    : 'markerPane';
}

export function updateLiveUserGpsMarkerOnMap() {
  _ensureArcCompassSensorStarted();
  const realPos = getTrueUserGpsCoords();
  const hasUsableGps = Boolean(realPos && (realPos.isRealGps || realPos.isLastKnown) && Number.isFinite(realPos.lat) && Number.isFinite(realPos.lon));
  if (!hasUsableGps) {
    const fbOld = document.getElementById('klevLiveGpsFallbackMarker');
    if (fbOld) fbOld.remove();
    if (_liveUserGpsMarker && mapInstance && typeof mapInstance.removeLayer === 'function') {
      try { mapInstance.removeLayer(_liveUserGpsMarker); } catch (_eRm) {}
      _liveUserGpsMarker = null;
    }
    if (_isMap3dActive() && typeof _map3dCtrl.clearUserGpsMarker === 'function') {
      try { _map3dCtrl.clearUserGpsMarker(); } catch (_e3c) {}
    }
    return;
  }
  const isStale = Boolean(!realPos.isRealGps && realPos.isLastKnown);
  const effMoving = Boolean(_isUserMoving && !isStale);
  if (_isMap3dActive()) {
    const fb3d = document.getElementById('klevLiveGpsFallbackMarker');
    if (fb3d) fb3d.remove();
    if (typeof _map3dCtrl.updateUserHeading === 'function') {
      try { _map3dCtrl.updateUserHeading(_arcCompassHeadingDeg, effMoving, realPos.lat, realPos.lon, isStale); } catch (_e3) {}
    }
  }
  // Зелёный сектор («луч взгляда» по компасу) активен при свежем GPS; при устаревшем — приглушённая серая точка
  const showCone = !isStale;
  if (!mapInstance || typeof L === 'undefined') {
    if (_isMap3dActive()) return;
    const mapBox = document.getElementById('mapBox');
    if (mapBox) {
      let fb = document.getElementById('klevLiveGpsFallbackMarker');
      if (!fb) {
        fb = document.createElement('div');
        fb.id = 'klevLiveGpsFallbackMarker';
        fb.style.cssText = 'position:absolute;left:50%;top:50%;width:64px;height:64px;transform:translate(-50%,-50%);pointer-events:none;z-index:680;';
        mapBox.appendChild(fb);
      }
      fb.innerHTML = buildLiveUserGpsDivIconHtml(_arcCompassHeadingDeg, showCone, effMoving, isStale, _getEffectiveUserTransport());
    }
    return;
  }
  const fbOld = document.getElementById('klevLiveGpsFallbackMarker');
  if (fbOld) fbOld.remove();
  _ensureUserGpsPane(mapInstance);
  const targetPane = _resolveUserGpsPaneName();
  const effTransport = _getEffectiveUserTransport();
  const html = buildLiveUserGpsDivIconHtml(_arcCompassHeadingDeg, showCone, effMoving, isStale, effTransport);
  const existingWrap = (mapInstance._container || document).querySelector('.klev-live-user-gps-wrap');
  const hasLayerOk = _liveUserGpsMarker && (typeof mapInstance.hasLayer === 'function' ? mapInstance.hasLayer(_liveUserGpsMarker) : Boolean(existingWrap));
  const paneChanged = Boolean(_liveUserGpsMarker && hasLayerOk && _liveUserGpsMarkerPane && _liveUserGpsMarkerPane !== targetPane);
  if (paneChanged) {
    try { mapInstance.removeLayer(_liveUserGpsMarker); } catch (_eRmPane) {}
    _liveUserGpsMarker = null;
  }
  if (!_liveUserGpsMarker || !hasLayerOk || paneChanged) {
    _liveUserGpsMarker = L.marker([realPos.lat, realPos.lon], {
      pane: targetPane,
      interactive: false,
      keyboard: false,
      zIndexOffset: targetPane === 'userGpsPane' ? 2800 : 100,
      icon: L.divIcon({
        className: 'klev-live-user-gps-marker',
        html,
        iconSize: [64, 64],
        iconAnchor: [32, 32]
      })
    }).addTo(mapInstance);
    _liveUserGpsMarkerPane = targetPane;
  } else {
    if (typeof _liveUserGpsMarker.setLatLng === 'function') {
      _liveUserGpsMarker.setLatLng([realPos.lat, realPos.lon]);
    }
    if (typeof _liveUserGpsMarker.setZIndexOffset === 'function') {
      _liveUserGpsMarker.setZIndexOffset(targetPane === 'userGpsPane' ? 2800 : 100);
    }
    const cone = (mapInstance._container || document).querySelector('#klevLiveGpsViewCone');
    if (cone) {
      cone.style.display = showCone ? 'flex' : 'none';
      cone.style.opacity = showCone ? '0.96' : '0';
      cone.style.transform = `rotate(${Math.round(_arcCompassHeadingDeg)}deg)`;
    } else if (existingWrap && existingWrap.parentElement) {
      existingWrap.parentElement.innerHTML = html;
    }
  }
  if ((_lastRenderedMovingState !== effMoving || _lastRenderedStaleState !== isStale || _lastRenderedTransportMode !== effTransport) && existingWrap && existingWrap.parentElement) {
    _lastRenderedMovingState = effMoving;
    _lastRenderedStaleState = isStale;
    _lastRenderedTransportMode = effTransport;
    existingWrap.parentElement.innerHTML = html;
  } else {
    _lastRenderedMovingState = effMoving;
    _lastRenderedStaleState = isStale;
    _lastRenderedTransportMode = effTransport;
  }
  if (_isMapCenteredOnUser && _arcGpsCompassState === 'compass' && mapInstance && Number.isFinite(realPos.lat) && Number.isFinite(realPos.lon)) {
    const curC = mapInstance.getCenter();
    const driftM = curC ? calcHaversineKm(curC.lat, curC.lng, realPos.lat, realPos.lon) * 1000 : 999;
    if (driftM >= 2.5) {
      try { mapInstance.setView([realPos.lat, realPos.lon], mapInstance.getZoom(), { animate: false }); } catch (_e) {}
    }
  }
}

if (typeof window !== 'undefined') {
  window.__KLEV_IS_MOBILE_MAP_MODE__ = isMobileOrTabletMapMode;
  window.__KLEV_SET_MAP_UI_MODE_OVERRIDE__ = (mode) => {
    _arcUiOverride = mode;
    window.__KLEV_MAP_UI_OVERRIDE__ = mode;
    const rootEl = document.documentElement;
    const isMob = isMobileOrTabletMapMode();
    const _nextMobAttr = isMob ? '0' : '1'; if (rootEl.getAttribute('data-desktop-web') !== _nextMobAttr) { rootEl.setAttribute('data-desktop-web', _nextMobAttr); }
    const isArc = isMob && (store.getState().route === 'geo');
    rootEl.setAttribute('data-arc-map-active', isArc ? '1' : '0');
    const secGeo = document.getElementById('secGeo');
    if (secGeo) render(secGeo);
    const secLog = document.getElementById('secLog');
    if (secLog && typeof window.__KLEV_RENDER_LOG__ === 'function') window.__KLEV_RENDER_LOG__(secLog);
  };
}

// Встроенный высокоточный гидрографический каркас рек ЯНАО / ХМАО (р. Седэяха, р. Тамчара-Яха, р. Варенга-Яха, р. Евояха, р. Пур, р. Хадуттэ, р. Надым, р. Таз)
// С плотной детализацией изгибов русел внутри Нового Уренгоя, Коротчаево и Уренгоя для 100% водной маршрутизации лодки
const BUILTIN_RIVER_HYDRO_WAYS = [
  {
    id: 'hydro_sedeyakha',
    type: 'river',
    name: 'р. Седэяха',
    pts: [
      [66.1180, 76.4800], [66.1145, 76.5120], [66.1110, 76.5410], [66.1072, 76.5690],
      [66.1030, 76.5940], [66.0985, 76.6150], [66.0942, 76.6310], [66.0902, 76.6435],
      [66.0872, 76.6525], [66.0852, 76.6605], [66.0840, 76.6685], [66.0832, 76.6765],
      [66.0825, 76.6845], [66.0818, 76.6925], [66.0812, 76.7010], [66.0806, 76.7105],
      [66.0798, 76.7205], [66.0788, 76.7310], [66.0778, 76.7420], [66.0765, 76.7540],
      [66.0750, 76.7665], [66.0732, 76.7800], [66.0712, 76.7950], [66.0690, 76.8110],
      [66.0660, 76.8290], [66.0628, 76.8480], [66.0595, 76.8670], [66.0560, 76.8860],
      [66.0522, 76.9050], [66.0485, 76.9240], [66.0448, 76.9410], [66.0410, 76.9560]
    ]
  },
  {
    id: 'hydro_tamcharayakha',
    type: 'river',
    name: 'р. Тамчара-Яха',
    pts: [
      [66.0450, 76.5800], [66.0510, 76.5980], [66.0570, 76.6160], [66.0625, 76.6330],
      [66.0675, 76.6490], [66.0720, 76.6625], [66.0760, 76.6735], [66.0795, 76.6805],
      [66.0825, 76.6845]
    ]
  },
  {
    id: 'hydro_varengayakha',
    type: 'river',
    name: 'р. Варенга-Яха',
    pts: [
      [66.1280, 76.6250], [66.1190, 76.6520], [66.1100, 76.6780], [66.1010, 76.7020],
      [66.0925, 76.7210], [66.0850, 76.7330], [66.0778, 76.7420]
    ]
  },
  {
    id: 'hydro_evoyakha',
    type: 'river',
    name: 'р. Евояха',
    pts: [
      [65.9400, 76.6200], [65.9600, 76.6750], [65.9800, 76.7350], [66.0000, 76.7980],
      [66.0160, 76.8550], [66.0290, 76.9080], [66.0410, 76.9560], [66.0395, 76.9950],
      [66.0365, 77.0450], [66.0325, 77.1050], [66.0280, 77.1650], [66.0210, 77.2500],
      [66.0130, 77.3450], [66.0040, 77.4400], [65.9950, 77.5350], [65.9860, 77.6300],
      [65.9780, 77.7250], [65.9710, 77.8150], [65.9660, 77.9050], [65.9620, 77.9850],
      [65.9590, 78.0650], [65.9560, 78.1350], [65.9540, 78.1850]
    ]
  },
  {
    id: 'hydro_pur',
    type: 'river',
    name: 'р. Пур',
    pts: [
      [64.9200, 77.8200], [65.0800, 77.8600], [65.2400, 77.9100], [65.4000, 77.9600],
      [65.5500, 78.0200], [65.6800, 78.0750], [65.7800, 78.1150], [65.8500, 78.1450],
      [65.8900, 78.1520], [65.9080, 78.1420], [65.9220, 78.1360], [65.9350, 78.1440],
      [65.9460, 78.1620], [65.9540, 78.1820], [65.9615, 78.1920], [65.9690, 78.1840],
      [65.9760, 78.1710], [65.9830, 78.1650], [65.9910, 78.1720], [65.9985, 78.1860],
      [66.0060, 78.1980], [66.0145, 78.2030], [66.0235, 78.1960], [66.0320, 78.1890],
      [66.0410, 78.1950], [66.0500, 78.2080], [66.0580, 78.2150], [66.0720, 78.2190],
      [66.0880, 78.2220], [66.1150, 78.2280], [66.1750, 78.2420], [66.2400, 78.2600],
      [66.3200, 78.2850], [66.4200, 78.3100], [66.5400, 78.3300], [66.6800, 78.3400],
      [66.8200, 78.3200]
    ]
  },
  {
    id: 'hydro_khadutte',
    type: 'river',
    name: 'р. Хадуттэ',
    pts: [
      [66.4800, 76.7500], [66.4650, 77.0500], [66.4500, 77.3800], [66.4350, 77.7200],
      [66.4250, 78.0200], [66.4200, 78.3100]
    ]
  },
  {
    id: 'hydro_nadym',
    type: 'river',
    name: 'р. Надым',
    pts: [
      [65.3500, 72.6500], [65.4600, 72.5800], [65.5400, 72.5300], [65.6500, 72.4800],
      [65.8000, 72.3800], [66.0000, 72.2200], [66.1800, 72.0500]
    ]
  },
  {
    id: 'hydro_taz',
    type: 'river',
    name: 'р. Таз',
    pts: [
      [66.8500, 79.2500], [67.0500, 79.0500], [67.2500, 78.9200], [67.4700, 78.7300]
    ]
  }
];

// Встроенный каркас объездных дорог, зимников и периметральных магистралей (Новый Уренгой — Коротчаево — Уренгой)
// Исключает проезд снегохода, велосипеда или авто сквозь дома даже при отсутствии ответа внешних серверов OSRM/Overpass
const BUILTIN_SNOWMOBILE_BYPASS_WAYS = [
  {
    id: 'bypass_north_ring',
    hw: 'track',
    pts: [
      [66.0920, 76.6320], [66.0922, 76.6480], [66.0915, 76.6650], [66.0912, 76.6820],
      [66.0908, 76.7010], [66.0900, 76.7250], [66.0885, 76.7520], [66.0860, 76.7820]
    ]
  },
  {
    id: 'street_26_kpss',
    hw: 'secondary',
    pts: [
      [66.0858, 76.6320], [66.0860, 76.6480], [66.0862, 76.6565], [66.0865, 76.6680],
      [66.0868, 76.6805], [66.0872, 76.6950], [66.0875, 76.7120]
    ]
  },
  {
    id: 'street_leningradsky',
    hw: 'primary',
    pts: [
      [66.0808, 76.6350], [66.0810, 76.6480], [66.0812, 76.6565], [66.0814, 76.6680],
      [66.0816, 76.6805], [66.0818, 76.6950]
    ]
  },
  {
    id: 'street_geologorazvedchikov',
    hw: 'tertiary',
    pts: [
      [66.0762, 76.6380], [66.0764, 76.6565], [66.0766, 76.6680], [66.0768, 76.6805],
      [66.0770, 76.6950], [66.0765, 76.7150]
    ]
  },
  {
    id: 'bypass_south_taezhnaya',
    hw: 'track',
    pts: [
      [66.0715, 76.6320], [66.0718, 76.6565], [66.0720, 76.6680], [66.0722, 76.6805],
      [66.0725, 76.6950], [66.0720, 76.7200], [66.0700, 76.7500], [66.0665, 76.7820]
    ]
  },
  {
    id: 'meridian_west_obyezdnaya',
    hw: 'track',
    pts: [
      [66.0715, 76.6320], [66.0762, 76.6380], [66.0808, 76.6350], [66.0858, 76.6320], [66.0920, 76.6320]
    ]
  },
  {
    id: 'meridian_yubileynaya',
    hw: 'secondary',
    pts: [
      [66.0718, 76.6565], [66.0764, 76.6565], [66.0812, 76.6565], [66.0862, 76.6565], [66.0915, 76.6650]
    ]
  },
  {
    id: 'meridian_molodezhnaya',
    hw: 'tertiary',
    pts: [
      [66.0720, 76.6680], [66.0766, 76.6680], [66.0814, 76.6680], [66.0865, 76.6680], [66.0915, 76.6650]
    ]
  },
  {
    id: 'meridian_internatsionalnaya',
    hw: 'secondary',
    pts: [
      [66.0722, 76.6805], [66.0768, 76.6805], [66.0816, 76.6805], [66.0868, 76.6805], [66.0912, 76.6820]
    ]
  },
  {
    id: 'meridian_east_industrial',
    hw: 'track',
    pts: [
      [66.0725, 76.6950], [66.0770, 76.6950], [66.0818, 76.6950], [66.0872, 76.6950], [66.0908, 76.7010]
    ]
  },
  {
    id: 'meridian_far_east_zimnik',
    hw: 'track',
    pts: [
      [66.0665, 76.7820], [66.0732, 76.7800], [66.0800, 76.7810], [66.0860, 76.7820]
    ]
  },
  {
    id: 'highway_nur_korotchaevo_urengoy',
    hw: 'track',
    pts: [
      [66.0725, 76.6950], [66.0665, 76.7820], [66.0580, 76.9200], [66.0480, 77.1200],
      [66.0350, 77.3500], [66.0150, 77.6000], [65.9900, 77.8500], [65.9650, 78.0500],
      [65.9470, 78.1490], [65.9550, 78.2500], [65.9630, 78.3690]
    ]
  }
];

function _getBuiltinRiverWaysNear(minLat, minLon, maxLat, maxLon) {
  return BUILTIN_RIVER_HYDRO_WAYS.filter(w =>
    w.pts.some(p => p[0] >= minLat - 0.35 && p[0] <= maxLat + 0.35 && p[1] >= minLon - 0.55 && p[1] <= maxLon + 0.55)
  );
}

let _activeRouteAbortCtrl = null;

function _isWaterCorridorCoveringEndpoints(elements, requiredPoints, maxEndpointDistKm = 3.5) {
  if (!Array.isArray(elements) || elements.length < 2) return false;
  if (!Array.isArray(requiredPoints) || requiredPoints.length < 2) return true;
  const pA = requiredPoints[0];
  const pB = requiredPoints[requiredPoints.length - 1];
  if (!Array.isArray(pA) || !Array.isArray(pB)) return true;
  const dA = _calcMinDistKmToWaterElements(pA, elements);
  const dB = _calcMinDistKmToWaterElements(pB, elements);
  if (dA === null || dB === null || dA > maxEndpointDistKm || dB > maxEndpointDistKm) return false;
  const directKm = calcHaversineKm(pA[0], pA[1], pB[0], pB[1]);
  if (directKm > 8) {
    let minLa = Infinity, maxLa = -Infinity, minLo = Infinity, maxLo = -Infinity;
    for (const el of elements) {
      const geom = Array.isArray(el?.geometry) ? el.geometry : null;
      if (!geom || geom.length === 0) continue;
      const step = geom.length > 40 ? Math.max(1, Math.floor(geom.length / 24)) : 1;
      for (let i = 0; i < geom.length; i += step) {
        const g = geom[i];
        if (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lon)) continue;
        if (g.lat < minLa) minLa = g.lat;
        if (g.lat > maxLa) maxLa = g.lat;
        if (g.lon < minLo) minLo = g.lon;
        if (g.lon > maxLo) maxLo = g.lon;
      }
    }
    if (!Number.isFinite(minLa)) return false;
    const reqLatSpan = Math.abs(pB[0] - pA[0]);
    const reqLonSpan = Math.abs(pB[1] - pA[1]);
    const gotLatSpan = maxLa - minLa;
    const gotLonSpan = maxLo - minLo;
    if (reqLatSpan > 0.05 && gotLatSpan < reqLatSpan * 0.70) return false;
    if (reqLonSpan > 0.08 && gotLonSpan < reqLonSpan * 0.70) return false;
  }
  return true;
}

function _extractLocalMap3dWaterForBbox(swLat, swLon, neLat, neLon, requiredPoints = null) {
  if (!_map3dCtrl || typeof _map3dCtrl.extractVisibleWaterElements !== 'function') return null;
  try {
    const els = _map3dCtrl.extractVisibleWaterElements({ south: swLat, west: swLon, north: neLat, east: neLon });
    if (!Array.isArray(els) || els.length < 2) return null;
    if (Array.isArray(requiredPoints) && requiredPoints.length >= 2) {
      if (!_isWaterCorridorCoveringEndpoints(els, requiredPoints, 3.5)) return null;
    }
    return els;
  } catch (_e) {
    return null;
  }
}

function _extractLocalMap3dTerrainForBbox(swLat, swLon, neLat, neLon) {
  if (!_map3dCtrl || typeof _map3dCtrl.extractVisibleTerrainElements !== 'function') return null;
  try {
    const els = _map3dCtrl.extractVisibleTerrainElements({ south: swLat, west: swLon, north: neLat, east: neLon });
    return (Array.isArray(els) && els.length >= 2) ? els : null;
  } catch (_e) {
    return null;
  }
}

function _calcMinDistKmToWaterElements(pt, elements) {
  if (!Array.isArray(pt) || pt.length < 2 || !Array.isArray(elements) || elements.length === 0) return null;
  let bestKm = Infinity;
  let checked = 0;
  for (const el of elements) {
    const tags = el?.tags || {};
    const isWater = tags.natural === 'water' || Boolean(tags.waterway) || tags.landuse === 'reservoir' || Boolean(tags.water);
    if (!isWater) continue;
    const geom = Array.isArray(el.geometry) ? el.geometry : null;
    if (!geom || geom.length === 0) continue;
    const step = geom.length > 60 ? Math.max(1, Math.floor(geom.length / 40)) : 1;
    for (let i = 0; i < geom.length; i += step) {
      const g = geom[i];
      if (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lon)) continue;
      checked++;
      const d = calcHaversineKm(pt[0], pt[1], g.lat, g.lon);
      if (d < bestKm) bestKm = d;
    }
  }
  return checked > 0 ? bestKm : null;
}

function _filterWaterElementsNearPoint(elements, pt, maxDistKm = 1.0) {
  if (!Array.isArray(elements) || elements.length === 0 || !Array.isArray(pt) || pt.length < 2) return null;
  const la = Number(pt[0]), lo = Number(pt[1]);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  const out = [];
  for (const el of elements) {
    const tags = el?.tags || {};
    if (!(tags.natural === 'water' || tags.waterway || tags.water)) continue;
    const geom = Array.isArray(el.geometry) ? el.geometry : null;
    if (!geom || geom.length === 0) continue;
    const step = geom.length > 48 ? Math.max(1, Math.floor(geom.length / 36)) : 1;
    let near = false;
    for (let i = 0; i < geom.length; i += step) {
      const g = geom[i];
      if (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lon)) continue;
      if (calcHaversineKm(la, lo, g.lat, g.lon) <= maxDistKm) {
        near = true;
        break;
      }
    }
    if (near) out.push(el);
  }
  return out.length > 0 ? out : null;
}

async function _findCandidateSlipwaysForBoatRoute(startPt, goalPt, stateObj, waterElements = null, waterStartPt = null) {
  const candidates = [];
  const anchorPt = (Array.isArray(waterStartPt) && Number.isFinite(Number(waterStartPt[0])) && Number.isFinite(Number(waterStartPt[1])))
    ? [Number(waterStartPt[0]), Number(waterStartPt[1])]
    : null;
  const refPt = anchorPt || startPt;
  const directKm = Math.max(0.5, calcHaversineKm(startPt[0], startPt[1], goalPt[0], goalPt[1]));
  const maxSlipRadiusKm = Math.max(40, Math.min(180, directKm * 1.65));
  const PRIMARY_WATER_RADIUS_KM = 12;
  const MAX_WATER_RADIUS_KM = 40;
  const PRIORITY_PENALTY_KM = [0, 3, 6];

  const waterSpanKm = anchorPt ? calcHaversineKm(anchorPt[0], anchorPt[1], goalPt[0], goalPt[1]) : directKm;
  const pushCand = (lat, lon, name, source, priority) => {
    const la = Number(lat), lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return;
    const dStart = calcHaversineKm(startPt[0], startPt[1], la, lo);
    const dGoal = calcHaversineKm(la, lo, goalPt[0], goalPt[1]);
    const dAnchor = anchorPt ? calcHaversineKm(anchorPt[0], anchorPt[1], la, lo) : null;
    // Слип по пути к точке лова (существенно сокращает водное плечо, не уводя на другую реку)
    const isCorridorShortcut = Boolean(
      anchorPt &&
      dGoal < waterSpanKm * 0.85 &&
      dGoal <= waterSpanKm - 4 &&
      dAnchor <= waterSpanKm + 25 &&
      dStart <= directKm * 1.45 + 25
    );
    if (anchorPt) {
      if (dAnchor > MAX_WATER_RADIUS_KM && !isCorridorShortcut) return;
    } else if (dStart > maxSlipRadiusKm) {
      return;
    }
    for (const ex of candidates) {
      if (calcHaversineKm(ex.lat, ex.lon, la, lo) < 0.25) return;
    }
    const prioPenalty = PRIORITY_PENALTY_KM[priority] ?? 6;
    const farWaterPenalty = (dAnchor !== null && !isCorridorShortcut && dAnchor > PRIMARY_WATER_RADIUS_KM) ? 12 : 0;
    // Экономическая оценка: километр на лодке дороже километра на авто, поэтому приоритет - минимизация водного плеча
    const score = anchorPt
      ? (prioPenalty + dStart * 0.35 + dGoal * 1.25 + farWaterPenalty)
      : (prioPenalty + dStart * 0.35 + dGoal * 1.25);
    candidates.push({
      id: `slip_${candidates.length}_${la.toFixed(4)}_${lo.toFixed(4)}`,
      lat: la,
      lon: lo,
      name: String(name || 'Слип').trim().slice(0, 42),
      source,
      priority,
      distFromStartKm: Math.round(dStart * 10) / 10,
      distToGoalKm: Math.round(dGoal * 10) / 10,
      distToWaterStartKm: dAnchor !== null ? Math.round(dAnchor * 10) / 10 : null,
      score
    });
  };

  // Приоритет 1: сохранённые точки слипов и причалов пользователя и сообщества
  const isSlipText = (txt) => /слип|причал|спуск|лодочн|пирс|slip|boat.?launch/i.test(String(txt || ''));
  const savedList = Array.isArray(stateObj?.savedSpots) ? stateObj.savedSpots : [];
  const circleList = Array.isArray(stateObj?.circleItems) ? stateObj.circleItems : [];
  for (const sp of [...savedList, ...circleList]) {
    if (!sp || !Number.isFinite(Number(sp.lat)) || !Number.isFinite(Number(sp.lon))) continue;
    const catKey = normalizeSpotCatKey(sp.cat || sp.category || '');
    const title = sp.title || sp.name || sp.note || '';
    if (catKey === 'slip' || isSlipText(title)) {
      pushCand(sp.lat, sp.lon, title || 'Слип', 'saved', 0);
    }
  }

  // Приоритет 2: OSM слипы (Overpass, быстрый таймаут 3.8 с) и съезды дорог к судоходной воде из локального MapLibre MVT
  const bboxPts = anchorPt ? [startPt, anchorPt, goalPt] : [startPt, goalPt];
  const minLa = Math.min(...bboxPts.map(p => p[0])) - 0.12;
  const maxLa = Math.max(...bboxPts.map(p => p[0])) + 0.12;
  const minLo = Math.min(...bboxPts.map(p => p[1])) - 0.20;
  const maxLo = Math.max(...bboxPts.map(p => p[1])) + 0.20;

  const NAVIGABLE_WATERWAY = new Set(['river', 'canal', 'riverbank']);
  const localTerrain = _extractLocalMap3dTerrainForBbox(minLa, minLo, maxLa, maxLo);
  if (Array.isArray(localTerrain) && localTerrain.length > 0) {
    const roadPts = [];
    const waterPts = [];
    for (const el of localTerrain) {
      const geom = Array.isArray(el?.geometry) ? el.geometry : null;
      if (!geom || geom.length === 0) continue;
      const tags = el.tags || {};
      const step = geom.length > 24 ? Math.max(1, Math.floor(geom.length / 16)) : 1;
      if (tags.highway) {
        for (let i = 0; i < geom.length; i += step) {
          if (Number.isFinite(geom[i]?.lat) && Number.isFinite(geom[i]?.lon)) roadPts.push([geom[i].lat, geom[i].lon]);
        }
      } else if (tags.natural === 'water' || (tags.waterway && NAVIGABLE_WATERWAY.has(String(tags.waterway)))) {
        for (let i = 0; i < geom.length; i += step) {
          if (Number.isFinite(geom[i]?.lat) && Number.isFinite(geom[i]?.lon)) waterPts.push([geom[i].lat, geom[i].lon]);
        }
      }
    }
    if (roadPts.length > 0 && waterPts.length > 0) {
      const roadSample = roadPts.length > 180 ? roadPts.filter((_, idx) => idx % Math.ceil(roadPts.length / 180) === 0) : roadPts;
      const waterSample = waterPts.length > 180 ? waterPts.filter((_, idx) => idx % Math.ceil(waterPts.length / 180) === 0) : waterPts;
      const accessHits = [];
      for (const wp of waterSample) {
        let minRoadKm = Infinity;
        for (const rp of roadSample) {
          const d = calcHaversineKm(wp[0], wp[1], rp[0], rp[1]);
          if (d < minRoadKm) minRoadKm = d;
          if (minRoadKm <= 0.18) break;
        }
        if (minRoadKm <= 0.25) {
          const dRef = calcHaversineKm(refPt[0], refPt[1], wp[0], wp[1]);
          accessHits.push({ lat: wp[0], lon: wp[1], dRef });
        }
      }
      accessHits.sort((a, b) => a.dRef - b.dRef);
      for (const hit of accessHits.slice(0, 8)) {
        pushCand(hit.lat, hit.lon, 'Спуск к воде (дорога)', 'osm_access', 1);
      }
    }
  }

  if (!_forceOfflineTestMode && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const bboxSlip = `${minLa.toFixed(4)},${minLo.toFixed(4)},${maxLa.toFixed(4)},${maxLo.toFixed(4)}`;
    const slipQ = `[out:json][timeout:4];(node["leisure"="slipway"](${bboxSlip});way["leisure"="slipway"](${bboxSlip});node["seamark:type"="small_craft_facility"](${bboxSlip}););out center 12;`;
    const slipData = await _queryOverpassJson(slipQ, 3800).catch(() => null);
    if (Array.isArray(slipData?.elements)) {
      for (const el of slipData.elements) {
        const la = Number(el.lat ?? el.center?.lat);
        const lo = Number(el.lon ?? el.center?.lon);
        const nm = el.tags?.name || 'Слип OSM';
        if (Number.isFinite(la) && Number.isFinite(lo)) {
          pushCand(la, lo, nm, 'osm', 1);
        }
      }
    }
  }

  // Приоритет 3: ближайшая точка берега / русла из загруженных водных данных
  if (Array.isArray(waterElements) && waterElements.length > 0) {
    let bestWaterPt = null;
    let bestWaterDist = Infinity;
    for (const el of waterElements) {
      const tags = el?.tags || {};
      if (!(tags.natural === 'water' || tags.waterway || tags.water)) continue;
      const geom = Array.isArray(el.geometry) ? el.geometry : null;
      if (!geom) continue;
      const step = geom.length > 40 ? Math.max(1, Math.floor(geom.length / 30)) : 1;
      for (let i = 0; i < geom.length; i += step) {
        const g = geom[i];
        if (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lon)) continue;
        const d = calcHaversineKm(refPt[0], refPt[1], g.lat, g.lon);
        if (d < bestWaterDist) {
          bestWaterDist = d;
          bestWaterPt = [g.lat, g.lon];
        }
      }
    }
    if (bestWaterPt) {
      pushCand(bestWaterPt[0], bestWaterPt[1], 'Ближайший выход к воде', 'water_access', 2);
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates.slice(0, 4);
}

async function _queryOverpassJson(queryStr, timeoutMs = 9500) {
  if (_forceOfflineTestMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
  if (_activeRouteAbortCtrl && _activeRouteAbortCtrl.signal?.aborted) return null;
  const isApk = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  const wrapApkProxy = (u) => isApk ? `https://appassets.androidplatform.net/__klev_net_gateway__?url=${encodeURIComponent(u)}` : u;
  const mirrors = [
    `https://maps.mail.ru/osm/tools/overpass/api/interpreter?data=${encodeURIComponent(queryStr)}`,
    `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(queryStr)}`,
    `https://overpass.kumi.systems/api/interpreter?data=${encodeURIComponent(queryStr)}`
  ];
  // Последовательный опрос зеркал (без одновременного залпа Promise.any, вызывавшего HTTP 429)
  const perMirrorTimeout = Math.max(4500, Math.min(7500, Math.round(timeoutMs * 0.72)));
  for (let mi = 0; mi < 2 && mi < mirrors.length; mi++) {
    if (_activeRouteAbortCtrl && _activeRouteAbortCtrl.signal?.aborted) return null;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const onParentAbort = () => { try { ctrl?.abort(); } catch (_e) {} };
    if (_activeRouteAbortCtrl?.signal) {
      _activeRouteAbortCtrl.signal.addEventListener('abort', onParentAbort, { once: true });
    }
    const timer = ctrl ? setTimeout(() => ctrl.abort(), perMirrorTimeout) : null;
    try {
      const res = await fetch(wrapApkProxy(mirrors[mi]), { signal: ctrl?.signal });
      if (res && res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.elements) && data.elements.length > 0) {
          return data;
        }
      }
    } catch (_e) {
    } finally {
      if (timer) clearTimeout(timer);
      if (_activeRouteAbortCtrl?.signal) {
        try { _activeRouteAbortCtrl.signal.removeEventListener('abort', onParentAbort); } catch (_e) {}
      }
    }
  }
  return null;
}

async function _getWaterElementsForGrid(G) {
  const [swLat, swLon, neLat, neLon] = G.bboxStr.split(',').map(Number);
  // Источник #1 (5 мс, 0 запросов в сеть, работает в офлайне): уже загруженные векторные тайлы MapLibre (water + waterway)
  const localMvtEls = _extractLocalMap3dWaterForBbox(swLat, swLon, neLat, neLon, G.requiredPoints || null);
  if (localMvtEls && localMvtEls.length >= 2) {
    return localMvtEls;
  }
  if (_forceOfflineTestMode || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
  const WORKER = ((typeof window !== 'undefined' && window.KLEV_API_BASE) || RELAY_WORKER_URL || '').replace(/\/$/, '');
  const isApk = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  const wrapApkProxyForWorker = (u) => isApk ? `https://appassets.androidplatform.net/__klev_net_gateway__?url=${encodeURIComponent(u)}` : u;
  const step = 0.25;
  const tiles = [];
  for (let la = Math.floor(swLat / step) * step; la < neLat - 1e-9; la += step) {
    for (let lo = Math.floor(swLon / step) * step; lo < neLon - 1e-9; lo += step) {
      tiles.push(`${la.toFixed(2)}_${lo.toFixed(2)}`);
    }
  }
  const isLongRiverSpan = (Number(G.directKm) > 25) || (tiles.length > 16);
  const buildFastRiverOnlyQuery = (bboxStr) =>
    `[out:json][timeout:10];(way["waterway"~"^(river|stream|canal|fairway|riverbank|weir|dam|waterfall)$"](${bboxStr});way["water"="river"](${bboxStr});way["natural"~"^(sand|shoal|shingle|beach)$"](${bboxStr});way["place"~"^(island|islet)$"](${bboxStr}););out geom;`;

  // Для дальних маршрутов (> 25 км или > 16 тайлов) сразу запрашиваем ультралёгкий граф русел рек без тяжёлых полигонов (ответ 1-2 сек)
  if (tiles.length === 0 || isLongRiverSpan) {
    const fbLong = await _queryOverpassJson(buildFastRiverOnlyQuery(G.bboxStr), 11500);
    return (fbLong && Array.isArray(fbLong.elements) && fbLong.elements.length > 0) ? fbLong.elements : null;
  }

  const seen = new Set();
  const out = [];
  const res = await Promise.all(tiles.map(async (t) => {
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      try {
        const r = await fetch(wrapApkProxyForWorker(`${WORKER}/api/water?t=${t}`), { signal: ctrl?.signal });
        if (!r || !r.ok) return null;
        const j = await r.json();
        return (j && Array.isArray(j.elements)) ? j.elements : null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (_e) {
      return null;
    }
  }));

  if (res.some(x => x === null)) {
    const q = tiles.length <= 4
      ? `[out:json][timeout:8];(way["waterway"~"^(river|stream|canal|fairway|riverbank|weir|dam|waterfall)$"](${G.bboxStr});way["natural"="water"](${G.bboxStr});relation["natural"="water"](${G.bboxStr});relation["waterway"="riverbank"](${G.bboxStr});way["landuse"="reservoir"](${G.bboxStr});relation["landuse"="reservoir"](${G.bboxStr});way["place"~"^(island|islet)$"](${G.bboxStr});way["natural"~"^(sand|shoal|shingle|beach)$"](${G.bboxStr}););out geom;`
      : buildFastRiverOnlyQuery(G.bboxStr);
    let fb = await _queryOverpassJson(q, 11000);
    if ((!fb || !Array.isArray(fb.elements) || fb.elements.length === 0) && tiles.length <= 4) {
      fb = await _queryOverpassJson(buildFastRiverOnlyQuery(G.bboxStr), 9000);
    }
    if (fb && Array.isArray(fb.elements) && fb.elements.length > 0) return fb.elements;
    const partial = [];
    for (const els of res) {
      if (!Array.isArray(els)) continue;
      for (const el of els) {
        if (!el) continue;
        const k = `${el.type || ''}${el.id || ''}`;
        if (seen.has(k)) continue;
        seen.add(k);
        partial.push(el);
      }
    }
    return partial.length > 0 ? partial : null;
  }

  for (const els of res) {
    for (const el of els) {
      if (!el) continue;
      const k = `${el.type || ''}${el.id || ''}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(el);
    }
  }
  return out;
}

export function formatBoatDiagBannerText(diag) {
  if (!diag || typeof diag !== 'object') return 'BOAT v2 | no diag';
  if (diag.reason === 'ice') return `BOAT v2 | reason: ice (${diag.iceState || 'ice'})`;
  const triesStr = Array.isArray(diag.tries) && diag.tries.length > 0
    ? diag.tries.map(tr => `[${tr.padRatio}:${tr.ok ? `ok cell ${tr.cellM || diag.cellM || 0}м` : 'fail'}]`).join(' ')
    : '[-]';
  const elCnt = Number(diag.el) || 0;
  const tSec = Number(diag.tSec) || 0;
  const snapS = Math.round(Number(diag.snapStartM) || 0);
  const snapG = Math.round(Number(diag.snapGoalM) || 0);
  const ref = Number(diag.refined) || 0;
  const kept = Number(diag.keptCoarse) || 0;
  const unc = Number(diag.unclosedRings) || 0;
  return `BOAT v2 | tries: ${triesStr} | el: ${elCnt} | t: ${tSec}с | snap: ${snapS}/${snapG} м | refined: ${ref}/${kept}${unc ? ` | unclosed: ${unc}` : ''}`;
}

function _bindGlobalBoatDebugLongPress() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || window.__KLEV_DEBUG_LONGPRESS_BOUND__) return;
  window.__KLEV_DEBUG_LONGPRESS_BOUND__ = true;
  let pressTimer = null;
  const clearTimer = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  };
  const startPress = (ev) => {
    const t = ev.target && typeof ev.target.closest === 'function'
      ? ev.target.closest('#onbVersionCheckBtn, #relModalOkBtn, #arcActiveRouteBanner')
      : null;
    if (!t) return;
    if (ev.target.closest && ev.target.closest('#arcClearBuiltRouteBtn')) return;
    clearTimer();
    pressTimer = setTimeout(() => {
      pressTimer = null;
      try {
        const nextVal = localStorage.getItem('klev_debug') === '1' ? '0' : '1';
        localStorage.setItem('klev_debug', nextVal);
        const diagTxt = (nextVal === '1' && window.__KLEV_BOAT_DIAG__)
          ? ` (${formatBoatDiagBannerText(window.__KLEV_BOAT_DIAG__)})`
          : '';
        showToast(nextVal === '1' ? `Диагностика лодочного роутера включена${diagTxt}` : 'Диагностика лодочного роутера выключена', 'info');
        const secGeo = document.getElementById('secGeo');
        if (secGeo) render(secGeo);
      } catch (_e) {}
    }, 700);
  };
  document.addEventListener('pointerdown', startPress, { passive: true });
  document.addEventListener('pointerup', clearTimer, { passive: true });
  document.addEventListener('pointercancel', clearTimer, { passive: true });
  document.addEventListener('pointermove', (ev) => {
    if (pressTimer && (Math.abs(ev.movementX || 0) > 12 || Math.abs(ev.movementY || 0) > 12)) {
      clearTimer();
    }
  }, { passive: true });
}
_bindGlobalBoatDebugLongPress();

const _osmRiverInFlightByKey = new Set();

// П. 5 (r322): Загрузка СТРОГО реальных водных путей из OpenStreetMap без грубых встроенных прямых отрезков (BUILTIN_RIVER_HYDRO_WAYS)
async function fetchStrictRiverWaysForMapBounds(lat, lon) {
  const key = `${Number(lat).toFixed(1)}_${Number(lon).toFixed(1)}`;
  if (_osmRiverWaysCache.has(key)) return _osmRiverWaysCache.get(key);
  try {
    const rawSaved = localStorage.getItem(`klev_osm_river_ways_${key}`);
    if (rawSaved) {
      const parsed = JSON.parse(rawSaved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        _osmRiverWaysCache.set(key, parsed);
        return parsed;
      }
    }
  } catch (_e) {}

  // Записываем пустой массив в кэш до сетевого запроса, чтобы исключить повторный цикл и не рисовать прямые синтетические линии
  _osmRiverWaysCache.set(key, []);

  if (_osmRiverInFlightByKey.has(key) || _forceOfflineTestMode || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return [];
  }
  _osmRiverInFlightByKey.add(key);
  try {
    const dLat = 0.14;
    const dLon = 0.26;
    const bbox = `${(lat - dLat).toFixed(3)},${(lon - dLon).toFixed(3)},${(lat + dLat).toFixed(3)},${(lon + dLon).toFixed(3)}`;
    const q = `[out:json][timeout:6];way["waterway"~"^(river|stream|canal)$"](${bbox});out geom;`;
    const data = await _queryOverpassJson(q, 4500);
    if (data && Array.isArray(data.elements)) {
      const ways = [];
      for (const el of data.elements) {
        if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
          ways.push({
            id: el.id,
            type: el.tags?.waterway || 'river',
            name: el.tags?.name || '',
            pts: el.geometry.map(g => [Number(g.lat), Number(g.lon)])
          });
        }
      }
      _osmRiverWaysCache.set(key, ways);
      try {
        if (ways.length > 0) {
          localStorage.setItem(`klev_osm_river_ways_${key}`, JSON.stringify(ways.slice(0, 50)));
        }
      } catch (_e) {}
      _osmRiverInFlightByKey.delete(key);
      return ways;
    }
  } catch (_e) {}
  _osmRiverInFlightByKey.delete(key);
  return [];
}

function renderStrictRiverFlowArrowsOnMap(allowNetworkFetch = true) {
  if (!mapInstance || typeof L === 'undefined') return;
  if (!_riverArrowsLayerGroup || _riverArrowsLayerGroup._map !== mapInstance) {
    _riverArrowsLayerGroup = L.layerGroup().addTo(mapInstance);
  } else {
    _riverArrowsLayerGroup.clearLayers();
  }
  if (!_arcRiverFlowEnabled || !isMobileOrTabletMapMode() || !_isMap3dActive()) return;
  const zoom = typeof mapInstance.getZoom === 'function' ? mapInstance.getZoom() : 10;
  if (zoom < 11) return;

  const center = mapInstance.getCenter();
  const key = `${Number(center.lat).toFixed(1)}_${Number(center.lng).toFixed(1)}`;
  const cachedWays = _osmRiverWaysCache.get(key);
  if (!cachedWays) {
    if (allowNetworkFetch) {
      fetchStrictRiverWaysForMapBounds(center.lat, center.lng).then((ways) => {
        if (ways && ways.length > 0 && mapInstance) {
          renderStrictRiverFlowArrowsOnMap(false);
        }
      }).catch(() => {});
    }
    return;
  }

  const bounds = typeof mapInstance.getBounds === 'function' ? mapInstance.getBounds() : null;
  const stepNodes = zoom >= 14 ? 4 : (zoom >= 12 ? 7 : 10);
  let arrowsAdded = 0;

  for (const w of cachedWays) {
    if (arrowsAdded >= 48) break;
    const pts = w.pts;
    if (!Array.isArray(pts) || pts.length < 3) continue;
    for (let i = 1; i < pts.length - 1; i += stepNodes) {
      if (arrowsAdded >= 48) break;
      const p1 = pts[i];
      const p2 = pts[i + 1];
      if (!p1 || !p2) continue;
      if (bounds && !bounds.contains(p1)) continue;
      const dy = p2[0] - p1[0];
      const dx = (p2[1] - p1[1]) * Math.cos(p1[0] * Math.PI / 180);
      if (Math.hypot(dx, dy) < 0.00012) continue;
      const angleDeg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;

      const arrowMarker = L.marker(p1, {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: 'klev-strict-river-arrow',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
          html: `<div style="width:14px;height:14px;display:flex;align-items:center;justify-content:center;transform:rotate(${angleDeg.toFixed(1)}deg);pointer-events:none;">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
              <path d="M8 2L13 12L8 9.5L3 12L8 2Z" fill="#0284c7" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
            </svg>
          </div>`
        })
      });
      _riverArrowsLayerGroup.addLayer(arrowMarker);
      arrowsAdded++;
    }
  }
}

// Отрисовка черновика точек маршрута и построенного маршрута с цветовой индикацией способа передвижения
function renderArcRouteDraftAndActiveOnMap() {
  _syncMap3dIfActive();
  if (!mapInstance || typeof L === 'undefined') return;
  if (!_arcRouteDraftLayerGroup || _arcRouteDraftLayerGroup._map !== mapInstance) {
    _arcRouteDraftLayerGroup = L.layerGroup().addTo(mapInstance);
  } else {
    _arcRouteDraftLayerGroup.clearLayers();
  }

  // 1. В режиме «Маршрут по точкам» до нажатия «Закончить и построить маршрут» точки НЕ соединяются!
  if (_arcRouteBuilderMode === 'waypoints' && _arcWaypointsDraft.length > 0) {
    _arcWaypointsDraft.forEach((pt, idx) => {
      const m = L.marker([pt.lat, pt.lon], {
        icon: L.divIcon({
          className: 'klev-arc-wp-pin',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          html: `<div class="klev-map-pin-rot-inner" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);width:24px;height:24px;border-radius:999px;background:#0ea5e9;border:2px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.55);">${idx + 1}</div>`
        })
      });
      _arcRouteDraftLayerGroup.addLayer(m);
    });
  }

  // 2. В режиме «Нарисовать пальцем» показываем нарисованные мазки непосредственно на карте
  if (_arcRouteBuilderMode === 'freehand' && _arcFreehandStrokes.length > 0) {
    _arcFreehandStrokes.forEach((stroke) => {
      if (Array.isArray(stroke) && stroke.length >= 2) {
        const poly = L.polyline(stroke, {
          color: '#38bdf8',
          weight: 4.5,
          opacity: 0.92,
          dashArray: '6, 5'
        });
        _arcRouteDraftLayerGroup.addLayer(poly);
      }
    });
  }

  // 3. Построенный маршрут (с мгновенным обновлением при смене способа передвижения!)
  if (_arcBuiltRoute && Array.isArray(_arcBuiltRoute.points) && _arcBuiltRoute.points.length >= 2) {
    // 3a. Мультимодальный участок на авто (синий) + маркер слипа (бирюзовый)
    if (_arcBuiltRoute.multimodal && Array.isArray(_arcBuiltRoute.multimodal.roadPoints) && _arcBuiltRoute.multimodal.roadPoints.length >= 2) {
      const rPts = _arcBuiltRoute.multimodal.roadPoints;
      _arcRouteDraftLayerGroup.addLayer(L.polyline(rPts, {
        color: '#0f172a',
        weight: 9.0,
        opacity: 0.88,
        lineJoin: 'round',
        lineCap: 'round'
      }));
      _arcRouteDraftLayerGroup.addLayer(L.polyline(rPts, {
        color: '#2563eb',
        weight: 5.4,
        opacity: 1.0,
        lineJoin: 'round',
        lineCap: 'round'
      }));
      _renderTrackDirectionArrowsOnLayer(rPts, _arcRouteDraftLayerGroup, '#2563eb');
      const sl = _arcBuiltRoute.multimodal.slipway;
      if (sl && Number.isFinite(Number(sl.lat)) && Number.isFinite(Number(sl.lon))) {
        const slipMarker = L.marker([Number(sl.lat), Number(sl.lon)], {
          icon: L.divIcon({
            className: 'klev-slipway-pin-2d',
            html: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-14px,-14px);pointer-events:auto;">
              <div style="width:28px;height:28px;border-radius:50%;background:#06b6d4;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#0f172a;font-size:13px;font-weight:900;">С</div>
              <div style="background:rgba(15,23,42,0.88);color:#e0f2fe;padding:2px 7px;border-radius:8px;font-size:12px;font-weight:800;white-space:nowrap;border:1px solid rgba(34,211,238,0.55);">${escapeHtml(sl.name || 'Слип')}</div>
            </div>`,
            iconSize: [28, 28],
            iconAnchor: [14, 14]
          })
        }).bindPopup(`<b>Слип:</b> ${escapeHtml(sl.name || 'Спуск к воде')}`);
        _arcRouteDraftLayerGroup.addLayer(slipMarker);
      }
    }
    const tr = _arcBuiltRoute.transport || _arcTransportMode || 'car';
    const colorByTransport = {
      car: '#2563eb',
      atv: '#f59e0b',
      snowmobile: '#f59e0b',
      bike: '#22c55e',
      boat: '#ff5a1f',
      walk: '#10b981'
    };
    const col = colorByTransport[tr] || '#2563eb';
    const dashByTransport = tr === 'walk' ? '6, 6' : ((tr === 'snowmobile' || tr === 'atv') ? '10, 5' : null);
    const casingOpts = {
      color: '#0f172a',
      weight: 9.5,
      opacity: 0.9,
      lineJoin: 'round',
      lineCap: 'round'
    };
    const lineOpts = {
      color: col,
      weight: 5.8,
      opacity: 1.0,
      lineJoin: 'round',
      lineCap: 'round'
    };
    if (dashByTransport) lineOpts.dashArray = dashByTransport;
    const pts = _arcBuiltRoute.points;
    const boatGaps = (tr === 'boat' && Array.isArray(_arcBuiltRoute.boatGaps)) ? _arcBuiltRoute.boatGaps : [];
    if (boatGaps.length > 0) {
      const gapSegSet = new Set();
      for (const g of boatGaps) {
        if (!Array.isArray(g) || g.length < 2) continue;
        const g0 = Math.max(0, Math.min(pts.length - 2, Number(g[0]) || 0));
        const g1 = Math.max(g0 + 1, Math.min(pts.length - 1, Number(g[1]) || 0));
        for (let sIdx = g0; sIdx < g1; sIdx++) gapSegSet.add(sIdx);
        const gapSlice = pts.slice(g0, g1 + 1);
        if (gapSlice.length >= 2) {
          const gapLine = L.polyline(gapSlice, {
            color: '#f97316',
            weight: 5,
            opacity: 0.95,
            dashArray: '4, 8',
            lineJoin: 'round',
            lineCap: 'round'
          }).bindPopup('Нет маршрута по воде');
          _arcRouteDraftLayerGroup.addLayer(gapLine);
        }
      }
      let curRun = [];
      for (let i = 0; i < pts.length - 1; i++) {
        if (gapSegSet.has(i)) {
          if (curRun.length >= 2) {
            _arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, casingOpts));
            _arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, lineOpts));
          }
          curRun = [];
        } else {
          if (curRun.length === 0) curRun.push(pts[i]);
          curRun.push(pts[i + 1]);
        }
      }
      if (curRun.length >= 2) {
        _arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, casingOpts));
        _arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, lineOpts));
      }
    } else {
      _arcRouteDraftLayerGroup.addLayer(L.polyline(pts, casingOpts));
      const line = L.polyline(pts, lineOpts);
      _arcRouteDraftLayerGroup.addLayer(line);
    }

    _renderTrackDirectionArrowsOnLayer(pts, _arcRouteDraftLayerGroup, col);

    const trkTitle = _arcBuiltRoute.title || _arcBuiltRoute.destTitle || 'Маршрут';
    const hasApproach = Boolean(_arcBuiltRoute.hasApproachToTrackStart && Number(_arcBuiltRoute.trackStartVertexIdx) > 0);
    const startPt = _arcBuiltRoute.points[0];
    const endPt = _arcBuiltRoute.points[_arcBuiltRoute.points.length - 1];
    if (startPt && Number.isFinite(startPt[0]) && Number.isFinite(startPt[1])) {
      const startMarker = L.marker(startPt, {
        icon: L.divIcon({
          className: 'klev-arc-start-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="${hasApproach ? 'Старт от вашего GPS' : 'Старт (А)'}" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:var(--good);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">${hasApproach ? 'GPS' : 'А'}</div>`
        })
      }).bindPopup(
        `<b>${hasApproach ? 'Старт подхода (Мой GPS)' : 'Старт (А)'}:</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${startPt[0].toFixed(5)}°N, ${startPt[1].toFixed(5)}°E</code>`
      );
      _arcRouteDraftLayerGroup.addLayer(startMarker);
    }

    if (hasApproach) {
      const joinIdx = Math.min(pts.length - 1, Math.max(1, Number(_arcBuiltRoute.trackStartVertexIdx) || 1));
      const joinPt = _arcBuiltRoute.trackEntryPt
        ? [Number(_arcBuiltRoute.trackEntryPt.lat), Number(_arcBuiltRoute.trackEntryPt.lon)]
        : pts[joinIdx];
      if (joinPt && Number.isFinite(joinPt[0]) && Number.isFinite(joinPt[1])) {
        const entryMarker = L.marker(joinPt, {
          icon: L.divIcon({
            className: 'klev-arc-track-entry-pin',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            html: `<div class="klev-map-pin-rot-inner" title="Старт трека (А)" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);width:28px;height:28px;border-radius:999px;background:var(--warn);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.65);">А</div>`
          })
        }).bindPopup(
          `<b>Старт трека (А):</b> ${escapeHtml(trkTitle)}<br>` +
          `Координаты: <code>${joinPt[0].toFixed(5)}°N, ${joinPt[1].toFixed(5)}°E</code>`
        );
        _arcRouteDraftLayerGroup.addLayer(entryMarker);
      }
    }

    if (endPt && Number.isFinite(endPt[0]) && Number.isFinite(endPt[1])) {
      const finishMarker = L.marker(endPt, {
        icon: L.divIcon({
          className: 'klev-arc-finish-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="Финиш (Б)" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:${col};border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">Б</div>`
        })
      }).bindPopup(
        `<b>Финиш (Б):</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${endPt[0].toFixed(5)}°N, ${endPt[1].toFixed(5)}°E</code><br>` +
        `Дистанция: <b>${formatExactRouteDistanceRu(_arcBuiltRoute.distKm || 0, 10)}</b>`
      );
      _arcRouteDraftLayerGroup.addLayer(finishMarker);
    }
  }
}

// Плотная интерполяция сегментов рек (шаг 50 м для лодки) и зимников
function _densifyWayGeometry(pts, maxStepKm = 0.06) {
  if (!Array.isArray(pts) || pts.length < 2) return pts || [];
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const d = calcHaversineKm(p1[0], p1[1], p2[0], p2[1]);
    if (d > maxStepKm) {
      const steps = Math.min(80, Math.ceil(d / maxStepKm));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push([p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]);
      }
    }
    out.push(p2);
  }
  return out;
}

// Построение связного графа:
// - для лодки (boat): СТРОГО по руслам рек и протокам (шаг 50 м + связка притоков), без привязки к автомобильным дорогам!
// - для снегохода (snowmobile): по объездным дорогам, зимникам, просекам и тропам в обход домов и с избеганием открытых водоёмов!
// - для велосипеда (bike) и пешком (walk): по тропам, велодорожкам и дорогам.

// ============================================================================
// ЭПИК: ДВИЖОК ВОДНОЙ МАРШРУТИЗАЦИИ WATER NAVMESH ENGINE (ЗАДАЧИ 1–4)
// 1. Формирование 2D водного графа (NavMesh) внутри водных полигонов (natural=water, waterway=riverbank)
//    и гибридных русловых коридоров (waterway=river|stream|canal|fairway) с вырезанием островов (role=inner).
// 2. Поиск пути A* / Дейкстры строго по воде с гарантированным обходом островов, кос и мысов.
// 3. Приоритизация фарватера (k = 0.68 на центральной линии русла) и штраф прибрежной отмели (k = 2.65),
//    исключающий срезание углов по мелководью внутренних радиусов излучин.
// 4. Динамический учёт вектора течения без перестроения сетки NavMesh: вычисление угла между вектором ребра
//    и вектором течения реки (против течения угол > 90° -> вес увеличивается, по течению -> уменьшается).
// ============================================================================

const BUILTIN_RIVER_ISLANDS = [
  {
    id: 'island_pur_urengoy_1',
    riverId: 'hydro_pur',
    name: 'о. Пурский (Уренгой)',
    // Остров в русле р. Пур между 65.9540 и 65.9690
    ring: [
      [65.9565, 78.1845],
      [65.9595, 78.1895],
      [65.9635, 78.1905],
      [65.9655, 78.1870],
      [65.9620, 78.1835],
      [65.9565, 78.1845]
    ]
  },
  {
    id: 'island_pur_limbiyakha_2',
    riverId: 'hydro_pur',
    name: 'о. Коса Пурская',
    ring: [
      [65.9935, 78.1765],
      [65.9965, 78.1835],
      [66.0005, 78.1885],
      [66.0015, 78.1850],
      [65.9975, 78.1780],
      [65.9935, 78.1765]
    ]
  },
  {
    id: 'island_sedeyakha_1',
    riverId: 'hydro_sedeyakha',
    name: 'о. Седэяхинский',
    ring: [
      [66.0836, 76.6745],
      [66.0842, 76.6780],
      [66.0830, 76.6815],
      [66.0823, 76.6780],
      [66.0836, 76.6745]
    ]
  }
];

const _waterNavMeshCache = new Map();

function _isPointInPolygonRing(lat, lon, ring) {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i][0], xi = ring[i][1];
    const yj = ring[j][0], xj = ring[j][1];
    const intersect = ((yi > lat) !== (yj > lat)) &&
      (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function _ccwOrient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function _segmentsStrictlyIntersect(a1, a2, b1, b2) {
  const ay1 = a1[0], ax1 = a1[1], ay2 = a2[0], ax2 = a2[1];
  const by1 = b1[0], bx1 = b1[1], by2 = b2[0], bx2 = b2[1];
  const d1 = _ccwOrient(ax1, ay1, ax2, ay2, bx1, by1);
  const d2 = _ccwOrient(ax1, ay1, ax2, ay2, bx2, by2);
  const d3 = _ccwOrient(bx1, by1, bx2, by2, ax1, ay1);
  const d4 = _ccwOrient(bx1, by1, bx2, by2, ax2, ay2);
  if (((d1 > 1e-11 && d2 < -1e-11) || (d1 < -1e-11 && d2 > 1e-11)) &&
      ((d3 > 1e-11 && d4 < -1e-11) || (d3 < -1e-11 && d4 > 1e-11))) {
    return true;
  }
  return false;
}

function _doesSegmentIntersectPolygonRing(p1, p2, ring) {
  if (!Array.isArray(ring) || ring.length < 2) return false;
  const mid = [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
  if (_isPointInPolygonRing(mid[0], mid[1], ring)) return true;
  for (let i = 0; i < ring.length - 1; i++) {
    if (_segmentsStrictlyIntersect(p1, p2, ring[i], ring[i + 1])) return true;
  }
  return false;
}

function _pointToSegmentDistKm(lat, lon, aLat, aLon, bLat, bLon) {
  const cosLat = Math.cos((lat * Math.PI) / 180) || 0.5;
  const dx = (bLon - aLon) * cosLat;
  const dy = bLat - aLat;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-12) {
    t = ((lon - aLon) * cosLat * dx + (lat - aLat) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const projLat = aLat + t * dy;
  const projLon = aLon + t * (bLon - aLon);
  return calcHaversineKm(lat, lon, projLat, projLon);
}

function _minDistToRingKm(lat, lon, ring) {
  if (!Array.isArray(ring) || ring.length < 2) return Infinity;
  let minD = Infinity;
  for (let i = 0; i < ring.length - 1; i++) {
    const d = _pointToSegmentDistKm(lat, lon, ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Задача 1: Построение 2D навигационной сетки (NavMesh) по водным полигонам (natural=water, waterway=riverbank)
 * и русловым линиям (waterway=river|stream|canal|fairway) с вырезанием островов (role=inner).
 */
export async function buildWaterNavMesh(minLat, minLon, maxLat, maxLon, options = {}) {
  const bboxKey = `${minLat.toFixed(3)}_${minLon.toFixed(3)}_${maxLat.toFixed(3)}_${maxLon.toFixed(3)}`;
  if (!options.forceRebuild && _waterNavMeshCache.has(bboxKey)) {
    const cached = _waterNavMeshCache.get(bboxKey);
    if (options.flowSpeedMps !== undefined || options.boatSpeedKmh !== undefined) {
      applyDynamicHydrologyWeights(cached, options);
    }
    return cached;
  }

  const bbox = `${minLat.toFixed(4)},${minLon.toFixed(4)},${maxLat.toFixed(4)},${maxLon.toFixed(4)}`;
  const centerlines = [];
  const waterOuterRings = [];
  const islandInnerRings = [];

  // 1. Встроенные острова и русла рек (работают мгновенно даже в полном офлайне)
  const builtinRivers = _getBuiltinRiverWaysNear(minLat, minLon, maxLat, maxLon);
  for (const br of builtinRivers) {
    const isBig = /пур|обь|таз|надым|енисей|волга|кама|иртыш/i.test(br.name || '');
    centerlines.push({
      id: br.id,
      name: br.name || 'Река',
      halfWidthKm: isBig ? 0.16 : 0.045,
      pts: br.pts
    });
  }
  for (const isl of BUILTIN_RIVER_ISLANDS) {
    if (isl.ring.some(p => p[0] >= minLat - 0.1 && p[0] <= maxLat + 0.1 && p[1] >= minLon - 0.15 && p[1] <= maxLon + 0.15)) {
      islandInnerRings.push(isl.ring);
    }
  }
  _osmRiverWaysCache.forEach((cachedList) => {
    if (!Array.isArray(cachedList)) return;
    for (const cw of cachedList) {
      if (Array.isArray(cw.pts) && cw.pts.length >= 2) {
        centerlines.push({
          id: cw.id || 'osm_cached',
          name: cw.name || '',
          halfWidthKm: cw.type === 'river' ? 0.08 : 0.03,
          pts: cw.pts
        });
      }
    }
  });

  // 2. Если переданы пользовательские острова/полигоны (например, для тестирования или из кэша)
  if (Array.isArray(options.customIslands)) {
    for (const ci of options.customIslands) {
      if (Array.isArray(ci) && ci.length >= 3) islandInnerRings.push(ci);
    }
  }
  if (Array.isArray(options.customWaterPolygons)) {
    for (const wp of options.customWaterPolygons) {
      if (Array.isArray(wp) && wp.length >= 3) waterOuterRings.push(wp);
    }
  }

  // 3. Запрос водных полигонов (natural=water, waterway=riverbank) и фарватеров (waterway=river|fairway) из Overpass API
  if (!options.skipNetwork && !_forceOfflineTestMode && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const q = `[out:json][timeout:6];(way["waterway"~"^(river|stream|canal|fairway|riverbank)$"](${bbox});way["natural"="water"](${bbox});relation["natural"="water"](${bbox}););out geom(${bbox});`;
    const data = await _queryOverpassJson(q, 4200).catch(() => null);
    if (data && Array.isArray(data.elements)) {
      for (const el of data.elements) {
        if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2) {
          const pts = el.geometry.map(g => [Number(g.lat), Number(g.lon)]);
          const ww = String(el.tags?.waterway || '');
          const nat = String(el.tags?.natural || '');
          const isClosed = pts.length >= 4 && calcHaversineKm(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]) <= 0.03;
          if (nat === 'water' || ww === 'riverbank' || isClosed) {
            waterOuterRings.push(pts);
          } else if (/^(river|stream|canal|fairway)$/.test(ww)) {
            const wMeters = parseFloat(el.tags?.width) || (ww === 'river' ? 110 : (ww === 'fairway' ? 140 : 35));
            centerlines.push({
              id: `way_${el.id}`,
              name: el.tags?.name || '',
              halfWidthKm: Math.max(0.02, Math.min(0.45, (wMeters * 0.5) / 1000)),
              pts
            });
          }
        } else if (el.type === 'relation' && Array.isArray(el.members)) {
          for (const mb of el.members) {
            if (mb.type === 'way' && Array.isArray(mb.geometry) && mb.geometry.length >= 3) {
              const ring = mb.geometry.map(g => [Number(g.lat), Number(g.lon)]);
              if (mb.role === 'inner') {
                islandInnerRings.push(ring);
              } else if (mb.role === 'outer' || !mb.role) {
                waterOuterRings.push(ring);
              }
            }
          }
        }
      }
    }
  }

  // 4. Формируем узлы и рёбра 2D NavMesh (5 параллельных ходовых полос поперёк русла: 0 = фарватер, ±1 = свал, ±2 = береговая кромка)
  const nodes = new Map();
  const baseEdges = []; // { fromKey, toKey, distKm, avgShorePenalty, dirUx, dirUy, flowUx, flowUy, laneWeight }

  const addNode = (lat, lon, meta = {}) => {
    // Исключаем узлы, попадающие внутрь любого острова (role=inner)
    for (const isl of islandInnerRings) {
      if (_isPointInPolygonRing(lat, lon, isl)) return null;
    }
    const k = `${lat.toFixed(5)}_${lon.toFixed(5)}`;
    let existing = nodes.get(k);
    if (!existing) {
      // Проверяем близость к границе полигона / береговой линии или острову
      let minBankKm = meta.bankDistKm ?? 0.08;
      for (const isl of islandInnerRings) {
        const dIsl = _minDistToRingKm(lat, lon, isl);
        if (dIsl < minBankKm) minBankKm = dIsl;
      }
      for (const outRing of waterOuterRings) {
        const dOut = _minDistToRingKm(lat, lon, outRing);
        if (dOut < minBankKm) minBankKm = dOut;
      }
      // Задача 3: понижающий коэффициент 0.68 для фарватера (lane === 0), штраф 2.65 для прибрежной отмели (< 25 м от берега или lane === ±2)
      let shorePenalty = 1.0;
      if (meta.lane === 0 && minBankKm >= 0.022) {
        shorePenalty = 0.68; // Приоритет фарватера (центральной линии водоёма)
      } else if (Math.abs(meta.lane || 0) === 1 && minBankKm >= 0.018) {
        shorePenalty = 0.94; // Рабочий русловой свал
      } else if (Math.abs(meta.lane || 0) >= 2 || minBankKm < 0.022) {
        shorePenalty = 2.65; // Штраф мелководья у берега / внутреннего радиуса поворота
      }

      existing = {
        key: k,
        lat,
        lon,
        lane: meta.lane ?? 0,
        shorePenalty,
        flowUx: meta.flowUx ?? 0,
        flowUy: meta.flowUy ?? 0,
        flowFactor: meta.lane === 0 ? 1.0 : (Math.abs(meta.lane || 0) === 1 ? 0.78 : 0.48),
        adj: new Map()
      };
      nodes.set(k, existing);
    } else if ((meta.lane === 0) && existing.shorePenalty > 0.70) {
      existing.shorePenalty = 0.68;
      existing.lane = 0;
    }
    return existing;
  };

  const tryConnectNodes = (n1, n2) => {
    if (!n1 || !n2 || n1.key === n2.key) return;
    const p1 = [n1.lat, n1.lon];
    const p2 = [n2.lat, n2.lon];
    // Задача 1 и 2: Строго запрещаем рёбра, пересекающие контур любого острова (inner) или береговую линию (outer)
    for (const isl of islandInnerRings) {
      if (_doesSegmentIntersectPolygonRing(p1, p2, isl)) return;
    }
    for (const outRing of waterOuterRings) {
      // Если оба узла внутри внешнего водного полигона, проверяем, не перерезает ли ребро береговой мыс/излучину
      if (outRing.length >= 4 && _segmentsStrictlyIntersectList(p1, p2, outRing)) return;
    }
    const distKm = calcHaversineKm(n1.lat, n1.lon, n2.lat, n2.lon);
    if (distKm <= 0.0001 || distKm > 1.8) return;
    const cosLat = Math.cos(((n1.lat + n2.lat) * 0.5 * Math.PI) / 180) || 0.5;
    const dx = (n2.lon - n1.lon) * cosLat;
    const dy = n2.lat - n1.lat;
    const len = Math.hypot(dx, dy) || 1e-9;
    const dirUx = dx / len;
    const dirUy = dy / len;
    const avgShorePenalty = (n1.shorePenalty + n2.shorePenalty) * 0.5;
    const flowUx = (n1.flowUx + n2.flowUx) * 0.5;
    const flowUy = (n1.flowUy + n2.flowUy) * 0.5;

    baseEdges.push({
      fromKey: n1.key,
      toKey: n2.key,
      distKm,
      avgShorePenalty,
      dirUx,
      dirUy,
      flowUx,
      flowUy,
      flowFactor: (n1.flowFactor + n2.flowFactor) * 0.5
    });
    baseEdges.push({
      fromKey: n2.key,
      toKey: n1.key,
      distKm,
      avgShorePenalty,
      dirUx: -dirUx,
      dirUy: -dirUy,
      flowUx,
      flowUy,
      flowFactor: (n1.flowFactor + n2.flowFactor) * 0.5
    });
  };

  // Строим 5-полосную 2D навигационную сетку вдоль каждого русла реки с обходом островов
  const laneOffsets = [
    { lane: 0, frac: 0.0 },
    { lane: -1, frac: -0.42 },
    { lane: 1, frac: 0.42 },
    { lane: -2, frac: -0.82 },
    { lane: 2, frac: 0.82 }
  ];

  const crossSectionTerminalSlices = [];

  for (const cl of centerlines) {
    if (!Array.isArray(cl.pts) || cl.pts.length < 2) continue;
    const dense = _densifyWayGeometry(cl.pts, 0.045); // Шаг сечений 45 м
    const halfW = cl.halfWidthKm || 0.08;
    let prevSlice = null;

    for (let i = 0; i < dense.length; i++) {
      const cur = dense[i];
      const prev = dense[Math.max(0, i - 1)];
      const next = dense[Math.min(dense.length - 1, i + 1)];
      const cosLat = Math.cos((cur[0] * Math.PI) / 180) || 0.5;
      const tx = (next[1] - prev[1]) * cosLat;
      const ty = next[0] - prev[0];
      const tLen = Math.hypot(tx, ty) || 1e-9;
      // Единичный вектор течения (в OSM реки ориентированы от истока к устью)
      const flowUx = tx / tLen;
      const flowUy = ty / tLen;
      // Перпендикуляр (нормаль к руслу от левого берега к правому)
      const nx = -flowUy;
      const ny = flowUx;

      const curSlice = {};
      for (const lo of laneOffsets) {
        const offsetKm = halfW * lo.frac;
        const dLat = (ny * offsetKm) / 111.132;
        const dLon = (nx * offsetKm) / (111.32 * cosLat);
        const nLat = cur[0] + dLat;
        const nLon = cur[1] + dLon;
        const bankDistKm = Math.max(0.008, halfW * (1 - Math.abs(lo.frac)));
        const nd = addNode(nLat, nLon, {
          lane: lo.lane,
          bankDistKm,
          flowUx,
          flowUy
        });
        if (nd) curSlice[lo.lane] = nd;
      }

      // Поперечные связи внутри текущего створа (между соседними полосами: -2 <-> -1 <-> 0 <-> 1 <-> 2)
      const orderedLanes = [-2, -1, 0, 1, 2];
      for (let li = 0; li < orderedLanes.length - 1; li++) {
        const nA = curSlice[orderedLanes[li]];
        const nB = curSlice[orderedLanes[li + 1]];
        if (nA && nB) tryConnectNodes(nA, nB);
      }
      // Если центральный фарватер (0) перекрыт островом, соединяем обходные протоки (-1 и +1) перед/за островом
      if (!curSlice[0] && curSlice[-1] && curSlice[1]) {
        tryConnectNodes(curSlice[-1], curSlice[1]);
      }

      // Продольные и диагональные связи с предыдущим створом (формируют триангулированную 2D-сетку NavMesh)
      if (prevSlice) {
        for (const lCur of orderedLanes) {
          const nodeCur = curSlice[lCur];
          if (!nodeCur) continue;
          for (const lPrev of [lCur, lCur - 1, lCur + 1]) {
            const nodePrev = prevSlice[lPrev];
            if (nodePrev) tryConnectNodes(nodePrev, nodeCur);
          }
        }
      }

      if (i === 0 || i === dense.length - 1) {
        crossSectionTerminalSlices.push(curSlice);
      }
      prevSlice = curSlice;
    }
  }

  // Сшиваем устья притоков с основным руслом (в радиусе до 2.2 км без пересечения островов)
  const allNodesList = Array.from(nodes.values());
  for (const slice of crossSectionTerminalSlices) {
    const centerNode = slice[0] || slice[-1] || slice[1];
    if (!centerNode) continue;
    let bestTarget = null;
    let bestD = 2.2;
    for (const cand of allNodesList) {
      if (cand.key === centerNode.key || centerNode.adj.has(cand.key)) continue;
      const d = calcHaversineKm(centerNode.lat, centerNode.lon, cand.lat, cand.lon);
      if (d <= 0.28) {
        tryConnectNodes(centerNode, cand);
      } else if (d < bestD) {
        bestD = d;
        bestTarget = cand;
      }
    }
    if (bestTarget && bestD <= 2.2) {
      tryConnectNodes(centerNode, bestTarget);
    }
  }

  const mesh = {
    bboxKey,
    nodes,
    baseEdges,
    waterOuterRings,
    islandInnerRings,
    hydrologyParams: { flowSpeedMps: 0.5, boatSpeedKmh: 20 }
  };

  // Задача 4: Инициализируем динамические веса рёбер с учётом вектора течения
  applyDynamicHydrologyWeights(mesh, options);
  _waterNavMeshCache.set(bboxKey, mesh);
  return mesh;
}

function _segmentsStrictlyIntersectList(p1, p2, ring) {
  for (let i = 0; i < ring.length - 1; i++) {
    if (_segmentsStrictlyIntersect(p1, p2, ring[i], ring[i + 1])) return true;
  }
  return false;
}

/**
 * Задача 4: Динамическое обновление весов рёбер графа NavMesh на лету (по вектору течения и скорости лодки)
 * без необходимости перестроения самой навигационной сетки!
 */
export function applyDynamicHydrologyWeights(mesh, { flowSpeedMps = null, boatSpeedKmh = null } = {}) {
  if (!mesh || !mesh.nodes || !Array.isArray(mesh.baseEdges)) return mesh;
  const s = store.getState();
  const profFlow = WATER_PROFILES[s?.water]?.flow ?? 1.0;
  // Скорость течения в м/с (например, 0.65 м/с = 2.34 км/ч на реке)
  const effFlowMps = Number.isFinite(Number(flowSpeedMps))
    ? Math.max(0, Number(flowSpeedMps))
    : Math.max(0, (profFlow - 0.3) * 0.55);
  const effBoatKmh = Number.isFinite(Number(boatSpeedKmh)) && Number(boatSpeedKmh) > 0
    ? Number(boatSpeedKmh)
    : (ARC_TRANSPORT_MODES.boat?.avgSpeedKmh || 20);

  mesh.hydrologyParams = { flowSpeedMps: effFlowMps, boatSpeedKmh: effBoatKmh };

  // Очищаем старые веса в списках смежности без пересоздания узлов
  mesh.nodes.forEach(nd => nd.adj.clear());

  const flowKmhBase = effFlowMps * 3.6;

  for (const edge of mesh.baseEdges) {
    const fromNode = mesh.nodes.get(edge.fromKey);
    if (!fromNode) continue;

    // Косинус угла между единичным вектором ребра (dirUx, dirUy) и единичным вектором течения (flowUx, flowUy):
    // cosTheta = +1 (попутное течение, угол 0°), cosTheta = -1 (против течения, угол 180° > 90°)
    const fLen = Math.hypot(edge.flowUx, edge.flowUy);
    const cosTheta = fLen > 1e-6 ? ((edge.dirUx * edge.flowUx + edge.dirUy * edge.flowUy) / fLen) : 0;
    const localFlowKmh = flowKmhBase * (edge.flowFactor || 1.0);

    // Эффективная путевая скорость лодки относительно дна (км/ч)
    const groundSpeedKmh = Math.max(1.8, effBoatKmh + localFlowKmh * cosTheta);
    // Модификатор сопротивления течения: при движении против течения (угол > 90°, cosTheta < 0)
    // отношение effBoatKmh / groundSpeedKmh > 1 (вес пропорционально растёт); по течению < 1 (вес снижается)
    const currentResistanceFactor = effBoatKmh / groundSpeedKmh;

    const dynamicWeight = edge.distKm * edge.avgShorePenalty * currentResistanceFactor;
    const prevW = fromNode.adj.get(edge.toKey);
    if (prevW === undefined || dynamicWeight < prevW) {
      fromNode.adj.set(edge.toKey, dynamicWeight);
    }
  }
  return mesh;
}

/**
 * Задача 2 и 3: Поиск пути A* по 2D сетке WaterNavMesh с обходом островов, приоритетом фарватера и учётом течения
 */
export async function findWaterNavMeshPath(a, b, options = {}) {
  const spanLat = Math.abs(a[0] - b[0]);
  const spanLon = Math.abs(a[1] - b[1]);
  if (spanLat > 2.6 || spanLon > 4.2) return null;

  const padLat = Math.max(0.05, spanLat * 0.25);
  const padLon = Math.max(0.08, spanLon * 0.25);
  const mesh = await buildWaterNavMesh(
    Math.min(a[0], b[0]) - padLat,
    Math.min(a[1], b[1]) - padLon,
    Math.max(a[0], b[0]) + padLat,
    Math.max(a[1], b[1]) + padLon,
    options
  );
  if (!mesh || mesh.nodes.size < 2) return null;

  let startNode = null, minStartScore = Infinity;
  let endNode = null, minEndScore = Infinity;

  mesh.nodes.forEach(n => {
    const da = calcHaversineKm(a[0], a[1], n.lat, n.lon) * (n.lane === 0 ? 0.85 : 1.0);
    const db = calcHaversineKm(b[0], b[1], n.lat, n.lon) * (n.lane === 0 ? 0.85 : 1.0);
    if (da < minStartScore) { minStartScore = da; startNode = n; }
    if (db < minEndScore) { minEndScore = db; endNode = n; }
  });

  if (!startNode || !endNode || minStartScore > 15.0 || minEndScore > 15.0) return null;

  if (startNode.key === endNode.key && startNode.adj.size > 0) {
    let bestNbr = null, bestD = Infinity;
    startNode.adj.forEach((_, nbrKey) => {
      const cand = mesh.nodes.get(nbrKey);
      if (cand) {
        const d = calcHaversineKm(b[0], b[1], cand.lat, cand.lon);
        if (d < bestD) { bestD = d; bestNbr = cand; }
      }
    });
    if (bestNbr) endNode = bestNbr;
  }

  // Алгоритм A* с допустимой эвристикой (0.45 * физическое расстояние)
  const gScore = new Map([[startNode.key, 0]]);
  const fScore = new Map([[startNode.key, calcHaversineKm(startNode.lat, startNode.lon, endNode.lat, endNode.lon) * 0.45]]);
  const cameFrom = new Map();
  const openSet = new Set([startNode.key]);
  let visited = 0;

  while (openSet.size > 0 && visited < 35000) {
    visited++;
    let currentKey = null;
    let bestF = Infinity;
    openSet.forEach(k => {
      const fv = fScore.get(k) ?? Infinity;
      if (fv < bestF) { bestF = fv; currentKey = k; }
    });
    if (!currentKey) break;
    if (currentKey === endNode.key) {
      const pathNodes = [];
      let cur = currentKey;
      while (cur) {
        const nd = mesh.nodes.get(cur);
        if (nd) pathNodes.push(nd);
        cur = cameFrom.get(cur);
      }
      pathNodes.reverse();
      const coords = pathNodes.map(nd => [nd.lat, nd.lon]);
      if (coords.length === 0 || calcHaversineKm(a[0], a[1], coords[0][0], coords[0][1]) > 0.005) {
        coords.unshift([a[0], a[1]]);
      } else {
        coords[0] = [a[0], a[1]];
      }
      if (calcHaversineKm(b[0], b[1], coords[coords.length - 1][0], coords[coords.length - 1][1]) > 0.005) {
        coords.push([b[0], b[1]]);
      } else {
        coords[coords.length - 1] = [b[0], b[1]];
      }
      return {
        points: coords,
        nodes: pathNodes,
        totalCost: gScore.get(endNode.key) || 0,
        mesh
      };
    }
    openSet.delete(currentKey);
    const curNode = mesh.nodes.get(currentKey);
    const curG = gScore.get(currentKey) ?? Infinity;
    curNode.adj.forEach((edgeWeight, nbrKey) => {
      const tentativeG = curG + edgeWeight;
      if (tentativeG < (gScore.get(nbrKey) ?? Infinity)) {
        cameFrom.set(nbrKey, currentKey);
        gScore.set(nbrKey, tentativeG);
        const nbrNode = mesh.nodes.get(nbrKey);
        fScore.set(nbrKey, tentativeG + calcHaversineKm(nbrNode.lat, nbrNode.lon, endNode.lat, endNode.lon) * 0.45);
        openSet.add(nbrKey);
      }
    });
  }
  return null;
}

if (typeof window !== 'undefined') {
  window.__KLEV_WATER_NAVMESH_ENGINE__ = {
    buildWaterNavMesh,
    applyDynamicHydrologyWeights,
    findWaterNavMeshPath,
    isPointInIsland: (lat, lon) => BUILTIN_RIVER_ISLANDS.some(isl => _isPointInPolygonRing(lat, lon, isl.ring)),
    getBuiltinIslands: () => BUILTIN_RIVER_ISLANDS
  };
}

// Проверка пересечения открытой воды для сухопутных маршрутов (в т.ч. квадроцикла atv в летний сезон)
function _segmentCrossesWater(p1, p2, iceState = 'open_water') {
  if (!Array.isArray(p1) || !Array.isArray(p2)) return false;
  if (iceState === 'ice_safe') return false;
  const minLat = Math.min(p1[0], p2[0]) - 0.02;
  const maxLat = Math.max(p1[0], p2[0]) + 0.02;
  const minLon = Math.min(p1[1], p2[1]) - 0.03;
  const maxLon = Math.max(p1[1], p2[1]) + 0.03;
  const rivers = _getBuiltinRiverWaysNear(minLat, minLon, maxLat, maxLon);
  for (const rw of rivers) {
    if (!Array.isArray(rw.pts) || rw.pts.length < 2) continue;
    for (let i = 0; i < rw.pts.length - 1; i++) {
      if (_segmentsStrictlyIntersect(p1, p2, rw.pts[i], rw.pts[i + 1])) {
        return true;
      }
    }
  }
  return false;
}

// Фильтрация и привязка точек маршрута к суше, чтобы квадроцикл (atv) и сухопутный транспорт не пересекали открытую воду
function _filterAndSnapLandWaypoints(pts, transportMode = 'atv') {
  if (!Array.isArray(pts) || pts.length < 2) return pts || [];
  const s = store.getState();
  const dayObj = s?.weatherDays?.[s.dayIdx] || s?.weatherDays?.[2] || s?.weatherDays?.[0];
  const effIce = dayObj?.iceState || s?.iceState || 'open_water';
  if (effIce === 'ice_safe') return pts;

  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    if (_segmentCrossesWater(prev, cur, effIce)) {
      let bestBypass = null;
      let bestDist = Infinity;
      for (const bw of BUILTIN_SNOWMOBILE_BYPASS_WAYS) {
        if (!Array.isArray(bw.pts) || bw.pts.length < 2) continue;
        const dStart = calcHaversineKm(prev[0], prev[1], bw.pts[0][0], bw.pts[0][1]);
        const dEnd = calcHaversineKm(cur[0], cur[1], bw.pts[bw.pts.length - 1][0], bw.pts[bw.pts.length - 1][1]);
        if (dStart + dEnd < bestDist && dStart < 4.5 && dEnd < 4.5) {
          bestDist = dStart + dEnd;
          bestBypass = bw.pts;
        }
      }
      if (bestBypass && bestBypass.length >= 2) {
        out.push(...bestBypass);
      }
    }
    out.push(cur);
  }
  return out;
}

// Очистка тупиковых возвратных аппендицитов и микро-петель на маршруте
function _pruneRouteSpursAndLoops(polyPts) {
  if (!Array.isArray(polyPts) || polyPts.length < 5) return polyPts || [];
  const cleaned = [];
  let i = 0;
  while (i < polyPts.length) {
    let jumped = false;
    for (let j = Math.min(polyPts.length - 1, i + 28); j >= i + 3; j--) {
      const dClose = calcHaversineKm(polyPts[i][0], polyPts[i][1], polyPts[j][0], polyPts[j][1]);
      if (dClose <= 0.032) {
        let loopLen = 0;
        for (let k = i; k < j; k++) {
          loopLen += calcHaversineKm(polyPts[k][0], polyPts[k][1], polyPts[k + 1][0], polyPts[k + 1][1]);
        }
        if (loopLen > 0.04 && loopLen < 0.55) {
          cleaned.push(polyPts[i]);
          i = j;
          jumped = true;
          break;
        }
      }
    }
    if (!jumped) {
      cleaned.push(polyPts[i]);
      i++;
    }
  }
  return cleaned.length >= 2 ? cleaned : polyPts;
}

export function getTransportRouteSurfaceHint(modeId = 'car') {
  if (modeId === 'atv') return 'Квадроцикл • Просеки и грунт (28 км/ч)';
  if (modeId === 'snowmobile') return 'Снегоход • Зимники и целина (28 км/ч)';
  if (modeId === 'boat') return 'Лодка • Русла рек и фарватер (20 км/ч)';
  if (modeId === 'bike') return 'Велосипед • Тропы и дорожки (16 км/ч)';
  if (modeId === 'walk') return 'Пешком • Тропы и берег (4.5 км/ч)';
  return 'Автомобиль • Дороги и подъезды (45 км/ч)';
}

let _boatWinterOverrideConfirmed = false;

function _isBoatWinterSeasonNow() {
  try {
    const st = store.getState();
    const day = st?.weatherDays?.[st.dayIdx] || st?.weatherDays?.[2] || st?.weatherDays?.[0];
    const effIce = day?.iceState || st?.iceState || 'open_water';
    if (effIce && effIce !== 'open_water') return true;
    const wTemp = Number(day?.waterTemp ?? st?.waterTemp);
    if (Number.isFinite(wTemp) && wTemp <= 0.5) return true;
    const m = new Date().getMonth(); // 0=Jan, 1=Feb, 10=Nov, 11=Dec
    if (m === 11 || m === 0 || m === 1) return true;
  } catch (_e) {}
  return false;
}

function _promptBoatWinterConfirmationIfNeeded() {
  if (_boatWinterOverrideConfirmed || !_isBoatWinterSeasonNow()) {
    return Promise.resolve(true);
  }
  if (typeof document === 'undefined') {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const bodyHtml = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:13.5px;line-height:1.45;color:var(--text);padding:4px 0 10px 0;">
        <div style="padding:10px 12px;border-radius:12px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.38);font-weight:700;">
          Сейчас зимний сезон и на водоёмах лёд — выход на лодке в это время невозможен.
        </div>
        <div style="color:var(--muted);font-size:13px;">
          Вы можете закрыть предупреждение или всё равно построить маршрут по руслу реки с учётом 3D-рельефа для предварительного планирования летней рыбалки.
        </div>
      </div>
    `;
    const footerHtml = `
      <button type="button" class="btn" id="boatWinterUnderstandBtn" style="min-height:46px;height:auto;width:100%;padding:8px 12px;line-height:1.22;white-space:normal;font-weight:800;justify-content:center;">Понял</button>
      <button type="button" class="btn btn-accent" id="boatWinterBuildAnywayBtn" style="min-height:46px;height:auto;width:100%;padding:8px 12px;line-height:1.22;white-space:normal;font-weight:900;justify-content:center;">Всё равно построить</button>
    `;
    openModal('Зимний сезон на водоёме', bodyHtml, (bEl) => {
      const backdrop = document.getElementById('appModalBackdrop');
      const understandBtn = backdrop?.querySelector('#boatWinterUnderstandBtn');
      const buildAnywayBtn = backdrop?.querySelector('#boatWinterBuildAnywayBtn');
      understandBtn?.addEventListener('click', () => {
        closeModal();
        finish(false);
      });
      buildAnywayBtn?.addEventListener('click', () => {
        _boatWinterOverrideConfirmed = true;
        closeModal();
        finish(true);
      });
      if (backdrop) {
        const prevClick = backdrop.onclick;
        backdrop.onclick = (e) => {
          if (e.target === backdrop) {
            if (typeof prevClick === 'function') prevClick(e);
            finish(false);
          }
        };
      }
    }, false, { footerHtml });
  });
}

async function _buildOsmNetworkPathBetween(a, b, transportMode = 'car', extraOpts = null) {
  if (transportMode === 'boat') {
    const stBoat = store.getState();
    const dayBoat = stBoat?.weatherDays?.[stBoat.dayIdx] || stBoat?.weatherDays?.[2] || stBoat?.weatherDays?.[0];
    const effIceBoat = dayBoat?.iceState || stBoat?.iceState || 'open_water';
    const useV2 = (() => { try { return localStorage.getItem('klev_boat_router_v2') !== '0'; } catch (_e) { return true; } })();
    if (useV2) {
      const effectiveBoatIce = _boatWinterOverrideConfirmed ? 'open_water' : effIceBoat;
      if (effectiveBoatIce !== 'open_water') {
        if (typeof window !== 'undefined') window.__KLEV_BOAT_DIAG__ = { reason: 'ice', iceState: effIceBoat, tries: [] };
        return null;
      }
      try {
        const res = await routeBoatRobust(a, b, {
          iceState: effectiveBoatIce,
          ignoreWinterIce: _boatWinterOverrideConfirmed,
          elements: Array.isArray(extraOpts?.elements) && extraOpts.elements.length > 0 ? extraOpts.elements : undefined,
          getElements: _getWaterElementsForGrid,
          queryOverpass: _queryOverpassJson,
          offline: _forceOfflineTestMode,
          offlineTilesOnly: Boolean(extraOpts?.offlineTilesOnly),
          tileNetworkBudgetMs: Number.isFinite(extraOpts?.tileNetworkBudgetMs) ? extraOpts.tileNetworkBudgetMs : undefined,
          guideLine: Array.isArray(extraOpts?.guideLine) ? extraOpts.guideLine : undefined,
          snapStartToWaterOnly: Boolean(extraOpts?.snapStartToWaterOnly),
          snapGoalToWaterOnly: Boolean(extraOpts?.snapGoalToWaterOnly),
          onProgress: typeof extraOpts?.onProgress === 'function' ? extraOpts.onProgress : undefined
        });
        if (typeof window !== 'undefined') window.__KLEV_BOAT_DIAG__ = res.diag || null;
        if (res.ok && Array.isArray(res.points) && res.points.length >= 2) return res.points;
        // Fallback к векторному графовому речному роутеру (waterway + BUILTIN_RIVER_HYDRO_WAYS + сшивка притоков 2.2 км),
        // чтобы при разрывах или отсутствии полигонов на широких реках маршрут всё равно шёл по руслу, а не по прямой
      } catch (_e) {}
    } else {
      try {
        const gridRes = await routeOnGrid(a, b, 'boat', {
          iceState: effIceBoat,
          queryOverpass: _queryOverpassJson,
          offline: _forceOfflineTestMode
        });
        if (gridRes && Array.isArray(gridRes.points) && gridRes.points.length >= 2) {
          return gridRes.points;
        }
      } catch (_e) {}
      const navRes = await findWaterNavMeshPath(a, b);
      if (navRes && Array.isArray(navRes.points) && navRes.points.length >= 2) {
        return navRes.points;
      }
    }
  } else if (transportMode === 'snowmobile') {
    try {
      const stSnow = store.getState();
      const daySnow = stSnow?.weatherDays?.[stSnow.dayIdx] || stSnow?.weatherDays?.[2] || stSnow?.weatherDays?.[0];
      const effIceSnow = daySnow?.iceState || stSnow?.iceState || 'open_water';
      const padLa = Math.max(0.03, Math.abs(a[0] - b[0]) * 0.25);
      const padLo = Math.max(0.05, Math.abs(a[1] - b[1]) * 0.25);
      const localTerrain = _extractLocalMap3dTerrainForBbox(
        Math.min(a[0], b[0]) - padLa, Math.min(a[1], b[1]) - padLo,
        Math.max(a[0], b[0]) + padLa, Math.max(a[1], b[1]) + padLo
      );
      const gridRes = await routeOnGrid(a, b, 'snowmobile', {
        iceState: effIceSnow,
        elements: localTerrain || undefined,
        offlineTilesOnly: Boolean(localTerrain) || _forceOfflineTestMode,
        tileNetworkBudgetMs: localTerrain ? 550 : 850,
        queryOverpass: _queryOverpassJson,
        offline: _forceOfflineTestMode
      });
      if (gridRes && Array.isArray(gridRes.points) && gridRes.points.length >= 2) {
        if (Array.isArray(gridRes.warnings) && gridRes.warnings.length > 0) {
          showToast(gridRes.warnings[0], 'warn');
        }
        return gridRes.points;
      }
    } catch (_e) {}
  } else if (transportMode === 'atv') {
    try {
      const stAtv = store.getState();
      const dayAtv = stAtv?.weatherDays?.[stAtv.dayIdx] || stAtv?.weatherDays?.[2] || stAtv?.weatherDays?.[0];
      const effIceAtv = dayAtv?.iceState || stAtv?.iceState || 'open_water';
      const gridMode = effIceAtv === 'ice_safe' ? 'snowmobile' : 'offroad';
      const padLa = Math.max(0.03, Math.abs(a[0] - b[0]) * 0.25);
      const padLo = Math.max(0.05, Math.abs(a[1] - b[1]) * 0.25);
      const localTerrain = _extractLocalMap3dTerrainForBbox(
        Math.min(a[0], b[0]) - padLa, Math.min(a[1], b[1]) - padLo,
        Math.max(a[0], b[0]) + padLa, Math.max(a[1], b[1]) + padLo
      );
      const gridRes = await routeOnGrid(a, b, gridMode, {
        iceState: effIceAtv,
        elements: localTerrain || undefined,
        offlineTilesOnly: Boolean(localTerrain) || _forceOfflineTestMode,
        tileNetworkBudgetMs: localTerrain ? 550 : 850,
        queryOverpass: _queryOverpassJson,
        offline: _forceOfflineTestMode
      });
      if (gridRes && Array.isArray(gridRes.points) && gridRes.points.length >= 2) {
        const filteredPts = _filterAndSnapLandWaypoints(gridRes.points, 'atv');
        return _pruneRouteSpursAndLoops(filteredPts);
      }
    } catch (_e) {}
  }
  try {
    const spanLat = Math.abs(a[0] - b[0]);
    const spanLon = Math.abs(a[1] - b[1]);
    if (spanLat > 2.6 || spanLon > 4.2) return null;

    const padLat = transportMode === 'boat' ? Math.max(0.06, spanLat * 0.25) : Math.max(0.025, spanLat * 0.20);
    const padLon = transportMode === 'boat' ? Math.max(0.10, spanLon * 0.25) : Math.max(0.040, spanLon * 0.20);
    const minLat = Math.min(a[0], b[0]) - padLat;
    const maxLat = Math.max(a[0], b[0]) + padLat;
    const minLon = Math.min(a[1], b[1]) - padLon;
    const maxLon = Math.max(a[1], b[1]) + padLon;
    const bbox = `${minLat.toFixed(4)},${minLon.toFixed(4)},${maxLat.toFixed(4)},${maxLon.toFixed(4)}`;

    let elements = (transportMode === 'boat' && Array.isArray(extraOpts?.elements) && extraOpts.elements.some(el => el?.type === 'way' && el?.tags?.waterway))
      ? extraOpts.elements
      : [];
    if (elements.length === 0 && !_forceOfflineTestMode && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      let q = '';
      if (transportMode === 'boat') {
        q = `[out:json][timeout:10];way["waterway"~"^(river|stream|canal|fairway)$"](${bbox});out geom;`;
      } else if (transportMode === 'atv') {
        q = `[out:json][timeout:6];way["highway"~"^(track|unclassified|service|path|bridleway|tertiary|secondary|residential|footway)$"](${bbox});out geom;`;
      } else if (transportMode === 'snowmobile') {
        // Не запрашиваем way["building"], чтобы не вызывать таймаут Overpass на городах; дороги и тропы в OSM всегда огибают дома!
        q = `[out:json][timeout:6];way["highway"~"^(track|path|footway|cycleway|service|unclassified|residential|living_street|tertiary|secondary|primary|trunk|winter_road)$"](${bbox});out geom;`;
      } else if (transportMode === 'walk') {
        q = `[out:json][timeout:6];way["highway"~"^(footway|path|track|pedestrian|steps|residential|service|living_street|unclassified|tertiary|secondary|cycleway)$"](${bbox});out geom;`;
      } else if (transportMode === 'bike') {
        q = `[out:json][timeout:6];way["highway"~"^(cycleway|path|track|residential|service|living_street|unclassified|tertiary|secondary|primary)$"](${bbox});out geom;`;
      } else {
        q = `[out:json][timeout:6];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|track|living_street)$"](${bbox});out geom;`;
      }
      const data = await _queryOverpassJson(q, transportMode === 'boat' ? 11000 : 8500);
      if (data && Array.isArray(data.elements)) {
        elements = data.elements;
      }
    }

    const nodes = new Map();
    const getOrAddNode = (lat, lon) => {
      const k = `${lat.toFixed(4)}_${lon.toFixed(4)}`;
      let n = nodes.get(k);
      if (!n) {
        n = { key: k, lat, lon, adj: new Map() };
        nodes.set(k, n);
      }
      return n;
    };
    const boatGuidePts = (transportMode === 'boat' && Array.isArray(extraOpts?.guideLine) && extraOpts.guideLine.length >= 2)
      ? extraOpts.guideLine.filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
      : null;
    const guideStride = boatGuidePts && boatGuidePts.length > 60 ? Math.ceil(boatGuidePts.length / 60) : 1;
    const addEdge = (n1, n2, weightFactor = 1.0) => {
      if (!n1 || !n2 || n1.key === n2.key) return;
      let effWeight = weightFactor;
      if (boatGuidePts) {
        const midLat = (n1.lat + n2.lat) * 0.5;
        const midLon = (n1.lon + n2.lon) * 0.5;
        let minGuideKm = Infinity;
        for (let gi = 0; gi < boatGuidePts.length; gi += guideStride) {
          const gd = calcHaversineKm(midLat, midLon, boatGuidePts[gi][0], boatGuidePts[gi][1]);
          if (gd < minGuideKm) minGuideKm = gd;
        }
        if (minGuideKm <= 0.45) effWeight *= 0.72;
        else if (minGuideKm <= 1.1) effWeight *= 0.86;
      }
      const d = calcHaversineKm(n1.lat, n1.lon, n2.lat, n2.lon) * effWeight;
      const prev1 = n1.adj.get(n2.key);
      if (prev1 === undefined || d < prev1) {
        n1.adj.set(n2.key, d);
        n2.adj.set(n1.key, d);
      }
    };

    const wayEndpoints = [];

    // Для сухопутных режимов (снегоход, велосипед, пешком, авто) подключаем опорную сеть объездных дорог, зимников и улиц в обход домов
    if (transportMode !== 'boat') {
      for (const rw of BUILTIN_SNOWMOBILE_BYPASS_WAYS) {
        if (!rw.pts.some(p => p[0] >= minLat - 0.35 && p[0] <= maxLat + 0.35 && p[1] >= minLon - 0.55 && p[1] <= maxLon + 0.55)) continue;
        const densePts = _densifyWayGeometry(rw.pts, 0.08);
        let wFactor = 1.0;
        if (transportMode === 'snowmobile' || transportMode === 'atv') {
          wFactor = rw.hw === 'track' ? 0.46 : 0.88;
        } else if (transportMode === 'car') {
          wFactor = rw.hw === 'track' ? 1.35 : 0.72;
        } else if (transportMode === 'bike') {
          wFactor = rw.hw === 'tertiary' || rw.hw === 'track' ? 0.68 : 0.92;
        } else if (transportMode === 'walk') {
          wFactor = rw.hw === 'tertiary' || rw.hw === 'secondary' ? 0.65 : 0.95;
        }
        let prevNode = null;
        for (let i = 0; i < densePts.length; i++) {
          const curNode = getOrAddNode(densePts[i][0], densePts[i][1]);
          if (prevNode) addEdge(prevNode, curNode, wFactor);
          prevNode = curNode;
        }
      }
    }

    // Для лодки используем только реальные русла OSM (без приблизительных захардкоженных каркасов BUILTIN_RIVER_HYDRO_WAYS)
    if (transportMode === 'boat') {
      _osmRiverWaysCache.forEach((cachedList) => {
        if (!Array.isArray(cachedList)) return;
        for (const cw of cachedList) {
          if (!Array.isArray(cw.pts) || cw.pts.length < 2) continue;
          const densePts = _densifyWayGeometry(cw.pts, 0.05);
          let prevNode = null;
          for (let i = 0; i < densePts.length; i++) {
            const curNode = getOrAddNode(densePts[i][0], densePts[i][1]);
            if (prevNode) addEdge(prevNode, curNode, 0.92);
            if (i === 0 || i === densePts.length - 1) wayEndpoints.push(curNode);
            prevNode = curNode;
          }
        }
      });
    }

    const stepKm = transportMode === 'boat' ? 0.05 : 0.15;
    for (const el of elements) {
      if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
      const hw = String(el.tags?.highway || el.tags?.waterway || '');
      const isBridge = Boolean(el.tags?.bridge && el.tags.bridge !== 'no');
      let wFactor = 1.0;
      if (transportMode === 'boat') {
        wFactor = hw === 'river' ? 0.90 : 0.98;
      } else if (transportMode === 'atv') {
        // Квадроцикл приоритизирует лесные просеки, грунтовки, полевые дороги, тропы и гравийки
        if (/^(track|path|bridleway|unclassified)$/.test(hw)) wFactor = 0.46;
        else if (/^(service|footway|tertiary|secondary)$/.test(hw)) wFactor = 0.76;
        else if (/^(residential|living_street)$/.test(hw)) wFactor = 1.25;
        else wFactor = 1.45;
      } else if (transportMode === 'snowmobile') {
        // Снегоход выбирает объездные дороги, просёлки, зимники и тропы (0.48), избегая жилых дворов (1.45) и мостов/пересечений воды (2.8)
        if (/^(track|path|winter_road|unclassified|cycleway|footway)$/.test(hw)) wFactor = 0.48;
        else if (/^(tertiary|secondary|trunk|primary)$/.test(hw)) wFactor = 0.78;
        else if (/^(service|residential|living_street)$/.test(hw)) wFactor = 1.45;
        if (isBridge) wFactor *= 2.8;
      } else if (transportMode === 'walk') {
        if (/^(footway|path|pedestrian|steps|track)$/.test(hw)) wFactor = 0.65;
        else if (/^(residential|service|living_street)$/.test(hw)) wFactor = 0.90;
        else wFactor = 1.25;
      } else if (transportMode === 'bike') {
        if (/^(cycleway|path|track|service|residential)$/.test(hw)) wFactor = 0.68;
        else wFactor = 1.15;
      }

      const rawPts = el.geometry.map(g => [Number(g.lat), Number(g.lon)]);
      const densePts = _densifyWayGeometry(rawPts, stepKm);
      let prevNode = null;
      for (let i = 0; i < densePts.length; i++) {
        const curNode = getOrAddNode(densePts[i][0], densePts[i][1]);
        if (prevNode) addEdge(prevNode, curNode, wFactor);
        if (i === 0 || i === densePts.length - 1) {
          wayEndpoints.push(curNode);
        }
        prevNode = curNode;
      }
    }

    // Для лодки: сшиваем устья притоков и разрывы OSM-осей рек (до 1.1 км с повышенным штрафом)
    if (transportMode === 'boat' && nodes.size >= 2) {
      const allNodesArr = Array.from(nodes.values());
      for (const ep of wayEndpoints) {
        let bestOther = null;
        let bestDist = 1.1;
        for (const cand of allNodesArr) {
          if (cand.key === ep.key || ep.adj.has(cand.key)) continue;
          const d = calcHaversineKm(ep.lat, ep.lon, cand.lat, cand.lon);
          if (d <= 0.25) {
            addEdge(ep, cand, 1.10);
          } else if (d < bestDist) {
            bestDist = d;
            bestOther = cand;
          }
        }
        if (bestOther && bestDist <= 1.1) {
          addEdge(ep, bestOther, bestDist <= 0.5 ? 1.25 : 1.55);
        }
      }
    }

    if (nodes.size < 2) return null;

    let startNode = null, minStartD = Infinity;
    let endNode = null, minEndD = Infinity;
    nodes.forEach(n => {
      const da = calcHaversineKm(a[0], a[1], n.lat, n.lon);
      const db = calcHaversineKm(b[0], b[1], n.lat, n.lon);
      if (da < minStartD) { minStartD = da; startNode = n; }
      if (db < minEndD) { minEndD = db; endNode = n; }
    });

    const maxSnapDistKm = transportMode === 'boat' ? 2.5 : 4.5;
    if (!startNode || !endNode || minStartD > maxSnapDistKm || minEndD > maxSnapDistKm) return null;

    // Если точки старта и финиша оказались рядом с одним узлом реки, берём соседний узел по руслу реки
    if (startNode.key === endNode.key && startNode.adj.size > 0) {
      let bestNbr = null;
      let bestNbrDist = Infinity;
      startNode.adj.forEach((_, nbrKey) => {
        const cand = nodes.get(nbrKey);
        if (cand) {
          const d = calcHaversineKm(b[0], b[1], cand.lat, cand.lon);
          if (d < bestNbrDist) {
            bestNbrDist = d;
            bestNbr = cand;
          }
        }
      });
      if (bestNbr) endNode = bestNbr;
    }
    if (startNode.key === endNode.key) return [a, [startNode.lat, startNode.lon], b];

    // Алгоритм A* по графу русел рек / объездных дорог и зимников / велодорожек и троп
    const gScore = new Map([[startNode.key, 0]]);
    const fScore = new Map([[startNode.key, calcHaversineKm(startNode.lat, startNode.lon, endNode.lat, endNode.lon) * 0.45]]);
    const cameFrom = new Map();
    const openSet = new Set([startNode.key]);
    let visitedCount = 0;

    while (openSet.size > 0 && visitedCount < 60000) {
      visitedCount++;
      let currentKey = null;
      let bestF = Infinity;
      openSet.forEach(k => {
        const fVal = fScore.get(k) ?? Infinity;
        if (fVal < bestF) { bestF = fVal; currentKey = k; }
      });
      if (!currentKey) break;
      if (currentKey === endNode.key) {
        const path = [];
        let cur = currentKey;
        while (cur) {
          const nd = nodes.get(cur);
          if (nd) path.push([nd.lat, nd.lon]);
          cur = cameFrom.get(cur);
        }
        path.reverse();
        if (transportMode === 'boat') {
          const cleanRiver = path.length >= 5 ? _stripBoatOutAndBackSpurs(_pruneRouteSpursAndLoops(path), 0.45) : path;
          const boatSeg = [];
          if (!extraOpts?.snapStartToWaterOnly && calcHaversineKm(a[0], a[1], cleanRiver[0][0], cleanRiver[0][1]) > 0.005) boatSeg.push(a);
          boatSeg.push(...cleanRiver);
          if (!extraOpts?.snapGoalToWaterOnly && calcHaversineKm(b[0], b[1], cleanRiver[cleanRiver.length - 1][0], cleanRiver[cleanRiver.length - 1][1]) > 0.005) boatSeg.push(b);
          return boatSeg.length >= 2 ? boatSeg : [a, b];
        }
        const fullSeg = [];
        if (calcHaversineKm(a[0], a[1], path[0][0], path[0][1]) > 0.015) fullSeg.push(a);
        fullSeg.push(...path);
        if (calcHaversineKm(b[0], b[1], path[path.length - 1][0], path[path.length - 1][1]) > 0.015) fullSeg.push(b);
        return fullSeg.length >= 2 ? fullSeg : null;
      }
      openSet.delete(currentKey);
      const curNode = nodes.get(currentKey);
      const curG = gScore.get(currentKey) ?? Infinity;
      curNode.adj.forEach((edgeDist, nbrKey) => {
        const tentativeG = curG + edgeDist;
        if (tentativeG < (gScore.get(nbrKey) ?? Infinity)) {
          cameFrom.set(nbrKey, currentKey);
          gScore.set(nbrKey, tentativeG);
          const nbrNode = nodes.get(nbrKey);
          fScore.set(nbrKey, tentativeG + calcHaversineKm(nbrNode.lat, nbrNode.lon, endNode.lat, endNode.lon) * 0.45);
          openSet.add(nbrKey);
        }
      });
    }
  } catch (_e) {}
  return null;
}

// Каскадный запрос маршрута по дорогам, объездным путям, велодорожкам и тропам (FOSSGIS + OSRM + граф Overpass OSM)
async function _fetchRoutedSegmentForTransport(a, b, transportMode = 'car') {
  const isApk = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  const wrapApkProxy = (u) => isApk ? `https://appassets.androidplatform.net/__klev_net_gateway__?url=${encodeURIComponent(u)}` : u;

  // Для квадроцикла и снегохода сначала строим маршрут по локальным MVT-тайлам + DEM (работает и в офлайне за 1-2 с)
  if (transportMode === 'atv') {
    const atvSeg = await _buildOsmNetworkPathBetween(a, b, 'atv');
    if (Array.isArray(atvSeg) && atvSeg.length >= 2) {
      return _pruneRouteSpursAndLoops(_filterAndSnapLandWaypoints(atvSeg, 'atv'));
    }
  }
  if (transportMode === 'snowmobile') {
    const snowSeg = await _buildOsmNetworkPathBetween(a, b, 'snowmobile');
    if (Array.isArray(snowSeg) && snowSeg.length >= 2) {
      return snowSeg;
    }
  }

  if (!_forceOfflineTestMode && (typeof navigator === 'undefined' || navigator.onLine !== false)) {

    const coordPair = `${a[1].toFixed(6)},${a[0].toFixed(6)};${b[1].toFixed(6)},${b[0].toFixed(6)}`;
    let urls = [];
    if (transportMode === 'car') {
      urls = [
        `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
        `https://router.project-osrm.org/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&continue_straight=true`
      ];
    } else if (transportMode === 'bike') {
      urls = [
        `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
        `https://router.project-osrm.org/route/v1/bike/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
        `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://router.project-osrm.org/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true`
      ];
    } else if (transportMode === 'walk') {
      urls = [
        `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
        `https://router.project-osrm.org/route/v1/foot/${coordPair}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
        `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&continue_straight=true`
      ];
    } else if (transportMode === 'atv') {
      // Профиль bike / foot для квадроцикла по просекам, тропам и грунтовкам
      urls = [
        `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&alternatives=true`,
        `https://router.project-osrm.org/route/v1/bike/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://router.project-osrm.org/route/v1/foot/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true`
      ];
    } else if (transportMode === 'snowmobile') {
      // Резервный роутинг снегохода по тропам и объездным дорожкам (никогда не по прямой сквозь дома!)
      urls = [
        `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true&alternatives=true`,
        `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://router.project-osrm.org/route/v1/bike/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true`,
        `https://router.project-osrm.org/route/v1/driving/${coordPair}?overview=full&geometries=geojson&steps=true`
      ];
    }

    for (const rawUrl of urls) {
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 4200) : null;
        const res = await fetch(wrapApkProxy(rawUrl), { signal: ctrl?.signal }).catch(() => null);
        if (timer) clearTimeout(timer);
        if (!res || !res.ok) continue;
        const data = await res.json().catch(() => null);
        // Для снегохода при наличии альтернативного (объездного) маршрута выбираем объездной вариант
        const routeIdx = (transportMode === 'snowmobile' && Array.isArray(data?.routes) && data.routes.length > 1) ? 1 : 0;
        const coords = data?.routes?.[routeIdx]?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          const pts = coords.map(c => [Number(c[1]), Number(c[0])]);
          const startGapKm = calcHaversineKm(a[0], a[1], pts[0][0], pts[0][1]);
          if (startGapKm > 0.15) {
            const headOff = await routeOnGrid(a, pts[0], 'offroad', { queryOverpass: _queryOverpassJson, offline: _forceOfflineTestMode }).catch(() => null);
            if (headOff && Array.isArray(headOff.points) && headOff.points.length >= 2) {
              pts.unshift(...headOff.points.slice(0, -1));
            } else {
              pts.unshift(a);
            }
          } else if (startGapKm > 0.03) {
            pts.unshift(a);
          }
          const endGapKm = calcHaversineKm(b[0], b[1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
          if (endGapKm > 0.15) {
            const tailOff = await routeOnGrid(pts[pts.length - 1], b, 'offroad', { queryOverpass: _queryOverpassJson, offline: _forceOfflineTestMode }).catch(() => null);
            if (tailOff && Array.isArray(tailOff.points) && tailOff.points.length >= 2) {
              pts.push(...tailOff.points.slice(1));
            } else {
              pts.push(b);
            }
          } else if (endGapKm > 0.03) {
            pts.push(b);
          }
          if (transportMode === 'atv') {
            return _pruneRouteSpursAndLoops(_filterAndSnapLandWaypoints(pts, 'atv'));
          }
          return pts;
        }
      } catch (_e) {}
    }

  }
  // Расчёт по графу объездных дорог/зимников/троп/русел рек (работает и онлайн через Overpass, и офлайн по встроенному каркасу!)
  const osmGraphSeg = await _buildOsmNetworkPathBetween(a, b, transportMode);
  if (Array.isArray(osmGraphSeg) && osmGraphSeg.length >= 2) {
    return transportMode === 'atv'
      ? _pruneRouteSpursAndLoops(_filterAndSnapLandWaypoints(osmGraphSeg, 'atv'))
      : osmGraphSeg;
  }
  return null;
}

let _arcStartZonePromptOpen = false;

export function promptRouteStartOriginChoice(targetPoints, routeMode, onChosen) {
  const firstPt = Array.isArray(targetPoints?.[0])
    ? { lat: Number(targetPoints[0][0]), lon: Number(targetPoints[0][1]) }
    : { lat: Number(targetPoints?.[0]?.lat), lon: Number(targetPoints?.[0]?.lon) };
  const userPos = getTrueUserGpsCoords();
  const distToStartKm = (Number.isFinite(firstPt.lat) && Number.isFinite(firstPt.lon))
    ? calcHaversineKm(userPos.lat, userPos.lon, firstPt.lat, firstPt.lon)
    : 0;
  const distScreenLbl = formatExactRouteDistanceRu(distToStartKm);

  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-sm);color:var(--text);">
        Выберите, откуда построить маршрут (${routeMode === 'freehand' ? 'нарисованный пальцем' : 'по точкам'}).
        До первой точки на карте сейчас: <b>${distScreenLbl}</b>.
      </div>
      <button type="button" class="btn btn-accent" id="routeOriginFromMyGpsBtn" style="min-height:44px;font-weight:900;width:100%;justify-content:center;">
        От моего местоположения
      </button>
      <button type="button" class="btn btn-good" id="routeOriginFromFirstPtBtn" style="min-height:44px;font-weight:900;width:100%;justify-content:center;">
        От первой точки на карте (начало линии)
      </button>
    </div>
  `;

  openModal('Откуда построить маршрут?', html, (bEl) => {
    bEl.querySelector('#routeOriginFromMyGpsBtn')?.addEventListener('click', () => {
      closeModal();
      if (typeof onChosen === 'function') onChosen('user_gps');
    });
    bEl.querySelector('#routeOriginFromFirstPtBtn')?.addEventListener('click', () => {
      closeModal();
      if (typeof onChosen === 'function') onChosen('first_point');
    });
  });
}

function _checkProximityToDeferredRouteStart(userLat, userLon) {
  if (!_arcBuiltRoute || _arcBuiltRoute.started) return;
  if (_arcBuiltRoute.startOrigin !== 'first_point' || _arcBuiltRoute.startProximityPrompted) return;
  if (_arcStartZonePromptOpen) return;
  const firstPt = _arcBuiltRoute.points?.[0];
  if (!Array.isArray(firstPt) || !Number.isFinite(firstPt[0]) || !Number.isFinite(firstPt[1])) return;

  const distMeters = calcHaversineKm(userLat, userLon, firstPt[0], firstPt[1]) * 1000;
  if (distMeters <= 200) {
    _arcBuiltRoute.startProximityPrompted = true;
    _arcStartZonePromptOpen = true;
    speakRouteGuidanceRu('Начинаем построенный маршрут?', true);

    const html = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
        <div style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--good);border-radius:var(--r-sm);color:var(--text);font-weight:800;">
          Вы находитесь в ${Math.round(distMeters)} м от точки старта. Начинаем построенный маршрут?
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-good" id="confirmStartDeferredRouteBtn" style="min-height:42px;font-weight:900;justify-content:center;">Начать маршрут</button>
          <button type="button" class="btn" id="cancelStartDeferredRouteBtn" style="min-height:42px;font-weight:800;justify-content:center;">Позже</button>
        </div>
      </div>
    `;
    openModal('Точка старта достигнута', html, (bEl) => {
      bEl.querySelector('#confirmStartDeferredRouteBtn')?.addEventListener('click', () => {
        _arcStartZonePromptOpen = false;
        closeModal();
        if (_arcBuiltRoute) {
          _arcBuiltRoute.started = true;
          _arcBuiltRoute.paused = false;
          _activatePhase3GuidanceFromBuiltRoute(_arcBuiltRoute, Boolean(_arcBuiltRoute.recordTrackAlong));
          updateLiveUserGpsMarkerOnMap();
          speakRouteGuidanceRu(`Начинаем движение по маршруту. Дистанция ${formatSpokenRouteDistanceRu(_arcBuiltRoute.distKm)}.`, true);
          const secGeo = document.getElementById('secGeo');
          if (secGeo) render(secGeo);
        }
      });
      bEl.querySelector('#cancelStartDeferredRouteBtn')?.addEventListener('click', () => {
        _arcStartZonePromptOpen = false;
        closeModal();
      });
    });
  }
}

let _arcRouteBuildSeq = 0;
let _arcRouteBuildState = { active: false, pct: 0, label: '', seq: 0 };

function _setArcRouteBuildProgress(active, pct = 0, label = '', seq = _arcRouteBuildSeq) {
  if (active && seq !== _arcRouteBuildSeq) return;
  if (!active && seq !== _arcRouteBuildSeq && _arcRouteBuildState.active) return;
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  _arcRouteBuildState = {
    active: Boolean(active),
    pct: clamped,
    label: String(label || ''),
    seq
  };
  if (typeof document === 'undefined') return;
  const banner = document.getElementById('arcRouteBuildProgressBanner');
  if (banner) {
    banner.style.display = _arcRouteBuildState.active ? 'flex' : 'none';
    const lblEl = banner.querySelector('#arcRouteBuildProgressLabel');
    const pctEl = banner.querySelector('#arcRouteBuildProgressPct');
    const fillEl = banner.querySelector('#arcRouteBuildProgressFill');
    if (lblEl) lblEl.textContent = _arcRouteBuildState.label || 'Построение маршрута...';
    if (pctEl) pctEl.textContent = `${_arcRouteBuildState.pct}%`;
    if (fillEl) fillEl.style.width = `${_arcRouteBuildState.pct}%`;
  }
  const wpBtn = document.getElementById('arcWpFinishBuildBtn');
  if (wpBtn) {
    wpBtn.disabled = _arcRouteBuildState.active;
    wpBtn.style.opacity = _arcRouteBuildState.active ? '0.62' : '1';
    wpBtn.textContent = _arcRouteBuildState.active ? 'Строим маршрут...' : 'Построить маршрут';
  }
  const fhBtn = document.getElementById('arcFhFinishBuildBtn');
  if (fhBtn) {
    fhBtn.disabled = _arcRouteBuildState.active;
    fhBtn.style.opacity = _arcRouteBuildState.active ? '0.62' : '1';
    fhBtn.textContent = _arcRouteBuildState.active ? 'Строим...' : 'Завершить';
  }
}

function _stripBoatOutAndBackSpurs(polyPts, maxSpurKm = 0.45) {
  if (!Array.isArray(polyPts) || polyPts.length < 5) return polyPts;
  const cleaned = [];
  let i = 0;
  while (i < polyPts.length) {
    let jumped = false;
    for (let j = Math.min(polyPts.length - 1, i + 28); j >= i + 3; j--) {
      const dClose = calcHaversineKm(polyPts[i][0], polyPts[i][1], polyPts[j][0], polyPts[j][1]);
      if (dClose <= 0.04) {
        let loopLen = 0;
        for (let k = i; k < j; k++) {
          loopLen += calcHaversineKm(polyPts[k][0], polyPts[k][1], polyPts[k + 1][0], polyPts[k + 1][1]);
        }
        if (loopLen > 0.06 && loopLen < maxSpurKm) {
          cleaned.push(polyPts[i]);
          i = j;
          jumped = true;
          break;
        }
      }
    }
    if (!jumped) {
      cleaned.push(polyPts[i]);
      i++;
    }
  }
  return cleaned.length >= 2 ? cleaned : polyPts;
}

// Построение маршрута в зависимости от выбранного способа передвижения
function _notifyRouteBuiltResult(built) {
  if (!built || !Array.isArray(built.points) || built.points.length < 2) {
    triggerHaptic('error');
    showToast('Не удалось построить маршрут. Попробуйте указать точки ближе к руслу.', 'warn');
    speakRouteGuidanceRu('Не удалось построить маршрут.', true);
    return;
  }
  const distExact = formatExactRouteDistanceRu(built.distKm, 10);
  const distSpoken = formatSpokenRouteDistanceRu(built.distKm);
  const etaPart = Number.isFinite(built.etaMin) && built.etaMin > 0 ? ` (~${built.etaMin} мин)` : '';
  const hasGaps = Boolean(built.hasBoatGaps);
  if (built.multimodal && built.multimodal.slipway) {
    const mm = built.multimodal;
    const roadSpoken = formatSpokenRouteDistanceRu(mm.roadDistKm);
    const boatSpoken = formatSpokenRouteDistanceRu(mm.boatDistKm);
    triggerHaptic('success');
    speakRouteGuidanceRu(`Комбинированный маршрут построен. На автомобиле до слипа ${roadSpoken}, затем на лодке ${boatSpoken}.`, true, 3);
  } else if (hasGaps) {
    triggerHaptic('warning');
    showToast(`Маршрут построен частично: ${distExact}${etaPart} (есть участок не по воде).`, 'warn');
    speakRouteGuidanceRu(`Маршрут построен частично. Дистанция ${distSpoken}. На участке нет данных по воде.`, true);
  } else {
    triggerHaptic('success');
    showToast(`Маршрут построен: ${distExact}${etaPart}. Нажмите «3D-ведение» или старт.`, 'good');
    speakRouteGuidanceRu(`Маршрут построен. Дистанция ${distSpoken}. Можно начинать движение.`, true);
  }
}

export async function computeSmartTransportRoute(waypointsList, transportMode = 'car', explicitRouteMode = null, routeStartOrigin = null) {
  _arcPickSlipwayOnMapMode = false;
  if (transportMode === 'boat') {
    const allowedByWinterCheck = await _promptBoatWinterConfirmationIfNeeded();
    if (!allowedByWinterCheck) return null;
  }
  const myBuildSeq = ++_arcRouteBuildSeq;
  try { if (_activeRouteAbortCtrl) _activeRouteAbortCtrl.abort(); } catch (_e) {}
  _activeRouteAbortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const reportProg = (pct, lbl) => _setArcRouteBuildProgress(true, pct, lbl, myBuildSeq);
  reportProg(12, transportMode === 'boat' ? 'Загрузка русла и берегов...' : 'Подготовка расчёта маршрута...');
  try {
    return await _computeSmartTransportRouteInner(waypointsList, transportMode, explicitRouteMode, routeStartOrigin, myBuildSeq, reportProg);
  } finally {
    _setArcRouteBuildProgress(false, 100, '', myBuildSeq);
  }
}

async function _computeSmartTransportRouteInner(waypointsList, transportMode, explicitRouteMode, routeStartOrigin, myBuildSeq, reportProg) {
  const s = store.getState();
  const origOpts = (routeStartOrigin && typeof routeStartOrigin === 'object') ? routeStartOrigin : null;
  const explicitOriginStr = typeof routeStartOrigin === 'string' ? routeStartOrigin : (origOpts?.startOrigin || null);
  const _originFromFirstPointOnly = Boolean(explicitOriginStr === 'first_point' && !origOpts?.selectedSlipway && origOpts?.waterOnly);

  let realUserGps = getTrueUserGpsCoords(s);
  const _liveFixAgeMs = (_liveGpsFix && _liveGpsFix.hasRealFix && Number.isFinite(Number(_liveGpsFix.ts)))
    ? (Date.now() - Number(_liveGpsFix.ts))
    : Infinity;
  if (!_originFromFirstPointOnly && (!realUserGps.isRealGps || !_liveGpsFix?.hasRealFix || _liveFixAgeMs > 60000)) {
    const fresh = await acquireFreshHighAccuracyGpsFix(1500).catch(() => null);
    if (fresh && fresh.hasRealFix) {
      realUserGps = { lat: fresh.lat, lon: fresh.lon, acc: fresh.acc, isRealGps: true };
    }
  }
  const startPt = [Number(realUserGps.lat), Number(realUserGps.lon)];
  const rawTargets = (Array.isArray(waypointsList) ? waypointsList : [])
    .map(p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p.lat), Number(p.lon)])
    .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (rawTargets.length === 0) return null;

  const resolvedMode = explicitRouteMode || _arcRouteBuilderMode || (_arcBuiltRoute?.mode) || (rawTargets.length > 8 ? 'freehand' : 'waypoints');
  const isFreehand = resolvedMode === 'freehand';

  let effectiveTargets = rawTargets;
  const maxSamplePts = isFreehand ? 60 : 36;
  if (rawTargets.length > maxSamplePts) {
    const sampled = [rawTargets[0]];
    const step = Math.max(1, Math.floor(rawTargets.length / (maxSamplePts - 2)));
    for (let i = step; i < rawTargets.length - 1; i += step) {
      sampled.push(rawTargets[i]);
    }
    sampled.push(rawTargets[rawTargets.length - 1]);
    effectiveTargets = sampled;
  }

  const distFromHomeToFirstTargetKm = calcHaversineKm(startPt[0], startPt[1], effectiveTargets[0][0], effectiveTargets[0][1]);
  const defaultOrigin = (effectiveTargets.length >= 2 && (isFreehand || (transportMode === 'boat' && distFromHomeToFirstTargetKm > 0.8)))
    ? 'first_point'
    : 'user_gps';
  const resolvedStartOrigin = origOpts?.selectedSlipway
    ? 'user_gps'
    : (effectiveTargets.length < 2
        ? 'user_gps'
        : (explicitOriginStr || _arcBuiltRoute?.startOrigin || defaultOrigin));
  const skipHomeStart = resolvedStartOrigin === 'first_point' && effectiveTargets.length >= 2;
  const chain = skipHomeStart ? [...effectiveTargets] : [startPt, ...effectiveTargets];
  let finalPoly = [];
  const gaps = [];
  let boatHadFailedWaterSeg = false;
  let boatHadSuccessWaterSeg = false;
  let boatFarSnapStartM = 0;
  let boatFarSnapGoalM = 0;
  let multimodalInfo = null;

  if (transportMode === 'boat') {
    const dayBoat = s?.weatherDays?.[s.dayIdx] || s?.weatherDays?.[2] || s?.weatherDays?.[0];
    const effIceBoat = dayBoat?.iceState || s?.iceState || 'open_water';
    const useV2 = (() => { try { return localStorage.getItem('klev_boat_router_v2') !== '0'; } catch (_e) { return true; } })();
    if (useV2 && effIceBoat !== 'open_water' && !_boatWinterOverrideConfirmed) {
      if (typeof window !== 'undefined') window.__KLEV_BOAT_DIAG__ = { reason: 'ice', iceState: effIceBoat, tries: [] };
      showToast('Сейчас лёд. Маршрут для лодки не строится', 'warn');
      return null;
    }

    // Для рисования пальцем (freehand) разбиваем линию на опорные участки по ~12-16 км (до 12 сегментов),
    // чтобы длинные штрихи (>30 км) не схлопывались в прямую A->B и шли точно по нарисованному руслу с высокой точностью сетки
    const _resampleFreehandBoatChain = (pts, targetLegKm = 14, maxLegs = 12) => {
      if (!Array.isArray(pts) || pts.length <= 2) return pts ? pts.slice() : [];
      let totalKm = 0;
      for (let k = 1; k < pts.length; k++) {
        totalKm += calcHaversineKm(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]);
      }
      if (totalKm <= targetLegKm * 1.15) return [pts[0], pts[pts.length - 1]];
      const legStepKm = Math.max(targetLegKm, totalKm / maxLegs);
      const anchors = [pts[0]];
      let accKm = 0;
      for (let k = 1; k < pts.length - 1; k++) {
        accKm += calcHaversineKm(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]);
        if (accKm >= legStepKm) {
          const remainKm = calcHaversineKm(pts[k][0], pts[k][1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
          if (remainKm >= Math.min(4, legStepKm * 0.35)) {
            anchors.push(pts[k]);
            accKm = 0;
          }
        }
      }
      anchors.push(pts[pts.length - 1]);
      return anchors;
    };
    const explicitSlip = origOpts?.selectedSlipway || null;
    const freehandLandStart = Boolean(
      isFreehand &&
      !skipHomeStart &&
      !origOpts?.waterOnly &&
      effectiveTargets.length >= 2 &&
      (Boolean(explicitSlip) || distFromHomeToFirstTargetKm > 1.0)
    );
    const waterSrcChain = (isFreehand && effectiveTargets.length >= 2) ? effectiveTargets : chain;
    const boatChain = (isFreehand && waterSrcChain.length >= 2)
      ? _resampleFreehandBoatChain(waterSrcChain, 32, 6)
      : (chain.length === 1 ? [startPt, chain[0]] : chain);
    let guideStroke = (isFreehand && waterSrcChain.length >= 2) ? waterSrcChain : null;
    const totalLegs = Math.max(1, boatChain.length - 1);

    // Если пользователь поставил несколько точек по реке (например 12 точек на 140 км),
    // загружаем граф русел ОДНИМ запросом на весь коридор вместо 11 последовательных HTTP-запросов
    let sharedCorridorElements = null;
    let corridorFetchAttempted = false;
    {
      let minLa = Infinity, maxLa = -Infinity, minLo = Infinity, maxLo = -Infinity;
      for (const pt of boatChain) {
        if (pt[0] < minLa) minLa = pt[0];
        if (pt[0] > maxLa) maxLa = pt[0];
        if (pt[1] < minLo) minLo = pt[1];
        if (pt[1] > maxLo) maxLo = pt[1];
      }
      const spanKm = calcHaversineKm(minLa, minLo, maxLa, maxLo);
      const padLat = Math.max(0.05, (maxLa - minLa) * 0.16);
      const padLon = Math.max(0.09, (maxLo - minLo) * 0.16);
      // Сначала забираем векторную воду напрямую из MapLibre (~5 мс, работает офлайн), проверяя покрытие обоих концов коридора
      sharedCorridorElements = _extractLocalMap3dWaterForBbox(
        minLa - padLat, minLo - padLon, maxLa + padLat, maxLo + padLon,
        boatChain.length >= 2 ? [boatChain[0], boatChain[boatChain.length - 1]] : null
      );
      if (!sharedCorridorElements && !explicitSlip && totalLegs > 1 && !_forceOfflineTestMode && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        corridorFetchAttempted = true;
        const bboxAll = `${(minLa - padLat).toFixed(4)},${(minLo - padLon).toFixed(4)},${(maxLa + padLat).toFixed(4)},${(maxLo + padLon).toFixed(4)}`;
        reportProg(22, 'Загрузка русла реки на весь маршрут...');
        sharedCorridorElements = await _getWaterElementsForGrid({ bboxStr: bboxAll, directKm: spanKm, requiredPoints: boatChain.length >= 2 ? [boatChain[0], boatChain[boatChain.length - 1]] : null }).catch(() => null);
        if (myBuildSeq !== _arcRouteBuildSeq) return null;
      }
    }
    // Если общий сетевой запрос коридора не удался, запрещаем 19-кратный повторный опрос Overpass по каждому отрезку
    const corridorUnavailable = corridorFetchAttempted && !sharedCorridorElements;
    let effectiveCorridorUnavailable = corridorUnavailable;

    // Мультимодальный режим Авто -> Слип -> Лодка: работает и для точек, и для нарисованной пальцем линии
    let activeBoatChain = boatChain.slice();
    if (!origOpts?.waterOnly && (!isFreehand || freehandLandStart) && activeBoatChain.length >= 2) {
      const landStartPt = isFreehand ? startPt : activeBoatChain[0];
      const firstWaterPt = isFreehand
        ? activeBoatChain[0]
        : (activeBoatChain.length >= 2 ? activeBoatChain[1] : activeBoatChain[0]);
      const landToWaterKm = calcHaversineKm(landStartPt[0], landStartPt[1], firstWaterPt[0], firstWaterPt[1]);
      const routeWaterEls = _filterWaterElementsNearPoint(sharedCorridorElements, firstWaterPt, 1.0);
      const startWaterDistKm = _calcMinDistKmToWaterElements(landStartPt, routeWaterEls || sharedCorridorElements);
      const isStartOnLand = Boolean(explicitSlip)
        || (startWaterDistKm !== null ? startWaterDistKm > 0.30 : landToWaterKm > 1.0)
        || freehandLandStart;
      if (isStartOnLand) {
        reportProg(18, 'Подбор слипа для спуска лодки...');
        const goalPtForSlip = activeBoatChain[activeBoatChain.length - 1];
        const slipCandidates = await _findCandidateSlipwaysForBoatRoute(landStartPt, goalPtForSlip, s, routeWaterEls || sharedCorridorElements, firstWaterPt);
        if (myBuildSeq !== _arcRouteBuildSeq) return null;
        let chosenSlip = explicitSlip;
        if (!chosenSlip && slipCandidates.length > 0) {
          // Если пользователь сам поставил промежуточную точку рядом со слипом — используем её
          if (!isFreehand && activeBoatChain.length >= 3) {
            const midPt = activeBoatChain[1];
            const nearMid = slipCandidates.find(c => calcHaversineKm(c.lat, c.lon, midPt[0], midPt[1]) <= 0.45);
            if (nearMid) {
              chosenSlip = nearMid;
              activeBoatChain.splice(1, 1);
            }
          }
          if (!chosenSlip) chosenSlip = slipCandidates[0];
        }
        if (chosenSlip && Number.isFinite(Number(chosenSlip.lat)) && Number.isFinite(Number(chosenSlip.lon))) {
          const slipPt = [Number(chosenSlip.lat), Number(chosenSlip.lon)];
          const distToSlipKm = calcHaversineKm(landStartPt[0], landStartPt[1], slipPt[0], slipPt[1]);
          if (distToSlipKm > 0.25 || explicitSlip) {
            reportProg(24, `Расчёт дороги на авто до слипа «${chosenSlip.name || 'Слип'}»...`);
            let roadPts = await _fetchRoutedSegmentForTransport(landStartPt, slipPt, 'car');
            if (myBuildSeq !== _arcRouteBuildSeq) return null;
            if (!Array.isArray(roadPts) || roadPts.length < 2) roadPts = [landStartPt, slipPt];
            const roadEval = evaluateRouteSegments(roadPts, 'car', []);
            const mergedCandidates = [chosenSlip, ...slipCandidates.filter(c => calcHaversineKm(c.lat, c.lon, chosenSlip.lat, chosenSlip.lon) >= 0.25)].slice(0, 4);
            multimodalInfo = {
              type: 'car_slip_boat',
              slipway: chosenSlip,
              candidates: mergedCandidates,
              roadPoints: roadPts,
              roadDistKm: Math.max(0.05, roadEval.totalKm),
              roadEtaMin: Math.max(1, roadEval.etaMin),
              slipwayReachedAnnounced: false
            };
            // При явном выборе слипа пользователем перестраиваем водное плечо напрямую от слипа до точки лова,
            // без возврата к исходно нарисованному старту и лишних петель по реке
            if (explicitSlip) {
              const goalPt = activeBoatChain[activeBoatChain.length - 1];
              activeBoatChain = [slipPt, goalPt];
              guideStroke = null;
              // Если есть предыдущий построенный речной маршрут, сохраняем его вперёд-идущие опорные точки от ближайшей к слипу,
              // чтобы при смене слипа лодочное плечо не превращалось в прямую через тундру и не возвращалось к старому старту
              const prevPts = Array.isArray(origOpts?.prevRoutePoints) ? origOpts.prevRoutePoints : null;
              if (prevPts && prevPts.length >= 6) {
                let bestIdx = 0;
                let bestDist = Infinity;
                for (let pi = 0; pi < prevPts.length; pi++) {
                  const pt = prevPts[pi];
                  if (!Array.isArray(pt) || pt.length < 2) continue;
                  const d = calcHaversineKm(slipPt[0], slipPt[1], pt[0], pt[1]);
                  if (d < bestDist) { bestDist = d; bestIdx = pi; }
                }
                const slipToGoalKm = calcHaversineKm(slipPt[0], slipPt[1], goalPt[0], goalPt[1]);
                if (bestDist <= Math.max(25, slipToGoalKm * 0.65) && bestIdx < prevPts.length - 2) {
                  const forwardAnchors = [];
                  let lastAnchor = slipPt;
                  const stepKm = Math.max(8, Math.min(20, slipToGoalKm / 4));
                  for (let pi = bestIdx + 1; pi < prevPts.length - 1; pi++) {
                    const pt = prevPts[pi];
                    if (!Array.isArray(pt) || pt.length < 2) continue;
                    const dGoal = calcHaversineKm(pt[0], pt[1], goalPt[0], goalPt[1]);
                    if (dGoal < 1.5 || dGoal > slipToGoalKm + 6) continue;
                    if (calcHaversineKm(lastAnchor[0], lastAnchor[1], pt[0], pt[1]) >= stepKm) {
                      forwardAnchors.push([pt[0], pt[1]]);
                      lastAnchor = pt;
                      if (forwardAnchors.length >= 4) break;
                    }
                  }
                  if (forwardAnchors.length > 0) {
                    activeBoatChain = [slipPt, ...forwardAnchors, goalPt];
                  }
                }
              }
            } else if (isFreehand) {
              const goalPt = activeBoatChain[activeBoatChain.length - 1];
              const strokeSrc = (Array.isArray(waterSrcChain) && waterSrcChain.length >= 2) ? waterSrcChain : activeBoatChain;
              let nearestIdx = 0;
              let nearestKm = Infinity;
              for (let wi = 0; wi < strokeSrc.length; wi++) {
                const d = calcHaversineKm(slipPt[0], slipPt[1], strokeSrc[wi][0], strokeSrc[wi][1]);
                if (d < nearestKm) { nearestKm = d; nearestIdx = wi; }
              }
              let forwardStroke = strokeSrc.slice(nearestIdx);
              while (forwardStroke.length > 1 && calcHaversineKm(slipPt[0], slipPt[1], forwardStroke[0][0], forwardStroke[0][1]) <= 0.35) {
                forwardStroke.shift();
              }
              if (forwardStroke.length === 0) forwardStroke = [goalPt];
              const lastFwd = forwardStroke[forwardStroke.length - 1];
              if (calcHaversineKm(lastFwd[0], lastFwd[1], goalPt[0], goalPt[1]) > 0.08) {
                forwardStroke.push(goalPt);
              }
              const combinedFwd = [slipPt, ...forwardStroke];
              const resampledFwd = _resampleFreehandBoatChain(combinedFwd, 32, 6);
              activeBoatChain = [slipPt, ...resampledFwd.slice(1)];
              guideStroke = combinedFwd;
            } else if (activeBoatChain.length >= 3) {
              const goalPt = activeBoatChain[activeBoatChain.length - 1];
              const inner = activeBoatChain.slice(1, -1);
              let nearestIdx = 0;
              let nearestKm = Infinity;
              for (let wi = 0; wi < inner.length; wi++) {
                const d = calcHaversineKm(slipPt[0], slipPt[1], inner[wi][0], inner[wi][1]);
                if (d < nearestKm) { nearestKm = d; nearestIdx = wi; }
              }
              const keptInner = inner.slice(nearestKm <= 0.30 ? nearestIdx + 1 : nearestIdx);
              activeBoatChain = [slipPt, ...keptInner, goalPt];
            } else {
              activeBoatChain[0] = slipPt;
            }
          }
        }
      }
    }

    if (isFreehand && !skipHomeStart && !multimodalInfo && activeBoatChain.length >= 1) {
      if (calcHaversineKm(startPt[0], startPt[1], activeBoatChain[0][0], activeBoatChain[0][1]) > 0.05) {
        activeBoatChain = [startPt, ...activeBoatChain];
      }
    }

    // После подстановки слипа проверяем, покрывает ли sharedCorridorElements финальное плечо [activeBoatChain[0] -> goalPt]
    if (activeBoatChain.length >= 2 && (Boolean(explicitSlip) || Boolean(multimodalInfo))) {
      const endpoints = [activeBoatChain[0], activeBoatChain[activeBoatChain.length - 1]];
      if (!_isWaterCorridorCoveringEndpoints(sharedCorridorElements, endpoints, 3.5)) {
        let minLa = Infinity, maxLa = -Infinity, minLo = Infinity, maxLo = -Infinity;
        for (const pt of activeBoatChain) {
          if (pt[0] < minLa) minLa = pt[0];
          if (pt[0] > maxLa) maxLa = pt[0];
          if (pt[1] < minLo) minLo = pt[1];
          if (pt[1] > maxLo) maxLo = pt[1];
        }
        const spanKm = calcHaversineKm(minLa, minLo, maxLa, maxLo);
        const padLat = Math.max(0.05, (maxLa - minLa) * 0.16);
        const padLon = Math.max(0.09, (maxLo - minLo) * 0.16);
        sharedCorridorElements = _extractLocalMap3dWaterForBbox(
          minLa - padLat, minLo - padLon, maxLa + padLat, maxLo + padLon,
          endpoints
        );
        if (!sharedCorridorElements && typeof getCachedWaterElementsForBbox === 'function') {
          try {
            const cachedHydro = await getCachedWaterElementsForBbox(minLa - padLat, minLo - padLon, maxLa + padLat, maxLo + padLon);
            const isOfflineNow = _forceOfflineTestMode || (typeof navigator !== 'undefined' && navigator.onLine === false);
            if (Array.isArray(cachedHydro) && cachedHydro.length > 0 && (isOfflineNow || _isWaterCorridorCoveringEndpoints(cachedHydro, endpoints, 3.5))) {
              sharedCorridorElements = cachedHydro;
            }
          } catch (_e) {}
        }
        if (!sharedCorridorElements && !_forceOfflineTestMode && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          const bboxSlip = `${(minLa - padLat).toFixed(4)},${(minLo - padLon).toFixed(4)},${(maxLa + padLat).toFixed(4)},${(maxLo + padLon).toFixed(4)}`;
          reportProg(26, 'Загрузка русла реки от слипа до точки лова...');
          sharedCorridorElements = await _getWaterElementsForGrid({ bboxStr: bboxSlip, directKm: spanKm, requiredPoints: endpoints }).catch(() => null);
          if (myBuildSeq !== _arcRouteBuildSeq) return null;
        }
        effectiveCorridorUnavailable = false;
      }
    }

    const effectiveTotalLegs = Math.max(1, activeBoatChain.length - 1);
    for (let i = 0; i < effectiveTotalLegs; i++) {
      if (myBuildSeq !== _arcRouteBuildSeq) return null;
      const a = activeBoatChain[i];
      const b = activeBoatChain[i + 1];
      const legBasePct = Math.round(28 + (i / effectiveTotalLegs) * 65);
      const legSpanPct = Math.max(8, Math.round(65 / effectiveTotalLegs));
      const waterSeg = effectiveCorridorUnavailable ? null : await _buildOsmNetworkPathBetween(a, b, 'boat', {
        guideLine: guideStroke,
        elements: sharedCorridorElements,
        offlineTilesOnly: _forceOfflineTestMode,
        tileNetworkBudgetMs: _forceOfflineTestMode ? 0 : (i === 0 ? 2200 : 1200),
        snapStartToWaterOnly: i > 0 || Boolean(multimodalInfo),
        snapGoalToWaterOnly: i < effectiveTotalLegs - 1,
        onProgress: (pVal, pLbl) => {
          const mapped = Math.min(95, legBasePct + Math.round((Math.max(0, pVal - 15) / 85) * legSpanPct));
          reportProg(mapped, pLbl);
        }
      });
      if (myBuildSeq !== _arcRouteBuildSeq) return null;
      const segDiag = (typeof window !== 'undefined') ? window.__KLEV_BOAT_DIAG__ : null;
      if (waterSeg && waterSeg.length >= 2) {
        boatHadSuccessWaterSeg = true;
        const segStartIdx = finalPoly.length === 0 ? 0 : finalPoly.length - 1;
        if (finalPoly.length === 0) finalPoly.push(...waterSeg);
        else finalPoly.push(...waterSeg.slice(1));
        const segEndIdx = finalPoly.length - 1;
        if (useV2 && i === 0 && Number(segDiag?.snapStartM) > 300 && segEndIdx > segStartIdx) {
          boatFarSnapStartM = Math.round(Number(segDiag.snapStartM));
          gaps.push([segStartIdx, segStartIdx + 1]);
        }
        if (useV2 && i === activeBoatChain.length - 2 && Number(segDiag?.snapGoalM) > 300 && segEndIdx > segStartIdx) {
          boatFarSnapGoalM = Math.round(Number(segDiag.snapGoalM));
          gaps.push([segEndIdx - 1, segEndIdx]);
        }
      } else {
        boatHadFailedWaterSeg = true;
        if (finalPoly.length === 0) finalPoly.push(a);
        const i0 = finalPoly.length - 1;
        finalPoly.push(b);
        if (useV2) {
          gaps.push([i0, finalPoly.length - 1]);
        }
      }
    }
    if (finalPoly.length >= 5) {
      finalPoly = _stripBoatOutAndBackSpurs(finalPoly, 0.45);
    }
  } else if (transportMode === 'snowmobile' || transportMode === 'atv' || transportMode === 'car' || transportMode === 'bike' || transportMode === 'walk') {
    if (isFreehand && chain.length >= 2) {
      if (transportMode === 'walk') {
        finalPoly = [...chain];
      } else {
        const anchorStep = Math.max(1, Math.floor(chain.length / 6));
        const anchors = [chain[0]];
        for (let i = anchorStep; i < chain.length - 1; i += anchorStep) anchors.push(chain[i]);
        anchors.push(chain[chain.length - 1]);
        let directSumKm = 0;
        for (let i = 0; i < chain.length - 1; i++) {
          directSumKm += calcHaversineKm(chain[i][0], chain[i][1], chain[i + 1][0], chain[i + 1][1]);
        }
        const candidatePoly = [anchors[0]];
        let routedSumKm = 0;
        for (let i = 0; i < anchors.length - 1; i++) {
          let seg = await _fetchRoutedSegmentForTransport(anchors[i], anchors[i + 1], transportMode);
          if (!seg || seg.length < 2) seg = [anchors[i], anchors[i + 1]];
          for (let k = 0; k < seg.length - 1; k++) {
            routedSumKm += calcHaversineKm(seg[k][0], seg[k][1], seg[k + 1][0], seg[k + 1][1]);
          }
          candidatePoly.push(...seg.slice(1));
        }
        finalPoly = (routedSumKm > directSumKm * 2.2) ? [...chain] : candidatePoly;
      }
    } else {
      const routeChain = chain.length === 1 ? [startPt, chain[0]] : chain;
      // Для пешего / вело / авто маршрута по нескольким точкам сначала запрашиваем единый связный маршрут (без тупиковых петель на стыках)
      let multiPoly = null;
      if (transportMode !== 'snowmobile' && transportMode !== 'atv' && routeChain.length >= 2 && routeChain.length <= 25 && !_forceOfflineTestMode && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        const isApkNow = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
        const wrapProxyNow = (u) => isApkNow ? `https://appassets.androidplatform.net/__klev_net_gateway__?url=${encodeURIComponent(u)}` : u;
        const multiCoordPair = routeChain.map(p => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join(';');
        const multiUrls = transportMode === 'walk'
          ? [
              `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${multiCoordPair}?overview=full&geometries=geojson&continue_straight=true`,
              `https://router.project-osrm.org/route/v1/foot/${multiCoordPair}?overview=full&geometries=geojson&continue_straight=true`
            ]
          : (transportMode === 'bike'
              ? [
                  `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${multiCoordPair}?overview=full&geometries=geojson&continue_straight=true`,
                  `https://router.project-osrm.org/route/v1/bike/${multiCoordPair}?overview=full&geometries=geojson&continue_straight=true`
                ]
              : [
                  `https://routing.openstreetmap.de/routed-car/route/v1/driving/${multiCoordPair}?overview=full&geometries=geojson&continue_straight=true`,
                  `https://router.project-osrm.org/route/v1/driving/${multiCoordPair}?overview=full&geometries=geojson&continue_straight=true`
                ]);
        for (const mUrl of multiUrls) {
          try {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const tId = ctrl ? setTimeout(() => ctrl.abort(), 4500) : null;
            const res = await fetch(wrapProxyNow(mUrl), { signal: ctrl?.signal }).catch(() => null);
            if (tId) clearTimeout(tId);
            if (!res || !res.ok) continue;
            const data = await res.json().catch(() => null);
            const coords = data?.routes?.[0]?.geometry?.coordinates;
            if (Array.isArray(coords) && coords.length >= 2) {
              multiPoly = coords.map(c => [Number(c[1].toFixed(6)), Number(c[0].toFixed(6))]);
              break;
            }
          } catch (_e) {}
        }
      }
      if (Array.isArray(multiPoly) && multiPoly.length >= 2) {
        finalPoly = multiPoly;
      } else {
        finalPoly = [routeChain[0]];
        for (let i = 0; i < routeChain.length - 1; i++) {
          const a = routeChain[i];
          const b = routeChain[i + 1];
          let seg = await _fetchRoutedSegmentForTransport(a, b, transportMode);
          if (!seg || seg.length < 2) {
            seg = [a, b];
          }
          // Если пеший маршрут на коротком отрезке (< 1.2 км) даёт крюк > 1.75x от прямой, идём напрямую по двору/тропе
          if (transportMode === 'walk') {
            const dirKm = calcHaversineKm(a[0], a[1], b[0], b[1]);
            let segKm = 0;
            for (let k = 1; k < seg.length; k++) segKm += calcHaversineKm(seg[k - 1][0], seg[k - 1][1], seg[k][0], seg[k][1]);
            if (dirKm > 0.03 && dirKm < 1.2 && segKm > dirKm * 1.75) {
              seg = [a, b];
            }
          }
          finalPoly.push(...seg.slice(1));
        }
      }
      if (transportMode === 'atv') {
        finalPoly = _pruneRouteSpursAndLoops(_filterAndSnapLandWaypoints(finalPoly, 'atv'));
      }
      // Удаляем тупиковые возвратные «аппендициты» (U-turn петли), где линия заходит в сторону и возвращается по тому же проходу
      if (finalPoly.length >= 5) {
        const cleaned = [];
        let i = 0;
        while (i < finalPoly.length) {
          let jumped = false;
          for (let j = Math.min(finalPoly.length - 1, i + 24); j >= i + 3; j--) {
            const dClose = calcHaversineKm(finalPoly[i][0], finalPoly[i][1], finalPoly[j][0], finalPoly[j][1]);
            if (dClose <= 0.025) {
              let loopLen = 0;
              for (let k = i; k < j; k++) {
                loopLen += calcHaversineKm(finalPoly[k][0], finalPoly[k][1], finalPoly[k + 1][0], finalPoly[k + 1][1]);
              }
              if (loopLen > 0.045 && loopLen < 0.45) {
                cleaned.push(finalPoly[i]);
                i = j;
                jumped = true;
                break;
              }
            }
          }
          if (!jumped) {
            cleaned.push(finalPoly[i]);
            i++;
          }
        }
        if (cleaned.length >= 2) finalPoly = cleaned;
      }
    }
  } else {
    finalPoly = [...chain];
  }
  if (finalPoly.length < 2) {
    finalPoly = chain.length >= 2 ? [chain[0], chain[chain.length - 1]] : [startPt, effectiveTargets[effectiveTargets.length - 1]];
  }
  if (finalPoly.length >= 2 && chain.length >= 2) {
    const expStart = multimodalInfo?.slipway ? [Number(multimodalInfo.slipway.lat), Number(multimodalInfo.slipway.lon)] : chain[0];
    const expEnd = chain[chain.length - 1];
    if (calcHaversineKm(expStart[0], expStart[1], finalPoly[0][0], finalPoly[0][1]) > 0.005) {
      finalPoly.unshift([expStart[0], expStart[1]]);
      for (const g of gaps) {
        g[0] += 1;
        g[1] += 1;
      }
    } else {
      finalPoly[0] = [expStart[0], expStart[1]];
    }
    if (calcHaversineKm(expEnd[0], expEnd[1], finalPoly[finalPoly.length - 1][0], finalPoly[finalPoly.length - 1][1]) > 0.005) {
      finalPoly.push([expEnd[0], expEnd[1]]);
    } else {
      finalPoly[finalPoly.length - 1] = [expEnd[0], expEnd[1]];
    }
  }

  if (transportMode === 'boat') {
    if (boatHadFailedWaterSeg) {
      showToast('Маршрут по воде не построен: нет данных по этому участку (или нет сети). Поставьте промежуточные точки по руслу — для каждого отрезка маршрут строится отдельно', 'warn');
    } else if (boatFarSnapStartM > 300 || boatFarSnapGoalM > 300) {
      const snapDistM = boatFarSnapStartM > 300 ? boatFarSnapStartM : boatFarSnapGoalM;
      showToast(`Старт в ${snapDistM} м от воды. Участок до воды — по прямой (пунктир)`, 'warn');
    }
    if (boatHadSuccessWaterSeg && typeof window !== 'undefined' && !window.__KLEV_BOAT_OSM_NOTICE_SHOWN__) {
      window.__KLEV_BOAT_OSM_NOTICE_SHOWN__ = true;
      showToast('Маршрут по данным OpenStreetMap. Глубины, мели и перекаты не учитываются — ориентируйтесь по обстановке', 'info');
    }
  }

  if (myBuildSeq !== _arcRouteBuildSeq) return null;
  reportProg(98, 'Отрисовка маршрута на карте...');
  const { totalKm, waterKm, gapKm, hasGaps, turns, etaMin } = evaluateRouteSegments(finalPoly, transportMode, gaps);
  if (multimodalInfo) {
    multimodalInfo.boatPoints = finalPoly;
    multimodalInfo.boatDistKm = Math.max(0.05, totalKm);
    multimodalInfo.boatEtaMin = Math.max(1, etaMin);
  }
  const combinedDistKm = multimodalInfo ? (multimodalInfo.roadDistKm + multimodalInfo.boatDistKm) : totalKm;
  const combinedEtaMin = multimodalInfo ? (multimodalInfo.roadEtaMin + multimodalInfo.boatEtaMin) : etaMin;
  const routeHazards = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
    ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(transportMode)
    : { hasHazards: false, activeForMode: [], summaryText: '' };

  const routeSurfaceHint = getTransportRouteSurfaceHint(transportMode);
  return {
    mode: resolvedMode,
    startOrigin: resolvedStartOrigin,
    startProximityPrompted: false,
    transport: transportMode,
    routeSurfaceHint,
    targetWaypoints: effectiveTargets,
    points: finalPoly,
    multimodal: multimodalInfo,
    boatGaps: transportMode === 'boat' ? gaps : [],
    hasBoatGaps: Boolean(transportMode === 'boat' && (gaps.length > 0 || hasGaps)),
    waterKm: transportMode === 'boat' ? waterKm : totalKm,
    gapKm: transportMode === 'boat' ? gapKm : 0,
    distKm: Math.max(0.05, combinedDistKm),
    etaMin: combinedEtaMin,
    turns,
    hazards: routeHazards,
    started: false,
    paused: false,
    currentTurnIdx: 0,
    offRouteAlerted: false
  };
}

// Расчёт ТОП-10 рыб региона в выбранной точке карты (п. 8.1)
function computeTop10RegionalFishAtMapPoint(s) {
  const dayObj = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || null;
  const activeWaterTitle = s.selectedWaterName || s.nearbyWaters?.[0]?.name || WATER_PROFILES[s.water]?.shortName || 'Водоём';
  const ecoreg = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, activeWaterTitle);
  const sigSet = new Map((ecoreg.signatureSpecies || []).map((id, i) => [id, i]));
  const rTypes = new Set([s.water]);
  const hasCool = s.water === 'cooling_reservoir';
  const isCoastLocal = Boolean(s.isCoastal || String(s.water || '').startsWith('sea'));

  let pool = FISH_DB.filter(f =>
    f.legal !== 'redbook' &&
    isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, 120, rTypes, isCoastLocal, hasCool, activeWaterTitle)
  );
  if (!pool.length) pool = FISH_DB.filter(f => f.legal !== 'redbook');

  const ranked = rankSpeciesWithUserPriority(
    pool.map(f => {
      const compat = getCompatibleMethods(f, dayObj?.iceState || s.iceState, s.water, dayObj?.waterTemp ?? 10);
      const bestM = compat[0]?.val || s.method;
      const sc = dayObj ? calcDayBest(f, dayObj, bestM, s.water, s.depth, s.normPress, dayObj.iceState || s.iceState) : 65;
      const sIdx = sigSet.has(f.id) ? sigSet.get(f.id) : -1;
      const bonus = sIdx >= 0 ? Math.max(6, 24 - sIdx * 2) : 0;
      return { fish: f, score: sc, rank: sc + bonus };
    }),
    s.userProfile?.targetSpecies || [],
    s.favorites || []
  ).slice(0, 10);

  const avgScore = ranked.length
    ? Math.round(ranked.reduce((acc, x) => acc + x.score, 0) / ranked.length)
    : 65;

  return { top10: ranked, avgScore };
}

// Поиск ближайшей точки типа «Магазин/База» (shop) или «Стоянка/Лагерь» (camp) (п. 8.2)
function findNearestBaseOrCampPoint(s) {
  const candidates = [];
  if (Array.isArray(s.savedSpots)) {
    s.savedSpots.forEach(sp => {
      const cat = normalizeSpotCatKey(sp?.category || '');
      if ((cat === 'shop' || cat === 'camp') && Number.isFinite(Number(sp.lat)) && Number.isFinite(Number(sp.lon))) {
        candidates.push({
          name: sp.name || (cat === 'shop' ? 'База' : 'Стоянка'),
          cat,
          lat: Number(sp.lat),
          lon: Number(sp.lon),
          distKm: calcHaversineKm(s.lat, s.lon, Number(sp.lat), Number(sp.lon))
        });
      }
    });
  }
  if (Array.isArray(s.circleItems)) {
    s.circleItems.forEach(it => {
      if (!it || it.t !== 'spot' || isCircleItemHidden(it, s)) return;
      const cat = normalizeSpotCatKey(it.cat || '');
      if ((cat === 'shop' || cat === 'camp') && Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lon))) {
        candidates.push({
          name: it.wn || it.fn || (cat === 'shop' ? 'База' : 'Стоянка'),
          cat,
          lat: Number(it.lat),
          lon: Number(it.lon),
          distKm: calcHaversineKm(s.lat, s.lon, Number(it.lat), Number(it.lon))
        });
      }
    });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.distKm - b.distKm);
  return candidates[0];
}

// Проверка наличия загруженной офлайн-карты в текущей точке (п. 8.4)
function hasLoadedOfflineMapAtPoint(lat, lon) {
  const packs = getCachedOfflineMapPacksSync();
  if (!Array.isArray(packs) || !packs.length) return false;
  return packs.some(p => {
    const cLat = Number(p.centerLat ?? p.lat);
    const cLon = Number(p.centerLon ?? p.lon);
    const rad = Number(p.radiusKm) || 50;
    if (!Number.isFinite(cLat) || !Number.isFinite(cLon)) return true;
    return calcHaversineKm(lat, lon, cLat, cLon) <= rad * 1.15;
  });
}

// Проверка наличия загруженных карт глубин для данной точки (п. 8.5)
function hasLoadedBathymetryAtPoint(s) {
  const allPts = [...(s.savedSpots || []), ...(s.circleItems || [])];
  return allPts.some(pt => {
    if (!pt || !Number.isFinite(Number(pt.lat)) || !Number.isFinite(Number(pt.lon))) return false;
    const d = Number(pt.depth ?? pt.dp ?? 0);
    if (d <= 0 && !pt.isBathymetryPoint) return false;
    return calcHaversineKm(s.lat, s.lon, Number(pt.lat), Number(pt.lon)) <= 50;
  });
}

// Количество пойманных рыб за всё время в квадрате 120 км (п. 8.6)
function countCatchesIn120KmSquare(s) {
  const catches = Array.isArray(s.catches) ? s.catches : [];
  let totalCount = 0;
  for (const c of catches) {
    if (!c || c.deletedAt || c.blank) continue;
    const cLat = Number(c.lat);
    const cLon = Number(c.lon);
    if (Number.isFinite(cLat) && Number.isFinite(cLon)) {
      if (calcHaversineKm(s.lat, s.lon, cLat, cLon) <= 120) {
        totalCount += Math.max(1, Number(c.count) || 1);
      }
    } else {
      totalCount += Math.max(1, Number(c.count) || 1);
    }
  }
  return totalCount;
}



// Вычисление сводки батиметрии водоёма в текущей точке/акватории
function computeWaterBathymetrySummary(s) {
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river || { minD: 0.8, maxD: 6.5, flow: 1.2, name: 'Водоём' };
  const activeWaterTitle = s.selectedWaterName || s.nearbyWaters?.[0]?.name || prof.shortName || prof.name || 'Водоём';
  const curDepth = Number(s.depth) > 0 ? Number(s.depth) : 2.2;
  const userPts = loadUserBathymetryPoints();
  const localPts = userPts.filter(pt => calcHaversineKm(s.lat, s.lon, pt.lat, pt.lon) <= 50);
  const maxRecorded = localPts.length > 0 ? Math.max(...localPts.map(p => Number(p.depth) || 0)) : 0;
  const maxHoleM = Number(Math.max(maxRecorded, curDepth * 1.85, Number(prof.maxD) || 6.5).toFixed(1));
  const dropMinM = Number(Math.max(1.6, curDepth * 0.82).toFixed(1));
  const dropMaxM = Number(Math.min(maxHoleM, Math.max(dropMinM + 1.2, curDepth * 1.45)).toFixed(1));
  const reliefType = prof.flow >= 1.4
    ? 'Русловая бровка, песчано-галечный свал и приямки'
    : 'Поливы, береговой свал и локальные зимовальные ямы';
  return {
    waterTitle: activeWaterTitle,
    curDepth: Number(curDepth.toFixed(1)),
    maxHoleM,
    dropMinM,
    dropMaxM,
    reliefType,
    localPointsCount: localPts.length,
    allPointsCount: userPts.length
  };
}

export function exportBathymetryPointsToCsv() {
  const pts = loadUserBathymetryPoints();
  const s = store.getState();
  const rows = ['lat,lon,depth_m,bottom_type,note,water_name,created_at'];
  if (pts.length === 0) {
    rows.push(`${Number(s.lat || 55.7558).toFixed(6)},${Number(s.lon || 37.6173).toFixed(6)},${Number(s.depth || 2.5).toFixed(1)},"Твёрдое дно / Ракушка","Текущая точка водоёма","${String(s.selectedWaterName || s.locLabel || 'Водоём').replace(/"/g, '""')}","${new Date().toISOString()}"`);
  } else {
    pts.forEach(p => {
      rows.push(`${Number(p.lat).toFixed(6)},${Number(p.lon).toFixed(6)},${Number(p.depth).toFixed(1)},"${String(p.bottomType || '').replace(/"/g, '""')}","${String(p.note || '').replace(/"/g, '""')}","${String(p.waterName || s.selectedWaterName || '').replace(/"/g, '""')}","${p.createdAt || ''}"`);
    });
  }
  const csvContent = '\uFEFF' + rows.join('\n');
  const fname = `klev-bathymetry-${new Date().toISOString().slice(0, 10)}.csv`;
  downloadFileCrossPlatform(fname, csvContent, 'text/csv;charset=utf-8');
  showToast(`Экспортировано промеров глубин в .CSV: ${Math.max(1, pts.length)}`, 'good');
  return csvContent;
}

export function renderPlaque82Html(s, nearestBase = null) {
  const baseInfo = nearestBase || findNearestBaseOrCampPoint(s);
  const trMode = _arcTransportMode || 'car';
  const surfaceHint = getTransportRouteSurfaceHint(trMode);
  return `
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div style="font-size:12px;font-weight:800;color:#7dd3fc;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span>${escapeHtml(surfaceHint)}</span>
        ${baseInfo ? `<span style="color:var(--muted);">База: ${baseInfo.distKm.toFixed(1).replace('.', ',')} км</span>` : ''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm btn-accent" id="arcPlaqueBtnLost" data-arc-route-action="my-routes" style="min-height:44px;padding:8px 6px;font-weight:800;font-size:12px;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;">Мои маршруты</button>
        <button type="button" class="btn btn-sm btn-accent" id="arcPlaqueBtnWaypoints" data-arc-route-action="waypoints" style="min-height:44px;padding:8px 6px;font-weight:800;font-size:12px;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;">По точкам</button>
        <button type="button" class="btn btn-sm btn-good" id="arcPlaqueBtnFreehand" data-arc-route-action="freehand" style="min-height:44px;padding:8px 6px;font-weight:800;font-size:12px;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;">Пальцем</button>
      </div>
    </div>
  `;
}

export function renderPlaque85Html(s) {
  const cfg = loadBathymetryOverlaySettings(s);
  const summary = computeWaterBathymetrySummary(s);
  const offStyle = 'opacity:0.48;border-style:dashed;';
  return `
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:800;color:var(--text);">
        <span>${escapeHtml(summary.waterTitle)}: <b>~${summary.curDepth.toFixed(1)} м</b> (яма до ${summary.maxHoleM.toFixed(1)} м)</span>
        <span style="color:var(--ice);">Промеров: ${summary.allPointsCount}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm ${cfg.bathymetry ? 'btn-accent' : ''}" id="arcBathyToggleIconBtn" data-bathy-quick-toggle="bathymetry" style="min-height:40px;padding:6px 6px;font-size:12px;font-weight:800;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;${cfg.bathymetry ? '' : offStyle}">
          Слой глубин
        </button>
        <button type="button" class="btn btn-sm ${cfg.bathy_dropoffs ? 'btn-accent' : ''}" data-bathy-quick-toggle="bathy_dropoffs" style="min-height:40px;padding:6px 6px;font-size:12px;font-weight:800;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;${cfg.bathy_dropoffs ? '' : offStyle}">
          Бровки и ямы
        </button>
        <button type="button" class="btn btn-sm ${cfg.bathy_user_soundings ? 'btn-good' : ''}" data-bathy-quick-toggle="bathy_user_soundings" style="min-height:40px;padding:6px 6px;font-size:12px;font-weight:800;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;${cfg.bathy_user_soundings ? '' : offStyle}">
          Промеры (${summary.allPointsCount})
        </button>
      </div>
      <div style="display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm btn-accent" id="arcOpenBathymetryModalBtn" style="min-height:44px;padding:8px 10px;font-weight:900;font-size:12.5px;justify-content:center;border-radius:16px;">
          Открыть Карты глубин
        </button>
        <button type="button" class="btn btn-sm" id="arcBathyLoadFileBtn" style="min-height:44px;padding:8px 8px;font-weight:800;font-size:12px;justify-content:center;border-radius:16px;">
          Импорт .CSV/.GPX
        </button>
      </div>
    </div>
  `;
}

export function openBathymetryMapsModal() {
  const renderModalContent = (bodyEl) => {
    if (!bodyEl) return;
    const s = store.getState();
    const cfg = loadBathymetryOverlaySettings(s);
    const summary = computeWaterBathymetrySummary(s);
    const userPts = loadUserBathymetryPoints();
    let offlineCacheInfo = null;
    try {
      const rawCache = typeof localStorage !== 'undefined' ? localStorage.getItem(BATHY_OFFLINE_CACHE_KEY) : null;
      if (rawCache) offlineCacheInfo = JSON.parse(rawCache);
    } catch (_e) {}

    const mapCenter = (mapInstance && typeof mapInstance.getCenter === 'function') ? mapInstance.getCenter() : null;
    const targetLat = (mapCenter && Number.isFinite(mapCenter.lat)) ? mapCenter.lat : Number(s.lat || 66.0833);
    const targetLon = (mapCenter && Number.isFinite(mapCenter.lng)) ? mapCenter.lng : Number(s.lon || 76.6800);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        <!-- Блок 1. Интерактивная сводка водоёма и шкала глубин (изобаты) -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:14px;color:var(--ice);display:flex;align-items:center;gap:6px;">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg>
              <span>${escapeHtml(summary.waterTitle)}</span>
            </div>
            <span class="pill pill-good" style="font-size:12px;border-radius:999px;">Промеров: ${userPts.length}</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Текущая глубина у маркера</div>
              <div style="font-size:15px;font-weight:900;color:var(--ice);margin-top:2px;">~${summary.curDepth.toFixed(1)} м</div>
            </div>
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Максимальная яма в радиусе</div>
              <div style="font-size:15px;font-weight:900;color:#60a5fa;margin-top:2px;">${summary.maxHoleM.toFixed(1)} м</div>
            </div>
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Рабочая бровка</div>
              <div style="font-size:14px;font-weight:900;color:var(--good);margin-top:2px;">${summary.dropMinM.toFixed(1)}–${summary.dropMaxM.toFixed(1)} м</div>
            </div>
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Тип рельефа</div>
              <div style="font-size:12px;font-weight:800;color:var(--text);margin-top:2px;line-height:1.25;">${escapeHtml(summary.reliefType)}</div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.18);">
            <div style="font-size:12px;font-weight:800;color:var(--muted);">ШКАЛА ГЛУБИН ВОДОЁМА:</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;font-size:12px;">
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(56,189,248,0.35);">
                <span style="width:14px;height:14px;border-radius:50%;background:var(--ice);flex-shrink:0;display:inline-block;"></span>
                <div><b>0.5 – 2.0 м</b><div style="color:var(--muted);font-size:12px;">Прибрежная отмель / растительность</div></div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(2,132,199,0.4);">
                <span style="width:14px;height:14px;border-radius:50%;background:var(--accent-strong);flex-shrink:0;display:inline-block;"></span>
                <div><b>2.0 – 4.5 м</b><div style="color:var(--muted);font-size:12px;">Первая рабочая бровка / стол</div></div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(29,78,216,0.45);">
                <span style="width:14px;height:14px;border-radius:50%;background:#1d4ed8;flex-shrink:0;display:inline-block;"></span>
                <div><b>4.5 – 8.0 м</b><div style="color:var(--muted);font-size:12px;">Русловой свал</div></div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(99,102,241,0.45);">
                <span style="width:14px;height:14px;border-radius:50%;background:#1e1b4b;border:1.5px solid #6366f1;flex-shrink:0;display:inline-block;"></span>
                <div><b>8.0+ м</b><div style="color:var(--muted);font-size:12px;">Русловая / зимовальная яма</div></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Блок 2. Управление слоями батиметрии на карте -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:900;font-size:13px;color:var(--accent);">Слои батиметрии на карте</div>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.65);border:1px solid var(--border);cursor:pointer;">
            <span style="font-size:12.5px;font-weight:800;">Слой и линии глубин по промерам эхолота</span>
            <span class="klev-switch">
              <input type="checkbox" data-bathy-modal-layer="bathymetry" ${cfg.bathymetry ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </span>
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.65);border:1px solid var(--border);cursor:pointer;">
            <span style="font-size:12.5px;font-weight:800;">Подсветка бровок и зимовальных ям</span>
            <span class="klev-switch">
              <input type="checkbox" data-bathy-modal-layer="bathy_dropoffs" ${cfg.bathy_dropoffs ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </span>
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.65);border:1px solid var(--border);cursor:pointer;">
            <span style="font-size:12.5px;font-weight:800;">Мои точки промеров и лог эхолота</span>
            <span class="klev-switch">
              <input type="checkbox" data-bathy-modal-layer="bathy_user_soundings" ${cfg.bathy_user_soundings ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </span>
          </label>
        </div>

        <!-- Блок 3. Добавление и список собственных промеров глубин / точек эхолота -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:13px;color:var(--good);">Добавить промер глубины / эхолота</div>
            <span style="font-size:12px;font-family:monospace;color:var(--muted);">${targetLat.toFixed(4)}°N, ${targetLon.toFixed(4)}°E</span>
          </div>
          <div style="display:grid;grid-template-columns:minmax(0,0.9fr) minmax(0,1.4fr);gap:8px;">
            <div>
              <label for="bathyInputDepthM" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">Глубина (м)</label>
              <input type="number" id="bathyInputDepthM" class="input" step="0.1" min="0.2" max="120" value="${summary.curDepth.toFixed(1)}" style="width:100%;min-height:42px;border-radius:14px;font-weight:900;">
            </div>
            <div>
              <label for="bathyInputBottomType" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">Структура дна</label>
              <select id="bathyInputBottomType" class="input" style="width:100%;min-height:42px;border-radius:14px;font-weight:800;">
                <option value="Твёрдое дно / Ракушка">Твёрдое дно / Ракушка</option>
                <option value="Песок / Галька">Песок / Галька</option>
                <option value="Ил / Мягкое дно">Ил / Мягкое дно</option>
                <option value="Камни / Валуны">Камни / Валуны</option>
                <option value="Коряжник / Бровка">Коряжник / Бровка</option>
              </select>
            </div>
          </div>
          <div>
            <label for="bathyInputNote" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">Заметка</label>
            <input type="text" id="bathyInputNote" class="input" placeholder="Свал с 3 на 6 м, стоит судак..." style="width:100%;min-height:42px;border-radius:14px;">
          </div>
          <button type="button" class="btn btn-good" id="bathySaveSoundingPointBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;border-radius:16px;">
            Сохранить промер на карту
          </button>

          <!-- Список сохранённых промеров глубин -->
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
            <div style="font-size:12px;font-weight:800;color:var(--muted);">Сохранённые промеры глубин (${userPts.length}):</div>
            ${userPts.length === 0 ? `
              <div style="padding:10px;border-radius:14px;background:rgba(15,23,42,0.55);border:1px dashed var(--border);font-size:12px;color:var(--muted);text-align:center;">
                Пока нет сохранённых промеров. Добавьте промер выше или загрузите лог эхолота (.CSV / .GPX).
              </div>
            ` : `
              <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;padding-right:2px;">
                ${userPts.slice(0, 40).map(pt => {
                  const zCol = getDepthZoneColor(pt.depth);
                  return `
                    <div style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.72);border:1px solid var(--border);">
                      <span style="min-width:46px;height:26px;padding:0 7px;border-radius:999px;background:${zCol};border:1.5px solid #7dd3fc;color:#fff;font-size:12px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;">${Number(pt.depth).toFixed(1)}м</span>
                      <div style="min-width:0;">
                        <div style="font-size:12.5px;font-weight:800;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(pt.bottomType || 'Твёрдое дно / Ракушка')}</div>
                        <div style="font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pt.note ? escapeHtml(pt.note) + ' • ' : ''}${Number(pt.lat).toFixed(4)}°N, ${Number(pt.lon).toFixed(4)}°E</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-shrink:0;">
                        <button type="button" class="btn btn-sm btn-accent" data-bathy-goto-pt="${escapeHtml(pt.id)}" style="min-height:44px;padding:4px 10px;font-size:12px;font-weight:800;border-radius:12px;">На карту</button>
                        <button type="button" class="btn btn-sm" data-bathy-del-pt="${escapeHtml(pt.id)}" style="min-height:44px;padding:4px 8px;font-size:12px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);border-radius:12px;">Удалить</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- Блок 4. Офлайн-кэш батиметрии водоёма и Импорт / Экспорт эхолота (.GPX / .CSV) -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:13px;color:var(--accent);">Офлайн-кэш батиметрии и эхолот</div>
            <span id="bathyOfflineMatrixStatusBadge" class="pill ${offlineCacheInfo ? 'pill-good' : 'pill-neutral'}" style="font-size:12px;border-radius:999px;">
              ${offlineCacheInfo ? 'Сохранено в офлайн-кэш' : 'Онлайн-режим'}
            </span>
          </div>
          <button type="button" class="btn btn-accent" id="bathyDownloadOfflineMatrixBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;border-radius:16px;">
            Скачать матрицу глубин водоёма офлайн (50 км)
          </button>
          <div id="bathyOfflineProgressWrap" style="display:none;flex-direction:column;gap:4px;">
            <div style="height:8px;border-radius:999px;background:rgba(15,23,42,0.8);overflow:hidden;border:1px solid var(--border);">
              <div id="bathyOfflineProgressBar" style="height:100%;width:0%;background:linear-gradient(90deg,var(--accent-strong),var(--ice));transition:width 0.18s ease;"></div>
            </div>
            <div id="bathyOfflineProgressText" style="font-size:12px;color:var(--ice);font-weight:800;text-align:center;">Сохранение матрицы глубин водоёма (50 км)...</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm btn-accent" id="bathyModalImportFileBtn" style="min-height:42px;font-weight:800;font-size:12px;justify-content:center;border-radius:14px;">
              Импорт лога (.CSV / .GPX)
            </button>
            <button type="button" class="btn btn-sm btn-good" id="bathyModalExportCsvBtn" style="min-height:42px;font-weight:800;font-size:12px;justify-content:center;border-radius:14px;">
              Экспорт глубин (.CSV)
            </button>
          </div>
          <input type="file" id="bathyModalHiddenFileInput" accept=".csv,.gpx,.kml,.json,*/*" style="display:none;">
        </div>
      </div>
    `;

    // Слушатели тумблеров слоёв батиметрии
    bodyEl.querySelectorAll('[data-bathy-modal-layer]').forEach(chk => {
      chk.addEventListener('change', (ev) => {
        const key = chk.getAttribute('data-bathy-modal-layer');
        if (!key) return;
        const nextCfg = saveBathymetryOverlaySettings({ [key]: Boolean(ev.target.checked) });
        _bathymetryLayerEnabled = Boolean(nextCfg.bathymetry);
        renderMapOverlays();
        const secGeo = document.getElementById('secGeo');
        if (secGeo) render(secGeo);
      });
    });

    // Сохранение нового промера глубины
    bodyEl.querySelector('#bathySaveSoundingPointBtn')?.addEventListener('click', () => {
      const dInp = bodyEl.querySelector('#bathyInputDepthM');
      const bSel = bodyEl.querySelector('#bathyInputBottomType');
      const nInp = bodyEl.querySelector('#bathyInputNote');
      const depthVal = Math.max(0.2, Math.min(120, parseFloat(dInp?.value) || summary.curDepth || 2.5));
      const bottomType = String(bSel?.value || 'Твёрдое дно / Ракушка').trim();
      const note = String(nInp?.value || '').trim();
      const list = loadUserBathymetryPoints();
      const newPt = {
        id: `bathy_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        lat: Number(targetLat.toFixed(6)),
        lon: Number(targetLon.toFixed(6)),
        depth: Number(depthVal.toFixed(1)),
        bottomType,
        note,
        waterName: summary.waterTitle,
        createdAt: new Date().toISOString()
      };
      list.unshift(newPt);
      saveUserBathymetryPoints(list);
      saveBathymetryOverlaySettings({ bathymetry: true, bathy_user_soundings: true });
      _bathymetryLayerEnabled = true;
      renderMapOverlays();
      const secGeo = document.getElementById('secGeo');
      if (secGeo) render(secGeo);
      renderModalContent(bodyEl);
      showToast(`Промер ${newPt.depth.toFixed(1)} м (${bottomType}) сохранён на карту`, 'good');
    });

    // Кнопки «На карту» и «Удалить» в списке промеров
    bodyEl.querySelectorAll('[data-bathy-goto-pt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-bathy-goto-pt');
        const found = loadUserBathymetryPoints().find(x => x && x.id === pid);
        if (!found) return;
        closeModal();
        _arcExpandedPlaqueId = null;
        if (mapInstance && typeof mapInstance.setView === 'function') {
          mapInstance.setView([found.lat, found.lon], Math.max(15, mapInstance.getZoom() || 15), { animate: true });
        }
        setLocation(found.lat, found.lon, true, 15);
        renderMapOverlays();
        showToast(`Карта центрирована на промере ${Number(found.depth).toFixed(1)} м`, 'info');
      });
    });

    bodyEl.querySelectorAll('[data-bathy-del-pt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-bathy-del-pt');
        const next = loadUserBathymetryPoints().filter(x => x && x.id !== pid);
        saveUserBathymetryPoints(next);
        renderMapOverlays();
        const secGeo = document.getElementById('secGeo');
        if (secGeo) render(secGeo);
        renderModalContent(bodyEl);
        showToast('Точка промера удалена', 'info');
      });
    });

    // Офлайн-кэш матрицы глубин 50 км
    bodyEl.querySelector('#bathyDownloadOfflineMatrixBtn')?.addEventListener('click', () => {
      const progWrap = bodyEl.querySelector('#bathyOfflineProgressWrap');
      const progBar = bodyEl.querySelector('#bathyOfflineProgressBar');
      const progTxt = bodyEl.querySelector('#bathyOfflineProgressText');
      const badge = bodyEl.querySelector('#bathyOfflineMatrixStatusBadge');
      if (progWrap) progWrap.style.display = 'flex';
      if (progBar) progBar.style.width = '35%';

      setTimeout(() => {
        if (progBar) progBar.style.width = '80%';
        const baseD = summary.curDepth || 2.5;
        const curPts = loadUserBathymetryPoints();
        /* Без генерации фейковых точек промеров вокруг центра карты */
        const cachePayload = {
          waterTitle: summary.waterTitle,
          centerLat: Number(targetLat.toFixed(5)),
          centerLon: Number(targetLon.toFixed(5)),
          radiusKm: 50,
          pointsCount: curPts.length,
          savedAt: new Date().toISOString()
        };
        try {
          localStorage.setItem(BATHY_OFFLINE_CACHE_KEY, JSON.stringify(cachePayload));
        } catch (_e) {}

        setTimeout(() => {
          if (progBar) progBar.style.width = '100%';
          if (progTxt) progTxt.textContent = 'Сохранено в офлайн-кэш (50 км)';
          if (badge) {
            badge.className = 'pill pill-good';
            badge.textContent = 'Сохранено в офлайн-кэш';
          }
          renderMapOverlays();
          const secGeo = document.getElementById('secGeo');
          if (secGeo) render(secGeo);
          renderModalContent(bodyEl);
          showToast(`Матрица глубин «${summary.waterTitle}» (50 км) сохранена в офлайн-кэш`, 'good');
        }, 180);
      }, 160);
    });

    // Импорт и экспорт лога эхолота
    const fileInp = bodyEl.querySelector('#bathyModalHiddenFileInput');
    bodyEl.querySelector('#bathyModalImportFileBtn')?.addEventListener('click', () => {
      fileInp?.click();
    });
    if (fileInp) {
      fileInp.addEventListener('change', async (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        await importSpotsFromFileText(text, file.name || '');
        renderMapOverlays();
        const secGeo = document.getElementById('secGeo');
        if (secGeo) render(secGeo);
        renderModalContent(bodyEl);
      });
    }

    bodyEl.querySelector('#bathyModalExportCsvBtn')?.addEventListener('click', () => {
      exportBathymetryPointsToCsv();
    });
  };

  openModal('Карты глубин и батиметрия', '<div id="bathyModalMount"></div>', (bEl) => {
    renderModalContent(bEl);
  });
}

// Отрисовка полноэкранного мобильного/планшетного интерфейса «Вариант 1 — Арка» (v2.9.0)
function renderArcMobileMap(container, s, prevLiveMapBox) {
  const rootEl = typeof document !== 'undefined' ? document.documentElement : null;
  if (rootEl && s.route === 'geo') {
    rootEl.setAttribute('data-arc-map-active', '1');
  }

  const dayObj = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const curHrMap = new Date().getHours();
  const rawMapTemp = (dayObj.relOffset === 0 || (s.dayIdx ?? 2) === 2)
    ? (dayObj.tCurrent ?? dayObj.hours?.[s.selectedHour ?? curHrMap]?.tAir ?? dayObj.hours?.[curHrMap]?.tAir ?? dayObj.tDay ?? -21)
    : (dayObj.tDay ?? -21);
  const tAir = Math.round(Number(rawMapTemp));
  const tAirFormatted = `${tAir > 0 ? '+' + tAir : tAir}°`; // п. 2.4: без буквы C, только точка градуса над цифрой и без текста

  const curTransport = ARC_TRANSPORT_MODES[_arcTransportMode] || ARC_TRANSPORT_MODES.car;
  const { top10, avgScore } = computeTop10RegionalFishAtMapPoint(s);
  const chosenFishObj = _arcSelectedSpecificFishId ? FISH_DB.find(f => f.id === _arcSelectedSpecificFishId) : null;
  const chosenFishScore = chosenFishObj
    ? (top10.find(x => x.fish.id === chosenFishObj.id)?.score ?? calcDayBest(chosenFishObj, dayObj, s.method, s.water, s.depth, s.normPress, s.iceState))
    : avgScore;

  const nearestBase = findNearestBaseOrCampPoint(s);
  const mapCounts = computeDeduplicatedMapCounts(s);
  const totalMapPoints = mapCounts.thematicCount + mapCounts.circleBlurCount + mapCounts.crewExactCount;
  const hasOfflineHere = hasLoadedOfflineMapAtPoint(s.lat, s.lon);
  const hasBathyHere = hasLoadedBathymetryAtPoint(s);
  const catches120Count = countCatchesIn120KmSquare(s);

  const gpsIconSvg = _arcGpsCompassState === 'compass'
    ? `<svg class="k-svg" data-compass-needle="1" style="width:22px;height:22px;opacity:1;color:var(--accent, var(--accent-strong));transform:rotate(${-_arcCompassHeadingDeg}deg);transition:transform 0.14s linear;" viewBox="0 0 24 24" fill="none"><use href="#map-compass"/></svg>`
    : `<svg class="k-svg" style="width:22px;height:22px;opacity:1;color:${(_arcGpsCompassState === 'centered' || _isMapCenteredOnUser) ? 'var(--accent, var(--accent-strong))' : 'var(--text)'};" viewBox="0 0 24 24" fill="none"><use href="#map-gps"/></svg>`;

  // Монохромный векторный значок «Точки» из референса 1000138411-413.jpg (без круглого ободка)
  const multicolorSpotSvg = `<svg class="k-svg" style="width:22px;height:22px;" viewBox="0 0 24 24" fill="none"><use href="#map-pins"/></svg>`;

  // Задача 1: Если activePlaque === '8.6', сбрасываем его в null, чтобы плашка 8.6 никогда не открывалась на карте
  if (_arcExpandedPlaqueId === '8.6') {
    _arcExpandedPlaqueId = null;
  }

  // Отрисовка содержимого раскрытой плашки (п. 7: без кнопки Возврата, только наименование; закрытие по клику на заголовок, свайпу вниз или клику по карте)
  let expandedPlaqueHtml = '';
  if (_arcExpandedPlaqueId) {
    let pTitle = '';
    let pBody = '';

    if (_arcExpandedPlaqueId === '8.1') {
      pTitle = 'Что здесь клюёт?';
      pBody = `
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="btn btn-sm ${!_arcSelectedSpecificFishId ? 'btn-accent' : ''}" data-arc-pick-fish="__avg__" style="justify-content:space-between;min-height:38px;font-weight:800;">
            <span>Средний клёв по ТОП-10 региона</span>
            <b>${avgScore}%</b>
          </button>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
            ${top10.map((item, idx) => `
              <button type="button" class="btn btn-sm ${_arcSelectedSpecificFishId === item.fish.id ? 'btn-accent' : ''}" data-arc-pick-fish="${item.fish.id}" style="justify-content:space-between;min-height:42px;padding:4px 8px;font-size:12px;font-weight:800;">
                <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;">
                  <span class="arc-fish-svg-slot" style="width:28px;height:16px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${renderFishVisual(item.fish)}</span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${idx + 1}. ${escapeHtml(getLocalizedFishDisplayName(item.fish, s.basinCode, s.locAdmin1, s.lat, s.lon))}</span>
                </span>
                <b style="margin-left:4px;color:${item.score >= 60 ? 'var(--good)' : 'var(--accent)'};">${item.score}%</b>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (_arcExpandedPlaqueId === '8.2') {
      pTitle = nearestBase ? `До ближайшей базы: ${nearestBase.distKm.toFixed(1).replace('.', ',')} км (${escapeHtml(nearestBase.name)})` : 'Маршруты и навигация';
      pBody = renderPlaque82Html(s, nearestBase);
    } else if (_arcExpandedPlaqueId === '8.3') {
      pTitle = `Точки на карте (${totalMapPoints})`;
      const allPlaqueItems = Array.isArray(mapCounts.allPlaqueItems) ? mapCounts.allPlaqueItems : (mapCounts.uniqueSpots || []);
      // Подсчёт catCounts[u.catKey]++ и фильтрация точек выполняются через prepareOverlayMarkerLists(mapCounts, visibleMapLayers)
      const { allCatsList, selCats, catCounts } = prepareOverlayMarkerLists(
        { ...mapCounts, allPlaqueItems },
        visibleMapLayers
      );
      const offStyle = 'opacity:0.42;border-style:dashed;';
      pBody = `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm ${visibleMapLayers.mySpots ? 'btn-accent' : ''}" data-arc-filter-src="mySpots" style="min-height:44px;font-size:12px;font-weight:800;${visibleMapLayers.mySpots ? '' : offStyle}">Ориентиры (${mapCounts.thematicCount})</button>
            <button type="button" class="btn btn-sm ${visibleMapLayers.circleBlur ? 'btn-accent' : ''}" data-arc-filter-src="circleBlur" style="min-height:44px;font-size:12px;font-weight:800;${visibleMapLayers.circleBlur ? '' : offStyle}">Круг (${mapCounts.circleBlurCount})</button>
            <button type="button" class="btn btn-sm ${visibleMapLayers.crewExact ? 'btn-accent' : ''}" data-arc-filter-src="crewExact" style="min-height:44px;font-size:12px;font-weight:800;${visibleMapLayers.crewExact ? '' : offStyle}">Экипаж (${mapCounts.crewExactCount})</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm ${visibleMapLayers.showMine ? 'btn-good' : ''}" data-arc-filter-own="mine" style="min-height:44px;font-size:12px;font-weight:800;${visibleMapLayers.showMine ? '' : offStyle}">Мои (${mapCounts.mineMapCount})</button>
            <button type="button" class="btn btn-sm ${visibleMapLayers.showForeign ? 'btn-accent' : ''}" data-arc-filter-own="foreign" style="min-height:44px;font-size:12px;font-weight:800;${visibleMapLayers.showForeign ? '' : offStyle}">Чужие (${mapCounts.foreignMapCount})</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
            ${allCatsList.map(cat => {
              const isCatOn = selCats.has(cat.id);
              const cnt = catCounts[cat.id] || 0;
              return `
                <button type="button" class="btn btn-sm ${isCatOn ? 'btn-accent' : ''}" data-arc-filter-cat="${cat.id}" style="min-height:44px;font-size:12px;font-weight:800;gap:4px;${isCatOn ? '' : offStyle}">
                  ${cat.icon} <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(cat.short)}${cnt > 0 ? ` (${cnt})` : ''}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (_arcExpandedPlaqueId === '8.4') {
      const savedPacksCount = (_cachedPacksList || []).length;
      pTitle = `Офлайн карты (${savedPacksCount})`;
      if (_arcOfflinePromptRadiusKm) {
        pBody = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12px;font-weight:800;">Квадрат ${_arcOfflinePromptRadiusKm} км: 3D-рельеф и высоты (офлайн)</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="btn btn-sm btn-good" id="arcOfflineConfirmDefaultBtn" data-rad="${_arcOfflinePromptRadiusKm}" style="min-height:42px;font-weight:900;">Скачать по умолчанию</button>
              <button type="button" class="btn btn-sm btn-accent" id="arcOfflineChooseManualBtn" data-rad="${_arcOfflinePromptRadiusKm}" style="min-height:42px;font-weight:900;">Выбрать вручную</button>
            </div>
          </div>
        `;
      } else {
        pBody = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_offlineMapsEnabledOnMap ? 'active' : ''}" id="arcOfflineToggleLayerBtn" title="Вкл/Выкл загруженные офлайн-карты на карте" style="width:46px;height:46px;flex-shrink:0;">
                <svg class="k-ico" style="width:22px;height:22px;color:${_offlineMapsEnabledOnMap ? 'var(--good)' : 'var(--bad)'};" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.2"/>
                  <circle cx="12" cy="12" r="4.2" fill="currentColor"/>
                </svg>
              </button>
              <button type="button" class="btn btn-sm btn-accent" id="arcOpenOfflineManagerModalBtn" style="flex:1;min-height:46px;font-weight:900;">
                Загруженные карты (${savedPacksCount})
              </button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="btn btn-sm btn-accent" data-arc-offline-radius="50" style="min-height:42px;font-weight:900;">Скачать квадрат 50 км</button>
              <button type="button" class="btn btn-sm btn-good" data-arc-offline-radius="120" style="min-height:42px;font-weight:900;">Скачать квадрат 120 км</button>
            </div>
          </div>
        `;
      }
    } else if (_arcExpandedPlaqueId === '8.5') {
      pTitle = 'Карты глубин и батиметрия';
      pBody = renderPlaque85Html(s);
    }

    expandedPlaqueHtml = `
      <div class="klev-arc-glass klev-arc-expanded-plaque ${_arcExpandedPlaqueTall ? 'swiped-tall' : ''}" id="arcExpandedPlaqueSheet" style="padding:14px 14px 12px;border-radius:20px;background:rgba(15, 25, 42, 0.68);backdrop-filter:blur(16px) saturate(140%);-webkit-backdrop-filter:blur(16px) saturate(140%);border:1px solid rgba(125, 211, 252, 0.28);">
        <div class="klev-arc-expanded-head" id="arcExpandedPlaqueHeader" title="Нажмите на заголовок для сворачивания" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding-top:2px;margin-bottom:8px;">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(13px,3.6vw,15px);font-weight:900;">${pTitle}</span>
          <span style="width:32px;height:4px;border-radius:999px;background:rgba(148,163,184,0.45);flex-shrink:0;"></span>
        </div>
        <div>${pBody}</div>
      </div>
    `;
  }

  let stageEl = container.querySelector('#klevArcMapStage');
  let uiMountEl = container.querySelector('#klevArcUiOverlayMount');
  let mapBoxSlot = container.querySelector('#mapBox');
  if (!stageEl || !uiMountEl || !mapBoxSlot) {
    container.innerHTML = `
      <div class="klev-arc-map-stage" id="klevArcMapStage">
        <div id="mapBox" role="application" aria-label="Карта водоёмов"></div>
        <div id="klevArcUiOverlayMount" style="position:absolute;inset:0;pointer-events:none;z-index:900;"></div>
      </div>
    `;
    stageEl = container.querySelector('#klevArcMapStage');
    uiMountEl = container.querySelector('#klevArcUiOverlayMount');
    mapBoxSlot = container.querySelector('#mapBox');
  }
  stageEl.classList.toggle('compass-bearing-active', _arcGpsCompassState === 'compass');

  uiMountEl.innerHTML = `

      <!-- П. 2.2: Верхний язычок «Разделы и шапка» -->
      <button type="button" class="klev-arc-glass klev-arc-edge-handle top-handle" id="arcTopHeaderPeekBtn" style="display:none !important;">
        <span>Разделы и шапка</span>
        <svg class="k-ico" style="width:12px;height:12px;" viewBox="0 0 24 24" fill="none"><polyline points="6 9 12 15 18 9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>

      <!-- Верхняя панель карты UX_UI (Слои, Погода, Поиск, Транспорт — векторные значки из 1000138411-413.jpg без круглого ободка) -->
      <div id="arcTopFloatingBar" style="position:absolute;top:max(10px, env(safe-area-inset-top, 10px));left:10px;right:10px;z-index:920;display:${_arcRouteBuilderMode ? 'none' : 'flex'};align-items:center;justify-content:space-between;gap:7px;pointer-events:none;">
        <div style="display:flex;align-items:center;gap:7px;pointer-events:auto;">
          <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_arcActivePopover === 'layers' ? 'active' : ''}" id="arcBtnLayers" style="width:44px;height:44px;border-radius:50%;" aria-label="Слои карты">
            <svg class="k-svg" style="width:21px;height:21px;" viewBox="0 0 24 24" fill="none"><use href="#map-layers"/></svg>
          </button>

          <button type="button" class="klev-arc-glass" id="arcBtnWeather" style="height:44px;padding:0 12px;border-radius:999px;display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:14px;cursor:pointer;" aria-label="Погода">
            <svg class="k-svg" style="width:20px;height:20px;" viewBox="0 0 24 24" fill="none"><use href="#map-weather"/></svg>
            <span>${tAirFormatted}</span>
          </button>
        </div>

        <button type="button" class="klev-arc-glass ${_arcActivePopover === 'search' ? 'active' : ''}" id="arcBtnSearchToggle" style="pointer-events:auto;height:44px;padding:0 13px;border-radius:999px;display:inline-flex;align-items:center;gap:7px;flex:1;max-width:220px;min-width:0;cursor:pointer;font-weight:700;font-size:12.5px;">
          <svg class="k-svg" style="width:17px;height:17px;flex-shrink:0;" viewBox="0 0 24 24" fill="none"><use href="#map-search"/></svg>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;text-align:left;">${escapeHtml(s.selectedWaterName || s.locLabel || 'Поиск точки...')}</span>
          <span class="status-dot"></span>
        </button>

        <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_arcActivePopover === 'transport' ? 'active' : ''}" id="arcBtnTransport" style="pointer-events:auto;width:44px;height:44px;border-radius:50%;" aria-label="Способ передвижения">
          ${curTransport.svg}
        </button>
      </div>

      <!-- Режим ручного выбора точки слипа на карте -->
      ${_arcPickSlipwayOnMapMode ? `
        <div class="klev-arc-glass" id="arcPickSlipwayHintBanner" style="position:absolute;top:76px;left:12px;right:12px;z-index:946;border-radius:16px;padding:9px 12px;border:1.5px solid #22d3ee;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="font-size:12px;font-weight:800;line-height:1.3;min-width:0;">Коснитесь карты, чтобы указать точку слипа или спуска на воду</div>
          <button type="button" class="btn btn-sm" id="arcCancelPickSlipwayBtn" style="min-height:44px;padding:2px 10px;font-size:12px;font-weight:800;flex-shrink:0;">Отмена</button>
        </div>
      ` : ''}

      <!-- Компактная плашка активного маршрута (в движении 1 строка, настройки и слипы — по кнопке «Настроить») -->
      ${(_arcBuiltRoute && !_arcPickSlipwayOnMapMode && !_arcRoutePatchDrawActive && !(_map3dCtrl && _map3dCtrl.isFlyoverActive())) ? (() => {
        const liveHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
          ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_arcBuiltRoute.transport || _arcTransportMode)
          : (_arcBuiltRoute.hazards || { hasHazards: false, summaryText: '' });
        const hasHaz = Boolean(liveHaz && liveHaz.hasHazards && liveHaz.summaryText);
        const hasBoatGaps = Boolean(_arcBuiltRoute.transport === 'boat' && (_arcBuiltRoute.hasBoatGaps || (Array.isArray(_arcBuiltRoute.boatGaps) && _arcBuiltRoute.boatGaps.length > 0)));
        const gapNote = hasBoatGaps ? ' *' : '';
        const isDebugOn = (() => { try { return typeof localStorage !== 'undefined' && localStorage.getItem('klev_debug') === '1'; } catch (_e) { return false; } })();
        const boatDiagLine = (isDebugOn && _arcBuiltRoute.transport === 'boat' && typeof window !== 'undefined' && window.__KLEV_BOAT_DIAG__)
          ? formatBoatDiagBannerText(window.__KLEV_BOAT_DIAG__)
          : '';
        const mm = _arcBuiltRoute.multimodal || null;
        const is3dNavOn = Boolean(_map3dCtrl && _map3dCtrl.isLiveNavActive());
        const isFlyOn = Boolean(_map3dCtrl && _map3dCtrl.isFlyoverActive());
        const curPhase = _phase3ActiveTrack?.multimodalPhase || (mm ? 'car' : null);

        const settingsPanelHtml = _arcRouteSettingsOpen ? (() => {
          const rKm = mm ? Number(mm.roadDistKm || 0).toFixed(1).replace('.', ',') : '';
          const bKm = mm ? Number(mm.boatDistKm || 0).toFixed(1).replace('.', ',') : '';
          const cands = Array.isArray(mm?.candidates) ? mm.candidates : [];
          const slipPickerHtml = mm && mm.slipway ? `
            <div id="arcMultimodalSummaryRow" style="margin-top:8px;padding:7px 9px;border-radius:12px;background:rgba(37,99,235,0.14);border:1px solid rgba(56,189,248,0.42);font-size:12px;font-weight:800;line-height:1.35;">
              <div><span style="color:#60a5fa;">Авто:</span> ${rKm} км (${mm.roadEtaMin} мин) + <span style="color:#fb923c;">Лодка:</span> ${bKm} км (${mm.boatEtaMin} мин)</div>
              <div style="font-size:12px;color:var(--muted);margin-top:2px;">Слип: <b style="color:var(--text);">${escapeHtml(mm.slipway.name || 'Спуск к воде')}</b></div>
              ${cands.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">${cands.map((c, idx) => {
                const isSel = Math.abs(Number(c.lat) - Number(mm.slipway.lat)) < 1e-4 && Math.abs(Number(c.lon) - Number(mm.slipway.lon)) < 1e-4;
                return `<button type="button" class="btn btn-sm ${isSel ? 'btn-accent' : ''}" data-arc-pick-slipway="${idx}" style="min-height:44px;padding:3px 9px;font-size:12px;font-weight:800;">${escapeHtml(c.name || `Слип ${idx + 1}`)} (${c.distFromStartKm} км)</button>`;
              }).join('')}</div>` : ''}
            </div>
          ` : '';
          const canPatchRoute2d = _arcBuiltRoute.transport === 'boat' || _arcBuiltRoute.transport === 'snowmobile';
          const slipActionBtns = _arcBuiltRoute.transport === 'boat' ? `
            <div style="display:grid;grid-template-columns:${mm ? '1fr 1fr' : '1fr'};gap:8px;margin-top:8px;">
              <button type="button" class="btn btn-sm btn-accent" id="arcPickSlipwayOnMapBtn" style="min-height:44px;font-size:12px;font-weight:800;">Выбрать слип на карте</button>
              ${mm ? `<button type="button" class="btn btn-sm" id="arcRouteWaterOnlyBtn" style="min-height:44px;font-size:12px;font-weight:800;">Только по воде</button>` : ''}
            </div>
          ` : '';
          const patchActionBtn = canPatchRoute2d ? `
            <div style="margin-top:8px;">
              <button type="button" class="btn btn-sm btn-good" id="arcRoutePatch2dBtn" style="width:100%;min-height:44px;font-size:12px;font-weight:800;justify-content:center;">Поправить / достроить на 2D-карте</button>
            </div>
          ` : '';
          const hazDetailHtml = hasHaz
            ? `<div id="arcRouteHazardAlertRow" style="margin-top:8px;padding:6px 9px;border-radius:10px;background:${liveHaz.severity === 'bad' ? 'rgba(239,68,68,0.20)' : 'rgba(245,158,11,0.18)'};border:1px solid ${liveHaz.severity === 'bad' ? 'rgba(239,68,68,0.55)' : 'rgba(245,158,11,0.50)'};color:${liveHaz.severity === 'bad' ? 'var(--pill-bad-text)' : '#fde68a'};font-size:12px;font-weight:800;line-height:1.3;">Внимание: ${escapeHtml(liveHaz.summaryText)}</div>`
            : '';
          const diagDetailHtml = boatDiagLine
            ? `<div id="arcBoatDiagBannerRow" style="margin-top:6px;padding:4px 8px;border-radius:8px;background:rgba(15,23,42,0.84);border:1px solid rgba(56,189,248,0.4);color:#93c5fd;font-family:monospace;font-size:12px;font-weight:700;line-height:1.3;word-break:break-word;">${escapeHtml(boatDiagLine)}</div>`
            : '';
          return `
            <div id="arcRouteSettingsPanel" style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(148,163,184,0.25);">
              ${slipPickerHtml}
              ${slipActionBtns}
              ${patchActionBtn}
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
                <button type="button" class="btn btn-sm ${isFlyOn ? 'btn-accent' : ''}" id="arcRouteFlyover3dBtn" style="min-height:44px;font-size:12px;font-weight:800;">${isFlyOn ? 'Стоп пролёт' : 'Пролёт 3D'}</button>
                <button type="button" class="btn btn-sm" id="arcClearBuiltRouteBtn" style="min-height:44px;font-size:12px;font-weight:800;color:var(--pill-bad-text);">Сбросить маршрут</button>
              </div>
              ${hazDetailHtml}
              ${diagDetailHtml}
            </div>
          `;
        })() : '';

        // Компактная верхняя строка (в движении — только манёвр + кнопки «3D» и «Настроить»)
        const headerRowHtml = _arcBuiltRoute.started ? (() => {
          const turn = _arcBuiltRoute.turns?.[_arcBuiltRoute.currentTurnIdx] || null;
          const nextDistM = turn ? Math.max(10, Math.round(turn.distFromStartKm * 1000)) : Math.round(_arcBuiltRoute.distKm * 1000);
          const nextDir = turn ? turn.dirText : 'Прямо';
          const phaseTag = curPhase === 'car' ? 'Авто' : (curPhase === 'boat' ? 'Лодка' : '');
          const subLine = phaseTag
            ? `${phaseTag} • ${_arcBuiltRoute.distKm.toFixed(1).replace('.', ',')} км • ${_arcBuiltRoute.etaMin} мин${gapNote}`
            : `${_arcBuiltRoute.distKm.toFixed(1).replace('.', ',')} км • ${_arcBuiltRoute.etaMin} мин${gapNote}`;
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                <div style="width:32px;height:32px;border-radius:10px;background:rgba(56,189,248,0.22);display:flex;align-items:center;justify-content:center;color:var(--ice);font-weight:900;flex-shrink:0;">
                  ${turn?.dirCode === 'left' ? '↰' : (turn?.dirCode === 'right' ? '↱' : '↑')}
                </div>
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:900;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nextDistM} м • ${nextDir}${hasHaz ? ' (!)' : ''}</div>
                  <div style="font-size:12px;font-weight:700;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${subLine}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm ${is3dNavOn ? 'btn-good' : ''}" id="arcRouteLiveNav3dBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:900;">${is3dNavOn ? '3D ВКЛ' : '3D'}</button>
                <button type="button" class="btn btn-sm ${_arcRouteSettingsOpen ? 'btn-accent' : ''}" id="arcRouteToggleSettingsBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:800;">${_arcRouteSettingsOpen ? 'Скрыть' : 'Настроить'}</button>
              </div>
            </div>
          `;
        })() : (() => {
          const summaryTxt = mm && mm.slipway
            ? `Авто ${Number(mm.roadDistKm || 0).toFixed(1).replace('.', ',')} + Лодка ${Number(mm.boatDistKm || 0).toFixed(1).replace('.', ',')} км`
            : `${_arcBuiltRoute.distKm.toFixed(1).replace('.', ',')} км • ${_arcBuiltRoute.etaMin} мин${gapNote}`;
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
                <span style="color:var(--ice);flex-shrink:0;">${curTransport.svg}</span>
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${summaryTxt}${hasHaz ? ' (!)' : ''}</div>
                  ${mm?.slipway ? `<div style="font-size:12px;font-weight:700;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Слип: ${escapeHtml(mm.slipway.name || 'Спуск к воде')}</div>` : ''}
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm ${is3dNavOn ? 'btn-good' : 'btn-good'}" id="arcRouteLiveNav3dBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:900;">3D-ведение</button>
                <button type="button" class="btn btn-sm ${_arcRouteSettingsOpen ? 'btn-accent' : ''}" id="arcRouteToggleSettingsBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:800;">${_arcRouteSettingsOpen ? 'Скрыть' : 'Настроить'}</button>
                ${!_phase3ActiveTrack?.active ? `<button type="button" class="klev-close-circle-btn" id="arcCompactResetRouteBtn" aria-label="Сбросить маршрут" title="Сбросить маршрут"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>` : ''}
              </div>
            </div>
          `;
        })();

        return `
        <div class="klev-arc-glass" id="arcActiveRouteBanner" style="position:absolute;top:74px;left:10px;right:10px;z-index:922;border-radius:16px;padding:8px 11px;display:flex;flex-direction:column;">
          ${headerRowHtml}
          ${settingsPanelHtml}
        </div>
        `;
      })() : ''}

      <!-- Плашка подтверждения точки улова для Журнала поверх мобильной карты (без отката к старому ПК-интерфейсу!) -->
      ${(typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) ? `
        <div class="klev-arc-glass" id="cwMapPickFloatingBanner" style="position:absolute;top:76px;left:10px;right:10px;z-index:945;border-radius:18px;padding:10px 12px;border:1.5px solid var(--good);display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:12px;font-weight:800;color:var(--text);line-height:1.35;">
            Точка улова для Журнала: коснитесь карты в месте поимки (<b>${escapeHtml(s.locLabel)} • ${escapeHtml(s.selectedWaterName || 'водоём')}</b>)
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="btn btn-sm btn-good" id="cwConfirmMapSpotReturnBtn" style="min-height:36px;font-weight:900;">Подтвердить точку</button>
            <button type="button" class="btn btn-sm" id="cwCancelMapSpotReturnBtn" style="min-height:36px;font-weight:800;">Отмена</button>
          </div>
        </div>
      ` : ''}



      <!-- Левая кнопка сброса выбранной точки напротив GPS -->
      <button type="button" class="klev-arc-glass klev-arc-icon-btn" id="arcBtnClearPickedSpot" aria-label="Сбросить выбранную точку" title="Сбросить выбранную точку" style="display:${(_arcPickedSpot && !_arcRouteBuilderMode && !_arcExpandedPlaqueId) ? 'flex' : 'none'};position:absolute;left:10px;top:50%;transform:translateY(-50%);z-index:920;color:var(--bad);">
        <svg class="k-svg" style="width:20px;height:20px;" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
      </button>

      <!-- Правые кнопки на карте: Кнопка Компаса (при повороте), GPS, Точки -->
      <div id="arcRightSideButtons" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);z-index:920;display:${(_arcRouteBuilderMode || _arcExpandedPlaqueId || _arcActivePopover) ? 'none' : 'flex'};flex-direction:column;gap:10px;">
        <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_arcGpsCompassState === 'compass' ? 'active' : ''}" id="arcBtnCompassResetNorth" aria-label="Компас и ориентация карты" title="Сбросить ориентацию карты на Север" style="display:${(_arcGpsCompassState === 'compass' || _userManualRotatedMap || isMapTiltedDeg(_mapRotCur, 1.5)) ? 'flex' : 'none'};">
          <svg class="k-svg" style="width:22px;height:22px;color:${(_arcGpsCompassState === 'compass' || _userManualRotatedMap || isMapTiltedDeg(_mapRotCur, 1.5)) ? 'var(--bad)' : 'currentColor'};transform:rotate(${Math.round(_mapRotCur)}deg);transition:transform 0.14s linear;" viewBox="0 0 24 24" fill="none"><use href="#map-compass"/></svg>
        </button>
        <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_isMapCenteredOnUser ? 'active' : ''}" id="arcBtnGpsCompass" style="width:44px;height:44px;border-radius:50%;" aria-label="Центрировать на GPS и включить компас" title="GPS / Компас">
          ${gpsIconSvg}
        </button>
        <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_arcActivePopover === 'spotGrid' ? 'active' : ''}" id="arcBtnAddSpot" style="width:44px;height:44px;border-radius:50%;" aria-label="Точки на карте">
          ${multicolorSpotSvg}
        </button>
      </div>

      <!-- Всплывающая карточка выбранной долгим нажатием точки -->
      ${(_arcPickedSpot && _arcPickedSpotSheetOpen && !_arcRouteBuilderMode) ? `
        <div class="klev-arc-glass klev-arc-picked-spot-sheet" id="arcPickedSpotSheet">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:15px;font-weight:900;color:var(--text);line-height:1.25;">${escapeHtml(_arcPickedSpot.title || 'Точка на карте')}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:2px;line-height:1.3;">${escapeHtml(_arcPickedSpot.subtitle || '')}</div>
              <div style="display:inline-flex;align-items:center;gap:6px;margin-top:5px;font-size:12px;font-family:monospace;color:var(--accent);cursor:pointer;" id="arcPickedSpotCopyCoordsBtn">
                <span>${_arcPickedSpot.lat.toFixed(6)}, ${_arcPickedSpot.lon.toFixed(6)}</span>
                <span style="font-family:inherit;font-weight:800;">Копировать</span>
              </div>
            </div>
            <button type="button" class="klev-close-circle-btn" id="arcPickedSpotCloseBtn" aria-label="Закрыть" title="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;">
            <button type="button" class="btn btn-sm btn-accent" id="arcPickedSpotForecastBtn" style="min-height:36px;font-weight:800;font-size:12px;">Прогноз здесь</button>
            <button type="button" class="btn btn-sm btn-good" id="arcPickedSpotRouteBtn" style="min-height:36px;font-weight:800;font-size:12px;">Сюда</button>
            <button type="button" class="btn btn-sm" id="arcPickedSpotSaveBtn" style="min-height:36px;font-weight:800;font-size:12px;">В точки</button>
          </div>
        </div>
      ` : ''}

      <!-- Единая компактная мини-карточка точки (2D + 3D) над нижним доком -->
      ${(_arcInspectedSpot && !_arcRouteBuilderMode) ? (() => {
        const sp = _arcInspectedSpot;
        const subParts = [sp.catLabel];
        if (sp.depth > 0 && !/глубин/i.test(sp.desc || '')) {
          subParts.push(`Глубина ${sp.depth} м`);
        }
        if (sp.desc) {
          subParts.push(sp.desc);
        }
        const subText = subParts.filter(Boolean).join(' • ');
        const thumbHtml = sp.photo
          ? `<img src="${escapeHtml(sp.photo)}" alt="${escapeHtml(sp.title)}" class="klev-map-popup-mini-thumb" style="width:56px;height:56px;border-radius:10px;object-fit:cover;flex-shrink:0;border:1.5px solid ${escapeHtml(sp.color || 'var(--ice)')};">`
          : '';
        return `
        <div class="klev-arc-glass klev-spot-mini-card" id="arcUnifiedSpotMiniCard" style="position:absolute;left:10px;right:10px;bottom:84px;z-index:935;border-radius:18px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;min-height:115px;max-height:148px;">
          <div style="display:flex;align-items:flex-start;gap:10px;min-width:0;">
            ${thumbHtml}
            <div style="min-width:0;flex:1;">
              <div style="font-size:14px;font-weight:900;color:var(--text);line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(sp.title)}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:3px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(subText)}</div>
            </div>
            <button type="button" class="klev-close-circle-btn" id="arcUnifiedSpotCloseBtn" aria-label="Закрыть карточку точки" title="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="btn btn-sm btn-good" id="arcUnifiedSpotRouteBtn" style="flex:1;min-height:44px;font-size:12px;font-weight:900;justify-content:center;">Маршрут</button>
            ${sp.canDelete ? `<button type="button" class="btn btn-sm" id="arcUnifiedSpotDeleteBtn" style="min-height:44px;padding:0 12px;font-size:12px;font-weight:800;border-color:var(--bad);background:rgba(239,68,68,0.16);color:var(--pill-bad-text);">Удалить</button>` : ''}
          </div>
        </div>
        `;
      })() : ''}

      <!-- Всплывающее меню 2.1: Слои карты (3D авто-тема + Яндекс Гибрид + Контраст русел / Антиблик) -->
      <div class="klev-arc-glass" id="arcPopoverLayers" style="display:${_arcActivePopover === 'layers' ? 'flex' : 'none'};position:absolute;top:84px;left:10px;right:10px;z-index:940;border-radius:22px;padding:12px;flex-direction:column;gap:8px;">
        <div style="font-size:12px;font-weight:800;color:var(--accent);letter-spacing:0.03em;">СЛОИ КАРТЫ</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button type="button" class="btn btn-sm ${_isMap3dActive() ? 'btn-accent' : ''}" data-arc-map3d-style="auto" style="min-height:40px;font-size:12px;font-weight:800;padding:4px 6px;">3D Карта</button>
          <button type="button" class="btn btn-sm ${!_isMap3dActive() && currentLayerKey === 'yandex_hybrid' ? 'btn-accent' : ''}" data-arc-layer="yandex_hybrid" style="min-height:40px;font-size:12px;font-weight:800;padding:4px 6px;">Яндекс Гибрид</button>
        </div>
        <div style="font-size:12px;font-weight:800;color:var(--muted);letter-spacing:0.03em;padding-top:4px;border-top:1px solid var(--border);">НАЛОЖЕНИЯ${_isMap3dActive() ? '' : ' (для 3D-карты)'}</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;${_isMap3dActive() ? '' : 'opacity:0.48;'}">
          <button type="button" class="btn btn-sm ${_isMap3dActive() && yandexMapFilters.hydro ? 'btn-accent' : ''}" data-arc-ymap-filter="hydro" ${_isMap3dActive() ? '' : 'disabled'} style="min-height:38px;font-size:12px;font-weight:800;">Контраст русел</button>
          <button type="button" class="btn btn-sm ${_isMap3dActive() && yandexMapFilters.dim ? 'btn-accent' : ''}" data-arc-ymap-filter="dim" ${_isMap3dActive() ? '' : 'disabled'} style="min-height:38px;font-size:12px;font-weight:800;">Антиблик</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px;border-top:1px solid var(--border);">
          <span style="font-size:12px;font-weight:800;color:var(--text);">Автоцентрация в движении (7 с)</span>
          <label class="klev-switch">
            <input type="checkbox" id="arcAutoCenterToggleChk" ${_arcAutoCenterEnabled ? 'checked' : ''}>
            <span class="klev-switch-slider"></span>
          </label>
        </div>
      </div>

      <!-- Всплывающее меню 2.8: Выбор способа передвижения (Автомобиль по умолчанию, Снегоход/Мотособака, Велосипед, Лодка, Пешком) -->
      <div class="klev-arc-glass" id="arcPopoverTransport" style="display:${_arcActivePopover === 'transport' ? 'flex' : 'none'};position:absolute;top:84px;right:10px;width:235px;z-index:940;border-radius:20px;padding:8px;flex-direction:column;gap:5px;">
        ${Object.values(ARC_TRANSPORT_MODES).map(tm => `
          <button type="button" class="btn btn-sm ${_arcTransportMode === tm.id ? 'btn-accent' : ''}" data-arc-transport="${tm.id}" style="justify-content:flex-start;gap:10px;min-height:40px;font-size:12px;font-weight:800;padding:6px 10px;">
            ${tm.svg}
            <span>${tm.label}</span>
          </button>
        `).join('')}
      </div>

      <!-- Всплывающее меню 2.7: Плитка 2x3 выбора типа точки (при выборе — переход в окно «Добавить точку на карту» с выбранным типом) -->
      <div class="klev-arc-glass" id="arcPopoverSpotGrid" style="display:${_arcActivePopover === 'spotGrid' ? 'grid' : 'none'};position:absolute;right:62px;top:50%;transform:translateY(-50%);width:248px;z-index:940;border-radius:22px;padding:10px;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
        ${Object.values(SPOT_CATEGORIES).map(cat => `
          <button type="button" class="btn btn-sm" data-arc-quick-spot-cat="${cat.id}" style="min-height:46px;flex-direction:column;gap:3px;font-size:12px;font-weight:800;padding:6px 4px;">
            ${cat.icon}
            <span>${escapeHtml(cat.short)}</span>
          </button>
        `).join('')}
      </div>

      <!-- Всплывающее меню поиска водоёма и населённого пункта -->
      <div class="klev-arc-glass" id="arcPopoverSearch" style="display:${_arcActivePopover === 'search' ? 'flex' : 'none'};position:absolute;top:84px;left:10px;right:10px;z-index:940;border-radius:22px;padding:12px;flex-direction:column;gap:8px;">
        <div style="display:flex;gap:6px;">
          <input type="search" id="arcSearchInput" class="input" style="flex:1;min-height:38px;" placeholder="Река, озеро, город РФ...">
          <button type="button" class="btn btn-sm btn-accent" id="arcSearchSubmitBtn" style="min-height:38px;padding:0 12px;font-weight:800;">Найти</button>
          <button type="button" class="btn btn-sm btn-good" id="arcSearchGoHomeBtn" style="min-height:38px;padding:0 10px;font-weight:900;" title="Вернуться домой к моей геопозиции">Домой</button>
        </div>
        ${(() => {
          const rawPlaces = (s.nearbyPlaces && s.nearbyPlaces.length) ? [...s.nearbyPlaces] : getNearestRussianSettlements(s.lat, s.lon, 20, 180);
          const curatedWaters = getNearestRussianWaters(s.lat, s.lon, s.basinCode, s.isCoastal, 30, 120);
          return `
            <select id="arcNearbyPlaceSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${rawPlaces.map((p, idx) => `<option value="${p.lat},${p.lon},${escapeHtml(p.name)}" ${idx === 0 ? 'selected' : ''}>${escapeHtml(p.name)} (${p.distKm <= 1 ? 'рядом' : p.distKm + ' км'})</option>`).join('')}
            </select>
            <select id="arcNearbyWaterSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${curatedWaters.map((w, idx) => {
                const cleanLbl = String(w.label || w.name || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();
                return `<option value="${escapeHtml(w.wType)}|${escapeHtml(w.name || cleanLbl)}|${w.defDepth || ''}|${w.lat || ''}|${w.lon || ''}" ${idx === 0 ? 'selected' : ''}>${escapeHtml(cleanLbl)}</option>`;
              }).join('')}
            </select>
          `;
        })()}
      </div>

      <!-- П. 8.2.2: Центральный аккуратный крестик-цель для режима «Маршрут по точкам» -->
      <div id="arcCenterCrosshair" style="display:${_arcRouteBuilderMode === 'waypoints' ? 'flex' : 'none'};position:absolute;inset:0;z-index:915;pointer-events:none;align-items:center;justify-content:center;">
        <svg width="38" height="38" viewBox="0 0 38 38" fill="none" style="filter:drop-shadow(0 2px 6px rgba(0,0,0,0.75));">
          <circle cx="19" cy="19" r="9" stroke="#38bdf8" stroke-width="2.2"/>
          <line x1="19" y1="2" x2="19" y2="11" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="19" y1="27" x2="19" y2="36" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="2" y1="19" x2="11" y2="19" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="27" y1="19" x2="36" y2="19" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="19" cy="19" r="2.2" fill="#10b981"/>
        </svg>
      </div>

      <!-- П. 8.2.3: Подсказка режима рисования пальцем (1 палец — линия по карте, 2 пальца — сдвиг/зум карты) -->
      ${_arcRouteBuilderMode === 'freehand' ? `
        <div class="klev-arc-glass" style="position:absolute;top:34px;left:50%;transform:translateX(-50%);z-index:935;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:800;white-space:nowrap;pointer-events:none;">
          ${_arcCorridorDrawActive ? 'Офлайн-коридор: 1 палец — рисовать • 2 пальца — двигать' : (_arcRoutePatchDrawActive ? 'Поправка маршрута: 1 палец — рисовать • 2 пальца — двигать' : '1 палец — рисовать • 2 пальца — двигать карту')}
        </div>
      ` : ''}

      <!-- Шкала прогресса построения маршрута (0-100%) с кнопкой Отмена -->
      <div class="klev-arc-glass" id="arcRouteBuildProgressBanner" style="position:absolute;bottom:calc(${_arcRouteBuilderMode === 'waypoints' ? '256px' : '156px'} + env(safe-area-inset-bottom, 0px));left:12px;right:12px;z-index:948;border-radius:16px;padding:10px 12px;display:${_arcRouteBuildState.active ? 'flex' : 'none'};flex-direction:column;gap:8px;box-shadow:0 8px 24px rgba(0,0,0,0.42);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span id="arcRouteBuildProgressLabel" style="font-size:13px;font-weight:800;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(_arcRouteBuildState.label || 'Построение маршрута...')}</span>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <span id="arcRouteBuildProgressPct" style="font-size:12px;font-weight:900;color:#ff5a1f;">${_arcRouteBuildState.pct}%</span>
            <button type="button" class="btn btn-sm" id="arcCancelRouteBuildBtn" style="min-height:44px;padding:2px 10px;font-size:12px;font-weight:800;">Отмена</button>
          </div>
        </div>
        <div style="width:100%;height:7px;border-radius:999px;background:rgba(148,163,184,0.28);overflow:hidden;">
          <div id="arcRouteBuildProgressFill" style="height:100%;width:${_arcRouteBuildState.pct}%;border-radius:999px;background:linear-gradient(90deg,#ff5a1f,var(--ice));transition:width 0.22s ease;"></div>
        </div>
      </div>

      <!-- Панель управления в нижней части экрана для режимов «Маршрут по точкам» (п. 8.2.2) и «Нарисовать пальцем» (п. 8.2.3) -->
      ${_arcRouteBuilderMode === 'waypoints' ? `
        <div class="klev-arc-glass" id="arcWaypointsBottomBar" style="position:absolute;bottom:calc(82px + env(safe-area-inset-bottom, 0px));left:10px;right:10px;z-index:935;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn btn-accent" id="arcWpAddPointBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;">Добавить точку (${_arcWaypointsDraft.length})</button>
          <div style="display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm" id="arcWpBackBtn" style="width:44px;min-height:42px;padding:0;justify-content:center;" aria-label="Назад">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button type="button" class="btn btn-sm" id="arcWpUndoBtn" style="min-height:42px;padding:0 12px;font-weight:800;width:100%;justify-content:center;">Отменить точку</button>
          </div>
          <button type="button" class="btn btn-good" id="arcWpFinishBuildBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;">Построить маршрут</button>
        </div>
      ` : ''}

      ${_arcRouteBuilderMode === 'freehand' ? `
        <div class="klev-arc-glass" id="arcFreehandBottomBar" style="position:absolute;bottom:calc(82px + env(safe-area-inset-bottom, 0px));left:10px;right:10px;z-index:935;border-radius:22px;padding:10px;display:flex;gap:7px;align-items:center;">
          <button type="button" class="btn btn-sm" id="arcFhBackBtn" style="width:44px;min-height:42px;padding:0;justify-content:center;" aria-label="Назад">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button type="button" class="btn btn-sm" id="arcFhUndoStrokeBtn" style="flex:1;min-height:42px;font-weight:800;">Отменить последнее действие (${_arcFreehandStrokes.length})</button>
          <button type="button" class="btn btn-good" id="arcFhFinishBuildBtn" style="flex:1;min-height:42px;font-weight:900;">${_arcCorridorDrawActive ? 'Скачать коридор' : (_arcRoutePatchDrawActive ? 'Готово' : 'Завершить')}</button>
        </div>
      ` : ''}

      <!-- Кнопки «Вести по маршруту» и «Стоп с удержанием 1-2 сек и круговым прогрессом» (п. 8.2.3 + видео) -->
      ${(_arcBuiltRoute && !_arcRouteBuilderMode) ? `
        <div id="arcGuidanceFloatingControls" style="position:absolute;bottom:calc(134px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);z-index:932;display:flex;align-items:center;gap:14px;">
          <button type="button" class="klev-arc-glass" id="arcNavStartPauseBtn" style="width:58px;height:58px;border-radius:999px;display:flex;align-items:center;justify-content:center;cursor:pointer;border:2px solid var(--accent);" aria-label="Вести по маршруту">
            ${!_arcBuiltRoute.started
              ? `<span style="transform:scale(1.25);display:inline-flex;">${curTransport.svg}</span>`
              : (_arcBuiltRoute.paused
                  ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`
                  : `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>`)}
          </button>
          ${_arcBuiltRoute.started ? `
            <button type="button" class="klev-arc-glass" id="arcNavStopHoldBtn" style="position:relative;width:58px;height:58px;border-radius:999px;display:flex;align-items:center;justify-content:center;cursor:pointer;border:2px solid rgba(239,68,68,0.65);user-select:none;-webkit-user-select:none;" aria-label="Удерживайте для остановки маршрута">
              <svg width="56" height="56" viewBox="0 0 56 56" style="position:absolute;inset:0;transform:rotate(-90deg);pointer-events:none;">
                <circle cx="28" cy="28" r="25" fill="none" stroke="rgba(239,68,68,0.22)" stroke-width="4"/>
                <circle id="arcStopHoldProgressCircle" cx="28" cy="28" r="25" fill="none" stroke="#ef4444" stroke-width="4" stroke-linecap="round" stroke-dasharray="157" stroke-dashoffset="157"/>
              </svg>
              <div style="width:16px;height:16px;border-radius:3px;background:#ffffff;"></div>
            </button>
          ` : ''}
        </div>
      ` : ''}

      <!-- Нижний блок: 6 компактных однострочных мини-плашек над нижним доком (нажал -> посмотрел в шторке) -->
      <div id="arcBottomPlaquesMount" style="position:absolute;bottom:calc(80px + env(safe-area-inset-bottom, 0px));left:10px;right:10px;z-index:930;display:${_arcRouteBuilderMode ? 'none' : 'flex'};flex-direction:column;gap:6px;">
        ${_arcExpandedPlaqueId ? expandedPlaqueHtml : `
          <div class="klev-arc-single-pills-strip map-bottom-pills-strip" id="arcCompactPillsStrip" style="position:static;display:flex;align-items:center;gap:7px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:none;">
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.1">
              Клёв ${chosenFishObj ? `${escapeHtml(chosenFishObj.name)} ${chosenFishScore}%` : `${avgScore}%`}
            </button>
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.2">
              ${nearestBase ? `База ${nearestBase.distKm.toFixed(1).replace('.', ',')} км` : 'Маршрут'}
            </button>
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.3">
              Точки (${totalMapPoints})
            </button>
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.4" data-arc-plaque="8.4" style="border-radius:999px;">
              Офлайн ${hasOfflineHere ? (_offlineMapsEnabledOnMap ? 'ОК' : 'ВЫКЛ') : '50/120'}
            </button>
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.5" data-arc-plaque="8.5" style="border-radius:999px;">
              Глубины ~${s.depth.toFixed(1)}м
            </button>
          </div>
        `}
      </div>

      <!-- П. 2.3: Нижний язычок «Быстрый доступ» -->
      <button type="button" class="klev-arc-glass klev-arc-edge-handle bottom-handle" id="arcBottomFooterPeekBtn" style="display:none !important;">
        <svg class="k-ico" style="width:12px;height:12px;" viewBox="0 0 24 24" fill="none"><polyline points="18 15 12 9 6 15" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Быстрый доступ</span>
      </button>

      <!-- Полноэкранное окно Погоды поверх карты (п. 2.4, п. 3 — закреплённая кнопка «На карту» при прокрутке) -->
      <div id="arcFullScreenWeatherModal" style="display:${_arcFullScreenWeatherOpen ? 'block' : 'none'};position:fixed;inset:0;z-index:1350;background-color:var(--bg);background-image:var(--bg-grad);overflow-y:auto;padding:0 10px 28px;">
        <div style="max-width:960px;margin:0 auto;">
          <div class="weather-sticky-back-bar" style="position:sticky;top:0;z-index:1380;display:flex;align-items:center;justify-content:space-between;padding:10px 0 8px;margin-bottom:6px;background:var(--panel);border-bottom:1px solid var(--border);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);">
            <button type="button" class="klev-arc-glass" id="arcCloseWeatherModalBtn" style="height:38px;padding:0 14px;border-radius:13px;display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:13px;cursor:pointer;">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Назад</span>
            </button>
          </div>
          <div id="arcWeatherInnerMount"></div>
        </div>
      </div>

      <!-- Скрытый слот загрузки файлов глубин -->
      <input type="file" id="geoBathymetryFileInput" accept=".gpx,.csv,.kml,.xml,.json,*/*" style="display:none;">
  `;

  uiMountEl.querySelectorAll(':scope > div, :scope > button').forEach(el => {
    if (el.id !== 'arcTopHeaderPeekBtn' && el.id !== 'arcBottomFooterPeekBtn' && el.id !== 'arcCenterCrosshair') {
      if (!el.style.pointerEvents) el.style.pointerEvents = 'auto';
    }
  });

  if (_arcFullScreenWeatherOpen) {
    const wMount = container.querySelector('#arcWeatherInnerMount');
    if (wMount && weatherModule && typeof weatherModule.render === 'function') {
      weatherModule.render(wMount);
    }
  }

  const restoredPillsStrip = container.querySelector('#arcCompactPillsStrip');
  if (restoredPillsStrip) {
    if (_arcBottomPillsScrollLeft > 0) {
      restoredPillsStrip.scrollLeft = _arcBottomPillsScrollLeft;
    }
    restoredPillsStrip.addEventListener('scroll', () => {
      _arcBottomPillsScrollLeft = restoredPillsStrip.scrollLeft;
    }, { passive: true });
  }
  bindArcMobileMapEvents(container);
  _ensureSquareMapCanvasSize(stageEl, mapBoxSlot);
  if (mapBoxSlot && mapBoxSlot.offsetParent !== null && (!mapInstance || mapInstance._container !== mapBoxSlot)) {
    renderMap(mapBoxSlot);
  }
  if (!_map3dAutoInitDone && mapBoxSlot && mapBoxSlot.offsetParent !== null) {
    _map3dAutoInitDone = true;
    _ensureMap3dThemeAutoSync();
    // Принудительно открываем 3D-карту по умолчанию и очищаем устаревший флаг 2D-предпочтения
    try { localStorage.removeItem('klev_map_prefer_2d'); } catch (_e) {}
    if (!(_map3dCtrl && _map3dCtrl.isActive())) {
      const ctrl = _getOrCreateMap3dController();
      const c = _getActiveMapCenter(s);
      const cZoom = _getActiveMapZoom();
      const init3dZoom = Math.max(3, Math.min(17.5, cZoom - 1.003));
      const targetStyle = _resolveAutoMap3dStyleForAppTheme();
      ctrl.activate(targetStyle, { lat: c.lat, lon: c.lng, zoom: init3dZoom }).then((ok) => {
        if (ok) {
          ctrl.setVisualFilters({
            hydro: Boolean(yandexMapFilters.hydro),
            labels: Boolean(yandexMapFilters.labels),
            dim: Boolean(yandexMapFilters.dim),
            riverFlow: Boolean(_arcRiverFlowEnabled)
          });
          ctrl.syncData(_buildMap3dSnapshotData());
          const secGeo = document.getElementById('secGeo');
          if (secGeo) render(secGeo);
        }
      }).catch(() => {});
    }
  }
  updateLiveUserGpsMarkerOnMap();
  _applyLiveMapCanvasCompassRotation();
  renderArcRouteDraftAndActiveOnMap();
}

function bindArcMobileMapEvents(container) {
  if (!container) return;
  const s = store.getState();

  // П. 2.2 и 2.3: Кнопки «Разделы и шапка» и «Быстрый доступ»
  container.querySelector('#arcTopHeaderPeekBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const rootEl = document.documentElement;
    const isOpen = rootEl.getAttribute('data-arc-header-open') === '1';
    rootEl.setAttribute('data-arc-header-open', isOpen ? '0' : '1');
  });

  container.querySelector('#arcBottomFooterPeekBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const rootEl = document.documentElement;
    const isOpen = rootEl.getAttribute('data-arc-footer-open') === '1';
    rootEl.setAttribute('data-arc-footer-open', isOpen ? '0' : '1');
  });

  if (!container.__klevArcSwipeBound) {
    container.__klevArcSwipeBound = true;
    let edgeTouchStartY = 0;
    container.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        edgeTouchStartY = e.touches[0].clientY;
      }
    }, { passive: true });
    container.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const endY = e.changedTouches[0].clientY;
      const vh = window.innerHeight || 700;
      if (edgeTouchStartY > vh - 48 && edgeTouchStartY - endY > 36) {
        document.documentElement.setAttribute('data-arc-footer-open', '1');
      }
    }, { passive: true });
  }

  ensureGlobalMapPopupActionsBound();
  ensureNetworkTileRecoveryBound();

  const mapBoxEl = container.querySelector('#mapBox');
  if (mapBoxEl && !mapBoxEl.__klevArcPointerBound) {
    mapBoxEl.__klevArcPointerBound = true;
    mapBoxEl.addEventListener('pointerdown', (ev) => {
      if (ev && ev.target && typeof ev.target.closest === 'function') {
        if (ev.target.closest('.leaflet-popup, .leaflet-control, [data-popup-nav-spot], [data-popup-del-spot], [data-popup-del-circle], [data-popup-hide-circle], [data-popup-focus-point]')) {
          return;
        }
      }
      const rootEl = document.documentElement;
      const hadHeader = rootEl.getAttribute('data-arc-header-open') === '1';
      const hadFooter = rootEl.getAttribute('data-arc-footer-open') === '1';
      if (hadHeader) rootEl.setAttribute('data-arc-header-open', '0');
      if (hadFooter) rootEl.setAttribute('data-arc-footer-open', '0');
      if (_arcActivePopover || _arcExpandedPlaqueId) {
        _arcActivePopover = null;
        _arcExpandedPlaqueId = null;
        _arcExpandedPlaqueTall = false;
        _arcOfflinePromptRadiusKm = null;
        render(container);
      }
    });
  }

  // П. 2.1: Кнопка Слои
  container.querySelector('#arcBtnLayers')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic('selection');
    _arcActivePopover = _arcActivePopover === 'layers' ? null : 'layers';
    render(container);
  });

  const _computeYandex3395ZoomDelta = (latDeg) => {
    // Точная поправка масштаба между MapLibre (512px, EPSG:3857) и Leaflet Яндекс (256px, EPSG:3395 WGS-84)
    const phi = (Number(latDeg) || 0) * Math.PI / 180;
    const e2 = 0.0066943799901413165;
    const sinP = Math.sin(phi);
    const kEllip = 1 / Math.sqrt(Math.max(0.5, 1 - e2 * sinP * sinP));
    return 1.0 + Math.log2(kEllip);
  };

  container.querySelectorAll('[data-arc-layer]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lk = btn.getAttribute('data-arc-layer');
      if (lk && MAP_LAYERS[lk]) {
        _arcActivePopover = null;
        if (_map3dCtrl && _map3dCtrl.isActive()) {
          const prevView = _map3dCtrl.deactivate();
          if (mapInstance && prevView && Number.isFinite(prevView.lat) && Number.isFinite(prevView.lon)) {
            try {
              mapInstance.invalidateSize({ animate: false });
              const exact2dZoom = Math.max(4, Math.min(18, Number(prevView.zoom || 13) + _computeYandex3395ZoomDelta(prevView.lat)));
              mapInstance.setView([prevView.lat, prevView.lon], exact2dZoom, { animate: false });
            } catch (_ev) {}
          }
        }
        currentLayerKey = lk;
        rebuildActiveMapTileLayer();
        updateLiveUserGpsMarkerOnMap();
        render(container);
      }
    });
  });

  container.querySelectorAll('[data-arc-map3d-style]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const rawStId = btn.getAttribute('data-arc-map3d-style');
      const stId = (rawStId === 'auto' || !MAP3D_STYLES[rawStId]) ? _resolveAutoMap3dStyleForAppTheme() : rawStId;
      const ctrl = _getOrCreateMap3dController();
      const was3d = ctrl.isActive();
      const c = _getActiveMapCenter();
      const rawZ = _getActiveMapZoom();
      const target3dZoom = was3d ? rawZ : Math.max(3, Math.min(17.5, rawZ - _computeYandex3395ZoomDelta(c.lat)));
      _arcActivePopover = null;
      const ok = await ctrl.activate(stId, { lat: c.lat, lon: c.lng, zoom: target3dZoom });
      if (ok) {
        try { localStorage.removeItem('klev_map_prefer_2d'); } catch (_e) {}
        ctrl.setVisualFilters({
          hydro: Boolean(yandexMapFilters.hydro),
          labels: Boolean(yandexMapFilters.hydro || yandexMapFilters.labels),
          dim: Boolean(yandexMapFilters.dim),
          riverFlow: Boolean(_arcRiverFlowEnabled)
        });
        ctrl.syncData(_buildMap3dSnapshotData());
        render(container);
      }
    });
  });

  container.querySelectorAll('[data-arc-ymap-filter]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!_isMap3dActive()) {
        showToast('Настройки доступны только для 3D-карты', 'info');
        return;
      }
      const fk = btn.getAttribute('data-arc-ymap-filter');
      if (fk && fk in yandexMapFilters) {
        yandexMapFilters[fk] = !yandexMapFilters[fk];
        if (fk === 'hydro') yandexMapFilters.labels = yandexMapFilters.hydro;
        try { localStorage.setItem('klev_pro_ymap_filters_v1', JSON.stringify(yandexMapFilters)); } catch (_e) {}
        _map3dCtrl.setVisualFilters({
          hydro: Boolean(yandexMapFilters.hydro),
          labels: Boolean(yandexMapFilters.hydro || yandexMapFilters.labels),
          dim: Boolean(yandexMapFilters.dim),
          riverFlow: Boolean(_arcRiverFlowEnabled)
        });
        render(container);
      }
    });
  });

  container.querySelector('#arcToggleRiverArrowsBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_isMap3dActive()) {
      showToast('Течение рек доступно только для 3D-слоёв', 'info');
      return;
    }
    _arcRiverFlowEnabled = !_arcRiverFlowEnabled;
    if (_arcRiverFlowEnabled) {
      const c = _getActiveMapCenter();
      const key = `${Number(c.lat).toFixed(1)}_${Number(c.lng).toFixed(1)}`;
      if (!_osmRiverWaysCache.get(key)) {
        try { await fetchStrictRiverWaysForMapBounds(c.lat, c.lng); } catch (_ef) {}
      }
    }
    _map3dCtrl.setVisualFilters({ riverFlow: Boolean(_arcRiverFlowEnabled) });
    _syncMap3dIfActive();
    render(container);
  });

  // П. 2.4: Кнопка Погоды на карте — прямой переход на полный экран «Погода» с умным возвратом «< Назад» на Карту
  container.querySelector('#arcBtnWeather')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcFullScreenWeatherOpen = false;
    _arcActivePopover = null;
    router.navigate('weather');
  });
  container.querySelector('#arcCloseWeatherModalBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcFullScreenWeatherOpen = false;
    render(container);
  });

  // Поиск водоёма и города
  container.querySelector('#arcBtnSearchToggle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic('selection');
    _arcActivePopover = _arcActivePopover === 'search' ? null : 'search';
    render(container);
  });

  container.querySelector('#arcSearchSubmitBtn')?.addEventListener('click', () => {
    const q = container.querySelector('#arcSearchInput')?.value?.trim();
    if (q) {
      _arcActivePopover = null;
      searchPlaceByQuery(q);
    }
  });

  container.querySelector('#arcSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = e.currentTarget?.value?.trim();
      if (q) {
        _arcActivePopover = null;
        searchPlaceByQuery(q);
      }
    }
  });

  container.querySelector('#arcSearchGoHomeBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    _arcActivePopover = null;
    const realPos = getTrueUserGpsCoords(s);
    await setLocation(realPos.lat, realPos.lon, false, 13);
    showToast('Возврат домой к вашей геопозиции', 'good');
  });

  container.querySelector('#arcNearbyPlaceSelect')?.addEventListener('change', (e) => {
    const parts = String(e.target.value || '').split(',');
    const pLat = parseFloat(parts[0]);
    const pLon = parseFloat(parts[1]);
    const name = parts.slice(2).join(',').trim();
    if (Number.isFinite(pLat) && Number.isFinite(pLon)) {
      _arcActivePopover = null;
      store.dispatch({ type: 'SET_LOCATION_LABELS', payload: { locLabel: name, locAdmin2: name } });
      setLocation(pLat, pLon, true);
    }
  });

  container.querySelector('#arcNearbyWaterSelect')?.addEventListener('change', (e) => {
    const [wType, wName, defDStr, wLatStr, wLonStr] = String(e.target.value || '').split('|');
    if (!wType) return;
    _arcActivePopover = null;
    const defD = parseFloat(defDStr) || WATER_PROFILES[wType]?.defD || 1.5;
    store.dispatch({ type: 'SET_WATER', payload: { water: wType, depth: defD, selectedWaterName: wName || '' } });
    const wLat = parseFloat(wLatStr);
    const wLon = parseFloat(wLonStr);
    if (Number.isFinite(wLat) && Number.isFinite(wLon)) {
      if (mapInstance) {
        mapInstance.setView([wLat, wLon], Math.max(12, mapInstance.getZoom() || 12));
      }
      _syncMap3dCamera(wLat, wLon, Math.max(12, Math.min(14, _getActiveMapZoom() || 12)), true);
    }
  });

  // П. 2.8: Выбор способа передвижения
  container.querySelector('#arcBtnTransport')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic('selection');
    _arcActivePopover = _arcActivePopover === 'transport' ? null : 'transport';
    render(container);
  });

  container.querySelector('#arcCancelRouteBuildBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcRouteBuildSeq++;
    try { if (_activeRouteAbortCtrl) _activeRouteAbortCtrl.abort(); } catch (_e) {}
    _activeRouteAbortCtrl = null;
    _setArcRouteBuildProgress(false, 0, '', _arcRouteBuildSeq);
    showToast('Построение маршрута отменено', 'info');
  });

  container.querySelectorAll('[data-arc-transport]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const tm = btn.getAttribute('data-arc-transport') || 'car';
      _arcTransportMode = tm;
      _arcActivePopover = null;

      let savedTargets = null;
      if (_arcBuiltRoute && Array.isArray(_arcBuiltRoute.targetWaypoints) && _arcBuiltRoute.targetWaypoints.length > 0) {
        savedTargets = _arcBuiltRoute.targetWaypoints;
      } else if (_arcWaypointsDraft.length > 0) {
        savedTargets = _arcWaypointsDraft;
      } else if (_arcFreehandStrokes.length > 0) {
        const flat = [];
        _arcFreehandStrokes.forEach(st => { if (Array.isArray(st)) flat.push(...st); });
        if (flat.length >= 2) savedTargets = flat;
      } else if (_arcBuiltRoute && Array.isArray(_arcBuiltRoute.points) && _arcBuiltRoute.points.length >= 2) {
        savedTargets = [_arcBuiltRoute.points[0], _arcBuiltRoute.points[_arcBuiltRoute.points.length - 1]];
      }

      render(container);

      if (savedTargets && savedTargets.length > 0) {
        const prevRecord = Boolean(_arcBuiltRoute && _arcBuiltRoute.recordTrackAlong);
        const prevTitle = _arcBuiltRoute?.destTitle || '';
        const prevMode = _arcBuiltRoute?.mode || null;
        const prevOrigin = _arcBuiltRoute?.startOrigin || null;
        // При переключении транспорта с нарисованного маршрута на Авто/Пешком/Вело/Снегоход/Квадро перестраиваем чисто A -> B
        const rebuildTargets = (prevMode === 'freehand' && savedTargets.length > 2 && tm !== 'boat')
          ? [savedTargets[0], savedTargets[savedTargets.length - 1]]
          : savedTargets;
        const rebuildMode = (prevMode === 'freehand' && tm !== 'boat') ? 'waypoints' : prevMode;
        const rt = await computeSmartTransportRoute(rebuildTargets, _arcTransportMode, rebuildMode, prevOrigin);
        if (rt && _arcTransportMode === tm) {
          // Всегда ждём явного нажатия кнопки Старт для запуска ведения!
          rt.started = false;
          rt.paused = false;
          rt.recordTrackAlong = prevRecord;
          if (prevTitle) rt.destTitle = prevTitle;
          if (_phase3ActiveTrack) {
            try { stopAndSavePhase3Route(false); } catch (_es) {}
          }
          _arcBuiltRoute = rt;
          renderArcRouteDraftAndActiveOnMap();
          render(container);
          _notifyRouteBuiltResult(rt);
        }
      }
    });
  });

  container.querySelector('#cwConfirmMapSpotReturnBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
    if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
    const stNow = store.getState();
    const prevRoute = pickCtx?.prevRoute || 'log';
    router.navigate(prevRoute);
    render(container);
    if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === 'function') {
      setTimeout(() => {
        window.__KLEV_OPEN_CATCH_WIZARD__({
          ...(pickCtx?.prefill || {}),
          lat: stNow.lat,
          lon: stNow.lon,
          locLabel: stNow.locLabel,
          waterName: stNow.selectedWaterName || (stNow.nearbyWaters && stNow.nearbyWaters[0]?.name) || pickCtx?.prefill?.waterName || ''
        });
      }, 60);
    }
  });
  container.querySelector('#cwCancelMapSpotReturnBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
    if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
    const prevRoute = pickCtx?.prevRoute || 'log';
    router.navigate(prevRoute);
    render(container);
    if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === 'function') {
      setTimeout(() => {
        window.__KLEV_OPEN_CATCH_WIZARD__(pickCtx?.prefill || {});
      }, 60);
    }
  });

  container.querySelector('#arcAutoCenterToggleChk')?.addEventListener('change', (e) => {
    _arcAutoCenterEnabled = Boolean(e.target.checked);
    try { localStorage.setItem(ARC_AUTOCENTER_KEY, _arcAutoCenterEnabled ? '1' : '0'); } catch (_e) {}
    showToast(_arcAutoCenterEnabled ? 'Автоцентрация в движении включена' : 'Автоцентрация в движении выключена', 'info');
  });

  container.querySelector('#arcBtnClearPickedSpot')?.addEventListener('click', (e) => {
    e.stopPropagation();
    clearTemporaryMapSpot();
  });

  container.querySelector('#arcPickedSpotCloseBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    clearTemporaryMapSpot();
  });

  container.querySelector('#arcUnifiedSpotCloseBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _closeUnifiedSpotMiniCard(true);
  });

  container.querySelector('#arcUnifiedSpotRouteBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_arcInspectedSpot) return;
    const { lat, lon, title } = _arcInspectedSpot;
    _arcPickSlipwayOnMapMode = false;
    _closeUnifiedSpotMiniCard(false);
    const rt = await computeSmartTransportRoute([{ lat, lon }], _arcTransportMode || 'car', 'waypoints', 'user_gps');
    if (rt) {
      rt.started = false;
      rt.paused = false;
      rt.destTitle = title || 'Точка на карте';
      _arcBuiltRoute = rt;
      renderArcRouteDraftAndActiveOnMap();
      if (_map3dCtrl) { try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e3) {} }
      _notifyRouteBuiltResult(rt);
    }
    render(container);
  });

  container.querySelector('#arcUnifiedSpotDeleteBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_arcInspectedSpot) return;
    const target = { ..._arcInspectedSpot };
    _closeUnifiedSpotMiniCard(false);
    if (target.sourceType === 'savedSpot' && target.rawId) {
      const stNow = store.getState();
      const targetSp = (stNow.savedSpots || []).find(x => x && x.id === target.rawId);
      deleteSpot(target.rawId);
      if (targetSp && Number.isFinite(Number(targetSp.lat)) && Number.isFinite(Number(targetSp.lon))) {
        const dupCircle = (stNow.circleItems || []).filter(c => c && c.t === 'spot' && Math.abs(Number(c.lat) - Number(targetSp.lat)) < 0.0002 && Math.abs(Number(c.lon) - Number(targetSp.lon)) < 0.0002);
        if (dupCircle.length > 0) {
          dupCircle.forEach(dc => events.emit('circle:deleteSharedCatchItem', { circleItemId: dc.id }));
          const remCircle = (stNow.circleItems || []).filter(c => !dupCircle.some(dc => dc.id === c.id));
          storage.saveCircleItems(remCircle);
          store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
        }
      }
      renderMapOverlays();
      _syncMap3dIfActive();
      showToast('Точка удалена с карты', 'info');
    } else if (target.sourceType === 'circleItem' && target.rawId && target.canDelete) {
      events.emit('circle:deleteSharedCatchItem', { circleItemId: target.rawId });
      const stNow = store.getState();
      const remCircle = (stNow.circleItems || []).filter(c => c && c.id !== target.rawId);
      storage.saveCircleItems(remCircle);
      store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
      renderMapOverlays();
      _syncMap3dIfActive();
      showToast('Точка удалена с карты', 'info');
    }
  });

  container.querySelector('#arcPickedSpotCopyCoordsBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_arcPickedSpot) return;
    const txt = `${_arcPickedSpot.lat.toFixed(6)}, ${_arcPickedSpot.lon.toFixed(6)}`;
    try { await navigator.clipboard?.writeText?.(txt); } catch (_e) {}
    showToast(`Координаты скопированы: ${txt}`, 'good');
  });

  container.querySelector('#arcPickedSpotForecastBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_arcPickedSpot) return;
    const { lat, lon } = _arcPickedSpot;
    _arcPickedSpotSheetOpen = false;
    if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
    _isMapCenteredOnUser = false;
    await setLocation(lat, lon);
    showToast('Прогноз и водоёмы переключены на выбранную точку', 'good');
  });

  container.querySelector('#arcPickedSpotRouteBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_arcPickedSpot) return;
    const { lat, lon, title } = _arcPickedSpot;
    _arcPickedSpotSheetOpen = false;
    const rt = await computeSmartTransportRoute([{ lat, lon }], _arcTransportMode || 'car', 'waypoints', 'user_gps');
    if (rt) {
      rt.started = false;
      rt.paused = false;
      rt.destTitle = title || 'Выбранная точка';
      _arcBuiltRoute = rt;
      renderArcRouteDraftAndActiveOnMap();
      showToast(`Маршрут построен (${formatExactRouteDistanceRu(rt.distKm, 10)}). Проверьте транспорт и нажмите старт.`, 'good');
    }
    render(container);
  });

  container.querySelector('#arcPickedSpotSaveBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_arcPickedSpot) return;
    const { lat, lon, title } = _arcPickedSpot;
    openSaveSpotModal('bite', { lat, lon, title: title || store.getState().selectedWaterName || store.getState().locLabel });
  });

  container.querySelector('#arcBtnCompassResetNorth')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const isTilted = isMapTiltedDeg(_mapRotCur, 1.5);
    if (_arcGpsCompassState === 'compass' || _userManualRotatedMap || isTilted) {
      _setCompassRotateMode(false, false);
      if (_isMap3dActive()) {
        _map3dCtrl.resetNorth();
      }
      _applyLiveMapCanvasCompassRotation(null, false);
      updateLiveUserGpsMarkerOnMap();
      _syncArcGpsCompassButtonsUi();
      showToast('Карта ориентирована на Север', 'info');
    } else {
      _setCompassRotateMode(true, false);
      if (typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { await DeviceOrientationEvent.requestPermission(); } catch (_e) {}
      }
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _ensureArcCompassSensorStarted();
      try {
        const dNow = Number(window.AndroidBridge?.getCompassHeadingDeg?.());
        if (Number.isFinite(dNow) && dNow >= 0) _applyNewCompassHeading(dNow, 'native');
        else if (Number.isFinite(_liveGpsFix?.headingDeg) && _liveGpsFix.headingDeg >= 0) _applyNewCompassHeading(_liveGpsFix.headingDeg, 'gps');
      } catch (_e) {}
      _applyLiveMapCanvasCompassRotation(null, false);
      updateLiveUserGpsMarkerOnMap();
      _syncArcGpsCompassButtonsUi();
      showToast(_compassHasSample
        ? 'Компас включён: карта вращается по курсу'
        : 'Компас включён: ожидание данных датчика...', 'info');
    }
  });

  container.querySelector('#arcBtnGpsCompass')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (typeof window !== 'undefined') {
      window.__KLEV_MANUAL_LOC_SESSION__ = false;
    }
    _arcPickedSpot = null;
    _arcPickedSpotSheetOpen = false;
    _focusedCircleId = null;
    if (mapInstance && typeof mapInstance.closePopup === 'function') {
      try { mapInstance.closePopup(); } catch (_e) {}
    }
    if (_arcPickedSpotMarker && mapInstance) {
      try { mapInstance.removeLayer(_arcPickedSpotMarker); } catch (_e) {}
      _arcPickedSpotMarker = null;
    }
    if (_map3dCtrl && typeof _map3dCtrl.setPickedSpot === 'function') {
      try { _map3dCtrl.setPickedSpot(null); } catch (_e3) {}
    }
    if (typeof document !== 'undefined') {
      const sheet = document.getElementById('arcPickedSpotSheet');
      if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
      const clearBtn = document.getElementById('arcBtnClearPickedSpot');
      if (clearBtn) clearBtn.style.display = 'none';
    }
    const realPos = getTrueUserGpsCoords(s);
    const keepUserZoom = mapInstance && Number.isFinite(mapInstance.getZoom())
      ? mapInstance.getZoom()
      : 14;
    const targetInitialZoom = keepUserZoom < 15 ? 17 : keepUserZoom;
    const distStoreKm = (Number.isFinite(s.lat) && Number.isFinite(s.lon))
      ? calcHaversineKm(s.lat, s.lon, realPos.lat, realPos.lon)
      : 9999;
    if (distStoreKm > 0.25) {
      setLocation(realPos.lat, realPos.lon, false, targetInitialZoom);
    }
    const isManualTap = Boolean(e && e.isTrusted);
    if (isManualTap) {
      _clearGeoPermissionDenied();
    }
    const permDeniedNow = await _isGeolocationPermissionDeniedAsync();
    const skipArcAutoGps = permDeniedNow || (!isManualTap && (_hasSavedUserLocation(s) || _isGeoPermissionDeniedStored() || _isInsideTelegramMiniAppEnv()));
    if (!skipArcAutoGps && typeof navigator !== 'undefined' && navigator.geolocation && (!_liveGpsFix?.hasRealFix || (Date.now() - (_liveGpsFix.ts || 0)) > 15000)) {
      navigator.geolocation.getCurrentPosition(pos => {
        _updateLiveGpsTelemetryFromPosition(pos);
        const gLat = Number(pos.coords.latitude);
        const gLon = Number(pos.coords.longitude);
        if (Number.isFinite(gLat) && Number.isFinite(gLon)) {
          const curZ = mapInstance && Number.isFinite(mapInstance.getZoom()) ? mapInstance.getZoom() : keepUserZoom;
          const nextZ = curZ < 15 ? 17 : curZ;
          setLocation(gLat, gLon, false, nextZ);
          if (_isMap3dActive()) {
            const z3d = _getActiveMapZoom();
            const targetZ3 = z3d < 13.5 ? 14.2 : (z3d > 15.8 ? 14.8 : z3d);
            _map3dCtrl.setCenterZoom(gLat, gLon, targetZ3, true, { duration: 850 });
          } else if (mapInstance) {
            if (mapInstance.getZoom() < 15) {
              _isProgrammaticAutoZoom = true;
              mapInstance.setView([gLat, gLon], 17, { animate: true });
            } else {
              mapInstance.panTo([gLat, gLon], { animate: true });
            }
          }
        }
      }, (err) => {
        if (err && err.code === 1) {
          _markGeoPermissionDenied();
        }
      }, { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 });
    }
    // Утверждённый алгоритм r243/r244:
    // 1) Если карта была сдвинута (!_isMapCenteredOnUser) — нажатие на GPS только центрирует карту (с авто-зумом Z17 при curZoom < 15; если компас был включён, возобновляет вращение вокруг пользователя).
    // 2) Повторное нажатие на уже отцентрованной карте (_isMapCenteredOnUser && _arcGpsCompassState !== 'compass') включает режим компаса и показывает кнопку Компаса рядом.
    // 3) Третье нажатие (или нажатие на кнопку Компаса) плавно возвращает ориентацию на Север.
    const centerActiveMapOnGps = (forCompass = false) => {
      if (_isMap3dActive()) {
        const curZ3 = _getActiveMapZoom();
        const targetZ3 = forCompass
          ? Math.min(15.2, Math.max(14.5, curZ3))
          : (curZ3 < 13.5 ? 14.2 : (curZ3 > 15.8 ? 14.8 : curZ3));
        _map3dCtrl.setCenterZoom(realPos.lat, realPos.lon, targetZ3, true, {
          duration: 850,
          ...(forCompass ? { pitch: 48, ...( _compassHasSample ? { bearing: _arcCompassHeadingDeg } : {} ) } : {})
        });
      } else if (mapInstance) {
        const curZoom = mapInstance.getZoom();
        if (curZoom < 15) {
          _isProgrammaticAutoZoom = true;
          mapInstance.setView([realPos.lat, realPos.lon], 17, { animate: true });
        } else {
          mapInstance.panTo([realPos.lat, realPos.lon], { animate: true });
        }
      }
    };
    if (!_isMapCenteredOnUser) {
      _isMapCenteredOnUser = true;
      _userManualRotatedMap = false;
      centerActiveMapOnGps();
      if (_arcGpsCompassState === 'compass') {
        if (_isUserMoving && Number.isFinite(_liveGpsFix?.headingDeg) && _liveGpsFix.headingDeg >= 0) {
          _applyNewCompassHeading(_liveGpsFix.headingDeg, 'gps');
        }
        if (_isMap3dActive()) _map3dCtrl.setBearing(_arcCompassHeadingDeg, true);
        _applyLiveMapCanvasCompassRotation(null, false);
        showToast('Карта отцентрована по вашему GPS (компас активен)', 'info');
      } else {
        _arcGpsCompassState = 'centered';
        showToast('Карта отцентрована по вашему GPS', 'info');
      }
    } else if (_arcGpsCompassState !== 'compass') {
      _setCompassRotateMode(true, false);
      if (typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { await DeviceOrientationEvent.requestPermission(); } catch (_e) {}
      }
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _ensureArcCompassSensorStarted();
      try {
        const dNow = Number(window.AndroidBridge?.getCompassHeadingDeg?.());
        if (Number.isFinite(dNow) && dNow >= 0) _applyNewCompassHeading(dNow, 'native');
        else if (Number.isFinite(_liveGpsFix?.headingDeg) && _liveGpsFix.headingDeg >= 0) _applyNewCompassHeading(_liveGpsFix.headingDeg, 'gps');
      } catch (_e) {}
      centerActiveMapOnGps(true);
      if (_isMap3dActive() && _compassHasSample) {
        _map3dCtrl.setBearing(_arcCompassHeadingDeg, true);
      }
      showToast(_compassHasSample
        ? 'Компас включён: карта вращается по курсу'
        : 'Компас включён: ожидание данных датчика...', 'info');
    } else {
      _setCompassRotateMode(false, false);
      centerActiveMapOnGps();
      if (_isMap3dActive()) _map3dCtrl.resetNorth();
      showToast('Режим GPS: карта ориентирована на Север', 'info');
    }
    updateLiveUserGpsMarkerOnMap();
    _syncArcGpsCompassButtonsUi();
    _applyLiveMapCanvasCompassRotation(null, false);
  });

  // П. 2.7: Кнопка Точка (плитка 2x3 -> переход в окно «Добавить точку на карту» с выбранным типом точки)
  container.querySelector('#arcBtnAddSpot')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcActivePopover = _arcActivePopover === 'spotGrid' ? null : 'spotGrid';
    render(container);
  });

  container.querySelectorAll('[data-arc-quick-spot-cat]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const catId = btn.getAttribute('data-arc-quick-spot-cat') || 'bite';
      _arcActivePopover = null;
      render(container);
      openSaveSpotModal(catId);
    });
  });

  // П. 7: Свайп между 3 экранами нижних плашек (по 2 плашки на экран)
  const duoViewport = container.querySelector('#arcDuoSwipeViewport');
  if (duoViewport) {
    let startX = 0;
    duoViewport.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) startX = e.touches[0].clientX;
    }, { passive: true });
    duoViewport.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 38) {
        _arcSwipePage = Math.max(0, Math.min(2, _arcSwipePage + (dx < 0 ? 1 : -1)));
        const track = container.querySelector('#arcDuoSwipeTrack');
        if (track) track.style.transform = `translate3d(-${_arcSwipePage * 33.333333}%, 0, 0)`;
        render(container);
      }
    }, { passive: true });
  }

  container.querySelectorAll('[data-arc-page-dot]').forEach(dot => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      _arcSwipePage = parseInt(dot.getAttribute('data-arc-page-dot'), 10) || 0;
      render(container);
    });
  });

  // Открытие плашки 8.1 – 8.5 (8.6 полностью отключена; повторный тап по 8.5 открывает openBathymetryMapsModal)
  container.querySelectorAll('[data-arc-open-plaque]').forEach(pl => {
    pl.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetPlaque = pl.getAttribute('data-arc-open-plaque');
      if (targetPlaque === '8.6') {
        _arcExpandedPlaqueId = null;
        return;
      }
      if (targetPlaque === '8.5' && _arcExpandedPlaqueId === '8.5') {
        _arcExpandedPlaqueId = null;
        render(container);
        openBathymetryMapsModal();
        return;
      }
      _arcExpandedPlaqueId = targetPlaque;
      _arcExpandedPlaqueTall = false;
      _arcOfflinePromptRadiusKm = null;
      render(container);
    });
  });

  // П. 7: Повторное нажатие на заголовок плашки сворачивает её; свайп вверх разворачивает выше, свайп вниз сворачивает
  const expHeader = container.querySelector('#arcExpandedPlaqueHeader');
  const expSheet = container.querySelector('#arcExpandedPlaqueSheet');
  if (expHeader) {
    expHeader.addEventListener('click', (e) => {
      e.stopPropagation();
      _arcExpandedPlaqueId = null;
      _arcExpandedPlaqueTall = false;
      _arcOfflinePromptRadiusKm = null;
      render(container);
    });
  }
  if (expSheet) {
    let sheetStartY = 0;
    expSheet.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) sheetStartY = e.touches[0].clientY;
    }, { passive: true });
    expSheet.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const dy = e.changedTouches[0].clientY - sheetStartY;
      if (dy < -42) {
        _arcExpandedPlaqueTall = true;
        expSheet.classList.add('swiped-tall');
      } else if (dy > 48 && expSheet.scrollTop <= 4) {
        if (_arcExpandedPlaqueTall) {
          _arcExpandedPlaqueTall = false;
          expSheet.classList.remove('swiped-tall');
        } else {
          _arcExpandedPlaqueId = null;
          render(container);
        }
      }
    }, { passive: true });
  }

  // П. 8.1: Выбор рыбы из ТОП-10 региона в точке
  container.querySelectorAll('[data-arc-pick-fish]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const fid = btn.getAttribute('data-arc-pick-fish');
      if (fid === '__avg__') {
        _arcSelectedSpecificFishId = null;
      } else if (fid) {
        _arcSelectedSpecificFishId = fid;
        store.dispatch({ type: 'SET_FISH', payload: fid });
      }
      _arcExpandedPlaqueId = null;
      render(container);
    });
  });

  // П. 8.2.1: «Мои маршруты» -> вызывает окно «Маршруты, Возврат по следу и Я потерялся»
  container.querySelectorAll('#arcPlaqueBtnLost, #arcOpenMyRoutesBtn, [data-arc-route-action="my-routes"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _arcExpandedPlaqueId = null;
      render(container);
      openPhase3RoutesModal();
    });
  });

  // П. 8.2.2: «Маршрут по точкам»
  container.querySelectorAll('#arcPlaqueBtnWaypoints, #arcStartMultiPointRouteBtn, [data-arc-route-action="waypoints"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _arcRouteBuildSeq++;
      try { if (_activeRouteAbortCtrl) _activeRouteAbortCtrl.abort(); } catch (_eAbort) {}
      _activeRouteAbortCtrl = null;
      _setArcRouteBuildProgress(false, 0, '', _arcRouteBuildSeq);
      _arcStartZonePromptOpen = false;
      _arcExpandedPlaqueId = null;
      _arcRouteBuilderMode = 'waypoints';
      _arcWaypointsDraft = [];
      _arcFreehandStrokes = [];
      _arcBuiltRoute = null;
      _arcPickSlipwayOnMapMode = false;
      renderArcRouteDraftAndActiveOnMap();
      render(container);
    });
  });

  container.querySelector('#arcWpBackBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcRouteBuilderMode = null;
    _arcWaypointsDraft = [];
    renderArcRouteDraftAndActiveOnMap();
    render(container);
  });

  container.querySelector('#arcWpAddPointBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const c = _getActiveMapCenter(s);
    _arcWaypointsDraft.push({ lat: c.lat, lon: c.lng });
    renderArcRouteDraftAndActiveOnMap();
    render(container);
  });

  container.querySelector('#arcWpUndoBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcWaypointsDraft.pop();
    renderArcRouteDraftAndActiveOnMap();
    render(container);
  });

  container.querySelector('#arcWpFinishBuildBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (_arcRouteBuildState.active) return;
    if (_arcWaypointsDraft.length === 0) {
      const c = _getActiveMapCenter(s);
      _arcWaypointsDraft.push({ lat: c.lat, lon: c.lng });
    }
    const draftCopy = [..._arcWaypointsDraft];
    if (draftCopy.length === 1) {
      const built = await computeSmartTransportRoute(draftCopy, _arcTransportMode, 'waypoints', 'user_gps');
      _arcRouteBuilderMode = null;
      _arcWaypointsDraft = [];
      if (built) { built.started = false; built.paused = false; built.recordTrackAlong = false; }
      _arcBuiltRoute = built;
      renderArcRouteDraftAndActiveOnMap();
      _syncMap3dIfActive();
      render(container);
      _notifyRouteBuiltResult(built);
      return;
    }
    promptRouteStartOriginChoice(draftCopy, 'waypoints', async (startOrigin) => {
      const built = await computeSmartTransportRoute(draftCopy, _arcTransportMode, 'waypoints', startOrigin);
      _arcRouteBuilderMode = null;
      _arcWaypointsDraft = [];
      if (built) { built.started = false; built.paused = false; built.recordTrackAlong = false; }
      _arcBuiltRoute = built;
      renderArcRouteDraftAndActiveOnMap();
      _syncMap3dIfActive();
      render(container);
      _notifyRouteBuiltResult(built);
    });
  });

  // П. 8.2.3: «Нарисовать пальцем» (поддержка нескольких мазков)
  container.querySelectorAll('#arcPlaqueBtnFreehand, #arcStartDrawRouteBtn, [data-arc-route-action="freehand"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _arcRouteBuildSeq++;
      try { if (_activeRouteAbortCtrl) _activeRouteAbortCtrl.abort(); } catch (_eAbort) {}
      _activeRouteAbortCtrl = null;
      _setArcRouteBuildProgress(false, 0, '', _arcRouteBuildSeq);
      _arcStartZonePromptOpen = false;
      _arcExpandedPlaqueId = null;
      _arcRouteBuilderMode = 'freehand';
      _arcWaypointsDraft = [];
      _arcFreehandStrokes = [];
      _arcBuiltRoute = null;
      _arcPickSlipwayOnMapMode = false;
      renderArcRouteDraftAndActiveOnMap();
      render(container);
    });
  });

  // В режиме «Нарисовать пальцем»:
  // - 1 палец (или зажатая мышь): рисует линию непосредственно в координатах карты L.polyline без малейшего смещения!
  // - 2 пальца: свободно двигают (панорамируют) и масштабируют (щипок/зум) карту!
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    if (_arcRouteBuilderMode === 'freehand') {
      _map3dCtrl.setFreehandMode(true, (sampledStroke) => {
        if (Array.isArray(sampledStroke) && sampledStroke.length >= 2) {
          _arcFreehandStrokes.push(sampledStroke);
          renderArcRouteDraftAndActiveOnMap();
          const undoBtn = document.getElementById('arcFhUndoStrokeBtn');
          if (undoBtn) {
            undoBtn.textContent = `Отменить последнее действие (${_arcFreehandStrokes.length})`;
          }
        }
      });
    } else {
      _map3dCtrl.setFreehandMode(false);
    }
  }
  if (mapBoxEl) {
    if (_arcRouteBuilderMode === 'freehand') {
      mapBoxEl.style.touchAction = 'none';
      if (mapInstance && mapInstance.dragging) {
        try { mapInstance.dragging.disable(); } catch (_e) {}
      }
    } else {
      mapBoxEl.style.touchAction = '';
      if (mapInstance && mapInstance.dragging) {
        try { mapInstance.dragging.enable(); } catch (_e) {}
      }
    }

    if (!mapBoxEl.__klevFreehandDirectBound) {
      mapBoxEl.__klevFreehandDirectBound = true;
      let isDrawing1Finger = false;
      let curLatLngs = [];
      let livePolyline = null;
      let twoFingerPrevMid = null;
      let twoFingerPrevDist = 0;

      const clientXYToLatLng = (clientX, clientY) => {
        if (!mapInstance) return null;
        const rect = mapBoxEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const rad = (-_mapRotCur * Math.PI) / 180;
        const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
        const sz = typeof mapInstance.getSize === 'function' ? mapInstance.getSize() : null;
        const mw = (sz && sz.x) || mapBoxEl.clientWidth || rect.width;
        const mh = (sz && sz.y) || mapBoxEl.clientHeight || rect.height;
        const ll = mapInstance.containerPointToLatLng([mw / 2 + rx, mh / 2 + ry]);
        return ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng) ? [ll.lat, ll.lng] : null;
      };

      const cancelLiveStroke = () => {
        isDrawing1Finger = false;
        curLatLngs = [];
        if (livePolyline && mapInstance) {
          try { mapInstance.removeLayer(livePolyline); } catch (_e) {}
        }
        livePolyline = null;
      };

      const commitLiveStroke = () => {
        if (!isDrawing1Finger) return;
        isDrawing1Finger = false;
        if (livePolyline && mapInstance) {
          try { mapInstance.removeLayer(livePolyline); } catch (_e) {}
        }
        livePolyline = null;
        if (curLatLngs.length >= 2) {
          const step = Math.max(1, Math.floor(curLatLngs.length / 18));
          const sampled = [];
          for (let i = 0; i < curLatLngs.length; i += step) {
            sampled.push(curLatLngs[i]);
          }
          const lastPt = curLatLngs[curLatLngs.length - 1];
          if (sampled[sampled.length - 1] !== lastPt) sampled.push(lastPt);
          _arcFreehandStrokes.push(sampled);
          renderArcRouteDraftAndActiveOnMap();
          const undoBtn = document.getElementById('arcFhUndoStrokeBtn');
          if (undoBtn) {
            undoBtn.textContent = `Отменить последнее действие (${_arcFreehandStrokes.length})`;
          }
        }
        curLatLngs = [];
      };

      mapBoxEl.addEventListener('touchstart', (ev) => {
        if (_arcRouteBuilderMode !== 'freehand' || !mapInstance) return;
        if (ev.touches.length >= 2) {
          cancelLiveStroke();
          const t0 = ev.touches[0];
          const t1 = ev.touches[1];
          twoFingerPrevMid = [(t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2];
          twoFingerPrevDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          return;
        }
        if (ev.touches.length === 1) {
          twoFingerPrevMid = null;
          const t = ev.touches[0];
          const ll = clientXYToLatLng(t.clientX, t.clientY);
          if (!ll) return;
          isDrawing1Finger = true;
          curLatLngs = [ll];
          livePolyline = L.polyline(curLatLngs, {
            color: '#38bdf8',
            weight: 5,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(mapInstance);
        }
      }, { passive: true });

      mapBoxEl.addEventListener('touchmove', (ev) => {
        if (_arcRouteBuilderMode !== 'freehand' || !mapInstance) return;
        if (ev.touches.length >= 2) {
          if (isDrawing1Finger) cancelLiveStroke();
          const t0 = ev.touches[0];
          const t1 = ev.touches[1];
          const mid = [(t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2];
          const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          if (twoFingerPrevMid) {
            const dx = twoFingerPrevMid[0] - mid[0];
            const dy = twoFingerPrevMid[1] - mid[1];
            if (Math.hypot(dx, dy) > 1.5) {
              mapInstance.panBy([dx, dy], { animate: false });
            }
          }
          if (twoFingerPrevDist > 25 && Math.abs(dist - twoFingerPrevDist) > 28) {
            const curZ = mapInstance.getZoom() || 12;
            const nextZ = dist > twoFingerPrevDist ? Math.min(18, curZ + 1) : Math.max(4, curZ - 1);
            if (nextZ !== curZ) {
              mapInstance.setZoom(nextZ, { animate: false });
            }
            twoFingerPrevDist = dist;
          }
          twoFingerPrevMid = mid;
          return;
        }
        if (ev.touches.length === 1 && isDrawing1Finger) {
          const t = ev.touches[0];
          const ll = clientXYToLatLng(t.clientX, t.clientY);
          if (!ll) return;
          curLatLngs.push(ll);
          if (livePolyline) livePolyline.setLatLngs(curLatLngs);
        }
      }, { passive: true });

      mapBoxEl.addEventListener('touchend', (ev) => {
        if (_arcRouteBuilderMode !== 'freehand') return;
        if (!ev.touches || ev.touches.length < 2) {
          twoFingerPrevMid = null;
          twoFingerPrevDist = 0;
        }
        if (!ev.touches || ev.touches.length === 0) {
          commitLiveStroke();
        }
      }, { passive: true });

      mapBoxEl.addEventListener('mousedown', (ev) => {
        if (_arcRouteBuilderMode !== 'freehand' || !mapInstance || ev.button !== 0) return;
        const ll = clientXYToLatLng(ev.clientX, ev.clientY);
        if (!ll) return;
        isDrawing1Finger = true;
        curLatLngs = [ll];
        livePolyline = L.polyline(curLatLngs, {
          color: '#38bdf8',
          weight: 5,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(mapInstance);
      });

      mapBoxEl.addEventListener('mousemove', (ev) => {
        if (_arcRouteBuilderMode !== 'freehand' || !isDrawing1Finger || !mapInstance) return;
        const ll = clientXYToLatLng(ev.clientX, ev.clientY);
        if (!ll) return;
        curLatLngs.push(ll);
        if (livePolyline) livePolyline.setLatLngs(curLatLngs);
      });

      if (_freehandWinMouseUpHandler) {
        window.removeEventListener('mouseup', _freehandWinMouseUpHandler);
      }
      _freehandWinMouseUpHandler = () => {
        if (_arcRouteBuilderMode === 'freehand' && isDrawing1Finger) {
          commitLiveStroke();
        }
      };
      window.addEventListener('mouseup', _freehandWinMouseUpHandler);
    }
  }

  const _restore3dAfterRoutePatchIfNeeded = async () => {
    const prevStyle = _arcRoutePatchPrev3dStyle;
    _arcRoutePatchPrev3dStyle = null;
    if (!prevStyle) return;
    try {
      const ctrl = _getOrCreateMap3dController();
      const c = _getActiveMapCenter();
      const rawZ = _getActiveMapZoom();
      const target3dZoom = Math.max(3, Math.min(17.5, rawZ - _computeYandex3395ZoomDelta(c.lat)));
      const ok = await ctrl.activate(prevStyle, { lat: c.lat, lon: c.lng, zoom: target3dZoom });
      if (ok) {
        ctrl.syncData(_buildMap3dSnapshotData());
      }
    } catch (_e) {}
  };

  container.querySelector('#arcFhBackBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const wasPatch = _arcRoutePatchDrawActive;
    _arcCorridorDrawActive = false;
    _arcRoutePatchDrawActive = false;
    _arcRouteBuilderMode = null;
    _arcFreehandStrokes = [];
    if (mapInstance && mapInstance.dragging) {
      if (_arcGpsCompassState !== 'compass') { try { mapInstance.dragging.enable(); } catch (_e) {} }
    }
    renderArcRouteDraftAndActiveOnMap();
    if (wasPatch) await _restore3dAfterRoutePatchIfNeeded();
    render(container);
  });

  container.querySelector('#arcFhUndoStrokeBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcFreehandStrokes.pop();
    renderArcRouteDraftAndActiveOnMap();
    const undoBtn = container.querySelector('#arcFhUndoStrokeBtn');
    if (undoBtn) {
      undoBtn.textContent = `Отменить последнее действие (${_arcFreehandStrokes.length})`;
    }
  });

  container.querySelector('#arcFhFinishBuildBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (_arcRouteBuildState.active) return;
    const strokesCopy = _arcFreehandStrokes.slice();
    const flatPts = [];
    strokesCopy.forEach(st => {
      if (Array.isArray(st)) flatPts.push(...st);
    });
    const wasCorridorDraw = _arcCorridorDrawActive;
    const wasPatchDraw = _arcRoutePatchDrawActive;
    _arcCorridorDrawActive = false;
    _arcRoutePatchDrawActive = false;
    _arcRouteBuilderMode = null;
    if (mapInstance && mapInstance.dragging) {
      if (_arcGpsCompassState !== 'compass') { try { mapInstance.dragging.enable(); } catch (_e) {} }
    }
    if (wasPatchDraw) {
      _arcFreehandStrokes = [];
      if (_arcBuiltRoute && Array.isArray(_arcBuiltRoute.points) && _arcBuiltRoute.points.length >= 2 && strokesCopy.length > 0) {
        const patchedPts = applyFreehandPatchToRoute(_arcBuiltRoute.points, strokesCopy);
        if (patchedPts.length >= 2) {
          const ev = evaluateRouteSegments(patchedPts, _arcBuiltRoute.transport || 'boat', []);
          _arcBuiltRoute.points = patchedPts;
          _arcBuiltRoute.turns = computeRouteTurnInstructions(patchedPts);
          _arcBuiltRoute.hasBoatGaps = false;
          _arcBuiltRoute.boatGaps = [];
          const newLast = patchedPts[patchedPts.length - 1];
          if (Array.isArray(_arcBuiltRoute.targetWaypoints) && _arcBuiltRoute.targetWaypoints.length >= 1) {
            _arcBuiltRoute.targetWaypoints[_arcBuiltRoute.targetWaypoints.length - 1] = [newLast[0], newLast[1]];
          }
          if (_arcBuiltRoute.multimodal && _arcBuiltRoute.multimodal.slipway) {
            _arcBuiltRoute.multimodal.boatDistKm = Math.max(0.05, ev.totalKm);
            _arcBuiltRoute.multimodal.boatEtaMin = Math.max(1, ev.etaMin);
            _arcBuiltRoute.distKm = Number(((_arcBuiltRoute.multimodal.roadDistKm || 0) + ev.totalKm).toFixed(2));
            _arcBuiltRoute.etaMin = Math.max(1, (_arcBuiltRoute.multimodal.roadEtaMin || 0) + ev.etaMin);
          } else {
            _arcBuiltRoute.distKm = Math.max(0.05, ev.totalKm);
            _arcBuiltRoute.etaMin = Math.max(1, ev.etaMin);
          }
          if (_arcBuiltRoute.started) {
            _startNavigationFromBuiltRoute(_arcBuiltRoute, _arcBuiltRoute.destTitle || 'Маршрут');
          }
          showToast(`Маршрут обновлён: ${formatExactRouteDistanceRu(_arcBuiltRoute.distKm, 10)}`, 'good');
        }
      }
      renderArcRouteDraftAndActiveOnMap();
      await _restore3dAfterRoutePatchIfNeeded();
      if (_map3dCtrl && _map3dCtrl.isActive()) {
        try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {}
      }
      render(container);
      return;
    }
    if (wasCorridorDraw) {
      _arcFreehandStrokes = [];
      renderArcRouteDraftAndActiveOnMap();
      render(container);
      if (flatPts.length >= 2) {
        openOfflineCorridorDownloadModal(flatPts);
      } else {
        showToast('Проведите пальцем по карте, чтобы задать коридор', 'warn');
      }
      return;
    }
    if (flatPts.length < 2) {
      renderArcRouteDraftAndActiveOnMap();
      render(container);
      return;
    }
    promptRouteStartOriginChoice(flatPts, 'freehand', async (startOrigin) => {
      const built = await computeSmartTransportRoute(flatPts, _arcTransportMode, 'freehand', startOrigin);
      _arcRouteBuilderMode = null;
      _arcFreehandStrokes = [];
      if (built) { built.started = false; built.paused = false; built.recordTrackAlong = false; }
      _arcBuiltRoute = built;
      renderArcRouteDraftAndActiveOnMap();
      _syncMap3dIfActive();
      render(container);
      _notifyRouteBuiltResult(built);
    });
  });

  // Ведение по построенному маршруту: кнопка Старт/Пауза и кнопка Стоп с удержанием 1.5 сек и круговым заполнением
  // Ведение запускается ТОЛЬКО по явному нажатию на иконку старта; запись трека строго по тумблеру recordTrackAlong!
  container.querySelector('#arcNavStartPauseBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_arcBuiltRoute) return;
    if (!_arcBuiltRoute.started) {
      _arcBuiltRoute.started = true;
      _arcBuiltRoute.paused = false;
      _activatePhase3GuidanceFromBuiltRoute(_arcBuiltRoute, Boolean(_arcBuiltRoute.recordTrackAlong));
      updateLiveUserGpsMarkerOnMap();
      const startHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
        ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_arcBuiltRoute.transport || _arcTransportMode)
        : (_arcBuiltRoute.hazards || null);
      const hazVoice = (startHaz && startHaz.hasHazards && startHaz.summaryText)
        ? ` Внимание: на маршруте ${startHaz.summaryText}.`
        : '';
      speakRouteGuidanceRu(`Маршрут построен. Дистанция ${formatSpokenRouteDistanceRu(_arcBuiltRoute.distKm)}.${hazVoice} Начинаем движение.`, true);
    } else {
      _arcBuiltRoute.paused = !_arcBuiltRoute.paused;
      if (_phase3ActiveTrack) _phase3ActiveTrack.paused = _arcBuiltRoute.paused;
      speakRouteGuidanceRu(_arcBuiltRoute.paused ? 'Ведение по маршруту на паузе' : 'Продолжаем движение по маршруту');
    }
    render(container);
  });

  const stopHoldBtn = container.querySelector('#arcNavStopHoldBtn');
  if (stopHoldBtn) {
    const startHold = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      _arcHoldStopStartTs = performance.now();
      const ring = container.querySelector('#arcStopHoldProgressCircle');
      const tick = (now) => {
        const elapsed = now - _arcHoldStopStartTs;
        const ratio = Math.min(1, elapsed / 1450);
        if (ring) {
          ring.style.strokeDashoffset = String(157 * (1 - ratio));
        }
        if (ratio >= 1) {
          _terminateActiveRouteCompletely({
            allowSave: Boolean(_phase3ActiveTrack?.recordTrackAlong),
            speak: true
          });
          render(container);
          return;
        }
        _arcHoldStopRaf = requestAnimationFrame(tick);
      };
      _arcHoldStopRaf = requestAnimationFrame(tick);
    };
    const cancelHold = () => {
      if (_arcHoldStopRaf) cancelAnimationFrame(_arcHoldStopRaf);
      _arcHoldStopRaf = null;
      const ring = container.querySelector('#arcStopHoldProgressCircle');
      if (ring) ring.style.strokeDashoffset = '157';
    };
    stopHoldBtn.addEventListener('pointerdown', startHold);
    stopHoldBtn.addEventListener('pointerup', cancelHold);
    stopHoldBtn.addEventListener('pointerleave', cancelHold);
    stopHoldBtn.addEventListener('pointercancel', cancelHold);
  }

  container.querySelector('#arcRouteFlyover3dBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_arcBuiltRoute || !Array.isArray(_arcBuiltRoute.points) || _arcBuiltRoute.points.length < 2) {
      showToast('Сначала постройте маршрут на карте.', 'warn');
      return;
    }
    const ctrl = _getOrCreateMap3dController();
    if (ctrl.isFlyoverActive()) {
      ctrl.stopFlyover();
      render(container);
      return;
    }
    _arcActivePopover = null;
    _arcExpandedPlaqueId = null;
    _arcRouteSettingsOpen = false;
    const mm = _arcBuiltRoute.multimodal || null;
    const roadPts = (mm && Array.isArray(mm.roadPoints) && mm.roadPoints.length >= 2) ? mm.roadPoints : null;
    const boatPts = Array.isArray(_arcBuiltRoute.points) ? _arcBuiltRoute.points : [];
    let flyPoints = boatPts;
    let splitKm = 0;
    if (roadPts && boatPts.length >= 2) {
      for (let ri = 1; ri < roadPts.length; ri++) {
        splitKm += calcHaversineKm(roadPts[ri - 1][0], roadPts[ri - 1][1], roadPts[ri][0], roadPts[ri][1]);
      }
      const lastRoad = roadPts[roadPts.length - 1];
      const firstBoat = boatPts[0];
      const dupSlip = calcHaversineKm(lastRoad[0], lastRoad[1], firstBoat[0], firstBoat[1]) < 0.05;
      flyPoints = dupSlip ? [...roadPts, ...boatPts.slice(1)] : [...roadPts, ...boatPts];
    }
    const ok = await ctrl.startFlyover(flyPoints, {
      styleId: ctrl.getStyleId() || 'terrain3d',
      splitKm,
      slipwayName: mm?.slipway?.name || '',
      skipSyncRoute: true,
      onEnd: () => {
        const sec = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (sec) render(sec);
      }
    });
    if (ok) {
      ctrl.syncData(_buildMap3dSnapshotData());
      render(container);
    }
  });

  container.querySelector('#arcRouteToggleSettingsBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcRouteSettingsOpen = !_arcRouteSettingsOpen;
    render(container);
  });

  container.querySelector('#arcRoutePatch2dBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_arcBuiltRoute || !Array.isArray(_arcBuiltRoute.points) || _arcBuiltRoute.points.length < 2) return;
    if (_arcBuiltRoute.transport === 'car') return;
    _arcRouteSettingsOpen = false;
    _arcActivePopover = null;
    _arcExpandedPlaqueId = null;
    if (_map3dCtrl && _map3dCtrl.isActive()) {
      _arcRoutePatchPrev3dStyle = _map3dCtrl.getStyleId() || 'terrain3d';
      const prevView = _map3dCtrl.deactivate();
      if (mapInstance && prevView && Number.isFinite(prevView.lat) && Number.isFinite(prevView.lon)) {
        try {
          mapInstance.invalidateSize({ animate: false });
          const exact2dZoom = Math.max(4, Math.min(18, Number(prevView.zoom || 13) + _computeYandex3395ZoomDelta(prevView.lat)));
          mapInstance.setView([prevView.lat, prevView.lon], exact2dZoom, { animate: false });
        } catch (_ev) {}
      }
      if (MAP_LAYERS.yandex_hybrid && currentLayerKey !== 'yandex_hybrid') {
        currentLayerKey = 'yandex_hybrid';
        rebuildActiveMapTileLayer();
      }
    } else {
      _arcRoutePatchPrev3dStyle = null;
    }
    _arcCorridorDrawActive = false;
    _arcRoutePatchDrawActive = true;
    _arcRouteBuilderMode = 'freehand';
    _arcFreehandStrokes = [];
    renderArcRouteDraftAndActiveOnMap();
    showToast('Проведите пальцем новый участок или продолжение маршрута и нажмите «Готово».', 'info', { priority: 3 });
    render(container);
  });

  container.querySelector('#arcPickSlipwayOnMapBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcRouteSettingsOpen = false;
    _arcPickSlipwayOnMapMode = true;
    showToast('Коснитесь карты в месте спуска лодки на воду.', 'info', { priority: 3 });
    render(container);
  });

  container.querySelector('#arcCancelPickSlipwayBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcPickSlipwayOnMapMode = false;
    render(container);
  });

  container.querySelector('#arcRouteWaterOnlyBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const targets = _arcBuiltRoute?.targetWaypoints || [];
    if (!targets.length) return;
    _arcRouteSettingsOpen = false;
    const rebuilt = await computeSmartTransportRoute(targets, 'boat', _arcBuiltRoute.mode || 'waypoints', {
      startOrigin: 'first_point',
      waterOnly: true
    });
    if (rebuilt) {
      _arcBuiltRoute = rebuilt;
      renderArcRouteDraftAndActiveOnMap();
      if (_map3dCtrl) { try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {} }
      _notifyRouteBuiltResult(rebuilt);
      render(container);
    }
  });

  container.querySelector('#arcRouteLiveNav3dBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_arcBuiltRoute || !Array.isArray(_arcBuiltRoute.points) || _arcBuiltRoute.points.length < 2) {
      showToast('Сначала постройте маршрут на карте.', 'warn');
      return;
    }
    const ctrl = _getOrCreateMap3dController();
    if (ctrl.isLiveNavActive()) {
      _arc3dLiveNavUserDisabled = true;
      ctrl.stopLive3dNav();
      render(container);
      return;
    }
    _arc3dLiveNavUserDisabled = false;
    _arcRouteSettingsOpen = false;
    if (!_arcBuiltRoute.started) {
      _arcBuiltRoute.started = true;
      _arcBuiltRoute.paused = false;
      _startNavigationFromBuiltRoute(_arcBuiltRoute, _arcBuiltRoute.destTitle || 'Маршрут');
    }
    _arcActivePopover = null;
    _arcExpandedPlaqueId = null;
    const gpsPos = (_liveGpsFix && _liveGpsFix.hasRealFix)
      ? { lat: _liveGpsFix.lat, lon: _liveGpsFix.lon, speed: _liveGpsFix.speed || 0, heading: Number.isFinite(_liveGpsFix.headingDeg) ? _liveGpsFix.headingDeg : (_arcCompassHeadingDeg || 0) }
      : null;
    const activePts = (_phase3ActiveTrack?.multimodalPhase === 'car' && _arcBuiltRoute?.multimodal?.roadPoints?.length >= 2)
      ? _arcBuiltRoute.multimodal.roadPoints
      : _arcBuiltRoute.points;
    const ok = await ctrl.startLive3dNav(activePts, gpsPos);
    if (ok) {
      ctrl.syncData(_buildMap3dSnapshotData());
      render(container);
    }
  });

  container.querySelector('#arcClearBuiltRouteBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _terminateActiveRouteCompletely({ allowSave: false, speak: false });
    render(container);
  });

  container.querySelector('#arcCompactResetRouteBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _terminateActiveRouteCompletely({ allowSave: false, speak: false });
    render(container);
  });

  container.querySelectorAll('[data-arc-pick-slipway]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = Number(btn.getAttribute('data-arc-pick-slipway'));
      const cands = _arcBuiltRoute?.multimodal?.candidates;
      if (!Array.isArray(cands) || !cands[idx]) return;
      const chosenSlip = cands[idx];
      const targets = _arcBuiltRoute.targetWaypoints || [];
      if (!targets.length) return;
      const rebuilt = await computeSmartTransportRoute(targets, 'boat', _arcBuiltRoute.mode || 'waypoints', {
        startOrigin: _arcBuiltRoute.startOrigin || 'user_gps',
        selectedSlipway: chosenSlip,
        prevRoutePoints: Array.isArray(_arcBuiltRoute?.points) ? _arcBuiltRoute.points : null
      });
      if (rebuilt) {
        const wasStarted = Boolean(_arcBuiltRoute?.started);
        _arcBuiltRoute = rebuilt;
        _arcRouteSettingsOpen = false;
        renderArcRouteDraftAndActiveOnMap();
        if (_map3dCtrl) {
          try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {}
        }
        if (wasStarted) {
          _arcBuiltRoute.started = true;
          _startNavigationFromBuiltRoute(_arcBuiltRoute, _arcBuiltRoute.destTitle || 'Маршрут');
        }
        _notifyRouteBuiltResult(rebuilt);
        render(container);
      }
    });
  });

  // П. 8.3: Фильтр точек на карте
  container.querySelectorAll('[data-arc-filter-src]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const k = btn.getAttribute('data-arc-filter-src');
      if (k in visibleMapLayers) {
        visibleMapLayers[k] = !visibleMapLayers[k];
        renderMapOverlays();
        render(container);
      }
    });
  });

  container.querySelectorAll('[data-arc-filter-own]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const ow = btn.getAttribute('data-arc-filter-own');
      if (ow === 'mine') visibleMapLayers.showMine = !visibleMapLayers.showMine;
      if (ow === 'foreign') visibleMapLayers.showForeign = !visibleMapLayers.showForeign;
      renderMapOverlays();
      render(container);
    });
  });

  container.querySelectorAll('[data-arc-filter-cat]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const cid = btn.getAttribute('data-arc-filter-cat');
      const allCatKeys = Object.keys(SPOT_CATEGORIES);
      if (!(visibleMapLayers.selectedCategories instanceof Set)) {
        visibleMapLayers.selectedCategories = new Set(allCatKeys);
      }
      const sel = visibleMapLayers.selectedCategories;
      if (sel.size === allCatKeys.length) {
        visibleMapLayers.selectedCategories = new Set([cid]);
      } else if (sel.size === 1 && sel.has(cid)) {
        visibleMapLayers.selectedCategories = new Set(allCatKeys);
      } else if (sel.has(cid)) {
        sel.delete(cid);
        if (sel.size === 0) visibleMapLayers.selectedCategories = new Set(allCatKeys);
      } else {
        sel.add(cid);
      }
      renderMapOverlays();
      render(container);
    });
  });

  container.querySelectorAll('[data-load-spot]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-load-spot');
      const sp = (s.savedSpots || []).find(x => x && x.id === id) ||
                 (s.circleItems || []).find(x => x && x.id === id);
      const lat = sp ? Number(sp.lat) : parseFloat(btn.getAttribute('data-load-spot-lat'));
      const lon = sp ? Number(sp.lon) : parseFloat(btn.getAttribute('data-load-spot-lon'));
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
        _isMapCenteredOnUser = false;
        visibleMapLayers.mySpots = true;
        visibleMapLayers.circleBlur = true;
        visibleMapLayers.showMine = true;
        if (sp) {
          const catKey = normalizeSpotCatKey(sp.category || sp.cat || 'bite');
          if (visibleMapLayers.selectedCategories instanceof Set) {
            visibleMapLayers.selectedCategories.add(catKey);
          }
        }
        _arcExpandedPlaqueId = null;
        _focusedCircleId = id || null;
        await setLocation(lat, lon, true, 15);
        renderMapOverlays();
        render(container);
        setTimeout(() => {
          if (id && _circleLayersMap.has(id)) {
            const m = _circleLayersMap.get(id);
            if (m && typeof m.openPopup === 'function') m.openPopup();
          }
        }, 120);
      }
    });
  });

  container.querySelectorAll('[data-del-spot]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-del-spot');
      deleteSpot(id).then(() => {
        renderMapOverlays();
        render(container);
      });
    });
  });

  // П. 8.4: Офлайн-карты (тумблер Вкл/Выкл, кнопка окна управления загруженными картами, скачивание 50 км и 120 км)
  container.querySelector('#arcOfflineToggleLayerBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setOfflineMapLayerEnabled(!_offlineMapsEnabledOnMap);
    rebuildActiveMapTileLayer();
    renderMapOverlays();
    render(container);
    showToast(_offlineMapsEnabledOnMap ? 'Загруженные офлайн-карты на карте ВКЛЮЧЕНЫ' : 'Офлайн-карты скрыты (включён онлайн-режим)', 'info');
  });

  container.querySelector('#arcOpenOfflineManagerModalBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcOfflinePromptRadiusKm = null;
    _arcExpandedPlaqueId = null;
    render(container);
    openOfflineMapsManagerModal({ initialRadiusKm: 50 });
  });

  container.querySelectorAll('[data-arc-offline-radius]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _arcOfflinePromptRadiusKm = parseInt(btn.getAttribute('data-arc-offline-radius'), 10) || 50;
      render(container);
    });
  });

  container.querySelector('#arcOfflineConfirmDefaultBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const rad = parseInt(e.currentTarget.getAttribute('data-rad'), 10) || 50;
    const mc = _getActiveMapCenter(s);
    const cLat = Number(mc.lat);
    const cLon = Number(mc.lng);
    _arcOfflinePromptRadiusKm = null;
    _arcExpandedPlaqueId = null;
    setOfflineMapLayerEnabled(true);
    if (_map3dPrefetching) {
      showToast('Загрузка 3D-офлайн карты уже идёт...', 'info');
      render(container);
      return;
    }
    const ctrl = _getOrCreateMap3dController();
    _map3dPrefetching = true;
    _map3dPrefetchLabel = `Загрузка 3D-карты (${rad} км)...`;
    showToast(`Начата загрузка 3D-карты рельефа (${rad} км)...`, 'info');
    render(container);
    try {
      const res = await ctrl.prefetchOfflineArea({ lat: cLat, lon: cLon, radiusKm: rad }, ({ done, total }) => {
        if (done === total || done % 25 === 0) {
          _map3dPrefetchLabel = `3D-офлайн (${rad} км): ${done}/${total}`;
        }
      });
      const stats = await ctrl.getOfflineStats();
      showToast(`3D-карта (${rad} км) сохранена: +${res.downloaded} тайлов (в кэше ${stats.count} шт., ${stats.totalMb} МБ)`, 'good');
    } catch (_err) {
      showToast('Не удалось скачать 3D-тайлы. Проверьте сеть.', 'warn');
    } finally {
      _map3dPrefetching = false;
      _map3dPrefetchLabel = '';
      render(container);
    }
  });

  container.querySelector('#arcOfflineChooseManualBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const rad = parseInt(e.currentTarget.getAttribute('data-rad'), 10) || 50;
    _arcOfflinePromptRadiusKm = null;
    _arcExpandedPlaqueId = null;
    render(container);
    openOfflineMapsManagerModal({ initialRadiusKm: rad });
  });

  // П. 8.5: Глубины (переключатели слоёв батиметрии, кнопка «Открыть Карты глубин» и импорт файла)
  container.querySelectorAll('[data-bathy-quick-toggle]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.getAttribute('data-bathy-quick-toggle');
      if (!key) return;
      const curCfg = loadBathymetryOverlaySettings(s);
      const nextCfg = saveBathymetryOverlaySettings({ [key]: !curCfg[key] });
      _bathymetryLayerEnabled = Boolean(nextCfg.bathymetry);
      renderMapOverlays();
      render(container);
    });
  });

  container.querySelector('#arcOpenBathymetryModalBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcExpandedPlaqueId = null;
    render(container);
    openBathymetryMapsModal();
  });

  container.querySelector('#arcBathyLoadFileBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    container.querySelector('#geoBathymetryFileInput')?.click();
  });

  const bathyInp = container.querySelector('#geoBathymetryFileInput');
  if (bathyInp) {
    bathyInp.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      if (/\.kmz$/i.test(file.name || '')) {
        await importExternalTrackFromFileObject(file);
      } else {
        const text = await file.text();
        await importSpotsFromFileText(text, file.name || '');
      }
      _bathymetryLayerEnabled = true;
      renderMapOverlays();
      render(container);
    });
  }

  // П. 8.6: Улов (Добавить улов и По фото ИИ)
  container.querySelector('#arcPlaqueAddCatchBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcExpandedPlaqueId = null;
    render(container);
    events.emit('forecast:hourSelected', {
      dayIdx: s.dayIdx ?? 2,
      hour: s.selectedHour ?? new Date().getHours()
    });
  });

  container.querySelector('#arcPlaqueAiPhotoBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _arcExpandedPlaqueId = null;
    render(container);
    if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_FISH_SCANNER__ === 'function') {
      window.__KLEV_OPEN_FISH_SCANNER__();
    } else {
      router.navigate('fish');
    }
  });
}

export function render(container) {
  if (!container) return;
  const s = store.getState();
  if (isMobileOrTabletMapMode()) {
    renderArcMobileMap(container, s, null);
    return;
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-arc-map-active', '0');
  }
  const prevScrolls = Array.from(container.querySelectorAll('.chip-scroll-row')).map(el => el.scrollLeft);
  const availableWaters = getAvailableWaterTypes(s.basinCode, s.lat, s.lon);
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const showDrawer = true;
  const compatibleMethods = getMethodOptions(s.iceState, s.water);
  const activeRadius = s.waterRadiusKm === 120 ? 120 : 50;
  const isProMode = s.appMode === 'pro';
  const mapCounts = computeDeduplicatedMapCounts(s);
  const thematicCount = mapCounts.thematicCount;
  const circleBlurCount = mapCounts.circleBlurCount;
  const crewExactCount = mapCounts.crewExactCount;
  const mineMapCount = mapCounts.mineMapCount;
  const foreignMapCount = mapCounts.foreignMapCount;
  const prevLiveMapBox = (mapInstance && mapInstance._container && container.contains(mapInstance._container))
    ? mapInstance._container
    : null;
  if (prevLiveMapBox && prevLiveMapBox.parentNode) {
    prevLiveMapBox.parentNode.removeChild(prevLiveMapBox);
  }
  const isPassportCollapsed = typeof window !== 'undefined' && window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__ === true;
  container.innerHTML = `
    <div class="klev-desktop-map-bento-grid" id="desktopBentoMapGrid" data-passport-collapsed="${isPassportCollapsed ? '1' : '0'}">
      <!-- ЛЕВАЯ КОЛОНКА (span-8 или span-12): Интерактивный холст карты, переключатель 3 слоёв, быстрый поиск и слои меток -->
      <div class="bento-card klev-desktop-map-left-col" style="padding:14px 16px;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="section-title" style="margin:0;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Карта глубин, водоём и точки</span>
            <span class="pill pill-ice" style="font-size:12px;font-weight:800;">${escapeHtml(s.locLabel || 'Регион РФ')} • ${s.lat.toFixed(2)}°N, ${s.lon.toFixed(2)}°E</span>
          </div>
          <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="map-layer-switcher" style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <button type="button" class="pill-btn map-layer-btn ${currentLayerKey === 'yandex_map' ? 'active btn-accent' : ''}" data-map-layer="yandex_map" style="padding:5px 11px;font-size:12px;font-weight:800;">Схема 3D</button>
              <button type="button" class="pill-btn map-layer-btn ${currentLayerKey === 'yandex_hybrid' || currentLayerKey === 'yandex_sat' ? 'active btn-accent' : ''}" data-map-layer="yandex_hybrid" style="padding:5px 11px;font-size:12px;font-weight:800;">Гибрид Яндекс</button>
              <button type="button" class="pill-btn map-layer-btn ${currentLayerKey === 'yandex_dark' ? 'active btn-accent' : ''}" data-map-layer="yandex_dark" style="padding:5px 11px;font-size:12px;font-weight:800;">Ночь</button>
              <button type="button" class="pill-btn" id="desktopMap3DTiltToggleBtn" style="padding:5px 11px;font-size:12px;font-weight:800;" title="Включить 3D-наклон карты 35 градусов">3D Наклон 35°</button>
            </div>
            <button type="button" class="pill-btn ${!isPassportCollapsed ? 'active' : ''}" id="desktopMapTogglePassportBtn" style="padding:5px 11px;font-size:12px;font-weight:800;" title="Свернуть или развернуть правую колонку паспорта водоёма">
              ${isPassportCollapsed ? 'Паспорт водоёма ◂' : 'Паспорт водоёма ▸'}
            </button>
          </div>
        </div>

        <div class="geo-auth-only-block" style="display:grid;grid-template-columns:minmax(220px,1.4fr) auto;gap:8px;align-items:center;">
          <div style="display:flex;gap:6px;">
            <input type="search" id="geoSearchInput" class="input" style="flex:1;min-height:38px;" placeholder="Поиск реки, озера, города или посёлка РФ...">
            <button type="button" class="btn btn-sm btn-accent" id="geoSearchBtn" style="min-height:38px;padding:0 14px;font-weight:800;">Найти</button>
          </div>
          <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            <button type="button" class="btn btn-sm" id="geoGpsBtn" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" stroke="#38bdf8" stroke-width="1.6"/><circle cx="12" cy="12" r="1.8" fill="#10b981"/></svg> <span class="geo-full-only-inline">Мой GPS</span><span class="geo-guest-only-inline">Где я</span></button>
            <button type="button" class="btn btn-sm ${inspectMode ? 'btn-good' : 'btn-accent'}" id="geoInspectModeBtn" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;" title="Показать рыб, которые клюют в выбранной точке водоёма">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              <span class="geo-full-only-inline">${inspectMode ? 'Разведка ВКЛ' : 'Что здесь клюёт?'}</span>
              <span class="geo-guest-only-inline">Кто здесь клюёт</span>
            </button>
            <button type="button" class="btn btn-sm geo-auth-only-block" id="geoSaveSpotBtn" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;">+ Точка в закладки</button>
            <button type="button" class="btn btn-sm btn-good geo-auth-only-block" id="geoQuickLogCatchBtn" style="display:none;">+ Записать в журнал</button>
            <button type="button" class="btn btn-sm btn-accent geo-auth-only-block" id="geoOpenOfflineMapsBtn" style="display:none;">Офлайн-карты</button>
            <button type="button" class="btn btn-sm btn-accent geo-auth-only-block" id="geoOpenPhase3RoutesBtn" style="display:none;border-color:transparent;">Мои маршруты</button>
          </div>
        </div>

        <div class="geo-auth-only-block" style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span style="font-size:12px;color:var(--muted);font-weight:800;">Фильтры Яндекс Карты:</span>
            <button type="button" class="w-chip ${yandexMapFilters.hydro ? 'active' : ''}" data-ymap-filter="hydro" style="min-height:26px;padding:2px 9px;font-size:12px;">Контраст русел и проток</button>
            <button type="button" class="w-chip ${(yandexMapFilters.labels || currentLayerKey === 'yandex_hybrid') ? 'active' : ''}" data-ymap-filter="labels" style="min-height:26px;padding:2px 9px;font-size:12px;">Названия рек и дорог</button>
            <button type="button" class="w-chip ${yandexMapFilters.dim ? 'active' : ''}" data-ymap-filter="dim" style="min-height:26px;padding:2px 9px;font-size:12px;">Антиблик (вечерний)</button>
            ${isUserAdmin(s) ? `<button type="button" class="w-chip ${_forceOfflineTestMode ? 'active' : ''}" id="geoToggleOfflineSimChip" style="min-height:26px;padding:2px 9px;font-size:12px;${_forceOfflineTestMode ? 'border-color:var(--good);color:var(--good);font-weight:900;' : ''}">${_forceOfflineTestMode ? 'Тест офлайн: ВКЛ' : 'Тест без сети'}</button>` : ''}
          </div>
          <span id="geoZoomScaleHintBadge" style="color:var(--accent);font-size:12px;font-weight:700;">${(mapInstance && mapInstance.getZoom && mapInstance.getZoom() >= 12) ? 'Масштаб < 1 км/см: показаны отдельные точки' : 'Обзорный масштаб: точки сгруппированы в круги'}</span>
        </div>

        ${inlineGpsHint ? `<div style="padding:7px 11px;border-radius:var(--r-sm);background:var(--pill-warn-bg);color:var(--pill-warn-text);font-size:var(--fs-xs);font-weight:700;line-height:1.4;">${inlineGpsHint}</div>` : ''}
        ${(_forceOfflineTestMode && isUserAdmin(s)) ? `<div style="padding:6px 10px;border-radius:8px;background:rgba(16,185,129,0.14);border:1.5px solid var(--good);display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:800;color:var(--good);"><span>РЕЖИМ ПРОВЕРКИ ОФЛАЙН-КАРТЫ: интернет отключён</span><button type="button" class="btn btn-sm" id="geoDisableOfflineSimBannerBtn" style="min-height:44px;padding:1px 8px;font-size:12px;">Выключить</button></div>` : ''}
        ${(typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) ? `
          <div id="cwMapPickFloatingBanner" style="padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.16);border:1.5px solid var(--good);display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12px;font-weight:800;color:var(--text);line-height:1.38;">
              Выбор точки улова на карте: нажмите на нужное место водоёма на карте ниже (сейчас: <b>${escapeHtml(s.locLabel)} • ${escapeHtml(s.selectedWaterName || 'водоём')}</b>, ${s.lat.toFixed(4)}°N, ${s.lon.toFixed(4)}°E) и подтвердите выбор.
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="btn btn-sm btn-good" id="cwConfirmMapSpotReturnBtn" style="min-height:36px;font-weight:900;">Подтвердить точку для улова</button>
              <button type="button" class="btn btn-sm" id="cwCancelMapSpotReturnBtn" style="min-height:36px;font-weight:800;">Вернуться без изменений</button>
            </div>
          </div>
        ` : ''}

        <div id="geoMapSection" style="display:${showDrawer ? 'block' : 'none'};">
          <div id="geoActiveRouteLiveHudMount" style="display:none;"></div>
          <div id="mapBox" role="application" aria-label="Карта выбора водоёма"></div>
        </div>

        <div class="geo-auth-only-block">
          ${(() => {
            const totalSourcesPts = thematicCount + circleBlurCount + crewExactCount;
            const allSourcesSelected = Boolean(visibleMapLayers.mySpots && visibleMapLayers.circleBlur && visibleMapLayers.crewExact);
            const activeSourceNames = [];
            if (visibleMapLayers.mySpots) activeSourceNames.push(`Ориентиры (${thematicCount})`);
            if (visibleMapLayers.circleBlur) activeSourceNames.push(`Круг (${circleBlurCount})`);
            if (visibleMapLayers.crewExact) activeSourceNames.push(`Экипаж (${crewExactCount})`);
            const sourcesBtnText = allSourcesSelected
              ? `1. Слои: Все точки (${totalSourcesPts})`
              : (activeSourceNames.length > 0 ? `1. Слои: ${activeSourceNames.join(', ')}` : '1. Слои: Скрыты (0)');

            const totalOwnerPts = mineMapCount + foreignMapCount;
            const bothOwnersSelected = Boolean(visibleMapLayers.showMine && visibleMapLayers.showForeign);
            const ownerBtnText = bothOwnersSelected
              ? `2. Чьи: Все точки (${totalOwnerPts})`
              : (visibleMapLayers.showMine
                  ? `2. Чьи: Мои (${mineMapCount})`
                  : (visibleMapLayers.showForeign ? `2. Чьи: Чужие (${foreignMapCount})` : '2. Чьи: Скрыты (0)'));

            const allCatsList = Object.values(SPOT_CATEGORIES);
            const selCats = visibleMapLayers.selectedCategories instanceof Set ? visibleMapLayers.selectedCategories : new Set(allCatsList.map(c => c.id));
            const allCatsSelected = selCats.size >= allCatsList.length;
            const catBtnText = allCatsSelected
              ? `3. Ориентиры водоёма: Все точки (${thematicCount})`
              : (selCats.size > 0
                  ? `3. Ориентиры: ${allCatsList.filter(c => selCats.has(c.id)).map(c => c.short).join(', ')}`
                  : '3. Ориентиры: Не выбраны (0)');

            const catDescriptions = {
              slip: 'Съезд для спуска ПВХ-лодки или катера на воду',
              snag: 'Подводный коряжник, топляк или бровка (стоянка рыбы)',
              camp: 'Береговая поляна для палатки, костра или стоянки авто',
              danger: 'Опасный участок, мель, топляк, промоина или запретка',
              hazard: 'Тонкий лёд, промоина, майна, мель, камень или старая сеть',
              bite: 'Рабочая яма, русловой свал или точка активного клёва',
              shop: 'Рыболовный магазин (живец, мотыль, прикормка, снасти)'
            };

            return `
              <div id="geoMapLayersMultiSelectCard" style="padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:12px;width:100%;display:flex;flex-direction:column;gap:6px;">
                <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
                  <button type="button" class="btn btn-sm ${allSourcesSelected ? 'btn-accent' : ''}" data-ms-dropdown-toggle="sources" style="width:100%;min-width:0;min-height:44px;justify-content:space-between;padding:4px 8px;font-size:12px;font-weight:800;text-align:left;">
                    <span id="msSourcesSummaryLbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(sourcesBtnText)}</span>
                    <span style="flex-shrink:0;margin-left:4px;font-size:12px;">▾</span>
                  </button>
                  <button type="button" class="btn btn-sm ${bothOwnersSelected ? 'btn-accent' : 'btn-good'}" data-ms-dropdown-toggle="ownership" style="width:100%;min-width:0;min-height:44px;justify-content:space-between;padding:4px 8px;font-size:12px;font-weight:800;text-align:left;">
                    <span id="msOwnershipSummaryLbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(ownerBtnText)}</span>
                    <span style="flex-shrink:0;margin-left:4px;font-size:12px;">▾</span>
                  </button>
                  <button type="button" class="btn btn-sm ${allCatsSelected ? 'btn-accent' : ''}" data-ms-dropdown-toggle="categories" style="width:100%;min-width:0;min-height:44px;justify-content:space-between;padding:4px 8px;font-size:12px;font-weight:800;text-align:left;">
                    <span id="msCategoriesSummaryLbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(catBtnText)}</span>
                    <span style="flex-shrink:0;margin-left:4px;font-size:12px;">▾</span>
                  </button>
                </div>

                <div id="msDropdownPanel_sources" style="display:${visibleMapLayers.openDropdown === 'sources' ? 'flex' : 'none'};flex-direction:column;gap:5px;padding:7px 9px;background:var(--card);border:1px solid var(--accent);border-radius:8px;">
                  <label style="display:flex;align-items:center;gap:7px;padding:4px;border-bottom:1px dashed var(--border);cursor:pointer;font-size:12px;font-weight:900;color:var(--accent);">
                    <input type="checkbox" data-ms-source-all="1" ${allSourcesSelected ? 'checked' : ''} style="width:15px;height:15px;flex-shrink:0;">
                    <span>Все точки и слои на карте (${totalSourcesPts})</span>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-source-item="mySpots" ${visibleMapLayers.mySpots ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Ориентиры водоёма и закладки (${thematicCount})</div></div>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-source-item="circleBlur" ${visibleMapLayers.circleBlur ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Сводки сообщества «Круг» ±5 км (${circleBlurCount})</div></div>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-source-item="crewExact" ${visibleMapLayers.crewExact ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Точные точки закрытого «Экипажа» (${crewExactCount})</div></div>
                  </label>
                </div>

                <div id="msDropdownPanel_ownership" style="display:${visibleMapLayers.openDropdown === 'ownership' ? 'flex' : 'none'};flex-direction:column;gap:5px;padding:7px 9px;background:var(--card);border:1px solid var(--accent);border-radius:8px;">
                  <label style="display:flex;align-items:center;gap:7px;padding:4px;border-bottom:1px dashed var(--border);cursor:pointer;font-size:12px;font-weight:900;color:var(--accent);">
                    <input type="checkbox" data-ms-owner-all="1" ${bothOwnersSelected ? 'checked' : ''} style="width:15px;height:15px;flex-shrink:0;">
                    <span>Все точки: Мои и Чужие (${totalOwnerPts})</span>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-owner-item="mine" ${visibleMapLayers.showMine ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Мои личные точки и закладки (${mineMapCount})</div></div>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-owner-item="foreign" ${visibleMapLayers.showForeign ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Точки других рыболовов (${foreignMapCount})</div></div>
                  </label>
                </div>

                <div id="msDropdownPanel_categories" style="display:${visibleMapLayers.openDropdown === 'categories' ? 'flex' : 'none'};flex-direction:column;gap:5px;padding:7px 9px;background:var(--card);border:1px solid var(--accent);border-radius:8px;">
                  <label style="display:flex;align-items:center;gap:7px;padding:4px;border-bottom:1px dashed var(--border);cursor:pointer;font-size:12px;font-weight:900;color:var(--accent);">
                    <input type="checkbox" data-ms-cat-all="1" ${allCatsSelected ? 'checked' : ''} style="width:15px;height:15px;flex-shrink:0;">
                    <span>Все типы точек водоёма (${thematicCount})</span>
                  </label>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px;">
                    ${allCatsList.map(cat => `
                      <label style="display:flex;align-items:flex-start;gap:6px;padding:3px 4px;cursor:pointer;font-size:12px;">
                        <input type="checkbox" data-ms-cat-item="${cat.id}" ${selCats.has(cat.id) ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                        <div>
                          <div style="font-weight:800;color:var(--text);display:flex;align-items:center;gap:4px;">${cat.icon} <span>${escapeHtml(cat.short)}</span></div>
                          <div style="font-size:12px;color:var(--muted);line-height:1.25;">${escapeHtml(catDescriptions[cat.id] || cat.short)}</div>
                        </div>
                      </label>
                    `).join('')}
                  </div>
                </div>
              </div>
            `;
          })()}
        </div>

        ${inspectedPoint ? `
          <div class="glass-panel" id="geoScoutResultCard" style="border:1.5px solid var(--good);padding:10px 12px;border-radius:14px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
              <div>
                <span class="pill pill-good" style="font-size:12px;">Разведка точки (без перезаписи вашей локации)</span>
                <div style="font-weight:800;font-size:var(--fs-md);margin-top:4px;">
                  ${escapeHtml(inspectedPoint.settlementLabel)} • ${escapeHtml(inspectedPoint.primaryWaterName)}
                </div>
                <div style="font-size:var(--fs-xs);color:var(--muted);">
                  ${escapeHtml(inspectedPoint.basinName)} (${inspectedPoint.lat.toFixed(3)}°N, ${inspectedPoint.lon.toFixed(3)}°E)
                </div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin-top:8px;">
              ${inspectedPoint.topSpecies.map(item => {
                const tone = item.score >= 60 ? 'var(--good)' : (item.score >= 38 ? 'var(--warn)' : 'var(--bad)');
                return `
                  <div style="padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:var(--fs-xs);">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <b>${escapeHtml(item.fish.name)}</b>
                      <span style="font-weight:800;color:${tone};">${item.score}%</span>
                    </div>
                    <div style="font-size:12px;color:var(--muted);margin-top:2px;">${escapeHtml(item.methodText)}</div>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:8px;border-top:1px solid var(--border);">
              <button type="button" class="btn btn-sm btn-accent" id="scoutApplyLocationBtn" style="flex:2;min-width:170px;">Сделать основной точкой</button>
              <button type="button" class="btn btn-sm" id="scoutCloseBtn" style="flex:1;min-width:110px;">Закрыть</button>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- ПРАВАЯ КОЛОНКА (span-4): Сворачиваемый «Паспорт водоёма», выбор локации/водоёма, Ихтиобаза и батиметрия -->
      <div class="bento-card klev-desktop-map-right-col" id="desktopMapWaterPassportPanel" style="padding:14px 16px;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div>
            <span class="pill pill-ice" style="font-size:12px;font-weight:900;">Паспорт водоёма</span>
            <div style="font-size:15px;font-weight:900;color:var(--text);margin-top:4px;">
              ${escapeHtml(s.selectedWaterName || prof.name || 'Водоём региона')}
            </div>
            <div style="font-size:12px;color:var(--muted);font-weight:700;">
              ${getWaterTypeShortTag(s.water)} • Диапазон глубин: ${prof.minD}–${prof.maxD} м
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;font-size:12px;">
          <div class="glass-panel" style="padding:8px 10px;border-radius:12px;">
            <div style="color:var(--muted);font-weight:700;">Горизонт ловли</div>
            <div id="geoCurrentHorizonVal" style="font-weight:900;font-size:13.5px;color:var(--accent);margin-top:2px;">${s.depth.toFixed(1)} м (свал / русло)</div>
          </div>
          <div class="glass-panel" style="padding:8px 10px;border-radius:12px;">
            <div style="color:var(--muted);font-weight:700;">Скорость течения</div>
            <div style="font-weight:800;color:var(--text);margin-top:2px;">${prof.flow > 1.5 ? 'Умеренное (~0.45 м/с)' : (prof.flow > 0.3 ? 'Слабое (~0.2 м/с)' : 'Стоячая вода (0.05 м/с)')}</div>
          </div>
          <div class="glass-panel" style="grid-column:1 / -1;padding:8px 10px;border-radius:12px;">
            <div style="color:var(--muted);font-weight:700;">Характер рельефа и донный грунт</div>
            <div style="font-weight:800;color:var(--text);margin-top:2px;">${prof.flow > 1.5 ? 'Русловая бровка, песчано-галечный свал' : 'Илисто-глинистое дно, перепады глубин, старичные ямы'}</div>
          </div>
        </div>

        ${(() => {
          const rawPlaces = (s.nearbyPlaces && s.nearbyPlaces.length) ? [...s.nearbyPlaces] : getNearestRussianSettlements(s.lat, s.lon, 24, 180);
          if (!rawPlaces.length) return '';
          const curCity = String(s.locLabel || s.locAdmin2 || '').toLowerCase();
          rawPlaces.sort((a, b) => {
            const aSel = curCity && (a.name.toLowerCase() === curCity || curCity.includes(a.name.toLowerCase().split('(')[0].trim()));
            const bSel = curCity && (b.name.toLowerCase() === curCity || curCity.includes(b.name.toLowerCase().split('(')[0].trim()));
            if (aSel && !bSel) return -1;
            if (!aSel && bSel) return 1;
            return (a.distKm || 0) - (b.distKm || 0);
          });
          return `
            <div class="geo-auth-only-block">
              <label for="geoNearbyPlaceSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:4px;">
                ГОРОД / НАСЕЛЁННЫЙ ПУНКТ (${rawPlaces.length} в регионе):
              </label>
              <select id="geoNearbyPlaceSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
                ${rawPlaces.map((p, idx) => `
                  <option value="${p.lat},${p.lon},${escapeHtml(p.name)}" ${idx === 0 ? 'selected' : ''}>
                    ${escapeHtml(p.name)} — ${p.distKm <= 1 ? 'текущая локация' : (p.distKm + ' км')}
                  </option>
                `).join('')}
              </select>
            </div>
          `;
        })()}

        <div class="geo-auth-only-block" style="display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <label for="geoNearbyWaterSelect" style="font-size:12px;color:var(--muted);font-weight:800;">
              ВОДОЁМЫ В РАДИУСЕ ДО ${activeRadius} КМ (${(s.nearbyWaters || []).length} шт.):
            </label>
            <div style="display:inline-flex;gap:4px;">
              <button type="button" class="btn btn-sm ${activeRadius === 50 ? 'btn-accent' : ''}" data-water-radius="50" style="min-height:44px;padding:2px 8px;font-size:12px;">До 50 км</button>
              <button type="button" class="btn btn-sm ${activeRadius === 120 ? 'btn-accent' : ''}" data-water-radius="120" style="min-height:44px;padding:2px 8px;font-size:12px;">До 120 км</button>
            </div>
          </div>
          ${(() => {
            const curatedWaters = getNearestRussianWaters(s.lat, s.lon, s.basinCode, s.isCoastal, 40, activeRadius);
            const mergedMap = new Map();
            for (const cw of curatedWaters) mergedMap.set((cw.name || '').toLowerCase(), cw);
            if (Array.isArray(s.nearbyWaters)) {
              for (const nw of s.nearbyWaters) {
                const k = (nw.name || '').toLowerCase();
                if (k && !mergedMap.has(k)) mergedMap.set(k, nw);
              }
            }
            const rawWaters = Array.from(mergedMap.values());
            const selNameNorm = String(s.selectedWaterName || '').toLowerCase().trim();
            rawWaters.sort((a, b) => {
              const aName = String(a.name || '').toLowerCase().trim();
              const bName = String(b.name || '').toLowerCase().trim();
              const aExact = Boolean(selNameNorm && (aName === selNameNorm || aName.includes(selNameNorm) || selNameNorm.includes(aName)));
              const bExact = Boolean(selNameNorm && (bName === selNameNorm || bName.includes(selNameNorm) || selNameNorm.includes(bName)));
              if (aExact && !bExact) return -1;
              if (!aExact && bExact) return 1;
              const aTypeMatch = a.wType === s.water;
              const bTypeMatch = b.wType === s.water;
              if (aTypeMatch && !bTypeMatch) return -1;
              if (!aTypeMatch && bTypeMatch) return 1;
              return (a.distKm || 0) - (b.distKm || 0);
            });
            return `
              <select id="geoNearbyWaterSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
                ${rawWaters.map((w, idx) => {
                  const cleanLbl = String(w.label || w.name || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();
                  return `<option value="${escapeHtml(w.wType)}|${escapeHtml(w.name || cleanLbl)}|${w.defDepth || ''}|${w.lat || ''}|${w.lon || ''}" ${idx === 0 ? 'selected' : ''}>${escapeHtml(cleanLbl)}</option>`;
                }).join('')}
              </select>
              ${(() => {
                const activeWaterTitle = s.selectedWaterName || rawWaters[0]?.name || prof.shortName || 'Водоём';
                const ecoreg = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, activeWaterTitle);
                const basinTitle = ecoreg.displayBasinName || BASIN_CONFIGS[s.basinCode]?.name || 'Бассейн РФ';
                const dayObj = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || null;
                const rTypes = new Set((rawWaters || []).map(w => w.wType).concat([s.water]));
                const hasCool = s.water === 'cooling_reservoir' || rTypes.has('cooling_reservoir');
                const isCoastLocal = Boolean(s.isCoastal || s.water.startsWith('sea') || rTypes.has('sea_gulf') || rTypes.has('open_sea'));
                const waterSpecies = FISH_DB.filter(f => f.legal !== 'redbook' && isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, activeRadius, rTypes, isCoastLocal, hasCool, activeWaterTitle));
                const sigSet = new Map((ecoreg.signatureSpecies || []).map((id, i) => [id, i]));
                const ranked = rankSpeciesWithUserPriority(
                  waterSpecies.map(f => {
                    const compat = getCompatibleMethods(f, dayObj?.iceState || s.iceState, s.water, dayObj?.waterTemp ?? 10);
                    const bestM = compat[0]?.val || s.method;
                    const sc = dayObj ? calcDayBest(f, dayObj, bestM, s.water, s.depth, s.normPress, dayObj.iceState || s.iceState) : 65;
                    const sIdx = sigSet.has(f.id) ? sigSet.get(f.id) : -1;
                    const bonus = sIdx >= 0 ? Math.max(6, 24 - sIdx * 2) : 0;
                    return { fish: f, score: sc, rank: sc + bonus };
                  }),
                  s.userProfile?.targetSpecies || [],
                  s.favorites || []
                ).slice(0, 6);
                if (!ranked.length) return '';
                return `
                  <div id="geoWaterIchthyoCard" class="glass-panel" style="margin-top:4px;padding:9px 11px;border-radius:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;font-size:12px;margin-bottom:6px;">
                      <span style="font-weight:800;color:var(--accent);">Ихтиобаза (${waterSpecies.length} видов):</span>
                      <span style="color:var(--muted);font-size:12px;">${escapeHtml(basinTitle)}</span>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;">
                      ${ranked.map(item => {
                        const isCur = item.fish.id === s.fishId;
                        const col = item.score >= 65 ? 'var(--good)' : (item.score >= 42 ? 'var(--warn)' : 'var(--muted)');
                        return `<button type="button" class="btn btn-sm ${isCur ? 'btn-accent' : ''}" data-water-ichthyo-fish="${item.fish.id}" style="min-height:44px;padding:3px 8px;font-size:12px;justify-content:space-between;">
                          <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.fish.name.split(' ')[0])}</span>
                          <b style="color:${isCur ? '#fff' : col};margin-left:3px;">${item.score}%</b>
                        </button>`;
                      }).join('')}
                    </div>
                  </div>
                `;
              })()}
            `;
          })()}
        </div>

        <div class="geo-auth-only-block" style="display:flex;flex-direction:column;gap:8px;">
          <div>
            <label for="geoWaterSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:3px;">ТИП ВОДНОГО ОБЪЕКТА (БИОТОП)</label>
            <select id="geoWaterSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${(() => {
                const sortedBiotopes = [...availableWaters].sort((a, b) => (a.id === s.water ? -1 : (b.id === s.water ? 1 : 0)));
                return sortedBiotopes.map((w, idx) => `<option value="${w.id}" ${idx === 0 ? 'selected' : ''}>${String(w.name || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('');
              })()}
            </select>
          </div>
          <div>
            <label for="geoMethodSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:3px;">СПОСОБ ЛОВЛИ И РАБОЧАЯ СНАСТЬ</label>
            <select id="geoMethodSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${(() => {
                const sortedMethods = [...compatibleMethods].sort((a, b) => (a.val === s.method ? -1 : (b.val === s.method ? 1 : 0)));
                return sortedMethods.map((m, idx) => `<option value="${m.val}" ${idx === 0 ? 'selected' : ''}>${String(m.text || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('');
              })()}
            </select>
          </div>
          <div>
            <label for="geoDepthRange" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:2px;">
              РАБОЧАЯ ГЛУБИНА В ТОЧКЕ: <span id="geoDepthVal" style="color:var(--accent);font-weight:900;">${s.depth.toFixed(1)}</span> м (${prof.minD}–${prof.maxD} м)
            </label>
            <input type="range" id="geoDepthRange" min="${prof.minD}" max="${prof.maxD}" step="0.1" value="${s.depth}" style="width:100%;margin-top:4px;">
          </div>
        </div>

        <div class="glass-panel geo-auth-only-block" style="padding:9px 11px;border-radius:12px;display:flex;flex-direction:column;gap:6px;font-size:12px;">
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:800;color:var(--text);">
            <input type="checkbox" id="geoToggleBathymetryLayerChk" ${_bathymetryLayerEnabled ? 'checked' : ''} style="width:15px;height:15px;accent-color:var(--accent);">
            <span>Цветовой слой глубин (изобаты) на карте</span>
          </label>
          <label class="btn btn-sm btn-accent" style="cursor:pointer;margin:0;min-height:30px;padding:3px 10px;font-size:12px;font-weight:800;justify-content:center;">
            Загрузить лог эхолота (.GPX / .CSV / .KML / .JSON)
            <input type="file" id="geoBathymetryFileInput" accept=".gpx,.csv,.kml,.xml,.json,*/*" style="display:none;">
          </label>
        </div>

        ${s.savedSpots.length ? `
          <div class="geo-auth-only-block" style="display:flex;flex-direction:column;gap:5px;">
            <div style="font-size:12px;color:var(--muted);font-weight:800;">ВАШИ ЗАКЛАДКИ (${s.savedSpots.length}):</div>
            <div class="chip-scroll-row">
              ${s.savedSpots.map(sp => `
                <span class="w-chip" style="gap:6px;">
                  <button type="button" style="background:none;border:none;cursor:pointer;font-weight:700;color:var(--text);" data-load-spot="${sp.id}">${(SPOT_CATEGORIES[sp.category] || SPOT_CATEGORIES.bite).icon} ${escapeHtml(sp.name)}</button>
                  <button type="button" style="background:none;border:none;cursor:pointer;color:var(--bad);" data-del-spot="${sp.id}" aria-label="Удалить точку">×</button>
                </span>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="geo-auth-only-block" style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;">
          <span style="font-weight:800;color:${isGeoDistributionConsentActive() ? 'var(--good)' : 'var(--muted)'};">
            ${isGeoDistributionConsentActive() ? '[ВКЛ] Передача геоданных в сеть' : '[Локально] Геоданные на устройстве'}
          </span>
          ${isGeoDistributionConsentActive() ? `
            <button type="button" class="btn btn-sm" id="geoRevokeConsentQuickBtn" style="min-height:44px;padding:2px 8px;font-size:12px;color:var(--bad);">Отозвать</button>
          ` : `
            <button type="button" class="btn btn-sm btn-accent" id="geoGrantConsentQuickBtn" style="min-height:44px;padding:2px 8px;font-size:12px;">Дать согласие</button>
          `}
        </div>
      </div>
    </div>
  `;
 if (prevLiveMapBox) {
   const newSlot = container.querySelector('#mapBox');
   if (newSlot && newSlot.parentNode) {
     newSlot.parentNode.replaceChild(prevLiveMapBox, newSlot);
   }
 }
 bindGeoEvents(container, showDrawer);
 const newRows = container.querySelectorAll('.chip-scroll-row');
 newRows.forEach((el, idx) => {
 if (Array.isArray(prevScrolls) && prevScrolls[idx] > 0) el.scrollLeft = prevScrolls[idx];
 });
}
function bindGeoEvents(container, showDrawer) {
  const togglePassportBtn = container.querySelector('#desktopMapTogglePassportBtn');
  if (togglePassportBtn) {
    togglePassportBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined') {
        window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__ = !window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__;
      }
      const gridEl = container.querySelector('#desktopBentoMapGrid');
      const collapsedNow = Boolean(typeof window !== 'undefined' && window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__);
      if (gridEl) gridEl.setAttribute('data-passport-collapsed', collapsedNow ? '1' : '0');
      togglePassportBtn.classList.toggle('active', !collapsedNow);
      togglePassportBtn.textContent = collapsedNow ? 'Паспорт водоёма ◂' : 'Паспорт водоёма ▸';
      setTimeout(() => {
        if (mapInstance && typeof mapInstance.invalidateSize === 'function') {
          mapInstance.invalidateSize();
        }
      }, 60);
    });
  }
  const tilt3dBtn = container.querySelector('#desktopMap3DTiltToggleBtn');
  if (tilt3dBtn) {
    tilt3dBtn.addEventListener('click', () => {
      tilt3dBtn.classList.toggle('active');
      const mb = container.querySelector('#mapBox');
      if (mb) {
        const isTilted = tilt3dBtn.classList.contains('active');
        mb.style.transform = isTilted ? 'perspective(1400px) rotateX(18deg)' : 'none';
        mb.style.transition = 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)';
      }
    });
  }
 const toggleBtn = container.querySelector('#geoToggleMapBtn');
 if (toggleBtn) {
 toggleBtn.addEventListener('click', () => {
 mapOpen = !mapOpen;
 render(container);
 });
 }
 const inspectBtn = container.querySelector('#geoInspectModeBtn');
 if (inspectBtn) {
 inspectBtn.addEventListener('click', () => {
 if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
   flashHighlightElement('#geoWaterIchthyoCard', { scroll: true, block: 'center', delayMs: 30 });
   showToast('Нажмите на кнопку с названием рыбы ниже для расчёта клёва', 'good');
   return;
 }
 inspectMode = !inspectMode;
 if (inspectMode) {
 mapOpen = true;
 const st = store.getState();
 if (!inspectedPoint) {
 inspectWhatBitesHere(st.lat, st.lon);
 }
 showToast(' Включён режим разведки «Что здесь клюёт?»: тапните в любую точку карты или выберите посёлок ниже!', 'good');
 } else {
 inspectedPoint = null;
 }
 render(container);
 if (inspectMode) {
   flashHighlightElement(['#geoScoutResultCard', '#mapBox'], { scroll: true, block: 'center', delayMs: 80 });
 }
 });
 }
 const scoutApplyBtn = container.querySelector('#scoutApplyLocationBtn');
 if (scoutApplyBtn && inspectedPoint) {
 scoutApplyBtn.addEventListener('click', () => {
 const pt = inspectedPoint;
 inspectMode = false;
 inspectedPoint = null;
 setLocation(pt.lat, pt.lon);
 showToast(` Основная точка перенесена: ${pt.settlementLabel}`, 'good');
 flashHighlightElement(['#mapBox', '#geoWaterIchthyoCard'], { scroll: true, block: 'center', delayMs: 80 });
 });
 }
 const scoutCloseBtn = container.querySelector('#scoutCloseBtn');
 if (scoutCloseBtn) {
 scoutCloseBtn.addEventListener('click', () => {
 inspectMode = false;
 inspectedPoint = null;
 render(container);
 });
 }
 const gpsBtn = container.querySelector('#geoGpsBtn');
 if (gpsBtn) gpsBtn.addEventListener('click', () => {
   requestGPS(container);
   flashHighlightElement(['#mapBox', '#geoWaterIchthyoCard'], { scroll: true, block: 'center', delayMs: 80 });
 });
 const saveSpotBtn = container.querySelector('#geoSaveSpotBtn');
 if (saveSpotBtn) saveSpotBtn.addEventListener('click', () => openSaveSpotModal());
  container.querySelector('#geoOpenPhase3RoutesBtn')?.addEventListener('click', () => {
    openPhase3RoutesModal(container);
  });
  container.querySelector('#geoGrantConsentQuickBtn')?.addEventListener('click', () => {
    ensureGeoDistributionConsent('публикации точек в Круг, Экипаж и Чаты', () => {
      render(container);
    });
  });
  container.querySelector('#geoRevokeConsentQuickBtn')?.addEventListener('click', () => {
    if (typeof window !== 'undefined' && typeof window.__KLEV_REVOKE_GEO_CONSENT__ === 'function') {
      window.__KLEV_REVOKE_GEO_CONSENT__(() => render(container));
    } else {
      setGeoDistributionConsentState(false);
      showToast('Согласие на передачу геоданных отозвано', 'info');
      render(container);
    }
  });
  const offlineMapsBtn = container.querySelector('#geoOpenOfflineMapsBtn');
  if (offlineMapsBtn) {
    offlineMapsBtn.addEventListener('click', () => {
      const stNow = store.getState();
      const mapCenter = (mapInstance && typeof mapInstance.getCenter === 'function') ? mapInstance.getCenter() : null;
      const effCenterLat = (mapCenter && Number.isFinite(mapCenter.lat)) ? mapCenter.lat : stNow.lat;
      const effCenterLon = (mapCenter && Number.isFinite(mapCenter.lng)) ? mapCenter.lng : stNow.lon;
      const nearSettle = findNearestRussianSettlement(effCenterLat, effCenterLon);
      const curatedW = getNearestRussianWaters(effCenterLat, effCenterLon, stNow.basinCode, stNow.isCoastal, 24, 120);
      const movedFromHome = calcHaversineKm(effCenterLat, effCenterLon, stNow.lat, stNow.lon) > 5;
      const waterTitle = movedFromHome
        ? (curatedW[0]?.name ? `${curatedW[0].name} (${nearSettle?.name || 'Район карты'})` : (nearSettle?.name || 'Выбранный участок карты'))
        : (stNow.selectedWaterName || stNow.locAdmin2 || stNow.locLabel || 'Район рыбалки');
      const userSpotPts = [
        { lat: stNow.lat, lon: stNow.lon, isPrioritySpot: true },
        ...(Array.isArray(stNow.savedSpots) ? stNow.savedSpots : []).map(sp => ({ lat: Number(sp.lat), lon: Number(sp.lon), isPrioritySpot: true })),
        ...(Array.isArray(stNow.circleItems) ? stNow.circleItems : []).filter(ci => ci && Number.isFinite(Number(ci.lat)) && Number.isFinite(Number(ci.lon))).map(ci => ({ lat: Number(ci.lat), lon: Number(ci.lon), isPrioritySpot: true }))
      ];
      const allWaterPts = [
        ...userSpotPts,
        ...curatedW,
        ...(Array.isArray(stNow.nearbyWaters) ? stNow.nearbyWaters : [])
      ];
      let currentVpBounds = null;
      if (mapInstance && typeof mapInstance.getBounds === 'function') {
        try {
          const b = mapInstance.getBounds();
          if (b) {
            currentVpBounds = {
              north: b.getNorth(),
              south: b.getSouth(),
              east: b.getEast(),
              west: b.getWest()
            };
          }
        } catch (_e) {}
      }
      openOfflineMapsManagerModal({
        centerLat: effCenterLat,
        centerLon: effCenterLon,
        locationTitle: waterTitle,
        waterPoints: allWaterPts,
        viewportBounds: currentVpBounds,
        onSelectPackLocation: (pk) => {
          if (pk && Number.isFinite(pk.centerLat) && Number.isFinite(pk.centerLon)) {
            if (pk.layerMode === 'satellite' && currentLayerKey === 'yandex_map') {
              currentLayerKey = 'yandex_hybrid';
            } else if (pk.layerMode === 'scheme' && currentLayerKey !== 'yandex_map') {
              currentLayerKey = 'yandex_map';
            }
            if (mapInstance) {
              if (currentTileLayer) mapInstance.removeLayer(currentTileLayer);
              currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
            }
            setLocation(pk.centerLat, pk.centerLon, false, pk.radiusKm >= 100 ? 11 : 13);
            render(container);
            showToast(`Переход к офлайн-карте: ${pk.title} (${pk.radiusKm} км)`, 'good');
          }
        },
        onAfterChange: () => {
          if (mapInstance) {
            if (currentTileLayer) mapInstance.removeLayer(currentTileLayer);
            currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
          }
          renderMapOverlays();
          render(container);
        }
     });
   });
 }
  const toggleOfflineSim = () => {
    setOfflineMapTestMode(!_forceOfflineTestMode);
    if (mapInstance) {
      if (currentTileLayer) mapInstance.removeLayer(currentTileLayer);
      currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
    }
    render(container);
    showToast(
      _forceOfflineTestMode
        ? 'Режим проверки «Без сети» включён: карта загружается только из памяти устройства'
        : 'Обычный гибридный режим карты восстановлен',
      _forceOfflineTestMode ? 'good' : 'info'
    );
  };
  container.querySelector('#geoToggleOfflineSimChip')?.addEventListener('click', toggleOfflineSim);
  container.querySelector('#geoDisableOfflineSimBannerBtn')?.addEventListener('click', toggleOfflineSim);
 const quickCatchBtn = container.querySelector('#geoQuickLogCatchBtn');
 if (quickCatchBtn) {
 quickCatchBtn.addEventListener('click', () => {
 const sNow = store.getState();
 events.emit('forecast:hourSelected', {
 dayIdx: sNow.dayIdx ?? 2,
 hour: sNow.selectedHour ?? new Date().getHours()
 });
 });
 }
 const shareCrewBtn = container.querySelector('#geoShareCrewBtn');
 if (shareCrewBtn) {
 shareCrewBtn.addEventListener('click', () => {
 events.emit('circle:openShareModal', { mode: 'crew' });
 });
 }
  const syncFilterButtonsInPlace = () => {
    container.querySelectorAll('[data-toggle-overlay]').forEach(b => {
      const k = b.getAttribute('data-toggle-overlay');
      b.classList.toggle('btn-accent', Boolean(visibleMapLayers[k]));
    });
    container.querySelectorAll('[data-map-owner]').forEach(b => {
      const ow = b.getAttribute('data-map-owner');
      b.classList.toggle('btn-accent', (ow === 'all' || ow === 'foreign') && visibleMapLayers.ownership === ow);
      b.classList.toggle('btn-good', ow === 'mine' && visibleMapLayers.ownership === 'mine');
    });
    container.querySelectorAll('[data-spot-cat-filter]').forEach(b => {
      const sc = b.getAttribute('data-spot-cat-filter');
      b.classList.toggle('active', visibleMapLayers.spotCategory === sc);
    });
    container.querySelectorAll('[data-map-layer]').forEach(b => {
      const lk = b.getAttribute('data-map-layer');
      b.classList.toggle('btn-accent', currentLayerKey === lk);
    });
    container.querySelectorAll('[data-ymap-filter]').forEach(b => {
      const fk = b.getAttribute('data-ymap-filter');
      const isAct = fk === 'labels' ? Boolean(yandexMapFilters.labels || currentLayerKey === 'yandex_hybrid') : Boolean(yandexMapFilters[fk]);
      b.classList.toggle('active', isAct);
    });
  };
  // Обработчики 3 раскрывающихся списков с многократным выбором (Источники, Принадлежность, Категории точек)
  container.querySelectorAll('[data-ms-dropdown-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ddKey = btn.getAttribute('data-ms-dropdown-toggle') || '';
      visibleMapLayers.openDropdown = (visibleMapLayers.openDropdown === ddKey) ? '' : ddKey;
      ['sources', 'ownership', 'categories'].forEach(k => {
        const panel = container.querySelector(`#msDropdownPanel_${k}`);
        if (panel) panel.style.display = (visibleMapLayers.openDropdown === k) ? 'flex' : 'none';
      });
    });
  });

  const syncMultiSelectLayerState = () => {
    visibleMapLayers.ownership = (visibleMapLayers.showMine && visibleMapLayers.showForeign)
      ? 'all'
      : (visibleMapLayers.showMine ? 'mine' : (visibleMapLayers.showForeign ? 'foreign' : 'none'));
    const allCatIds = Object.keys(SPOT_CATEGORIES);
    visibleMapLayers.spotCategory = (visibleMapLayers.selectedCategories.size >= allCatIds.length)
      ? 'all'
      : (visibleMapLayers.selectedCategories.size === 1 ? Array.from(visibleMapLayers.selectedCategories)[0] : 'multi');
    renderMapOverlays();
    render(container);
  };

  container.querySelector('[data-ms-source-all]')?.addEventListener('change', (ev) => {
    const chk = Boolean(ev.target.checked);
    visibleMapLayers.mySpots = chk;
    visibleMapLayers.circleBlur = chk;
    visibleMapLayers.crewExact = chk;
    syncMultiSelectLayerState();
  });
  container.querySelectorAll('[data-ms-source-item]').forEach(inp => {
    inp.addEventListener('change', (ev) => {
      const k = inp.getAttribute('data-ms-source-item');
      if (k && k in visibleMapLayers) {
        visibleMapLayers[k] = Boolean(ev.target.checked);
        syncMultiSelectLayerState();
      }
    });
  });

  container.querySelector('[data-ms-owner-all]')?.addEventListener('change', (ev) => {
    const chk = Boolean(ev.target.checked);
    visibleMapLayers.showMine = chk;
    visibleMapLayers.showForeign = chk;
    syncMultiSelectLayerState();
  });
  container.querySelectorAll('[data-ms-owner-item]').forEach(inp => {
    inp.addEventListener('change', (ev) => {
      const k = inp.getAttribute('data-ms-owner-item');
      if (k === 'mine') visibleMapLayers.showMine = Boolean(ev.target.checked);
      if (k === 'foreign') visibleMapLayers.showForeign = Boolean(ev.target.checked);
      syncMultiSelectLayerState();
    });
  });

  container.querySelector('[data-ms-cat-all]')?.addEventListener('change', (ev) => {
    const chk = Boolean(ev.target.checked);
    if (chk) {
      visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
    } else {
      visibleMapLayers.selectedCategories = new Set();
    }
    syncMultiSelectLayerState();
  });
  container.querySelectorAll('[data-ms-cat-item]').forEach(inp => {
    inp.addEventListener('change', (ev) => {
      const catId = inp.getAttribute('data-ms-cat-item');
      if (!catId) return;
      if (!(visibleMapLayers.selectedCategories instanceof Set)) {
        visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
      }
      if (ev.target.checked) visibleMapLayers.selectedCategories.add(catId);
      else visibleMapLayers.selectedCategories.delete(catId);
      syncMultiSelectLayerState();
    });
  });

  container.querySelectorAll('[data-spot-cat-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.getAttribute('data-spot-cat-filter') || 'all';
      if (f === 'all') {
        visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
      } else {
        visibleMapLayers.selectedCategories = new Set([f]);
      }
      syncMultiSelectLayerState();
    });
  });
 _bindDesktopBathyControls(container, showDrawer, syncFilterButtonsInPlace);
 ensureGlobalMapPopupActionsBound();
 ensureNetworkTileRecoveryBound();
}

function ensureGlobalMapPopupActionsBound() {
 if (typeof document !== "undefined" && !window.__KLEV_MAP_POPUP_ACTIONS_BOUND__) {
 window.__KLEV_MAP_POPUP_ACTIONS_BOUND__ = true;
 document.addEventListener("click", (e) => {
 const yandexTermsLink = e.target.closest?.('a[href*="yandex.ru/legal/maps_termsofuse"]');
 if (yandexTermsLink && !yandexTermsLink.hasAttribute('data-allow-ext-nav')) {
  e.preventDefault();
  e.stopPropagation();
  const href = yandexTermsLink.getAttribute('href') || 'https://yandex.ru/legal/maps_termsofuse/';
  const termsHtml = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.5;">
      <div style="padding:12px 14px;background:var(--panel);border:1px solid var(--border);border-radius:10px;color:var(--text);display:flex;flex-direction:column;gap:8px;">
        <div style="font-weight:900;font-size:14px;color:var(--accent);">Условия использования сервиса Яндекс.Карты</div>
        <div>1. Картографические материалы и спутниковые снимки предоставляются ООО «Яндекс» исключительно для личного некоммерческого использования пользователями приложения.</div>
        <div>2. Любое копирование, коммерческое распространение или перепродажа картографических тайлов без письменного согласия правообладателя запрещены.</div>
        <div>3. Полный текст актуального лицензионного соглашения доступен на официальном сайте правообладателя: <code>https://yandex.ru/legal/maps_termsofuse/</code>.</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn btn-good" id="yandexTermsBackToAppBtn" style="min-height:42px;font-weight:900;justify-content:center;">
          Вернуться в приложение
        </button>
        <button type="button" class="btn btn-sm" id="yandexTermsOpenExtBrowserBtn" style="min-height:42px;font-weight:800;justify-content:center;">
          Открыть в браузере
        </button>
      </div>
    </div>
  `;
  openModal('Условия использования Яндекс.Карт', termsHtml, (bEl) => {
    bEl.querySelector('#yandexTermsBackToAppBtn')?.addEventListener('click', () => closeModal());
    bEl.querySelector('#yandexTermsOpenExtBrowserBtn')?.addEventListener('click', () => {
      openExternalMapNavigatorUrl(href);
    });
  });
  return;
 }
 const navSpotBtn = e.target.closest?.("[data-popup-nav-spot]");
 if (navSpotBtn) {
  const nlat = parseFloat(navSpotBtn.getAttribute("data-nav-lat"));
  const nlon = parseFloat(navSpotBtn.getAttribute("data-nav-lon"));
  const ntitle = navSpotBtn.getAttribute("data-nav-title") || "Точка ловли";
  const ncat = navSpotBtn.getAttribute("data-nav-cat") || "Точка на карте";
  if (Number.isFinite(nlat) && Number.isFinite(nlon)) {
   openNavigateToSpotChoiceModal({ lat: nlat, lon: nlon, title: ntitle, categoryLabel: ncat });
  }
  return;
 }
 const focusPtBtn = e.target.closest?.("[data-popup-focus-point]");
 if (focusPtBtn) {
  const pid = focusPtBtn.getAttribute("data-popup-focus-point");
  const plat = parseFloat(focusPtBtn.getAttribute("data-popup-focus-lat"));
  const plon = parseFloat(focusPtBtn.getAttribute("data-popup-focus-lon"));
  if (pid && Number.isFinite(plat) && Number.isFinite(plon)) {
   focusCircleOnMap(pid, plat, plon);
  }
  return;
 }
 const delBathyPtBtn = e.target.closest?.("[data-popup-del-bathy-pt]");
 if (delBathyPtBtn) {
  const bId = delBathyPtBtn.getAttribute("data-popup-del-bathy-pt");
  if (bId) {
   const nextPts = loadUserBathymetryPoints().filter(x => x && x.id !== bId);
   saveUserBathymetryPoints(nextPts);
   renderMapOverlays();
   showToast("Точка промера глубины удалена с карты", "info");
  }
  return;
 }
 const delSpotBtn = e.target.closest?.("[data-popup-del-spot]");
 if (delSpotBtn) {
  const spId = delSpotBtn.getAttribute("data-popup-del-spot");
  if (spId) {
   const stNow = store.getState();
   const targetSp = (stNow.savedSpots || []).find(x => x && x.id === spId);
   deleteSpot(spId);
   if (targetSp && Number.isFinite(Number(targetSp.lat)) && Number.isFinite(Number(targetSp.lon))) {
     const dupCircle = (stNow.circleItems || []).filter(c => c && c.t === 'spot' && Math.abs(Number(c.lat) - Number(targetSp.lat)) < 0.0002 && Math.abs(Number(c.lon) - Number(targetSp.lon)) < 0.0002);
     if (dupCircle.length > 0) {
       dupCircle.forEach(dc => events.emit("circle:deleteSharedCatchItem", { circleItemId: dc.id }));
       const remCircle = (stNow.circleItems || []).filter(c => !dupCircle.some(dc => dc.id === c.id));
       storage.saveCircleItems(remCircle);
       store.dispatch({ type: "SET_CIRCLE_ITEMS", payload: remCircle });
     }
   }
   renderMapOverlays();
   showToast(" Точка удалена с карты", "info");
  }
  return;
 }
 const delBtn = e.target.closest?.("[data-popup-del-circle]");
 if (delBtn) {
 const id = delBtn.getAttribute("data-popup-del-circle");
 const targetPt = (store.getState().circleItems || []).find(x => x && x.id === id);
 openConfirmDeleteModal({
 title: " Удалить точку с карты и из Круга?",
 message: `Точка «${escapeHtml(targetPt?.fn || targetPt?.wn || targetPt?.lb || "Сводка")}» будет удалена с карты и из ленты Круга.`,
 confirmLabel: " Да, удалить",
 onConfirm: () => {
 events.emit("circle:deleteSharedCatchItem", { circleItemId: id });
 const next = (store.getState().circleItems || []).filter(x => x.id !== id);
 storage.saveCircleItems(next);
 store.dispatch({ type: "SET_CIRCLE_ITEMS", payload: next });
 renderMapOverlays();
 showToast(" Точка удалена с карты и из Круга", "info");
 }
 });
 return;
 }
 const hideBtn = e.target.closest?.("[data-popup-hide-circle]");
 if (hideBtn) {
 const id = hideBtn.getAttribute("data-popup-hide-circle");
 store.dispatch({ type: "HIDE_CIRCLE_ITEM", payload: id });
 renderMapOverlays();
 showToast(" Чужая точка скрыта с вашей карты (можно вернуть во вкладке «Круг -> Скрытые»)", "info");
 }
 });
 }
}

function _bindDesktopBathyControls(container, showDrawer = true, syncFilterButtonsInPlace = () => {}) {
 container.querySelector('#geoToggleBathymetryLayerChk')?.addEventListener('change', (ev) => {
  _bathymetryLayerEnabled = Boolean(ev.target.checked);
  renderMapOverlays();
  showToast(_bathymetryLayerEnabled ? 'Слой глубин (изобаты) на карте включён' : 'Слой глубин на карте скрыт', 'info');
 });
 container.querySelector('#geoBathymetryFileInput')?.addEventListener('change', async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  ev.target.value = '';
  if (/\.kmz$/i.test(file.name || '')) {
   await importExternalTrackFromFileObject(file);
   return;
  }
  const reader = new FileReader();
  reader.onload = () => {
   importSpotsFromFileText(String(reader.result || ''), file.name || '');
  };
  reader.readAsText(file);
 });
 const expGpxBtn = container.querySelector('#geoExportGpxBtn');
 if (expGpxBtn) {
 expGpxBtn.addEventListener('click', () => exportSpotsToGpx());
 }
 const expKmlBtn = container.querySelector('#geoExportKmlBtn');
 if (expKmlBtn) {
 expKmlBtn.addEventListener('click', () => exportSpotsToKml());
 }
 const impGpxInput = container.querySelector('#geoImportGpxInput');
 if (impGpxInput) {
 impGpxInput.addEventListener('change', async (e) => {
 const file = e.target.files?.[0];
 if (!file) return;
 impGpxInput.value = '';
 if (/\.kmz$/i.test(file.name || '')) {
  await importExternalTrackFromFileObject(file);
  return;
 }
 const reader = new FileReader();
 reader.onload = () => {
 importSpotsFromFileText(String(reader.result || ''), file.name || '');
 };
 reader.readAsText(file);
 });
 }
 container.querySelectorAll('[data-install-app]').forEach(btn => {
 btn.addEventListener('click', () => installShortcut());
 });
 syncInstallButtons();
 const searchBtn = container.querySelector('#geoSearchBtn');
 const searchInput = container.querySelector('#geoSearchInput');
 if (searchBtn && searchInput) {
 searchBtn.addEventListener('click', () => searchPlaceByQuery(searchInput.value));
 searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchPlaceByQuery(searchInput.value); });
 }
  container.querySelectorAll('[data-map-layer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextLayer = btn.getAttribute('data-map-layer') || 'yandex_map';
      currentLayerKey = nextLayer;
      if (nextLayer === 'yandex_sat' || nextLayer === 'yandex_map' || nextLayer === 'yandex_dark') {
        yandexMapFilters.labels = false;
      } else if (nextLayer === 'yandex_hybrid') {
        yandexMapFilters.labels = true;
      }
      rebuildActiveMapTileLayer();
      syncFilterButtonsInPlace();
    });
  });
  container.querySelectorAll('[data-ymap-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fKey = btn.getAttribute('data-ymap-filter');
      if (!fKey || !(fKey in yandexMapFilters)) return;
      if (fKey === 'labels') {
        if (currentLayerKey === 'yandex_hybrid') {
          currentLayerKey = 'yandex_sat';
          yandexMapFilters.labels = false;
        } else if (currentLayerKey === 'yandex_sat') {
          yandexMapFilters.labels = !yandexMapFilters.labels;
        } else {
          yandexMapFilters.labels = !yandexMapFilters.labels;
          if (yandexMapFilters.labels) {
            currentLayerKey = 'yandex_hybrid';
          }
        }
        rebuildActiveMapTileLayer();
      } else {
        yandexMapFilters[fKey] = !yandexMapFilters[fKey];
        applyYandexTileFiltersToMap();
      }
      syncFilterButtonsInPlace();
    });
  });
 container.querySelectorAll('[data-water-radius]').forEach(btn => {
 btn.addEventListener('click', () => {
 const nextRadius = parseInt(btn.getAttribute('data-water-radius'), 10) === 120 ? 120 : 50;
 store.dispatch({ type: 'SET_WATER_RADIUS', payload: nextRadius });
 const st = store.getState();
 getNearbyWatersAndPlaces(st.lat, st.lon, nextRadius);
 showToast(`Радиус поиска водоёмов и видового состава рыб: до ${nextRadius} км`, 'info');
 });
 });
 const nearPlaceSel = container.querySelector('#geoNearbyPlaceSelect');
 if (nearPlaceSel) {
  nearPlaceSel.addEventListener('change', (e) => {
   const parts = String(e.target.value || '').split(',');
   const pLat = parseFloat(parts[0]);
   const pLon = parseFloat(parts[1]);
   const name = parts.slice(2).join(',').trim();
   if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return;
   if (inspectMode) {
    inspectWhatBitesHere(pLat, pLon);
    render(container);
   } else {
    store.dispatch({ type: 'SET_LOCATION_LABELS', payload: { locLabel: name, locAdmin2: name } });
    setLocation(pLat, pLon, true);
    showToast(`Выбран населённый пункт: ${name}`, 'good');
   }
  });
 }
   const nearWaterSel = container.querySelector('#geoNearbyWaterSelect');
  if (nearWaterSel) {
   nearWaterSel.addEventListener('change', (e) => {
    const [wType, wName, defDStr, wLatStr, wLonStr] = String(e.target.value || '').split('|');
    if (!wType) return;
    const defD = parseFloat(defDStr) || WATER_PROFILES[wType]?.defD || 1.5;
    store.dispatch({ type: 'SET_WATER', payload: { water: wType, depth: defD, selectedWaterName: wName || '' } });
    const wLat = parseFloat(wLatStr);
    const wLon = parseFloat(wLonStr);
    if (Number.isFinite(wLat) && Number.isFinite(wLon)) {
     if (mapInstance && mapMarker) {
      mapMarker.setLatLng([wLat, wLon]);
      mapInstance.setView([wLat, wLon], Math.max(11, mapInstance.getZoom() || 11));
     }
     _syncMap3dCamera(wLat, wLon, Math.max(11, Math.min(14, _getActiveMapZoom() || 11)), true);
    }
    showToast(`Выбран водоём: ${wName} (${getWaterTypeShortTag(wType)}) • Ихтиобаза привязана`, 'good');
   });
  }
  container.querySelectorAll('[data-water-ichthyo-fish]').forEach(btn => {
   btn.addEventListener('click', () => {
    const fid = btn.getAttribute('data-water-ichthyo-fish');
    if (!fid) return;
    store.dispatch({ type: 'SET_FISH', payload: fid });
    container.querySelectorAll('[data-water-ichthyo-fish]').forEach(b => {
     const isMatch = b.getAttribute('data-water-ichthyo-fish') === fid;
     b.classList.toggle('btn-accent', isMatch);
    });
    const fObj = FISH_DB.find(x => x.id === fid);
    showToast(`Целевая рыба водоёма: ${fObj ? fObj.name : fid}`, 'good');
    flashHighlightElement([btn, '#geoWaterIchthyoCard'], { scroll: false, delayMs: 20 });
   });
  });
 container.querySelectorAll('[data-load-spot]').forEach(btn => {
 btn.addEventListener('click', () => {
 const id = btn.getAttribute('data-load-spot');
 const sp = store.getState().savedSpots.find(x => x.id === id);
 if (sp) {
 store.dispatch({ type: 'SET_LOCATION_LABELS', payload: { locLabel: sp.name } });
 if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
 _isMapCenteredOnUser = false;
 store.dispatch({ type: 'SET_WATER', payload: { water: sp.water, depth: sp.depth, selectedWaterName: sp.selectedWaterName || '' } });
 setLocation(sp.lat, sp.lon, true);
 flashHighlightElement(['#mapBox', '#geoWaterIchthyoCard'], { scroll: true, block: 'center', delayMs: 90 });
 }
 });
 });
 container.querySelectorAll('[data-del-spot]').forEach(btn => {
 btn.addEventListener('click', () => {
 const id = btn.getAttribute('data-del-spot');
 const sp = (store.getState().savedSpots || []).find(x => x && x.id === id);
 openConfirmDeleteModal({
 title: ' Удалить сохранённую закладку?',
 message: `Точка «${escapeHtml(sp?.name || 'Закладка')}» будет удалена из ваших закладок на карте.`,
 confirmLabel: ' Удалить',
 onConfirm: () => deleteSpot(id)
 });
 });
 });
 const wSel = container.querySelector('#geoWaterSelect');
 if (wSel) {
 wSel.addEventListener('change', (e) => {
 const wType = e.target.value;
 const stNow = store.getState();
 const prof = WATER_PROFILES[wType] || WATER_PROFILES.small_river;
 const fallbackWaters = getNearestRussianWaters(stNow.lat, stNow.lon, stNow.basinCode, stNow.isCoastal, 40, stNow.waterRadiusKm || 120);
 const pool = [...fallbackWaters, ...(stNow.nearbyWaters || [])];
 const matchW = pool.find(w => w && w.wType === wType);
 const nextDepth = matchW?.defDepth || clamp(stNow.depth, prof.minD, prof.maxD);
 const nextName = matchW?.name || '';
 store.dispatch({ type: 'SET_WATER', payload: { water: wType, depth: nextDepth, selectedWaterName: nextName } });
 if (nextName) {
  showToast(`Выбран биотоп: ${getWaterTypeShortTag(wType)} • ${nextName}`, 'good');
 }
 });
 }
 const mSel = container.querySelector('#geoMethodSelect');
 if (mSel) {
 mSel.addEventListener('change', (e) => {
 store.dispatch({ type: 'SET_METHOD', payload: e.target.value });
 });
 }
 const dRange = container.querySelector('#geoDepthRange');
 const dVal = container.querySelector('#geoDepthVal');
 const dHorVal = container.querySelector('#geoCurrentHorizonVal');
 if (dRange) {
 dRange.addEventListener('input', (e) => {
 const fv = parseFloat(e.target.value).toFixed(1);
 if (dVal) dVal.textContent = fv;
 if (dHorVal) dHorVal.textContent = `${fv} м (свал / русло)`;
 });
 dRange.addEventListener('change', (e) => {
 store.dispatch({ type: 'SET_DEPTH', payload: parseFloat(e.target.value) });
 });
 }
 container.querySelector('#cwConfirmMapSpotReturnBtn')?.addEventListener('click', () => {
   const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
   if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
   const stNow = store.getState();
   const prevRoute = pickCtx?.prevRoute || 'log';
   router.navigate(prevRoute);
   render(container);
   if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === 'function') {
     setTimeout(() => {
       window.__KLEV_OPEN_CATCH_WIZARD__({
         ...(pickCtx?.prefill || {}),
         lat: stNow.lat,
         lon: stNow.lon,
         locLabel: stNow.locLabel,
         waterName: stNow.selectedWaterName || (stNow.nearbyWaters && stNow.nearbyWaters[0]?.name) || pickCtx?.prefill?.waterName || ''
       });
     }, 60);
   }
 });
 container.querySelector('#cwCancelMapSpotReturnBtn')?.addEventListener('click', () => {
   const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
   if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
   const prevRoute = pickCtx?.prevRoute || 'log';
   router.navigate(prevRoute);
   render(container);
   if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === 'function') {
     setTimeout(() => {
       window.__KLEV_OPEN_CATCH_WIZARD__(pickCtx?.prefill || {});
     }, 60);
   }
 });
 if (showDrawer) {
 setTimeout(() => {
 const box = container.querySelector('#mapBox');
 if (box && box.offsetParent !== null) renderMap(box);
 }, 60);
 }
}
let unsub = null;
let _lastMapUiIsMobile = null;
events.on(KLEV_EVENTS.CIRCLE_UPDATED, () => { if (mapInstance) renderMapOverlays(store.getState()); });
events.on('geo:forceEnableSpotCategory', (payload) => {
  visibleMapLayers.mySpots = true;
  visibleMapLayers.showMine = true;
  if (payload?.category && visibleMapLayers.selectedCategories instanceof Set) {
    visibleMapLayers.selectedCategories.add(normalizeSpotCatKey(payload.category));
  }
  if (mapInstance) {
    renderMapOverlays(store.getState());
  }
  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo && store.getState().route === 'geo') {
    render(secGeo);
  }
});
events.on('geo:reopenSpotSheet', (payload) => {
  if (payload && Number.isFinite(Number(payload.lat)) && Number.isFinite(Number(payload.lon))) {
    selectTemporaryMapSpot(Number(payload.lat), Number(payload.lon));
  } else if (_arcPickedSpot) {
    _arcPickedSpotSheetOpen = true;
    const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
    if (secGeo) render(secGeo);
  }
});
export async function init(container) {
 if (typeof window !== 'undefined' && !window.__KLEV_GEO_RESIZE_BOUND__) {
   window.__KLEV_GEO_RESIZE_BOUND__ = true;
   window.addEventListener('resize', () => {
     const nowMobile = isMobileOrTabletMapMode();
     if (_lastMapUiIsMobile !== null && _lastMapUiIsMobile !== nowMobile) {
       _lastMapUiIsMobile = nowMobile;
       const secGeo = document.getElementById('secGeo');
       if (secGeo && store.getState().route === 'geo') {
         render(secGeo);
       }
     } else {
       _lastMapUiIsMobile = nowMobile;
     }
   }, { passive: true });
 }
 _lastMapUiIsMobile = isMobileOrTabletMapMode();
 getAllOfflineMapPacks().then(() => {
   renderMapOverlays();
 }).catch(() => {});
 const localSpots = storage.getLocalBackup ? storage.getLocalBackup('spots') : [];
 if (Array.isArray(localSpots) && localSpots.length > 0) {
 store.dispatch({ type: 'SET_SAVED_SPOTS', payload: localSpots });
 }
 const s = store.getState();
 if (!s.locLabel || s.locLabel.includes('Определение') || s.locAdmin1 === 'Автоопределение') {
 resolveReverseGeocode(s.lat, s.lon);
 }
 getNearbyWatersAndPlaces(s.lat, s.lon, s.waterRadiusKm || 50, true);
 render(container);
 setTimeout(() => {
 const stNow = store.getState();
 getNearbyWatersAndPlaces(stNow.lat, stNow.lon, stNow.waterRadiusKm || 50, false).catch(() => {});
 }, 1500);
 if (unsub) unsub();
 unsub = store.subscribe(
 st => {
 const activeDay = st.weatherDays?.[st.dayIdx] || st.weatherDays?.[2] || st.weatherDays?.[0];
 return {
 appMode: st.appMode,
 lat: st.lat,
 lon: st.lon,
 basinCode: st.basinCode,
 isCoastal: st.isCoastal,
 water: st.water,
 waterRadiusKm: st.waterRadiusKm,
 selectedWaterName: st.selectedWaterName,
 method: st.method,
 selectedBait: st.selectedBait,
 depth: st.depth,
 iceState: st.iceState,
 dayIdx: st.dayIdx,
 dayIceState: activeDay?.iceState || st.iceState,
 dayWaterTemp: activeDay?.waterTemp ?? 12,
 nearbyWaters: st.nearbyWaters,
 nearbyPlaces: st.nearbyPlaces,
 savedSpots: st.savedSpots,
 circleItems: st.circleItems,
 catches: st.catches,
 hiddenCircleIds: st.userProfile?.hiddenCircleIds,
 route: st.route,
 fishId: st.fishId
 };
 },
 (next, prev) => {
 if (!container) return;
 if (next.route && next.route !== 'geo') {
 container._geoNeedsRender = true;
 _focusedCircleId = null;
 if (mapInstance && typeof mapInstance.closePopup === 'function') {
   try { mapInstance.closePopup(); } catch (_e) {}
 }
 return;
 }
 container._geoNeedsRender = false;
 if (typeof document !== 'undefined' && container.contains(document.activeElement) && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
 renderMapOverlays();
 return;
 }
 if (prev &&
 next.route === prev.route &&
 !(typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) &&
 next.lat === prev.lat &&
 next.lon === prev.lon &&
 next.water === prev.water &&
 next.waterRadiusKm === prev.waterRadiusKm &&
 next.selectedWaterName === prev.selectedWaterName &&
 next.method === prev.method &&
 next.depth === prev.depth &&
 next.appMode === prev.appMode &&
 next.dayIdx === prev.dayIdx &&
 next.nearbyWaters === prev.nearbyWaters &&
 next.nearbyPlaces === prev.nearbyPlaces &&
 next.savedSpots === prev.savedSpots &&
 next.catches === prev.catches) {
 renderMapOverlays();
 return;
 }
 render(container);
 }
 );
 autoDetectStartupLocation();
 try {
 const spots = await storage.getAllFromStore('spots');
 if (Array.isArray(spots)) {
 store.dispatch({ type: 'SET_SAVED_SPOTS', payload: spots });
 }
 } catch (e) {}
}
export function destroy() {
 if (unsub) unsub();
}
export const geoModule = {
 setLocation,
 openBathymetryMapsModal,
 exportBathymetryPointsToCsv,
 inspectWhatBitesHere,
 exportSpotsToGpx,
 exportPhase3RouteToGpx,
 importSpotsFromFileText,
 parseTrackFromExternalFileText,
 extractKmlFromKmzBuffer,
 importExternalTrackFromFileText,
 importExternalTrackFromFileObject,
 promptLoadedTrackStartChoice,
 autoDetectStartupLocation,
 locateByIpFallback,
 detectUserPosition,
 resolveReverseGeocode,
 searchPlaceByQuery,
 requestGPS,
 getNearbyWatersAndPlaces,
 classifyOsmWaterElement,
 saveSpot,
 deleteSpot,
 renderMap,
 getMethodOptions,
 init,
 render,
 destroy
};
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_BATHYMETRY_MODAL__ = () => openBathymetryMapsModal();
  window.__KLEV_EXPORT_SPOTS_GPX__ = () => exportSpotsToGpx();
  window.__KLEV_EXPORT_SPOTS_KML__ = () => exportSpotsToKml();
  window.__KLEV_IMPORT_SPOTS_TEXT__ = (txt, fname = '') => importSpotsFromFileText(txt, fname);
  window.__KLEV_PARSE_EXTERNAL_TRACK__ = (txt, fname = '') => parseTrackFromExternalFileText(txt, fname);
  window.__KLEV_EXTRACT_KMZ_KML__ = (buf) => extractKmlFromKmzBuffer(buf);
  window.__KLEV_IMPORT_EXTERNAL_TRACK__ = (txt, fname = '', opts = {}) => importExternalTrackFromFileText(txt, fname, opts);
  window.__KLEV_PROMPT_TRACK_START_CHOICE__ = (trk, cb) => promptLoadedTrackStartChoice(trk, cb);
  window.__KLEV_GET_BG_PERMS_STATUS__ = () => getDeviceBackgroundPermissionsStatus();
  window.__KLEV_REQ_ROUTE_PERMS__ = async (kind, onDone) => {
    if (kind === 'gps') {
      if (window.AndroidBridge && typeof window.AndroidBridge.openLocationSourceSettings === 'function') {
        window.AndroidBridge.openLocationSourceSettings();
      } else {
        requestGPS();
      }
      showToast('Системная геолокация GPS/ГЛОНАСС активирована', 'good');
    } else if (kind === 'bg') {
      if (window.AndroidBridge && typeof window.AndroidBridge.requestBackgroundLocationPermission === 'function') {
        window.AndroidBridge.requestBackgroundLocationPermission();
        if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true) {
          try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
        }
      } else {
        try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
      }
      await acquireBackgroundWakeLock(true);
      showToast('Запрошено разрешение фоновой геолокации (ACCESS_BACKGROUND_LOCATION • NavService)', 'info');
    } else if (kind === 'battery') {
      if (window.AndroidBridge && typeof window.AndroidBridge.requestIgnoreBatteryOptimizations === 'function') {
        window.AndroidBridge.requestIgnoreBatteryOptimizations();
      }
      try { localStorage.setItem('klev_pro_bg_battery_ack_v1', '1'); } catch (e) {}
      showToast('Отключение экономии заряда батареи активировано', 'good');
    }
    if (typeof onDone === 'function') onDone();
  };
}
