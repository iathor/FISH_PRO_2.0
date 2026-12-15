/**
 * @file geo.geometry.js
 * @description Выделенный модуль чистой вычислительной геометрии, классификации OSM-водоёмов,
 * фильтрации петель/дрейфа GPS-треков и форматирования дистанций для «Клёв ПРО 2.0».
 */
import { calcHaversineKm } from './geo.routing.js?v=2.9.2-r286';

export const BUILTIN_RIVER_ISLANDS = [
  {
    id: 'island_pur_urengoy_1',
    riverId: 'hydro_pur',
    name: 'о. Пурский (Уренгой)',
    // Остров в русле р. Пур между 65.9540 и 65.9690
    ring: [
      [65.9565, 78.1845],
      [65.9595, 78.1895],
      [65.9635, 78.1905],
      [65.9655, 78.1870],
      [65.9620, 78.1835],
      [65.9565, 78.1845]
    ]
  },
  {
    id: 'island_pur_limbiyakha_2',
    riverId: 'hydro_pur',
    name: 'о. Коса Пурская',
    ring: [
      [65.9935, 78.1765],
      [65.9965, 78.1835],
      [66.0005, 78.1885],
      [66.0015, 78.1850],
      [65.9975, 78.1780],
      [65.9935, 78.1765]
    ]
  },
  {
    id: 'island_sedeyakha_1',
    riverId: 'hydro_sedeyakha',
    name: 'о. Седэяхинский',
    ring: [
      [66.0836, 76.6745],
      [66.0842, 76.6780],
      [66.0830, 76.6815],
      [66.0823, 76.6780],
      [66.0836, 76.6745]
    ]
  }
];

export function classifyOsmWaterElement(el, name, isCoastal) {
  const tags = el?.tags || {};
  const nLower = String(name || '').toLowerCase();
  const waterTag = String(tags.water || '').toLowerCase();
  const waterwayTag = String(tags.waterway || '').toLowerCase();
  const landuseTag = String(tags.landuse || '').toLowerCase();
  if (/грэс|тэц|аэс|охладител|тёплый канал|теплый канал/i.test(nLower)) {
    return { wType: 'cooling_reservoir', typeTag: 'ГРЭС / Тёплый сброс' };
  }
  if (/губа|залив|лиман|бухта|пролив|море/i.test(nLower) || tags.natural === 'bay' || tags.natural === 'strait') {
    if (isCoastal) {
      return { wType: 'sea_gulf', typeTag: 'Морской залив / Губа' };
    }
    return { wType: 'quarry', typeTag: 'Крупный залив / Вдхр' };
  }
  if (waterwayTag || /^р\.|^река\s|^ручей\s|^протока\s/i.test(nLower)) {
    const isMajorRiver =
      /обь|иртыш|енисей|волга|кама|дон|днепр|пур|таз|надым|амур|зея|уссури|лена|вилюй|алдан|ангара|печора|уса|ока|урал|вятка|белая|кубань|нева|свирь|волхов|северная двина|вычегда|онега|луга|нарва|преголя|селенга|камчатка|колыма|индигирка|хатанга|пясина|тулома|томь|чулым|кет|вах|конда|туртас|тавда|тура|тобол|исеть|чусовая|сура|ветлуга|мокша|хопёр|медведица|северский донец|маныч|ахтуба|бузан|бахтемир/i.test(nLower) ||
      (tags.width && parseFloat(tags.width) >= 60) ||
      tags.boat === 'yes' ||
      tags.CEMT;
    if (isMajorRiver) {
      return { wType: 'big_river', typeTag: 'Река большая' };
    }
    if (waterwayTag === 'stream' || /ручей|ключ|речка/i.test(nLower)) {
      return { wType: 'small_river', typeTag: 'Река малая / Ручей' };
    }
    return { wType: 'small_river', typeTag: 'Река малая' };
  }
  if (/карьер|разрез|котлован/i.test(nLower) || waterTag === 'quarry' || landuseTag === 'quarry') {
    return { wType: 'quarry', typeTag: 'Карьер' };
  }
  if (/вдхр|водохранилище/i.test(nLower) || waterTag === 'reservoir' || landuseTag === 'reservoir') {
    return { wType: 'quarry', typeTag: 'Водохранилище' };
  }
  if (/старица|затон|сор|пойма|пруд|болото|ильмень|озерцо/i.test(nLower) || waterTag === 'oxbow' || waterTag === 'pond') {
    return { wType: 'tundra_lake', typeTag: /старица|затон/i.test(nLower) ? 'Старица / Затон' : 'Пруд / Озеро малое' };
  }
  if (el?.type === 'relation' || /большое|глубокое|святое|белое|светлое|круглое|долгое|селигер|ладож|онеж|байкал|имандра|сямозеро|сегозеро|выгозеро|пяозеро|чудск|телецк|увильды|тургояк|ханто|янтарное/i.test(nLower)) {
    return { wType: 'quarry', typeTag: 'Озеро крупное' };
  }
  return { wType: 'tundra_lake', typeTag: 'Озеро' };
}

export function densifyWayGeometry(pts, maxStepKm = 0.06) {
  if (!Array.isArray(pts) || pts.length < 2) return pts || [];
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const d = calcHaversineKm(p1[0], p1[1], p2[0], p2[1]);
    if (d > maxStepKm) {
      const steps = Math.min(80, Math.ceil(d / maxStepKm));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push([p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]);
      }
    }
    out.push(p2);
  }
  return out;
}

export function isPointInPolygonRing(lat, lon, ring) {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const yi = ring[i][0], xi = ring[i][1];
    const yj = ring[j][0], xj = ring[j][1];
    const intersect = ((yi > lat) !== (yj > lat)) &&
      (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export function ccwOrient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

export function segmentsStrictlyIntersect(a1, a2, b1, b2) {
  const ay1 = a1[0], ax1 = a1[1], ay2 = a2[0], ax2 = a2[1];
  const by1 = b1[0], bx1 = b1[1], by2 = b2[0], bx2 = b2[1];
  const d1 = ccwOrient(ax1, ay1, ax2, ay2, bx1, by1);
  const d2 = ccwOrient(ax1, ay1, ax2, ay2, bx2, by2);
  const d3 = ccwOrient(bx1, by1, bx2, by2, ax1, ay1);
  const d4 = ccwOrient(bx1, by1, bx2, by2, ax2, ay2);
  if (((d1 > 1e-11 && d2 < -1e-11) || (d1 < -1e-11 && d2 > 1e-11)) &&
      ((d3 > 1e-11 && d4 < -1e-11) || (d3 < -1e-11 && d4 > 1e-11))) {
    return true;
  }
  return false;
}

export function doesSegmentIntersectPolygonRing(p1, p2, ring) {
  if (!Array.isArray(ring) || ring.length < 2) return false;
  const mid = [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
  if (isPointInPolygonRing(mid[0], mid[1], ring)) return true;
  for (let i = 0; i < ring.length - 1; i++) {
    if (segmentsStrictlyIntersect(p1, p2, ring[i], ring[i + 1])) return true;
  }
  return false;
}

export function pointToSegmentDistKm(lat, lon, aLat, aLon, bLat, bLon) {
  const cosLat = Math.cos((lat * Math.PI) / 180) || 0.5;
  const dx = (bLon - aLon) * cosLat;
  const dy = bLat - aLat;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-12) {
    t = ((lon - aLon) * cosLat * dx + (lat - aLat) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const projLat = aLat + t * dy;
  const projLon = aLon + t * (bLon - aLon);
  return calcHaversineKm(lat, lon, projLat, projLon);
}

export function minDistToRingKm(lat, lon, ring) {
  if (!Array.isArray(ring) || ring.length < 2) return Infinity;
  let minD = Infinity;
  for (let i = 0; i < ring.length - 1; i++) {
    const d = pointToSegmentDistKm(lat, lon, ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]);
    if (d < minD) minD = d;
  }
  return minD;
}

export function pruneRouteSpursAndLoops(polyPts) {
  if (!Array.isArray(polyPts) || polyPts.length < 5) return polyPts || [];
  const cleaned = [];
  let i = 0;
  while (i < polyPts.length) {
    let jumped = false;
    for (let j = Math.min(polyPts.length - 1, i + 28); j >= i + 3; j--) {
      const dClose = calcHaversineKm(polyPts[i][0], polyPts[i][1], polyPts[j][0], polyPts[j][1]);
      if (dClose <= 0.032) {
        let loopLen = 0;
        for (let k = i; k < j; k++) {
          loopLen += calcHaversineKm(polyPts[k][0], polyPts[k][1], polyPts[k + 1][0], polyPts[k + 1][1]);
        }
        if (loopLen > 0.04 && loopLen < 0.55) {
          cleaned.push(polyPts[i]);
          i = j;
          jumped = true;
          break;
        }
      }
    }
    if (!jumped) {
      cleaned.push(polyPts[i]);
      i++;
    }
  }
  return cleaned.length >= 2 ? cleaned : polyPts;
}

export function isCorruptedIndoorJitterTrack(trk) {
  if (!trk || !Array.isArray(trk.points)) return false;
  if (trk.points.length < 25) return false;
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of trk.points) {
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }
  const bboxDiagKm = calcHaversineKm(minLat, minLon, maxLat, maxLon);
  const distKm = Number(trk.totalDistKm || trk.recordedDistKm || 0);
  // Если диагональ разброса точек < 0.75 км (вокруг дома/микрорайона), а намотано > 2.2 км — это комнатный дрейф GPS
  return bboxDiagKm < 0.75 && distKm > 2.2;
}

export function formatExactRouteDistanceRu(distKm, _roundStepMeters = 1) {
  const rawMeters = Math.max(0, Math.round((Number(distKm) || 0) * 1000));
  if (rawMeters < 1000) {
    return `${rawMeters} м`;
  }
  const tenthsKm = Math.round(rawMeters / 100);
  const wholeKm = Math.floor(tenthsKm / 10);
  const hundDigit = tenthsKm % 10;
  if (hundDigit === 0) {
    return `${wholeKm} км`;
  }
  return `${wholeKm},${hundDigit} км`;
}

export function getTransportRouteSurfaceHint(modeId = 'car') {
  if (modeId === 'atv') return 'Квадроцикл • Просеки и грунт (28 км/ч)';
  if (modeId === 'snowmobile') return 'Снегоход • Зимники и целина (28 км/ч)';
  if (modeId === 'boat') return 'Лодка • Русла рек и фарватер (20 км/ч)';
  if (modeId === 'bike') return 'Велосипед • Тропы и дорожки (16 км/ч)';
  if (modeId === 'walk') return 'Пешком • Тропы и берег (4.5 км/ч)';
  return 'Автомобиль • Дороги и подъезды (45 км/ч)';
}
