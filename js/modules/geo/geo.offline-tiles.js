import { safeModuleRun } from '../../core/events.js?v=2.9.2-r271';

export const WGS84_ECCENTRICITY = 0.08181919084262149;
export const MAX_OFFLINE_PACK_TILE_COORDS = 16000;
export const OFFLINE_OVERVIEW_ZOOMS = [7, 8, 9, 10, 11, 12, 13];
export const OFFLINE_DETAIL_ZOOMS = [14, 15, 16];
export const MAX_OFFLINE_TILE_CACHE_ENTRIES = 12000;
export const DEFAULT_TILE_LRU_PRUNE_BATCH = 500;

const _tileLruAccessMap = new Map();

function _clampZoom(zoom) {
  const z = Math.round(Number(zoom) || 0);
  return Math.max(0, Math.min(20, z));
}

function _tileY3395ToLatDeg(yFloat, z) {
  const normY = yFloat / Math.pow(2, z);
  const mercY = (0.5 - normY) * 2 * Math.PI;
  const ts = Math.exp(-mercY);
  let phi = Math.PI / 2 - 2 * Math.atan(ts);
  for (let i = 0; i < 5; i++) {
    const sinPhi = Math.sin(phi);
    const con = Math.pow((1 - WGS84_ECCENTRICITY * sinPhi) / (1 + WGS84_ECCENTRICITY * sinPhi), WGS84_ECCENTRICITY / 2);
    phi = Math.PI / 2 - 2 * Math.atan(ts * con);
  }
  return (phi * 180) / Math.PI;
}

function _tileY3857ToLatDeg(yFloat, z) {
  const n = Math.PI - (2 * Math.PI * yFloat) / Math.pow(2, z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

export function lonLatToTileXY(lon, lat, zoom, isYandexEllipsoid = false) {
  return safeModuleRun('geo:offline-tiles', () => {
    const z = _clampZoom(zoom);
    const n = Math.pow(2, z);
    const clampedLat = Math.max(-85.051128, Math.min(85.051128, Number(lat) || 0));
    const normLon = ((((Number(lon) || 0) + 180) % 360) + 360) % 360 / 360;
    const x = Math.max(0, Math.min(n - 1, Math.floor(normLon * n)));
    const phi = (clampedLat * Math.PI) / 180;
    const sinPhi = Math.sin(phi);

    let mercY;
    if (isYandexEllipsoid) {
      const eSin = WGS84_ECCENTRICITY * sinPhi;
      mercY = 0.5 * Math.log((1 + sinPhi) / (1 - sinPhi)) -
        0.5 * WGS84_ECCENTRICITY * Math.log((1 + eSin) / (1 - eSin));
    } else {
      mercY = Math.log(Math.tan(Math.PI / 4 + phi / 2));
    }
    const normY = 0.5 - mercY / (2 * Math.PI);
    const y = Math.max(0, Math.min(n - 1, Math.floor(normY * n)));
    return { x, y, z };
  }, { x: 0, y: 0, z: _clampZoom(zoom) });
}

export function lon2tileX(lon, zoom) {
  return lonLatToTileXY(lon, 0, zoom, false).x;
}

export function lat2tileY(lat, zoom, isYandexEllipsoid = false) {
  return lonLatToTileXY(0, lat, zoom, isYandexEllipsoid).y;
}

export function computeBoundingTileRange(bboxOrDescriptor = {}, zoom = 10, isYandexEllipsoid = true) {
  return safeModuleRun('geo:offline-tiles', () => {
    const z = _clampZoom(zoom);
    const north = Number(bboxOrDescriptor.north ?? bboxOrDescriptor.bbox?.north ?? 56.2);
    const south = Number(bboxOrDescriptor.south ?? bboxOrDescriptor.bbox?.south ?? 55.3);
    const east = Number(bboxOrDescriptor.east ?? bboxOrDescriptor.bbox?.east ?? 38.4);
    const west = Number(bboxOrDescriptor.west ?? bboxOrDescriptor.bbox?.west ?? 36.8);
    const nw = lonLatToTileXY(west, north, z, isYandexEllipsoid);
    const se = lonLatToTileXY(east, south, z, isYandexEllipsoid);
    const xMin = Math.min(nw.x, se.x);
    const xMax = Math.max(nw.x, se.x);
    const yMin = Math.min(nw.y, se.y);
    const yMax = Math.max(nw.y, se.y);
    return {
      z,
      xMin,
      xMax,
      yMin,
      yMax,
      tileCount: Math.max(0, (xMax - xMin + 1) * (yMax - yMin + 1))
    };
  }, { z: _clampZoom(zoom), xMin: 0, xMax: 0, yMin: 0, yMax: 0, tileCount: 0 });
}

export function formatTileCacheKey(layerOrCoord = 'sat', z = 0, x = 0, y = 0) {
  if (layerOrCoord && typeof layerOrCoord === 'object') {
    const layer = String(layerOrCoord.layer || layerOrCoord.layerMode || 'sat').trim();
    const tz = _clampZoom(layerOrCoord.z ?? z);
    const tx = Math.max(0, Math.floor(Number(layerOrCoord.x ?? x) || 0));
    const ty = Math.max(0, Math.floor(Number(layerOrCoord.y ?? y) || 0));
    return `${layer}_${tz}_${tx}_${ty}`;
  }
  const layer = String(layerOrCoord || 'sat').trim();
  return `${layer}_${_clampZoom(z)}_${Math.max(0, Math.floor(Number(x) || 0))}_${Math.max(0, Math.floor(Number(y) || 0))}`;
}

export function tileXYToBoundsLatLon(x, y, zoom, isYandexEllipsoid = false) {
  return safeModuleRun('geo:offline-tiles', () => {
    const z = _clampZoom(zoom);
    const n = Math.pow(2, z);
    const tx = Math.max(0, Math.min(n - 1, Math.floor(Number(x) || 0)));
    const ty = Math.max(0, Math.min(n - 1, Math.floor(Number(y) || 0)));
    const west = (tx / n) * 360 - 180;
    const east = ((tx + 1) / n) * 360 - 180;
    const north = isYandexEllipsoid ? _tileY3395ToLatDeg(ty, z) : _tileY3857ToLatDeg(ty, z);
    const south = isYandexEllipsoid ? _tileY3395ToLatDeg(ty + 1, z) : _tileY3857ToLatDeg(ty + 1, z);
    return {
      north: Number(north.toFixed(6)),
      south: Number(south.toFixed(6)),
      east: Number(east.toFixed(6)),
      west: Number(west.toFixed(6)),
      bounds: [
        [Number(south.toFixed(6)), Number(west.toFixed(6))],
        [Number(north.toFixed(6)), Number(east.toFixed(6))]
      ]
    };
  }, {
    north: 0,
    south: 0,
    east: 0,
    west: 0,
    bounds: [[0, 0], [0, 0]]
  });
}

export function buildOfflinePackBoundsDescriptor({
  centerLat,
  centerLon,
  radiusKm = 50,
  title = ''
} = {}) {
  return safeModuleRun('geo:offline-tiles', () => {
    const cLat = Number.isFinite(Number(centerLat)) ? Number(centerLat) : 55.7558;
    const cLon = Number.isFinite(Number(centerLon)) ? Number(centerLon) : 37.6173;
    const rKm = Math.max(5, Math.min(250, Number(radiusKm) || 50));
    const dLat = rKm / 111.132;
    const cosLat = Math.max(0.20, Math.cos((cLat * Math.PI) / 180));
    const dLon = rKm / (111.320 * cosLat);
    const north = Number(Math.min(84.5, cLat + dLat).toFixed(6));
    const south = Number(Math.max(-84.5, cLat - dLat).toFixed(6));
    const east = Number(Math.min(179.99, cLon + dLon).toFixed(6));
    const west = Number(Math.max(-179.99, cLon - dLon).toFixed(6));
    const bounds = [[south, west], [north, east]];
    return {
      centerLat: Number(cLat.toFixed(6)),
      centerLon: Number(cLon.toFixed(6)),
      radiusKm: rKm,
      title: String(title || '').trim(),
      north,
      south,
      east,
      west,
      bbox: { north, south, east, west, radiusKm: rKm },
      bounds
    };
  }, {
    centerLat: 55.7558,
    centerLon: 37.6173,
    radiusKm: 50,
    title: '',
    north: 56.2,
    south: 55.3,
    east: 38.4,
    west: 36.8,
    bbox: { north: 56.2, south: 55.3, east: 38.4, west: 36.8, radiusKm: 50 },
    bounds: [[55.3, 36.8], [56.2, 38.4]]
  });
}

export function enumerateOfflinePackTileCoords({
  centerLat,
  centerLon,
  radiusKm = 50,
  overviewZooms = OFFLINE_OVERVIEW_ZOOMS,
  detailPoints = [],
  detailZooms = OFFLINE_DETAIL_ZOOMS,
  isYandexEllipsoid = true,
  maxTiles = MAX_OFFLINE_PACK_TILE_COORDS
} = {}) {
  return safeModuleRun('geo:offline-tiles', () => {
    const desc = buildOfflinePackBoundsDescriptor({ centerLat, centerLon, radiusKm });
    const limit = Math.max(64, Math.min(MAX_OFFLINE_PACK_TILE_COORDS, Number(maxTiles) || MAX_OFFLINE_PACK_TILE_COORDS));
    const seen = new Set();
    const coords = [];

    const pushTile = (z, x, y) => {
      if (coords.length >= limit) return;
      const key = `${z}_${x}_${y}`;
      if (seen.has(key)) return;
      seen.add(key);
      coords.push({ z, x, y });
    };

    const ovZooms = Array.isArray(overviewZooms) ? overviewZooms : OFFLINE_OVERVIEW_ZOOMS;
    for (const rawZ of ovZooms) {
      if (coords.length >= limit) break;
      const z = _clampZoom(rawZ);
      const nw = lonLatToTileXY(desc.west, desc.north, z, isYandexEllipsoid);
      const se = lonLatToTileXY(desc.east, desc.south, z, isYandexEllipsoid);
      const xMin = Math.min(nw.x, se.x);
      const xMax = Math.max(nw.x, se.x);
      const yMin = Math.min(nw.y, se.y);
      const yMax = Math.max(nw.y, se.y);
      for (let x = xMin; x <= xMax; x++) {
        for (let y = yMin; y <= yMax; y++) {
          pushTile(z, x, y);
          if (coords.length >= limit) break;
        }
        if (coords.length >= limit) break;
      }
    }

    const pts = [
      { lat: desc.centerLat, lon: desc.centerLon, halfSpan: 3 },
      ...(Array.isArray(detailPoints) ? detailPoints : [])
    ];
    const dtZooms = Array.isArray(detailZooms) ? detailZooms : OFFLINE_DETAIL_ZOOMS;
    for (const rawZ of dtZooms) {
      if (coords.length >= limit) break;
      const z = _clampZoom(rawZ);
      const n = Math.pow(2, z);
      for (const pt of pts) {
        if (!pt || !Number.isFinite(Number(pt.lat)) || !Number.isFinite(Number(pt.lon))) continue;
        const c = lonLatToTileXY(Number(pt.lon), Number(pt.lat), z, isYandexEllipsoid);
        const span = Number.isFinite(Number(pt.halfSpan)) ? Math.max(1, Math.min(8, Number(pt.halfSpan))) : 2;
        for (let dx = -span; dx <= span; dx++) {
          for (let dy = -span; dy <= span; dy++) {
            const tx = c.x + dx;
            const ty = c.y + dy;
            if (tx >= 0 && tx < n && ty >= 0 && ty < n) {
              pushTile(z, tx, ty);
            }
          }
        }
      }
    }

    return coords;
  }, []);
}

export function estimateOfflinePackSizeMb(tileCount, avgTileKb = 18.5) {
  return safeModuleRun('geo:offline-tiles', () => {
    const count = Math.max(0, Math.round(Number(tileCount) || 0));
    const kb = Number.isFinite(Number(avgTileKb)) && Number(avgTileKb) > 0 ? Number(avgTileKb) : 18.5;
    const mb = (count * kb) / 1024;
    return Number(mb.toFixed(2));
  }, 0);
}

export function validateOfflinePackRecord(pack = {}) {
  return safeModuleRun('geo:offline-tiles', () => {
    if (!pack || typeof pack !== 'object') {
      return { valid: false, pack: null, errors: ['INVALID_PACK_OBJECT'] };
    }
    const errors = [];
    const id = String(pack.id || '').trim() || `pack_${Date.now()}`;
    const title = String(pack.title || 'Офлайн-квадрат').trim().slice(0, 120);
    const centerLat = Number(pack.centerLat);
    const centerLon = Number(pack.centerLon);
    if (!Number.isFinite(centerLat) || centerLat < -90 || centerLat > 90) {
      errors.push('INVALID_CENTER_LAT');
    }
    if (!Number.isFinite(centerLon) || centerLon < -180 || centerLon > 180) {
      errors.push('INVALID_CENTER_LON');
    }
    const radiusKm = Number(pack.radiusKm) >= 100 ? 120 : 50;
    const desc = buildOfflinePackBoundsDescriptor({
      centerLat: Number.isFinite(centerLat) ? centerLat : 55.7558,
      centerLon: Number.isFinite(centerLon) ? centerLon : 37.6173,
      radiusKm,
      title
    });
    const bbox = (pack.bbox && typeof pack.bbox === 'object' &&
      Number.isFinite(Number(pack.bbox.north)) &&
      Number.isFinite(Number(pack.bbox.south)) &&
      Number.isFinite(Number(pack.bbox.east)) &&
      Number.isFinite(Number(pack.bbox.west)))
      ? {
          north: Number(pack.bbox.north),
          south: Number(pack.bbox.south),
          east: Number(pack.bbox.east),
          west: Number(pack.bbox.west),
          radiusKm
        }
      : desc.bbox;

    const totalTiles = Math.max(0, Math.round(Number(pack.totalTiles) || 0));
    const completedTiles = Math.max(0, Math.min(totalTiles || Infinity, Math.round(Number(pack.completedTiles) || 0)));
    const normalized = {
      ...pack,
      id,
      title,
      centerLat: desc.centerLat,
      centerLon: desc.centerLon,
      radiusKm,
      bbox,
      bounds: [[bbox.south, bbox.west], [bbox.north, bbox.east]],
      layerMode: ['scheme', 'satellite', 'hybrid'].includes(pack.layerMode) ? pack.layerMode : 'satellite',
      totalTiles,
      completedTiles,
      status: ['ready', 'downloading', 'partial', 'error'].includes(pack.status) ? pack.status : (completedTiles > 0 ? 'ready' : 'partial'),
      createdAt: Number(pack.createdAt) > 0 ? Number(pack.createdAt) : Date.now(),
      updatedAt: Number(pack.updatedAt) > 0 ? Number(pack.updatedAt) : Date.now()
    };

    return {
      valid: errors.length === 0,
      pack: normalized,
      errors
    };
  }, { valid: false, pack: null, errors: ['VALIDATION_FAILED'] });
}

export function recordTileCacheAccess(tileKey, ts = Date.now()) {
  const key = String(tileKey || '').trim();
  if (!key) return _tileLruAccessMap.size;
  if (_tileLruAccessMap.has(key)) {
    _tileLruAccessMap.delete(key);
  }
  const timestamp = Number.isFinite(Number(ts)) ? Number(ts) : Date.now();
  _tileLruAccessMap.set(key, timestamp);
  return _tileLruAccessMap.size;
}

export function computeLruEvictionCandidates(maxEntries = MAX_OFFLINE_TILE_CACHE_ENTRIES, protectedKeysSet = null) {
  const limit = Number.isFinite(Number(maxEntries)) && Number(maxEntries) >= 0
    ? Math.floor(Number(maxEntries))
    : MAX_OFFLINE_TILE_CACHE_ENTRIES;
  if (_tileLruAccessMap.size <= limit) return [];
  const protectedSet = protectedKeysSet instanceof Set
    ? protectedKeysSet
    : (Array.isArray(protectedKeysSet) ? new Set(protectedKeysSet) : null);
  const candidates = [];
  for (const key of _tileLruAccessMap.keys()) {
    if (_tileLruAccessMap.size - candidates.length <= limit) break;
    if (protectedSet && protectedSet.has(key)) continue;
    candidates.push(key);
  }
  for (const key of candidates) {
    _tileLruAccessMap.delete(key);
  }
  return candidates;
}

export function getOfflineTileLruStats() {
  return {
    trackedCount: _tileLruAccessMap.size,
    maxEntries: MAX_OFFLINE_TILE_CACHE_ENTRIES
  };
}

export function clearOfflineTileLruIndex() {
  _tileLruAccessMap.clear();
}
