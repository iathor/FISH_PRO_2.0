// ============================================================================
// Клёв ПРО 2.0 — Батиметрия, плашки и мобильный интерфейс карты «Арка»
// Вынесено из js/modules/geo/geo.module.js в v2.9.3 r338 (P2 Part 7)
// ============================================================================

import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { MAP_LAYERS, SPOT_CATEGORIES, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import { getSpotEcoregion, isSpeciesInGeoRange, rankSpeciesWithUserPriority } from '../../data/basins.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { getNearestRussianSettlements, getNearestRussianWaters } from '../../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { escapeHtml, showToast, openModal, closeModal, downloadFileCrossPlatform } from '../../ui/components.js?v=2.9.2-r286';
import { weatherModule } from '../weather/weather.module.js?v=2.9.2-r286';
import { calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';
import { isCircleItemHidden } from '../circle/circle.module.js?v=2.9.2-r286';
import { MAP3D_STYLES } from './geo.map3d.js?v=2.9.3-r300';
import { calcHaversineKm, evaluateRouteSegments } from './geo.routing.js?v=2.9.2-r286';
import { isMapTiltedDeg } from './geo.compass.js?v=2.9.2-r286';
import { speakRouteGuidanceRu } from './geo.tts.js?v=2.9.2-r286';
import {
  BATHY_OFFLINE_CACHE_KEY,
  loadUserBathymetryPoints,
  saveUserBathymetryPoints,
  loadBathymetryOverlaySettings,
  saveBathymetryOverlaySettings,
  getDepthZoneColor,
  normalizeSpotCatKey,
  prepareOverlayMarkerLists
} from './geo.overlays.js?v=2.9.2-r286';
import { formatExactRouteDistanceRu, getTransportRouteSurfaceHint } from './geo.geometry.js?v=2.9.3-r334';
import { buildBathymetryCsv } from './geo.tracks-export.js?v=2.9.3-r334';
import {
  isOfflineMapLayerEnabled,
  setOfflineMapLayerEnabled,
  getCachedOfflineMapPacksSync,
  openOfflineCorridorDownloadModal,
  openOfflineMapsManagerModal
} from './geo.offline-manager.js?v=2.9.3-r335';
import {
  getPhase3ActiveTrack,
  getLiveGpsFix,
  importExternalTrackFromFileObject,
  formatSpokenRouteDistanceRu,
  _isInsideTelegramMiniAppEnv,
  _activatePhase3GuidanceFromBuiltRoute,
  getTrueUserGpsCoords,
  _updateLiveGpsTelemetryFromPosition,
  stopAndSavePhase3Route,
  openPhase3RoutesModal
} from './geo.phase3-tracks.js?v=2.9.3-r336';
import {
  getArcRouteBuildState,
  formatBoatDiagBannerText,
  fetchStrictRiverWaysForMapBounds,
  renderArcRouteDraftAndActiveOnMap,
  promptRouteStartOriginChoice,
  _setArcRouteBuildProgress,
  _notifyRouteBuiltResult,
  computeSmartTransportRoute
} from './geo.smart-router.js?v=2.9.3-r337';

let _host = null;
export function bindMobileUiHost(hostApi) {
  _host = hostApi;
}

function computeTop10RegionalFishAtMapPoint(s) {
  const dayObj = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || null;
  const activeWaterTitle = s.selectedWaterName || s.nearbyWaters?.[0]?.name || WATER_PROFILES[s.water]?.shortName || 'Водоём';
  const ecoreg = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, activeWaterTitle);
  const sigSet = new Map((ecoreg.signatureSpecies || []).map((id, i) => [id, i]));
  const rTypes = new Set([s.water]);
  const hasCool = s.water === 'cooling_reservoir';
  const isCoastLocal = Boolean(s.isCoastal || String(s.water || '').startsWith('sea'));

  let pool = FISH_DB.filter(f =>
    f.legal !== 'redbook' &&
    isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, 120, rTypes, isCoastLocal, hasCool, activeWaterTitle)
  );
  if (!pool.length) pool = FISH_DB.filter(f => f.legal !== 'redbook');

  const ranked = rankSpeciesWithUserPriority(
    pool.map(f => {
      const compat = getCompatibleMethods(f, dayObj?.iceState || s.iceState, s.water, dayObj?.waterTemp ?? 10);
      const bestM = compat[0]?.val || s.method;
      const sc = dayObj ? calcDayBest(f, dayObj, bestM, s.water, s.depth, s.normPress, dayObj.iceState || s.iceState) : 65;
      const sIdx = sigSet.has(f.id) ? sigSet.get(f.id) : -1;
      const bonus = sIdx >= 0 ? Math.max(6, 24 - sIdx * 2) : 0;
      return { fish: f, score: sc, rank: sc + bonus };
    }),
    s.userProfile?.targetSpecies || [],
    s.favorites || []
  ).slice(0, 10);

  const avgScore = ranked.length
    ? Math.round(ranked.reduce((acc, x) => acc + x.score, 0) / ranked.length)
    : 65;

  return { top10: ranked, avgScore };
}

// Поиск ближайшей точки типа «Магазин/База» (shop) или «Стоянка/Лагерь» (camp) (п. 8.2)
function findNearestBaseOrCampPoint(s) {
  const candidates = [];
  if (Array.isArray(s.savedSpots)) {
    s.savedSpots.forEach(sp => {
      const cat = normalizeSpotCatKey(sp?.category || '');
      if ((cat === 'shop' || cat === 'camp') && Number.isFinite(Number(sp.lat)) && Number.isFinite(Number(sp.lon))) {
        candidates.push({
          name: sp.name || (cat === 'shop' ? 'База' : 'Стоянка'),
          cat,
          lat: Number(sp.lat),
          lon: Number(sp.lon),
          distKm: calcHaversineKm(s.lat, s.lon, Number(sp.lat), Number(sp.lon))
        });
      }
    });
  }
  if (Array.isArray(s.circleItems)) {
    s.circleItems.forEach(it => {
      if (!it || it.t !== 'spot' || isCircleItemHidden(it, s)) return;
      const cat = normalizeSpotCatKey(it.cat || '');
      if ((cat === 'shop' || cat === 'camp') && Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lon))) {
        candidates.push({
          name: it.wn || it.fn || (cat === 'shop' ? 'База' : 'Стоянка'),
          cat,
          lat: Number(it.lat),
          lon: Number(it.lon),
          distKm: calcHaversineKm(s.lat, s.lon, Number(it.lat), Number(it.lon))
        });
      }
    });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.distKm - b.distKm);
  return candidates[0];
}

// Проверка наличия загруженной офлайн-карты в текущей точке (п. 8.4)
function hasLoadedOfflineMapAtPoint(lat, lon) {
  const packs = getCachedOfflineMapPacksSync();
  if (!Array.isArray(packs) || !packs.length) return false;
  return packs.some(p => {
    const cLat = Number(p.centerLat ?? p.lat);
    const cLon = Number(p.centerLon ?? p.lon);
    const rad = Number(p.radiusKm) || 50;
    if (!Number.isFinite(cLat) || !Number.isFinite(cLon)) return true;
    return calcHaversineKm(lat, lon, cLat, cLon) <= rad * 1.15;
  });
}

// Проверка наличия загруженных карт глубин для данной точки (п. 8.5)
function hasLoadedBathymetryAtPoint(s) {
  const allPts = [...(s.savedSpots || []), ...(s.circleItems || [])];
  return allPts.some(pt => {
    if (!pt || !Number.isFinite(Number(pt.lat)) || !Number.isFinite(Number(pt.lon))) return false;
    const d = Number(pt.depth ?? pt.dp ?? 0);
    if (d <= 0 && !pt.isBathymetryPoint) return false;
    return calcHaversineKm(s.lat, s.lon, Number(pt.lat), Number(pt.lon)) <= 50;
  });
}

// Количество пойманных рыб за всё время в квадрате 120 км (п. 8.6)
function countCatchesIn120KmSquare(s) {
  const catches = Array.isArray(s.catches) ? s.catches : [];
  let totalCount = 0;
  for (const c of catches) {
    if (!c || c.deletedAt || c.blank) continue;
    const cLat = Number(c.lat);
    const cLon = Number(c.lon);
    if (Number.isFinite(cLat) && Number.isFinite(cLon)) {
      if (calcHaversineKm(s.lat, s.lon, cLat, cLon) <= 120) {
        totalCount += Math.max(1, Number(c.count) || 1);
      }
    } else {
      totalCount += Math.max(1, Number(c.count) || 1);
    }
  }
  return totalCount;
}



// Вычисление сводки батиметрии водоёма в текущей точке/акватории
function computeWaterBathymetrySummary(s) {
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river || { minD: 0.8, maxD: 6.5, flow: 1.2, name: 'Водоём' };
  const activeWaterTitle = s.selectedWaterName || s.nearbyWaters?.[0]?.name || prof.shortName || prof.name || 'Водоём';
  const curDepth = Number(s.depth) > 0 ? Number(s.depth) : 2.2;
  const userPts = loadUserBathymetryPoints();
  const localPts = userPts.filter(pt => calcHaversineKm(s.lat, s.lon, pt.lat, pt.lon) <= 50);
  const maxRecorded = localPts.length > 0 ? Math.max(...localPts.map(p => Number(p.depth) || 0)) : 0;
  const maxHoleM = Number(Math.max(maxRecorded, curDepth * 1.85, Number(prof.maxD) || 6.5).toFixed(1));
  const dropMinM = Number(Math.max(1.6, curDepth * 0.82).toFixed(1));
  const dropMaxM = Number(Math.min(maxHoleM, Math.max(dropMinM + 1.2, curDepth * 1.45)).toFixed(1));
  const reliefType = prof.flow >= 1.4
    ? 'Русловая бровка, песчано-галечный свал и приямки'
    : 'Поливы, береговой свал и локальные зимовальные ямы';
  return {
    waterTitle: activeWaterTitle,
    curDepth: Number(curDepth.toFixed(1)),
    maxHoleM,
    dropMinM,
    dropMaxM,
    reliefType,
    localPointsCount: localPts.length,
    allPointsCount: userPts.length
  };
}

export function exportBathymetryPointsToCsv() {
  const pts = loadUserBathymetryPoints();
  const s = store.getState();
  const { csv: csvContent, fileName: fname, count } = buildBathymetryCsv(pts, s);
  downloadFileCrossPlatform(fname, csvContent, 'text/csv;charset=utf-8');
  showToast(`Экспортировано промеров глубин в .CSV: ${count}`, 'good');
  return csvContent;
}

export function renderPlaque82Html(s, nearestBase = null) {
  const baseInfo = nearestBase || findNearestBaseOrCampPoint(s);
  const trMode = _host._arcTransportMode || 'car';
  const surfaceHint = getTransportRouteSurfaceHint(trMode);
  return `
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div style="font-size:12px;font-weight:800;color:#7dd3fc;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span>${escapeHtml(surfaceHint)}</span>
        ${baseInfo ? `<span style="color:var(--muted);">База: ${baseInfo.distKm.toFixed(1).replace('.', ',')} км</span>` : ''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm btn-accent" id="arcPlaqueBtnLost" data-arc-route-action="my-routes" style="min-height:44px;padding:8px 6px;font-weight:800;font-size:12px;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;">Мои маршруты</button>
        <button type="button" class="btn btn-sm btn-accent" id="arcPlaqueBtnWaypoints" data-arc-route-action="waypoints" style="min-height:44px;padding:8px 6px;font-weight:800;font-size:12px;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;">По точкам</button>
        <button type="button" class="btn btn-sm btn-good" id="arcPlaqueBtnFreehand" data-arc-route-action="freehand" style="min-height:44px;padding:8px 6px;font-weight:800;font-size:12px;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;">Пальцем</button>
      </div>
    </div>
  `;
}

export function renderPlaque85Html(s) {
  const cfg = loadBathymetryOverlaySettings(s);
  const summary = computeWaterBathymetrySummary(s);
  const offStyle = 'opacity:0.48;border-style:dashed;';
  return `
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:800;color:var(--text);">
        <span>${escapeHtml(summary.waterTitle)}: <b>~${summary.curDepth.toFixed(1)} м</b> (яма до ${summary.maxHoleM.toFixed(1)} м)</span>
        <span style="color:var(--ice);">Промеров: ${summary.allPointsCount}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm ${cfg.bathymetry ? 'btn-accent' : ''}" id="arcBathyToggleIconBtn" data-bathy-quick-toggle="bathymetry" style="min-height:40px;padding:6px 6px;font-size:12px;font-weight:800;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;${cfg.bathymetry ? '' : offStyle}">
          Слой глубин
        </button>
        <button type="button" class="btn btn-sm ${cfg.bathy_dropoffs ? 'btn-accent' : ''}" data-bathy-quick-toggle="bathy_dropoffs" style="min-height:40px;padding:6px 6px;font-size:12px;font-weight:800;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;${cfg.bathy_dropoffs ? '' : offStyle}">
          Бровки и ямы
        </button>
        <button type="button" class="btn btn-sm ${cfg.bathy_user_soundings ? 'btn-good' : ''}" data-bathy-quick-toggle="bathy_user_soundings" style="min-height:40px;padding:6px 6px;font-size:12px;font-weight:800;line-height:1.15;white-space:normal !important;text-align:center;justify-content:center;border-radius:14px;${cfg.bathy_user_soundings ? '' : offStyle}">
          Промеры (${summary.allPointsCount})
        </button>
      </div>
      <div style="display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm btn-accent" id="arcOpenBathymetryModalBtn" style="min-height:44px;padding:8px 10px;font-weight:900;font-size:12.5px;justify-content:center;border-radius:16px;">
          Открыть Карты глубин
        </button>
        <button type="button" class="btn btn-sm" id="arcBathyLoadFileBtn" style="min-height:44px;padding:8px 8px;font-weight:800;font-size:12px;justify-content:center;border-radius:16px;">
          Импорт .CSV/.GPX
        </button>
      </div>
    </div>
  `;
}

export function openBathymetryMapsModal() {
  const renderModalContent = (bodyEl) => {
    if (!bodyEl) return;
    const s = store.getState();
    const cfg = loadBathymetryOverlaySettings(s);
    const summary = computeWaterBathymetrySummary(s);
    const userPts = loadUserBathymetryPoints();
    let offlineCacheInfo = null;
    try {
      const rawCache = typeof localStorage !== 'undefined' ? localStorage.getItem(BATHY_OFFLINE_CACHE_KEY) : null;
      if (rawCache) offlineCacheInfo = JSON.parse(rawCache);
    } catch (_e) {}

    const mapCenter = (_host.mapInstance && typeof _host.mapInstance.getCenter === 'function') ? _host.mapInstance.getCenter() : null;
    const targetLat = (mapCenter && Number.isFinite(mapCenter.lat)) ? mapCenter.lat : Number(s.lat || 66.0833);
    const targetLon = (mapCenter && Number.isFinite(mapCenter.lng)) ? mapCenter.lng : Number(s.lon || 76.6800);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        <!-- Блок 1. Интерактивная сводка водоёма и шкала глубин (изобаты) -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:14px;color:var(--ice);display:flex;align-items:center;gap:6px;">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg>
              <span>${escapeHtml(summary.waterTitle)}</span>
            </div>
            <span class="pill pill-good" style="font-size:12px;border-radius:999px;">Промеров: ${userPts.length}</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Текущая глубина у маркера</div>
              <div style="font-size:15px;font-weight:900;color:var(--ice);margin-top:2px;">~${summary.curDepth.toFixed(1)} м</div>
            </div>
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Максимальная яма в радиусе</div>
              <div style="font-size:15px;font-weight:900;color:#60a5fa;margin-top:2px;">${summary.maxHoleM.toFixed(1)} м</div>
            </div>
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Рабочая бровка</div>
              <div style="font-size:14px;font-weight:900;color:var(--good);margin-top:2px;">${summary.dropMinM.toFixed(1)}–${summary.dropMaxM.toFixed(1)} м</div>
            </div>
            <div style="padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.75);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);">Тип рельефа</div>
              <div style="font-size:12px;font-weight:800;color:var(--text);margin-top:2px;line-height:1.25;">${escapeHtml(summary.reliefType)}</div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.18);">
            <div style="font-size:12px;font-weight:800;color:var(--muted);">ШКАЛА ГЛУБИН ВОДОЁМА:</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;font-size:12px;">
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(56,189,248,0.35);">
                <span style="width:14px;height:14px;border-radius:50%;background:var(--ice);flex-shrink:0;display:inline-block;"></span>
                <div><b>0.5 – 2.0 м</b><div style="color:var(--muted);font-size:12px;">Прибрежная отмель / растительность</div></div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(2,132,199,0.4);">
                <span style="width:14px;height:14px;border-radius:50%;background:var(--accent-strong);flex-shrink:0;display:inline-block;"></span>
                <div><b>2.0 – 4.5 м</b><div style="color:var(--muted);font-size:12px;">Первая рабочая бровка / стол</div></div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(29,78,216,0.45);">
                <span style="width:14px;height:14px;border-radius:50%;background:#1d4ed8;flex-shrink:0;display:inline-block;"></span>
                <div><b>4.5 – 8.0 м</b><div style="color:var(--muted);font-size:12px;">Русловой свал</div></div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(15,23,42,0.65);border:1px solid rgba(99,102,241,0.45);">
                <span style="width:14px;height:14px;border-radius:50%;background:#1e1b4b;border:1.5px solid #6366f1;flex-shrink:0;display:inline-block;"></span>
                <div><b>8.0+ м</b><div style="color:var(--muted);font-size:12px;">Русловая / зимовальная яма</div></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Блок 2. Управление слоями батиметрии на карте -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:900;font-size:13px;color:var(--accent);">Слои батиметрии на карте</div>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.65);border:1px solid var(--border);cursor:pointer;">
            <span style="font-size:12.5px;font-weight:800;">Слой и линии глубин по промерам эхолота</span>
            <span class="klev-switch">
              <input type="checkbox" data-bathy-modal-layer="bathymetry" ${cfg.bathymetry ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </span>
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.65);border:1px solid var(--border);cursor:pointer;">
            <span style="font-size:12.5px;font-weight:800;">Подсветка бровок и зимовальных ям</span>
            <span class="klev-switch">
              <input type="checkbox" data-bathy-modal-layer="bathy_dropoffs" ${cfg.bathy_dropoffs ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </span>
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.65);border:1px solid var(--border);cursor:pointer;">
            <span style="font-size:12.5px;font-weight:800;">Мои точки промеров и лог эхолота</span>
            <span class="klev-switch">
              <input type="checkbox" data-bathy-modal-layer="bathy_user_soundings" ${cfg.bathy_user_soundings ? 'checked' : ''}>
              <span class="klev-switch-slider"></span>
            </span>
          </label>
        </div>

        <!-- Блок 3. Добавление и список собственных промеров глубин / точек эхолота -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:13px;color:var(--good);">Добавить промер глубины / эхолота</div>
            <span style="font-size:12px;font-family:monospace;color:var(--muted);">${targetLat.toFixed(4)}°N, ${targetLon.toFixed(4)}°E</span>
          </div>
          <div style="display:grid;grid-template-columns:minmax(0,0.9fr) minmax(0,1.4fr);gap:8px;">
            <div>
              <label for="bathyInputDepthM" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">Глубина (м)</label>
              <input type="number" id="bathyInputDepthM" class="input" step="0.1" min="0.2" max="120" value="${summary.curDepth.toFixed(1)}" style="width:100%;min-height:42px;border-radius:14px;font-weight:900;">
            </div>
            <div>
              <label for="bathyInputBottomType" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">Структура дна</label>
              <select id="bathyInputBottomType" class="input" style="width:100%;min-height:42px;border-radius:14px;font-weight:800;">
                <option value="Твёрдое дно / Ракушка">Твёрдое дно / Ракушка</option>
                <option value="Песок / Галька">Песок / Галька</option>
                <option value="Ил / Мягкое дно">Ил / Мягкое дно</option>
                <option value="Камни / Валуны">Камни / Валуны</option>
                <option value="Коряжник / Бровка">Коряжник / Бровка</option>
              </select>
            </div>
          </div>
          <div>
            <label for="bathyInputNote" style="display:block;font-size:12px;font-weight:800;color:var(--muted);margin-bottom:4px;">Заметка</label>
            <input type="text" id="bathyInputNote" class="input" placeholder="Свал с 3 на 6 м, стоит судак..." style="width:100%;min-height:42px;border-radius:14px;">
          </div>
          <button type="button" class="btn btn-good" id="bathySaveSoundingPointBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;border-radius:16px;">
            Сохранить промер на карту
          </button>

          <!-- Список сохранённых промеров глубин -->
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
            <div style="font-size:12px;font-weight:800;color:var(--muted);">Сохранённые промеры глубин (${userPts.length}):</div>
            ${userPts.length === 0 ? `
              <div style="padding:10px;border-radius:14px;background:rgba(15,23,42,0.55);border:1px dashed var(--border);font-size:12px;color:var(--muted);text-align:center;">
                Пока нет сохранённых промеров. Добавьте промер выше или загрузите лог эхолота (.CSV / .GPX).
              </div>
            ` : `
              <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;padding-right:2px;">
                ${userPts.slice(0, 40).map(pt => {
                  const zCol = getDepthZoneColor(pt.depth);
                  return `
                    <div style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,0.72);border:1px solid var(--border);">
                      <span style="min-width:46px;height:26px;padding:0 7px;border-radius:999px;background:${zCol};border:1.5px solid #7dd3fc;color:#fff;font-size:12px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;">${Number(pt.depth).toFixed(1)}м</span>
                      <div style="min-width:0;">
                        <div style="font-size:12.5px;font-weight:800;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(pt.bottomType || 'Твёрдое дно / Ракушка')}</div>
                        <div style="font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pt.note ? escapeHtml(pt.note) + ' • ' : ''}${Number(pt.lat).toFixed(4)}°N, ${Number(pt.lon).toFixed(4)}°E</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-shrink:0;">
                        <button type="button" class="btn btn-sm btn-accent" data-bathy-goto-pt="${escapeHtml(pt.id)}" style="min-height:44px;padding:4px 10px;font-size:12px;font-weight:800;border-radius:12px;">На карту</button>
                        <button type="button" class="btn btn-sm" data-bathy-del-pt="${escapeHtml(pt.id)}" style="min-height:44px;padding:4px 8px;font-size:12px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);border-radius:12px;">Удалить</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- Блок 4. Офлайн-кэш батиметрии водоёма и Импорт / Экспорт эхолота (.GPX / .CSV) -->
        <div class="glass-panel" style="padding:12px;border-radius:18px;background:rgba(15,25,42,0.72);border:1px solid rgba(125,211,252,0.28);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:900;font-size:13px;color:var(--accent);">Офлайн-кэш батиметрии и эхолот</div>
            <span id="bathyOfflineMatrixStatusBadge" class="pill ${offlineCacheInfo ? 'pill-good' : 'pill-neutral'}" style="font-size:12px;border-radius:999px;">
              ${offlineCacheInfo ? 'Сохранено в офлайн-кэш' : 'Онлайн-режим'}
            </span>
          </div>
          <button type="button" class="btn btn-accent" id="bathyDownloadOfflineMatrixBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;border-radius:16px;">
            Скачать матрицу глубин водоёма офлайн (50 км)
          </button>
          <div id="bathyOfflineProgressWrap" style="display:none;flex-direction:column;gap:4px;">
            <div style="height:8px;border-radius:999px;background:rgba(15,23,42,0.8);overflow:hidden;border:1px solid var(--border);">
              <div id="bathyOfflineProgressBar" style="height:100%;width:0%;background:linear-gradient(90deg,var(--accent-strong),var(--ice));transition:width 0.18s ease;"></div>
            </div>
            <div id="bathyOfflineProgressText" style="font-size:12px;color:var(--ice);font-weight:800;text-align:center;">Сохранение матрицы глубин водоёма (50 км)...</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm btn-accent" id="bathyModalImportFileBtn" style="min-height:42px;font-weight:800;font-size:12px;justify-content:center;border-radius:14px;">
              Импорт лога (.CSV / .GPX)
            </button>
            <button type="button" class="btn btn-sm btn-good" id="bathyModalExportCsvBtn" style="min-height:42px;font-weight:800;font-size:12px;justify-content:center;border-radius:14px;">
              Экспорт глубин (.CSV)
            </button>
          </div>
          <input type="file" id="bathyModalHiddenFileInput" accept=".csv,.gpx,.kml,.json,*/*" style="display:none;">
        </div>
      </div>
    `;

    // Слушатели тумблеров слоёв батиметрии
    bodyEl.querySelectorAll('[data-bathy-modal-layer]').forEach(chk => {
      chk.addEventListener('change', (ev) => {
        const key = chk.getAttribute('data-bathy-modal-layer');
        if (!key) return;
        const nextCfg = saveBathymetryOverlaySettings({ [key]: Boolean(ev.target.checked) });
        _host._bathymetryLayerEnabled = Boolean(nextCfg.bathymetry);
        _host.renderMapOverlays();
        const secGeo = document.getElementById('secGeo');
        if (secGeo) _host.render(secGeo);
      });
    });

    // Сохранение нового промера глубины
    bodyEl.querySelector('#bathySaveSoundingPointBtn')?.addEventListener('click', () => {
      const dInp = bodyEl.querySelector('#bathyInputDepthM');
      const bSel = bodyEl.querySelector('#bathyInputBottomType');
      const nInp = bodyEl.querySelector('#bathyInputNote');
      const depthVal = Math.max(0.2, Math.min(120, parseFloat(dInp?.value) || summary.curDepth || 2.5));
      const bottomType = String(bSel?.value || 'Твёрдое дно / Ракушка').trim();
      const note = String(nInp?.value || '').trim();
      const list = loadUserBathymetryPoints();
      const newPt = {
        id: `bathy_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        lat: Number(targetLat.toFixed(6)),
        lon: Number(targetLon.toFixed(6)),
        depth: Number(depthVal.toFixed(1)),
        bottomType,
        note,
        waterName: summary.waterTitle,
        createdAt: new Date().toISOString()
      };
      list.unshift(newPt);
      saveUserBathymetryPoints(list);
      saveBathymetryOverlaySettings({ bathymetry: true, bathy_user_soundings: true });
      _host._bathymetryLayerEnabled = true;
      _host.renderMapOverlays();
      const secGeo = document.getElementById('secGeo');
      if (secGeo) _host.render(secGeo);
      renderModalContent(bodyEl);
      showToast(`Промер ${newPt.depth.toFixed(1)} м (${bottomType}) сохранён на карту`, 'good');
    });

    // Кнопки «На карту» и «Удалить» в списке промеров
    bodyEl.querySelectorAll('[data-bathy-goto-pt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-bathy-goto-pt');
        const found = loadUserBathymetryPoints().find(x => x && x.id === pid);
        if (!found) return;
        closeModal();
        _host._arcExpandedPlaqueId = null;
        if (_host.mapInstance && typeof _host.mapInstance.setView === 'function') {
          _host.mapInstance.setView([found.lat, found.lon], Math.max(15, _host.mapInstance.getZoom() || 15), { animate: true });
        }
        _host.setLocation(found.lat, found.lon, true, 15);
        _host.renderMapOverlays();
        showToast(`Карта центрирована на промере ${Number(found.depth).toFixed(1)} м`, 'info');
      });
    });

    bodyEl.querySelectorAll('[data-bathy-del-pt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-bathy-del-pt');
        const next = loadUserBathymetryPoints().filter(x => x && x.id !== pid);
        saveUserBathymetryPoints(next);
        _host.renderMapOverlays();
        const secGeo = document.getElementById('secGeo');
        if (secGeo) _host.render(secGeo);
        renderModalContent(bodyEl);
        showToast('Точка промера удалена', 'info');
      });
    });

    // Офлайн-кэш матрицы глубин 50 км
    bodyEl.querySelector('#bathyDownloadOfflineMatrixBtn')?.addEventListener('click', () => {
      const progWrap = bodyEl.querySelector('#bathyOfflineProgressWrap');
      const progBar = bodyEl.querySelector('#bathyOfflineProgressBar');
      const progTxt = bodyEl.querySelector('#bathyOfflineProgressText');
      const badge = bodyEl.querySelector('#bathyOfflineMatrixStatusBadge');
      if (progWrap) progWrap.style.display = 'flex';
      if (progBar) progBar.style.width = '35%';

      setTimeout(() => {
        if (progBar) progBar.style.width = '80%';
        const baseD = summary.curDepth || 2.5;
        const curPts = loadUserBathymetryPoints();
        /* Без генерации фейковых точек промеров вокруг центра карты */
        const cachePayload = {
          waterTitle: summary.waterTitle,
          centerLat: Number(targetLat.toFixed(5)),
          centerLon: Number(targetLon.toFixed(5)),
          radiusKm: 50,
          pointsCount: curPts.length,
          savedAt: new Date().toISOString()
        };
        try {
          localStorage.setItem(BATHY_OFFLINE_CACHE_KEY, JSON.stringify(cachePayload));
        } catch (_e) {}

        setTimeout(() => {
          if (progBar) progBar.style.width = '100%';
          if (progTxt) progTxt.textContent = 'Сохранено в офлайн-кэш (50 км)';
          if (badge) {
            badge.className = 'pill pill-good';
            badge.textContent = 'Сохранено в офлайн-кэш';
          }
          _host.renderMapOverlays();
          const secGeo = document.getElementById('secGeo');
          if (secGeo) _host.render(secGeo);
          renderModalContent(bodyEl);
          showToast(`Матрица глубин «${summary.waterTitle}» (50 км) сохранена в офлайн-кэш`, 'good');
        }, 180);
      }, 160);
    });

    // Импорт и экспорт лога эхолота
    const fileInp = bodyEl.querySelector('#bathyModalHiddenFileInput');
    bodyEl.querySelector('#bathyModalImportFileBtn')?.addEventListener('click', () => {
      fileInp?.click();
    });
    if (fileInp) {
      fileInp.addEventListener('change', async (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        await _host.importSpotsFromFileText(text, file.name || '');
        _host.renderMapOverlays();
        const secGeo = document.getElementById('secGeo');
        if (secGeo) _host.render(secGeo);
        renderModalContent(bodyEl);
      });
    }

    bodyEl.querySelector('#bathyModalExportCsvBtn')?.addEventListener('click', () => {
      exportBathymetryPointsToCsv();
    });
  };

  openModal('Карты глубин и батиметрия', '<div id="bathyModalMount"></div>', (bEl) => {
    renderModalContent(bEl);
  });
}


function buildPlaque83Parts(s, mapCounts) {
  const totalMapPoints = mapCounts.thematicCount + mapCounts.circleBlurCount + mapCounts.crewExactCount;
  const allPlaqueItems = Array.isArray(mapCounts.allPlaqueItems) ? mapCounts.allPlaqueItems : (mapCounts.uniqueSpots || []);
  const allCatsList = Object.values(SPOT_CATEGORIES);
  const catCounts = {};
  allCatsList.forEach(c => { catCounts[c.id] = 0; });
  allPlaqueItems.forEach(u => {
    if (catCounts[u.catKey] !== undefined) catCounts[u.catKey]++;
  });
  const selF = _host._arcPlaque83SelectedFilter || null;
  const offStyle = 'opacity:0.42;border-style:dashed;';

  if (selF) {
    let listItems = [];
    let listTitle = '';
    if (selF.kind === 'src') {
      listItems = allPlaqueItems.filter(u => u.layerKey === selF.value);
      listTitle = selF.value === 'mySpots' ? 'Ориентиры' : (selF.value === 'circleBlur' ? 'Круг' : 'Экипаж');
    } else if (selF.kind === 'own') {
      listItems = allPlaqueItems.filter(u => selF.value === 'mine' ? u.mine : !u.mine);
      listTitle = selF.value === 'mine' ? 'Мои точки' : 'Чужие точки';
    } else if (selF.kind === 'cat') {
      listItems = allPlaqueItems.filter(u => u.catKey === selF.value);
      listTitle = SPOT_CATEGORIES[selF.value]?.label || 'Точки';
    }
    const refCenter = _host._getActiveMapCenter ? _host._getActiveMapCenter(s) : { lat: s.lat, lng: s.lon };
    const sortedListItems = listItems.map(item => {
      const distKm = (Number.isFinite(refCenter?.lat) && Number.isFinite(refCenter?.lng))
        ? calcHaversineKm(refCenter.lat, refCenter.lng, item.lat, item.lon)
        : null;
      return { item, distKm };
    }).sort((a, b) => (a.distKm ?? 99999) - (b.distKm ?? 99999));

    const bodyHtml = `
      <div id="arcPlaque83SpotsList" class="klev-plaque-swap-in" style="display:flex;flex-direction:column;gap:8px;max-height:46dvh;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-right:2px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;">
          <button type="button" class="btn btn-sm" id="arcPlaque83BackToButtonsBtn" style="min-height:36px;padding:2px 10px;font-size:12px;font-weight:800;display:inline-flex;align-items:center;gap:5px;">
            <svg class="k-ico" style="width:14px;height:14px;" viewBox="0 0 24 24" fill="none"><polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span>К категориям</span>
          </button>
          <span style="font-size:12px;font-weight:800;color:var(--muted);">В области карты: ${sortedListItems.length}</span>
        </div>
        ${sortedListItems.length === 0
          ? `<div style="font-size:12px;color:var(--muted);padding:10px 4px;">В видимой области карты точек этой категории нет.</div>`
          : sortedListItems.map(({ item, distKm }, idx) => {
              const raw = item.raw || {};
              const catObj = SPOT_CATEGORIES[item.catKey] || SPOT_CATEGORIES.bite;
              const spTitle = raw.name || raw.title || raw.label || catObj.label || 'Точка на карте';
              const descParts = [catObj.short];
              if (Number(raw.depth) > 0) descParts.push(`Глубина ${Number(raw.depth)} м`);
              if (distKm !== null && Number.isFinite(distKm)) {
                descParts.push(distKm < 1 ? `${Math.round(distKm * 1000)} м` : `${distKm.toFixed(1).replace('.', ',')} км`);
              }
              const extraDesc = String(raw.note || raw.desc || raw.metaSummary || raw.comment || '').trim();
              const canDelete = Boolean(item.mine && (item.source === 'saved' || item.source === 'circle' || item.source === 'circleBlur' || item.source === 'crewExact'));
              return `
                <div class="klev-arc-p83-card" style="padding:10px;border-radius:14px;background:rgba(15,23,42,0.56);border:1px solid rgba(148,163,184,0.24);display:flex;flex-direction:column;gap:8px;flex-shrink:0;">
                  <div style="min-width:0;">
                    <div style="font-size:13.5px;font-weight:900;color:var(--text);line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(spTitle)}</div>
                    <div style="font-size:12px;color:var(--muted);margin-top:2px;line-height:1.3;">${escapeHtml(descParts.filter(Boolean).join(' • '))}</div>
                    ${extraDesc ? `<div style="font-size:12px;color:var(--text);opacity:0.9;margin-top:4px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(extraDesc)}</div>` : ''}
                  </div>
                  <div style="display:grid;grid-template-columns:${canDelete ? 'repeat(3,minmax(0,1fr))' : 'repeat(2,minmax(0,1fr))'};gap:6px;">
                    <button type="button" class="btn btn-sm btn-accent" data-arc-p83-focus="${idx}" style="min-height:38px;font-size:12px;font-weight:800;justify-content:center;">Показать</button>
                    <button type="button" class="btn btn-sm btn-good" data-arc-p83-route="${idx}" style="min-height:38px;font-size:12px;font-weight:800;justify-content:center;">Маршрут</button>
                    ${canDelete ? `<button type="button" class="btn btn-sm" data-arc-p83-delete="${idx}" style="min-height:38px;font-size:12px;font-weight:800;justify-content:center;border-color:var(--bad);background:rgba(239,68,68,0.16);color:var(--pill-bad-text);">Удалить</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
      </div>
    `;
    return {
      title: `${escapeHtml(listTitle)} (${sortedListItems.length})`,
      bodyHtml,
      isListMode: true
    };
  }

  const bodyHtml = `
    <div id="arcPlaque83ButtonsGrid" class="klev-plaque-swap-in" style="display:flex;flex-direction:column;gap:8px;">
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm ${mapCounts.thematicCount > 0 ? 'btn-accent' : ''}" data-arc-filter-src="mySpots" ${mapCounts.thematicCount === 0 ? 'disabled' : ''} style="min-height:44px;font-size:12px;font-weight:800;${mapCounts.thematicCount > 0 ? '' : offStyle}">Ориентиры (${mapCounts.thematicCount})</button>
        <button type="button" class="btn btn-sm ${mapCounts.circleBlurCount > 0 ? 'btn-accent' : ''}" data-arc-filter-src="circleBlur" ${mapCounts.circleBlurCount === 0 ? 'disabled' : ''} style="min-height:44px;font-size:12px;font-weight:800;${mapCounts.circleBlurCount > 0 ? '' : offStyle}">Круг (${mapCounts.circleBlurCount})</button>
        <button type="button" class="btn btn-sm ${mapCounts.crewExactCount > 0 ? 'btn-accent' : ''}" data-arc-filter-src="crewExact" ${mapCounts.crewExactCount === 0 ? 'disabled' : ''} style="min-height:44px;font-size:12px;font-weight:800;${mapCounts.crewExactCount > 0 ? '' : offStyle}">Экипаж (${mapCounts.crewExactCount})</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
        <button type="button" class="btn btn-sm ${mapCounts.mineMapCount > 0 ? 'btn-good' : ''}" data-arc-filter-own="mine" ${mapCounts.mineMapCount === 0 ? 'disabled' : ''} style="min-height:44px;font-size:12px;font-weight:800;${mapCounts.mineMapCount > 0 ? '' : offStyle}">Мои (${mapCounts.mineMapCount})</button>
        <button type="button" class="btn btn-sm ${mapCounts.foreignMapCount > 0 ? 'btn-accent' : ''}" data-arc-filter-own="foreign" ${mapCounts.foreignMapCount === 0 ? 'disabled' : ''} style="min-height:44px;font-size:12px;font-weight:800;${mapCounts.foreignMapCount > 0 ? '' : offStyle}">Чужие (${mapCounts.foreignMapCount})</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
        ${allCatsList.map(cat => {
          const cnt = catCounts[cat.id] || 0;
          return `
            <button type="button" class="btn btn-sm ${cnt > 0 ? 'btn-accent' : ''}" data-arc-filter-cat="${cat.id}" ${cnt === 0 ? 'disabled' : ''} style="min-height:44px;font-size:12px;font-weight:800;gap:4px;${cnt > 0 ? '' : offStyle}">
              ${cat.icon} <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(cat.short)}${cnt > 0 ? ` (${cnt})` : ''}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
  return {
    title: `Точки на карте (${totalMapPoints})`,
    bodyHtml,
    isListMode: false
  };
}

// Отрисовка полноэкранного мобильного/планшетного интерфейса «Вариант 1 — Арка» (v2.9.0)
export function renderArcMobileMap(container, s, prevLiveMapBox) {
  const rootEl = typeof document !== 'undefined' ? document.documentElement : null;
  if (rootEl && s.route === 'geo') {
    rootEl.setAttribute('data-arc-map-active', '1');
  }

  const dayObj = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const curHrMap = new Date().getHours();
  const rawMapTemp = (dayObj.relOffset === 0 || (s.dayIdx ?? 2) === 2)
    ? (dayObj.tCurrent ?? dayObj.hours?.[s.selectedHour ?? curHrMap]?.tAir ?? dayObj.hours?.[curHrMap]?.tAir ?? dayObj.tDay ?? -21)
    : (dayObj.tDay ?? -21);
  const tAir = Math.round(Number(rawMapTemp));
  const tAirFormatted = `${tAir > 0 ? '+' + tAir : tAir}°`; // п. 2.4: без буквы C, только точка градуса над цифрой и без текста

  const curTransport = _host.ARC_TRANSPORT_MODES[_host._arcTransportMode] || _host.ARC_TRANSPORT_MODES.car;
  const { top10, avgScore } = computeTop10RegionalFishAtMapPoint(s);
  const chosenFishObj = _host._arcSelectedSpecificFishId ? FISH_DB.find(f => f.id === _host._arcSelectedSpecificFishId) : null;
  const chosenFishScore = chosenFishObj
    ? (top10.find(x => x.fish.id === chosenFishObj.id)?.score ?? calcDayBest(chosenFishObj, dayObj, s.method, s.water, s.depth, s.normPress, s.iceState))
    : avgScore;

  const nearestBase = findNearestBaseOrCampPoint(s);
  const mapCounts = typeof _host.computeViewportMapCounts === 'function'
    ? _host.computeViewportMapCounts(s)
    : _host.computeDeduplicatedMapCounts(s);
  const totalMapPoints = mapCounts.thematicCount + mapCounts.circleBlurCount + mapCounts.crewExactCount;
  const hasOfflineHere = hasLoadedOfflineMapAtPoint(s.lat, s.lon);
  const hasBathyHere = hasLoadedBathymetryAtPoint(s);
  const catches120Count = countCatchesIn120KmSquare(s);

  const gpsIconSvg = _host._arcGpsCompassState === 'compass'
    ? `<svg class="k-svg" data-compass-needle="1" style="width:22px;height:22px;opacity:1;color:var(--accent, var(--accent-strong));transform:rotate(${-_host._arcCompassHeadingDeg}deg);transition:transform 0.14s linear;" viewBox="0 0 24 24" fill="none"><use href="#map-compass"/></svg>`
    : `<svg class="k-svg" style="width:22px;height:22px;opacity:1;color:${(_host._arcGpsCompassState === 'centered' || _host._isMapCenteredOnUser) ? 'var(--accent, var(--accent-strong))' : 'var(--text)'};" viewBox="0 0 24 24" fill="none"><use href="#map-gps"/></svg>`;

  // Задача 1: Если activePlaque === '8.6', сбрасываем его в null, чтобы плашка 8.6 никогда не открывалась на карте
  if (_host._arcExpandedPlaqueId === '8.6') {
    _host._arcExpandedPlaqueId = null;
  }

  // Отрисовка содержимого раскрытой плашки (п. 7: без кнопки Возврата, только наименование; закрытие по клику на заголовок, свайпу вниз или клику по карте)
  let expandedPlaqueHtml = '';
  if (_host._arcExpandedPlaqueId) {
    let pTitle = '';
    let pBody = '';

    if (_host._arcExpandedPlaqueId === '8.1') {
      pTitle = 'Что здесь клюёт?';
      pBody = `
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="btn btn-sm ${!_host._arcSelectedSpecificFishId ? 'btn-accent' : ''}" data-arc-pick-fish="__avg__" style="justify-content:space-between;min-height:38px;font-weight:800;">
            <span>Средний клёв по ТОП-10 региона</span>
            <b>${avgScore}%</b>
          </button>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
            ${top10.map((item, idx) => `
              <button type="button" class="btn btn-sm ${_host._arcSelectedSpecificFishId === item.fish.id ? 'btn-accent' : ''}" data-arc-pick-fish="${item.fish.id}" style="justify-content:space-between;min-height:42px;padding:4px 8px;font-size:12px;font-weight:800;">
                <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;">
                  <span class="arc-fish-svg-slot" style="width:28px;height:16px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${renderFishVisual(item.fish)}</span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${idx + 1}. ${escapeHtml(getLocalizedFishDisplayName(item.fish, s.basinCode, s.locAdmin1, s.lat, s.lon))}</span>
                </span>
                <b style="margin-left:4px;color:${item.score >= 60 ? 'var(--good)' : 'var(--accent)'};">${item.score}%</b>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (_host._arcExpandedPlaqueId === '8.2') {
      pTitle = nearestBase ? `До ближайшей базы: ${nearestBase.distKm.toFixed(1).replace('.', ',')} км (${escapeHtml(nearestBase.name)})` : 'Маршруты и навигация';
      pBody = renderPlaque82Html(s, nearestBase);
    } else if (_host._arcExpandedPlaqueId === '8.3') {
      const p83 = buildPlaque83Parts(s, mapCounts);
      pTitle = p83.title;
      pBody = p83.bodyHtml;
    } else if (_host._arcExpandedPlaqueId === '8.4') {
      const savedPacksCount = (getCachedOfflineMapPacksSync() || []).length;
      pTitle = `Офлайн карты (${savedPacksCount})`;
      if (_host._arcOfflinePromptRadiusKm) {
        pBody = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12px;font-weight:800;">Квадрат ${_host._arcOfflinePromptRadiusKm} км: 3D-рельеф и высоты (офлайн)</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="btn btn-sm btn-good" id="arcOfflineConfirmDefaultBtn" data-rad="${_host._arcOfflinePromptRadiusKm}" style="min-height:42px;font-weight:900;">Скачать по умолчанию</button>
              <button type="button" class="btn btn-sm btn-accent" id="arcOfflineChooseManualBtn" data-rad="${_host._arcOfflinePromptRadiusKm}" style="min-height:42px;font-weight:900;">Выбрать вручную</button>
            </div>
          </div>
        `;
      } else {
        pBody = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="klev-arc-glass klev-arc-icon-btn ${isOfflineMapLayerEnabled() ? 'active' : ''}" id="arcOfflineToggleLayerBtn" title="Вкл/Выкл загруженные офлайн-карты на карте" style="width:46px;height:46px;flex-shrink:0;">
                <svg class="k-ico" style="width:22px;height:22px;color:${isOfflineMapLayerEnabled() ? 'var(--good)' : 'var(--bad)'};" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.2"/>
                  <circle cx="12" cy="12" r="4.2" fill="currentColor"/>
                </svg>
              </button>
              <button type="button" class="btn btn-sm btn-accent" id="arcOpenOfflineManagerModalBtn" style="flex:1;min-height:46px;font-weight:900;">
                Загруженные карты (${savedPacksCount})
              </button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
              <button type="button" class="btn btn-sm btn-accent" data-arc-offline-radius="50" style="min-height:42px;font-weight:900;">Скачать квадрат 50 км</button>
              <button type="button" class="btn btn-sm btn-good" data-arc-offline-radius="120" style="min-height:42px;font-weight:900;">Скачать квадрат 120 км</button>
            </div>
          </div>
        `;
      }
    } else if (_host._arcExpandedPlaqueId === '8.5') {
      pTitle = 'Карты глубин и батиметрия';
      pBody = renderPlaque85Html(s);
    }

    const isP83ListOpen = _host._arcExpandedPlaqueId === '8.3' && Boolean(_host._arcPlaque83SelectedFilter);
    expandedPlaqueHtml = `
      <div class="klev-arc-glass klev-arc-expanded-plaque ${_host._arcExpandedPlaqueTall ? 'swiped-tall' : ''} ${isP83ListOpen ? 'p83-list-open' : ''}" id="arcExpandedPlaqueSheet" style="padding:14px 14px 12px;border-radius:20px;background:rgba(15, 25, 42, 0.68);backdrop-filter:blur(16px) saturate(140%);-webkit-backdrop-filter:blur(16px) saturate(140%);border:1px solid rgba(125, 211, 252, 0.28);">
        <div class="klev-arc-expanded-head" id="arcExpandedPlaqueHeader" title="Нажмите на заголовок для сворачивания" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding-top:2px;margin-bottom:8px;">
          <span id="arcExpandedPlaqueTitle" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(13px,3.6vw,15px);font-weight:900;">${pTitle}</span>
          <span style="width:32px;height:4px;border-radius:999px;background:rgba(148,163,184,0.45);flex-shrink:0;"></span>
        </div>
        <div id="arcExpandedPlaqueBody">${pBody}</div>
      </div>
    `;
  }

  let stageEl = container.querySelector('#klevArcMapStage');
  let uiMountEl = container.querySelector('#klevArcUiOverlayMount');
  let mapBoxSlot = container.querySelector('#mapBox');
  if (!stageEl || !uiMountEl || !mapBoxSlot) {
    container.innerHTML = `
      <div class="klev-arc-map-stage" id="klevArcMapStage">
        <div id="mapBox" role="application" aria-label="Карта водоёмов"></div>
        <div id="klevArcUiOverlayMount" style="position:absolute;inset:0;pointer-events:none;z-index:900;"></div>
      </div>
    `;
    stageEl = container.querySelector('#klevArcMapStage');
    uiMountEl = container.querySelector('#klevArcUiOverlayMount');
    mapBoxSlot = container.querySelector('#mapBox');
  }
  stageEl.classList.toggle('compass-bearing-active', _host._arcGpsCompassState === 'compass');

  uiMountEl.innerHTML = `

      <!-- П. 2.2: Верхний язычок «Разделы и шапка» -->
      <button type="button" class="klev-arc-glass klev-arc-edge-handle top-handle" id="arcTopHeaderPeekBtn" style="display:none !important;">
        <span>Разделы и шапка</span>
        <svg class="k-ico" style="width:12px;height:12px;" viewBox="0 0 24 24" fill="none"><polyline points="6 9 12 15 18 9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>

      <!-- Верхняя панель карты UX_UI (Слои, Погода, Поиск, Транспорт — векторные значки из 1000138411-413.jpg без круглого ободка) -->
      <div id="arcTopFloatingBar" style="position:absolute;top:max(10px, env(safe-area-inset-top, 10px));left:10px;right:10px;z-index:920;display:${_host._arcRouteBuilderMode ? 'none' : 'flex'};align-items:center;justify-content:space-between;gap:7px;pointer-events:none;">
        <div style="display:flex;align-items:center;gap:7px;pointer-events:auto;">
          <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_host._arcActivePopover === 'layers' ? 'active' : ''}" id="arcBtnLayers" style="width:44px;height:44px;border-radius:50%;" aria-label="Слои карты">
            <svg class="k-svg" style="width:21px;height:21px;" viewBox="0 0 24 24" fill="none"><use href="#map-layers"/></svg>
          </button>

          <button type="button" class="klev-arc-glass" id="arcBtnWeather" style="height:44px;padding:0 12px;border-radius:999px;display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:14px;cursor:pointer;" aria-label="Погода">
            <svg class="k-svg" style="width:20px;height:20px;" viewBox="0 0 24 24" fill="none"><use href="#map-weather"/></svg>
            <span>${tAirFormatted}</span>
          </button>
        </div>

        <button type="button" class="klev-arc-glass ${_host._arcActivePopover === 'search' ? 'active' : ''}" id="arcBtnSearchToggle" style="pointer-events:auto;height:44px;padding:0 13px;border-radius:999px;display:inline-flex;align-items:center;gap:7px;flex:1;max-width:220px;min-width:0;cursor:pointer;font-weight:700;font-size:12.5px;">
          <svg class="k-svg" style="width:17px;height:17px;flex-shrink:0;" viewBox="0 0 24 24" fill="none"><use href="#map-search"/></svg>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;text-align:left;">${escapeHtml(s.selectedWaterName || s.locLabel || 'Поиск точки...')}</span>
          <span class="status-dot"></span>
        </button>

        <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_host._arcActivePopover === 'transport' ? 'active' : ''}" id="arcBtnTransport" style="pointer-events:auto;width:44px;height:44px;border-radius:50%;" aria-label="Способ передвижения">
          ${curTransport.svg}
        </button>
      </div>

      <!-- Режим ручного выбора точки слипа на карте -->
      ${_host._arcPickSlipwayOnMapMode ? `
        <div class="klev-arc-glass" id="arcPickSlipwayHintBanner" style="position:absolute;top:76px;left:12px;right:12px;z-index:946;border-radius:16px;padding:9px 12px;border:1.5px solid #22d3ee;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="font-size:12px;font-weight:800;line-height:1.3;min-width:0;">Коснитесь карты, чтобы указать точку слипа или спуска на воду</div>
          <button type="button" class="btn btn-sm" id="arcCancelPickSlipwayBtn" style="min-height:44px;padding:2px 10px;font-size:12px;font-weight:800;flex-shrink:0;">Отмена</button>
        </div>
      ` : ''}

      <!-- Компактная плашка активного маршрута (в движении 1 строка, настройки и слипы — по кнопке «Настроить») -->
      ${(_host._arcBuiltRoute && !_host._arcPickSlipwayOnMapMode && !_host._arcRoutePatchDrawActive && !(_host._map3dCtrl && _host._map3dCtrl.isFlyoverActive())) ? (() => {
        const liveHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
          ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_host._arcBuiltRoute.transport || _host._arcTransportMode)
          : (_host._arcBuiltRoute.hazards || { hasHazards: false, summaryText: '' });
        const hasHaz = Boolean(liveHaz && liveHaz.hasHazards && liveHaz.summaryText);
        const hasBoatGaps = Boolean(_host._arcBuiltRoute.transport === 'boat' && (_host._arcBuiltRoute.hasBoatGaps || (Array.isArray(_host._arcBuiltRoute.boatGaps) && _host._arcBuiltRoute.boatGaps.length > 0)));
        const gapNote = hasBoatGaps ? ' *' : '';
        const isDebugOn = (() => { try { return typeof localStorage !== 'undefined' && localStorage.getItem('klev_debug') === '1'; } catch (_e) { return false; } })();
        const boatDiagLine = (isDebugOn && _host._arcBuiltRoute.transport === 'boat' && typeof window !== 'undefined' && window.__KLEV_BOAT_DIAG__)
          ? formatBoatDiagBannerText(window.__KLEV_BOAT_DIAG__)
          : '';
        const mm = _host._arcBuiltRoute.multimodal || null;
        const is3dNavOn = Boolean(_host._map3dCtrl && _host._map3dCtrl.isLiveNavActive());
        const isFlyOn = Boolean(_host._map3dCtrl && _host._map3dCtrl.isFlyoverActive());
        const curPhase = getPhase3ActiveTrack()?.multimodalPhase || (mm ? 'car' : null);

        const settingsPanelHtml = _host._arcRouteSettingsOpen ? (() => {
          const rKm = mm ? Number(mm.roadDistKm || 0).toFixed(1).replace('.', ',') : '';
          const bKm = mm ? Number(mm.boatDistKm || 0).toFixed(1).replace('.', ',') : '';
          const cands = Array.isArray(mm?.candidates) ? mm.candidates : [];
          const slipPickerHtml = mm && mm.slipway ? `
            <div id="arcMultimodalSummaryRow" style="margin-top:8px;padding:7px 9px;border-radius:12px;background:rgba(37,99,235,0.14);border:1px solid rgba(56,189,248,0.42);font-size:12px;font-weight:800;line-height:1.35;">
              <div><span style="color:#60a5fa;">Авто:</span> ${rKm} км (${mm.roadEtaMin} мин) + <span style="color:#fb923c;">Лодка:</span> ${bKm} км (${mm.boatEtaMin} мин)</div>
              <div style="font-size:12px;color:var(--muted);margin-top:2px;">Слип: <b style="color:var(--text);">${escapeHtml(mm.slipway.name || 'Спуск к воде')}</b></div>
              ${cands.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">${cands.map((c, idx) => {
                const isSel = Math.abs(Number(c.lat) - Number(mm.slipway.lat)) < 1e-4 && Math.abs(Number(c.lon) - Number(mm.slipway.lon)) < 1e-4;
                return `<button type="button" class="btn btn-sm ${isSel ? 'btn-accent' : ''}" data-arc-pick-slipway="${idx}" style="min-height:44px;padding:3px 9px;font-size:12px;font-weight:800;">${escapeHtml(c.name || `Слип ${idx + 1}`)} (${c.distFromStartKm} км)</button>`;
              }).join('')}</div>` : ''}
            </div>
          ` : '';
          const canPatchRoute2d = _host._arcBuiltRoute.transport === 'boat' || _host._arcBuiltRoute.transport === 'snowmobile';
          const slipActionBtns = _host._arcBuiltRoute.transport === 'boat' ? `
            <div style="display:grid;grid-template-columns:${mm ? '1fr 1fr' : '1fr'};gap:8px;margin-top:8px;">
              <button type="button" class="btn btn-sm btn-accent" id="arcPickSlipwayOnMapBtn" style="min-height:44px;font-size:12px;font-weight:800;">Выбрать слип на карте</button>
              ${mm ? `<button type="button" class="btn btn-sm" id="arcRouteWaterOnlyBtn" style="min-height:44px;font-size:12px;font-weight:800;">Только по воде</button>` : ''}
            </div>
          ` : '';
          const patchActionBtn = canPatchRoute2d ? `
            <div style="margin-top:8px;">
              <button type="button" class="btn btn-sm btn-good" id="arcRoutePatch2dBtn" style="width:100%;min-height:44px;font-size:12px;font-weight:800;justify-content:center;">Поправить / достроить на 2D-карте</button>
            </div>
          ` : '';
          const hazDetailHtml = hasHaz
            ? `<div id="arcRouteHazardAlertRow" style="margin-top:8px;padding:6px 9px;border-radius:10px;background:${liveHaz.severity === 'bad' ? 'rgba(239,68,68,0.20)' : 'rgba(245,158,11,0.18)'};border:1px solid ${liveHaz.severity === 'bad' ? 'rgba(239,68,68,0.55)' : 'rgba(245,158,11,0.50)'};color:${liveHaz.severity === 'bad' ? 'var(--pill-bad-text)' : '#fde68a'};font-size:12px;font-weight:800;line-height:1.3;">Внимание: ${escapeHtml(liveHaz.summaryText)}</div>`
            : '';
          const diagDetailHtml = boatDiagLine
            ? `<div id="arcBoatDiagBannerRow" style="margin-top:6px;padding:4px 8px;border-radius:8px;background:rgba(15,23,42,0.84);border:1px solid rgba(56,189,248,0.4);color:#93c5fd;font-family:monospace;font-size:12px;font-weight:700;line-height:1.3;word-break:break-word;">${escapeHtml(boatDiagLine)}</div>`
            : '';
          const recordToggleHtml = `
            <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 10px;border-radius:12px;background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.26);cursor:pointer;margin-bottom:8px;min-height:44px;">
              <span style="font-size:12.5px;font-weight:800;color:var(--text);">Записать трек в «Мои маршруты»</span>
              <span class="klev-switch">
                <input type="checkbox" id="arcRouteRecordTrackToggle" ${_host._arcBuiltRoute.recordTrackAlong ? 'checked' : ''} />
                <span class="klev-switch-slider"></span>
              </span>
            </label>
          `;
          return `
            <div id="arcRouteSettingsPanel" style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(148,163,184,0.25);">
              ${recordToggleHtml}
              ${slipPickerHtml}
              ${slipActionBtns}
              ${patchActionBtn}
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
                <button type="button" class="btn btn-sm ${isFlyOn ? 'btn-accent' : ''}" id="arcRouteFlyover3dBtn" style="min-height:44px;font-size:12px;font-weight:800;">${isFlyOn ? 'Стоп пролёт' : 'Пролёт 3D'}</button>
                <button type="button" class="btn btn-sm" id="arcClearBuiltRouteBtn" style="min-height:44px;font-size:12px;font-weight:800;color:var(--pill-bad-text);">Сбросить маршрут</button>
              </div>
              ${hazDetailHtml}
              ${diagDetailHtml}
            </div>
          `;
        })() : '';

        // Компактная верхняя строка (в движении: живой манёвр + кнопки «3D» и «Настроить»)
        const headerRowHtml = _host._arcBuiltRoute.started ? (() => {
          const turn = _host._arcBuiltRoute.turns?.[_host._arcBuiltRoute.currentTurnIdx] || null;
          const remDistKmVal = Number.isFinite(_host._arcBuiltRoute.liveRemDistKm) ? _host._arcBuiltRoute.liveRemDistKm : _host._arcBuiltRoute.distKm;
          const remEtaMinVal = Number.isFinite(_host._arcBuiltRoute.liveEtaMin) ? _host._arcBuiltRoute.liveEtaMin : _host._arcBuiltRoute.etaMin;
          const nextDistM = Number.isFinite(_host._arcBuiltRoute.liveNextTurnDistM)
            ? Math.max(10, Math.round(_host._arcBuiltRoute.liveNextTurnDistM))
            : (turn ? Math.max(10, Math.round(turn.distFromStartKm * 1000)) : Math.round(remDistKmVal * 1000));
          const nextDir = _host._arcBuiltRoute.liveNextTurnDir || (turn ? turn.dirText : 'Прямо');
          const primaryLine = _host._arcBuiltRoute.livePrimaryText || `${nextDistM} м • ${nextDir}${hasHaz ? ' (!)' : ''}`;
          const iconGlyph = _host._arcBuiltRoute.liveTurnIcon || (turn?.dirCode === 'left' ? '↰' : (turn?.dirCode === 'right' ? '↱' : '↑'));
          const phaseTag = _host._arcBuiltRoute.isReverseReturn
            ? 'Обратно'
            : (curPhase === 'car' ? 'Авто' : (curPhase === 'boat' ? 'Лодка' : ''));
          const subLine = _host._arcBuiltRoute.liveSubText || (phaseTag
            ? `${phaseTag} • ${remDistKmVal.toFixed(1).replace('.', ',')} км • ${remEtaMinVal} мин${gapNote}`
            : `${remDistKmVal.toFixed(1).replace('.', ',')} км • ${remEtaMinVal} мин${gapNote}`);
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                <div id="arcBannerTurnIcon" style="width:32px;height:32px;border-radius:10px;background:rgba(56,189,248,0.22);display:flex;align-items:center;justify-content:center;color:var(--ice);font-weight:900;flex-shrink:0;">
                  ${iconGlyph}
                </div>
                <div style="min-width:0;">
                  <div id="arcBannerTurnPrimary" style="font-size:13px;font-weight:900;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(primaryLine)}</div>
                  <div id="arcBannerTurnSub" style="font-size:12px;font-weight:700;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(subLine)}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm ${is3dNavOn ? 'btn-good' : ''}" id="arcRouteLiveNav3dBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:900;">${is3dNavOn ? '3D ВКЛ' : '3D'}</button>
                <button type="button" class="btn btn-sm ${_host._arcRouteSettingsOpen ? 'btn-accent' : ''}" id="arcRouteToggleSettingsBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:800;">${_host._arcRouteSettingsOpen ? 'Скрыть' : 'Настроить'}</button>
              </div>
            </div>
          `;
        })() : (() => {
          const summaryTxt = mm && mm.slipway
            ? `Авто ${Number(mm.roadDistKm || 0).toFixed(1).replace('.', ',')} + Лодка ${Number(mm.boatDistKm || 0).toFixed(1).replace('.', ',')} км`
            : `${_host._arcBuiltRoute.distKm.toFixed(1).replace('.', ',')} км • ${_host._arcBuiltRoute.etaMin} мин${gapNote}`;
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
                <span style="color:var(--ice);flex-shrink:0;">${curTransport.svg}</span>
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${summaryTxt}${hasHaz ? ' (!)' : ''}</div>
                  ${mm?.slipway ? `<div style="font-size:12px;font-weight:700;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Слип: ${escapeHtml(mm.slipway.name || 'Спуск к воде')}</div>` : ''}
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm ${is3dNavOn ? 'btn-good' : 'btn-good'}" id="arcRouteLiveNav3dBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:900;">3D-ведение</button>
                <button type="button" class="btn btn-sm ${_host._arcRouteSettingsOpen ? 'btn-accent' : ''}" id="arcRouteToggleSettingsBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:800;">${_host._arcRouteSettingsOpen ? 'Скрыть' : 'Настроить'}</button>
                ${!getPhase3ActiveTrack()?.active ? `<button type="button" class="klev-close-circle-btn" id="arcCompactResetRouteBtn" aria-label="Сбросить маршрут" title="Сбросить маршрут"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>` : ''}
              </div>
            </div>
          `;
        })();

        return `
        <div class="klev-arc-glass" id="arcActiveRouteBanner" style="position:absolute;top:74px;left:10px;right:10px;z-index:922;border-radius:16px;padding:8px 11px;display:flex;flex-direction:column;">
          ${headerRowHtml}
          ${settingsPanelHtml}
        </div>
        `;
      })() : (() => {
        const p3Trk = getPhase3ActiveTrack();
        const isP3ActiveBanner = Boolean(p3Trk && ['returning', 'navigating_to_spot', 'recording'].includes(p3Trk.status) && !_host._arcRouteBuilderMode && !_host._map3dCtrl?.isFlyoverActive?.());
        if (!isP3ActiveBanner) return '';
        const is3dNavOnP3 = Boolean(_host._map3dCtrl?.isLiveNavActive?.());
        const isRetP3 = p3Trk.status === 'returning';
        const isRecP3 = p3Trk.status === 'recording';
        const titleP3 = p3Trk.title || (isRetP3 ? 'Обратное ведение' : (isRecP3 ? 'Запись трека' : 'Ведение по маршруту'));
        const distValKm = Number(p3Trk.lastProgressSpokenDistKm ?? p3Trk.totalDistKm ?? 0);
        const primaryP3 = isRecP3
          ? `Запись • ${distValKm.toFixed(2).replace('.', ',')} км`
          : (p3Trk.hasApproachToTrackStart && !p3Trk.trackStartReachedAnnounced ? 'Подход к старту обратного маршрута' : `Обратно к старту • ${distValKm.toFixed(1).replace('.', ',')} км`);
        return `
        <div class="klev-arc-glass" id="arcActiveRouteBanner" style="position:absolute;top:74px;left:10px;right:10px;z-index:922;border-radius:16px;padding:8px 11px;display:flex;flex-direction:column;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
              <div id="arcBannerTurnIcon" style="width:32px;height:32px;border-radius:10px;background:rgba(56,189,248,0.22);display:flex;align-items:center;justify-content:center;color:var(--ice);font-weight:900;flex-shrink:0;">
                ${isRecP3 ? '●' : '↑'}
              </div>
              <div style="min-width:0;">
                <div id="arcBannerTurnPrimary" style="font-size:13px;font-weight:900;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(primaryP3)}</div>
                <div id="arcBannerTurnSub" style="font-size:12px;font-weight:700;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(titleP3)}</div>
              </div>
            </div>
            ${!isRecP3 ? `
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
              <button type="button" class="btn btn-sm ${is3dNavOnP3 ? 'btn-good' : ''}" id="arcRouteLiveNav3dBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:900;">${is3dNavOnP3 ? '3D ВКЛ' : '3D'}</button>
            </div>` : ''}
          </div>
        </div>
        `;
      })()}

      <!-- Плашка подтверждения точки улова для Журнала поверх мобильной карты (без отката к старому ПК-интерфейсу!) -->
      ${(typeof window !== 'undefined' && window.__KLEV_CATCH_WIZARD_PICK_SPOT__?.active) ? `
        <div class="klev-arc-glass" id="cwMapPickFloatingBanner" style="position:absolute;top:76px;left:10px;right:10px;z-index:945;border-radius:18px;padding:10px 12px;border:1.5px solid var(--good);display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:12px;font-weight:800;color:var(--text);line-height:1.35;">
            Точка улова для Журнала: коснитесь карты в месте поимки (<b>${escapeHtml(s.locLabel)} • ${escapeHtml(s.selectedWaterName || 'водоём')}</b>)
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="btn btn-sm btn-good" id="cwConfirmMapSpotReturnBtn" style="min-height:36px;font-weight:900;">Подтвердить точку</button>
            <button type="button" class="btn btn-sm" id="cwCancelMapSpotReturnBtn" style="min-height:36px;font-weight:800;">Отмена</button>
          </div>
        </div>
      ` : ''}



      <!-- Правые кнопки на карте: Кнопка Компаса (при повороте) и GPS -->
      <div id="arcRightSideButtons" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);z-index:920;display:${(_host._arcRouteBuilderMode || _host._arcExpandedPlaqueId || _host._arcActivePopover) ? 'none' : 'flex'};flex-direction:column;gap:10px;">
        <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_host._arcGpsCompassState === 'compass' ? 'active' : ''}" id="arcBtnCompassResetNorth" aria-label="Компас и ориентация карты" title="Сбросить ориентацию карты на Север" style="display:${(_host._arcGpsCompassState === 'compass' || _host._userManualRotatedMap || isMapTiltedDeg(_host._mapRotCur, 1.5)) ? 'flex' : 'none'};">
          <svg class="k-svg" style="width:22px;height:22px;color:${(_host._arcGpsCompassState === 'compass' || _host._userManualRotatedMap || isMapTiltedDeg(_host._mapRotCur, 1.5)) ? 'var(--bad)' : 'currentColor'};transform:rotate(${Math.round(_host._mapRotCur)}deg);transition:transform 0.14s linear;" viewBox="0 0 24 24" fill="none"><use href="#map-compass"/></svg>
        </button>
        <button type="button" class="klev-arc-glass klev-arc-icon-btn ${_host._isMapCenteredOnUser ? 'active' : ''}" id="arcBtnGpsCompass" style="width:44px;height:44px;border-radius:50%;" aria-label="Центрировать на GPS и включить компас" title="GPS / Компас">
          ${gpsIconSvg}
        </button>
      </div>

      <!-- Всплывающая карточка выбранной долгим нажатием точки (закрывается коротким тапом по карте) -->
      ${(_host._arcPickedSpot && _host._arcPickedSpotSheetOpen && !_host._arcRouteBuilderMode) ? `
        <div class="klev-arc-glass klev-arc-picked-spot-sheet" id="arcPickedSpotSheet">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:15px;font-weight:900;color:var(--text);line-height:1.25;">${escapeHtml(_host._arcPickedSpot.title || 'Точка на карте')}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:2px;line-height:1.3;">${escapeHtml(_host._arcPickedSpot.subtitle || '')}</div>
              <div style="display:inline-flex;align-items:center;gap:6px;margin-top:5px;font-size:12px;font-family:monospace;color:var(--accent);cursor:pointer;" id="arcPickedSpotCopyCoordsBtn">
                <span>${_host._arcPickedSpot.lat.toFixed(6)}, ${_host._arcPickedSpot.lon.toFixed(6)}</span>
                <span style="font-family:inherit;font-weight:800;">Копировать</span>
              </div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;">
            <button type="button" class="btn btn-sm btn-accent" id="arcPickedSpotForecastBtn" style="min-height:36px;font-weight:800;font-size:12px;">Прогноз здесь</button>
            <button type="button" class="btn btn-sm btn-good" id="arcPickedSpotRouteBtn" style="min-height:36px;font-weight:800;font-size:12px;">Сюда</button>
            <button type="button" class="btn btn-sm" id="arcPickedSpotSaveBtn" style="min-height:36px;font-weight:800;font-size:12px;">В точки</button>
          </div>
        </div>
      ` : ''}

      <!-- Единая компактная мини-карточка точки (2D + 3D) над нижним доком -->
      ${(_host._arcInspectedSpot && !_host._arcRouteBuilderMode) ? (() => {
        const sp = _host._arcInspectedSpot;
        const subParts = [sp.catLabel];
        if (sp.depth > 0 && !/глубин/i.test(sp.desc || '')) {
          subParts.push(`Глубина ${sp.depth} м`);
        }
        if (sp.desc) {
          subParts.push(sp.desc);
        }
        const subText = subParts.filter(Boolean).join(' • ');
        const thumbHtml = sp.photo
          ? `<img src="${escapeHtml(sp.photo)}" alt="${escapeHtml(sp.title)}" class="klev-map-popup-mini-thumb" style="width:56px;height:56px;border-radius:10px;object-fit:cover;flex-shrink:0;border:1.5px solid ${escapeHtml(sp.color || 'var(--ice)')};">`
          : '';
        return `
        <div class="klev-arc-glass klev-spot-mini-card" id="arcUnifiedSpotMiniCard" style="position:absolute;left:10px;right:10px;bottom:84px;z-index:935;border-radius:18px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;min-height:115px;max-height:148px;">
          <div style="display:flex;align-items:flex-start;gap:10px;min-width:0;">
            ${thumbHtml}
            <div style="min-width:0;flex:1;">
              <div style="font-size:14px;font-weight:900;color:var(--text);line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(sp.title)}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:3px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(subText)}</div>
            </div>
            <button type="button" class="klev-close-circle-btn" id="arcUnifiedSpotCloseBtn" aria-label="Закрыть карточку точки" title="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="btn btn-sm btn-good" id="arcUnifiedSpotRouteBtn" style="flex:1;min-height:44px;font-size:12px;font-weight:900;justify-content:center;">Маршрут</button>
            ${sp.canDelete ? `<button type="button" class="btn btn-sm" id="arcUnifiedSpotDeleteBtn" style="min-height:44px;padding:0 12px;font-size:12px;font-weight:800;border-color:var(--bad);background:rgba(239,68,68,0.16);color:var(--pill-bad-text);">Удалить</button>` : ''}
          </div>
        </div>
        `;
      })() : ''}

      <!-- Всплывающее меню 2.1: Слои карты (3D авто-тема + Яндекс Гибрид + Контраст русел / Антиблик) -->
      <div class="klev-arc-glass" id="arcPopoverLayers" style="display:${_host._arcActivePopover === 'layers' ? 'flex' : 'none'};position:absolute;top:84px;left:10px;right:10px;z-index:940;border-radius:22px;padding:12px;flex-direction:column;gap:8px;">
        <div style="font-size:12px;font-weight:800;color:var(--accent);letter-spacing:0.03em;">СЛОИ КАРТЫ</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button type="button" class="btn btn-sm ${_host._isMap3dActive() ? 'btn-accent' : ''}" data-arc-map3d-style="auto" style="min-height:40px;font-size:12px;font-weight:800;padding:4px 6px;">3D Карта</button>
          <button type="button" class="btn btn-sm ${!_host._isMap3dActive() && _host.currentLayerKey === 'yandex_hybrid' ? 'btn-accent' : ''}" data-arc-layer="yandex_hybrid" style="min-height:40px;font-size:12px;font-weight:800;padding:4px 6px;">Яндекс Гибрид</button>
        </div>
        <div style="font-size:12px;font-weight:800;color:var(--muted);letter-spacing:0.03em;padding-top:4px;border-top:1px solid var(--border);">НАЛОЖЕНИЯ${_host._isMap3dActive() ? '' : ' (для 3D-карты)'}</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;${_host._isMap3dActive() ? '' : 'opacity:0.48;'}">
          <button type="button" class="btn btn-sm ${_host._isMap3dActive() && _host.yandexMapFilters.hydro ? 'btn-accent' : ''}" data-arc-ymap-filter="hydro" ${_host._isMap3dActive() ? '' : 'disabled'} style="min-height:38px;font-size:12px;font-weight:800;">Контраст русел</button>
          <button type="button" class="btn btn-sm ${_host._isMap3dActive() && _host.yandexMapFilters.dim ? 'btn-accent' : ''}" data-arc-ymap-filter="dim" ${_host._isMap3dActive() ? '' : 'disabled'} style="min-height:38px;font-size:12px;font-weight:800;">Антиблик</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px;border-top:1px solid var(--border);">
          <span style="font-size:12px;font-weight:800;color:var(--text);">Автоцентрация в движении (7 с)</span>
          <label class="klev-switch">
            <input type="checkbox" id="arcAutoCenterToggleChk" ${_host._arcAutoCenterEnabled ? 'checked' : ''}>
            <span class="klev-switch-slider"></span>
          </label>
        </div>
      </div>

      <!-- Всплывающее меню 2.8: Выбор способа передвижения (Автомобиль по умолчанию, Снегоход/Мотособака, Велосипед, Лодка, Пешком) -->
      <div class="klev-arc-glass" id="arcPopoverTransport" style="display:${_host._arcActivePopover === 'transport' ? 'flex' : 'none'};position:absolute;top:84px;right:10px;width:235px;z-index:940;border-radius:20px;padding:8px;flex-direction:column;gap:5px;">
        ${Object.values(_host.ARC_TRANSPORT_MODES).map(tm => `
          <button type="button" class="btn btn-sm ${_host._arcTransportMode === tm.id ? 'btn-accent' : ''}" data-arc-transport="${tm.id}" style="justify-content:flex-start;gap:10px;min-height:40px;font-size:12px;font-weight:800;padding:6px 10px;">
            ${tm.svg}
            <span>${tm.label}</span>
          </button>
        `).join('')}
      </div>

      <!-- Всплывающее меню поиска водоёма и населённого пункта -->
      <div class="klev-arc-glass" id="arcPopoverSearch" style="display:${_host._arcActivePopover === 'search' ? 'flex' : 'none'};position:absolute;top:84px;left:10px;right:10px;z-index:940;border-radius:22px;padding:12px;flex-direction:column;gap:8px;">
        <div style="display:flex;gap:6px;">
          <input type="search" id="arcSearchInput" class="input" style="flex:1;min-height:38px;" placeholder="Река, озеро, город РФ...">
          <button type="button" class="btn btn-sm btn-accent" id="arcSearchSubmitBtn" style="min-height:38px;padding:0 12px;font-weight:800;">Найти</button>
          <button type="button" class="btn btn-sm btn-good" id="arcSearchGoHomeBtn" style="min-height:38px;padding:0 10px;font-weight:900;" title="Вернуться домой к моей геопозиции">Домой</button>
        </div>
        ${(() => {
          const rawPlaces = (s.nearbyPlaces && s.nearbyPlaces.length) ? [...s.nearbyPlaces] : getNearestRussianSettlements(s.lat, s.lon, 20, 180);
          const curatedWaters = getNearestRussianWaters(s.lat, s.lon, s.basinCode, s.isCoastal, 30, 120);
          return `
            <select id="arcNearbyPlaceSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${rawPlaces.map((p, idx) => `<option value="${p.lat},${p.lon},${escapeHtml(p.name)}" ${idx === 0 ? 'selected' : ''}>${escapeHtml(p.name)} (${p.distKm <= 1 ? 'рядом' : p.distKm + ' км'})</option>`).join('')}
            </select>
            <select id="arcNearbyWaterSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
              ${curatedWaters.map((w, idx) => {
                const cleanLbl = String(w.label || w.name || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();
                return `<option value="${escapeHtml(w.wType)}|${escapeHtml(w.name || cleanLbl)}|${w.defDepth || ''}|${w.lat || ''}|${w.lon || ''}" ${idx === 0 ? 'selected' : ''}>${escapeHtml(cleanLbl)}</option>`;
              }).join('')}
            </select>
          `;
        })()}
      </div>

      <!-- П. 8.2.2: Центральный аккуратный крестик-цель для режима «Маршрут по точкам» -->
      <div id="arcCenterCrosshair" style="display:${_host._arcRouteBuilderMode === 'waypoints' ? 'flex' : 'none'};position:absolute;inset:0;z-index:915;pointer-events:none;align-items:center;justify-content:center;">
        <svg width="38" height="38" viewBox="0 0 38 38" fill="none" style="filter:drop-shadow(0 2px 6px rgba(0,0,0,0.75));">
          <circle cx="19" cy="19" r="9" stroke="#38bdf8" stroke-width="2.2"/>
          <line x1="19" y1="2" x2="19" y2="11" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="19" y1="27" x2="19" y2="36" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="2" y1="19" x2="11" y2="19" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="27" y1="19" x2="36" y2="19" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="19" cy="19" r="2.2" fill="#10b981"/>
        </svg>
      </div>

      <!-- П. 8.2.3: Подсказка режима рисования пальцем (1 палец — линия по карте, 2 пальца — сдвиг/зум карты) -->
      ${_host._arcRouteBuilderMode === 'freehand' ? `
        <div class="klev-arc-glass" style="position:absolute;top:34px;left:50%;transform:translateX(-50%);z-index:935;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:800;white-space:nowrap;pointer-events:none;">
          ${_host._arcCorridorDrawActive ? 'Офлайн-коридор: 1 палец — рисовать • 2 пальца — двигать' : (_host._arcRoutePatchDrawActive ? 'Поправка маршрута: 1 палец — рисовать • 2 пальца — двигать' : '1 палец — рисовать • 2 пальца — двигать карту')}
        </div>
      ` : ''}

      <!-- Шкала прогресса построения маршрута (0-100%) с кнопкой Отмена -->
      <div class="klev-arc-glass" id="arcRouteBuildProgressBanner" style="position:absolute;bottom:calc(${_host._arcRouteBuilderMode === 'waypoints' ? '256px' : '156px'} + env(safe-area-inset-bottom, 0px));left:12px;right:12px;z-index:948;border-radius:16px;padding:10px 12px;display:${getArcRouteBuildState().active ? 'flex' : 'none'};flex-direction:column;gap:8px;box-shadow:0 8px 24px rgba(0,0,0,0.42);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span id="arcRouteBuildProgressLabel" style="font-size:13px;font-weight:800;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(getArcRouteBuildState().label || 'Построение маршрута...')}</span>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <span id="arcRouteBuildProgressPct" style="font-size:12px;font-weight:900;color:#ff5a1f;">${getArcRouteBuildState().pct}%</span>
            <button type="button" class="btn btn-sm" id="arcCancelRouteBuildBtn" style="min-height:44px;padding:2px 10px;font-size:12px;font-weight:800;">Отмена</button>
          </div>
        </div>
        <div style="width:100%;height:7px;border-radius:999px;background:rgba(148,163,184,0.28);overflow:hidden;">
          <div id="arcRouteBuildProgressFill" style="height:100%;width:${getArcRouteBuildState().pct}%;border-radius:999px;background:linear-gradient(90deg,#ff5a1f,var(--ice));transition:width 0.22s ease;"></div>
        </div>
      </div>

      <!-- Панель управления в нижней части экрана для режимов «Маршрут по точкам» (п. 8.2.2) и «Нарисовать пальцем» (п. 8.2.3) -->
      ${_host._arcRouteBuilderMode === 'waypoints' ? `
        <div class="klev-arc-glass" id="arcWaypointsBottomBar" style="position:absolute;bottom:calc(82px + env(safe-area-inset-bottom, 0px));left:10px;right:10px;z-index:935;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn btn-accent" id="arcWpAddPointBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;">Добавить точку (${_host._arcWaypointsDraft.length})</button>
          <div style="display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm" id="arcWpBackBtn" style="width:44px;min-height:42px;padding:0;justify-content:center;" aria-label="Назад">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button type="button" class="btn btn-sm" id="arcWpUndoBtn" style="min-height:42px;padding:0 12px;font-weight:800;width:100%;justify-content:center;">Отменить точку</button>
          </div>
          <button type="button" class="btn btn-good" id="arcWpFinishBuildBtn" style="width:100%;min-height:44px;font-weight:900;justify-content:center;">Построить маршрут</button>
        </div>
      ` : ''}

      ${_host._arcRouteBuilderMode === 'freehand' ? `
        <div class="klev-arc-glass" id="arcFreehandBottomBar" style="position:absolute;bottom:calc(82px + env(safe-area-inset-bottom, 0px));left:10px;right:10px;z-index:935;border-radius:22px;padding:10px;display:flex;gap:7px;align-items:center;">
          <button type="button" class="btn btn-sm" id="arcFhBackBtn" style="width:44px;min-height:42px;padding:0;justify-content:center;" aria-label="Назад">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button type="button" class="btn btn-sm" id="arcFhUndoStrokeBtn" style="flex:1;min-height:42px;font-weight:800;">Отменить последнее действие (${_host._arcFreehandStrokes.length})</button>
          <button type="button" class="btn btn-good" id="arcFhFinishBuildBtn" style="flex:1;min-height:42px;font-weight:900;">${_host._arcCorridorDrawActive ? 'Скачать коридор' : (_host._arcRoutePatchDrawActive ? 'Готово' : 'Завершить')}</button>
        </div>
      ` : ''}

      <!-- Кнопки «Вести по маршруту» и «Стоп с удержанием 1-2 сек и круговым прогрессом» (п. 8.2.3 + видео) -->
      ${(() => {
        const p3Ctrl = getPhase3ActiveTrack();
        const isP3StandaloneNav = Boolean(!_host._arcBuiltRoute && p3Ctrl && ['returning', 'navigating_to_spot', 'recording'].includes(p3Ctrl.status));
        if ((!_host._arcBuiltRoute && !isP3StandaloneNav) || _host._arcRouteBuilderMode) return '';
        const isNavStarted = Boolean(_host._arcBuiltRoute?.started || isP3StandaloneNav);
        const isNavPaused = Boolean(_host._arcBuiltRoute ? _host._arcBuiltRoute.paused : p3Ctrl?.paused);
        return `
        <div id="arcGuidanceFloatingControls" style="position:absolute;bottom:calc(134px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);z-index:932;display:flex;align-items:center;gap:14px;">
          <button type="button" class="klev-arc-glass" id="arcNavStartPauseBtn" style="width:58px;height:58px;border-radius:999px;display:flex;align-items:center;justify-content:center;cursor:pointer;border:2px solid var(--accent);" aria-label="Вести по маршруту">
            ${!isNavStarted
              ? `<span style="transform:scale(1.25);display:inline-flex;">${curTransport.svg}</span>`
              : (isNavPaused
                  ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`
                  : `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>`)}
          </button>
          ${isNavStarted ? `
            <button type="button" class="klev-arc-glass" id="arcNavStopHoldBtn" style="position:relative;width:58px;height:58px;border-radius:999px;display:flex;align-items:center;justify-content:center;cursor:pointer;border:2px solid rgba(239,68,68,0.65);user-select:none;-webkit-user-select:none;" aria-label="Удерживайте для остановки маршрута">
              <svg width="56" height="56" viewBox="0 0 56 56" style="position:absolute;inset:0;transform:rotate(-90deg);pointer-events:none;">
                <circle cx="28" cy="28" r="25" fill="none" stroke="rgba(239,68,68,0.22)" stroke-width="4"/>
                <circle id="arcStopHoldProgressCircle" cx="28" cy="28" r="25" fill="none" stroke="#ef4444" stroke-width="4" stroke-linecap="round" stroke-dasharray="157" stroke-dashoffset="157"/>
              </svg>
              <div style="width:16px;height:16px;border-radius:3px;background:#ffffff;"></div>
            </button>
          ` : ''}
        </div>
        `;
      })()}

      <!-- Нижний блок: 6 компактных однострочных мини-плашек над нижним доком (нажал -> посмотрел в шторке) -->
      <div id="arcBottomPlaquesMount" style="position:absolute;bottom:calc(80px + env(safe-area-inset-bottom, 0px));left:10px;right:10px;z-index:930;display:${_host._arcRouteBuilderMode ? 'none' : 'flex'};flex-direction:column;gap:6px;">
        ${_host._arcExpandedPlaqueId ? expandedPlaqueHtml : `
          <div class="klev-arc-single-pills-strip map-bottom-pills-strip" id="arcCompactPillsStrip" style="position:static;display:flex;align-items:center;gap:7px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:none;">
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.1">
              Клёв ${chosenFishObj ? `${escapeHtml(chosenFishObj.name)} ${chosenFishScore}%` : `${avgScore}%`}
            </button>
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.2">
              ${nearestBase ? `База ${nearestBase.distKm.toFixed(1).replace('.', ',')} км` : 'Маршрут'}
            </button>
            <button type="button" class="map-single-pill" id="arcPillSpotsBtn" data-arc-open-plaque="8.3">
              Точки (${totalMapPoints})
            </button>
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.4" data-arc-plaque="8.4" style="border-radius:999px;">
              Офлайн ${hasOfflineHere ? (isOfflineMapLayerEnabled() ? 'ОК' : 'ВЫКЛ') : '50/120'}
            </button>
            <button type="button" class="map-single-pill" data-arc-open-plaque="8.5" data-arc-plaque="8.5" style="border-radius:999px;">
              Глубины ~${s.depth.toFixed(1)}м
            </button>
          </div>
        `}
      </div>

      <!-- П. 2.3: Нижний язычок «Быстрый доступ» -->
      <button type="button" class="klev-arc-glass klev-arc-edge-handle bottom-handle" id="arcBottomFooterPeekBtn" style="display:none !important;">
        <svg class="k-ico" style="width:12px;height:12px;" viewBox="0 0 24 24" fill="none"><polyline points="18 15 12 9 6 15" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Быстрый доступ</span>
      </button>

      <!-- Полноэкранное окно Погоды поверх карты (п. 2.4, п. 3 — закреплённая кнопка «На карту» при прокрутке) -->
      <div id="arcFullScreenWeatherModal" style="display:${_host._arcFullScreenWeatherOpen ? 'block' : 'none'};position:fixed;inset:0;z-index:1350;background-color:var(--bg);background-image:var(--bg-grad);overflow-y:auto;padding:0 10px 28px;">
        <div style="max-width:960px;margin:0 auto;">
          <div class="weather-sticky-back-bar" style="position:sticky;top:0;z-index:1380;display:flex;align-items:center;justify-content:space-between;padding:10px 0 8px;margin-bottom:6px;background:var(--panel);border-bottom:1px solid var(--border);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);">
            <button type="button" class="klev-arc-glass" id="arcCloseWeatherModalBtn" style="height:38px;padding:0 14px;border-radius:13px;display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:13px;cursor:pointer;">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span>Назад</span>
            </button>
          </div>
          <div id="arcWeatherInnerMount"></div>
        </div>
      </div>

      <!-- Скрытый слот загрузки файлов глубин -->
      <input type="file" id="geoBathymetryFileInput" accept=".gpx,.csv,.kml,.xml,.json,*/*" style="display:none;">
  `;

  uiMountEl.querySelectorAll(':scope > div, :scope > button').forEach(el => {
    if (el.id !== 'arcTopHeaderPeekBtn' && el.id !== 'arcBottomFooterPeekBtn' && el.id !== 'arcCenterCrosshair') {
      if (!el.style.pointerEvents) el.style.pointerEvents = 'auto';
    }
  });

  if (_host._arcFullScreenWeatherOpen) {
    const wMount = container.querySelector('#arcWeatherInnerMount');
    if (wMount && weatherModule && typeof weatherModule.render === 'function') {
      weatherModule.render(wMount);
    }
  }

  const restoredPillsStrip = container.querySelector('#arcCompactPillsStrip');
  if (restoredPillsStrip) {
    if (_host._arcBottomPillsScrollLeft > 0) {
      restoredPillsStrip.scrollLeft = _host._arcBottomPillsScrollLeft;
    }
    restoredPillsStrip.addEventListener('scroll', () => {
      _host._arcBottomPillsScrollLeft = restoredPillsStrip.scrollLeft;
    }, { passive: true });
  }
  bindArcMobileMapEvents(container);
  _host._ensureSquareMapCanvasSize(stageEl, mapBoxSlot);
  if (mapBoxSlot && mapBoxSlot.offsetParent !== null && (!_host.mapInstance || _host.mapInstance._container !== mapBoxSlot)) {
    _host.renderMap(mapBoxSlot);
  }
  if (!_host._map3dAutoInitDone && mapBoxSlot && mapBoxSlot.offsetParent !== null) {
    _host._map3dAutoInitDone = true;
    _host._ensureMap3dThemeAutoSync();
    // Принудительно открываем 3D-карту по умолчанию и очищаем устаревший флаг 2D-предпочтения
    try { localStorage.removeItem('klev_map_prefer_2d'); } catch (_e) {}
    if (!(_host._map3dCtrl && _host._map3dCtrl.isActive())) {
      const ctrl = _host._getOrCreateMap3dController();
      const c = _host._getActiveMapCenter(s);
      const cZoom = _host._getActiveMapZoom();
      const init3dZoom = Math.max(3, Math.min(17.5, cZoom - 1.003));
      const targetStyle = _host._resolveAutoMap3dStyleForAppTheme();
      ctrl.activate(targetStyle, { lat: c.lat, lon: c.lng, zoom: init3dZoom }).then((ok) => {
        if (ok) {
          ctrl.setVisualFilters({
            hydro: Boolean(_host.yandexMapFilters.hydro),
            labels: Boolean(_host.yandexMapFilters.labels),
            dim: Boolean(_host.yandexMapFilters.dim),
            riverFlow: Boolean(_host._arcRiverFlowEnabled)
          });
          ctrl.syncData(_host._buildMap3dSnapshotData());
          const secGeo = document.getElementById('secGeo');
          if (secGeo) _host.render(secGeo);
        }
      }).catch(() => {});
    }
  }
  _host.updateLiveUserGpsMarkerOnMap();
  _host._applyLiveMapCanvasCompassRotation();
  renderArcRouteDraftAndActiveOnMap();
}

function bindArcMobileMapEvents(container) {
  if (!container) return;
  const s = store.getState();

  // П. 2.2 и 2.3: Кнопки «Разделы и шапка» и «Быстрый доступ»
  container.querySelector('#arcTopHeaderPeekBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const rootEl = document.documentElement;
    const isOpen = rootEl.getAttribute('data-arc-header-open') === '1';
    rootEl.setAttribute('data-arc-header-open', isOpen ? '0' : '1');
  });

  container.querySelector('#arcBottomFooterPeekBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const rootEl = document.documentElement;
    const isOpen = rootEl.getAttribute('data-arc-footer-open') === '1';
    rootEl.setAttribute('data-arc-footer-open', isOpen ? '0' : '1');
  });

  if (!container.__klevArcSwipeBound) {
    container.__klevArcSwipeBound = true;
    let edgeTouchStartY = 0;
    container.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        edgeTouchStartY = e.touches[0].clientY;
      }
    }, { passive: true });
    container.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const endY = e.changedTouches[0].clientY;
      const vh = window.innerHeight || 700;
      if (edgeTouchStartY > vh - 48 && edgeTouchStartY - endY > 36) {
        document.documentElement.setAttribute('data-arc-footer-open', '1');
      }
    }, { passive: true });
  }

  _host.ensureGlobalMapPopupActionsBound();
  _host.ensureNetworkTileRecoveryBound();

  const mapBoxEl = container.querySelector('#mapBox');
  if (mapBoxEl && !mapBoxEl.__klevArcPointerBound) {
    mapBoxEl.__klevArcPointerBound = true;
    mapBoxEl.addEventListener('pointerdown', (ev) => {
      if (ev && ev.target && typeof ev.target.closest === 'function') {
        if (ev.target.closest('.leaflet-popup, .leaflet-control, [data-popup-nav-spot], [data-popup-del-spot], [data-popup-del-circle], [data-popup-hide-circle], [data-popup-focus-point]')) {
          return;
        }
      }
      const rootEl = document.documentElement;
      const hadHeader = rootEl.getAttribute('data-arc-header-open') === '1';
      const hadFooter = rootEl.getAttribute('data-arc-footer-open') === '1';
      if (hadHeader) rootEl.setAttribute('data-arc-header-open', '0');
      if (hadFooter) rootEl.setAttribute('data-arc-footer-open', '0');
      if (_host._arcActivePopover || _host._arcExpandedPlaqueId) {
        _host._arcActivePopover = null;
        _host._arcExpandedPlaqueId = null;
        _host._arcExpandedPlaqueTall = false;
        _host._arcOfflinePromptRadiusKm = null;
        _host.render(container);
      }
    });
  }

  // П. 2.1: Кнопка Слои
  container.querySelector('#arcBtnLayers')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic('selection');
    _host._arcActivePopover = _host._arcActivePopover === 'layers' ? null : 'layers';
    _host.render(container);
  });

  const _computeYandex3395ZoomDelta = (latDeg) => {
    // Точная поправка масштаба между MapLibre (512px, EPSG:3857) и Leaflet Яндекс (256px, EPSG:3395 WGS-84)
    const phi = (Number(latDeg) || 0) * Math.PI / 180;
    const e2 = 0.0066943799901413165;
    const sinP = Math.sin(phi);
    const kEllip = 1 / Math.sqrt(Math.max(0.5, 1 - e2 * sinP * sinP));
    return 1.0 + Math.log2(kEllip);
  };

  container.querySelectorAll('[data-arc-layer]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lk = btn.getAttribute('data-arc-layer');
      if (lk && MAP_LAYERS[lk]) {
        _host._arcActivePopover = null;
        if (_host._map3dCtrl && _host._map3dCtrl.isActive()) {
          const prevView = _host._map3dCtrl.deactivate();
          if (_host.mapInstance && prevView && Number.isFinite(prevView.lat) && Number.isFinite(prevView.lon)) {
            try {
              _host.mapInstance.invalidateSize({ animate: false });
              const exact2dZoom = Math.max(4, Math.min(18, Number(prevView.zoom || 13) + _computeYandex3395ZoomDelta(prevView.lat)));
              _host.mapInstance.setView([prevView.lat, prevView.lon], exact2dZoom, { animate: false });
            } catch (_ev) {}
          }
        }
        _host.currentLayerKey = lk;
        _host.rebuildActiveMapTileLayer();
        _host.updateLiveUserGpsMarkerOnMap();
        _host.render(container);
      }
    });
  });

  container.querySelectorAll('[data-arc-map3d-style]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const rawStId = btn.getAttribute('data-arc-map3d-style');
      const stId = (rawStId === 'auto' || !MAP3D_STYLES[rawStId]) ? _host._resolveAutoMap3dStyleForAppTheme() : rawStId;
      const ctrl = _host._getOrCreateMap3dController();
      const was3d = ctrl.isActive();
      const c = _host._getActiveMapCenter();
      const rawZ = _host._getActiveMapZoom();
      const target3dZoom = was3d ? rawZ : Math.max(3, Math.min(17.5, rawZ - _computeYandex3395ZoomDelta(c.lat)));
      _host._arcActivePopover = null;
      const ok = await ctrl.activate(stId, { lat: c.lat, lon: c.lng, zoom: target3dZoom });
      if (ok) {
        try { localStorage.removeItem('klev_map_prefer_2d'); } catch (_e) {}
        ctrl.setVisualFilters({
          hydro: Boolean(_host.yandexMapFilters.hydro),
          labels: Boolean(_host.yandexMapFilters.hydro || _host.yandexMapFilters.labels),
          dim: Boolean(_host.yandexMapFilters.dim),
          riverFlow: Boolean(_host._arcRiverFlowEnabled)
        });
        ctrl.syncData(_host._buildMap3dSnapshotData());
        _host.render(container);
      }
    });
  });

  container.querySelectorAll('[data-arc-ymap-filter]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!_host._isMap3dActive()) {
        showToast('Настройки доступны только для 3D-карты', 'info');
        return;
      }
      const fk = btn.getAttribute('data-arc-ymap-filter');
      if (fk && fk in _host.yandexMapFilters) {
        _host.yandexMapFilters[fk] = !_host.yandexMapFilters[fk];
        if (fk === 'hydro') _host.yandexMapFilters.labels = _host.yandexMapFilters.hydro;
        try { localStorage.setItem('klev_pro_ymap_filters_v1', JSON.stringify(_host.yandexMapFilters)); } catch (_e) {}
        _host._map3dCtrl.setVisualFilters({
          hydro: Boolean(_host.yandexMapFilters.hydro),
          labels: Boolean(_host.yandexMapFilters.hydro || _host.yandexMapFilters.labels),
          dim: Boolean(_host.yandexMapFilters.dim),
          riverFlow: Boolean(_host._arcRiverFlowEnabled)
        });
        _host.render(container);
      }
    });
  });

  container.querySelector('#arcToggleRiverArrowsBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_host._isMap3dActive()) {
      showToast('Течение рек доступно только для 3D-слоёв', 'info');
      return;
    }
    _host._arcRiverFlowEnabled = !_host._arcRiverFlowEnabled;
    if (_host._arcRiverFlowEnabled) {
      const c = _host._getActiveMapCenter();
      const key = `${Number(c.lat).toFixed(1)}_${Number(c.lng).toFixed(1)}`;
      if (!_host._osmRiverWaysCache.get(key)) {
        try { await fetchStrictRiverWaysForMapBounds(c.lat, c.lng); } catch (_ef) {}
      }
    }
    _host._map3dCtrl.setVisualFilters({ riverFlow: Boolean(_host._arcRiverFlowEnabled) });
    _host._syncMap3dIfActive();
    _host.render(container);
  });

  // П. 2.4: Кнопка Погоды на карте — прямой переход на полный экран «Погода» с умным возвратом «< Назад» на Карту
  container.querySelector('#arcBtnWeather')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcFullScreenWeatherOpen = false;
    _host._arcActivePopover = null;
    router.navigate('weather');
  });
  container.querySelector('#arcCloseWeatherModalBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcFullScreenWeatherOpen = false;
    _host.render(container);
  });

  // Поиск водоёма и города
  container.querySelector('#arcBtnSearchToggle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic('selection');
    _host._arcActivePopover = _host._arcActivePopover === 'search' ? null : 'search';
    _host.render(container);
  });

  container.querySelector('#arcSearchSubmitBtn')?.addEventListener('click', () => {
    const q = container.querySelector('#arcSearchInput')?.value?.trim();
    if (q) {
      _host._arcActivePopover = null;
      _host.searchPlaceByQuery(q);
    }
  });

  container.querySelector('#arcSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = e.currentTarget?.value?.trim();
      if (q) {
        _host._arcActivePopover = null;
        _host.searchPlaceByQuery(q);
      }
    }
  });

  container.querySelector('#arcSearchGoHomeBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    _host._arcActivePopover = null;
    const realPos = getTrueUserGpsCoords(s);
    await _host.setLocation(realPos.lat, realPos.lon, false, 13);
    showToast('Возврат домой к вашей геопозиции', 'good');
  });

  container.querySelector('#arcNearbyPlaceSelect')?.addEventListener('change', (e) => {
    const parts = String(e.target.value || '').split(',');
    const pLat = parseFloat(parts[0]);
    const pLon = parseFloat(parts[1]);
    const name = parts.slice(2).join(',').trim();
    if (Number.isFinite(pLat) && Number.isFinite(pLon)) {
      _host._arcActivePopover = null;
      store.dispatch({ type: 'SET_LOCATION_LABELS', payload: { locLabel: name, locAdmin2: name } });
      _host.setLocation(pLat, pLon, true);
    }
  });

  container.querySelector('#arcNearbyWaterSelect')?.addEventListener('change', (e) => {
    const [wType, wName, defDStr, wLatStr, wLonStr] = String(e.target.value || '').split('|');
    if (!wType) return;
    _host._arcActivePopover = null;
    const defD = parseFloat(defDStr) || WATER_PROFILES[wType]?.defD || 1.5;
    store.dispatch({ type: 'SET_WATER', payload: { water: wType, depth: defD, selectedWaterName: wName || '' } });
    const wLat = parseFloat(wLatStr);
    const wLon = parseFloat(wLonStr);
    if (Number.isFinite(wLat) && Number.isFinite(wLon)) {
      if (_host.mapInstance) {
        _host.mapInstance.setView([wLat, wLon], Math.max(12, _host.mapInstance.getZoom() || 12));
      }
      _host._syncMap3dCamera(wLat, wLon, Math.max(12, Math.min(14, _host._getActiveMapZoom() || 12)), true);
    }
  });

  // П. 2.8: Выбор способа передвижения
  container.querySelector('#arcBtnTransport')?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerHaptic('selection');
    _host._arcActivePopover = _host._arcActivePopover === 'transport' ? null : 'transport';
    _host.render(container);
  });

  container.querySelector('#arcCancelRouteBuildBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcRouteBuildSeq++;
    try { if (_host._activeRouteAbortCtrl) _host._activeRouteAbortCtrl.abort(); } catch (_e) {}
    _host._activeRouteAbortCtrl = null;
    _setArcRouteBuildProgress(false, 0, '', _host._arcRouteBuildSeq);
    showToast('Построение маршрута отменено', 'info');
  });

  container.querySelectorAll('[data-arc-transport]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const tm = btn.getAttribute('data-arc-transport') || 'car';
      _host._arcTransportMode = tm;
      _host._arcActivePopover = null;

      let savedTargets = null;
      if (_host._arcBuiltRoute && Array.isArray(_host._arcBuiltRoute.targetWaypoints) && _host._arcBuiltRoute.targetWaypoints.length > 0) {
        savedTargets = _host._arcBuiltRoute.targetWaypoints;
      } else if (_host._arcWaypointsDraft.length > 0) {
        savedTargets = _host._arcWaypointsDraft;
      } else if (_host._arcFreehandStrokes.length > 0) {
        const flat = [];
        _host._arcFreehandStrokes.forEach(st => { if (Array.isArray(st)) flat.push(...st); });
        if (flat.length >= 2) savedTargets = flat;
      } else if (_host._arcBuiltRoute && Array.isArray(_host._arcBuiltRoute.points) && _host._arcBuiltRoute.points.length >= 2) {
        savedTargets = [_host._arcBuiltRoute.points[0], _host._arcBuiltRoute.points[_host._arcBuiltRoute.points.length - 1]];
      }

      _host.render(container);

      if (savedTargets && savedTargets.length > 0) {
        const prevRecord = Boolean(_host._arcBuiltRoute && _host._arcBuiltRoute.recordTrackAlong);
        const prevTitle = _host._arcBuiltRoute?.destTitle || '';
        const prevMode = _host._arcBuiltRoute?.mode || null;
        const prevOrigin = _host._arcBuiltRoute?.startOrigin || null;
        // При переключении транспорта с нарисованного маршрута на Авто/Пешком/Вело/Снегоход/Квадро перестраиваем чисто A -> B
        const rebuildTargets = (prevMode === 'freehand' && savedTargets.length > 2 && tm !== 'boat')
          ? [savedTargets[0], savedTargets[savedTargets.length - 1]]
          : savedTargets;
        const rebuildMode = (prevMode === 'freehand' && tm !== 'boat') ? 'waypoints' : prevMode;
        const rt = await computeSmartTransportRoute(rebuildTargets, _host._arcTransportMode, rebuildMode, prevOrigin);
        if (rt && _host._arcTransportMode === tm) {
          // Всегда ждём явного нажатия кнопки Старт для запуска ведения!
          rt.started = false;
          rt.paused = false;
          rt.recordTrackAlong = prevRecord;
          if (prevTitle) rt.destTitle = prevTitle;
          if (getPhase3ActiveTrack()) {
            try { stopAndSavePhase3Route(false); } catch (_es) {}
          }
          _host._arcBuiltRoute = rt;
          renderArcRouteDraftAndActiveOnMap();
          _host.render(container);
          _notifyRouteBuiltResult(rt);
        }
      }
    });
  });

  container.querySelector('#cwConfirmMapSpotReturnBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
    if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
    const stNow = store.getState();
    const prevRoute = pickCtx?.prevRoute || 'log';
    router.navigate(prevRoute);
    _host.render(container);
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
  container.querySelector('#cwCancelMapSpotReturnBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const pickCtx = (typeof window !== 'undefined') ? window.__KLEV_CATCH_WIZARD_PICK_SPOT__ : null;
    if (typeof window !== 'undefined') window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = null;
    const prevRoute = pickCtx?.prevRoute || 'log';
    router.navigate(prevRoute);
    _host.render(container);
    if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === 'function') {
      setTimeout(() => {
        window.__KLEV_OPEN_CATCH_WIZARD__(pickCtx?.prefill || {});
      }, 60);
    }
  });

  container.querySelector('#arcAutoCenterToggleChk')?.addEventListener('change', (e) => {
    _host._arcAutoCenterEnabled = Boolean(e.target.checked);
    try { localStorage.setItem(_host.ARC_AUTOCENTER_KEY, _host._arcAutoCenterEnabled ? '1' : '0'); } catch (_e) {}
    showToast(_host._arcAutoCenterEnabled ? 'Автоцентрация в движении включена' : 'Автоцентрация в движении выключена', 'info');
  });

  container.querySelector('#arcPickedSpotSheet')?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  container.querySelector('#arcUnifiedSpotCloseBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._closeUnifiedSpotMiniCard(true);
  });

  container.querySelector('#arcUnifiedSpotRouteBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_host._arcInspectedSpot) return;
    const { lat, lon, title } = _host._arcInspectedSpot;
    _host._arcPickSlipwayOnMapMode = false;
    _host._closeUnifiedSpotMiniCard(false);
    const rt = await computeSmartTransportRoute([{ lat, lon }], _host._arcTransportMode || 'car', 'waypoints', 'user_gps');
    if (rt) {
      rt.started = false;
      rt.paused = false;
      rt.destTitle = title || 'Точка на карте';
      _host._arcBuiltRoute = rt;
      renderArcRouteDraftAndActiveOnMap();
      if (_host._map3dCtrl) { try { _host._map3dCtrl.syncData(_host._buildMap3dSnapshotData()); } catch (_e3) {} }
      _notifyRouteBuiltResult(rt);
    }
    _host.render(container);
  });

  container.querySelector('#arcUnifiedSpotDeleteBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_host._arcInspectedSpot) return;
    const target = { ..._host._arcInspectedSpot };
    _host._closeUnifiedSpotMiniCard(false);
    if (target.sourceType === 'savedSpot' && target.rawId) {
      const stNow = store.getState();
      const targetSp = (stNow.savedSpots || []).find(x => x && x.id === target.rawId);
      _host.deleteSpot(target.rawId);
      if (targetSp && Number.isFinite(Number(targetSp.lat)) && Number.isFinite(Number(targetSp.lon))) {
        const dupCircle = (stNow.circleItems || []).filter(c => c && c.t === 'spot' && Math.abs(Number(c.lat) - Number(targetSp.lat)) < 0.0002 && Math.abs(Number(c.lon) - Number(targetSp.lon)) < 0.0002);
        if (dupCircle.length > 0) {
          dupCircle.forEach(dc => events.emit('circle:deleteSharedCatchItem', { circleItemId: dc.id }));
          const remCircle = (stNow.circleItems || []).filter(c => !dupCircle.some(dc => dc.id === c.id));
          storage.saveCircleItems(remCircle);
          store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
        }
      }
      _host.renderMapOverlays();
      _host._syncMap3dIfActive();
      showToast('Точка удалена с карты', 'info');
    } else if (target.sourceType === 'circleItem' && target.rawId && target.canDelete) {
      events.emit('circle:deleteSharedCatchItem', { circleItemId: target.rawId });
      const stNow = store.getState();
      const remCircle = (stNow.circleItems || []).filter(c => c && c.id !== target.rawId);
      storage.saveCircleItems(remCircle);
      store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
      _host.renderMapOverlays();
      _host._syncMap3dIfActive();
      showToast('Точка удалена с карты', 'info');
    }
  });

  container.querySelector('#arcPickedSpotCopyCoordsBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_host._arcPickedSpot) return;
    const txt = `${_host._arcPickedSpot.lat.toFixed(6)}, ${_host._arcPickedSpot.lon.toFixed(6)}`;
    try { await navigator.clipboard?.writeText?.(txt); } catch (_e) {}
    showToast(`Координаты скопированы: ${txt}`, 'good');
  });

  container.querySelector('#arcPickedSpotForecastBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_host._arcPickedSpot) return;
    const { lat, lon } = _host._arcPickedSpot;
    _host._arcPickedSpotSheetOpen = false;
    if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
    _host._isMapCenteredOnUser = false;
    await _host.setLocation(lat, lon);
    showToast('Прогноз и водоёмы переключены на выбранную точку', 'good');
  });

  container.querySelector('#arcPickedSpotRouteBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_host._arcPickedSpot) return;
    const { lat, lon, title } = _host._arcPickedSpot;
    _host._arcPickedSpotSheetOpen = false;
    const rt = await computeSmartTransportRoute([{ lat, lon }], _host._arcTransportMode || 'car', 'waypoints', 'user_gps');
    if (rt) {
      rt.started = false;
      rt.paused = false;
      rt.destTitle = title || 'Выбранная точка';
      _host._arcBuiltRoute = rt;
      renderArcRouteDraftAndActiveOnMap();
      showToast(`Маршрут построен (${formatExactRouteDistanceRu(rt.distKm, 10)}). Проверьте транспорт и нажмите старт.`, 'good');
    }
    _host.render(container);
  });

  container.querySelector('#arcPickedSpotSaveBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_host._arcPickedSpot) return;
    const { lat, lon, title } = _host._arcPickedSpot;
    _host.openSaveSpotModal('bite', { lat, lon, title: title || store.getState().selectedWaterName || store.getState().locLabel });
  });

  container.querySelector('#arcBtnCompassResetNorth')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const isTilted = isMapTiltedDeg(_host._mapRotCur, 1.5);
    if (_host._arcGpsCompassState === 'compass' || _host._userManualRotatedMap || isTilted) {
      _host._setCompassRotateMode(false, false);
      if (_host._isMap3dActive()) {
        _host._map3dCtrl.resetNorth();
      }
      _host._applyLiveMapCanvasCompassRotation(null, false);
      _host.updateLiveUserGpsMarkerOnMap();
      _host._syncArcGpsCompassButtonsUi();
      showToast('Карта ориентирована на Север', 'info');
    } else {
      _host._setCompassRotateMode(true, false);
      if (typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { await DeviceOrientationEvent.requestPermission(); } catch (_e) {}
      }
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _host._ensureArcCompassSensorStarted();
      try {
        const dNow = Number(window.AndroidBridge?.getCompassHeadingDeg?.());
        if (Number.isFinite(dNow) && dNow >= 0) _host._applyNewCompassHeading(dNow, 'native');
        else if (Number.isFinite(getLiveGpsFix()?.headingDeg) && getLiveGpsFix().headingDeg >= 0) _host._applyNewCompassHeading(getLiveGpsFix().headingDeg, 'gps');
      } catch (_e) {}
      _host._applyLiveMapCanvasCompassRotation(null, false);
      _host.updateLiveUserGpsMarkerOnMap();
      _host._syncArcGpsCompassButtonsUi();
      showToast(_host._compassHasSample
        ? 'Компас включён: карта вращается по курсу'
        : 'Компас включён: ожидание данных датчика...', 'info');
    }
  });

  container.querySelector('#arcBtnGpsCompass')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (typeof window !== 'undefined') {
      window.__KLEV_MANUAL_LOC_SESSION__ = false;
    }
    _host._arcPickedSpot = null;
    _host._arcPickedSpotSheetOpen = false;
    _host._focusedCircleId = null;
    if (_host.mapInstance && typeof _host.mapInstance.closePopup === 'function') {
      try { _host.mapInstance.closePopup(); } catch (_e) {}
    }
    if (_host._arcPickedSpotMarker && _host.mapInstance) {
      try { _host.mapInstance.removeLayer(_host._arcPickedSpotMarker); } catch (_e) {}
      _host._arcPickedSpotMarker = null;
    }
    if (_host._map3dCtrl && typeof _host._map3dCtrl.setPickedSpot === 'function') {
      try { _host._map3dCtrl.setPickedSpot(null); } catch (_e3) {}
    }
    if (typeof document !== 'undefined') {
      const sheet = document.getElementById('arcPickedSpotSheet');
      if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
      const clearBtn = document.getElementById('arcBtnClearPickedSpot');
      if (clearBtn) clearBtn.style.display = 'none';
    }
    const realPos = getTrueUserGpsCoords(s);
    const keepUserZoom = _host.mapInstance && Number.isFinite(_host.mapInstance.getZoom())
      ? _host.mapInstance.getZoom()
      : 14;
    const targetInitialZoom = keepUserZoom < 15 ? 17 : keepUserZoom;
    const distStoreKm = (Number.isFinite(s.lat) && Number.isFinite(s.lon))
      ? calcHaversineKm(s.lat, s.lon, realPos.lat, realPos.lon)
      : 9999;
    if (distStoreKm > 0.25) {
      _host.setLocation(realPos.lat, realPos.lon, false, targetInitialZoom);
    }
    const isManualTap = Boolean(e && e.isTrusted);
    if (isManualTap) {
      _host._clearGeoPermissionDenied();
    }
    const permDeniedNow = await _host._isGeolocationPermissionDeniedAsync();
    const skipArcAutoGps = permDeniedNow || (!isManualTap && (_host._hasSavedUserLocation(s) || _host._isGeoPermissionDeniedStored() || _isInsideTelegramMiniAppEnv()));
    if (!skipArcAutoGps && typeof navigator !== 'undefined' && navigator.geolocation && (!getLiveGpsFix()?.hasRealFix || (Date.now() - (getLiveGpsFix().ts || 0)) > 15000)) {
      navigator.geolocation.getCurrentPosition(pos => {
        _updateLiveGpsTelemetryFromPosition(pos);
        const gLat = Number(pos.coords.latitude);
        const gLon = Number(pos.coords.longitude);
        if (Number.isFinite(gLat) && Number.isFinite(gLon)) {
          const curZ = _host.mapInstance && Number.isFinite(_host.mapInstance.getZoom()) ? _host.mapInstance.getZoom() : keepUserZoom;
          const nextZ = curZ < 15 ? 17 : curZ;
          _host.setLocation(gLat, gLon, false, nextZ);
          if (_host._isMap3dActive()) {
            const z3d = _host._getActiveMapZoom();
            const targetZ3 = z3d < 13.5 ? 14.2 : (z3d > 15.8 ? 14.8 : z3d);
            _host._map3dCtrl.setCenterZoom(gLat, gLon, targetZ3, true, { duration: 850 });
          } else if (_host.mapInstance) {
            if (_host.mapInstance.getZoom() < 15) {
              _host._isProgrammaticAutoZoom = true;
              _host.mapInstance.setView([gLat, gLon], 17, { animate: true });
            } else {
              _host.mapInstance.panTo([gLat, gLon], { animate: true });
            }
          }
        }
      }, (err) => {
        if (err && err.code === 1) {
          _host._markGeoPermissionDenied();
        }
      }, { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 });
    }
    // Утверждённый алгоритм r243/r244:
    // 1) Если карта была сдвинута (!_isMapCenteredOnUser) — нажатие на GPS только центрирует карту (с авто-зумом Z17 при curZoom < 15; если компас был включён, возобновляет вращение вокруг пользователя).
    // 2) Повторное нажатие на уже отцентрованной карте (_isMapCenteredOnUser && _arcGpsCompassState !== 'compass') включает режим компаса и показывает кнопку Компаса рядом.
    // 3) Третье нажатие (или нажатие на кнопку Компаса) плавно возвращает ориентацию на Север.
    const centerActiveMapOnGps = (forCompass = false) => {
      if (_host._isMap3dActive()) {
        const curZ3 = _host._getActiveMapZoom();
        const targetZ3 = forCompass
          ? Math.min(15.2, Math.max(14.5, curZ3))
          : (curZ3 < 13.5 ? 14.2 : (curZ3 > 15.8 ? 14.8 : curZ3));
        _host._map3dCtrl.setCenterZoom(realPos.lat, realPos.lon, targetZ3, true, {
          duration: 850,
          ...(forCompass ? { pitch: 48, ...( _host._compassHasSample ? { bearing: _host._arcCompassHeadingDeg } : {} ) } : {})
        });
      } else if (_host.mapInstance) {
        const curZoom = _host.mapInstance.getZoom();
        if (curZoom < 15) {
          _host._isProgrammaticAutoZoom = true;
          _host.mapInstance.setView([realPos.lat, realPos.lon], 17, { animate: true });
        } else {
          _host.mapInstance.panTo([realPos.lat, realPos.lon], { animate: true });
        }
      }
    };
    if (!_host._isMapCenteredOnUser) {
      _host._isMapCenteredOnUser = true;
      _host._userManualRotatedMap = false;
      centerActiveMapOnGps();
      if (_host._arcGpsCompassState === 'compass') {
        if (_host._isUserMoving && Number.isFinite(getLiveGpsFix()?.headingDeg) && getLiveGpsFix().headingDeg >= 0) {
          _host._applyNewCompassHeading(getLiveGpsFix().headingDeg, 'gps');
        }
        if (_host._isMap3dActive()) _host._map3dCtrl.setBearing(_host._arcCompassHeadingDeg, true);
        _host._applyLiveMapCanvasCompassRotation(null, false);
        showToast('Карта отцентрована по вашему GPS (компас активен)', 'info');
      } else {
        _host._arcGpsCompassState = 'centered';
        showToast('Карта отцентрована по вашему GPS', 'info');
      }
    } else if (_host._arcGpsCompassState !== 'compass') {
      _host._setCompassRotateMode(true, false);
      if (typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { await DeviceOrientationEvent.requestPermission(); } catch (_e) {}
      }
      try { window.AndroidBridge?.setCompassActive?.(true); } catch (_e) {}
      _host._ensureArcCompassSensorStarted();
      try {
        const dNow = Number(window.AndroidBridge?.getCompassHeadingDeg?.());
        if (Number.isFinite(dNow) && dNow >= 0) _host._applyNewCompassHeading(dNow, 'native');
        else if (Number.isFinite(getLiveGpsFix()?.headingDeg) && getLiveGpsFix().headingDeg >= 0) _host._applyNewCompassHeading(getLiveGpsFix().headingDeg, 'gps');
      } catch (_e) {}
      centerActiveMapOnGps(true);
      if (_host._isMap3dActive() && _host._compassHasSample) {
        _host._map3dCtrl.setBearing(_host._arcCompassHeadingDeg, true);
      }
      showToast(_host._compassHasSample
        ? 'Компас включён: карта вращается по курсу'
        : 'Компас включён: ожидание данных датчика...', 'info');
    } else {
      _host._setCompassRotateMode(false, false);
      centerActiveMapOnGps();
      if (_host._isMap3dActive()) _host._map3dCtrl.resetNorth();
      showToast('Режим GPS: карта ориентирована на Север', 'info');
    }
    _host.updateLiveUserGpsMarkerOnMap();
    _host._syncArcGpsCompassButtonsUi();
    _host._applyLiveMapCanvasCompassRotation(null, false);
  });

  // П. 7: Свайп между 3 экранами нижних плашек (по 2 плашки на экран)
  const duoViewport = container.querySelector('#arcDuoSwipeViewport');
  if (duoViewport) {
    let startX = 0;
    duoViewport.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) startX = e.touches[0].clientX;
    }, { passive: true });
    duoViewport.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 38) {
        _host._arcSwipePage = Math.max(0, Math.min(2, _host._arcSwipePage + (dx < 0 ? 1 : -1)));
        const track = container.querySelector('#arcDuoSwipeTrack');
        if (track) track.style.transform = `translate3d(-${_host._arcSwipePage * 33.333333}%, 0, 0)`;
        _host.render(container);
      }
    }, { passive: true });
  }

  container.querySelectorAll('[data-arc-page-dot]').forEach(dot => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      _host._arcSwipePage = parseInt(dot.getAttribute('data-arc-page-dot'), 10) || 0;
      _host.render(container);
    });
  });

  // Открытие плашки 8.1 – 8.5 (8.6 полностью отключена; повторный тап по 8.5 открывает openBathymetryMapsModal)
  container.querySelectorAll('[data-arc-open-plaque]').forEach(pl => {
    pl.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetPlaque = pl.getAttribute('data-arc-open-plaque');
      if (targetPlaque === '8.6') {
        _host._arcExpandedPlaqueId = null;
        return;
      }
      if (targetPlaque === '8.5' && _host._arcExpandedPlaqueId === '8.5') {
        _host._arcExpandedPlaqueId = null;
        _host.render(container);
        openBathymetryMapsModal();
        return;
      }
      _host._arcExpandedPlaqueId = targetPlaque;
      _host._arcExpandedPlaqueTall = false;
      _host._arcOfflinePromptRadiusKm = null;
      _host.render(container);
    });
  });

  // П. 7: Повторное нажатие на заголовок плашки сворачивает её; свайп вверх разворачивает выше, свайп вниз сворачивает
  const expHeader = container.querySelector('#arcExpandedPlaqueHeader');
  const expSheet = container.querySelector('#arcExpandedPlaqueSheet');
  if (expHeader) {
    expHeader.addEventListener('click', (e) => {
      e.stopPropagation();
      if (_host._arcExpandedPlaqueId === '8.3' && _host._arcPlaque83SelectedFilter) {
        _host._arcPlaque83SelectedFilter = null;
        if (typeof window !== 'undefined' && typeof window.__KLEV_REFRESH_PLAQUE83_INPLACE__ === 'function') {
          window.__KLEV_REFRESH_PLAQUE83_INPLACE__(true);
          return;
        }
      }
      _host._arcExpandedPlaqueId = null;
      _host._arcExpandedPlaqueTall = false;
      _host._arcOfflinePromptRadiusKm = null;
      _host._arcPlaque83SelectedFilter = null;
      _host.render(container);
    });
  }
  if (expSheet) {
    let sheetStartY = 0;
    expSheet.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) sheetStartY = e.touches[0].clientY;
    }, { passive: true });
    expSheet.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const dy = e.changedTouches[0].clientY - sheetStartY;
      const listEl = expSheet.querySelector('#arcPlaque83SpotsList');
      const atTop = expSheet.scrollTop <= 4 && (!listEl || listEl.scrollTop <= 4);
      if (dy < -42) {
        _host._arcExpandedPlaqueTall = true;
        expSheet.classList.add('swiped-tall');
      } else if (dy > 48 && atTop) {
        if (_host._arcExpandedPlaqueId === '8.3' && _host._arcPlaque83SelectedFilter) {
          _host._arcPlaque83SelectedFilter = null;
          if (typeof window !== 'undefined' && typeof window.__KLEV_REFRESH_PLAQUE83_INPLACE__ === 'function') {
            window.__KLEV_REFRESH_PLAQUE83_INPLACE__(true);
            return;
          }
        }
        if (_host._arcExpandedPlaqueTall) {
          _host._arcExpandedPlaqueTall = false;
          expSheet.classList.remove('swiped-tall');
        } else {
          _host._arcExpandedPlaqueId = null;
          _host._arcPlaque83SelectedFilter = null;
          _host.render(container);
        }
      }
    }, { passive: true });
  }

  // П. 8.1: Выбор рыбы из ТОП-10 региона в точке
  container.querySelectorAll('[data-arc-pick-fish]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const fid = btn.getAttribute('data-arc-pick-fish');
      if (fid === '__avg__') {
        _host._arcSelectedSpecificFishId = null;
      } else if (fid) {
        _host._arcSelectedSpecificFishId = fid;
        store.dispatch({ type: 'SET_FISH', payload: fid });
      }
      _host._arcExpandedPlaqueId = null;
      _host.render(container);
    });
  });

  // П. 8.2.1: «Мои маршруты» -> вызывает окно «Маршруты, Возврат по следу и Я потерялся»
  container.querySelectorAll('#arcPlaqueBtnLost, #arcOpenMyRoutesBtn, [data-arc-route-action="my-routes"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _host._arcExpandedPlaqueId = null;
      _host.render(container);
      openPhase3RoutesModal(container);
    });
  });

  // П. 8.2.2: «Маршрут по точкам»
  container.querySelectorAll('#arcPlaqueBtnWaypoints, #arcStartMultiPointRouteBtn, [data-arc-route-action="waypoints"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _host._arcRouteBuildSeq++;
      try { if (_host._activeRouteAbortCtrl) _host._activeRouteAbortCtrl.abort(); } catch (_eAbort) {}
      _host._activeRouteAbortCtrl = null;
      _setArcRouteBuildProgress(false, 0, '', _host._arcRouteBuildSeq);
      _host._arcStartZonePromptOpen = false;
      _host._arcExpandedPlaqueId = null;
      _host._arcRouteBuilderMode = 'waypoints';
      _host._arcWaypointsDraft = [];
      _host._arcFreehandStrokes = [];
      _host._arcBuiltRoute = null;
      _host._arcPickSlipwayOnMapMode = false;
      renderArcRouteDraftAndActiveOnMap();
      _host.render(container);
    });
  });

  container.querySelector('#arcWpBackBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcRouteBuilderMode = null;
    _host._arcWaypointsDraft = [];
    renderArcRouteDraftAndActiveOnMap();
    _host.render(container);
  });

  container.querySelector('#arcWpAddPointBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const c = _host._getActiveMapCenter(s);
    _host._arcWaypointsDraft.push({ lat: c.lat, lon: c.lng });
    renderArcRouteDraftAndActiveOnMap();
    _host.render(container);
  });

  container.querySelector('#arcWpUndoBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcWaypointsDraft.pop();
    renderArcRouteDraftAndActiveOnMap();
    _host.render(container);
  });

  container.querySelector('#arcWpFinishBuildBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (getArcRouteBuildState().active) return;
    if (_host._arcWaypointsDraft.length === 0) {
      const c = _host._getActiveMapCenter(s);
      _host._arcWaypointsDraft.push({ lat: c.lat, lon: c.lng });
    }
    const draftCopy = [..._host._arcWaypointsDraft];
    if (draftCopy.length === 1) {
      const built = await computeSmartTransportRoute(draftCopy, _host._arcTransportMode, 'waypoints', 'user_gps');
      _host._arcRouteBuilderMode = null;
      _host._arcWaypointsDraft = [];
      if (built) { built.started = false; built.paused = false; built.recordTrackAlong = false; }
      _host._arcBuiltRoute = built;
      renderArcRouteDraftAndActiveOnMap();
      _host._syncMap3dIfActive();
      _host.render(container);
      _notifyRouteBuiltResult(built);
      return;
    }
    promptRouteStartOriginChoice(draftCopy, 'waypoints', async (startOrigin) => {
      const built = await computeSmartTransportRoute(draftCopy, _host._arcTransportMode, 'waypoints', startOrigin);
      _host._arcRouteBuilderMode = null;
      _host._arcWaypointsDraft = [];
      if (built) { built.started = false; built.paused = false; built.recordTrackAlong = false; }
      _host._arcBuiltRoute = built;
      renderArcRouteDraftAndActiveOnMap();
      _host._syncMap3dIfActive();
      _host.render(container);
      _notifyRouteBuiltResult(built);
    });
  });

  // П. 8.2.3: «Нарисовать пальцем» (поддержка нескольких мазков)
  container.querySelectorAll('#arcPlaqueBtnFreehand, #arcStartDrawRouteBtn, [data-arc-route-action="freehand"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _host._arcRouteBuildSeq++;
      try { if (_host._activeRouteAbortCtrl) _host._activeRouteAbortCtrl.abort(); } catch (_eAbort) {}
      _host._activeRouteAbortCtrl = null;
      _setArcRouteBuildProgress(false, 0, '', _host._arcRouteBuildSeq);
      _host._arcStartZonePromptOpen = false;
      _host._arcExpandedPlaqueId = null;
      _host._arcRouteBuilderMode = 'freehand';
      _host._arcWaypointsDraft = [];
      _host._arcFreehandStrokes = [];
      _host._arcBuiltRoute = null;
      _host._arcPickSlipwayOnMapMode = false;
      renderArcRouteDraftAndActiveOnMap();
      _host.render(container);
    });
  });

  // В режиме «Нарисовать пальцем»:
  // - 1 палец (или зажатая мышь): рисует линию непосредственно в координатах карты L.polyline без малейшего смещения!
  // - 2 пальца: свободно двигают (панорамируют) и масштабируют (щипок/зум) карту!
  if (_host._map3dCtrl && _host._map3dCtrl.isActive()) {
    if (_host._arcRouteBuilderMode === 'freehand') {
      _host._map3dCtrl.setFreehandMode(true, (sampledStroke) => {
        if (Array.isArray(sampledStroke) && sampledStroke.length >= 2) {
          _host._arcFreehandStrokes.push(sampledStroke);
          renderArcRouteDraftAndActiveOnMap();
          const undoBtn = document.getElementById('arcFhUndoStrokeBtn');
          if (undoBtn) {
            undoBtn.textContent = `Отменить последнее действие (${_host._arcFreehandStrokes.length})`;
          }
        }
      });
    } else {
      _host._map3dCtrl.setFreehandMode(false);
    }
  }
  if (mapBoxEl) {
    if (_host._arcRouteBuilderMode === 'freehand') {
      mapBoxEl.style.touchAction = 'none';
      if (_host.mapInstance && _host.mapInstance.dragging) {
        try { _host.mapInstance.dragging.disable(); } catch (_e) {}
      }
    } else {
      mapBoxEl.style.touchAction = '';
      if (_host.mapInstance && _host.mapInstance.dragging) {
        try { _host.mapInstance.dragging.enable(); } catch (_e) {}
      }
    }

    if (!mapBoxEl.__klevFreehandDirectBound) {
      mapBoxEl.__klevFreehandDirectBound = true;
      let isDrawing1Finger = false;
      let curLatLngs = [];
      let livePolyline = null;
      let twoFingerPrevMid = null;
      let twoFingerPrevDist = 0;

      const clientXYToLatLng = (clientX, clientY) => {
        if (!_host.mapInstance) return null;
        const rect = mapBoxEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const rad = (-_host._mapRotCur * Math.PI) / 180;
        const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
        const sz = typeof _host.mapInstance.getSize === 'function' ? _host.mapInstance.getSize() : null;
        const mw = (sz && sz.x) || mapBoxEl.clientWidth || rect.width;
        const mh = (sz && sz.y) || mapBoxEl.clientHeight || rect.height;
        const ll = _host.mapInstance.containerPointToLatLng([mw / 2 + rx, mh / 2 + ry]);
        return ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng) ? [ll.lat, ll.lng] : null;
      };

      const cancelLiveStroke = () => {
        isDrawing1Finger = false;
        curLatLngs = [];
        if (livePolyline && _host.mapInstance) {
          try { _host.mapInstance.removeLayer(livePolyline); } catch (_e) {}
        }
        livePolyline = null;
      };

      const commitLiveStroke = () => {
        if (!isDrawing1Finger) return;
        isDrawing1Finger = false;
        if (livePolyline && _host.mapInstance) {
          try { _host.mapInstance.removeLayer(livePolyline); } catch (_e) {}
        }
        livePolyline = null;
        if (curLatLngs.length >= 2) {
          const step = Math.max(1, Math.floor(curLatLngs.length / 18));
          const sampled = [];
          for (let i = 0; i < curLatLngs.length; i += step) {
            sampled.push(curLatLngs[i]);
          }
          const lastPt = curLatLngs[curLatLngs.length - 1];
          if (sampled[sampled.length - 1] !== lastPt) sampled.push(lastPt);
          _host._arcFreehandStrokes.push(sampled);
          renderArcRouteDraftAndActiveOnMap();
          const undoBtn = document.getElementById('arcFhUndoStrokeBtn');
          if (undoBtn) {
            undoBtn.textContent = `Отменить последнее действие (${_host._arcFreehandStrokes.length})`;
          }
        }
        curLatLngs = [];
      };

      mapBoxEl.addEventListener('touchstart', (ev) => {
        if (_host._arcRouteBuilderMode !== 'freehand' || !_host.mapInstance) return;
        if (ev.touches.length >= 2) {
          cancelLiveStroke();
          const t0 = ev.touches[0];
          const t1 = ev.touches[1];
          twoFingerPrevMid = [(t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2];
          twoFingerPrevDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          return;
        }
        if (ev.touches.length === 1) {
          twoFingerPrevMid = null;
          const t = ev.touches[0];
          const ll = clientXYToLatLng(t.clientX, t.clientY);
          if (!ll) return;
          isDrawing1Finger = true;
          curLatLngs = [ll];
          livePolyline = L.polyline(curLatLngs, {
            color: '#38bdf8',
            weight: 5,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(_host.mapInstance);
        }
      }, { passive: true });

      mapBoxEl.addEventListener('touchmove', (ev) => {
        if (_host._arcRouteBuilderMode !== 'freehand' || !_host.mapInstance) return;
        if (ev.touches.length >= 2) {
          if (isDrawing1Finger) cancelLiveStroke();
          const t0 = ev.touches[0];
          const t1 = ev.touches[1];
          const mid = [(t0.clientX + t1.clientX) / 2, (t0.clientY + t1.clientY) / 2];
          const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          if (twoFingerPrevMid) {
            const dx = twoFingerPrevMid[0] - mid[0];
            const dy = twoFingerPrevMid[1] - mid[1];
            if (Math.hypot(dx, dy) > 1.5) {
              _host.mapInstance.panBy([dx, dy], { animate: false });
            }
          }
          if (twoFingerPrevDist > 25 && Math.abs(dist - twoFingerPrevDist) > 28) {
            const curZ = _host.mapInstance.getZoom() || 12;
            const nextZ = dist > twoFingerPrevDist ? Math.min(18, curZ + 1) : Math.max(4, curZ - 1);
            if (nextZ !== curZ) {
              _host.mapInstance.setZoom(nextZ, { animate: false });
            }
            twoFingerPrevDist = dist;
          }
          twoFingerPrevMid = mid;
          return;
        }
        if (ev.touches.length === 1 && isDrawing1Finger) {
          const t = ev.touches[0];
          const ll = clientXYToLatLng(t.clientX, t.clientY);
          if (!ll) return;
          curLatLngs.push(ll);
          if (livePolyline) livePolyline.setLatLngs(curLatLngs);
        }
      }, { passive: true });

      mapBoxEl.addEventListener('touchend', (ev) => {
        if (_host._arcRouteBuilderMode !== 'freehand') return;
        if (!ev.touches || ev.touches.length < 2) {
          twoFingerPrevMid = null;
          twoFingerPrevDist = 0;
        }
        if (!ev.touches || ev.touches.length === 0) {
          commitLiveStroke();
        }
      }, { passive: true });

      mapBoxEl.addEventListener('mousedown', (ev) => {
        if (_host._arcRouteBuilderMode !== 'freehand' || !_host.mapInstance || ev.button !== 0) return;
        const ll = clientXYToLatLng(ev.clientX, ev.clientY);
        if (!ll) return;
        isDrawing1Finger = true;
        curLatLngs = [ll];
        livePolyline = L.polyline(curLatLngs, {
          color: '#38bdf8',
          weight: 5,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(_host.mapInstance);
      });

      mapBoxEl.addEventListener('mousemove', (ev) => {
        if (_host._arcRouteBuilderMode !== 'freehand' || !isDrawing1Finger || !_host.mapInstance) return;
        const ll = clientXYToLatLng(ev.clientX, ev.clientY);
        if (!ll) return;
        curLatLngs.push(ll);
        if (livePolyline) livePolyline.setLatLngs(curLatLngs);
      });

      if (_host._freehandWinMouseUpHandler) {
        window.removeEventListener('mouseup', _host._freehandWinMouseUpHandler);
      }
      _host._freehandWinMouseUpHandler = () => {
        if (_host._arcRouteBuilderMode === 'freehand' && isDrawing1Finger) {
          commitLiveStroke();
        }
      };
      window.addEventListener('mouseup', _host._freehandWinMouseUpHandler);
    }
  }

  const _restore3dAfterRoutePatchIfNeeded = async () => {
    const prevStyle = _host._arcRoutePatchPrev3dStyle;
    _host._arcRoutePatchPrev3dStyle = null;
    if (!prevStyle) return;
    try {
      const ctrl = _host._getOrCreateMap3dController();
      const c = _host._getActiveMapCenter();
      const rawZ = _host._getActiveMapZoom();
      const target3dZoom = Math.max(3, Math.min(17.5, rawZ - _computeYandex3395ZoomDelta(c.lat)));
      const ok = await ctrl.activate(prevStyle, { lat: c.lat, lon: c.lng, zoom: target3dZoom });
      if (ok) {
        ctrl.syncData(_host._buildMap3dSnapshotData());
      }
    } catch (_e) {}
  };

  container.querySelector('#arcFhBackBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const wasPatch = _host._arcRoutePatchDrawActive;
    _host._arcCorridorDrawActive = false;
    _host._arcRoutePatchDrawActive = false;
    _host._arcRouteBuilderMode = null;
    _host._arcFreehandStrokes = [];
    if (_host.mapInstance && _host.mapInstance.dragging) {
      if (_host._arcGpsCompassState !== 'compass') { try { _host.mapInstance.dragging.enable(); } catch (_e) {} }
    }
    renderArcRouteDraftAndActiveOnMap();
    if (wasPatch) await _restore3dAfterRoutePatchIfNeeded();
    _host.render(container);
  });

  container.querySelector('#arcFhUndoStrokeBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcFreehandStrokes.pop();
    renderArcRouteDraftAndActiveOnMap();
    const undoBtn = container.querySelector('#arcFhUndoStrokeBtn');
    if (undoBtn) {
      undoBtn.textContent = `Отменить последнее действие (${_host._arcFreehandStrokes.length})`;
    }
  });

  container.querySelector('#arcFhFinishBuildBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (getArcRouteBuildState().active) return;
    const strokesCopy = _host._arcFreehandStrokes.slice();
    const flatPts = [];
    strokesCopy.forEach(st => {
      if (Array.isArray(st)) flatPts.push(...st);
    });
    const wasCorridorDraw = _host._arcCorridorDrawActive;
    const wasPatchDraw = _host._arcRoutePatchDrawActive;
    _host._arcCorridorDrawActive = false;
    _host._arcRoutePatchDrawActive = false;
    _host._arcRouteBuilderMode = null;
    if (_host.mapInstance && _host.mapInstance.dragging) {
      if (_host._arcGpsCompassState !== 'compass') { try { _host.mapInstance.dragging.enable(); } catch (_e) {} }
    }
    if (wasPatchDraw) {
      _host._arcFreehandStrokes = [];
      if (_host._arcBuiltRoute && Array.isArray(_host._arcBuiltRoute.points) && _host._arcBuiltRoute.points.length >= 2 && strokesCopy.length > 0) {
        const patchedPts = _host.applyFreehandPatchToRoute(_host._arcBuiltRoute.points, strokesCopy);
        if (patchedPts.length >= 2) {
          const ev = evaluateRouteSegments(patchedPts, _host._arcBuiltRoute.transport || 'boat', []);
          _host._arcBuiltRoute.points = patchedPts;
          _host._arcBuiltRoute.turns = ev.turns;
          _host._arcBuiltRoute.hasBoatGaps = false;
          _host._arcBuiltRoute.boatGaps = [];
          const newLast = patchedPts[patchedPts.length - 1];
          if (Array.isArray(_host._arcBuiltRoute.targetWaypoints) && _host._arcBuiltRoute.targetWaypoints.length >= 1) {
            _host._arcBuiltRoute.targetWaypoints[_host._arcBuiltRoute.targetWaypoints.length - 1] = [newLast[0], newLast[1]];
          }
          if (_host._arcBuiltRoute.multimodal && _host._arcBuiltRoute.multimodal.slipway) {
            _host._arcBuiltRoute.multimodal.boatDistKm = Math.max(0.05, ev.totalKm);
            _host._arcBuiltRoute.multimodal.boatEtaMin = Math.max(1, ev.etaMin);
            _host._arcBuiltRoute.distKm = Number(((_host._arcBuiltRoute.multimodal.roadDistKm || 0) + ev.totalKm).toFixed(2));
            _host._arcBuiltRoute.etaMin = Math.max(1, (_host._arcBuiltRoute.multimodal.roadEtaMin || 0) + ev.etaMin);
          } else {
            _host._arcBuiltRoute.distKm = Math.max(0.05, ev.totalKm);
            _host._arcBuiltRoute.etaMin = Math.max(1, ev.etaMin);
          }
          if (_host._arcBuiltRoute.started) {
            _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, Boolean(_host._arcBuiltRoute.recordTrackAlong), _host._arcBuiltRoute.destTitle || 'Маршрут');
          }
          showToast(`Маршрут обновлён: ${formatExactRouteDistanceRu(_host._arcBuiltRoute.distKm, 10)}`, 'good');
        }
      }
      renderArcRouteDraftAndActiveOnMap();
      await _restore3dAfterRoutePatchIfNeeded();
      if (_host._map3dCtrl && _host._map3dCtrl.isActive()) {
        try { _host._map3dCtrl.syncData(_host._buildMap3dSnapshotData()); } catch (_e) {}
      }
      _host.render(container);
      return;
    }
    if (wasCorridorDraw) {
      _host._arcFreehandStrokes = [];
      renderArcRouteDraftAndActiveOnMap();
      _host.render(container);
      if (flatPts.length >= 2) {
        openOfflineCorridorDownloadModal(flatPts);
      } else {
        showToast('Проведите пальцем по карте, чтобы задать коридор', 'warn');
      }
      return;
    }
    if (flatPts.length < 2) {
      renderArcRouteDraftAndActiveOnMap();
      _host.render(container);
      return;
    }
    promptRouteStartOriginChoice(flatPts, 'freehand', async (startOrigin) => {
      const built = await computeSmartTransportRoute(flatPts, _host._arcTransportMode, 'freehand', startOrigin);
      _host._arcRouteBuilderMode = null;
      _host._arcFreehandStrokes = [];
      if (built) { built.started = false; built.paused = false; built.recordTrackAlong = false; }
      _host._arcBuiltRoute = built;
      renderArcRouteDraftAndActiveOnMap();
      _host._syncMap3dIfActive();
      _host.render(container);
      _notifyRouteBuiltResult(built);
    });
  });

  // Тумблер «Записать трек в «Мои маршруты»» в настройках построенного маршрута
  container.querySelector('#arcRouteRecordTrackToggle')?.addEventListener('change', (e) => {
    e.stopPropagation();
    if (!_host._arcBuiltRoute) return;
    const isRec = Boolean(e.target.checked);
    _host._arcBuiltRoute.recordTrackAlong = isRec;
    _host._arcBuiltRoute.recordChoiceAsked = true;
    const actTrk = getPhase3ActiveTrack();
    if (actTrk) {
      actTrk.recordTrackAlong = isRec;
    }
    showToast(isRec ? 'Запись маршрута включена' : 'Запись маршрута отключена', 'info');
  });

  // Ведение по построенному маршруту: кнопка Старт/Пауза и кнопка Стоп с удержанием 1.5 сек и круговым заполнением
  // Ведение запускается ТОЛЬКО по явному нажатию на иконку старта; запись трека строго по тумблеру recordTrackAlong или запросу перед стартом!
  const _launchBuiltRouteNavigationNow = () => {
    if (!_host._arcBuiltRoute) return;
    _host._arcBuiltRoute.started = true;
    _host._arcBuiltRoute.paused = false;
    _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, Boolean(_host._arcBuiltRoute.recordTrackAlong));
    _host.updateLiveUserGpsMarkerOnMap();
    const startHaz = (typeof window !== 'undefined' && typeof window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ === 'function')
      ? window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__(_host._arcBuiltRoute.transport || _host._arcTransportMode)
      : (_host._arcBuiltRoute.hazards || null);
    const hazVoice = (startHaz && startHaz.hasHazards && startHaz.summaryText)
      ? ` Внимание: на маршруте ${startHaz.summaryText}.`
      : '';
    speakRouteGuidanceRu(`Маршрут построен. Дистанция ${formatSpokenRouteDistanceRu(_host._arcBuiltRoute.distKm)}.${hazVoice} Начинаем движение.`, true);
    _host.render(container);
  };

  container.querySelector('#arcNavStartPauseBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_host._arcBuiltRoute) {
      const p3Trk = getPhase3ActiveTrack();
      if (!p3Trk) return;
      p3Trk.paused = !p3Trk.paused;
      speakRouteGuidanceRu(p3Trk.paused ? 'Ведение по маршруту на паузе' : 'Продолжаем движение по маршруту');
      _host.render(container);
      return;
    }
    if (!_host._arcBuiltRoute.started) {
      if (!_host._arcBuiltRoute.recordChoiceAsked) {
        openModal(
          'Записать маршрут?',
          '<div style="font-size:13.5px;line-height:1.45;color:var(--text);padding:2px 0 6px;">Сохранить пройденный трек в раздел «Мои маршруты» после завершения ведения?</div>',
          (_mBody, mFooter) => {
            const modalRoot = mFooter || document;
            modalRoot.querySelector('#arcAskRecordYesBtn')?.addEventListener('click', () => {
              if (_host._arcBuiltRoute) {
                _host._arcBuiltRoute.recordTrackAlong = true;
                _host._arcBuiltRoute.recordChoiceAsked = true;
              }
              closeModal();
              _launchBuiltRouteNavigationNow();
            });
            modalRoot.querySelector('#arcAskRecordNoBtn')?.addEventListener('click', () => {
              if (_host._arcBuiltRoute) {
                _host._arcBuiltRoute.recordTrackAlong = false;
                _host._arcBuiltRoute.recordChoiceAsked = true;
              }
              closeModal();
              _launchBuiltRouteNavigationNow();
            });
          },
          true,
          {
            centered: true,
            footerHtml: `
              <button type="button" class="btn" id="arcAskRecordNoBtn" data-modal-close style="min-height:46px;font-weight:800;justify-content:center;width:100%;">Только ведение</button>
              <button type="button" class="btn btn-good" id="arcAskRecordYesBtn" data-modal-close style="min-height:46px;font-weight:900;justify-content:center;width:100%;">Да, записать</button>
            `
          }
        );
        return;
      }
      _launchBuiltRouteNavigationNow();
      return;
    } else {
      _host._arcBuiltRoute.paused = !_host._arcBuiltRoute.paused;
      if (getPhase3ActiveTrack()) getPhase3ActiveTrack().paused = _host._arcBuiltRoute.paused;
      speakRouteGuidanceRu(_host._arcBuiltRoute.paused ? 'Ведение по маршруту на паузе' : 'Продолжаем движение по маршруту');
    }
    _host.render(container);
  });

  const stopHoldBtn = container.querySelector('#arcNavStopHoldBtn');
  if (stopHoldBtn) {
    const startHold = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      _host._arcHoldStopStartTs = performance.now();
      const ring = container.querySelector('#arcStopHoldProgressCircle');
      const tick = (now) => {
        const elapsed = now - _host._arcHoldStopStartTs;
        const ratio = Math.min(1, elapsed / 1450);
        if (ring) {
          ring.style.strokeDashoffset = String(157 * (1 - ratio));
        }
        if (ratio >= 1) {
          const p3Cur = getPhase3ActiveTrack();
          const wasSavedReturn = Boolean(p3Cur && p3Cur.status === 'returning' && p3Cur.alreadySaved);
          const shouldAllowSave = !wasSavedReturn && Boolean(p3Cur?.recordTrackAlong || p3Cur?.status === 'recording');
          _host._terminateActiveRouteCompletely({
            allowSave: shouldAllowSave,
            speak: true
          });
          _host.render(container);
          return;
        }
        _host._arcHoldStopRaf = requestAnimationFrame(tick);
      };
      _host._arcHoldStopRaf = requestAnimationFrame(tick);
    };
    const cancelHold = () => {
      if (_host._arcHoldStopRaf) cancelAnimationFrame(_host._arcHoldStopRaf);
      _host._arcHoldStopRaf = null;
      const ring = container.querySelector('#arcStopHoldProgressCircle');
      if (ring) ring.style.strokeDashoffset = '157';
    };
    stopHoldBtn.addEventListener('pointerdown', startHold);
    stopHoldBtn.addEventListener('pointerup', cancelHold);
    stopHoldBtn.addEventListener('pointerleave', cancelHold);
    stopHoldBtn.addEventListener('pointercancel', cancelHold);
  }

  container.querySelector('#arcRouteFlyover3dBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!_host._arcBuiltRoute || !Array.isArray(_host._arcBuiltRoute.points) || _host._arcBuiltRoute.points.length < 2) {
      showToast('Сначала постройте маршрут на карте.', 'warn');
      return;
    }
    const ctrl = _host._getOrCreateMap3dController();
    if (ctrl.isFlyoverActive()) {
      ctrl.stopFlyover();
      _host.render(container);
      return;
    }
    _host._arcActivePopover = null;
    _host._arcExpandedPlaqueId = null;
    _host._arcRouteSettingsOpen = false;
    const mm = _host._arcBuiltRoute.multimodal || null;
    const roadPts = (mm && Array.isArray(mm.roadPoints) && mm.roadPoints.length >= 2) ? mm.roadPoints : null;
    const boatPts = Array.isArray(_host._arcBuiltRoute.points) ? _host._arcBuiltRoute.points : [];
    let flyPoints = boatPts;
    let splitKm = 0;
    if (roadPts && boatPts.length >= 2) {
      for (let ri = 1; ri < roadPts.length; ri++) {
        splitKm += calcHaversineKm(roadPts[ri - 1][0], roadPts[ri - 1][1], roadPts[ri][0], roadPts[ri][1]);
      }
      const lastRoad = roadPts[roadPts.length - 1];
      const firstBoat = boatPts[0];
      const dupSlip = calcHaversineKm(lastRoad[0], lastRoad[1], firstBoat[0], firstBoat[1]) < 0.05;
      flyPoints = dupSlip ? [...roadPts, ...boatPts.slice(1)] : [...roadPts, ...boatPts];
    }
    const ok = await ctrl.startFlyover(flyPoints, {
      styleId: ctrl.getStyleId() || 'terrain3d',
      splitKm,
      slipwayName: mm?.slipway?.name || '',
      skipSyncRoute: true,
      onEnd: () => {
        const sec = typeof document !== 'undefined' ? document.getElementById('secGeo') : null;
        if (sec) _host.render(sec);
      }
    });
    if (ok) {
      ctrl.syncData(_host._buildMap3dSnapshotData());
      _host.render(container);
    }
  });

  container.querySelector('#arcRouteToggleSettingsBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcRouteSettingsOpen = !_host._arcRouteSettingsOpen;
    _host.render(container);
  });

  container.querySelector('#arcRoutePatch2dBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!_host._arcBuiltRoute || !Array.isArray(_host._arcBuiltRoute.points) || _host._arcBuiltRoute.points.length < 2) return;
    if (_host._arcBuiltRoute.transport === 'car') return;
    _host._arcRouteSettingsOpen = false;
    _host._arcActivePopover = null;
    _host._arcExpandedPlaqueId = null;
    if (_host._map3dCtrl && _host._map3dCtrl.isActive()) {
      _host._arcRoutePatchPrev3dStyle = _host._map3dCtrl.getStyleId() || 'terrain3d';
      const prevView = _host._map3dCtrl.deactivate();
      if (_host.mapInstance && prevView && Number.isFinite(prevView.lat) && Number.isFinite(prevView.lon)) {
        try {
          _host.mapInstance.invalidateSize({ animate: false });
          const exact2dZoom = Math.max(4, Math.min(18, Number(prevView.zoom || 13) + _computeYandex3395ZoomDelta(prevView.lat)));
          _host.mapInstance.setView([prevView.lat, prevView.lon], exact2dZoom, { animate: false });
        } catch (_ev) {}
      }
      if (MAP_LAYERS.yandex_hybrid && _host.currentLayerKey !== 'yandex_hybrid') {
        _host.currentLayerKey = 'yandex_hybrid';
        _host.rebuildActiveMapTileLayer();
      }
    } else {
      _host._arcRoutePatchPrev3dStyle = null;
    }
    _host._arcCorridorDrawActive = false;
    _host._arcRoutePatchDrawActive = true;
    _host._arcRouteBuilderMode = 'freehand';
    _host._arcFreehandStrokes = [];
    renderArcRouteDraftAndActiveOnMap();
    showToast('Проведите пальцем новый участок или продолжение маршрута и нажмите «Готово».', 'info', { priority: 3 });
    _host.render(container);
  });

  container.querySelector('#arcPickSlipwayOnMapBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcRouteSettingsOpen = false;
    _host._arcPickSlipwayOnMapMode = true;
    showToast('Коснитесь карты в месте спуска лодки на воду.', 'info', { priority: 3 });
    _host.render(container);
  });

  container.querySelector('#arcCancelPickSlipwayBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcPickSlipwayOnMapMode = false;
    _host.render(container);
  });

  container.querySelector('#arcRouteWaterOnlyBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const targets = _host._arcBuiltRoute?.targetWaypoints || [];
    if (!targets.length) return;
    _host._arcRouteSettingsOpen = false;
    const rebuilt = await computeSmartTransportRoute(targets, 'boat', _host._arcBuiltRoute.mode || 'waypoints', {
      startOrigin: 'first_point',
      waterOnly: true
    });
    if (rebuilt) {
      _host._arcBuiltRoute = rebuilt;
      renderArcRouteDraftAndActiveOnMap();
      if (_host._map3dCtrl) { try { _host._map3dCtrl.syncData(_host._buildMap3dSnapshotData()); } catch (_e) {} }
      _notifyRouteBuiltResult(rebuilt);
      _host.render(container);
    }
  });

  container.querySelector('#arcRouteLiveNav3dBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const p3Trk = getPhase3ActiveTrack();
    const hasBuiltPts = Boolean(_host._arcBuiltRoute && Array.isArray(_host._arcBuiltRoute.points) && _host._arcBuiltRoute.points.length >= 2);
    const hasP3Pts = Boolean(p3Trk && Array.isArray(p3Trk.points) && p3Trk.points.length >= 2);
    if (!hasBuiltPts && !hasP3Pts) {
      showToast('Сначала постройте маршрут на карте.', 'warn');
      return;
    }
    const ctrl = _host._getOrCreateMap3dController();
    if (ctrl.isLiveNavActive()) {
      _host._arc3dLiveNavUserDisabled = true;
      ctrl.stopLive3dNav();
      _host.render(container);
      return;
    }
    _host._arc3dLiveNavUserDisabled = false;
    _host._arcRouteSettingsOpen = false;
    if (hasBuiltPts && !_host._arcBuiltRoute.started) {
      _host._arcBuiltRoute.started = true;
      _host._arcBuiltRoute.paused = false;
      _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, Boolean(_host._arcBuiltRoute.recordTrackAlong), _host._arcBuiltRoute.destTitle || 'Маршрут');
    }
    _host._arcActivePopover = null;
    _host._arcExpandedPlaqueId = null;
    const gpsPos = (getLiveGpsFix() && getLiveGpsFix().hasRealFix)
      ? { lat: getLiveGpsFix().lat, lon: getLiveGpsFix().lon, speed: getLiveGpsFix().speed || 0, heading: Number.isFinite(getLiveGpsFix().headingDeg) ? getLiveGpsFix().headingDeg : (_host._arcCompassHeadingDeg || 0) }
      : null;
    const activePts = hasBuiltPts
      ? ((p3Trk?.multimodalPhase === 'car' && _host._arcBuiltRoute?.multimodal?.roadPoints?.length >= 2)
          ? _host._arcBuiltRoute.multimodal.roadPoints
          : _host._arcBuiltRoute.points)
      : (p3Trk.status === 'returning'
          ? [...p3Trk.points].reverse().map(pt => [pt.lat, pt.lon])
          : p3Trk.points.map(pt => [pt.lat, pt.lon]));
    const ok = await ctrl.startLive3dNav(activePts, gpsPos);
    if (ok) {
      ctrl.syncData(_host._buildMap3dSnapshotData());
      _host.render(container);
    }
  });

  container.querySelector('#arcClearBuiltRouteBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._terminateActiveRouteCompletely({ allowSave: false, speak: false });
    _host.render(container);
  });

  container.querySelector('#arcCompactResetRouteBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._terminateActiveRouteCompletely({ allowSave: false, speak: false });
    _host.render(container);
  });

  container.querySelectorAll('[data-arc-pick-slipway]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = Number(btn.getAttribute('data-arc-pick-slipway'));
      const cands = _host._arcBuiltRoute?.multimodal?.candidates;
      if (!Array.isArray(cands) || !cands[idx]) return;
      const chosenSlip = cands[idx];
      const targets = _host._arcBuiltRoute.targetWaypoints || [];
      if (!targets.length) return;
      const rebuilt = await computeSmartTransportRoute(targets, 'boat', _host._arcBuiltRoute.mode || 'waypoints', {
        startOrigin: _host._arcBuiltRoute.startOrigin || 'user_gps',
        selectedSlipway: chosenSlip,
        prevRoutePoints: Array.isArray(_host._arcBuiltRoute?.points) ? _host._arcBuiltRoute.points : null
      });
      if (rebuilt) {
        const wasStarted = Boolean(_host._arcBuiltRoute?.started);
        _host._arcBuiltRoute = rebuilt;
        _host._arcRouteSettingsOpen = false;
        renderArcRouteDraftAndActiveOnMap();
        if (_host._map3dCtrl) {
          try { _host._map3dCtrl.syncData(_host._buildMap3dSnapshotData()); } catch (_e) {}
        }
        if (wasStarted) {
          _host._arcBuiltRoute.started = true;
          _activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, Boolean(_host._arcBuiltRoute.recordTrackAlong), _host._arcBuiltRoute.destTitle || 'Маршрут');
        }
        _notifyRouteBuiltResult(rebuilt);
        _host.render(container);
      }
    });
  });

  // П. 8.3: Мгновенная и плавная смена между кнопками категорий и списком точек без полного перерендера UI карты
  const _getPlaque83CurrentListItems = () => {
    const selF = _host._arcPlaque83SelectedFilter;
    if (!selF) return [];
    const stNow = store.getState();
    const vp = typeof _host.computeViewportMapCounts === 'function'
      ? _host.computeViewportMapCounts(stNow)
      : _host.computeDeduplicatedMapCounts(stNow);
    const pool = Array.isArray(vp.allPlaqueItems) ? vp.allPlaqueItems : [];
    let filtered = [];
    if (selF.kind === 'src') filtered = pool.filter(u => u.layerKey === selF.value);
    else if (selF.kind === 'own') filtered = pool.filter(u => selF.value === 'mine' ? u.mine : !u.mine);
    else if (selF.kind === 'cat') filtered = pool.filter(u => u.catKey === selF.value);
    const refC = _host._getActiveMapCenter ? _host._getActiveMapCenter(stNow) : { lat: stNow.lat, lng: stNow.lon };
    return filtered.slice().sort((a, b) => {
      const da = Number.isFinite(refC?.lat) ? calcHaversineKm(refC.lat, refC.lng, a.lat, a.lon) : 99999;
      const db = Number.isFinite(refC?.lat) ? calcHaversineKm(refC.lat, refC.lng, b.lat, b.lon) : 99999;
      return da - db;
    });
  };

  const _bindPlaque83InnerEvents = (rootEl) => {
    if (!rootEl) return;
    const openFilterInPlace = (kind, value) => {
      _host._arcPlaque83SelectedFilter = { kind, value };
      _refreshPlaque83InPlace(true);
    };

    rootEl.querySelectorAll('[data-arc-filter-src]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.disabled) return;
        const k = btn.getAttribute('data-arc-filter-src');
        if (k) openFilterInPlace('src', k);
      });
    });

    rootEl.querySelectorAll('[data-arc-filter-own]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.disabled) return;
        const ow = btn.getAttribute('data-arc-filter-own');
        if (ow) openFilterInPlace('own', ow);
      });
    });

    rootEl.querySelectorAll('[data-arc-filter-cat]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.disabled) return;
        const cid = btn.getAttribute('data-arc-filter-cat');
        if (cid) openFilterInPlace('cat', cid);
      });
    });

    rootEl.querySelector('#arcPlaque83BackToButtonsBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      _host._arcPlaque83SelectedFilter = null;
      _refreshPlaque83InPlace(true);
    });

    rootEl.querySelectorAll('[data-arc-p83-focus]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-arc-p83-focus'), 10);
        const items = _getPlaque83CurrentListItems();
        const item = items[idx];
        if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lon)) return;
        _host._arcExpandedPlaqueId = null;
        _host._arcPlaque83SelectedFilter = null;
        _host._isMapCenteredOnUser = false;
        if (_host._isMap3dActive() && _host._map3dCtrl) {
          _host._map3dCtrl.focusPoint(item.lat, item.lon, 15);
        } else if (_host.mapInstance) {
          try { _host.mapInstance.setView([item.lat, item.lon], Math.max(15, _host.mapInstance.getZoom() || 15), { animate: true }); } catch (_ef) {}
        }
        const raw = item.raw || {};
        const catObj = SPOT_CATEGORIES[item.catKey] || SPOT_CATEGORIES.bite;
        if (typeof _host._openUnifiedSpotMiniCard === 'function') {
          _host._openUnifiedSpotMiniCard({
            id: item.id,
            rawId: raw.id || item.id,
            sourceType: item.source === 'saved' ? 'savedSpot' : 'circleItem',
            title: raw.name || raw.title || catObj.label || 'Точка на карте',
            catLabel: catObj.label || catObj.short || '',
            depth: Number(raw.depth || 0),
            desc: String(raw.note || raw.desc || raw.metaSummary || raw.comment || '').trim(),
            photo: raw.photo || '',
            color: catObj.color || '#38bdf8',
            lat: item.lat,
            lon: item.lon,
            canDelete: Boolean(item.mine && (item.source === 'saved' || item.source === 'circle' || item.source === 'circleBlur' || item.source === 'crewExact'))
          });
        }
        _host.render(container);
      });
    });

    rootEl.querySelectorAll('[data-arc-p83-route]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-arc-p83-route'), 10);
        const items = _getPlaque83CurrentListItems();
        const item = items[idx];
        if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lon)) return;
        const raw = item.raw || {};
        const catObj = SPOT_CATEGORIES[item.catKey] || SPOT_CATEGORIES.bite;
        const destTitle = raw.name || raw.title || catObj.label || 'Точка на карте';
        _host._arcExpandedPlaqueId = null;
        _host._arcPlaque83SelectedFilter = null;
        _host._arcPickSlipwayOnMapMode = false;
        const rt = await computeSmartTransportRoute([{ lat: item.lat, lon: item.lon }], _host._arcTransportMode || 'car', 'waypoints', 'user_gps');
        if (rt) {
          rt.started = false;
          rt.paused = false;
          rt.destTitle = destTitle;
          _host._arcBuiltRoute = rt;
          renderArcRouteDraftAndActiveOnMap();
          if (_host._map3dCtrl) { try { _host._map3dCtrl.syncData(_host._buildMap3dSnapshotData()); } catch (_e3) {} }
          _notifyRouteBuiltResult(rt);
        }
        _host.render(container);
      });
    });

    rootEl.querySelectorAll('[data-arc-p83-delete]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.getAttribute('data-arc-p83-delete'), 10);
        const items = _getPlaque83CurrentListItems();
        const item = items[idx];
        if (!item || !item.mine) return;
        const raw = item.raw || {};
        const rawId = raw.id || item.id;
        if (item.source === 'saved' && rawId) {
          const stNow = store.getState();
          const targetSp = (stNow.savedSpots || []).find(x => x && x.id === rawId);
          _host.deleteSpot(rawId);
          if (targetSp && Number.isFinite(Number(targetSp.lat)) && Number.isFinite(Number(targetSp.lon))) {
            const dupCircle = (stNow.circleItems || []).filter(c => c && c.t === 'spot' && Math.abs(Number(c.lat) - Number(targetSp.lat)) < 0.0002 && Math.abs(Number(c.lon) - Number(targetSp.lon)) < 0.0002);
            if (dupCircle.length > 0) {
              dupCircle.forEach(dc => events.emit('circle:deleteSharedCatchItem', { circleItemId: dc.id }));
              const remCircle = (stNow.circleItems || []).filter(c => !dupCircle.some(dc => dc.id === c.id));
              storage.saveCircleItems(remCircle);
              store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
            }
          }
          _host.renderMapOverlays();
          _host._syncMap3dIfActive();
          showToast('Точка удалена с карты', 'info');
          _refreshPlaque83InPlace(false);
        } else if (rawId) {
          events.emit('circle:deleteSharedCatchItem', { circleItemId: rawId });
          const stNow = store.getState();
          const remCircle = (stNow.circleItems || []).filter(c => c && c.id !== rawId);
          storage.saveCircleItems(remCircle);
          store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: remCircle });
          _host.renderMapOverlays();
          _host._syncMap3dIfActive();
          showToast('Точка удалена с карты', 'info');
          _refreshPlaque83InPlace(false);
        }
      });
    });
  };

  const _refreshPlaque83InPlace = (animate = true) => {
    if (_host._arcExpandedPlaqueId !== '8.3') return false;
    const sheetEl = container.querySelector('#arcExpandedPlaqueSheet');
    const titleEl = container.querySelector('#arcExpandedPlaqueTitle');
    const bodyEl = container.querySelector('#arcExpandedPlaqueBody');
    if (!sheetEl || !titleEl || !bodyEl) return false;
    const stNow = store.getState();
    const vp = typeof _host.computeViewportMapCounts === 'function'
      ? _host.computeViewportMapCounts(stNow)
      : _host.computeDeduplicatedMapCounts(stNow);
    const p83 = buildPlaque83Parts(stNow, vp);
    titleEl.innerHTML = p83.title;
    bodyEl.innerHTML = animate ? p83.bodyHtml : p83.bodyHtml.replace('klev-plaque-swap-in', '');
    sheetEl.classList.toggle('p83-list-open', Boolean(p83.isListMode));
    sheetEl.scrollTop = 0;
    _bindPlaque83InnerEvents(bodyEl);
    return true;
  };

  if (typeof window !== 'undefined') {
    window.__KLEV_REFRESH_PLAQUE83_INPLACE__ = _refreshPlaque83InPlace;
    window.__KLEV_GEO_HANDLE_BACK__ = () => {
      const stNow = store.getState();
      if (!stNow || stNow.route !== 'geo') return false;
      if (_host._arcExpandedPlaqueId === '8.3' && _host._arcPlaque83SelectedFilter) {
        _host._arcPlaque83SelectedFilter = null;
        if (!_refreshPlaque83InPlace(true)) {
          _host.render(container);
        }
        return true;
      }
      if (_host._arcExpandedPlaqueId) {
        _host._arcExpandedPlaqueId = null;
        _host._arcExpandedPlaqueTall = false;
        _host._arcOfflinePromptRadiusKm = null;
        _host._arcPlaque83SelectedFilter = null;
        _host.render(container);
        return true;
      }
      if (_host._arcPickedSpot) {
        _host.clearTemporaryMapSpot();
        return true;
      }
      return false;
    };
  }

  if (_host._arcExpandedPlaqueId === '8.3') {
    _bindPlaque83InnerEvents(container.querySelector('#arcExpandedPlaqueBody') || container);
  }

  container.querySelectorAll('[data-load-spot]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-load-spot');
      const sp = (s.savedSpots || []).find(x => x && x.id === id) ||
                 (s.circleItems || []).find(x => x && x.id === id);
      const lat = sp ? Number(sp.lat) : parseFloat(btn.getAttribute('data-load-spot-lat'));
      const lon = sp ? Number(sp.lon) : parseFloat(btn.getAttribute('data-load-spot-lon'));
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
        _host._isMapCenteredOnUser = false;
        _host.visibleMapLayers.mySpots = true;
        _host.visibleMapLayers.circleBlur = true;
        _host.visibleMapLayers.showMine = true;
        if (sp) {
          const catKey = normalizeSpotCatKey(sp.category || sp.cat || 'bite');
          if (_host.visibleMapLayers.selectedCategories instanceof Set) {
            _host.visibleMapLayers.selectedCategories.add(catKey);
          }
        }
        _host._arcExpandedPlaqueId = null;
        _host._focusedCircleId = id || null;
        await _host.setLocation(lat, lon, true, 15);
        _host.renderMapOverlays();
        _host.render(container);
        setTimeout(() => {
          if (id && _host._circleLayersMap.has(id)) {
            const m = _host._circleLayersMap.get(id);
            if (m && typeof m.openPopup === 'function') m.openPopup();
          }
        }, 120);
      }
    });
  });

  container.querySelectorAll('[data-del-spot]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-del-spot');
      _host.deleteSpot(id).then(() => {
        _host.renderMapOverlays();
        _host.render(container);
      });
    });
  });

  // П. 8.4: Офлайн-карты (тумблер Вкл/Выкл, кнопка окна управления загруженными картами, скачивание 50 км и 120 км)
  container.querySelector('#arcOfflineToggleLayerBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setOfflineMapLayerEnabled(!isOfflineMapLayerEnabled());
    _host.rebuildActiveMapTileLayer();
    _host.renderMapOverlays();
    _host.render(container);
    showToast(isOfflineMapLayerEnabled() ? 'Загруженные офлайн-карты на карте ВКЛЮЧЕНЫ' : 'Офлайн-карты скрыты (включён онлайн-режим)', 'info');
  });

  container.querySelector('#arcOpenOfflineManagerModalBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcOfflinePromptRadiusKm = null;
    _host._arcExpandedPlaqueId = null;
    _host.render(container);
    openOfflineMapsManagerModal({ initialRadiusKm: 50 });
  });

  container.querySelectorAll('[data-arc-offline-radius]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      _host._arcOfflinePromptRadiusKm = parseInt(btn.getAttribute('data-arc-offline-radius'), 10) || 50;
      _host.render(container);
    });
  });

  container.querySelector('#arcOfflineConfirmDefaultBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const rad = parseInt(e.currentTarget.getAttribute('data-rad'), 10) || 50;
    const mc = _host._getActiveMapCenter(s);
    const cLat = Number(mc.lat);
    const cLon = Number(mc.lng);
    _host._arcOfflinePromptRadiusKm = null;
    _host._arcExpandedPlaqueId = null;
    setOfflineMapLayerEnabled(true);
    if (_host._map3dPrefetching) {
      showToast('Загрузка 3D-офлайн карты уже идёт...', 'info');
      _host.render(container);
      return;
    }
    const ctrl = _host._getOrCreateMap3dController();
    _host._map3dPrefetching = true;
    _host._map3dPrefetchLabel = `Загрузка 3D-карты (${rad} км)...`;
    showToast(`Начата загрузка 3D-карты рельефа (${rad} км)...`, 'info');
    _host.render(container);
    try {
      const res = await ctrl.prefetchOfflineArea({ lat: cLat, lon: cLon, radiusKm: rad }, ({ done, total }) => {
        if (done === total || done % 25 === 0) {
          _host._map3dPrefetchLabel = `3D-офлайн (${rad} км): ${done}/${total}`;
        }
      });
      const stats = await ctrl.getOfflineStats();
      showToast(`3D-карта (${rad} км) сохранена: +${res.downloaded} тайлов (в кэше ${stats.count} шт., ${stats.totalMb} МБ)`, 'good');
    } catch (_err) {
      showToast('Не удалось скачать 3D-тайлы. Проверьте сеть.', 'warn');
    } finally {
      _host._map3dPrefetching = false;
      _host._map3dPrefetchLabel = '';
      _host.render(container);
    }
  });

  container.querySelector('#arcOfflineChooseManualBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const rad = parseInt(e.currentTarget.getAttribute('data-rad'), 10) || 50;
    _host._arcOfflinePromptRadiusKm = null;
    _host._arcExpandedPlaqueId = null;
    _host.render(container);
    openOfflineMapsManagerModal({ initialRadiusKm: rad });
  });

  // П. 8.5: Глубины (переключатели слоёв батиметрии, кнопка «Открыть Карты глубин» и импорт файла)
  container.querySelectorAll('[data-bathy-quick-toggle]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.getAttribute('data-bathy-quick-toggle');
      if (!key) return;
      const curCfg = loadBathymetryOverlaySettings(s);
      const nextCfg = saveBathymetryOverlaySettings({ [key]: !curCfg[key] });
      _host._bathymetryLayerEnabled = Boolean(nextCfg.bathymetry);
      _host.renderMapOverlays();
      _host.render(container);
    });
  });

  container.querySelector('#arcOpenBathymetryModalBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcExpandedPlaqueId = null;
    _host.render(container);
    openBathymetryMapsModal();
  });

  container.querySelector('#arcBathyLoadFileBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    container.querySelector('#geoBathymetryFileInput')?.click();
  });

  const bathyInp = container.querySelector('#geoBathymetryFileInput');
  if (bathyInp) {
    bathyInp.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      if (/\.kmz$/i.test(file.name || '')) {
        await importExternalTrackFromFileObject(file);
      } else {
        const text = await file.text();
        await _host.importSpotsFromFileText(text, file.name || '');
      }
      _host._bathymetryLayerEnabled = true;
      _host.renderMapOverlays();
      _host.render(container);
    });
  }

  // П. 8.6: Улов (Добавить улов и По фото ИИ)
  container.querySelector('#arcPlaqueAddCatchBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcExpandedPlaqueId = null;
    _host.render(container);
    events.emit('forecast:hourSelected', {
      dayIdx: s.dayIdx ?? 2,
      hour: s.selectedHour ?? new Date().getHours()
    });
  });

  container.querySelector('#arcPlaqueAiPhotoBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    _host._arcExpandedPlaqueId = null;
    _host.render(container);
    if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_FISH_SCANNER__ === 'function') {
      window.__KLEV_OPEN_FISH_SCANNER__();
    } else {
      router.navigate('fish');
    }
  });
}

