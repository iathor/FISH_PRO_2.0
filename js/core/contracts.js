/**
 * @file contracts.js
 * @description Быстрые, небросающие исключений runtime-валидаторы и нормализаторы контрактов данных Клёв ПРО 2.0.
 */
import { safeModuleRun } from './events.js?v=2.9.2-r286';
import { sanitizePersistedSessionProfile } from './auth.session.js?v=2.9.2-r286';

const VALID_APP_MODES = new Set(['novice', 'angler', 'pro']);
const VALID_THEMES = new Set(['auto', 'dark', 'light', 'contrast']);
const VALID_SPOT_CATEGORIES = new Set(['slip', 'snag', 'camp', 'danger', 'bite', 'shop']);
const VALID_TRACK_STATUSES = new Set(['recording', 'returning', 'navigating_to_spot', 'completed', 'paused']);

function _clampCoord(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return fallback;
  return num;
}

export function validateSpotContract(spot = {}) {
  return safeModuleRun('core:contracts', () => {
    if (!spot || typeof spot !== 'object') {
      return { valid: false, spot: null, errors: ['INVALID_SPOT_OBJECT'] };
    }
    const errors = [];
    const lat = Number(spot.lat);
    const lon = Number(spot.lon);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) errors.push('INVALID_SPOT_LAT');
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) errors.push('INVALID_SPOT_LON');

    const rawCat = String(spot.category || 'bite').trim().toLowerCase();
    const category = rawCat === 'hazard'
      ? 'danger'
      : (VALID_SPOT_CATEGORIES.has(rawCat) ? rawCat : 'bite');
    const normalized = {
      ...spot,
      id: String(spot.id || '').trim() || `spot_${Date.now()}`,
      name: String(spot.name || 'Точка на карте').trim().slice(0, 120) || 'Точка на карте',
      category,
      lat: _clampCoord(lat, -90, 90, 55.7558),
      lon: _clampCoord(lon, -180, 180, 37.6173),
      showOnMainMap: spot.showOnMainMap !== false,
      createdAt: Number(spot.createdAt) > 0 ? Number(spot.createdAt) : Date.now()
    };
    return {
      valid: errors.length === 0,
      spot: normalized,
      errors
    };
  }, { valid: false, spot: null, errors: ['SPOT_CONTRACT_EXCEPTION'] });
}

export function validateTrackContract(track = {}) {
  return safeModuleRun('core:contracts', () => {
    if (!track || typeof track !== 'object') {
      return { valid: false, track: null, errors: ['INVALID_TRACK_OBJECT'] };
    }
    const errors = [];
    const rawPts = Array.isArray(track.points) ? track.points : [];
    const points = [];
    for (const pt of rawPts) {
      if (Array.isArray(pt) && pt.length >= 2) {
        const lat = Number(pt[0]);
        const lon = Number(pt[1]);
        if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
          points.push({ lat, lon });
        }
      } else if (pt && typeof pt === 'object') {
        const lat = Number(pt.lat ?? pt.latitude);
        const lon = Number(pt.lon ?? pt.lng ?? pt.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
          points.push({ ...pt, lat, lon });
        }
      }
    }
    if (points.length === 0) {
      errors.push('EMPTY_TRACK_POINTS');
    }
    const firstPt = points[0] || { lat: _clampCoord(track.startLat, -90, 90, 55.7558), lon: _clampCoord(track.startLon, -180, 180, 37.6173) };
    const lastPt = points[points.length - 1] || firstPt;
    const status = VALID_TRACK_STATUSES.has(track.status) ? track.status : 'completed';
    const normalized = {
      ...track,
      id: String(track.id || '').trim() || `route_${Date.now()}`,
      title: String(track.title || track.name || 'Маршрут').trim().slice(0, 140) || 'Маршрут',
      status,
      points,
      startLat: firstPt.lat,
      startLon: firstPt.lon,
      destLat: Number.isFinite(Number(track.destLat)) ? Number(track.destLat) : lastPt.lat,
      destLon: Number.isFinite(Number(track.destLon)) ? Number(track.destLon) : lastPt.lon,
      startPoint: { lat: firstPt.lat, lon: firstPt.lon },
      endPoint: { lat: lastPt.lat, lon: lastPt.lon },
      totalDistKm: Math.max(0, Number(track.totalDistKm) || 0),
      reversed: Boolean(track.reversed),
      startedAt: Number(track.startedAt) > 0 ? Number(track.startedAt) : Date.now()
    };
    return {
      valid: errors.length === 0,
      track: normalized,
      errors
    };
  }, { valid: false, track: null, errors: ['TRACK_CONTRACT_EXCEPTION'] });
}

export function validateComputeTaskContract(req = {}) {
  return safeModuleRun('core:contracts', () => {
    if (!req || typeof req !== 'object') {
      return { valid: false, task: null, errors: ['INVALID_COMPUTE_TASK_OBJECT'] };
    }
    const errors = [];
    const kind = String(req.kind || '').trim();
    if (!kind) errors.push('MISSING_TASK_KIND');
    const taskId = String(req.taskId || '').trim() || `task_${Date.now()}`;
    const payload = (req.payload && typeof req.payload === 'object') ? req.payload : {};
    const timeoutMs = Number.isFinite(Number(req.timeoutMs)) && Number(req.timeoutMs) > 0
      ? Math.min(60000, Math.max(100, Number(req.timeoutMs)))
      : 8000;
    return {
      valid: errors.length === 0,
      task: {
        taskId,
        kind: kind || 'unknown',
        payload,
        timeoutMs,
        createdAt: Number(req.createdAt) > 0 ? Number(req.createdAt) : Date.now()
      },
      errors
    };
  }, { valid: false, task: null, errors: ['COMPUTE_TASK_CONTRACT_EXCEPTION'] });
}

export function validateStateContract(state = {}) {
  return safeModuleRun('core:contracts', () => {
    if (!state || typeof state !== 'object') {
      return {};
    }
    const next = { ...state };
    next.appMode = VALID_APP_MODES.has(next.appMode) ? next.appMode : 'angler';
    next.theme = VALID_THEMES.has(next.theme) ? next.theme : 'auto';
    next.lat = _clampCoord(next.lat, -90, 90, 55.7558);
    next.lon = _clampCoord(next.lon, -180, 180, 37.6173);
    next.depth = _clampCoord(next.depth, 0.5, 250, 2.0);
    next.waterRadiusKm = Number(next.waterRadiusKm) === 120 ? 120 : 50;
    next.favorites = Array.isArray(next.favorites) ? next.favorites : [];
    next.pinnedDays = Array.isArray(next.pinnedDays) ? next.pinnedDays : [];
    next.compareSpeciesIds = Array.isArray(next.compareSpeciesIds) ? next.compareSpeciesIds : ['pike', 'perch', 'dace'];
    next.weatherDays = Array.isArray(next.weatherDays) ? next.weatherDays : [];
    next.nearbyWaters = Array.isArray(next.nearbyWaters) ? next.nearbyWaters : [];
    next.nearbyPlaces = Array.isArray(next.nearbyPlaces) ? next.nearbyPlaces : [];
    next.savedSpots = Array.isArray(next.savedSpots) ? next.savedSpots : [];
    next.catches = Array.isArray(next.catches) ? next.catches : [];
    next.circleItems = Array.isArray(next.circleItems) ? next.circleItems : [];
    next.chatMessages = Array.isArray(next.chatMessages) ? next.chatMessages : [];
    next.notifications = Array.isArray(next.notifications) ? next.notifications : [];
    if (next.userProfile && typeof next.userProfile === 'object') {
      next.userProfile = sanitizePersistedSessionProfile(next.userProfile);
    }
    return next;
  }, state || {});
}
