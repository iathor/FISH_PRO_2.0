import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function toDataModuleUrl(code) {
  return 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
}

const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
const gridUrl = toDataModuleUrl(gridSrc);

const boatSrc = fs
  .readFileSync(path.join(ROOT, 'js/modules/geo/boat-router.js'), 'utf8')
  .replace(/from\s+['"]\.\/grid-router\.js(?:\?[^'"]*)?['"]/g, `from '${gridUrl}'`);
const boatUrl = toDataModuleUrl(boatSrc);

const eventsStubUrl = toDataModuleUrl(`export function safeModuleRun(_tag, fn, fb) { try { return fn(); } catch (_e) { return fb; } }`);
const routingSrc = fs
  .readFileSync(path.join(ROOT, 'js/modules/geo/geo.routing.js'), 'utf8')
  .replace(/from\s+['"]\.\.\/\.\.\/core\/events\.js(?:\?[^'"]*)?['"]/g, `from '${eventsStubUrl}'`);
const routingUrl = toDataModuleUrl(routingSrc);

const storeStubUrl = toDataModuleUrl(`export const store = { getState: () => ({ lat: 55.7558, lon: 37.6173, savedSpots: [] }) };`);
const gpsSrc = fs
  .readFileSync(path.join(ROOT, 'js/modules/geo/geo.gps.js'), 'utf8')
  .replace(/from\s+['"]\.\.\/\.\.\/core\/events\.js(?:\?[^'"]*)?['"]/g, `from '${eventsStubUrl}'`)
  .replace(/from\s+['"]\.\.\/\.\.\/core\/store\.js(?:\?[^'"]*)?['"]/g, `from '${storeStubUrl}'`)
  .replace(/from\s+['"]\.\/geo\.routing\.js(?:\?[^'"]*)?['"]/g, `from '${routingUrl}'`);
const gpsUrl = toDataModuleUrl(gpsSrc);

const { makeProj, chooseGrid, buildCostGridFromElements, distToLand, routeOnGrid, assembleRings, smoothBoatCurveOnGrid } = await import(gridUrl);
const { routeBoatRobust, LADDER } = await import(boatUrl);
const { evaluateRouteSegments } = await import(routingUrl);
const { getTrueUserGpsCoords } = await import(gpsUrl);

const P = makeProj(66, 78);
const ll = ([x, y]) => { const [la, lo] = P.toLL(x, y); return { lat: la, lon: lo }; };
function ribbon(pts, w) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    dx /= l;
    dy /= l;
    L.push([pts[i][0] - dy * w / 2, pts[i][1] + dx * w / 2]);
    R.push([pts[i][0] + dy * w / 2, pts[i][1] - dx * w / 2]);
  }
  return L.concat(R.reverse());
}
const poly = (c, w) => {
  const g = ribbon(c, w).map(ll);
  g.push(g[0]);
  return [{ type: 'way', tags: { natural: 'water' }, geometry: g }];
};
const ok = (name, cond) => {
  console.log((cond ? 'OK   ' : 'FAIL ') + name);
  if (!cond) process.exitCode = 1;
};

// 1. U-образная излучина: хорда 3 км, по воде 33 км
const u = [];
for (let y = 0; y >= -15000; y -= 250) u.push([0, y]);
for (let x = 0; x <= 3000; x += 250) u.push([x, -15000]);
for (let y = -15000; y <= 0; y += 250) u.push([3000, y]);
let r = await routeBoatRobust(P.toLL(0, -100), P.toLL(3000, -100), {
  queryOverpass: async () => ({ elements: poly(u, 300) })
});
ok('излучина найдена (3-я ступень)', r.ok && r.diag.tries.length === 3 && r.diag.tries[2].ok);

// 2. 100 км, меандры, река 200 м
const c = [];
for (let x = 0; x <= 100000; x += 500) c.push([x, 3000 * Math.sin(x / 12000)]);
r = await routeBoatRobust(P.toLL(...c[0]), P.toLL(...c[c.length - 1]), {
  queryOverpass: async () => ({ elements: poly(c, 200) })
});
ok('100 км меандры найдены и уточнены', r.ok && r.diag.refined >= 4);

// 3. 100 км, полигон реки 150/300/600 м (консервативная растеризация)
const line = [];
for (let x = 0; x <= 100000; x += 500) line.push([x, 300 * Math.sin(x / 9000)]);
for (const w of [150, 300, 600]) {
  const g = await routeOnGrid(P.toLL(...line[0]), P.toLL(...line[line.length - 1]), 'boat', {
    queryOverpass: async () => ({ elements: poly(line, w) }),
    padRatio: 0.35,
    minPadM: 1200,
    maxCells: 140000
  });
  ok('100 км, река ' + w + ' м', !!g);
}

// 4. Разрыв в данных 4 км → честный отказ
r = await routeBoatRobust(P.toLL(0, 0), P.toLL(20000, 0), {
  queryOverpass: async () => ({
    elements: [
      ...poly([[0, 0], [8000, 0]], 200),
      ...poly([[12000, 0], [20000, 0]], 200)
    ]
  })
});
ok('разрыв в данных → no_water_path', r.ok === false && r.reason === 'no_water_path');

// 5. Проверка подсчета незамкнутых колец assembleRings и параметров LADDER
const ringDiag = { unclosedRings: 0 };
assembleRings([
  { type: 'way', role: 'outer', geometry: [{ lat: 66.0, lon: 78.0 }, { lat: 66.01, lon: 78.0 }, { lat: 66.01, lon: 78.02 }] }
], 'outer', ringDiag);
ok('подсчет незамкнутых колец diag.unclosedRings и LADDER', ringDiag.unclosedRings === 1 && LADDER.length === 3);

// 6. Проверка evaluateRouteSegments с boatGaps и getTrueUserGpsCoords без жесткого Нового Уренгоя
const segEval = evaluateRouteSegments([[55.75, 37.61], [55.80, 37.61], [55.90, 37.61]], 'boat', [[1, 2]]);
const fallbackGps = getTrueUserGpsCoords({ lat: 55.7558, lon: 37.6173, savedSpots: [] }, null);
ok('evaluateRouteSegments (waterKm/gapKm/hasGaps) и фоллбэк GPS', segEval.hasGaps && segEval.waterKm > 0 && segEval.gapKm > 0 && fallbackGps.lat === 55.7558);

// 7. Обход песчаной косы/отмели (natural=sand / natural=shoal) внутри полигона реки
{
  const riverEls = poly([[0, 0], [4000, 0]], 800);
  const sandbarPts = [
    [1500, -150], [2500, -150], [2500, 200], [1500, 200], [1500, -150]
  ].map(ll);
  const shoalWay = { type: 'way', tags: { natural: 'sand' }, geometry: sandbarPts };
  const resSand = await routeOnGrid(P.toLL(200, 0), P.toLL(3800, 0), 'boat', {
    queryOverpass: async () => ({ elements: [...riverEls, shoalWay] }),
    padRatio: 0.35,
    minPadM: 600,
    maxCells: 140000
  });
  let hitSandbar = false;
  if (resSand && Array.isArray(resSand.points) && resSand.points.length >= 2) {
    for (let i = 0; i < resSand.points.length; i++) {
      const [px, py] = P.toM(resSand.points[i][0], resSand.points[i][1]);
      if (px > 1560 && px < 2440 && py > -110 && py < 160) hitSandbar = true;
      if (i > 0) {
        const mLat = (resSand.points[i - 1][0] + resSand.points[i][0]) * 0.5;
        const mLon = (resSand.points[i - 1][1] + resSand.points[i][1]) * 0.5;
        const [mx, my] = P.toM(mLat, mLon);
        if (mx > 1560 && mx < 2440 && my > -110 && my < 160) hitSandbar = true;
      }
    }
  }
  ok('обход песчаной косы (natural=sand) внутри полигона реки', Boolean(resSand && resSand.points.length >= 2 && !hitSandbar));
}

// 8. Предпочтение глубокого центра русла (медиальная ось, sd < 24)
{
  const wideRiver = poly([[0, 0], [3000, 0]], 420);
  const resCenter = await routeOnGrid(P.toLL(200, -150), P.toLL(2800, -150), 'boat', {
    queryOverpass: async () => ({ elements: wideRiver }),
    padRatio: 0.35,
    minPadM: 600,
    maxCells: 140000
  });
  let midYs = [];
  if (resCenter && Array.isArray(resCenter.points)) {
    for (const pt of resCenter.points) {
      const [px, py] = P.toM(pt[0], pt[1]);
      if (px >= 1000 && px <= 2000) midYs.push(py);
    }
  }
  const avgMidY = midYs.length ? midYs.reduce((s, v) => s + v, 0) / midYs.length : -210;
  ok('медиальная ось: маршрут уходит от берега к центру русла', Boolean(resCenter && midYs.length > 0 && Math.abs(avgMidY) < 45));
}

// 9. smoothBoatCurveOnGrid: сглаживание 90-градусного угла без выхода на сушу
{
  const openBox = [[-500, -500], [1500, -500], [1500, 1500], [-500, 1500], [-500, -500]].map(ll);
  const openEls = [{ type: 'way', tags: { natural: 'water' }, geometry: openBox }];
  const aLL = P.toLL(0, 0);
  const cLL = P.toLL(600, 0);
  const bLL = P.toLL(600, 600);
  const G1 = chooseGrid(aLL, bLL, 0.5, 600, 140000);
  const grid1 = buildCostGridFromElements(G1, openEls, 'boat');
  const shore1 = distToLand(grid1, G1.cols, G1.rows);
  const curved = smoothBoatCurveOnGrid(G1, grid1, shore1, [aLL, cLL, bLL]);
  let maxTurnDeg = 0;
  for (let i = 1; i < curved.length - 1; i++) {
    const p0 = P.toM(curved[i - 1][0], curved[i - 1][1]);
    const p1 = P.toM(curved[i][0], curved[i][1]);
    const p2 = P.toM(curved[i + 1][0], curved[i + 1][1]);
    const v1x = p1[0] - p0[0], v1y = p1[1] - p0[1];
    const v2x = p2[0] - p1[0], v2y = p2[1] - p1[1];
    const dot = (v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1);
    const deg = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
    if (deg > maxTurnDeg) maxTurnDeg = deg;
  }
  const endpointsKept =
    curved[0][0] === aLL[0] && curved[0][1] === aLL[1] &&
    curved[curved.length - 1][0] === bLL[0] && curved[curved.length - 1][1] === bLL[1];

  // Узкий Г-образный канал с сушей внутри угла
  const lChan1 = [[-100, -100], [700, -100], [700, 100], [-100, 100], [-100, -100]].map(ll);
  const lChan2 = [[500, -100], [700, -100], [700, 700], [500, 700], [500, -100]].map(ll);
  const lEls = [
    { type: 'way', tags: { natural: 'water' }, geometry: lChan1 },
    { type: 'way', tags: { natural: 'water' }, geometry: lChan2 }
  ];
  const G2 = chooseGrid(aLL, bLL, 0.5, 600, 140000);
  const grid2 = buildCostGridFromElements(G2, lEls, 'boat');
  const shore2 = distToLand(grid2, G2.cols, G2.rows);
  const safeCurved = smoothBoatCurveOnGrid(G2, grid2, shore2, [aLL, cLL, bLL]);
  let crossedLand = false;
  for (let i = 0; i < safeCurved.length; i++) {
    const [cx, cy] = G2.toCell(safeCurved[i][0], safeCurved[i][1]);
    if (!Number.isFinite(grid2[cy * G2.cols + cx])) crossedLand = true;
    if (i > 0) {
      const mLat = (safeCurved[i - 1][0] + safeCurved[i][0]) * 0.5;
      const mLon = (safeCurved[i - 1][1] + safeCurved[i][1]) * 0.5;
      const [mx, my] = G2.toCell(mLat, mLon);
      if (!Number.isFinite(grid2[my * G2.cols + mx])) crossedLand = true;
    }
  }
  ok(
    'smoothBoatCurveOnGrid: плавное скругление 90-градусного угла без выхода на сушу',
    endpointsKept && curved.length > 3 && maxTurnDeg < 65 && !crossedLand
  );
}
