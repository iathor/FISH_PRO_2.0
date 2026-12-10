/**
 * @file geo.offline-corridor.js
 * @description Движок Stage 2 офлайн-коридоров (100-1000 км) для водной и 3D-навигации Клёв ПРО 2.0.
 * Обеспечивает генерацию компактных пакетов вдоль ломаной маршрута (тайлы карт, 3D DEM-рельеф,
 * секторы гидрографии с косами, отмелями и островами), хранение метаданных в IndexedDB
 * и безопасную очистку неиспользуемых секторов/тайлов на Android, iOS WebKit/PWA и в Node.js.
 */

import {
  computeBoundingTileRange,
  estimateOfflinePackSizeMb
} from './geo.offline-tiles.js?v=2.9.2-r286';

import {
  HYDRO_SECTOR_LAT_DEG,
  HYDRO_SECTOR_LON_DEG,
  sectorKeysForBbox,
  compactWaterElements,
  getCachedWaterElementsForBbox,
  saveWaterElementsForBbox,
  prefetchDemTilesForCoords,
  prefetchWaterOccurrenceTilesForCoords,
  deleteDemTilesByKeys,
  deleteHydroSectorsByKeys
} from './geo.dem-sampler.js?v=2.9.3-r301';

export const CORRIDOR_IDB_NAME = 'klev_offline_corridors_v1';
export const CORRIDOR_IDB_STORE = 'corridors';

const EARTH_RADIUS_KM = 6371.0088;
const DEFAULT_CORRIDOR_ZOOMS = [8, 9, 10, 11, 12];
const DEFAULT_CORRIDOR_DEM_ZOOMS = [10, 11];
const DEFAULT_MAX_TILES = 4500;
const DEFAULT_MAX_DEM_TILES = 2000;
const AVG_MAP_TILE_KB = 18.5;
const AVG_DEM_TILE_KB = 24.0;
const AVG_HYDRO_BLOCK_KB = 180.0;

let _corridorDbPromise = null;

function _toLatLonPair(pt) {
  if (Array.isArray(pt) && pt.length >= 2) {
    const lat = Number(pt[0]);
    const lon = Number(pt[1]);
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return [lat, lon];
    }
    return null;
  }
  if (pt && typeof pt === 'object') {
    const lat = Number(pt.lat ?? pt.latitude);
    const lon = Number(pt.lon ?? pt.lng ?? pt.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return [lat, lon];
    }
  }
  return null;
}

function _normalizePoints(points) {
  if (!Array.isArray(points)) return [];
  const out = [];
  for (const pt of points) {
    const pair = _toLatLonPair(pt);
    if (pair) out.push(pair);
  }
  return out;
}

function _haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_KM * c;
}

function _compactStoredPoints(normPoints, maxPts = 200) {
  if (normPoints.length <= maxPts) {
    return normPoints.map(([lat, lon]) => [Number(lat.toFixed(5)), Number(lon.toFixed(5))]);
  }
  const out = [];
  const lastIdx = normPoints.length - 1;
  for (let i = 0; i < maxPts; i++) {
    const idx = Math.round((i / (maxPts - 1)) * lastIdx);
    const [lat, lon] = normPoints[idx];
    out.push([Number(lat.toFixed(5)), Number(lon.toFixed(5))]);
  }
  return out;
}

/**
 * Вычисляет длину ломаной линии [[lat, lon], ...] по формуле гаверсинуса в километрах.
 * @param {Array<[number, number]|{lat:number, lon:number}>} points
 * @returns {number}
 */
export function computeCorridorLengthKm(points) {
  const norm = _normalizePoints(points);
  if (norm.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < norm.length; i++) {
    total += _haversineKm(norm[i - 1][0], norm[i - 1][1], norm[i][0], norm[i][1]);
  }
  return Number(total.toFixed(2));
}

/**
 * Разбивает маршрут 100-1000 км на дедуплицированный набор тайлов карты,
 * 3D DEM-тайлов и секторов гидрографии вдоль коридора заданной полуширины.
 * @param {Array<[number, number]|{lat:number, lon:number}>} points
 * @param {object} [opts]
 * @returns {{
 *   mapTiles: Array<{z:number, x:number, y:number}>,
 *   demTiles: Array<{z:number, x:number, y:number}>,
 *   hydroBlocks: Array<{s:number, w:number, n:number, e:number, key:string}>,
 *   bbox: {south:number, west:number, north:number, east:number},
 *   lengthKm: number,
 *   halfWidthKm: number,
 *   capped: boolean
 * }}
 */
export function enumerateCorridorTileCoords(points, opts = {}) {
  const norm = _normalizePoints(points);
  const halfWidthKm = Math.max(1, Math.min(15, Number(opts.halfWidthKm ?? 4) || 4));
  const zooms = Array.isArray(opts.zooms) && opts.zooms.length > 0 ? opts.zooms : DEFAULT_CORRIDOR_ZOOMS;
  const demZooms = Array.isArray(opts.demZooms) && opts.demZooms.length > 0 ? opts.demZooms : DEFAULT_CORRIDOR_DEM_ZOOMS;
  const isYandexEllipsoid = Boolean(opts.isYandexEllipsoid);
  const maxTiles = Math.max(64, Math.round(Number(opts.maxTiles ?? DEFAULT_MAX_TILES) || DEFAULT_MAX_TILES));
  const maxDemTiles = Math.max(32, Math.round(Number(opts.maxDemTiles ?? DEFAULT_MAX_DEM_TILES) || DEFAULT_MAX_DEM_TILES));

  if (norm.length < 2) {
    return {
      mapTiles: [],
      demTiles: [],
      hydroBlocks: [],
      bbox: { south: 0, west: 0, north: 0, east: 0 },
      lengthKm: 0,
      halfWidthKm,
      capped: false
    };
  }

  const lengthKm = computeCorridorLengthKm(norm);
  const stepKm = Math.max(0.8, halfWidthKm * 0.6);

  // 1. Генерируем равномерно распределённые опорные точки вдоль всех сегментов ломаной
  const samples = [];
  for (let i = 0; i < norm.length - 1; i++) {
    const [lat0, lon0] = norm[i];
    const [lat1, lon1] = norm[i + 1];
    const segKm = _haversineKm(lat0, lon0, lat1, lon1);
    const steps = Math.max(1, Math.ceil(segKm / stepKm));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      samples.push([lat0 + (lat1 - lat0) * t, lon0 + (lon1 - lon0) * t]);
    }
  }
  samples.push(norm[norm.length - 1]);

  // 2. Вычисляем общий bbox, тайлы карты, 3D DEM-тайлы и уникальные секторы гидрографии
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  const mapSeen = new Set();
  const mapTiles = [];
  const demSeen = new Set();
  const demTiles = [];
  const hydroSeen = new Set();
  const hydroBlocks = [];
  let capped = false;

  const sampleBboxes = new Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const [lat, lon] = samples[i];
    const dLat = halfWidthKm / 111.132;
    const cosLat = Math.max(0.18, Math.cos((lat * Math.PI) / 180));
    const dLon = halfWidthKm / (111.320 * cosLat);
    const south = Math.max(-85.0, lat - dLat);
    const north = Math.min(85.0, lat + dLat);
    const west = Math.max(-179.99, lon - dLon);
    const east = Math.min(179.99, lon + dLon);
    sampleBboxes[i] = { south, west, north, east };

    if (south < minLat) minLat = south;
    if (north > maxLat) maxLat = north;
    if (west < minLon) minLon = west;
    if (east > maxLon) maxLon = east;

    // Секторы гидрографии (та же сетка 0.25 x 0.45 град, что и в geo.dem-sampler.js)
    const keys = sectorKeysForBbox(south, west, north, east);
    for (const key of keys) {
      if (hydroSeen.has(key)) continue;
      hydroSeen.add(key);
      const parts = key.split('_');
      const r = Number(parts[0]);
      const c = Number(parts[1]);
      if (!Number.isFinite(r) || !Number.isFinite(c)) continue;
      const bS = Number((r * HYDRO_SECTOR_LAT_DEG + 1e-6).toFixed(6));
      const bN = Number(((r + 1) * HYDRO_SECTOR_LAT_DEG - 1e-6).toFixed(6));
      const bW = Number((c * HYDRO_SECTOR_LON_DEG + 1e-6).toFixed(6));
      const bE = Number(((c + 1) * HYDRO_SECTOR_LON_DEG - 1e-6).toFixed(6));
      hydroBlocks.push({ s: bS, w: bW, n: bN, e: bE, key });
    }
  }

  // Перебираем зумы от обзорных к детальным, чтобы при достижении maxTiles не терять обзор
  const sortedZooms = [...zooms].map((z) => Math.round(Number(z) || 0)).sort((a, b) => a - b);
  for (const z of sortedZooms) {
    if (mapTiles.length >= maxTiles) {
      capped = true;
      break;
    }
    for (let i = 0; i < sampleBboxes.length; i++) {
      const range = computeBoundingTileRange(sampleBboxes[i], z, isYandexEllipsoid);
      for (let x = range.xMin; x <= range.xMax; x++) {
        for (let y = range.yMin; y <= range.yMax; y++) {
          const tk = `${z}_${x}_${y}`;
          if (mapSeen.has(tk)) continue;
          if (mapTiles.length >= maxTiles) {
            capped = true;
            break;
          }
          mapSeen.add(tk);
          mapTiles.push({ z, x, y });
        }
        if (capped) break;
      }
      if (capped) break;
    }
  }

  // 3D DEM-тайлы (всегда EPSG:3857 Web Mercator)
  const sortedDemZooms = [...demZooms].map((z) => Math.round(Number(z) || 0)).sort((a, b) => a - b);
  let demCapped = false;
  for (const dz of sortedDemZooms) {
    if (demTiles.length >= maxDemTiles) {
      demCapped = true;
      break;
    }
    for (let i = 0; i < sampleBboxes.length; i++) {
      const range = computeBoundingTileRange(sampleBboxes[i], dz, false);
      for (let x = range.xMin; x <= range.xMax; x++) {
        for (let y = range.yMin; y <= range.yMax; y++) {
          const tk = `${dz}_${x}_${y}`;
          if (demSeen.has(tk)) continue;
          if (demTiles.length >= maxDemTiles) {
            demCapped = true;
            break;
          }
          demSeen.add(tk);
          demTiles.push({ z: dz, x, y });
        }
        if (demCapped) break;
      }
      if (demCapped) break;
    }
  }

  const bbox = {
    south: Number(minLat.toFixed(5)),
    west: Number(minLon.toFixed(5)),
    north: Number(maxLat.toFixed(5)),
    east: Number(maxLon.toFixed(5))
  };

  return {
    mapTiles,
    demTiles,
    hydroBlocks,
    bbox,
    lengthKm,
    halfWidthKm,
    capped: capped || demCapped
  };
}

/**
 * Оценивает состав и размер пакета офлайн-коридора без сетевых запросов.
 * @param {Array<[number, number]|{lat:number, lon:number}>} points
 * @param {object} [opts]
 * @returns {{
 *   name: string,
 *   lengthKm: number,
 *   halfWidthKm: number,
 *   mapTileCount: number,
 *   demTileCount: number,
 *   hydroBlockCount: number,
 *   estimatedMb: number,
 *   bbox: {south:number, west:number, north:number, east:number},
 *   capped: boolean
 * }}
 */
export function estimateCorridorPackPlan(points, opts = {}) {
  const plan = enumerateCorridorTileCoords(points, opts);
  const includeDem = opts.includeDem !== false;
  const includeHydro = opts.includeHydro !== false;
  const includeMapTiles = opts.includeMapTiles !== false;

  const mapMb = includeMapTiles ? estimateOfflinePackSizeMb(plan.mapTiles.length, AVG_MAP_TILE_KB) : 0;
  const demMb = includeDem ? (plan.demTiles.length * AVG_DEM_TILE_KB) / 1024 : 0;
  const hydroMb = includeHydro ? (plan.hydroBlocks.length * AVG_HYDRO_BLOCK_KB) / 1024 : 0;
  const estimatedMb = Number((mapMb + demMb + hydroMb).toFixed(2));

  const fallbackName = `Коридор ${Math.round(plan.lengthKm)} км`;
  const name = String(opts.name || '').trim() || fallbackName;

  return {
    name,
    lengthKm: plan.lengthKm,
    halfWidthKm: plan.halfWidthKm,
    mapTileCount: plan.mapTiles.length,
    demTileCount: plan.demTiles.length,
    hydroBlockCount: plan.hydroBlocks.length,
    estimatedMb,
    bbox: plan.bbox,
    capped: plan.capped
  };
}

// ============================================================================
// IndexedDB хранилище метаданных именованных офлайн-коридоров
// ============================================================================

function _openCorridorIdb() {
  if (_corridorDbPromise) return _corridorDbPromise;
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  _corridorDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(CORRIDOR_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CORRIDOR_IDB_STORE)) {
          db.createObjectStore(CORRIDOR_IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_e) {
      resolve(null);
    }
  });
  return _corridorDbPromise;
}

/**
 * Возвращает список сохранённых офлайн-коридоров, отсортированный по createdAt (новые сверху).
 * @returns {Promise<Array<object>>}
 */
export async function listOfflineCorridors() {
  const db = await _openCorridorIdb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CORRIDOR_IDB_STORE, 'readonly');
      const req = tx.objectStore(CORRIDOR_IDB_STORE).getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => Number(b?.createdAt || 0) - Number(a?.createdAt || 0));
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch (_e) {
      resolve([]);
    }
  });
}

/**
 * Сохраняет или обновляет запись метаданных именованного коридора в klev_offline_corridors_v1.
 * @param {object} pack
 * @returns {Promise<object|null>}
 */
export async function saveOfflineCorridorMeta(pack) {
  if (!pack || typeof pack !== 'object') return null;
  const now = Date.now();
  const lengthKm = Number.isFinite(Number(pack.lengthKm)) ? Number(Number(pack.lengthKm).toFixed(2)) : 0;
  const record = {
    id: String(pack.id || '').trim() || `corridor_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: String(pack.name || '').trim() || `Коридор ${Math.round(lengthKm)} км`,
    lengthKm,
    halfWidthKm: Math.max(1, Math.min(15, Number(pack.halfWidthKm ?? 4) || 4)),
    bbox: pack.bbox && typeof pack.bbox === 'object'
      ? {
          south: Number(pack.bbox.south) || 0,
          west: Number(pack.bbox.west) || 0,
          north: Number(pack.bbox.north) || 0,
          east: Number(pack.bbox.east) || 0
        }
      : { south: 0, west: 0, north: 0, east: 0 },
    points: Array.isArray(pack.points) ? pack.points : [],
    mapTileCount: Math.max(0, Math.round(Number(pack.mapTileCount) || 0)),
    demTileCount: Math.max(0, Math.round(Number(pack.demTileCount) || 0)),
    hydroSectorKeys: Array.isArray(pack.hydroSectorKeys) ? Array.from(new Set(pack.hydroSectorKeys)) : [],
    demUrlKeys: Array.isArray(pack.demUrlKeys) ? Array.from(new Set(pack.demUrlKeys)) : [],
    totalBytes: Math.max(0, Math.round(Number(pack.totalBytes) || 0)),
    status: ['ready', 'downloading', 'partial', 'error'].includes(pack.status) ? pack.status : 'ready',
    createdAt: Number(pack.createdAt) > 0 ? Number(pack.createdAt) : now,
    updatedAt: now
  };

  const db = await _openCorridorIdb();
  if (!db) return record;

  await new Promise((resolve) => {
    try {
      const tx = db.transaction(CORRIDOR_IDB_STORE, 'readwrite');
      tx.objectStore(CORRIDOR_IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_e) {
      resolve();
    }
  });
  return record;
}

/**
 * Удаляет именованный коридор по id и освобождает неиспользуемые другими коридорами
 * секторы гидрографии и 3D DEM-тайлы.
 * @param {string} id
 * @returns {Promise<{ ok: boolean, deleted: boolean, id: string, freedHydroSectors: number, freedDemTiles: number }>}
 */
export async function deleteOfflineCorridor(id) {
  const targetId = String(id || '').trim();
  if (!targetId) {
    return { ok: false, deleted: false, id: '', freedHydroSectors: 0, freedDemTiles: 0 };
  }
  const db = await _openCorridorIdb();
  if (!db) {
    return { ok: false, deleted: false, id: targetId, freedHydroSectors: 0, freedDemTiles: 0 };
  }

  const all = await listOfflineCorridors();
  const target = all.find((c) => c && c.id === targetId);
  if (!target) {
    return { ok: false, deleted: false, id: targetId, freedHydroSectors: 0, freedDemTiles: 0 };
  }

  await new Promise((resolve) => {
    try {
      const tx = db.transaction(CORRIDOR_IDB_STORE, 'readwrite');
      tx.objectStore(CORRIDOR_IDB_STORE).delete(targetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_e) {
      resolve();
    }
  });

  const remaining = all.filter((c) => c && c.id !== targetId);
  const usedHydroKeys = new Set();
  const usedDemKeys = new Set();
  for (const c of remaining) {
    if (Array.isArray(c.hydroSectorKeys)) {
      for (const k of c.hydroSectorKeys) usedHydroKeys.add(k);
    }
    if (Array.isArray(c.demUrlKeys)) {
      for (const k of c.demUrlKeys) usedDemKeys.add(k);
    }
  }

  const hydroToFree = (Array.isArray(target.hydroSectorKeys) ? target.hydroSectorKeys : [])
    .filter((k) => !usedHydroKeys.has(k));
  const demToFree = (Array.isArray(target.demUrlKeys) ? target.demUrlKeys : [])
    .filter((k) => !usedDemKeys.has(k));

  let freedHydroSectors = 0;
  let freedDemTiles = 0;

  if (hydroToFree.length > 0) {
    const hRes = await deleteHydroSectorsByKeys(hydroToFree);
    freedHydroSectors = Number(hRes?.deleted || 0);
  }
  if (demToFree.length > 0) {
    const dRes = await deleteDemTilesByKeys(demToFree);
    freedDemTiles = Number(dRes?.deleted || 0);
  }

  return {
    ok: true,
    deleted: true,
    id: targetId,
    freedHydroSectors,
    freedDemTiles
  };
}

/**
 * Загружает и кеширует офлайн-коридор (Stage 1: гидрография + косы/острова, Stage 2: 3D DEM)
 * и сохраняет итоговую запись метаданных в klev_offline_corridors_v1.
 * @param {object} params
 * @returns {Promise<{ ok: boolean, aborted?: boolean, error?: string, pack: object|null }>}
 */
export async function downloadOfflineCorridor({
  id = '',
  name = '',
  points = [],
  halfWidthKm = 4,
  includeDem = true,
  includeHydro = true,
  queryOverpassFn = null,
  onProgress = null,
  signal = null
} = {}) {
  const normPoints = _normalizePoints(points);
  if (normPoints.length < 2) {
    return { ok: false, error: 'INVALID_POINTS', pack: null };
  }

  const plan = enumerateCorridorTileCoords(normPoints, { halfWidthKm });
  const resolvedName = String(name || '').trim() || `Коридор ${Math.round(plan.lengthKm)} км`;
  const corridorId = String(id || '').trim() || `corridor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const emitProgress = (payload) => {
    if (typeof onProgress === 'function') {
      try { onProgress(payload); } catch (_e) {}
    }
  };

  let totalBytes = 0;
  const hydroSectorKeys = [];
  let demUrlKeys = [];
  let hydroDownloaded = 0;
  let hydroCached = 0;
  let hydroFailed = 0;
  let hydroElements = 0;

  // Stage 1: Гидрография (реки, протоки, водоёмы, песчаные косы/отмели, острова, плотины)
  if (includeHydro && typeof queryOverpassFn === 'function' && plan.hydroBlocks.length > 0) {
    const totalBlocks = plan.hydroBlocks.length;
    for (let i = 0; i < totalBlocks; i++) {
      if (signal?.aborted) break;
      const b = plan.hydroBlocks[i];
      try {
        const existing = await getCachedWaterElementsForBbox(b.s, b.w, b.n, b.e);
        if (existing) {
          hydroCached++;
          hydroElements += existing.length;
          hydroSectorKeys.push(b.key);
        } else {
          const bboxStr = `${b.s.toFixed(4)},${b.w.toFixed(4)},${b.n.toFixed(4)},${b.e.toFixed(4)}`;
          const q = `[out:json][timeout:18];(way["waterway"~"^(river|canal|stream|fairway|dam|weir)$"](${bboxStr});way["natural"="water"](${bboxStr});relation["natural"="water"](${bboxStr});way["natural"~"^(sand|shoal|shingle|beach|mud)$"](${bboxStr});way["place"~"^(island|islet)$"](${bboxStr}););out geom;`;
          const data = await queryOverpassFn(q, { signal });
          if (signal?.aborted) break;
          const els = Array.isArray(data?.elements) ? data.elements : [];
          const slim = compactWaterElements(els);
          if (els.length > 0) await saveWaterElementsForBbox(b.s, b.w, b.n, b.e, els, { fullSector: true });
          totalBytes += JSON.stringify(slim).length;
          hydroDownloaded++;
          hydroElements += slim.length;
          hydroSectorKeys.push(b.key);
        }
      } catch (_e) {
        hydroFailed++;
      }

      emitProgress({
        stage: 'hydro',
        done: i + 1,
        total: totalBlocks,
        percent: Math.round(((i + 1) / totalBlocks) * (includeDem ? 50 : 100)),
        downloaded: hydroDownloaded,
        cached: hydroCached,
        failed: hydroFailed,
        elements: hydroElements,
        bytes: totalBytes
      });
    }
  }

  // Stage 2: 3D DEM-рельеф (klev_map3d_tiles_v1)
  let demResult = { total: 0, downloaded: 0, cached: 0, failed: 0, bytes: 0, urlKeys: [] };
  if (includeDem && !signal?.aborted && plan.demTiles.length > 0) {
    const baseBytes = totalBytes;
    const basePercent = includeHydro ? 50 : 0;
    const weight = includeHydro ? 50 : 100;
    demResult = await prefetchDemTilesForCoords(plan.demTiles, {
      signal,
      onProgress: (p) => {
        const ratio = p.total > 0 ? p.done / p.total : 1;
        emitProgress({
          stage: 'dem',
          done: p.done,
          total: p.total,
          percent: Math.min(100, Math.round(basePercent + ratio * weight)),
          downloaded: p.downloaded,
          cached: p.cached,
          failed: p.failed,
          bytes: baseBytes + (p.bytes || 0)
        });
      }
    });
    totalBytes += Number(demResult?.bytes || 0);
    if (Array.isArray(demResult?.urlKeys)) {
      demUrlKeys = demResult.urlKeys;
    }
    // Дополнительно кешируем лёгкие спутниковые тайлы JRC постоянности воды (косы/фарватер) для офлайн-роутинга
    try {
      const jrcRes = await prefetchWaterOccurrenceTilesForCoords(plan.demTiles, { signal });
      totalBytes += Number(jrcRes?.bytes || 0);
      if (Array.isArray(jrcRes?.urlKeys) && jrcRes.urlKeys.length > 0) {
        demUrlKeys = demUrlKeys.concat(jrcRes.urlKeys);
      }
    } catch (_eJrc) {}
  }

  const aborted = Boolean(signal?.aborted);
  const status = aborted ? 'partial' : 'ready';

  const savedPack = await saveOfflineCorridorMeta({
    id: corridorId,
    name: resolvedName,
    lengthKm: plan.lengthKm,
    halfWidthKm: plan.halfWidthKm,
    bbox: plan.bbox,
    points: _compactStoredPoints(normPoints, 200),
    mapTileCount: plan.mapTiles.length,
    demTileCount: includeDem ? plan.demTiles.length : 0,
    hydroSectorKeys,
    demUrlKeys,
    totalBytes,
    status
  });

  if (aborted) {
    return { ok: false, aborted: true, pack: savedPack };
  }

  emitProgress({
    stage: 'done',
    done: 1,
    total: 1,
    percent: 100,
    bytes: totalBytes
  });

  return { ok: true, pack: savedPack };
}

/**
 * Быстро проверяет, покрывает ли хотя бы один сохранённый офлайн-коридор
 * обе точки маршрута (startLL и goalLL) по bbox.
 * @param {[number, number]|{lat:number, lon:number}} startLL
 * @param {[number, number]|{lat:number, lon:number}} goalLL
 * @returns {Promise<boolean>}
 */
export async function hasOfflineCorridorCovering(startLL, goalLL) {
  const s = _toLatLonPair(startLL);
  const g = _toLatLonPair(goalLL);
  if (!s || !g) return false;
  const corridors = await listOfflineCorridors();
  if (!corridors.length) return false;
  for (const c of corridors) {
    if (!c || !c.bbox) continue;
    if (c.status && c.status !== 'ready' && c.status !== 'partial') continue;
    const { south, west, north, east } = c.bbox;
    if (!Number.isFinite(south) || !Number.isFinite(west) || !Number.isFinite(north) || !Number.isFinite(east)) {
      continue;
    }
    const startIn = s[0] >= south && s[0] <= north && s[1] >= west && s[1] <= east;
    const goalIn = g[0] >= south && g[0] <= north && g[1] >= west && g[1] <= east;
    if (startIn && goalIn) return true;
  }
  return false;
}
