/**
 * Ускоренное математическое ядро Клёв ПРО 2.0 (WebAssembly + TypedArrays)
 * Включает встроенный валидный бинарный Wasm-модуль с прозрачным JS-фоллбэком (для жесткого CSP),
 * бинарную кучу FlatMinHeap без аллокаций в куче JS и алгоритмы геометрии на плоских массивах.
 */

const EARTH_RADIUS_KM = 6371.0;
const EARTH_RADIUS_M = 6371000.0;
const DEG_TO_RAD = Math.PI / 180.0;
const SQRT2_MINUS_2 = Math.SQRT2 - 2.0;

/**
 * Компактный валидный бинарный модуль WebAssembly (139 байт).
 * Экспортирует:
 * - sqDistScale(dLat: f64, dLon: f64, cosLat: f64) -> f64
 * - clampCost(val: f64, minV: f64, maxV: f64) -> f64
 * - octileHeuristic(dx: f64, dy: f64) -> f64
 */
export const WASM_MATH_BYTES = new Uint8Array([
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

function jsSqDistScale(dLat, dLon, cosLat) {
  const scaledLon = dLon * cosLat;
  return dLat * dLat + scaledLon * scaledLon;
}

function jsClampCost(val, minV, maxV) {
  const a = val > minV ? val : minV;
  return a < maxV ? a : maxV;
}

function jsOctileHeuristic(dx, dy) {
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  const mn = adx < ady ? adx : ady;
  return adx + ady + SQRT2_MINUS_2 * mn;
}

let _wasmActive = false;
let _wasmExports = null;

try {
  if (typeof WebAssembly !== 'undefined' && typeof WebAssembly.validate === 'function') {
    if (WebAssembly.validate(WASM_MATH_BYTES)) {
      const wasmMod = new WebAssembly.Module(WASM_MATH_BYTES);
      const wasmInst = new WebAssembly.Instance(wasmMod);
      if (
        wasmInst &&
        wasmInst.exports &&
        typeof wasmInst.exports.sqDistScale === 'function' &&
        typeof wasmInst.exports.clampCost === 'function' &&
        typeof wasmInst.exports.octileHeuristic === 'function'
      ) {
        _wasmExports = wasmInst.exports;
        _wasmActive = true;
      }
    }
  }
} catch (_err) {
  _wasmActive = false;
  _wasmExports = null;
}

export function isWasmMathActive() {
  return _wasmActive;
}

export const sqDistScale = _wasmActive && _wasmExports
  ? (dLat, dLon, cosLat) => _wasmExports.sqDistScale(dLat, dLon, cosLat)
  : jsSqDistScale;

export const clampCost = _wasmActive && _wasmExports
  ? (val, minV, maxV) => _wasmExports.clampCost(val, minV, maxV)
  : jsClampCost;

export const octileHeuristic = _wasmActive && _wasmExports
  ? (dx, dy) => _wasmExports.octileHeuristic(dx, dy)
  : jsOctileHeuristic;

/**
 * Бинарная куча минимума на плоских типизированных массивах Int32Array и Float32Array.
 * Исключает создание массивов/объектов в куче JS при поиске пути A*.
 */
export class FlatMinHeap {
  constructor(initialCapacity = 4096) {
    const cap = Math.max(64, initialCapacity | 0);
    this.capacity = cap;
    this.nodes = new Int32Array(cap);
    this.priorities = new Float32Array(cap);
    this._size = 0;
    this.lastPriority = 0;
  }

  get size() {
    return this._size;
  }

  isEmpty() {
    return this._size === 0;
  }

  clear() {
    this._size = 0;
    this.lastPriority = 0;
  }

  _grow() {
    const nextCap = this.capacity * 2;
    const nextNodes = new Int32Array(nextCap);
    const nextPrios = new Float32Array(nextCap);
    nextNodes.set(this.nodes);
    nextPrios.set(this.priorities);
    this.nodes = nextNodes;
    this.priorities = nextPrios;
    this.capacity = nextCap;
  }

  push(nodeIdx, priority) {
    if (this._size >= this.capacity) {
      this._grow();
    }
    const nodes = this.nodes;
    const prios = this.priorities;
    const f = Math.fround(priority);
    let i = this._size++;
    nodes[i] = nodeIdx | 0;
    prios[i] = f;

    while (i > 0) {
      const p = (i - 1) >> 1;
      if (prios[p] <= f) break;
      nodes[i] = nodes[p];
      prios[i] = prios[p];
      nodes[p] = nodeIdx | 0;
      prios[p] = f;
      i = p;
    }
  }

  peek() {
    return this._size > 0 ? this.nodes[0] : -1;
  }

  peekPriority() {
    return this._size > 0 ? this.priorities[0] : Infinity;
  }

  pop() {
    const n = this._size;
    if (n === 0) return -1;
    const nodes = this.nodes;
    const prios = this.priorities;
    const topNode = nodes[0];
    this.lastPriority = prios[0];
    const nextSize = n - 1;
    this._size = nextSize;

    if (nextSize > 0) {
      const lastNode = nodes[nextSize];
      const lastPrio = prios[nextSize];
      let i = 0;
      const half = nextSize >> 1;
      while (i < half) {
        let best = (i << 1) + 1;
        const right = best + 1;
        if (right < nextSize && prios[right] < prios[best]) {
          best = right;
        }
        if (lastPrio <= prios[best]) break;
        nodes[i] = nodes[best];
        prios[i] = prios[best];
        i = best;
      }
      nodes[i] = lastNode;
      prios[i] = lastPrio;
    }
    return topNode;
  }
}

/**
 * Быстрый расчёт расстояния по формуле Гаверсинуса в километрах.
 */
export function fastHaversineKm(lat1, lon1, lat2, lon2) {
  const la1 = +lat1;
  const lo1 = +lon1;
  const la2 = +lat2;
  const lo2 = +lon2;
  if (!Number.isFinite(la1) || !Number.isFinite(lo1) || !Number.isFinite(la2) || !Number.isFinite(lo2)) {
    return 0;
  }
  const dLat = (la2 - la1) * DEG_TO_RAD;
  const dLon = (lo2 - lo1) * DEG_TO_RAD;
  const sinHalfLat = Math.sin(dLat * 0.5);
  const sinHalfLon = Math.sin(dLon * 0.5);
  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(la1 * DEG_TO_RAD) * Math.cos(la2 * DEG_TO_RAD) * sinHalfLon * sinHalfLon;
  const c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Быстрый расчёт расстояния по формуле Гаверсинуса в метрах.
 */
export function fastHaversineMeters(lat1, lon1, lat2, lon2) {
  const la1 = +lat1;
  const lo1 = +lon1;
  const la2 = +lat2;
  const lo2 = +lon2;
  if (!Number.isFinite(la1) || !Number.isFinite(lo1) || !Number.isFinite(la2) || !Number.isFinite(lo2)) {
    return 0;
  }
  const dLat = (la2 - la1) * DEG_TO_RAD;
  const dLon = (lo2 - lo1) * DEG_TO_RAD;
  const sinHalfLat = Math.sin(dLat * 0.5);
  const sinHalfLon = Math.sin(dLon * 0.5);
  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(la1 * DEG_TO_RAD) * Math.cos(la2 * DEG_TO_RAD) * sinHalfLon * sinHalfLon;
  const c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
  return EARTH_RADIUS_M * c;
}

/**
 * Быстрая проверка попадания точки (lat, lon) в полигон на плоском Float32Array [lat0, lon0, lat1, lon1, ...].
 * startIdx и endIdx — индексы элементов в плоском массиве (или диапазон вершин).
 */
export function fastPointInPolygonFlat(lat, lon, flatCoordsFloat32, startIdx = 0, endIdx = undefined) {
  if (!flatCoordsFloat32) return false;
  const py = +lat;
  const px = +lon;
  if (!Number.isFinite(py) || !Number.isFinite(px)) return false;

  // Поддержка передачи массива кортежей [[lat, lon], ...] или объектов [{lat, lon}, ...]
  if (Array.isArray(flatCoordsFloat32) && flatCoordsFloat32.length > 0 && typeof flatCoordsFloat32[0] !== 'number') {
    const nPts = flatCoordsFloat32.length;
    if (nPts < 3) return false;
    let insideObj = false;
    for (let i = 0, j = nPts - 1; i < nPts; j = i++) {
      const pi = flatCoordsFloat32[i];
      const pj = flatCoordsFloat32[j];
      const yi = Array.isArray(pi) ? pi[0] : pi.lat;
      const xi = Array.isArray(pi) ? pi[1] : pi.lon;
      const yj = Array.isArray(pj) ? pj[0] : pj.lat;
      const xj = Array.isArray(pj) ? pj[1] : pj.lon;
      const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
      if (intersect) insideObj = !insideObj;
    }
    return insideObj;
  }

  const len = flatCoordsFloat32.length | 0;
  if (len < 6) return false;

  let s = Math.max(0, startIdx | 0);
  let e = endIdx === undefined ? len : (endIdx | 0);
  if (s === 0 && e > 0 && e * 2 === len) {
    e = len;
  }
  if (e > len) e = len;
  const span = e - s;
  if (span < 6) return false;
  const lastPairIdx = s + ((span >> 1) - 1) * 2;

  let inside = false;
  for (let i = s, j = lastPairIdx; i <= lastPairIdx; j = i, i += 2) {
    const yi = flatCoordsFloat32[i];
    const xi = flatCoordsFloat32[i + 1];
    const yj = flatCoordsFloat32[j];
    const xj = flatCoordsFloat32[j + 1];
    const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Быстрое упрощение полилинии алгоритмом Рамера — Дугласа — Пекера
 * на типизированных массивах Uint8Array (маска вершин) и Int32Array (явный стек без рекурсии).
 */
export function simplifyPolylineDouglasPeuckerFlat(points, toleranceKm = 0.005, maxPoints = 0) {
  if (!points) return [];

  // Если передан плоский типизированный массив [lat0, lon0, lat1, lon1, ...]
  const isFlatTyped = ArrayBuffer.isView(points) && !(points instanceof DataView);
  const count = isFlatTyped ? (points.length >> 1) : (Array.isArray(points) ? points.length : 0);
  if (count <= 2) {
    if (isFlatTyped) return new Float64Array(points);
    return Array.isArray(points) ? points.slice() : [];
  }

  const getLat = (idx) => {
    if (isFlatTyped) return points[idx * 2];
    const p = points[idx];
    return Array.isArray(p) ? +p[0] : +(p?.lat ?? 0);
  };
  const getLon = (idx) => {
    if (isFlatTyped) return points[idx * 2 + 1];
    const p = points[idx];
    return Array.isArray(p) ? +p[1] : +(p?.lon ?? p?.lng ?? 0);
  };

  const lat0 = getLat(0);
  const cosLat0 = Math.cos(lat0 * DEG_TO_RAD);
  const kmPerDegLat = 111.132;
  const kmPerDegLon = 111.320 * cosLat0;

  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    xs[i] = getLon(i) * kmPerDegLon;
    ys[i] = getLat(i) * kmPerDegLat;
  }

  const keep = new Uint8Array(count);
  const stack = new Int32Array(count * 2);

  const runRdpPass = (tolKm) => {
    keep.fill(0);
    keep[0] = 1;
    keep[count - 1] = 1;
    const tolSq = Math.max(1e-12, tolKm * tolKm);

    let sp = 0;
    stack[sp++] = 0;
    stack[sp++] = count - 1;

    while (sp > 0) {
      const b = stack[--sp];
      const a = stack[--sp];
      if (b - a <= 1) continue;

      const ax = xs[a];
      const ay = ys[a];
      const dx = xs[b] - ax;
      const dy = ys[b] - ay;
      const lenSq = dx * dx + dy * dy;

      let maxDistSq = 0.0;
      let maxIdx = -1;

      for (let i = a + 1; i < b; i++) {
        let px = ax;
        let py = ay;
        if (lenSq > 1e-14) {
          let t = ((xs[i] - ax) * dx + (ys[i] - ay) * dy) / lenSq;
          if (t < 0.0) t = 0.0;
          else if (t > 1.0) t = 1.0;
          px += t * dx;
          py += t * dy;
        }
        const ex = xs[i] - px;
        const ey = ys[i] - py;
        const dSq = ex * ex + ey * ey;
        if (dSq > maxDistSq) {
          maxDistSq = dSq;
          maxIdx = i;
        }
      }

      if (maxDistSq > tolSq && maxIdx > a && maxIdx < b) {
        keep[maxIdx] = 1;
        stack[sp++] = a;
        stack[sp++] = maxIdx;
        stack[sp++] = maxIdx;
        stack[sp++] = b;
      }
    }

    let keptCount = 0;
    for (let i = 0; i < count; i++) {
      if (keep[i]) keptCount++;
    }
    return keptCount;
  };

  let curTol = Math.max(0.0001, Number(toleranceKm) || 0.005);
  let kept = runRdpPass(curTol);
  const targetMax = Number(maxPoints) > 2 ? (maxPoints | 0) : 0;

  let guard = 0;
  while (targetMax > 0 && kept > targetMax && guard < 18) {
    curTol *= 1.35;
    kept = runRdpPass(curTol);
    guard++;
  }

  if (targetMax > 0 && kept > targetMax) {
    // Дополнительное равномерное прореживание с сохранением первой и последней точки
    const keptIndices = new Int32Array(kept);
    let kPtr = 0;
    for (let i = 0; i < count; i++) {
      if (keep[i]) keptIndices[kPtr++] = i;
    }
    keep.fill(0);
    keep[0] = 1;
    keep[count - 1] = 1;
    const innerTarget = Math.max(0, targetMax - 2);
    for (let m = 1; m <= innerTarget; m++) {
      const pick = Math.min(kPtr - 2, Math.max(1, Math.round((m * (kPtr - 1)) / (innerTarget + 1))));
      keep[keptIndices[pick]] = 1;
    }
  }

  if (isFlatTyped) {
    let finalKept = 0;
    for (let i = 0; i < count; i++) if (keep[i]) finalKept++;
    const outFlat = new Float64Array(finalKept * 2);
    let w = 0;
    for (let i = 0; i < count; i++) {
      if (keep[i]) {
        outFlat[w++] = points[i * 2];
        outFlat[w++] = points[i * 2 + 1];
      }
    }
    return outFlat;
  }

  const out = [];
  for (let i = 0; i < count; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}
