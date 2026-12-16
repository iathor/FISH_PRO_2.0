import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function calcHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function loadEsmModuleInVm(relPath, extraGlobals = {}) {
  const raw = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
  const exportedNames = [];
  const transformed = raw
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/export\s+const\s+([A-Za-z0-9_$]+)/g, (_, n) => {
      exportedNames.push(n);
      return `const ${n}`;
    })
    .replace(/export\s+function\s+([A-Za-z0-9_$]+)/g, (_, n) => {
      exportedNames.push(n);
      return `function ${n}`;
    });
  const wrapper = `${transformed}\n;({ ${exportedNames.join(', ')} })`;
  return vm.runInNewContext(wrapper, { ...extraGlobals });
}

test('P2: geo.geometry.js classifies OSM water bodies and formats distances/transport hints', () => {
  const geom = loadEsmModuleInVm('js/modules/geo/geo.geometry.js', { calcHaversineKm });

  assert.equal(geom.classifyOsmWaterElement({}, 'Уренгойская ГРЭС', false).wType, 'cooling_reservoir');
  assert.equal(geom.classifyOsmWaterElement({ tags: { waterway: 'river' } }, 'р. Пур', false).wType, 'big_river');
  assert.equal(geom.classifyOsmWaterElement({ tags: { waterway: 'stream' } }, 'р. Седе-Яха', false).wType, 'small_river');
  assert.equal(geom.classifyOsmWaterElement({ tags: { natural: 'bay' } }, 'Обская губа', true).wType, 'sea_gulf');
  assert.equal(geom.classifyOsmWaterElement({ tags: { water: 'quarry' } }, 'Карьер 2', false).wType, 'quarry');

  assert.equal(geom.formatExactRouteDistanceRu(0.345), '345 м');
  assert.equal(geom.formatExactRouteDistanceRu(2.0), '2 км');
  assert.equal(geom.formatExactRouteDistanceRu(2.36), '2,4 км');

  assert.match(geom.getTransportRouteSurfaceHint('boat'), /Лодка/);
  assert.match(geom.getTransportRouteSurfaceHint('snowmobile'), /Снегоход/);
  assert.match(geom.getTransportRouteSurfaceHint('car'), /Автомобиль/);
});

test('P2: geo.geometry.js polygon/segment intersection, densification, loop pruning and indoor jitter filter', () => {
  const geom = loadEsmModuleInVm('js/modules/geo/geo.geometry.js', { calcHaversineKm });

  assert.ok(Array.isArray(geom.BUILTIN_RIVER_ISLANDS) && geom.BUILTIN_RIVER_ISLANDS.length >= 3);
  const square = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]];
  assert.equal(geom.isPointInPolygonRing(0.5, 0.5, square), true);
  assert.equal(geom.isPointInPolygonRing(2.0, 2.0, square), false);
  assert.equal(geom.segmentsStrictlyIntersect([0, 0], [1, 1], [0, 1], [1, 0]), true);
  assert.equal(geom.segmentsStrictlyIntersect([0, 0], [0, 1], [1, 0], [1, 1]), false);
  assert.equal(geom.doesSegmentIntersectPolygonRing([-0.5, 0.5], [1.5, 0.5], square), true);

  const densified = geom.densifyWayGeometry([[66.08, 76.68], [66.09, 76.68]], 0.1);
  assert.ok(densified.length > 5, '1.1 km segment at 0.1 km step should produce >5 points');

  // Indoor jitter track: 30 points inside a tiny 50m box claiming 3.5 km distance
  const jitterPts = Array.from({ length: 30 }, (_, i) => ({
    lat: 66.083 + (i % 3) * 0.0001,
    lon: 76.681 + (i % 2) * 0.0001
  }));
  assert.equal(geom.isCorruptedIndoorJitterTrack({ points: jitterPts, totalDistKm: 3.5 }), true);
  assert.equal(geom.isCorruptedIndoorJitterTrack({ points: jitterPts, totalDistKm: 0.4 }), false);
});

test('P2: geo.tracks-export.js builds valid GPX, KML, and CSV with XML/CSV escaping', () => {
  const exp = loadEsmModuleInVm('js/modules/geo/geo.tracks-export.js');

  const gpx = exp.buildSpotsGpxXml([{ lat: 66.083, lon: 76.681, depth: 4.5, name: 'Яма <1> & "Щука"', water: 'big_river' }], '2026-12-15');
  assert.equal(gpx.fileName, 'klev-pro-spots-2026-12-15.gpx');
  assert.match(gpx.xml, /<wpt lat="66\.083" lon="76\.681">/);
  assert.match(gpx.xml, /<name>Яма 1  Щука<\/name>/);

  const kml = exp.buildSpotsKmlXml([{ lat: 66.083, lon: 76.681, depth: 3.0, name: 'Бровка' }], '2026-12-15');
  assert.equal(kml.fileName, 'klev-pro-spots-2026-12-15.kml');
  assert.match(kml.xml, /<coordinates>76\.681,66\.083,-3<\/coordinates>/);

  const trk = exp.buildPhase3RouteGpxXml({
    title: 'Река Пур',
    points: [
      { lat: 66.083, lon: 76.681, ele: 12.4, ts: 1734200000000 },
      [66.090, 76.690]
    ]
  }, '2026-12-15');
  assert.match(trk.xml, /<trkpt lat="66\.0830000" lon="76\.6810000"><ele>12\.4<\/ele><time>/);
  assert.match(trk.xml, /<trkpt lat="66\.0900000" lon="76\.6900000"><\/trkpt>/);

  const csv = exp.buildBathymetryCsv([
    { lat: 66.083, lon: 76.681, depth: 5.2, bottomType: 'Песок "плотный"', note: 'Свал', waterName: 'р. Пур', createdAt: '2026-12-15T10:00:00Z' }
  ], {}, '2026-12-15T10:00:00Z');
  assert.ok(csv.csv.startsWith('\uFEFFlat,lon,depth_m'));
  assert.match(csv.csv, /"Песок ""плотный"""/);
  assert.equal(csv.count, 1);
});

test('P2: geo.module.js delegates geometry and track exports to dedicated submodules', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  assert.match(src, /from '\.\/geo\.geometry\.js\?v=/);
  assert.match(src, /from '\.\/geo\.tracks-export\.js\?v=/);
  assert.doesNotMatch(src, /export function classifyOsmWaterElement\s*\(/);
  assert.doesNotMatch(src, /function _isPointInPolygonRing\s*\(/);
  assert.doesNotMatch(src, /function _pruneRouteSpursAndLoops\s*\(/);
  assert.doesNotMatch(src, /export function formatExactRouteDistanceRu\s*\(/);
  assert.doesNotMatch(src, /export function getTransportRouteSurfaceHint\s*\(/);
});

test('P2: geo.offline-manager.js extracted cleanly (>3000 lines) and bound via bindOfflineManagerHost', () => {
  const geoSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  const offSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  assert.ok(offSrc.split('\n').length > 3000, 'geo.offline-manager.js should hold the full offline subsystem');
  assert.ok(geoSrc.split('\n').length < 14500, 'geo.module.js should shrink by >3000 lines');
  assert.match(geoSrc, /from '\.\/geo\.offline-manager\.js\?v=/);
  assert.match(geoSrc, /bindOfflineManagerHost\(\{/);
  assert.doesNotMatch(geoSrc, /const OFFLINE_DB_NAME = 'KlevProOfflineMapsDB_v5'/);
  assert.match(offSrc, /export function bindOfflineManagerHost/);
  assert.match(offSrc, /export async function openOfflineMapsManagerModal/);
});

test('P2: geo.phase3-tracks.js extracted cleanly (>2800 lines), bound via bindPhase3TracksHost, and all _host keys/setters match', () => {
  const geoSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  const p3Src = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8');
  const geoLines = geoSrc.split(/\r?\n/).length;
  const p3Lines = p3Src.split(/\r?\n/).length;

  assert.ok(p3Lines >= 2800, `Expected geo.phase3-tracks.js >= 2800 lines, got ${p3Lines}`);
  assert.ok(geoLines < 11600, `Expected geo.module.js < 11600 lines after Phase 3 extraction, got ${geoLines}`);
  assert.ok(p3Src.includes('export function bindPhase3TracksHost('), 'geo.phase3-tracks.js must export bindPhase3TracksHost');
  assert.ok(geoSrc.includes('bindPhase3TracksHost({'), 'geo.module.js must bind host into geo.phase3-tracks.js');
  assert.ok(geoSrc.includes('openPhase3RoutesModal'), 'geo.module.js must re-export openPhase3RoutesModal');
  assert.ok(geoSrc.includes('startPhase3RouteRecording'), 'geo.module.js must re-export startPhase3RouteRecording');
});

test('P2: geo.smart-router.js extracted cleanly (>2600 lines) and bound via bindSmartRouterHost', () => {
  const geoSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  const srSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8');
  const geoLines = geoSrc.split(/\r?\n/).length;
  const srLines = srSrc.split(/\r?\n/).length;

  assert.ok(srLines >= 2600, `Expected geo.smart-router.js >= 2600 lines, got ${srLines}`);
  assert.ok(geoLines < 9000, `Expected geo.module.js < 9000 lines after Smart Router extraction, got ${geoLines}`);
  assert.ok(srSrc.includes('export function bindSmartRouterHost('), 'geo.smart-router.js must export bindSmartRouterHost');
  assert.ok(geoSrc.includes('bindSmartRouterHost({'), 'geo.module.js must bind host into geo.smart-router.js');
  assert.ok(geoSrc.includes('computeSmartTransportRoute'), 'geo.module.js must re-export computeSmartTransportRoute');
  assert.ok(geoSrc.includes('buildWaterNavMesh'), 'geo.module.js must re-export buildWaterNavMesh');
});

test('P2: geo.mobile-ui.js extracted cleanly (>2900 lines), bound via bindMobileUiHost, and geo.module.js reduced below 6300 lines', () => {
  const geoSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  const uiSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8');
  const geoLines = geoSrc.split(/\r?\n/).length;
  const uiLines = uiSrc.split(/\r?\n/).length;

  assert.ok(uiLines >= 2900, `Expected geo.mobile-ui.js >= 2900 lines, got ${uiLines}`);
  assert.ok(geoLines <= 6300, `Expected geo.module.js <= 6300 lines after full P2 geo decomposition, got ${geoLines}`);
  assert.ok(uiSrc.includes('export function bindMobileUiHost('), 'geo.mobile-ui.js must export bindMobileUiHost');
  assert.ok(geoSrc.includes('bindMobileUiHost({'), 'geo.module.js must bind host into geo.mobile-ui.js');
  assert.ok(geoSrc.includes('openBathymetryMapsModal'), 'geo.module.js must re-export openBathymetryMapsModal');
  assert.ok(geoSrc.includes('exportBathymetryPointsToCsv'), 'geo.module.js must re-export exportBathymetryPointsToCsv');
});

test('r339: 2D map tile pool prevents blank flashes on pan/zoom, live nav trims passed route in 3D/2D, and record-track toggle + pre-start prompt exist', () => {
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  const map3dSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const uiSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8');
  const srSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8');

  // 1. OfflineMap _renderTiles uses persistent _tiles pool and scaled underlay (no innerHTML wipe on pan/zoom)
  const rtStart = indexHtml.indexOf('BaseTileLayer.prototype._renderTiles = function()');
  const rtEnd = indexHtml.indexOf('BaseTileLayer.extend = function', rtStart);
  assert.ok(rtStart > 0 && rtEnd > rtStart);
  const rtBody = indexHtml.slice(rtStart, rtEnd);
  assert.ok(!rtBody.includes("this._container.innerHTML = ''"), '_renderTiles must NOT wipe _container.innerHTML on pan/zoom');
  assert.ok(rtBody.includes('this._tiles') && rtBody.includes('_pruneOldZoomTiles'), '_renderTiles must reuse tile pool and keep scaled zoom underlay');

  // 2. Passed route trimming in 3D and 2D
  assert.ok(map3dSrc.includes('_sliceRemainingRouteFromGps') && map3dSrc.includes('_trimLiveRouteBehindGps'), 'geo.map3d.js must trim passed route behind live GPS');
  assert.ok(srSrc.includes('_slice2dRemainingPts'), 'geo.smart-router.js must trim passed route on 2D map');

  // 3. Record track toggle + pre-start prompt
  assert.ok(uiSrc.includes('id="arcRouteRecordTrackToggle"') && uiSrc.includes("title: 'Записать маршрут?'"), 'geo.mobile-ui.js must include record toggle and pre-start prompt');
});


test('P2-geo r340: 2D zoom underlay retention, removed add/close buttons, short-tap dismiss, viewport-scoped Plaque 8.3 list mode', () => {
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  const kpHtml = fs.readFileSync(path.join(REPO_ROOT, 'kp-control-89.html'), 'utf8');
  const omSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  const gmSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  const uiSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8');
  const m3dSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');

  // 1. OfflineMap & Leaflet retain loaded previous-zoom tiles until new Z* tiles paint
  for (const [name, html] of [['index.html', indexHtml], ['kp-control-89.html', kpHtml]]) {
    assert.ok(html.includes('_areCurrentZoomTilesLoaded'), `${name} must verify all current-zoom tiles loaded before pruning underlay`);
    assert.ok(!html.includes('else if (pendingNew === 0)'), `${name} must not prematurely prune underlay on pinch touchmove`);
  }
  assert.ok(omSrc.includes('_pruneTiles: function ()') && omSrc.includes('if (hasUnloadedCurrent && totalCurrent > 0 && this._tiles)'), 'CustomOfflineLayer must override _pruneTiles to retain loaded underlay tiles on zoom');
  assert.ok(omSrc.includes('updateWhenZooming: true'), 'CustomOfflineLayer must fetch tiles during zoom');

  // 2. Removed #arcBtnAddSpot, #arcPopoverSpotGrid, #arcBtnClearPickedSpot, #arcPickedSpotCloseBtn
  assert.ok(!uiSrc.includes('id="arcBtnAddSpot"'), '#arcBtnAddSpot must be removed');
  assert.ok(!uiSrc.includes('id="arcPopoverSpotGrid"'), '#arcPopoverSpotGrid must be removed');
  assert.ok(!uiSrc.includes('id="arcBtnClearPickedSpot"'), '#arcBtnClearPickedSpot must be removed');
  assert.ok(!uiSrc.includes('id="arcPickedSpotCloseBtn"'), '#arcPickedSpotCloseBtn must be removed');

  // 3. Short-tap on 2D & 3D map dismisses picked spot without dismissing on drag/zoom
  assert.ok(gmSrc.includes('_lastLongPressAt') && gmSrc.includes('_lastMultiTouchEndAt'), 'geo.module.js must guard short-tap dismiss against long-press and pinch-zoom');
  assert.ok(gmSrc.includes('if (_arcPickedSpot && (Date.now() - _lastLongPressAt) > 450 && (Date.now() - _lastMultiTouchEndAt) > 350)'), '2D map click must dismiss picked spot on clean short tap');

  // 4. Viewport-scoped Точки (N) pill & Plaque 8.3 list mode without hiding markers
  assert.ok(m3dSrc.includes('function getBounds()') && m3dSrc.includes('adapter.onViewportChange'), 'geo.map3d.js must expose getBounds() and fire onViewportChange');
  assert.ok(gmSrc.includes('export function computeViewportMapCounts') && gmSrc.includes('_scheduleViewportPointsCountRefresh'), 'geo.module.js must compute viewport-scoped point counts');
  assert.ok(uiSrc.includes('id="arcPillSpotsBtn"') && uiSrc.includes('id="arcPlaque83SpotsList"'), 'geo.mobile-ui.js must render viewport-scoped pill and Plaque 8.3 list');
  assert.ok(uiSrc.includes('data-arc-p83-focus=') && uiSrc.includes('data-arc-p83-route=') && uiSrc.includes('data-arc-p83-delete='), 'Plaque 8.3 list items must have focus, route, and delete management buttons');
});


test('P2-geo r341: Leaflet _pruneTiles skips base wipe while loading, instant in-place Plaque 8.3 list swap, and Back/swipe return to buttons', () => {
  const omSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  const uiSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8');
  const rtSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/core/router.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(REPO_ROOT, 'css/app-core.css'), 'utf8');

  assert.ok(omSrc.includes('if (hasUnloadedCurrent && totalCurrent > 0 && this._tiles)') && omSrc.includes('return;'), 'CustomOfflineLayer._pruneTiles must return early before L.TileLayer.prototype._pruneTiles while current zoom tiles are still loading');
  assert.ok(uiSrc.includes('function buildPlaque83Parts(') && uiSrc.includes('const _refreshPlaque83InPlace ='), 'Plaque 8.3 must use surgical in-place DOM swap without full map UI re-render');
  assert.ok(uiSrc.includes('id="arcPlaque83BackToButtonsBtn"') && uiSrc.includes('window.__KLEV_GEO_HANDLE_BACK__'), 'Plaque 8.3 list must collapse back to category buttons via Back button, swipe down, and Android Back gesture');
  assert.ok(rtSrc.includes('window.__KLEV_GEO_HANDLE_BACK__'), 'router.js must invoke __KLEV_GEO_HANDLE_BACK__ on Back gesture');
  assert.ok(cssSrc.includes('klevPlaqueSwapIn') && cssSrc.includes('.klev-arc-expanded-plaque.p83-list-open'), 'CSS must provide smooth swap animation and expanded list height');
});
