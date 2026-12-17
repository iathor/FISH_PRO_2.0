/**
 * Grid-based A* off-road / water / winter router for Клёв ПРО 2.0
 * Modes: 'boat' (water bodies, rivers, fairway, island holes, dam/weir barriers)
 *        'snowmobile' (ice-gated water, winter roads, cutlines, trails, buildings/fences avoidance)
 * Интегрирован с ускоренным ядром ../../core/wasm-math.js?v=2.9.2-r286 (FlatMinHeap, fastHaversineKm)
 */

let _demSamplerMod = null;
const _demSamplerLoadPromise = (async () => {
  try {
    _demSamplerMod = await import('./geo.dem-sampler.js?v=2.9.3-r302');
  } catch (_e) {
    _demSamplerMod = null;
  }
})();

const EARTH_R = 6371000;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

class _LocalFlatMinHeap {
  constructor(initialCapacity = 4096) {
    const cap = Math.max(64, initialCapacity | 0);
    this.capacity = cap;
    this.nodes = new Int32Array(cap);
    this.priorities = new Float32Array(cap);
    this._size = 0;
  }
  get size() {
    return this._size;
  }
  clear() {
    this._size = 0;
  }
  push(nodeIdx, priority) {
    if (this._size >= this.capacity) {
      const nextCap = this.capacity * 2;
      const nextNodes = new Int32Array(nextCap);
      const nextPrios = new Float32Array(nextCap);
      nextNodes.set(this.nodes);
      nextPrios.set(this.priorities);
      this.nodes = nextNodes;
      this.priorities = nextPrios;
      this.capacity = nextCap;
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
  pop() {
    const n = this._size;
    if (n === 0) return -1;
    const nodes = this.nodes;
    const prios = this.priorities;
    const topNode = nodes[0];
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
        if (right < nextSize && prios[right] < prios[best]) best = right;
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

function _localFastHaversineKm(lat1, lon1, lat2, lon2) {
  const la1 = +lat1;
  const lo1 = +lon1;
  const la2 = +lat2;
  const lo2 = +lon2;
  if (!Number.isFinite(la1) || !Number.isFinite(lo1) || !Number.isFinite(la2) || !Number.isFinite(lo2)) return 0;
  const dLat = (la2 - la1) * DEG2RAD;
  const dLon = (lo2 - lo1) * DEG2RAD;
  const sLat = Math.sin(dLat * 0.5);
  const sLon = Math.sin(dLon * 0.5);
  const a = sLat * sLat + Math.cos(la1 * DEG2RAD) * Math.cos(la2 * DEG2RAD) * sLon * sLon;
  return 6371.0 * 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0.0, 1.0 - a)));
}

export let FlatMinHeap = _LocalFlatMinHeap;
export let fastHaversineKm = _localFastHaversineKm;

// Асинхронная подгрузка FlatMinHeap и fastHaversineKm из ../../core/wasm-math.js?v=2.9.2-r286
// (совместима как с браузером и Webpack, так и с data:-модулями в тестах Node.js)
const _wasmMathLoadPromise = (async () => {
  try {
    const mod = await import(/* webpackMode: "eager" */ '../../core/wasm-math.js?v=2.9.2-r286');
    if (mod?.FlatMinHeap) FlatMinHeap = mod.FlatMinHeap;
    if (mod?.fastHaversineKm) fastHaversineKm = mod.fastHaversineKm;
    return mod;
  } catch (_e) {
    try {
      if (typeof process !== 'undefined' && process.versions?.node) {
        const dynImport = Function('m', 'return import(m)');
        const fsMod = await dynImport('node:fs');
        const pathMod = await dynImport('node:path');
        const wasmPath = pathMod.resolve(process.cwd(), 'js/core/wasm-math.js');
        if (fsMod.existsSync(wasmPath)) {
          const src = fsMod.readFileSync(wasmPath, 'utf8');
          const mod = await dynImport('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));
          if (mod?.FlatMinHeap) FlatMinHeap = mod.FlatMinHeap;
          if (mod?.fastHaversineKm) fastHaversineKm = mod.fastHaversineKm;
          return mod;
        }
      }
    } catch (_e2) {}
    return null;
  }
})();

function _normLL(pt) {
  if (Array.isArray(pt) && pt.length >= 2) return [+pt[0], +pt[1]];
  if (pt && typeof pt === 'object' && Number.isFinite(+pt.lat) && Number.isFinite(+(pt.lon ?? pt.lng))) {
    return [+pt.lat, +(pt.lon ?? pt.lng)];
  }
  return null;
}

export function computeArcticLonScale(minLat, maxLat = minLat) {
  return Math.max(0.15, Math.cos(((minLat + maxLat) * 0.5) * Math.PI / 180));
}

export function makeProj(lat0, lon0, minLat = lat0, maxLat = lat0) {
  const cos0 = Math.max(0.15, Math.cos(((minLat + maxLat) * 0.5) * Math.PI / 180));
  return {
    toM(lat, lon) {
      return [
        (lon - lon0) * DEG2RAD * EARTH_R * cos0,
        (lat - lat0) * DEG2RAD * EARTH_R
      ];
    },
    toLL(x, y) {
      return [
        lat0 + (y / EARTH_R) * RAD2DEG,
        lon0 + (x / (EARTH_R * cos0)) * RAD2DEG
      ];
    }
  };
}

export function chooseGrid(a, b, padRatio = 0.35, minPadM = 1200, maxCells = 220000) {
  const ptA = _normLL(a) || [0, 0];
  const ptB = _normLL(b) || [0, 0];
  const minLat = Math.min(ptA[0], ptB[0]);
  const maxLat = Math.max(ptA[0], ptB[0]);
  const lat0 = (minLat + maxLat) * 0.5;
  const lon0 = (ptA[1] + ptB[1]) / 2;
  const lonScale = Math.max(0.15, Math.cos(((minLat + maxLat) * 0.5) * Math.PI / 180));
  const proj = makeProj(lat0, lon0, minLat, maxLat);
  const [ax, ay] = proj.toM(ptA[0], ptA[1]);
  const [bx, by] = proj.toM(ptB[0], ptB[1]);
  const distM = Math.hypot(bx - ax, by - ay);
  const directKm = fastHaversineKm(ptA[0], ptA[1], ptB[0], ptB[1]);
  const padM = Math.max(minPadM, distM * padRatio);

  const minX = Math.min(ax, bx) - padM;
  const maxX = Math.max(ax, bx) + padM;
  const minY = Math.min(ay, by) - padM;
  const maxY = Math.max(ay, by) + padM;
  const widthM = Math.max(200, maxX - minX);
  const heightM = Math.max(200, maxY - minY);

  let cellM = distM < 3000 ? 18 : (distM < 10000 ? 28 : (distM < 28000 ? 36 : 75));
  while (Math.ceil(widthM / cellM) * Math.ceil(heightM / cellM) > maxCells) {
    cellM = Math.ceil(cellM * 1.2);
  }
  const cols = Math.max(8, Math.ceil(widthM / cellM));
  const rows = Math.max(8, Math.ceil(heightM / cellM));

  const sw = proj.toLL(minX, minY);
  const ne = proj.toLL(maxX, maxY);
  const bboxStr = `${sw[0].toFixed(5)},${sw[1].toFixed(5)},${ne[0].toFixed(5)},${ne[1].toFixed(5)}`;

  return {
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
}

export function assembleRings(members, roleFilter = 'outer', diag = null) {
  const segs = [];
  for (const m of (members || [])) {
    if (m.type !== 'way' || !Array.isArray(m.geometry) || m.geometry.length < 2) continue;
    const role = m.role || 'outer';
    if (roleFilter && role !== roleFilter) continue;
    segs.push(m.geometry.map(pt => [pt.lat, pt.lon]));
  }
  const rings = [];
  const keyOf = (pt) => `${pt[0].toFixed(6)},${pt[1].toFixed(6)}`;
  while (segs.length > 0) {
    const cur = segs.shift().slice();
    let changed = true;
    while (changed && segs.length > 0) {
      changed = false;
      const head = keyOf(cur[0]);
      const tail = keyOf(cur[cur.length - 1]);
      if (head === tail && cur.length >= 4) break;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const sHead = keyOf(s[0]);
        const sTail = keyOf(s[s.length - 1]);
        if (tail === sHead) {
          cur.push(...s.slice(1));
          segs.splice(i, 1);
          changed = true;
          break;
        }
        if (tail === sTail) {
          cur.push(...s.slice(0, -1).reverse());
          segs.splice(i, 1);
          changed = true;
          break;
        }
        if (head === sTail) {
          cur.unshift(...s.slice(0, -1));
          segs.splice(i, 1);
          changed = true;
          break;
        }
        if (head === sHead) {
          cur.unshift(...s.slice(1).reverse());
          segs.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (cur.length >= 3) {
      if (diag && keyOf(cur[0]) !== keyOf(cur[cur.length - 1])) {
        diag.unclosedRings = (diag.unclosedRings || 0) + 1;
      }
      rings.push(cur);
    }
  }
  return rings;
}

function _scanlineFillRing(grid, G, ringLL, value, mode = 'set') {
  if (!Array.isArray(ringLL) || ringLL.length < 3) return;
  const pts = ringLL.map(([lat, lon]) => {
    const [x, y] = G.proj.toM(lat, lon);
    return [(x - G.minX) / G.cellM, (y - G.minY) / G.cellM];
  });
  let minRow = G.rows, maxRow = -1;
  for (const [, py] of pts) {
    const r = Math.floor(py);
    if (r < minRow) minRow = r;
    if (r > maxRow) maxRow = r;
  }
  minRow = Math.max(0, minRow);
  maxRow = Math.min(G.rows - 1, maxRow);

  for (let row = minRow; row <= maxRow; row++) {
    const scanY = row + 0.5;
    const xs = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[j];
      if ((y1 <= scanY && y2 > scanY) || (y2 <= scanY && y1 > scanY)) {
        xs.push(x1 + ((scanY - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const cStart = Math.max(0, Math.floor(xs[k]));
      const cEnd = Math.min(G.cols - 1, Math.floor(xs[k + 1]));
      const rowOff = row * G.cols;
      for (let col = cStart; col <= cEnd; col++) {
        if (mode === 'min') {
          if (value < grid[rowOff + col]) grid[rowOff + col] = value;
        } else {
          grid[rowOff + col] = value;
        }
      }
    }
  }
}

export function fillFeature(grid, G, outerRings, innerRings, value, mode = 'set') {
  for (const ring of (outerRings || [])) {
    _scanlineFillRing(grid, G, ring, value, mode);
  }
  for (const hole of (innerRings || [])) {
    _scanlineFillRing(grid, G, hole, Infinity, 'set');
  }
}

export function stampLine(grid, G, lineLL, radiusCells, value, mode = 'min') {
  if (!Array.isArray(lineLL) || lineLL.length < 2) return;
  const r = Math.max(0, Math.floor(radiusCells));
  const paintCell = (cx, cy) => {
    for (let dy = -r; dy <= r; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= G.rows) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 0.5) continue;
        const nx = cx + dx;
        if (nx < 0 || nx >= G.cols) continue;
        const idx = ny * G.cols + nx;
        if (mode === 'set') {
          grid[idx] = value;
        } else if (value < grid[idx]) {
          grid[idx] = value;
        }
      }
    }
  };

  for (let i = 0; i < lineLL.length - 1; i++) {
    const [x0, y0] = G.proj.toM(lineLL[i][0], lineLL[i][1]);
    const [x1, y1] = G.proj.toM(lineLL[i + 1][0], lineLL[i + 1][1]);
    const c0x = (x0 - G.minX) / G.cellM;
    const c0y = (y0 - G.minY) / G.cellM;
    const c1x = (x1 - G.minX) / G.cellM;
    const c1y = (y1 - G.minY) / G.cellM;
    const steps = Math.max(1, Math.ceil(Math.hypot(c1x - c0x, c1y - c0y) * 2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = Math.floor(c0x + (c1x - c0x) * t);
      const cy = Math.floor(c0y + (c1y - c0y) * t);
      if (cx >= 0 && cx < G.cols && cy >= 0 && cy < G.rows) {
        paintCell(cx, cy);
      }
    }
  }
}

export function distToLand(grid, cols, rows) {
  const n = cols * rows;
  const dist = new Uint16Array(n);
  const INF = 60000;
  for (let i = 0; i < n; i++) {
    dist[i] = Number.isFinite(grid[i]) ? INF : 0;
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (dist[i] === 0) continue;
      let d = dist[i];
      if (x > 0) d = Math.min(d, dist[i - 1] + 2);
      if (y > 0) d = Math.min(d, dist[i - cols] + 2);
      if (x > 0 && y > 0) d = Math.min(d, dist[i - cols - 1] + 3);
      if (x + 1 < cols && y > 0) d = Math.min(d, dist[i - cols + 1] + 3);
      dist[i] = d;
    }
  }
  for (let y = rows - 1; y >= 0; y--) {
    for (let x = cols - 1; x >= 0; x--) {
      const i = y * cols + x;
      if (dist[i] === 0) continue;
      let d = dist[i];
      if (x + 1 < cols) d = Math.min(d, dist[i + 1] + 2);
      if (y + 1 < rows) d = Math.min(d, dist[i + cols] + 2);
      if (x + 1 < cols && y + 1 < rows) d = Math.min(d, dist[i + cols + 1] + 3);
      if (x > 0 && y + 1 < rows) d = Math.min(d, dist[i + cols - 1] + 3);
      dist[i] = d;
    }
  }
  return dist;
}

export class MinHeap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(idx, f) {
    const arr = this.a;
    let i = arr.length;
    arr.push([idx, f]);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (arr[p][1] <= f) break;
      const tmp = arr[p];
      arr[p] = arr[i];
      arr[i] = tmp;
      i = p;
    }
  }
  pop() {
    const arr = this.a;
    const top = arr[0];
    const last = arr.pop();
    if (arr.length > 0) {
      arr[0] = last;
      let i = 0;
      const n = arr.length;
      while (true) {
        let best = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && arr[l][1] < arr[best][1]) best = l;
        if (r < n && arr[r][1] < arr[best][1]) best = r;
        if (best === i) break;
        const tmp = arr[i];
        arr[i] = arr[best];
        arr[best] = tmp;
        i = best;
      }
    }
    return top;
  }
}

export function nearestPassable(grid, cols, rows, sx, sy, maxR = 14) {
  const idx0 = sy * cols + sx;
  if (Number.isFinite(grid[idx0])) return [sx, sy];
  let best = null;
  let bestD2 = Infinity;
  for (let r = 1; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      const ny = sy + dy;
      if (ny < 0 || ny >= rows) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = sx + dx;
        if (nx < 0 || nx >= cols) continue;
        if (Number.isFinite(grid[ny * cols + nx])) {
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = [nx, ny];
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

export function astarGrid(grid, cols, rows, startCell, goalCell, shoreDist = null, shoreWeight = 0, hMin = 0.6, heuristicWeight = 1.0, turnPenalty = 0) {
  const sIdx = startCell[1] * cols + startCell[0];
  const gIdx = goalCell[1] * cols + goalCell[0];
  if (!Number.isFinite(grid[sIdx]) || !Number.isFinite(grid[gIdx])) return null;

  const n = cols * rows;
  const gScore = new Float64Array(n);
  gScore.fill(Infinity);
  const came = new Int32Array(n);
  came.fill(-1);
  const closed = new Uint8Array(n);

  const gx = goalCell[0];
  const gy = goalCell[1];
  const h = (cx, cy) => {
    const dx = Math.abs(gx - cx);
    const dy = Math.abs(gy - cy);
    return hMin * (dx + dy + (Math.SQRT2 - 2) * (dx < dy ? dx : dy));
  };

  // Используем FlatMinHeap из ../../core/wasm-math.js?v=2.9.2-r286 без аллокаций массивов в куче JS
  const heap = new FlatMinHeap(Math.min(65536, Math.max(1024, n >> 2)));
  gScore[sIdx] = 0;
  heap.push(sIdx, h(startCell[0], startCell[1]));

  const DIRS = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]
  ];

  while (heap.size > 0) {
    const popped = heap.pop();
    const cur = Array.isArray(popped) ? popped[0] : popped;
    if (cur < 0) break;
    if (cur === gIdx) {
      const path = [];
      let p = cur;
      while (p !== -1) {
        path.push([p % cols, Math.floor(p / cols)]);
        p = came[p];
      }
      path.reverse();
      return path;
    }
    if (closed[cur]) continue;
    closed[cur] = 1;

    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    const curG = gScore[cur];
    const prev = turnPenalty > 0 ? came[cur] : -1;
    const hasPrev = prev !== -1;
    const pdx = hasPrev ? cx - (prev % cols) : 0;
    const pdy = hasPrev ? cy - ((prev / cols) | 0) : 0;

    for (let d = 0; d < 8; d++) {
      const dir = DIRS[d];
      const dx = dir[0];
      const dy = dir[1];
      const stepLen = dir[2];
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const nIdx = ny * cols + nx;
      if (closed[nIdx]) continue;
      const cellCost = grid[nIdx];
      if (!Number.isFinite(cellCost)) continue;
      // Запрещаем срезание углов суши/препятствий по диагонали
      if (dx !== 0 && dy !== 0) {
        if (!Number.isFinite(grid[cy * cols + nx]) || !Number.isFinite(grid[ny * cols + cx])) {
          continue;
        }
      }
      let extra = 0;
      if (shoreDist && shoreWeight > 0) {
        const sd = shoreDist[nIdx];
        if (sd < 8) {
          extra = (shoreWeight * 2.0) / (sd + 0.8);
        } else if (sd < 24) {
          extra = (shoreWeight * 0.5) / (sd + 1);
        }
      }
      let turnCost = 0;
      if (turnPenalty > 0 && hasPrev && (dx !== pdx || dy !== pdy)) {
        const dot = pdx * dx + pdy * dy;
        turnCost = dot > 0 ? turnPenalty * 0.35 : turnPenalty * 1.4;
      }
      const candG = curG + stepLen * (cellCost + extra) + turnCost;
      if (candG < gScore[nIdx]) {
        gScore[nIdx] = candG;
        came[nIdx] = cur;
        heap.push(nIdx, candG + h(nx, ny) * heuristicWeight);
      }
    }
  }
  return null;
}

function _lineOfSight(grid, cols, p0, p1, shoreDist = null, minShoreCells = 0) {
  const [x0, y0] = p0;
  const [x1, y1] = p1;
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  const baseCost = grid[y0 * cols + x0];
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    const idx = cy * cols + cx;
    const c = grid[idx];
    if (!Number.isFinite(c) || c > baseCost * 1.15 + 0.25) return false;
    if (shoreDist && minShoreCells > 0 && shoreDist[idx] < minShoreCells) return false;
  }
  return true;
}

export function smoothPath(grid, cols, path, opts = {}) {
  if (!Array.isArray(path) || path.length <= 2) return path || [];
  const maxSpanSteps = opts.maxSpanSteps || Infinity;
  const shoreDist = opts.shoreDist || null;
  const minShoreCells = opts.minShoreCells || 0;
  const out = [path[0]];
  let i = 0;
  while (i < path.length - 1) {
    const curShore = shoreDist ? shoreDist[path[i][1] * cols + path[i][0]] : 99;
    const localMaxSpan = (shoreDist && curShore <= 1) ? 1 : maxSpanSteps;
    let far = Math.min(path.length - 1, i + localMaxSpan);
    while (far > i + 1) {
      if (_lineOfSight(grid, cols, path[i], path[far], shoreDist, minShoreCells)) break;
      far--;
    }
    out.push(path[far]);
    i = far;
  }
  return out;
}

export function smoothBoatCurveOnGrid(G, grid, shoreDist, points, opts = {}) {
  if (!G || !grid || !Array.isArray(points) || points.length < 3) {
    return Array.isArray(points) ? points.slice() : [];
  }
  const passes = Number.isFinite(opts.passes) ? Math.max(0, Math.min(4, opts.passes | 0)) : 2;
  if (passes === 0) return points.slice();
  const minShore = Number.isFinite(opts.minShoreCells) ? opts.minShoreCells : 2;

  const maxSafeCost = Number.isFinite(opts.maxSafeCost) ? opts.maxSafeCost : 2.2;
  const isSafeWaterLL = (lat, lon) => {
    const [cx, cy] = G.toCell(lat, lon);
    if (cx < 0 || cx >= G.cols || cy < 0 || cy >= G.rows) return false;
    const idx = cy * G.cols + cx;
    const c = grid[idx];
    if (!Number.isFinite(c) || c > maxSafeCost) return false;
    if (shoreDist && shoreDist[idx] < minShore) return false;
    return true;
  };

  const isSafeSegLL = (p0, p1) => {
    const mLat = (p0[0] + p1[0]) * 0.5;
    const mLon = (p0[1] + p1[1]) * 0.5;
    if (!isSafeWaterLL(mLat, mLon)) return false;
    const [x0, y0] = G.toCell(p0[0], p0[1]);
    const [x1, y1] = G.toCell(p1[0], p1[1]);
    const distCells = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    if (distCells > 2) {
      const steps = Math.min(12, distCells);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        if (!isSafeWaterLL(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t)) {
          return false;
        }
      }
    }
    return true;
  };

  let cur = points.slice();
  for (let pass = 0; pass < passes; pass++) {
    if (cur.length < 3) break;
    const next = [cur[0]];
    for (let i = 1; i < cur.length - 1; i++) {
      const pPrev = cur[i - 1];
      const pCur = cur[i];
      const pNext = cur[i + 1];
      const q = [0.25 * pPrev[0] + 0.75 * pCur[0], 0.25 * pPrev[1] + 0.75 * pCur[1]];
      const r = [0.75 * pCur[0] + 0.25 * pNext[0], 0.75 * pCur[1] + 0.25 * pNext[1]];
      const prevEmitted = next[next.length - 1];
      if (
        isSafeWaterLL(q[0], q[1]) &&
        isSafeWaterLL(r[0], r[1]) &&
        isSafeSegLL(q, r) &&
        isSafeSegLL(prevEmitted, q)
      ) {
        next.push(q, r);
      } else {
        next.push(pCur);
      }
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

const _gridOverpassCache = new Map();

export function buildCostGridFromElements(G, elements, mode = 'boat', iceState = 'open_water', diag = null) {
  const n = G.cols * G.rows;
  const grid = new Float32Array(n);
  const safeElements = Array.isArray(elements) ? elements : [];

  if (mode === 'boat') {
    grid.fill(Infinity);
    const allInnerIslandRings = [];
    let hasWaterAreas = false;
    // 1. Площадные водоёмы (relations + closed ways); все inner-острова собираем и вырезаем ПОСЛЕ заливки всех полигонов и осей рек
    for (const el of safeElements) {
      const t = el.tags || {};
      const isWaterArea = t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.water;
      if (!isWaterArea) continue;
      if (el.type === 'relation' && Array.isArray(el.members)) {
        const outers = assembleRings(el.members, 'outer', diag);
        const inners = assembleRings(el.members, 'inner', diag);
        if (outers.length > 0) hasWaterAreas = true;
        fillFeature(grid, G, outers, inners, 1.0, 'min');
        if (inners.length > 0) allInnerIslandRings.push(...inners);
        if (G.cellM >= 60) {
          for (const r of outers) stampLine(grid, G, r, 0, 1.0, 'min');
        }
      } else if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
        const ring = el.geometry.map(pt => [pt.lat, pt.lon]);
        hasWaterAreas = true;
        fillFeature(grid, G, [ring], [], 1.0, 'min');
        if (G.cellM >= 60) stampLine(grid, G, ring, 0, 1.0, 'min');
      }
    }
    // 2. Линейные реки, протоки и судовой ход (при наличии площадных полигонов не раздуваем ось реки поверх островов)
    for (const el of safeElements) {
      const t = el.tags || {};
      if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
      if (t.waterway === 'fairway') {
        const line = el.geometry.map(pt => [pt.lat, pt.lon]);
        stampLine(grid, G, line, Math.max(1, Math.round(30 / G.cellM)), 0.75, 'min');
      } else if (t.waterway === 'river' || t.waterway === 'canal' || t.waterway === 'stream') {
        const line = el.geometry.map(pt => [pt.lat, pt.lon]);
        // На грубой сетке (cellM >= 35 м) штампуем узкую реку строго в 1 клетку (rad = 0),
        // чтобы соседние петли меандров не слипались через сушу
        const rad = G.cellM >= 35
          ? 0
          : (t.waterway === 'river'
            ? (hasWaterAreas ? Math.max(0, Math.round(18 / G.cellM)) : Math.max(0, Math.round(22 / G.cellM)))
            : 0);
        stampLine(grid, G, line, rad, 1.0, 'min');
      }
    }
    // 2.4. Повторное гарантированное вырезание всех островов (role=inner) из multipolygon после штамповки осей рек
    for (const hole of allInnerIslandRings) {
      _scanlineFillRing(grid, G, hole, Infinity, 'set');
      if (G.cellM >= 45) stampLine(grid, G, hole, 0, Infinity, 'set');
    }
    // 2.5. Песчаные косы, отмели, мели и островки — жёсткий барьер суши для distToLand
    const shoalNaturals = new Set(['sand', 'shoal', 'shingle', 'beach', 'mud', 'bare_rock']);
    for (const el of safeElements) {
      const t = el.tags || {};
      const isShoalOrIsland =
        t.place === 'island' ||
        t.place === 'islet' ||
        shoalNaturals.has(t.natural);
      if (!isShoalOrIsland) continue;
      if (el.type === 'relation' && Array.isArray(el.members)) {
        const outers = assembleRings(el.members, 'outer', diag);
        fillFeature(grid, G, outers, [], Infinity, 'set');
        if (G.cellM >= 45) {
          for (const r of outers) stampLine(grid, G, r, 0, Infinity, 'set');
        }
      } else if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
        const ring = el.geometry.map(pt => [pt.lat, pt.lon]);
        fillFeature(grid, G, [ring], [], Infinity, 'set');
        if (G.cellM >= 45) stampLine(grid, G, ring, 0, Infinity, 'set');
      }
    }
    // 3. Плотины, дамбы и водопады — жёсткий барьер
    for (const el of safeElements) {
      const t = el.tags || {};
      if (t.waterway === 'weir' || t.waterway === 'dam' || t.waterway === 'waterfall') {
        if (Array.isArray(el.geometry) && el.geometry.length >= 2) {
          stampLine(grid, G, el.geometry.map(pt => [pt.lat, pt.lon]), 1, Infinity, 'set');
        } else if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
          const [cx, cy] = G.toCell(el.lat, el.lon);
          grid[cy * G.cols + cx] = Infinity;
        }
      }
    }
    if (G && typeof G === 'object') {
      G.costGrid = grid;
      G.elements = safeElements;
      G.mode = mode;
      G.iceState = iceState;
      if (diag) G.ringDiag = diag;
    }
    return grid;
  }

  if (mode === 'offroad') {
    grid.fill(1.2);
    for (const el of safeElements) {
      const t = el.tags || {};
      let polyCost = null;
      if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir') polyCost = Infinity;
      else if (t.natural === 'wetland') polyCost = 4.0;
      else if (t.natural === 'wood' || t.landuse === 'forest') polyCost = 2.2;
      else if (t.building) polyCost = Infinity;
      if (polyCost === null) continue;
      if (el.type === 'relation' && Array.isArray(el.members)) {
        fillFeature(grid, G, assembleRings(el.members, 'outer', diag), assembleRings(el.members, 'inner', diag), polyCost, 'set');
      } else if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
        fillFeature(grid, G, [el.geometry.map(pt => [pt.lat, pt.lon])], [], polyCost, 'set');
      }
    }
    for (const el of safeElements) {
      const t = el.tags || {};
      if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
      const line = el.geometry.map(pt => [pt.lat, pt.lon]);
      if (t.highway) stampLine(grid, G, line, 1, 0.5, 'min');
      else if (t.waterway === 'river' || t.waterway === 'canal') stampLine(grid, G, line, 1, Infinity, 'set');
    }
    if (G && typeof G === 'object') {
      G.costGrid = grid;
      G.elements = safeElements;
      G.mode = mode;
      G.iceState = iceState;
      if (diag) G.ringDiag = diag;
    }
    return grid;
  }

  // mode === 'snowmobile'
  grid.fill(1.4); // Базовая открытая целина / луг / тундра
  const icePassable = iceState === 'ice_safe' || iceState === 'ice_slush';
  const iceCost = iceState === 'ice_safe' ? 1.0 : (iceState === 'ice_slush' ? 1.35 : Infinity);

  // 1. Природные зоны (лес, болото, вода)
  for (const el of safeElements) {
    const t = el.tags || {};
    let polyCost = null;
    if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir') {
      polyCost = icePassable ? iceCost : Infinity;
    } else if (t.natural === 'wood' || t.landuse === 'forest') {
      polyCost = 2.4;
    } else if (t.natural === 'wetland') {
      polyCost = iceState === 'ice_safe' ? 1.2 : 1.9;
    } else if (t.landuse === 'residential' || t.landuse === 'industrial') {
      polyCost = 4.5;
    }
    if (polyCost === null) continue;
    if (el.type === 'relation' && Array.isArray(el.members)) {
      const outers = assembleRings(el.members, 'outer', diag);
      const inners = assembleRings(el.members, 'inner', diag);
      fillFeature(grid, G, outers, inners, polyCost, 'set');
    } else if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3) {
      fillFeature(grid, G, [el.geometry.map(pt => [pt.lat, pt.lon])], [], polyCost, 'set');
    }
  }

  // 2. Зимники, просеки и дороги
  for (const el of safeElements) {
    const t = el.tags || {};
    if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
    const line = el.geometry.map(pt => [pt.lat, pt.lon]);
    if (t.winter_road === 'yes' || t.ice_road === 'yes' || t.highway === 'winter_road') {
      stampLine(grid, G, line, 1, 0.6, 'min');
    } else if (t.man_made === 'cutline' || t.highway === 'track' || t.highway === 'path') {
      stampLine(grid, G, line, 1, t.man_made === 'cutline' ? 1.2 : 0.85, 'min');
    } else if (t.highway) {
      stampLine(grid, G, line, 1, 0.95, 'min');
    } else if ((t.waterway === 'river' || t.waterway === 'stream') && icePassable) {
      stampLine(grid, G, line, 1, iceCost, 'min');
    }
  }

  // 3. Здания и заборы — жёсткий барьер
  for (const el of safeElements) {
    const t = el.tags || {};
    if (t.building || t.barrier === 'fence' || t.barrier === 'wall') {
      if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 3 && t.building) {
        fillFeature(grid, G, [el.geometry.map(pt => [pt.lat, pt.lon])], [], Infinity, 'set');
      } else if (Array.isArray(el.geometry) && el.geometry.length >= 2) {
        stampLine(grid, G, el.geometry.map(pt => [pt.lat, pt.lon]), 0, Infinity, 'set');
      }
    }
  }

  if (G && typeof G === 'object') {
    G.costGrid = grid;
    G.elements = safeElements;
    G.mode = mode;
    G.iceState = iceState;
    if (diag) G.ringDiag = diag;
  }
  return grid;
}

function _applyGuideLineWaterBonus(G, grid, guideLine) {
  if (!G || !grid || !Array.isArray(guideLine) || guideLine.length < 2) return grid;
  const out = new Float32Array(grid);
  const radCells = Math.max(2, Math.min(10, Math.round(380 / Math.max(15, G.cellM))));
  const r2 = radCells * radCells + 0.5;
  for (let i = 0; i < guideLine.length - 1; i++) {
    const p0 = _normLL(guideLine[i]);
    const p1 = _normLL(guideLine[i + 1]);
    if (!p0 || !p1) continue;
    const [x0, y0] = G.proj.toM(p0[0], p0[1]);
    const [x1, y1] = G.proj.toM(p1[0], p1[1]);
    const c0x = (x0 - G.minX) / G.cellM;
    const c0y = (y0 - G.minY) / G.cellM;
    const c1x = (x1 - G.minX) / G.cellM;
    const c1y = (y1 - G.minY) / G.cellM;
    const steps = Math.max(1, Math.ceil(Math.hypot(c1x - c0x, c1y - c0y)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = Math.floor(c0x + (c1x - c0x) * t);
      const cy = Math.floor(c0y + (c1y - c0y) * t);
      for (let dy = -radCells; dy <= radCells; dy++) {
        const ny = cy + dy;
        if (ny < 0 || ny >= G.rows) continue;
        for (let dx = -radCells; dx <= radCells; dx++) {
          if (dx * dx + dy * dy > r2) continue;
          const nx = cx + dx;
          if (nx < 0 || nx >= G.cols) continue;
          const idx = ny * G.cols + nx;
          if (Number.isFinite(out[idx]) && out[idx] > 0.72) {
            out[idx] = Math.max(0.72, grid[idx] * 0.84);
          }
        }
      }
    }
  }
  return out;
}

function _bridgeShortWaterGaps(G, baseGrid, elements, bridgeMeters = 75) {
  if (!G || !baseGrid) return null;
  const cols = G.cols;
  const rows = G.rows;
  const n = cols * rows;
  const bridged = new Float32Array(baseGrid);
  const rad = Math.max(1, Math.min(4, Math.ceil(bridgeMeters / Math.max(20, G.cellM))));
  // Многошаговая дилатация: заполняем короткие разрывы OSM (перекаты/мосты/малые реки) высокой ценой 18.0
  let frontier = [];
  for (let i = 0; i < n; i++) {
    if (Number.isFinite(baseGrid[i])) frontier.push(i);
  }
  if (frontier.length === 0) return null;
  const visited = new Uint8Array(n);
  for (let i = 0; i < frontier.length; i++) visited[frontier[i]] = 1;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  for (let step = 1; step <= rad && frontier.length > 0; step++) {
    const next = [];
    const penCost = 120.0 + step * 40.0;
    for (let f = 0; f < frontier.length; f++) {
      const idx = frontier[f];
      const cx = idx % cols;
      const cy = (idx / cols) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = cx + dirs[d][0];
        const ny = cy + dirs[d][1];
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (visited[nIdx]) continue;
        visited[nIdx] = 1;
        if (!Number.isFinite(bridged[nIdx])) {
          bridged[nIdx] = penCost;
        }
        next.push(nIdx);
      }
    }
    frontier = next;
  }
  // Плотины, дамбы и водопады всегда остаются непроходимыми
  for (const el of (elements || [])) {
    const t = el?.tags || {};
    if (t.waterway === 'weir' || t.waterway === 'dam' || t.waterway === 'waterfall') {
      if (Array.isArray(el.geometry) && el.geometry.length >= 2) {
        stampLine(bridged, G, el.geometry.map(pt => [pt.lat, pt.lon]), 1, Infinity, 'set');
      } else if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
        const [cx, cy] = G.toCell(el.lat, el.lon);
        bridged[cy * cols + cx] = Infinity;
      }
    }
  }
  return bridged;
}

function _buildDemThalwegFallbackGrid(G, elevations) {
  if (!G || !elevations || elevations.length !== G.cols * G.rows) return null;
  const n = G.cols * G.rows;
  let minElev = Infinity;
  let maxElev = -Infinity;
  let validCount = 0;
  for (let i = 0; i < n; i++) {
    const e = elevations[i];
    if (Number.isFinite(e) && e > -500 && e < 9000) {
      if (e < minElev) minElev = e;
      if (e > maxElev) maxElev = e;
      validCount++;
    }
  }
  if (validCount < n * 0.25) return null;
  const span = Math.max(2.0, maxElev - minElev);
  const grid = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const e = elevations[i];
    if (!Number.isFinite(e) || e <= -500 || e >= 9000) {
      grid[i] = 12.0;
    } else {
      // Тальвег (низина русла) получает стоимость 1.0..2.2, берега и холмы — экспоненциально дороже
      const rel = Math.max(0, (e - minElev) / span);
      grid[i] = 1.0 + rel * rel * 38.0;
    }
  }
  return grid;
}


function _routeOnNarrowWaterwayVectorGraph(startLL, goalLL, elements, opts = {}) {
  if (!Array.isArray(elements) || elements.length === 0) return null;
  const hasRiverPolygons = elements.some(el => {
    const t = el?.tags || {};
    return t.water === 'river' || t.waterway === 'riverbank';
  });
  if (hasRiverPolygons) return null;

  const waterwayWays = [];
  for (const el of elements) {
    const t = el?.tags || {};
    if (el?.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
    if (t.waterway === 'river' || t.waterway === 'canal' || t.waterway === 'stream' || t.waterway === 'fairway') {
      waterwayWays.push(el.geometry);
    }
  }
  if (waterwayWays.length === 0) return null;

  const lat0 = (startLL[0] + goalLL[0]) * 0.5;
  const lonScale = Math.max(0.15, Math.cos(lat0 * Math.PI / 180));
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * lonScale;
  const distLLm = (lat1, lon1, lat2, lon2) => {
    const dy = (lat2 - lat1) * mPerDegLat;
    const dx = (lon2 - lon1) * mPerDegLon;
    return Math.hypot(dx, dy);
  };

  // Пространственный хеш для сшивки узлов OSM в радиусе ~25 м
  const snapCellM = 25;
  const nodeCoords = []; // [lat, lon]
  const adj = [];        // [[neighborIdx, weightM], ...]
  const cellToNode = new Map();
  const getOrAddNode = (lat, lon) => {
    const gx = Math.round((lon * mPerDegLon) / snapCellM);
    const gy = Math.round((lat * mPerDegLat) / snapCellM);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const key = `${gx + dx},${gy + dy}`;
        const existing = cellToNode.get(key);
        if (existing !== undefined) {
          const nc = nodeCoords[existing];
          if (distLLm(lat, lon, nc[0], nc[1]) <= 32) return existing;
        }
      }
    }
    const idx = nodeCoords.length;
    nodeCoords.push([lat, lon]);
    adj.push([]);
    cellToNode.set(`${gx},${gy}`, idx);
    return idx;
  };

  const addEdge = (u, v, w) => {
    if (u === v || !Number.isFinite(w) || w <= 0) return;
    adj[u].push([v, w]);
    adj[v].push([u, w]);
  };

  const endpoints = [];
  for (const geom of waterwayWays) {
    let prevIdx = -1;
    for (let i = 0; i < geom.length; i++) {
      const pt = geom[i];
      if (!pt || !Number.isFinite(pt.lat) || !Number.isFinite(pt.lon)) continue;
      const idx = getOrAddNode(pt.lat, pt.lon);
      if (i === 0 || i === geom.length - 1) endpoints.push(idx);
      if (prevIdx >= 0 && prevIdx !== idx) {
        const a = nodeCoords[prevIdx];
        const b = nodeCoords[idx];
        addEdge(prevIdx, idx, distLLm(a[0], a[1], b[0], b[1]));
      }
      prevIdx = idx;
    }
  }
  if (nodeCoords.length < 2) return null;

  // Сшиваем мелкие разрывы между концами отрезков русла (до 85 м, например под мостами)
  const uniqEnd = Array.from(new Set(endpoints));
  for (let i = 0; i < uniqEnd.length; i++) {
    const u = uniqEnd[i];
    const cu = nodeCoords[u];
    for (let j = i + 1; j < uniqEnd.length; j++) {
      const v = uniqEnd[j];
      const cv = nodeCoords[v];
      const d = distLLm(cu[0], cu[1], cv[0], cv[1]);
      if (d > 32 && d <= 85) {
        addEdge(u, v, d * 1.15);
      }
    }
  }

  let startNode = -1, startDistM = Infinity;
  let goalNode = -1, goalDistM = Infinity;
  for (let i = 0; i < nodeCoords.length; i++) {
    const [la, lo] = nodeCoords[i];
    const ds = distLLm(startLL[0], startLL[1], la, lo);
    if (ds < startDistM) { startDistM = ds; startNode = i; }
    const dg = distLLm(goalLL[0], goalLL[1], la, lo);
    if (dg < goalDistM) { goalDistM = dg; goalNode = i; }
  }
  if (startNode < 0 || goalNode < 0 || startNode === goalNode) return null;
  if (startDistM > 900 || goalDistM > 900) return null;

  // A* по точному векторному графу русла
  const N = nodeCoords.length;
  const gScore = new Float64Array(N).fill(Infinity);
  const parent = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  gScore[startNode] = 0;
  const heap = [[distLLm(nodeCoords[startNode][0], nodeCoords[startNode][1], nodeCoords[goalNode][0], nodeCoords[goalNode][1]), startNode]];
  const pushH = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp;
      i = p;
    }
  };
  const popH = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const n = heap.length;
      while (true) {
        let l = (i << 1) + 1, r = l + 1, sm = i;
        if (l < n && heap[l][0] < heap[sm][0]) sm = l;
        if (r < n && heap[r][0] < heap[sm][0]) sm = r;
        if (sm === i) break;
        const tmp = heap[i]; heap[i] = heap[sm]; heap[sm] = tmp;
        i = sm;
      }
    }
    return top;
  };

  let found = false;
  let guard = 0;
  while (heap.length > 0 && guard++ < 120000) {
    const [, u] = popH();
    if (closed[u]) continue;
    closed[u] = 1;
    if (u === goalNode) { found = true; break; }
    const gU = gScore[u];
    const edges = adj[u];
    for (let k = 0; k < edges.length; k++) {
      const [v, w] = edges[k];
      if (closed[v]) continue;
      const ng = gU + w;
      if (ng < gScore[v]) {
        gScore[v] = ng;
        parent[v] = u;
        const h = distLLm(nodeCoords[v][0], nodeCoords[v][1], nodeCoords[goalNode][0], nodeCoords[goalNode][1]);
        pushH([ng + h, v]);
      }
    }
  }
  if (!found) return null;

  const pts = [];
  let cur = goalNode;
  while (cur >= 0) {
    pts.push(nodeCoords[cur]);
    cur = parent[cur];
  }
  pts.reverse();
  if (pts.length < 2) return null;

  let distanceKm = 0;
  for (let i = 1; i < pts.length; i++) {
    distanceKm += _localFastHaversineKm(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
  }
  return {
    points: pts,
    distanceKm,
    snapStartM: startDistM,
    snapGoalM: goalDistM
  };
}

export function solveRouteOnPreparedGrid(G, grid, startLL, goalLL, opts = {}) {
  const a = _normLL(startLL);
  const b = _normLL(goalLL);
  if (!G || !grid || !a || !b) return null;

  const mode = opts.mode || G.mode || 'boat';
  const iceState = opts.iceState || G.iceState || 'open_water';
  const elements = Array.isArray(opts.elements) ? opts.elements : (Array.isArray(G.elements) ? G.elements : []);
  const unclosedRings = opts.unclosedRings ?? G.ringDiag?.unclosedRings ?? 0;
  const fetchMs = opts.fetchMs || 0;

  // Для малых/узких рек без площадных полигонов water=river/riverbank строим путь строго по векторному графу OSM,
  // чтобы линия точно повторяла все изгибы русла без срезания петель по суше
  if (mode === 'boat' && elements.length > 0 && opts.disableVectorWaterway !== true) {
    const vecRes = _routeOnNarrowWaterwayVectorGraph(a, b, elements, opts);
    if (vecRes && Array.isArray(vecRes.points) && vecRes.points.length >= 2) {
      const vecPts = vecRes.points.slice();
      if (!opts.snapStartToWaterOnly && vecRes.snapStartM > 300) vecPts.unshift([a[0], a[1]]);
      if (!opts.snapGoalToWaterOnly && vecRes.snapGoalM > 300) vecPts.push([b[0], b[1]]);
      return {
        points: vecPts,
        distanceKm: Number(vecRes.distanceKm.toFixed(2)),
        warnings: [],
        stats: {
          mode,
          cellM: G.cellM,
          cols: G.cols,
          rows: G.rows,
          elements: elements.length,
          snapStartM: Math.round(vecRes.snapStartM),
          snapGoalM: Math.round(vecRes.snapGoalM),
          rawCells: vecPts.length,
          smoothedPoints: vecPts.length,
          unclosedRings,
          fetchMs,
          bridgedGapUsed: false,
          vectorWaterway: true
        }
      };
    }
  }

  const rawStart = G.toCell(a[0], a[1]);
  const rawGoal = G.toCell(b[0], b[1]);
  const snapMaxCells = mode === 'boat' ? Math.max(8, Math.ceil(2500 / G.cellM)) : 18;
  const startCell = nearestPassable(grid, G.cols, G.rows, rawStart[0], rawStart[1], snapMaxCells);
  const goalCell = nearestPassable(grid, G.cols, G.rows, rawGoal[0], rawGoal[1], snapMaxCells);
  if (!startCell || !goalCell) return null;
  const snapStartM = Math.hypot(startCell[0] - rawStart[0], startCell[1] - rawStart[1]) * G.cellM;
  const snapGoalM = Math.hypot(goalCell[0] - rawGoal[0], goalCell[1] - rawGoal[1]) * G.cellM;

  const workGrid = (mode === 'boat' && Array.isArray(opts.guideLine) && opts.guideLine.length >= 2)
    ? _applyGuideLineWaterBonus(G, grid, opts.guideLine)
    : grid;
  const shore = mode === 'boat' ? distToLand(workGrid, G.cols, G.rows) : null;
  const hasFairway = mode === 'boat' && elements.some(el => el?.tags?.waterway === 'fairway');
  const hMin = mode === 'boat' ? (hasFairway ? 0.72 : 0.72) : 0.6;
  const hWeight = Number(opts.heuristicWeight) || (mode === 'boat' ? 1.22 : 1.0);
  let activeGrid = workGrid;
  const boatTurnPenalty = mode === 'boat' ? 0.45 : 0;
  let rawPath = astarGrid(workGrid, G.cols, G.rows, startCell, goalCell, shore, mode === 'boat' ? 6.0 : 0, hMin, hWeight, boatTurnPenalty);
  let bridgedGapUsed = false;
  if ((!rawPath || rawPath.length < 2) && mode === 'boat' && opts.allowGapBridging !== false) {
    const bridgedGrid = _bridgeShortWaterGaps(G, workGrid, elements, Number(opts.gapBridgeMeters) || 180);
    if (bridgedGrid) {
      const bStart = nearestPassable(bridgedGrid, G.cols, G.rows, rawStart[0], rawStart[1], snapMaxCells);
      const bGoal = nearestPassable(bridgedGrid, G.cols, G.rows, rawGoal[0], rawGoal[1], snapMaxCells);
      if (bStart && bGoal) {
        rawPath = astarGrid(bridgedGrid, G.cols, G.rows, bStart, bGoal, shore, 2.2, 0.72, hWeight, boatTurnPenalty);
        if (rawPath && rawPath.length >= 2) {
          bridgedGapUsed = true;
          activeGrid = bridgedGrid;
        }
      }
    }
  }
  if (!rawPath || rawPath.length < 2) return null;

  const smoothed = smoothPath(activeGrid, G.cols, rawPath, mode === 'boat'
    ? { maxSpanSteps: 4, shoreDist: shore, minShoreCells: 2 }
    : { maxSpanSteps: 40 });
  let points = smoothed.map(([cx, cy]) => G.toLatLon(cx, cy));
  if (mode === 'boat' && points.length >= 3) {
    points = smoothBoatCurveOnGrid(G, activeGrid, shore, points);
  }
  if (mode === 'boat' && opts.snapStartToWaterOnly) {
    // Промежуточная точка лодочного маршрута строго на воде, без залёта на сушу
  } else if (mode === 'boat' && snapStartM > 300) {
    points.unshift([a[0], a[1]]);
  } else {
    points[0] = [a[0], a[1]];
  }
  if (mode === 'boat' && opts.snapGoalToWaterOnly) {
    // Промежуточная точка лодочного маршрута строго на воде, без залёта на сушу
  } else if (mode === 'boat' && snapGoalM > 300) {
    points.push([b[0], b[1]]);
  } else {
    points[points.length - 1] = [b[0], b[1]];
  }

  let distanceKm = 0;
  for (let i = 1; i < points.length; i++) {
    distanceKm += fastHaversineKm(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
  }

  const warnings = [];
  if (mode === 'boat' && opts.demStats?.demUsed) {
    warnings.push('Учтён 3D-рельеф русла и кос (контролируйте глубину на воде).');
  }
  if (mode === 'snowmobile' && iceState === 'ice_slush') {
    warnings.push('На водоёмах возможна наледь (слуд), движение по льду с осторожностью.');
  }
  return {
    points,
    elements,
    distanceKm: Number(distanceKm.toFixed(3)),
    stats: {
      cols: G.cols,
      rows: G.rows,
      cellM: G.cellM,
      steps: smoothed.length,
      snapStartM,
      snapGoalM,
      elements: elements.length,
      unclosedRings,
      fetchMs,
      demUsed: Boolean(opts.demStats?.demUsed),
      shoalPenalizedCells: Number(opts.demStats?.shoalPenalizedCells || 0),
      thalwegBoostedCells: Number(opts.demStats?.thalwegBoostedCells || 0),
      fromHydroCache: Boolean(opts.fromHydroCache),
      bridgedGapUsed: Boolean(bridgedGapUsed),
      demFallback: Boolean(opts.demFallback),
      distanceKm: Number(distanceKm.toFixed(3))
    },
    warnings
  };
}

export function routeOnGrid(a, b, mode = 'boat', opts = {}) {
  // Поддержка синхронного вызова routeOnGrid(G, startLL, goalLL, opts) или routeOnGrid(G, costGrid, startLL, goalLL, opts)
  if (a && typeof a === 'object' && !Array.isArray(a) && typeof a.cols === 'number' && typeof a.rows === 'number') {
    const G = a;
    if (b instanceof Float32Array || b instanceof Float64Array) {
      const startLL = mode;
      const goalLL = opts;
      const extraOpts = arguments[4] || {};
      return solveRouteOnPreparedGrid(G, b, startLL, goalLL, extraOpts);
    }
    const startLL = b;
    const goalLL = mode;
    const extraOpts = (opts && typeof opts === 'object') ? opts : {};
    const modeName = extraOpts.mode || G.mode || 'boat';
    const iceState = extraOpts.iceState || G.iceState || 'open_water';
    const ringDiag = { unclosedRings: G.ringDiag?.unclosedRings || 0 };
    const grid = extraOpts.grid || extraOpts.costGrid || G.costGrid ||
      buildCostGridFromElements(G, extraOpts.elements || G.elements || [], modeName, iceState, ringDiag);
    return solveRouteOnPreparedGrid(G, grid, startLL, goalLL, {
      ...extraOpts,
      mode: modeName,
      iceState,
      unclosedRings: ringDiag.unclosedRings
    });
  }

  // Поддержка вызова routeOnGrid(a, b, elementsArray, opts)
  if (Array.isArray(mode)) {
    const elementsArr = mode;
    const extraOpts = (opts && typeof opts === 'object') ? opts : {};
    const modeName = extraOpts.mode || 'boat';
    const iceState = extraOpts.iceState || 'open_water';
    const padRatio = extraOpts.padRatio ?? (modeName === 'boat' ? 0.35 : 0.30);
    const minPadM = extraOpts.minPadM ?? 1200;
    const maxCells = extraOpts.maxCells ?? 140000;
    const ptA = _normLL(a);
    const ptB = _normLL(b);
    if (!ptA || !ptB) return null;
    const G = extraOpts.G || chooseGrid(ptA, ptB, padRatio, minPadM, maxCells);
    const ringDiag = { unclosedRings: 0 };
    const grid = buildCostGridFromElements(G, elementsArr, modeName, iceState, ringDiag);
    return solveRouteOnPreparedGrid(G, grid, ptA, ptB, {
      ...extraOpts,
      mode: modeName,
      iceState,
      elements: elementsArr,
      unclosedRings: ringDiag.unclosedRings
    });
  }

  // Поддержка вызова routeOnGrid(a, b, optsObject)
  let actualMode = typeof mode === 'string' ? mode : 'boat';
  let actualOpts = (opts && typeof opts === 'object') ? opts : {};
  if (mode && typeof mode === 'object' && !Array.isArray(mode)) {
    actualOpts = mode;
    actualMode = actualOpts.mode || 'boat';
  }

  return _routeOnGridAsyncInternal(a, b, actualMode, actualOpts);
}

async function _solvePreparedGridOffMainThread(G, grid, ptA, ptB, solveOpts) {
  if (typeof Worker === 'function' && grid && grid.length >= 2500 && !solveOpts?.forceMainThread) {
    try {
      const bridgeMod = await import(/* webpackMode: "eager" */ '../../core/compute-bridge.js?v=2.9.2-r286').catch(() => null);
      if (bridgeMod?.solvePreparedGridViaWorker) {
        const res = await bridgeMod.solvePreparedGridViaWorker(G, grid, ptA, ptB, solveOpts);
        if (res && Array.isArray(res.points)) {
          return res;
        }
      }
    } catch (_e) {}
  }
  return solveRouteOnPreparedGrid(G, grid, ptA, ptB, solveOpts);
}

async function _routeOnGridAsyncInternal(a, b, mode = 'boat', opts = {}) {
  await _wasmMathLoadPromise;
  const {
    iceState = 'open_water',
    queryOverpass = null,
    getElements = null,
    elements: providedElements = null,
    offline = false,
    padRatio = mode === 'boat' ? 0.35 : 0.30,
    minPadM = 1200,
    maxCells = 140000
  } = opts;

  const ptA = _normLL(a);
  const ptB = _normLL(b);
  if (!ptA || !ptB) return null;
  const G = opts.G || chooseGrid(ptA, ptB, padRatio, minPadM, maxCells);
  const cacheKey = `${mode}|${iceState}|${G.bboxStr}`;
  let elements = Array.isArray(providedElements) && providedElements.length > 0
    ? providedElements
    : _gridOverpassCache.get(cacheKey);
  let fetchMs = 0;

  const bboxParts = String(G.bboxStr || '').split(',').map(Number);
  const hasBboxNums = bboxParts.length === 4 && bboxParts.every(Number.isFinite);
  let fromHydroCache = false;

  await _demSamplerLoadPromise;
  const demMod = _demSamplerMod;
  const tilesOfflineOnly = offline || Boolean(opts.offlineTilesOnly);
  const tileBudgetMs = tilesOfflineOnly
    ? 0
    : (Number.isFinite(opts.tileNetworkBudgetMs) ? Math.max(0, Number(opts.tileNetworkBudgetMs)) : (Array.isArray(providedElements) && providedElements.length > 0 ? 750 : 900));
  // Параллельно с загрузкой водного графа подгружаем 3D-высоты DEM и спутниковую постоянность воды JRC (кеш мгновенно, сеть с жёстким лимитом)
  const demPromise = ((mode === 'boat' || mode === 'snowmobile' || mode === 'offroad') && opts.useDem !== false && demMod?.loadDemFieldForGrid)
    ? demMod.loadDemFieldForGrid(G, { offline: tilesOfflineOnly, maxNetworkBudgetMs: tileBudgetMs }).catch(() => ({ elevations: null, hasData: false }))
    : Promise.resolve({ elevations: null, hasData: false });
  const jrcPromise = (mode === 'boat' && opts.useJrc !== false && demMod?.loadWaterOccurrenceFieldForGrid)
    ? demMod.loadWaterOccurrenceFieldForGrid(G, { offline: tilesOfflineOnly, maxNetworkBudgetMs: tileBudgetMs }).catch(() => ({ occurrence: null, hasData: false }))
    : Promise.resolve({ occurrence: null, hasData: false });

  if (!elements) {
    const t0 = Date.now();
    // 1. Сначала пробуем мгновенный офлайн-кеш гидрографии по секторам в IndexedDB (10-30 мс)
    if (mode === 'boat' && hasBboxNums && demMod?.getCachedWaterElementsForBbox) {
      const idbEls = await demMod.getCachedWaterElementsForBbox(bboxParts[0], bboxParts[1], bboxParts[2], bboxParts[3]).catch(() => null);
      if (Array.isArray(idbEls) && idbEls.length > 0) {
        elements = idbEls;
        fromHydroCache = true;
        fetchMs = Date.now() - t0;
      }
    }
    if (!elements) {
      if (offline) return null;
      if (typeof getElements === 'function') {
        elements = await getElements(G, mode);
      } else if (typeof queryOverpass === 'function') {
        const fastBoatQ = `[out:json][timeout:10];(way["waterway"~"^(river|stream|canal|fairway|riverbank|weir|dam|waterfall)$"](${G.bboxStr});way["water"="river"](${G.bboxStr});way["natural"~"^(sand|shoal|shingle|beach)$"](${G.bboxStr});way["place"~"^(island|islet)$"](${G.bboxStr}););out geom;`;
        const q = mode === 'boat'
          ? (G.directKm > 25
              ? fastBoatQ
              : `[out:json][timeout:8];(way["waterway"~"^(river|stream|canal|fairway|riverbank|weir|dam|waterfall)$"](${G.bboxStr});way["natural"="water"](${G.bboxStr});relation["natural"="water"](${G.bboxStr});way["landuse"="reservoir"](${G.bboxStr});relation["landuse"="reservoir"](${G.bboxStr});way["natural"~"^(sand|shoal|shingle|beach|mud|bare_rock)$"](${G.bboxStr});way["place"~"^(island|islet)$"](${G.bboxStr}););out geom;`)
          : `[out:json][timeout:8];(way["highway"~"^(track|path|winter_road|service|unclassified|residential)$"](${G.bboxStr});way["winter_road"="yes"](${G.bboxStr});way["ice_road"="yes"](${G.bboxStr});way["man_made"="cutline"](${G.bboxStr});way["natural"~"^(water|wood|wetland)$"](${G.bboxStr});relation["natural"="water"](${G.bboxStr});way["landuse"~"^(forest|reservoir)$"](${G.bboxStr});way["building"](${G.bboxStr});way["barrier"~"^(fence|wall)$"](${G.bboxStr}););out geom;`;
        let data = await queryOverpass(q, 11000);
        elements = data?.elements;
        if (mode === 'boat' && G.directKm <= 25 && (!Array.isArray(elements) || elements.length === 0)) {
          data = await queryOverpass(fastBoatQ, 9000);
          elements = data?.elements;
        }
      } else {
        return null;
      }
      fetchMs = Date.now() - t0;
      if (!Array.isArray(elements) || elements.length === 0) {
        elements = [];
      }
    }
    if (elements.length > 0) _gridOverpassCache.set(cacheKey, elements);
  }

  if (typeof opts.onProgress === 'function') {
    try { opts.onProgress(45, 'Анализ рельефа 3D DEM...'); } catch (_e) {}
  }
  const [demField, jrcField] = await Promise.all([demPromise, jrcPromise]);
  const ringDiag = { unclosedRings: 0 };

  if (typeof opts.onProgress === 'function') {
    try { opts.onProgress(75, mode === 'boat' ? 'Поиск глубокого русла...' : 'Расчёт маршрута...'); } catch (_e) {}
  }

  let solved = null;
  if (Array.isArray(elements) && elements.length > 0) {
    const grid = buildCostGridFromElements(G, elements, mode, iceState, ringDiag);
    let jrcStats = null;
    if (mode === 'boat' && jrcField?.hasData && jrcField.occurrence && demMod?.applyWaterOccurrenceCostModifiers) {
      jrcStats = demMod.applyWaterOccurrenceCostModifiers(G, grid, jrcField.occurrence);
    }
    let demStats = null;
    if (mode === 'boat' && demField?.hasData && demField.elevations && demMod?.applyDemWaterCostModifiers) {
      demStats = demMod.applyDemWaterCostModifiers(G, grid, demField.elevations);
    } else if ((mode === 'snowmobile' || mode === 'offroad') && demField?.hasData && demField.elevations && demMod?.applyDemSlopeCostModifiers) {
      demStats = demMod.applyDemSlopeCostModifiers(G, grid, demField.elevations, mode);
    }
    if (jrcStats?.jrcUsed) {
      demStats = {
        ...(demStats || {}),
        jrcUsed: true,
        shoalPenalizedCells: Number(demStats?.shoalPenalizedCells || 0) + Number(jrcStats.shoalPenalizedCells || 0),
        thalwegBoostedCells: Number(demStats?.thalwegBoostedCells || 0) + Number(jrcStats.deepChannelBoostedCells || 0),
        jrcIslandsBlocked: Number(jrcStats.islandsBlockedCells || 0)
      };
    }
    solved = await _solvePreparedGridOffMainThread(G, grid, ptA, ptB, {
      ...opts,
      mode,
      iceState,
      elements,
      unclosedRings: ringDiag.unclosedRings,
      fetchMs,
      demStats,
      fromHydroCache
    });
  }

  // Если локальный кеш секторов оказался неполным и путь не построился — повторяем запрос по живому Overpass
  if (!solved && fromHydroCache && !offline && mode === 'boat') {
    const tLive = Date.now();
    let liveEls = null;
    if (typeof getElements === 'function') {
      liveEls = await getElements(G, mode).catch(() => null);
    } else if (typeof queryOverpass === 'function') {
      const liveQ = `[out:json][timeout:10];(way["waterway"~"^(river|stream|canal|fairway|riverbank|weir|dam|waterfall)$"](${G.bboxStr});way["water"="river"](${G.bboxStr});way["natural"~"^(sand|shoal|shingle|beach)$"](${G.bboxStr});way["place"~"^(island|islet)$"](${G.bboxStr}););out geom;`;
      const liveData = await queryOverpass(liveQ, 11000).catch(() => null);
      liveEls = liveData?.elements;
    }
    if (Array.isArray(liveEls) && liveEls.length > 0) {
      elements = liveEls;
      fromHydroCache = false;
      fetchMs += (Date.now() - tLive);
      _gridOverpassCache.set(cacheKey, elements);
      const liveRingDiag = { unclosedRings: 0 };
      const liveGrid = buildCostGridFromElements(G, elements, mode, iceState, liveRingDiag);
      let liveJrcStats = null;
      if (jrcField?.hasData && jrcField.occurrence && demMod?.applyWaterOccurrenceCostModifiers) {
        liveJrcStats = demMod.applyWaterOccurrenceCostModifiers(G, liveGrid, jrcField.occurrence);
      }
      let liveDemStats = null;
      if (demField?.hasData && demField.elevations && demMod?.applyDemWaterCostModifiers) {
        liveDemStats = demMod.applyDemWaterCostModifiers(G, liveGrid, demField.elevations);
      }
      if (liveJrcStats?.jrcUsed) {
        liveDemStats = {
          ...(liveDemStats || {}),
          jrcUsed: true,
          shoalPenalizedCells: Number(liveDemStats?.shoalPenalizedCells || 0) + Number(liveJrcStats.shoalPenalizedCells || 0),
          thalwegBoostedCells: Number(liveDemStats?.thalwegBoostedCells || 0) + Number(liveJrcStats.deepChannelBoostedCells || 0),
          jrcIslandsBlocked: Number(liveJrcStats.islandsBlockedCells || 0)
        };
      }
      solved = await _solvePreparedGridOffMainThread(G, liveGrid, ptA, ptB, {
        ...opts,
        mode,
        iceState,
        elements,
        unclosedRings: liveRingDiag.unclosedRings,
        fetchMs,
        demStats: liveDemStats,
        fromHydroCache: false
      });
    }
  }

  // Fallback для малых неразмеченных рек: если OSM-воды нет или путь разорван, идём по тальвегу 3D-рельефа DEM
  if (!solved && mode === 'boat' && (!Array.isArray(elements) || elements.length === 0) && demField?.hasData && demField.elevations && opts.allowDemThalwegFallback !== false) {
    const demGrid = _buildDemThalwegFallbackGrid(G, demField.elevations);
    if (demGrid) {
      solved = await _solvePreparedGridOffMainThread(G, demGrid, ptA, ptB, {
        ...opts,
        mode: 'boat',
        iceState,
        elements: elements || [],
        unclosedRings: ringDiag.unclosedRings,
        fetchMs,
        demStats: { demUsed: true, shoalPenalizedCells: 0, thalwegBoostedCells: 0 },
        demFallback: true,
        allowGapBridging: false,
        fromHydroCache
      });
    }
  }
  if (solved && mode === 'boat' && demField?.hasData && demField.elevations && demMod?.analyzeRiverProfileElevation && Array.isArray(solved.points)) {
    try {
      const slopeInfo = demMod.analyzeRiverProfileElevation(G, demField.elevations, solved.points);
      solved.diag = { ...(solved.diag || {}), riverSlope: slopeInfo };
    } catch (_e) {}
  }
  return solved;
}

/**
 * Асинхронный расчёт маршрута по сетке A* (с поддержкой фонового воркера compute-bridge.js).
 * Поддерживает сигнатуры:
 * - routeOnGridAsync(G, startLL, goalLL, opts = {})
 * - routeOnGridAsync(startLL, goalLL, modeOrElements, opts = {})
 */
export async function routeOnGridAsync(G, startLL, goalLL, opts = {}) {
  await _wasmMathLoadPromise;

  // Если первый аргумент — подготовленная сетка G (chooseGrid)
  if (G && typeof G === 'object' && !Array.isArray(G) && typeof G.cols === 'number' && typeof G.rows === 'number') {
    const a = _normLL(startLL);
    const b = _normLL(goalLL);
    if (!a || !b) return null;
    const extraOpts = (opts && typeof opts === 'object') ? opts : {};
    const elements = Array.isArray(extraOpts.elements)
      ? extraOpts.elements
      : (Array.isArray(G.elements) ? G.elements : null);

    if (elements && elements.length > 0 && !extraOpts.grid && !G.costGrid) {
      try {
        const bridgeMod = await import(/* webpackMode: "eager" */ '../../core/compute-bridge.js?v=2.9.2-r286').catch(() => null);
        if (bridgeMod?.routeOnGridViaWorker) {
          const wRes = await bridgeMod.routeOnGridViaWorker(a, b, elements, extraOpts);
          if (wRes && Array.isArray(wRes.points)) return wRes;
        }
      } catch (_e) {}
    }

    const modeName = extraOpts.mode || G.mode || 'boat';
    const iceState = extraOpts.iceState || G.iceState || 'open_water';
    const ringDiag = { unclosedRings: G.ringDiag?.unclosedRings || 0 };
    const grid = extraOpts.grid || extraOpts.costGrid || G.costGrid ||
      buildCostGridFromElements(G, elements || [], modeName, iceState, ringDiag);
    return solveRouteOnPreparedGrid(G, grid, a, b, {
      ...extraOpts,
      mode: modeName,
      iceState,
      elements: elements || [],
      unclosedRings: ringDiag.unclosedRings
    });
  }

  // Если вызвано как routeOnGridAsync(a, b, modeOrElements, opts)
  const a = _normLL(G);
  const b = _normLL(startLL);
  if (!a || !b) return null;
  if (Array.isArray(goalLL)) {
    try {
      const bridgeMod = await import(/* webpackMode: "eager" */ '../../core/compute-bridge.js?v=2.9.2-r286').catch(() => null);
      if (bridgeMod?.routeOnGridViaWorker) {
        const wRes = await bridgeMod.routeOnGridViaWorker(a, b, goalLL, opts);
        if (wRes && Array.isArray(wRes.points)) return wRes;
      }
    } catch (_e) {}
    return routeOnGrid(a, b, goalLL, opts);
  }
  return _routeOnGridAsyncInternal(a, b, typeof goalLL === 'string' ? goalLL : 'boat', (opts && typeof opts === 'object') ? opts : {});
}
