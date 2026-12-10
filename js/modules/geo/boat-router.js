import {
  routeOnGrid,
  chooseGrid,
  buildCostGridFromElements,
  assembleRings,
  solveRouteOnPreparedGrid
} from './grid-router.js?v=2.9.2-r286';

const R = 6371000, D = Math.PI / 180;
const distM = (p, q) => {
  const dx = (q[1] - p[1]) * D * R * Math.cos((p[0] + q[0]) / 2 * D), dy = (q[0] - p[0]) * D * R;
  return Math.hypot(dx, dy);
};
const pathLen = (pts) => pts.reduce((s, p, i) => i ? s + distM(pts[i - 1], p) : 0, 0);

// Лестница расширения области: сначала быстро и точно, потом шире и грубее
export const LADDER = [
  { padRatio: 0.35, minPadM: 1200,  maxCells: 140000 },
  { padRatio: 1.2,  minPadM: 8000,  maxCells: 200000 },
  { padRatio: 3.0,  minPadM: 25000, maxCells: 260000 }
];

function _parseStartEndArgs(a0, a1, a2, a3, a4, a5) {
  if (a0 && typeof a0 === 'object' && !Array.isArray(a0) && Number.isFinite(+a0.startLat)) {
    return {
      startLat: +a0.startLat,
      startLon: +a0.startLon,
      endLat: +a0.endLat,
      endLon: +a0.endLon,
      elements: Array.isArray(a0.elements) ? a0.elements : (Array.isArray(a1) ? a1 : []),
      opts: (a0.options || a0.opts || (a1 && !Array.isArray(a1) ? a1 : {})) || {}
    };
  }
  if (Array.isArray(a0) && Array.isArray(a1)) {
    return {
      startLat: +a0[0],
      startLon: +a0[1],
      endLat: +a1[0],
      endLon: +a1[1],
      elements: Array.isArray(a2) ? a2 : [],
      opts: (a3 && typeof a3 === 'object' ? a3 : (a2 && !Array.isArray(a2) ? a2 : {})) || {}
    };
  }
  return {
    startLat: +a0,
    startLon: +a1,
    endLat: +a2,
    endLon: +a3,
    elements: Array.isArray(a4) ? a4 : [],
    opts: (a5 && typeof a5 === 'object' ? a5 : (a4 && !Array.isArray(a4) ? a4 : {})) || {}
  };
}

/**
 * Формирует ограничивающий коридор (BBox) для водного маршрута.
 */
export function buildWaterRouteCorridorBbox(startLat, startLon, endLat, endLon, padRatio = 0.35) {
  const la1 = +startLat;
  const lo1 = +startLon;
  const la2 = +endLat;
  const lo2 = +endLon;
  const G = chooseGrid([la1, lo1], [la2, lo2], Number(padRatio) || 0.35, 1200, 140000);
  const parts = G.bboxStr.split(',').map(Number);
  const south = parts[0];
  const west = parts[1];
  const north = parts[2];
  const east = parts[3];
  return {
    south,
    west,
    north,
    east,
    minLat: south,
    minLon: west,
    maxLat: north,
    maxLon: east,
    bbox: [south, west, north, east],
    bboxStr: G.bboxStr,
    distKm: G.directKm || Number((distM([la1, lo1], [la2, lo2]) / 1000).toFixed(3))
  };
}

/**
 * Запрашивает водные элементы OSM для коридора между точками старта и финиша.
 */
export async function fetchOsmWaterElements(startLat, startLon, endLat, endLon, opts = {}) {
  const { startLat: sLat, startLon: sLon, endLat: eLat, endLon: eLon, opts: o } =
    _parseStartEndArgs(startLat, startLon, endLat, endLon, null, opts);
  if (Array.isArray(o.elements) && o.elements.length > 0) {
    return o.elements;
  }
  const bboxInfo = buildWaterRouteCorridorBbox(sLat, sLon, eLat, eLon, o.padRatio ?? 0.35);
  const query = `[out:json][timeout:8];(way["waterway"~"^(river|stream|canal|fairway|riverbank|weir|dam|waterfall)$"](${bboxInfo.bboxStr});way["natural"="water"](${bboxInfo.bboxStr});relation["natural"="water"](${bboxInfo.bboxStr});way["landuse"="reservoir"](${bboxInfo.bboxStr});relation["landuse"="reservoir"](${bboxInfo.bboxStr});way["natural"~"^(sand|shoal|shingle|beach|mud|bare_rock)$"](${bboxInfo.bboxStr});relation["natural"~"^(sand|shoal|shingle|beach|mud)$"](${bboxInfo.bboxStr});way["place"~"^(island|islet)$"](${bboxInfo.bboxStr});relation["place"~"^(island|islet)$"](${bboxInfo.bboxStr}););out geom;`;

  if (typeof o.queryOverpass === 'function') {
    const data = await o.queryOverpass(query, o.timeoutMs || 5500);
    return Array.isArray(data?.elements) ? data.elements : (Array.isArray(data) ? data : []);
  }
  const fetchFn = o.fetchFn || (typeof fetch === 'function' ? fetch : null);
  if (!fetchFn) return [];
  try {
    const endpoint = o.endpoint || 'https://overpass-api.de/api/interpreter';
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: 'data=' + encodeURIComponent(query)
    });
    if (!res || !res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.elements) ? data.elements : [];
  } catch (_e) {
    return [];
  }
}

/**
 * Сшивает сегменты водных путей и собирает полигоны водоёмов/островов из элементов OSM.
 */
export function stitchWaterWays(elements = []) {
  const safeEls = Array.isArray(elements) ? elements : [];
  const waterPolygons = [];
  const islandPolygons = [];
  const rawWaySegs = [];
  const barriers = [];

  for (const el of safeEls) {
    if (!el || typeof el !== 'object') continue;
    const t = el.tags || {};
    const isWaterArea = t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || Boolean(t.water);

    if (t.waterway === 'weir' || t.waterway === 'dam' || t.waterway === 'waterfall') {
      if (Array.isArray(el.geometry) && el.geometry.length >= 2) {
        barriers.push(el.geometry.map(pt => [pt.lat, pt.lon]));
      } else if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
        barriers.push([[el.lat, el.lon]]);
      }
      continue;
    }

    if (isWaterArea) {
      if (el.type === 'relation' && Array.isArray(el.members)) {
        const outers = assembleRings(el.members, 'outer');
        const inners = assembleRings(el.members, 'inner');
        waterPolygons.push(...outers);
        islandPolygons.push(...inners);
      } else if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
        waterPolygons.push(el.geometry.map(pt => [pt.lat, pt.lon]));
      }
    } else if (
      t.place === 'island' ||
      t.place === 'islet' ||
      t.natural === 'sand' ||
      t.natural === 'shoal' ||
      t.natural === 'shingle' ||
      t.natural === 'beach' ||
      t.natural === 'mud' ||
      t.natural === 'bare_rock'
    ) {
      if (el.type === 'relation' && Array.isArray(el.members)) {
        islandPolygons.push(...assembleRings(el.members, 'outer'));
      } else if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
        islandPolygons.push(el.geometry.map(pt => [pt.lat, pt.lon]));
      }
    }

    if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2) {
      if (t.waterway === 'river' || t.waterway === 'canal' || t.waterway === 'stream' || t.waterway === 'fairway') {
        rawWaySegs.push(el.geometry.map(pt => [pt.lat, pt.lon]));
      }
    }
  }

  // Сшивание последовательных сегментов русел рек
  const waterLines = [];
  const segQueue = rawWaySegs.map(s => s.slice());
  const keyOf = (pt) => `${pt[0].toFixed(5)},${pt[1].toFixed(5)}`;
  while (segQueue.length > 0) {
    const cur = segQueue.shift();
    let changed = true;
    while (changed && segQueue.length > 0) {
      changed = false;
      const head = keyOf(cur[0]);
      const tail = keyOf(cur[cur.length - 1]);
      for (let i = 0; i < segQueue.length; i++) {
        const s = segQueue[i];
        const sHead = keyOf(s[0]);
        const sTail = keyOf(s[s.length - 1]);
        if (tail === sHead) {
          cur.push(...s.slice(1));
          segQueue.splice(i, 1);
          changed = true;
          break;
        }
        if (tail === sTail) {
          cur.push(...s.slice(0, -1).reverse());
          segQueue.splice(i, 1);
          changed = true;
          break;
        }
        if (head === sTail) {
          cur.unshift(...s.slice(0, -1));
          segQueue.splice(i, 1);
          changed = true;
          break;
        }
        if (head === sHead) {
          cur.unshift(...s.slice(1).reverse());
          segQueue.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    waterLines.push(cur);
  }

  return {
    waterPolygons,
    islandPolygons,
    waterLines,
    barriers,
    rings: waterPolygons,
    ways: waterLines
  };
}

function _pointInRingLL(lat, lon, ring) {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const p1 = ring[i];
    const p2 = ring[j];
    const y1 = Array.isArray(p1) ? p1[0] : p1.lat;
    const x1 = Array.isArray(p1) ? p1[1] : p1.lon;
    const y2 = Array.isArray(p2) ? p2[0] : p2.lat;
    const x2 = Array.isArray(p2) ? p2[1] : p2.lon;
    const intersect = ((y1 > lat) !== (y2 > lat)) && (lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1);
    if (intersect) inside = !inside;
  }
  return inside;
}

function _pointToSegMeters(pLat, pLon, aLat, aLon, bLat, bLon) {
  const cosLat = Math.cos(((aLat + bLat) * 0.5) * D);
  const px = (pLon - aLon) * D * R * cosLat;
  const py = (pLat - aLat) * D * R;
  const bx = (bLon - aLon) * D * R * cosLat;
  const by = (bLat - aLat) * D * R;
  const lenSq = bx * bx + by * by;
  const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, (px * bx + py * by) / lenSq)) : 0;
  return Math.hypot(px - t * bx, py - t * by);
}

/**
 * Проверяет, пересекает ли отрезок (lat1, lon1) -> (lat2, lon2) сушу или остров.
 */
export function isSegmentCrossingLand(lat1, lon1, lat2, lon2, waterPolygons = [], waterLines = [], corridorWidthM = 140) {
  let polys = [];
  let islands = [];
  let lines = [];

  if (waterPolygons && !Array.isArray(waterPolygons) && typeof waterPolygons === 'object') {
    polys = Array.isArray(waterPolygons.waterPolygons) ? waterPolygons.waterPolygons : [];
    islands = Array.isArray(waterPolygons.islandPolygons) ? waterPolygons.islandPolygons : [];
    lines = Array.isArray(waterPolygons.waterLines) ? waterPolygons.waterLines : [];
  } else if (Array.isArray(waterPolygons) && waterPolygons.length > 0 && waterPolygons[0]?.type) {
    const stitched = stitchWaterWays(waterPolygons);
    polys = stitched.waterPolygons;
    islands = stitched.islandPolygons;
    lines = stitched.waterLines;
  } else {
    polys = Array.isArray(waterPolygons) ? waterPolygons : [];
    lines = Array.isArray(waterLines) ? waterLines : [];
  }

  if (polys.length === 0 && lines.length === 0) return true;

  const segLenM = distM([lat1, lon1], [lat2, lon2]);
  const steps = Math.max(4, Math.min(80, Math.ceil(segLenM / 35)));
  const maxLineDist = Math.max(20, Number(corridorWidthM) || 140);

  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const la = lat1 + (lat2 - lat1) * t;
    const lo = lon1 + (lon2 - lon1) * t;

    for (const isl of islands) {
      if (_pointInRingLL(la, lo, isl)) return true;
    }

    let inWater = false;
    for (const poly of polys) {
      if (_pointInRingLL(la, lo, poly)) {
        inWater = true;
        break;
      }
    }
    if (inWater) continue;

    for (const line of lines) {
      if (!Array.isArray(line)) continue;
      for (let i = 0; i < line.length - 1; i++) {
        const pA = line[i];
        const pB = line[i + 1];
        const aLa = Array.isArray(pA) ? pA[0] : pA.lat;
        const aLo = Array.isArray(pA) ? pA[1] : pA.lon;
        const bLa = Array.isArray(pB) ? pB[0] : pB.lat;
        const bLo = Array.isArray(pB) ? pB[1] : pB.lon;
        if (_pointToSegMeters(la, lo, aLa, aLo, bLa, bLo) <= maxLineDist) {
          inWater = true;
          break;
        }
      }
      if (inWater) break;
    }

    if (!inWater) return true;
  }
  return false;
}

/**
 * Вычисляет путевые точки водного маршрута по руслу/акватории на основе OSM-элементов.
 */
export function computeRiverRouteWaypoints(startLat, startLon, endLat, endLon, elements = [], opts = {}) {
  const { startLat: sLat, startLon: sLon, endLat: eLat, endLon: eLon, elements: els, opts: o } =
    _parseStartEndArgs(startLat, startLon, endLat, endLon, elements, opts);
  const a = [sLat, sLon];
  const b = [eLat, eLon];
  if (!Number.isFinite(sLat) || !Number.isFinite(sLon) || !Number.isFinite(eLat) || !Number.isFinite(eLon)) {
    return [];
  }
  if (!Array.isArray(els) || els.length === 0) {
    return [a, b];
  }

  for (const step of LADDER) {
    const G = chooseGrid(a, b, o.padRatio ?? step.padRatio, o.minPadM ?? step.minPadM, o.maxCells ?? step.maxCells);
    const ringDiag = { unclosedRings: 0 };
    const grid = buildCostGridFromElements(G, els, 'boat', o.iceState || 'open_water', ringDiag);
    const solved = solveRouteOnPreparedGrid(G, grid, a, b, {
      ...o,
      mode: 'boat',
      elements: els,
      unclosedRings: ringDiag.unclosedRings
    });
    if (solved && Array.isArray(solved.points) && solved.points.length >= 2) {
      return solved.points;
    }
    if (o.padRatio !== undefined) break;
  }
  return [];
}

/**
 * Трассирует полный водный маршрут по массиву элементов OSM (синхронно).
 */
export function traceWaterRouteFromElements(startLat, startLon, endLat, endLon, elements = [], opts = {}) {
  const { startLat: sLat, startLon: sLon, endLat: eLat, endLon: eLon, elements: els, opts: o } =
    _parseStartEndArgs(startLat, startLon, endLat, endLon, elements, opts);
  const a = [sLat, sLon];
  const b = [eLat, eLon];
  if (!Number.isFinite(sLat) || !Number.isFinite(sLon) || !Number.isFinite(eLat) || !Number.isFinite(eLon)) {
    return {
      ok: false,
      reason: 'invalid_coords',
      mode: 'boat',
      points: [],
      waypoints: [],
      boatGaps: [],
      hasGaps: false,
      stats: { elements: 0 }
    };
  }

  if (Array.isArray(els) && els.length > 0) {
    for (const step of LADDER) {
      const G = chooseGrid(a, b, o.padRatio ?? step.padRatio, o.minPadM ?? step.minPadM, o.maxCells ?? step.maxCells);
      const ringDiag = { unclosedRings: 0 };
      const grid = buildCostGridFromElements(G, els, 'boat', o.iceState || 'open_water', ringDiag);
      const solved = solveRouteOnPreparedGrid(G, grid, a, b, {
        ...o,
        mode: 'boat',
        elements: els,
        unclosedRings: ringDiag.unclosedRings
      });
      if (solved && Array.isArray(solved.points) && solved.points.length >= 2) {
        const totalM = pathLen(solved.points);
        const distKm = Number((totalM / 1000).toFixed(3));
        return {
          ok: true,
          mode: 'boat',
          points: solved.points,
          waypoints: solved.points.map(pt => ({ lat: pt[0], lon: pt[1] })),
          distanceKm: distKm,
          waterKm: distKm,
          gapKm: 0,
          boatGaps: [],
          hasGaps: false,
          stats: solved.stats,
          warnings: solved.warnings || []
        };
      }
      if (o.padRatio !== undefined) break;
    }
  }

  const directKm = Number((distM(a, b) / 1000).toFixed(3));
  return {
    ok: false,
    reason: 'no_water_path',
    mode: 'boat',
    points: [a, b],
    waypoints: [{ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }],
    distanceKm: directKm,
    waterKm: 0,
    gapKm: directKm,
    boatGaps: [[0, 1]],
    hasGaps: true,
    stats: { elements: Array.isArray(els) ? els.length : 0 },
    warnings: ['Непрерывный водный путь по элементам OSM не найден.']
  };
}

/**
 * Асинхронная трассировка лодочного маршрута через фоновый мост compute-bridge.js.
 */
export async function traceWaterRouteAsync(startLat, startLon, endLat, endLon, elements = [], opts = {}) {
  const { startLat: sLat, startLon: sLon, endLat: eLat, endLon: eLon, elements: els, opts: o } =
    _parseStartEndArgs(startLat, startLon, endLat, endLon, elements, opts);

  let effectiveElements = els;
  if ((!Array.isArray(effectiveElements) || effectiveElements.length === 0) && (typeof o.queryOverpass === 'function' || typeof o.fetchFn === 'function')) {
    effectiveElements = await fetchOsmWaterElements(sLat, sLon, eLat, eLon, o);
  }

  try {
    let bridgeMod = await import(/* webpackMode: "eager" */ '../../core/compute-bridge.js?v=2.9.2-r286').catch(() => null);
    if (!bridgeMod && typeof process !== 'undefined' && process.versions?.node) {
      const dynImport = Function('m', 'return import(m)');
      const fsMod = await dynImport('node:fs');
      const pathMod = await dynImport('node:path');
      const bridgePath = pathMod.resolve(process.cwd(), 'js/core/compute-bridge.js');
      if (fsMod.existsSync(bridgePath)) {
        const src = fsMod.readFileSync(bridgePath, 'utf8');
        bridgeMod = await dynImport('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));
      }
    }
    if (bridgeMod?.traceBoatRouteViaWorker) {
      return await bridgeMod.traceBoatRouteViaWorker(sLat, sLon, eLat, eLon, effectiveElements, o);
    }
  } catch (_e) {}

  return traceWaterRouteFromElements(sLat, sLon, eLat, eLon, effectiveElements, o);
}

export async function routeBoatRobust(a, b, opts = {}) {
  const tStart = Date.now();
  const diag = {
    tries: [],
    el: 0,
    tSec: 0,
    cellM: 0,
    snapStartM: 0,
    snapGoalM: 0,
    unclosedRings: 0,
    refined: 0,
    keptCoarse: 0,
    demUsed: false,
    shoalPenalizedCells: 0,
    thalwegBoostedCells: 0,
    fromHydroCache: false
  };
  let coarse = null;
  for (let stepIdx = 0; stepIdx < LADDER.length; stepIdx++) {
    const step = LADDER[stepIdx];
    const dropIncompleteShared = stepIdx > 0 && Array.isArray(opts.elements) && opts.elements.length > 0;
    const stepOpts = stepIdx > 0
      ? { ...opts, ...step, ...(dropIncompleteShared ? { elements: undefined } : {}), offlineTilesOnly: true, tileNetworkBudgetMs: 0 }
      : { ...opts, ...step };
    const r = await routeOnGrid(a, b, 'boat', stepOpts);
    diag.tries.push({
      ...step,
      ok: !!r,
      cellM: r?.stats?.cellM,
      el: r?.stats?.elements || 0,
      fetchMs: r?.stats?.fetchMs || 0
    });
    if (r) {
      coarse = r;
      diag.el = r.stats?.elements || 0;
      diag.cellM = r.stats?.cellM || 0;
      diag.snapStartM = Math.round(r.stats?.snapStartM || 0);
      diag.snapGoalM = Math.round(r.stats?.snapGoalM || 0);
      diag.unclosedRings = r.stats?.unclosedRings || 0;
      diag.demUsed = Boolean(r.stats?.demUsed);
      diag.shoalPenalizedCells = Number(r.stats?.shoalPenalizedCells || 0);
      diag.thalwegBoostedCells = Number(r.stats?.thalwegBoostedCells || 0);
      diag.fromHydroCache = Boolean(r.stats?.fromHydroCache);
      break;
    }
  }
  if (!coarse) {
    diag.tSec = Number(((Date.now() - tStart) / 1000).toFixed(2));
    return { ok: false, reason: 'no_water_path', diag };
  }

  // Грубая сетка (>90 м) – уточняем участками по <=20 км вдоль найденного русла
  if (coarse.stats.cellM > 90 && pathLen(coarse.points) > 30000) {
    const pts = coarse.points, out = [pts[0]];
    let legStart = pts[0], legStartIdx = 0, acc = 0, refined = 0, kept = 0;
    for (let i = 1; i < pts.length; i++) {
      acc += distM(pts[i - 1], pts[i]);
      if (acc >= 20000 || i === pts.length - 1) {
        const leg = await routeOnGrid(legStart, pts[i], 'boat', { ...opts, elements: (Array.isArray(coarse.elements) && coarse.elements.length > 0) ? coarse.elements : opts.elements, padRatio: 0.35, minPadM: 1500, maxCells: 140000, offlineTilesOnly: true, tileNetworkBudgetMs: 0 });
        if (leg && leg.points.length >= 2) {
          out.push(...leg.points.slice(1));
          refined++;
        } else {
          out.push(...pts.slice(legStartIdx + 1, i + 1));
          kept++;
        }
        legStart = pts[i];
        legStartIdx = i;
        acc = 0;
      }
    }
    diag.refined = refined;
    diag.keptCoarse = kept;
    diag.tSec = Number(((Date.now() - tStart) / 1000).toFixed(2));
    return { ok: true, points: out, diag };
  }
  diag.tSec = Number(((Date.now() - tStart) / 1000).toFixed(2));
  return { ok: true, points: coarse.points, diag };
}
