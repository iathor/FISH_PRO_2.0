import { safeModuleRun } from '../../core/events.js?v=2.9.2-r263';

export const TRACK_START_PROXIMITY_METERS = 180;
export const ROUTE_FINISH_ARRIVAL_METERS = 25;
export const CROSS_TRACK_DEVIATION_THRESHOLD_METERS = 120;

const DEFAULT_TRANSPORT_SPEEDS_KMH = Object.freeze({
  walk: 4.5,
  bike: 14,
  boat: 18,
  snowmobile: 35,
  car: 55
});

function _calcHaversineMeters(lat1, lon1, lat2, lon2) {
  const aLat = Number(lat1);
  const aLon = Number(lon1);
  const bLat = Number(lat2);
  const bLon = Number(lon2);
  if (!Number.isFinite(aLat) || !Number.isFinite(aLon) || !Number.isFinite(bLat) || !Number.isFinite(bLon)) {
    return Infinity;
  }
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (bLat - aLat) * toRad;
  const dLon = (bLon - aLon) * toRad;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat +
    Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * sinDLon * sinDLon;
  const c = 2 * Math.atan2(Math.sqrt(Math.min(1, h)), Math.sqrt(Math.max(0, 1 - h)));
  return R * c;
}

function _normalizeTrackPoint(pt) {
  if (!pt) return null;
  if (Array.isArray(pt) && pt.length >= 2) {
    const lat = Number(pt[0]);
    const lon = Number(pt[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat, lon };
  }
  if (typeof pt === 'object') {
    const lat = Number(pt.lat ?? pt.latitude);
    const lon = Number(pt.lon ?? pt.lng ?? pt.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { ...pt, lat, lon };
  }
  return null;
}

export function evaluateTrackStartProximity({
  userLat,
  userLon,
  startLat,
  startLon,
  thresholdMeters = TRACK_START_PROXIMITY_METERS
} = {}) {
  return safeModuleRun('geo:nav-guidance', () => {
    const thr = Number.isFinite(Number(thresholdMeters)) && Number(thresholdMeters) > 0
      ? Number(thresholdMeters)
      : TRACK_START_PROXIMITY_METERS;
    const rawDist = _calcHaversineMeters(userLat, userLon, startLat, startLon);
    if (!Number.isFinite(rawDist)) {
      return { reachedStart: false, distMeters: Infinity };
    }
    const distMeters = Math.max(0, Math.round(rawDist));
    return {
      reachedStart: distMeters <= thr,
      distMeters
    };
  }, { reachedStart: false, distMeters: Infinity });
}

export function evaluateRouteArrivalState({
  userLat,
  userLon,
  destLat,
  destLon,
  finishThresholdMeters = ROUTE_FINISH_ARRIVAL_METERS
} = {}) {
  return safeModuleRun('geo:nav-guidance', () => {
    const thr = Number.isFinite(Number(finishThresholdMeters)) && Number(finishThresholdMeters) > 0
      ? Number(finishThresholdMeters)
      : ROUTE_FINISH_ARRIVAL_METERS;
    const rawDist = _calcHaversineMeters(userLat, userLon, destLat, destLon);
    if (!Number.isFinite(rawDist)) {
      return { arrived: false, remMeters: Infinity, remKm: Infinity };
    }
    const remMeters = Math.max(0, Math.round(rawDist));
    const remKm = Number((remMeters / 1000).toFixed(3));
    return {
      arrived: remMeters <= thr,
      remMeters,
      remKm
    };
  }, { arrived: false, remMeters: Infinity, remKm: Infinity });
}

export function computeCrossTrackDeviationMeters({
  userLat,
  userLon,
  points = []
} = {}) {
  return safeModuleRun('geo:nav-guidance', () => {
    const uLat = Number(userLat);
    const uLon = Number(userLon);
    const rawList = Array.isArray(points) ? points : [];
    const normPts = rawList.map(_normalizeTrackPoint).filter(Boolean);
    if (!Number.isFinite(uLat) || !Number.isFinite(uLon) || normPts.length === 0) {
      return { minDistMeters: Infinity, nearestPointIdx: -1, isOffTrack: false };
    }
    if (normPts.length === 1) {
      const d = Math.max(0, Math.round(_calcHaversineMeters(uLat, uLon, normPts[0].lat, normPts[0].lon)));
      return {
        minDistMeters: d,
        nearestPointIdx: 0,
        isOffTrack: d > CROSS_TRACK_DEVIATION_THRESHOLD_METERS
      };
    }

    const cosLat = Math.cos((uLat * Math.PI) / 180) || 0.5;
    let minDistM = Infinity;
    let bestPointIdx = 0;

    for (let i = 0; i < normPts.length - 1; i++) {
      const A = normPts[i];
      const B = normPts[i + 1];
      const dx = (B.lon - A.lon) * cosLat;
      const dy = B.lat - A.lat;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 1e-12) {
        const px = (uLon - A.lon) * cosLat;
        const py = uLat - A.lat;
        t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
      }
      const projLat = A.lat + t * (B.lat - A.lat);
      const projLon = A.lon + t * (B.lon - A.lon);
      const dM = _calcHaversineMeters(uLat, uLon, projLat, projLon);
      if (dM < minDistM) {
        minDistM = dM;
        bestPointIdx = t >= 0.5 ? (i + 1) : i;
      }
    }

    const minDistMeters = Math.max(0, Math.round(minDistM));
    return {
      minDistMeters,
      nearestPointIdx: bestPointIdx,
      isOffTrack: minDistMeters > CROSS_TRACK_DEVIATION_THRESHOLD_METERS
    };
  }, { minDistMeters: Infinity, nearestPointIdx: -1, isOffTrack: false });
}

export function buildReversedTrackPayload(trackObj = {}) {
  return safeModuleRun('geo:nav-guidance', () => {
    if (!trackObj || typeof trackObj !== 'object') {
      return { points: [], startPoint: null, endPoint: null, finishPoint: null, reversed: true };
    }
    const srcPoints = Array.isArray(trackObj.points) ? trackObj.points : [];
    const reversedPoints = [...srcPoints].reverse().map(pt => {
      if (Array.isArray(pt)) return [...pt];
      if (pt && typeof pt === 'object') return { ...pt };
      return pt;
    });
    const firstNorm = _normalizeTrackPoint(reversedPoints[0]);
    const lastNorm = _normalizeTrackPoint(reversedPoints[reversedPoints.length - 1]);
    const startPoint = firstNorm
      ? { lat: firstNorm.lat, lon: firstNorm.lon }
      : (trackObj.endPoint || trackObj.finishPoint || null);
    const endPoint = lastNorm
      ? { lat: lastNorm.lat, lon: lastNorm.lon }
      : (trackObj.startPoint || null);

    return {
      ...trackObj,
      points: reversedPoints,
      startPoint,
      endPoint,
      finishPoint: endPoint,
      startLat: startPoint ? startPoint.lat : trackObj.destLat,
      startLon: startPoint ? startPoint.lon : trackObj.destLon,
      destLat: endPoint ? endPoint.lat : trackObj.startLat,
      destLon: endPoint ? endPoint.lon : trackObj.startLon,
      reversed: true
    };
  }, { points: [], startPoint: null, endPoint: null, finishPoint: null, reversed: true });
}

export function computeActiveGuidanceTelemetry({
  remMeters = 0,
  speedKmh = null,
  transportMode = 'boat'
} = {}) {
  return safeModuleRun('geo:nav-guidance', () => {
    const cleanMeters = Math.max(0, Math.round(Number(remMeters) || 0));
    const remKm = Number((cleanMeters / 1000).toFixed(3));
    const modeKey = String(transportMode || 'boat').toLowerCase();
    const fallbackSpeed = DEFAULT_TRANSPORT_SPEEDS_KMH[modeKey] || DEFAULT_TRANSPORT_SPEEDS_KMH.boat;
    const rawSpd = Number(speedKmh);
    const speedKmhUsed = (Number.isFinite(rawSpd) && rawSpd >= 1.0 && rawSpd <= 180)
      ? Number(rawSpd.toFixed(1))
      : fallbackSpeed;
    const etaMinutes = cleanMeters <= ROUTE_FINISH_ARRIVAL_METERS
      ? 0
      : Math.max(1, Math.round((remKm / Math.max(1, speedKmhUsed)) * 60));

    let distTextRu = `${cleanMeters} метров`;
    if (cleanMeters >= 1000) {
      distTextRu = `${remKm.toFixed(1)} километра`;
    }
    const voiceSummaryRu = cleanMeters <= ROUTE_FINISH_ARRIVAL_METERS
      ? 'Вы прибыли в точку назначения.'
      : `До точки назначения осталось ${distTextRu}, расчётное время в пути ${etaMinutes} минут.`;

    return {
      remMeters: cleanMeters,
      remKm,
      etaMinutes,
      speedKmhUsed,
      voiceSummaryRu
    };
  }, {
    remMeters: 0,
    remKm: 0,
    etaMinutes: 0,
    speedKmhUsed: 18,
    voiceSummaryRu: ''
  });
}
