// ============================================================================
// Клёв ПРО 2.0 — Подсистема треков, GPS-телеметрии и ведения (Фаза 3)
// Вынесено из js/modules/geo/geo.module.js в v2.9.3 r336 (P2 Part 5)
// ============================================================================

import { events, safeModuleRun } from '../../core/events.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { findNearestRussianSettlement } from '../../data/russia-waters.js?v=2.9.2-r286';
import { escapeHtml, showToast, openModal, closeModal, downloadFileCrossPlatform } from '../../ui/components.js?v=2.9.2-r286';
import { isUserAdmin, isCurrentUserBetaTester, verifyBetaTesterStatusFromCloud } from '../circle/circle.module.js?v=2.9.2-r286';
import {
  calcHaversineKm,
  calcBearingDeg,
  bearingToCompassRu,
  _densifyPolylineToMaxStep,
  simplifyTrackRdp,
  evaluateRouteSegments,
  extractKmlFromKmzBuffer,
  parseTrackFromExternalFileText
} from './geo.routing.js?v=2.9.2-r286';
import {
  isCorruptedIndoorJitterTrack as _isCorruptedIndoorJitterTrack,
  formatExactRouteDistanceRu
} from './geo.geometry.js?v=2.9.3-r334';
import { buildPhase3RouteGpxXml } from './geo.tracks-export.js?v=2.9.3-r334';
import {
  getLastRealUserGps,
  getGpsFiltered,
  _gpsFilterReset,
  _saveRealUserGpsCoords as _gpsSaveRealUserGpsCoords,
  getTrueUserGpsCoords as _gpsGetTrueUserGpsCoords,
  _gpsFilterIngest as _gpsFilterIngestImpl,
  computeGpsTelemetryStep,
  handleGpsWatchError
} from './geo.gps.js?v=2.9.2-r286';
import {
  ROUTE_FINISH_ARRIVAL_METERS,
  evaluateTrackStartProximity,
  evaluateRouteArrivalState,
  buildReversedTrackPayload
} from './geo.nav-guidance.js?v=2.9.2-r286';
import {
  isVoiceGuidanceScreenEnabled,
  isVoiceGuidanceBackgroundEnabled,
  setVoiceGuidanceScreenEnabled as _ttsSetVoiceGuidanceScreenEnabled,
  setVoiceGuidanceBackgroundEnabled as _ttsSetVoiceGuidanceBackgroundEnabled,
  bearingToSpokenDirectionRu,
  _pluralizeRu,
  numberToRussianWordsNominal as _ttsNumberToRussianWordsNominal,
  formatSpokenRouteDistanceRu as _ttsFormatSpokenRouteDistanceRu,
  _normalizeDistanceTokensForSpeechRu,
  speakRouteGuidanceRu
} from './geo.tts.js?v=2.9.2-r286';

let _host = null;
export function bindPhase3TracksHost(hostApi) {
  _host = hostApi;
}

export function getPhase3ActiveTrack() {
  return _phase3ActiveTrack;
}

export function resetPhase3TrackState() {
  _phase3ActiveTrack = null;
  _phase3ReturnUserPos = null;
  _phase3OffTrackMeters = 0;
}

export function getLiveGpsFix() {
  return _liveGpsFix;
}

// ============================================================================
// ФАЗА 3: ЗАПИСЬ МАРШРУТА В ФОНЕ, ЗАГРУЗКА СТОРОННИХ ТРЕКОВ И ВОЗВРАТ ПО СЛЕДУ
// ============================================================================

export function _renderTrackDirectionArrowsOnLayer(rawPts, layerGroup, arrowColor = '#38bdf8') {
  if (!layerGroup || typeof window === 'undefined' || !window.L || !Array.isArray(rawPts) || rawPts.length < 2) return;
  const L = window.L;
  const normPts = rawPts
    .map(p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lon)])
    .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (normPts.length < 2) return;
  const arrowCount = Math.min(10, Math.max(3, Math.floor(normPts.length / 25)));
  const step = Math.max(1, Math.floor((normPts.length - 1) / (arrowCount + 1)));
  for (let idx = step; idx < normPts.length - 1; idx += step) {
    const p1 = normPts[idx];
    let nextIdx = idx + 1;
    while (nextIdx < normPts.length - 1 && calcHaversineKm(p1[0], p1[1], normPts[nextIdx][0], normPts[nextIdx][1]) < 0.005) {
      nextIdx++;
    }
    const p2 = normPts[nextIdx];
    if (!p1 || !p2 || (p1[0] === p2[0] && p1[1] === p2[1])) continue;
    const bearing = calcBearingDeg(p1[0], p1[1], p2[0], p2[1]);
    const rotDeg = (bearing - _host._mapRotCur + 360) % 360;
    const arrowMarker = L.marker([p1[0], p1[1]], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: 'klev-track-dir-arrow',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        html: `<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;transform:rotate(${rotDeg.toFixed(1)}deg);pointer-events:none;">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
            <path d="M8 1.5L13.5 13L8 10.2L2.5 13L8 1.5Z" fill="${arrowColor}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
          </svg>
        </div>`
      })
    });
    layerGroup.addLayer(arrowMarker);
  }
}

function _fitMapBoundsToTrackPoints(rawPts) {
  if (!_host.mapInstance || typeof window === 'undefined' || !window.L || !Array.isArray(rawPts) || rawPts.length < 2) return;
  try {
    const L = window.L;
    const latlngs = rawPts
      .map(p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lon)])
      .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (latlngs.length >= 2 && typeof L.latLngBounds === 'function' && typeof _host.mapInstance.fitBounds === 'function') {
      const bounds = L.latLngBounds(latlngs);
      if (bounds && (typeof bounds.isValid !== 'function' || bounds.isValid())) {
        _host.mapInstance.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
      }
    }
  } catch (_e) {}
}

export function exportPhase3RouteToGpx(routeObj) {
  if (!routeObj || !Array.isArray(routeObj.points) || routeObj.points.length < 2) {
    showToast('В маршруте недостаточно точек для выгрузки в .GPX', 'warn');
    return false;
  }
  const { xml: gpxXml, safeName, fileName: fname } = buildPhase3RouteGpxXml(routeObj);
  downloadFileCrossPlatform(fname, gpxXml, 'application/gpx+xml;charset=utf-8');
  showToast(`Маршрут «${safeName}» выгружен в файл ${fname}`, 'good');
  return true;
}

export async function importExternalTrackFromFileText(fileText, fileName = '', options = {}) {
  const trackObj = parseTrackFromExternalFileText(fileText, fileName);
  if (!trackObj || !Array.isArray(trackObj.points) || trackObj.points.length < 2) {
    showToast('Не удалось распознать точки маршрута в выбранном файле', 'bad');
    return null;
  }
  const existing = getSavedPhase3Routes().filter(r => {
    if (!r) return false;
    if (r.id === trackObj.id) return false;
    const sameTitle = String(r.title || '').toLowerCase() === String(trackObj.title || '').toLowerCase();
    const sameDist = Math.abs(Number(r.totalDistKm || 0) - Number(trackObj.totalDistKm || 0)) < 0.02;
    return !(sameTitle && sameDist);
  });
  existing.unshift(trackObj);
  savePhase3RoutesList(existing);

  const polyPts = trackObj.points.map(p => [Number(p.lat), Number(p.lon)]);
  const segEval = evaluateRouteSegments(polyPts, _host._arcTransportMode || 'car', []);
  _host._arcBuiltRoute = {
    id: trackObj.id,
    title: trackObj.title,
    destTitle: trackObj.title,
    mode: 'external_track',
    isExternalTrack: true,
    startOrigin: 'first_point',
    startProximityPrompted: false,
    transport: _host._arcTransportMode || 'car',
    targetWaypoints: [polyPts[0], polyPts[polyPts.length - 1]],
    points: polyPts,
    startPoint: trackObj.startPoint,
    finishPoint: trackObj.finishPoint,
    trackStartVertexIdx: 0,
    trackEntryPt: null,
    hasApproachToTrackStart: false,
    distKm: trackObj.totalDistKm,
    etaMin: segEval.etaMin,
    turns: segEval.turns,
    started: false,
    paused: false,
    currentTurnIdx: 0
  };

  _host.renderArcRouteDraftAndActiveOnMap();
  renderPhase3TrackOnMap();
  _fitMapBoundsToTrackPoints(polyPts);

  showToast(
    `Загружен трек «${trackObj.title}» (${formatExactRouteDistanceRu(trackObj.totalDistKm, 10)} • точек: ${trackObj.rawPointCount || trackObj.points.length})`,
    'good'
  );

  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) _host.render(secGeo);

  if (!options.skipPrompt) {
    promptLoadedTrackStartChoice(trackObj, options.onAfterStart || null);
  }
  return trackObj;
}

export async function importExternalTrackFromFileObject(file, options = {}) {
  if (!file) return null;
  const fName = String(file.name || '');
  try {
    const ab = typeof file.arrayBuffer === 'function' ? await file.arrayBuffer() : null;
    if (ab && ab.byteLength >= 4) {
      const head = new Uint8Array(ab, 0, 4);
      const isZipKmz = /\.kmz$/i.test(fName) || (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04);
      if (isZipKmz) {
        const kmlText = await extractKmlFromKmzBuffer(ab);
        return await importExternalTrackFromFileText(kmlText, fName, options);
      }
      const text = new TextDecoder('utf-8').decode(new Uint8Array(ab));
      return await importExternalTrackFromFileText(text, fName, options);
    }
    const textFallback = typeof file.text === 'function' ? await file.text() : '';
    return await importExternalTrackFromFileText(textFallback, fName, options);
  } catch (e) {
    showToast(`Ошибка чтения файла трека «${fName || 'файл'}»`, 'bad');
    return null;
  }
}

export function promptLoadedTrackStartChoice(trackObj, onAfterAction = null) {
  if (!trackObj || !Array.isArray(trackObj.points) || trackObj.points.length < 2) return;
  const rawPts = trackObj.points
    .map(p => Array.isArray(p) ? { lat: Number(p[0]), lon: Number(p[1]) } : { lat: Number(p?.lat), lon: Number(p?.lon), ele: p?.ele, ts: p?.ts })
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (rawPts.length < 2) return;

  const trkTitle = trackObj.title || trackObj.name || 'Загруженный трек';
  let totalKm = Number(trackObj.totalDistKm || 0);
  if (!(totalKm > 0)) {
    for (let i = 1; i < rawPts.length; i++) {
      totalKm += calcHaversineKm(rawPts[i - 1].lat, rawPts[i - 1].lon, rawPts[i].lat, rawPts[i].lon);
    }
    totalKm = Number(Math.max(0.01, totalKm).toFixed(3));
  }

  let direction = 'forward'; // 'forward' = Старт А -> Финиш Б, 'reverse' = Финиш Б -> Старт А

  const getOrderedPoints = () => (direction === 'reverse' ? (buildReversedTrackPayload({ points: rawPts }).points || [...rawPts].reverse()) : [...rawPts]);

  const startTrackWithChoice = async (choiceMode) => {
    const orderedPts = getOrderedPoints();
    const startA = orderedPts[0];
    const finishB = orderedPts[orderedPts.length - 1];
    const dirSuffix = direction === 'reverse' ? ' (Обратно: Б -> А)' : '';
    const fullTitle = `${trkTitle}${dirSuffix}`;
    const denseTrackPts = _densifyPolylineToMaxStep(orderedPts, 0.012);

    if (choiceMode === 'build_to_start') {
      const sNow = store.getState();
      const userPos = getTrueUserGpsCoords(sNow);
      let approachPoly = null;
      const smartApproach = await _host.computeSmartTransportRoute(
        [{ lat: startA.lat, lon: startA.lon }],
        _host._arcTransportMode || 'car',
        'waypoints',
        'user_gps'
      ).catch(() => null);
      if (smartApproach && Array.isArray(smartApproach.points) && smartApproach.points.length >= 2) {
        approachPoly = smartApproach.points.map(p => ({ lat: Number(p[0]), lon: Number(p[1]), snapped: true }));
      } else {
        const fallbackApproach = await buildRoadOrTrailRouteBetween(userPos.lat, userPos.lon, startA.lat, startA.lon).catch(() => null);
        if (fallbackApproach && Array.isArray(fallbackApproach.points) && fallbackApproach.points.length >= 2) {
          approachPoly = fallbackApproach.points;
        } else {
          approachPoly = [
            { lat: Number(userPos.lat.toFixed(6)), lon: Number(userPos.lon.toFixed(6)), snapped: false },
            { lat: Number(startA.lat.toFixed(6)), lon: Number(startA.lon.toFixed(6)), snapped: false }
          ];
        }
      }
      const denseApproach = _densifyPolylineToMaxStep(approachPoly, 0.012);
      let approachDistKm = 0;
      for (let i = 1; i < denseApproach.length; i++) {
        approachDistKm += calcHaversineKm(denseApproach[i - 1].lat, denseApproach[i - 1].lon, denseApproach[i].lat, denseApproach[i].lon);
      }
      approachDistKm = Number(Math.max(0.01, approachDistKm).toFixed(3));
      const trackStartVertexIdx = Math.max(1, denseApproach.length - 1);
      const combinedPts = [...denseApproach, ...denseTrackPts.slice(1)];
      const combinedPairs = combinedPts.map(p => [p.lat, p.lon]);
      const totalCombinedKm = Number((approachDistKm + totalKm).toFixed(3));
      const evalSeg = evaluateRouteSegments(combinedPairs, _host._arcTransportMode || 'car', []);

      _host._arcBuiltRoute = {
        id: `${trackObj.id}_approach`,
        title: fullTitle,
        destTitle: fullTitle,
        mode: 'external_track',
        isExternalTrack: true,
        startOrigin: 'user_gps',
        startProximityPrompted: true,
        transport: _host._arcTransportMode || 'car',
        targetWaypoints: [[startA.lat, startA.lon], [finishB.lat, finishB.lon]],
        points: combinedPairs,
        startPoint: { lat: combinedPts[0].lat, lon: combinedPts[0].lon },
        finishPoint: { lat: finishB.lat, lon: finishB.lon },
        trackStartVertexIdx,
        trackEntryPt: { lat: startA.lat, lon: startA.lon },
        hasApproachToTrackStart: true,
        approachDistKm,
        trackOnlyDistKm: totalKm,
        distKm: totalCombinedKm,
        etaMin: evalSeg.etaMin,
        turns: evalSeg.turns,
        started: true,
        paused: false,
        currentTurnIdx: 0
      };

      const actTrk = _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, false, fullTitle);
      if (actTrk) {
        actTrk.isExternalTrack = true;
        actTrk.alreadySaved = true;
        actTrk.hasApproachToTrackStart = true;
        actTrk.trackStartReachedAnnounced = false;
        actTrk.trackStartVertexIdx = trackStartVertexIdx;
        actTrk.trackEntryPt = { lat: startA.lat, lon: startA.lon };
        actTrk.approachDistKm = approachDistKm;
        actTrk.trackOnlyDistKm = totalKm;
        actTrk.startLabel = `Мой GPS -> Старт трека А (${startA.lat.toFixed(5)}°N, ${startA.lon.toFixed(5)}°E)`;
        actTrk.finishLabel = `Финиш Б (${finishB.lat.toFixed(5)}°N, ${finishB.lon.toFixed(5)}°E)`;
        persistActivePhase3Track();
      }

      _host.renderArcRouteDraftAndActiveOnMap();
      renderPhase3TrackOnMap();
      _updateActiveRouteOnScreenHud();
      _fitMapBoundsToTrackPoints(combinedPairs);

      const p0 = combinedPts[0];
      const p1 = combinedPts[Math.min(1, combinedPts.length - 1)];
      const initDirRu = bearingToSpokenDirectionRu(Math.round(calcBearingDeg(p0.lat, p0.lon, p1.lat, p1.lon)));
      showToast(
        `Маршрут до старта трека «${fullTitle}» построен: до точки А ${formatExactRouteDistanceRu(approachDistKm, 10)}, далее по треку ${formatExactRouteDistanceRu(totalKm, 10)}`,
        'good'
      );
      speakRouteGuidanceRu(
        `Построен маршрут подхода к точке старта трека ${trkTitle}. До начала трека ${formatSpokenRouteDistanceRu(approachDistKm)}, далее по треку ${formatSpokenRouteDistanceRu(totalKm)}. Двигайтесь на ${initDirRu}.`,
        true
      );
    } else {
      // 'track_start' — С точки отправления в самом треке
      const polyPairs = denseTrackPts.map(p => [p.lat, p.lon]);
      const evalSeg = evaluateRouteSegments(polyPairs, _host._arcTransportMode || 'car', []);
      _host._arcBuiltRoute = {
        id: trackObj.id,
        title: fullTitle,
        destTitle: fullTitle,
        mode: 'external_track',
        isExternalTrack: true,
        startOrigin: 'first_point',
        startProximityPrompted: true,
        transport: _host._arcTransportMode || 'car',
        targetWaypoints: [[startA.lat, startA.lon], [finishB.lat, finishB.lon]],
        points: polyPairs,
        startPoint: { lat: startA.lat, lon: startA.lon },
        finishPoint: { lat: finishB.lat, lon: finishB.lon },
        trackStartVertexIdx: 0,
        trackEntryPt: { lat: startA.lat, lon: startA.lon },
        hasApproachToTrackStart: false,
        trackOnlyDistKm: totalKm,
        distKm: totalKm,
        etaMin: evalSeg.etaMin,
        turns: evalSeg.turns,
        started: true,
        paused: false,
        currentTurnIdx: 0
      };

      const actTrk = _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, false, fullTitle);
      if (actTrk) {
        actTrk.isExternalTrack = true;
        actTrk.alreadySaved = true;
        actTrk.hasApproachToTrackStart = false;
        actTrk.trackStartReachedAnnounced = true;
        actTrk.trackStartVertexIdx = 0;
        actTrk.trackEntryPt = { lat: startA.lat, lon: startA.lon };
        actTrk.startLabel = `Старт А (${startA.lat.toFixed(5)}°N, ${startA.lon.toFixed(5)}°E)`;
        actTrk.finishLabel = `Финиш Б (${finishB.lat.toFixed(5)}°N, ${finishB.lon.toFixed(5)}°E)`;
        persistActivePhase3Track();
      }

      _host.renderArcRouteDraftAndActiveOnMap();
      renderPhase3TrackOnMap();
      _updateActiveRouteOnScreenHud();
      _fitMapBoundsToTrackPoints(polyPairs);

      const p0 = denseTrackPts[0];
      const p1 = denseTrackPts[Math.min(1, denseTrackPts.length - 1)];
      const initDirRu = bearingToSpokenDirectionRu(Math.round(calcBearingDeg(p0.lat, p0.lon, p1.lat, p1.lon)));
      showToast(
        `Начато движение по треку «${fullTitle}» (${formatExactRouteDistanceRu(totalKm, 10)}) от точки Старта А`,
        'good'
      );
      speakRouteGuidanceRu(
        `Начинаем движение по маршруту трека ${trkTitle} от точки отправления. Дистанция ${formatSpokenRouteDistanceRu(totalKm)}. Двигайтесь на ${initDirRu}.`,
        true
      );
    }

    const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
    if (secGeo) _host.render(secGeo);
    if (typeof onAfterAction === 'function') onAfterAction(choiceMode, direction);
  };

  const renderChoiceBody = (bEl) => {
    if (!bEl) return;
    const ordered = getOrderedPoints();
    const curStart = ordered[0];
    const curFinish = ordered[ordered.length - 1];
    const userPos = getTrueUserGpsCoords(store.getState());
    const distFromGpsKm = calcHaversineKm(userPos.lat, userPos.lon, curStart.lat, curStart.lon);
    const transportObj = _host.ARC_TRANSPORT_MODES[_host._arcTransportMode || 'car'] || _host.ARC_TRANSPORT_MODES.car;

    bEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:11px;font-size:var(--fs-sm);line-height:1.45;">
        <div style="padding:11px 12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:900;font-size:14px;color:var(--text);">Трек: «${escapeHtml(trkTitle)}»</span>
            <span class="pill pill-good" style="font-size:12px;font-weight:800;">${formatExactRouteDistanceRu(totalKm, 10)}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr;gap:4px;font-size:12px;color:var(--text);padding-top:4px;border-top:1px dashed var(--border);">
            <div><b style="color:var(--good);">Старт (А):</b> <code style="font-weight:800;">${curStart.lat.toFixed(5)}°N, ${curStart.lon.toFixed(5)}°E</code></div>
            <div><b style="color:var(--ice);">Финиш (Б):</b> <code style="font-weight:800;">${curFinish.lat.toFixed(5)}°N, ${curFinish.lon.toFixed(5)}°E</code></div>
            <div><b>Удаление от вашего GPS до точки старта трека:</b> <span style="color:var(--accent);font-weight:900;">${formatExactRouteDistanceRu(distFromGpsKm, 10)}</span></div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;">Направление движения по треку:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
            <button type="button" class="btn btn-sm ${direction === 'forward' ? 'btn-accent' : ''}" data-trk-dir-btn="forward" style="min-height:38px;font-size:12px;font-weight:800;justify-content:center;">
              Прямое: Старт А -> Финиш Б
            </button>
            <button type="button" class="btn btn-sm ${direction === 'reverse' ? 'btn-accent' : ''}" data-trk-dir-btn="reverse" style="min-height:38px;font-size:12px;font-weight:800;justify-content:center;">
              Обратное: Финиш Б -> Старт А
            </button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;padding-top:4px;">
          <button type="button" class="btn btn-good" id="p3TrkChoiceTrackStartBtn" data-track-start-choice="track_start" style="min-height:44px;font-weight:900;font-size:12.5px;width:100%;justify-content:center;">
            С точки отправления в самом треке
          </button>
          <button type="button" class="btn btn-accent" id="p3TrkChoiceBuildToStartBtn" data-track-start-choice="build_to_start" style="min-height:44px;font-weight:900;font-size:12.5px;width:100%;justify-content:center;">
            Достроить до старта от вашего местоположения (${escapeHtml(transportObj.label)})
          </button>
        </div>
      </div>
    `;

    bEl.querySelectorAll('[data-trk-dir-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        direction = btn.getAttribute('data-trk-dir-btn') === 'reverse' ? 'reverse' : 'forward';
        renderChoiceBody(bEl);
      });
    });

    bEl.querySelector('#p3TrkChoiceTrackStartBtn')?.addEventListener('click', async () => {
      closeModal();
      await startTrackWithChoice('track_start');
    });

    bEl.querySelector('#p3TrkChoiceBuildToStartBtn')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Построение подхода к старту трека...';
      }
      closeModal();
      await startTrackWithChoice('build_to_start');
    });
  };

  openModal('Запуск маршрута по загруженному треку', '<div id="p3TrackStartChoiceMount"></div>', (bEl) => {
    renderChoiceBody(bEl);
  });
}
const PHASE3_SAVED_ROUTES_KEY = 'klev_pro_phase3_routes_v1';
const PHASE3_ACTIVE_TRACK_KEY = 'klev_pro_phase3_active_track_v2';
const PHASE3_CLOSED_AT_KEY = 'klev_pro_phase3_closed_at_v1';
let _phase3WatchId = null;
let _phase3VoiceCooldownTimer = null;
let _phase3WakeLock = null;
let _phase3RouteLayerGroup = null;
let _phase3ActiveTrack = null;
let _lastUserMapTouchTs = 0;
let _lastAutoZoomAdjustTs = 0;

try {
  if (typeof localStorage !== 'undefined') {
    // Безусловно удаляем старый фантомный фоновый трек v1 (рисовавший прямоугольную сетку вокруг дома)
    localStorage.removeItem('klev_pro_phase3_active_track_v1');
    const rawRoutes = localStorage.getItem(PHASE3_SAVED_ROUTES_KEY);
    if (rawRoutes) {
      const parsedRoutes = JSON.parse(rawRoutes);
      if (Array.isArray(parsedRoutes)) {
        const cleanedRoutes = parsedRoutes.filter(r => r && !_isCorruptedIndoorJitterTrack(r));
        if (cleanedRoutes.length !== parsedRoutes.length) {
          localStorage.setItem(PHASE3_SAVED_ROUTES_KEY, JSON.stringify(cleanedRoutes));
        }
      }
    }
    const rawAct = localStorage.getItem(PHASE3_ACTIVE_TRACK_KEY);
    if (rawAct) {
      const candidate = JSON.parse(rawAct);
      const ageMs = Date.now() - Number(candidate?.startedAt || 0);
      const pts = Array.isArray(candidate?.points) ? candidate.points : [];
      const isNavStatus = candidate?.status === 'returning' || candidate?.status === 'navigating_to_spot';
      let alreadyAtGoalOnBoot = Boolean(candidate?.arrivedAnnounced) || (isNavStatus && pts.length < 2);
      const _bootLastGps = getLastRealUserGps();
      if (!alreadyAtGoalOnBoot && isNavStatus && pts.length >= 2 && _bootLastGps && Number.isFinite(_bootLastGps.lat) && Number.isFinite(_bootLastGps.lon)) {
        const targetPt = candidate.status === 'navigating_to_spot' ? pts[pts.length - 1] : pts[0];
        const tLat = Array.isArray(targetPt) ? Number(targetPt[0]) : Number(targetPt?.lat);
        const tLon = Array.isArray(targetPt) ? Number(targetPt[1]) : Number(targetPt?.lon);
        if (Number.isFinite(tLat) && Number.isFinite(tLon)) {
          const distM = calcHaversineKm(_bootLastGps.lat, _bootLastGps.lon, tLat, tLon) * 1000;
          if (distM <= 45) alreadyAtGoalOnBoot = true;
        }
      }
      const closedAt = Number(localStorage.getItem(PHASE3_CLOSED_AT_KEY) || 0);
      const startedAtNum = Number(candidate?.startedAt || 0);
      const wasClosedBefore = closedAt > 0 && (!startedAtNum || startedAtNum <= closedAt);
      if (
        candidate &&
        candidate.explicitlyConfirmed === true &&
        ageMs < 6 * 3600 * 1000 &&
        !wasClosedBefore &&
        !_isCorruptedIndoorJitterTrack(candidate) &&
        !alreadyAtGoalOnBoot
      ) {
        candidate.restoredFromStorageAt = Date.now();
        candidate.sessionMovedMeters = 0;
        _phase3ActiveTrack = candidate;
      } else {
        localStorage.removeItem(PHASE3_ACTIVE_TRACK_KEY);
      }
    }
  }
} catch (e) {}

export function canAccessPhase3Routes(stateObj = null) {
  return true;
  const s = stateObj || store.getState();
  if (isUserAdmin(s)) return true;
  if (isCurrentUserBetaTester(s)) return true;
  try {
    if (typeof localStorage !== 'undefined') {
      if (localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1') return true;
      if (localStorage.getItem('klev_pro_phase3_public_unlocked_v1') === '1') return true;
    }
  } catch (e) {}
  return false;
}

export function getSavedPhase3Routes() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PHASE3_SAVED_ROUTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function savePhase3RoutesList(list) {
  try {
    if (typeof localStorage !== 'undefined' && Array.isArray(list)) {
      localStorage.setItem(PHASE3_SAVED_ROUTES_KEY, JSON.stringify(list.slice(0, 50)));
    }
  } catch (e) {}
}

export function persistActivePhase3Track() {
  try {
    if (typeof localStorage === 'undefined') return;
    if (_phase3ActiveTrack) {
      localStorage.setItem(PHASE3_ACTIVE_TRACK_KEY, JSON.stringify(_phase3ActiveTrack));
    } else {
      localStorage.removeItem(PHASE3_ACTIVE_TRACK_KEY);
      localStorage.setItem(PHASE3_CLOSED_AT_KEY, String(Date.now()));
    }
  } catch (e) {}
}


export {
  isVoiceGuidanceScreenEnabled,
  isVoiceGuidanceBackgroundEnabled,
  bearingToSpokenDirectionRu,
  _pluralizeRu,
  _normalizeDistanceTokensForSpeechRu,
  speakRouteGuidanceRu
};

export function setVoiceGuidanceScreenEnabled(enabled) {
  const res = _ttsSetVoiceGuidanceScreenEnabled(enabled);
  _updateActiveRouteOnScreenHud();
  return res;
}

export function setVoiceGuidanceBackgroundEnabled(enabled) {
  const res = _ttsSetVoiceGuidanceBackgroundEnabled(enabled);
  _updateActiveRouteOnScreenHud();
  return res;
}

// Реализация вынесена в geo.tts.js; обёртка сохранена для обратной совместимости и изолированных тестов
export function numberToRussianWordsNominal(n) {
  if (typeof _ttsNumberToRussianWordsNominal === 'function') {
    return _ttsNumberToRussianWordsNominal(n);
  }
  const num = Math.max(0, Math.round(Number(n) || 0));
  if (num === 0) return 'ноль';
  const ones = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  const onesFem = ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  const teens = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
  const tens = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
  const hundreds = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];
  const spellTriplet = (val, feminine = false) => {
    const parts = [];
    const h = Math.floor(val / 100);
    const rem = val % 100;
    const t = Math.floor(rem / 10);
    const u = rem % 10;
    if (h > 0) parts.push(hundreds[h]);
    if (t === 1) parts.push(teens[u]);
    else {
      if (t > 1) parts.push(tens[t]);
      if (u > 0) parts.push(feminine ? onesFem[u] : ones[u]);
    }
    return parts.join(' ');
  };
  const parts = [];
  const thousands = Math.floor(num / 1000);
  const rest = num % 1000;
  if (thousands > 0) {
    parts.push(spellTriplet(thousands, true));
    parts.push(_pluralizeRu(thousands, 'тысяча', 'тысячи', 'тысяч'));
  }
  if (rest > 0) parts.push(spellTriplet(rest, false));
  return parts.join(' ').trim();
}

// Регулярка нормализации метров в geo.tts.js: (?:метр(?:а|ов)?|м)(?![а-яёa-z])
export function formatSpokenRouteDistanceRu(distKm, useWords = true) {
  if (typeof _ttsFormatSpokenRouteDistanceRu === 'function') {
    return _ttsFormatSpokenRouteDistanceRu(distKm, useWords);
  }
  const rawMeters = Math.max(0, Math.round((Number(distKm) || 0) * 1000));
  const fmt = (v) => useWords ? numberToRussianWordsNominal(v) : String(v);
  if (rawMeters < 1000) return `${fmt(rawMeters)} ${_pluralizeRu(rawMeters, 'метр', 'метра', 'метров')}`;
  const tenthsKm = Math.round(rawMeters / 100);
  const wholeKm = Math.floor(tenthsKm / 10);
  const hundredsMeters = (tenthsKm % 10) * 100;
  const kmWord = _pluralizeRu(wholeKm, 'километр', 'километра', 'километров');
  if (hundredsMeters === 0) return `примерно ${fmt(wholeKm)} ${kmWord}`;
  return `примерно ${fmt(wholeKm)} ${kmWord} ${fmt(hundredsMeters)} метров`;
}

// Запрос разрешений при первом запуске только при нажатии «Начать запись пути» или «Построить маршрут до точки на карте»
export const PROMINENT_DISCLOSURE_BG_LOCATION_TEXT = 'Фоновая геолокация (ACCESS_BACKGROUND_LOCATION) и служба навигации NavService используются исключительно во время активной записи GPS-маршрута или голосового ведения по маршруту на водоёме/в лесу для работы при выключенном экране смартфона и не передают координаты на сервер в фоновом режиме.';

function syncConfirmedBackgroundLocationGrant(isGranted = false) {
  try {
    if (typeof localStorage === 'undefined') return;
    const confirmed = Boolean(
      isGranted ||
      (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true)
    );
    if (confirmed) {
      localStorage.setItem('klev_bg_loc_granted', '1');
      localStorage.setItem('klev_pro_bg_loc_ack_v1', '1');
    } else {
      localStorage.removeItem('klev_bg_loc_granted');
    }
  } catch (e) {}
}

if (typeof window !== 'undefined' && !window.__KLEV_BG_LOC_PERM_EVENT_BOUND__) {
  window.__KLEV_BG_LOC_PERM_EVENT_BOUND__ = true;
  window.addEventListener('klev:bg-location-permission-result', (ev) => {
    const granted = Boolean(ev && ev.detail && ev.detail.granted === true);
    syncConfirmedBackgroundLocationGrant(granted);
    if (granted) {
      showToast('Фоновый режим геолокации подтверждён системой Android', 'good');
    }
  });
}

const FIRST_TIME_ROUTE_PERMS_KEY = 'klev_pro_first_route_perms_prompted_v1';
export function ensureRoutePermissionsBeforeAction(actionLabel, onProceed) {
  const perms = getDeviceBackgroundPermissionsStatus();
  const allGranted = Boolean(perms.sysGpsEnabled && perms.bgLocGranted && perms.batteryUnrestricted);
  let alreadyPrompted = false;
  try {
    if (typeof localStorage !== 'undefined') {
      alreadyPrompted = localStorage.getItem(FIRST_TIME_ROUTE_PERMS_KEY) === '1';
    }
  } catch (e) {}

  if (allGranted || alreadyPrompted) {
    if (typeof onProceed === 'function') onProceed();
    return;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FIRST_TIME_ROUTE_PERMS_KEY, '1');
    }
  } catch (e) {}

  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-sm);color:var(--text);">
        <b>Важное уведомление (Prominent Disclosure, п. 6.3 Правил RuStore):</b> для работы функции <b>«${escapeHtml(actionLabel)}»</b> фоновая геолокация (<code>ACCESS_BACKGROUND_LOCATION</code>) и служба навигации <code>NavService</code> используются исключительно во время активной записи GPS-маршрута или голосового ведения по маршруту на водоёме/в лесу для работы при выключенном экране смартфона и не передают координаты на сервер в фоновом режиме.
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">
        ${!perms.sysGpsEnabled ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;">
            <div><b>1. Системная геолокация (GPS/ГЛОНАСС)</b><div style="font-size:12px;color:var(--warn);">Требуется включить точный GPS</div></div>
            <button type="button" class="btn btn-sm" id="ftPermGpsBtn">Включить GPS</button>
          </div>
        ` : ''}
        ${!perms.bgLocGranted ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;">
            <div><b>2. Фоновый режим геолокации (ACCESS_BACKGROUND_LOCATION • NavService)</b><div style="font-size:12px;color:var(--muted);">Используется исключительно во время активной записи GPS-маршрута или голосового ведения по маршруту на водоёме/в лесу при выключенном экране и не передаёт координаты на сервер в фоновом режиме</div></div>
            <button type="button" class="btn btn-sm btn-accent" id="ftPermBgBtn">Разрешить фон</button>
          </div>
        ` : ''}
        ${!perms.batteryUnrestricted ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;">
            <div><b>3. Отключение экономии батареи</b><div style="font-size:12px;color:var(--warn);">Чтобы система не останавливала трекер в лесу/на воде</div></div>
            <button type="button" class="btn btn-sm btn-good" id="ftPermBatBtn">Снять экономию</button>
          </div>
        ` : ''}
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="ftPermContinueBtn" style="min-height:44px;font-weight:900;justify-content:center;">
      Продолжить: ${escapeHtml(actionLabel)}
    </button>
  `;
  openModal('Разрешения для навигации и записи маршрута', html, (bEl, footerEl) => {
    bEl.querySelector('#ftPermGpsBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.openLocationSourceSettings === 'function') {
        window.AndroidBridge.openLocationSourceSettings();
      } else {
        _host.requestGPS();
      }
    });
    bEl.querySelector('#ftPermBgBtn')?.addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestBackgroundLocationPermission === 'function') {
        window.AndroidBridge.requestBackgroundLocationPermission();
        if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true) {
          try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
        }
      } else {
        try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
      }
      await acquireBackgroundWakeLock(true);
      showToast('Запрошено разрешение фоновой геолокации для записи маршрута', 'info');
    });
    bEl.querySelector('#ftPermBatBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestIgnoreBatteryOptimizations === 'function') {
        window.AndroidBridge.requestIgnoreBatteryOptimizations();
      }
      try { localStorage.setItem('klev_pro_bg_battery_ack_v1', '1'); } catch (e) {}
      showToast('Запрошено отключение экономии батареи', 'good');
    });
    (footerEl?.querySelector('#ftPermContinueBtn') || bEl.querySelector('#ftPermContinueBtn'))?.addEventListener('click', () => {
      closeModal();
      if (typeof onProceed === 'function') onProceed();
    });
  }, true, { footerHtml });
}

export function _isInsideTelegramMiniAppEnv() {
  if (typeof window === 'undefined') return false;
  const twa = window.Telegram && window.Telegram.WebApp;
  if (twa && ((typeof twa.initData === 'string' && twa.initData.length > 0) || (twa.initDataUnsafe && twa.initDataUnsafe.user))) {
    return true;
  }
  return document.documentElement.getAttribute('data-tg-miniapp') === '1';
}

export function openExternalMapNavigatorUrl(url) {
  if (!url || typeof window === 'undefined') return;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === 'function') {
      window.AndroidBridge.openExternalUrl(url);
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.downloadApkUpdate === 'function') {
      window.AndroidBridge.downloadApkUpdate(url);
      return;
    }
    if (window.Telegram?.WebApp?.openLink && /^https?:/i.test(url)) {
      window.Telegram.WebApp.openLink(url);
      return;
    }
  } catch (e) {}
  try {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('data-allow-ext-nav', '1');
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 500);
  } catch (e) {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

// Построение маршрута по дорогам и лесным тропам (OSRM driving + foot с жёсткой привязкой к полотну дороги и шагом 10 м)
export async function buildRoadOrTrailRouteBetween(startLat, startLon, destLat, destLon) {
  const rawFallback = [
    { lat: Number(startLat.toFixed(6)), lon: Number(startLon.toFixed(6)) },
    { lat: Number(destLat.toFixed(6)), lon: Number(destLon.toFixed(6)) }
  ];
  const fallbackPts = _densifyPolylineToMaxStep(rawFallback, 0.010);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { points: fallbackPts, snappedToRoads: false, distKm: Number(calcHaversineKm(startLat, startLon, destLat, destLon).toFixed(3)) };
  }
  const isApk = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  const wrapApkProxy = (u) => isApk ? `https://appassets.androidplatform.net/__klev_net_gateway__?url=${encodeURIComponent(u)}` : u;
  const routeCandidates = [
    `https://router.project-osrm.org/route/v1/driving/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
    `https://router.project-osrm.org/route/v1/foot/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`,
    `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${startLon.toFixed(6)},${startLat.toFixed(6)};${destLon.toFixed(6)},${destLat.toFixed(6)}?overview=full&geometries=geojson&steps=true&continue_straight=true`
  ];
  for (const rawUrl of [routeCandidates[1], routeCandidates[0], routeCandidates[3], routeCandidates[2]]) {
    try {
      const url = wrapApkProxy(rawUrl);
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 4200) : null;
      const res = await fetch(url, { signal: ctrl?.signal }).catch(() => null);
      if (timer) clearTimeout(timer);
      if (!res || !res.ok) continue;
      const data = await res.json().catch(() => null);
      const route = data?.routes?.[0];
      const coords = route?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const rawPts = coords.map(c => ({ lat: Number(c[1].toFixed(6)), lon: Number(c[0].toFixed(6)), snapped: true }));
        // Если конечная точка находится в лесу/на воде далеко от дороги (> 95 м), доводим финишный отрезок до точки
        if (calcHaversineKm(destLat, destLon, rawPts[rawPts.length - 1].lat, rawPts[rawPts.length - 1].lon) > 0.095) {
          rawPts.push({ lat: Number(destLat.toFixed(6)), lon: Number(destLon.toFixed(6)), snapped: false });
        }
        const pts = _densifyPolylineToMaxStep(rawPts, 0.010);
        let totalKm = 0;
        for (let i = 1; i < pts.length; i++) {
          totalKm += calcHaversineKm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
        }
        return { points: pts, snappedToRoads: true, distKm: Number(totalKm.toFixed(3)) };
      }
    } catch (e) {}
  }
  return { points: fallbackPts, snappedToRoads: false, distKm: Number(calcHaversineKm(startLat, startLon, destLat, destLon).toFixed(3)) };
}

// Вычисление предстоящего поворота на 18–95 м вперёд вдоль уплотнённой полилинии маршрута
function _detectUpcomingTurnInstruction(userLat, userLon, pts, idx, stepForward = true) {
  if (!Array.isArray(pts) || pts.length < 4) return null;
  const dirStep = stepForward ? 1 : -1;
  let distAlongMeters = 0;
  let prevPt = { lat: userLat, lon: userLon };

  // Определяем текущий курс дороги на ближайших 18 метрах
  let baseRoadBearing = null;
  let lookInitIdx = idx;
  while (lookInitIdx >= 0 && lookInitIdx < pts.length) {
    const dM = calcHaversineKm(userLat, userLon, pts[lookInitIdx].lat, pts[lookInitIdx].lon) * 1000;
    if (dM >= 10) {
      baseRoadBearing = calcBearingDeg(userLat, userLon, pts[lookInitIdx].lat, pts[lookInitIdx].lon);
      break;
    }
    lookInitIdx += dirStep;
  }
  if (baseRoadBearing === null) return null;

  for (let k = idx + dirStep; k >= 0 && k < pts.length; k += dirStep) {
    const curPt = pts[k];
    distAlongMeters += calcHaversineKm(prevPt.lat, prevPt.lon, curPt.lat, curPt.lon) * 1000;
    prevPt = curPt;
    if (distAlongMeters < 18) continue;
    if (distAlongMeters > 95) break;

    // Ищем точку через 22–35 м после вершины поворота k, чтобы измерить угол новой улицы
    let afterIdx = k + dirStep;
    let afterAccumM = 0;
    let pA = curPt;
    while (afterIdx >= 0 && afterIdx < pts.length && afterAccumM < 24) {
      afterAccumM += calcHaversineKm(pA.lat, pA.lon, pts[afterIdx].lat, pts[afterIdx].lon) * 1000;
      pA = pts[afterIdx];
      if (afterAccumM >= 22) break;
      afterIdx += dirStep;
    }
    if (afterAccumM < 12) continue;
    const outBearing = calcBearingDeg(curPt.lat, curPt.lon, pA.lat, pA.lon);
    let diff = ((outBearing - baseRoadBearing + 540) % 360) - 180;
    if (Math.abs(diff) >= 32) {
      const dirWord = diff > 0 ? 'направо' : 'налево';
      return {
        dirWord,
        distMeters: Math.max(10, Math.round(distAlongMeters / 10) * 10),
        turnIdx: k,
        turnLat: curPt.lat,
        turnLon: curPt.lon
      };
    }
  }
  return null;
}

// Открытие диалога выбора навигации к точке на карте (Внешние карты Яндекс/Google/2ГИС ИЛИ ведение по нашей карте с чекбоксом записи маршрута)
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_NAV_SPOT_MODAL__ = (opts) => openNavigateToSpotChoiceModal(opts);
}
export function openNavigateToSpotChoiceModal({ lat, lon, title = 'Точка ловли', categoryLabel = 'Ориентир' } = {}) {
  const destLat = Number(lat);
  const destLon = Number(lon);
  if (!Number.isFinite(destLat) || !Number.isFinite(destLon)) return;
  const isTma = _isInsideTelegramMiniAppEnv();
  const s = store.getState();
  const startLat = _liveGpsFix.hasRealFix ? _liveGpsFix.lat : Number(s.lat || 55.7558);
  const startLon = _liveGpsFix.hasRealFix ? _liveGpsFix.lon : Number(s.lon || 37.6173);
  const directDistKm = calcHaversineKm(startLat, startLon, destLat, destLon);

  const yandexUrl = `https://yandex.ru/maps/?rtext=${startLat.toFixed(6)},${startLon.toFixed(6)}~${destLat.toFixed(6)},${destLon.toFixed(6)}&rtt=auto`;
  const googleUrl = `https://www.google.com/maps/dir/?api=1&origin=${startLat.toFixed(6)},${startLon.toFixed(6)}&destination=${destLat.toFixed(6)},${destLon.toFixed(6)}&travelmode=driving`;
  const dgisUrl = `https://2gis.ru/directions/points/${startLon.toFixed(6)}%2C${startLat.toFixed(6)}%7C${destLon.toFixed(6)}%2C${destLat.toFixed(6)}`;
  const geoIntentUrl = `geo:${destLat.toFixed(6)},${destLon.toFixed(6)}?q=${destLat.toFixed(6)},${destLon.toFixed(6)}(${encodeURIComponent(title)})`;

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-sm);">
        <div style="font-weight:900;font-size:13.5px;color:var(--text);">${escapeHtml(categoryLabel)}: «${escapeHtml(title)}»</div>
        <div style="font-size:12px;color:var(--muted);margin-top:2px;">
          Координаты: <b>${destLat.toFixed(5)}°N, ${destLon.toFixed(5)}°E</b> • Дистанция по прямой: <b id="navChoiceDirectDistLbl">${formatExactRouteDistanceRu(directDistKm, 10)}</b>
        </div>
        ${(() => {
          const mHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
            ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_host._arcTransportMode || 'car')
            : null;
          if (!mHaz || !mHaz.hasHazards || !mHaz.summaryText) return '';
          return `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:${mHaz.severity === 'bad' ? 'rgba(239,68,68,0.16)' : 'rgba(245,158,11,0.14)'};border:1px solid ${mHaz.severity === 'bad' ? 'var(--bad)' : 'var(--warn)'};color:${mHaz.severity === 'bad' ? 'var(--bad)' : 'var(--warn)'};font-size:12px;font-weight:800;">Погодная сводка по маршруту: ${escapeHtml(mHaz.summaryText)}</div>`;
        })()}
      </div>

      ${!isTma ? `
        <!-- Вариант 1 (только в APK и Web, скрыт в Telegram Mini App): Ведение по нашей карте -->
        <div style="padding:11px 12px;background:var(--card);border:1.5px solid var(--good);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:900;font-size:13px;color:var(--good);">
            1. Ведение до точки по нашей карте (с привязкой к дорогам/тропам и голосом)
          </div>
          <div style="font-size:12px;color:var(--muted);">
            Маршрут строится с точной привязкой к дорогам и тропам (шаг сегментов 10 м), определяет дистанцию с точностью до 10 м и ведёт голосом без сброса записываемого пути.
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;font-size:12px;font-weight:800;color:var(--text);">
            <span>Выполнить запись маршрута до точки? (для обратного возврата)</span>
            <label class="klev-switch" style="flex-shrink:0;">
              <input type="checkbox" id="navToSpotRecordTrackChk">
              <span class="klev-switch-slider"></span>
            </label>
          </div>
        </div>
      ` : ''}

      <!-- Вариант 2: Перейти во внешнее приложение карт / навигатора -->
      <div style="padding:11px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
        <div style="font-weight:900;font-size:12.5px;color:var(--accent);">
          ${isTma ? 'Построить маршрут во внешнем навигаторе (Яндекс / Google / 2ГИС):' : '2. Открыть маршрут во внешнем навигаторе (Яндекс / Google / 2ГИС / Системный):'}
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
          <button type="button" class="btn btn-sm btn-accent" data-ext-map-url="${escapeHtml(yandexUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">Яндекс Карты / Навигатор</button>
          <button type="button" class="btn btn-sm" data-ext-map-url="${escapeHtml(googleUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">Google Карты</button>
          <button type="button" class="btn btn-sm" data-ext-map-url="${escapeHtml(dgisUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">2ГИС Навигатор</button>
          <button type="button" class="btn btn-sm" data-ext-map-url="${escapeHtml(geoIntentUrl)}" style="min-height:38px;font-weight:800;justify-content:center;">Другие карты (Системный выбор)</button>
        </div>
      </div>
    </div>
  `;

  const navFooterHtml = !isTma ? `<button type="button" class="btn btn-good" id="navToSpotStartInAppBtn" style="min-height:44px;font-weight:900;justify-content:center;">Построить маршрут</button>` : '';
  openModal('Маршрут и навигация до точки', html, (bEl, footerEl) => {
    // При открытии окна дополнительно запрашиваем точный GPS, чтобы обновить стартовую точку для внешних ссылок и расчёта расстояния
    acquireFreshHighAccuracyGpsFix(3000).then((fix) => {
      if (!fix || !fix.hasRealFix || !document.body.contains(bEl)) return;
      const dKm = calcHaversineKm(fix.lat, fix.lon, destLat, destLon);
      const lbl = bEl.querySelector('#navChoiceDirectDistLbl');
      if (lbl) lbl.textContent = formatExactRouteDistanceRu(dKm, 10);
      const yUrl = `https://yandex.ru/maps/?rtext=${fix.lat.toFixed(6)},${fix.lon.toFixed(6)}~${destLat.toFixed(6)},${destLon.toFixed(6)}&rtt=auto`;
      const gUrl = `https://www.google.com/maps/dir/?api=1&origin=${fix.lat.toFixed(6)},${fix.lon.toFixed(6)}&destination=${destLat.toFixed(6)},${destLon.toFixed(6)}&travelmode=driving`;
      const dUrl = `https://2gis.ru/directions/points/${fix.lon.toFixed(6)}%2C${fix.lat.toFixed(6)}%7C${destLon.toFixed(6)}%2C${destLat.toFixed(6)}`;
      const btns = bEl.querySelectorAll('[data-ext-map-url]');
      if (btns[0]) btns[0].setAttribute('data-ext-map-url', yUrl);
      if (btns[1]) btns[1].setAttribute('data-ext-map-url', gUrl);
      if (btns[2]) btns[2].setAttribute('data-ext-map-url', dUrl);
    }).catch(() => {});

    bEl.querySelectorAll('[data-ext-map-url]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetUrl = btn.getAttribute('data-ext-map-url');
        if (targetUrl) {
          openExternalMapNavigatorUrl(targetUrl);
        }
      });
    });

    (footerEl?.querySelector('#navToSpotStartInAppBtn') || bEl.querySelector('#navToSpotStartInAppBtn'))?.addEventListener('click', () => {
      const recordAlong = Boolean(bEl.querySelector('#navToSpotRecordTrackChk')?.checked);
      closeModal();
      ensureRoutePermissionsBeforeAction('Построить маршрут до точки на карте', async () => {
        await startNavigationToTargetSpot({
          destLat,
          destLon,
          destTitle: title,
          recordTrackAlong: recordAlong
        });
      });
    });
  }, true, navFooterHtml ? { footerHtml: navFooterHtml } : {});
}

export function _activatePhase3GuidanceFromBuiltRoute(builtRoute, recordTrackAlong = true, customTitle = '') {
  if (!builtRoute || !Array.isArray(builtRoute.points) || builtRoute.points.length < 2) return null;
  const now = Date.now();
  const _toObjPts = (arr) => (Array.isArray(arr) ? arr : [])
    .map(p => Array.isArray(p) ? { lat: Number(p[0]), lon: Number(p[1]), snapped: true } : { lat: Number(p?.lat), lon: Number(p?.lon), snapped: true })
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));

  const boatObjPts = _toObjPts(builtRoute.points);
  if (boatObjPts.length < 2) return null;

  const mm = builtRoute.multimodal || null;
  const roadObjPts = (mm && Array.isArray(mm.roadPoints) && mm.roadPoints.length >= 2) ? _toObjPts(mm.roadPoints) : [];
  let multimodalPhase = null;
  let activeObjPts = boatObjPts;
  let activeTransport = builtRoute.transport || _host._arcTransportMode || 'car';
  if (roadObjPts.length >= 2 && mm?.slipway) {
    // Определяем фазу старта: если пользователь уже на воде у водного плеча (<250м), начинаем с лодки; иначе Фаза 1 — авто до слипа
    const curUser = getTrueUserGpsCoords(store.getState());
    let startWithBoat = false;
    if (curUser && Number.isFinite(Number(curUser.lat)) && Number.isFinite(Number(curUser.lon))) {
      const dRoad = calcHaversineKm(Number(curUser.lat), Number(curUser.lon), roadObjPts[0].lat, roadObjPts[0].lon);
      const dSlip = calcHaversineKm(Number(curUser.lat), Number(curUser.lon), Number(mm.slipway.lat), Number(mm.slipway.lon));
      if (dSlip < 0.25 && dSlip < dRoad) startWithBoat = true;
    }
    if (!startWithBoat) {
      multimodalPhase = 'car';
      activeObjPts = roadObjPts;
      activeTransport = 'car';
    } else {
      multimodalPhase = 'boat';
      activeObjPts = boatObjPts;
      activeTransport = 'boat';
    }
  }

  const densePts = _densifyPolylineToMaxStep(activeObjPts, 0.010);
  const startPt = densePts[0];
  const destPt = densePts[densePts.length - 1];
  let totalKm = 0;
  for (let i = 1; i < densePts.length; i++) {
    totalKm += calcHaversineKm(densePts[i - 1].lat, densePts[i - 1].lon, densePts[i].lat, densePts[i].lon);
  }
  const distKm = Number(Math.max(0.01, totalKm || builtRoute.distKm || 0.01).toFixed(3));
  const titleStr = customTitle || builtRoute.destTitle || builtRoute.title || 'Активный маршрут';
  _host._arcRouteSettingsOpen = false;
  _host._arcAuto3dMotionSinceTs = 0;

  _phase3ActiveTrack = {
    id: `nav_built_${now}`,
    title: titleStr.startsWith('К точке:') ? titleStr : `К точке: ${titleStr}`,
    name: titleStr,
    startedAt: now,
    startLat: startPt.lat,
    startLon: startPt.lon,
    originStartLat: startPt.lat,
    originStartLon: startPt.lon,
    destLat: destPt.lat,
    destLon: destPt.lon,
    destTitle: multimodalPhase === 'car' ? `Слип: ${mm?.slipway?.name || 'Спуск к воде'}` : titleStr,
    startLabel: `Старт (${startPt.lat.toFixed(4)}°N, ${startPt.lon.toFixed(4)}°E)`,
    status: 'navigating_to_spot',
    returnMode: 'to_spot',
    transport: activeTransport,
    multimodalPhase,
    multimodalSlipway: mm?.slipway || null,
    multimodalBoatPoints: multimodalPhase === 'car' ? boatObjPts : null,
    multimodalFinalDest: multimodalPhase === 'car' ? boatObjPts[boatObjPts.length - 1] : null,
    snappedToRoads: true,
    explicitlyConfirmed: true,
    paused: false,
    sessionMovedMeters: 0,
    recordTrackAlong: Boolean(recordTrackAlong),
    rawGpsTrace: [{ lat: startPt.lat, lon: startPt.lon, ts: now, acc: _liveGpsFix?.acc || 5 }],
    recordedBreadcrumbPoints: [{ lat: startPt.lat, lon: startPt.lon, ts: now, acc: _liveGpsFix?.acc || 5, snapped: true }],
    alreadySaved: false,
    wasOffTrack: false,
    nearGoalAnnounced: false,
    arrivedAnnounced: false,
    lastTurnAnnouncedIdx: -1,
    lastTurnAnnouncedLat: null,
    lastTurnAnnouncedLon: null,
    lastProgressSpokenDistKm: distKm,
    lastRerouteTs: now,
    totalDistKm: distKm,
    points: densePts
  };
  _phase3ReturnUserPos = { lat: startPt.lat, lon: startPt.lon, acc: _liveGpsFix?.acc || 5, ts: now };
  _phase3OffTrackMeters = 0;
  persistActivePhase3Track();
  acquireBackgroundWakeLock(true);
  bindPhase3GeolocationWatcher();
  renderPhase3TrackOnMap();
  _updateActiveRouteOnScreenHud();
  return _phase3ActiveTrack;
}

export async function startNavigationToTargetSpot({ destLat, destLon, destTitle = 'Точка ловли', recordTrackAlong = true } = {}) {
  const s = store.getState();
  const smartRt = await _host.computeSmartTransportRoute([{ lat: destLat, lon: destLon }], _host._arcTransportMode || 'car', 'waypoints', 'user_gps');
  let routeToUse = smartRt;
  if ((!routeToUse || !Array.isArray(routeToUse.points) || routeToUse.points.length < 2) && (_host._arcTransportMode || 'car') === 'boat') {
    return;
  }
  if (!routeToUse || !Array.isArray(routeToUse.points) || routeToUse.points.length < 2) {
    const freshFix = (await acquireStableStartFix(4500, 25)) || (await acquireFreshHighAccuracyGpsFix(2500));
    const startLat = freshFix && freshFix.hasRealFix ? freshFix.lat : Number(s.lat || 55.7558);
    const startLon = freshFix && freshFix.hasRealFix ? freshFix.lon : Number(s.lon || 37.6173);
    const built = await buildRoadOrTrailRouteBetween(startLat, startLon, destLat, destLon);
    routeToUse = {
      mode: 'waypoints',
      startOrigin: 'user_gps',
      transport: _host._arcTransportMode || 'car',
      targetWaypoints: [[destLat, destLon]],
      points: built.points.map(p => [p.lat, p.lon]),
      distKm: built.distKm,
      etaMin: Math.max(1, Math.round((built.distKm / 30) * 60)),
      destTitle
    };
  }
  routeToUse.started = false;
  routeToUse.paused = false;
  routeToUse.destTitle = destTitle;
  routeToUse.recordTrackAlong = Boolean(recordTrackAlong);
  _host._arcBuiltRoute = routeToUse;
  _host.renderArcRouteDraftAndActiveOnMap();

  const p0 = routeToUse.points?.[0] ? { lat: routeToUse.points[0][0], lon: routeToUse.points[0][1] } : { lat: Number(s.lat || 55.7558), lon: Number(s.lon || 37.6173) };
  if (_host.mapInstance && typeof _host.mapInstance.panTo === 'function') {
    try { _host.mapInstance.panTo([p0.lat, p0.lon], { animate: true }); } catch (e) {}
  }
  const activeHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
    ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_host._arcTransportMode || 'car')
    : null;
  if (activeHaz && activeHaz.hasHazards && activeHaz.summaryText) {
    try { showToast(`Внимание на маршруте: ${activeHaz.summaryText}`, 'warn'); } catch (_) {}
  }
  showToast(`Маршрут построен (${formatExactRouteDistanceRu(routeToUse.distKm, 10)}). Проверьте способ передвижения и нажмите старт.`, 'good');
  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) _host.render(secGeo);
}

export async function acquireBackgroundWakeLock(enable = true) {
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge) {
      if (typeof window.AndroidBridge.setBgVoiceEnabled === 'function') {
        window.AndroidBridge.setBgVoiceEnabled(Boolean(isVoiceGuidanceBackgroundEnabled()));
      }
      if (typeof window.AndroidBridge.setKeepScreenAndCpuAwake === 'function') {
        window.AndroidBridge.setKeepScreenAndCpuAwake(Boolean(enable));
      }
    }
  } catch (e) {}
  try {
    if (enable && typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
      _phase3WakeLock = await navigator.wakeLock.request('screen');
    } else if (!enable && _phase3WakeLock) {
      await _phase3WakeLock.release();
      _phase3WakeLock = null;
    }
  } catch (e) {}
}

export function getDeviceBackgroundPermissionsStatus() {
  let sysGpsEnabled = true;
  let batteryUnrestricted = false;
  let bgLocGranted = false;
  const isAndroidApk = Boolean(typeof window !== 'undefined' && window.AndroidBridge);
  try {
    if (isAndroidApk) {
      if (typeof window.AndroidBridge.isSystemLocationEnabled === 'function') {
        sysGpsEnabled = Boolean(window.AndroidBridge.isSystemLocationEnabled());
      }
      if (typeof window.AndroidBridge.isIgnoringBatteryOptimizations === 'function') {
        batteryUnrestricted = Boolean(window.AndroidBridge.isIgnoringBatteryOptimizations());
      }
      if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function') {
        bgLocGranted = window.AndroidBridge.hasBackgroundLocationPermission() === true;
        if (typeof localStorage !== 'undefined') {
          if (bgLocGranted) localStorage.setItem('klev_bg_loc_granted', '1');
          else localStorage.removeItem('klev_bg_loc_granted');
        }
      }
    } else if (typeof localStorage !== 'undefined') {
      batteryUnrestricted = localStorage.getItem('klev_pro_bg_battery_ack_v1') === '1';
      bgLocGranted = localStorage.getItem('klev_bg_loc_granted') === '1' || localStorage.getItem('klev_pro_bg_loc_ack_v1') === '1';
    }
  } catch (e) {}
  return { isAndroidApk, sysGpsEnabled, batteryUnrestricted, bgLocGranted };
}

// ── Живая телеметрия спутников GPS/ГЛОНАСС и высокоточный трекер Фазы 3 ──
let _liveGpsFix = {
  lat: null,
  lon: null,
  acc: 999,
  satellitesUsed: 0,
  satellitesVisible: 0,
  speedMps: 0,
  headingDeg: 0,
  ts: 0,
  hasRealFix: false
};
let _phase3ReturnUserPos = null; // Текущая позиция пользователя в режиме ведения назад (НЕ дописывается в трек!)
let _phase3OffTrackMeters = 0;
let _phase3LastOffTrackAlertTs = 0;
let _phase3SnapToRoadsEnabled = false;
let _phase3LastRoadSnapTs = 0;


export function noteUserMapTouchInteraction() {
  _lastUserMapTouchTs = Date.now();
}

export function getTrueUserGpsCoords(stateObj = null) {
  return _gpsGetTrueUserGpsCoords(stateObj, _liveGpsFix);
}

export function _saveRealUserGpsCoords(lat, lon, acc = 12) {
  return _gpsSaveRealUserGpsCoords(lat, lon, acc);
}

export function _updateLiveGpsTelemetryFromPosition(pos) {
  return safeModuleRun('geo:gps', () => _updateLiveGpsTelemetryFromPositionInner(pos));
}
function _updateLiveGpsTelemetryFromPositionInner(pos) {
  const step = computeGpsTelemetryStep(pos, _host._prevTelemetryFix, _host._arcCompassHeadingDeg);
  if (!step) return;
  const { lat, lon, acc, sats, spMs, hdg, nextPrevTelemetryFix } = step;
  _host._prevTelemetryFix = nextPrevTelemetryFix;
  if (spMs >= 1.2 && acc <= 50 && Number.isFinite(hdg) && hdg >= 0) {
    _host._applyNewCompassHeading(hdg, 'gps');
  }
  _liveGpsFix = {
    lat,
    lon,
    acc,
    satellitesUsed: sats.used,
    satellitesVisible: sats.visible,
    speedMps: spMs,
    headingDeg: hdg,
    ts: Number(pos.timestamp) || Date.now(),
    hasRealFix: true
  };
  if (typeof window !== 'undefined' && !window.__KLEV_STARTUP_GPS_SYNCED__ && !window.__KLEV_MANUAL_LOC_SESSION__ && !pos._held && acc <= 250) {
    window.__KLEV_STARTUP_GPS_SYNCED__ = true;
    const stInit = store.getState();
    const movedInitKm = (Number.isFinite(stInit.lat) && Number.isFinite(stInit.lon))
      ? calcHaversineKm(stInit.lat, stInit.lon, lat, lon)
      : 9999;
    if (!stInit.hasUserLocation || movedInitKm > 0.35) {
      _host.setLocation(lat, lon);
    }
  }

  const nowMove = Date.now();
  const isNowMoving = _host._resolveUserMovingState(spMs, Boolean(pos._held), nowMove);
  if (isNowMoving && !_host._isUserMoving) {
    _host._movingStartedTs = nowMove;
  } else if (!isNowMoving) {
    _host._movingStartedTs = 0;
  }
  _host._isUserMoving = isNowMoving;

  // Автоповорот и автоцентрация в движении (только при включённой настройке и реальном непрерывном движении >= 6 с)
  if (_host._arcAutoCenterEnabled && _host._isUserMoving && !_host._arcPickedSpot && !_host._isMapGestureActive && !(typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__)) {
    const touchIdleMs = nowMove - (_lastUserMapTouchTs || 0);
    const movingForMs = _host._movingStartedTs ? (nowMove - _host._movingStartedTs) : 0;
    if (!_host._isMapCenteredOnUser && movingForMs >= 6000 && touchIdleMs >= 7000) {
      _host._isMapCenteredOnUser = true;
      _host._userManualRotatedMap = false;
      _host._arcGpsCompassState = 'compass';
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _host._ensureArcCompassSensorStarted();
      if (Number.isFinite(hdg) && hdg >= 0) _host._applyNewCompassHeading(hdg, 'gps');
      if (_host.mapInstance) {
        try { _host.mapInstance.setView([lat, lon], _host.mapInstance.getZoom() || 14, { animate: false }); } catch (_e) {}
      }
      _host._applyLiveMapCanvasCompassRotation();
    } else if (_host._isMapCenteredOnUser && _host._arcGpsCompassState !== 'compass' && movingForMs >= 6000 && touchIdleMs >= 7000) {
      _host._userManualRotatedMap = false;
      _host._arcGpsCompassState = 'compass';
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _host._ensureArcCompassSensorStarted();
      if (Number.isFinite(hdg) && hdg >= 0) _host._applyNewCompassHeading(hdg, 'gps');
      _host._applyLiveMapCanvasCompassRotation();
    }
  }

  _saveRealUserGpsCoords(lat, lon, acc);
  try { _host.updateLiveUserGpsMarkerOnMap(); } catch (_e) {}
  try { _host._checkProximityToDeferredRouteStart(lat, lon); } catch (_e) {}

  // Замечание 1: Автозум срабатывает ТОЛЬКО при активном ведении по маршруту
  // и СТРОГО с задержкой не менее 10 секунд (10000 мс) после последнего касания карты!
  try {
    const now = Date.now();
    const isRouteGuidanceActive = Boolean(
      (_host._arcBuiltRoute && _host._arcBuiltRoute.started && !_host._arcBuiltRoute.paused) ||
      (_phase3ActiveTrack && (_phase3ActiveTrack.status === 'returning' || _phase3ActiveTrack.status === 'navigating_to_spot'))
    );
    const touchCooldownElapsed = (now - _lastUserMapTouchTs) >= 10000;
    const autoZoomCooldownElapsed = (now - _lastAutoZoomAdjustTs) >= 10000;
    if (isRouteGuidanceActive && touchCooldownElapsed && autoZoomCooldownElapsed && _host.mapInstance && _host.isMobileOrTabletMapMode() && !(_host._map3dCtrl && _host._map3dCtrl.isActive())) {
      const kmh = spMs * 3.6;
      _host._arcLastSpeedKmh = kmh;
      const targetZ = kmh <= 2.5 ? 16 : (kmh <= 9 ? 15 : (kmh <= 28 ? 14 : 12));
      if (Math.abs((_host.mapInstance.getZoom() || 14) - targetZ) >= 2) {
        _lastAutoZoomAdjustTs = now;
        _host._isProgrammaticAutoZoom = true;
        _host.mapInstance.setZoom(targetZ);
        setTimeout(() => { _host._isProgrammaticAutoZoom = false; }, 450);
      }
    }
    if (_phase3ActiveTrack?.active && !_phase3ActiveTrack?.paused && _host._arcBuiltRoute && _liveGpsFix?.hasRealFix) {
    _host._arcBuiltRoute.liveProgressCoord = [_liveGpsFix.lat, _liveGpsFix.lon];
    if (!(_host._map3dCtrl && _host._map3dCtrl.isActive())) {
      const now2d = Date.now();
      if (!(_host._arcBuiltRoute._last2dTrimTs) || (now2d - _host._arcBuiltRoute._last2dTrimTs) >= 900) {
        _host._arcBuiltRoute._last2dTrimTs = now2d;
        try { _host.renderArcRouteDraftAndActiveOnMap(); } catch (_e2d) {}
      }
    }
  }
  if (_host._map3dCtrl && _host._map3dCtrl.isActive() && _liveGpsFix && _liveGpsFix.hasRealFix) {
      const eff3dHeading = (_host._isUserMoving && Number.isFinite(_liveGpsFix.headingDeg) && _liveGpsFix.headingDeg >= 0)
        ? Number(_liveGpsFix.headingDeg)
        : Number(_host._arcCompassHeadingDeg || 0);
      _host._map3dCtrl.updateLiveGps({
        lat: _liveGpsFix.lat,
        lon: _liveGpsFix.lon,
        speed: spMs,
        heading: eff3dHeading,
        isMoving: Boolean(_host._isUserMoving),
        followCamera: Boolean(_host._isMapCenteredOnUser && !_host._isMapGestureActive),
        compassMode: _host._arcGpsCompassState === 'compass',
      navActive: Boolean(_phase3ActiveTrack?.active && !_phase3ActiveTrack?.paused)
      });
    }
  } catch (_e) {}
}

export function acquireFreshHighAccuracyGpsFix(timeoutMs = 5500) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(_liveGpsFix.hasRealFix ? _liveGpsFix : null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        _updateLiveGpsTelemetryFromPosition(pos);
        resolve(_liveGpsFix);
      },
      () => {
        resolve(_liveGpsFix.hasRealFix && (Date.now() - _liveGpsFix.ts < 30000) ? _liveGpsFix : null);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs }
    );
  });
}

// Сильная привязка записанного трека к дорогам и развязкам OSRM (без срезания углов и без разрывов на поворотах)
let _roadSnapInFlight = false;
async function _trySnapRecentSegmentToOsmTrail(targetArrayKey = 'points') {
  if (!_phase3SnapToRoadsEnabled || !_phase3ActiveTrack || _roadSnapInFlight) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const now = Date.now();
  if (now - _phase3LastRoadSnapTs < 3200) return;
  const pts = _phase3ActiveTrack[targetArrayKey] || [];
  if (pts.length < 2) return;
  _phase3LastRoadSnapTs = now;
  _roadSnapInFlight = true;
  try {
    // Берём последние точки сырого GPS-следа (или хвост массива точек) для точного картирования по дорожной сети
    const rawTrace = Array.isArray(_phase3ActiveTrack.rawGpsTrace) && _phase3ActiveTrack.rawGpsTrace.length >= 2
      ? _phase3ActiveTrack.rawGpsTrace
      : pts;
    const tail = rawTrace.slice(-14);
    if (tail.length < 2) return;

    // Отбираем опорные точки с шагом >= 8 м (плюс первую и последнюю), чтобы OSRM строил чёткую геометрию по дороге
    const keyPts = [tail[0]];
    for (let i = 1; i < tail.length - 1; i++) {
      if (calcHaversineKm(keyPts[keyPts.length - 1].lat, keyPts[keyPts.length - 1].lon, tail[i].lat, tail[i].lon) >= 0.008) {
        keyPts.push(tail[i]);
      }
    }
    const lastTailPt = tail[tail.length - 1];
    if (keyPts[keyPts.length - 1] !== lastTailPt) {
      keyPts.push(lastTailPt);
    }
    if (keyPts.length < 2) return;

    const coordsStr = keyPts.map(p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
    const radiuses = keyPts.map(() => '55').join(';');
    const prof = (_liveGpsFix.speedMps || 0) > 2.2 ? 'driving' : 'walking';
    let snappedCoords = null;

    // 1. Сначала пробуем OSRM Map Matching (/match/v1/driving/) со склейкой всех под-сегментов
    if (keyPts.length >= 3) {
      const matchUrl = `https://router.project-osrm.org/match/v1/${prof}/${coordsStr}?geometries=geojson&radiuses=${radiuses}&overview=full&gaps=ignore&tidy=true`;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 3200) : null;
      const res = await fetch(matchUrl, { signal: ctrl?.signal }).catch(() => null);
      if (timer) clearTimeout(timer);
      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (Array.isArray(data?.matchings) && data.matchings.length > 0) {
          const merged = [];
          for (const m of data.matchings) {
            if (Array.isArray(m?.geometry?.coordinates)) {
              for (const c of m.geometry.coordinates) {
                if (!merged.length || merged[merged.length - 1][0] !== c[0] || merged[merged.length - 1][1] !== c[1]) {
                  merged.push(c);
                }
              }
            }
          }
          if (merged.length >= 2) {
            snappedCoords = merged;
          }
        }
      }
    }

    // 2. Если /match/ не дал сплошной привязки (например, на резком повороте или съезде), строим маршрут /route/v1/driving/ через опорные точки
    if (!snappedCoords || snappedCoords.length < 2) {
      const routeViaPts = keyPts.length > 6
        ? [keyPts[0], keyPts[Math.floor(keyPts.length / 3)], keyPts[Math.floor((keyPts.length * 2) / 3)], keyPts[keyPts.length - 1]]
        : keyPts;
      const viaStr = routeViaPts.map(p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
      const routeUrl = `https://router.project-osrm.org/route/v1/driving/${viaStr}?overview=full&geometries=geojson`;
      const ctrl2 = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer2 = ctrl2 ? setTimeout(() => ctrl2.abort(), 3200) : null;
      const res2 = await fetch(routeUrl, { signal: ctrl2?.signal }).catch(() => null);
      if (timer2) clearTimeout(timer2);
      if (res2 && res2.ok) {
        const data2 = await res2.json().catch(() => null);
        const rCoords = data2?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(rCoords) && rCoords.length >= 2) {
          snappedCoords = rCoords;
        }
      }
    }

    if (Array.isArray(snappedCoords) && snappedCoords.length >= 2 && snappedCoords.length <= 1200) {
      const firstTail = tail[0];
      const lastOrig = tail[tail.length - 1];
      const lastSnapped = snappedCoords[snappedCoords.length - 1];
      const driftKm = calcHaversineKm(lastOrig.lat, lastOrig.lon, lastSnapped[1], lastSnapped[0]);
      if (driftKm <= 0.075) {
        // Находим в целевом массиве pts индекс, с которого начинался хвост firstTail
        let cutIdx = pts.length;
        for (let i = pts.length - 1; i >= 0; i--) {
          if ((pts[i].ts && firstTail.ts && pts[i].ts <= firstTail.ts) ||
              calcHaversineKm(pts[i].lat, pts[i].lon, firstTail.lat, firstTail.lon) < 0.015) {
            cutIdx = i;
            break;
          }
        }
        const prefix = pts.slice(0, Math.max(0, cutIdx));
        const snappedPts = _densifyPolylineToMaxStep(snappedCoords.map((c) => ({
          lat: Number(c[1].toFixed(6)),
          lon: Number(c[0].toFixed(6)),
          ts: now,
          acc: 4,
          snapped: true
        })), 0.010);
        const combined = [...prefix, ...snappedPts].slice(-4000);
        let recalcDist = 0;
        for (let i = 1; i < combined.length; i++) {
          recalcDist += calcHaversineKm(combined[i - 1].lat, combined[i - 1].lon, combined[i].lat, combined[i].lon);
        }
        _phase3ActiveTrack[targetArrayKey] = combined;
        if (targetArrayKey === 'points') {
          _phase3ActiveTrack.totalDistKm = Math.max(Number(_phase3ActiveTrack.totalDistKm || 0), Number(recalcDist.toFixed(3)));
        } else {
          _phase3ActiveTrack.recordedDistKm = Math.max(Number(_phase3ActiveTrack.recordedDistKm || 0), Number(recalcDist.toFixed(3)));
        }
        persistActivePhase3Track();
        renderPhase3TrackOnMap();
        _updateActiveRouteOnScreenHud();
      }
    }
  } catch (e) {
  } finally {
    _roadSnapInFlight = false;
  }
}

// Точная ортогональная проекция координат пользователя на ближайший отрезок маршрута (исключает ложные срабатывания схода с маршрута на длинных прямых участках!)
function _computeReturnProgressAlongTrack(userLat, userLon, pts) {
  if (!Array.isArray(pts) || pts.length === 0) {
    return { nearestIdx: 0, offTrackMeters: 0, remainingTrailKm: 0, totalTrailKm: 0, projLat: userLat, projLon: userLon, nextTargetLat: userLat, nextTargetLon: userLon, bearingDeg: 0 };
  }
  if (pts.length === 1) {
    const dKm = calcHaversineKm(userLat, userLon, pts[0].lat, pts[0].lon);
    return {
      nearestIdx: 0,
      nextWaypointIdx: 0,
      offTrackMeters: Math.round(dKm * 1000),
      remainingTrailKm: Number(dKm.toFixed(3)),
      totalTrailKm: Number(dKm.toFixed(3)),
      projLat: pts[0].lat,
      projLon: pts[0].lon,
      nextTargetLat: pts[0].lat,
      nextTargetLon: pts[0].lon,
      bearingDeg: Math.round(calcBearingDeg(userLat, userLon, pts[0].lat, pts[0].lon))
    };
  }

  const cosLat = Math.cos((userLat * Math.PI) / 180) || 0.5;
  let bestSegIdx = 0;
  let bestT = 0;
  let minPerpKm = Infinity;
  let bestProjLat = pts[0].lat;
  let bestProjLon = pts[0].lon;

  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i];
    const B = pts[i + 1];
    const dx = (B.lon - A.lon) * cosLat;
    const dy = B.lat - A.lat;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      const px = (userLon - A.lon) * cosLat;
      const py = userLat - A.lat;
      t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
    }
    const projLat = A.lat + t * (B.lat - A.lat);
    const projLon = A.lon + t * (B.lon - A.lon);
    const dKm = calcHaversineKm(userLat, userLon, projLat, projLon);
    if (dKm < minPerpKm) {
      minPerpKm = dKm;
      bestSegIdx = i;
      bestT = t;
      bestProjLat = projLat;
      bestProjLon = projLon;
    }
  }

  const offTrackMeters = Math.round(minPerpKm * 1000);
  // Полная длина всей полилинии маршрута
  let totalTrailKm = 0;
  for (let i = 1; i < pts.length; i++) {
    totalTrailKm += calcHaversineKm(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
  }
  // Точное оставшееся расстояние вдоль полилинии от точки проекции (bestProjLat, bestProjLon) до pts[0] (финиша в инвертированном массиве)
  let remainingAlongLineKm = calcHaversineKm(bestProjLat, bestProjLon, pts[bestSegIdx].lat, pts[bestSegIdx].lon);
  for (let i = bestSegIdx; i > 0; i--) {
    remainingAlongLineKm += calcHaversineKm(pts[i].lat, pts[i - 1] ? pts[i].lon : pts[0].lon, pts[i - 1].lat, pts[i - 1].lon);
  }
  const remainingTrailKm = Math.max(0, remainingAlongLineKm);
  // Выбираем следующую точку впереди по ходу движения (на 25–45 м вперёд по линии, чтобы курс не дёргался)
  let lookaheadIdx = bestSegIdx;
  let accumLookKm = calcHaversineKm(bestProjLat, bestProjLon, pts[bestSegIdx].lat, pts[bestSegIdx].lon);
  while (lookaheadIdx > 0 && accumLookKm < 0.035) {
    accumLookKm += calcHaversineKm(pts[lookaheadIdx].lat, pts[lookaheadIdx].lon, pts[lookaheadIdx - 1].lat, pts[lookaheadIdx - 1].lon);
    lookaheadIdx--;
  }
  const targetPt = offTrackMeters > 65 ? { lat: bestProjLat, lon: bestProjLon } : (pts[lookaheadIdx] || pts[0]);
  const bearingDeg = Math.round(calcBearingDeg(userLat, userLon, targetPt.lat, targetPt.lon));

  return {
    nearestIdx: bestSegIdx,
    nextWaypointIdx: lookaheadIdx,
    offTrackMeters,
    remainingTrailKm: Number(remainingTrailKm.toFixed(3)),
    totalTrailKm: Number(totalTrailKm.toFixed(3)),
    projLat: bestProjLat,
    projLon: bestProjLon,
    nextTargetLat: targetPt.lat,
    nextTargetLon: targetPt.lon,
    bearingDeg
  };
}

export function startPhase3RouteRecording(customTitle = '', emergencyLost = false, explicitStartCoords = null) {
  _gpsFilterReset();
  const s = store.getState();
  const now = Date.now();
  // ВАЖНО: Никогда не начинаем запись маршрута от выбранного на карте водоёма или чужой точки!
  // Старт берётся СТРОГО от реальных GPS-координат пользователя (explicitStartCoords или _liveGpsFix).
  const realStartLat = Number.isFinite(Number(explicitStartCoords?.lat))
    ? Number(explicitStartCoords.lat)
    : (_liveGpsFix.hasRealFix && Number.isFinite(_liveGpsFix.lat) ? _liveGpsFix.lat : Number(s.lat || 55.7558));
  const realStartLon = Number.isFinite(Number(explicitStartCoords?.lon))
    ? Number(explicitStartCoords.lon)
    : (_liveGpsFix.hasRealFix && Number.isFinite(_liveGpsFix.lon) ? _liveGpsFix.lon : Number(s.lon || 37.6173));
  const realStartAcc = Number(explicitStartCoords?.acc || _liveGpsFix.acc || 5);

  if (!_phase3ActiveTrack || !emergencyLost) {
    const nearSettle = findNearestRussianSettlement(realStartLat, realStartLon);
    const startPlaceName = nearSettle && nearSettle.distKm <= 25 ? nearSettle.name : (s.locLabel || 'Точка старта');
    _phase3ActiveTrack = {
      id: `route_${now}`,
      title: customTitle || `Маршрут от ${startPlaceName} (${new Date(now).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })})`,
      startedAt: now,
      startLat: realStartLat,
      startLon: realStartLon,
      originStartLat: realStartLat,
      originStartLon: realStartLon,
      startLabel: `Мой GPS старт (${realStartLat.toFixed(5)}°N, ${realStartLon.toFixed(5)}°E)`,
      status: emergencyLost ? 'returning' : 'recording',
      returnMode: emergencyLost ? 'lost_emergency' : 'normal',
      explicitlyConfirmed: true,
      alreadySaved: false,
      totalDistKm: 0,
      rawGpsTrace: [
        { lat: realStartLat, lon: realStartLon, ts: now, acc: Math.round(realStartAcc) }
      ],
      points: [
        { lat: realStartLat, lon: realStartLon, ts: now, acc: Math.round(realStartAcc) }
      ]
    };
    _phase3ReturnUserPos = { lat: realStartLat, lon: realStartLon, acc: Math.round(realStartAcc), ts: now };
    _phase3OffTrackMeters = 0;
    if (_host.mapInstance && typeof _host.mapInstance.setView === 'function') {
      try { _host.mapInstance.setView([realStartLat, realStartLon], Math.max(15, _host.mapInstance.getZoom() || 15)); } catch (e) {}
    }
  } else if (emergencyLost && _phase3ActiveTrack) {
    _phase3ActiveTrack.status = 'returning';
    _phase3ActiveTrack.returnMode = 'lost_emergency';
  }
  persistActivePhase3Track();
  acquireBackgroundWakeLock(true);
  bindPhase3GeolocationWatcher();
  renderPhase3TrackOnMap();
  if (emergencyLost && typeof window !== 'undefined' && typeof window.__KLEV_PLAY_SONAR_PING__ === 'function') {
    try { window.__KLEV_PLAY_SONAR_PING__('sos'); } catch (e) {}
  }
  return _phase3ActiveTrack;
}

let _lastPhase32dRenderIn3dTs = 0;

function _updateMobileRouteBannerLiveDom(navState, turnInfo = null, isForwardToSpot = true) {
  if (!navState) return;
  const trk = _phase3ActiveTrack;
  const br = _host._arcBuiltRoute;
  const remKm = Math.max(0, Number(navState.remainingTrailKm || 0));
  const totalKm = Math.max(remKm, Number(br?.distKm || navState.totalTrailKm || trk?.totalDistKm || 0));
  const walkedFromStartKm = Math.max(0, totalKm - remKm);
  const trMode = br?.transport || trk?.transport || _host._arcTransportMode || 'car';
  const avgKmh = trMode === 'car' ? 42 : (trMode === 'snowmobile' ? 28 : (trMode === 'boat' ? 24 : (trMode === 'bicycle' ? 14 : 4.5)));
  const liveSpeedKmh = _liveGpsFix?.hasRealFix && Number(_liveGpsFix.speed || 0) > 1.2 ? Number(_liveGpsFix.speed) * 3.6 : 0;
  const effKmh = liveSpeedKmh > 3 ? (liveSpeedKmh * 0.6 + avgKmh * 0.4) : avgKmh;
  const etaMin = Math.max(1, Math.round((remKm / Math.max(2, effKmh)) * 60));

  let iconGlyph = '↑';
  let primaryText = '';
  let subText = '';
  const dirRu = bearingToSpokenDirectionRu(navState.bearingDeg);

  // Advance _arcBuiltRoute.currentTurnIdx along passed distance
  let nextTurnObj = null;
  let nextTurnDistM = Math.max(10, Math.round(remKm * 1000));
  if (br && Array.isArray(br.turns) && br.turns.length > 0) {
    let idx = Number.isFinite(br.currentTurnIdx) ? br.currentTurnIdx : 0;
    while (idx < br.turns.length - 1 && Number(br.turns[idx].distFromStartKm || 0) <= walkedFromStartKm + 0.015) {
      idx++;
    }
    br.currentTurnIdx = idx;
    const cand = br.turns[idx];
    if (cand && Number(cand.distFromStartKm || 0) > walkedFromStartKm + 0.008) {
      nextTurnObj = cand;
      nextTurnDistM = Math.max(10, Math.round((Number(cand.distFromStartKm) - walkedFromStartKm) * 1000));
    }
  }

  const isApproachPhase = Boolean(trk && trk.hasApproachToTrackStart && !trk.trackStartReachedAnnounced && trk.trackEntryPt);
  if (isApproachPhase) {
    const userLat = _phase3ReturnUserPos?.lat ?? _liveGpsFix?.lat;
    const userLon = _phase3ReturnUserPos?.lon ?? _liveGpsFix?.lon;
    const toEntryM = (Number.isFinite(userLat) && Number.isFinite(userLon))
      ? Math.max(10, Math.round(calcHaversineKm(userLat, userLon, trk.trackEntryPt.lat, trk.trackEntryPt.lon) * 1000))
      : nextTurnDistM;
    iconGlyph = '↑';
    primaryText = `К старту маршрута • ${toEntryM >= 1000 ? `${(toEntryM / 1000).toFixed(1).replace('.', ',')} км` : `${Math.round(toEntryM / 10) * 10} м`}`;
  } else if (navState.offTrackMeters >= 45 && trk?.wasOffTrack) {
    iconGlyph = '!';
    primaryText = `Отклонение ${Math.max(10, Math.round(navState.offTrackMeters / 10) * 10)} м • На ${dirRu}`;
  } else if (turnInfo && Number.isFinite(turnInfo.distMeters)) {
    iconGlyph = turnInfo.dirWord === 'налево' ? '↰' : (turnInfo.dirWord === 'направо' ? '↱' : '↑');
    const dirLabel = turnInfo.dirWord ? (turnInfo.dirWord.charAt(0).toUpperCase() + turnInfo.dirWord.slice(1)) : 'Прямо';
    primaryText = `${Math.max(10, Math.round(turnInfo.distMeters / 10) * 10)} м • ${dirLabel}`;
    nextTurnDistM = turnInfo.distMeters;
  } else if (nextTurnObj) {
    iconGlyph = nextTurnObj.dirCode === 'left' ? '↰' : (nextTurnObj.dirCode === 'right' ? '↱' : '↑');
    const distLabel = nextTurnDistM >= 1000
      ? `${(nextTurnDistM / 1000).toFixed(1).replace('.', ',')} км`
      : `${Math.max(10, Math.round(nextTurnDistM / 10) * 10)} м`;
    primaryText = `${distLabel} • ${nextTurnObj.dirText || 'Прямо'}`;
  } else {
    iconGlyph = '↑';
    const remLabel = remKm >= 1
      ? `${remKm.toFixed(1).replace('.', ',')} км`
      : `${Math.max(10, Math.round((remKm * 1000) / 10) * 10)} м`;
    primaryText = `${remLabel} • На ${dirRu}`;
  }

  const phaseTag = trk?.status === 'returning'
    ? 'Обратно'
    : (trk?.multimodalPhase === 'car' ? 'Авто' : (trk?.multimodalPhase === 'boat' ? 'Лодка' : ''));
  const remKmLabel = remKm >= 0.1
    ? `${remKm.toFixed(1).replace('.', ',')} км`
    : `${Math.max(10, Math.round((remKm * 1000) / 10) * 10)} м`;
  subText = phaseTag
    ? `${phaseTag} • ${remKmLabel} • ${etaMin} мин`
    : `${remKmLabel} • ${etaMin} мин`;

  if (br) {
    br.liveRemDistKm = Number(remKm.toFixed(3));
    br.liveEtaMin = etaMin;
    br.liveNextTurnDistM = nextTurnDistM;
    br.liveTurnIcon = iconGlyph;
    br.livePrimaryText = primaryText;
    br.liveSubText = subText;
  }

  if (typeof document !== 'undefined') {
    const iconEl = document.getElementById('arcBannerTurnIcon');
    const primEl = document.getElementById('arcBannerTurnPrimary');
    const subEl = document.getElementById('arcBannerTurnSub');
    if (iconEl && iconEl.textContent !== iconGlyph) iconEl.textContent = iconGlyph;
    if (primEl && primEl.textContent !== primaryText) primEl.textContent = primaryText;
    if (subEl && subEl.textContent !== subText) subEl.textContent = subText;
  }
}

export async function startReverseGuidanceWithApproach(trackObj, options = {}) {
  const { emergencyLost = false, freshFix = null, container = null } = options;
  const rawSourcePts = (Array.isArray(trackObj?.recordedBreadcrumbPoints) && trackObj.recordedBreadcrumbPoints.length >= 2)
    ? trackObj.recordedBreadcrumbPoints
    : (Array.isArray(trackObj?.points) ? trackObj.points : []);
  if (rawSourcePts.length < 2) {
    return startPhase3RouteRecording(emergencyLost ? 'Экстренный возврат (Я потерялся)' : 'Аварийный возврат к старту', emergencyLost, freshFix);
  }

  const denseForwardPts = _densifyPolylineToMaxStep(rawSourcePts, 0.010);
  // Прямой трек: denseForwardPts[0] = Старт А (конечная цель возврата), denseForwardPts[last] = Финиш Б (старт обратного маршрута)
  const startGoalA = denseForwardPts[0];
  const reverseStartB = denseForwardPts[denseForwardPts.length - 1];
  const reversedTrackPts = [...denseForwardPts].reverse(); // Б -> А в порядке движения

  const sNow = store.getState();
  const hasFix = Boolean((freshFix && freshFix.hasRealFix && Number.isFinite(freshFix.lat)) || (_liveGpsFix.hasRealFix && Number.isFinite(_liveGpsFix.lat)));
  const userLat = (freshFix && freshFix.hasRealFix && Number.isFinite(freshFix.lat))
    ? Number(freshFix.lat)
    : (_liveGpsFix.hasRealFix && Number.isFinite(_liveGpsFix.lat) ? Number(_liveGpsFix.lat) : reverseStartB.lat);
  const userLon = (freshFix && freshFix.hasRealFix && Number.isFinite(freshFix.lon))
    ? Number(freshFix.lon)
    : (_liveGpsFix.hasRealFix && Number.isFinite(_liveGpsFix.lon) ? Number(_liveGpsFix.lon) : reverseStartB.lon);
  const userAcc = Number(freshFix?.acc || _liveGpsFix.acc || 8);

  const distToReverseStartM = hasFix
    ? Math.round(calcHaversineKm(userLat, userLon, reverseStartB.lat, reverseStartB.lon) * 1000)
    : 0;

  let forwardReturnPts = reversedTrackPts;
  let hasApproach = false;
  let approachDistKm = 0;

  // Если пользователь находится дальше 30 м от точки старта обратного маршрута (Б),
  // строим участок подхода от текущей геолокации до Б, чтобы не было ложного «Отклонение от маршрута».
  if (hasFix && distToReverseStartM > 30) {
    let approachPoly = null;
    try {
      if (typeof _host.computeSmartTransportRoute === 'function') {
        const smartApp = await _host.computeSmartTransportRoute(
          [{ lat: reverseStartB.lat, lon: reverseStartB.lon }],
          _host._arcTransportMode || 'car',
          'waypoints',
          'user_gps'
        ).catch(() => null);
        if (smartApp && Array.isArray(smartApp.points) && smartApp.points.length >= 2) {
          approachPoly = smartApp.points.map(pt => ({ lat: Number(pt[0]), lon: Number(pt[1]), snapped: true }));
        }
      }
    } catch (_e) {}
    if (!approachPoly) {
      const roadApp = await buildRoadOrTrailRouteBetween(userLat, userLon, reverseStartB.lat, reverseStartB.lon).catch(() => null);
      if (roadApp && Array.isArray(roadApp.points) && roadApp.points.length >= 2) {
        approachPoly = roadApp.points;
      } else {
        approachPoly = [
          { lat: Number(userLat.toFixed(6)), lon: Number(userLon.toFixed(6)), snapped: false },
          { lat: Number(reverseStartB.lat.toFixed(6)), lon: Number(reverseStartB.lon.toFixed(6)), snapped: false }
        ];
      }
    }
    const denseApproach = _densifyPolylineToMaxStep(approachPoly, 0.012);
    for (let i = 1; i < denseApproach.length; i++) {
      approachDistKm += calcHaversineKm(denseApproach[i - 1].lat, denseApproach[i - 1].lon, denseApproach[i].lat, denseApproach[i].lon);
    }
    approachDistKm = Number(Math.max(0.01, approachDistKm).toFixed(3));
    forwardReturnPts = [...denseApproach, ...reversedTrackPts.slice(1)];
    hasApproach = true;
  }

  // В режиме status === 'returning' функция _computeReturnProgressAlongTrack ведёт от pts[len-1] к pts[0],
  // поэтому в _phase3ActiveTrack.points сохраняем массив в порядке А -> ... -> Б -> ... -> Текущий GPS.
  const returningStoredPts = [...forwardReturnPts].reverse();
  const forwardPairs = forwardReturnPts.map(pt => [pt.lat, pt.lon]);
  const evalSeg = evaluateRouteSegments(forwardPairs, _host._arcTransportMode || 'car', []);
  let totalReturnKm = 0;
  for (let i = 1; i < forwardReturnPts.length; i++) {
    totalReturnKm += calcHaversineKm(forwardReturnPts[i - 1].lat, forwardReturnPts[i - 1].lon, forwardReturnPts[i].lat, forwardReturnPts[i].lon);
  }
  totalReturnKm = Number(Math.max(0.01, totalReturnKm).toFixed(3));

  _phase3ReturnUserPos = { lat: userLat, lon: userLon, acc: Math.round(userAcc), ts: Date.now() };
  const navSt = _computeReturnProgressAlongTrack(userLat, userLon, returningStoredPts);
  const baseTitle = trackObj.title || trackObj.name || 'Сохранённый маршрут';
  const returnTitle = baseTitle.includes('Обратно') ? baseTitle : `${baseTitle} (Обратно)`;

  _phase3ActiveTrack = {
    ...trackObj,
    id: trackObj.id || `return_${Date.now()}`,
    title: returnTitle,
    points: returningStoredPts,
    originStartLat: startGoalA.lat,
    originStartLon: startGoalA.lon,
    startLat: startGoalA.lat,
    startLon: startGoalA.lon,
    alreadySaved: Boolean(trackObj.alreadySaved || trackObj.savedAt),
    explicitlyConfirmed: true,
    status: 'returning',
    returnMode: emergencyLost ? 'lost_emergency' : 'normal',
    paused: false,
    arrivedAnnounced: false,
    nearGoalAnnounced: false,
    wasOffTrack: false,
    offTrackStrikeCount: 0,
    lastTurnAnnouncedIdx: -1,
    lastTurnAnnouncedLat: null,
    lastTurnAnnouncedLon: null,
    sessionMovedMeters: 0,
    hasApproachToTrackStart: hasApproach,
    trackStartReachedAnnounced: !hasApproach,
    trackEntryPt: { lat: reverseStartB.lat, lon: reverseStartB.lon },
    approachDistKm,
    totalDistKm: totalReturnKm,
    lastProgressSpokenDistKm: navSt.remainingTrailKm
  };

  // Синхронизируем _arcBuiltRoute, чтобы в 2D/3D отображались верхний баннер манёвров, кнопка 3D и плавающие Пауза/Стоп
  _host._arcBuiltRoute = {
    id: `${_phase3ActiveTrack.id}_return`,
    title: returnTitle,
    destTitle: returnTitle,
    mode: 'reverse_return',
    isReverseReturn: true,
    alreadySaved: _phase3ActiveTrack.alreadySaved,
    startOrigin: 'user_gps',
    startProximityPrompted: true,
    transport: _host._arcTransportMode || 'car',
    targetWaypoints: [[userLat, userLon], [startGoalA.lat, startGoalA.lon]],
    points: forwardPairs,
    startPoint: { lat: userLat, lon: userLon },
    finishPoint: { lat: startGoalA.lat, lon: startGoalA.lon },
    trackEntryPt: { lat: reverseStartB.lat, lon: reverseStartB.lon },
    hasApproachToTrackStart: hasApproach,
    approachDistKm,
    distKm: totalReturnKm,
    etaMin: evalSeg.etaMin,
    turns: evalSeg.turns,
    started: true,
    paused: false,
    currentTurnIdx: 0
  };

  persistActivePhase3Track();
  acquireBackgroundWakeLock(true);
  bindPhase3GeolocationWatcher();
  if (typeof _host.renderArcRouteDraftAndActiveOnMap === 'function') {
    try { _host.renderArcRouteDraftAndActiveOnMap(); } catch (_e) {}
  }
  renderPhase3TrackOnMap(true);
  _updateActiveRouteOnScreenHud();
  _updateMobileRouteBannerLiveDom(navSt, null, false);

  // Центрируем карту на текущей геопозиции пользователя (а не на дальней точке трека)
  if (_host._map3dCtrl && _host._map3dCtrl.isActive()) {
    try {
      _host._map3dCtrl.syncData(_host._buildMap3dSnapshotData());
      _host._map3dCtrl.setCenterZoom(userLat, userLon, 15.2, true);
    } catch (_e) {}
  } else if (_host.mapInstance && typeof _host.mapInstance.setView === 'function') {
    try { _host.mapInstance.setView([userLat, userLon], Math.max(15, _host.mapInstance.getZoom() || 15)); } catch (_e) {}
  }

  const initDir = bearingToSpokenDirectionRu(navSt.bearingDeg);
  if (hasApproach) {
    speakRouteGuidanceRu(
      `Включено обратное ведение от вашей текущей позиции. До старта обратного маршрута ${formatSpokenRouteDistanceRu(approachDistKm)}, всего до возврата ${formatSpokenRouteDistanceRu(navSt.remainingTrailKm)}. Двигайтесь на ${initDir}.`,
      true
    );
  } else {
    speakRouteGuidanceRu(
      `Включено ведение обратно к точке старта. Осталось ${formatSpokenRouteDistanceRu(navSt.remainingTrailKm)}. Двигайтесь на ${initDir}.`,
      true
    );
  }
  if (typeof window !== 'undefined' && typeof window.__KLEV_PLAY_SONAR_PING__ === 'function') {
    try { window.__KLEV_PLAY_SONAR_PING__(emergencyLost ? 'sos' : 'normal'); } catch (_e) {}
  }
  const targetContainer = container || (typeof document !== 'undefined' ? document.getElementById('secGeo') : null);
  if (targetContainer && typeof _host.render === 'function') {
    _host.render(targetContainer);
  }
  return _phase3ActiveTrack;
}

export function switchPhase3ToReturnMode(emergencyLost = false) {
  if (!_phase3ActiveTrack) {
    return startPhase3RouteRecording('Аварийный возврат к старту', true);
  }
  const sourcePts = (Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) && _phase3ActiveTrack.recordedBreadcrumbPoints.length >= 2)
    ? _phase3ActiveTrack.recordedBreadcrumbPoints
    : (_phase3ActiveTrack.points || []);
  const densePts = sourcePts.length >= 2 ? _densifyPolylineToMaxStep(sourcePts, 0.010) : sourcePts;
  _phase3ActiveTrack.points = densePts;
  _phase3ActiveTrack.status = 'returning';
  _phase3ActiveTrack.returnMode = emergencyLost ? 'lost_emergency' : 'normal';
  _phase3ActiveTrack.explicitlyConfirmed = true;
  _phase3ActiveTrack.paused = false;
  _phase3ActiveTrack.arrivedAnnounced = false;
  _phase3ActiveTrack.nearGoalAnnounced = false;
  _phase3ActiveTrack.wasOffTrack = false;
  _phase3ActiveTrack.offTrackStrikeCount = 0;
  _phase3ActiveTrack.lastTurnAnnouncedIdx = -1;
  _phase3ActiveTrack.lastTurnAnnouncedLat = null;
  _phase3ActiveTrack.lastTurnAnnouncedLon = null;
  _phase3ActiveTrack.sessionMovedMeters = 0;

  const lastPt = densePts[densePts.length - 1] || densePts[0];
  if (lastPt) {
    _phase3ReturnUserPos = {
      lat: _liveGpsFix.hasRealFix ? _liveGpsFix.lat : lastPt.lat,
      lon: _liveGpsFix.hasRealFix ? _liveGpsFix.lon : lastPt.lon,
      acc: _liveGpsFix.acc || 5,
      ts: Date.now()
    };
    const navSt = _computeReturnProgressAlongTrack(_phase3ReturnUserPos.lat, _phase3ReturnUserPos.lon, densePts);
    _phase3ActiveTrack.lastProgressSpokenDistKm = navSt.remainingTrailKm;
    const initDir = bearingToSpokenDirectionRu(navSt.bearingDeg);
    speakRouteGuidanceRu(`Включено ведение обратно к точке старта. Осталось ${formatSpokenRouteDistanceRu(navSt.remainingTrailKm)}. Двигайтесь на ${initDir}.`, true);
  }
  persistActivePhase3Track();
  acquireBackgroundWakeLock(true);
  bindPhase3GeolocationWatcher();
  renderPhase3TrackOnMap();
  _updateActiveRouteOnScreenHud();
  if (typeof window !== 'undefined' && typeof window.__KLEV_PLAY_SONAR_PING__ === 'function') {
    try { window.__KLEV_PLAY_SONAR_PING__(emergencyLost ? 'sos' : 'normal'); } catch (e) {}
  }
  return _phase3ActiveTrack;
}

export function stopAndSavePhase3Route(saveToHistory = true) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PHASE3_CLOSED_AT_KEY, String(Date.now()));
      localStorage.removeItem(PHASE3_ACTIVE_TRACK_KEY);
    }
  } catch (_e) {}
  _gpsFilterReset();
  if (_phase3VoiceCooldownTimer) {
    clearTimeout(_phase3VoiceCooldownTimer);
    clearInterval(_phase3VoiceCooldownTimer);
    _phase3VoiceCooldownTimer = null;
  }
  if (_phase3ActiveTrack && Array.isArray(_phase3ActiveTrack.points) && _phase3ActiveTrack.points.length >= 3) {
    const accs = _phase3ActiveTrack.points.map(p => Number(p.acc) || 10).sort((a, b) => a - b);
    const medAcc = accs[Math.floor(accs.length / 2)] || 6;
    const simplified = simplifyTrackRdp(_phase3ActiveTrack.points, Math.max(3, medAcc / 2));
    if (simplified.length >= 2) {
      _phase3ActiveTrack.points = simplified;
      let rdpKm = 0;
      for (let i = 1; i < simplified.length; i++) {
        rdpKm += calcHaversineKm(simplified[i - 1].lat, simplified[i - 1].lon, simplified[i].lat, simplified[i].lon);
      }
      _phase3ActiveTrack.totalDistKm = Number(rdpKm.toFixed(4));
    }
  }
  if (_phase3WatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
    try { navigator.geolocation.clearWatch(_phase3WatchId); } catch (e) {}
    _phase3WatchId = null;
  }
  acquireBackgroundWakeLock(false);
  const wasAlreadySaved = Boolean(_phase3ActiveTrack?.alreadySaved);
  const shouldSave = (_phase3ActiveTrack?.status === 'navigating_to_spot')
    ? Boolean(saveToHistory && _phase3ActiveTrack.recordTrackAlong)
    : Boolean(saveToHistory && !wasAlreadySaved);
  const rawPointsToSave = (_phase3ActiveTrack?.status === 'navigating_to_spot' && Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) && _phase3ActiveTrack.recordedBreadcrumbPoints.length >= 1)
    ? [..._phase3ActiveTrack.recordedBreadcrumbPoints]
    : [...(_phase3ActiveTrack?.points || [])];

  // Если пользователь нажал «Записать маршрут» и остановил запись даже на коротком участке (1 точка),
  // добавляем текущую реальную GPS-координату финиша, чтобы маршрут гарантированно сохранился в список!
  if (shouldSave && _phase3ActiveTrack && rawPointsToSave.length === 1) {
    const curGps = getTrueUserGpsCoords(store.getState());
    const p0 = rawPointsToSave[0];
    const endLat = Number.isFinite(Number(curGps?.lat)) ? Number(Number(curGps.lat).toFixed(7)) : p0.lat;
    const endLon = Number.isFinite(Number(curGps?.lon)) ? Number(Number(curGps.lon).toFixed(7)) : p0.lon;
    rawPointsToSave.push({
      lat: endLat,
      lon: endLon,
      ts: Date.now(),
      acc: Math.round(Number(curGps?.acc || p0.acc || 5))
    });
  }

  // Сохраняем точные GPS-точки без грубого сглаживания и без притягивания к автомобильным дорогам
  const pointsToSave = rawPointsToSave.filter(p => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)));
  if (shouldSave && _phase3ActiveTrack && pointsToSave.length >= 2) {
    let exactSavedDistKm = 0;
    for (let i = 1; i < pointsToSave.length; i++) {
      exactSavedDistKm += calcHaversineKm(pointsToSave[i - 1].lat, pointsToSave[i - 1].lon, pointsToSave[i].lat, pointsToSave[i].lon);
    }
    const finalDistKm = Math.max(exactSavedDistKm, Number(_phase3ActiveTrack.recordedDistKm || 0), Number(_phase3ActiveTrack.totalDistKm || 0));
    const finished = {
      ..._phase3ActiveTrack,
      points: pointsToSave,
      totalDistKm: Number(finalDistKm.toFixed(4)),
      alreadySaved: true,
      status: 'completed',
      finishedAt: Date.now()
    };
    const list = getSavedPhase3Routes().filter(r => r && r.id !== finished.id);
    list.unshift(finished);
    savePhase3RoutesList(list);
    showToast(`Маршрут «${finished.name || 'Трек'}» сохранён в список (${formatExactRouteDistanceRu(finalDistKm, 1)})`, 'good');
  }
  const didSave = Boolean(shouldSave && _phase3ActiveTrack && pointsToSave.length >= 2);
  _phase3ActiveTrack = null;
  _phase3ReturnUserPos = null;
  _phase3OffTrackMeters = 0;
  try { window.AndroidBridge?.stopNavService?.(); } catch (_e) {}
  persistActivePhase3Track();
  renderPhase3TrackOnMap();
  try { _updateActiveRouteOnScreenHud(); } catch (_e) {}
  return didSave;
}

let _lastProcessedGpsTickTs = 0;
let _lastNativeFixTs = 0;
let _lastGoodGpsToastTs = 0;

export function _gpsFilterIngest(pos, opts = {}) {
  return _gpsFilterIngestImpl(pos, opts);
}

async function acquireStableStartFix(maxWaitMs = 20000, accGood = 20) {
  const t0 = Date.now();
  const samples = [];
  while (Date.now() - t0 < maxWaitMs) {
    const f = getGpsFiltered();
    if (f && Date.now() - f.ts < 3000 && f.acc <= accGood && !samples.some(s => s.ts === f.ts)) {
      samples.push({ ...f });
      if (samples.length >= 5) break;
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  if (!samples.length) return null;
  let sw = 0, sla = 0, slo = 0;
  samples.forEach(s => {
    const w = 1 / (s.acc * s.acc);
    sw += w;
    sla += w * s.lat;
    slo += w * s.lon;
  });
  return {
    lat: sla / sw,
    lon: slo / sw,
    acc: Math.max(3, Math.min(...samples.map(s => s.acc))),
    ts: Date.now(),
    hasRealFix: true
  };
}

function _processIncomingPhase3GpsFix(rawPos) {
  return safeModuleRun('geo:gps', () => _processIncomingPhase3GpsFixInner(rawPos));
}
function _processIncomingPhase3GpsFixInner(rawPos) {
  if (!rawPos || !rawPos.coords) return;
  const mode = (_phase3ActiveTrack && _phase3ActiveTrack.transport) || _host._arcTransportMode || 'walk';
  const recording = Boolean(_phase3ActiveTrack && _phase3ActiveTrack.status === 'recording');
  const f = _gpsFilterIngest(rawPos, { accMax: recording ? 45 : 250, mode });
  if (!f) {
    const rawAcc = Math.round(Number(rawPos.coords.accuracy) || 99);
    const lastFiltered = getGpsFiltered();
    if (lastFiltered && Date.now() - lastFiltered.ts > 15000 && Date.now() - _lastGoodGpsToastTs > 15000) {
      _lastGoodGpsToastTs = Date.now();
      showToast(`Слабый сигнал GPS, точность ±${rawAcc} м`, 'warn');
    }
    return;
  }
  const pos = {
    coords: {
      latitude: f.lat,
      longitude: f.lon,
      accuracy: f.acc,
      speed: f.speed !== null ? f.speed : 0,
      heading: Number(rawPos.coords.heading)
    },
    timestamp: f.ts,
    _held: f.held
  };
  _updateLiveGpsTelemetryFromPosition(pos);
  if (!_phase3ActiveTrack && _host._arcBuiltRoute && _host._arcBuiltRoute.started && Array.isArray(_host._arcBuiltRoute.points) && _host._arcBuiltRoute.points.length >= 2) {
    _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, Boolean(_host._arcBuiltRoute.recordTrackAlong));
  }
  if (!_phase3ActiveTrack || _phase3ActiveTrack.paused || (_host._arcBuiltRoute && _host._arcBuiltRoute.paused)) return;
  const now = Date.now();
  if (now - _lastProcessedGpsTickTs < 450) return;
  _lastProcessedGpsTickTs = now;

  const rawLat = f.lat;
  const rawLon = f.lon;
  const acc = f.acc;
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLon)) return;

  // Сохраняем сырой GPS-след для точной привязки к дорожной сети OSRM (включая повороты и развязки)
  if (!Array.isArray(_phase3ActiveTrack.rawGpsTrace)) {
    _phase3ActiveTrack.rawGpsTrace = [];
  }
  const lastRaw = _phase3ActiveTrack.rawGpsTrace[_phase3ActiveTrack.rawGpsTrace.length - 1];
  if (!lastRaw || calcHaversineKm(lastRaw.lat, lastRaw.lon, rawLat, rawLon) >= 0.003) {
    if (acc <= 95) {
      _phase3ActiveTrack.rawGpsTrace.push({ lat: Number(rawLat.toFixed(6)), lon: Number(rawLon.toFixed(6)), ts: now, acc: Math.round(acc) });
      if (_phase3ActiveTrack.rawGpsTrace.length > 1500) {
        _phase3ActiveTrack.rawGpsTrace = _phase3ActiveTrack.rawGpsTrace.slice(-1500);
      }
    }
  }

  // 1. РЕЖИМ ЗАПИСИ МАРШРУТА: сверхточная запись реального трека (точность 7 знаков ~1.1 см, шаг от 0.8 м, БЕЗ притягивания к автодорогам!)
  if (_phase3ActiveTrack.status === 'recording') {
    if (!_phase3ActiveTrack.explicitlyConfirmed) return;
    if (acc > 45 && (_phase3ActiveTrack.points?.length || 0) >= 1) {
      return;
    }
    const pts = _phase3ActiveTrack.points || [];
    const lastPt = pts[pts.length - 1];
    const lat = Number(rawLat.toFixed(7));
    const lon = Number(rawLon.toFixed(7));
    const stepKm = lastPt ? calcHaversineKm(lastPt.lat, lastPt.lon, lat, lon) : 0;
    const dtSec = lastPt ? Math.max(0.25, (now - (lastPt.ts || now)) / 1000) : 1;
    const speedMps = (stepKm * 1000) / dtSec;
    if (lastPt && speedMps > 65) return;

    if (pos._held) return;
    const minStepKm = Math.max(0.003, acc * 0.0007);
    if (!lastPt || stepKm >= minStepKm) {
      pts.push({ lat, lon, ts: now, acc: Math.round(acc) });
      _phase3ActiveTrack.points = pts.slice(-6000);
      let sumKm = 0;
      for (let i = 1; i < _phase3ActiveTrack.points.length; i++) {
        sumKm += calcHaversineKm(_phase3ActiveTrack.points[i - 1].lat, _phase3ActiveTrack.points[i - 1].lon, _phase3ActiveTrack.points[i].lat, _phase3ActiveTrack.points[i].lon);
      }
      _phase3ActiveTrack.totalDistKm = Math.max(Number(_phase3ActiveTrack.totalDistKm || 0), Number(sumKm.toFixed(4)));
      persistActivePhase3Track();
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.updateNavNotification === 'function') {
        try {
          window.AndroidBridge.updateNavNotification(
            'Запись маршрута • Клёв ПРО 2.0',
            `Пройдено: ${formatExactRouteDistanceRu(_phase3ActiveTrack.totalDistKm, 10)} • Точность ±${Math.round(acc)} м`
          );
        } catch (_e) {}
      }
    }
  } else if (_phase3ActiveTrack.status === 'returning' || _phase3ActiveTrack.status === 'navigating_to_spot') {
    // 2. РЕЖИМ ВЕДЕНИЯ ПО МАРШРУТУ (обратно к старту ИЛИ вперёд к выбранной точке на карте)
    if (acc > 95) return;
    const isForwardToSpot = _phase3ActiveTrack.status === 'navigating_to_spot';
    const pts = _phase3ActiveTrack.points || [];
    const calcPts = isForwardToSpot ? [...pts].reverse() : pts;
    const navState = _computeReturnProgressAlongTrack(rawLat, rawLon, calcPts);
    _phase3OffTrackMeters = navState.offTrackMeters;

    // Привязываем позицию к полотну дороги в коридоре <= 42 м, чтобы маркер шёл строго по дороге
    const snappedLat = navState.offTrackMeters <= 42 ? Number(navState.projLat.toFixed(6)) : Number(rawLat.toFixed(6));
    const snappedLon = navState.offTrackMeters <= 42 ? Number(navState.projLon.toFixed(6)) : Number(rawLon.toFixed(6));
    const prevUserPos = _phase3ReturnUserPos ? { lat: _phase3ReturnUserPos.lat, lon: _phase3ReturnUserPos.lon } : null;
    _phase3ReturnUserPos = { lat: snappedLat, lon: snappedLon, acc: Math.round(acc), ts: now };

    // Непрерывная запись пройденного пути (с привязкой к реальным дорогам/развязкам через OSRM)
    if (isForwardToSpot && _phase3ActiveTrack.recordTrackAlong) {
      const recPts = Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) ? _phase3ActiveTrack.recordedBreadcrumbPoints : [];
      const lastRec = recPts[recPts.length - 1];
      const stepRecKm = lastRec ? calcHaversineKm(lastRec.lat, lastRec.lon, snappedLat, snappedLon) : 1;
      const dtRecSec = lastRec ? Math.max(0.5, (now - (lastRec.ts || now)) / 1000) : 1;
      const recSpeedMps = (stepRecKm * 1000) / dtRecSec;
      const rawRecLat = Number(rawLat.toFixed(7));
      const rawRecLon = Number(rawLon.toFixed(7));
      const rawStepRecKm = lastRec ? calcHaversineKm(lastRec.lat, lastRec.lon, rawRecLat, rawRecLon) : 1;
      if (!lastRec || (rawStepRecKm >= 0.0008 && recSpeedMps <= 65)) {
        recPts.push({ lat: rawRecLat, lon: rawRecLon, ts: now, acc: Math.round(acc) });
        _phase3ActiveTrack.recordedBreadcrumbPoints = recPts.slice(-6000);
        let recSumKm = 0;
        const sm = _phase3ActiveTrack.recordedBreadcrumbPoints;
        for (let i = 1; i < sm.length; i++) {
          recSumKm += calcHaversineKm(sm[i - 1].lat, sm[i - 1].lon, sm[i].lat, sm[i].lon);
        }
        _phase3ActiveTrack.recordedDistKm = Math.max(Number(_phase3ActiveTrack.recordedDistKm || 0), Number(recSumKm.toFixed(4)));
        persistActivePhase3Track();
      }
    }

    const remMeters = Math.max(0, Math.round(navState.remainingTrailKm * 1000));
    const roundedOffMeters = Math.max(10, Math.round(navState.offTrackMeters / 10) * 10);
    const dirRu = bearingToSpokenDirectionRu(navState.bearingDeg);

    if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.updateNavNotification === 'function') {
      try {
        window.AndroidBridge.updateNavNotification(
          `До цели: ${formatExactRouteDistanceRu(navState.remainingTrailKm, 10)} • Курс ${navState.bearingDeg}°`,
          navState.offTrackMeters >= 45
            ? `Отклонение ${roundedOffMeters} м! Поверните на ${dirRu}`
            : `Двигайтесь на ${dirRu} (звук в фоне: ${isVoiceGuidanceBackgroundEnabled() ? 'ВКЛ' : 'ВЫКЛ'})`
        );
      } catch (_e) {}
    }

    const stepMovedM = (prevUserPos && Number.isFinite(prevUserPos.lat) && Number.isFinite(prevUserPos.lon))
      ? calcHaversineKm(prevUserPos.lat, prevUserPos.lon, snappedLat, snappedLon) * 1000
      : 0;
    if (stepMovedM >= 1.5 && stepMovedM <= 250) {
      _phase3ActiveTrack.sessionMovedMeters = Number(_phase3ActiveTrack.sessionMovedMeters || 0) + stepMovedM;
    }
    const canAnnounceArrival = !_phase3ActiveTrack.restoredFromStorageAt || Number(_phase3ActiveTrack.sessionMovedMeters || 0) >= 15;

    // Проверка 0: прибытие на точку старта загруженного трека (<= 40 м), если был построен маршрут подхода от текущего GPS
    if (
      _phase3ActiveTrack.hasApproachToTrackStart &&
      !_phase3ActiveTrack.trackStartReachedAnnounced &&
      _phase3ActiveTrack.trackEntryPt &&
      Number.isFinite(_phase3ActiveTrack.trackEntryPt.lat) &&
      Number.isFinite(_phase3ActiveTrack.trackEntryPt.lon)
    ) {
      const proxState = evaluateTrackStartProximity({
        userLat: rawLat,
        userLon: rawLon,
        startLat: _phase3ActiveTrack.trackEntryPt.lat,
        startLon: _phase3ActiveTrack.trackEntryPt.lon,
        thresholdMeters: 40
      });
      if (proxState.reachedStart) {
        _phase3ActiveTrack.trackStartReachedAnnounced = true;
        const entryMsg = 'Вы прибыли на точку старта трека. Начинаем движение по маршруту трека';
        showToast(entryMsg, 'good');
        speakRouteGuidanceRu(`${entryMsg}.`, true);
        persistActivePhase3Track();
      }
    }

    // Авто-включение 3D-ведения при начале движения (>= 5 км/ч в течение 5 сек)
    if (_host._arcBuiltRoute?.started && !_host._arcBuiltRoute.paused && !_host._arc3dLiveNavUserDisabled && _host._map3dCtrl && !_host._map3dCtrl.isLiveNavActive()) {
      const spdMs = Number(f?.speed ?? rawPos?.coords?.speed ?? 0);
      if (Number.isFinite(spdMs) && spdMs >= 1.4) {
        if (!_host._arcAuto3dMotionSinceTs) _host._arcAuto3dMotionSinceTs = now;
        if ((now - _host._arcAuto3dMotionSinceTs) >= 5000) {
          _host._arcAuto3dMotionSinceTs = 0;
          const activeNavPts = (_phase3ActiveTrack?.multimodalPhase === 'car' && _host._arcBuiltRoute?.multimodal?.roadPoints?.length >= 2)
            ? _host._arcBuiltRoute.multimodal.roadPoints
            : _host._arcBuiltRoute.points;
          _host._map3dCtrl.startLive3dNav(activeNavPts, {
            lat: rawLat, lon: rawLon, speed: spdMs,
            heading: Number.isFinite(_liveGpsFix?.headingDeg) ? _liveGpsFix.headingDeg : (_host._arcCompassHeadingDeg || 0)
          }).catch(() => {});
        }
      } else {
        _host._arcAuto3dMotionSinceTs = 0;
      }
    }

    // Проверка 0: прибытие к точке слипа на комбинированном маршруте Авто -> Слип -> Лодка + автопереход на Фазу 2 (Лодка)
    if (_phase3ActiveTrack.multimodalPhase === 'car' && _phase3ActiveTrack.multimodalSlipway) {
      const sl = _phase3ActiveTrack.multimodalSlipway;
      const slipDistM = calcHaversineKm(rawLat, rawLon, Number(sl.lat), Number(sl.lon)) * 1000;
      if ((Number.isFinite(slipDistM) && slipDistM <= 85) || (remMeters <= 45 && canAnnounceArrival)) {
        if (_host._arcBuiltRoute?.multimodal) _host._arcBuiltRoute.multimodal.slipwayReachedAnnounced = true;
        _phase3ActiveTrack.multimodalPhase = 'boat';
        _phase3ActiveTrack.transport = 'boat';
        if (Array.isArray(_phase3ActiveTrack.multimodalBoatPoints) && _phase3ActiveTrack.multimodalBoatPoints.length >= 2) {
          const denseBoat = _densifyPolylineToMaxStep(_phase3ActiveTrack.multimodalBoatPoints, 0.010);
          _phase3ActiveTrack.points = denseBoat;
          const lastB = denseBoat[denseBoat.length - 1];
          _phase3ActiveTrack.destLat = lastB.lat;
          _phase3ActiveTrack.destLon = lastB.lon;
          _phase3ActiveTrack.destTitle = _phase3ActiveTrack.name || 'Точка ловли';
          let bKm = 0;
          for (let bi = 1; bi < denseBoat.length; bi++) bKm += calcHaversineKm(denseBoat[bi - 1].lat, denseBoat[bi - 1].lon, denseBoat[bi].lat, denseBoat[bi].lon);
          _phase3ActiveTrack.totalDistKm = Number(Math.max(0.05, bKm).toFixed(3));
          _phase3ActiveTrack.lastProgressSpokenDistKm = _phase3ActiveTrack.totalDistKm;
        }
        _phase3ActiveTrack.wasOffTrack = false;
        _phase3ActiveTrack.offTrackStrikeCount = 0;
        _phase3ActiveTrack.nearGoalAnnounced = false;
        _phase3ActiveTrack.arrivedAnnounced = false;
        const slipMsg = `Вы прибыли на слип «${sl.name || 'Слип'}». Спускайте лодку, далее движение по воде.`;
        speakRouteGuidanceRu(slipMsg, true, 4);
        persistActivePhase3Track();
        const secGeoSlip = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (secGeoSlip) _host.render(secGeoSlip);
        return;
      }
    }

    // Проверка 1: прибытие в конечную точку назначения или возврат в точку старта (<= ROUTE_FINISH_ARRIVAL_METERS) с автоматическим завершением ведения
    const _arrivalState = evaluateRouteArrivalState({ remainingMeters: remMeters, thresholdMeters: ROUTE_FINISH_ARRIVAL_METERS, arrivedAnnounced: _phase3ActiveTrack.arrivedAnnounced, canAnnounceArrival });
    if (remMeters <= 25 && !_phase3ActiveTrack.arrivedAnnounced && canAnnounceArrival) {
      _phase3ActiveTrack.arrivedAnnounced = true;
      const isReturn = _phase3ActiveTrack.status === 'returning';
      const shouldSaveOnArrive = isReturn ? !_phase3ActiveTrack.alreadySaved : Boolean(_phase3ActiveTrack.recordTrackAlong);
      speakRouteGuidanceRu(
        isReturn
          ? 'Вы вернулись в точку старта. Ведение по маршруту завершено.'
          : 'Вы прибыли в точку назначения. Ведение по маршруту завершено.',
        true
      );
      _host._arcBuiltRoute = null;
      _host._arcWaypointsDraft = [];
      _host._arcFreehandStrokes = [];
      _host._arcPickSlipwayOnMapMode = false;
      stopAndSavePhase3Route(shouldSaveOnArrive);
      _host.renderArcRouteDraftAndActiveOnMap();
      _updateActiveRouteOnScreenHud();
      const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
      if (secGeo) _host.render(secGeo);
      return;
    } else if (remMeters > 25 && remMeters <= 450 && remMeters >= 260 && !_phase3ActiveTrack.nearGoalAnnounced) {
      _phase3ActiveTrack.nearGoalAnnounced = true;
      const remRounded = Math.round(remMeters / 10) * 10;
      speakRouteGuidanceRu(`Вы почти у цели. До окончания маршрута осталось ${formatSpokenRouteDistanceRu(remMeters / 1000)}.`, true);
      persistActivePhase3Track();
    }

    // Проверка 2: подтверждённое отклонение от маршрута с учётом точности GPS (3 фикса и >= 6 с)
    const offThr = Math.max(45, 2.5 * acc);
    if (navState.offTrackMeters >= offThr) {
      _phase3ActiveTrack.offTrackStrikeCount = (_phase3ActiveTrack.offTrackStrikeCount || 0) + 1;
      if (!_phase3ActiveTrack.offTrackSinceTs) _phase3ActiveTrack.offTrackSinceTs = now;
    } else {
      _phase3ActiveTrack.offTrackStrikeCount = 0;
      _phase3ActiveTrack.offTrackSinceTs = 0;
    }
    const offConfirmed = (_phase3ActiveTrack.offTrackStrikeCount || 0) >= 3
      && (now - (_phase3ActiveTrack.offTrackSinceTs || now)) >= 6000;

    if (offConfirmed) {
      _phase3ActiveTrack.wasOffTrack = true;
      _updateMobileRouteBannerLiveDom(navState, null, isForwardToSpot);
      if (now - _phase3LastOffTrackAlertTs > 25000) {
        _phase3LastOffTrackAlertTs = now;
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try { navigator.vibrate([250, 120, 250]); } catch (e) {}
        }
        speakRouteGuidanceRu(`Вы отклонились от маршрута на ${formatSpokenRouteDistanceRu(navState.offTrackMeters / 1000)}, вернитесь на маршрут! Поверните на ${dirRu} и двигайтесь прямо.`, false, 1);
      }
      // Перестроение маршрута от отфильтрованной позиции с интервалом не чаще 45 с
      if (isForwardToSpot && _phase3ActiveTrack.transport !== 'boat' && _phase3ActiveTrack.multimodalPhase !== 'boat' && Number.isFinite(_phase3ActiveTrack.destLat) && (now - (_phase3ActiveTrack.lastRerouteTs || 0) > 45000)) {
        _phase3ActiveTrack.lastRerouteTs = now;
        buildRoadOrTrailRouteBetween(f.lat, f.lon, _phase3ActiveTrack.destLat, _phase3ActiveTrack.destLon).then((rerouted) => {
          if (_phase3ActiveTrack && _phase3ActiveTrack.status === 'navigating_to_spot' && Array.isArray(rerouted?.points) && rerouted.points.length >= 2) {
            const walkedSoFarKm = Number(_phase3ActiveTrack.recordedDistKm || 0);
            _phase3ActiveTrack.points = rerouted.points;
            if (_phase3ActiveTrack.multimodalPhase === 'car' && _host._arcBuiltRoute?.multimodal) {
              _host._arcBuiltRoute.multimodal.roadPoints = rerouted.points.map(pt => [pt.lat, pt.lon]);
              _host._arcBuiltRoute.multimodal.roadDistKm = Number(Math.max(0.05, rerouted.distKm).toFixed(2));
              _host.renderArcRouteDraftAndActiveOnMap();
              if (_host._map3dCtrl) { try { _host._map3dCtrl.syncData(_host._buildMap3dSnapshotData()); } catch (_e) {} }
            }
            _phase3ActiveTrack.totalDistKm = Number((walkedSoFarKm + rerouted.distKm).toFixed(3));
            _phase3ActiveTrack.wasOffTrack = false;
            _phase3ActiveTrack.offTrackStrikeCount = 0;
            _phase3ActiveTrack.lastProgressSpokenDistKm = rerouted.distKm;
            const newBearing = Math.round(calcBearingDeg(rawLat, rawLon, rerouted.points[Math.min(1, rerouted.points.length - 1)].lat, rerouted.points[Math.min(1, rerouted.points.length - 1)].lon));
            speakRouteGuidanceRu(`Маршрут перестроен по текущей дороге. До точки осталось ${formatSpokenRouteDistanceRu(rerouted.distKm)}. Двигайтесь на ${bearingToSpokenDirectionRu(newBearing)}.`, false, 1);
            persistActivePhase3Track();
            renderPhase3TrackOnMap();
            _updateActiveRouteOnScreenHud();
          }
        }).catch(() => {});
      }
    } else if (_phase3ActiveTrack.wasOffTrack && navState.offTrackMeters <= Math.max(30, 1.5 * acc)) {
      _phase3ActiveTrack.wasOffTrack = false;
      _phase3ActiveTrack.offTrackStrikeCount = 0;
      _updateMobileRouteBannerLiveDom(navState, null, isForwardToSpot);
      speakRouteGuidanceRu(`Вы вернулись на маршрут, двигайтесь на ${dirRu}.`, true);
      persistActivePhase3Track();
    } else if (!(_phase3ActiveTrack.wasOffTrack)) {
      const actualIdx = isForwardToSpot ? (pts.length - 1 - navState.nearestIdx) : navState.nearestIdx;
      const turnInfo = _detectUpcomingTurnInstruction(snappedLat, snappedLon, pts, actualIdx, isForwardToSpot);
      _updateMobileRouteBannerLiveDom(navState, turnInfo, isForwardToSpot);
      const distFromLastTurnAnnounced = (turnInfo && Number.isFinite(_phase3ActiveTrack.lastTurnAnnouncedLat))
        ? calcHaversineKm(turnInfo.turnLat, turnInfo.turnLon, _phase3ActiveTrack.lastTurnAnnouncedLat, _phase3ActiveTrack.lastTurnAnnouncedLon) * 1000
        : 999;

      if (turnInfo && distFromLastTurnAnnounced > 55) {
        _phase3ActiveTrack.lastTurnAnnouncedIdx = turnInfo.turnIdx;
        _phase3ActiveTrack.lastTurnAnnouncedLat = turnInfo.turnLat;
        _phase3ActiveTrack.lastTurnAnnouncedLon = turnInfo.turnLon;
        _phase3ActiveTrack.lastTurnText = `Через ${turnInfo.distMeters} м поверните ${turnInfo.dirWord}`;
        speakRouteGuidanceRu(`Поверните ${turnInfo.dirWord} через ${formatSpokenRouteDistanceRu(turnInfo.distMeters / 1000)}.`, false);
        persistActivePhase3Track();
      } else {
        // Периодическое голосовое сопровождение каждые 250 метров прямого участка, чтобы водитель всегда знал оставшийся метраж
        const prevSpokenRemKm = Number(_phase3ActiveTrack.lastProgressSpokenDistKm || navState.totalTrailKm || 0);
        if (prevSpokenRemKm - navState.remainingTrailKm >= 0.25 && remMeters > 80) {
          _phase3ActiveTrack.lastProgressSpokenDistKm = navState.remainingTrailKm;
          speakRouteGuidanceRu(`Двигайтесь по маршруту на ${dirRu}. До точки осталось ${formatSpokenRouteDistanceRu(navState.remainingTrailKm)}.`, false);
          persistActivePhase3Track();
        }
      }
    }
  }
  renderPhase3TrackOnMap();
  _updateActiveRouteOnScreenHud();
}

if (typeof window !== 'undefined') {
  window.__KLEV_ON_NATIVE_GPS_FIX__ = (lat, lon, acc, speed, bearing, ts, isGps) => {
    _lastNativeFixTs = Date.now();
    const accNum = Number(acc) > 0 ? Number(acc) : 50;
    const spdNum = Number(speed);
    const brgNum = Number(bearing);
    if (spdNum > 1.5 && accNum < 30 && Number.isFinite(brgNum) && brgNum >= 0) {
      _host._applyNewCompassHeading(brgNum, 'gps');
    }
    _processIncomingPhase3GpsFix({
      coords: {
        latitude: Number(lat),
        longitude: Number(lon),
        accuracy: accNum,
        speed: spdNum,
        heading: brgNum
      },
      timestamp: Number(ts) || Date.now(),
      _isGps: Number(isGps) !== 0
    });
  };
}

function bindPhase3GeolocationWatcher() {
  if (_phase3WatchId !== null || typeof navigator === 'undefined' || !navigator.geolocation) return;
  try {
    _phase3WatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (Date.now() - _lastNativeFixTs < 4000) return;
        _processIncomingPhase3GpsFix(pos);
      },
      (err) => {
        if (typeof handleGpsWatchError === 'function') {
          handleGpsWatchError(err);
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );
  } catch (e) {}
}

// Экранная панель активного маршрута над картой (позволяет на экране переключать звук на экране и звук в фоне!)
export function _updateActiveRouteOnScreenHud() {
  if (typeof document === 'undefined') return;
  const mount = document.getElementById('geoActiveRouteLiveHudMount');
  if (!mount) return;
  if (!_phase3ActiveTrack) {
    mount.innerHTML = '';
    mount.style.display = 'none';
    return;
  }
  mount.style.display = 'block';
  const trk = _phase3ActiveTrack;
  const isNav = trk.status === 'returning' || trk.status === 'navigating_to_spot';
  const isForward = trk.status === 'navigating_to_spot';
  const pts = trk.points || [];
  const userPos = _phase3ReturnUserPos || (_liveGpsFix.hasRealFix ? _liveGpsFix : (pts[pts.length - 1] || { lat: Number(store.getState()?.lat || 55.7558), lon: Number(store.getState()?.lon || 37.6173) }));
  const calcPts = isForward ? [...pts].reverse() : pts;
  const navState = isNav ? _computeReturnProgressAlongTrack(userPos.lat, userPos.lon, calcPts) : null;
  const walkedKm = isForward ? (trk.recordedDistKm || 0) : (trk.totalDistKm || 0);
  const remKm = navState ? navState.remainingTrailKm : 0;
  const dirWord = navState ? bearingToSpokenDirectionRu(navState.bearingDeg) : 'прямо';

  mount.innerHTML = `
    <div style="margin-bottom:8px;padding:10px 12px;border-radius:10px;background:var(--card);border:1.5px solid ${navState && navState.offTrackMeters >= 45 ? 'var(--bad)' : 'var(--good)'};display:flex;flex-direction:column;gap:8px;box-shadow:0 4px 14px rgba(0,0,0,0.22);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="font-weight:900;font-size:13px;color:var(--text);">
          ${escapeHtml(trk.title || 'Активный маршрут')}
        </div>
        <span class="pill ${navState && navState.offTrackMeters >= 45 ? 'pill-bad' : 'pill-good'}" style="font-size:12px;font-weight:800;">
          ${isNav ? `Осталось: ${formatExactRouteDistanceRu(remKm, 10)}` : `Записано: ${formatExactRouteDistanceRu(walkedKm, 10)}`}
        </span>
      </div>
      ${isNav ? `
        <div style="font-size:12px;font-weight:800;color:${navState && navState.offTrackMeters >= 45 ? 'var(--bad)' : 'var(--accent)'};line-height:1.35;">
          ${navState && navState.offTrackMeters >= 45
            ? `Отклонение ${Math.round(navState.offTrackMeters / 10) * 10} м! Поверните на ${dirWord}`
            : (trk.lastTurnText ? `${escapeHtml(trk.lastTurnText)} • Курс на ${dirWord} (${navState?.bearingDeg || 0}°)` : `Двигайтесь по маршруту на ${dirWord} (${navState?.bearingDeg || 0}°) • Пройдено: ${formatExactRouteDistanceRu(walkedKm, 10)}`)}
        </div>
      ` : `
        <div style="font-size:12px;color:var(--muted);">
          Фоновая запись GPS и привязка к дорогам активны • Точек: <b>${pts.length}</b> • Точность: <b>±${_liveGpsFix.hasRealFix ? _liveGpsFix.acc : 10} м</b>
        </div>
      `}
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        <button type="button" class="btn btn-sm ${isVoiceGuidanceScreenEnabled() ? 'btn-good' : ''}" id="hudToggleScreenVoiceBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;">
          Звук на экране: ${isVoiceGuidanceScreenEnabled() ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
        <button type="button" class="btn btn-sm ${isVoiceGuidanceBackgroundEnabled() ? 'btn-accent' : ''}" id="hudToggleBgVoiceBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;">
          Звук в фоне: ${isVoiceGuidanceBackgroundEnabled() ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
        <button type="button" class="btn btn-sm" id="hudTestVoiceBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;">
          Проверить голос
        </button>
        <button type="button" class="btn btn-sm" id="hudStopRouteBtn" style="min-height:44px;font-size:12px;font-weight:800;justify-content:center;color:var(--bad);border-color:rgba(239,68,68,0.45);">
          Завершить маршрут
        </button>
      </div>
    </div>
  `;

  mount.querySelector('#hudToggleScreenVoiceBtn')?.addEventListener('click', () => {
    setVoiceGuidanceScreenEnabled(!isVoiceGuidanceScreenEnabled());
    showToast(isVoiceGuidanceScreenEnabled() ? 'Голосовое сопровождение на экране ВКЛЮЧЕНО' : 'Голосовое сопровождение на экране ВЫКЛЮЧЕНО', 'info');
  });
  mount.querySelector('#hudToggleBgVoiceBtn')?.addEventListener('click', () => {
    setVoiceGuidanceBackgroundEnabled(!isVoiceGuidanceBackgroundEnabled());
    showToast(isVoiceGuidanceBackgroundEnabled() ? 'Голосовое сопровождение в фоне ВКЛЮЧЕНО' : 'Голосовое сопровождение в фоне ВЫКЛЮЧЕНО', 'info');
  });
  mount.querySelector('#hudTestVoiceBtn')?.addEventListener('click', () => {
    const testMsg = isNav
      ? `Проверка голоса. До точки назначения осталось ${formatSpokenRouteDistanceRu(remKm)}, двигайтесь на ${dirWord}. Звук в фоне ${isVoiceGuidanceBackgroundEnabled() ? 'включён' : 'выключен'}.`
      : `Проверка голоса. Идёт запись маршрута, пройдено ${formatSpokenRouteDistanceRu(walkedKm)}. Звук в фоне ${isVoiceGuidanceBackgroundEnabled() ? 'включён' : 'выключен'}.`;
    speakRouteGuidanceRu(testMsg, true);
  });
  mount.querySelector('#hudStopRouteBtn')?.addEventListener('click', () => {
    stopAndSavePhase3Route(true);
    _updateActiveRouteOnScreenHud();
    showToast('Маршрут завершён и сохранён', 'good');
  });
}

export function renderPhase3TrackOnMap(force2d = false) {
  if (!_host.mapInstance || typeof window === 'undefined' || !window.L) return;
  if (!force2d && _host._map3dCtrl && _host._map3dCtrl.isActive()) {
    const nowR = Date.now();
    if (nowR - _lastPhase32dRenderIn3dTs < 2500) return;
    _lastPhase32dRenderIn3dTs = nowR;
  }
  const L = window.L;
  if (!_phase3RouteLayerGroup) {
    _phase3RouteLayerGroup = L.layerGroup().addTo(_host.mapInstance);
  }
  _phase3RouteLayerGroup.clearLayers();
  if (!_phase3ActiveTrack || !Array.isArray(_phase3ActiveTrack.points) || _phase3ActiveTrack.points.length === 0) return;
  const pts = _phase3ActiveTrack.points;
  const isReturning = _phase3ActiveTrack.status === 'returning' || _phase3ActiveTrack.status === 'navigating_to_spot';
  const isForwardToSpot = _phase3ActiveTrack.status === 'navigating_to_spot';
  const isEmergency = _phase3ActiveTrack.returnMode === 'lost_emergency';

  if (!isReturning) {
    // Отрисовка записываемого маршрута (бирюзовая непрерывная линия по дорогам)
    const latlngs = pts.map(p => [p.lat, p.lon]);
    if (latlngs.length >= 2) {
      L.polyline(latlngs, {
        color: '#38bdf8',
        weight: 5,
        opacity: 0.95
      }).addTo(_phase3RouteLayerGroup);
    }
  } else {
    const userPos = _phase3ReturnUserPos || (_liveGpsFix.hasRealFix ? _liveGpsFix : pts[pts.length - 1]);
    const calcPts = isForwardToSpot ? [...pts].reverse() : pts;
    const navState = _computeReturnProgressAlongTrack(userPos.lat, userPos.lon, calcPts);
    const activeAheadPts = [
      { lat: navState.projLat, lon: navState.projLon },
      ...calcPts.slice(0, navState.nearestIdx + 1).reverse()
    ];
    // Фактически пройденная траектория от самой стартовой точки (originStartLat/Lon) до текущей позиции
    const passedPts = (isForwardToSpot && Array.isArray(_phase3ActiveTrack.recordedBreadcrumbPoints) && _phase3ActiveTrack.recordedBreadcrumbPoints.length >= 2)
      ? _phase3ActiveTrack.recordedBreadcrumbPoints
      : calcPts.slice(navState.nearestIdx + 1).reverse();

    if (passedPts.length >= 2) {
      L.polyline(passedPts.map(p => [p.lat, p.lon]), {
        color: '#0ea5e9',
        weight: 5,
        opacity: 0.92
      }).addTo(_phase3RouteLayerGroup);
    }
    if (activeAheadPts.length >= 2) {
      L.polyline(activeAheadPts.map(p => [p.lat, p.lon]), {
        color: isEmergency ? '#ef4444' : '#10b981',
        weight: 5.5,
        opacity: 0.96
      }).addTo(_phase3RouteLayerGroup);
    }
    if (navState.offTrackMeters > 45) {
      L.polyline([[userPos.lat, userPos.lon], [navState.projLat, navState.projLon]], {
        color: '#ef4444',
        weight: 3,
        dashArray: '6, 6',
        opacity: 0.95
      }).addTo(_phase3RouteLayerGroup);
    }
    L.circleMarker([userPos.lat, userPos.lon], {
      radius: 7,
      color: '#ffffff',
      fillColor: navState.offTrackMeters >= 45 ? '#ef4444' : '#38bdf8',
      fillOpacity: 0.98,
      weight: 2.5
    }).bindPopup(`<b>Ваше положение:</b> осталось ${formatExactRouteDistanceRu(navState.remainingTrailKm, 10)} • Курс ${navState.bearingDeg}°`).addTo(_phase3RouteLayerGroup);
  }

  _renderTrackDirectionArrowsOnLayer(pts, _phase3RouteLayerGroup, isEmergency ? '#ef4444' : '#38bdf8');

  const trkTitle = _phase3ActiveTrack.title || _phase3ActiveTrack.name || 'Маршрут';
  const originLat = Number.isFinite(_phase3ActiveTrack.originStartLat) ? _phase3ActiveTrack.originStartLat : pts[0]?.lat;
  const originLon = Number.isFinite(_phase3ActiveTrack.originStartLon) ? _phase3ActiveTrack.originStartLon : pts[0]?.lon;
  if (Number.isFinite(originLat) && Number.isFinite(originLon)) {
    if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
      const isGpsApproachStart = Boolean(_phase3ActiveTrack.hasApproachToTrackStart && _phase3ActiveTrack.trackEntryPt);
      L.marker([originLat, originLon], {
        icon: L.divIcon({
          className: 'klev-p3-start-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="Старт (А)" style="transform:rotate(${(-_host._mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:var(--good);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">${isGpsApproachStart ? 'GPS' : 'А'}</div>`
        })
      }).bindPopup(
        `<b>${isGpsApproachStart ? 'Старт подхода (Мой GPS)' : 'Старт (А)'}:</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${originLat.toFixed(5)}°N, ${originLon.toFixed(5)}°E</code>`
      ).addTo(_phase3RouteLayerGroup);
    } else {
      L.circleMarker([originLat, originLon], {
        radius: 8,
        color: '#ffffff',
        fillColor: '#10b981',
        fillOpacity: 0.95,
        weight: 2.5
      }).bindPopup(`<b>Старт (А):</b> ${escapeHtml(trkTitle)} (${originLat.toFixed(5)}°N, ${originLon.toFixed(5)}°E)`).addTo(_phase3RouteLayerGroup);
    }
  }

  // Промежуточный пин «Старт трека (А)» при достроенном подходе от текущего GPS
  if (
    _phase3ActiveTrack.hasApproachToTrackStart &&
    _phase3ActiveTrack.trackEntryPt &&
    Number.isFinite(_phase3ActiveTrack.trackEntryPt.lat) &&
    Number.isFinite(_phase3ActiveTrack.trackEntryPt.lon)
  ) {
    const eLat = Number(_phase3ActiveTrack.trackEntryPt.lat);
    const eLon = Number(_phase3ActiveTrack.trackEntryPt.lon);
    if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
      L.marker([eLat, eLon], {
        icon: L.divIcon({
          className: 'klev-p3-track-entry-pin',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `<div class="klev-map-pin-rot-inner" title="Старт трека (А)" style="transform:rotate(${(-_host._mapRotCur).toFixed(2)}deg);width:28px;height:28px;border-radius:999px;background:var(--warn);border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.65);">А</div>`
        })
      }).bindPopup(
        `<b>Старт трека (А):</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${eLat.toFixed(5)}°N, ${eLon.toFixed(5)}°E</code>`
      ).addTo(_phase3RouteLayerGroup);
    }
  }

  const lastPt = pts[pts.length - 1];
  const finLat = Number.isFinite(_phase3ActiveTrack.destLat) ? _phase3ActiveTrack.destLat : lastPt?.lat;
  const finLon = Number.isFinite(_phase3ActiveTrack.destLon) ? _phase3ActiveTrack.destLon : lastPt?.lon;
  if (pts.length >= 2 && Number.isFinite(finLat) && Number.isFinite(finLon)) {
    if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
      L.marker([finLat, finLon], {
        icon: L.divIcon({
          className: 'klev-p3-finish-pin',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div class="klev-map-pin-rot-inner" title="Финиш (Б)" style="transform:rotate(${(-_host._mapRotCur).toFixed(2)}deg);width:26px;height:26px;border-radius:999px;background:#0ea5e9;border:2.5px solid #ffffff;color:#ffffff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.6);">Б</div>`
        })
      }).bindPopup(
        `<b>Финиш (Б):</b> ${escapeHtml(trkTitle)}<br>` +
        `Координаты: <code>${finLat.toFixed(5)}°N, ${finLon.toFixed(5)}°E</code><br>` +
        `Дистанция: <b>${formatExactRouteDistanceRu(_phase3ActiveTrack.totalDistKm || 0, 10)}</b>`
      ).addTo(_phase3RouteLayerGroup);
    }
  }
}

export function openPhase3RoutesModal(container = null) {
  if (!container && typeof document !== 'undefined') {
    container = document.getElementById('secGeo');
  }
  const s = store.getState();
  if (!canAccessPhase3Routes(s)) {
    const fid = s.userProfile?.fisherId || 'FP_89RZ0001';
    const betaHtml = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);line-height:1.48;">
        <div style="padding:12px;background:rgba(245,158,11,0.12);border:1.5px solid var(--warn);border-radius:var(--r-sm);">
          <div style="font-weight:900;color:var(--warn);font-size:14px;margin-bottom:6px;">
            Доступ к Фазе 3 («Маршруты и Я потерялся») по списку Бета-тестеров
          </div>
          <div style="font-size:12px;color:var(--text);">
            Функции фоновой записи маршрута, обратного ведения по точкам и экстренного режима <b>«Я потерялся»</b> сейчас проходят закрытое бета-тестирование перед общим выпуском.
          </div>
          <div style="margin-top:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:6px;font-size:12px;">
            Ваш рыболовный ID для подключения к бета-тесту: <b style="color:var(--accent);font-family:monospace;">${escapeHtml(fid)}</b>
          </div>
        </div>
      </div>
    `;
    const betaFooterHtml = `
      <button type="button" class="btn btn-accent" id="phase3CheckBetaStatusBtn" style="min-height:44px;font-weight:800;">Проверить доступ</button>
    `;
    openModal('Фаза 3: Маршруты и «Я потерялся» (Бета-тест)', betaHtml, (bEl, footerEl) => {
      (footerEl?.querySelector('#phase3CheckBetaStatusBtn') || bEl.querySelector('#phase3CheckBetaStatusBtn'))?.addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Проверка...';
        }
        try {
          const granted = await verifyBetaTesterStatusFromCloud(fid);
          if (granted || canAccessPhase3Routes(store.getState())) {
            try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
            store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { isBetaTester: true } });
            closeModal();
            showToast('Статус Бета-тестера подтверждён! Фаза 3 разблокирована.', 'good');
            openPhase3RoutesModal(container);
            return;
          }
        } catch (e) {}
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Проверить доступ';
        }
        showToast('Ваш ID пока не включён в список Бета-тестеров. Передайте ваш ID администратору.', 'warn');
      });
    }, true, { footerHtml: betaFooterHtml });
    return;
  }

  // Запускаем живой опрос спутников при открытии окна Фазы 3
  bindPhase3GeolocationWatcher();
  let _weakSignalConfirmPending = false;

  const renderModalContent = (bodyEl) => {
    if (!bodyEl) return;
    const perms = getDeviceBackgroundPermissionsStatus();
    const savedRoutes = getSavedPhase3Routes();
    const trk = _phase3ActiveTrack;
    const isRet = trk && trk.status === 'returning';
    const livePos = _phase3ReturnUserPos || (_liveGpsFix.hasRealFix ? _liveGpsFix : (trk?.points?.[trk.points.length - 1] || { lat: Number(s.lat || 55.7558), lon: Number(s.lon || 37.6173) }));
    const navState = trk ? _computeReturnProgressAlongTrack(livePos.lat, livePos.lon, trk.points || []) : null;
    const distToStartKm = navState ? navState.remainingTrailKm : 0;
    const bearingToStart = navState ? navState.bearingDeg : 0;
    const compassToStart = trk ? bearingToCompassRu(bearingToStart) : '—';

    const satsUsed = _liveGpsFix.satellitesUsed || 0;
    const satsVis = _liveGpsFix.satellitesVisible || 0;
    const gpsAcc = _liveGpsFix.hasRealFix ? _liveGpsFix.acc : null;
    const isStrongLock = Boolean(_liveGpsFix.hasRealFix && satsUsed >= 8 && gpsAcc !== null && gpsAcc <= 18);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        <!-- Контроль спутников GPS/ГЛОНАСС перед стартом и во время движения -->
        <div style="padding:12px;background:var(--card);border:1.5px solid ${isStrongLock ? 'var(--good)' : 'var(--warn)'};border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:900;font-size:12.5px;color:${isStrongLock ? 'var(--good)' : 'var(--warn)'};">
              Спутники GPS / ГЛОНАСС: ${ _liveGpsFix.hasRealFix ? `${satsUsed} (видно ${satsVis})` : 'Поиск спутников...' }
            </span>
            <span class="pill ${isStrongLock ? 'pill-good' : 'pill-warn'}" style="font-size:12px;font-weight:800;">
              ${ gpsAcc !== null ? `Точность ±${gpsAcc} м` : 'Ожидание сигнала' }
            </span>
          </div>
          <button type="button" class="btn btn-sm" id="p3RefreshGpsLockBtn" style="width:100%;min-height:36px;padding:6px 12px;font-size:12px;font-weight:800;">
            Обновить захват GPS
          </button>
        </div>

        ${_weakSignalConfirmPending ? `
          <div style="padding:12px;background:rgba(239,68,68,0.14);border:1.5px solid var(--bad);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
            <div style="font-weight:900;color:var(--bad);font-size:13px;">
              Внимание: слабая связь со спутниками (${satsUsed} спутн., точность ${gpsAcc !== null ? '±' + gpsAcc + ' м' : 'низкая'})!
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
              <button type="button" class="btn btn-sm btn-good" id="p3WaitGoodSatellitesBtn" style="min-height:44px;font-weight:800;">Ждать 8–12 спутников</button>
              <button type="button" class="btn btn-sm" id="p3ForceStartWeakGpsBtn" style="min-height:44px;font-weight:800;color:var(--warn);border-color:var(--warn);">Начать принудительно</button>
            </div>
          </div>
        ` : ''}

        <!-- Основная панель управления маршрутом и возвратом -->
        <div style="padding:12px;background:${trk?.returnMode === 'lost_emergency' ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.10)'};border:1.5px solid ${trk?.returnMode === 'lost_emergency' ? 'var(--bad)' : 'var(--warn)'};border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:900;font-size:14px;color:${trk?.returnMode === 'lost_emergency' ? 'var(--bad)' : 'var(--warn)'};">
              ${trk?.returnMode === 'lost_emergency' ? 'АКТИВЕН РЕЖИМ «Я ПОТЕРЯЛСЯ — ВОЗВРАТ К СТАРТУ»' : 'Запись маршрута в фоне и возврат по следу'}
            </span>
            <span class="pill ${trk ? 'pill-good' : 'pill-neutral'}" style="font-size:12px;">
              ${trk ? (isRet ? 'Ведение назад по тропе' : 'Идёт запись (шаг 1.5 м)') : 'Ожидание'}
            </span>
          </div>
          ${isRet && navState && navState.offTrackMeters > 20 ? `
            <div style="padding:8px 12px;border-radius:8px;background:rgba(239,68,68,0.22);border:1.5px solid var(--bad);color:var(--pill-bad-text);font-size:12px;font-weight:900;">
              ОТКЛОНЕНИЕ ОТ МАРШРУТА: ${navState.offTrackMeters} м! Вернитесь к линии тропы (азимут: ${navState.bearingDeg}°).
            </div>
          ` : ''}
          ${trk ? `
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:8px;background:var(--card);border:1px solid var(--border);border-radius:8px;text-align:center;">
              <div>
                <div style="font-size:12px;color:var(--muted);">${isRet ? 'ДЛИНА ТРОПЫ' : 'ПРОЙДЕНО'}</div>
                <div style="font-weight:900;font-size:13px;color:var(--accent);">${formatExactRouteDistanceRu(trk.recordedDistKm || trk.totalDistKm || 0, 10)}</div>
              </div>
              <div>
                <div style="font-size:12px;color:var(--muted);">ОСТАЛОСЬ ПО ТРОПЕ</div>
                <div style="font-weight:900;font-size:13px;color:var(--good);">${formatExactRouteDistanceRu(distToStartKm, 10)}</div>
              </div>
              <div>
                <div style="font-size:12px;color:var(--muted);">КУРС ПО ТРОПЕ НАЗАД</div>
                <div style="font-weight:900;font-size:13px;color:var(--warn);">${bearingToStart}° (${compassToStart.split(' ')[0]})</div>
              </div>
            </div>
            <div style="font-size:12px;color:var(--text);">
              Точка старта: <b>${escapeHtml(trk.startLabel)}</b> • Точек следа: <b>${trk.points.length}</b> ${isRet ? `• Отклонение от тропы: <b>${navState?.offTrackMeters || 0} м</b>` : ''}
            </div>
          ` : ''}
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
            ${!trk ? `
              <button type="button" class="btn btn-good" id="p3StartTrackBtn" style="min-height:44px;font-weight:900;">Начать запись пути</button>
              <button type="button" class="btn" id="p3LostEmergencyBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">Я ПОТЕРЯЛСЯ (Назад)</button>
            ` : `
              <button type="button" class="btn ${isRet ? 'btn-good' : 'btn-accent'}" id="p3ReturnByTrackBtn" style="min-height:44px;font-weight:900;">
                ${isRet ? 'Ведение назад активно' : 'Вести назад по тропе'}
              </button>
              <button type="button" class="btn" id="p3LostEmergencyBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">
                Я ПОТЕРЯЛСЯ (Курс)
              </button>
              <button type="button" class="btn btn-sm" id="p3StopSaveTrackBtn" style="grid-column:1 / -1;min-height:44px;font-weight:800;">
                ${isRet && trk.alreadySaved
                  ? 'Завершить ведение по маршруту'
                  : `Завершить и сохранить маршрут (${formatExactRouteDistanceRu(trk.recordedDistKm || trk.totalDistKm || 0, 10)})`}
              </button>
            `}
          </div>
        </div>

        <!-- Голосовое сопровождение по маршруту (на экране + отдельное переключение в фоне через .klev-switch) -->
        <div style="padding:11px 13px;background:var(--card);border:1px solid var(--border);border-radius:14px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:800;color:var(--text);">Голосовое сопровождение на экране</div>
              <div style="font-size:12px;color:var(--muted);">Повороты, сход с маршрута, прибытие</div>
            </div>
            <label class="klev-switch" aria-label="Голосовое сопровождение на экране">
              <input type="checkbox" id="p3ToggleVoiceGuidanceChk" ${isVoiceGuidanceScreenEnabled() ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </label>
          </div>
          <div>
            <button type="button" class="pill-btn" id="p3TestVoiceModalBtn" style="min-height:44px;padding:4px 12px;font-size:12px;font-weight:800;">Проверить звук</button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:8px;border-top:1px dashed var(--border);">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:800;color:var(--accent);">Звуковое сопровождение в фоне</div>
              <div style="font-size:12px;color:var(--muted);">Когда приложение свёрнуто или экран погашен</div>
            </div>
            <label class="klev-switch" aria-label="Звуковое сопровождение в фоне">
              <input type="checkbox" id="p3ToggleBgVoiceGuidanceChk" ${isVoiceGuidanceBackgroundEnabled() ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </label>
          </div>
        </div>

        <!-- Загрузка стороннего трека и сохранённые маршруты -->
        <div style="padding:11px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:12px;color:var(--muted);text-transform:uppercase;">
              Мои маршруты и загруженные треки (${savedRoutes.length}):
            </div>
          </div>
          <div>
            <button type="button" class="btn btn-accent" id="p3TriggerImportTrackBtn" style="width:100%;min-height:42px;font-weight:900;font-size:12.5px;justify-content:center;">
              Загрузить трек (.GPX / .KML / .KMZ)
            </button>
            <input type="file" id="p3ImportTrackFileInput" accept=".gpx,.bin,.gpx.bin,.kml,.kmz,.geojson,.json,.xml,.trk,.plt,application/gpx+xml,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz,application/octet-stream,*/*" style="display:none;">
          </div>
          ${savedRoutes.length === 0 ? `
            <div style="font-size:12px;color:var(--muted);">У вас пока нет сохранённых или загруженных маршрутов.</div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:7px;max-height:220px;overflow-y:auto;">
              ${savedRoutes.map(rt => {
                const ptsList = Array.isArray(rt.points) ? rt.points : [];
                const pStart = ptsList[0];
                const pEnd = ptsList[ptsList.length - 1];
                const sLat = Array.isArray(pStart) ? Number(pStart[0]) : Number(pStart?.lat ?? rt.startLat);
                const sLon = Array.isArray(pStart) ? Number(pStart[1]) : Number(pStart?.lon ?? rt.startLon);
                const eLat = Array.isArray(pEnd) ? Number(pEnd[0]) : Number(pEnd?.lat ?? rt.destLat);
                const eLon = Array.isArray(pEnd) ? Number(pEnd[1]) : Number(pEnd?.lon ?? rt.destLon);
                const coordsInfo = (Number.isFinite(sLat) && Number.isFinite(eLat))
                  ? `А: ${sLat.toFixed(4)}°N, ${sLon.toFixed(4)}°E -> Б: ${eLat.toFixed(4)}°N, ${eLon.toFixed(4)}°E`
                  : '';
                return `
                <div style="display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:800;font-size:12.5px;color:var(--text);">${escapeHtml(rt.title || rt.name || 'Маршрут')}</div>
                      <div style="font-size:12px;color:var(--muted);">${formatExactRouteDistanceRu(rt.totalDistKm || 0, 10)} • Точек: ${ptsList.length}</div>
                      ${coordsInfo ? `<div style="font-size:12px;color:var(--accent);font-family:monospace;margin-top:2px;">${escapeHtml(coordsInfo)}</div>` : ''}
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
                    <button type="button" class="btn btn-sm btn-good" data-start-saved-route="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;width:100%;justify-content:center;">Старт по треку</button>
                    <button type="button" class="btn btn-sm btn-accent" data-load-saved-route="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;width:100%;justify-content:center;">Вести назад</button>
                    <button type="button" class="btn btn-sm" data-export-saved-route-gpx="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;width:100%;justify-content:center;">Экспорт GPX</button>
                    <button type="button" class="btn btn-sm" data-del-saved-route="${escapeHtml(rt.id)}" style="min-height:36px;padding:4px 8px;font-size:12px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.4);width:100%;justify-content:center;">Удалить</button>
                  </div>
                </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    `;

    bodyEl.querySelector('#p3ToggleRoadSnapChk')?.addEventListener('change', (ev) => {
      _phase3SnapToRoadsEnabled = Boolean(ev.target.checked);
    });
    bodyEl.querySelector('#p3RefreshGpsLockBtn')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (btn) { btn.disabled = true; btn.textContent = 'Опрос спутников...'; }
      const fix = await acquireFreshHighAccuracyGpsFix(5000);
      if (fix && fix.hasRealFix) {
        showToast(`Захват спутников: ${fix.satellitesUsed} в работе, точность ±${fix.acc} м`, fix.satellitesUsed >= 8 ? 'good' : 'warn');
      } else {
        showToast('Не удалось получить точный отклик GPS. Выйдите на открытое место.', 'warn');
      }
      renderModalContent(bodyEl);
    });
    bodyEl.querySelector('#p3WaitGoodSatellitesBtn')?.addEventListener('click', async () => {
      _weakSignalConfirmPending = false;
      await acquireFreshHighAccuracyGpsFix(5000);
      renderModalContent(bodyEl);
    });
    bodyEl.querySelector('#p3ForceStartWeakGpsBtn')?.addEventListener('click', () => {
      _weakSignalConfirmPending = false;
      startPhase3RouteRecording('', false, _liveGpsFix.hasRealFix ? _liveGpsFix : null);
      showToast('Запись маршрута запущена принудительно от текущих координат.', 'warn');
      renderModalContent(bodyEl);
      if (container) _host.render(container);
    });
    bodyEl.querySelector('#p3ToggleVoiceGuidanceChk')?.addEventListener('change', (ev) => {
      setVoiceGuidanceScreenEnabled(Boolean(ev.target.checked));
      showToast(isVoiceGuidanceScreenEnabled() ? 'Голосовое сопровождение на экране включено' : 'Голосовое сопровождение на экране выключено', 'info');
    });
    bodyEl.querySelector('#p3ToggleBgVoiceGuidanceChk')?.addEventListener('change', (ev) => {
      setVoiceGuidanceBackgroundEnabled(Boolean(ev.target.checked));
      showToast(isVoiceGuidanceBackgroundEnabled() ? 'Звуковое сопровождение в фоне включено' : 'Звуковое сопровождение в фоне выключено', 'info');
    });
    bodyEl.querySelector('#p3TestVoiceModalBtn')?.addEventListener('click', () => {
      speakRouteGuidanceRu(`Проверка голосового сопровождения. Звук в фоне ${isVoiceGuidanceBackgroundEnabled() ? 'включён' : 'выключен'}.`, true);
    });
    bodyEl.querySelector('#p3StartTrackBtn')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget;
      ensureRoutePermissionsBeforeAction('Начать запись пути', async () => {
        if (btn) { btn.disabled = true; btn.textContent = 'Захват GPS...'; }
        const freshFix = (await acquireStableStartFix(6500, 20)) || (await acquireFreshHighAccuracyGpsFix(2000).catch(() => null));
        if (!freshFix) { showToast('Нет надёжного сигнала GPS. Выйдите на открытое место.', 'warn'); if (btn) { btn.disabled = false; btn.textContent = 'Начать запись пути'; } return; }
        _weakSignalConfirmPending = false;
        const startFix = freshFix;
        startPhase3RouteRecording('', false, startFix);
        speakRouteGuidanceRu('Запись маршрута начата от вашего текущего местоположения.', true);
        renderModalContent(bodyEl);
        if (container) _host.render(container);
      });
    });
    bodyEl.querySelector('#p3ReturnByTrackBtn')?.addEventListener('click', async () => {
      const freshFixRet = await acquireFreshHighAccuracyGpsFix(3500);
      if (_phase3ActiveTrack && (_phase3ActiveTrack.points?.length || 0) >= 2) {
        await startReverseGuidanceWithApproach(_phase3ActiveTrack, { emergencyLost: false, freshFix: freshFixRet, container });
      } else {
        switchPhase3ToReturnMode(false);
      }
      closeModal();
    });
    bodyEl.querySelector('#p3LostEmergencyBtn')?.addEventListener('click', async () => {
      const freshFix = await acquireFreshHighAccuracyGpsFix(3500);
      if (_phase3ActiveTrack && (_phase3ActiveTrack.points?.length || 0) >= 2) {
        await startReverseGuidanceWithApproach(_phase3ActiveTrack, { emergencyLost: true, freshFix, container });
        closeModal();
        showToast('Режим «Я потерялся»: запущено обратное ведение по текущему маршруту', 'warn');
        return;
      }
      const savedRoutes = getSavedPhase3Routes()
        .filter(r => r && Array.isArray(r.points) && r.points.length >= 2)
        .sort((a, b) => Number(b.savedAt || b.startedAt || 0) - Number(a.savedAt || a.startedAt || 0));
      if (savedRoutes.length > 0) {
        const latestRoute = savedRoutes[0];
        await startReverseGuidanceWithApproach({ ...latestRoute, alreadySaved: true }, { emergencyLost: true, freshFix, container });
        closeModal();
        showToast(`Режим «Я потерялся»: обратное ведение по последнему маршруту «${latestRoute.title || 'Маршрут'}»`, 'warn');
        return;
      }
      const sBase = store.getState();
      const baseSpots = (sBase.spots || []).filter(sp => sp && Number.isFinite(Number(sp.lat)) && Number.isFinite(Number(sp.lon)) && (sp.cat === 'camp' || /база|дом|стоянк/i.test(String(sp.name || ''))));
      if (baseSpots.length > 0 && freshFix && freshFix.hasRealFix) {
        const nearestBase = baseSpots
          .map(sp => ({ sp, d: calcHaversineKm(freshFix.lat, freshFix.lon, Number(sp.lat), Number(sp.lon)) }))
          .sort((a, b) => a.d - b.d)[0].sp;
        await startReverseGuidanceWithApproach({
          id: `lost_base_${Date.now()}`,
          title: `Возврат к базе «${nearestBase.name || 'База'}»`,
          alreadySaved: true,
          points: [
            { lat: Number(nearestBase.lat), lon: Number(nearestBase.lon) },
            { lat: Number(freshFix.lat), lon: Number(freshFix.lon) }
          ]
        }, { emergencyLost: true, freshFix, container });
        closeModal();
        showToast(`Режим «Я потерялся»: проложен маршрут к ближайшей базе «${nearestBase.name || 'База'}»`, 'warn');
        return;
      }
      startPhase3RouteRecording('Экстренный возврат (Я потерялся)', true, freshFix);
      showToast('Сохранённых маршрутов и баз не найдено: зафиксирована текущая точка старта', 'warn');
      renderModalContent(bodyEl);
      if (container) _host.render(container);
    });
    bodyEl.querySelector('#p3StopSaveTrackBtn')?.addEventListener('click', () => {
      const wasReturningSaved = Boolean(_phase3ActiveTrack && _phase3ActiveTrack.status === 'returning' && _phase3ActiveTrack.alreadySaved);
      stopAndSavePhase3Route(!wasReturningSaved);
      showToast(wasReturningSaved ? 'Ведение по маршруту завершено' : 'Маршрут сохранён в память устройства', 'good');
      renderModalContent(bodyEl);
      if (container) _host.render(container);
    });
    bodyEl.querySelector('#p3OpenSysLocationBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.openLocationSourceSettings === 'function') {
        window.AndroidBridge.openLocationSourceSettings();
      } else {
        _host.requestGPS(container);
        showToast('Запрошен доступ к системной геолокации GPS/ГЛОНАСС', 'info');
      }
    });
    bodyEl.querySelector('#p3ReqBgLocBtn')?.addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestBackgroundLocationPermission === 'function') {
        window.AndroidBridge.requestBackgroundLocationPermission();
        if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true) {
          try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
        }
      } else {
        try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
      }
      await acquireBackgroundWakeLock(true);
      showToast('Запрошено разрешение фоновой геолокации (ACCESS_BACKGROUND_LOCATION • NavService)', 'info');
      renderModalContent(bodyEl);
    });
    bodyEl.querySelector('#p3ReqBatteryOptBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestIgnoreBatteryOptimizations === 'function') {
        window.AndroidBridge.requestIgnoreBatteryOptimizations();
      }
      try { localStorage.setItem('klev_pro_bg_battery_ack_v1', '1'); } catch (e) {}
      showToast('Запрошено отключение экономии заряда батареи для непрерывной записи трека', 'good');
      renderModalContent(bodyEl);
    });
    bodyEl.querySelectorAll('[data-load-saved-route]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const rid = btn.getAttribute('data-load-saved-route');
        const found = getSavedPhase3Routes().find(r => r && r.id === rid);
        if (found) {
          const freshFix = await acquireFreshHighAccuracyGpsFix(3000);
          await startReverseGuidanceWithApproach({ ...found, alreadySaved: true }, { emergencyLost: false, freshFix, container });
          closeModal();
          showToast('Обратное ведение запущено от текущей геопозиции до старта маршрута', 'good');
        }
      });
    });
    bodyEl.querySelector('#p3TriggerImportTrackBtn')?.addEventListener('click', () => {
      bodyEl.querySelector('#p3ImportTrackFileInput')?.click();
    });
    bodyEl.querySelector('#p3ImportTrackFileInput')?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      ev.target.value = '';
      closeModal();
      await importExternalTrackFromFileObject(file);
    });
    bodyEl.querySelectorAll('[data-start-saved-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-start-saved-route');
        const found = getSavedPhase3Routes().find(r => r && r.id === rid);
        if (found) {
          closeModal();
          promptLoadedTrackStartChoice(found);
        }
      });
    });
    bodyEl.querySelectorAll('[data-export-saved-route-gpx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-export-saved-route-gpx');
        const found = getSavedPhase3Routes().find(r => r && r.id === rid);
        if (found) {
          exportPhase3RouteToGpx(found);
        }
      });
    });
    bodyEl.querySelectorAll('[data-del-saved-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-del-saved-route');
        const next = getSavedPhase3Routes().filter(r => r && r.id !== rid);
        savePhase3RoutesList(next);
        renderModalContent(bodyEl);
      });
    });
  };

  openModal('Маршруты, Возврат по следу и «Я потерялся»', '<div id="p3ModalMount"></div>', (bEl) => {
    renderModalContent(bEl);
    acquireFreshHighAccuracyGpsFix(4000).then(() => {
      if (document.body.contains(bEl)) renderModalContent(bEl);
    }).catch(() => {});
  });
}

