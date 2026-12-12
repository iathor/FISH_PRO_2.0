/**
 * @file geo.dem-sampler.js
 * @description Кроссплатформенный (iOS WebKit + Android + Desktop) сэмплер 3D-высот DEM (Terrarium / Mapterhorn)
 * и офлайн-кеш гидрографии по секторам для ускоренного лодочного роутинга по руслам рек.
 * Особенности для iOS: компактное хранение высот в Int16Array (шаг 0.25 м), чанковое декодирование
 * по 2-4 тайла с немедленным освобождением canvas/ImageBitmap и ограниченный LRU-кеш в RAM.
 */

const MAP3D_IDB_NAME = 'klev_map3d_tiles_v1';
const MAP3D_IDB_STORE = 'tiles';
const DEM_PRIMARY_URL = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp';
const DEM_FALLBACK_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

const HYDRO_IDB_NAME = 'klev_water_hydro_v1';
const HYDRO_IDB_STORE = 'sectors';
export const HYDRO_SECTOR_LAT_DEG = 0.25; // ~27 км по широте
export const HYDRO_SECTOR_LON_DEG = 0.45; // ~20-30 км по долготе в РФ
const HYDRO_TTL_MS = 30 * 24 * 3600 * 1000; // 30 дней

const _isIosDevice = typeof navigator !== 'undefined' && /iP(hone|ad|od)/i.test(navigator.userAgent || '');
const MAX_RAM_DEM_TILES = _isIosDevice ? 32 : 64;
const DECODE_BATCH_SIZE = _isIosDevice ? 2 : 4;

// RAM LRU cache: key "z/x/y" -> { data: Int16Array(65536), size: 256, ts: number }
const _demRamCache = new Map();
let _map3dDbPromise = null;
let _hydroDbPromise = null;
const NET_TILE_COOLDOWN_MS = 10 * 60 * 1000;
let _demNetBlockedUntil = 0;
let _jrcNetBlockedUntil = 0;

export function resetTileNetworkCircuitBreakers() {
  _demNetBlockedUntil = 0;
  _jrcNetBlockedUntil = 0;
}

/**
 * Декодирует RGB пиксель формата Mapzen/Mapterhorn Terrarium в высоту в метрах.
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @returns {number}
 */
export function decodeTerrariumRgbToMeters(r, g, b) {
  return (r * 256 + g + b / 256) - 32768;
}

function _latLonToTileFloat(lat, lon, z) {
  const n = 1 << z;
  const latRad = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180;
  const fx = ((lon + 180) / 360) * n;
  const fy = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return [fx, fy];
}

function _openMap3dIdb() {
  if (_map3dDbPromise) return _map3dDbPromise;
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  _map3dDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(MAP3D_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MAP3D_IDB_STORE)) {
          db.createObjectStore(MAP3D_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_e) {
      resolve(null);
    }
  });
  return _map3dDbPromise;
}

async function _readMap3dTileBlob(urlKey) {
  const db = await _openMap3dIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readonly');
      const req = tx.objectStore(MAP3D_IDB_STORE).get(urlKey);
      req.onsuccess = () => {
        const val = req.result;
        if (!val) return resolve(null);
        if (val instanceof Blob) return resolve(val);
        if (val.data instanceof ArrayBuffer) return resolve(new Blob([val.data], { type: val.contentType || 'image/webp' }));
        if (val.blob instanceof Blob) return resolve(val.blob);
        resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch (_e) {
      resolve(null);
    }
  });
}

async function _writeMap3dTileBuffer(urlKey, arrayBuffer, contentType) {
  const db = await _openMap3dIdb();
  if (!db || !arrayBuffer) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readwrite');
      tx.objectStore(MAP3D_IDB_STORE).put({
        data: arrayBuffer,
        contentType: contentType || 'image/webp',
        ts: Date.now(),
        size: arrayBuffer.byteLength
      }, urlKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_e) {
      resolve();
    }
  });
}

function _putRamDemTile(key, entry) {
  if (_demRamCache.has(key)) _demRamCache.delete(key);
  _demRamCache.set(key, entry);
  while (_demRamCache.size > MAX_RAM_DEM_TILES) {
    const oldestKey = _demRamCache.keys().next().value;
    _demRamCache.delete(oldestKey);
  }
}

async function _decodeBlobToInt16Dem(blob) {
  if (!blob || typeof document === 'undefined') return null;
  let bitmap = null;
  let imgUrl = null;
  const canvas = document.createElement('canvas');
  try {
    let w = 256;
    let h = 256;
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(blob);
      w = bitmap.width || 256;
      h = bitmap.height || 256;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h).data;
      const out = new Int16Array(w * h);
      for (let i = 0, j = 0; i < out.length; i++, j += 4) {
        const elev = decodeTerrariumRgbToMeters(imgData[j], imgData[j + 1], imgData[j + 2]);
        const q = Math.round(Math.max(-8000, Math.min(8000, elev)) * 4);
        out[i] = q;
      }
      return { data: out, size: w, ts: Date.now() };
    }
    // Fallback для старых версий WebKit без createImageBitmap
    imgUrl = URL.createObjectURL(blob);
    const img = await new Promise((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = imgUrl;
    });
    w = img.naturalWidth || 256;
    h = img.naturalHeight || 256;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h).data;
    const out = new Int16Array(w * h);
    for (let i = 0, j = 0; i < out.length; i++, j += 4) {
      const elev = decodeTerrariumRgbToMeters(imgData[j], imgData[j + 1], imgData[j + 2]);
      out[i] = Math.round(Math.max(-8000, Math.min(8000, elev)) * 4);
    }
    return { data: out, size: w, ts: Date.now() };
  } catch (_e) {
    return null;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      try { bitmap.close(); } catch (_e) {}
    }
    if (imgUrl) {
      try { URL.revokeObjectURL(imgUrl); } catch (_e) {}
    }
    // Мгновенно освобождаем буфер canvas для экономии RAM на iOS WebKit
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function _loadDemTile(z, x, y, offlineOnly = false, netTimeoutMs = 900) {
  const ramKey = `${z}/${x}/${y}`;
  if (_demRamCache.has(ramKey)) {
    const cached = _demRamCache.get(ramKey);
    _putRamDemTile(ramKey, cached);
    return { entry: cached, fromCache: true };
  }

  const primaryUrl = DEM_PRIMARY_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  const fallbackUrl = DEM_FALLBACK_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y);

  // 1. Проверяем локальный офлайн-кеш IndexedDB (klev_map3d_tiles_v1)
  let blob = await _readMap3dTileBlob(primaryUrl);
  if (!blob) blob = await _readMap3dTileBlob(fallbackUrl);
  if (blob) {
    const decoded = await _decodeBlobToInt16Dem(blob);
    if (decoded) {
      _putRamDemTile(ramKey, decoded);
      return { entry: decoded, fromCache: true };
    }
  }

  if (offlineOnly || typeof fetch !== 'function' || netTimeoutMs <= 0 || Date.now() < _demNetBlockedUntil) {
    return { entry: null, fromCache: false };
  }

  // 2. Загружаем из сети с жёстким коротким таймаутом и circuit-breaker защитой от зависания
  const perReqTimeout = Math.max(250, Math.min(1400, Number(netTimeoutMs) || 900));
  for (const url of [primaryUrl, fallbackUrl]) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), perReqTimeout) : null;
    try {
      const resp = await fetch(url, { signal: ctrl?.signal });
      if (tid) clearTimeout(tid);
      if (!resp.ok) continue;
      const buf = await resp.arrayBuffer();
      if (!buf || buf.byteLength < 64) continue;
      const ctype = resp.headers.get('content-type') || (url.endsWith('.webp') ? 'image/webp' : 'image/png');
      const netBlob = new Blob([buf], { type: ctype });
      const decoded = await _decodeBlobToInt16Dem(netBlob);
      if (decoded) {
        _putRamDemTile(ramKey, decoded);
        _writeMap3dTileBuffer(url, buf, ctype).catch(() => {});
        return { entry: decoded, fromCache: false };
      }
    } catch (_e) {
      if (tid) clearTimeout(tid);
    }
  }
  _demNetBlockedUntil = Date.now() + NET_TILE_COOLDOWN_MS;
  return { entry: null, fromCache: false };
}

/**
 * Выбирает оптимальный зум DEM-тайлов под размер ячейки сетки маршрута.
 */
function _chooseDemZoomForGrid(G) {
  const cellM = Number(G?.cellM || 40);
  if (cellM <= 35) return 12;
  if (cellM <= 85) return 11;
  return 10;
}

/**
 * Загружает и проецирует поле высот DEM (Float32Array) ровно под сетку маршрута G.
 * Работает чанками для безопасности памяти на iOS WebKit.
 */
export async function loadDemFieldForGrid(G, opts = {}) {
  if (!G || !G.cols || !G.rows || typeof G.toLatLon !== 'function') {
    return { elevations: null, hasData: false, tileCount: 0, fromCacheCount: 0 };
  }
  const n = G.cols * G.rows;
  const z = Number(opts.demZoom) || _chooseDemZoomForGrid(G);
  const maxTiles = Number(opts.maxTiles) || (_isIosDevice ? 16 : 24);
  const offlineOnly = Boolean(opts.offline);

  const sw = G.toLatLon(0, G.rows - 1);
  const ne = G.toLatLon(G.cols - 1, 0);
  const minLat = Math.min(sw[0], ne[0]);
  const maxLat = Math.max(sw[0], ne[0]);
  const minLon = Math.min(sw[1], ne[1]);
  const maxLon = Math.max(sw[1], ne[1]);

  const [fx0, fy0] = _latLonToTileFloat(maxLat, minLon, z);
  const [fx1, fy1] = _latLonToTileFloat(minLat, maxLon, z);
  const txMin = Math.max(0, Math.floor(Math.min(fx0, fx1)));
  const txMax = Math.min((1 << z) - 1, Math.floor(Math.max(fx0, fx1)));
  const tyMin = Math.max(0, Math.floor(Math.min(fy0, fy1)));
  const tyMax = Math.min((1 << z) - 1, Math.floor(Math.max(fy0, fy1)));

  const needed = [];
  for (let ty = tyMin; ty <= tyMax; ty++) {
    for (let tx = txMin; tx <= txMax; tx++) {
      needed.push([tx, ty]);
    }
  }
  if (needed.length === 0 || needed.length > maxTiles) {
    return { elevations: null, hasData: false, tileCount: 0, fromCacheCount: 0 };
  }

  const maxNetworkBudgetMs = offlineOnly
    ? 0
    : (Number.isFinite(opts.maxNetworkBudgetMs) ? Math.max(0, Number(opts.maxNetworkBudgetMs)) : 1100);
  const tNetStart = Date.now();
  const tileMap = new Map();
  let fromCacheCount = 0;
  for (let i = 0; i < needed.length; i += DECODE_BATCH_SIZE) {
    const batch = needed.slice(i, i + DECODE_BATCH_SIZE);
    const remBudget = maxNetworkBudgetMs > 0 ? (maxNetworkBudgetMs - (Date.now() - tNetStart)) : 0;
    const batchOffline = offlineOnly || remBudget <= 120 || Date.now() < _demNetBlockedUntil;
    const results = await Promise.all(batch.map(([tx, ty]) => _loadDemTile(z, tx, ty, batchOffline, remBudget)));
    batch.forEach(([tx, ty], idx) => {
      const r = results[idx];
      if (r && r.entry) {
        tileMap.set(`${tx}_${ty}`, r.entry);
        if (r.fromCache) fromCacheCount++;
      }
    });
  }

  if (tileMap.size === 0) {
    return { elevations: null, hasData: false, tileCount: 0, fromCacheCount: 0 };
  }

  const elevations = new Float32Array(n);
  elevations.fill(NaN);
  let validCount = 0;

  for (let cy = 0; cy < G.rows; cy++) {
    for (let cx = 0; cx < G.cols; cx++) {
      const [lat, lon] = G.toLatLon(cx, cy);
      const [fx, fy] = _latLonToTileFloat(lat, lon, z);
      const tx = Math.floor(fx);
      const ty = Math.floor(fy);
      const tile = tileMap.get(`${tx}_${ty}`);
      if (!tile) continue;
      const sz = tile.size;
      const px = Math.min(sz - 1, Math.max(0, Math.floor((fx - tx) * sz)));
      const py = Math.min(sz - 1, Math.max(0, Math.floor((fy - ty) * sz)));
      elevations[cy * G.cols + cx] = tile.data[py * sz + px] * 0.25;
      validCount++;
    }
  }

  return {
    elevations,
    hasData: validCount > Math.max(16, n * 0.05),
    tileCount: tileMap.size,
    fromCacheCount
  };
}

/**
 * Возвращает первичный и резервный URL-ключи DEM-тайла в IndexedDB (klev_map3d_tiles_v1).
 * @param {number} z
 * @param {number} x
 * @param {number} y
 * @returns {[string, string]}
 */
export function getDemTileUrlKeys(z, x, y) {
  const primaryUrl = DEM_PRIMARY_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  const fallbackUrl = DEM_FALLBACK_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  return [primaryUrl, fallbackUrl];
}

async function _checkMap3dTileCached(urlKey) {
  const db = await _openMap3dIdb();
  if (!db) return { cached: false, size: 0 };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readonly');
      const req = tx.objectStore(MAP3D_IDB_STORE).get(urlKey);
      req.onsuccess = () => {
        const val = req.result;
        if (!val) return resolve({ cached: false, size: 0 });
        if (val instanceof Blob) return resolve({ cached: true, size: val.size || 0 });
        if (val.data instanceof ArrayBuffer) return resolve({ cached: true, size: val.size || val.data.byteLength || 0 });
        if (val.blob instanceof Blob) return resolve({ cached: true, size: val.size || val.blob.size || 0 });
        resolve({ cached: false, size: 0 });
      };
      req.onerror = () => resolve({ cached: false, size: 0 });
    } catch (_e) {
      resolve({ cached: false, size: 0 });
    }
  });
}

/**
 * Предзагружает DEM-тайлы по списку координат [{ z, x, y }] в klev_map3d_tiles_v1
 * iOS-безопасными батчами (2 на iOS / 4 на Android и Desktop), пропуская уже закешированные.
 * @param {Array<{z:number, x:number, y:number}>} tileCoords
 * @param {{ onProgress?: Function, signal?: AbortSignal }} [opts]
 * @returns {Promise<{ total: number, downloaded: number, cached: number, failed: number, bytes: number, urlKeys: string[] }>}
 */
export async function prefetchDemTilesForCoords(tileCoords, opts = {}) {
  const list = Array.isArray(tileCoords) ? tileCoords : [];
  const total = list.length;
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
  const signal = opts.signal || null;
  const batchSize = _isIosDevice ? 2 : 4;

  let downloaded = 0;
  let cached = 0;
  let failed = 0;
  let bytes = 0;
  let done = 0;
  const urlKeys = [];

  if (total === 0) {
    return { total: 0, downloaded: 0, cached: 0, failed: 0, bytes: 0, urlKeys };
  }

  const fetchOne = async (coord) => {
    if (!coord || signal?.aborted) return;
    const z = Number(coord.z);
    const x = Number(coord.x);
    const y = Number(coord.y);
    if (!Number.isFinite(z) || !Number.isFinite(x) || !Number.isFinite(y)) {
      failed++;
      return;
    }
    const [primaryUrl, fallbackUrl] = getDemTileUrlKeys(z, x, y);

    const pCheck = await _checkMap3dTileCached(primaryUrl);
    if (pCheck.cached) {
      cached++;
      bytes += pCheck.size;
      urlKeys.push(primaryUrl);
      return;
    }
    const fCheck = await _checkMap3dTileCached(fallbackUrl);
    if (fCheck.cached) {
      cached++;
      bytes += fCheck.size;
      urlKeys.push(fallbackUrl);
      return;
    }

    if (typeof fetch !== 'function' || signal?.aborted) {
      failed++;
      return;
    }

    for (const url of [primaryUrl, fallbackUrl]) {
      if (signal?.aborted) return;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const onAbort = () => { try { ctrl?.abort(); } catch (_e) {} };
      if (signal && ctrl) {
        if (signal.aborted) { ctrl.abort(); return; }
        signal.addEventListener('abort', onAbort, { once: true });
      }
      const tid = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
      try {
        const resp = await fetch(url, { signal: ctrl?.signal });
        if (tid) clearTimeout(tid);
        if (signal && ctrl) signal.removeEventListener('abort', onAbort);
        if (!resp.ok) continue;
        const buf = await resp.arrayBuffer();
        if (!buf || buf.byteLength < 64) continue;
        const ctype = resp.headers.get('content-type') || (url.endsWith('.webp') ? 'image/webp' : 'image/png');
        await _writeMap3dTileBuffer(url, buf, ctype);
        downloaded++;
        bytes += buf.byteLength;
        urlKeys.push(url);
        return;
      } catch (_e) {
        if (tid) clearTimeout(tid);
        if (signal && ctrl) signal.removeEventListener('abort', onAbort);
        if (signal?.aborted) return;
      }
    }
    failed++;
  };

  for (let i = 0; i < total; i += batchSize) {
    if (signal?.aborted) break;
    const batch = list.slice(i, i + batchSize);
    await Promise.all(batch.map((coord) => fetchOne(coord)));
    done = Math.min(total, i + batch.length);
    if (onProgress) {
      try {
        onProgress({ done, total, downloaded, cached, failed, bytes });
      } catch (_e) {}
    }
  }

  return { total, downloaded, cached, failed, bytes, urlKeys };
}

/**
 * Удаляет указанные URL-ключи DEM-тайлов из IndexedDB (klev_map3d_tiles_v1).
 * @param {string[]|Set<string>} urlKeys
 * @returns {Promise<{ deleted: number }>}
 */
export async function deleteDemTilesByKeys(urlKeys) {
  const keys = Array.isArray(urlKeys) ? urlKeys : (urlKeys instanceof Set ? Array.from(urlKeys) : []);
  if (keys.length === 0) return { deleted: 0 };
  const db = await _openMap3dIdb();
  if (!db) return { deleted: 0 };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MAP3D_IDB_STORE, 'readwrite');
      const store = tx.objectStore(MAP3D_IDB_STORE);
      let count = 0;
      for (const k of keys) {
        if (typeof k === 'string' && k) {
          store.delete(k);
          count++;
        }
      }
      tx.oncomplete = () => resolve({ deleted: count });
      tx.onerror = () => resolve({ deleted: 0 });
    } catch (_e) {
      resolve({ deleted: 0 });
    }
  });
}

/**
 * Применяет 3D-высоты DEM к водной сетке стоимости маршрута (чистая функция, тестируемая в Node):
 * 1. Обход песчаных кос, отмелей и незамапленных островов внутри широких русел (штраф за возвышение над урезом воды).
 * 2. Прилипание к тальвегу (ложбине минимальных высот) малых рек и штраф за крутые береговые бровки.
 *
 * @param {object} G - сетка { cols, rows, cellM }
 * @param {Float32Array} grid - сетка стоимости (Infinity = берег, конечное число = вода)
 * @param {Float32Array} elevations - поле высот в метрах (NaN = нет данных)
 * @param {object} [opts]
 * @returns {{ demUsed: boolean, modifiedCells: number, shoalPenalizedCells: number, thalwegBoostedCells: number }}
 */
export function applyDemWaterCostModifiers(G, grid, elevations, opts = {}) {
  const emptyRes = { demUsed: false, modifiedCells: 0, shoalPenalizedCells: 0, thalwegBoostedCells: 0 };
  if (!G || !grid || !elevations || grid.length !== elevations.length) return emptyRes;

  const cols = G.cols;
  const rows = G.rows;
  const cellM = Math.max(5, Number(G.cellM || 40));
  const blockSize = Math.max(6, Math.min(18, Math.round(320 / cellM)));
  const bCols = Math.ceil(cols / blockSize);
  const bRows = Math.ceil(rows / blockSize);
  const blockWaterLevel = new Float32Array(bCols * bRows);
  blockWaterLevel.fill(NaN);

  // Шаг 1: вычисляем локальный уровень уреза воды (20-й перцентиль высот водных ячеек в каждом блоке)
  const tmpVals = [];
  for (let by = 0; by < bRows; by++) {
    const y0 = by * blockSize;
    const y1 = Math.min(rows, y0 + blockSize);
    for (let bx = 0; bx < bCols; bx++) {
      const x0 = bx * blockSize;
      const x1 = Math.min(cols, x0 + blockSize);
      tmpVals.length = 0;
      for (let y = y0; y < y1; y++) {
        const rowOff = y * cols;
        for (let x = x0; x < x1; x++) {
          const idx = rowOff + x;
          if (!Number.isFinite(grid[idx])) continue;
          const h = elevations[idx];
          if (Number.isFinite(h)) tmpVals.push(h);
        }
      }
      if (tmpVals.length >= 3) {
        tmpVals.sort((a, b) => a - b);
        const p20Idx = Math.floor(tmpVals.length * 0.2);
        blockWaterLevel[by * bCols + bx] = tmpVals[p20Idx];
      }
    }
  }

  let modifiedCells = 0;
  let shoalPenalizedCells = 0;
  let thalwegBoostedCells = 0;
  const shoalStartM = Number(opts.shoalStartM ?? 0.35);
  const islandBarrierM = Number(opts.islandBarrierM ?? 1.25);

  // Шаг 2: модифицируем стоимость водных ячеек по высоте относительно локального уреза и тальвега
  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    const by = Math.floor(y / blockSize);
    for (let x = 0; x < cols; x++) {
      const idx = rowOff + x;
      const baseCost = grid[idx];
      if (!Number.isFinite(baseCost)) continue;
      const h = elevations[idx];
      if (!Number.isFinite(h)) continue;

      const bx = Math.floor(x / blockSize);
      const localWaterH = blockWaterLevel[by * bCols + bx];

      // 2a. Обход песчаных кос и незамапленных островов
      if (Number.isFinite(localWaterH)) {
        const delta = h - localWaterH;
        if (delta >= islandBarrierM && baseCost > 0.8) {
          grid[idx] = Math.max(baseCost, 28.0);
          shoalPenalizedCells++;
          modifiedCells++;
          continue;
        }
        if (delta >= shoalStartM) {
          const factor = 1 + Math.min(24, (delta - (shoalStartM - 0.05)) * 12.0);
          grid[idx] = baseCost * factor;
          shoalPenalizedCells++;
          modifiedCells++;
          continue;
        }
      }

      // 2b. Притяжение к тальвегу (ложбине русла) и штраф за крутой берег
      let sumNb = 0;
      let cntNb = 0;
      let maxDiff = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= rows) continue;
        const nOff = ny * cols;
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= cols) continue;
          const nh = elevations[nOff + nx];
          if (!Number.isFinite(nh)) continue;
          sumNb += nh;
          cntNb++;
          if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
            const d = Math.abs(h - nh);
            if (d > maxDiff) maxDiff = d;
          }
        }
      }

      if (cntNb >= 4) {
        const localMean = sumNb / cntNb;
        const slope = maxDiff / cellM;
        if (slope > 0.09) {
          grid[idx] = baseCost * 4.5;
          shoalPenalizedCells++;
          modifiedCells++;
        } else if (h <= localMean - 0.18) {
          // Ячейка лежит на дне русла (тальвег) — снижаем стоимость прохода
          grid[idx] = Math.max(0.42, baseCost * 0.58);
          thalwegBoostedCells++;
          modifiedCells++;
        }
      }
    }
  }

  return {
    demUsed: modifiedCells > 0 || tmpVals.length > 0,
    modifiedCells,
    shoalPenalizedCells,
    thalwegBoostedCells
  };
}

// ============================================================================
// Офлайн-кеш компактного водного графа по секторам (~25x25 км, TTL 30 дней)
// ============================================================================

function _openHydroIdb() {
  if (_hydroDbPromise) return _hydroDbPromise;
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  _hydroDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(HYDRO_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(HYDRO_IDB_STORE)) {
          db.createObjectStore(HYDRO_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_e) {
      resolve(null);
    }
  });
  return _hydroDbPromise;
}

function _sectorKeysForBbox(south, west, north, east) {
  const rMin = Math.floor(south / HYDRO_SECTOR_LAT_DEG);
  const rMax = Math.floor(north / HYDRO_SECTOR_LAT_DEG);
  const cMin = Math.floor(west / HYDRO_SECTOR_LON_DEG);
  const cMax = Math.floor(east / HYDRO_SECTOR_LON_DEG);
  const keys = [];
  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      keys.push(`${r}_${c}`);
    }
  }
  return keys;
}

/**
 * Возвращает список ключей секторов гидрографии для заданного bbox.
 */
export function sectorKeysForBbox(south, west, north, east) {
  return _sectorKeysForBbox(south, west, north, east);
}

/**
 * Сжимает элементы Overpass, оставляя только нужную для водного роутера геометрию и теги.
 */
export function compactWaterElements(elements) {
  if (!Array.isArray(elements)) return [];
  const KEEP_TAGS = ['natural', 'waterway', 'water', 'landuse', 'intermittent', 'name', 'place'];
  const out = [];
  for (const el of elements) {
    if (!el || !el.type) continue;
    const rawTags = el.tags || {};
    const tags = {};
    let hasTag = false;
    for (const k of KEEP_TAGS) {
      if (rawTags[k] !== undefined) {
        tags[k] = rawTags[k];
        hasTag = true;
      }
    }
    if (!hasTag && el.type !== 'relation') continue;
    const slim = { type: el.type, id: el.id, tags };
    if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
      slim.lat = Number(el.lat.toFixed(5));
      slim.lon = Number(el.lon.toFixed(5));
    }
    if (Array.isArray(el.geometry)) {
      slim.geometry = el.geometry.map((pt) => ({
        lat: Number(Number(pt.lat).toFixed(5)),
        lon: Number(Number(pt.lon).toFixed(5))
      }));
    }
    if (Array.isArray(el.members)) {
      slim.members = el.members.map((m) => ({
        type: m.type,
        role: m.role || '',
        geometry: Array.isArray(m.geometry)
          ? m.geometry.map((pt) => ({ lat: Number(Number(pt.lat).toFixed(5)), lon: Number(Number(pt.lon).toFixed(5)) }))
          : undefined
      }));
    }
    out.push(slim);
  }
  return out;
}

export async function getCachedWaterElementsForBbox(south, west, north, east) {
  const db = await _openHydroIdb();
  if (!db) return null;
  const keys = _sectorKeysForBbox(south, west, north, east);
  if (keys.length === 0 || keys.length > 64) return null;

  const now = Date.now();
  const seenIds = new Set();
  const merged = [];
  let hitCount = 0;

  await new Promise((resolve) => {
    try {
      const tx = db.transaction(HYDRO_IDB_STORE, 'readonly');
      const store = tx.objectStore(HYDRO_IDB_STORE);
      let pending = keys.length;
      keys.forEach((k) => {
        const req = store.get(k);
        req.onsuccess = () => {
          const rec = req.result;
          if (rec && rec.fullSector === true && Array.isArray(rec.elements) && rec.elements.length > 0 && (now - Number(rec.ts || 0)) < HYDRO_TTL_MS) {
            hitCount++;
            for (const el of rec.elements) {
              const uid = `${el.type}_${el.id}`;
              if (!seenIds.has(uid)) {
                seenIds.add(uid);
                merged.push(el);
              }
            }
          }
          if (--pending === 0) resolve();
        };
        req.onerror = () => {
          if (--pending === 0) resolve();
        };
      });
    } catch (_e) {
      resolve();
    }
  });

  // Возвращаем из кеша только если все запрашиваемые сектора коридора уже в памяти
  return hitCount === keys.length ? merged : null;
}

export async function saveWaterElementsForBbox(south, west, north, east, elements, opts = {}) {
  const db = await _openHydroIdb();
  if (!db || !Array.isArray(elements) || elements.length === 0 || opts?.fullSector !== true) return;
  const keys = _sectorKeysForBbox(south, west, north, east);
  if (keys.length === 0 || keys.length > 64) return;
  const slim = compactWaterElements(elements);
  if (!slim.length) return;
  const now = Date.now();
  const approxBytes = JSON.stringify(slim).length;
  const perSectorBytes = Math.round(approxBytes / keys.length);

  await new Promise((resolve) => {
    try {
      const tx = db.transaction(HYDRO_IDB_STORE, 'readwrite');
      const store = tx.objectStore(HYDRO_IDB_STORE);
      for (const k of keys) {
        store.put({ elements: slim, ts: now, size: perSectorBytes, fullSector: true }, k);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_e) {
      resolve();
    }
  });
}

/**
 * Предзагружает компактный водный граф для офлайн 3D-карты (50 / 120 км) по секторам.
 */
export async function prefetchOfflineWaterHydroForArea(centerLat, centerLon, radiusKm, queryOverpassFn, onProgress = null) {
  if (typeof queryOverpassFn !== 'function') return { sectors: 0, elements: 0 };
  const dLat = radiusKm / 111.32;
  const dLon = radiusKm / (111.32 * Math.max(0.2, Math.cos(centerLat * Math.PI / 180)));
  const south = centerLat - dLat;
  const north = centerLat + dLat;
  const west = centerLon - dLon;
  const east = centerLon + dLon;

  const rMin = Math.floor(south / HYDRO_SECTOR_LAT_DEG);
  const rMax = Math.floor(north / HYDRO_SECTOR_LAT_DEG);
  const cMin = Math.floor(west / HYDRO_SECTOR_LON_DEG);
  const cMax = Math.floor(east / HYDRO_SECTOR_LON_DEG);

  // Группируем по укрупнённым блокам 2x2 сектора, чтобы не перегружать Overpass
  const blocks = [];
  for (let r = rMin; r <= rMax; r += 2) {
    for (let c = cMin; c <= cMax; c += 2) {
      const bS = r * HYDRO_SECTOR_LAT_DEG;
      const bN = Math.min((r + 2) * HYDRO_SECTOR_LAT_DEG, (rMax + 1) * HYDRO_SECTOR_LAT_DEG);
      const bW = c * HYDRO_SECTOR_LON_DEG;
      const bE = Math.min((c + 2) * HYDRO_SECTOR_LON_DEG, (cMax + 1) * HYDRO_SECTOR_LON_DEG);
      blocks.push({ s: bS, w: bW, n: bN, e: bE });
    }
  }

  let done = 0;
  let totalEls = 0;
  const maxBlocks = Math.min(blocks.length, 16);
  for (let i = 0; i < maxBlocks; i++) {
    const b = blocks[i];
    try {
      const existing = await getCachedWaterElementsForBbox(b.s, b.w, b.n, b.e);
      if (existing) {
        totalEls += existing.length;
      } else {
        const bboxStr = `${b.s.toFixed(4)},${b.w.toFixed(4)},${b.n.toFixed(4)},${b.e.toFixed(4)}`;
        const q = `[out:json][timeout:18];(way["waterway"~"^(river|canal|stream|fairway|dam|weir)$"](${bboxStr});way["natural"="water"](${bboxStr});relation["natural"="water"](${bboxStr});way["natural"~"^(sand|shoal|shingle|beach|mud)$"](${bboxStr});way["place"~"^(island|islet)$"](${bboxStr}););out geom;`;
        const data = await queryOverpassFn(q);
        const els = Array.isArray(data?.elements) ? data.elements : [];
        if (els.length > 0) await saveWaterElementsForBbox(b.s, b.w, b.n, b.e, els, { fullSector: true });
        totalEls += els.length;
      }
    } catch (_e) {}
    done++;
    if (typeof onProgress === 'function') {
      try { onProgress({ done, total: maxBlocks, elements: totalEls }); } catch (_e) {}
    }
  }
  return { sectors: done, elements: totalEls };
}

export async function getOfflineWaterHydroStats() {
  const db = await _openHydroIdb();
  if (!db) return { sectors: 0, totalBytes: 0 };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(HYDRO_IDB_STORE, 'readonly');
      const store = tx.objectStore(HYDRO_IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        let totalBytes = 0;
        for (const item of list) totalBytes += Number(item?.size || 0);
        resolve({ sectors: list.length, totalBytes });
      };
      req.onerror = () => resolve({ sectors: 0, totalBytes: 0 });
    } catch (_e) {
      resolve({ sectors: 0, totalBytes: 0 });
    }
  });
}

export async function clearOfflineWaterHydroCache() {
  const db = await _openHydroIdb();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction(HYDRO_IDB_STORE, 'readwrite');
      tx.objectStore(HYDRO_IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_e) {
      resolve();
    }
  });
}

/**
 * Удаляет указанные ключи секторов гидрографии из IndexedDB (klev_water_hydro_v1).
 * @param {string[]|Set<string>} sectorKeys
 * @returns {Promise<{ deleted: number }>}
 */
export async function deleteHydroSectorsByKeys(sectorKeys) {
  const keys = Array.isArray(sectorKeys) ? sectorKeys : (sectorKeys instanceof Set ? Array.from(sectorKeys) : []);
  if (keys.length === 0) return { deleted: 0 };
  const db = await _openHydroIdb();
  if (!db) return { deleted: 0 };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(HYDRO_IDB_STORE, 'readwrite');
      const store = tx.objectStore(HYDRO_IDB_STORE);
      let count = 0;
      for (const k of keys) {
        if (typeof k === 'string' && k) {
          store.delete(k);
          count++;
        }
      }
      tx.oncomplete = () => resolve({ deleted: count });
      tx.onerror = () => resolve({ deleted: 0 });
    } catch (_e) {
      resolve({ deleted: 0 });
    }
  });
}

// ============================================================================
// EC JRC Global Surface Water Occurrence (30м Landsat 1984-2021, CC BY 4.0)
// Спутниковая постоянность воды (0-100%): отличает глубокий фарватер (85-100%)
// от песчаных кос и сезонных отмелей (1-55%) и незамапленных островов (0%).
// ============================================================================
const JRC_WATER_OCC_URL = 'https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png';
const MAX_RAM_JRC_TILES = _isIosDevice ? 32 : 64;
const _jrcRamCache = new Map();

function _putRamJrcTile(key, entry) {
  if (_jrcRamCache.has(key)) _jrcRamCache.delete(key);
  _jrcRamCache.set(key, entry);
  while (_jrcRamCache.size > MAX_RAM_JRC_TILES) {
    const oldestKey = _jrcRamCache.keys().next().value;
    _jrcRamCache.delete(oldestKey);
  }
}

/**
 * Декодирует RGBA-пиксель тайла EC JRC Global Surface Water Occurrence в процент
 * постоянности воды (0..100): 0 = суша/остров, 1..55 = сезонная коса/мель, 85..100 = глубокий фарватер.
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @param {number} a
 * @returns {number}
 */
export function decodeJrcOccurrencePixel(r, g, b, a) {
  if (!Number.isFinite(a) || a < 8) return 0;
  const blue = Number.isFinite(b) ? b : 0;
  return Math.max(1, Math.min(100, Math.round((blue / 255) * 100)));
}

/**
 * Возвращает URL-ключ тайла JRC Water Occurrence в IndexedDB (klev_map3d_tiles_v1).
 */
export function getWaterOccurrenceTileUrlKey(z, x, y) {
  return JRC_WATER_OCC_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y);
}

async function _decodeBlobToUint8Occurrence(blob) {
  if (!blob || typeof document === 'undefined') return null;
  let bitmap = null;
  let imgUrl = null;
  const canvas = document.createElement('canvas');
  try {
    let w = 256;
    let h = 256;
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(blob);
      w = bitmap.width || 256;
      h = bitmap.height || 256;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h).data;
      const out = new Uint8Array(w * h);
      for (let i = 0, j = 0; i < out.length; i++, j += 4) {
        out[i] = decodeJrcOccurrencePixel(imgData[j], imgData[j + 1], imgData[j + 2], imgData[j + 3]);
      }
      return { data: out, size: w, ts: Date.now() };
    }
    imgUrl = URL.createObjectURL(blob);
    const img = await new Promise((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = imgUrl;
    });
    w = img.naturalWidth || 256;
    h = img.naturalHeight || 256;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h).data;
    const out = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < out.length; i++, j += 4) {
      out[i] = decodeJrcOccurrencePixel(imgData[j], imgData[j + 1], imgData[j + 2], imgData[j + 3]);
    }
    return { data: out, size: w, ts: Date.now() };
  } catch (_e) {
    return null;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      try { bitmap.close(); } catch (_e) {}
    }
    if (imgUrl) {
      try { URL.revokeObjectURL(imgUrl); } catch (_e) {}
    }
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function _loadWaterOccurrenceTile(z, x, y, offlineOnly = false, netTimeoutMs = 800) {
  const ramKey = `jrc:${z}/${x}/${y}`;
  if (_jrcRamCache.has(ramKey)) {
    const cached = _jrcRamCache.get(ramKey);
    _putRamJrcTile(ramKey, cached);
    return { entry: cached, fromCache: true };
  }
  const url = getWaterOccurrenceTileUrlKey(z, x, y);
  const cachedBlob = await _readMap3dTileBlob(url);
  if (cachedBlob) {
    const decoded = await _decodeBlobToUint8Occurrence(cachedBlob);
    if (decoded) {
      _putRamJrcTile(ramKey, decoded);
      return { entry: decoded, fromCache: true };
    }
  }
  if (offlineOnly || typeof fetch !== 'function' || netTimeoutMs <= 0 || Date.now() < _jrcNetBlockedUntil) {
    return { entry: null, fromCache: false };
  }
  const isApk = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  const candidates = [url];
  if (isApk) {
    candidates.push(`https://appassets.androidplatform.net/__klev_tile_proxy__?url=${encodeURIComponent(url)}`);
  }
  candidates.push(`https://klevprohbot.thorantony82.workers.dev/api/tile-proxy?url=${encodeURIComponent(url)}`);
  const perReqTimeout = Math.max(400, Math.min(1600, Number(netTimeoutMs) || 1200));
  let hadHardNetError = false;
  for (const candUrl of candidates) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), perReqTimeout) : null;
    try {
      const resp = await fetch(candUrl, { signal: ctrl?.signal });
      if (tid) clearTimeout(tid);
      if (!resp.ok) {
        if (resp.status >= 500 || resp.status === 403 || resp.status === 429) {
          hadHardNetError = true;
        }
        continue;
      }
      const buf = await resp.arrayBuffer();
      if (!buf || buf.byteLength < 64) continue;
      const ctype = resp.headers.get('content-type') || 'image/png';
      const netBlob = new Blob([buf], { type: ctype });
      const decoded = await _decodeBlobToUint8Occurrence(netBlob);
      if (decoded) {
        _putRamJrcTile(ramKey, decoded);
        _writeMap3dTileBuffer(url, buf, ctype).catch(() => {});
        return { entry: decoded, fromCache: false };
      }
    } catch (_e) {
      if (tid) clearTimeout(tid);
      hadHardNetError = true;
    }
  }
  if (hadHardNetError) {
    _jrcNetBlockedUntil = Date.now() + NET_TILE_COOLDOWN_MS;
  }
  return { entry: null, fromCache: false };
}

/**
 * Загружает поле спутниковой постоянности воды JRC (Uint8Array: 0..100, 255 = нет данных)
 * под сетку маршрута G. Безопасно для iOS WebKit (чанковое декодирование + LRU).
 */
export async function loadWaterOccurrenceFieldForGrid(G, opts = {}) {
  if (!G || !G.cols || !G.rows || typeof G.toLatLon !== 'function') {
    return { occurrence: null, hasData: false, tileCount: 0, fromCacheCount: 0 };
  }
  const n = G.cols * G.rows;
  const cellM = Number(G.cellM || 40);
  const z = Number(opts.occZoom) || (cellM <= 65 ? 12 : 11);
  const maxTiles = Number(opts.maxTiles) || (_isIosDevice ? 18 : 28);
  const offlineOnly = Boolean(opts.offline);

  const sw = G.toLatLon(0, G.rows - 1);
  const ne = G.toLatLon(G.cols - 1, 0);
  const minLat = Math.min(sw[0], ne[0]);
  const maxLat = Math.max(sw[0], ne[0]);
  const minLon = Math.min(sw[1], ne[1]);
  const maxLon = Math.max(sw[1], ne[1]);

  const [fx0, fy0] = _latLonToTileFloat(maxLat, minLon, z);
  const [fx1, fy1] = _latLonToTileFloat(minLat, maxLon, z);
  const txMin = Math.max(0, Math.floor(Math.min(fx0, fx1)));
  const txMax = Math.min((1 << z) - 1, Math.floor(Math.max(fx0, fx1)));
  const tyMin = Math.max(0, Math.floor(Math.min(fy0, fy1)));
  const tyMax = Math.min((1 << z) - 1, Math.floor(Math.max(fy0, fy1)));

  const needed = [];
  for (let ty = tyMin; ty <= tyMax; ty++) {
    for (let tx = txMin; tx <= txMax; tx++) {
      needed.push([tx, ty]);
    }
  }
  if (needed.length === 0 || needed.length > maxTiles) {
    return { occurrence: null, hasData: false, tileCount: 0, fromCacheCount: 0 };
  }

  const maxNetworkBudgetMs = offlineOnly
    ? 0
    : (Number.isFinite(opts.maxNetworkBudgetMs) ? Math.max(0, Number(opts.maxNetworkBudgetMs)) : 850);
  const tNetStart = Date.now();
  const tileMap = new Map();
  let fromCacheCount = 0;
  for (let i = 0; i < needed.length; i += DECODE_BATCH_SIZE) {
    const batch = needed.slice(i, i + DECODE_BATCH_SIZE);
    const remBudget = maxNetworkBudgetMs > 0 ? (maxNetworkBudgetMs - (Date.now() - tNetStart)) : 0;
    const batchOffline = offlineOnly || remBudget <= 120 || Date.now() < _jrcNetBlockedUntil;
    const results = await Promise.all(batch.map(([tx, ty]) => _loadWaterOccurrenceTile(z, tx, ty, batchOffline, remBudget)));
    batch.forEach(([tx, ty], idx) => {
      const r = results[idx];
      if (r && r.entry) {
        tileMap.set(`${tx}_${ty}`, r.entry);
        if (r.fromCache) fromCacheCount++;
      }
    });
  }
  if (tileMap.size === 0) {
    return { occurrence: null, hasData: false, tileCount: 0, fromCacheCount: 0 };
  }

  const occurrence = new Uint8Array(n);
  occurrence.fill(255);
  let validCount = 0;
  for (let cy = 0; cy < G.rows; cy++) {
    for (let cx = 0; cx < G.cols; cx++) {
      const [lat, lon] = G.toLatLon(cx, cy);
      const [fx, fy] = _latLonToTileFloat(lat, lon, z);
      const tx = Math.floor(fx);
      const ty = Math.floor(fy);
      const tile = tileMap.get(`${tx}_${ty}`);
      if (!tile) continue;
      const sz = tile.size;
      const px = Math.min(sz - 1, Math.max(0, Math.floor((fx - tx) * sz)));
      const py = Math.min(sz - 1, Math.max(0, Math.floor((fy - ty) * sz)));
      occurrence[cy * G.cols + cx] = tile.data[py * sz + px];
      validCount++;
    }
  }
  return {
    occurrence,
    hasData: validCount > Math.max(16, n * 0.05),
    tileCount: tileMap.size,
    fromCacheCount
  };
}

/**
 * Предзагружает тайлы JRC Water Occurrence для офлайн-коридора в klev_map3d_tiles_v1.
 */
export async function prefetchWaterOccurrenceTilesForCoords(tileCoords, opts = {}) {
  const list = Array.isArray(tileCoords) ? tileCoords : [];
  const total = list.length;
  const signal = opts.signal || null;
  const batchSize = _isIosDevice ? 2 : 4;
  let downloaded = 0;
  let cached = 0;
  let failed = 0;
  let bytes = 0;
  const urlKeys = [];
  if (total === 0) return { total: 0, downloaded: 0, cached: 0, failed: 0, bytes: 0, urlKeys };

  const fetchOne = async (coord) => {
    if (!coord || signal?.aborted) return;
    const z = Number(coord.z);
    const x = Number(coord.x);
    const y = Number(coord.y);
    if (!Number.isFinite(z) || !Number.isFinite(x) || !Number.isFinite(y) || z > 13) return;
    const url = getWaterOccurrenceTileUrlKey(z, x, y);
    const chk = await _checkMap3dTileCached(url);
    if (chk.cached) {
      cached++;
      bytes += chk.size;
      urlKeys.push(url);
      return;
    }
    if (typeof fetch !== 'function' || signal?.aborted) {
      failed++;
      return;
    }
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;
    try {
      const resp = await fetch(url, { signal: ctrl?.signal });
      if (tid) clearTimeout(tid);
      if (!resp.ok) { failed++; return; }
      const buf = await resp.arrayBuffer();
      if (!buf || buf.byteLength < 64) { failed++; return; }
      const ctype = resp.headers.get('content-type') || 'image/png';
      await _writeMap3dTileBuffer(url, buf, ctype);
      downloaded++;
      bytes += buf.byteLength;
      urlKeys.push(url);
    } catch (_e) {
      if (tid) clearTimeout(tid);
      failed++;
    }
  };

  for (let i = 0; i < total; i += batchSize) {
    if (signal?.aborted) break;
    await Promise.all(list.slice(i, i + batchSize).map(fetchOne));
  }
  return { total, downloaded, cached, failed, bytes, urlKeys };
}

/**
 * Применяет спутниковую постоянность воды JRC (0..100%) к водной сетке стоимости (чистая функция для Node-тестов):
 * - Незамапленные острова и сухие косы (0% воды со всех сторон) блокируются как Infinity (или жесткий штраф)
 * - Сезонные песчаные косы и отмели (1..58%) получают высокий штраф стоимости (4.8x - 10.5x)
 * - Глубокий постоянный фарватер (85..100%) получает приоритет (0.70x)
 * Защита малых рек (<30 м): если в сетке слишком мало пикселей постоянной воды, жёсткая блокировка не применяется.
 */
export function applyWaterOccurrenceCostModifiers(G, grid, occurrence, opts = {}) {
  const emptyRes = {
    jrcUsed: false,
    islandsBlockedCells: 0,
    shoalPenalizedCells: 0,
    deepChannelBoostedCells: 0
  };
  if (!G || !grid || !occurrence || grid.length !== occurrence.length) return emptyRes;

  const cols = G.cols;
  const rows = G.rows;
  const n = cols * rows;
  let waterSampled = 0;
  let permanentWaterCells = 0;

  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(grid[i])) continue;
    const occ = occurrence[i];
    if (occ === 255) continue;
    waterSampled++;
    if (occ >= 70) permanentWaterCells++;
  }

  // Защита малых лесных рек шириной <30 м, неразличимых на 30-метровом Landsat
  if (waterSampled < 8 || permanentWaterCells < 4) {
    return emptyRes;
  }
  const allowHardIslandBlock = (permanentWaterCells / waterSampled) >= 0.22 && opts.allowHardIslandBlock !== false;

  let islandsBlockedCells = 0;
  let shoalPenalizedCells = 0;
  let deepChannelBoostedCells = 0;

  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      const i = rowOff + x;
      const base = grid[i];
      if (!Number.isFinite(base)) continue;
      const occ = occurrence[i];
      if (occ === 255) continue;

      if (occ === 0) {
        // Проверяем, что это реальный остров/сухая коса (соседи тоже сухие или <=15%), а не пограничный пиксель у берега
        let dryNeighbors = 0;
        let checkedNeighbors = 0;
        if (x > 0) { checkedNeighbors++; if (occurrence[i - 1] <= 15) dryNeighbors++; }
        if (x + 1 < cols) { checkedNeighbors++; if (occurrence[i + 1] <= 15) dryNeighbors++; }
        if (y > 0) { checkedNeighbors++; if (occurrence[i - cols] <= 15) dryNeighbors++; }
        if (y + 1 < rows) { checkedNeighbors++; if (occurrence[i + cols] <= 15) dryNeighbors++; }

        if (allowHardIslandBlock && checkedNeighbors >= 3 && dryNeighbors === checkedNeighbors) {
          grid[i] = Infinity;
          islandsBlockedCells++;
        } else {
          grid[i] = Math.max(base, 1.0) * 14.0;
          shoalPenalizedCells++;
        }
      } else if (occ < 30) {
        // Песчаная коса / мелководье, заливаемое только в паводок
        grid[i] = Math.max(base, 1.0) * 16.0;
        shoalPenalizedCells++;
      } else if (occ < 58) {
        // Сезонная отмель / перекат
        grid[i] = Math.max(base, 1.0) * 7.5;
        shoalPenalizedCells++;
      } else if (occ < 78) {
        // Прибрежная мель
        grid[i] = Math.max(base, 1.0) * 3.2;
      } else if (occ >= 88) {
        // Постоянный глубокий фарватер (вода 88-100% наблюдений за 37 лет)
        grid[i] = Math.max(0.60, base * 0.70);
        deepChannelBoostedCells++;
      } else {
        // Устойчивая вода 78-87%
        grid[i] = Math.max(0.72, base * 0.86);
      }
    }
  }

  return {
    jrcUsed: true,
    islandsBlockedCells,
    shoalPenalizedCells,
    deepChannelBoostedCells
  };
}


/**
 * Анализирует продольный профиль высот DEM строго вдоль построенного лодочного маршрута.
 * Определяет максимальный перепад на 50 м:
 * - < 1.0 м / 50 м: спокойная равнинная река;
 * - 1.0 - 3.5 м / 50 м: пороги / перекаты (предупреждение);
 * - >= 3.5 м / 50 м: резкий сброс / водопад / плотина (критическая опасность).
 */
export function analyzeRiverProfileElevation(G, elevations, points) {
  const empty = { maxDropPer50m: 0, hasRapids: false, hasWaterfallDrop: false, minElevM: null, maxElevM: null, totalDropM: 0 };
  if (!G || !elevations || !Array.isArray(points) || points.length < 2) return empty;
  const cols = G.cols, rows = G.rows;
  const samples = [];
  let accDistM = 0;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lat = Number(pt[0]), lon = Number(pt[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (i > 0) {
      const prev = points[i - 1];
      const dLat = (lat - Number(prev[0])) * 111132;
      const dLon = (lon - Number(prev[1])) * 111320 * Math.cos(lat * Math.PI / 180);
      accDistM += Math.hypot(dLat, dLon);
    }
    const xy = G.llToCell ? G.llToCell(lat, lon) : null;
    if (!xy) continue;
    const cx = Math.max(0, Math.min(cols - 1, Math.round(xy[0])));
    const cy = Math.max(0, Math.min(rows - 1, Math.round(xy[1])));
    const elev = elevations[cy * cols + cx];
    if (Number.isFinite(elev) && elev > -400 && elev < 9000) {
      samples.push({ distM: accDistM, elev });
    }
  }
  if (samples.length < 2) return empty;
  let minE = Infinity, maxE = -Infinity, maxDrop50 = 0;
  for (const s of samples) {
    if (s.elev < minE) minE = s.elev;
    if (s.elev > maxE) maxE = s.elev;
  }
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      const dd = samples[j].distM - samples[i].distM;
      if (dd < 35) continue;
      const drop = Math.abs(samples[j].elev - samples[i].elev);
      const dropPer50 = (drop / dd) * 50;
      if (dropPer50 > maxDrop50) maxDrop50 = dropPer50;
      if (dd >= 80) break;
    }
  }
  const roundedDrop = Math.round(maxDrop50 * 100) / 100;
  return {
    maxDropPer50m: roundedDrop,
    hasRapids: roundedDrop >= 1.0 && roundedDrop < 3.5,
    hasWaterfallDrop: roundedDrop >= 3.5,
    minElevM: Math.round(minE * 10) / 10,
    maxElevM: Math.round(maxE * 10) / 10,
    totalDropM: Math.round((maxE - minE) * 10) / 10
  };
}


/**
 * Применяет штрафы за крутой рельеф (овраги, крутые берега, обрывы) по DEM-высотaм
 * для маршрутов снегохода ('snowmobile') и квадроцикла ('offroad').
 * - Уклон >= 32 град: обрыв / овраг — непроходимо (Infinity)
 * - Уклон 22..32 град: крутой склон — высокий штраф (3.8x - 4.5x)
 * - Уклон 15..22 град: ощутимый уклон — умеренный штраф (1.8x - 2.1x)
 */
export function applyDemSlopeCostModifiers(G, grid, elevations, mode = 'snowmobile') {
  const empty = { demSlopeUsed: false, steepBlockedCells: 0, slopePenalizedCells: 0, maxSlopeDeg: 0 };
  if (!G || !grid || !elevations || grid.length !== elevations.length) return empty;
  const cols = G.cols;
  const rows = G.rows;
  const cellM = Math.max(8, Number(G.cellM || 40));
  const radToDeg = 180 / Math.PI;
  const isSnow = mode === 'snowmobile';

  let sampledCells = 0;
  let steepBlockedCells = 0;
  let slopePenalizedCells = 0;
  let maxSlopeDeg = 0;

  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      const i = rowOff + x;
      const base = grid[i];
      if (!Number.isFinite(base)) continue;
      const e = elevations[i];
      if (!Number.isFinite(e) || e <= -400 || e >= 9000) continue;
      sampledCells++;

      let maxDiff = 0;
      if (x > 0) {
        const ne = elevations[i - 1];
        if (Number.isFinite(ne) && ne > -400 && ne < 9000) maxDiff = Math.max(maxDiff, Math.abs(e - ne));
      }
      if (x + 1 < cols) {
        const ne = elevations[i + 1];
        if (Number.isFinite(ne) && ne > -400 && ne < 9000) maxDiff = Math.max(maxDiff, Math.abs(e - ne));
      }
      if (y > 0) {
        const ne = elevations[i - cols];
        if (Number.isFinite(ne) && ne > -400 && ne < 9000) maxDiff = Math.max(maxDiff, Math.abs(e - ne));
      }
      if (y + 1 < rows) {
        const ne = elevations[i + cols];
        if (Number.isFinite(ne) && ne > -400 && ne < 9000) maxDiff = Math.max(maxDiff, Math.abs(e - ne));
      }
      if (maxDiff <= 0.1) continue;

      const slopeDeg = Math.atan2(maxDiff, cellM) * radToDeg;
      if (slopeDeg > maxSlopeDeg) maxSlopeDeg = slopeDeg;

      if (slopeDeg >= 32) {
        grid[i] = Infinity;
        steepBlockedCells++;
      } else if (slopeDeg >= 22) {
        grid[i] = Math.max(base, 1.0) * (isSnow ? 4.5 : 3.8);
        slopePenalizedCells++;
      } else if (slopeDeg >= 15) {
        grid[i] = Math.max(base, 1.0) * (isSnow ? 2.1 : 1.8);
        slopePenalizedCells++;
      }
    }
  }

  return {
    demSlopeUsed: sampledCells > 0,
    steepBlockedCells,
    slopePenalizedCells,
    maxSlopeDeg: Math.round(maxSlopeDeg * 10) / 10
  };
}
