// Проверки правок r310: свежесть GPS, гистерезис «движется», подбор слипа и комбинированный маршрут для нарисованной линии.
// Функции geo.module.js вырезаются из исходника по границам и исполняются в изолированном контексте со стабами.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const geoSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8');
let passed = 0;
function ok(name, cond) { assert.ok(cond, name); passed++; console.log('OK  ', name); }

function slice(startMarker, endMarker) {
  const a = geoSrc.indexOf(startMarker);
  const b = geoSrc.indexOf(endMarker, a + 1);
  assert.ok(a >= 0 && b > a, `не найден фрагмент ${startMarker}`);
  return geoSrc.slice(a, b).replace(/\bexport\s+$/, '');
}
function haversineKm(la1, lo1, la2, lo2) {
  const R = 6371, d2r = Math.PI / 180;
  const dLa = (la2 - la1) * d2r, dLo = (lo2 - lo1) * d2r;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * d2r) * Math.cos(la2 * d2r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ---------- 1. geo.gps: устаревшая позиция не считается реальной ----------
{
  const gpsSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.gps.js'), 'utf8')
    .replace(/^import .*$/gm, '')
    .replace(/export /g, '');
  const store = { getState: () => ({ lat: 66.08, lon: 76.65, savedSpots: [] }) };
  const ctx = {
    safeModuleRun: (_t, fn, fb) => { try { return fn(); } catch (_e) { return fb; } },
    store, calcHaversineKm: haversineKm, calcBearingDeg: () => 0,
    localStorage: { getItem: () => null, setItem: () => {} },
    Date: { now: () => 1_000_000 },
    Number, Math, JSON, Array, Object, String, Boolean, Date2: Date
  };
  ctx._host = ctx; vm.createContext(ctx);
  vm.runInContext(gpsSrc + '\nthis.api = { getTrueUserGpsCoords, _saveRealUserGpsCoords, LAST_REAL_GPS_MAX_AGE_MS };', ctx);
  const api = ctx.api;
  api._saveRealUserGpsCoords(66.1, 76.7, 8);
  ctx.Date.now = () => 1_000_000 + 30_000;
  const fresh = api.getTrueUserGpsCoords(null, null);
  ok('GPS: позиция 30 с назад — реальная', fresh.isRealGps === true && fresh.lat === 66.1);
  ctx.Date.now = () => 1_000_000 + 6 * 3600_000;
  const stale = api.getTrueUserGpsCoords(null, null);
  ok('GPS: позиция 6 часов назад — НЕ реальная (stale)', stale.isRealGps === false && stale.stale === true);
  const live = api.getTrueUserGpsCoords(null, { hasRealFix: true, lat: 66.2, lon: 76.8, acc: 5 });
  ok('GPS: живой фикс всегда реальный', live.isRealGps === true && live.lat === 66.2);
}

// ---------- 2. гистерезис «движется» ----------
{
  const code = slice('const USER_MOVE_ON_MPS', 'let _movingStartedTs');
  const ctx = { _isUserMoving: false };
  ctx._host = ctx; vm.createContext(ctx);
  vm.runInContext(code.replace(/^const /gm, 'var ').replace(/^let /gm, 'var ') + '\nthis.f = _resolveUserMovingState; this.set = (v) => { _isUserMoving = v; };', ctx);
  let t = 0, moving = false;
  const step = (sp, held = false) => { t += 1000; moving = ctx.f(sp, held, t); ctx.set(moving); return moving; };
  const flips = [];
  let prev = false;
  // скорость «гуляет» вокруг прежнего порога 1.2 м/с (шаг пешком, GPS-шум)
  for (const sp of [1.0, 1.3, 1.1, 1.25, 1.19, 1.3, 0.9, 1.22, 1.1, 1.28, 1.15]) {
    const m = step(sp);
    if (m !== prev) flips.push(t);
    prev = m;
  }
  ok('Гистерезис: шум 0.9–1.3 м/с не переключает «движется» ни разу', flips.length === 0);
  ok('Гистерезис: устойчивые 2 м/с включают движение', step(2.0) === true);
  ok('Гистерезис: кратковременное замедление до 0.3 м/с не выключает сразу', step(0.3) === true && step(0.3) === true);
  step(0.3); step(0.3);
  ok('Гистерезис: 4+ секунды ниже 0.7 м/с выключают движение', step(0.3) === false);
  ok('Гистерезис: «удержание» GPS-фильтра (held) выключает сразу', (step(2.0), step(2.0, true)) === false);
}

// ---------- 3. подбор слипа ----------
{
  const code = slice('function _filterWaterElementsNearPoint(', 'async function _queryOverpassJson(');
  const makeCtx = (saved) => {
    const ctx = {
      calcHaversineKm: haversineKm,
      normalizeSpotCatKey: (k) => String(k || ''),
      _extractLocalMap3dTerrainForBbox: () => null,
      _forceOfflineTestMode: true, isOfflineMapTestModeActive: () => true,
      _queryOverpassJson: async () => null,
      navigator: { onLine: false },
      Number, Math, String, Array, Set, Promise
    };
    ctx._host = ctx; vm.createContext(ctx);
    vm.runInContext(code + '\nthis.find = _findCandidateSlipwaysForBoatRoute; this.near = _filterWaterElementsNearPoint;', ctx);
    ctx.state = { savedSpots: saved, circleItems: [] };
    return ctx;
  };
  const home = [66.08, 76.65];
  const waterStart = [66.30, 77.00];     // начало нарисованной линии на реке
  const goal = [66.50, 77.40];
  const farSlip = { lat: 66.30 + 0.60, lon: 77.00, name: 'Слип на другой реке', cat: 'slip' }; // ~67 км от начала воды
  const nearSlip = { lat: 66.31, lon: 77.02, name: 'Слип у начала линии', cat: 'slip' };

  let c = makeCtx([farSlip, nearSlip]);
  let res = await c.find(home, goal, c.state, null, waterStart);
  ok('Слип: выбран слип рядом с началом линии, а не «сохранённый» на другой реке', res.length >= 1 && res[0].name === 'Слип у начала линии');
  ok('Слип: слип дальше 40 км от начала воды отсеян', !res.some(r => r.name === 'Слип на другой реке'));

  c = makeCtx([farSlip]);
  res = await c.find(home, goal, c.state, null, waterStart);
  ok('Слип: если рядом с водой слипов нет — далёкий сохранённый НЕ подставляется', res.length === 0);

  // старое поведение без waterStartPt сохранено
  c = makeCtx([farSlip, nearSlip]);
  res = await c.find(home, goal, c.state, null, null);
  ok('Слип: вызов без waterStartPt работает как раньше (обратная совместимость)', res.length >= 1);

  // «вода маршрута»: пруд у дома не должен считаться водой маршрута
  const mkEl = (pts) => ({ tags: { natural: 'water' }, geometry: pts.map(([lat, lon]) => ({ lat, lon })) });
  const pond = mkEl([[66.081, 76.651], [66.082, 76.652], [66.083, 76.651]]);
  const river = mkEl([[66.29, 76.99], [66.30, 77.00], [66.31, 77.01]]);
  const routeWater = c.near([pond, river], waterStart, 1.0);
  ok('Вода маршрута: из двух водоёмов выбрана только река у начала линии', routeWater.length === 1 && routeWater[0] === river);
}

// ---------- 4. структура комбинированного маршрута ----------
{
  const i0 = geoSrc.indexOf('async function _computeSmartTransportRouteInner(');
  const body = geoSrc.slice(i0, i0 + 30000);
  ok('Маршрут: блок слипа больше не отключён для «нарисовать пальцем»', !/if \(!isFreehand && !origOpts\?\.waterOnly/.test(body) && body.includes('(!isFreehand || freehandLandStart)'));
  ok('Маршрут: автоплечо едет от позиции пользователя (landStartPt), а не от начала линии', body.includes("_fetchRoutedSegmentForTransport(landStartPt, slipPt, 'car')"));
  ok('Маршрут: выбранный слип принудительно включает старт «от GPS»', body.includes("const resolvedStartOrigin = origOpts?.selectedSlipway\n    ? 'user_gps'"));
  ok('Маршрут: отсутствие водных данных (null) не трактуется как «старт на воде»', body.includes('startWaterDistKm !== null ? startWaterDistKm > 0.30 : landToWaterKm > 1.0'));
  ok('Маршрут: перед построением запрашивается свежий GPS-фикс', body.includes('acquireFreshHighAccuracyGpsFix(1500)') && body.includes('_liveFixAgeMs > 60000'));
}

// ---------- 5. курсор ----------
{
  const i0 = geoSrc.indexOf('export function updateLiveUserGpsMarkerOnMap()');
  const body = geoSrc.slice(i0, i0 + 2600);
  ok('Курсор: не рисуется на синтетических запасных координатах (только реальный или устаревший GPS)', body.includes('if (!hasUsableGps)') && body.includes('realPos.isRealGps || realPos.isLastKnown'));
  ok('Курсор: в 3D нет запасного маркера по центру контейнера', body.includes('const fb3d = document.getElementById'));
}


// ---------- 6. поведенческий прогон _computeSmartTransportRouteInner (со стабами внешних функций) ----------
{
  const fnCode = slice('async function _computeSmartTransportRouteInner(', '// Расчёт ТОП-10 рыб региона в выбранной точке карты');
  const helpers = slice('function _filterWaterElementsNearPoint(', 'async function _queryOverpassJson(');
  const calcMin = slice('function _calcMinDistKmToWaterElements(', 'async function _findCandidateSlipwaysForBoatRoute(');
  const coverCheck = slice('function _isWaterCorridorCoveringEndpoints(', 'function _extractLocalMap3dWaterForBbox(');
  const spurs = slice('function _stripBoatOutAndBackSpurs(', '// Построение маршрута в зависимости от выбранного способа передвижения');

  const HOME = [66.08, 76.65];
  const SLIP = { lat: 66.305, lon: 77.005, name: 'Слип у начала линии', cat: 'slip' };
  const stroke = [];
  for (let i = 0; i < 20; i++) stroke.push([66.30 + i * 0.008, 77.00 + i * 0.010]);

  function run({ mode, origin, water, saved }) {
    const calls = { car: [], water: [], toasts: [] };
    const riverEls = water ? [
      { tags: { waterway: 'river' }, geometry: stroke.map(([lat, lon]) => ({ lat, lon })) },
      { tags: { waterway: 'river' }, geometry: stroke.map(([lat, lon]) => ({ lat: lat + 0.0005, lon })) }
    ] : null;
    const ctx = {
      store: { getState: () => ({ weatherDays: [], dayIdx: 0, iceState: 'open_water', savedSpots: saved, circleItems: [] }) },
      getTrueUserGpsCoords: () => ({ lat: HOME[0], lon: HOME[1], isRealGps: true }),
      acquireFreshHighAccuracyGpsFix: async () => null,
      _liveGpsFix: { hasRealFix: true, ts: Date.now() }, getLiveGpsFix: () => ({ hasRealFix: true, ts: Date.now() }),
      calcHaversineKm: haversineKm,
      _arcRouteBuilderMode: null, _arcBuiltRoute: null, _arcRouteBuildSeq: 1,
      showToast: (m) => calls.toasts.push(m),
      localStorage: { getItem: () => null },
      window: {}, navigator: { onLine: false },
      _boatWinterOverrideConfirmed: true, _forceOfflineTestMode: true, isOfflineMapTestModeActive: () => true,
      _extractLocalMap3dWaterForBbox: () => riverEls,
      _extractLocalMap3dTerrainForBbox: () => null,
      _getWaterElementsForGrid: async () => null,
      _queryOverpassJson: async () => null,
      normalizeSpotCatKey: (k) => String(k || ''),
      _fetchRoutedSegmentForTransport: async (a, b, m) => { calls.car.push({ a, b, m }); return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]; },
      _buildOsmNetworkPathBetween: async (a, b, m, o) => { calls.water.push({ a, b, o }); return [a, b]; },
      evaluateRouteSegments: (pts) => {
        let km = 0;
        for (let i = 1; i < pts.length; i++) km += haversineKm(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
        return { totalKm: km, waterKm: km, gapKm: 0, hasGaps: false, turns: [], etaMin: Math.round(km * 2) };
      },
      getTransportRouteSurfaceHint: () => '',
      Number, Math, String, Array, Set, Promise, Boolean, Object, Infinity, Date, JSON
    };
    ctx._host = ctx; vm.createContext(ctx);
    vm.runInContext(helpers + '\n' + calcMin + '\n' + coverCheck + '\n' + spurs + '\n' + fnCode + '\nthis.inner = _computeSmartTransportRouteInner;', ctx);
    return ctx.inner(stroke, 'boat', mode, origin, 1, () => {}).then((r) => ({ r, calls }));
  }

  // 6a. нарисованная линия, старт «от моего места», вода известна
  {
    const { r, calls } = await run({ mode: 'freehand', origin: 'user_gps', water: true, saved: [SLIP] });
    ok('Сценарий freehand + «от меня»: построен комбинированный маршрут со слипом', Boolean(r?.multimodal?.slipway) && r.multimodal.slipway.name === SLIP.name);
    ok('Сценарий freehand: дорога на авто начинается у пользователя и ведёт к слипу', calls.car.length === 1 && calls.car[0].a[0] === HOME[0] && calls.car[0].b[0] === SLIP.lat);
    ok('Сценарий freehand: водный участок начинается от слипа', calls.water.length >= 1 && calls.water[0].a[0] === SLIP.lat && calls.water[0].a[1] === SLIP.lon);
    ok('Сценарий freehand: линия уходит до конца штриха', Math.abs(r.points[r.points.length - 1][0] - stroke[stroke.length - 1][0]) < 1e-6);
    ok('Сценарий freehand: дом не попал в водную цепочку (нет пунктира дом→река)', !calls.water.some(c => c.a[0] === HOME[0] && c.a[1] === HOME[1]));
  }
  // 6b. нет данных о воде (null) — раньше это означало «старт на воде», слип не искался
  {
    const { r, calls } = await run({ mode: 'freehand', origin: 'user_gps', water: false, saved: [SLIP] });
    ok('Сценарий без водных данных: слип всё равно подбирается (по расстоянию до начала линии)', Boolean(r?.multimodal?.slipway) && calls.car.length === 1);
  }
  // 6c. слипов нет вообще и воды в данных нет — прежнее поведение: старт из позиции пользователя, участок до воды пунктиром
  {
    const { r, calls } = await run({ mode: 'freehand', origin: 'user_gps', water: false, saved: [] });
    ok('Сценарий без слипа и без данных: комбинированный маршрут не выдумывается, старт из позиции пользователя', !r.multimodal && calls.water[0].a[0] === HOME[0]);
  }
  // 6c-bis. слипов нет, но вода известна — запасной вариант «ближайший выход к воде» у начала линии (как и раньше, но у линии, а не у дома)
  {
    const { r } = await run({ mode: 'freehand', origin: 'user_gps', water: true, saved: [] });
    const sl = r?.multimodal?.slipway;
    ok('Сценарий без слипов, вода известна: «выход к воде» выбирается у начала линии, а не у дома', Boolean(sl) && sl.source === 'water_access' && haversineKm(sl.lat, sl.lon, stroke[0][0], stroke[0][1]) < 1.5);
  }
  // 6d. «от первой точки» — как раньше, без автоплеча
  {
    const { r, calls } = await run({ mode: 'freehand', origin: 'first_point', water: true, saved: [SLIP] });
    ok('Сценарий «от первой точки»: автоплечо не строится (выбор пользователя сохранён)', !r.multimodal && calls.car.length === 0);
  }
  // 6e. ручной слип для нарисованной линии (раньше игнорировался)
  {
    const manual = { id: 'slip_manual_1', lat: 66.2, lon: 76.9, name: 'Слип (на карте)', source: 'manual' };
    const { r, calls } = await run({ mode: 'freehand', origin: { startOrigin: 'first_point', selectedSlipway: manual }, water: true, saved: [] });
    ok('Ручной слип для нарисованной линии применяется и включает старт от GPS', r?.multimodal?.slipway?.id === manual.id && calls.car[0].a[0] === HOME[0]);
    ok('Ручной слип строит прямой водный маршрут [слип -> точка лова] без возврата к старту штриха', calls.water.length === 1 && calls.water[0].a[0] === manual.lat && Math.abs(calls.water[0].b[0] - stroke[stroke.length - 1][0]) < 1e-6 && calls.water[0].o.guideLine === null);
  }
}


// 7. Проверка r311: _isValidCoord и защита от Null Island (0,0) при 2-аргументном updateUserHeading
{
  const map3dSrc = fs.readFileSync('js/modules/geo/geo.map3d.js', 'utf8');
  const mValid = map3dSrc.match(/function _isValidCoord\(lat, lon\) \{[\s\S]*?\n\}/);
  ok('r311: найдена функция _isValidCoord в geo.map3d.js', Boolean(mValid));
  const isValidCoord = new Function('lat', 'lon', mValid[0] + '\nreturn _isValidCoord(lat, lon);');

  ok('r311: _isValidCoord отклоняет (null, null)', isValidCoord(null, null) === false);
  ok('r311: _isValidCoord отклоняет (undefined, undefined)', isValidCoord(undefined, undefined) === false);
  ok('r311: _isValidCoord отклоняет ("", "")', isValidCoord('', '') === false);
  ok('r311: _isValidCoord отклоняет (0, 0) Null Island', isValidCoord(0, 0) === false);
  ok('r311: _isValidCoord отклоняет (false, true)', isValidCoord(false, true) === false);
  ok('r311: _isValidCoord отклоняет вне диапазона (95, 76)', isValidCoord(95, 76) === false);
  ok('r311: _isValidCoord принимает Новый Уренгой (66.0833, 76.68)', isValidCoord(66.0833, 76.68) === true);
  ok('r311: _isValidCoord принимает экватор вне Null Island (0, 30)', isValidCoord(0, 30) === true);
}

console.log(`\n${passed} проверок пройдено`);
