// ============================================================================
// Клёв ПРО 2.0 — Подсистема умного роутинга (слипы, Overpass, WaterNavMesh, OSRM)
// Вынесено из js/modules/geo/geo.module.js в v2.9.3 r337 (P2 Part 6)
// ============================================================================

import { events } from '../../core/events.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { triggerHaptic, RELAY_WORKER_URL } from '../../core/telegram.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { escapeHtml, showToast, openModal, closeModal } from '../../ui/components.js?v=2.9.2-r286';
import { routeOnGrid, routeOnGridAsync } from './grid-router.js?v=2.9.2-r286';
import { routeBoatRobust } from './boat-router.js?v=2.9.2-r286';
import { calcHaversineKm, evaluateRouteSegments } from './geo.routing.js?v=2.9.2-r286';
import { normalizeSpotCatKey } from './geo.overlays.js?v=2.9.2-r286';
import { speakRouteGuidanceRu } from './geo.tts.js?v=2.9.2-r286';
import {
  BUILTIN_RIVER_ISLANDS,
  densifyWayGeometry as _densifyWayGeometry,
  isPointInPolygonRing as _isPointInPolygonRing,
  segmentsStrictlyIntersect as _segmentsStrictlyIntersect,
  doesSegmentIntersectPolygonRing as _doesSegmentIntersectPolygonRing,
  minDistToRingKm as _minDistToRingKm,
  pruneRouteSpursAndLoops as _pruneRouteSpursAndLoops,
  formatExactRouteDistanceRu,
  getTransportRouteSurfaceHint
} from './geo.geometry.js?v=2.9.3-r334';
import { isOfflineMapTestModeActive } from './geo.offline-manager.js?v=2.9.3-r335';
import { getCachedWaterElementsForBbox } from './geo.dem-sampler.js?v=2.9.3-r335';
import {
  getLiveGpsFix,
  getTrueUserGpsCoords,
  acquireFreshHighAccuracyGpsFix,
  formatSpokenRouteDistanceRu,
  _renderTrackDirectionArrowsOnLayer,
  _activatePhase3GuidanceFromBuiltRoute
} from './geo.phase3-tracks.js?v=2.9.3-r336';

let _host = null;
export function bindSmartRouterHost(hostApi) {
  _host = hostApi;
}

export function getArcRouteBuildState() {
  return _arcRouteBuildState;
}

function _getBuiltinRiverWaysNear(minLat, minLon, maxLat, maxLon) {
  return _host.BUILTIN_RIVER_HYDRO_WAYS.filter(w =>
    w.pts.some(p => p[0] >= minLat - 0.35 && p[0] <= maxLat + 0.35 && p[1] >= minLon - 0.55 && p[1] <= maxLon + 0.55)
  );
}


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
  if (!_host._map3dCtrl || typeof _host._map3dCtrl.extractVisibleWaterElements !== 'function') return null;
  try {
    const els = _host._map3dCtrl.extractVisibleWaterElements({ south: swLat, west: swLon, north: neLat, east: neLon });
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
  if (!_host._map3dCtrl || typeof _host._map3dCtrl.extractVisibleTerrainElements !== 'function') return null;
  try {
    const els = _host._map3dCtrl.extractVisibleTerrainElements({ south: swLat, west: swLon, north: neLat, east: neLon });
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

  if (!isOfflineMapTestModeActive() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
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

export async function _queryOverpassJson(queryStr, timeoutMs = 9500) {
  if (isOfflineMapTestModeActive() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
  if (_host._activeRouteAbortCtrl && _host._activeRouteAbortCtrl.signal?.aborted) return null;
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
    if (_host._activeRouteAbortCtrl && _host._activeRouteAbortCtrl.signal?.aborted) return null;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const onParentAbort = () => { try { ctrl?.abort(); } catch (_e) {} };
    if (_host._activeRouteAbortCtrl?.signal) {
      _host._activeRouteAbortCtrl.signal.addEventListener('abort', onParentAbort, { once: true });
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
      if (_host._activeRouteAbortCtrl?.signal) {
        try { _host._activeRouteAbortCtrl.signal.removeEventListener('abort', onParentAbort); } catch (_e) {}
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
  if (isOfflineMapTestModeActive() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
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
        if (secGeo) _host.render(secGeo);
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
export async function fetchStrictRiverWaysForMapBounds(lat, lon) {
  const key = `${Number(lat).toFixed(1)}_${Number(lon).toFixed(1)}`;
  if (_host._osmRiverWaysCache.has(key)) return _host._osmRiverWaysCache.get(key);
  try {
    const rawSaved = localStorage.getItem(`klev_osm_river_ways_${key}`);
    if (rawSaved) {
      const parsed = JSON.parse(rawSaved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        _host._osmRiverWaysCache.set(key, parsed);
        return parsed;
      }
    }
  } catch (_e) {}

  // Записываем пустой массив в кэш до сетевого запроса, чтобы исключить повторный цикл и не рисовать прямые синтетические линии
  _host._osmRiverWaysCache.set(key, []);

  if (_osmRiverInFlightByKey.has(key) || isOfflineMapTestModeActive() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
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
      _host._osmRiverWaysCache.set(key, ways);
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

export function renderStrictRiverFlowArrowsOnMap(allowNetworkFetch = true) {
  if (!_host.mapInstance || typeof L === 'undefined') return;
  if (!_host._riverArrowsLayerGroup || _host._riverArrowsLayerGroup._map !== _host.mapInstance) {
    _host._riverArrowsLayerGroup = L.layerGroup().addTo(_host.mapInstance);
  } else {
    _host._riverArrowsLayerGroup.clearLayers();
  }
  if (!_host._arcRiverFlowEnabled || !_host.isMobileOrTabletMapMode() || !_host._isMap3dActive()) return;
  const zoom = typeof _host.mapInstance.getZoom === 'function' ? _host.mapInstance.getZoom() : 10;
  if (zoom < 11) return;

  const center = _host.mapInstance.getCenter();
  const key = `${Number(center.lat).toFixed(1)}_${Number(center.lng).toFixed(1)}`;
  const cachedWays = _host._osmRiverWaysCache.get(key);
  if (!cachedWays) {
    if (allowNetworkFetch) {
      fetchStrictRiverWaysForMapBounds(center.lat, center.lng).then((ways) => {
        if (ways && ways.length > 0 && _host.mapInstance) {
          renderStrictRiverFlowArrowsOnMap(false);
        }
      }).catch(() => {});
    }
    return;
  }

  const bounds = typeof _host.mapInstance.getBounds === 'function' ? _host.mapInstance.getBounds() : null;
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
      _host._riverArrowsLayerGroup.addLayer(arrowMarker);
      arrowsAdded++;
    }
  }
}

// Отрисовка черновика точек маршрута и построенного маршрута с цветовой индикацией способа передвижения
export function renderArcRouteDraftAndActiveOnMap() {
  _host._syncMap3dIfActive();
  if (!_host.mapInstance || typeof L === 'undefined') return;
  if (!_host._arcRouteDraftLayerGroup || _host._arcRouteDraftLayerGroup._map !== _host.mapInstance) {
    _host._arcRouteDraftLayerGroup = L.layerGroup().addTo(_host.mapInstance);
  } else {
    _host._arcRouteDraftLayerGroup.clearLayers();
  }

  // 1. В режиме «Маршрут по точкам» до нажатия «Закончить и построить маршрут» точки НЕ соединяются!
  if (_host._arcRouteBuilderMode === 'waypoints' && _host._arcWaypointsDraft.length > 0) {
    _host._arcWaypointsDraft.forEach((pt, idx) => {
      const m = L.marker([pt.lat, pt.lon], {
        icon: L.divIcon({
          className: 'klev-arc-wp-pin',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          html: `<div class="klev-map-pin-rot-inner" style="transform:rotate(${(-_host._mapRotCur).toFixed(2)}deg);width:24px;height:24px;border-radius:999px;background:#0ea5e9;border:2px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.55);">${idx + 1}</div>`
        })
      });
      _host._arcRouteDraftLayerGroup.addLayer(m);
    });
  }

  // 2. В режиме «Нарисовать пальцем» показываем нарисованные мазки непосредственно на карте
  if (_host._arcRouteBuilderMode === 'freehand' && _host._arcFreehandStrokes.length > 0) {
    _host._arcFreehandStrokes.forEach((stroke) => {
      if (Array.isArray(stroke) && stroke.length >= 2) {
        const poly = L.polyline(stroke, {
          color: '#38bdf8',
          weight: 4.5,
          opacity: 0.92,
          dashArray: '6, 5'
        });
        _host._arcRouteDraftLayerGroup.addLayer(poly);
      }
    });
  }

  const _slice2dRemainingPts = (rawPts, liveCoord, minIdx = 0) => {
    if (!Array.isArray(rawPts) || rawPts.length < 2 || !Array.isArray(liveCoord)) return { pts: rawPts, seg: minIdx };
    const uLat = Number(liveCoord[0]), uLon = Number(liveCoord[1]);
    if (!Number.isFinite(uLat) || !Number.isFinite(uLon)) return { pts: rawPts, seg: minIdx };
    const cosLat = Math.max(0.15, Math.cos((uLat * Math.PI) / 180));
    const startI = Math.max(0, Math.min(rawPts.length - 2, Number(minIdx) || 0));
    let bestI = startI, bestDSq = Infinity, bestLat = uLat, bestLon = uLon;
    for (let i = Math.max(0, startI - 3); i < rawPts.length - 1; i++) {
      const a = rawPts[i], b = rawPts[i + 1];
      if (!a || !b) continue;
      const ax = (a[1] - uLon) * cosLat * 111320, ay = (a[0] - uLat) * 111320;
      const bx = (b[1] - uLon) * cosLat * 111320, by = (b[0] - uLat) * 111320;
      const dx = bx - ax, dy = by - ay, lenSq = dx * dx + dy * dy;
      let t = lenSq > 1e-6 ? (-(ax * dx + ay * dy) / lenSq) : 0;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const px = ax + dx * t, py = ay + dy * t;
      const dSq = px * px + py * py;
      if (dSq < bestDSq) {
        bestDSq = dSq; bestI = i;
        bestLat = a[0] + (b[0] - a[0]) * t;
        bestLon = a[1] + (b[1] - a[1]) * t;
      }
    }
    if (Math.sqrt(bestDSq) > 260) return { pts: rawPts, seg: startI };
    const nextI = Math.max(startI, bestI);
    const tail = rawPts.slice(nextI + 1);
    return { seg: nextI, pts: tail.length ? [[bestLat, bestLon], ...tail] : [[bestLat, bestLon], rawPts[rawPts.length - 1]] };
  };

  // 3. Построенный маршрут (с мгновенным обновлением при смене способа передвижения!)
  if (_host._arcBuiltRoute && Array.isArray(_host._arcBuiltRoute.points) && _host._arcBuiltRoute.points.length >= 2) {
    // 3a. Мультимодальный участок на авто (синий) + маркер слипа (бирюзовый)
    if (_host._arcBuiltRoute.multimodal && Array.isArray(_host._arcBuiltRoute.multimodal.roadPoints) && _host._arcBuiltRoute.multimodal.roadPoints.length >= 2) {
      const rPts = _host._arcBuiltRoute.multimodal.roadPoints;
      _host._arcRouteDraftLayerGroup.addLayer(L.polyline(rPts, {
        color: '#0f172a',
        weight: 9.0,
        opacity: 0.88,
        lineJoin: 'round',
        lineCap: 'round'
      }));
      _host._arcRouteDraftLayerGroup.addLayer(L.polyline(rPts, {
        color: '#2563eb',
        weight: 5.4,
        opacity: 1.0,
        lineJoin: 'round',
        lineCap: 'round'
      }));
      _renderTrackDirectionArrowsOnLayer(rPts, _host._arcRouteDraftLayerGroup, '#2563eb');
      const sl = _host._arcBuiltRoute.multimodal.slipway;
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
        _host._arcRouteDraftLayerGroup.addLayer(slipMarker);
      }
    }
    const tr = _host._arcBuiltRoute.transport || _host._arcTransportMode || 'car';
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
    let pts = _host._arcBuiltRoute.points;
    if (_host._arcBuiltRoute.started && Array.isArray(_host._arcBuiltRoute.liveProgressCoord)) {
      const sl = _slice2dRemainingPts(pts, _host._arcBuiltRoute.liveProgressCoord, _host._arcBuiltRoute._live2dSegIdx || 0);
      _host._arcBuiltRoute._live2dSegIdx = sl.seg;
      pts = sl.pts;
    }
    const boatGaps = (tr === 'boat' && Array.isArray(_host._arcBuiltRoute.boatGaps)) ? _host._arcBuiltRoute.boatGaps : [];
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
          _host._arcRouteDraftLayerGroup.addLayer(gapLine);
        }
      }
      let curRun = [];
      for (let i = 0; i < pts.length - 1; i++) {
        if (gapSegSet.has(i)) {
          if (curRun.length >= 2) {
            _host._arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, casingOpts));
            _host._arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, lineOpts));
          }
          curRun = [];
        } else {
          if (curRun.length === 0) curRun.push(pts[i]);
          curRun.push(pts[i + 1]);
        }
      }
      if (curRun.length >= 2) {
        _host._arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, casingOpts));
        _host._arcRouteDraftLayerGroup.addLayer(L.polyline(curRun, lineOpts));
      }
    } else {
      _host._arcRouteDraftLayerGroup.addLayer(L.polyline(pts, casingOpts));
      const line = L.polyline(pts, lineOpts);
      _host._arcRouteDraftLayerGroup.addLayer(line);
    }

    _renderTrackDirectionArrowsOnLayer(pts, _host._arcRouteDraftLayerGroup, col);

    const trkTitle = _host._arcBuiltRoute.title || _host._arcBuiltRoute.destTitle || 'Маршрут';
    const hasApproach = Boolean(_host._arcBuiltRoute.hasApproachToTrackStart && Number(_host._arcBuiltRoute.trackStartVertexIdx) > 0);
    const startPt = _host._arcBuiltRoute.points[0];
    const endPt = _host._arcBuiltRoute.points[_host._arcBuiltRoute.points.length - 1];
    if (startPt && Number.isFinite(startPt[0]) && Number.isFinite(startPt[1])) {
      const startMarker = L.marker(startPt, {
        icon: L.divIcon({
          className: 'klev-arc-start-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="${hasApproach ? 'Старт от вашего GPS' : 'Старт (А)'}" style="transform:rotate(${(-_host._mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:var(--good);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">${hasApproach ? 'GPS' : 'А'}</div>`
        })
      }).bindPopup(
        `<b>${hasApproach ? 'Старт подхода (Мой GPS)' : 'Старт (А)'}:</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${startPt[0].toFixed(5)}°N, ${startPt[1].toFixed(5)}°E</code>`
      );
      _host._arcRouteDraftLayerGroup.addLayer(startMarker);
    }

    if (hasApproach) {
      const joinIdx = Math.min(pts.length - 1, Math.max(1, Number(_host._arcBuiltRoute.trackStartVertexIdx) || 1));
      const joinPt = _host._arcBuiltRoute.trackEntryPt
        ? [Number(_host._arcBuiltRoute.trackEntryPt.lat), Number(_host._arcBuiltRoute.trackEntryPt.lon)]
        : pts[joinIdx];
      if (joinPt && Number.isFinite(joinPt[0]) && Number.isFinite(joinPt[1])) {
        const entryMarker = L.marker(joinPt, {
          icon: L.divIcon({
            className: 'klev-arc-track-entry-pin',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            html: `<div class="klev-map-pin-rot-inner" title="Старт трека (А)" style="transform:rotate(${(-_host._mapRotCur).toFixed(2)}deg);width:28px;height:28px;border-radius:999px;background:var(--warn);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.65);">А</div>`
          })
        }).bindPopup(
          `<b>Старт трека (А):</b> ${escapeHtml(trkTitle)}<br>` +
          `Координаты: <code>${joinPt[0].toFixed(5)}°N, ${joinPt[1].toFixed(5)}°E</code>`
        );
        _host._arcRouteDraftLayerGroup.addLayer(entryMarker);
      }
    }

    if (endPt && Number.isFinite(endPt[0]) && Number.isFinite(endPt[1])) {
      const finishMarker = L.marker(endPt, {
        icon: L.divIcon({
          className: 'klev-arc-finish-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="Финиш (Б)" style="transform:rotate(${(-_host._mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:${col};border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">Б</div>`
        })
      }).bindPopup(
        `<b>Финиш (Б):</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${endPt[0].toFixed(5)}°N, ${endPt[1].toFixed(5)}°E</code><br>` +
        `Дистанция: <b>${formatExactRouteDistanceRu(_host._arcBuiltRoute.distKm || 0, 10)}</b>`
      );
      _host._arcRouteDraftLayerGroup.addLayer(finishMarker);
    }
  }
}

const _waterNavMeshCache = new Map();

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
  _host._osmRiverWaysCache.forEach((cachedList) => {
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
  if (!options.skipNetwork && !isOfflineMapTestModeActive() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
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
    : (_host.ARC_TRANSPORT_MODES.boat?.avgSpeedKmh || 20);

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
      for (const bw of _host.BUILTIN_SNOWMOBILE_BYPASS_WAYS) {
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
          offline: isOfflineMapTestModeActive(),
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
        const gridRes = await routeOnGridAsync(a, b, 'boat', {
          iceState: effIceBoat,
          queryOverpass: _queryOverpassJson,
          offline: isOfflineMapTestModeActive()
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
      const gridRes = await routeOnGridAsync(a, b, 'snowmobile', {
        iceState: effIceSnow,
        elements: localTerrain || undefined,
        offlineTilesOnly: Boolean(localTerrain) || isOfflineMapTestModeActive(),
        tileNetworkBudgetMs: localTerrain ? 550 : 850,
        queryOverpass: _queryOverpassJson,
        offline: isOfflineMapTestModeActive()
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
      const gridRes = await routeOnGridAsync(a, b, gridMode, {
        iceState: effIceAtv,
        elements: localTerrain || undefined,
        offlineTilesOnly: Boolean(localTerrain) || isOfflineMapTestModeActive(),
        tileNetworkBudgetMs: localTerrain ? 550 : 850,
        queryOverpass: _queryOverpassJson,
        offline: isOfflineMapTestModeActive()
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
    if (elements.length === 0 && !isOfflineMapTestModeActive() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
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
      for (const rw of _host.BUILTIN_SNOWMOBILE_BYPASS_WAYS) {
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
      _host._osmRiverWaysCache.forEach((cachedList) => {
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

  if (!isOfflineMapTestModeActive() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {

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
            const headOff = await routeOnGridAsync(a, pts[0], 'offroad', { queryOverpass: _queryOverpassJson, offline: isOfflineMapTestModeActive() }).catch(() => null);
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
            const tailOff = await routeOnGridAsync(pts[pts.length - 1], b, 'offroad', { queryOverpass: _queryOverpassJson, offline: isOfflineMapTestModeActive() }).catch(() => null);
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
    </div>
  `;
  const originFooterHtml = `
    <button type="button" class="btn btn-accent" id="routeOriginFromMyGpsBtn" data-modal-close style="min-height:44px;font-weight:900;justify-content:center;">От моего GPS</button>
    <button type="button" class="btn btn-good" id="routeOriginFromFirstPtBtn" data-modal-close style="min-height:44px;font-weight:900;justify-content:center;">От 1-й точки</button>
  `;

  openModal('Откуда построить маршрут?', html, (bEl, footerEl) => {
    (footerEl?.querySelector('#routeOriginFromMyGpsBtn') || bEl.querySelector('#routeOriginFromMyGpsBtn'))?.addEventListener('click', () => {
      closeModal();
      if (typeof onChosen === 'function') onChosen('user_gps');
    });
    (footerEl?.querySelector('#routeOriginFromFirstPtBtn') || bEl.querySelector('#routeOriginFromFirstPtBtn'))?.addEventListener('click', () => {
      closeModal();
      if (typeof onChosen === 'function') onChosen('first_point');
    });
  }, true, { footerHtml: originFooterHtml });
}

export function _checkProximityToDeferredRouteStart(userLat, userLon) {
  if (!_host._arcBuiltRoute || _host._arcBuiltRoute.started) return;
  if (_host._arcBuiltRoute.startOrigin !== 'first_point' || _host._arcBuiltRoute.startProximityPrompted) return;
  if (_host._arcStartZonePromptOpen) return;
  const firstPt = _host._arcBuiltRoute.points?.[0];
  if (!Array.isArray(firstPt) || !Number.isFinite(firstPt[0]) || !Number.isFinite(firstPt[1])) return;

  const distMeters = calcHaversineKm(userLat, userLon, firstPt[0], firstPt[1]) * 1000;
  if (distMeters <= 200) {
    _host._arcBuiltRoute.startProximityPrompted = true;
    _host._arcStartZonePromptOpen = true;
    speakRouteGuidanceRu('Начинаем построенный маршрут?', true);

    const html = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
        <div style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--good);border-radius:var(--r-sm);color:var(--text);font-weight:800;">
          Вы находитесь в ${Math.round(distMeters)} м от точки старта. Начинаем построенный маршрут?
        </div>
      </div>
    `;
    const deferredFooterHtml = `
      <button type="button" class="btn" id="cancelStartDeferredRouteBtn" data-modal-close style="min-height:44px;font-weight:800;justify-content:center;">Позже</button>
      <button type="button" class="btn btn-good" id="confirmStartDeferredRouteBtn" data-modal-close style="min-height:44px;font-weight:900;justify-content:center;">Начать маршрут</button>
    `;
    openModal('Точка старта достигнута', html, (bEl, footerEl) => {
      (footerEl?.querySelector('#confirmStartDeferredRouteBtn') || bEl.querySelector('#confirmStartDeferredRouteBtn'))?.addEventListener('click', () => {
        _host._arcStartZonePromptOpen = false;
        closeModal();
        if (_host._arcBuiltRoute) {
          _host._arcBuiltRoute.started = true;
          _host._arcBuiltRoute.paused = false;
          _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, Boolean(_host._arcBuiltRoute.recordTrackAlong));
          _host.updateLiveUserGpsMarkerOnMap();
          speakRouteGuidanceRu(`Начинаем движение по маршруту. Дистанция ${formatSpokenRouteDistanceRu(_host._arcBuiltRoute.distKm)}.`, true);
          const secGeo = document.getElementById('secGeo');
          if (secGeo) _host.render(secGeo);
        }
      });
      (footerEl?.querySelector('#cancelStartDeferredRouteBtn') || bEl.querySelector('#cancelStartDeferredRouteBtn'))?.addEventListener('click', () => {
        _host._arcStartZonePromptOpen = false;
        closeModal();
      });
    }, true, { footerHtml: deferredFooterHtml });
  }
}

let _arcRouteBuildState = { active: false, pct: 0, label: '', seq: 0 };

export function _setArcRouteBuildProgress(active, pct = 0, label = '', seq = _host._arcRouteBuildSeq) {
  if (active && seq !== _host._arcRouteBuildSeq) return;
  if (!active && seq !== _host._arcRouteBuildSeq && _arcRouteBuildState.active) return;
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
export function _notifyRouteBuiltResult(built) {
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
  _host._arcPickSlipwayOnMapMode = false;
  if (transportMode === 'boat') {
    const allowedByWinterCheck = await _promptBoatWinterConfirmationIfNeeded();
    if (!allowedByWinterCheck) return null;
  }
  const myBuildSeq = ++_host._arcRouteBuildSeq;
  try { if (_host._activeRouteAbortCtrl) _host._activeRouteAbortCtrl.abort(); } catch (_e) {}
  _host._activeRouteAbortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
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
  const _liveFixAgeMs = (getLiveGpsFix() && getLiveGpsFix().hasRealFix && Number.isFinite(Number(getLiveGpsFix().ts)))
    ? (Date.now() - Number(getLiveGpsFix().ts))
    : Infinity;
  if (!_originFromFirstPointOnly && (!realUserGps.isRealGps || !getLiveGpsFix()?.hasRealFix || _liveFixAgeMs > 60000)) {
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

  const resolvedMode = explicitRouteMode || _host._arcRouteBuilderMode || (_host._arcBuiltRoute?.mode) || (rawTargets.length > 8 ? 'freehand' : 'waypoints');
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
        : (explicitOriginStr || _host._arcBuiltRoute?.startOrigin || defaultOrigin));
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
      if (!sharedCorridorElements && !explicitSlip && totalLegs > 1 && !isOfflineMapTestModeActive() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        corridorFetchAttempted = true;
        const bboxAll = `${(minLa - padLat).toFixed(4)},${(minLo - padLon).toFixed(4)},${(maxLa + padLat).toFixed(4)},${(maxLo + padLon).toFixed(4)}`;
        reportProg(22, 'Загрузка русла реки на весь маршрут...');
        sharedCorridorElements = await _getWaterElementsForGrid({ bboxStr: bboxAll, directKm: spanKm, requiredPoints: boatChain.length >= 2 ? [boatChain[0], boatChain[boatChain.length - 1]] : null }).catch(() => null);
        if (myBuildSeq !== _host._arcRouteBuildSeq) return null;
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
        if (myBuildSeq !== _host._arcRouteBuildSeq) return null;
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
            if (myBuildSeq !== _host._arcRouteBuildSeq) return null;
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
            const isOfflineNow = isOfflineMapTestModeActive() || (typeof navigator !== 'undefined' && navigator.onLine === false);
            if (Array.isArray(cachedHydro) && cachedHydro.length > 0 && (isOfflineNow || _isWaterCorridorCoveringEndpoints(cachedHydro, endpoints, 3.5))) {
              sharedCorridorElements = cachedHydro;
            }
          } catch (_e) {}
        }
        if (!sharedCorridorElements && !isOfflineMapTestModeActive() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          const bboxSlip = `${(minLa - padLat).toFixed(4)},${(minLo - padLon).toFixed(4)},${(maxLa + padLat).toFixed(4)},${(maxLo + padLon).toFixed(4)}`;
          reportProg(26, 'Загрузка русла реки от слипа до точки лова...');
          sharedCorridorElements = await _getWaterElementsForGrid({ bboxStr: bboxSlip, directKm: spanKm, requiredPoints: endpoints }).catch(() => null);
          if (myBuildSeq !== _host._arcRouteBuildSeq) return null;
        }
        effectiveCorridorUnavailable = false;
      }
    }

    const effectiveTotalLegs = Math.max(1, activeBoatChain.length - 1);
    for (let i = 0; i < effectiveTotalLegs; i++) {
      if (myBuildSeq !== _host._arcRouteBuildSeq) return null;
      const a = activeBoatChain[i];
      const b = activeBoatChain[i + 1];
      const legBasePct = Math.round(28 + (i / effectiveTotalLegs) * 65);
      const legSpanPct = Math.max(8, Math.round(65 / effectiveTotalLegs));
      const waterSeg = effectiveCorridorUnavailable ? null : await _buildOsmNetworkPathBetween(a, b, 'boat', {
        guideLine: guideStroke,
        elements: sharedCorridorElements,
        offlineTilesOnly: isOfflineMapTestModeActive(),
        tileNetworkBudgetMs: isOfflineMapTestModeActive() ? 0 : (i === 0 ? 2200 : 1200),
        snapStartToWaterOnly: i > 0 || Boolean(multimodalInfo),
        snapGoalToWaterOnly: i < effectiveTotalLegs - 1,
        onProgress: (pVal, pLbl) => {
          const mapped = Math.min(95, legBasePct + Math.round((Math.max(0, pVal - 15) / 85) * legSpanPct));
          reportProg(mapped, pLbl);
        }
      });
      if (myBuildSeq !== _host._arcRouteBuildSeq) return null;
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
      if (transportMode !== 'snowmobile' && transportMode !== 'atv' && routeChain.length >= 2 && routeChain.length <= 25 && !isOfflineMapTestModeActive() && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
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

  if (myBuildSeq !== _host._arcRouteBuildSeq) return null;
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
