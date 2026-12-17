/**
 * @file log.module.js
 * @description Главный оркестратор модуля журнала уловов, декомпозирован на log.data.js, log.wizard.js и log.ui.js.
 */
import { events } from '../../core/events.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import {
  openCatchPhotoViewerModal,
  cleanCatchDateLabel,
  getBiologicalMaxWeightKg,
  computeDataUrlFingerprint,
  sanitizeCatchPhotoAndComputeHash,
  resolveDayWeatherForDate,
  logCatch,
  markCatchForDeletion,
  restoreCatchFromTrash,
  deleteCatch,
  getCatches,
  logBlankTrip,
  getPersonalStats
} from './log.data.js?v=2.9.2-r286';
import { openCatchWizard } from './log.wizard.js?v=2.9.2-r286';
import { renderLog, render } from './log.ui.js?v=2.9.2-r286';

if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_CATCH_WIZARD__ = openCatchWizard;
  window.__KLEV_RENDER_LOG__ = renderLog;
}

export {
  openCatchPhotoViewerModal,
  cleanCatchDateLabel,
  getBiologicalMaxWeightKg,
  computeDataUrlFingerprint,
  sanitizeCatchPhotoAndComputeHash,
  resolveDayWeatherForDate,
  logCatch,
  markCatchForDeletion,
  restoreCatchFromTrash,
  deleteCatch,
  getCatches,
  logBlankTrip,
  getPersonalStats,
  openCatchWizard,
  renderLog,
  render
};

let unsub = null;
let unsubEvent = null;

export async function init(container) {
  if (typeof window !== 'undefined') {
    window.__KLEV_OPEN_CATCH_WIZARD__ = openCatchWizard;
    window.__KLEV_RENDER_LOG__ = renderLog;
  }
  const localCatches = storage.getLocalBackup ? storage.getLocalBackup('catches') : [];
  if (Array.isArray(localCatches) && localCatches.length > 0) {
    localCatches.sort((a, b) => b.timestamp - a.timestamp);
    store.dispatch({ type: 'SET_CATCHES', payload: localCatches });
  }
  if (store.getState().route === 'log') {
    if (container) container._logNeedsRender = false;
    render(container);
  } else if (container) {
    container._logNeedsRender = true;
  }
  if (unsub) unsub();
  unsub = store.subscribe(
    s => ({ route: s.route, catches: s.catches, fishId: s.fishId }),
    (next) => {
      if (next.route && next.route !== 'log') {
        if (container) container._logNeedsRender = true;
        return;
      }
      if (container) container._logNeedsRender = false;
      render(container);
    }
  );
  if (unsubEvent) unsubEvent();
  unsubEvent = events.on('forecast:hourSelected', (payload) => {
    openCatchWizard(payload);
  });
  try {
    const idbCatches = await storage.getAllFromStore('catches');
    const backupCatches = storage.getLocalBackup ? storage.getLocalBackup('catches') : [];
    const mergedMap = new Map();
    for (const c of (Array.isArray(backupCatches) ? backupCatches : [])) {
      if (c && c.id) mergedMap.set(c.id, c);
    }
    const idbSet = new Set();
    for (const c of (Array.isArray(idbCatches) ? idbCatches : [])) {
      if (c && c.id) {
        idbSet.add(c.id);
        mergedMap.set(c.id, c);
      }
    }
    const mergedAll = Array.from(mergedMap.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    for (const c of mergedAll) {
      if (c && c.id && !idbSet.has(c.id)) {
        try { await storage.putToStore('catches', c); } catch (err) {}
      }
    }
    store.dispatch({ type: 'SET_CATCHES', payload: mergedAll });
  } catch (e) {}
}

export function destroy() {
  if (unsub) unsub();
  if (unsubEvent) unsubEvent();
}

export const logModule = {
  cleanCatchDateLabel,
  resolveDayWeatherForDate,
  getBiologicalMaxWeightKg,
  computeDataUrlFingerprint,
  sanitizeCatchPhotoAndComputeHash,
  logCatch,
  markCatchForDeletion,
  restoreCatchFromTrash,
  deleteCatch,
  getCatches,
  getPersonalStats,
  openCatchWizard,
  renderLog,
  init,
  render,
  destroy
};
