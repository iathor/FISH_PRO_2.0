/**
 * Гибридный вычислительный мост Клёв ПРО 2.0 (js/core/compute-bridge.js)
 * Управляет пулом фонового Web Worker: сначала загружает полноценный ./js/workers/klev-compute.worker.js?v=2.9.2-r286
 * с проверкой PING, а createInlineWorker() использует только как резервный фоллбэк при ошибке создания внешнего воркера,
 * с финальным прозрачным фоллбэком на локальный асинхронный диспетчер executeComputeTaskInline.
 */

let _workerInstance = null;
let _workerMode = 'inline'; // 'script' | 'blob' | 'inline'
let _workerInitAttempted = false;
let _workerBlobUrl = null;
let _taskSeq = 0;
const _pendingTasks = new Map();

const _bridgeStats = {
  tasksCompleted: 0,
  tasksViaWorker: 0,
  tasksInline: 0,
  tasksFailed: 0,
  lastTaskType: null,
  lastDurationMs: 0,
  wasmActive: false
};

let _workerKernelMod = null;
let _wasmMathMod = null;

async function _ensureInlineKernelLoaded() {
  if (_workerKernelMod && _wasmMathMod) return;
  try {
    const [wMod, mMod] = await Promise.all([
      import(/* webpackMode: "eager" */ '../workers/klev-compute.worker.js?v=2.9.2-r286').catch(() => null),
      import(/* webpackMode: "eager" */ './wasm-math.js?v=2.9.2-r286').catch(() => null)
    ]);
    if (wMod) _workerKernelMod = wMod;
    if (mMod) {
      _wasmMathMod = mMod;
      if (typeof mMod.isWasmMathActive === 'function') {
        _bridgeStats.wasmActive = Boolean(mMod.isWasmMathActive());
      }
    }
  } catch (_e) {}

  if ((!_workerKernelMod || !_wasmMathMod) && typeof process !== 'undefined' && process.versions?.node) {
    try {
      const dynImport = Function('m', 'return import(m)');
      const fsMod = await dynImport('node:fs');
      const pathMod = await dynImport('node:path');
      const rootDir = process.cwd();
      const toDataUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');

      if (!_wasmMathMod) {
        const wasmPath = pathMod.resolve(rootDir, 'js/core/wasm-math.js');
        if (fsMod.existsSync(wasmPath)) {
          _wasmMathMod = await dynImport(toDataUrl(fsMod.readFileSync(wasmPath, 'utf8')));
          if (typeof _wasmMathMod?.isWasmMathActive === 'function') {
            _bridgeStats.wasmActive = Boolean(_wasmMathMod.isWasmMathActive());
          }
        }
      }

      if (!_workerKernelMod) {
        const workerPath = pathMod.resolve(rootDir, 'js/workers/klev-compute.worker.js');
        if (fsMod.existsSync(workerPath)) {
          _workerKernelMod = await dynImport(toDataUrl(fsMod.readFileSync(workerPath, 'utf8')));
        }
      }
    } catch (_e2) {}
  }
}

const _BLOB_WORKER_SOURCE = `
const WASM_BYTES = new Uint8Array([
  0,97,115,109,1,0,0,0,1,14,2,96,3,124,124,124,1,124,96,2,124,124,1,124,
  3,4,3,0,0,1,7,45,3,11,115,113,68,105,115,116,83,99,97,108,101,0,0,
  9,99,108,97,109,112,67,111,115,116,0,1,15,111,99,116,105,108,101,72,101,117,114,105,115,116,105,99,0,2,
  10,60,3,19,0,32,0,32,0,162,32,1,32,2,162,32,1,32,2,162,162,160,11,
  10,0,32,0,32,1,165,32,2,164,11,
  27,0,32,0,153,32,1,153,160,68,102,136,1,51,195,190,226,191,32,0,153,32,1,153,164,162,160,11
]);
let wasmActive = false;
try {
  if (typeof WebAssembly !== 'undefined' && WebAssembly.validate(WASM_BYTES)) {
    const inst = new WebAssembly.Instance(new WebAssembly.Module(WASM_BYTES));
    wasmActive = Boolean(inst && inst.exports);
  }
} catch (_e) {}

function fastHaversineKm(lat1, lon1, lat2, lon2) {
  const deg2rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * deg2rad;
  const dLon = (lon2 - lon1) * deg2rad;
  const sLat = Math.sin(dLat * 0.5);
  const sLon = Math.sin(dLon * 0.5);
  const a = sLat * sLat + Math.cos(lat1 * deg2rad) * Math.cos(lat2 * deg2rad) * sLon * sLon;
  return 6371.0 * 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
}

self.onmessage = function(ev) {
  const msg = ev.data || {};
  const id = msg.id;
  const type = String(msg.type || '').toUpperCase();
  const payload = msg.payload || {};
  const t0 = Date.now();
  if (type === 'PING') {
    self.postMessage({ id, type, ok: true, result: { pong: true, wasmActive }, durationMs: Date.now() - t0 });
    return;
  }
  if (type === 'BATCH_GEO_LOOKUP') {
    const lat = +payload.lat, lon = +payload.lon;
    const items = Array.isArray(payload.items) ? payload.items : [];
    const radiusKm = Number.isFinite(+payload.radiusKm) && +payload.radiusKm > 0 ? +payload.radiusKm : Infinity;
    const limit = Number.isFinite(+payload.limit) && +payload.limit > 0 ? (+payload.limit | 0) : 50;
    const ranked = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it) continue;
      const iLat = Array.isArray(it) ? +it[0] : +(it.lat ?? it.latitude);
      const iLon = Array.isArray(it) ? +it[1] : +(it.lon ?? it.lng ?? it.longitude);
      if (!Number.isFinite(iLat) || !Number.isFinite(iLon)) continue;
      const distKm = Number(fastHaversineKm(lat, lon, iLat, iLon).toFixed(4));
      if (distKm <= radiusKm) {
        ranked.push(Array.isArray(it) ? { lat: iLat, lon: iLon, item: it, distKm, distanceKm: distKm } : { ...it, distKm, distanceKm: distKm });
      }
    }
    ranked.sort((a, b) => a.distKm - b.distKm);
    self.postMessage({ id, type, ok: true, result: ranked.slice(0, limit), durationMs: Date.now() - t0 });
    return;
  }
  self.postMessage({ id, type, ok: false, delegateInline: true, durationMs: Date.now() - t0 });
};
`;

function _attachWorkerHandlers(w, modeName) {
  w.onmessage = (event) => {
    const data = event?.data || {};
    const pending = _pendingTasks.get(data.id);
    if (!pending) return;
    _pendingTasks.delete(data.id);
    clearTimeout(pending.timer);
    if (data.delegateInline) {
      pending.fallbackInline();
      return;
    }
    if (data.ok) {
      pending.resolve({
        ok: true,
        result: data.result,
        viaWorker: true,
        durationMs: typeof data.durationMs === 'number' ? data.durationMs : (Date.now() - pending.t0)
      });
    } else {
      pending.fallbackInline();
    }
  };
  w.onerror = () => {
    for (const [, pending] of _pendingTasks.entries()) {
      clearTimeout(pending.timer);
      pending.fallbackInline();
    }
    _pendingTasks.clear();
  };
  _workerInstance = w;
  _workerMode = modeName;
  return w;
}

export function createInlineWorker() {
  try {
    if (typeof Worker === 'function' && typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([_BLOB_WORKER_SOURCE], { type: 'application/javascript' });
      _workerBlobUrl = URL.createObjectURL(blob);
      const w = new Worker(_workerBlobUrl);
      return _attachWorkerHandlers(w, 'blob');
    }
  } catch (_e) {}
  _workerInstance = null;
  _workerMode = 'inline';
  return null;
}

export function ensureWorker() {
  if (_workerInitAttempted) return _workerInstance;
  _workerInitAttempted = true;

  if (typeof Worker !== 'function') {
    _workerMode = 'inline';
    return null;
  }

  // 1. Сначала загружаем полноценный внешний Web Worker ./js/workers/klev-compute.worker.js?v=2.9.2-r286 (с проверкой PING)
  try {
    const w = new Worker('./js/workers/klev-compute.worker.js?v=2.9.2-r286', { type: 'module' });
    _attachWorkerHandlers(w, 'script');
    try {
      w.postMessage({ id: 'klev_boot_ping', type: 'PING', payload: { echo: 'r267' } });
    } catch (_pingErr) {}
    return w;
  } catch (_e) {
    // 2. Fallback на createInlineWorker() только при ошибке создания внешнего воркера
    return createInlineWorker();
  }
}

function _initWorkerPoolIfPossible() {
  return ensureWorker();
}

/**
 * Локальный асинхронный диспетчер задач (фоллбэк при отсутствии Web Worker в Node.js или WebView).
 */
export async function executeComputeTaskInline(type, payload = {}) {
  const t0 = Date.now();
  await _ensureInlineKernelLoaded();
  const taskType = String(type || '').toUpperCase().trim();

  if (!_workerKernelMod || typeof _workerKernelMod.handleWorkerTask !== 'function') {
    throw new Error('Локальное вычислительное ядро не загружено');
  }

  const result = await _workerKernelMod.handleWorkerTask(taskType, payload);
  const durationMs = Date.now() - t0;
  _bridgeStats.tasksCompleted++;
  _bridgeStats.tasksInline++;
  _bridgeStats.lastTaskType = taskType;
  _bridgeStats.lastDurationMs = durationMs;

  return {
    ok: true,
    result,
    viaWorker: false,
    durationMs
  };
}

/**
 * Запускает вычислительную задачу через Web Worker с прозрачным фоллбэком на executeComputeTaskInline.
 */
export async function runComputeTask(type, payload = {}, options = {}) {
  const taskType = String(type || '').toUpperCase().trim();
  const timeoutMs = Number(options?.timeoutMs) > 0 ? Number(options.timeoutMs) : 12000;
  await _ensureInlineKernelLoaded();

  const worker = options?.forceInline ? null : ensureWorker();
  const canUseWorker = worker && (_workerMode === 'script' || taskType === 'PING' || taskType === 'BATCH_GEO_LOOKUP');

  if (canUseWorker) {
    const taskId = `klev_task_${++_taskSeq}_${Date.now()}`;
    const t0 = Date.now();
    return new Promise((resolve) => {
      const fallbackInline = () => {
        executeComputeTaskInline(taskType, payload)
          .then(resolve)
          .catch((err) => {
            _bridgeStats.tasksFailed++;
            resolve({
              ok: false,
              error: err?.message || String(err),
              result: null,
              viaWorker: false,
              durationMs: Date.now() - t0
            });
          });
      };

      const timer = setTimeout(() => {
        if (_pendingTasks.has(taskId)) {
          _pendingTasks.delete(taskId);
          fallbackInline();
        }
      }, timeoutMs);

      _pendingTasks.set(taskId, {
        t0,
        timer,
        fallbackInline,
        resolve: (res) => {
          _bridgeStats.tasksCompleted++;
          _bridgeStats.tasksViaWorker++;
          _bridgeStats.lastTaskType = taskType;
          _bridgeStats.lastDurationMs = res.durationMs;
          resolve(res);
        }
      });

      try {
        worker.postMessage({ id: taskId, type: taskType, payload });
      } catch (_postErr) {
        clearTimeout(timer);
        _pendingTasks.delete(taskId);
        fallbackInline();
      }
    });
  }

  try {
    return await executeComputeTaskInline(taskType, payload);
  } catch (err) {
    _bridgeStats.tasksFailed++;
    return {
      ok: false,
      error: err?.message || String(err),
      result: null,
      viaWorker: false,
      durationMs: 0
    };
  }
}

/**
 * Расчёт маршрута A* на сетке через вычислительный мост.
 */
export async function routeOnGridViaWorker(a, b, elements = [], options = {}) {
  const taskRes = await runComputeTask('GRID_ROUTE_A_STAR', {
    a,
    b,
    elements: Array.isArray(elements) ? elements : [],
    options: (options && typeof options === 'object') ? options : {}
  }, options);

  const route = taskRes?.result;
  if (route && typeof route === 'object' && Array.isArray(route.points)) {
    return {
      ...route,
      ok: true,
      result: route,
      viaWorker: Boolean(taskRes.viaWorker),
      durationMs: taskRes.durationMs || 0
    };
  }
  return {
    ok: false,
    result: null,
    points: [],
    viaWorker: Boolean(taskRes?.viaWorker),
    durationMs: taskRes?.durationMs || 0
  };
}

const _NON_CLONEABLE_OPTION_KEYS = new Set([
  'G',
  'grid',
  'costGrid',
  'queryOverpass',
  'getElements',
  'onProgress',
  'signal',
  'abortSignal'
]);

function _sanitizeCloneableValue(val, depth = 0) {
  if (val === null || val === undefined) return val;
  const t = typeof val;
  if (t === 'string' || t === 'number' || t === 'boolean') return val;
  if (t === 'function' || t === 'symbol') return undefined;
  if (typeof AbortSignal !== 'undefined' && val instanceof AbortSignal) return undefined;
  if (ArrayBuffer.isView(val) || val instanceof ArrayBuffer) return val;
  if (depth >= 8) return undefined;
  if (Array.isArray(val)) {
    const arr = [];
    for (let i = 0; i < val.length; i++) {
      const cleaned = _sanitizeCloneableValue(val[i], depth + 1);
      if (cleaned !== undefined) arr.push(cleaned);
    }
    return arr;
  }
  const proto = Object.getPrototypeOf(val);
  if (proto === Object.prototype || proto === null) {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (depth === 0 && _NON_CLONEABLE_OPTION_KEYS.has(k)) continue;
      const cleaned = _sanitizeCloneableValue(v, depth + 1);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  }
  return undefined;
}

/**
 * Расчёт маршрута A* на подготовленной сетке стоимости через фоновый Web Worker.
 */
export async function solvePreparedGridViaWorker(G, costGrid, startLL, goalLL, options = {}) {
  if (!G || !costGrid || !startLL || !goalLL) return null;

  const gridMeta = {
    lat0: G.lat0,
    lon0: G.lon0,
    minX: G.minX,
    minY: G.minY,
    maxX: G.maxX,
    maxY: G.maxY,
    cellM: G.cellM,
    cols: G.cols,
    rows: G.rows,
    directKm: G.directKm,
    bboxStr: G.bboxStr
  };

  const cleanOpts = (options && typeof options === 'object')
    ? (_sanitizeCloneableValue(options, 0) || {})
    : {};

  const taskRes = await runComputeTask(
    'SOLVE_PREPARED_GRID',
    { gridMeta, costGrid, startLL, goalLL, options: cleanOpts },
    { timeoutMs: options?.timeoutMs || 15000 }
  );

  const result = taskRes?.result;
  if (result && typeof result === 'object' && Array.isArray(result.points)) {
    return result;
  }
  return null;
}

/**
 * Трассировка и оценка водного лодочного маршрута через вычислительный мост.
 */
export async function traceBoatRouteViaWorker(startLat, startLon, endLat, endLon, elements = [], options = {}) {
  let payload;
  if (Array.isArray(startLat) && Array.isArray(startLon)) {
    payload = {
      startLat: +startLat[0],
      startLon: +startLat[1],
      endLat: +startLon[0],
      endLon: +startLon[1],
      elements: Array.isArray(endLat) ? endLat : [],
      options: (endLon && typeof endLon === 'object') ? endLon : {}
    };
  } else {
    payload = {
      startLat: +startLat,
      startLon: +startLon,
      endLat: +endLat,
      endLon: +endLon,
      elements: Array.isArray(elements) ? elements : [],
      options: (options && typeof options === 'object') ? options : {}
    };
  }

  const taskRes = await runComputeTask('BOAT_ROUTE_TRACE', payload, payload.options);
  const traced = taskRes?.result;
  if (traced && typeof traced === 'object') {
    return {
      ...traced,
      ok: traced.ok !== undefined ? Boolean(traced.ok) : Boolean(taskRes.ok),
      result: traced,
      viaWorker: Boolean(taskRes.viaWorker),
      durationMs: taskRes.durationMs || 0
    };
  }
  return {
    ok: false,
    result: null,
    points: [],
    waypoints: [],
    viaWorker: Boolean(taskRes?.viaWorker),
    durationMs: taskRes?.durationMs || 0
  };
}

/**
 * Разбор внешнего файла трека (.gpx, .gpx.bin, .kml, .geojson) через вычислительный мост.
 */
export async function parseExternalTrackViaWorker(rawText, fileName = '', options = {}) {
  const taskRes = await runComputeTask('PARSE_EXTERNAL_TRACK', {
    rawText,
    fileName,
    options: (options && typeof options === 'object') ? options : {}
  }, options);

  const track = taskRes?.result;
  if (track && typeof track === 'object' && Array.isArray(track.points)) {
    return {
      ...track,
      ok: true,
      result: track,
      viaWorker: Boolean(taskRes.viaWorker),
      durationMs: taskRes.durationMs || 0
    };
  }
  return null;
}

/**
 * Пакетный поиск ближайших гео-объектов / водоёмов через вычислительный мост.
 */
export async function batchGeoLookupViaWorker(lat, lon, items = [], radiusKm = Infinity, limit = 50, options = {}) {
  const taskRes = await runComputeTask('BATCH_GEO_LOOKUP', {
    lat,
    lon,
    items,
    radiusKm,
    limit
  }, options);
  return {
    ok: Boolean(taskRes?.ok),
    result: Array.isArray(taskRes?.result) ? taskRes.result : [],
    items: Array.isArray(taskRes?.result) ? taskRes.result : [],
    viaWorker: Boolean(taskRes?.viaWorker),
    durationMs: taskRes?.durationMs || 0
  };
}

/**
 * Возвращает диагностику вычислительного моста и статус Wasm-ядра.
 */
export function getComputeBridgeDiagnostics() {
  return {
    workerAvailable: Boolean(_workerInstance),
    workerMode: _workerMode,
    wasmActive: Boolean(_wasmMathMod?.isWasmMathActive ? _wasmMathMod.isWasmMathActive() : _bridgeStats.wasmActive),
    tasksCompleted: _bridgeStats.tasksCompleted,
    tasksViaWorker: _bridgeStats.tasksViaWorker,
    tasksInline: _bridgeStats.tasksInline,
    tasksFailed: _bridgeStats.tasksFailed,
    pendingTasks: _pendingTasks.size,
    lastTaskType: _bridgeStats.lastTaskType,
    lastDurationMs: _bridgeStats.lastDurationMs
  };
}
