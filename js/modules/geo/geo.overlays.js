import { safeModuleRun } from '../../core/events.js?v=2.9.2-r272';
import { SPOT_CATEGORIES } from '../../core/config.js?v=2.9.2-r272';
import { store } from '../../core/store.js?v=2.9.2-r272';
import { canUserAccessCrewItem, isCircleItemMine, isCircleItemHidden } from '../circle/circle.module.js?v=2.9.2-r272';

export const USER_BATHY_POINTS_STORAGE_KEY = 'klev_user_bathymetry_points_v1';
export const BATHY_OVERLAY_SETTINGS_KEY = 'klev_bathy_overlay_settings_v1';
export const BATHY_OFFLINE_CACHE_KEY = 'klev_bathy_offline_matrix_cache_v1';

function _escHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function loadUserBathymetryPoints() {
  return safeModuleRun('geo:overlays:loadBathyPts', () => {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(USER_BATHY_POINTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(pt => pt && Number.isFinite(Number(pt.lat)) && Number.isFinite(Number(pt.lon)) && Number.isFinite(Number(pt.depth)));
  }, []);
}

export function saveUserBathymetryPoints(points) {
  return safeModuleRun('geo:overlays:saveBathyPts', () => {
    const clean = (Array.isArray(points) ? points : [])
      .filter(pt => pt && Number.isFinite(Number(pt.lat)) && Number.isFinite(Number(pt.lon)) && Number.isFinite(Number(pt.depth)))
      .map(pt => ({
        id: String(pt.id || `bathy_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
        lat: Number(Number(pt.lat).toFixed(6)),
        lon: Number(Number(pt.lon).toFixed(6)),
        depth: Number(Math.max(0.1, Math.min(120, Number(pt.depth))).toFixed(1)),
        bottomType: String(pt.bottomType || 'Твёрдое дно / Ракушка').trim(),
        note: String(pt.note || '').trim(),
        waterName: String(pt.waterName || '').trim(),
        createdAt: pt.createdAt || new Date().toISOString()
      }));
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(USER_BATHY_POINTS_STORAGE_KEY, JSON.stringify(clean));
    }
    return clean;
  }, []);
}

export function loadBathymetryOverlaySettings(stateObj = null) {
  return safeModuleRun('geo:overlays:loadBathySettings', () => {
    const defaults = {
      bathymetry: true,
      bathy_dropoffs: true,
      bathy_user_soundings: true
    };
    let saved = {};
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(BATHY_OVERLAY_SETTINGS_KEY);
      if (raw) {
        try { saved = JSON.parse(raw) || {}; } catch (_e) { saved = {}; }
      }
    }
    const s = stateObj || (store && typeof store.getState === 'function' ? store.getState() : null);
    const stOverlays = s?.geo?.overlays || {};
    return {
      bathymetry: typeof saved.bathymetry === 'boolean' ? saved.bathymetry : (typeof stOverlays.bathymetry === 'boolean' ? stOverlays.bathymetry : defaults.bathymetry),
      bathy_dropoffs: typeof saved.bathy_dropoffs === 'boolean' ? saved.bathy_dropoffs : (typeof stOverlays.bathy_dropoffs === 'boolean' ? stOverlays.bathy_dropoffs : defaults.bathy_dropoffs),
      bathy_user_soundings: typeof saved.bathy_user_soundings === 'boolean' ? saved.bathy_user_soundings : (typeof stOverlays.bathy_user_soundings === 'boolean' ? stOverlays.bathy_user_soundings : defaults.bathy_user_soundings)
    };
  }, {
    bathymetry: true,
    bathy_dropoffs: true,
    bathy_user_soundings: true
  });
}

export function saveBathymetryOverlaySettings(nextSettings = {}) {
  return safeModuleRun('geo:overlays:saveBathySettings', () => {
    const cur = loadBathymetryOverlaySettings();
    const merged = {
      bathymetry: typeof nextSettings.bathymetry === 'boolean' ? nextSettings.bathymetry : cur.bathymetry,
      bathy_dropoffs: typeof nextSettings.bathy_dropoffs === 'boolean' ? nextSettings.bathy_dropoffs : cur.bathy_dropoffs,
      bathy_user_soundings: typeof nextSettings.bathy_user_soundings === 'boolean' ? nextSettings.bathy_user_soundings : cur.bathy_user_soundings
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BATHY_OVERLAY_SETTINGS_KEY, JSON.stringify(merged));
    }
    const s = store && typeof store.getState === 'function' ? store.getState() : null;
    if (s) {
      if (!s.geo || typeof s.geo !== 'object') s.geo = {};
      if (!s.geo.overlays || typeof s.geo.overlays !== 'object') s.geo.overlays = {};
      s.geo.overlays.bathymetry = merged.bathymetry;
      s.geo.overlays.bathy_dropoffs = merged.bathy_dropoffs;
      s.geo.overlays.bathy_user_soundings = merged.bathy_user_soundings;
    }
    return merged;
  }, {
    bathymetry: true,
    bathy_dropoffs: true,
    bathy_user_soundings: true
  });
}

export function getDepthZoneColor(depthM) {
  const d = Number(depthM) || 0;
  if (d >= 8.0) return '#1e1b4b';
  if (d >= 4.5) return '#1d4ed8';
  if (d >= 2.0) return '#0284c7';
  return '#38bdf8';
}

export function getDepthZoneLabel(depthM) {
  const d = Number(depthM) || 0;
  if (d >= 8.0) return 'Русловая / зимовальная яма (8.0+ м)';
  if (d >= 4.5) return 'Русловой свал (4.5–8.0 м)';
  if (d >= 2.0) return 'Первая рабочая бровка / стол (2.0–4.5 м)';
  return 'Прибрежная отмель / растительность (0.5–2.0 м)';
}

export function renderBathymetryOverlay(mapInstance, overlayLayerGroup, stateObj = null, options = {}) {
  return safeModuleRun('geo:overlays:renderBathymetryOverlay', () => {
    if (!mapInstance || !overlayLayerGroup || typeof L === 'undefined') return { renderedCount: 0 };
    const s = stateObj || store.getState();
    const cfg = loadBathymetryOverlaySettings(s);
    const mapRotDeg = Number(options.mapRotCur) || 0;
    const userPoints = loadUserBathymetryPoints();
    let renderedCount = 0;

    const hasSpotsPane = Boolean(mapInstance.getPane && mapInstance.getPane('spotsAndSosPane'));
    const hasHexPane = Boolean(mapInstance.getPane && mapInstance.getPane('hexagonsPane'));

    // 1. Отрисовка изобат и контуров глубин (bathymetry)
    if (cfg.bathymetry) {
      userPoints.forEach(pt => {
        const dVal = Number(pt.depth) || 1.5;
        const zoneCol = getDepthZoneColor(dVal);
        const outerRad = Math.max(28, Math.min(190, dVal * 18));
        const isoOuter = L.circle([pt.lat, pt.lon], {
          pane: hasHexPane ? 'hexagonsPane' : 'overlayPane',
          radius: outerRad,
          color: zoneCol === '#1e1b4b' ? '#3b82f6' : zoneCol,
          fillColor: zoneCol,
          fillOpacity: dVal >= 8.0 ? 0.34 : 0.22,
          weight: 1.5,
          dashArray: '4, 4'
        });
        overlayLayerGroup.addLayer(isoOuter);
        if (dVal >= 3.5) {
          const isoInner = L.circle([pt.lat, pt.lon], {
            pane: hasHexPane ? 'hexagonsPane' : 'overlayPane',
            radius: Math.max(14, outerRad * 0.52),
            color: '#38bdf8',
            fillColor: zoneCol,
            fillOpacity: 0.25,
            weight: 1.1
          });
          overlayLayerGroup.addLayer(isoInner);
        }
        renderedCount++;
      });
    }

    // 2. Подсветка русловых бровок и зимовальных ям (bathy_dropoffs)
    if (cfg.bathy_dropoffs) {
      const deepOrDropoffPoints = userPoints.filter(pt => {
        const d = Number(pt.depth) || 0;
        const bType = String(pt.bottomType || '').toLowerCase();
        const nt = String(pt.note || '').toLowerCase();
        return d >= 4.0 || bType.includes('бровка') || bType.includes('коряжник') || nt.includes('бровка') || nt.includes('свал') || nt.includes('яма');
      });

      // Если у пользователя пока нет глубоких точек в этом районе, подсвечиваем расчётную русловую бровку/яму у активной точки водоёма
      const baseLat = Number(s?.lat);
      const baseLon = Number(s?.lon);
      const baseDepth = Number(s?.depth) || 2.5;
      const dropoffTargets = deepOrDropoffPoints.length > 0
        ? deepOrDropoffPoints
        : (Number.isFinite(baseLat) && Number.isFinite(baseLon)
            ? [{
                id: 'calc_dropoff_spot',
                lat: baseLat + 0.0011,
                lon: baseLon + 0.0014,
                depth: Number(Math.max(4.6, baseDepth * 1.65).toFixed(1)),
                bottomType: 'Русловая бровка / Свал',
                note: 'Расчётная зона перепада глубин и стоянки хищника',
                isCalculatedDropoff: true
              }]
            : []);

      dropoffTargets.forEach(pt => {
        const dVal = Number(pt.depth) || 4.5;
        const isDeepHole = dVal >= 8.0;
        const ringColor = isDeepHole ? '#6366f1' : '#0ea5e9';
        const dropRing = L.circle([pt.lat, pt.lon], {
          pane: hasHexPane ? 'hexagonsPane' : 'overlayPane',
          radius: Math.max(45, Math.min(220, dVal * 22)),
          color: ringColor,
          fillColor: isDeepHole ? '#1e1b4b' : '#1d4ed8',
          fillOpacity: 0.24,
          weight: 2.2,
          dashArray: '6, 4'
        });
        dropRing.bindPopup(
          `<div style="font-size:12.5px;line-height:1.45;">` +
          `<b style="color:#38bdf8;">${isDeepHole ? 'Зимовальная / русловая яма' : 'Русловая бровка и свал'}: ${dVal.toFixed(1)} м</b><br>` +
          `<span>Структура дна: <b>${_escHtml(pt.bottomType || 'Русловой свал')}</b></span><br>` +
          (pt.note ? `<span>Заметка: ${_escHtml(pt.note)}</span><br>` : '') +
          `<span style="font-size:11.5px;color:#94a3b8;">Координаты: ${Number(pt.lat).toFixed(5)}°N, ${Number(pt.lon).toFixed(5)}°E</span>` +
          `</div>`
        );
        overlayLayerGroup.addLayer(dropRing);
        renderedCount++;
      });
    }

    // 3. Пользовательские точки промеров и лог эхолота (bathy_user_soundings)
    if (cfg.bathy_user_soundings && userPoints.length > 0) {
      userPoints.forEach(pt => {
        const dVal = Number(pt.depth) || 1.0;
        const dLabel = `${dVal.toFixed(1)}м`;
        const bgCol = getDepthZoneColor(dVal);
        const borderCol = dVal >= 4.5 ? '#7dd3fc' : '#e0f2fe';
        let marker;
        if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
          marker = L.marker([pt.lat, pt.lon], {
            pane: hasSpotsPane ? 'spotsAndSosPane' : 'markerPane',
            zIndexOffset: 1080,
            icon: L.divIcon({
              className: 'klev-bathy-sounding-icon',
              iconSize: [44, 24],
              iconAnchor: [22, 12],
              html: `<div class="klev-map-pin-rot-inner" style="transform:rotate(${(-mapRotDeg).toFixed(2)}deg);min-width:38px;height:22px;padding:0 6px;border-radius:999px;background:${bgCol};border:1.8px solid ${borderCol};color:#ffffff;font-size:11.5px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.65);white-space:nowrap;">${_escHtml(dLabel)}</div>`
            })
          });
        } else {
          marker = L.circleMarker([pt.lat, pt.lon], {
            radius: 8,
            color: borderCol,
            fillColor: bgCol,
            fillOpacity: 0.94,
            weight: 2
          });
        }

        const popupHtml =
          `<div style="font-size:12.5px;line-height:1.45;min-width:195px;">` +
          `<div style="font-weight:900;color:#38bdf8;margin-bottom:3px;">Промер глубины: ${dVal.toFixed(1)} м</div>` +
          `<div><b>Зона:</b> ${_escHtml(getDepthZoneLabel(dVal))}</div>` +
          `<div><b>Дно:</b> ${_escHtml(pt.bottomType || 'Твёрдое дно / Ракушка')}</div>` +
          (pt.note ? `<div><b>Заметка:</b> ${_escHtml(pt.note)}</div>` : '') +
          `<div style="font-size:11.5px;color:#94a3b8;margin-top:3px;">${Number(pt.lat).toFixed(5)}°N, ${Number(pt.lon).toFixed(5)}°E</div>` +
          `<div style="display:flex;gap:6px;margin-top:6px;">` +
          `<button type="button" class="btn btn-sm btn-good" data-popup-nav-spot="1" data-nav-lat="${pt.lat}" data-nav-lon="${pt.lon}" data-nav-title="${_escHtml(`Промер ${dVal.toFixed(1)} м (${pt.bottomType || 'точка'})`)}" data-nav-cat="Промер глубин" style="min-height:28px;padding:3px 10px;font-size:11.5px;font-weight:800;border-radius:999px;cursor:pointer;">Маршрут</button>` +
          `<button type="button" class="btn btn-sm" data-popup-del-bathy-pt="${_escHtml(pt.id)}" style="min-height:28px;padding:3px 10px;font-size:11.5px;font-weight:800;border-radius:999px;border-color:#ef4444;color:#fca5a5;cursor:pointer;">Удалить</button>` +
          `</div>` +
          `</div>`;

        marker.bindPopup(popupHtml);
        overlayLayerGroup.addLayer(marker);
        renderedCount++;
      });
    }

    return { renderedCount, userPointsCount: userPoints.length, settings: cfg };
  }, { renderedCount: 0, userPointsCount: 0 });
}

export function normalizeSpotCatKey(rawCat = '') {
  if (rawCat === 'spot' || rawCat === 'hole') return 'bite';
  if (rawCat === 'hazard') return 'danger';
  return SPOT_CATEGORIES[rawCat] ? (SPOT_CATEGORIES[rawCat].id || rawCat) : 'slip';
}

export function computeDeduplicatedMapCounts(stateObj = null) {
  return safeModuleRun('geo:overlays', () => {
    const s = stateObj || store.getState();
    const seenSpotKeys = new Set();
    const uniqueSpots = [];
    if (Array.isArray(s.savedSpots)) {
      s.savedSpots.forEach(sp => {
        if (!sp || !Number.isFinite(Number(sp.lat)) || !Number.isFinite(Number(sp.lon))) return;
        const catKey = normalizeSpotCatKey(sp.category || sp.cat || 'bite');
        const dKey = `${catKey}_${Number(sp.lat).toFixed(4)}_${Number(sp.lon).toFixed(4)}`;
        if (seenSpotKeys.has(dKey)) return;
        seenSpotKeys.add(dKey);
        uniqueSpots.push({ id: sp.id, catKey, lat: Number(sp.lat), lon: Number(sp.lon), mine: true, source: 'saved', layerKey: 'mySpots', raw: sp, dKey });
      });
    }
    if (Array.isArray(s.catches)) {
      s.catches.forEach(c => {
        if (!c || c.deletedAt || c.isBlankTrip) return;
        const cLat = Number.isFinite(Number(c.lat)) ? Number(c.lat) : Number(s.lat);
        const cLon = Number.isFinite(Number(c.lon)) ? Number(c.lon) : Number(s.lon);
        if (!Number.isFinite(cLat) || !Number.isFinite(cLon)) return;
        const catKey = normalizeSpotCatKey(c.category || c.cat || 'bite');
        const dKey = `catch_${c.id || ''}_${cLat.toFixed(4)}_${cLon.toFixed(4)}`;
        if (seenSpotKeys.has(dKey)) return;
        seenSpotKeys.add(dKey);
        const fishTitle = c.fishName || c.fish || 'Улов';
        const weightInfo = Number(c.weightKg) > 0 ? ` (${Number(c.weightKg).toFixed(2).replace(/\.00$/, '')} кг)` : '';
        uniqueSpots.push({
          id: `catch_pt_${c.id || Date.now()}`,
          catKey,
          lat: cLat,
          lon: cLon,
          mine: true,
          source: 'catch',
          layerKey: 'mySpots',
          raw: { ...c, name: `Улов: ${fishTitle}${weightInfo}`, metaSummary: [c.dateLabel || c.date || '', c.bait ? `Приманка: ${c.bait}` : ''].filter(Boolean).join(' • ') },
          dKey
        });
      });
    }
    const rawCircle = (Array.isArray(s.circleItems) ? s.circleItems : []).filter(x => x && !isCircleItemHidden(x, s));
    const circleBlurItems = [];
    rawCircle.forEach(item => {
      if (!item || !Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lon))) return;
      if (item.t === 'spot') {
        const catKey = normalizeSpotCatKey(item.cat || item.category || 'slip');
        const dKey = `${catKey}_${Number(item.lat).toFixed(4)}_${Number(item.lon).toFixed(4)}`;
        if (seenSpotKeys.has(dKey)) return;
        seenSpotKeys.add(dKey);
        circleBlurItems.push({
          id: item.id,
          catKey,
          lat: Number(item.lat),
          lon: Number(item.lon),
          mine: isCircleItemMine(item, s),
          source: 'circle',
          layerKey: 'circleBlur',
          raw: item,
          dKey
        });
      } else if (item.t === 'circle') {
        circleBlurItems.push({
          id: item.id,
          catKey: normalizeSpotCatKey(item.cat || 'bite'),
          lat: Number(item.lat),
          lon: Number(item.lon),
          mine: isCircleItemMine(item, s),
          source: 'circleBlur',
          layerKey: 'circleBlur',
          raw: item
        });
      }
    });
    const now = Date.now();
    const crewExactItems = rawCircle
      .filter(x => x.t === 'crew' && Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lon)) && (x.sos || ((!x.ea || x.ea > now) && (canUserAccessCrewItem(x, s) || isCircleItemMine(x, s)))))
      .map(item => ({
        id: item.id,
        catKey: normalizeSpotCatKey(item.cat || (item.sos ? 'danger' : 'camp')),
        lat: Number(item.lat),
        lon: Number(item.lon),
        mine: isCircleItemMine(item, s),
        source: 'crewExact',
        layerKey: 'crewExact',
        raw: item
      }));
    const allPlaqueItems = [...uniqueSpots, ...circleBlurItems, ...crewExactItems];
    const mineMapCount = allPlaqueItems.filter(x => x.mine).length;
    const foreignMapCount = allPlaqueItems.filter(x => !x.mine).length;
    return {
      uniqueSpots,
      circleBlurItems,
      crewExactItems,
      allPlaqueItems,
      thematicCount: uniqueSpots.length,
      circleBlurCount: circleBlurItems.length,
      crewExactCount: crewExactItems.length,
      mineMapCount,
      foreignMapCount,
      totalMapCount: mineMapCount + foreignMapCount
    };
  }, {
    uniqueSpots: [],
    circleBlurItems: [],
    crewExactItems: [],
    allPlaqueItems: [],
    thematicCount: 0,
    circleBlurCount: 0,
    crewExactCount: 0,
    mineMapCount: 0,
    foreignMapCount: 0,
    totalMapCount: 0
  });
}

export function prepareOverlayMarkerLists(mapCounts, visibleMapLayers) {
  return safeModuleRun('geo:overlays', () => {
    const allCatsList = Object.values(SPOT_CATEGORIES);
    const selCats = visibleMapLayers?.selectedCategories instanceof Set
      ? visibleMapLayers.selectedCategories
      : new Set(allCatsList.map(c => c.id));
    const allItemsPool = Array.isArray(mapCounts?.allPlaqueItems)
      ? mapCounts.allPlaqueItems
      : (mapCounts?.uniqueSpots || []);
    const catCounts = {};
    allCatsList.forEach(c => { catCounts[c.id] = 0; });
    allItemsPool.forEach(u => {
      if (u.layerKey === 'mySpots' && !visibleMapLayers?.mySpots) return;
      if (u.layerKey === 'circleBlur' && !visibleMapLayers?.circleBlur) return;
      if (u.layerKey === 'crewExact' && !visibleMapLayers?.crewExact) return;
      if (u.mine && !visibleMapLayers?.showMine) return;
      if (!u.mine && !visibleMapLayers?.showForeign) return;
      if (catCounts[u.catKey] !== undefined) catCounts[u.catKey]++;
    });
    const filteredSpotItems = allItemsPool.filter(u => {
      if (u.layerKey === 'mySpots' && !visibleMapLayers?.mySpots) return false;
      if (u.layerKey === 'circleBlur' && !visibleMapLayers?.circleBlur) return false;
      if (u.layerKey === 'crewExact' && !visibleMapLayers?.crewExact) return false;
      if (u.mine && !visibleMapLayers?.showMine) return false;
      if (!u.mine && !visibleMapLayers?.showForeign) return false;
      if (!selCats.has(u.catKey)) return false;
      return true;
    });
    return { allCatsList, selCats, catCounts, filteredSpotItems };
  }, { allCatsList: [], selCats: new Set(), catCounts: {}, filteredSpotItems: [] });
}
