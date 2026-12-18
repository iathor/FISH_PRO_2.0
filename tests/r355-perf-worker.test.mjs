import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('r355.1: Lazy first-render for hidden tabs (weather, calendar, log) and scheduleIdleInit in app.js', () => {
  const wxSrc = fs.readFileSync(path.join(ROOT, 'js/modules/weather/weather.module.js'), 'utf8');
  assert.ok(wxSrc.includes('_weatherNeedsRender = true'), 'weather.module.js must defer first DOM render when hidden');

  const calSrc = fs.readFileSync(path.join(ROOT, 'js/modules/calendar/calendar.module.js'), 'utf8');
  assert.ok(calSrc.includes('_calNeedsRender = true'), 'calendar.module.js must defer 35-day first render when hidden');

  const logSrc = fs.readFileSync(path.join(ROOT, 'js/modules/log/log.module.js'), 'utf8');
  assert.ok(logSrc.includes('_logNeedsRender = true'), 'log.module.js must defer first DOM render when hidden');

  const appSrc = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  assert.ok(appSrc.includes('function scheduleIdleInit(') && appSrc.includes('requestIdleCallback'), 'app.js must define scheduleIdleInit with requestIdleCallback');
  assert.ok(appSrc.includes("safeInit('weather', () => weatherModule.init("), 'app.js must preserve weatherModule.init call');
});

test('r355.2: Web Worker SOLVE_PREPARED_GRID offload in klev-compute.worker.js, compute-bridge.js, grid-router.js and geo.smart-router.js', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'js/workers/klev-compute.worker.js'), 'utf8');
  assert.ok(workerSrc.includes("'SOLVE_PREPARED_GRID'") && workerSrc.includes('solveRouteOnPreparedGrid'), 'worker must handle SOLVE_PREPARED_GRID');

  const bridgeSrc = fs.readFileSync(path.join(ROOT, 'js/core/compute-bridge.js'), 'utf8');
  assert.ok(bridgeSrc.includes('export async function solvePreparedGridViaWorker('), 'compute-bridge must export solvePreparedGridViaWorker');

  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  assert.ok(gridSrc.includes('async function _solvePreparedGridOffMainThread(') && gridSrc.includes('solvePreparedGridViaWorker'), 'grid-router must offload prepared grid solving via compute-bridge');

  const smartSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8');
  assert.ok(smartSrc.includes('routeOnGridAsync') && !smartSrc.includes('await routeOnGrid('), 'geo.smart-router.js must use routeOnGridAsync instead of sync routeOnGrid');
});
