import { safeModuleRun } from '../../core/events.js?v=2.9.2-r286';
import { SPOT_CATEGORIES } from '../../core/config.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { canUserAccessCrewItem, isCircleItemMine, isCircleItemHidden } from '../circle/circle.module.js?v=2.9.2-r286';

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
    return parsed.filter(pt => pt && !String(pt.id || '').startsWith('bathy_matrix_') && !pt.isCalculatedDropoff && !String(pt.note || '').includes('офлайн-матрица') && Number.isFinite(Number(pt.lat)) && Number.isFinite(Number(pt.lon)) && Number.isFinite(Number(pt.depth)));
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

    // 1. Линии промеров эхолота между реальными соседними точками промеров (без фейковых кругов на суше и вокруг точек улова!)
    if (cfg.bathymetry && userPoints.length >= 2 && typeof L.polyline === 'function') {
      for (let i = 0; i < userPoints.length - 1; i++) {
        const p1 = userPoints[i];
        const p2 = userPoints[i + 1];
        const dLat = (p1.lat - p2.lat) * 111.32;
        const dLon = (p1.lon - p2.lon) * 111.32 * Math.cos((p1.lat * Math.PI) / 180);
        const distKm = Math.sqrt(dLat * dLat + dLon * dLon);
        if (distKm <= 0.45) {
          const avgD = ((Number(p1.depth) || 1.5) + (Number(p2.depth) || 1.5)) * 0.5;
          const lineCol = getDepthZoneColor(avgD);
          const trackLine = L.polyline([[p1.lat, p1.lon], [p2.lat, p2.lon]], {
            pane: hasHexPane ? 'hexagonsPane' : 'overlayPane',
            color: lineCol === '#1e1b4b' ? '#6366f1' : lineCol,
            weight: 2.5,
            opacity: 0.78,
            dashArray: '5, 5'
          });
          overlayLayerGroup.addLayer(trackLine);
          renderedCount++;
        }
      }
    }

    // 2. Пользовательские точки промеров и лог эхолота (с подсветкой глубоких ям/бровок при cfg.bathy_dropoffs)
    if (cfg.bathy_user_soundings && userPoints.length > 0) {
      userPoints.forEach(pt => {
        const dVal = Number(pt.depth) || 1.0;
        const isDropoffOrHole = cfg.bathy_dropoffs && (dVal >= 4.0 || /бровка|свал|яма|коряжник/i.test(`${pt.bottomType || ''} ${pt.note || ''}`));
        const dLabel = `${dVal.toFixed(1)}м`;
        const bgCol = getDepthZoneColor(dVal);
        const borderCol = isDropoffOrHole ? '#fbbf24' : (dVal >= 4.5 ? '#7dd3fc' : '#e0f2fe');
        const glowShadow = isDropoffOrHole ? '0 0 10px rgba(251,191,36,0.75), 0 2px 8px rgba(0,0,0,0.65)' : '0 2px 8px rgba(0,0,0,0.65)';
        let marker;
        if (typeof L.divIcon === 'function' && typeof L.marker === 'function') {
          marker = L.marker([pt.lat, pt.lon], {
            pane: hasSpotsPane ? 'spotsAndSosPane' : 'markerPane',
            zIndexOffset: 1080,
            icon: L.divIcon({
              className: 'klev-bathy-sounding-icon',
              iconSize: [44, 24],
              iconAnchor: [22, 12],
              html: `<div class="klev-map-pin-rot-inner" style="transform:rotate(${(-mapRotDeg).toFixed(2)}deg);min-width:38px;height:22px;padding:0 6px;border-radius:999px;background:${bgCol};border:1.8px solid ${borderCol};color:#ffffff;font-size:12px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;box-shadow:${glowShadow};white-space:nowrap;">${_escHtml(dLabel)}</div>`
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
          `<div style="font-weight:900;color:var(--ice);margin-bottom:3px;">Промер глубины: ${dVal.toFixed(1)} м</div>` +
          `<div><b>Зона:</b> ${_escHtml(getDepthZoneLabel(dVal))}</div>` +
          `<div><b>Дно:</b> ${_escHtml(pt.bottomType || 'Твёрдое дно / Ракушка')}</div>` +
          (pt.note ? `<div><b>Заметка:</b> ${_escHtml(pt.note)}</div>` : '') +
          `<div style="font-size:12px;color:#94a3b8;margin-top:3px;">${Number(pt.lat).toFixed(5)}°N, ${Number(pt.lon).toFixed(5)}°E</div>` +
          `<div style="display:flex;gap:6px;margin-top:6px;">` +
          `<button type="button" class="btn btn-sm btn-good" data-popup-nav-spot="1" data-nav-lat="${pt.lat}" data-nav-lon="${pt.lon}" data-nav-title="${_escHtml(`Промер ${dVal.toFixed(1)} м (${pt.bottomType || 'точка'})`)}" data-nav-cat="Промер глубин" style="min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;border-radius:999px;cursor:pointer;">Маршрут</button>` +
          `<button type="button" class="btn btn-sm" data-popup-del-bathy-pt="${_escHtml(pt.id)}" style="min-height:44px;padding:3px 10px;font-size:12px;font-weight:800;border-radius:999px;border-color:var(--bad);color:var(--pill-bad-text);cursor:pointer;">Удалить</button>` +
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
    const coordSpotIndex = new Map();
    const uniqueSpots = [];
    const isRealCoord = (latVal, lonVal) => {
      if (latVal === null || latVal === undefined || latVal === '' || lonVal === null || lonVal === undefined || lonVal === '') return false;
      const la = Number(latVal);
      const lo = Number(lonVal);
      if (!Number.isFinite(la) || !Number.isFinite(lo)) return false;
      if (Math.abs(la) > 90 || Math.abs(lo) > 180) return false;
      if (Math.abs(la) < 0.001 && Math.abs(lo) < 0.001) return false;
      return true;
    };
    if (Array.isArray(s.savedSpots)) {
      s.savedSpots.forEach(sp => {
        if (!sp || !isRealCoord(sp.lat, sp.lon)) return;
        const latNum = Number(sp.lat);
        const lonNum = Number(sp.lon);
        const catKey = normalizeSpotCatKey(sp.category || sp.cat || 'bite');
        const coordKey = `${latNum.toFixed(4)}_${lonNum.toFixed(4)}`;
        const dKey = `${catKey}_${coordKey}`;
        if (seenSpotKeys.has(dKey)) return;
        seenSpotKeys.add(dKey);
        const entry = { id: sp.id, catKey, lat: latNum, lon: lonNum, mine: true, source: 'saved', layerKey: 'mySpots', raw: { ...sp }, dKey, _mergedCatches: 0 };
        uniqueSpots.push(entry);
        if (!coordSpotIndex.has(coordKey)) coordSpotIndex.set(coordKey, entry);
      });
    }
    if (Array.isArray(s.catches)) {
      s.catches.forEach(c => {
        if (!c || c.deletedAt || c.isBlankTrip) return;
        if (!isRealCoord(c.lat, c.lon)) return;
        const cLat = Number(c.lat);
        const cLon = Number(c.lon);
        const catKey = normalizeSpotCatKey(c.category || c.cat || 'bite');
        const coordKey = `${cLat.toFixed(4)}_${cLon.toFixed(4)}`;
        const fishTitle = c.fishName || c.fish || 'Улов';
        const weightInfo = Number(c.weightKg) > 0 ? ` (${Number(c.weightKg).toFixed(2).replace(/\.00$/, '')} кг)` : '';
        const catchSummary = [c.dateLabel || c.date || '', c.bait ? `Приманка: ${c.bait}` : ''].filter(Boolean).join(' • ');
        const existingAtCoord = coordSpotIndex.get(coordKey);
        if (existingAtCoord) {
          existingAtCoord._mergedCatches = (existingAtCoord._mergedCatches || 0) + 1;
          if (existingAtCoord.source === 'catch') {
            const totalHere = existingAtCoord._mergedCatches + 1;
            const baseFish = existingAtCoord._baseFishTitle || fishTitle;
            existingAtCoord.raw.name = `Улов: ${baseFish} (${totalHere})`;
            const baseMeta = String(existingAtCoord.raw.metaSummary || '').replace(/\s*•?\s*Всего уловов в точке: \d+/, '').trim();
            existingAtCoord.raw.metaSummary = [baseMeta, `Всего уловов в точке: ${totalHere}`].filter(Boolean).join(' • ');
          } else {
            const noteStr = `Уловов в точке: ${existingAtCoord._mergedCatches}`;
            const curMeta = String(existingAtCoord.raw.metaSummary || existingAtCoord.raw.note || '').replace(/\s*•?\s*Уловов в точке: \d+/, '').trim();
            existingAtCoord.raw.metaSummary = [curMeta, noteStr].filter(Boolean).join(' • ');
          }
          return;
        }
        const dKey = `catch_${coordKey}`;
        if (seenSpotKeys.has(dKey)) return;
        seenSpotKeys.add(dKey);
        const entry = {
          id: `catch_pt_${c.id || coordKey}`,
          catKey,
          lat: cLat,
          lon: cLon,
          mine: true,
          source: 'catch',
          layerKey: 'mySpots',
          _baseFishTitle: fishTitle,
          _mergedCatches: 0,
          raw: { ...c, name: `Улов: ${fishTitle}${weightInfo}`, metaSummary: catchSummary },
          dKey
        };
        uniqueSpots.push(entry);
        coordSpotIndex.set(coordKey, entry);
      });
    }
    const rawCircle = (Array.isArray(s.circleItems) ? s.circleItems : []).filter(x => x && !isCircleItemHidden(x, s));
    const circleBlurItems = [];
    rawCircle.forEach(item => {
      if (!item || !isRealCoord(item.lat, item.lon)) return;
      if (item.t === 'spot') {
        const catKey = normalizeSpotCatKey(item.cat || item.category || 'slip');
        const coordKey = `${Number(item.lat).toFixed(4)}_${Number(item.lon).toFixed(4)}`;
        const dKey = `${catKey}_${coordKey}`;
        if (seenSpotKeys.has(dKey) || coordSpotIndex.has(coordKey)) return;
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
