import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { MAP_LAYERS, SPOT_CATEGORIES, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { events, KLEV_EVENTS, safeModuleRun } from '../../core/events.js?v=2.9.2-r286';
import { createMap3dController, MAP3D_STYLES, getMap3dOfflineStats, clearMap3dOfflineCache } from './geo.map3d.js?v=2.9.3-r300';
import { getMovingVehicleSvg } from './geo.transport-icons.js';
import { prefetchOfflineWaterHydroForArea, getOfflineWaterHydroStats, clearOfflineWaterHydroCache } from './geo.dem-sampler.js?v=2.9.3-r301';
import { listOfflineCorridors, estimateCorridorPackPlan, downloadOfflineCorridor, deleteOfflineCorridor, computeCorridorLengthKm } from './geo.offline-corridor.js?v=2.9.3-r301';
import {
  ARC_TRANSPORT_MODES as _BASE_ARC_TRANSPORT_MODES,
  calcHaversineKm,
  calcBearingDeg,
  bearingToCompassRu,
  _densifyPolylineToMaxStep,
  _smoothRecordedTrackPoints,
  simplifyTrackRdp,
  evaluateRouteSegments,
  cleanTrackNameFromFileName,
  parseTrackTimestampMs,
  extractKmlFromKmzBuffer,
  parseTrackFromExternalFileText
} from './geo.routing.js?v=2.9.2-r286';

export {
  cleanTrackNameFromFileName,
  parseTrackTimestampMs,
  extractKmlFromKmzBuffer,
  parseTrackFromExternalFileText
};
import {
  BUILTIN_RIVER_ISLANDS,
  classifyOsmWaterElement,
  densifyWayGeometry as _densifyWayGeometry,
  isPointInPolygonRing as _isPointInPolygonRing,
  ccwOrient as _ccwOrient,
  segmentsStrictlyIntersect as _segmentsStrictlyIntersect,
  doesSegmentIntersectPolygonRing as _doesSegmentIntersectPolygonRing,
  pointToSegmentDistKm as _pointToSegmentDistKm,
  minDistToRingKm as _minDistToRingKm,
  pruneRouteSpursAndLoops as _pruneRouteSpursAndLoops,
  isCorruptedIndoorJitterTrack as _isCorruptedIndoorJitterTrack,
  formatExactRouteDistanceRu,
  getTransportRouteSurfaceHint
} from './geo.geometry.js?v=2.9.3-r334';
import {
  buildSpotsGpxXml,
  buildSpotsKmlXml,
  buildPhase3RouteGpxXml,
  buildBathymetryCsv
} from './geo.tracks-export.js?v=2.9.3-r334';

export {
  BUILTIN_RIVER_ISLANDS,
  classifyOsmWaterElement,
  formatExactRouteDistanceRu,
  getTransportRouteSurfaceHint,
  buildSpotsGpxXml,
  buildSpotsKmlXml,
  buildPhase3RouteGpxXml,
  buildBathymetryCsv
};
import {
  isManualLocationSession,
  setManualLocationSession,
  getLastRealUserGps,
  getGpsFiltered,
  _gpsFilterReset,
  _saveRealUserGpsCoords as _gpsSaveRealUserGpsCoords,
  getTrueUserGpsCoords as _gpsGetTrueUserGpsCoords,
  _estimateSatellitesFromAccuracy,
  _gpsFilterIngest as _gpsFilterIngestImpl,
  computeGpsTelemetryStep,
  handleGpsWatchError
} from './geo.gps.js?v=2.9.2-r286';
import {
  USER_BATHY_POINTS_STORAGE_KEY,
  BATHY_OVERLAY_SETTINGS_KEY,
  BATHY_OFFLINE_CACHE_KEY,
  loadUserBathymetryPoints,
  saveUserBathymetryPoints,
  loadBathymetryOverlaySettings,
  saveBathymetryOverlaySettings,
  getDepthZoneColor,
  getDepthZoneLabel,
  renderBathymetryOverlay,
  normalizeSpotCatKey,
  computeDeduplicatedMapCounts as _overlaysComputeDeduplicatedMapCounts,
  prepareOverlayMarkerLists
} from './geo.overlays.js?v=2.9.2-r286';

export const ARC_TRANSPORT_MODES = {
  car: _BASE_ARC_TRANSPORT_MODES.car,
  atv: {
    id: 'atv',
    label: 'Квадроцикл',
    shortLabel: 'Квадро',
    avgSpeedKmh: 28,
    osrmProfile: 'bike',
    color: '#f59e0b',
    routeSurfaceHint: 'Квадроцикл • Просеки и грунт (28 км/ч)',
    svg: '<svg class="k-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="17.5" r="3"/><path d="M5 12h13l2 3H4l1-3z"/><path d="M9 12V8h4l2 4"/><path d="M7 8h4"/></svg>'
  },
  snowmobile: _BASE_ARC_TRANSPORT_MODES.snowmobile,
  boat: _BASE_ARC_TRANSPORT_MODES.boat,
  bike: _BASE_ARC_TRANSPORT_MODES.bike,
  walk: _BASE_ARC_TRANSPORT_MODES.walk
};
try {
  if (_BASE_ARC_TRANSPORT_MODES && typeof _BASE_ARC_TRANSPORT_MODES === 'object') {
    _BASE_ARC_TRANSPORT_MODES.atv = ARC_TRANSPORT_MODES.atv;
  }
} catch (_e) {}
import {
  TRACK_START_PROXIMITY_METERS,
  ROUTE_FINISH_ARRIVAL_METERS,
  evaluateTrackStartProximity,
  evaluateRouteArrivalState,
  computeCrossTrackDeviationMeters,
  buildReversedTrackPayload,
  computeActiveGuidanceTelemetry
} from './geo.nav-guidance.js?v=2.9.2-r286';
import {
  lonLatToTileXY,
  tileXYToBoundsLatLon,
  buildOfflinePackBoundsDescriptor,
  enumerateOfflinePackTileCoords,
  estimateOfflinePackSizeMb,
  validateOfflinePackRecord
} from './geo.offline-tiles.js?v=2.9.2-r286';

export {
  TRACK_START_PROXIMITY_METERS,
  ROUTE_FINISH_ARRIVAL_METERS,
  evaluateTrackStartProximity,
  evaluateRouteArrivalState,
  computeCrossTrackDeviationMeters,
  buildReversedTrackPayload,
  computeActiveGuidanceTelemetry,
  lonLatToTileXY,
  tileXYToBoundsLatLon,
  buildOfflinePackBoundsDescriptor,
  enumerateOfflinePackTileCoords,
  estimateOfflinePackSizeMb,
  validateOfflinePackRecord
};
import { storage, safeJsonParse } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { fetchWithTimeout } from '../../core/http.js?v=2.9.2-r286';
import { installShortcut, syncInstallButtons } from '../../core/pwa.js?v=2.9.2-r286';
import { triggerHaptic, RELAY_WORKER_URL } from '../../core/telegram.js?v=2.9.2-r286';
import { BASIN_CONFIGS, detectBasinByCoords, isCoastalInBasin, getSpotEcoregion, isSpeciesInGeoRange, rankSpeciesWithUserPriority } from '../../data/basins.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import {
  RUSSIA_CITIES,
  RUSSIA_WATERS,
  findNearestRussianSettlement,
  getNearestRussianSettlements,
  getNearestRussianWaters,
  getWaterTypeShortTag
} from '../../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { routeOnGrid } from './grid-router.js?v=2.9.2-r286';
import { routeBoatRobust } from './boat-router.js?v=2.9.2-r286';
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
import {
  COMPASS_DEADBAND_DEG,
  COMPASS_ROT_DEADBAND_DEG,
  normalizeAngleDeg,
  shortestAngleDeltaDeg,
  computeHeadingAngularDiffDeg,
  isMapTiltedDeg,
  rotateScreenDeltaToMap,
  stepCompassLowPass,
  computeMapRotationStep,
  stabilizeOverlayElement,
  stabilizeMapOverlaysInBox
} from './geo.compass.js?v=2.9.2-r286';
import { escapeHtml, createPill, showToast, openModal, closeModal, openConfirmDeleteModal, downloadFileCrossPlatform, flashHighlightElement, isGeoDistributionConsentActive, ensureGeoDistributionConsent, setGeoDistributionConsentState } from '../../ui/components.js?v=2.9.2-r286';
import { fetchWeather, weatherModule } from '../weather/weather.module.js?v=2.9.2-r286';
import { calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';
import { computeHexPolygonForCircle, getEffectiveCircleRadiusKm, getCircleHexDecayState, canUserAccessCrewItem, getCurrentFisherIdentity, isUserAdmin, isCurrentUserBetaTester, verifyBetaTesterStatusFromCloud, isCircleItemMine, isCircleItemHidden, openAddThematicMapPointModal } from '../circle/circle.module.js?v=2.9.2-r286';
import {
  bindOfflineManagerHost,
  isOfflineMapLayerEnabled,
  setOfflineMapLayerEnabled,
  purgeGhostBrowserTileCaches,
  isOfflineMapTestModeActive,
  setOfflineMapTestMode,
  openOfflineMapsDB,
  syncOfflineKeysIndexFromDB,
  latLonToTileEPSG3395,
  buildOfflinePackTilePlan,
  getOfflineTileRecord,
  findParentOfflineTileForOverzoom,
  renderOverzoomOrFallbackCanvasDataUrl,
  createOfflineAwareLeafletLayer,
  getAllOfflineMapPacks,
  getCachedOfflineMapPacksSync,
  getCachedOfflineCorridorsSync,
  isShowOfflinePerimetersOnMap,
  bumpTileCacheBustSeq,
  verifyOfflineMapPackIntegrity,
  startOfflinePackDownload,
  cancelActiveOfflineDownload,
  deleteOfflineMapPacksBatch,
  exportOfflineMapPackToFile,
  importOfflineMapPackFromFileText,
  _refreshOfflineCorridorsCacheAsync,
  _buildCorridorOutlineRing,
  renderOfflinePackPerimetersOnMap,
  openOfflineCorridorDownloadModal,
  openOfflineMapsManagerModal
} from './geo.offline-manager.js?v=2.9.3-r335';

export {
  isOfflineMapLayerEnabled,
  setOfflineMapLayerEnabled,
  purgeGhostBrowserTileCaches,
  isOfflineMapTestModeActive,
  setOfflineMapTestMode,
  openOfflineMapsDB,
  syncOfflineKeysIndexFromDB,
  latLonToTileEPSG3395,
  buildOfflinePackTilePlan,
  getOfflineTileRecord,
  findParentOfflineTileForOverzoom,
  renderOverzoomOrFallbackCanvasDataUrl,
  createOfflineAwareLeafletLayer,
  getAllOfflineMapPacks,
  getCachedOfflineMapPacksSync,
  verifyOfflineMapPackIntegrity,
  startOfflinePackDownload,
  cancelActiveOfflineDownload,
  deleteOfflineMapPacksBatch,
  exportOfflineMapPackToFile,
  importOfflineMapPackFromFileText,
  renderOfflinePackPerimetersOnMap,
  openOfflineCorridorDownloadModal,
  openOfflineMapsManagerModal
};
import {
  bindPhase3TracksHost,
  getPhase3ActiveTrack,
  resetPhase3TrackState,
  getLiveGpsFix,
  _renderTrackDirectionArrowsOnLayer,
  exportPhase3RouteToGpx,
  importExternalTrackFromFileText,
  importExternalTrackFromFileObject,
  promptLoadedTrackStartChoice,
  canAccessPhase3Routes,
  getSavedPhase3Routes,
  persistActivePhase3Track,
  setVoiceGuidanceScreenEnabled,
  setVoiceGuidanceBackgroundEnabled,
  numberToRussianWordsNominal,
  formatSpokenRouteDistanceRu,
  PROMINENT_DISCLOSURE_BG_LOCATION_TEXT,
  ensureRoutePermissionsBeforeAction,
  _isInsideTelegramMiniAppEnv,
  openExternalMapNavigatorUrl,
  buildRoadOrTrailRouteBetween,
  openNavigateToSpotChoiceModal,
  _activatePhase3GuidanceFromBuiltRoute,
  startNavigationToTargetSpot,
  acquireBackgroundWakeLock,
  getDeviceBackgroundPermissionsStatus,
  noteUserMapTouchInteraction,
  getTrueUserGpsCoords,
  _saveRealUserGpsCoords,
  _updateLiveGpsTelemetryFromPosition,
  acquireFreshHighAccuracyGpsFix,
  startPhase3RouteRecording,
  switchPhase3ToReturnMode,
  stopAndSavePhase3Route,
  _gpsFilterIngest,
  _updateActiveRouteOnScreenHud,
  renderPhase3TrackOnMap,
  openPhase3RoutesModal
} from './geo.phase3-tracks.js?v=2.9.3-r336';

export {
  exportPhase3RouteToGpx,
  importExternalTrackFromFileText,
  importExternalTrackFromFileObject,
  promptLoadedTrackStartChoice,
  canAccessPhase3Routes,
  getSavedPhase3Routes,
  setVoiceGuidanceScreenEnabled,
  setVoiceGuidanceBackgroundEnabled,
  numberToRussianWordsNominal,
  formatSpokenRouteDistanceRu,
  PROMINENT_DISCLOSURE_BG_LOCATION_TEXT,
  ensureRoutePermissionsBeforeAction,
  openExternalMapNavigatorUrl,
  buildRoadOrTrailRouteBetween,
  openNavigateToSpotChoiceModal,
  startNavigationToTargetSpot,
  getDeviceBackgroundPermissionsStatus,
  noteUserMapTouchInteraction,
  getTrueUserGpsCoords,
  acquireFreshHighAccuracyGpsFix,
  startPhase3RouteRecording,
  switchPhase3ToReturnMode,
  stopAndSavePhase3Route,
  openPhase3RoutesModal
};
import {
  bindSmartRouterHost,
  getArcRouteBuildState,
  _queryOverpassJson,
  formatBoatDiagBannerText,
  fetchStrictRiverWaysForMapBounds,
  renderStrictRiverFlowArrowsOnMap,
  renderArcRouteDraftAndActiveOnMap,
  buildWaterNavMesh,
  applyDynamicHydrologyWeights,
  findWaterNavMeshPath,
  promptRouteStartOriginChoice,
  _checkProximityToDeferredRouteStart,
  _setArcRouteBuildProgress,
  _notifyRouteBuiltResult,
  computeSmartTransportRoute
} from './geo.smart-router.js?v=2.9.3-r337';

export {
  formatBoatDiagBannerText,
  buildWaterNavMesh,
  applyDynamicHydrologyWeights,
  findWaterNavMeshPath,
  promptRouteStartOriginChoice,
  computeSmartTransportRoute
};
import {
  bindMobileUiHost,
  exportBathymetryPointsToCsv,
  renderPlaque82Html,
  renderPlaque85Html,
  openBathymetryMapsModal,
  renderArcMobileMap
} from './geo.mobile-ui.js?v=2.9.3-r338';

export {
  exportBathymetryPointsToCsv,
  renderPlaque82Html,
  renderPlaque85Html,
  openBathymetryMapsModal
};





let mapInstance = null;
let mapMarker = null;
let scoutMarker = null;
let overlayLayerGroup = null;
let _circleLayersMap = new Map();
let _focusedCircleId = null;
export function focusCircleOnMap(circleId, lat, lon) {
  if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
  _isMapCenteredOnUser = false;
  _focusedCircleId = circleId;
  mapOpen = true;
  visibleMapLayers.mySpots = true;
  visibleMapLayers.circleBlur = true;
  visibleMapLayers.crewExact = true;
  visibleMapLayers.showMine = true;
  visibleMapLayers.showForeign = true;
  visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (Number.isFinite(nLat) && Number.isFinite(nLon)) {
    setLocation(nLat, nLon, true, 15);
  }
  if (typeof window !== 'undefined' && typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
    window.__KLEV_NAVIGATE_SECTION__('geo');
  }
  setTimeout(() => {
    if (mapInstance && Number.isFinite(nLat) && Number.isFinite(nLon)) {
      mapInstance.setView([nLat, nLon], Math.max(14, mapInstance.getZoom() || 15), { animate: false });
      renderMapOverlays();
      if (circleId && _circleLayersMap.has(circleId)) {
        const lyr = _circleLayersMap.get(circleId);
        if (lyr && typeof lyr.openPopup === 'function') lyr.openPopup();
      }
    }
    flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 40 });
  }, 140);
}
export function focusMapOn10KmSquare(explicitLat = null, explicitLon = null) {
  const s = store.getState();
  let centerLat = Number(explicitLat);
  let centerLon = Number(explicitLon);
  if (!Number.isFinite(centerLat) || !Number.isFinite(centerLon)) {
    if (_arcPickedSpot && Number.isFinite(Number(_arcPickedSpot.lat)) && Number.isFinite(Number(_arcPickedSpot.lon))) {
      centerLat = Number(_arcPickedSpot.lat);
      centerLon = Number(_arcPickedSpot.lon);
    } else if (s.hasUserLocation && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lon))) {
      centerLat = Number(s.lat);
      centerLon = Number(s.lon);
    } else if (Array.isArray(s.savedSpots) && s.savedSpots.length > 0 && Number.isFinite(Number(s.savedSpots[0].lat))) {
      centerLat = Number(s.savedSpots[0].lat);
      centerLon = Number(s.savedSpots[0].lon);
    } else {
      const gpsPos = getTrueUserGpsCoords(s);
      centerLat = Number(gpsPos.lat);
      centerLon = Number(gpsPos.lon);
    }
  }
  router.navigate('geo');
  setTimeout(() => {
    const mapBox = document.getElementById('mapBox');
    if (!mapInstance && mapBox) {
      renderMap(mapBox);
    }
    if (mapInstance) {
      if (typeof mapInstance.invalidateSize === 'function') mapInstance.invalidateSize();
      // Квадрат 10x10 км (±5.0 км от центра по широте и долготе)
      const halfSideKm = 5.0;
      const dLat = halfSideKm / 111.32;
      const cosLat = Math.max(0.2, Math.cos((centerLat * Math.PI) / 180));
      const dLon = halfSideKm / (111.32 * cosLat);
      const sw = [centerLat - dLat, centerLon - dLon];
      const ne = [centerLat + dLat, centerLon + dLon];
      if (typeof window !== 'undefined' && window.L && typeof window.L.latLngBounds === 'function' && typeof mapInstance.fitBounds === 'function') {
        const bounds10km = window.L.latLngBounds(sw, ne);
        mapInstance.fitBounds(bounds10km, { padding: [12, 12], maxZoom: 13, animate: true });
      } else if (typeof mapInstance.setView === 'function') {
        mapInstance.setView([centerLat, centerLon], 12);
      }
      renderMapOverlays();
      showToast('Карта открыта в квадрате 10 км: выберите ближайшую точку ловли', 'good');
    }
  }, 90);
}
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_MAP_10KM_SQUARE__ = focusMapOn10KmSquare;
  window.__KLEV_FOCUS_MAP_CIRCLE__ = focusCircleOnMap;
}
let currentTileLayer = null;
let currentLayerKey = 'yandex_hybrid';
let _map3dCtrl = null;
let _map3dAutoInitDone = false;
let _map3dThemeObserver = null;

function _resolveAutoMap3dStyleForAppTheme() {
  const appTheme = typeof document !== 'undefined'
    ? String(document.documentElement.getAttribute('data-theme') || 'dark').toLowerCase()
    : 'dark';
  return (appTheme === 'light') ? 'terrain3d' : 'night3d';
}

function _ensureMap3dThemeAutoSync() {
  if (_map3dThemeObserver || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  try {
    let lastAppliedTheme = String(document.documentElement.getAttribute('data-theme') || '');
    _map3dThemeObserver = new MutationObserver(() => {
      const curTheme = String(document.documentElement.getAttribute('data-theme') || '');
      if (!curTheme || curTheme === lastAppliedTheme) return;
      lastAppliedTheme = curTheme;
      if (_map3dCtrl && _map3dCtrl.isActive()) {
        const autoStyle = _resolveAutoMap3dStyleForAppTheme();
        if (typeof _map3dCtrl.getStyleId === 'function' && _map3dCtrl.getStyleId() !== autoStyle) {
          _map3dCtrl.setStyle(autoStyle, true).then(() => {
            try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {}
          }).catch(() => {});
        }
      }
    });
    _map3dThemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (_e) {}
}
let _map3dPrefetching = false;
let _map3dPrefetchLabel = '';

function _isMap3dActive() {
  return Boolean(_map3dCtrl && _map3dCtrl.isActive());
}

function _getActiveMapCenter(stateObj = null) {
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    const v = _map3dCtrl.getView();
    if (v && Number.isFinite(v.lat) && Number.isFinite(v.lon)) {
      return { lat: v.lat, lng: v.lon };
    }
  }
  if (mapInstance && typeof mapInstance.getCenter === 'function') {
    const c = mapInstance.getCenter();
    if (c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
      return { lat: c.lat, lng: c.lng };
    }
  }
  const s = stateObj || store.getState();
  return { lat: Number(s.lat || 55.7558), lng: Number(s.lon || 37.6173) };
}

function _getActiveMapZoom() {
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    const v = _map3dCtrl.getView();
    if (v && Number.isFinite(v.zoom)) return v.zoom;
  }
  if (mapInstance && typeof mapInstance.getZoom === 'function') {
    const z = mapInstance.getZoom();
    if (Number.isFinite(z)) return z;
  }
  return 13;
}

function _open3dSpotDetailModal(spotObj) {
  if (!spotObj || !Number.isFinite(Number(spotObj.lat)) || !Number.isFinite(Number(spotObj.lon))) return;
  const lat = Number(spotObj.lat);
  const lon = Number(spotObj.lon);
  const catObj = SPOT_CATEGORIES[spotObj.catKey] || { label: 'Точка на карте', short: 'Точка', color: spotObj.color || '#38bdf8' };
  const title = spotObj.title || catObj.label || 'Точка на карте';
  const desc = spotObj.desc || '';
  const author = spotObj.author || '';
  const canDeleteSpot = spotObj.sourceType === 'savedSpot' && Boolean(spotObj.rawId);
  const canDeleteCircle = spotObj.sourceType === 'circleItem' && Boolean(spotObj.rawId) && Boolean(spotObj.canDelete);

  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.45;">
      <div style="padding:10px 12px;border-radius:12px;background:var(--panel);border:1px solid var(--border);">
        <div style="font-size:12px;font-weight:800;color:${escapeHtml(catObj.color || 'var(--ice)')};">${escapeHtml(catObj.label || catObj.short || 'Точка')}</div>
        <div style="font-size:15px;font-weight:900;color:var(--text);margin-top:2px;">${escapeHtml(title)}</div>
        ${desc ? `<div style="font-size:12.5px;color:var(--text);margin-top:4px;">${escapeHtml(desc)}</div>` : ''}
        ${author ? `<div style="font-size:12px;color:var(--muted);margin-top:4px;">${escapeHtml(author)}</div>` : ''}
        <div style="font-size:12px;color:var(--muted);font-family:monospace;margin-top:4px;">${lat.toFixed(6)}°N, ${lon.toFixed(6)}°E</div>
      </div>
      ${(canDeleteSpot || canDeleteCircle) ? `<button type="button" class="btn" id="klev3dSpotDelBtn" style="width:100%;min-height:44px;font-weight:800;border-color:var(--bad);background:rgba(239,68,68,0.16);color:var(--pill-bad-text);justify-content:center;">Удалить точку</button>` : ''}
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="klev3dSpotNavBtn" style="min-height:44px;font-weight:900;justify-content:center;">Маршрут до точки</button>
  `;

  openModal(title, html, (bEl, footerEl) => {
    (footerEl?.querySelector('#klev3dSpotNavBtn') || bEl.querySelector('#klev3dSpotNavBtn'))?.addEventListener('click', () => {
      closeModal();
      openNavigateToSpotChoiceModal({ lat, lon, title, categoryLabel: catObj.short || catObj.label || 'Точка' });
    });
    bEl.querySelector('#klev3dSpotDelBtn')?.addEventListener('click', () => {
      closeModal();
      if (canDeleteSpot) {
        const stNow = store.getState();
        const targetSp = (stNow.savedSpots || []).find(x => x && x.id === spotObj.rawId);
        deleteSpot(spotObj.rawId);
        if (targetSp && Number.isFinite(Number(targetSp.lat)) && Number.isFinite(Number(targetSp.lon))) {
          const dupCircle = (stNow.circleItems || []).filter(c => c && c.t === 'spot' && Math.abs(Number(c.lat) - Number(targetSp.lat)) < 0.0002 && Math.abs(Number(c.lon) - Number(targetSp.lon)) < 0.0002);
          if (dupCircle.length > 0) {
            dupCircle.forEach(dc => events.emit('circle:deleteSharedCatchItem', { circleItemId: dc.id }));
            const remCircle = (stNow.circleItems || []).filter(c => !dupCircle.some(dc => dc.id === c.id));
            storage.saveCircleItems(remCircle);
            store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
          }
        }
        renderMapOverlays();
        showToast('Точка удалена с карты', 'info');
      } else if (canDeleteCircle) {
        events.emit('circle:deleteSharedCatchItem', { circleItemId: spotObj.rawId });
        const stNow = store.getState();
        const remCircle = (stNow.circleItems || []).filter(c => c && c.id !== spotObj.rawId);
        storage.saveCircleItems(remCircle);
        store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
        renderMapOverlays();
        showToast('Точка удалена с карты', 'info');
      }
    });
  }, true, { footerHtml });
}

function _buildMap3dSnapshotData(stateObj = null) {
  const s = stateObj || store.getState();
  const hexagons = [];
  const spots = [];
  const bathymetry = [];
  const riverFlowLines = [];
  const seenCoordKeys = new Set();
  const myUid = String(s.user?.id || s.fisherId || '');
  const isAdm = Boolean(s.isAdmin || s.user?.isAdmin);

  try {
    const mapCounts = computeDeduplicatedMapCounts(s);
    const { filteredSpotItems } = prepareOverlayMarkerLists(mapCounts, visibleMapLayers);
    const matchesOwner = (isMine) => {
      if (visibleMapLayers.showMine && visibleMapLayers.showForeign) return true;
      if (visibleMapLayers.showMine && isMine) return true;
      if (visibleMapLayers.showForeign && !isMine) return true;
      return false;
    };

    // Единый источник точек с 2D-картой: строго 1:1 по количеству, дедупликации и фильтрам (включая s.catches)
    const nowMs = Date.now();
    for (const u of (Array.isArray(filteredSpotItems) ? filteredSpotItems : [])) {
      if (!u || !Number.isFinite(Number(u.lat)) || !Number.isFinite(Number(u.lon))) continue;
      if (u.source === 'circleBlur') continue;
      const raw = u.raw || {};
      const isSaved = u.source === 'saved';
      const isCatch = u.source === 'catch';
      const isCrew = u.source === 'crewExact';
      const isSos = Boolean(raw.sos);
      const catKey = isSos ? 'danger' : (u.catKey || 'bite');
      const ck = `${u.source || 'pt'}_${u.id || u.dKey || `${Number(u.lat).toFixed(5)}_${Number(u.lon).toFixed(5)}`}`;
      if (seenCoordKeys.has(ck)) continue;
      seenCoordKeys.add(ck);
      const title = isSaved
        ? (raw.name || raw.title || SPOT_CATEGORIES[catKey]?.short || 'Моя точка')
        : isCatch
          ? (raw.name || 'Мой улов')
          : (raw.wn || raw.fn || raw.lb || raw.name || SPOT_CATEGORIES[catKey]?.short || 'Точка');
      const desc = raw.metaSummary || raw.note || raw.desc || raw.nt || raw.bt || '';
      const photo = raw.photoDataUrl || raw.photo || raw.photoUrl || raw.imageUrl || raw.img || '';
      const catColor = isSos
        ? '#ef4444'
        : (SPOT_CATEGORIES[catKey]?.color || (isCrew ? '#10b981' : (isSaved || isCatch ? '#38bdf8' : '#f59e0b')));
      spots.push({
        id: `${isSaved ? 'sp_' : (isCatch ? 'ct_' : 'ci_')}${u.id || ck}`,
        rawId: raw.id || u.id || '',
        sourceType: isSaved ? 'savedSpot' : (isCatch ? 'catch' : 'circleItem'),
        canDelete: isSaved ? true : (isCatch ? false : (Boolean(u.mine) || isAdm)),
        lat: Number(u.lat),
        lon: Number(u.lon),
        catKey,
        title,
        name: title,
        desc,
        depth: Number(raw.depth || raw.dp || 0),
        photo,
        author: isSaved
          ? 'Личная точка'
          : isCatch
            ? 'Мой улов'
            : (raw.au ? `Общая точка (${raw.au})` : (isCrew ? 'Точка экипажа' : 'Общая точка')),
        color: catColor,
        iconSvg: SPOT_CATEGORIES[catKey]?.mapPinIcon || SPOT_CATEGORIES[catKey]?.icon || ''
      });
    }

    // Гексагоны размытых зон Круга (также с учётом скрытых и истёкших элементов)
    const circleList = Array.isArray(s.circleItems) ? s.circleItems : [];
    if (visibleMapLayers.circleBlur) {
      for (const item of circleList) {
        if (!item || item.t !== 'circle' || isCircleItemHidden(item, s)) continue;
        if (!Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lon))) continue;
        const isMineHex = Boolean(item.isMine || (myUid && (String(item.uid || '') === myUid || String(item.authorId || '') === myUid)));
        if (!matchesOwner(isMineHex)) continue;
        const decay = getCircleHexDecayState(item, nowMs);
        if (decay.expired) continue;
        const hexObj = computeHexPolygonForCircle(Number(item.lat), Number(item.lon), decay.radiusKm, item.id || item.fn || 'hex');
        const ring = (Array.isArray(item.poly) && item.poly.length === 6 && decay.radiusKm === 5.0)
          ? item.poly
          : (Array.isArray(hexObj?.vertices) ? hexObj.vertices : (Array.isArray(hexObj) ? hexObj : []));
        if (ring.length >= 3) {
          hexagons.push({
            id: item.id,
            ring,
            color: item.color || (isMineHex ? '#10b981' : '#38bdf8'),
            fillOpacity: Math.min(0.22, Number(decay.fillOpacity || 0.16)),
            strokeOpacity: Number(decay.strokeOpacity || 0.8),
            weight: Number(decay.weight || 2.2)
          });
        }
      }
    }

    try {
      const rawBathy = typeof localStorage !== 'undefined' ? localStorage.getItem(USER_BATHY_POINTS_STORAGE_KEY) : '';
      if (rawBathy) {
        const parsedB = JSON.parse(rawBathy);
        if (Array.isArray(parsedB)) {
          for (const bp of parsedB) {
            if (bp && Number.isFinite(Number(bp.lat)) && Number.isFinite(Number(bp.lon))) {
              bathymetry.push({ lat: Number(bp.lat), lon: Number(bp.lon), depth: Number(bp.depth || bp.d || 0) });
            }
          }
        }
      }
    } catch (_eb) {}

    if (_arcRiverFlowEnabled && _osmRiverWaysCache && _osmRiverWaysCache.size > 0) {
      const c = _getActiveMapCenter(s);
      const key = `${Number(c.lat).toFixed(1)}_${Number(c.lng).toFixed(1)}`;
      const ways = _osmRiverWaysCache.get(key) || Array.from(_osmRiverWaysCache.values())[0] || [];
      for (const w of ways) {
        if (w && Array.isArray(w.pts) && w.pts.length >= 2) {
          riverFlowLines.push(w.pts);
        }
      }
    }
  } catch (_e) {}

  const routePoints = (_arcBuiltRoute && Array.isArray(_arcBuiltRoute.points))
    ? _arcBuiltRoute.points
    : (getPhase3ActiveTrack() && Array.isArray(getPhase3ActiveTrack().points) ? getPhase3ActiveTrack().points : []);

  const realUserPos = getTrueUserGpsCoords(s);
  const hasUsableUserPos = Boolean(realUserPos && (realUserPos.isRealGps || realUserPos.isLastKnown) && Number.isFinite(Number(realUserPos.lat)) && Number.isFinite(Number(realUserPos.lon)));
  const isStaleUserPos = Boolean(hasUsableUserPos && !realUserPos.isRealGps && realUserPos.isLastKnown);
  const userGps = hasUsableUserPos
    ? {
        lat: Number(realUserPos.lat),
        lon: Number(realUserPos.lon),
        speed: Number(getLiveGpsFix()?.speedMps || 0),
        heading: Number(_arcCompassHeadingDeg || getLiveGpsFix()?.headingDeg || 0),
        isMoving: Boolean(_isUserMoving && !isStaleUserPos),
        isStale: isStaleUserPos,
        transport: _getEffectiveUserTransport()
      }
    : null;

  return {
    hexagons,
    offlineSquares: isShowOfflinePerimetersOnMap()
      ? (getCachedOfflineMapPacksSync() || []).map((rawPk) => {
          const v = validateOfflinePackRecord(rawPk);
          const pk = v && v.pack ? v.pack : rawPk;
          return (pk && pk.bbox && (Number(pk.completedTiles) || 0) > 0) ? { id: pk.id || '', ...pk.bbox } : null;
        }).filter(Boolean)
      : [],
    offlineCorridors: isShowOfflinePerimetersOnMap()
      ? (_refreshOfflineCorridorsCacheAsync(), (getCachedOfflineCorridorsSync() || []).map((cor) => ({
          id: cor.id || '',
          ring: _buildCorridorOutlineRing(cor),
          bbox: cor.bbox || null
        })).filter((c) => c.ring || c.bbox))
      : [],
    spots,
    bathymetry,
    riverFlowLines,
    draftWaypoints: _arcRouteBuilderMode === 'waypoints' ? _arcWaypointsDraft : [],
    draftFreehand: _arcRouteBuilderMode === 'freehand' ? _arcFreehandStrokes : [],
    routePoints,
    routeRoadPoints: (_arcBuiltRoute?.multimodal && Array.isArray(_arcBuiltRoute.multimodal.roadPoints)) ? _arcBuiltRoute.multimodal.roadPoints : [],
    slipwayPoint: _arcBuiltRoute?.multimodal?.slipway || null,
    routeTransport: _arcBuiltRoute?.transport || _arcTransportMode || 'car',
    userGps
  };
}

let _map3dPopoverDismissedAt = 0;
function _getOrCreateMap3dController() {
  if (_map3dCtrl) return _map3dCtrl;
  _map3dCtrl = createMap3dController({
    getStageElement: () => document.getElementById('klevArcMapStage'),
    getSnapshotData: () => _buildMap3dSnapshotData(),
    onToast: (msg, type) => { try { showToast(msg, type); } catch (_e) {} },
    onSpotClick: (spotObj) => {
      try {
        if (!spotObj) return;
        if (_arcPickSlipwayOnMapMode) {
          _applyManualSlipwayPoint(Number(spotObj.lat), Number(spotObj.lon), spotObj.name || spotObj.title || 'Слип (на карте)');
          return;
        }
        _openUnifiedSpotMiniCard(spotObj);
      } catch (_e) {}
    },
    onMapPointerDown: () => {
      try {
        const rootEl = document.documentElement;
        let dismissedAny = false;
        if (rootEl.getAttribute('data-arc-header-open') === '1') { rootEl.setAttribute('data-arc-header-open', '0'); dismissedAny = true; }
        if (rootEl.getAttribute('data-arc-footer-open') === '1') { rootEl.setAttribute('data-arc-footer-open', '0'); dismissedAny = true; }
        if (_arcActivePopover || _arcExpandedPlaqueId || _arcOfflinePromptRadiusKm) {
          _arcActivePopover = null;
          _arcExpandedPlaqueId = null;
          _arcExpandedPlaqueTall = false;
          _arcOfflinePromptRadiusKm = null;
          dismissedAny = true;
          const secGeo = document.getElementById('secGeo');
          if (secGeo) render(secGeo);
        }
        if (dismissedAny) {
          _map3dPopoverDismissedAt = Date.now();
        }
      } catch (_e) {}
    },
    onMapClick: (lat, lon) => {
      try {
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        if (_arcPickSlipwayOnMapMode) {
          _applyManualSlipwayPoint(lat, lon);
          return;
        }
        if (typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) {
          setLocation(lat, lon, false);
          return;
        }
        if (_arcRouteBuilderMode === 'waypoints') {
          _arcWaypointsDraft.push({ lat, lon });
          renderArcRouteDraftAndActiveOnMap();
          const addBtn = document.getElementById('arcWpAddPointBtn');
          if (addBtn) addBtn.textContent = `Добавить точку (${_arcWaypointsDraft.length})`;
          return;
        }
        if (_arcRouteBuilderMode === 'freehand') return;
        if (Date.now() - _map3dPopoverDismissedAt < 350) return;
        if (_arcInspectedSpot) {
          _closeUnifiedSpotMiniCard(true);
        }
        if (_arcPickedSpot && (Date.now() - _lastLongPressAt) > 450) {
          clearTemporaryMapSpot();
        }
      } catch (_e) {}
    },
    onViewportChange: () => {
      _scheduleViewportPointsCountRefresh();
    },
    onUserPan: () => {
      if (_arcInspectedSpot) {
        _spotInspectUserMoved = true;
      }
      if (_isMapCenteredOnUser) {
        _isMapCenteredOnUser = false;
        _syncArcGpsCompassButtonsUi();
      }
    },
    onUserRotate: (bearingDeg) => {
      _mapRotCur = -((Number(bearingDeg) || 0) % 360);
      _userManualRotatedMap = Math.abs(bearingDeg) > 1.5;
      _syncCompassResetButtonUi();
    },
    onLongPress: (lat, lon) => {
      try {
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          _lastLongPressAt = Date.now();
          selectTemporaryMapSpot(lat, lon);
        }
      } catch (_e) {}
    }
  });
  return _map3dCtrl;
}

function _terminateActiveRouteCompletely({ allowSave = false, speak = true } = {}) {
  const shouldActuallySave = Boolean(allowSave && getPhase3ActiveTrack() && getPhase3ActiveTrack().recordTrackAlong);
  _arcRouteBuildSeq++;
  try { if (_activeRouteAbortCtrl) _activeRouteAbortCtrl.abort(); } catch (_eAbort) {}
  _activeRouteAbortCtrl = null;
  _setArcRouteBuildProgress(false, 0, '', _arcRouteBuildSeq);
  _arcStartZonePromptOpen = false;
  _arcBuiltRoute = null;
  _arcWaypointsDraft = [];
  _arcFreehandStrokes = [];
  _arcRouteBuilderMode = null;
  _arcRouteSettingsOpen = false;
  _arcPickSlipwayOnMapMode = false;
  _arc3dLiveNavUserDisabled = false;
  _arcAuto3dMotionSinceTs = 0;
  if (_map3dCtrl) {
    try {
      _map3dCtrl.stopFlyover();
      _map3dCtrl.stopLive3dNav();
      _map3dCtrl.setFreehandMode(false);
      if (_map3dCtrl.isActive()) {
        _map3dCtrl.syncData({ routePoints: [], routeRoadPoints: [], slipwayPoint: null, draftWaypoints: [], draftFreehand: [] });
      }
    } catch (_e3) {}
  }
  let didSave = false;
  if (getPhase3ActiveTrack()) {
    try {
      didSave = Boolean(stopAndSavePhase3Route(shouldActuallySave));
    } catch (_e) {}
  } else {
    try {
      acquireBackgroundWakeLock(false);
      window.AndroidBridge?.stopNavService?.();
    } catch (_e) {}
  }
  resetPhase3TrackState();
  try { persistActivePhase3Track(); } catch (_e) {}
  try { _updateActiveRouteOnScreenHud(); } catch (_e) {}
  try { renderPhase3TrackOnMap(); } catch (_e) {}
  renderArcRouteDraftAndActiveOnMap();
  updateLiveUserGpsMarkerOnMap();
  if (speak) {
    speakRouteGuidanceRu(didSave ? 'Маршрут завершён и сохранён' : 'Ведение по маршруту завершено');
  }
  return didSave;
}

function _syncMap3dIfActive(stateObj = null) {
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    _map3dCtrl.syncData(_buildMap3dSnapshotData(stateObj));
  }
}
let mapOpen = false;
let inlineGpsHint = '';
let overpassLoading = false;
let activeOverpassReqId = 0;
let yandexMapFilters = {
  hydro: false,
  labels: false,
  dim: false
};
let inspectMode = false;
let inspectedPoint = null; // { lat, lon, basinCode, basinName, settlement, waters, topSpecies, waterType }
let visibleMapLayers = {
  mySpots: true,
  circleBlur: true,
  crewExact: true,
  showMine: true,
  showForeign: true,
  ownership: "all", // "all" | "mine" | "foreign" | "none"
  spotCategory: "all",
  selectedCategories: new Set(["slip", "snag", "camp", "danger", "bite", "shop"]),
  openDropdown: "" // "" | "sources" | "ownership" | "categories"
};
/**
 * Возвращает точную эллиптическую проекцию Меркатора EPSG:3395 (WGS-84) для Яндекс Карт,
 * чтобы берега рек, острова и рыболовные точки совпадали с точностью до метра без вертикального сдвига.
 */
function getYandexEPSG3395CRS() {
  if (typeof L === 'undefined') return null;
  if (L.CRS && L.CRS.EPSG3395) return L.CRS.EPSG3395;
  if (L.Projection && L.Projection.Mercator && L.CRS && L.CRS.Earth && L.Transformation) {
    const R = 6378137;
    const scale = 0.5 / (Math.PI * R);
    return L.extend({}, L.CRS.Earth, {
      code: 'EPSG:3395',
      projection: L.Projection.Mercator,
      transformation: new L.Transformation(scale, 0.5, -scale, 0.5)
    });
  }
  return L.CRS.EPSG3857;
}
let _lastMapStoreCoordKey = '';
export function computeDeduplicatedMapCounts(stateObj = null) {
  // Делегирует в geo.overlays.js (учитывает item.t === 'spot' в circleBlurItems и allPlaqueItems)
  return _overlaysComputeDeduplicatedMapCounts(stateObj);
}

let _vpPointsRefreshTimer = null;
let _lastLongPressAt = 0;
let _lastMultiTouchEndAt = 0;
let _arcPlaque83SelectedFilter = null;

export function _getActiveMapViewportBounds() {
  try {
    if (_isMap3dActive() && _map3dCtrl && typeof _map3dCtrl.getBounds === 'function') {
      const b3 = _map3dCtrl.getBounds();
      if (b3 && Number.isFinite(b3.south) && Number.isFinite(b3.north) && Number.isFinite(b3.west) && Number.isFinite(b3.east)) return b3;
    }
    if (mapInstance && typeof mapInstance.getBounds === 'function') {
      const b2 = mapInstance.getBounds();
      if (b2 && typeof b2.getSouth === 'function') {
        const south = Number(b2.getSouth()), north = Number(b2.getNorth()), west = Number(b2.getWest()), east = Number(b2.getEast());
        if (Number.isFinite(south) && Number.isFinite(north) && Number.isFinite(west) && Number.isFinite(east) && north > south && east > west) {
          return { south, north, west, east };
        }
      }
    }
  } catch (_e) {}
  return null;
}
export function computeViewportMapCounts(stateObj = null, customBounds = null) {
  const base = computeDeduplicatedMapCounts(stateObj);
  const b = customBounds || _getActiveMapViewportBounds();
  if (!b || !Number.isFinite(b.south) || !Number.isFinite(b.north) || !Number.isFinite(b.west) || !Number.isFinite(b.east)) return base;
  const inB = (it) => Boolean(it && Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lon)) && Number(it.lat) >= b.south && Number(it.lat) <= b.north && Number(it.lon) >= b.west && Number(it.lon) <= b.east);
  const uniqueSpots = (base.uniqueSpots || []).filter(inB);
  const circleBlurItems = (base.circleBlurItems || []).filter(inB);
  const crewExactItems = (base.crewExactItems || []).filter(inB);
  const allPlaqueItems = [...uniqueSpots, ...circleBlurItems, ...crewExactItems];
  const mineMapCount = allPlaqueItems.filter(x => x.mine).length;
  const foreignMapCount = allPlaqueItems.filter(x => !x.mine).length;
  return { uniqueSpots, circleBlurItems, crewExactItems, allPlaqueItems, thematicCount: uniqueSpots.length, circleBlurCount: circleBlurItems.length, crewExactCount: crewExactItems.length, mineMapCount, foreignMapCount, totalMapCount: mineMapCount + foreignMapCount };
}

let _lastVpCountSig = '';
function _scheduleViewportPointsCountRefresh() {
  if (typeof document === 'undefined') return;
  if (_vpPointsRefreshTimer) clearTimeout(_vpPointsRefreshTimer);
  _vpPointsRefreshTimer = setTimeout(() => {
    _vpPointsRefreshTimer = null;
    try {
      const st = store.getState();
      if (!st || st.route !== 'geo') return;
      const vp = computeViewportMapCounts(st);
      const sig = `${vp.totalMapCount}:${(vp.allPlaqueItems || []).map(x => x.id).join(',')}`;
      const pillBtn = document.getElementById('arcPillSpotsBtn');
      if (pillBtn) pillBtn.textContent = `Точки (${vp.totalMapCount})`;
      if (sig === _lastVpCountSig) return;
      _lastVpCountSig = sig;
      if (_arcExpandedPlaqueId === '8.3') {
        if (typeof window !== 'undefined' && typeof window.__KLEV_REFRESH_PLAQUE83_INPLACE__ === 'function') {
          window.__KLEV_REFRESH_PLAQUE83_INPLACE__(false);
        } else {
          const secGeo = document.getElementById('secGeo');
          if (secGeo) render(secGeo);
        }
      }
    } catch (_e) {}
  }, 220);
}
function ensureDynamicYmapFilterStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('klevDynamicYmapFilterStyle')) return;
  const st = document.createElement('style');
  st.id = 'klevDynamicYmapFilterStyle';
  st.textContent = `
    #mapBox[data-ymap-layer="yandex_dark"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.22) brightness(0.88) contrast(1.16) !important;
    }
    #mapBox[data-ymap-layer="yandex_dark"][data-ymap-hydro="1"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.65) brightness(0.90) contrast(1.36) !important;
    }
    #mapBox[data-ymap-layer="yandex_dark"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.15) brightness(0.66) contrast(1.20) !important;
    }
    #mapBox[data-ymap-layer="yandex_dark"][data-ymap-hydro="1"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: invert(0.92) hue-rotate(185deg) saturate(1.55) brightness(0.68) contrast(1.38) !important;
    }
    #mapBox:not([data-ymap-layer="yandex_dark"])[data-ymap-hydro="1"][data-ymap-dim="0"] img.klev-base-tile-layer {
      filter: contrast(1.38) saturate(1.55) brightness(0.96) !important;
    }
    #mapBox:not([data-ymap-layer="yandex_dark"])[data-ymap-hydro="0"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: brightness(0.68) contrast(1.12) saturate(0.90) !important;
    }
    #mapBox:not([data-ymap-layer="yandex_dark"])[data-ymap-hydro="1"][data-ymap-dim="1"] img.klev-base-tile-layer {
      filter: brightness(0.70) contrast(1.42) saturate(1.45) !important;
    }
    #mapBox img.klev-labels-tile-layer {
      filter: drop-shadow(0 1px 2px rgba(0,0,0,0.85)) !important;
    }
  `;
  document.head.appendChild(st);
}
function applyYandexTileFiltersToMap() {
  ensureDynamicYmapFilterStyles();
  if (!mapInstance) return;
  if (typeof mapInstance.getPane === 'function') {
    const tilePane = mapInstance.getPane('tilePane');
    if (tilePane) tilePane.style.filter = '';
  }
  const containerEl = mapInstance._container || (typeof document !== 'undefined' ? document.getElementById('mapBox') : null);
  if (containerEl) {
    const isMobCleanHybrid = isMobileOrTabletMapMode();
    containerEl.setAttribute('data-ymap-hydro', (!isMobCleanHybrid && yandexMapFilters.hydro) ? '1' : '0');
    containerEl.setAttribute('data-ymap-dim', (!isMobCleanHybrid && yandexMapFilters.dim) ? '1' : '0');
    containerEl.setAttribute('data-ymap-layer', currentLayerKey || 'yandex_map');
  }
}
function createSingleResilientTileLayer(layerId, url, fallbacks = [], subdomains = ['1', '2', '3', '4'], attr = '', tileClassName = 'klev-base-tile-layer') {
  const offlineTl = createOfflineAwareLeafletLayer(layerId, url, fallbacks, subdomains, attr, tileClassName);
  if (offlineTl) return offlineTl;
  return L.tileLayer(url, {
    maxZoom: 18,
    subdomains,
    attribution: attr,
    className: tileClassName,
    updateWhenIdle: false,
    updateWhenZooming: false,
    keepBuffer: 4
  });
}
function createResilientTileLayer(layerKey = 'yandex_map') {
  const cfg = MAP_LAYERS[layerKey] || MAP_LAYERS.yandex_map || Object.values(MAP_LAYERS)[0];
  const subs = Array.isArray(cfg.subdomains) ? cfg.subdomains : ['1', '2', '3', '4'];
  const fallbacks = Array.isArray(cfg.fallbacks) ? cfg.fallbacks : [];
  const baseTl = createSingleResilientTileLayer(layerKey, cfg.url, fallbacks, subs, cfg.attr, 'klev-base-tile-layer');
  const needLabelsOverlay = Boolean(cfg.hasLabelsOverlay || (yandexMapFilters.labels && layerKey === 'yandex_sat'));
  if (needLabelsOverlay) {
    const sklUrl = cfg.overlayUrl || 'https://core-renderer-tiles.maps.yandex.net/tiles?l=skl&v=24.10.30-0&x={x}&y={y}&z={z}&scale=2&lang=ru_RU';
    const sklTl = createSingleResilientTileLayer('yandex_skl', sklUrl, [], subs, '', 'klev-labels-tile-layer');
    return L.layerGroup([baseTl, sklTl]);
  }
  return baseTl;
}
function rebuildActiveMapTileLayer() {
  if (!mapInstance) return;
  bumpTileCacheBustSeq(Date.now());
  if (currentTileLayer) {
    try {
      if (typeof currentTileLayer.eachLayer === 'function') {
        currentTileLayer.eachLayer(sub => { try { mapInstance.removeLayer(sub); } catch (_e) {} });
      }
      mapInstance.removeLayer(currentTileLayer);
    } catch (_e) {}
    currentTileLayer = null;
  }
  currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
  applyYandexTileFiltersToMap();
}

function ensureNetworkTileRecoveryBound() {
  if (typeof window === 'undefined' || window.__KLEV_NET_TILE_RECOVERY_BOUND__) return;
  window.__KLEV_NET_TILE_RECOVERY_BOUND__ = true;
  let lastRecoverTs = 0;
  const triggerTileRecoveryIfNeeded = (forceRebuild = false) => {
    if (isOfflineMapTestModeActive() || !mapInstance) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const now = Date.now();
    if (now - lastRecoverTs < 1200) return;
    const hasStuckGridTiles = typeof document !== 'undefined' && Boolean(document.querySelector('img[data-offline-overzoom="grid"]'));
    if (forceRebuild || hasStuckGridTiles) {
      lastRecoverTs = now;
      rebuildActiveMapTileLayer();
    }
  };
  window.addEventListener('online', () => {
    setTimeout(() => triggerTileRecoveryIfNeeded(true), 350);
    setTimeout(() => triggerTileRecoveryIfNeeded(false), 2200);
  });
  if (typeof navigator !== 'undefined' && navigator.connection && typeof navigator.connection.addEventListener === 'function') {
    navigator.connection.addEventListener('change', () => {
      setTimeout(() => triggerTileRecoveryIfNeeded(true), 600);
      setTimeout(() => triggerTileRecoveryIfNeeded(false), 2600);
    });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        setTimeout(() => triggerTileRecoveryIfNeeded(false), 500);
      }
    });
  }
  setInterval(() => {
    if ((typeof document !== 'undefined' && document.hidden) || store.getState().route !== 'geo') return;
    triggerTileRecoveryIfNeeded(false);
  }, 2800);
}
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}
/**
 * Вычисляет мгновенную разведку для любой точки карты (« Что здесь клюёт?»)
 * без изменения домашней локации пользователя в store!
 */
export function inspectWhatBitesHere(lat, lon) {
  const rLat = Math.round(lat * 10000) / 10000;
  const rLon = Math.round(lon * 10000) / 10000;
  const s = store.getState();
  const basinCode = detectBasinByCoords(rLat, rLon);
  const isCoastal = isCoastalInBasin(basinCode, rLat, rLon);
  const settlement = findNearestRussianSettlement(rLat, rLon);
  const waters = getNearestRussianWaters(rLat, rLon, basinCode, isCoastal, 6, 60);
  const primaryWater = waters[0]?.wType || (isCoastal ? 'sea_gulf' : 'small_river');
  const primaryWaterName = waters[0]?.name || WATER_PROFILES[primaryWater]?.shortName || 'Водоём';
  const defDepth = waters[0]?.defDepth || WATER_PROFILES[primaryWater]?.defD || 2.0;
  const ecoregion = getSpotEcoregion(rLat, rLon, basinCode, primaryWater, primaryWaterName);
  const basinName = ecoregion.displayBasinName || BASIN_CONFIGS[basinCode]?.name || 'Водный бассейн РФ';
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || null;
  const radiusTypes = new Set(waters.map(w => w.wType).concat([primaryWater]));
  const hasCooling = primaryWater === 'cooling_reservoir' || radiusTypes.has('cooling_reservoir');
  const isLocalCoastal = Boolean(isCoastal || primaryWater.startsWith('sea') || radiusTypes.has('sea_gulf') || radiusTypes.has('open_sea'));
  const candidateSpecies = FISH_DB.filter(f => {
    if (f.legal === 'redbook') return false;
    return isSpeciesInGeoRange(f, rLat, rLon, basinCode, primaryWater, 60, radiusTypes, isLocalCoastal, hasCooling, primaryWaterName);
  });
  const sigOrder = ecoregion.signatureSpecies || [];
  const sigMap = new Map(sigOrder.map((id, idx) => [id, idx]));
  const scored = candidateSpecies.map(f => {
    const compat = getCompatibleMethods(f, day?.iceState || s.iceState, primaryWater, day?.waterTemp ?? 10);
    const bestMethod = compat[0]?.val || s.method;
    const score = day ? calcDayBest(f, day, bestMethod, primaryWater, defDepth, s.normPress, day.iceState || s.iceState) : 65;
    const sigIdx = sigMap.has(f.id) ? sigMap.get(f.id) : -1;
    const abundanceBonus = sigIdx >= 0 ? Math.max(8, 30 - sigIdx * 2) : -8;
    const isSeaBiotope = primaryWater === 'sea_gulf' || primaryWater === 'open_sea';
    const matchesBiotope = Array.isArray(f.waters) && (
      f.waters.includes(primaryWater) ||
      (isSeaBiotope && (f.habitat === 'sea' || f.waters.includes('sea_gulf') || f.waters.includes('open_sea')))
    );
    const directWaterBonus = matchesBiotope ? 10 : -6;
    const legalAdjust = (f.legal === 'license' && (sigIdx < 0 || sigIdx > 4)) ? -6 : 0;
    return {
      fish: f,
      score,
      rankScore: score + abundanceBonus + directWaterBonus + legalAdjust,
      methodText: compat[0]?.text || 'Спиннинг / Поплавок'
    };
  }).sort((a, b) => b.rankScore - a.rankScore);
  inspectedPoint = {
    lat: rLat,
    lon: rLon,
    basinCode,
    basinName,
    isCoastal,
    settlementLabel: settlement ? `${settlement.name} (${settlement.distKm} км)` : `${rLat.toFixed(2)}°N, ${rLon.toFixed(2)}°E`,
    waters,
    primaryWater,
    primaryWaterName,
    defDepth,
    topSpecies: scored.slice(0, 6)
  };
  triggerHaptic('selection');
  return inspectedPoint;
}
export function clearTemporaryMapSpot() {
  _arcPickedSpot = null;
  _arcPickedSpotSheetOpen = false;
  if (_arcPickedSpotMarker && mapInstance) {
    try { mapInstance.removeLayer(_arcPickedSpotMarker); } catch (_e) {}
  }
  _arcPickedSpotMarker = null;
  if (_map3dCtrl && typeof _map3dCtrl.setPickedSpot === 'function') {
    try { _map3dCtrl.setPickedSpot(null); } catch (_e3) {}
  }
  if (typeof document !== 'undefined') {
    const sheet = document.getElementById('arcPickedSpotSheet');
    if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
    const clearBtn = document.getElementById('arcBtnClearPickedSpot');
    if (clearBtn) clearBtn.style.display = 'none';
    if (document.getElementById('klevArcMapStage')) return;
  }
  const secGeo = document.getElementById('secGeo');
  if (secGeo) render(secGeo);
}

async function selectTemporaryMapSpot(lat, lon) {
  const rLat = Math.round(Number(lat) * 1000000) / 1000000;
  const rLon = Math.round(Number(lon) * 1000000) / 1000000;
  if (!Number.isFinite(rLat) || !Number.isFinite(rLon)) return;

  // 1. Поиск ближайшего водоёма в базе с известными координатами
  const st = store.getState();
  const knownWaters = Array.isArray(st.nearbyWaters) ? st.nearbyWaters : [];
  let matchedWater = null;
  for (const w of knownWaters) {
    const wLat = Number(w.lat);
    const wLon = Number(w.lon);
    if (Number.isFinite(wLat) && Number.isFinite(wLon)) {
      const distKm = calcHaversineKm(rLat, rLon, wLat, wLon);
      const maxRad = Number(w.radiusKm || 1.2);
      if (distKm <= Math.max(0.8, maxRad) && (!matchedWater || distKm < matchedWater.distKm)) {
        matchedWater = { name: w.name, wType: w.wType, distKm };
      }
    }
  }
  const nearSettle = findNearestRussianSettlement(rLat, rLon);

  _arcPickedSpot = {
    lat: rLat,
    lon: rLon,
    title: matchedWater ? matchedWater.name : (nearSettle ? nearSettle.name : 'Выбранная точка'),
    subtitle: matchedWater
      ? `${WATER_PROFILES[matchedWater.wType]?.shortName || 'Водоём'} • ${nearSettle ? nearSettle.admin1 : ''}`.replace(/ • $/, '')
      : (nearSettle ? `${nearSettle.admin1} • Поиск адреса...` : 'Определение адреса...'),
    waterName: matchedWater ? matchedWater.name : '',
    loading: true
  };
  _arcPickedSpotSheetOpen = true;
  safeModuleRun('geo:spotPick', () => {
    events.emit(KLEV_EVENTS.GEO_SPOT_PICKED, {
      lat: rLat,
      lon: rLon,
      title: _arcPickedSpot.title,
      waterName: _arcPickedSpot.waterName,
      loading: true
    });
  });

  if (mapInstance && typeof L !== 'undefined') {
    if (_arcPickedSpotMarker) {
      try { mapInstance.removeLayer(_arcPickedSpotMarker); } catch (_e) {}
    }
    _arcPickedSpotMarker = L.marker([rLat, rLon], {
      zIndexOffset: 2600,
      icon: L.divIcon({
        className: 'klev-picked-spot-pin',
        html: `<div class="klev-map-pin-rot-inner" style="width:28px;height:28px;transform-origin:14px 27px;display:flex;align-items:center;justify-content:center;transform:rotate(${Math.round(-_mapRotCur)}deg);"><svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#ef4444" stroke="#ffffff" stroke-width="1.8"/><circle cx="12" cy="9" r="2.8" fill="#ffffff"/></svg></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 27]
      })
    }).addTo(mapInstance);
  }

  if (_map3dCtrl && _map3dCtrl.isActive() && typeof _map3dCtrl.setPickedSpot === 'function') {
    try { _map3dCtrl.setPickedSpot({ lat: rLat, lon: rLon }); } catch (_e3) {}
  }

  const secGeo = document.getElementById('secGeo');
  if (secGeo) render(secGeo);

  // 2. Обратный геокодинг: район, город, часть города, улица или водный объект
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?lat=${rLat}&lon=${rLon}&format=json&addressdetails=1&zoom=16&accept-language=ru`;
    const nom = await fetchWithTimeout(nomUrl, 4500, { headers: { 'Accept-Language': 'ru' } });
    if (!_arcPickedSpot || Math.abs(_arcPickedSpot.lat - rLat) > 0.0001 || Math.abs(_arcPickedSpot.lon - rLon) > 0.0001) return;
    if (nom && nom.address) {
      const a = nom.address;
      const waterObj = a.water || a.river || a.stream || a.lake || a.reservoir || '';
      const district = a.county || a.state_district || a.municipality || '';
      const city = a.city || a.town || a.village || a.hamlet || '';
      const suburb = a.suburb || a.city_district || a.neighbourhood || a.quarter || '';
      const road = a.road ? `${a.road}${a.house_number ? ', ' + a.house_number : ''}` : '';
      const titleParts = [];
      if (matchedWater?.name || waterObj) titleParts.push(matchedWater?.name || waterObj);
      else if (road) titleParts.push(road);
      else if (suburb) titleParts.push(suburb);
      else if (city) titleParts.push(city);
      else if (district) titleParts.push(district);

      const subParts = [district, city, suburb, road].filter((x, idx, arr) => x && arr.indexOf(x) === idx && x !== titleParts[0]);
      _arcPickedSpot = {
        ..._arcPickedSpot,
        title: titleParts[0] || _arcPickedSpot.title,
        subtitle: subParts.join(' • ') || _arcPickedSpot.subtitle,
        waterName: matchedWater?.name || waterObj || '',
        loading: false
      };
      safeModuleRun('geo:spotPick', () => {
        events.emit(KLEV_EVENTS.GEO_SPOT_PICKED, {
          lat: rLat,
          lon: rLon,
          title: _arcPickedSpot.title,
          waterName: _arcPickedSpot.waterName,
          loading: false
        });
      });
      const el = document.getElementById('secGeo');
      if (el) render(el);
    }
  } catch (_e) {
    if (_arcPickedSpot) {
      _arcPickedSpot.loading = false;
      const el = document.getElementById('secGeo');
      if (el) render(el);
    }
  }
}

function _syncMap3dCamera(lat, lon, targetZoom = null, animate = true) {
  if (!_isMap3dActive() || !_map3dCtrl || typeof _map3dCtrl.setCenterZoom !== 'function') return;
  const rLat = Number(lat);
  const rLon = Number(lon);
  if (!Number.isFinite(rLat) || !Number.isFinite(rLon)) return;
  const z3d = Number.isFinite(targetZoom)
    ? clamp(targetZoom, 5, 16)
    : clamp(_getActiveMapZoom() || 11.5, 5, 16);
  try {
    _map3dCtrl.setCenterZoom(rLat, rLon, z3d, animate, animate ? { duration: 750 } : {});
  } catch (_e) {}
}

export async function setLocation(lat, lon, skipReverseGeo = false, targetZoomOverride = null) {
  const rLat = Math.round(Number(lat) * 1000000) / 1000000;
  const rLon = Math.round(Number(lon) * 1000000) / 1000000;
  _lastMapStoreCoordKey = `${rLat.toFixed(4)}_${rLon.toFixed(4)}`;
  store.dispatch({
    type: 'SET_LOCATION',
    payload: { lat: rLat, lon: rLon, hasUserLocation: true }
  });
  if (mapInstance) {
    try {
      const curC = typeof mapInstance.getCenter === 'function' ? mapInstance.getCenter() : null;
      if (curC && calcHaversineKm(curC.lat, curC.lng, rLat, rLon) > 0.3) {
        _focusedCircleId = null;
        if (typeof mapInstance.closePopup === 'function') mapInstance.closePopup();
      }
    } catch (_e) {}
    const z = Number.isFinite(targetZoomOverride)
      ? clamp(targetZoomOverride, 6, 18)
      : clamp(mapInstance.getZoom() || 13, 6, 18);
    if (isMobileOrTabletMapMode()) {
      if (mapMarker) {
        try { mapInstance.removeLayer(mapMarker); } catch (_e) {}
        mapMarker = null;
      }
      try { mapInstance.setView([rLat, rLon], z, { animate: false }); } catch (_e) {}
    } else if (mapMarker) {
      mapMarker.setLatLng([rLat, rLon]);
      mapInstance.setView([rLat, rLon], z);
    }
  }
  _syncMap3dCamera(rLat, rLon, Number.isFinite(targetZoomOverride) ? targetZoomOverride : null, true);
  const st = store.getState();
  const prof = WATER_PROFILES[st.water] || WATER_PROFILES.small_river;
  if (st.depth < prof.minD || st.depth > prof.maxD) {
    store.dispatch({ type: 'SET_DEPTH', payload: prof.defD });
  }
  safeModuleRun('geo:location', () => {
    events.emit('location:changed', { lat: rLat, lon: rLon, basinCode: st.basinCode, isCoastal: st.isCoastal });
    events.emit(KLEV_EVENTS.GEO_LOCATION_CHANGED, { lat: rLat, lon: rLon, basinCode: st.basinCode, isCoastal: st.isCoastal });
  });
  if (!skipReverseGeo) {
    resolveReverseGeocode(rLat, rLon);
  }
  getNearbyWatersAndPlaces(rLat, rLon, st.waterRadiusKm || 50);
  const lastWLat = Number(window.__KLEV_LAST_WEATHER_FETCH_LAT__);
  const lastWLon = Number(window.__KLEV_LAST_WEATHER_FETCH_LON__);
  const distFromLastWeatherKm = (Number.isFinite(lastWLat) && Number.isFinite(lastWLon))
    ? calcHaversineKm(rLat, rLon, lastWLat, lastWLon)
    : 9999;
  // При переключении местоположения автоматически запрашиваем актуальную погоду и сводку meteoinfo.ru по новой точке
  if (distFromLastWeatherKm > 0.3 || !Array.isArray(st.weatherDays) || st.weatherDays.length === 0) {
    window.__KLEV_LAST_WEATHER_FETCH_LAT__ = rLat;
    window.__KLEV_LAST_WEATHER_FETCH_LON__ = rLon;
    await fetchWeather(rLat, rLon, true);
  } else {
    await fetchWeather(rLat, rLon, false);
  }
}
const GEO_DENIED_LS_KEY = 'klev_pro_geo_denied_v1';
const GEO_AUTO_PROMPTED_SS_KEY = 'klev_pro_geo_auto_prompted_v1';

function _isGeoCoordsInsideRu(latVal, lonVal) {
  const la = Number(latVal), lo = Number(lonVal);
  return Number.isFinite(la) && Number.isFinite(lo) && la >= 41.0 && la <= 82.5 && (lo >= 19.0 || lo <= -168.5);
}

function _isGeoPermissionDeniedStored() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(GEO_DENIED_LS_KEY) === '1') return true;
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(GEO_DENIED_LS_KEY) === '1') return true;
  } catch (_e) {}
  return false;
}

function _markGeoPermissionDenied() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(GEO_DENIED_LS_KEY, '1');
  } catch (_e) {}
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(GEO_DENIED_LS_KEY, '1');
  } catch (_e) {}
}

function _clearGeoPermissionDenied() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(GEO_DENIED_LS_KEY);
  } catch (_e) {}
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(GEO_DENIED_LS_KEY);
  } catch (_e) {}
}

async function _isGeolocationPermissionDeniedAsync() {
  try {
    if (typeof navigator !== 'undefined' && navigator.permissions && typeof navigator.permissions.query === 'function') {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      if (status && status.state === 'denied') {
        _markGeoPermissionDenied();
        return true;
      }
    }
  } catch (_e) {}
  return false;
}

function _hasSavedUserLocation(stateObj) {
  const st = stateObj || store.getState();
  if (st && st.hasUserLocation && _isGeoCoordsInsideRu(st.lat, st.lon)) {
    return true;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('klev_pro_state_v2.0');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.hasUserLocation && _isGeoCoordsInsideRu(parsed.lat, parsed.lon)) {
          return true;
        }
      }
    }
  } catch (_e) {}
  return false;
}

export async function autoDetectStartupLocation() {
  if (typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__) return;
  const s = store.getState();
  const isInsideRu = _isGeoCoordsInsideRu;
  if (!isInsideRu(s.lat, s.lon) || /glenview|chicago|illinois|frankfurt|amsterdam|helsinki/i.test(String(s.locLabel || ''))) {
    const fid = String(s?.userProfile?.fisherId || '').toUpperCase();
    const isReg89 = fid.startsWith('FP_89') || !fid;
    setLocation(isReg89 ? 66.0833 : 55.7558, isReg89 ? 76.6800 : 37.6173, { fallbackCity: isReg89 ? 'Новый Уренгой' : 'Москва' });
  }
  const stCur = store.getState();
  const weatherStale = !Array.isArray(stCur.weatherDays) || stCur.weatherDays.length === 0 || (Date.now() - (Number(stCur.lastWeatherSyncTs) || 0)) > 1800000;
  const hasSavedLoc = _hasSavedUserLocation(s);

  // Если локация пользователя уже сохранена — не вызываем системный GPS автоматически при старте
  if (hasSavedLoc) {
    if (weatherStale && Number.isFinite(stCur.lat) && Number.isFinite(stCur.lon)) {
      fetchWeather(stCur.lat, stCur.lon, true);
    }
    return;
  }

  const isTma = _isInsideTelegramMiniAppEnv();
  let alreadyPromptedThisSession = false;
  try {
    if (typeof sessionStorage !== 'undefined') {
      alreadyPromptedThisSession = sessionStorage.getItem(GEO_AUTO_PROMPTED_SS_KEY) === '1';
    }
  } catch (_e) {}

  const deniedStored = _isGeoPermissionDeniedStored();
  const deniedPerm = !deniedStored ? await _isGeolocationPermissionDeniedAsync() : true;
  const skipAutoGps = deniedStored || deniedPerm || (isTma && alreadyPromptedThisSession);

  if (typeof navigator !== 'undefined' && navigator.geolocation && !skipAutoGps) {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(GEO_AUTO_PROMPTED_SS_KEY, '1');
      }
    } catch (_e) {}
    navigator.geolocation.getCurrentPosition(
      pos => {
        const gLat = Number(pos.coords.latitude);
        const gLon = Number(pos.coords.longitude);
        if (!isInsideRu(gLat, gLon)) {
          const stNowVpn = store.getState();
          if (weatherStale && Number.isFinite(stNowVpn.lat) && Number.isFinite(stNowVpn.lon)) {
            fetchWeather(stNowVpn.lat, stNowVpn.lon, true);
          }
          return;
        }
        if (typeof window !== 'undefined') window.__KLEV_STARTUP_GPS_SYNCED__ = true;
        _updateLiveGpsTelemetryFromPosition(pos);
        if (typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__) return;
        const stNow = store.getState();
        const movedKm = (Number.isFinite(stNow.lat) && Number.isFinite(stNow.lon))
          ? calcHaversineKm(stNow.lat, stNow.lon, gLat, gLon)
          : 9999;
        if (!stNow.hasUserLocation || movedKm > 0.35) {
          setLocation(gLat, gLon);
        } else if (weatherStale) {
          fetchWeather(stNow.lat, stNow.lon, true);
        }
      },
      async (err) => {
        if (err && err.code === 1) {
          _markGeoPermissionDenied();
        }
        if (typeof window !== 'undefined' && window.__KLEV_MANUAL_LOC_SESSION__) return;
        const stNow = store.getState();
        if (!stNow.hasUserLocation) {
          const ipLoc = await locateByIpFallback().catch(() => null);
          if (ipLoc && Number.isFinite(ipLoc.lat) && Number.isFinite(ipLoc.lon)) {
            await setLocation(ipLoc.lat, ipLoc.lon);
            return;
          }
        }
        if (weatherStale && Number.isFinite(stNow.lat) && Number.isFinite(stNow.lon)) {
          fetchWeather(stNow.lat, stNow.lon, true);
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  } else {
    if (!stCur.hasUserLocation) {
      const ipLoc = await locateByIpFallback().catch(() => null);
      if (ipLoc && Number.isFinite(ipLoc.lat) && Number.isFinite(ipLoc.lon)) {
        await setLocation(ipLoc.lat, ipLoc.lon);
        return;
      }
    }
    if (weatherStale && Number.isFinite(stCur.lat) && Number.isFinite(stCur.lon)) {
      fetchWeather(stCur.lat, stCur.lon, true);
    }
  }
}
export async function locateByIpFallback() {
  const providers = [
    {
      url: 'https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=ru',
      parse: d => (d && Number.isFinite(d.latitude) && Number.isFinite(d.longitude))
        ? { lat: d.latitude, lon: d.longitude, city: d.city || d.locality || d.principalSubdivision, region: d.principalSubdivision }
        : null
    },
    {
      url: 'https://ipwho.is/?lang=ru',
      parse: d => (d && d.success !== false && Number.isFinite(d.latitude) && Number.isFinite(d.longitude))
        ? { lat: d.latitude, lon: d.longitude, city: d.city, region: d.region }
        : null
    },
    {
      url: 'https://freeipapi.com/api/json',
      parse: d => (d && Number.isFinite(d.latitude) && Number.isFinite(d.longitude))
        ? { lat: d.latitude, lon: d.longitude, city: d.cityName, region: d.regionName }
        : null
    },
    {
      url: 'https://get.geojs.io/v1/ip/geo.json',
      parse: d => (d && d.latitude && d.longitude)
        ? { lat: parseFloat(d.latitude), lon: parseFloat(d.longitude), city: d.city, region: d.region }
        : null
    }
  ];
  for (const p of providers) {
    try {
      const raw = await fetchWithTimeout(p.url, 4200);
      const res = p.parse(raw);
      if (res && Number.isFinite(res.lat) && Number.isFinite(res.lon)) {
        const la = Number(res.lat), lo = Number(res.lon);
        const inRu = la >= 41.0 && la <= 82.5 && (lo >= 19.0 || lo <= -168.5);
        if (inRu && !/glenview|chicago|illinois|frankfurt|amsterdam|helsinki/i.test(String(res.city || ''))) {
          return res;
        }
      }
    } catch (e) {}
  }
  return null;
}
export async function detectUserPosition() {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos1 = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 5500,
          maximumAge: 180000
        });
      });
      if (pos1 && pos1.coords && Number.isFinite(pos1.coords.latitude)) {
        return {
          lat: pos1.coords.latitude,
          lon: pos1.coords.longitude,
          source: 'gps',
          permissionDenied: false
        };
      }
    } catch (err1) {
      const denied1 = Boolean(err1 && err1.code === 1);
      if (!denied1) {
        try {
          const pos2 = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: false,
              timeout: 6000,
              maximumAge: 600000
            });
          });
          if (pos2 && pos2.coords && Number.isFinite(pos2.coords.latitude)) {
            return {
              lat: pos2.coords.latitude,
              lon: pos2.coords.longitude,
              source: 'network',
              permissionDenied: false
            };
          }
        } catch (err2) {}
      }
      const ipGeo = await locateByIpFallback();
      if (ipGeo) {
        return {
          lat: ipGeo.lat,
          lon: ipGeo.lon,
          city: ipGeo.city,
          region: ipGeo.region,
          source: 'ip',
          permissionDenied: denied1
        };
      }
      return { lat: null, lon: null, source: 'failed', permissionDenied: denied1 };
    }
  }
  const ipGeo = await locateByIpFallback();
  if (ipGeo) {
    return {
      lat: ipGeo.lat,
      lon: ipGeo.lon,
      city: ipGeo.city,
      region: ipGeo.region,
      source: 'ip',
      permissionDenied: false
    };
  }
  return { lat: null, lon: null, source: 'failed', permissionDenied: false };
}
export async function resolveReverseGeocode(lat, lon) {
  const nearest = findNearestRussianSettlement(lat, lon);
  if (nearest && nearest.distKm <= 65) {
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: nearest.admin1,
        locAdmin2: nearest.name,
        locLabel: nearest.label
      }
    });
    if (nearest.distKm <= 16) {
      return;
    }
  }
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1&zoom=12&accept-language=ru`;
    const nom = await fetchWithTimeout(nomUrl, 4800, { headers: { 'Accept-Language': 'ru' } });
    if (nom && nom.address) {
      const a = nom.address;
      const city = a.city || a.town || a.village || a.hamlet || a.municipality || a.county || nom.name || '';
      const reg = a.state || a.region || nearest?.admin1 || '';
      if (city || reg) {
        store.dispatch({
          type: 'SET_LOCATION_LABELS',
          payload: {
            locCountry: a.country || 'Россия',
            locAdmin1: reg,
            locAdmin2: city,
            locLabel: city || reg
          }
        });
        return;
      }
    }
  } catch (e) {}
  try {
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ru`;
    const data = await fetchWithTimeout(bdcUrl, 4500);
    if (data && (data.city || data.locality || data.principalSubdivision)) {
      const city = data.city || data.locality || data.principalSubdivision;
      store.dispatch({
        type: 'SET_LOCATION_LABELS',
        payload: {
          locCountry: data.countryName || 'Россия',
          locAdmin1: data.principalSubdivision || nearest?.admin1 || '',
          locAdmin2: city,
          locLabel: city
        }
      });
      return;
    }
  } catch (e) {}
  if (!nearest) {
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: `${lat.toFixed(2)}°N`,
        locAdmin2: `${lon.toFixed(2)}°E`,
        locLabel: `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`
      }
    });
  }
}
const REFINED_WATERS_CACHE_KEY = 'klev_refined_waters_v1';
function loadRefinedWaterCoordsMap() {
  try {
    if (typeof localStorage === 'undefined') return {};
    return JSON.parse(localStorage.getItem(REFINED_WATERS_CACHE_KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}
function saveRefinedWaterCoords(waterName, lat, lon) {
  try {
    if (typeof localStorage === 'undefined' || !waterName) return;
    const map = loadRefinedWaterCoordsMap();
    map[waterName.toLowerCase()] = { lat: Number(lat), lon: Number(lon), ts: Date.now() };
    localStorage.setItem(REFINED_WATERS_CACHE_KEY, JSON.stringify(map));
  } catch (e) {}
}
function hasHighPrecisionCoords(lat, lon) {
  const latDec = (String(lat).split('.')[1] || '').length;
  const lonDec = (String(lon).split('.')[1] || '').length;
  return latDec >= 4 || lonDec >= 4;
}
async function resolveExactWaterCoordinates(waterObj, rawQuery = '') {
  if (!waterObj) return { lat: 0, lon: 0 };
  const cacheKey = (waterObj.name || waterObj.cleanName || '').toLowerCase();
  const refinedMap = loadRefinedWaterCoordsMap();
  if (cacheKey && refinedMap[cacheKey] && Number.isFinite(refinedMap[cacheKey].lat) && Number.isFinite(refinedMap[cacheKey].lon)) {
    return { lat: refinedMap[cacheKey].lat, lon: refinedMap[cacheKey].lon };
  }
  if (hasHighPrecisionCoords(waterObj.lat, waterObj.lon) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return { lat: waterObj.lat, lon: waterObj.lon };
  }
  try {
    const dLat = 0.85;
    const dLon = 1.6;
    const viewbox = `${(waterObj.lon - dLon).toFixed(3)},${(waterObj.lat + dLat).toFixed(3)},${(waterObj.lon + dLon).toFixed(3)},${(waterObj.lat - dLat).toFixed(3)}`;
    const qStr = waterObj.cleanName || rawQuery;
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(qStr)}&format=json&viewbox=${viewbox}&bounded=0&limit=6&accept-language=ru`;
    const nomData = await fetchWithTimeout(nomUrl, 3200, { headers: { 'Accept-Language': 'ru' } });
    if (Array.isArray(nomData) && nomData.length > 0) {
      const waterHit = nomData.find(it => {
        if (!it) return false;
        const pLat = parseFloat(it.lat);
        const pLon = parseFloat(it.lon);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return false;
        const dist = calcHaversineKm(waterObj.lat, waterObj.lon, pLat, pLon);
        if (dist > 65) return false;
        return (
          it.class === 'waterway' ||
          it.class === 'natural' ||
          /^(river|stream|canal|water|lake|reservoir|bay|strait|pond|oxbow|wetland)$/i.test(String(it.type || ''))
        );
      });
      if (waterHit) {
        const exLat = parseFloat(waterHit.lat);
        const exLon = parseFloat(waterHit.lon);
        waterObj.lat = exLat;
        waterObj.lon = exLon;
        saveRefinedWaterCoords(cacheKey, exLat, exLon);
        return { lat: exLat, lon: exLon };
      }
    }
  } catch (e) {}
  return { lat: waterObj.lat, lon: waterObj.lon };
}

export async function searchPlaceByQuery(query) {
  const q = (query || '').trim();
  if (!q) return;
  const qLower = q.toLowerCase().replace(/ё/g, 'е');
  const qClean = qLower.replace(/^(река|р\.|озеро|оз\.|водохранилище|вдхр\.|поселок|пгт|село|с\.|город|г\.)\s+/i, '').trim();
  const isExplicitWaterQuery = /(?:^|\s)(озеро|оз|река|р|вдхр|водохранилище|карьер|губа|залив|лиман|сор|протока|старица)(?=\s|$)/i.test(qLower);
  const matchedWater = (qClean.length >= 2) ? (
    RUSSIA_WATERS.find(w => {
      const wn = w.name.toLowerCase().replace(/ё/g, 'е');
      const wc = w.cleanName.toLowerCase().replace(/ё/g, 'е');
      const wcNoPrefix = wc.replace(/^(река|озеро|водохранилище|вдхр\.|губа|залив)\s+/i, '').trim();
      return wc === qLower || wc === qClean || wcNoPrefix === qClean || wn === qLower;
    }) ||
    RUSSIA_WATERS.find(w => {
      const wn = w.name.toLowerCase().replace(/ё/g, 'е');
      const wc = w.cleanName.toLowerCase().replace(/ё/g, 'е');
      return wn.includes(qClean) || wc.includes(qClean) || qLower.includes(wc);
    })
  ) : null;

  const exactCityMatch = !isExplicitWaterQuery ? (
    RUSSIA_CITIES.find(c => {
      const cn = c.name.toLowerCase().replace(/ё/g, 'е');
      if (cn.includes('озеро ') || cn.includes('оз.')) return false;
      const cnBase = cn.split('(')[0].replace(/^(поселок|пгт|село|с\.|город|г\.)\s+/i, '').trim();
      return cn === qLower || cn === qClean || cnBase === qLower || cnBase === qClean;
    }) ||
    RUSSIA_CITIES.find(c => {
      const cn = c.name.toLowerCase().replace(/ё/g, 'е');
      if (cn.includes('озеро ') || cn.includes('оз.')) return false;
      const cnBase = cn.split('(')[0].trim();
      return qClean.length >= 3 && (cnBase.startsWith(qClean) || qClean.endsWith(cnBase));
    })
  ) : null;

  if (matchedWater && (isExplicitWaterQuery || !exactCityMatch)) {
    const exactCoords = await resolveExactWaterCoordinates(matchedWater, q);
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: matchedWater.region,
        locAdmin2: matchedWater.cleanName,
        locLabel: matchedWater.region
      }
    });
    store.dispatch({
      type: 'SET_WATER',
      payload: {
        water: matchedWater.wType,
        depth: matchedWater.defDepth,
        selectedWaterName: matchedWater.cleanName
      }
    });
    showToast(`Выбран водоём: ${matchedWater.name} (${exactCoords.lat.toFixed(4)}°N, ${exactCoords.lon.toFixed(4)}°E)`, 'good');
    await setLocation(exactCoords.lat, exactCoords.lon, true, 12);
    return;
  }

  const matchedCity = exactCityMatch || RUSSIA_CITIES.find(c => {
    const cn = c.name.toLowerCase().replace(/ё/g, 'е');
    const ca = (c.admin1 || '').toLowerCase().replace(/ё/g, 'е');
    const full = `${cn} ${ca}`;
    const words = qClean.split(/\s+/).filter(w => w.length >= 2);
    return words.length > 0 && words.every(w => full.includes(w));
  }) || RUSSIA_CITIES.find(c => {
    const cn = c.name.toLowerCase().replace(/ё/g, 'е');
    return cn.includes(qClean) || qClean.includes(cn.split('(')[0].trim());
  });
  if (matchedCity) {
    const nearW = getNearestRussianWaters(matchedCity.lat, matchedCity.lon, detectBasinByCoords(matchedCity.lat, matchedCity.lon), false, 5, 80);
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: {
        locCountry: 'Россия',
        locAdmin1: matchedCity.admin1,
        locAdmin2: matchedCity.name,
        locLabel: matchedCity.name
      }
    });
    if (nearW && nearW[0]) {
      store.dispatch({
        type: 'SET_WATER',
        payload: {
          water: nearW[0].wType || 'big_river',
          depth: nearW[0].defDepth || 3.0,
          selectedWaterName: nearW[0].name || matchedCity.name
        }
      });
    }
    showToast(`Переход к населённому пункту: ${matchedCity.name}`, 'good');
    await setLocation(matchedCity.lat, matchedCity.lon, true, 11);
    return;
  }
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=5&accept-language=ru`;
    const nomData = await fetchWithTimeout(nomUrl, 5500, { headers: { 'Accept-Language': 'ru' } });
    if (Array.isArray(nomData) && nomData.length > 0) {
      const waterHit = nomData.find(it =>
        it && (
          it.class === 'waterway' ||
          it.class === 'natural' ||
          /^(river|stream|canal|water|lake|reservoir|bay|strait|pond|oxbow|wetland)$/i.test(String(it.type || ''))
        )
      );
      const p = (isExplicitWaterQuery && waterHit) ? waterHit : (waterHit || nomData[0]);
      const pLat = parseFloat(p.lat);
      const pLon = parseFloat(p.lon);
      const addr = p.address || {};
      const regionName = addr.state || addr.region || addr.county || '';
      const rawTitle = p.name || (p.display_name ? p.display_name.split(',')[0].trim() : q);
      const isWaterResult = Boolean(waterHit && p === waterHit) || isExplicitWaterQuery;
      if (isWaterResult && Number.isFinite(pLat) && Number.isFinite(pLon)) {
        const basinCode = detectBasinByCoords(pLat, pLon);
        const isCoast = isCoastalInBasin(basinCode, pLat, pLon);
        const { wType, typeTag } = classifyOsmWaterElement({ tags: { waterway: p.type, water: p.type, natural: p.type } }, rawTitle, isCoast);
        const defDepth = WATER_PROFILES[wType]?.defD || 2.0;
        const nearSettlement = findNearestRussianSettlement(pLat, pLon);
        const cityLbl = addr.city || addr.town || addr.village || nearSettlement?.name || rawTitle;
        await setLocation(pLat, pLon, true, 12);
        store.dispatch({
          type: 'SET_LOCATION_LABELS',
          payload: {
            locCountry: addr.country || 'Россия',
            locAdmin1: regionName || nearSettlement?.admin1 || '',
            locAdmin2: rawTitle,
            locLabel: cityLbl
          }
        });
        store.dispatch({
          type: 'SET_WATER',
          payload: {
            water: wType,
            depth: defDepth,
            selectedWaterName: rawTitle
          }
        });
        const curWaters = store.getState().nearbyWaters || [];
        const customWaterEntry = {
          name: rawTitle,
          label: `${String(rawTitle || '').replace(/\s*\[[^\]]*\]/g, '').trim()} • 0 км`,
          wType,
          typeTag,
          defDepth,
          distKm: 0,
          lat: pLat,
          lon: pLon,
          isCurated: true
        };
        store.dispatch({
          type: 'SET_NEARBY_WATERS',
          payload: [customWaterEntry, ...curWaters.filter(w => (w.name || '').toLowerCase() !== rawTitle.toLowerCase())].slice(0, 42)
        });
        showToast(`Выбран водоём: ${rawTitle} (${typeTag}) • Ихтиобаза обновлена`, 'good');
        return;
      }
      const city = addr.city || addr.town || addr.village || addr.county || rawTitle || q;
      store.dispatch({
        type: 'SET_LOCATION_LABELS',
        payload: {
          locCountry: addr.country || 'Россия',
          locAdmin1: regionName,
          locAdmin2: city,
          locLabel: rawTitle || city
        }
      });
      await setLocation(pLat, pLon, true);
      return;
    }
  } catch (e) {}
  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=ru&format=json`;
    const omData = await fetchWithTimeout(omUrl, 5500);
    if (omData && omData.results && omData.results.length > 0) {
      const p = omData.results[0];
      store.dispatch({
        type: 'SET_LOCATION_LABELS',
        payload: {
          locCountry: p.country || 'Россия',
          locAdmin1: p.admin1 || '',
          locAdmin2: p.admin2 || p.name,
          locLabel: p.name
        }
      });
      await setLocation(p.latitude, p.longitude, true);
      return;
    }
    showToast('Водоём или населённый пункт не найден', 'bad');
  } catch (e) {
    showToast('Слабый сигнал сети при поиске. Укажите точку на карте.', 'bad');
  }
}
export function requestGPS(container) {
  _clearGeoPermissionDenied();
  if (!navigator.geolocation) {
    inlineGpsHint = 'Геолокация не поддерживается браузером. Определяем регион по сети...';
    if (store.getState().route !== 'geo') mapOpen = true;
    render(container);
    locateByIpFallback().then(ipGeo => {
      if (ipGeo) {
        inlineGpsHint = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Координаты определены по сети (${ipGeo.city || 'ваш регион'}). Для точного выбора укажите водоём на карте.`;
        setLocation(ipGeo.lat, ipGeo.lon);
      }
      render(container);
    });
    return;
  }
  inlineGpsHint = 'Опрос спутников GPS и датчиков геолокации...';
  render(container);
  const handleDeniedOrFailed = async (isPermissionDenied) => {
    if (isPermissionDenied) {
      _markGeoPermissionDenied();
    }
    const ipGeo = await locateByIpFallback();
    if (ipGeo) {
      const near = findNearestRussianSettlement(ipGeo.lat, ipGeo.lon);
      const cityTitle = near && near.distKm <= 35 ? near.name : (ipGeo.city || 'ваш регион');
      inlineGpsHint = isPermissionDenied
        ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> В браузере запрещён доступ к GPS (определён город по сети: ${cityTitle}). Чтобы включить точный GPS, нажмите на значок <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.8"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>/<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z" stroke="currentColor" stroke-width="1.6"/></svg> слева от адреса klevpro.ru в строке браузера и разрешите «Геоданные», либо выберите водоём на карте.`
        : `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Спутники GPS недоступны в помещении — точка установлена по сети (${cityTitle}). Вы можете уточнить водоём кликом на карте.`;
      await setLocation(ipGeo.lat, ipGeo.lon);
    } else {
      inlineGpsHint = isPermissionDenied
        ? 'Доступ к GPS отклонён в настройках браузера. Нажмите на значок <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.8"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>/<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z" stroke="currentColor" stroke-width="1.6"/></svg> слева от адреса сайта и разрешите «Геоданные», либо выберите город в поиске / точку на карте.'
        : 'Слабый сигнал GPS. Выберите населённый пункт в поиске или укажите точку на карте.';
    }
    if (store.getState().route !== 'geo') mapOpen = true;
    render(container);
  };
  navigator.geolocation.getCurrentPosition(
    pos => {
      inlineGpsHint = '';
      _updateLiveGpsTelemetryFromPosition(pos);
      setLocation(pos.coords.latitude, pos.coords.longitude);
    },
    err => {
      if (err.code !== 1) {
        inlineGpsHint = 'Поиск координат по сотовой сети и Wi-Fi...';
        render(container);
        navigator.geolocation.getCurrentPosition(
          pos2 => {
            inlineGpsHint = '';
            _updateLiveGpsTelemetryFromPosition(pos2);
            setLocation(pos2.coords.latitude, pos2.coords.longitude);
          },
          err2 => {
            handleDeniedOrFailed(err2.code === 1);
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
        );
      } else {
        handleDeniedOrFailed(true);
      }
    },
    { enableHighAccuracy: true, timeout: 7500, maximumAge: 180000 }
  );
}
export async function getNearbyWatersAndPlaces(lat, lon, customRadiusKm = null, offlineOnly = false) {
  const s = store.getState();
  const radiusKm = Number.isFinite(customRadiusKm) ? customRadiusKm : (s.waterRadiusKm || 50);
  const radiusMeters = Math.min(120000, Math.max(20000, Math.round(radiusKm * 1000)));
  const reqId = ++activeOverpassReqId;
  const offlineWaters = getNearestRussianWaters(lat, lon, s.basinCode, s.isCoastal, 36, radiusKm);
  const offlinePlaces = getNearestRussianSettlements(lat, lon, 24, Math.max(150, radiusKm));
  store.dispatch({ type: 'SET_NEARBY_WATERS', payload: offlineWaters });
  store.dispatch({ type: 'SET_NEARBY_PLACES', payload: offlinePlaces });
  if (!store.getState().selectedWaterName && offlineWaters.length > 0) {
    store.dispatch({
      type: 'SET_WATER',
      payload: {
        water: offlineWaters[0].wType,
        depth: offlineWaters[0].defDepth,
        selectedWaterName: offlineWaters[0].name
      }
    });
  }
  const cachedWatersObj = storage.loadNearbyWatersCache(lat, lon, radiusKm);
  if (cachedWatersObj && Array.isArray(cachedWatersObj.waters) && cachedWatersObj.waters.length > 0) {
    const mergedMap = new Map();
    for (const w of offlineWaters) mergedMap.set((w.name || '').toLowerCase(), w);
    for (const w of cachedWatersObj.waters) {
      const k = (w.name || '').toLowerCase();
      if (!mergedMap.has(k)) mergedMap.set(k, w);
    }
    const mergedWaters = Array.from(mergedMap.values()).sort((a, b) => {
      if (Boolean(a.isCurated) !== Boolean(b.isCurated)) return a.isCurated ? -1 : 1;
      const aPen = /молод[её]жн/i.test(a.name || '') ? 3.0 : 0;
      const bPen = /молод[её]жн/i.test(b.name || '') ? 3.0 : 0;
      return ((a.distKm || 0) + aPen) - ((b.distKm || 0) + bPen);
    }).slice(0, 48);
    store.dispatch({ type: 'SET_NEARBY_WATERS', payload: mergedWaters });
    if (Array.isArray(cachedWatersObj.places) && cachedWatersObj.places.length > 0) {
      const pMap = new Map();
      for (const p of offlinePlaces) pMap.set((p.name || '').toLowerCase(), p);
      for (const p of cachedWatersObj.places) {
        const pk = (p.name || '').toLowerCase();
        if (!pMap.has(pk)) pMap.set(pk, p);
      }
      store.dispatch({ type: 'SET_NEARBY_PLACES', payload: Array.from(pMap.values()).sort((a, b) => a.distKm - b.distKm).slice(0, 28) });
    }
    return mergedWaters;
  }
  if (offlineOnly) {
    return offlineWaters;
  }
  overpassLoading = true;
  const placeRadiusMeters = Math.min(50000, radiusMeters);
  const query = `[out:json][timeout:8];(way["waterway"~"river|canal"]["name"](around:${radiusMeters},${lat},${lon});way["natural"="water"]["name"](around:${radiusMeters},${lat},${lon});relation["natural"="water"]["name"](around:${radiusMeters},${lat},${lon});node["place"~"city|town|village|hamlet"]["name"](around:${placeRadiusMeters},${lat},${lon}););out center tags 75;`;
  const endpoints = [
    { name: 'VK/Mail.ru Overpass РФ', url: 'https://maps.mail.ru/osm/tools/overpass/api/interpreter?data=' + encodeURIComponent(query), timeoutMs: 4500 },
    { name: 'Kumi Systems Overpass', url: 'https://overpass.kumi.systems/api/interpreter?data=' + encodeURIComponent(query), timeoutMs: 4500 }
  ];
  for (const ep of endpoints) {
    try {
      const data = await fetchWithTimeout(ep.url, ep.timeoutMs);
      if (reqId !== activeOverpassReqId) return offlineWaters;
      if (!data || !Array.isArray(data.elements)) continue;
      const seenWater = new Set(offlineWaters.map(w => w.name.toLowerCase()));
      const seenPlace = new Set(offlinePlaces.map(p => p.name.toLowerCase()));
      const waters = [...offlineWaters];
      const places = [...offlinePlaces];
      for (const el of data.elements) {
        const name = el.tags && (el.tags['name:ru'] || el.tags.name);
        if (!name) continue;
        const elLat = el.lat ?? el.center?.lat;
        const elLon = el.lon ?? el.center?.lon;
        const distKm = (elLat && elLon) ? calcHaversineKm(lat, lon, elLat, elLon) : 9.9;
        if (distKm > radiusKm + 5) continue;
        if (el.tags.place) {
          const key = name.toLowerCase();
          if (seenPlace.has(key)) continue;
          seenPlace.add(key);
          if (elLat && elLon) {
            places.push({ name, lat: elLat, lon: elLon, distKm });
          }
          continue;
        }
        const cleanName = name.replace(/^(река|озеро|пруд|ручей|карьер|водохранилище|вдхр\.?)\s+/i, '').trim();
        const wKey = cleanName.toLowerCase();
        if (!cleanName || seenWater.has(wKey)) continue;
        seenWater.add(wKey);
        const { wType, typeTag } = classifyOsmWaterElement(el, name, s.isCoastal);
        const defDepth = WATER_PROFILES[wType]?.defD || 1.5;
        const isRiver = wType === 'big_river' || wType === 'small_river';
        const prefix = isRiver ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg> р. ' : (wType.startsWith('sea') ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5" r="2.5" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V21M5 13c0 4.5 3.1 8 7 8s7-3.5 7-8M8 10h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> ' : (wType === 'cooling_reservoir' ? '<svg class="k-ico" style="color:var(--warn);" viewBox="0 0 24 24" fill="none"><path d="M12 2c1.5 3.5 4.5 5.5 4.5 10a5.5 5.5 0 1 1-11 0c0-3 2-5.5 3.5-7 0 2 1.5 3 1.5 3S12 5.5 12 2z" fill="#f97316" stroke="#fbbf24" stroke-width="1.5" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> '));
        const distStr = distKm < 1 ? `${Math.round(distKm * 1000)} м` : `${distKm} км`;
        waters.push({
          name: cleanName,
          label: `${prefix}${String(cleanName || '').replace(/\s*\[[^\]]*\]/g, '').trim()} • ${distStr}`,
          wType,
          typeTag,
          defDepth,
          distKm,
          lat: elLat || lat,
          lon: elLon || lon
        });
      }
      const curatedSet = new Set(offlineWaters.map(w => (w.name || '').toLowerCase()));
      const osmExtra = waters.filter(w => !curatedSet.has((w.name || '').toLowerCase())).sort((a, b) => a.distKm - b.distKm);
      const combinedWaters = [...offlineWaters, ...osmExtra.slice(0, 18)].sort((a, b) => {
        if (Boolean(a.isCurated) !== Boolean(b.isCurated)) return a.isCurated ? -1 : 1;
        const aPen = /молод[её]жн/i.test(a.name || '') ? 3.0 : 0;
        const bPen = /молод[её]жн/i.test(b.name || '') ? 3.0 : 0;
        return ((a.distKm || 0) + aPen) - ((b.distKm || 0) + bPen);
      });
      places.sort((a, b) => a.distKm - b.distKm);
      overpassLoading = false;
      const topPlaces = places.slice(0, 26);
      const topWaters = combinedWaters.slice(0, 42);
      storage.saveNearbyWatersCache(lat, lon, radiusKm, topWaters, topPlaces);
      store.dispatch({ type: 'SET_NEARBY_PLACES', payload: topPlaces });
      store.dispatch({ type: 'SET_NEARBY_WATERS', payload: topWaters });
      return topWaters;
    } catch (e) {}
  }
  overpassLoading = false;
  return offlineWaters;
}
export async function saveSpot(customName = '', category = 'bite', showOnMainMap = true) {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const wTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.water;
  const catObj = SPOT_CATEGORIES[category] || SPOT_CATEGORIES.bite;
  const spot = {
    id: `spot_${Date.now()}`,
    name: (customName || '').trim() || `${s.locLabel} (${wTitle})`,
    category: catObj.id,
    lat: s.lat,
    lon: s.lon,
    basinCode: s.basinCode,
    water: s.water,
    selectedWaterName: s.selectedWaterName,
    depth: s.depth,
    fid: ident.fisherId,
    au: ident.callsign,
    did: storage.getDeviceId ? storage.getDeviceId() : "dev_local",
    visibility: 'private',
    showOnMainMap: Boolean(showOnMainMap),
    createdAt: new Date().toISOString()
  };
  await storage.putToStore('spots', spot);
  const all = await storage.getAllFromStore('spots');
  store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
  showToast(`${catObj.icon} Точка «${spot.name}» (${catObj.short}) сохранена на вашем устройстве!`, 'good');
  return spot;
}
export function openSaveSpotModal(defaultCat = 'bite', explicitCoords = null) {
  if (typeof openAddThematicMapPointModal === 'function') {
    openAddThematicMapPointModal(defaultCat, explicitCoords);
    return;
  }
  const s = store.getState();
  const wTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.water;
  const defName = `${s.locLabel} (${wTitle})`;
  let chosenCat = 'bite';
  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="font-size:var(--fs-xs);color:var(--muted);">
        <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Координаты: <b>${s.lat.toFixed(4)}°N, ${s.lon.toFixed(4)}°E</b> • Глубина: <b>~${s.depth.toFixed(1)} м</b>
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:5px;">1. ВЫБЕРИТЕ ТИП ТОЧКИ НА КАРТЕ:</label>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;" id="spotCatPickerGrid">
          ${Object.values(SPOT_CATEGORIES).map(cat => `
            <button type="button" class="btn btn-sm ${cat.id === 'bite' ? 'btn-accent' : ''}" data-pick-spot-cat="${cat.id}" style="justify-content:flex-start;min-height:40px;font-size:12px;">
              <span>${cat.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div>
        <label for="saveSpotCustomNameInp" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">2. НАЗВАНИЕ ТОЧКИ / ОРИЕНТИР:</label>
        <input type="text" id="saveSpotCustomNameInp" class="input" value="${escapeHtml(defName)}" maxlength="64" placeholder="Например: Бровка у коряги, Слип у моста...">
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:10px;">
        <span style="font-size:12px;font-weight:800;color:var(--text);">Показывать точку на основной карте</span>
        <label class="klev-switch"><input type="checkbox" id="spotShowOnMainMapInp" checked><span class="klev-switch-slider"></span></label>
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="saveSpotConfirmModalBtn" style="min-height:44px;font-weight:900;">
      <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> Сохранить точку
    </button>
  `;
  openModal('<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> Сохранить точку в закладки', html, (bodyEl, footerEl) => {
    bodyEl.querySelectorAll('[data-pick-spot-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenCat = btn.getAttribute('data-pick-spot-cat') || 'bite';
        bodyEl.querySelectorAll('[data-pick-spot-cat]').forEach(b => {
          b.classList.toggle('btn-accent', b.getAttribute('data-pick-spot-cat') === chosenCat);
        });
      });
    });
    (footerEl?.querySelector('#saveSpotConfirmModalBtn') || bodyEl.querySelector('#saveSpotConfirmModalBtn'))?.addEventListener('click', async () => {
      const customTitle = bodyEl.querySelector('#saveSpotCustomNameInp')?.value || defName;
      const showOnMain = bodyEl.querySelector('#spotShowOnMainMapInp') ? Boolean(bodyEl.querySelector('#spotShowOnMainMapInp').checked) : true;
      await saveSpot(customTitle, chosenCat, showOnMain);
      closeModal();
    });
  }, true, { footerHtml });
}
export async function deleteSpot(id) {
  await storage.deleteFromStore('spots', id);
  const all = await storage.getAllFromStore('spots');
  store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
}
/**
 * Экспорт сохранённых точек в формат .GPX (для эхолотов Garmin / Lowrance / Практик в режиме « Профи»)
 */
export function exportSpotsToGpx() {
  const s = store.getState();
  const spots = s.savedSpots || [];
  if (spots.length === 0) {
    showToast('Нет сохранённых точек для выгрузки в .GPX. Сначала добавьте точку кнопкой « В закладки».', 'warn');
    return;
  }
  const { xml: gpxXml, fileName: fname } = buildSpotsGpxXml(spots);
  downloadFileCrossPlatform(fname, gpxXml, 'application/gpx+xml;charset=utf-8');
  showToast(` Выгружено ${spots.length} точек в файл ${fname} (Garmin / Lowrance / Практик / Сусанин)`, 'good');
}
export function exportSpotsToKml() {
  const s = store.getState();
  const spots = s.savedSpots || [];
  if (spots.length === 0) {
    showToast('Нет сохранённых точек для выгрузки в .KML. Сначала добавьте точку кнопкой « В закладки».', 'warn');
    return;
  }
  const { xml: kmlXml, fileName: fname } = buildSpotsKmlXml(spots);
  downloadFileCrossPlatform(fname, kmlXml, 'application/vnd.google-earth.kml+xml;charset=utf-8');
  showToast(` Выгружено ${spots.length} точек в файл ${fname} (Google Earth / Яндекс / Locus Map)`, 'good');
}
/**
 * Импорт точек из файла .GPX (wpt/rtept/trkpt + глубины эхолота), .KML (Placemark) или .JSON
 */
let _bathymetryLayerEnabled = true;

export async function importSpotsFromFileText(fileText, fileName = '') {
  if (!fileText) return 0;
  const trimmedCheck = fileText.trim();
  if (/(?:<trk\b|<rte\b|<gx:Track\b|<LineString\b|"LineString"|"MultiLineString")/i.test(trimmedCheck)) {
    const candidateTrack = parseTrackFromExternalFileText(trimmedCheck, fileName);
    if (candidateTrack && Array.isArray(candidateTrack.points) && candidateTrack.points.length >= 2) {
      await importExternalTrackFromFileText(trimmedCheck, fileName);
      return candidateTrack.points.length;
    }
  }
  // Поддержка CSV-выгрузок эхолотов (Lowrance / Garmin Quickdraw / Deeper / Humminbird / Практик: lat,lon,depth)
  if (!trimmedCheck.startsWith('<') && !trimmedCheck.startsWith('{') && !trimmedCheck.startsWith('[')) {
    const lines = trimmedCheck.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let csvCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(/[;,\t]/).map(s => s.trim());
      if (parts.length >= 3) {
        const lat = parseFloat(parts[0]);
        const lon = parseFloat(parts[1]);
        const depthVal = Math.abs(parseFloat(parts[2]));
        if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && Number.isFinite(depthVal)) {
          const sp = {
            id: `spot_csv_bathy_${Date.now()}_${csvCount}`,
            name: parts[3] ? String(parts[3]).replace(/^["']|["']$/g, '') : `Промер эхолота ${depthVal.toFixed(1)} м`,
            category: 'bite',
            isBathymetryPoint: true,
            lat: Math.round(lat * 100000) / 100000,
            lon: Math.round(lon * 100000) / 100000,
            basinCode: detectBasinByCoords(lat, lon),
            water: 'small_river',
            selectedWaterName: '',
            depth: Math.min(60, Math.max(0.3, Number(depthVal.toFixed(1)))),
            metaSummary: `Промер эхолота • Глубина ${depthVal.toFixed(1)} м`,
            createdAt: new Date().toISOString()
          };
          await storage.putToStore('spots', sp);
          csvCount++;
        }
      }
    }
    if (csvCount > 0) {
      try {
        const curUserBathy = loadUserBathymetryPoints();
        for (let i = 0; i < lines.length; i++) {
          const parts = lines[i].split(/[;,\t]/).map(s => s.trim());
          if (parts.length >= 3) {
            const lat = parseFloat(parts[0]);
            const lon = parseFloat(parts[1]);
            const depthVal = Math.abs(parseFloat(parts[2]));
            if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && Number.isFinite(depthVal)) {
              curUserBathy.unshift({
                id: `bathy_csv_${Date.now()}_${i}`,
                lat: Number(lat.toFixed(6)),
                lon: Number(lon.toFixed(6)),
                depth: Number(Math.min(120, Math.max(0.2, depthVal)).toFixed(1)),
                bottomType: parts[3] ? String(parts[3]).replace(/^["']|["']$/g, '') : 'Твёрдое дно / Ракушка',
                note: parts[4] ? String(parts[4]).replace(/^["']|["']$/g, '') : 'Импорт лога эхолота (.CSV)'
              });
            }
          }
        }
        saveUserBathymetryPoints(curUserBathy);
      } catch (_e) {}
      const all = await storage.getAllFromStore('spots');
      store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
      _bathymetryLayerEnabled = true;
      saveBathymetryOverlaySettings({ bathymetry: true, bathy_user_soundings: true });
      renderMapOverlays();
      showToast(`Загружена карта глубин эхолота (.CSV): ${csvCount} точек промера`, 'good');
      return csvCount;
    }
  }
  return _importSpotsXmlOrJson(fileText);
}

async function _importSpotsXmlOrJson(fileText) {
  if (!fileText) return 0;
  let importedCount = 0;
  try {
    const trimmed = fileText.trim();
    if (trimmed.startsWith('<')) {
      const gpxRegex = /<(?:wpt|rtept|trkpt)[^>]*lat=["']([0-9.-]+)["'][^>]*lon=["']([0-9.-]+)["'][^>]*>([\s\S]*?)<\/(?:wpt|rtept|trkpt)>/gi;
      let match;
      while ((match = gpxRegex.exec(trimmed)) !== null) {
        const lat = parseFloat(match[1]);
        const lon = parseFloat(match[2]);
        const inner = match[3] || '';
        const nameMatch = inner.match(/<name>([\s\S]*?)<\/name>/i);
        const eleMatch = inner.match(/<(?:ele|depth|gpxtpx:depth|waterdepth)>([\s\S]*?)<\/(?:ele|depth|gpxtpx:depth|waterdepth)>/i);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          const depthVal = eleMatch ? Math.abs(parseFloat(eleMatch[1])) || 2.5 : 2.5;
          const sp = {
            id: `spot_gpx_${Date.now()}_${importedCount}`,
            name: (nameMatch ? nameMatch[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : `GPX Точка #${importedCount + 1}`),
            lat: Math.round(lat * 10000) / 10000,
            lon: Math.round(lon * 10000) / 10000,
            basinCode: detectBasinByCoords(lat, lon),
            water: 'small_river',
            selectedWaterName: '',
            depth: Math.min(25, Math.max(0.5, depthVal)),
            createdAt: new Date().toISOString()
          };
          await storage.putToStore('spots', sp);
          importedCount++;
        }
      }
      if (importedCount === 0 && /<Placemark/i.test(trimmed)) {
        const kmlRegex = /<Placemark[^>]*>([\s\S]*?)<\/Placemark>/gi;
        let km;
        while ((km = kmlRegex.exec(trimmed)) !== null) {
          const block = km[1] || '';
          const coordMatch = block.match(/<coordinates>\s*([0-9.-]+)\s*,\s*([0-9.-]+)(?:\s*,\s*([0-9.-]+))?/i);
          if (coordMatch) {
            const lon = parseFloat(coordMatch[1]);
            const lat = parseFloat(coordMatch[2]);
            const alt = coordMatch[3] ? Math.abs(parseFloat(coordMatch[3])) : 2.5;
            const nameMatch = block.match(/<name>([\s\S]*?)<\/name>/i);
            if (Number.isFinite(lat) && Number.isFinite(lon)) {
              const sp = {
                id: `spot_kml_${Date.now()}_${importedCount}`,
                name: (nameMatch ? nameMatch[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : `KML Точка #${importedCount + 1}`),
                lat: Math.round(lat * 10000) / 10000,
                lon: Math.round(lon * 10000) / 10000,
                basinCode: detectBasinByCoords(lat, lon),
                water: 'small_river',
                selectedWaterName: '',
                depth: Math.min(25, Math.max(0.5, alt || 2.5)),
                createdAt: new Date().toISOString()
              };
              await storage.putToStore('spots', sp);
              importedCount++;
            }
          }
        }
      }
    } else {
      const parsed = safeJsonParse(trimmed);
      const arr = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed?.spots) ? parsed.spots : (Array.isArray(parsed?.data?.spots) ? parsed.data.spots : (Array.isArray(parsed?.savedSpots) ? parsed.savedSpots : [])));
      for (const item of arr) {
        if (item && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon))) {
          const lat = Number(item.lat);
          const lon = Number(item.lon);
          await storage.putToStore('spots', {
            id: item.id || `spot_json_${Date.now()}_${importedCount}`,
            name: item.name || `Точка #${importedCount + 1}`,
            lat: Math.round(lat * 10000) / 10000,
            lon: Math.round(lon * 10000) / 10000,
            basinCode: item.basinCode || detectBasinByCoords(lat, lon),
            water: item.water || 'small_river',
            selectedWaterName: item.selectedWaterName || '',
            depth: Number(item.depth) || 2.0,
            createdAt: item.createdAt || new Date().toISOString()
          });
          importedCount++;
        }
      }
    }
  } catch (e) {}
  if (importedCount > 0) {
    const all = await storage.getAllFromStore('spots');
    store.dispatch({ type: 'SET_SAVED_SPOTS', payload: all });
    showToast(` Импортировано рыболовных точек: ${importedCount} шт.`, 'good');
  } else {
    showToast('Не удалось найти путевые точки (<wpt>) в выбранном файле.', 'bad');
  }
  return importedCount;
}
/**
 * Отрисовывает на карте дополнительные слои:
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2.5\" fill=\"rgba(251,191,36,0.22)\" stroke=\"#fbbf24\" stroke-width=\"1.8\"/><path d=\"M8 11V7a4 4 0 0 1 8 0v4\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg> Мои сохранённые точки
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"9\" cy=\"8\" r=\"3.5\" fill=\"rgba(56,189,248,0.25)\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M3 19c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><circle cx=\"17\" cy=\"9\" r=\"2.8\" stroke=\"currentColor\" stroke-width=\"1.6\"/><path d=\"M16 14c2.6.3 4.8 2 5 4.8\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"/></svg> Размытые круги ±5 км из «Круга»
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0\" stroke=\"#38bdf8\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg> Точные точки «Экипажа (72ч)»
 * - <svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"11\" cy=\"11\" r=\"6.5\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M16 16l4.5 4.5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg> Маркер разведки «Что здесь клюёт?»
 */

// ============================================================================
// ФАЗА 3 (треки, GPS-телеметрия, ведение) вынесена в ./geo.phase3-tracks.js (r336)
// ============================================================================
let _freehandWinMouseUpHandler = null;
let _isProgrammaticAutoZoom = false;
let _liveUserGpsMarker = null;

function renderMapOverlays(stateObj = null) {
  try { renderPhase3TrackOnMap(); } catch (e) {}
  try { renderStrictRiverFlowArrowsOnMap(); } catch (e) {}
  try { renderArcRouteDraftAndActiveOnMap(); } catch (e) {}
  if (!mapInstance || typeof L === 'undefined') return;
  const s = stateObj || store.getState();
  if (mapInstance && typeof mapInstance.getPane === "function" && typeof mapInstance.createPane === "function") {
    if (!mapInstance.getPane("hexagonsPane")) {
      const hp = mapInstance.createPane("hexagonsPane");
      hp.style.zIndex = "340";
    }
    if (!mapInstance.getPane("spotsAndSosPane")) {
      const sp = mapInstance.createPane("spotsAndSosPane");
      sp.style.zIndex = "660";
    }
    if (!mapInstance.getPane("userGpsPane")) {
      const up = mapInstance.createPane("userGpsPane");
      up.style.zIndex = "690";
      up.style.pointerEvents = "none";
    }
  }
  if (!overlayLayerGroup) {
    overlayLayerGroup = L.layerGroup().addTo(mapInstance);
  } else {
    overlayLayerGroup.clearLayers();
  }
  _circleLayersMap.clear();
  renderOfflinePackPerimetersOnMap(mapInstance, overlayLayerGroup);
  try {
    const bathyCfg = loadBathymetryOverlaySettings(s);
    _bathymetryLayerEnabled = Boolean(bathyCfg.bathymetry);
    renderBathymetryOverlay(mapInstance, overlayLayerGroup, s, { mapRotCur: _mapRotCur });
  } catch (_e) {}
  const ident = getCurrentFisherIdentity(s);
  const curZoom = (typeof mapInstance.getZoom === 'function' ? mapInstance.getZoom() : 10) || 10;
  const thematicCandidates = [];
  const seenThematicKeys = new Set();
  if (visibleMapLayers.mySpots && visibleMapLayers.showMine !== false && Array.isArray(s.savedSpots)) {
    s.savedSpots.forEach(sp => {
      if (!sp || !Number.isFinite(Number(sp.lat)) || !Number.isFinite(Number(sp.lon))) return;
      const catKey = normalizeSpotCatKey(sp.category || sp.cat || 'bite');
      if (visibleMapLayers.selectedCategories instanceof Set && !visibleMapLayers.selectedCategories.has(catKey)) return;
      const dedupKey = `${catKey}_${Number(sp.lat).toFixed(4)}_${Number(sp.lon).toFixed(4)}`;
      if (seenThematicKeys.has(dedupKey)) return;
      seenThematicKeys.add(dedupKey);
      thematicCandidates.push({
        id: sp.id,
        lat: Number(sp.lat),
        lon: Number(sp.lon),
        catKey,
        dedupKey,
        name: sp.name || 'Точка',
        depth: sp.depth || 0,
        clipMeters: sp.clipMeters || 0,
        metaSummary: sp.metaSummary || sp.nt || '',
        photoDataUrl: sp.photoDataUrl || sp.photo || '',
        au: sp.au || ident.callsign,
        mine: true,
        isSavedSpot: true
      });
    });
  }
  if (visibleMapLayers.mySpots && visibleMapLayers.showMine !== false && Array.isArray(s.catches)) {
    s.catches.forEach(c => {
      if (!c || c.deletedAt || c.isBlankTrip) return;
      const cLat = Number.isFinite(Number(c.lat)) ? Number(c.lat) : Number(s.lat);
      const cLon = Number.isFinite(Number(c.lon)) ? Number(c.lon) : Number(s.lon);
      if (!Number.isFinite(cLat) || !Number.isFinite(cLon)) return;
      const catKey = normalizeSpotCatKey(c.category || c.cat || 'bite');
      if (visibleMapLayers.selectedCategories instanceof Set && !visibleMapLayers.selectedCategories.has(catKey)) return;
      const dedupKey = `catch_${c.id || ''}_${cLat.toFixed(4)}_${cLon.toFixed(4)}`;
      if (seenThematicKeys.has(dedupKey)) return;
      seenThematicKeys.add(dedupKey);
      const fishTitle = c.fishName || c.fish || 'Улов';
      const weightInfo = Number(c.weightKg) > 0 ? ` (${Number(c.weightKg).toFixed(2).replace(/\.00$/, '')} кг)` : '';
      const metaParts = [];
      if (c.dateLabel || c.date) metaParts.push(c.dateLabel || c.date);
      if (c.bait) metaParts.push(`Приманка: ${c.bait}`);
      thematicCandidates.push({
        id: `catch_pt_${c.id || Date.now()}`,
        lat: cLat,
        lon: cLon,
        catKey,
        dedupKey,
        name: `Мой улов: ${fishTitle}${weightInfo}`,
        depth: c.depth || s.depth || 0,
        clipMeters: 0,
        metaSummary: metaParts.join(' • '),
        photoDataUrl: c.photoDataUrl || c.photo || '',
        isCatchRecord: true,
        au: ident.callsign || 'Мой журнал',
        mine: true,
        isSavedSpot: true
      });
    });
  }
  const rawCircleList = Array.isArray(s.circleItems) ? s.circleItems : [];
  if (visibleMapLayers.circleBlur) {
    rawCircleList.forEach(item => {
      if (!item || item.t !== 'spot' || !Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lon))) return;
      if (isCircleItemHidden(item, s)) return;
      const mine = isCircleItemMine(item, s);
      if (!visibleMapLayers.showMine && mine) return;
      if (!visibleMapLayers.showForeign && !mine) return;
      const catKey = normalizeSpotCatKey(item.cat || 'slip');
      if (visibleMapLayers.selectedCategories instanceof Set && !visibleMapLayers.selectedCategories.has(catKey)) return;
      const dedupKey = `${catKey}_${Number(item.lat).toFixed(4)}_${Number(item.lon).toFixed(4)}`;
      if (seenThematicKeys.has(dedupKey)) return;
      seenThematicKeys.add(dedupKey);
      thematicCandidates.push({
        id: item.id,
        lat: Number(item.lat),
        lon: Number(item.lon),
        catKey,
        dedupKey,
        name: item.wn || item.fn || item.lb || 'Точка',
        depth: item.dp || 0,
        clipMeters: item.clipMeters || 0,
        metaSummary: item.metaSummary || item.nt || '',
        photoDataUrl: item.photoDataUrl || item.photo || '',
        au: item.au || 'Рыболов',
        mine,
        isSavedSpot: false
      });
    });
  }
  if (thematicCandidates.length > 0) {
    if (curZoom >= 10) {
      thematicCandidates.forEach(pt => {
        const catObj = SPOT_CATEGORIES[pt.catKey] || SPOT_CATEGORIES.slip;
        const canDelSpotOnMap = Boolean(pt.mine || (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true && Boolean(ident.isOwner)));
        const delOrHideBtn = pt.isSavedSpot
          ? `<button type="button" class="btn btn-sm" data-popup-del-spot="${escapeHtml(pt.id)}" style="margin-top:5px;min-height:44px;padding:3px 9px;border-color:var(--bad);background:var(--bad);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Удалить закладку</button>`
          : (canDelSpotOnMap
              ? `<button type="button" class="btn btn-sm" data-popup-del-circle="${escapeHtml(pt.id)}" style="margin-top:5px;min-height:44px;padding:3px 9px;border-color:var(--bad);background:var(--bad);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Удалить точку</button>`
              : "");
        let marker;
        if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
          marker = L.marker([pt.lat, pt.lon], {
            pane: (mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane")) ? "spotsAndSosPane" : "markerPane",
            zIndexOffset: 900,
            icon: L.divIcon({
              className: 'klev-thematic-spot-icon',
              html: `<div class="klev-map-pin-rot-inner" style="width:24px;height:24px;border-radius:50%;background:rgba(15,23,42,0.92);border:1.8px solid ${catObj.color};box-shadow:0 2px 6px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:12px;transform:rotate(${(-_mapRotCur).toFixed(2)}deg);">${catObj.mapPinIcon || catObj.icon}</div>`,
              iconSize: [22, 22],
              iconAnchor: [11, 11]
            })
          });
        } else {
          marker = L.circleMarker([pt.lat, pt.lon], {
            radius: 7,
            color: '#ffffff',
            fillColor: catObj.color,
            fillOpacity: 0.92,
            weight: 2
          });
        }
        const showDepth = (pt.catKey === 'snag' || pt.catKey === 'spot' || pt.catKey === 'bite') && Number(pt.depth) > 0;
        const showClip = pt.catKey === 'slip' && Number(pt.clipMeters) > 0;
        let cleanMeta = String(pt.metaSummary || '').trim();
        if (!showDepth && cleanMeta) {
          cleanMeta = cleanMeta.replace(/\s*•?\s*глубина\s*~?\s*[\d.,]+\s*м/gi, '').replace(/^•\s*|\s*•$/g, '').trim();
          if (!cleanMeta || cleanMeta === 'Слип') {
            cleanMeta = pt.catKey === 'slip' ? (showClip ? `Спуск лодки (слип) • Клипса ${pt.clipMeters} м` : 'Спуск лодки / Слип') : catObj.short;
          }
        }
        let detailLine = '';
        if (cleanMeta) {
          detailLine = `<span class="klev-popup-detail">${escapeHtml(cleanMeta)}</span><br>`;
        } else if (showDepth || showClip) {
          detailLine = `<span class="klev-popup-detail">${showDepth ? `Глубина: ${pt.depth} м` : ''}${showDepth && showClip ? ' • ' : ''}${showClip ? `Клипса: ${pt.clipMeters} м` : ''}</span><br>`;
        }
        if (typeof marker.on === 'function') {
          marker.on('click', (ev) => {
            try {
              if (typeof L !== 'undefined' && L.DomEvent && typeof L.DomEvent.stopPropagation === 'function') {
                L.DomEvent.stopPropagation(ev);
              }
              if (ev && ev.originalEvent && typeof ev.originalEvent.stopPropagation === 'function') {
                ev.originalEvent.stopPropagation();
              }
            } catch (_eStop) {}
            if (_arcPickSlipwayOnMapMode) {
              _applyManualSlipwayPoint(Number(pt.lat), Number(pt.lon), pt.name || 'Слип (на карте)');
              return;
            }
            _openUnifiedSpotMiniCard({
              id: pt.id,
              rawId: pt.id,
              sourceType: pt.isSavedSpot ? 'savedSpot' : 'circleItem',
              canDelete: Boolean((pt.isSavedSpot && !pt.isCatchRecord) || canDelSpotOnMap),
              isCatchRecord: Boolean(pt.isCatchRecord),
              lat: Number(pt.lat),
              lon: Number(pt.lon),
              catKey: pt.catKey,
              title: pt.name || catObj.short || 'Точка',
              name: pt.name || catObj.short || 'Точка',
              desc: cleanMeta || (showDepth ? `Глубина: ${pt.depth} м` : (showClip ? `Клипса: ${pt.clipMeters} м` : '')),
              depth: showDepth ? Number(pt.depth) : 0,
              photo: pt.photoDataUrl || '',
              author: pt.isCatchRecord ? 'Запись из журнала уловов' : (pt.isSavedSpot ? 'Личная закладка' : `Общая точка (${pt.au})`),
              color: catObj.color
            });
          });
        }
        overlayLayerGroup.addLayer(marker);
        if (pt.id) _circleLayersMap.set(pt.id, marker);
      });
    } else {
      const clusterRadiusKm = Math.max(0.85, Math.pow(2, 12 - curZoom) * 1.15);
      const clusters = [];
      thematicCandidates.forEach(pt => {
        let foundCluster = null;
        for (const cl of clusters) {
          if (calcHaversineKm(pt.lat, pt.lon, cl.lat, cl.lon) <= clusterRadiusKm) {
            foundCluster = cl;
            break;
          }
        }
        if (foundCluster) {
          foundCluster.items.push(pt);
          const n = foundCluster.items.length;
          foundCluster.lat = (foundCluster.lat * (n - 1) + pt.lat) / n;
          foundCluster.lon = (foundCluster.lon * (n - 1) + pt.lon) / n;
        } else {
          clusters.push({ lat: pt.lat, lon: pt.lon, items: [pt] });
        }
      });
      clusters.forEach(cl => {
        const count = cl.items.length;
        const firstCat = SPOT_CATEGORIES[cl.items[0].catKey] || SPOT_CATEGORIES.slip;
        let clMarker;
        if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
          clMarker = L.marker([cl.lat, cl.lon], {
            pane: (mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane")) ? "spotsAndSosPane" : "markerPane",
            zIndexOffset: 950,
            icon: L.divIcon({
              className: 'klev-thematic-cluster-icon',
              html: `<div class="klev-map-pin-rot-inner" title="Точек: ${count} (нажмите для приближения < 1 км/см)" style="width:26px;height:26px;border-radius:50%;background:rgba(15,23,42,0.88);border:2px solid ${firstCat.color};color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.5);cursor:pointer;transform:rotate(${(-_mapRotCur).toFixed(2)}deg);">${count}</div>`,
              iconSize: [26, 26],
              iconAnchor: [13, 13]
            })
          });
          if (typeof clMarker.on === 'function') {
            clMarker.on('click', () => {
              if (mapInstance && typeof mapInstance.flyTo === 'function') {
                mapInstance.flyTo([cl.lat, cl.lon], 12);
              } else if (mapInstance && typeof mapInstance.setView === 'function') {
                mapInstance.setView([cl.lat, cl.lon], 12);
              }
            });
          }
        } else {
          clMarker = L.circleMarker([cl.lat, cl.lon], {
            radius: 10,
            color: firstCat.color,
            fillColor: '#0f172a',
            fillOpacity: 0.9,
            weight: 2
          });
        }
        overlayLayerGroup.addLayer(clMarker);
      });
    }
  }
  const now = Date.now();
  const circleItems = Array.isArray(s.circleItems) ? s.circleItems : [];
  circleItems.forEach(item => {
    if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lon)) return;
    if (isCircleItemHidden(item, s)) return;
    const mine = isCircleItemMine(item, s);
    if (!visibleMapLayers.showMine && mine) return;
    if (!visibleMapLayers.showForeign && !mine) return;
    const ownerBadgeHtml = mine
      ? `<span style="color:var(--good);font-weight:800;"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"8\" r=\"4\" fill=\"rgba(56,189,248,0.22)\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg> Моя</span>`
      : `<span style="color:var(--ice);font-weight:800;"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"9\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18\" stroke=\"currentColor\" stroke-width=\"1.6\"/></svg> Чужая</span>`;
    const canDelCircleOnMap = Boolean(mine || (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true && Boolean(ident.isOwner)));
    const actionBtnHtml = canDelCircleOnMap
      ? `<button type="button" class="btn btn-sm" data-popup-del-circle="${escapeHtml(item.id)}" style="margin-top:5px;min-height:44px;padding:3px 9px;border-color:var(--bad);background:var(--bad);color:#fff;font-size:12px;font-weight:800;cursor:pointer;"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg> Удалить точку</button>`
      : "";
    const isFocused = (_focusedCircleId && String(_focusedCircleId) === String(item.id));
    if (item.sos) {
      const hasSpotsPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane"));
      const sosMarker = L.marker([item.lat, item.lon], {
        pane: hasSpotsPane ? "spotsAndSosPane" : "markerPane",
        zIndexOffset: 2200,
        icon: L.divIcon({
          className: "klev-sos-icon",
          html: "<div class=\"klev-map-pin-rot-inner\" style=\"width:28px;height:28px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 0 8px #ef4444);animation:pulse 1.4s infinite;\"><svg class=\"k-ico\" style=\"width:26px;height:26px;color:var(--bad);\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"10\" fill=\"#dc2626\" stroke=\"#ffffff\" stroke-width=\"2.2\"/><text x=\"12\" y=\"15\" text-anchor=\"middle\" fill=\"#fff\" font-size=\"7.5\" font-weight=\"900\" font-family=\"sans-serif\">SOS</text></svg></div>",
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        })
      });
      const cleanSosReason = String(item.nt || "Требуется срочная помощь на воде / льду!").replace(/<[^>]+>/g, "").trim();
      const sosTimeStr = item.ca ? new Date(item.ca).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "сейчас";
      const sosPopupHtml = `<div style="font-size:12px;line-height:1.45;min-width:210px;">` +
        `<b style="color:var(--bad);font-size:13.5px;"><svg class="k-ico" style="color:var(--bad);" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#dc2626" stroke="#fca5a5" stroke-width="1.8"/><text x="12" y="15" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="900" font-family="sans-serif">SOS</text></svg> СИГНАЛ SOS (${ownerBadgeHtml}):</b><br>` +
        `<div style="margin-top:4px;padding:6px 8px;border-radius:8px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.4);">` +
        `<b>Точные координаты:</b> <span style="font-family:monospace;font-weight:900;">${Number(item.lat).toFixed(4)}°N, ${Number(item.lon).toFixed(4)}°E</span><br>` +
        `<b>Ориентир / Водоём:</b> ${escapeHtml(item.wn || item.lb || "Водоём")}<br>` +
        `<b>Причина SOS:</b> <span style="color:var(--pill-bad-text);font-weight:800;">«${escapeHtml(cleanSosReason)}»</span><br>` +
        `<b>Отправитель:</b> ${escapeHtml(item.au || "Рыболов")} (${escapeHtml(item.fid || "")}) • ${sosTimeStr}` +
        `</div>` +
        `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><button type="button" class="btn btn-sm btn-good" data-popup-nav-spot="1" data-nav-lat="${item.lat}" data-nav-lon="${item.lon}" data-nav-title="${escapeHtml('SOS: ' + (item.wn || item.lb || 'Сигнал помощи'))}" data-nav-cat="SOS" style="margin-top:5px;margin-right:5px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;">Маршрут до точки</button>${actionBtnHtml}</div></div>`;
      sosMarker.bindPopup(sosPopupHtml);
      overlayLayerGroup.addLayer(sosMarker);
      _circleLayersMap.set(item.id, sosMarker);
      if (isFocused) sosMarker.openPopup();
    } else if (item.t === "crew" && visibleMapLayers.crewExact) {
      const hasAccess = canUserAccessCrewItem(item, s) || mine;
      if (!hasAccess) return;
      const isLinkActive = !Number.isFinite(item.ea) || item.ea >= now;
      const hrsLeft = isLinkActive ? Math.max(1, Math.round(((item.ea || now) - now) / 3600000)) : 0;
      const hasHexPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("hexagonsPane"));
      const hasSpotsPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("spotsAndSosPane"));
      const crewZone = L.circle([item.lat, item.lon], {
        pane: hasHexPane ? "hexagonsPane" : "overlayPane",
        radius: 1500,
        color: isFocused ? "#34d399" : "#10b981",
        fillColor: "#10b981",
        fillOpacity: isFocused ? 0.28 : 0.16,
        weight: isFocused ? 3 : 2
      });
      const crewMarker = L.marker([item.lat, item.lon], {
        pane: hasSpotsPane ? "spotsAndSosPane" : "markerPane",
        zIndexOffset: 1400,
        icon: L.divIcon({
          className: "klev-crew-icon",
          html: "<div class=\"klev-map-pin-rot-inner\" style=\"font-size:16px;line-height:1;text-shadow:0 1px 3px rgba(0,0,0,0.8);\"><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M3 16l2 4h14l2-4-9-2-9 2z\" fill=\"rgba(56,189,248,0.22)\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M12 4v10M12 4l6 6h-6\" stroke=\"#38bdf8\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/></svg></div>",
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        })
      });
      const cKey = item.crewKey || "";
      const crewPopupHtml = `<div style="font-size:12px;line-height:1.4;">` +
        `<b style="color:var(--good);font-size:13px;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg> Экипаж ${cKey ? `(<code>${escapeHtml(cKey)}</code>)` : ""} (${ownerBadgeHtml}):</b><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> <b>${escapeHtml(item.wn || item.lb || "Стоянка")}</b> (глубина ${item.dp || 2} м)<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z" fill="rgba(56,189,248,0.28)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 12l-1.5-3.5L5 10.5M2 12l-1.5 3.5L5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.5" cy="10.8" r="1.3" fill="currentColor"/></svg> Рыба: <b>${escapeHtml(item.fn || "—")}</b> • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 18c0-4 4-4 4-8s4-4 4-6 5-1 5 3-3 5-3 8 4 4 6 2" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/></svg> ${escapeHtml(item.bt || "по сезону")}<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" fill="rgba(56,189,248,0.22)" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> Напарник: <b>${escapeHtml(item.au || "Экипаж")}</b><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3.5 2" stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round"/></svg> Статус: <b>${item.isExpedition && item.expStart && item.expEnd ? `Экспедиция (${escapeHtml(item.expStart)}..${escapeHtml(item.expEnd)}) • Сохранено навсегда` : (isLinkActive ? `Ссылка активна ~${hrsLeft} ч • Точка сохранена навсегда` : 'Точка экипажа сохранена навсегда')}</b><br>` +
        (item.nt ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> «${escapeHtml(item.nt)}»<br>` : "") +
        (cKey ? `<button type="button" class="btn btn-sm btn-good" data-popup-crew-chat="${escapeHtml(cKey)}" data-popup-open-crew-chat="${escapeHtml(cKey)}" style="margin-top:6px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> Чат экипажа (${escapeHtml(cKey)})</button><br>` : "") +
        (isMobileOrTabletMapMode() ? `<button type="button" class="btn btn-sm btn-accent" data-popup-nav-spot="1" data-nav-lat="${item.lat}" data-nav-lon="${item.lon}" data-nav-title="${escapeHtml(item.wn || item.lb || 'Точка экипажа')}" data-nav-cat="Экипаж" style="margin-top:5px;margin-right:5px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;">Маршрут до точки</button>` : "") + `${actionBtnHtml}</div>`;
      crewZone.bindPopup(crewPopupHtml);
      crewMarker.bindPopup(crewPopupHtml);
      overlayLayerGroup.addLayer(crewZone);
      overlayLayerGroup.addLayer(crewMarker);
      _circleLayersMap.set(item.id, crewMarker);
      if (isFocused) crewMarker.openPopup();
    } else if (item.t === "circle" && visibleMapLayers.circleBlur) {
      const decay = getCircleHexDecayState(item, now);
      if (decay.expired) return;
      const polyColor = mine ? "#10b981" : "#38bdf8";
      const hexObj = computeHexPolygonForCircle(item.lat, item.lon, decay.radiusKm, item.id);
      const hexVertices = (Array.isArray(item.poly) && item.poly.length === 6 && decay.radiusKm === 5.0)
        ? item.poly
        : hexObj.vertices;
      const hasHexPane = Boolean(mapInstance && mapInstance.getPane && mapInstance.getPane("hexagonsPane"));
      const blurZone = L.polygon(hexVertices, {
        pane: hasHexPane ? "hexagonsPane" : "overlayPane",
        color: isFocused ? "#fbbf24" : polyColor,
        opacity: isFocused ? 1.0 : decay.strokeOpacity,
        fillColor: polyColor,
        fillOpacity: isFocused ? 0.28 : Math.min(0.18, decay.fillOpacity),
        weight: isFocused ? 3.0 : decay.weight,
        dashArray: isFocused ? null : decay.dashArray
      });
      const centerLat = Number.isFinite(hexObj.cellLat) ? hexObj.cellLat : item.lat;
      const centerLon = Number.isFinite(hexObj.cellLon) ? hexObj.cellLon : item.lon;
      const fishIconMarker = L.marker([centerLat, centerLon], {
        pane: hasHexPane ? "hexagonsPane" : "markerPane",
        opacity: decay.markerOpacity,
        icon: L.divIcon({
          className: "klev-circle-icon",
          html: `<div class="klev-map-pin-rot-inner" style="transform:rotate(${(-_mapRotCur).toFixed(2)}deg);font-size:15px;line-height:1;opacity:${decay.markerOpacity};text-shadow:0 1px 3px rgba(0,0,0,0.8);">${item.kg ? "<svg class=\"k-ico\" style=\"color:#fbbf24;\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M7 4h10v5a5 5 0 0 1-10 0V4z\" fill=\"rgba(251,191,36,0.28)\" stroke=\"#fbbf24\" stroke-width=\"1.8\"/><path d=\"M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8\" stroke=\"#fbbf24\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg>" : "<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z\" fill=\"rgba(56,189,248,0.28)\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M2 12l-1.5-3.5L5 10.5M2 12l-1.5 3.5L5 13.5\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"/><circle cx=\"16.5\" cy=\"10.8\" r=\"1.3\" fill=\"currentColor\"/></svg>"}</div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        })
      });
      const overlappingPoints = [
        ...thematicCandidates.map(tp => ({ id: tp.id, lat: tp.lat, lon: tp.lon, t: "spot", cat: tp.catKey, wn: tp.name })),
        ...circleItems.filter(other => {
          if (!other || other.id === item.id || !Number.isFinite(other.lat) || !Number.isFinite(other.lon)) return false;
          if (isCircleItemHidden(other, s)) return false;
          if (other.t === "circle" || other.t === "workshop" || other.t === "spot") return false;
          if (other.t === "crew" && !other.sos) {
            const acc = canUserAccessCrewItem(other, s) || isCircleItemMine(other, s);
            if (!acc) return false;
          }
          return true;
        })
      ].filter(pt => calcHaversineKm(centerLat, centerLon, pt.lat, pt.lon) <= (decay.radiusKm + 0.6));
      const innerPointsHtml = overlappingPoints.length > 0
        ? `<div style="margin-top:6px;padding:6px 8px;border-radius:7px;background:rgba(15,23,42,0.55);border:1px solid rgba(56,189,248,0.35);">` +
          `<div style="font-size:12px;font-weight:900;color:var(--ice);margin-bottom:4px;">Точки внутри этого гексагона (${overlappingPoints.length}):</div>` +
          overlappingPoints.map(pt => {
            const ptLbl = pt.sos
              ? `SOS: ${escapeHtml(pt.wn || pt.lb || "Сигнал помощи")}`
              : (pt.t === "spot"
                  ? `${escapeHtml((SPOT_CATEGORIES[pt.cat] || SPOT_CATEGORIES.slip).short)}: ${escapeHtml(pt.wn || pt.fn || pt.lb || "Точка")}`
                  : `Экипаж <code>${escapeHtml(pt.crewKey)}</code>: ${escapeHtml(pt.wn || pt.lb || "Стоянка")}`);
            const btnCol = pt.sos ? "#ef4444" : (pt.t === "spot" ? (SPOT_CATEGORIES[pt.cat]?.color || "#38bdf8") : "#10b981");
            return `<button type="button" class="btn btn-sm" data-popup-focus-point="${escapeHtml(pt.id)}" data-popup-open-crew-chat="${escapeHtml(pt.crewKey)}" data-popup-focus-lat="${pt.lat}" data-popup-focus-lon="${pt.lon}" style="display:flex;width:100%;justify-content:flex-start;text-align:left;margin-top:3px;min-height:44px;padding:4px 8px;border-color:${btnCol};background:rgba(15,23,42,0.85);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">→ Открыть: ${ptLbl}</button>`;
          }).join("") +
          `</div>`
        : "";
      const freshnessPct = Math.round(decay.freshness * 100);
      const circlePopupHtml = `<div style="font-size:12px;line-height:1.42;">` +
        `<b style="color:${polyColor};font-size:13px;">⬡ Гексагон Круга ±${decay.radiusKm} км (${ownerBadgeHtml}):</b><br>` +
        `<span style="display:inline-block;margin:2px 0 4px;padding:2px 8px;border-radius:999px;background:rgba(56,189,248,0.16);border:1px solid ${polyColor};font-size:12px;font-weight:800;color:${polyColor};">${decay.stageLabel} • Свежесть ${freshnessPct}% (осталось ~${decay.hoursLeft >= 24 ? Math.ceil(decay.hoursLeft / 24) + ' дн.' : decay.hoursLeft + ' ч'} из 14 дн.)</span><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> <b>${escapeHtml(item.wn || item.lb || "Водоём")}</b> (глубина ~${item.dp || 1.5} м)<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z" fill="rgba(56,189,248,0.28)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 12l-1.5-3.5L5 10.5M2 12l-1.5 3.5L5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.5" cy="10.8" r="1.3" fill="currentColor"/></svg> <b>${escapeHtml(item.fn || "Рыба")}${item.kg ? ` (${item.kg} кг)` : ""}</b> • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> Вода ~${item.tw ?? 8}°C<br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 18c0-4 4-4 4-8s4-4 4-6 5-1 5 3-3 5-3 8 4 4 6 2" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/></svg> Приманка: <b>${escapeHtml(item.bt || "по сезону")}</b><br>` +
        `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" fill="rgba(56,189,248,0.22)" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> От: <b>${escapeHtml(item.au || "Рыболов")}</b><br>` +
        (item.nt ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> «${escapeHtml(item.nt)}»<br>` : "") +
        innerPointsHtml +
        `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;"><button type="button" class="btn btn-sm btn-good" data-popup-nav-spot="1" data-nav-lat="${centerLat}" data-nav-lon="${centerLon}" data-nav-title="${escapeHtml(item.wn || item.lb || 'Сектор Круга')}" data-nav-cat="Круг" style="margin-top:5px;margin-right:5px;min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer;">Маршрут до точки</button>${actionBtnHtml}</div></div>`;
      blurZone.bindPopup(circlePopupHtml);
      fishIconMarker.bindPopup(circlePopupHtml);
      overlayLayerGroup.addLayer(blurZone);
      overlayLayerGroup.addLayer(fishIconMarker);
      _circleLayersMap.set(item.id, blurZone);
      if (isFocused) blurZone.openPopup();
    }
  });
  if (inspectMode && inspectedPoint && Number.isFinite(inspectedPoint.lat)) {
    const scMarker = L.circleMarker([inspectedPoint.lat, inspectedPoint.lon], {
      radius: 9,
      color: '#f59e0b',
      fillColor: '#fbbf24',
      fillOpacity: 0.9,
      weight: 2.5
    });
    scMarker.bindPopup(`<b><svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"11\" cy=\"11\" r=\"6.5\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M16 16l4.5 4.5\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg> Разведка точки:</b> ${escapeHtml(inspectedPoint.settlementLabel)}<br>Топ: ${escapeHtml(inspectedPoint.topSpecies[0]?.fish?.name || 'Щука')} (${inspectedPoint.topSpecies[0]?.score || 70}%)`);
    overlayLayerGroup.addLayer(scMarker);
  }
  _syncMap3dIfActive(s);
}
if (typeof window !== "undefined") {
  let _geoResizeTimer = null;
  let _geoResizeRafId = 0;
  window.addEventListener("resize", () => {
    if (_geoResizeTimer) clearTimeout(_geoResizeTimer);
    _geoResizeTimer = setTimeout(() => {
      _geoResizeTimer = null;
      if (_geoResizeRafId) cancelAnimationFrame(_geoResizeRafId);
      _geoResizeRafId = requestAnimationFrame(() => {
        _geoResizeRafId = 0;
        if (mapInstance) mapInstance.invalidateSize();
        if (_map3dCtrl && _map3dCtrl.isActive()) _map3dCtrl.resize();
      });
    }, 100);
  }, { passive: true });
}
let _lastMapBoxW = 0;
let _lastMapBoxH = 0;
export function renderMap(mapBoxEl) {
  if (typeof window !== 'undefined') window.__KLEV_RENDER_MAP__ = renderMap;
  if (!mapBoxEl) return;
  _ensureArcCompassSensorStarted();
  if (typeof L === 'undefined') { updateLiveUserGpsMarkerOnMap(); return; }
  const boxW = mapBoxEl.clientWidth || 0;
  const boxH = mapBoxEl.clientHeight || 0;
  if (mapBoxEl.offsetParent === null || boxW < 40 || boxH < 40) {
    return;
  }
  const s = store.getState();
  const storeCoordKey = `${Number(s.lat || 0).toFixed(4)}_${Number(s.lon || 0).toFixed(4)}`;
  const storeLocChanged = _lastMapStoreCoordKey !== storeCoordKey;
  const prevCenter = (mapInstance && typeof mapInstance.getCenter === 'function' && !storeLocChanged)
    ? mapInstance.getCenter()
    : null;
  const targetLat = prevCenter && Number.isFinite(prevCenter.lat) ? prevCenter.lat : s.lat;
  const targetLon = prevCenter && Number.isFinite(prevCenter.lng) ? prevCenter.lng : s.lon;
  const targetZoom = mapInstance ? clamp(mapInstance.getZoom(), 4, 18) : 10;
  _lastMapStoreCoordKey = storeCoordKey;
  if (!mapInstance || mapInstance._container !== mapBoxEl) {
    if (mapInstance) {
      try { mapInstance.remove(); } catch (e) {}
    }
    overlayLayerGroup = null;
    _arcRouteDraftLayerGroup = null;
    _riverArrowsLayerGroup = null;
    _liveUserGpsMarker = null;
    if (isMobileOrTabletMapMode()) {
      _ensureSquareMapCanvasSize(document.getElementById('klevArcMapStage'), mapBoxEl);
    }
    const yandexCrs = getYandexEPSG3395CRS();
    mapInstance = L.map(mapBoxEl, { ...(yandexCrs ? { crs: yandexCrs } : {}), minZoom: 4, maxZoom: 18, zoomSnap: 0, zoomDelta: 0.5, fadeAnimation: false }).setView([targetLat, targetLon], targetZoom);
    _lastMapBoxW = mapBoxEl.clientWidth || boxW;
    _lastMapBoxH = mapBoxEl.clientHeight || boxH;
    mapInstance.attributionControl.setPrefix(false);
    currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
    applyYandexTileFiltersToMap();
    if (!isMobileOrTabletMapMode()) {
      mapMarker = L.marker([s.lat, s.lon]).addTo(mapInstance);
    } else {
      mapMarker = null;
    }
    updateLiveUserGpsMarkerOnMap();

    // Автоматическая стабилизация попапов и тултипов точек горизонтально при любом угле поворота карты
    try {
      if (typeof L !== 'undefined' && L.DomUtil && typeof L.DomUtil.setPosition === 'function' && !L.DomUtil.__klevRotPatched) {
        const origSetPos = L.DomUtil.setPosition.bind(L.DomUtil);
        L.DomUtil.__klevRotPatched = true;
        L.DomUtil.setPosition = function(el, point) {
          origSetPos(el, point);
          if (el && el.classList && Math.abs(_mapRotCur % 360) > 0.1) {
            stabilizeOverlayElement(el, _mapRotCur);
          }
        };
      }
    } catch (_e) {}

    // Компенсация 1-пальцевого перетаскивания под повёрнутым #mapBox (с перепривязкой слушателя L.Draggable)
    try {
      const dr = mapInstance.dragging && mapInstance.dragging._draggable;
      if (dr && !dr.__klevRotPatched) {
        const wasEnabled = Boolean(dr._enabled);
        if (wasEnabled && typeof dr.disable === 'function') {
          try { dr.disable(); } catch (_e) {}
        }
        dr.__klevRotPatched = true;
        const origOnDown = dr._onDown.bind(dr);
        const origOnMove = dr._onMove.bind(dr);
        dr._onDown = function(e) {
          _isMapGestureActive = true;
          noteUserMapTouchInteraction();
          if (e && e.touches && e.touches.length > 1) return origOnDown(e);
          const first = (e && e.touches && e.touches[0]) || e;
          if (first && Number.isFinite(first.clientX) && Number.isFinite(first.clientY)) {
            this._klevTouchStart = { x: first.clientX, y: first.clientY };
            this._klevRotDegAtDown = _mapRotCur;
          } else {
            this._klevTouchStart = null;
            this._klevRotDegAtDown = _mapRotCur;
          }
          return origOnDown(e);
        };
        dr._onMove = function(e) {
          noteUserMapTouchInteraction();
          if (e && e.touches && e.touches.length > 1) {
            return;
          }
          const startPt = this._klevTouchStart || this._startPoint;
          const first = (e && e.touches && e.touches[0]) || e;
          if (startPt && first && Number.isFinite(first.clientX) && Number.isFinite(first.clientY)) {
            const dx = first.clientX - startPt.x;
            const dy = first.clientY - startPt.y;
            if (Math.hypot(dx, dy) > 5 && _isMapCenteredOnUser) {
              _isMapCenteredOnUser = false;
              const gpsBtn = document.getElementById('arcBtnGpsCompass');
              if (gpsBtn) gpsBtn.classList.remove('active');
              _syncCompassResetButtonUi();
            }
            const rotDeg = Number.isFinite(this._klevRotDegAtDown) ? this._klevRotDegAtDown : _mapRotCur;
            if (Math.abs(rotDeg % 360) > 0.5) {
              const { rx, ry } = rotateScreenDeltaToMap(dx, dy, rotDeg);
              const fakeEv = {
                clientX: startPt.x + rx,
                clientY: startPt.y + ry,
                target: e.target,
                preventDefault: () => { try { e.preventDefault(); } catch (_e) {} }
              };
              return origOnMove(fakeEv);
            }
          }
          return origOnMove(e);
        };
        if (wasEnabled && typeof dr.enable === 'function') {
          try { dr.enable(); } catch (_e) {}
        }
      }
    } catch (_e) {}

    // Сброс центрирования и пауза вращения компаса при ручном сдвиге карты (алгоритм r243/r244)
    mapInstance.on('dragstart', () => {
      noteUserMapTouchInteraction();
      if (_arcInspectedSpot) _spotInspectUserMoved = true;
      _isMapCenteredOnUser = false;
      const gpsBtn = document.getElementById('arcBtnGpsCompass');
      if (gpsBtn) gpsBtn.classList.remove('active');
      _syncCompassResetButtonUi();
    });
    mapInstance.on('zoomstart', () => {
      if (!_isProgrammaticAutoZoom) noteUserMapTouchInteraction();
    });
    mapInstance.on('popupclose', () => {
      _focusedCircleId = null;
    });
    mapInstance.on('popupopen move zoomend viewreset', () => {
      _commitLiveMapRotationToDom();
    });

    const clientToRotatedMapPoint = (clientX, clientY) => {
      const el = mapBoxEl;
      if (!el) return [0, 0];
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const rad = (-_mapRotCur * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      const sz = mapInstance && typeof mapInstance.getSize === 'function' ? mapInstance.getSize() : null;
      const mw = (sz && sz.x) || el.clientWidth || rect.width;
      const mh = (sz && sz.y) || el.clientHeight || rect.height;
      return [mw / 2 + rx, mh / 2 + ry];
    };

    // Одновременное перемещение (pan), зум и вращение карты двумя пальцами без срыва координат
    if (!mapBoxEl.__klevPinchRotateBound) {
      mapBoxEl.__klevPinchRotateBound = true;
      const PINCH_ROTATE_LOCK_DEG = 12;
      const PINCH_ROTATE_WHILE_ZOOM_LOCK_DEG = 22;
      const MIN_PINCH_FINGER_DIST_PX = 48;
      let _p2Active = false;
      let _p2LastDist = 0;
      let _p2LastAng = 0;
      let _p2StartAng = 0;
      let _p2LastCx = 0;
      let _p2LastCy = 0;
      let _p2TotalPanPx = 0;
      let _p2StartZoom = 14;
      let _p2BaseDist = 0;
      let _p2RotateLocked = false;
      let _p2StartMidX = 0;
      let _p2StartMidY = 0;
      let _p2MaxDistDeltaPx = 0;
      let _p2MaxPanDeltaPx = 0;

      const getTouchMetrics = (t1, t2) => {
        const dx = t2.clientX - t1.clientX;
        const dy = t2.clientY - t1.clientY;
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        return {
          dist: Math.max(10, Math.hypot(dx, dy)),
          ang: (Math.atan2(dy, dx) * 180) / Math.PI,
          cx: midX,
          cy: midY,
          midX,
          midY
        };
      };

      mapBoxEl.addEventListener('touchstart', (ev) => {
        _isMapGestureActive = true;
        noteUserMapTouchInteraction();
        if (ev.touches && ev.touches.length === 2 && mapInstance) {
          const m = getTouchMetrics(ev.touches[0], ev.touches[1]);
          _p2Active = true;
          _p2RotateLocked = false;
          _p2LastDist = m.dist;
          _p2BaseDist = m.dist;
          _p2StartAng = m.ang;
          _p2LastAng = m.ang;
          _p2LastCx = m.cx;
          _p2LastCy = m.cy;
          _p2StartMidX = m.midX;
          _p2StartMidY = m.midY;
          _p2MaxDistDeltaPx = 0;
          _p2MaxPanDeltaPx = 0;
          _p2TotalPanPx = 0;
          _p2StartZoom = mapInstance.getZoom() || 14;
          try { mapInstance.touchZoom.disable(); } catch (_e) {}
          try { mapInstance.dragging.disable(); } catch (_e) {}
        }
      }, { passive: true });

      mapBoxEl.addEventListener('touchmove', (ev) => {
        if (!_p2Active || !ev.touches || ev.touches.length !== 2 || !mapInstance) return;
        noteUserMapTouchInteraction();
        const m = getTouchMetrics(ev.touches[0], ev.touches[1]);

        // 1. Двухпальцевый сдвиг (панорамирование карты за средней точкой двух пальцев)
        const dCx = m.cx - _p2LastCx;
        const dCy = m.cy - _p2LastCy;
        _p2LastCx = m.cx;
        _p2LastCy = m.cy;
        const stepPanPx = Math.hypot(dCx, dCy);
        if (stepPanPx > 0.35) {
          _p2TotalPanPx += stepPanPx;
          const rad = (-_mapRotCur * Math.PI) / 180;
          const rx = dCx * Math.cos(rad) - dCy * Math.sin(rad);
          const ry = dCx * Math.sin(rad) + dCy * Math.cos(rad);
          try {
            mapInstance.panBy([-rx, -ry], { animate: false, noMoveStart: true });
          } catch (_e) {}
          if (_p2TotalPanPx > 6 && _isMapCenteredOnUser) {
            _isMapCenteredOnUser = false;
            const gpsBtn = document.getElementById('arcBtnGpsCompass');
            if (gpsBtn) gpsBtn.classList.remove('active');
            _syncCompassResetButtonUi();
          }
        }

        // 2. Двухпальцевый щипок (масштабирование)
        if (_p2BaseDist > 0 && Math.abs(m.dist - _p2LastDist) > 6) {
          const zDelta = Math.log2(m.dist / _p2BaseDist);
          const nextIntZoom = Math.round(clamp(_p2StartZoom + zDelta, 4, 18));
          const curZoom = mapInstance.getZoom() || 14;
          if (nextIntZoom !== curZoom) {
            try {
              _isProgrammaticAutoZoom = true;
              mapInstance.setZoom(nextIntZoom, { animate: false });
            } catch (_e) {
            } finally {
              setTimeout(() => { _isProgrammaticAutoZoom = false; }, 100);
            }
            _p2LastDist = m.dist;
          }
        }

        // 3. Двухпальцевое вращение карты с защитным замком от паразитного поворота при зуме/сдвиге
        if (m.dist < MIN_PINCH_FINGER_DIST_PX) {
          _p2LastAng = m.ang;
          return;
        }
        const distDeltaFromStart = Math.abs(m.dist - _p2BaseDist);
        const panDeltaFromStart = Math.hypot(m.midX - _p2StartMidX, m.midY - _p2StartMidY);
        if (distDeltaFromStart > _p2MaxDistDeltaPx) _p2MaxDistDeltaPx = distDeltaFromStart;
        if (panDeltaFromStart > _p2MaxPanDeltaPx) _p2MaxPanDeltaPx = panDeltaFromStart;

        if (!_p2RotateLocked) {
          const totalAngFromStart = Math.abs(shortestAngleDeltaDeg(_p2StartAng, m.ang));
          const reqDeg = (distDeltaFromStart > 28 || panDeltaFromStart > 36 || _p2MaxDistDeltaPx > 28 || _p2MaxPanDeltaPx > 36)
            ? PINCH_ROTATE_WHILE_ZOOM_LOCK_DEG
            : PINCH_ROTATE_LOCK_DEG;
          if (totalAngFromStart < reqDeg) {
            _p2LastAng = m.ang;
            return;
          }
          _p2RotateLocked = true;
          _p2LastAng = m.ang;
          return;
        }

        const dAng = shortestAngleDeltaDeg(_p2LastAng, m.ang);
        _p2LastAng = m.ang;
        if (Math.abs(dAng) > 0.25 && Math.abs(dAng) < 45) {
          _userManualRotatedMap = true;
          _applyLiveMapCanvasCompassRotation(dAng, true);
        }
      }, { passive: true });

      const endPinchRotate = (ev) => {
        noteUserMapTouchInteraction();
        if (!ev.touches || ev.touches.length === 0) {
          _isMapGestureActive = false;
        }
        if (_p2Active && (!ev.touches || ev.touches.length < 2)) {
          _lastMultiTouchEndAt = Date.now();
          _p2Active = false;
          _p2RotateLocked = false;
          if (ev.touches && ev.touches.length === 1 && mapInstance && mapInstance.dragging && mapInstance.dragging._draggable) {
            const dr = mapInstance.dragging._draggable;
            const t0 = ev.touches[0];
            dr._klevTouchStart = { x: t0.clientX, y: t0.clientY };
            dr._klevRotDegAtDown = _mapRotCur;
            if (typeof L !== 'undefined' && typeof L.point === 'function') {
              dr._startPoint = L.point(t0.clientX, t0.clientY);
            }
            if (dr._newPos) dr._startPos = dr._newPos;
          }
          try { mapInstance.touchZoom.enable(); } catch (_e) {}
          if (_arcRouteBuilderMode !== 'freehand') {
            try { mapInstance.dragging.enable(); } catch (_e) {}
          }
          _syncCompassResetButtonUi();
        }
      };
      mapBoxEl.addEventListener('touchend', endPinchRotate, { passive: true });
      mapBoxEl.addEventListener('touchcancel', endPinchRotate, { passive: true });
    }

    let _holdTimer = null;
    let _holdStartPt = null;
    let _holdLatLng = null;
    let _holdMultiTouch = false;

    const cancelMapHold = () => {
      if (_holdTimer) {
        clearTimeout(_holdTimer);
        _holdTimer = null;
      }
      _holdStartPt = null;
      _holdLatLng = null;
    };

    const applyDeliberateMapPointSelect = (lat, lng) => {
      if (_arcRouteBuilderMode) return;
      _lastLongPressAt = Date.now();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(18); } catch (_e) {}
      }
      if (inspectMode) {
        inspectWhatBitesHere(lat, lng);
        const secGeo = document.getElementById('secGeo');
        if (secGeo) render(secGeo);
      } else {
        selectTemporaryMapSpot(lat, lng);
      }
    };

    mapInstance.on('click', (e) => {
      if (_arcPickSlipwayOnMapMode && e && e.latlng) {
        const origEv = e.originalEvent;
        const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.changedTouches?.[0]?.clientX;
        const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.changedTouches?.[0]?.clientY;
        let targetLl = e.latlng;
        if (Number.isFinite(origX) && Number.isFinite(origY) && mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
          const px = clientToRotatedMapPoint(origX, origY);
          targetLl = mapInstance.containerPointToLatLng(L.point(px[0], px[1])) || e.latlng;
        }
        if (targetLl && Number.isFinite(targetLl.lat) && Number.isFinite(targetLl.lng)) {
          _applyManualSlipwayPoint(Number(targetLl.lat), Number(targetLl.lng));
        }
        return;
      }
      if (_arcRouteBuilderMode === 'waypoints' && e && e.latlng) {
        const origEv = e.originalEvent;
        const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.changedTouches?.[0]?.clientX;
        const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.changedTouches?.[0]?.clientY;
        let targetLl = e.latlng;
        if (Number.isFinite(origX) && Number.isFinite(origY) && mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
          const px = clientToRotatedMapPoint(origX, origY);
          targetLl = mapInstance.containerPointToLatLng(L.point(px[0], px[1])) || e.latlng;
        }
        if (targetLl && Number.isFinite(targetLl.lat) && Number.isFinite(targetLl.lng)) {
          _arcWaypointsDraft.push({
            lat: Number(targetLl.lat.toFixed(6)),
            lon: Number(targetLl.lng.toFixed(6))
          });
          renderArcRouteDraftAndActiveOnMap();
          const addBtn = document.getElementById('arcWpAddPointBtn');
          if (addBtn) {
            addBtn.textContent = `Добавить точку (${_arcWaypointsDraft.length})`;
          }
        }
        return;
      }
      if (_arcRouteBuilderMode === 'freehand') return;
      if (_arcInspectedSpot) {
        _closeUnifiedSpotMiniCard(true);
      }
      if (_arcPickedSpot && (Date.now() - _lastLongPressAt) > 450 && (Date.now() - _lastMultiTouchEndAt) > 350) {
        clearTemporaryMapSpot();
      }
    });

    mapInstance.on('mousedown', (e) => {
      noteUserMapTouchInteraction();
      if (_arcRouteBuilderMode) return;
      const origEv = e.originalEvent;
      if (origEv && origEv.touches && origEv.touches.length > 1) {
        _holdMultiTouch = true;
        cancelMapHold();
        return;
      }
      _holdMultiTouch = false;
      const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.touches?.[0]?.clientX;
      const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.touches?.[0]?.clientY;
      if (Number.isFinite(origX) && Number.isFinite(origY) && mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
        const px = clientToRotatedMapPoint(origX, origY);
        _holdStartPt = { x: px[0], y: px[1] };
        _holdLatLng = mapInstance.containerPointToLatLng(L.point(px[0], px[1]));
      } else {
        _holdLatLng = e.latlng;
        _holdStartPt = e.containerPoint;
      }
      if (_holdTimer) clearTimeout(_holdTimer);
      _holdTimer = setTimeout(() => {
        _holdTimer = null;
        if (!_holdMultiTouch && _holdLatLng) {
          applyDeliberateMapPointSelect(_holdLatLng.lat, _holdLatLng.lng);
        }
      }, 250);
    });

    mapInstance.on('mousemove', (e) => {
      if (!_holdStartPt) return;
      const origEv = e.originalEvent;
      const origX = Number.isFinite(origEv?.clientX) ? origEv.clientX : origEv?.touches?.[0]?.clientX;
      const origY = Number.isFinite(origEv?.clientY) ? origEv.clientY : origEv?.touches?.[0]?.clientY;
      const pt = (Number.isFinite(origX) && Number.isFinite(origY))
        ? clientToRotatedMapPoint(origX, origY)
        : (e.containerPoint ? [e.containerPoint.x, e.containerPoint.y] : null);
      if (!pt) return;
      if (Math.hypot(pt[0] - _holdStartPt.x, pt[1] - _holdStartPt.y) > 12) {
        cancelMapHold();
      }
    });

    mapInstance.on('mouseup', cancelMapHold);
    mapInstance.on('dragstart', cancelMapHold);
    mapInstance.on('movestart', cancelMapHold);
    mapInstance.on('zoomstart', cancelMapHold);

    // Дополнительно поддерживаем touchstart/touchmove/touchend напрямую на контейнере карты для мобильных браузеров и APK
    mapBoxEl.addEventListener('touchstart', (ev) => {
      noteUserMapTouchInteraction();
      if (_arcRouteBuilderMode) return;
      if (!ev.touches || ev.touches.length !== 1) {
        _holdMultiTouch = true;
        cancelMapHold();
        return;
      }
      const t = ev.touches[0];
      if (t.target && t.target.closest && t.target.closest('.leaflet-control, .leaflet-popup, .leaflet-marker-icon, button, a')) {
        cancelMapHold();
        return;
      }
      _holdMultiTouch = false;
      const px = clientToRotatedMapPoint(t.clientX, t.clientY);
      _holdStartPt = { x: px[0], y: px[1] };
      if (mapInstance && typeof mapInstance.containerPointToLatLng === 'function') {
        _holdLatLng = mapInstance.containerPointToLatLng(L.point(px[0], px[1]));
      }
      if (_holdTimer) clearTimeout(_holdTimer);
      _holdTimer = setTimeout(() => {
        _holdTimer = null;
        if (!_holdMultiTouch && _holdLatLng) {
          applyDeliberateMapPointSelect(_holdLatLng.lat, _holdLatLng.lng);
        }
      }, 250);
    }, { passive: true });

    mapBoxEl.addEventListener('touchmove', (ev) => {
      noteUserMapTouchInteraction();
      if (!ev.touches || ev.touches.length !== 1) {
        _holdMultiTouch = true;
        cancelMapHold();
        return;
      }
      if (_holdStartPt) {
        const px = clientToRotatedMapPoint(ev.touches[0].clientX, ev.touches[0].clientY);
        const dx = px[0] - _holdStartPt.x;
        const dy = px[1] - _holdStartPt.y;
        if (Math.hypot(dx, dy) > 10) {
          cancelMapHold();
        }
      }
    }, { passive: true });

    mapBoxEl.addEventListener('touchend', () => {
      noteUserMapTouchInteraction();
      cancelMapHold();
    }, { passive: true });

    mapBoxEl.addEventListener('touchcancel', cancelMapHold, { passive: true });
    mapBoxEl.addEventListener('wheel', () => { noteUserMapTouchInteraction(); cancelMapHold(); }, { passive: true });

    if (typeof mapInstance.on === 'function') {
      mapInstance.on('moveend', () => {
        _scheduleViewportPointsCountRefresh();
      });
      mapInstance.on('zoomend', () => {
        _scheduleViewportPointsCountRefresh();
        renderMapOverlays();
        updateLiveUserGpsMarkerOnMap();
        const z = mapInstance.getZoom ? (mapInstance.getZoom() || 10) : 10;
        const badge = typeof document !== 'undefined' ? document.getElementById('geoZoomScaleHintBadge') : null;
        if (badge) {
          badge.innerHTML = z >= 12
            ? 'Масштаб &lt; 1 км/см: показаны отдельные точки (слипы, коряги, стоянки)'
            : 'Обзорный масштаб: точки сгруппированы в круги с цифрой (приблизьте для деталей)';
        }
      });
    }
  } else {
    const sizeChanged = Math.abs(boxW - _lastMapBoxW) > 4 || Math.abs(boxH - _lastMapBoxH) > 4;
    if (sizeChanged) {
      const keepCenter = mapInstance.getCenter();
      const keepZoom = mapInstance.getZoom();
      _lastMapBoxW = boxW;
      _lastMapBoxH = boxH;
      mapInstance.invalidateSize({ pan: false, animate: false });
      if (keepCenter && Number.isFinite(keepCenter.lat) && Number.isFinite(keepCenter.lng)) {
        mapInstance.setView([keepCenter.lat, keepCenter.lng], keepZoom, { animate: false });
      }
    }
    if (isMobileOrTabletMapMode()) {
      if (mapMarker) {
        try { mapInstance.removeLayer(mapMarker); } catch (_e) {}
        mapMarker = null;
      }
    } else if (mapMarker) {
      mapMarker.setLatLng([s.lat, s.lon]);
    }
    updateLiveUserGpsMarkerOnMap();
    applyYandexTileFiltersToMap();
  }
  renderMapOverlays();
}
export function getMethodOptions(iceState, waterType) {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const day = s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0];
  const effIce = day?.iceState || iceState || s.iceState || 'open_water';
  const effWaterTemp = day?.waterTemp ?? 12;
  return getCompatibleMethods(fish, effIce, waterType, effWaterTemp);
}

// ============================================================================
// МЕГА-ПЕРЕРАБОТКА v2.9.0: МОБИЛЬНЫЙ / ПЛАНШЕТНЫЙ ИНТЕРФЕЙС КАРТЫ «АРКА»
// (Для компьютера сохраняется классический интерфейс карты, для мобильных и планшетов — Вариант 1 «Арка»)
// ============================================================================

let _arcUiOverride = null; // null | 'mobile' | 'desktop'
let _arcActivePopover = null; // null | 'layers' | 'spotGrid' | 'transport' | 'search'
let _arcTransportMode = 'car'; // 'car' (по умолчанию) | 'snowmobile' | 'bike' | 'boat' | 'walk'
let _arcGpsCompassState = 'off'; // 'off' | 'centered' | 'compass'
let _isMapCenteredOnUser = false;
let _isUserMoving = false;
const USER_MOVE_ON_MPS = 1.5;
const USER_MOVE_OFF_MPS = 0.7;
const USER_MOVE_OFF_HOLD_MS = 4000;
let _movingStopSinceTs = 0;
function _resolveUserMovingState(speedMps, isHeld, nowMs = Date.now()) {
  if (isHeld) {
    _movingStopSinceTs = 0;
    return false;
  }
  const sp = Number(speedMps) || 0;
  if (!_isUserMoving) {
    _movingStopSinceTs = 0;
    return sp >= USER_MOVE_ON_MPS;
  }
  if (sp >= USER_MOVE_OFF_MPS) {
    _movingStopSinceTs = 0;
    return true;
  }
  if (!_movingStopSinceTs) _movingStopSinceTs = nowMs;
  if ((nowMs - _movingStopSinceTs) >= USER_MOVE_OFF_HOLD_MS) {
    _movingStopSinceTs = 0;
    return false;
  }
  return true;
}
let _movingStartedTs = 0;
let _userManualRotatedMap = false;
let _isMapGestureActive = false;
let _lastRenderedMovingState = null;
let _lastRenderedStaleState = null;
let _prevTelemetryFix = null;
const ARC_AUTOCENTER_KEY = 'klev_pro_arc_autocenter_v1';
let _arcAutoCenterEnabled = (() => {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(ARC_AUTOCENTER_KEY);
      return v === null ? true : v === '1';
    }
  } catch (_e) {}
  return true;
})();
let _arcPickedSpot = null; // { lat, lon, title, subtitle, waterName, loading }
let _arcPickedSpotSheetOpen = false;
let _arcPickedSpotMarker = null;
let _arcInspectedSpot = null;
let _preSpotInspectView = null;
let _spotInspectUserMoved = false;

function _getEffectiveUserTransport() {
  if (getPhase3ActiveTrack()?.active && getPhase3ActiveTrack()?.multimodalPhase) {
    return getPhase3ActiveTrack().multimodalPhase === 'boat' ? 'boat' : 'car';
  }
  return _arcBuiltRoute?.transport || _arcTransportMode || 'car';
}

function _openUnifiedSpotMiniCard(spotObj) {
  if (!spotObj || !Number.isFinite(Number(spotObj.lat)) || !Number.isFinite(Number(spotObj.lon))) return;
  const lat = Number(spotObj.lat);
  const lon = Number(spotObj.lon);
  const catKey = normalizeSpotCatKey(spotObj.catKey || spotObj.cat || spotObj.category || 'bite');
  const catObj = SPOT_CATEGORIES[catKey] || { label: 'Точка на карте', short: 'Точка', color: spotObj.color || '#38bdf8' };
  const title = spotObj.title || spotObj.name || catObj.label || 'Точка на карте';
  const rawDesc = String(spotObj.desc || spotObj.metaSummary || spotObj.note || '').trim();
  const depthVal = Number(spotObj.depth || 0);
  const photo = String(spotObj.photo || spotObj.photoUrl || spotObj.imageUrl || spotObj.img || spotObj.photoDataUrl || '').trim();
  const sourceType = spotObj.sourceType || (spotObj.isSavedSpot ? 'savedSpot' : 'circleItem');
  const rawId = spotObj.rawId || spotObj.id || '';
  const isCatchRecord = Boolean(spotObj.isCatchRecord);
  const canDelete = !isCatchRecord && Boolean(
    (sourceType === 'savedSpot' && rawId) ||
    (sourceType === 'circleItem' && rawId && spotObj.canDelete)
  );

  if (!_preSpotInspectView) {
    if (_isMap3dActive() && _map3dCtrl && typeof _map3dCtrl.getView === 'function') {
      try {
        const v3 = _map3dCtrl.getView();
        if (v3 && Number.isFinite(Number(v3.lat)) && Number.isFinite(Number(v3.lon))) {
          _preSpotInspectView = { mode: '3d', ...v3 };
        }
      } catch (_eV3) {}
    } else if (mapInstance && typeof mapInstance.getCenter === 'function' && typeof mapInstance.getZoom === 'function') {
      try {
        const c2 = mapInstance.getCenter();
        const z2 = mapInstance.getZoom();
        if (c2 && Number.isFinite(Number(c2.lat)) && Number.isFinite(Number(c2.lng)) && Number.isFinite(Number(z2))) {
          _preSpotInspectView = { mode: '2d', lat: Number(c2.lat), lon: Number(c2.lng), zoom: Number(z2) };
        }
      } catch (_eV2) {}
    }
  }
  _spotInspectUserMoved = false;
  _arcPickedSpotSheetOpen = false;
  _arcInspectedSpot = {
    lat,
    lon,
    catKey,
    catLabel: catObj.short || catObj.label || 'Точка',
    color: spotObj.color || catObj.color || '#38bdf8',
    title,
    desc: rawDesc,
    depth: Number.isFinite(depthVal) && depthVal > 0 ? depthVal : 0,
    photo,
    sourceType,
    rawId,
    canDelete,
    isCatchRecord
  };

  if (_isMap3dActive() && _map3dCtrl) {
    try {
      if (typeof _map3dCtrl.focusPoint === 'function') {
        _map3dCtrl.focusPoint(lat, lon, { offsetYPx: 70, minZoom: 13.5 });
      } else if (typeof _map3dCtrl.setCenterZoom === 'function') {
        const vCur = typeof _map3dCtrl.getView === 'function' ? _map3dCtrl.getView() : null;
        _map3dCtrl.setCenterZoom(lat, lon, Math.max(Number(vCur?.zoom || 12), 13.5), true);
      }
    } catch (_eF3) {}
  } else if (mapInstance) {
    try {
      const targetZoom = Math.max(Number(typeof mapInstance.getZoom === 'function' ? mapInstance.getZoom() : 13), 13.5);
      if (typeof mapInstance.project === 'function' && typeof mapInstance.unproject === 'function' && typeof L !== 'undefined' && typeof L.point === 'function') {
        const ptPx = mapInstance.project([lat, lon], targetZoom);
        const shiftedCenter = mapInstance.unproject(L.point(ptPx.x, ptPx.y + 70), targetZoom);
        mapInstance.setView(shiftedCenter, targetZoom, { animate: true });
      } else if (typeof mapInstance.panTo === 'function') {
        mapInstance.panTo([lat, lon], { animate: true });
      }
    } catch (_eF2) {}
  }

  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) render(secGeo);
}

function _closeUnifiedSpotMiniCard(restoreCamera = true) {
  if (!_arcInspectedSpot && !_preSpotInspectView) return;
  const prevView = _preSpotInspectView;
  const shouldRestore = Boolean(restoreCamera && prevView && !_spotInspectUserMoved);
  _arcInspectedSpot = null;
  _preSpotInspectView = null;
  _spotInspectUserMoved = false;

  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo) render(secGeo);

  if (shouldRestore) {
    if (prevView.mode === '3d' && _isMap3dActive() && _map3dCtrl) {
      try {
        if (typeof _map3dCtrl.restoreView === 'function') {
          _map3dCtrl.restoreView(prevView);
        } else if (typeof _map3dCtrl.setCenterZoom === 'function') {
          _map3dCtrl.setCenterZoom(prevView.lat, prevView.lon, prevView.zoom, true, { pitch: prevView.pitch, bearing: prevView.bearing });
        }
      } catch (_eR3) {}
    } else if (prevView.mode === '2d' && mapInstance && typeof mapInstance.setView === 'function') {
      try {
        mapInstance.setView([prevView.lat, prevView.lon], prevView.zoom, { animate: true });
      } catch (_eR2) {}
    }
  }
}
let _arcCompassHeadingDeg = 0;
let _arcLastSpeedKmh = 0;
let _arcRiverFlowEnabled = true;
let _arcSwipePage = 0; // 0, 1, 2 (3 экрана по 2 плашки)
let _arcExpandedPlaqueId = null; // null | '8.1' | '8.2' | '8.3' | '8.4' | '8.5' | '8.6'
let _arcExpandedPlaqueTall = false;
let _arcSelectedSpecificFishId = null; // null = средний по ТОП-10 региона, иначе id конкретной рыбы
let _arcFullScreenWeatherOpen = false;
let _arcOfflinePromptRadiusKm = null; // null | 50 | 120

// Состояние конструктора маршрутов и ведения (п. 8.2.2, 8.2.3)
let _arcRouteBuilderMode = null; // null | 'waypoints' | 'freehand'
let _arcRouteSettingsOpen = false;
let _arcPickSlipwayOnMapMode = false;
let _arc3dLiveNavUserDisabled = false;
let _arcAuto3dMotionSinceTs = 0;

async function _applyManualSlipwayPoint(lat, lon, customLabel = '') {
  _arcPickSlipwayOnMapMode = false;
  if (!_arcBuiltRoute || !Array.isArray(_arcBuiltRoute.targetWaypoints) || !_arcBuiltRoute.targetWaypoints.length) return;
  const s = store.getState();
  const realPos = getTrueUserGpsCoords(s);
  const dStart = (realPos && Number.isFinite(Number(realPos.lat)))
    ? Math.round(calcHaversineKm(Number(realPos.lat), Number(realPos.lon), lat, lon) * 10) / 10
    : 0;
  const lastWp = _arcBuiltRoute.targetWaypoints[_arcBuiltRoute.targetWaypoints.length - 1];
  const gLat = Array.isArray(lastWp) ? Number(lastWp[0]) : Number(lastWp.lat);
  const gLon = Array.isArray(lastWp) ? Number(lastWp[1]) : Number(lastWp.lon);
  const dGoal = (Number.isFinite(gLat) && Number.isFinite(gLon))
    ? Math.round(calcHaversineKm(lat, lon, gLat, gLon) * 10) / 10
    : 0;
  const manualSlip = {
    id: `slip_manual_${Date.now()}`,
    lat: Number(lat.toFixed(6)),
    lon: Number(lon.toFixed(6)),
    name: (typeof customLabel === 'string' && customLabel.trim()) ? customLabel.trim() : 'Слип (на карте)',
    source: 'manual',
    priority: -1,
    distFromStartKm: dStart,
    distToGoalKm: dGoal
  };
  const wasStarted = Boolean(_arcBuiltRoute.started);
  const rebuilt = await computeSmartTransportRoute(_arcBuiltRoute.targetWaypoints, 'boat', _arcBuiltRoute.mode || 'waypoints', {
    startOrigin: 'user_gps',
    selectedSlipway: manualSlip,
    prevRoutePoints: Array.isArray(_arcBuiltRoute?.points) ? _arcBuiltRoute.points : null
  });
  if (rebuilt) {
    _arcBuiltRoute = rebuilt;
    _arcRouteSettingsOpen = false;
    renderArcRouteDraftAndActiveOnMap();
    if (_map3dCtrl) {
      try { _map3dCtrl.syncData(_buildMap3dSnapshotData()); } catch (_e) {}
    }
    if (wasStarted) {
      _arcBuiltRoute.started = true;
      _activatePhase3GuidanceFromBuiltRoute(_arcBuiltRoute, Boolean(_arcBuiltRoute.recordTrackAlong), _arcBuiltRoute.destTitle || 'Маршрут');
    }
    _notifyRouteBuiltResult(rebuilt);
    const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
    if (secGeo) render(secGeo);
  }
}
let _arcCorridorDrawActive = false;
let _arcRoutePatchDrawActive = false;
let _arcRoutePatchPrev3dStyle = null;

function _smoothManualStrokePts(rawPts) {
  const pts = [];
  for (const p of (rawPts || [])) {
    const la = Array.isArray(p) ? Number(p[0]) : Number(p?.lat);
    const lo = Array.isArray(p) ? Number(p[1]) : Number(p?.lon ?? p?.lng);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
    if (pts.length === 0 || calcHaversineKm(pts[pts.length - 1][0], pts[pts.length - 1][1], la, lo) >= 0.015) {
      pts.push([la, lo]);
    }
  }
  if (pts.length < 3) return pts;
  // Мягкое сглаживание дрожания пальца (1 проход Чайкина) без ухода с нарисованной протоки
  const sm = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    sm.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
    sm.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  sm.push(pts[pts.length - 1]);
  return sm;
}

function applyFreehandPatchToRoute(existingPoints, strokes) {
  let route = (Array.isArray(existingPoints) ? existingPoints : [])
    .map(p => Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lon ?? p?.lng)])
    .filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (route.length < 2 || !Array.isArray(strokes) || strokes.length === 0) return route;

  const findNearestIdx = (poly, pt) => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const d = calcHaversineKm(poly[i][0], poly[i][1], pt[0], pt[1]);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    return { idx: bestIdx, distKm: bestDist };
  };

  for (const rawStroke of strokes) {
    const stroke = _smoothManualStrokePts(rawStroke);
    if (stroke.length < 2) continue;
    let routeLenKm = 0;
    for (let i = 1; i < route.length; i++) {
      routeLenKm += calcHaversineKm(route[i - 1][0], route[i - 1][1], route[i][0], route[i][1]);
    }
    const snapKm = Math.max(0.35, Math.min(2.5, routeLenKm * 0.04));
    const startHit = findNearestIdx(route, stroke[0]);
    const endHit = findNearestIdx(route, stroke[stroke.length - 1]);

    // Сценарий А: Врезка/поправка участка (начало и конец штриха лежат рядом с маршрутом)
    if (startHit.distKm <= snapKm && endHit.distKm <= snapKm && Math.abs(endHit.idx - startHit.idx) >= 1) {
      if (startHit.idx < endHit.idx) {
        route = [...route.slice(0, startHit.idx + 1), ...stroke, ...route.slice(endHit.idx)];
      } else {
        const rev = stroke.slice().reverse();
        route = [...route.slice(0, endHit.idx + 1), ...rev, ...route.slice(startHit.idx)];
      }
    } else if (startHit.distKm <= snapKm) {
      // Сценарий Б: Достройка/перевод хвоста маршрута от точки на маршруте к новой точке
      route = [...route.slice(0, startHit.idx + 1), ...stroke];
    } else {
      // Сценарий В: Продление маршрута от текущего финиша
      route = [...route, ...stroke];
    }
  }
  return route;
}
let _arcWaypointsDraft = []; // массив { lat, lon } (НЕ соединяются линией до нажатия «Закончить и построить маршрут»!)
let _arcFreehandStrokes = []; // массив мазков, каждый мазок — массив [{lat, lon}, ...]
let _arcBuiltRoute = null; // { mode, transport, points: [[lat,lon],...], distKm, etaMin, turns: [...], started: false, paused: false, currentTurnIdx: 0, offRouteAlerted: false }
let _arcHoldStopTimer = null;
let _arcHoldStopStartTs = 0;
let _arcHoldStopProgressPct = 0;
let _arcHoldStopRaf = null;
let _arcNavSimInterval = null;

// Кэш реальных полилиний рек и ручьёв из OpenStreetMap для отрисовки стрелок течения СТРОГО по руслам рек (п. 5)
const _osmRiverWaysCache = new Map();
let _osmRiverFetchInFlight = false;
let _riverArrowsLayerGroup = null;
let _arcRouteDraftLayerGroup = null;

export function isMobileOrTabletMapMode() {
  if (typeof window === 'undefined') return false;
  let res = false;
  if (_arcUiOverride === 'desktop' || window.__KLEV_MAP_UI_OVERRIDE__ === 'desktop') {
    res = false;
  } else if (_arcUiOverride === 'mobile' || window.__KLEV_MAP_UI_OVERRIDE__ === 'mobile') {
    res = true;
  } else if (window.__KLEV_ADMIN_CONTOUR__ === true) {
    res = false;
  } else if (typeof window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__ === 'function') {
    res = !window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__();
  } else {
    const w = window.innerWidth || document.documentElement?.clientWidth || 1024;
    const ua = navigator.userAgent || '';
    const isNativeOrTma = Boolean(window.AndroidBridge) ||
      /;\s*wv\)|KlevProAPK/i.test(ua) ||
      Boolean(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData);
    const hasMobileOrTabletUa = /\b(Android|iPhone|iPad|iPod|Mobile|Tablet|Windows Phone|BlackBerry|Opera Mini|IEMobile)\b/i.test(ua);
    const isTouchHw = Boolean((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 1));
    if (isNativeOrTma || hasMobileOrTabletUa) {
      res = true;
    } else if (isTouchHw && !hasMobileOrTabletUa) {
      // На планшете или смартфоне в браузере включён режим «Версия для ПК» (Request Desktop Site)
      res = false;
    } else {
      res = w < 768;
    }
  }
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) {
        if (document.documentElement.getAttribute('data-admin-contour') !== '1') document.documentElement.setAttribute('data-admin-contour', '1');
        if (document.documentElement.getAttribute('data-desktop-web') !== '0') document.documentElement.setAttribute('data-desktop-web', '0');
      } else {
        const _targetDeskAttr = res ? '0' : '1';
        if (document.documentElement.getAttribute('data-desktop-web') !== _targetDeskAttr) {
          document.documentElement.setAttribute('data-desktop-web', _targetDeskAttr);
        }
      }
    }
  } catch (_e) {}
  return res;
}

// Отрисовка и обновление маркера реальной геопозиции пользователя с лучом «взгляда» по компасу (Замечание 6)
function buildLiveUserGpsDivIconHtml(headingDeg = 0, showCone = false, isMoving = false, isStale = false, transport = null) {
  const rot = Number.isFinite(Number(headingDeg)) ? Math.round(Number(headingDeg)) : 0;
  const staleStyle = isStale ? 'opacity:0.58;filter:grayscale(0.85);' : '';
  const effTransport = transport || _getEffectiveUserTransport();
  if (isMoving && !isStale) {
    const vehicleSvg = getMovingVehicleSvg(effTransport, { size: 40 });
    return `
      <div class="klev-live-user-gps-marker klev-live-user-gps-wrap" style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;pointer-events:none;">
        <div id="klevLiveGpsViewCone" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(${rot}deg);transition:transform 0.15s linear;">
          ${vehicleSvg}
        </div>
      </div>
    `;
  }
  const effShowCone = Boolean(showCone && !isStale);
  const dotBg = isStale ? '#94a3b8' : '#10b981';
  const dotShadow = isStale
    ? '0 0 0 4px rgba(148,163,184,0.22), 0 2px 6px rgba(0,0,0,0.45)'
    : '0 0 0 5px rgba(16,185,129,0.28), 0 2px 8px rgba(0,0,0,0.65)';
  return `
    <div class="klev-live-user-gps-marker klev-live-user-gps-wrap${isStale ? ' is-stale' : ''}" style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;pointer-events:none;${staleStyle}">
      <div id="klevLiveGpsViewCone" style="position:absolute;inset:0;display:${effShowCone ? 'flex' : 'none'};opacity:${effShowCone ? '0.95' : '0'};align-items:center;justify-content:center;transform:rotate(${rot}deg);transition:transform 0.15s linear;">
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
          <defs>
            <radialGradient id="klevCompassConeGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#10b981" stop-opacity="0.58"/>
              <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0"/>
            </radialGradient>
          </defs>
          <path d="M32 32 L14 4 A32 32 0 0 1 50 4 Z" fill="url(#klevCompassConeGrad)"/>
          <polygon points="32,5 36.5,16 32,13.5 27.5,16" fill="#10b981" stroke="#ffffff" stroke-width="1"/>
        </svg>
      </div>
      <div style="width:18px;height:18px;border-radius:999px;background:${dotBg};border:3px solid #ffffff;box-shadow:${dotShadow};position:relative;z-index:2;"></div>
    </div>
  `;
}

export {
  COMPASS_DEADBAND_DEG,
  COMPASS_ROT_DEADBAND_DEG,
  normalizeAngleDeg,
  shortestAngleDeltaDeg,
  computeHeadingAngularDiffDeg,
  isMapTiltedDeg,
  rotateScreenDeltaToMap,
  stepCompassLowPass,
  computeMapRotationStep,
  stabilizeOverlayElement,
  stabilizeMapOverlaysInBox
};
const _compassLpfState = { smoothSin: 0, smoothCos: 1, hasSample: false };
let _compassHasSample = false;
let _compassBestSource = ''; // 'gps' | 'native' | 'sensor_api' | 'abs' | 'rel'
let _compassNativePollTimer = null;
const _hdgSamples = {};
const _HDG_PRIORITY = ['gps', 'native', 'sensor_api', 'abs', 'rel'];
let _mapRotCur = 0;
let _mapRotTarget = 0;
let _lastRotFrameTs = 0;
let _mapRotSizeKey = '';
let _compassOrientationSensor = null;
let _compassOrientationAbsHandler = null;
let _compassOrientationRelHandler = null;
let _compassVisHandler = null;

function _pickHeading() {
  const now = Date.now();
  for (const src of _HDG_PRIORITY) {
    const s = _hdgSamples[src];
    if (s && now - s.ts < 1500) return { deg: s.deg, src };
  }
  return null;
}

function _stopCompassPoll() {
  if (_compassNativePollTimer) {
    clearInterval(_compassNativePollTimer);
    _compassNativePollTimer = null;
  }
}

function _stopArcCompassSensors() {
  _stopCompassPoll();
  if (typeof window !== 'undefined') {
    if (_compassOrientationAbsHandler) {
      try { window.removeEventListener('deviceorientationabsolute', _compassOrientationAbsHandler); } catch (_e) {}
      _compassOrientationAbsHandler = null;
    }
    if (_compassOrientationRelHandler) {
      try { window.removeEventListener('deviceorientation', _compassOrientationRelHandler); } catch (_e) {}
      _compassOrientationRelHandler = null;
    }
    if (_compassOrientationSensor) {
      try { _compassOrientationSensor.stop(); } catch (_e) {}
      _compassOrientationSensor = null;
    }
    if (_compassVisHandler && typeof document !== 'undefined') {
      try { document.removeEventListener('visibilitychange', _compassVisHandler); } catch (_e) {}
      _compassVisHandler = null;
    }
    window.__KLEV_ARC_COMPASS_BOUND__ = false;
  }
}

function _syncCompassResetButtonUi() {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('arcBtnCompassResetNorth');
  if (!btn) return;
  const isTilted = isMapTiltedDeg(_mapRotCur, 1.5);
  const active = _arcGpsCompassState === 'compass' || _userManualRotatedMap || isTilted;
  btn.style.display = active ? 'flex' : 'none';
  btn.style.opacity = '1';
  btn.classList.toggle('active', _arcGpsCompassState === 'compass' && _isMapCenteredOnUser);
  const svg = btn.querySelector('svg');
  if (svg) {
    svg.style.opacity = '1';
    svg.style.color = active ? '#ef4444' : 'var(--text)';
    svg.style.transform = `rotate(${Math.round(_mapRotCur)}deg)`;
  }
}

function _syncArcGpsCompassButtonsUi() {
  if (typeof document === 'undefined') return;
  const stage = document.getElementById('klevArcMapStage');
  if (stage) {
    stage.classList.toggle('compass-bearing-active', _arcGpsCompassState === 'compass');
  }
  const gpsBtn = document.getElementById('arcBtnGpsCompass');
  if (gpsBtn) {
    gpsBtn.style.opacity = '1';
    gpsBtn.classList.toggle('active', Boolean(_isMapCenteredOnUser));
    const isActiveGps = _arcGpsCompassState === 'centered' || Boolean(_isMapCenteredOnUser);
    gpsBtn.innerHTML = _arcGpsCompassState === 'compass'
      ? `<svg class="k-svg" data-compass-needle="1" style="width:22px;height:22px;opacity:1;color:#00e5ff;transform:rotate(${-_arcCompassHeadingDeg}deg);transition:transform 0.14s linear;" viewBox="0 0 24 24" fill="none"><use href="#map-compass"/></svg>`
      : `<svg class="k-svg" style="width:22px;height:22px;opacity:1;color:${isActiveGps ? 'var(--accent, var(--accent-strong))' : 'var(--text)'};" viewBox="0 0 24 24" fill="none"><use href="#map-gps"/></svg>`;
  }
  _syncCompassResetButtonUi();
}

function _setMapGesturesForCompass(_on) {
  // Перетаскивание карты всегда остаётся доступным пользователю
}

function _applyNewCompassHeading(rawDeg, sourceTag = 'rel') {
  if (!Number.isFinite(rawDeg)) return;
  const now = Date.now();
  const hasActiveNative = _hdgSamples.native && (now - _hdgSamples.native.ts < 2500);
  if (hasActiveNative && (sourceTag === 'sensor_api' || sourceTag === 'abs' || sourceTag === 'rel')) {
    return;
  }
  if (sourceTag === 'gps' && !_isUserMoving) {
    return;
  }
  _hdgSamples[sourceTag] = { deg: ((rawDeg % 360) + 360) % 360, ts: now };
  const picked = _pickHeading();
  if (!picked) return;
  _compassBestSource = picked.src;

  const lpfRes = stepCompassLowPass(_compassLpfState, picked.deg, picked.src, _arcCompassHeadingDeg);
  _compassHasSample = _compassLpfState.hasSample;
  const angularDiff = lpfRes.angularDiff;
  const stationaryDeadband = _isUserMoving ? 2.0 : 7.5;
  if (angularDiff < stationaryDeadband) {
    return;
  }
  _arcCompassHeadingDeg = lpfRes.headingDeg;

  if (typeof document !== 'undefined') {
    document.querySelectorAll('#klevLiveGpsViewCone').forEach(cone => {
      cone.style.display = 'flex';
      cone.style.opacity = '0.96';
      cone.style.transform = `rotate(${_arcCompassHeadingDeg}deg)`;
    });
    if (_map3dCtrl && _map3dCtrl.isActive() && typeof _map3dCtrl.updateUserHeading === 'function') {
      try { _map3dCtrl.updateUserHeading(_arcCompassHeadingDeg, _isUserMoving); } catch (_e3) {}
    }
    const btnNeedle = document.querySelector('#arcBtnGpsCompass svg[data-compass-needle="1"]');
    if (btnNeedle) {
      btnNeedle.style.transform = `rotate(${-_arcCompassHeadingDeg}deg)`;
    }
    const azHud = document.getElementById('arcCompassAzimuthHudVal');
    if (azHud) {
      azHud.textContent = `${_arcCompassHeadingDeg}°`;
    }
    _applyLiveMapCanvasCompassRotation();
  }
}

let _arcBottomPillsScrollLeft = 0;

let _mapRotRafId = 0;

function _ensureSquareMapCanvasSize(stage, box) {
  if (!stage || !box) return;
  const W = stage.clientWidth, H = stage.clientHeight;
  if (W < 40 || H < 40) return;
  const d = Math.ceil(Math.hypot(W, H));
  const key = `${W}x${H}`;
  const curW = parseFloat(box.style.width) || 0;
  const curH = parseFloat(box.style.height) || 0;
  const domSizeDiff = Math.abs(curW - d) > 4 || Math.abs(curH - d) > 4;
  const curSz = (mapInstance && typeof mapInstance.getSize === 'function') ? mapInstance.getSize() : null;
  const sizeMismatch = curSz && (Math.abs(curSz.x - d) > 6 || Math.abs(curSz.y - d) > 6);
  if (box.dataset.rotOn !== '1' || (key !== _mapRotSizeKey && domSizeDiff) || sizeMismatch) {
    box.style.setProperty('transition', 'none', 'important');
    box.style.setProperty('inset', 'auto', 'important');
    box.style.setProperty('width', d + 'px', 'important');
    box.style.setProperty('height', d + 'px', 'important');
    box.style.setProperty('left', ((W - d) / 2) + 'px', 'important');
    box.style.setProperty('top', ((H - d) / 2) + 'px', 'important');
    box.style.setProperty('transform-origin', '50% 50%');
    box.dataset.rotOn = '1';
    if (mapInstance) {
      _mapRotSizeKey = key;
      _lastMapBoxW = d;
      _lastMapBoxH = d;
      try {
        const keepCenter = mapInstance.getCenter();
        const keepZoom = mapInstance.getZoom();
        mapInstance.invalidateSize({ animate: false, pan: false });
        const afterCenter = mapInstance.getCenter();
        if (keepCenter && Number.isFinite(keepCenter.lat) && Number.isFinite(keepCenter.lng) &&
            (!afterCenter || calcHaversineKm(keepCenter.lat, keepCenter.lng, afterCenter.lat, afterCenter.lng) > 0.005)) {
          mapInstance.setView([keepCenter.lat, keepCenter.lng], keepZoom, { animate: false });
        }
      } catch (_e) {}
    }
  }
}

function _commitLiveMapRotationToDom() {
  if (typeof window !== 'undefined') {
    window.__KLEV_MAP_ROT_CUR_DEG__ = _mapRotCur;
  }
  if (typeof document === 'undefined') return;
  const stage = document.getElementById('klevArcMapStage');
  const box = document.getElementById('mapBox');
  if (!stage || !box) return;
  _ensureSquareMapCanvasSize(stage, box);
  if (typeof stabilizeMapOverlaysInBox === 'function') {
    stabilizeMapOverlaysInBox(box, _mapRotCur);
  } else {
    box.querySelectorAll('.leaflet-popup').forEach(pop => stabilizeOverlayElement(pop, _mapRotCur));
  }
  if (_map3dCtrl && _map3dCtrl.isActive()) {
    if (typeof _map3dCtrl.updateUserHeading === 'function') {
      _map3dCtrl.updateUserHeading(_arcCompassHeadingDeg, _isUserMoving);
    }
    if (_arcGpsCompassState === 'compass' && !_userManualRotatedMap) {
      _map3dCtrl.setBearing(_arcCompassHeadingDeg, false);
    }
  }
  const btnNeedle = document.querySelector('#arcBtnGpsCompass svg[data-compass-needle="1"]');
  if (btnNeedle) {
    btnNeedle.style.transform = `rotate(${Math.round(_mapRotCur)}deg)`;
  }
  _syncCompassResetButtonUi();
}

function _applyMapRotation(deg) {
  _mapRotCur = Number.isFinite(Number(deg)) ? Number(deg) : 0;
  _commitLiveMapRotationToDom();
}

function _scheduleCompassRotationUpdate(instant = false) {
  if (typeof document === 'undefined') return;
  const compassActive = _arcGpsCompassState === 'compass' && _isMapCenteredOnUser && _compassHasSample && !_userManualRotatedMap && !_isMapGestureActive;
  if (compassActive) {
    _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
  }
  const targetDeg = _mapRotTarget;

  if (instant || typeof requestAnimationFrame !== 'function') {
    if (_mapRotRafId) {
      try { cancelAnimationFrame(_mapRotRafId); } catch (_e) {}
      _mapRotRafId = 0;
    }
    _lastRotFrameTs = 0;
    const stepInstant = computeMapRotationStep({
      currentDeg: _mapRotCur,
      targetDeg,
      instant: true
    });
    _applyMapRotation(Number.isFinite(stepInstant.nextRotDeg) ? stepInstant.nextRotDeg : stepInstant.deg);
    return;
  }

  if (_mapRotRafId) return;

  const stepFrame = (ts) => {
    _mapRotRafId = 0;
    if (_isMapGestureActive) {
      _lastRotFrameTs = 0;
      return;
    }
    const now = Number(ts) || (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const dtMs = _lastRotFrameTs > 0 ? Math.max(8, Math.min(64, now - _lastRotFrameTs)) : 16;
    _lastRotFrameTs = now;

    const liveCompassActive = _arcGpsCompassState === 'compass' && _isMapCenteredOnUser && _compassHasSample && !_userManualRotatedMap && !_isMapGestureActive;
    if (liveCompassActive) {
      _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
    }
    const curTargetDeg = _mapRotTarget;
    const stepRes = computeMapRotationStep({
      currentDeg: _mapRotCur,
      targetDeg: curTargetDeg,
      instant: false,
      dtMs
    });
    _mapRotCur = Number.isFinite(stepRes.nextRotDeg) ? stepRes.nextRotDeg : stepRes.deg;
    _applyMapRotation(_mapRotCur);

    if (!stepRes.settled && Math.abs(shortestAngleDeltaDeg(_mapRotCur, curTargetDeg)) > 0.25) {
      _mapRotRafId = requestAnimationFrame(stepFrame);
    } else {
      const snappedDeg = Math.abs(curTargetDeg % 360) <= 0.25 ? 0 : (_mapRotCur + shortestAngleDeltaDeg(_mapRotCur, curTargetDeg));
      _lastRotFrameTs = 0;
      _applyMapRotation(snappedDeg);
    }
  };

  _mapRotRafId = requestAnimationFrame(stepFrame);
}

function _setCompassRotateMode(enabled, instant = false) {
  if (enabled) {
    _arcGpsCompassState = 'compass';
    _userManualRotatedMap = false;
    if (_compassHasSample) {
      _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
    }
  } else {
    _arcGpsCompassState = _isMapCenteredOnUser ? 'centered' : 'off';
    _userManualRotatedMap = false;
    _mapRotTarget = 0;
  }
  _scheduleCompassRotationUpdate(instant);
}

function _applyLiveMapCanvasCompassRotation(manualDegDelta = null, instant = false) {
  if (typeof document === 'undefined') return;
  const stage = document.getElementById('klevArcMapStage');
  const box = document.getElementById('mapBox');
  if (!stage || !box) return;

  // По журналу доработки (r243/r244): при ручном сдвиге карты (_isMapCenteredOnUser === false) компас перестаёт вращать карту, сохраняя текущий угол _mapRotCur
  const compassActive = _arcGpsCompassState === 'compass' && _isMapCenteredOnUser && _compassHasSample && !_userManualRotatedMap && !_isMapGestureActive;

  if (manualDegDelta !== null) {
    if (_mapRotRafId) {
      try { cancelAnimationFrame(_mapRotRafId); } catch (_e) {}
      _mapRotRafId = 0;
    }
    _lastRotFrameTs = 0;
    const rotStep = computeMapRotationStep({
      curRotDeg: _mapRotCur,
      headingDeg: _arcCompassHeadingDeg,
      compassActive,
      manualDegDelta,
      instant: true,
      userManualRotatedMap: _userManualRotatedMap,
      isCompassMode: _arcGpsCompassState === 'compass'
    });
    _mapRotCur = rotStep.nextRotDeg;
    _mapRotTarget = _mapRotCur;
    _applyMapRotation(_mapRotCur);
    return;
  }

  if (compassActive) {
    _mapRotTarget = -((Number(_arcCompassHeadingDeg) || 0) % 360);
    if (!instant && Math.abs(shortestAngleDeltaDeg(_mapRotCur, _mapRotTarget)) < COMPASS_ROT_DEADBAND_DEG && !_mapRotRafId) {
      return;
    }
    _scheduleCompassRotationUpdate(instant);
    return;
  }

  if (_arcGpsCompassState !== 'compass' && !_userManualRotatedMap) {
    _mapRotTarget = 0;
    _scheduleCompassRotationUpdate(instant);
    return;
  }

  if (instant) {
    _applyMapRotation(_mapRotCur);
  }
}

function _ensureArcCompassSensorStarted() {
  if (typeof window === 'undefined') return;
  const hasNativeCompassBridge = Boolean(
    window.AndroidBridge &&
    typeof window.AndroidBridge.setCompassActive === 'function' &&
    typeof window.AndroidBridge.getCompassHeadingDeg === 'function'
  );
  window.__KLEV_ON_NATIVE_COMPASS__ = (deg) => {
    _applyNewCompassHeading(Number(deg), 'native');
  };
  if (hasNativeCompassBridge) {
    try { window.AndroidBridge.setCompassActive(true); } catch (_e) {}
    if (!_compassNativePollTimer) {
      _compassNativePollTimer = setInterval(() => {
        try {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            _stopCompassPoll();
            return;
          }
          if (_hdgSamples.native && (Date.now() - _hdgSamples.native.ts < 350)) return;
          const d = Number(window.AndroidBridge.getCompassHeadingDeg());
          if (Number.isFinite(d) && d >= 0) {
            _applyNewCompassHeading(d, 'native');
          }
        } catch (_e) {}
      }, 350);
    }
  }
  if (window.__KLEV_ARC_COMPASS_BOUND__) return;
  window.__KLEV_ARC_COMPASS_BOUND__ = true;

  if (!hasNativeCompassBridge) {
    const extractHeadingFromEvent = (ev) => {
      if (!ev) return null;
      const scrAngle = (window.screen?.orientation && Number.isFinite(window.screen.orientation.angle))
        ? window.screen.orientation.angle
        : (Number.isFinite(window.orientation) ? Number(window.orientation) : 0);
      if (Number.isFinite(ev.webkitCompassHeading) && ev.webkitCompassHeading >= 0) {
        return (ev.webkitCompassHeading + scrAngle + 360) % 360;
      }
      if (Number.isFinite(ev.alpha)) {
        return ((360 - ev.alpha) + scrAngle + 360) % 360;
      }
      return null;
    };

    if ('ondeviceorientationabsolute' in window) {
      _compassOrientationAbsHandler = (ev) => {
        const h = extractHeadingFromEvent(ev);
        if (h !== null) _applyNewCompassHeading(h, 'abs');
      };
      window.addEventListener('deviceorientationabsolute', _compassOrientationAbsHandler, { passive: true });
    } else {
      _compassOrientationRelHandler = (ev) => {
        const h = extractHeadingFromEvent(ev);
        if (h !== null) _applyNewCompassHeading(h, ev.absolute ? 'abs' : 'rel');
      };
      window.addEventListener('deviceorientation', _compassOrientationRelHandler, { passive: true });
    }
  }

  if (typeof document !== 'undefined') {
    _compassVisHandler = () => {
      if (document.visibilityState === 'hidden') {
        _stopCompassPoll();
        try { window.AndroidBridge?.setCompassActive?.(false); } catch (_e) {}
      } else if (_arcGpsCompassState === 'compass') {
        try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
        _ensureArcCompassSensorStarted();
      }
    };
    document.addEventListener('visibilitychange', _compassVisHandler);
  }
}

let _liveUserGpsMarkerPane = null;
let _lastRenderedTransportMode = null;

function _ensureUserGpsPane(mapObj) {
  if (!mapObj || typeof mapObj.getPane !== 'function' || typeof mapObj.createPane !== 'function') return false;
  if (!mapObj.getPane('userGpsPane')) {
    const up = mapObj.createPane('userGpsPane');
    up.style.zIndex = '690';
    up.style.pointerEvents = 'none';
  }
  return true;
}

function _resolveUserGpsPaneName() {
  const isNavActive = Boolean(getPhase3ActiveTrack()?.active);
  const z = (mapInstance && typeof mapInstance.getZoom === 'function') ? Number(mapInstance.getZoom() || 0) : 0;
  if (!isNavActive && z < 14) {
    return 'markerPane';
  }
  return (mapInstance && typeof mapInstance.getPane === 'function' && mapInstance.getPane('userGpsPane'))
    ? 'userGpsPane'
    : 'markerPane';
}

export function updateLiveUserGpsMarkerOnMap() {
  _ensureArcCompassSensorStarted();
  const realPos = getTrueUserGpsCoords();
  const hasUsableGps = Boolean(realPos && (realPos.isRealGps || realPos.isLastKnown) && Number.isFinite(realPos.lat) && Number.isFinite(realPos.lon));
  if (!hasUsableGps) {
    const fbOld = document.getElementById('klevLiveGpsFallbackMarker');
    if (fbOld) fbOld.remove();
    if (_liveUserGpsMarker && mapInstance && typeof mapInstance.removeLayer === 'function') {
      try { mapInstance.removeLayer(_liveUserGpsMarker); } catch (_eRm) {}
      _liveUserGpsMarker = null;
    }
    if (_isMap3dActive() && typeof _map3dCtrl.clearUserGpsMarker === 'function') {
      try { _map3dCtrl.clearUserGpsMarker(); } catch (_e3c) {}
    }
    return;
  }
  const isStale = Boolean(!realPos.isRealGps && realPos.isLastKnown);
  const effMoving = Boolean(_isUserMoving && !isStale);
  if (_isMap3dActive()) {
    const fb3d = document.getElementById('klevLiveGpsFallbackMarker');
    if (fb3d) fb3d.remove();
    if (typeof _map3dCtrl.updateUserHeading === 'function') {
      try { _map3dCtrl.updateUserHeading(_arcCompassHeadingDeg, effMoving, realPos.lat, realPos.lon, isStale); } catch (_e3) {}
    }
  }
  // Зелёный сектор («луч взгляда» по компасу) активен при свежем GPS; при устаревшем — приглушённая серая точка
  const showCone = !isStale;
  if (!mapInstance || typeof L === 'undefined') {
    if (_isMap3dActive()) return;
    const mapBox = document.getElementById('mapBox');
    if (mapBox) {
      let fb = document.getElementById('klevLiveGpsFallbackMarker');
      if (!fb) {
        fb = document.createElement('div');
        fb.id = 'klevLiveGpsFallbackMarker';
        fb.style.cssText = 'position:absolute;left:50%;top:50%;width:64px;height:64px;transform:translate(-50%,-50%);pointer-events:none;z-index:680;';
        mapBox.appendChild(fb);
      }
      fb.innerHTML = buildLiveUserGpsDivIconHtml(_arcCompassHeadingDeg, showCone, effMoving, isStale, _getEffectiveUserTransport());
    }
    return;
  }
  const fbOld = document.getElementById('klevLiveGpsFallbackMarker');
  if (fbOld) fbOld.remove();
  _ensureUserGpsPane(mapInstance);
  const targetPane = _resolveUserGpsPaneName();
  const effTransport = _getEffectiveUserTransport();
  const html = buildLiveUserGpsDivIconHtml(_arcCompassHeadingDeg, showCone, effMoving, isStale, effTransport);
  const existingWrap = (mapInstance._container || document).querySelector('.klev-live-user-gps-wrap');
  const hasLayerOk = _liveUserGpsMarker && (typeof mapInstance.hasLayer === 'function' ? mapInstance.hasLayer(_liveUserGpsMarker) : Boolean(existingWrap));
  const paneChanged = Boolean(_liveUserGpsMarker && hasLayerOk && _liveUserGpsMarkerPane && _liveUserGpsMarkerPane !== targetPane);
  if (paneChanged) {
    try { mapInstance.removeLayer(_liveUserGpsMarker); } catch (_eRmPane) {}
    _liveUserGpsMarker = null;
  }
  if (!_liveUserGpsMarker || !hasLayerOk || paneChanged) {
    _liveUserGpsMarker = L.marker([realPos.lat, realPos.lon], {
      pane: targetPane,
      interactive: false,
      keyboard: false,
      zIndexOffset: targetPane === 'userGpsPane' ? 2800 : 100,
      icon: L.divIcon({
        className: 'klev-live-user-gps-marker',
        html,
        iconSize: [64, 64],
        iconAnchor: [32, 32]
      })
    }).addTo(mapInstance);
    _liveUserGpsMarkerPane = targetPane;
  } else {
    if (typeof _liveUserGpsMarker.setLatLng === 'function') {
      _liveUserGpsMarker.setLatLng([realPos.lat, realPos.lon]);
    }
    if (typeof _liveUserGpsMarker.setZIndexOffset === 'function') {
      _liveUserGpsMarker.setZIndexOffset(targetPane === 'userGpsPane' ? 2800 : 100);
    }
    const cone = (mapInstance._container || document).querySelector('#klevLiveGpsViewCone');
    if (cone) {
      cone.style.display = showCone ? 'flex' : 'none';
      cone.style.opacity = showCone ? '0.96' : '0';
      cone.style.transform = `rotate(${Math.round(_arcCompassHeadingDeg)}deg)`;
    } else if (existingWrap && existingWrap.parentElement) {
      existingWrap.parentElement.innerHTML = html;
    }
  }
  if ((_lastRenderedMovingState !== effMoving || _lastRenderedStaleState !== isStale || _lastRenderedTransportMode !== effTransport) && existingWrap && existingWrap.parentElement) {
    _lastRenderedMovingState = effMoving;
    _lastRenderedStaleState = isStale;
    _lastRenderedTransportMode = effTransport;
    existingWrap.parentElement.innerHTML = html;
  } else {
    _lastRenderedMovingState = effMoving;
    _lastRenderedStaleState = isStale;
    _lastRenderedTransportMode = effTransport;
  }
  if (_isMapCenteredOnUser && _arcGpsCompassState === 'compass' && mapInstance && Number.isFinite(realPos.lat) && Number.isFinite(realPos.lon)) {
    const curC = mapInstance.getCenter();
    const driftM = curC ? calcHaversineKm(curC.lat, curC.lng, realPos.lat, realPos.lon) * 1000 : 999;
    if (driftM >= 2.5) {
      try { mapInstance.setView([realPos.lat, realPos.lon], mapInstance.getZoom(), { animate: false }); } catch (_e) {}
    }
  }
}

if (typeof window !== 'undefined') {
  window.__KLEV_IS_MOBILE_MAP_MODE__ = isMobileOrTabletMapMode;
  window.__KLEV_SET_MAP_UI_MODE_OVERRIDE__ = (mode) => {
    _arcUiOverride = mode;
    window.__KLEV_MAP_UI_OVERRIDE__ = mode;
    const rootEl = document.documentElement;
    const isMob = isMobileOrTabletMapMode();
    const _nextMobAttr = isMob ? '0' : '1'; if (rootEl.getAttribute('data-desktop-web') !== _nextMobAttr) { rootEl.setAttribute('data-desktop-web', _nextMobAttr); }
    const isArc = isMob && (store.getState().route === 'geo');
    rootEl.setAttribute('data-arc-map-active', isArc ? '1' : '0');
    const secGeo = document.getElementById('secGeo');
    if (secGeo) render(secGeo);
    const secLog = document.getElementById('secLog');
    if (secLog && typeof window.__KLEV_RENDER_LOG__ === 'function') window.__KLEV_RENDER_LOG__(secLog);
  };
}

// Встроенный высокоточный гидрографический каркас рек ЯНАО / ХМАО (р. Седэяха, р. Тамчара-Яха, р. Варенга-Яха, р. Евояха, р. Пур, р. Хадуттэ, р. Надым, р. Таз)
// С плотной детализацией изгибов русел внутри Нового Уренгоя, Коротчаево и Уренгоя для 100% водной маршрутизации лодки
const BUILTIN_RIVER_HYDRO_WAYS = [
  {
    id: 'hydro_sedeyakha',
    type: 'river',
    name: 'р. Седэяха',
    pts: [
      [66.1180, 76.4800], [66.1145, 76.5120], [66.1110, 76.5410], [66.1072, 76.5690],
      [66.1030, 76.5940], [66.0985, 76.6150], [66.0942, 76.6310], [66.0902, 76.6435],
      [66.0872, 76.6525], [66.0852, 76.6605], [66.0840, 76.6685], [66.0832, 76.6765],
      [66.0825, 76.6845], [66.0818, 76.6925], [66.0812, 76.7010], [66.0806, 76.7105],
      [66.0798, 76.7205], [66.0788, 76.7310], [66.0778, 76.7420], [66.0765, 76.7540],
      [66.0750, 76.7665], [66.0732, 76.7800], [66.0712, 76.7950], [66.0690, 76.8110],
      [66.0660, 76.8290], [66.0628, 76.8480], [66.0595, 76.8670], [66.0560, 76.8860],
      [66.0522, 76.9050], [66.0485, 76.9240], [66.0448, 76.9410], [66.0410, 76.9560]
    ]
  },
  {
    id: 'hydro_tamcharayakha',
    type: 'river',
    name: 'р. Тамчара-Яха',
    pts: [
      [66.0450, 76.5800], [66.0510, 76.5980], [66.0570, 76.6160], [66.0625, 76.6330],
      [66.0675, 76.6490], [66.0720, 76.6625], [66.0760, 76.6735], [66.0795, 76.6805],
      [66.0825, 76.6845]
    ]
  },
  {
    id: 'hydro_varengayakha',
    type: 'river',
    name: 'р. Варенга-Яха',
    pts: [
      [66.1280, 76.6250], [66.1190, 76.6520], [66.1100, 76.6780], [66.1010, 76.7020],
      [66.0925, 76.7210], [66.0850, 76.7330], [66.0778, 76.7420]
    ]
  },
  {
    id: 'hydro_evoyakha',
    type: 'river',
    name: 'р. Евояха',
    pts: [
      [65.9400, 76.6200], [65.9600, 76.6750], [65.9800, 76.7350], [66.0000, 76.7980],
      [66.0160, 76.8550], [66.0290, 76.9080], [66.0410, 76.9560], [66.0395, 76.9950],
      [66.0365, 77.0450], [66.0325, 77.1050], [66.0280, 77.1650], [66.0210, 77.2500],
      [66.0130, 77.3450], [66.0040, 77.4400], [65.9950, 77.5350], [65.9860, 77.6300],
      [65.9780, 77.7250], [65.9710, 77.8150], [65.9660, 77.9050], [65.9620, 77.9850],
      [65.9590, 78.0650], [65.9560, 78.1350], [65.9540, 78.1850]
    ]
  },
  {
    id: 'hydro_pur',
    type: 'river',
    name: 'р. Пур',
    pts: [
      [64.9200, 77.8200], [65.0800, 77.8600], [65.2400, 77.9100], [65.4000, 77.9600],
      [65.5500, 78.0200], [65.6800, 78.0750], [65.7800, 78.1150], [65.8500, 78.1450],
      [65.8900, 78.1520], [65.9080, 78.1420], [65.9220, 78.1360], [65.9350, 78.1440],
      [65.9460, 78.1620], [65.9540, 78.1820], [65.9615, 78.1920], [65.9690, 78.1840],
      [65.9760, 78.1710], [65.9830, 78.1650], [65.9910, 78.1720], [65.9985, 78.1860],
      [66.0060, 78.1980], [66.0145, 78.2030], [66.0235, 78.1960], [66.0320, 78.1890],
      [66.0410, 78.1950], [66.0500, 78.2080], [66.0580, 78.2150], [66.0720, 78.2190],
      [66.0880, 78.2220], [66.1150, 78.2280], [66.1750, 78.2420], [66.2400, 78.2600],
      [66.3200, 78.2850], [66.4200, 78.3100], [66.5400, 78.3300], [66.6800, 78.3400],
      [66.8200, 78.3200]
    ]
  },
  {
    id: 'hydro_khadutte',
    type: 'river',
    name: 'р. Хадуттэ',
    pts: [
      [66.4800, 76.7500], [66.4650, 77.0500], [66.4500, 77.3800], [66.4350, 77.7200],
      [66.4250, 78.0200], [66.4200, 78.3100]
    ]
  },
  {
    id: 'hydro_nadym',
    type: 'river',
    name: 'р. Надым',
    pts: [
      [65.3500, 72.6500], [65.4600, 72.5800], [65.5400, 72.5300], [65.6500, 72.4800],
      [65.8000, 72.3800], [66.0000, 72.2200], [66.1800, 72.0500]
    ]
  },
  {
    id: 'hydro_taz',
    type: 'river',
    name: 'р. Таз',
    pts: [
      [66.8500, 79.2500], [67.0500, 79.0500], [67.2500, 78.9200], [67.4700, 78.7300]
    ]
  }
];

// Встроенный каркас объездных дорог, зимников и периметральных магистралей (Новый Уренгой — Коротчаево — Уренгой)
// Исключает проезд снегохода, велосипеда или авто сквозь дома даже при отсутствии ответа внешних серверов OSRM/Overpass
const BUILTIN_SNOWMOBILE_BYPASS_WAYS = [
  {
    id: 'bypass_north_ring',
    hw: 'track',
    pts: [
      [66.0920, 76.6320], [66.0922, 76.6480], [66.0915, 76.6650], [66.0912, 76.6820],
      [66.0908, 76.7010], [66.0900, 76.7250], [66.0885, 76.7520], [66.0860, 76.7820]
    ]
  },
  {
    id: 'street_26_kpss',
    hw: 'secondary',
    pts: [
      [66.0858, 76.6320], [66.0860, 76.6480], [66.0862, 76.6565], [66.0865, 76.6680],
      [66.0868, 76.6805], [66.0872, 76.6950], [66.0875, 76.7120]
    ]
  },
  {
    id: 'street_leningradsky',
    hw: 'primary',
    pts: [
      [66.0808, 76.6350], [66.0810, 76.6480], [66.0812, 76.6565], [66.0814, 76.6680],
      [66.0816, 76.6805], [66.0818, 76.6950]
    ]
  },
  {
    id: 'street_geologorazvedchikov',
    hw: 'tertiary',
    pts: [
      [66.0762, 76.6380], [66.0764, 76.6565], [66.0766, 76.6680], [66.0768, 76.6805],
      [66.0770, 76.6950], [66.0765, 76.7150]
    ]
  },
  {
    id: 'bypass_south_taezhnaya',
    hw: 'track',
    pts: [
      [66.0715, 76.6320], [66.0718, 76.6565], [66.0720, 76.6680], [66.0722, 76.6805],
      [66.0725, 76.6950], [66.0720, 76.7200], [66.0700, 76.7500], [66.0665, 76.7820]
    ]
  },
  {
    id: 'meridian_west_obyezdnaya',
    hw: 'track',
    pts: [
      [66.0715, 76.6320], [66.0762, 76.6380], [66.0808, 76.6350], [66.0858, 76.6320], [66.0920, 76.6320]
    ]
  },
  {
    id: 'meridian_yubileynaya',
    hw: 'secondary',
    pts: [
      [66.0718, 76.6565], [66.0764, 76.6565], [66.0812, 76.6565], [66.0862, 76.6565], [66.0915, 76.6650]
    ]
  },
  {
    id: 'meridian_molodezhnaya',
    hw: 'tertiary',
    pts: [
      [66.0720, 76.6680], [66.0766, 76.6680], [66.0814, 76.6680], [66.0865, 76.6680], [66.0915, 76.6650]
    ]
  },
  {
    id: 'meridian_internatsionalnaya',
    hw: 'secondary',
    pts: [
      [66.0722, 76.6805], [66.0768, 76.6805], [66.0816, 76.6805], [66.0868, 76.6805], [66.0912, 76.6820]
    ]
  },
  {
    id: 'meridian_east_industrial',
    hw: 'track',
    pts: [
      [66.0725, 76.6950], [66.0770, 76.6950], [66.0818, 76.6950], [66.0872, 76.6950], [66.0908, 76.7010]
    ]
  },
  {
    id: 'meridian_far_east_zimnik',
    hw: 'track',
    pts: [
      [66.0665, 76.7820], [66.0732, 76.7800], [66.0800, 76.7810], [66.0860, 76.7820]
    ]
  },
  {
    id: 'highway_nur_korotchaevo_urengoy',
    hw: 'track',
    pts: [
      [66.0725, 76.6950], [66.0665, 76.7820], [66.0580, 76.9200], [66.0480, 77.1200],
      [66.0350, 77.3500], [66.0150, 77.6000], [65.9900, 77.8500], [65.9650, 78.0500],
      [65.9470, 78.1490], [65.9550, 78.2500], [65.9630, 78.3690]
    ]
  }
];

// ============================================================================
// УМНЫЙ РОУТИНГ (слипы, Overpass, WaterNavMesh, OSRM) вынесен в ./geo.smart-router.js (r337)
// ============================================================================
let _activeRouteAbortCtrl = null;
let _arcStartZonePromptOpen = false;
let _arcRouteBuildSeq = 0;

// ============================================================================
// БАТИМЕТРИЯ И МОБИЛЬНЫЙ ИНТЕРФЕЙС КАРТЫ «АРКА» вынесены в ./geo.mobile-ui.js (r338)
// ============================================================================

export function render(container) {
  if (!container) return;
  const s = store.getState();
  if (isMobileOrTabletMapMode()) {
    renderArcMobileMap(container, s, null);
    return;
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-arc-map-active', '0');
  }
  const prevScrolls = Array.from(container.querySelectorAll('.chip-scroll-row')).map(el => el.scrollLeft);
  const availableWaters = getAvailableWaterTypes(s.basinCode, s.lat, s.lon);
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const showDrawer = true;
  const compatibleMethods = getMethodOptions(s.iceState, s.water);
  const activeRadius = s.waterRadiusKm === 120 ? 120 : 50;
  const isProMode = s.appMode === 'pro';
  const mapCounts = computeDeduplicatedMapCounts(s);
  const thematicCount = mapCounts.thematicCount;
  const circleBlurCount = mapCounts.circleBlurCount;
  const crewExactCount = mapCounts.crewExactCount;
  const mineMapCount = mapCounts.mineMapCount;
  const foreignMapCount = mapCounts.foreignMapCount;
  const prevLiveMapBox = (mapInstance && mapInstance._container && container.contains(mapInstance._container))
    ? mapInstance._container
    : null;
  if (prevLiveMapBox && prevLiveMapBox.parentNode) {
    prevLiveMapBox.parentNode.removeChild(prevLiveMapBox);
  }
  const isPassportCollapsed = typeof window !== 'undefined' && window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__ === true;
  container.innerHTML = `
    <div class="klev-desktop-map-bento-grid" id="desktopBentoMapGrid" data-passport-collapsed="${isPassportCollapsed ? '1' : '0'}">
      <!-- ЛЕВАЯ КОЛОНКА (span-8 или span-12): Интерактивный холст карты, переключатель 3 слоёв, быстрый поиск и слои меток -->
      <div class="bento-card klev-desktop-map-left-col" style="padding:14px 16px;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="section-title" style="margin:0;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> Карта глубин, водоём и точки</span>
            <span class="pill pill-ice" style="font-size:12px;font-weight:800;">${escapeHtml(s.locLabel || 'Регион РФ')} • ${s.lat.toFixed(2)}°N, ${s.lon.toFixed(2)}°E</span>
          </div>
          <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="map-layer-switcher" style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <button type="button" class="pill-btn map-layer-btn ${currentLayerKey === 'yandex_map' ? 'active btn-accent' : ''}" data-map-layer="yandex_map" style="padding:5px 11px;font-size:12px;font-weight:800;">Схема 3D</button>
              <button type="button" class="pill-btn map-layer-btn ${currentLayerKey === 'yandex_hybrid' || currentLayerKey === 'yandex_sat' ? 'active btn-accent' : ''}" data-map-layer="yandex_hybrid" style="padding:5px 11px;font-size:12px;font-weight:800;">Гибрид Яндекс</button>
              <button type="button" class="pill-btn map-layer-btn ${currentLayerKey === 'yandex_dark' ? 'active btn-accent' : ''}" data-map-layer="yandex_dark" style="padding:5px 11px;font-size:12px;font-weight:800;">Ночь</button>
              <button type="button" class="pill-btn" id="desktopMap3DTiltToggleBtn" style="padding:5px 11px;font-size:12px;font-weight:800;" title="Включить 3D-наклон карты 35 градусов">3D Наклон 35°</button>
            </div>
            <button type="button" class="pill-btn ${!isPassportCollapsed ? 'active' : ''}" id="desktopMapTogglePassportBtn" style="padding:5px 11px;font-size:12px;font-weight:800;" title="Свернуть или развернуть правую колонку паспорта водоёма">
              ${isPassportCollapsed ? 'Паспорт водоёма ◂' : 'Паспорт водоёма ▸'}
            </button>
          </div>
        </div>

        <div class="geo-auth-only-block" style="display:grid;grid-template-columns:minmax(220px,1.4fr) auto;gap:8px;align-items:center;">
          <div style="display:flex;gap:6px;">
            <input type="search" id="geoSearchInput" class="input" style="flex:1;min-height:38px;" placeholder="Поиск реки, озера, города или посёлка РФ...">
            <button type="button" class="btn btn-sm btn-accent" id="geoSearchBtn" style="min-height:38px;padding:0 14px;font-weight:800;">Найти</button>
          </div>
          <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            <button type="button" class="btn btn-sm" id="geoGpsBtn" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" stroke="#38bdf8" stroke-width="1.6"/><circle cx="12" cy="12" r="1.8" fill="#10b981"/></svg> <span class="geo-full-only-inline">Мой GPS</span><span class="geo-guest-only-inline">Где я</span></button>
            <button type="button" class="btn btn-sm ${inspectMode ? 'btn-good' : 'btn-accent'}" id="geoInspectModeBtn" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;" title="Показать рыб, которые клюют в выбранной точке водоёма">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              <span class="geo-full-only-inline">${inspectMode ? 'Разведка ВКЛ' : 'Что здесь клюёт?'}</span>
              <span class="geo-guest-only-inline">Кто здесь клюёт</span>
            </button>
            <button type="button" class="btn btn-sm geo-auth-only-block" id="geoSaveSpotBtn" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;">+ Точка в закладки</button>
            <button type="button" class="btn btn-sm btn-good geo-auth-only-block" id="geoQuickLogCatchBtn" style="display:none;">+ Записать в журнал</button>
            <button type="button" class="btn btn-sm btn-accent geo-auth-only-block" id="geoOpenOfflineMapsBtn" style="display:none;">Офлайн-карты</button>
            <button type="button" class="btn btn-sm btn-accent geo-auth-only-block" id="geoOpenPhase3RoutesBtn" style="display:none;border-color:transparent;">Мои маршруты</button>
          </div>
        </div>

        <div class="geo-auth-only-block" style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span style="font-size:12px;color:var(--muted);font-weight:800;">Фильтры Яндекс Карты:</span>
            <button type="button" class="w-chip ${yandexMapFilters.hydro ? 'active' : ''}" data-ymap-filter="hydro" style="min-height:26px;padding:2px 9px;font-size:12px;">Контраст русел и проток</button>
            <button type="button" class="w-chip ${(yandexMapFilters.labels || currentLayerKey === 'yandex_hybrid') ? 'active' : ''}" data-ymap-filter="labels" style="min-height:26px;padding:2px 9px;font-size:12px;">Названия рек и дорог</button>
            <button type="button" class="w-chip ${yandexMapFilters.dim ? 'active' : ''}" data-ymap-filter="dim" style="min-height:26px;padding:2px 9px;font-size:12px;">Антиблик (вечерний)</button>
            ${isUserAdmin(s) ? `<button type="button" class="w-chip ${isOfflineMapTestModeActive() ? 'active' : ''}" id="geoToggleOfflineSimChip" style="min-height:26px;padding:2px 9px;font-size:12px;${isOfflineMapTestModeActive() ? 'border-color:var(--good);color:var(--good);font-weight:900;' : ''}">${isOfflineMapTestModeActive() ? 'Тест офлайн: ВКЛ' : 'Тест без сети'}</button>` : ''}
          </div>
          <span id="geoZoomScaleHintBadge" style="color:var(--accent);font-size:12px;font-weight:700;">${(mapInstance && mapInstance.getZoom && mapInstance.getZoom() >= 12) ? 'Масштаб < 1 км/см: показаны отдельные точки' : 'Обзорный масштаб: точки сгруппированы в круги'}</span>
        </div>

        ${inlineGpsHint ? `<div style="padding:7px 11px;border-radius:var(--r-sm);background:var(--pill-warn-bg);color:var(--pill-warn-text);font-size:var(--fs-xs);font-weight:700;line-height:1.4;">${inlineGpsHint}</div>` : ''}
        ${(isOfflineMapTestModeActive() && isUserAdmin(s)) ? `<div style="padding:6px 10px;border-radius:8px;background:rgba(16,185,129,0.14);border:1.5px solid var(--good);display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:800;color:var(--good);"><span>РЕЖИМ ПРОВЕРКИ ОФЛАЙН-КАРТЫ: интернет отключён</span><button type="button" class="btn btn-sm" id="geoDisableOfflineSimBannerBtn" style="min-height:44px;padding:1px 8px;font-size:12px;">Выключить</button></div>` : ''}
        ${(typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) ? `
          <div id="cwMapPickFloatingBanner" style="padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.16);border:1.5px solid var(--good);display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12px;font-weight:800;color:var(--text);line-height:1.38;">
              Выбор точки улова на карте: нажмите на нужное место водоёма на карте ниже (сейчас: <b>${escapeHtml(s.locLabel)} • ${escapeHtml(s.selectedWaterName || 'водоём')}</b>, ${s.lat.toFixed(4)}°N, ${s.lon.toFixed(4)}°E) и подтвердите выбор.
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="btn btn-sm btn-good" id="cwConfirmMapSpotReturnBtn" style="min-height:36px;font-weight:900;">Подтвердить точку для улова</button>
              <button type="button" class="btn btn-sm" id="cwCancelMapSpotReturnBtn" style="min-height:36px;font-weight:800;">Вернуться без изменений</button>
            </div>
          </div>
        ` : ''}

        <div id="geoMapSection" style="display:${showDrawer ? 'block' : 'none'};">
          <div id="geoActiveRouteLiveHudMount" style="display:none;"></div>
          <div id="mapBox" role="application" aria-label="Карта выбора водоёма"></div>
        </div>

        <div class="geo-auth-only-block">
          ${(() => {
            const totalSourcesPts = thematicCount + circleBlurCount + crewExactCount;
            const allSourcesSelected = Boolean(visibleMapLayers.mySpots && visibleMapLayers.circleBlur && visibleMapLayers.crewExact);
            const activeSourceNames = [];
            if (visibleMapLayers.mySpots) activeSourceNames.push(`Ориентиры (${thematicCount})`);
            if (visibleMapLayers.circleBlur) activeSourceNames.push(`Круг (${circleBlurCount})`);
            if (visibleMapLayers.crewExact) activeSourceNames.push(`Экипаж (${crewExactCount})`);
            const sourcesBtnText = allSourcesSelected
              ? `1. Слои: Все точки (${totalSourcesPts})`
              : (activeSourceNames.length > 0 ? `1. Слои: ${activeSourceNames.join(', ')}` : '1. Слои: Скрыты (0)');

            const totalOwnerPts = mineMapCount + foreignMapCount;
            const bothOwnersSelected = Boolean(visibleMapLayers.showMine && visibleMapLayers.showForeign);
            const ownerBtnText = bothOwnersSelected
              ? `2. Чьи: Все точки (${totalOwnerPts})`
              : (visibleMapLayers.showMine
                  ? `2. Чьи: Мои (${mineMapCount})`
                  : (visibleMapLayers.showForeign ? `2. Чьи: Чужие (${foreignMapCount})` : '2. Чьи: Скрыты (0)'));

            const allCatsList = Object.values(SPOT_CATEGORIES);
            const selCats = visibleMapLayers.selectedCategories instanceof Set ? visibleMapLayers.selectedCategories : new Set(allCatsList.map(c => c.id));
            const allCatsSelected = selCats.size >= allCatsList.length;
            const catBtnText = allCatsSelected
              ? `3. Ориентиры водоёма: Все точки (${thematicCount})`
              : (selCats.size > 0
                  ? `3. Ориентиры: ${allCatsList.filter(c => selCats.has(c.id)).map(c => c.short).join(', ')}`
                  : '3. Ориентиры: Не выбраны (0)');

            const catDescriptions = {
              slip: 'Съезд для спуска ПВХ-лодки или катера на воду',
              snag: 'Подводный коряжник, топляк или бровка (стоянка рыбы)',
              camp: 'Береговая поляна для палатки, костра или стоянки авто',
              danger: 'Опасный участок, мель, топляк, промоина или запретка',
              hazard: 'Тонкий лёд, промоина, майна, мель, камень или старая сеть',
              bite: 'Рабочая яма, русловой свал или точка активного клёва',
              shop: 'Рыболовный магазин (живец, мотыль, прикормка, снасти)'
            };

            return `
              <div id="geoMapLayersMultiSelectCard" style="padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:12px;width:100%;display:flex;flex-direction:column;gap:6px;">
                <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
                  <button type="button" class="btn btn-sm ${allSourcesSelected ? 'btn-accent' : ''}" data-ms-dropdown-toggle="sources" style="width:100%;min-width:0;min-height:44px;justify-content:space-between;padding:4px 8px;font-size:12px;font-weight:800;text-align:left;">
                    <span id="msSourcesSummaryLbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(sourcesBtnText)}</span>
                    <span style="flex-shrink:0;margin-left:4px;font-size:12px;">▾</span>
                  </button>
                  <button type="button" class="btn btn-sm ${bothOwnersSelected ? 'btn-accent' : 'btn-good'}" data-ms-dropdown-toggle="ownership" style="width:100%;min-width:0;min-height:44px;justify-content:space-between;padding:4px 8px;font-size:12px;font-weight:800;text-align:left;">
                    <span id="msOwnershipSummaryLbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(ownerBtnText)}</span>
                    <span style="flex-shrink:0;margin-left:4px;font-size:12px;">▾</span>
                  </button>
                  <button type="button" class="btn btn-sm ${allCatsSelected ? 'btn-accent' : ''}" data-ms-dropdown-toggle="categories" style="width:100%;min-width:0;min-height:44px;justify-content:space-between;padding:4px 8px;font-size:12px;font-weight:800;text-align:left;">
                    <span id="msCategoriesSummaryLbl" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(catBtnText)}</span>
                    <span style="flex-shrink:0;margin-left:4px;font-size:12px;">▾</span>
                  </button>
                </div>

                <div id="msDropdownPanel_sources" style="display:${visibleMapLayers.openDropdown === 'sources' ? 'flex' : 'none'};flex-direction:column;gap:5px;padding:7px 9px;background:var(--card);border:1px solid var(--accent);border-radius:8px;">
                  <label style="display:flex;align-items:center;gap:7px;padding:4px;border-bottom:1px dashed var(--border);cursor:pointer;font-size:12px;font-weight:900;color:var(--accent);">
                    <input type="checkbox" data-ms-source-all="1" ${allSourcesSelected ? 'checked' : ''} style="width:15px;height:15px;flex-shrink:0;">
                    <span>Все точки и слои на карте (${totalSourcesPts})</span>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-source-item="mySpots" ${visibleMapLayers.mySpots ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Ориентиры водоёма и закладки (${thematicCount})</div></div>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-source-item="circleBlur" ${visibleMapLayers.circleBlur ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Сводки сообщества «Круг» ±5 км (${circleBlurCount})</div></div>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-source-item="crewExact" ${visibleMapLayers.crewExact ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Точные точки закрытого «Экипажа» (${crewExactCount})</div></div>
                  </label>
                </div>

                <div id="msDropdownPanel_ownership" style="display:${visibleMapLayers.openDropdown === 'ownership' ? 'flex' : 'none'};flex-direction:column;gap:5px;padding:7px 9px;background:var(--card);border:1px solid var(--accent);border-radius:8px;">
                  <label style="display:flex;align-items:center;gap:7px;padding:4px;border-bottom:1px dashed var(--border);cursor:pointer;font-size:12px;font-weight:900;color:var(--accent);">
                    <input type="checkbox" data-ms-owner-all="1" ${bothOwnersSelected ? 'checked' : ''} style="width:15px;height:15px;flex-shrink:0;">
                    <span>Все точки: Мои и Чужие (${totalOwnerPts})</span>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-owner-item="mine" ${visibleMapLayers.showMine ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Мои личные точки и закладки (${mineMapCount})</div></div>
                  </label>
                  <label style="display:flex;align-items:flex-start;gap:7px;padding:3px 4px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" data-ms-owner-item="foreign" ${visibleMapLayers.showForeign ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                    <div><div style="font-weight:800;color:var(--text);">Точки других рыболовов (${foreignMapCount})</div></div>
                  </label>
                </div>

                <div id="msDropdownPanel_categories" style="display:${visibleMapLayers.openDropdown === 'categories' ? 'flex' : 'none'};flex-direction:column;gap:5px;padding:7px 9px;background:var(--card);border:1px solid var(--accent);border-radius:8px;">
                  <label style="display:flex;align-items:center;gap:7px;padding:4px;border-bottom:1px dashed var(--border);cursor:pointer;font-size:12px;font-weight:900;color:var(--accent);">
                    <input type="checkbox" data-ms-cat-all="1" ${allCatsSelected ? 'checked' : ''} style="width:15px;height:15px;flex-shrink:0;">
                    <span>Все типы точек водоёма (${thematicCount})</span>
                  </label>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px;">
                    ${allCatsList.map(cat => `
                      <label style="display:flex;align-items:flex-start;gap:6px;padding:3px 4px;cursor:pointer;font-size:12px;">
                        <input type="checkbox" data-ms-cat-item="${cat.id}" ${selCats.has(cat.id) ? 'checked' : ''} style="margin-top:2px;width:15px;height:15px;flex-shrink:0;">
                        <div>
                          <div style="font-weight:800;color:var(--text);display:flex;align-items:center;gap:4px;">${cat.icon} <span>${escapeHtml(cat.short)}</span></div>
                          <div style="font-size:12px;color:var(--muted);line-height:1.25;">${escapeHtml(catDescriptions[cat.id] || cat.short)}</div>
                        </div>
                      </label>
                    `).join('')}
                  </div>
                </div>
              </div>
            `;
          })()}
        </div>

        ${inspectedPoint ? `
          <div class="glass-panel" id="geoScoutResultCard" style="border:1.5px solid var(--good);padding:10px 12px;border-radius:14px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
              <div>
                <span class="pill pill-good" style="font-size:12px;">Разведка точки (без перезаписи вашей локации)</span>
                <div style="font-weight:800;font-size:var(--fs-md);margin-top:4px;">
                  ${escapeHtml(inspectedPoint.settlementLabel)} • ${escapeHtml(inspectedPoint.primaryWaterName)}
                </div>
                <div style="font-size:var(--fs-xs);color:var(--muted);">
                  ${escapeHtml(inspectedPoint.basinName)} (${inspectedPoint.lat.toFixed(3)}°N, ${inspectedPoint.lon.toFixed(3)}°E)
                </div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin-top:8px;">
              ${inspectedPoint.topSpecies.map(item => {
                const tone = item.score >= 60 ? 'var(--good)' : (item.score >= 38 ? 'var(--warn)' : 'var(--bad)');
                return `
                  <div style="padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:var(--fs-xs);">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <b>${escapeHtml(item.fish.name)}</b>
                      <span style="font-weight:800;color:${tone};">${item.score}%</span>
                    </div>
                    <div style="font-size:12px;color:var(--muted);margin-top:2px;">${escapeHtml(item.methodText)}</div>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:8px;border-top:1px solid var(--border);">
              <button type="button" class="btn btn-sm btn-accent" id="scoutApplyLocationBtn" style="flex:2;min-width:170px;">Сделать основной точкой</button>
              <button type="button" class="btn btn-sm" id="scoutCloseBtn" style="flex:1;min-width:110px;">Закрыть</button>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- ПРАВАЯ КОЛОНКА (span-4): Сворачиваемый «Паспорт водоёма», выбор локации/водоёма, Ихтиобаза и батиметрия -->
      <div class="bento-card klev-desktop-map-right-col" id="desktopMapWaterPassportPanel" style="padding:14px 16px;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div>
            <span class="pill pill-ice" style="font-size:12px;font-weight:900;">Паспорт водоёма</span>
            <div style="font-size:15px;font-weight:900;color:var(--text);margin-top:4px;">
              ${escapeHtml(s.selectedWaterName || prof.name || 'Водоём региона')}
            </div>
            <div style="font-size:12px;color:var(--muted);font-weight:700;">
              ${getWaterTypeShortTag(s.water)} • Диапазон глубин: ${prof.minD}–${prof.maxD} м
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;font-size:12px;">
          <div class="glass-panel" style="padding:8px 10px;border-radius:12px;">
            <div style="color:var(--muted);font-weight:700;">Горизонт ловли</div>
            <div id="geoCurrentHorizonVal" style="font-weight:900;font-size:13.5px;color:var(--accent);margin-top:2px;">${s.depth.toFixed(1)} м (свал / русло)</div>
          </div>
          <div class="glass-panel" style="padding:8px 10px;border-radius:12px;">
            <div style="color:var(--muted);font-weight:700;">Скорость течения</div>
            <div style="font-weight:800;color:var(--text);margin-top:2px;">${prof.flow > 1.5 ? 'Умеренное (~0.45 м/с)' : (prof.flow > 0.3 ? 'Слабое (~0.2 м/с)' : 'Стоячая вода (0.05 м/с)')}</div>
          </div>
          <div class="glass-panel" style="grid-column:1 / -1;padding:8px 10px;border-radius:12px;">
            <div style="color:var(--muted);font-weight:700;">Характер рельефа и донный грунт</div>
            <div style="font-weight:800;color:var(--text);margin-top:2px;">${prof.flow > 1.5 ? 'Русловая бровка, песчано-галечный свал' : 'Илисто-глинистое дно, перепады глубин, старичные ямы'}</div>
          </div>
        </div>

        ${(() => {
          const rawPlaces = (s.nearbyPlaces && s.nearbyPlaces.length) ? [...s.nearbyPlaces] : getNearestRussianSettlements(s.lat, s.lon, 24, 180);
          if (!rawPlaces.length) return '';
          const curCity = String(s.locLabel || s.locAdmin2 || '').toLowerCase();
          rawPlaces.sort((a, b) => {
            const aSel = curCity && (a.name.toLowerCase() === curCity || curCity.includes(a.name.toLowerCase().split('(')[0].trim()));
            const bSel = curCity && (b.name.toLowerCase() === curCity || curCity.includes(b.name.toLowerCase().split('(')[0].trim()));
            if (aSel && !bSel) return -1;
            if (!aSel && bSel) return 1;
            return (a.distKm || 0) - (b.distKm || 0);
          });
          return `
            <div class="geo-auth-only-block">
              <label for="geoNearbyPlaceSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:4px;">
                ГОРОД / НАСЕЛЁННЫЙ ПУНКТ (${rawPlaces.length} в регионе):
              </label>
              <select id="geoNearbyPlaceSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
                ${rawPlaces.map((p, idx) => `
                  <option value="${p.lat},${p.lon},${escapeHtml(p.name)}" ${idx === 0 ? 'selected' : ''}>
                    ${escapeHtml(p.name)} — ${p.distKm <= 1 ? 'текущая локация' : (p.distKm + ' км')}
                  </option>
                `).join('')}
              </select>
            </div>
          `;
        })()}

        <div class="geo-auth-only-block" style="display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <label for="geoNearbyWaterSelect" style="font-size:12px;color:var(--muted);font-weight:800;">
              ВОДОЁМЫ В РАДИУСЕ ДО ${activeRadius} КМ (${(s.nearbyWaters || []).length} шт.):
            </label>
            <div style="display:inline-flex;gap:4px;">
              <button type="button" class="btn btn-sm ${activeRadius === 50 ? 'btn-accent' : ''}" data-water-radius="50" style="min-height:44px;padding:2px 8px;font-size:12px;">До 50 км</button>
              <button type="button" class="btn btn-sm ${activeRadius === 120 ? 'btn-accent' : ''}" data-water-radius="120" style="min-height:44px;padding:2px 8px;font-size:12px;">До 120 км</button>
            </div>
          </div>
          ${(() => {
            const curatedWaters = getNearestRussianWaters(s.lat, s.lon, s.basinCode, s.isCoastal, 40, activeRadius);
            const mergedMap = new Map();
            for (const cw of curatedWaters) mergedMap.set((cw.name || '').toLowerCase(), cw);
            if (Array.isArray(s.nearbyWaters)) {
              for (const nw of s.nearbyWaters) {
                const k = (nw.name || '').toLowerCase();
                if (k && !mergedMap.has(k)) mergedMap.set(k, nw);
              }
            }
            const rawWaters = Array.from(mergedMap.values());
            const selNameNorm = String(s.selectedWaterName || '').toLowerCase().trim();
            rawWaters.sort((a, b) => {
              const aName = String(a.name || '').toLowerCase().trim();
              const bName = String(b.name || '').toLowerCase().trim();
              const aExact = Boolean(selNameNorm && (aName === selNameNorm || aName.includes(selNameNorm) || selNameNorm.includes(aName)));
              const bExact = Boolean(selNameNorm && (bName === selNameNorm || bName.includes(selNameNorm) || selNameNorm.includes(bName)));
              if (aExact && !bExact) return -1;
              if (!aExact && bExact) return 1;
              const aTypeMatch = a.wType === s.water;
              const bTypeMatch = b.wType === s.water;
              if (aTypeMatch && !bTypeMatch) return -1;
              if (!aTypeMatch && bTypeMatch) return 1;
              return (a.distKm || 0) - (b.distKm || 0);
            });
            return `
              <select id="geoNearbyWaterSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
                ${rawWaters.map((w, idx) => {
                  const cleanLbl = String(w.label || w.name || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();
                  return `<option value="${escapeHtml(w.wType)}|${escapeHtml(w.name || cleanLbl)}|${w.defDepth || ''}|${w.lat || ''}|${w.lon || ''}" ${idx === 0 ? 'selected' : ''}>${escapeHtml(cleanLbl)}</option>`;
                }).join('')}
              </select>
              ${(() => {
                const activeWaterTitle = s.selectedWaterName || rawWaters[0]?.name || prof.shortName || 'Водоём';
                const ecoreg = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, activeWaterTitle);
                const basinTitle = ecoreg.displayBasinName || BASIN_CONFIGS[s.basinCode]?.name || 'Бассейн РФ';
                const dayObj = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || null;
                const rTypes = new Set((rawWaters || []).map(w => w.wType).concat([s.water]));
                const hasCool = s.water === 'cooling_reservoir' || rTypes.has('cooling_reservoir');
                const isCoastLocal = Boolean(s.isCoastal || s.water.startsWith('sea') || rTypes.has('sea_gulf') || rTypes.has('open_sea'));
                const waterSpecies = FISH_DB.filter(f => f.legal !== 'redbook' && isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, activeRadius, rTypes, isCoastLocal, hasCool, activeWaterTitle));
                const sigSet = new Map((ecoreg.signatureSpecies || []).map((id, i) => [id, i]));
                const ranked = rankSpeciesWithUserPriority(
                  waterSpecies.map(f => {
                    const compat = getCompatibleMethods(f, dayObj?.iceState || s.iceState, s.water, dayObj?.waterTemp ?? 10);
                    const bestM = compat[0]?.val || s.method;
                    const sc = dayObj ? calcDayBest(f, dayObj, bestM, s.water, s.depth, s.normPress, dayObj.iceState || s.iceState) : 65;
                    const sIdx = sigSet.has(f.id) ? sigSet.get(f.id) : -1;
                    const bonus = sIdx >= 0 ? Math.max(6, 24 - sIdx * 2) : 0;
                    return { fish: f, score: sc, rank: sc + bonus };
                  }),
                  s.userProfile?.targetSpecies || [],
                  s.favorites || []
                ).slice(0, 6);
                if (!ranked.length) return '';
                return `
                  <div id="geoWaterIchthyoCard" class="glass-panel" style="margin-top:4px;padding:9px 11px;border-radius:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;font-size:12px;margin-bottom:6px;">
                      <span style="font-weight:800;color:var(--accent);">Ихтиобаза (${waterSpecies.length} видов):</span>
                      <span style="color:var(--muted);font-size:12px;">${escapeHtml(basinTitle)}</span>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;">
                      ${ranked.map(item => {
                        const isCur = item.fish.id === s.fishId;
                        const col = item.score >= 65 ? 'var(--good)' : (item.score >= 42 ? 'var(--warn)' : 'var(--muted)');
                        return `<button type="button" class="btn btn-sm ${isCur ? 'btn-accent' : ''}" data-water-ichthyo-fish="${item.fish.id}" style="min-height:44px;padding:3px 8px;font-size:12px;justify-content:space-between;">
                          <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.fish.name.split(' ')[0])}</span>
                          <b style="color:${isCur ? '#fff' : col};margin-left:3px;">${item.score}%</b>
                        </button>`;
                      }).join('')}
                    </div>
                  </div>
                `;
              })()}
            `;
          })()}
        </div>

        <div class="geo-auth-only-block" style="display:flex;flex-direction:column;gap:8px;">
          <div>
            <label for="geoWaterSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:3px;">ТИП ВОДНОГО ОБЪЕКТА (БИОТОП)</label>
            <select id="geoWaterSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${(() => {
                const sortedBiotopes = [...availableWaters].sort((a, b) => (a.id === s.water ? -1 : (b.id === s.water ? 1 : 0)));
                return sortedBiotopes.map((w, idx) => `<option value="${w.id}" ${idx === 0 ? 'selected' : ''}>${String(w.name || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('');
              })()}
            </select>
          </div>
          <div>
            <label for="geoMethodSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:3px;">СПОСОБ ЛОВЛИ И РАБОЧАЯ СНАСТЬ</label>
            <select id="geoMethodSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${(() => {
                const sortedMethods = [...compatibleMethods].sort((a, b) => (a.val === s.method ? -1 : (b.val === s.method ? 1 : 0)));
                return sortedMethods.map((m, idx) => `<option value="${m.val}" ${idx === 0 ? 'selected' : ''}>${String(m.text || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('');
              })()}
            </select>
          </div>
          <div>
            <label for="geoDepthRange" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:2px;">
              РАБОЧАЯ ГЛУБИНА В ТОЧКЕ: <span id="geoDepthVal" style="color:var(--accent);font-weight:900;">${s.depth.toFixed(1)}</span> м (${prof.minD}–${prof.maxD} м)
            </label>
            <input type="range" id="geoDepthRange" min="${prof.minD}" max="${prof.maxD}" step="0.1" value="${s.depth}" style="width:100%;margin-top:4px;">
          </div>
        </div>

        <div class="glass-panel geo-auth-only-block" style="padding:9px 11px;border-radius:12px;display:flex;flex-direction:column;gap:6px;font-size:12px;">
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:800;color:var(--text);">
            <input type="checkbox" id="geoToggleBathymetryLayerChk" ${_bathymetryLayerEnabled ? 'checked' : ''} style="width:15px;height:15px;accent-color:var(--accent);">
            <span>Цветовой слой глубин (изобаты) на карте</span>
          </label>
          <label class="btn btn-sm btn-accent" style="cursor:pointer;margin:0;min-height:30px;padding:3px 10px;font-size:12px;font-weight:800;justify-content:center;">
            Загрузить лог эхолота (.GPX / .CSV / .KML / .JSON)
            <input type="file" id="geoBathymetryFileInput" accept=".gpx,.csv,.kml,.xml,.json,*/*" style="display:none;">
          </label>
        </div>

        ${s.savedSpots.length ? `
          <div class="geo-auth-only-block" style="display:flex;flex-direction:column;gap:5px;">
            <div style="font-size:12px;color:var(--muted);font-weight:800;">ВАШИ ЗАКЛАДКИ (${s.savedSpots.length}):</div>
            <div class="chip-scroll-row">
              ${s.savedSpots.map(sp => `
                <span class="w-chip" style="gap:6px;">
                  <button type="button" style="background:none;border:none;cursor:pointer;font-weight:700;color:var(--text);" data-load-spot="${sp.id}">${(SPOT_CATEGORIES[sp.category] || SPOT_CATEGORIES.bite).icon} ${escapeHtml(sp.name)}</button>
                  <button type="button" style="background:none;border:none;cursor:pointer;color:var(--bad);" data-del-spot="${sp.id}" aria-label="Удалить точку">×</button>
                </span>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="geo-auth-only-block" style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;">
          <span style="font-weight:800;color:${isGeoDistributionConsentActive() ? 'var(--good)' : 'var(--muted)'};">
            ${isGeoDistributionConsentActive() ? '[ВКЛ] Передача геоданных в сеть' : '[Локально] Геоданные на устройстве'}
          </span>
          ${isGeoDistributionConsentActive() ? `
            <button type="button" class="btn btn-sm" id="geoRevokeConsentQuickBtn" style="min-height:44px;padding:2px 8px;font-size:12px;color:var(--bad);">Отозвать</button>
          ` : `
            <button type="button" class="btn btn-sm btn-accent" id="geoGrantConsentQuickBtn" style="min-height:44px;padding:2px 8px;font-size:12px;">Дать согласие</button>
          `}
        </div>
      </div>
    </div>
  `;
 if (prevLiveMapBox) {
   const newSlot = container.querySelector('#mapBox');
   if (newSlot && newSlot.parentNode) {
     newSlot.parentNode.replaceChild(prevLiveMapBox, newSlot);
   }
 }
 bindGeoEvents(container, showDrawer);
 const newRows = container.querySelectorAll('.chip-scroll-row');
 newRows.forEach((el, idx) => {
 if (Array.isArray(prevScrolls) && prevScrolls[idx] > 0) el.scrollLeft = prevScrolls[idx];
 });
}
function bindGeoEvents(container, showDrawer) {
  const togglePassportBtn = container.querySelector('#desktopMapTogglePassportBtn');
  if (togglePassportBtn) {
    togglePassportBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined') {
        window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__ = !window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__;
      }
      const gridEl = container.querySelector('#desktopBentoMapGrid');
      const collapsedNow = Boolean(typeof window !== 'undefined' && window.__KLEV_DESKTOP_MAP_PASSPORT_COLLAPSED__);
      if (gridEl) gridEl.setAttribute('data-passport-collapsed', collapsedNow ? '1' : '0');
      togglePassportBtn.classList.toggle('active', !collapsedNow);
      togglePassportBtn.textContent = collapsedNow ? 'Паспорт водоёма ◂' : 'Паспорт водоёма ▸';
      setTimeout(() => {
        if (mapInstance && typeof mapInstance.invalidateSize === 'function') {
          mapInstance.invalidateSize();
        }
      }, 60);
    });
  }
  const tilt3dBtn = container.querySelector('#desktopMap3DTiltToggleBtn');
  if (tilt3dBtn) {
    tilt3dBtn.addEventListener('click', () => {
      tilt3dBtn.classList.toggle('active');
      const mb = container.querySelector('#mapBox');
      if (mb) {
        const isTilted = tilt3dBtn.classList.contains('active');
        mb.style.transform = isTilted ? 'perspective(1400px) rotateX(18deg)' : 'none';
        mb.style.transition = 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)';
      }
    });
  }
 const toggleBtn = container.querySelector('#geoToggleMapBtn');
 if (toggleBtn) {
 toggleBtn.addEventListener('click', () => {
 mapOpen = !mapOpen;
 render(container);
 });
 }
 const inspectBtn = container.querySelector('#geoInspectModeBtn');
 if (inspectBtn) {
 inspectBtn.addEventListener('click', () => {
 if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
   flashHighlightElement('#geoWaterIchthyoCard', { scroll: true, block: 'center', delayMs: 30 });
   showToast('Нажмите на кнопку с названием рыбы ниже для расчёта клёва', 'good');
   return;
 }
 inspectMode = !inspectMode;
 if (inspectMode) {
 mapOpen = true;
 const st = store.getState();
 if (!inspectedPoint) {
 inspectWhatBitesHere(st.lat, st.lon);
 }
 showToast(' Включён режим разведки «Что здесь клюёт?»: тапните в любую точку карты или выберите посёлок ниже!', 'good');
 } else {
 inspectedPoint = null;
 }
 render(container);
 if (inspectMode) {
   flashHighlightElement(['#geoScoutResultCard', '#mapBox'], { scroll: true, block: 'center', delayMs: 80 });
 }
 });
 }
 const scoutApplyBtn = container.querySelector('#scoutApplyLocationBtn');
 if (scoutApplyBtn && inspectedPoint) {
 scoutApplyBtn.addEventListener('click', () => {
 const pt = inspectedPoint;
 inspectMode = false;
 inspectedPoint = null;
 setLocation(pt.lat, pt.lon);
 showToast(` Основная точка перенесена: ${pt.settlementLabel}`, 'good');
 flashHighlightElement(['#mapBox', '#geoWaterIchthyoCard'], { scroll: true, block: 'center', delayMs: 80 });
 });
 }
 const scoutCloseBtn = container.querySelector('#scoutCloseBtn');
 if (scoutCloseBtn) {
 scoutCloseBtn.addEventListener('click', () => {
 inspectMode = false;
 inspectedPoint = null;
 render(container);
 });
 }
 const gpsBtn = container.querySelector('#geoGpsBtn');
 if (gpsBtn) gpsBtn.addEventListener('click', () => {
   requestGPS(container);
   flashHighlightElement(['#mapBox', '#geoWaterIchthyoCard'], { scroll: true, block: 'center', delayMs: 80 });
 });
 const saveSpotBtn = container.querySelector('#geoSaveSpotBtn');
 if (saveSpotBtn) saveSpotBtn.addEventListener('click', () => openSaveSpotModal());
  container.querySelector('#geoOpenPhase3RoutesBtn')?.addEventListener('click', () => {
    openPhase3RoutesModal(container);
  });
  container.querySelector('#geoGrantConsentQuickBtn')?.addEventListener('click', () => {
    ensureGeoDistributionConsent('публикации точек в Круг, Экипаж и Чаты', () => {
      render(container);
    });
  });
  container.querySelector('#geoRevokeConsentQuickBtn')?.addEventListener('click', () => {
    if (typeof window !== 'undefined' && typeof window.__KLEV_REVOKE_GEO_CONSENT__ === 'function') {
      window.__KLEV_REVOKE_GEO_CONSENT__(() => render(container));
    } else {
      setGeoDistributionConsentState(false);
      showToast('Согласие на передачу геоданных отозвано', 'info');
      render(container);
    }
  });
  const offlineMapsBtn = container.querySelector('#geoOpenOfflineMapsBtn');
  if (offlineMapsBtn) {
    offlineMapsBtn.addEventListener('click', () => {
      const stNow = store.getState();
      const mapCenter = (mapInstance && typeof mapInstance.getCenter === 'function') ? mapInstance.getCenter() : null;
      const effCenterLat = (mapCenter && Number.isFinite(mapCenter.lat)) ? mapCenter.lat : stNow.lat;
      const effCenterLon = (mapCenter && Number.isFinite(mapCenter.lng)) ? mapCenter.lng : stNow.lon;
      const nearSettle = findNearestRussianSettlement(effCenterLat, effCenterLon);
      const curatedW = getNearestRussianWaters(effCenterLat, effCenterLon, stNow.basinCode, stNow.isCoastal, 24, 120);
      const movedFromHome = calcHaversineKm(effCenterLat, effCenterLon, stNow.lat, stNow.lon) > 5;
      const waterTitle = movedFromHome
        ? (curatedW[0]?.name ? `${curatedW[0].name} (${nearSettle?.name || 'Район карты'})` : (nearSettle?.name || 'Выбранный участок карты'))
        : (stNow.selectedWaterName || stNow.locAdmin2 || stNow.locLabel || 'Район рыбалки');
      const userSpotPts = [
        { lat: stNow.lat, lon: stNow.lon, isPrioritySpot: true },
        ...(Array.isArray(stNow.savedSpots) ? stNow.savedSpots : []).map(sp => ({ lat: Number(sp.lat), lon: Number(sp.lon), isPrioritySpot: true })),
        ...(Array.isArray(stNow.circleItems) ? stNow.circleItems : []).filter(ci => ci && Number.isFinite(Number(ci.lat)) && Number.isFinite(Number(ci.lon))).map(ci => ({ lat: Number(ci.lat), lon: Number(ci.lon), isPrioritySpot: true }))
      ];
      const allWaterPts = [
        ...userSpotPts,
        ...curatedW,
        ...(Array.isArray(stNow.nearbyWaters) ? stNow.nearbyWaters : [])
      ];
      let currentVpBounds = null;
      if (mapInstance && typeof mapInstance.getBounds === 'function') {
        try {
          const b = mapInstance.getBounds();
          if (b) {
            currentVpBounds = {
              north: b.getNorth(),
              south: b.getSouth(),
              east: b.getEast(),
              west: b.getWest()
            };
          }
        } catch (_e) {}
      }
      openOfflineMapsManagerModal({
        centerLat: effCenterLat,
        centerLon: effCenterLon,
        locationTitle: waterTitle,
        waterPoints: allWaterPts,
        viewportBounds: currentVpBounds,
        onSelectPackLocation: (pk) => {
          if (pk && Number.isFinite(pk.centerLat) && Number.isFinite(pk.centerLon)) {
            if (pk.layerMode === 'satellite' && currentLayerKey === 'yandex_map') {
              currentLayerKey = 'yandex_hybrid';
            } else if (pk.layerMode === 'scheme' && currentLayerKey !== 'yandex_map') {
              currentLayerKey = 'yandex_map';
            }
            if (mapInstance) {
              if (currentTileLayer) mapInstance.removeLayer(currentTileLayer);
              currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
            }
            setLocation(pk.centerLat, pk.centerLon, false, pk.radiusKm >= 100 ? 11 : 13);
            render(container);
            showToast(`Переход к офлайн-карте: ${pk.title} (${pk.radiusKm} км)`, 'good');
          }
        },
        onAfterChange: () => {
          if (mapInstance) {
            if (currentTileLayer) mapInstance.removeLayer(currentTileLayer);
            currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
          }
          renderMapOverlays();
          render(container);
        }
     });
   });
 }
  const toggleOfflineSim = () => {
    setOfflineMapTestMode(!isOfflineMapTestModeActive());
    if (mapInstance) {
      if (currentTileLayer) mapInstance.removeLayer(currentTileLayer);
      currentTileLayer = createResilientTileLayer(currentLayerKey).addTo(mapInstance);
    }
    render(container);
    showToast(
      isOfflineMapTestModeActive()
        ? 'Режим проверки «Без сети» включён: карта загружается только из памяти устройства'
        : 'Обычный гибридный режим карты восстановлен',
      isOfflineMapTestModeActive() ? 'good' : 'info'
    );
  };
  container.querySelector('#geoToggleOfflineSimChip')?.addEventListener('click', toggleOfflineSim);
  container.querySelector('#geoDisableOfflineSimBannerBtn')?.addEventListener('click', toggleOfflineSim);
 const quickCatchBtn = container.querySelector('#geoQuickLogCatchBtn');
 if (quickCatchBtn) {
 quickCatchBtn.addEventListener('click', () => {
 const sNow = store.getState();
 events.emit('forecast:hourSelected', {
 dayIdx: sNow.dayIdx ?? 2,
 hour: sNow.selectedHour ?? new Date().getHours()
 });
 });
 }
 const shareCrewBtn = container.querySelector('#geoShareCrewBtn');
 if (shareCrewBtn) {
 shareCrewBtn.addEventListener('click', () => {
 events.emit('circle:openShareModal', { mode: 'crew' });
 });
 }
  const syncFilterButtonsInPlace = () => {
    container.querySelectorAll('[data-toggle-overlay]').forEach(b => {
      const k = b.getAttribute('data-toggle-overlay');
      b.classList.toggle('btn-accent', Boolean(visibleMapLayers[k]));
    });
    container.querySelectorAll('[data-map-owner]').forEach(b => {
      const ow = b.getAttribute('data-map-owner');
      b.classList.toggle('btn-accent', (ow === 'all' || ow === 'foreign') && visibleMapLayers.ownership === ow);
      b.classList.toggle('btn-good', ow === 'mine' && visibleMapLayers.ownership === 'mine');
    });
    container.querySelectorAll('[data-spot-cat-filter]').forEach(b => {
      const sc = b.getAttribute('data-spot-cat-filter');
      b.classList.toggle('active', visibleMapLayers.spotCategory === sc);
    });
    container.querySelectorAll('[data-map-layer]').forEach(b => {
      const lk = b.getAttribute('data-map-layer');
      b.classList.toggle('btn-accent', currentLayerKey === lk);
    });
    container.querySelectorAll('[data-ymap-filter]').forEach(b => {
      const fk = b.getAttribute('data-ymap-filter');
      const isAct = fk === 'labels' ? Boolean(yandexMapFilters.labels || currentLayerKey === 'yandex_hybrid') : Boolean(yandexMapFilters[fk]);
      b.classList.toggle('active', isAct);
    });
  };
  // Обработчики 3 раскрывающихся списков с многократным выбором (Источники, Принадлежность, Категории точек)
  container.querySelectorAll('[data-ms-dropdown-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ddKey = btn.getAttribute('data-ms-dropdown-toggle') || '';
      visibleMapLayers.openDropdown = (visibleMapLayers.openDropdown === ddKey) ? '' : ddKey;
      ['sources', 'ownership', 'categories'].forEach(k => {
        const panel = container.querySelector(`#msDropdownPanel_${k}`);
        if (panel) panel.style.display = (visibleMapLayers.openDropdown === k) ? 'flex' : 'none';
      });
    });
  });

  const syncMultiSelectLayerState = () => {
    visibleMapLayers.ownership = (visibleMapLayers.showMine && visibleMapLayers.showForeign)
      ? 'all'
      : (visibleMapLayers.showMine ? 'mine' : (visibleMapLayers.showForeign ? 'foreign' : 'none'));
    const allCatIds = Object.keys(SPOT_CATEGORIES);
    visibleMapLayers.spotCategory = (visibleMapLayers.selectedCategories.size >= allCatIds.length)
      ? 'all'
      : (visibleMapLayers.selectedCategories.size === 1 ? Array.from(visibleMapLayers.selectedCategories)[0] : 'multi');
    renderMapOverlays();
    render(container);
  };

  container.querySelector('[data-ms-source-all]')?.addEventListener('change', (ev) => {
    const chk = Boolean(ev.target.checked);
    visibleMapLayers.mySpots = chk;
    visibleMapLayers.circleBlur = chk;
    visibleMapLayers.crewExact = chk;
    syncMultiSelectLayerState();
  });
  container.querySelectorAll('[data-ms-source-item]').forEach(inp => {
    inp.addEventListener('change', (ev) => {
      const k = inp.getAttribute('data-ms-source-item');
      if (k && k in visibleMapLayers) {
        visibleMapLayers[k] = Boolean(ev.target.checked);
        syncMultiSelectLayerState();
      }
    });
  });

  container.querySelector('[data-ms-owner-all]')?.addEventListener('change', (ev) => {
    const chk = Boolean(ev.target.checked);
    visibleMapLayers.showMine = chk;
    visibleMapLayers.showForeign = chk;
    syncMultiSelectLayerState();
  });
  container.querySelectorAll('[data-ms-owner-item]').forEach(inp => {
    inp.addEventListener('change', (ev) => {
      const k = inp.getAttribute('data-ms-owner-item');
      if (k === 'mine') visibleMapLayers.showMine = Boolean(ev.target.checked);
      if (k === 'foreign') visibleMapLayers.showForeign = Boolean(ev.target.checked);
      syncMultiSelectLayerState();
    });
  });

  container.querySelector('[data-ms-cat-all]')?.addEventListener('change', (ev) => {
    const chk = Boolean(ev.target.checked);
    if (chk) {
      visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
    } else {
      visibleMapLayers.selectedCategories = new Set();
    }
    syncMultiSelectLayerState();
  });
  container.querySelectorAll('[data-ms-cat-item]').forEach(inp => {
    inp.addEventListener('change', (ev) => {
      const catId = inp.getAttribute('data-ms-cat-item');
      if (!catId) return;
      if (!(visibleMapLayers.selectedCategories instanceof Set)) {
        visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
      }
      if (ev.target.checked) visibleMapLayers.selectedCategories.add(catId);
      else visibleMapLayers.selectedCategories.delete(catId);
      syncMultiSelectLayerState();
    });
  });

  container.querySelectorAll('[data-spot-cat-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.getAttribute('data-spot-cat-filter') || 'all';
      if (f === 'all') {
        visibleMapLayers.selectedCategories = new Set(Object.keys(SPOT_CATEGORIES));
      } else {
        visibleMapLayers.selectedCategories = new Set([f]);
      }
      syncMultiSelectLayerState();
    });
  });
 _bindDesktopBathyControls(container, showDrawer, syncFilterButtonsInPlace);
 ensureGlobalMapPopupActionsBound();
 ensureNetworkTileRecoveryBound();
}

function ensureGlobalMapPopupActionsBound() {
 if (typeof document !== "undefined" && !window.__KLEV_MAP_POPUP_ACTIONS_BOUND__) {
 window.__KLEV_MAP_POPUP_ACTIONS_BOUND__ = true;
 document.addEventListener("click", (e) => {
 const yandexTermsLink = e.target.closest?.('a[href*="yandex.ru/legal/maps_termsofuse"]');
 if (yandexTermsLink && !yandexTermsLink.hasAttribute('data-allow-ext-nav')) {
  e.preventDefault();
  e.stopPropagation();
  const href = yandexTermsLink.getAttribute('href') || 'https://yandex.ru/legal/maps_termsofuse/';
  const termsHtml = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.5;">
      <div style="padding:12px 14px;background:var(--panel);border:1px solid var(--border);border-radius:10px;color:var(--text);display:flex;flex-direction:column;gap:8px;">
        <div style="font-weight:900;font-size:14px;color:var(--accent);">Условия использования сервиса Яндекс.Карты</div>
        <div>1. Картографические материалы и спутниковые снимки предоставляются ООО «Яндекс» исключительно для личного некоммерческого использования пользователями приложения.</div>
        <div>2. Любое копирование, коммерческое распространение или перепродажа картографических тайлов без письменного согласия правообладателя запрещены.</div>
        <div>3. Полный текст актуального лицензионного соглашения доступен на официальном сайте правообладателя: <code>https://yandex.ru/legal/maps_termsofuse/</code>.</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn btn-good" id="yandexTermsBackToAppBtn" style="min-height:42px;font-weight:900;justify-content:center;">
          Вернуться в приложение
        </button>
        <button type="button" class="btn btn-sm" id="yandexTermsOpenExtBrowserBtn" style="min-height:42px;font-weight:800;justify-content:center;">
          Открыть в браузере
        </button>
      </div>
    </div>
  `;
  openModal('Условия использования Яндекс.Карт', termsHtml, (bEl) => {
    bEl.querySelector('#yandexTermsBackToAppBtn')?.addEventListener('click', () => closeModal());
    bEl.querySelector('#yandexTermsOpenExtBrowserBtn')?.addEventListener('click', () => {
      openExternalMapNavigatorUrl(href);
    });
  });
  return;
 }
 const navSpotBtn = e.target.closest?.("[data-popup-nav-spot]");
 if (navSpotBtn) {
  const nlat = parseFloat(navSpotBtn.getAttribute("data-nav-lat"));
  const nlon = parseFloat(navSpotBtn.getAttribute("data-nav-lon"));
  const ntitle = navSpotBtn.getAttribute("data-nav-title") || "Точка ловли";
  const ncat = navSpotBtn.getAttribute("data-nav-cat") || "Точка на карте";
  if (Number.isFinite(nlat) && Number.isFinite(nlon)) {
   openNavigateToSpotChoiceModal({ lat: nlat, lon: nlon, title: ntitle, categoryLabel: ncat });
  }
  return;
 }
 const focusPtBtn = e.target.closest?.("[data-popup-focus-point]");
 if (focusPtBtn) {
  const pid = focusPtBtn.getAttribute("data-popup-focus-point");
  const plat = parseFloat(focusPtBtn.getAttribute("data-popup-focus-lat"));
  const plon = parseFloat(focusPtBtn.getAttribute("data-popup-focus-lon"));
  if (pid && Number.isFinite(plat) && Number.isFinite(plon)) {
   focusCircleOnMap(pid, plat, plon);
  }
  return;
 }
 const delBathyPtBtn = e.target.closest?.("[data-popup-del-bathy-pt]");
 if (delBathyPtBtn) {
  const bId = delBathyPtBtn.getAttribute("data-popup-del-bathy-pt");
  if (bId) {
   const nextPts = loadUserBathymetryPoints().filter(x => x && x.id !== bId);
   saveUserBathymetryPoints(nextPts);
   renderMapOverlays();
   showToast("Точка промера глубины удалена с карты", "info");
  }
  return;
 }
 const delSpotBtn = e.target.closest?.("[data-popup-del-spot]");
 if (delSpotBtn) {
  const spId = delSpotBtn.getAttribute("data-popup-del-spot");
  if (spId) {
   const stNow = store.getState();
   const targetSp = (stNow.savedSpots || []).find(x => x && x.id === spId);
   deleteSpot(spId);
   if (targetSp && Number.isFinite(Number(targetSp.lat)) && Number.isFinite(Number(targetSp.lon))) {
     const dupCircle = (stNow.circleItems || []).filter(c => c && c.t === 'spot' && Math.abs(Number(c.lat) - Number(targetSp.lat)) < 0.0002 && Math.abs(Number(c.lon) - Number(targetSp.lon)) < 0.0002);
     if (dupCircle.length > 0) {
       dupCircle.forEach(dc => events.emit("circle:deleteSharedCatchItem", { circleItemId: dc.id }));
       const remCircle = (stNow.circleItems || []).filter(c => !dupCircle.some(dc => dc.id === c.id));
       storage.saveCircleItems(remCircle);
       store.dispatch({ type: "SET_CIRCLE_ITEMS", payload: remCircle });
     }
   }
   renderMapOverlays();
   showToast(" Точка удалена с карты", "info");
  }
  return;
 }
 const delBtn = e.target.closest?.("[data-popup-del-circle]");
 if (delBtn) {
 const id = delBtn.getAttribute("data-popup-del-circle");
 const targetPt = (store.getState().circleItems || []).find(x => x && x.id === id);
 openConfirmDeleteModal({
 title: " Удалить точку с карты и из Круга?",
 message: `Точка «${escapeHtml(targetPt?.fn || targetPt?.wn || targetPt?.lb || "Сводка")}» будет удалена с карты и из ленты Круга.`,
 confirmLabel: " Да, удалить",
 onConfirm: () => {
 events.emit("circle:deleteSharedCatchItem", { circleItemId: id });
 const next = (store.getState().circleItems || []).filter(x => x.id !== id);
 storage.saveCircleItems(next);
 store.dispatch({ type: "SET_CIRCLE_ITEMS", payload: next });
 renderMapOverlays();
 showToast(" Точка удалена с карты и из Круга", "info");
 }
 });
 return;
 }
 const hideBtn = e.target.closest?.("[data-popup-hide-circle]");
 if (hideBtn) {
 const id = hideBtn.getAttribute("data-popup-hide-circle");
 store.dispatch({ type: "HIDE_CIRCLE_ITEM", payload: id });
 renderMapOverlays();
 showToast(" Чужая точка скрыта с вашей карты (можно вернуть во вкладке «Круг -> Скрытые»)", "info");
 }
 });
 }
}

function _bindDesktopBathyControls(container, showDrawer = true, syncFilterButtonsInPlace = () => {}) {
 container.querySelector('#geoToggleBathymetryLayerChk')?.addEventListener('change', (ev) => {
  _bathymetryLayerEnabled = Boolean(ev.target.checked);
  renderMapOverlays();
  showToast(_bathymetryLayerEnabled ? 'Слой глубин (изобаты) на карте включён' : 'Слой глубин на карте скрыт', 'info');
 });
 container.querySelector('#geoBathymetryFileInput')?.addEventListener('change', async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  ev.target.value = '';
  if (/\.kmz$/i.test(file.name || '')) {
   await importExternalTrackFromFileObject(file);
   return;
  }
  const reader = new FileReader();
  reader.onload = () => {
   importSpotsFromFileText(String(reader.result || ''), file.name || '');
  };
  reader.readAsText(file);
 });
 const expGpxBtn = container.querySelector('#geoExportGpxBtn');
 if (expGpxBtn) {
 expGpxBtn.addEventListener('click', () => exportSpotsToGpx());
 }
 const expKmlBtn = container.querySelector('#geoExportKmlBtn');
 if (expKmlBtn) {
 expKmlBtn.addEventListener('click', () => exportSpotsToKml());
 }
 const impGpxInput = container.querySelector('#geoImportGpxInput');
 if (impGpxInput) {
 impGpxInput.addEventListener('change', async (e) => {
 const file = e.target.files?.[0];
 if (!file) return;
 impGpxInput.value = '';
 if (/\.kmz$/i.test(file.name || '')) {
  await importExternalTrackFromFileObject(file);
  return;
 }
 const reader = new FileReader();
 reader.onload = () => {
 importSpotsFromFileText(String(reader.result || ''), file.name || '');
 };
 reader.readAsText(file);
 });
 }
 container.querySelectorAll('[data-install-app]').forEach(btn => {
 btn.addEventListener('click', () => installShortcut());
 });
 syncInstallButtons();
 const searchBtn = container.querySelector('#geoSearchBtn');
 const searchInput = container.querySelector('#geoSearchInput');
 if (searchBtn && searchInput) {
 searchBtn.addEventListener('click', () => searchPlaceByQuery(searchInput.value));
 searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') searchPlaceByQuery(searchInput.value); });
 }
  container.querySelectorAll('[data-map-layer]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextLayer = btn.getAttribute('data-map-layer') || 'yandex_map';
      currentLayerKey = nextLayer;
      if (nextLayer === 'yandex_sat' || nextLayer === 'yandex_map' || nextLayer === 'yandex_dark') {
        yandexMapFilters.labels = false;
      } else if (nextLayer === 'yandex_hybrid') {
        yandexMapFilters.labels = true;
      }
      rebuildActiveMapTileLayer();
      syncFilterButtonsInPlace();
    });
  });
  container.querySelectorAll('[data-ymap-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const fKey = btn.getAttribute('data-ymap-filter');
      if (!fKey || !(fKey in yandexMapFilters)) return;
      if (fKey === 'labels') {
        if (currentLayerKey === 'yandex_hybrid') {
          currentLayerKey = 'yandex_sat';
          yandexMapFilters.labels = false;
        } else if (currentLayerKey === 'yandex_sat') {
          yandexMapFilters.labels = !yandexMapFilters.labels;
        } else {
          yandexMapFilters.labels = !yandexMapFilters.labels;
          if (yandexMapFilters.labels) {
            currentLayerKey = 'yandex_hybrid';
          }
        }
        rebuildActiveMapTileLayer();
      } else {
        yandexMapFilters[fKey] = !yandexMapFilters[fKey];
        applyYandexTileFiltersToMap();
      }
      syncFilterButtonsInPlace();
    });
  });
 container.querySelectorAll('[data-water-radius]').forEach(btn => {
 btn.addEventListener('click', () => {
 const nextRadius = parseInt(btn.getAttribute('data-water-radius'), 10) === 120 ? 120 : 50;
 store.dispatch({ type: 'SET_WATER_RADIUS', payload: nextRadius });
 const st = store.getState();
 getNearbyWatersAndPlaces(st.lat, st.lon, nextRadius);
 showToast(`Радиус поиска водоёмов и видового состава рыб: до ${nextRadius} км`, 'info');
 });
 });
 const nearPlaceSel = container.querySelector('#geoNearbyPlaceSelect');
 if (nearPlaceSel) {
  nearPlaceSel.addEventListener('change', (e) => {
   const parts = String(e.target.value || '').split(',');
   const pLat = parseFloat(parts[0]);
   const pLon = parseFloat(parts[1]);
   const name = parts.slice(2).join(',').trim();
   if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return;
   if (inspectMode) {
    inspectWhatBitesHere(pLat, pLon);
    render(container);
   } else {
    store.dispatch({ type: 'SET_LOCATION_LABELS', payload: { locLabel: name, locAdmin2: name } });
    setLocation(pLat, pLon, true);
    showToast(`Выбран населённый пункт: ${name}`, 'good');
   }
  });
 }
   const nearWaterSel = container.querySelector('#geoNearbyWaterSelect');
  if (nearWaterSel) {
   nearWaterSel.addEventListener('change', (e) => {
    const [wType, wName, defDStr, wLatStr, wLonStr] = String(e.target.value || '').split('|');
    if (!wType) return;
    const defD = parseFloat(defDStr) || WATER_PROFILES[wType]?.defD || 1.5;
    store.dispatch({ type: 'SET_WATER', payload: { water: wType, depth: defD, selectedWaterName: wName || '' } });
    const wLat = parseFloat(wLatStr);
    const wLon = parseFloat(wLonStr);
    if (Number.isFinite(wLat) && Number.isFinite(wLon)) {
     if (mapInstance && mapMarker) {
      mapMarker.setLatLng([wLat, wLon]);
      mapInstance.setView([wLat, wLon], Math.max(11, mapInstance.getZoom() || 11));
     }
     _syncMap3dCamera(wLat, wLon, Math.max(11, Math.min(14, _getActiveMapZoom() || 11)), true);
    }
    showToast(`Выбран водоём: ${wName} (${getWaterTypeShortTag(wType)}) • Ихтиобаза привязана`, 'good');
   });
  }
  container.querySelectorAll('[data-water-ichthyo-fish]').forEach(btn => {
   btn.addEventListener('click', () => {
    const fid = btn.getAttribute('data-water-ichthyo-fish');
    if (!fid) return;
    store.dispatch({ type: 'SET_FISH', payload: fid });
    container.querySelectorAll('[data-water-ichthyo-fish]').forEach(b => {
     const isMatch = b.getAttribute('data-water-ichthyo-fish') === fid;
     b.classList.toggle('btn-accent', isMatch);
    });
    const fObj = FISH_DB.find(x => x.id === fid);
    showToast(`Целевая рыба водоёма: ${fObj ? fObj.name : fid}`, 'good');
    flashHighlightElement([btn, '#geoWaterIchthyoCard'], { scroll: false, delayMs: 20 });
   });
  });
 container.querySelectorAll('[data-load-spot]').forEach(btn => {
 btn.addEventListener('click', () => {
 const id = btn.getAttribute('data-load-spot');
 const sp = store.getState().savedSpots.find(x => x.id === id);
 if (sp) {
 store.dispatch({ type: 'SET_LOCATION_LABELS', payload: { locLabel: sp.name } });
 if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
 _isMapCenteredOnUser = false;
 store.dispatch({ type: 'SET_WATER', payload: { water: sp.water, depth: sp.depth, selectedWaterName: sp.selectedWaterName || '' } });
 setLocation(sp.lat, sp.lon, true);
 flashHighlightElement(['#mapBox', '#geoWaterIchthyoCard'], { scroll: true, block: 'center', delayMs: 90 });
 }
 });
 });
 container.querySelectorAll('[data-del-spot]').forEach(btn => {
 btn.addEventListener('click', () => {
 const id = btn.getAttribute('data-del-spot');
 const sp = (store.getState().savedSpots || []).find(x => x && x.id === id);
 openConfirmDeleteModal({
 title: ' Удалить сохранённую закладку?',
 message: `Точка «${escapeHtml(sp?.name || 'Закладка')}» будет удалена из ваших закладок на карте.`,
 confirmLabel: ' Удалить',
 onConfirm: () => deleteSpot(id)
 });
 });
 });
 const wSel = container.querySelector('#geoWaterSelect');
 if (wSel) {
 wSel.addEventListener('change', (e) => {
 const wType = e.target.value;
 const stNow = store.getState();
 const prof = WATER_PROFILES[wType] || WATER_PROFILES.small_river;
 const fallbackWaters = getNearestRussianWaters(stNow.lat, stNow.lon, stNow.basinCode, stNow.isCoastal, 40, stNow.waterRadiusKm || 120);
 const pool = [...fallbackWaters, ...(stNow.nearbyWaters || [])];
 const matchW = pool.find(w => w && w.wType === wType);
 const nextDepth = matchW?.defDepth || clamp(stNow.depth, prof.minD, prof.maxD);
 const nextName = matchW?.name || '';
 store.dispatch({ type: 'SET_WATER', payload: { water: wType, depth: nextDepth, selectedWaterName: nextName } });
 if (nextName) {
  showToast(`Выбран биотоп: ${getWaterTypeShortTag(wType)} • ${nextName}`, 'good');
 }
 });
 }
 const mSel = container.querySelector('#geoMethodSelect');
 if (mSel) {
 mSel.addEventListener('change', (e) => {
 store.dispatch({ type: 'SET_METHOD', payload: e.target.value });
 });
 }
 const dRange = container.querySelector('#geoDepthRange');
 const dVal = container.querySelector('#geoDepthVal');
 const dHorVal = container.querySelector('#geoCurrentHorizonVal');
 if (dRange) {
 dRange.addEventListener('input', (e) => {
 const fv = parseFloat(e.target.value).toFixed(1);
 if (dVal) dVal.textContent = fv;
 if (dHorVal) dHorVal.textContent = `${fv} м (свал / русло)`;
 });
 dRange.addEventListener('change', (e) => {
 store.dispatch({ type: 'SET_DEPTH', payload: parseFloat(e.target.value) });
 });
 }
 container.querySelector('#cwConfirmMapSpotReturnBtn')?.addEventListener('click', () => {
   const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
   if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
   const stNow = store.getState();
   const prevRoute = pickCtx?.prevRoute || 'log';
   router.navigate(prevRoute);
   render(container);
   if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === 'function') {
     setTimeout(() => {
       window.__KLEV_OPEN_CATCH_WIZARD__({
         ...(pickCtx?.prefill || {}),
         lat: stNow.lat,
         lon: stNow.lon,
         locLabel: stNow.locLabel,
         waterName: stNow.selectedWaterName || (stNow.nearbyWaters && stNow.nearbyWaters[0]?.name) || pickCtx?.prefill?.waterName || ''
       });
     }, 60);
   }
 });
 container.querySelector('#cwCancelMapSpotReturnBtn')?.addEventListener('click', () => {
   const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
   if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
   const prevRoute = pickCtx?.prevRoute || 'log';
   router.navigate(prevRoute);
   render(container);
   if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === 'function') {
     setTimeout(() => {
       window.__KLEV_OPEN_CATCH_WIZARD__(pickCtx?.prefill || {});
     }, 60);
   }
 });
 if (showDrawer) {
 setTimeout(() => {
 const box = container.querySelector('#mapBox');
 if (box && box.offsetParent !== null) renderMap(box);
 }, 60);
 }
}
let unsub = null;
let _lastMapUiIsMobile = null;
events.on(KLEV_EVENTS.CIRCLE_UPDATED, () => { if (mapInstance) renderMapOverlays(store.getState()); });
events.on('geo:forceEnableSpotCategory', (payload) => {
  visibleMapLayers.mySpots = true;
  visibleMapLayers.showMine = true;
  if (payload?.category && visibleMapLayers.selectedCategories instanceof Set) {
    visibleMapLayers.selectedCategories.add(normalizeSpotCatKey(payload.category));
  }
  if (mapInstance) {
    renderMapOverlays(store.getState());
  }
  const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
  if (secGeo && store.getState().route === 'geo') {
    render(secGeo);
  }
});
events.on('geo:reopenSpotSheet', (payload) => {
  if (payload && Number.isFinite(Number(payload.lat)) && Number.isFinite(Number(payload.lon))) {
    selectTemporaryMapSpot(Number(payload.lat), Number(payload.lon));
  } else if (_arcPickedSpot) {
    _arcPickedSpotSheetOpen = true;
    const secGeo = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
    if (secGeo) render(secGeo);
  }
});
export async function init(container) {
 if (typeof window !== 'undefined' && !window.__KLEV_GEO_RESIZE_BOUND__) {
   window.__KLEV_GEO_RESIZE_BOUND__ = true;
   window.addEventListener('resize', () => {
     const nowMobile = isMobileOrTabletMapMode();
     if (_lastMapUiIsMobile !== null && _lastMapUiIsMobile !== nowMobile) {
       _lastMapUiIsMobile = nowMobile;
       const secGeo = document.getElementById('secGeo');
       if (secGeo && store.getState().route === 'geo') {
         render(secGeo);
       }
     } else {
       _lastMapUiIsMobile = nowMobile;
     }
   }, { passive: true });
 }
 _lastMapUiIsMobile = isMobileOrTabletMapMode();
 getAllOfflineMapPacks().then(() => {
   renderMapOverlays();
 }).catch(() => {});
 const localSpots = storage.getLocalBackup ? storage.getLocalBackup('spots') : [];
 if (Array.isArray(localSpots) && localSpots.length > 0) {
 store.dispatch({ type: 'SET_SAVED_SPOTS', payload: localSpots });
 }
 const s = store.getState();
 if (!s.locLabel || s.locLabel.includes('Определение') || s.locAdmin1 === 'Автоопределение') {
 resolveReverseGeocode(s.lat, s.lon);
 }
 getNearbyWatersAndPlaces(s.lat, s.lon, s.waterRadiusKm || 50, true);
 render(container);
 setTimeout(() => {
 const stNow = store.getState();
 getNearbyWatersAndPlaces(stNow.lat, stNow.lon, stNow.waterRadiusKm || 50, false).catch(() => {});
 }, 1500);
 if (unsub) unsub();
 unsub = store.subscribe(
 st => {
 const activeDay = st.weatherDays?.[st.dayIdx] || st.weatherDays?.[2] || st.weatherDays?.[0];
 return {
 appMode: st.appMode,
 lat: st.lat,
 lon: st.lon,
 basinCode: st.basinCode,
 isCoastal: st.isCoastal,
 water: st.water,
 waterRadiusKm: st.waterRadiusKm,
 selectedWaterName: st.selectedWaterName,
 method: st.method,
 selectedBait: st.selectedBait,
 depth: st.depth,
 iceState: st.iceState,
 dayIdx: st.dayIdx,
 dayIceState: activeDay?.iceState || st.iceState,
 dayWaterTemp: activeDay?.waterTemp ?? 12,
 nearbyWaters: st.nearbyWaters,
 nearbyPlaces: st.nearbyPlaces,
 savedSpots: st.savedSpots,
 circleItems: st.circleItems,
 catches: st.catches,
 hiddenCircleIds: st.userProfile?.hiddenCircleIds,
 route: st.route,
 fishId: st.fishId
 };
 },
 (next, prev) => {
 if (!container) return;
 if (next.route && next.route !== 'geo') {
 container._geoNeedsRender = true;
 _focusedCircleId = null;
 if (mapInstance && typeof mapInstance.closePopup === 'function') {
   try { mapInstance.closePopup(); } catch (_e) {}
 }
 return;
 }
 container._geoNeedsRender = false;
 if (typeof document !== 'undefined' && container.contains(document.activeElement) && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
 renderMapOverlays();
 return;
 }
 if (prev &&
 next.route === prev.route &&
 !(typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) &&
 next.lat === prev.lat &&
 next.lon === prev.lon &&
 next.water === prev.water &&
 next.waterRadiusKm === prev.waterRadiusKm &&
 next.selectedWaterName === prev.selectedWaterName &&
 next.method === prev.method &&
 next.depth === prev.depth &&
 next.appMode === prev.appMode &&
 next.dayIdx === prev.dayIdx &&
 next.nearbyWaters === prev.nearbyWaters &&
 next.nearbyPlaces === prev.nearbyPlaces &&
 next.savedSpots === prev.savedSpots &&
 next.catches === prev.catches) {
 renderMapOverlays();
 return;
 }
 render(container);
 }
 );
 autoDetectStartupLocation();
 try {
 const spots = await storage.getAllFromStore('spots');
 if (Array.isArray(spots)) {
 store.dispatch({ type: 'SET_SAVED_SPOTS', payload: spots });
 }
 } catch (e) {}
}
export function destroy() {
 if (unsub) unsub();
}
export const geoModule = {
 setLocation,
 openBathymetryMapsModal,
 exportBathymetryPointsToCsv,
 inspectWhatBitesHere,
 exportSpotsToGpx,
 exportPhase3RouteToGpx,
 importSpotsFromFileText,
 parseTrackFromExternalFileText,
 extractKmlFromKmzBuffer,
 importExternalTrackFromFileText,
 importExternalTrackFromFileObject,
 promptLoadedTrackStartChoice,
 autoDetectStartupLocation,
 locateByIpFallback,
 detectUserPosition,
 resolveReverseGeocode,
 searchPlaceByQuery,
 requestGPS,
 getNearbyWatersAndPlaces,
 classifyOsmWaterElement,
 saveSpot,
 deleteSpot,
 renderMap,
 getMethodOptions,
 init,
 render,
 destroy
};
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_BATHYMETRY_MODAL__ = () => openBathymetryMapsModal();
  window.__KLEV_EXPORT_SPOTS_GPX__ = () => exportSpotsToGpx();
  window.__KLEV_EXPORT_SPOTS_KML__ = () => exportSpotsToKml();
  window.__KLEV_IMPORT_SPOTS_TEXT__ = (txt, fname = '') => importSpotsFromFileText(txt, fname);
  window.__KLEV_PARSE_EXTERNAL_TRACK__ = (txt, fname = '') => parseTrackFromExternalFileText(txt, fname);
  window.__KLEV_EXTRACT_KMZ_KML__ = (buf) => extractKmlFromKmzBuffer(buf);
  window.__KLEV_IMPORT_EXTERNAL_TRACK__ = (txt, fname = '', opts = {}) => importExternalTrackFromFileText(txt, fname, opts);
  window.__KLEV_PROMPT_TRACK_START_CHOICE__ = (trk, cb) => promptLoadedTrackStartChoice(trk, cb);
  window.__KLEV_GET_BG_PERMS_STATUS__ = () => getDeviceBackgroundPermissionsStatus();
  window.__KLEV_REQ_ROUTE_PERMS__ = async (kind, onDone) => {
    if (kind === 'gps') {
      if (window.AndroidBridge && typeof window.AndroidBridge.openLocationSourceSettings === 'function') {
        window.AndroidBridge.openLocationSourceSettings();
      } else {
        requestGPS();
      }
      showToast('Системная геолокация GPS/ГЛОНАСС активирована', 'good');
    } else if (kind === 'bg') {
      if (window.AndroidBridge && typeof window.AndroidBridge.requestBackgroundLocationPermission === 'function') {
        window.AndroidBridge.requestBackgroundLocationPermission();
        if (typeof window.AndroidBridge.hasBackgroundLocationPermission === 'function' && window.AndroidBridge.hasBackgroundLocationPermission() === true) {
          try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
        }
      } else {
        try { localStorage.setItem('klev_bg_loc_granted', '1'); localStorage.setItem('klev_pro_bg_loc_ack_v1', '1'); } catch (e) {}
      }
      await acquireBackgroundWakeLock(true);
      showToast('Запрошено разрешение фоновой геолокации (ACCESS_BACKGROUND_LOCATION • NavService)', 'info');
    } else if (kind === 'battery') {
      if (window.AndroidBridge && typeof window.AndroidBridge.requestIgnoreBatteryOptimizations === 'function') {
        window.AndroidBridge.requestIgnoreBatteryOptimizations();
      }
      try { localStorage.setItem('klev_pro_bg_battery_ack_v1', '1'); } catch (e) {}
      showToast('Отключение экономии заряда батареи активировано', 'good');
    }
    if (typeof onDone === 'function') onDone();
  };
}

bindOfflineManagerHost({
  getMapInstance: () => mapInstance,
  getCurrentLayerKey: () => currentLayerKey,
  setCurrentLayerKey: (v) => { currentLayerKey = v; },
  getCurrentTileLayer: () => currentTileLayer,
  setCurrentTileLayer: (v) => { currentTileLayer = v; },
  getArcBuiltRoute: () => _arcBuiltRoute,
  startCorridorFreehandDraw: () => {
    _arcExpandedPlaqueId = null;
    _arcCorridorDrawActive = true;
    _arcRouteBuilderMode = 'freehand';
    _arcFreehandStrokes = [];
  },
  getOrCreateMap3dController: () => _getOrCreateMap3dController(),
  queryOverpassJson: (...args) => _queryOverpassJson(...args),
  syncMap3dIfActive: (...args) => _syncMap3dIfActive(...args),
  applyYandexTileFiltersToMap: (...args) => applyYandexTileFiltersToMap(...args),
  createResilientTileLayer: (...args) => createResilientTileLayer(...args),
  rebuildActiveMapTileLayer: (...args) => rebuildActiveMapTileLayer(...args),
  render: (...args) => render(...args),
  renderMapOverlays: (...args) => renderMapOverlays(...args),
  setLocation: (...args) => setLocation(...args)
});

bindPhase3TracksHost({
  get ARC_TRANSPORT_MODES() { return ARC_TRANSPORT_MODES; },
  get _arc3dLiveNavUserDisabled() { return _arc3dLiveNavUserDisabled; },
  get _arcAuto3dMotionSinceTs() { return _arcAuto3dMotionSinceTs; },
  set _arcAuto3dMotionSinceTs(v) { _arcAuto3dMotionSinceTs = v; },
  get _arcAutoCenterEnabled() { return _arcAutoCenterEnabled; },
  get _arcBuiltRoute() { return _arcBuiltRoute; },
  set _arcBuiltRoute(v) { _arcBuiltRoute = v; },
  get _arcCompassHeadingDeg() { return _arcCompassHeadingDeg; },
  get _arcFreehandStrokes() { return _arcFreehandStrokes; },
  set _arcFreehandStrokes(v) { _arcFreehandStrokes = v; },
  get _arcGpsCompassState() { return _arcGpsCompassState; },
  set _arcGpsCompassState(v) { _arcGpsCompassState = v; },
  get _arcLastSpeedKmh() { return _arcLastSpeedKmh; },
  set _arcLastSpeedKmh(v) { _arcLastSpeedKmh = v; },
  get _arcPickSlipwayOnMapMode() { return _arcPickSlipwayOnMapMode; },
  set _arcPickSlipwayOnMapMode(v) { _arcPickSlipwayOnMapMode = v; },
  get _arcPickedSpot() { return _arcPickedSpot; },
  get _arcRouteSettingsOpen() { return _arcRouteSettingsOpen; },
  set _arcRouteSettingsOpen(v) { _arcRouteSettingsOpen = v; },
  get _arcTransportMode() { return _arcTransportMode; },
  get _arcWaypointsDraft() { return _arcWaypointsDraft; },
  set _arcWaypointsDraft(v) { _arcWaypointsDraft = v; },
  get _isMapCenteredOnUser() { return _isMapCenteredOnUser; },
  set _isMapCenteredOnUser(v) { _isMapCenteredOnUser = v; },
  get _isMapGestureActive() { return _isMapGestureActive; },
  get _isProgrammaticAutoZoom() { return _isProgrammaticAutoZoom; },
  set _isProgrammaticAutoZoom(v) { _isProgrammaticAutoZoom = v; },
  get _isUserMoving() { return _isUserMoving; },
  set _isUserMoving(v) { _isUserMoving = v; },
  get _map3dCtrl() { return _map3dCtrl; },
  get _mapRotCur() { return _mapRotCur; },
  get _movingStartedTs() { return _movingStartedTs; },
  set _movingStartedTs(v) { _movingStartedTs = v; },
  get _prevTelemetryFix() { return _prevTelemetryFix; },
  set _prevTelemetryFix(v) { _prevTelemetryFix = v; },
  get _userManualRotatedMap() { return _userManualRotatedMap; },
  set _userManualRotatedMap(v) { _userManualRotatedMap = v; },
  get mapInstance() { return mapInstance; },
  _applyLiveMapCanvasCompassRotation,
  _applyNewCompassHeading,
  _buildMap3dSnapshotData,
  _checkProximityToDeferredRouteStart,
  _ensureArcCompassSensorStarted,
  _resolveUserMovingState,
  computeSmartTransportRoute,
  isMobileOrTabletMapMode,
  render,
  renderArcRouteDraftAndActiveOnMap,
  requestGPS,
  setLocation,
  updateLiveUserGpsMarkerOnMap
});

bindSmartRouterHost({
  get ARC_TRANSPORT_MODES() { return ARC_TRANSPORT_MODES; },
  get BUILTIN_RIVER_HYDRO_WAYS() { return BUILTIN_RIVER_HYDRO_WAYS; },
  get BUILTIN_SNOWMOBILE_BYPASS_WAYS() { return BUILTIN_SNOWMOBILE_BYPASS_WAYS; },
  get _activeRouteAbortCtrl() { return _activeRouteAbortCtrl; },
  set _activeRouteAbortCtrl(v) { _activeRouteAbortCtrl = v; },
  get _arcBuiltRoute() { return _arcBuiltRoute; },
  get _arcFreehandStrokes() { return _arcFreehandStrokes; },
  get _arcPickSlipwayOnMapMode() { return _arcPickSlipwayOnMapMode; },
  set _arcPickSlipwayOnMapMode(v) { _arcPickSlipwayOnMapMode = v; },
  get _arcRiverFlowEnabled() { return _arcRiverFlowEnabled; },
  get _arcRouteBuildSeq() { return _arcRouteBuildSeq; },
  set _arcRouteBuildSeq(v) { _arcRouteBuildSeq = v; },
  get _arcRouteBuilderMode() { return _arcRouteBuilderMode; },
  get _arcRouteDraftLayerGroup() { return _arcRouteDraftLayerGroup; },
  set _arcRouteDraftLayerGroup(v) { _arcRouteDraftLayerGroup = v; },
  get _arcStartZonePromptOpen() { return _arcStartZonePromptOpen; },
  set _arcStartZonePromptOpen(v) { _arcStartZonePromptOpen = v; },
  get _arcTransportMode() { return _arcTransportMode; },
  get _arcWaypointsDraft() { return _arcWaypointsDraft; },
  get _isMap3dActive() { return _isMap3dActive; },
  get _map3dCtrl() { return _map3dCtrl; },
  get _mapRotCur() { return _mapRotCur; },
  get _osmRiverWaysCache() { return _osmRiverWaysCache; },
  get _riverArrowsLayerGroup() { return _riverArrowsLayerGroup; },
  set _riverArrowsLayerGroup(v) { _riverArrowsLayerGroup = v; },
  get mapInstance() { return mapInstance; },
  _syncMap3dIfActive,
  isMobileOrTabletMapMode,
  render,
  updateLiveUserGpsMarkerOnMap
});

bindMobileUiHost({
  get _activeRouteAbortCtrl() { return _activeRouteAbortCtrl; },
  set _activeRouteAbortCtrl(v) { _activeRouteAbortCtrl = v; },
  get _arc3dLiveNavUserDisabled() { return _arc3dLiveNavUserDisabled; },
  set _arc3dLiveNavUserDisabled(v) { _arc3dLiveNavUserDisabled = v; },
  get _arcActivePopover() { return _arcActivePopover; },
  set _arcActivePopover(v) { _arcActivePopover = v; },
  get _arcAutoCenterEnabled() { return _arcAutoCenterEnabled; },
  set _arcAutoCenterEnabled(v) { _arcAutoCenterEnabled = v; },
  get _arcBottomPillsScrollLeft() { return _arcBottomPillsScrollLeft; },
  set _arcBottomPillsScrollLeft(v) { _arcBottomPillsScrollLeft = v; },
  get _arcBuiltRoute() { return _arcBuiltRoute; },
  set _arcBuiltRoute(v) { _arcBuiltRoute = v; },
  get _arcCorridorDrawActive() { return _arcCorridorDrawActive; },
  set _arcCorridorDrawActive(v) { _arcCorridorDrawActive = v; },
  get _arcExpandedPlaqueId() { return _arcExpandedPlaqueId; },
  set _arcExpandedPlaqueId(v) { _arcExpandedPlaqueId = v; },
  get _arcExpandedPlaqueTall() { return _arcExpandedPlaqueTall; },
  set _arcExpandedPlaqueTall(v) { _arcExpandedPlaqueTall = v; },
  get _arcFreehandStrokes() { return _arcFreehandStrokes; },
  set _arcFreehandStrokes(v) { _arcFreehandStrokes = v; },
  get _arcFullScreenWeatherOpen() { return _arcFullScreenWeatherOpen; },
  set _arcFullScreenWeatherOpen(v) { _arcFullScreenWeatherOpen = v; },
  get _arcGpsCompassState() { return _arcGpsCompassState; },
  set _arcGpsCompassState(v) { _arcGpsCompassState = v; },
  get _arcHoldStopRaf() { return _arcHoldStopRaf; },
  set _arcHoldStopRaf(v) { _arcHoldStopRaf = v; },
  get _arcHoldStopStartTs() { return _arcHoldStopStartTs; },
  set _arcHoldStopStartTs(v) { _arcHoldStopStartTs = v; },
  get _arcOfflinePromptRadiusKm() { return _arcOfflinePromptRadiusKm; },
  set _arcOfflinePromptRadiusKm(v) { _arcOfflinePromptRadiusKm = v; },
  get _arcPickSlipwayOnMapMode() { return _arcPickSlipwayOnMapMode; },
  set _arcPickSlipwayOnMapMode(v) { _arcPickSlipwayOnMapMode = v; },
  get _arcPickedSpot() { return _arcPickedSpot; },
  set _arcPickedSpot(v) { _arcPickedSpot = v; },
  get _arcPickedSpotMarker() { return _arcPickedSpotMarker; },
  set _arcPickedSpotMarker(v) { _arcPickedSpotMarker = v; },
  get _arcPickedSpotSheetOpen() { return _arcPickedSpotSheetOpen; },
  set _arcPickedSpotSheetOpen(v) { _arcPickedSpotSheetOpen = v; },
  get _arcPlaque83SelectedFilter() { return _arcPlaque83SelectedFilter; },
  set _arcPlaque83SelectedFilter(v) { _arcPlaque83SelectedFilter = v; },
  get _arcRiverFlowEnabled() { return _arcRiverFlowEnabled; },
  set _arcRiverFlowEnabled(v) { _arcRiverFlowEnabled = v; },
  get _arcRouteBuildSeq() { return _arcRouteBuildSeq; },
  set _arcRouteBuildSeq(v) { _arcRouteBuildSeq = v; },
  get _arcRouteBuilderMode() { return _arcRouteBuilderMode; },
  set _arcRouteBuilderMode(v) { _arcRouteBuilderMode = v; },
  get _arcRoutePatchDrawActive() { return _arcRoutePatchDrawActive; },
  set _arcRoutePatchDrawActive(v) { _arcRoutePatchDrawActive = v; },
  get _arcRoutePatchPrev3dStyle() { return _arcRoutePatchPrev3dStyle; },
  set _arcRoutePatchPrev3dStyle(v) { _arcRoutePatchPrev3dStyle = v; },
  get _arcRouteSettingsOpen() { return _arcRouteSettingsOpen; },
  set _arcRouteSettingsOpen(v) { _arcRouteSettingsOpen = v; },
  get _arcSelectedSpecificFishId() { return _arcSelectedSpecificFishId; },
  set _arcSelectedSpecificFishId(v) { _arcSelectedSpecificFishId = v; },
  get _arcStartZonePromptOpen() { return _arcStartZonePromptOpen; },
  set _arcStartZonePromptOpen(v) { _arcStartZonePromptOpen = v; },
  get _arcSwipePage() { return _arcSwipePage; },
  set _arcSwipePage(v) { _arcSwipePage = v; },
  get _arcTransportMode() { return _arcTransportMode; },
  set _arcTransportMode(v) { _arcTransportMode = v; },
  get _arcWaypointsDraft() { return _arcWaypointsDraft; },
  set _arcWaypointsDraft(v) { _arcWaypointsDraft = v; },
  get _bathymetryLayerEnabled() { return _bathymetryLayerEnabled; },
  set _bathymetryLayerEnabled(v) { _bathymetryLayerEnabled = v; },
  get _focusedCircleId() { return _focusedCircleId; },
  set _focusedCircleId(v) { _focusedCircleId = v; },
  get _freehandWinMouseUpHandler() { return _freehandWinMouseUpHandler; },
  set _freehandWinMouseUpHandler(v) { _freehandWinMouseUpHandler = v; },
  get _isMapCenteredOnUser() { return _isMapCenteredOnUser; },
  set _isMapCenteredOnUser(v) { _isMapCenteredOnUser = v; },
  get _isProgrammaticAutoZoom() { return _isProgrammaticAutoZoom; },
  set _isProgrammaticAutoZoom(v) { _isProgrammaticAutoZoom = v; },
  get _map3dAutoInitDone() { return _map3dAutoInitDone; },
  set _map3dAutoInitDone(v) { _map3dAutoInitDone = v; },
  get _map3dPrefetchLabel() { return _map3dPrefetchLabel; },
  set _map3dPrefetchLabel(v) { _map3dPrefetchLabel = v; },
  get _map3dPrefetching() { return _map3dPrefetching; },
  set _map3dPrefetching(v) { _map3dPrefetching = v; },
  get _userManualRotatedMap() { return _userManualRotatedMap; },
  set _userManualRotatedMap(v) { _userManualRotatedMap = v; },
  get currentLayerKey() { return currentLayerKey; },
  set currentLayerKey(v) { currentLayerKey = v; },
  get ARC_AUTOCENTER_KEY() { return ARC_AUTOCENTER_KEY; },
  get ARC_TRANSPORT_MODES() { return ARC_TRANSPORT_MODES; },
  get _arcCompassHeadingDeg() { return _arcCompassHeadingDeg; },
  get _arcInspectedSpot() { return _arcInspectedSpot; },
  get _circleLayersMap() { return _circleLayersMap; },
  get _compassHasSample() { return _compassHasSample; },
  get _isUserMoving() { return _isUserMoving; },
  get _map3dCtrl() { return _map3dCtrl; },
  get _mapRotCur() { return _mapRotCur; },
  get _osmRiverWaysCache() { return _osmRiverWaysCache; },
  get mapInstance() { return mapInstance; },
  get visibleMapLayers() { return visibleMapLayers; },
  get yandexMapFilters() { return yandexMapFilters; },
  _applyLiveMapCanvasCompassRotation,
  _applyNewCompassHeading,
  _buildMap3dSnapshotData,
  _clearGeoPermissionDenied,
  _closeUnifiedSpotMiniCard,
  _openUnifiedSpotMiniCard,
  _getActiveMapViewportBounds,
  _ensureArcCompassSensorStarted,
  _ensureMap3dThemeAutoSync,
  _ensureSquareMapCanvasSize,
  _getActiveMapCenter,
  _getActiveMapZoom,
  _getOrCreateMap3dController,
  _hasSavedUserLocation,
  _isGeoPermissionDeniedStored,
  _isGeolocationPermissionDeniedAsync,
  _isMap3dActive,
  _markGeoPermissionDenied,
  _resolveAutoMap3dStyleForAppTheme,
  _setCompassRotateMode,
  _syncArcGpsCompassButtonsUi,
  _syncMap3dCamera,
  _syncMap3dIfActive,
  _terminateActiveRouteCompletely,
  applyFreehandPatchToRoute,
  clamp,
  clearTemporaryMapSpot,
  computeDeduplicatedMapCounts,
  computeViewportMapCounts,
  deleteSpot,
  ensureGlobalMapPopupActionsBound,
  ensureNetworkTileRecoveryBound,
  importSpotsFromFileText,
  openSaveSpotModal,
  rebuildActiveMapTileLayer,
  render,
  renderMap,
  renderMapOverlays,
  searchPlaceByQuery,
  setLocation,
  updateLiveUserGpsMarkerOnMap
});
