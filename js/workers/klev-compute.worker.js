/**
 * Фоновый вычислительный Web Worker Клёв ПРО 2.0 (js/workers/klev-compute.worker.js)
 * Поддерживает задачи:
 * - 'PING'
 * - 'GRID_ROUTE_A_STAR'
 * - 'SOLVE_PREPARED_GRID'
 * - 'BOAT_ROUTE_TRACE'
 * - 'PARSE_EXTERNAL_TRACK'
 * - 'BATCH_GEO_LOOKUP'
 */

const _WASM_BYTES = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0,
  1, 14, 2, 96, 3, 124, 124, 124, 1, 124, 96, 2, 124, 124, 1, 124,
  3, 4, 3, 0, 0, 1,
  7, 45, 3,
  11, 115, 113, 68, 105, 115, 116, 83, 99, 97, 108, 101, 0, 0,
  9, 99, 108, 97, 109, 112, 67, 111, 115, 116, 0, 1,
  15, 111, 99, 116, 105, 108, 101, 72, 101, 117, 114, 105, 115, 116, 105, 99, 0, 2,
  10, 60, 3,
  19, 0, 32, 0, 32, 0, 162, 32, 1, 32, 2, 162, 32, 1, 32, 2, 162, 162, 160, 11,
  10, 0, 32, 0, 32, 1, 165, 32, 2, 164, 11,
  27, 0, 32, 0, 153, 32, 1, 153, 160, 68, 102, 136, 1, 51, 195, 190, 226, 191, 32, 0, 153, 32, 1, 153, 164, 162, 160, 11
]);

let _localWasmActive = false;
try {
  if (typeof WebAssembly !== 'undefined' && WebAssembly.validate(_WASM_BYTES)) {
    const inst = new WebAssembly.Instance(new WebAssembly.Module(_WASM_BYTES));
    _localWasmActive = Boolean(inst && inst.exports && typeof inst.exports.octileHeuristic === 'function');
  }
} catch (_e) {
  _localWasmActive = false;
}

function _fallbackIsWasmMathActive() {
  return _localWasmActive;
}

function _fallbackFastHaversineKm(lat1, lon1, lat2, lon2) {
  const la1 = +lat1;
  const lo1 = +lon1;
  const la2 = +lat2;
  const lo2 = +lon2;
  if (!Number.isFinite(la1) || !Number.isFinite(lo1) || !Number.isFinite(la2) || !Number.isFinite(lo2)) return 0;
  const deg2rad = Math.PI / 180;
  const dLat = (la2 - la1) * deg2rad;
  const dLon = (lo2 - lo1) * deg2rad;
  const sLat = Math.sin(dLat * 0.5);
  const sLon = Math.sin(dLon * 0.5);
  const a = sLat * sLat + Math.cos(la1 * deg2rad) * Math.cos(la2 * deg2rad) * sLon * sLon;
  return 6371.0 * 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
}

let isWasmMathActive = _fallbackIsWasmMathActive;
let fastHaversineKm = _fallbackFastHaversineKm;
let chooseGrid = null;
let makeProj = null;
let buildCostGridFromElements = null;
let solveRouteOnPreparedGrid = null;
let routeOnGrid = null;
let traceWaterRouteFromElements = null;
let evaluateRouteSegments = null;
let parseTrackFromExternalFileText = null;

let _modulesLoaded = false;
let _modulesLoadPromise = null;

async function _loadCoreModules() {
  if (_modulesLoaded) return;
  if (_modulesLoadPromise) return _modulesLoadPromise;

  _modulesLoadPromise = (async () => {
    try {
      const wasmMod = await import(/* webpackMode: "eager" */ '../core/wasm-math.js?v=2.9.2-r286').catch(() => null);
      const gridMod = await import(/* webpackMode: "eager" */ '../modules/geo/grid-router.js?v=2.9.2-r286').catch(() => null);
      const boatMod = await import(/* webpackMode: "eager" */ '../modules/geo/boat-router.js?v=2.9.2-r286').catch(() => null);
      const routingMod = await import(/* webpackMode: "eager" */ '../modules/geo/geo.routing.js?v=2.9.2-r286').catch(() => null);

      if (wasmMod?.isWasmMathActive) isWasmMathActive = wasmMod.isWasmMathActive;
      if (wasmMod?.fastHaversineKm) fastHaversineKm = wasmMod.fastHaversineKm;
      if (gridMod?.chooseGrid) chooseGrid = gridMod.chooseGrid;
      if (gridMod?.makeProj) makeProj = gridMod.makeProj;
      if (gridMod?.buildCostGridFromElements) buildCostGridFromElements = gridMod.buildCostGridFromElements;
      if (gridMod?.solveRouteOnPreparedGrid) solveRouteOnPreparedGrid = gridMod.solveRouteOnPreparedGrid;
      if (gridMod?.routeOnGrid) routeOnGrid = gridMod.routeOnGrid;
      if (boatMod?.traceWaterRouteFromElements) traceWaterRouteFromElements = boatMod.traceWaterRouteFromElements;
      if (routingMod?.evaluateRouteSegments) evaluateRouteSegments = routingMod.evaluateRouteSegments;
      if (routingMod?.parseTrackFromExternalFileText) parseTrackFromExternalFileText = routingMod.parseTrackFromExternalFileText;
    } catch (_e) {}

    if ((!chooseGrid || !makeProj || !solveRouteOnPreparedGrid || !traceWaterRouteFromElements || !parseTrackFromExternalFileText) &&
        typeof process !== 'undefined' && process.versions?.node) {
      try {
        const dynImport = Function('m', 'return import(m)');
        const fsMod = await dynImport('node:fs');
        const pathMod = await dynImport('node:path');
        const rootDir = process.cwd();
        const toDataUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');

        const wasmPath = pathMod.resolve(rootDir, 'js/core/wasm-math.js');
        if (fsMod.existsSync(wasmPath)) {
          const wasmMod = await dynImport(toDataUrl(fsMod.readFileSync(wasmPath, 'utf8')));
          if (wasmMod?.isWasmMathActive) isWasmMathActive = wasmMod.isWasmMathActive;
          if (wasmMod?.fastHaversineKm) fastHaversineKm = wasmMod.fastHaversineKm;
        }

        const gridPath = pathMod.resolve(rootDir, 'js/modules/geo/grid-router.js');
        let gridUrl = null;
        if (fsMod.existsSync(gridPath)) {
          const gridSrc = fsMod.readFileSync(gridPath, 'utf8');
          gridUrl = toDataUrl(gridSrc);
          const gridMod = await dynImport(gridUrl);
          if (gridMod?.chooseGrid) chooseGrid = gridMod.chooseGrid;
          if (gridMod?.makeProj) makeProj = gridMod.makeProj;
          if (gridMod?.buildCostGridFromElements) buildCostGridFromElements = gridMod.buildCostGridFromElements;
          if (gridMod?.solveRouteOnPreparedGrid) solveRouteOnPreparedGrid = gridMod.solveRouteOnPreparedGrid;
          if (gridMod?.routeOnGrid) routeOnGrid = gridMod.routeOnGrid;
        }

        const boatPath = pathMod.resolve(rootDir, 'js/modules/geo/boat-router.js');
        if (fsMod.existsSync(boatPath) && gridUrl) {
          const boatSrc = fsMod.readFileSync(boatPath, 'utf8')
            .replace(/from\s+['"]\.\/grid-router\.js(?:\?[^'"]*)?['"]/g, `from '${gridUrl}'`);
          const boatMod = await dynImport(toDataUrl(boatSrc));
          if (boatMod?.traceWaterRouteFromElements) traceWaterRouteFromElements = boatMod.traceWaterRouteFromElements;
        }

        const routingPath = pathMod.resolve(rootDir, 'js/modules/geo/geo.routing.js');
        if (fsMod.existsSync(routingPath)) {
          const eventsStubUrl = toDataUrl('export function safeModuleRun(_tag, fn, fb) { try { return fn(); } catch (_e) { return fb; } }');
          const routingSrc = fsMod.readFileSync(routingPath, 'utf8')
            .replace(/from\s+['"]\.\.\/\.\.\/core\/events\.js(?:\?[^'"]*)?['"]/g, `from '${eventsStubUrl}'`);
          const routingMod = await dynImport(toDataUrl(routingSrc));
          if (routingMod?.evaluateRouteSegments) evaluateRouteSegments = routingMod.evaluateRouteSegments;
          if (routingMod?.parseTrackFromExternalFileText) parseTrackFromExternalFileText = routingMod.parseTrackFromExternalFileText;
        }
      } catch (_e2) {}
    }

    _modulesLoaded = true;
  })();

  return _modulesLoadPromise;
}

function _executeBatchGeoLookup(payload = {}) {
  const lat = +payload.lat;
  const lon = +payload.lon;
  const items = Array.isArray(payload.items) ? payload.items : [];
  const radiusKm = Number.isFinite(+payload.radiusKm) && +payload.radiusKm > 0 ? +payload.radiusKm : Infinity;
  const limit = Number.isFinite(+payload.limit) && +payload.limit > 0 ? (+payload.limit | 0) : 50;

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || items.length === 0) {
    return [];
  }

  const ranked = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;
    let iLat = NaN;
    let iLon = NaN;
    if (Array.isArray(item)) {
      iLat = +item[0];
      iLon = +item[1];
    } else if (typeof item === 'object') {
      iLat = +(item.lat ?? item.latitude ?? (Array.isArray(item.coords) ? item.coords[0] : NaN));
      iLon = +(item.lon ?? item.lng ?? item.longitude ?? (Array.isArray(item.coords) ? item.coords[1] : NaN));
    }
    if (!Number.isFinite(iLat) || !Number.isFinite(iLon)) continue;
    const distKm = Number(fastHaversineKm(lat, lon, iLat, iLon).toFixed(4));
    if (distKm <= radiusKm) {
      if (Array.isArray(item)) {
        ranked.push({ lat: iLat, lon: iLon, item, distKm, distanceKm: distKm });
      } else {
        ranked.push({ ...item, distKm, distanceKm: distKm });
      }
    }
  }

  ranked.sort((a, b) => a.distKm - b.distKm);
  return ranked.slice(0, limit);
}

/**
 * Выполняет вычислительную задачу воркера.
 */
export async function handleWorkerTask(type, payload = {}) {
  await _loadCoreModules();
  const taskType = String(type || '').toUpperCase().trim();

  if (taskType === 'PING') {
    return {
      pong: true,
      wasmActive: Boolean(isWasmMathActive())
    };
  }

  if (taskType === 'GRID_ROUTE_A_STAR') {
    const a = payload.a || payload.startLL || [payload.startLat, payload.startLon];
    const b = payload.b || payload.goalLL || [payload.endLat, payload.endLon];
    const elements = Array.isArray(payload.elements) ? payload.elements : [];
    const options = (payload.options && typeof payload.options === 'object') ? payload.options : {};
    const mode = options.mode || payload.mode || 'boat';
    const iceState = options.iceState || payload.iceState || 'open_water';
    const padRatio = options.padRatio ?? (mode === 'boat' ? 0.35 : 0.30);
    const minPadM = options.minPadM ?? 1200;
    const maxCells = options.maxCells ?? 140000;

    if (!chooseGrid || !buildCostGridFromElements || !routeOnGrid) {
      throw new Error('Модуль grid-router не инициализирован в воркере');
    }

    const G = chooseGrid(a, b, padRatio, minPadM, maxCells);
    const ringDiag = { unclosedRings: 0 };
    const costGrid = buildCostGridFromElements(G, elements, mode, iceState, ringDiag);
    const route = await routeOnGrid(G, costGrid, a, b, {
      ...options,
      mode,
      iceState,
      elements,
      unclosedRings: ringDiag.unclosedRings
    });
    return route;
  }

  if (taskType === 'SOLVE_PREPARED_GRID') {
    const { gridMeta, costGrid, startLL, goalLL, options } = payload || {};
    if (!makeProj || !solveRouteOnPreparedGrid) {
      throw new Error('Модуль grid-router (makeProj / solveRouteOnPreparedGrid) не инициализирован в воркере');
    }
    if (!gridMeta || typeof gridMeta !== 'object' || !costGrid) {
      throw new Error('Некорректные параметры gridMeta или costGrid для SOLVE_PREPARED_GRID');
    }

    const lat0 = Number(gridMeta.lat0) || 0;
    const lon0 = Number(gridMeta.lon0) || 0;
    const minX = Number(gridMeta.minX) || 0;
    const minY = Number(gridMeta.minY) || 0;
    const maxX = Number(gridMeta.maxX) || 0;
    const maxY = Number(gridMeta.maxY) || 0;
    const cellM = Number(gridMeta.cellM) || 28;
    const cols = Number(gridMeta.cols) || 0;
    const rows = Number(gridMeta.rows) || 0;
    const directKm = Number(gridMeta.directKm) || 0;
    const bboxStr = String(gridMeta.bboxStr || '');
    const proj = makeProj(lat0, lon0);

    const G = {
      proj,
      lat0,
      lon0,
      minX,
      minY,
      maxX,
      maxY,
      cellM,
      cols,
      rows,
      directKm,
      bboxStr,
      toCell(lat, lon) {
        const [x, y] = proj.toM(lat, lon);
        const cx = Math.max(0, Math.min(cols - 1, Math.floor((x - minX) / cellM)));
        const cy = Math.max(0, Math.min(rows - 1, Math.floor((y - minY) / cellM)));
        return [cx, cy];
      },
      toLatLon(cx, cy) {
        const x = minX + (cx + 0.5) * cellM;
        const y = minY + (cy + 0.5) * cellM;
        return proj.toLL(x, y);
      }
    };

    let floatGrid;
    if (costGrid instanceof Float32Array) {
      floatGrid = costGrid;
    } else if (costGrid instanceof ArrayBuffer) {
      floatGrid = new Float32Array(costGrid);
    } else if (ArrayBuffer.isView(costGrid)) {
      floatGrid = new Float32Array(costGrid);
    } else if (Array.isArray(costGrid)) {
      floatGrid = Float32Array.from(costGrid);
    } else {
      throw new Error('Неподдерживаемый формат costGrid для SOLVE_PREPARED_GRID');
    }

    return solveRouteOnPreparedGrid(G, floatGrid, startLL, goalLL, (options && typeof options === 'object') ? options : {});
  }

  if (taskType === 'BOAT_ROUTE_TRACE') {
    const startLat = +(payload.startLat ?? (Array.isArray(payload.a) ? payload.a[0] : NaN));
    const startLon = +(payload.startLon ?? (Array.isArray(payload.a) ? payload.a[1] : NaN));
    const endLat = +(payload.endLat ?? (Array.isArray(payload.b) ? payload.b[0] : NaN));
    const endLon = +(payload.endLon ?? (Array.isArray(payload.b) ? payload.b[1] : NaN));
    const elements = Array.isArray(payload.elements) ? payload.elements : [];
    const options = (payload.options && typeof payload.options === 'object') ? payload.options : {};

    if (!traceWaterRouteFromElements || !evaluateRouteSegments) {
      throw new Error('Модули boat-router / geo.routing не инициализированы в воркере');
    }

    const traced = traceWaterRouteFromElements(startLat, startLon, endLat, endLon, elements, options);
    const evaluation = evaluateRouteSegments(traced?.points || [], 'boat', traced?.boatGaps || []);
    return {
      ...traced,
      ...evaluation,
      evaluation
    };
  }

  if (taskType === 'PARSE_EXTERNAL_TRACK') {
    const rawText = payload.rawText ?? payload.fileText ?? payload.text ?? '';
    const fileName = payload.fileName ?? '';
    if (!parseTrackFromExternalFileText) {
      throw new Error('Модуль geo.routing (parseTrackFromExternalFileText) не инициализирован в воркере');
    }
    return parseTrackFromExternalFileText(rawText, fileName);
  }

  if (taskType === 'BATCH_GEO_LOOKUP') {
    return _executeBatchGeoLookup(payload);
  }

  throw new Error(`Неизвестный тип вычислительной задачи: ${taskType}`);
}

export async function onWorkerMessage(event) {
  const msg = event?.data || event || {};
  const id = msg.id ?? msg.taskId ?? null;
  const type = msg.type ?? msg.task ?? '';
  const payload = msg.payload ?? msg.data ?? {};
  const t0 = Date.now();

  try {
    const result = await handleWorkerTask(type, payload);
    const response = {
      id,
      type,
      ok: true,
      result,
      durationMs: Date.now() - t0
    };
    if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
      self.postMessage(response);
    }
    return response;
  } catch (err) {
    const errResponse = {
      id,
      type,
      ok: false,
      error: err?.message || String(err),
      result: null,
      durationMs: Date.now() - t0
    };
    if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
      self.postMessage(errResponse);
    }
    return errResponse;
  }
}

if (typeof self !== 'undefined') {
  self.onmessage = onWorkerMessage;
}
