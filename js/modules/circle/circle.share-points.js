/**
 * @file circle.share-points.js
 * @description Подмодуль пакетов обмена (V3), 14-дневных гексагонов, полевых подтверждений,
 * добавления тематических точек карты и модалок шаринга/импорта (вынесен из circle.module.js).
 */
import { events } from '../../core/events.js?v=2.9.2-r286';
import { isCircleItemHidden, canUserAccessCrewItem } from './circle.ownership.js?v=2.9.2-r286';
import { CIPHER_SALT, fnv1a32, decryptChatPayload } from './circle.crypto.js?v=2.9.3-r333';
import { getBlockedFisherIds, getReportedUgcIds } from './circle.moderation.js?v=2.9.3-r333';
import { openOffGridCommModal } from './circle.offgrid.js?v=2.9.3-r342';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { storage, calcGeoDistanceKm } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { getSeasonalBaitsForContext, SPOT_CATEGORIES } from '../../core/config.js?v=2.9.2-r286';
import { detectBasinByCoords, isCoastalInBasin } from '../../data/basins.js?v=2.9.2-r286';
import { findNearestRussianSettlement, getNearestRussianWaters } from '../../data/russia-waters.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { escapeHtml, showToast, openModal, closeModal, isGeoDistributionConsentActive, ensureGeoDistributionConsent } from '../../ui/components.js?v=2.9.2-r286';
import { buildShareUrls, shareToTelegramChat, shareOrCopyPack, syncToTelegramCloud, triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import { calcDynamicRig } from '../forecast/forecast.module.js?v=2.9.2-r286';

let _host = {};
export function bindSharePointsHost(host = {}) {
  _host = host || {};
}

export const CIRCLE_HEX_TTL_HOURS = 336;
export const CIRCLE_HEX_TTL_MS = CIRCLE_HEX_TTL_HOURS * 3600 * 1000;
/**
 * Вычисляет состояние 14-дневного (336 ч) плавного угасания гексагона (соты) «Круга» на карте и в ленте:
 * - 0..24 ч: свежий сектор (яркий сплошной контур)
 * - 24..72 ч (1-3 дн.): актуальный сектор (штриховой контур)
 * - 72..168 ч (3-7 дн.): спокойный сектор (плавное снижение прозрачности)
 * - 168..336 ч (7-14 дн.): угасающий сектор (пунктир, плавное затухание до 0.22 / 0.04)
 * - >= 336 ч (> 14 дн.): точка погасла (expired = true)
 */
export function getCircleHexDecayState(item, nowMs = Date.now()) {
  const baseRadius = Number(item?.br) || _host.CIRCLE_BLUR_RADIUS_KM;
  let createdMs = Number(item?.ca) || nowMs;
  if (item?.isDemoSeed && (nowMs - createdMs) > 72 * 3600000) {
    createdMs = nowMs - 8 * 3600000;
  }
  const ageHours = Math.max(0, (nowMs - createdMs) / 3600000);
  const expired = !item?.isDemoSeed && ageHours >= CIRCLE_HEX_TTL_HOURS;
  const hoursLeft = Math.max(0, Math.ceil(CIRCLE_HEX_TTL_HOURS - ageHours));
  const freshness = Math.max(0, Math.min(1, 1 - (ageHours / CIRCLE_HEX_TTL_HOURS)));
  if (ageHours < 24) {
    return {
      ageHours: Math.round(ageHours * 10) / 10,
      hoursLeft,
      freshness,
      expired: false,
      radiusKm: baseRadius,
      strokeOpacity: 0.96,
      fillOpacity: 0.28,
      weight: 2.6,
      dashArray: null,
      markerOpacity: 1.0,
      stageLabel: 'Свежий сектор (0-24 ч)'
    };
  }
  if (ageHours < 72) {
    const t = (ageHours - 24) / 48;
    return {
      ageHours: Math.round(ageHours * 10) / 10,
      hoursLeft,
      freshness,
      expired: false,
      radiusKm: Math.max(baseRadius, 6.0),
      strokeOpacity: Number((0.90 - t * 0.14).toFixed(2)),
      fillOpacity: Number((0.24 - t * 0.06).toFixed(2)),
      weight: 2.2,
      dashArray: '8, 4',
      markerOpacity: Number((0.96 - t * 0.08).toFixed(2)),
      stageLabel: 'Актуальный сектор (1-3 дн.)'
    };
  }
  if (ageHours < 168) {
    const t = (ageHours - 72) / 96;
    return {
      ageHours: Math.round(ageHours * 10) / 10,
      hoursLeft,
      freshness,
      expired: false,
      radiusKm: Math.max(baseRadius, 7.2),
      strokeOpacity: Number((0.74 - t * 0.22).toFixed(2)),
      fillOpacity: Number((0.17 - t * 0.06).toFixed(2)),
      weight: 1.8,
      dashArray: '6, 5',
      markerOpacity: Number((0.86 - t * 0.14).toFixed(2)),
      stageLabel: 'Спокойный сектор (3-7 дн.)'
    };
  }
  const tLate = Math.max(0, Math.min(1, (ageHours - 168) / 168));
  return {
    ageHours: Math.round(ageHours * 10) / 10,
    hoursLeft,
    freshness,
    expired,
    radiusKm: Math.max(baseRadius, 8.5),
    strokeOpacity: Math.max(0.22, Number((0.50 - tLate * 0.28).toFixed(2))),
    fillOpacity: Math.max(0.04, Number((0.11 - tLate * 0.07).toFixed(2))),
    weight: 1.4,
    dashArray: '4, 6',
    markerOpacity: Math.max(0.42, Number((0.72 - tLate * 0.30).toFixed(2))),
    stageLabel: 'Угасающий сектор (7-14 дн.)'
  };
}
export function getEffectiveCircleRadiusKm(item, nowMs = Date.now()) {
  return getCircleHexDecayState(item, nowMs).radiusKm;
}
export function computeHexPolygonForCircle(lat, lon, radiusKm = 5.0, seedStr = '') {
  const gridLatStep = 0.045;
  const cosLat = Math.max(0.22, Math.cos((lat * Math.PI) / 180));
  const gridLonStep = 0.045 / cosLat;
  const cellLat = Math.round(lat / gridLatStep) * gridLatStep;
  const cellLon = Math.round(lon / gridLonStep) * gridLonStep;
  const seedInput = `${cellLat.toFixed(3)}_${cellLon.toFixed(3)}_${seedStr || 'hex'}`;
  const unsigned = fnv1a32(seedInput);
  const rotationDeg = (unsigned % 60) - 30;
  const vertices = [];
  for (let k = 0; k < 6; k++) {
    const baseAngleDeg = k * 60 + rotationDeg;
    const rad = (baseAngleDeg * Math.PI) / 180;
    const jitter = 0.88 + (((unsigned >>> (k * 4)) & 0x0f) / 15) * 0.20;
    const rKm = radiusKm * jitter;
    const vLat = Math.round((cellLat + (rKm * Math.cos(rad)) / 111.32) * 10000) / 10000;
    const vLon = Math.round((cellLon + (rKm * Math.sin(rad)) / (111.32 * cosLat)) * 10000) / 10000;
    vertices.push([vLat, vLon]);
  }
  return {
    cellLat: Math.round(cellLat * 1000) / 1000,
    cellLon: Math.round(cellLon * 1000) / 1000,
    vertices
  };
}
export function blurCoordsForCircle(lat, lon, seedStr = '') {
  const seedInput = `${lat.toFixed(3)}_${lon.toFixed(3)}_${seedStr || 'klev'}`;
  const unsigned = fnv1a32(seedInput);
  const angleRad = ((unsigned % 360) * Math.PI) / 180;
  const offsetKm = 1.4 + ((unsigned >>> 8) % 150) / 100;
  const dLat = (offsetKm * Math.cos(angleRad)) / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLon = (offsetKm * Math.sin(angleRad)) / (111.32 * cosLat);
  const shiftedLat = lat + dLat;
  const shiftedLon = lon + dLon;
  const hex = computeHexPolygonForCircle(shiftedLat, shiftedLon, _host.CIRCLE_BLUR_RADIUS_KM, seedStr);
  return {
    blurredLat: Math.round(shiftedLat * 1000) / 1000,
    blurredLon: Math.round(shiftedLon * 1000) / 1000,
    cellLat: hex.cellLat,
    cellLon: hex.cellLon,
    polygon: hex.vertices,
    blurRadiusKm: _host.CIRCLE_BLUR_RADIUS_KM,
    offsetKm: Math.round(offsetKm * 10) / 10
  };
}
export function getUserExpertRank(catches = []) {
  const list = Array.isArray(catches) ? catches : [];
  const total = list.length;
  if (total === 0) {
    return {
      tier: 'new',
      badge: 'Участник Круга',
      weight: 0.75,
      matchRate: 0,
      totalCatches: 0
    };
  }
  const matched = list.filter(c => c && c.matchedForecast !== false).length;
  const matchRate = Math.round((matched / total) * 100);
  if (total >= 5 && matchRate >= 80) {
    return {
      tier: 'expert',
      badge: `Эксперт Круга (${matchRate}%)`,
      weight: 1.5,
      matchRate,
      totalCatches: total
    };
  }
  if (total >= 2 && matchRate >= 60) {
    return {
      tier: 'angler',
      badge: `Опытный рыбак (${matchRate}%)`,
      weight: 1.0,
      matchRate,
      totalCatches: total
    };
  }
  return {
    tier: 'new',
    badge: `Рыболов (${matchRate}%)`,
    weight: 0.75,
    matchRate,
    totalCatches: total
  };
}
export function evaluateWorkshopRigMatch(rigItem, currentWaterType, currentDepth, currentWaterTemp, currentPress) {
  if (!rigItem) return { isMatch: false, score: 0, reasons: [] };
  let score = 100;
  const reasons = [];
  const rigWT = Number.isFinite(rigItem.tw) ? rigItem.tw : 10;
  const tempMin = Number.isFinite(rigItem.twMin) ? rigItem.twMin : (rigWT - 4.5);
  const tempMax = Number.isFinite(rigItem.twMax) ? rigItem.twMax : (rigWT + 4.5);
  if (currentWaterTemp >= tempMin && currentWaterTemp <= tempMax) {
    reasons.push(`Вода ${currentWaterTemp}°C входит в рабочий коридор (${tempMin.toFixed(0)}..${tempMax.toFixed(0)}°C)`);
  } else {
    const diff = Math.min(Math.abs(currentWaterTemp - tempMin), Math.abs(currentWaterTemp - tempMax));
    score -= Math.min(45, Math.round(diff * 6));
  }
  if (rigItem.wt && rigItem.wt === currentWaterType) {
    reasons.push('Точное совпадение типа водоёма и течения');
  } else {
    score -= 15;
  }
  const rigDepth = Number.isFinite(rigItem.dp) ? rigItem.dp : currentDepth;
  if (Math.abs(rigDepth - currentDepth) <= 2.0) {
    reasons.push(`Близкий горизонт глубины (~${rigDepth} м)`);
  } else {
    score -= 15;
  }
  return {
    isMatch: score >= 65,
    score: Math.max(10, score),
    tempRangeText: `${Math.max(0, Math.round(tempMin))}–${Math.round(tempMax)}°C`,
    reasons
  };
}
/**
 * Ультракомпактный бинарный упаковщик V3 со встроенным 20-битным Рыболовным ID (FP_89AAA001):
 * Фиксированный заголовок 21 байт = 28 символов Base64url (без знаков '='),
 * сохраняет точный ID рыбака (FP_89AAA001) во всех точках Круга, Экипажа, SOS и Мастерской!
 */
export function encodeSharePack(payloadObj) {
  const p = payloadObj || {};
  const ident = _host.getCurrentFisherIdentity();
  const modeCode = p.sos ? 2 : (p.t === 'crew' ? 1 : (p.t === 'workshop' ? 3 : 0));
  const fiIdx = Math.max(0, Math.min(255, FISH_DB.findIndex(f => f.id === p.fi)));
  const wtIdx = Math.max(0, _host.PACK_WATER_KEYS.indexOf(p.wt || 'small_river'));
  const mtIdx = Math.max(0, _host.PACK_METHOD_KEYS.indexOf(p.mt || 'spin_jig'));
  const latVal = modeCode === 3 ? 0 : (Number(p.lat) || 0);
  const lonVal = modeCode === 3 ? 0 : (Number(p.lon) || 0);
  const latInt = Math.max(0, Math.min(1800000, Math.round((latVal + 90) * 10000)));
  const lonInt = Math.max(0, Math.min(3600000, Math.round((lonVal + 180) * 10000)));
  const dpByte = Math.max(0, Math.min(255, Math.round((Number(p.dp) || 2) * 4)));
  const twByte = Math.max(0, Math.min(255, Math.round(((Number(p.tw ?? 10)) + 5) * 6)));
  const prByte = Math.max(0, Math.min(255, Math.round((Number(p.pr) || 754) - 650)));
  const tsRelMin = Math.max(0, Math.floor(((Number(p.ca) || Date.now()) - _host.EPOCH_2024_MS) / 60000)) & 0xffffff;
  const rkFlags = (p.rk === 'expert' ? 2 : (p.rk === 'angler' ? 1 : 0)) + (p.isDemoSeed ? 8 : 0);
  let meta16 = 0;
  if (modeCode === 1) {
    meta16 = _host.computeCrewKeyHash(p.crewKey || p.id || `${latInt}_${lonInt}`);
  } else if (modeCode === 0) {
    meta16 = Math.max(0, Math.min(65535, Math.round((Number(p.kg) || 0) * 100)));
  } else {
    meta16 = _host.computeCrewKeyHash(p.id || `${tsRelMin}`);
  }
  const fid32 = _host.encodeFisherIdTo32Bit(p.fid || ident.fisherId);
  const customNoteClean = p._hasCustomNote ? String(p.nt || '').trim().slice(0, 48) : '';
  const expPrefix = (modeCode === 1 && p.isExpedition && p.expStart && p.expEnd)
    ? `^EXP:${p.expStart}..${p.expEnd}|`
    : '';
  const tailStr = `${expPrefix}${customNoteClean}`;
  const tailBytes = tailStr ? new TextEncoder().encode(tailStr) : new Uint8Array(0);
  const hasTail = tailBytes.length > 0 ? 1 : 0;
  const rawBuf = new Uint8Array(22 + tailBytes.length);
  rawBuf[0] = 0xb3;
  rawBuf[1] = (modeCode & 0x03) | ((rkFlags & 0x0f) << 2) | (hasTail << 6) | 0x80;
  rawBuf[2] = fiIdx & 0xff;
  rawBuf[3] = (wtIdx & 0x07) | ((mtIdx & 0x0f) << 3) | 0x80;
  rawBuf[4] = (latInt >>> 16) & 0xff;
  rawBuf[5] = (latInt >>> 8) & 0xff;
  rawBuf[6] = latInt & 0xff;
  rawBuf[7] = (lonInt >>> 16) & 0xff;
  rawBuf[8] = (lonInt >>> 8) & 0xff;
  rawBuf[9] = lonInt & 0xff;
  rawBuf[10] = dpByte;
  rawBuf[11] = twByte;
  rawBuf[12] = prByte;
  rawBuf[13] = (tsRelMin >>> 16) & 0xff;
  rawBuf[14] = (tsRelMin >>> 8) & 0xff;
  rawBuf[15] = tsRelMin & 0xff;
  rawBuf[16] = (meta16 >>> 8) & 0xff;
  rawBuf[17] = meta16 & 0xff;
  rawBuf[18] = (fid32 >>> 24) & 0x7f;
  rawBuf[19] = (fid32 >>> 16) & 0xff;
  rawBuf[20] = (fid32 >>> 8) & 0xff;
  rawBuf[21] = fid32 & 0xff;
  if (tailBytes.length > 0) {
    rawBuf.set(tailBytes, 22);
  }
  const saltBytes = new TextEncoder().encode(CIPHER_SALT);
  const out = new Uint8Array(rawBuf.length);
  for (let i = 0; i < rawBuf.length; i++) {
    out[i] = rawBuf[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 31) & 0xff);
  }
  let bin = '';
  for (let i = 0; i < out.length; i++) {
    bin += String.fromCharCode(out[i]);
  }
  const b64 = typeof btoa === 'function'
    ? btoa(bin)
    : Buffer.from(out).toString('base64');
  const b64url = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${_host.PACK_PREFIX}${b64url}`;
}
/**
 * Декодирует токен KP1_... (поддерживает V3 с 20-битным ID рыбака, V3 18-байтный, V2 и V1)
 */
export function decodeSharePack(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  const match = trimmed.match(/KP1_[A-Za-z0-9_-]+/);
  const token = match ? match[0] : (trimmed.startsWith(_host.PACK_PREFIX) ? trimmed : null);
  if (!token) return null;
  try {
    const b64url = token.slice(_host.PACK_PREFIX.length);
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    let bytes;
    if (typeof atob === 'function') {
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const saltBytes = new TextEncoder().encode(CIPHER_SALT);
    const plainBytes = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      plainBytes[i] = bytes[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 31) & 0xff);
    }
    if (plainBytes.length >= 18 && plainBytes[0] === 0xb3) {
      const b1 = plainBytes[1];
      const modeCode = b1 & 0x03;
      const rkFlags = (b1 >>> 2) & 0x0f;
      const hasTail = Boolean((b1 >>> 6) & 0x01);
      const hasEmbeddedFid = Boolean((b1 & 0x80) && plainBytes.length >= 21);
      const fiIdx = plainBytes[2];
      const wtIdx = plainBytes[3] & 0x07;
      const mtIdx = (plainBytes[3] >>> 3) & 0x0f;
      const latInt = (plainBytes[4] << 16) | (plainBytes[5] << 8) | plainBytes[6];
      const lonInt = (plainBytes[7] << 16) | (plainBytes[8] << 8) | plainBytes[9];
      const lat = modeCode === 3 ? 0 : Math.round(((latInt / 10000) - 90) * 10000) / 10000;
      const lon = modeCode === 3 ? 0 : Math.round(((lonInt / 10000) - 180) * 10000) / 10000;
      const dp = Math.round((plainBytes[10] / 4) * 10) / 10 || 2.0;
      const tw = Math.round(((plainBytes[11] / 6) - 5) * 10) / 10;
      const pr = plainBytes[12] + 650;
      const tsRelMin = (plainBytes[13] << 16) | (plainBytes[14] << 8) | plainBytes[15];
      const ca = tsRelMin > 0 ? (_host.EPOCH_2024_MS + tsRelMin * 60000) : Date.now();
      const ea = ca + _host.CREW_TTL_MS;
      const meta16 = (plainBytes[16] << 8) | plainBytes[17];
      const is32BitFid = Boolean((plainBytes[3] & 0x80) && plainBytes.length >= 22);
      let fid = 'FP_89AAA001';
      let noteOffset = 18;
      if (hasEmbeddedFid && is32BitFid) {
        const fid32 = (((plainBytes[18] & 0x7f) * 16777216) + (plainBytes[19] << 16) + (plainBytes[20] << 8) + plainBytes[21]) >>> 0;
        fid = _host.decodeFisherIdFrom32Bit(fid32);
        noteOffset = 22;
      } else if (hasEmbeddedFid) {
        const fid20 = ((plainBytes[18] & 0x0f) << 16) | (plainBytes[19] << 8) | plainBytes[20];
        fid = _host.formatFisherIdFrom20Bit(fid20);
        noteOffset = 21;
      }
      let rawTailNote = (hasTail && plainBytes.length > noteOffset)
        ? new TextDecoder().decode(plainBytes.slice(noteOffset)).trim()
        : '';
      let isExpedition = false;
      let expStart = '';
      let expEnd = '';
      const expMatch = rawTailNote.match(/^\^EXP:(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})\|(.*)$/s);
      if (expMatch) {
        isExpedition = true;
        expStart = expMatch[1];
        expEnd = expMatch[2];
        rawTailNote = (expMatch[3] || '').trim();
      }
      const customNote = rawTailNote;
      const fish = FISH_DB[fiIdx] || FISH_DB[0];
      const wt = _host.PACK_WATER_KEYS[wtIdx] || 'small_river';
      const mt = _host.PACK_METHOD_KEYS[mtIdx] || 'spin_jig';
      const prof = WATER_PROFILES[wt] || WATER_PROFILES.small_river;
      const rkNum = rkFlags & 0x03;
      const rk = rkNum === 2 ? 'expert' : (rkNum === 1 ? 'angler' : 'new');
      const rw_w = rk === 'expert' ? 1.5 : (rk === 'angler' ? 1.0 : 0.75);
      const isDemoSeed = Boolean(rkFlags & 0x08);
      const curIdent = _host.getCurrentFisherIdentity();
      const isMyFid = fid === curIdent.fisherId && !isDemoSeed;
      const authorLabel = isMyFid ? curIdent.callsign : `Рыбак ${fid}`;
      let locLabel = 'Точка на воде';
      let waterName = prof.shortName || 'Водоём';
      if (modeCode !== 3 && (lat !== 0 || lon !== 0)) {
        const nearCity = findNearestRussianSettlement(lat, lon);
        if (nearCity) locLabel = nearCity.name;
        const basinCode = detectBasinByCoords(lat, lon);
        const isCoast = isCoastalInBasin(basinCode, lat, lon);
        const nearWaters = getNearestRussianWaters(lat, lon, basinCode, isCoast, 1, 60);
        if (nearWaters && nearWaters.length > 0) {
          waterName = nearWaters[0].name;
        } else {
          waterName = locLabel;
        }
      }
      const iceState = tw <= 1.0 ? 'ice_safe' : 'open_water';
      const seasonalBaits = getSeasonalBaitsForContext(fish, mt, tw, iceState);
      const bt = (seasonalBaits[0] || 'по сезону').split('(')[0].trim();
      const rig = calcDynamicRig(mt, wt, dp, 3, fish, tw, iceState);
      const idPrefix = modeCode === 2 ? 'sos' : (modeCode === 1 ? 'crew' : (modeCode === 3 ? 'ws' : 'cir'));
      const itemId = `${idPrefix}_${tsRelMin.toString(36)}_${fiIdx}_${meta16.toString(16)}`;
      if (modeCode === 2) {
        return {
          t: 'crew',
          sos: true,
          id: itemId,
          did: isMyFid ? curIdent.deviceId : 'ext_v3',
          fid,
          ca,
          ea,
          au: authorLabel,
          rk,
          lb: locLabel,
          wn: waterName,
          wt,
          lat,
          lon,
          dp,
          fi: fish.id,
          fn: fish.name,
          tw,
          pr,
          wnd: 'по метеорадару',
          ice: tw <= 1.0 ? 'Лёд / забереги' : 'Открытая вода',
          nt: customNote || 'Требуется срочная помощь на воде / льду! Проверьте мои координаты',
          isDemoSeed
        };
      }
      if (modeCode === 1) {
        const crewKey = _host.formatCrewKeyFromHash(meta16);
        const effEa = (isExpedition && expEnd) ? _host.calcExpeditionLinkExpiryMs(expEnd) : ea;
        const expLabel = (isExpedition && expStart && expEnd)
          ? `Экспедиция ${crewKey} (${_host.formatExpeditionDateShort(expStart)}–${_host.formatExpeditionDateShort(expEnd)})`
          : `Точка экипажа ${crewKey} (72 ч)`;
        return {
          t: 'crew',
          isExpedition,
          expStart,
          expEnd,
          savedForever: true,
          id: itemId,
          crewKey,
          did: isMyFid ? curIdent.deviceId : 'ext_v3',
          fid,
          ca,
          ea: effEa,
          au: authorLabel,
          rk,
          rw_w,
          lb: locLabel,
          wn: waterName,
          wt,
          lat,
          lon,
          dp,
          fi: fish.id,
          fn: fish.name,
          mt,
          bt,
          tw,
          pr,
          nt: customNote || expLabel,
          isDemoSeed
        };
      }
      if (modeCode === 3) {
        const flowLabel = prof.flow >= 1.8 ? 'быстрое течение' : (prof.flow >= 1.1 ? 'умеренное течение' : 'стоячая вода');
        const twMin = Math.max(0.2, Math.round((tw - 3.5) * 10) / 10);
        const twMax = Math.min(28.0, Math.round((tw + 3.5) * 10) / 10);
        return {
          t: 'workshop',
          id: itemId,
          did: isMyFid ? curIdent.deviceId : 'ext_v3',
          fid,
          ca,
          au: authorLabel,
          rk,
          fi: fish.id,
          fn: fish.name,
          wt,
          fl: flowLabel,
          dp,
          mt,
          bt,
          rw: rig.weight,
          rl: rig.line,
          rt: rig.tactic,
          tw,
          twMin,
          twMax,
          pr,
          nt: customNote || `Рабочий монтаж на ${fish.name} (${flowLabel}, вода ${twMin}..${twMax}°C)`,
          isDemoSeed
        };
      }
      const hex = computeHexPolygonForCircle(lat, lon, _host.CIRCLE_BLUR_RADIUS_KM, itemId);
      return {
        t: 'circle',
        id: itemId,
        did: isMyFid ? curIdent.deviceId : 'ext_v3',
        fid,
        ca,
        au: authorLabel,
        rk,
        rw_w,
        lb: locLabel,
        wn: waterName,
        wt,
        lat: hex.cellLat,
        lon: hex.cellLon,
        br: _host.CIRCLE_BLUR_RADIUS_KM,
        poly: hex.vertices,
        dp,
        fi: fish.id,
        fn: fish.name,
        kg: Math.round((meta16 / 100) * 10) / 10,
        mt,
        bt,
        tw,
        pr,
        nt: customNote || `Разведка Круга: ${fish.name}`,
        isDemoSeed
      };
    }
    const jsonStr = new TextDecoder().decode(plainBytes);
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.t === 'crew' && !parsed.sos && !parsed.crewKey) {
      parsed.crewKey = _host.formatCrewKeyFromHash(_host.computeCrewKeyHash(parsed.id || 'crew'));
    }
    if (!parsed.fid) {
      parsed.fid = _host.formatFisherIdFrom20Bit(fnv1a32(parsed.did || parsed.au || parsed.id || 'ext'));
    }
    return parsed;
  } catch (e) {
    return null;
  }
}
/**
 * Создаёт зашифрованный пакет и лаконичное сообщение для Telegram с автопривязкой ID рыбака (FP_89AAA001)
 */
export function createSharePackFromContext(mode = 'circle', customNote = '', overrideCatch = null, customCrewKey = '', expeditionOpts = null) {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === (overrideCatch?.fishId || s.fishId)) || FISH_DB[0];
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const rig = calcDynamicRig(s.method, s.water, s.depth, day.windMax || 3, fish, day.waterTemp ?? 10, day.iceState || s.iceState);
  const ident = _host.getCurrentFisherIdentity(s);
  const author = ident.callsign;
  const deviceId = ident.deviceId;
  const expertInfo = getUserExpertRank(s.catches || []);
  const now = Date.now();
  const waterName = overrideCatch?.locLabel || s.selectedWaterName || prof.shortName || s.locLabel;
  const cleanNote = (customNote || '').trim();
  const locDisplay = (waterName && waterName !== s.locLabel) ? `${s.locLabel} (${waterName})` : s.locLabel;
  const shortBait = (overrideCatch?.bait || s.selectedBait || 'по сезону').split('(')[0].trim();
  const shortRigWeight = (rig.weight || 'Оснастка').split(',')[0].trim();
  if (mode === 'sos') {
    const expiresAt = now + _host.CREW_TTL_MS;
    const sosReasonText = cleanNote || 'Требуется срочная помощь на воде / льду!';
    const packObj = {
      t: 'crew',
      sos: true,
      id: 'sos_' + now.toString(36),
      did: deviceId,
      fid: ident.fisherId,
      ca: now,
      ea: expiresAt,
      au: author,
      rk: expertInfo.tier,
      lb: s.locLabel,
      wn: waterName,
      wt: s.water,
      lat: Math.round(s.lat * 10000) / 10000,
      lon: Math.round(s.lon * 10000) / 10000,
      dp: s.depth,
      fi: fish.id,
      fn: 'СИГНАЛ SOS',
      tw: day.waterTemp ?? 4,
      pr: day.pressAvg ?? 754,
      nt: sosReasonText,
      _hasCustomNote: Boolean(cleanNote)
    };
    const token = encodeSharePack(packObj);
    const _decCanonical = decodeSharePack(token);
    if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
    const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
    const summaryText =
      'СИГНАЛ SOS НА ВОДЕ • Клёв ПРО\n' +
      'Ориентир: ' + locDisplay + '\n' +
      'Точные координаты GPS: ' + packObj.lat.toFixed(4) + '°N, ' + packObj.lon.toFixed(4) + '°E\n' +
      'Причина SOS: ' + sosReasonText + '\n' +
      'Отправитель: ' + author + ' (' + ident.fisherId + ') • Экстренная служба: 112';
    return { mode: 'sos', packObj, token, webUrl, tgMiniAppUrl, summaryText };
  }
  if (mode === 'crew') {
    const isExpedition = Boolean(expeditionOpts && expeditionOpts.isExpedition && expeditionOpts.expStart && expeditionOpts.expEnd);
    const expStart = isExpedition ? String(expeditionOpts.expStart).trim() : '';
    const expEnd = isExpedition ? String(expeditionOpts.expEnd).trim() : '';
    const expiresAt = isExpedition ? _host.calcExpeditionLinkExpiryMs(expEnd) : (now + _host.CREW_TTL_MS);
    const crewKey = customCrewKey ? (_host.normalizeCrewSecretKey(customCrewKey) || _host.generateRandomCrewSecretKey(customCrewKey)) : _host.generateRandomCrewSecretKey();
    const defaultCrewNote = isExpedition
      ? `Экспедиция ${crewKey} (${_host.formatExpeditionDateShort(expStart)}–${_host.formatExpeditionDateShort(expEnd)})`
      : `Точка сбора экипажа ${crewKey} (72 ч)`;
    const packObj = {
      t: 'crew',
      isExpedition,
      expStart,
      expEnd,
      savedForever: true,
      id: `crew_${now.toString(36)}`,
      crewKey,
      did: deviceId,
      fid: ident.fisherId,
      ca: now,
      ea: expiresAt,
      au: author,
      rk: expertInfo.tier,
      rw_w: expertInfo.weight,
      lb: s.locLabel,
      wn: waterName,
      wt: s.water,
      lat: Math.round(s.lat * 10000) / 10000,
      lon: Math.round(s.lon * 10000) / 10000,
      dp: s.depth,
      fi: fish.id,
      fn: fish.name,
      mt: s.method,
      bt: shortBait,
      tw: day.waterTemp ?? 10,
      pr: day.pressAvg ?? 754,
      nt: cleanNote || defaultCrewNote,
      _hasCustomNote: Boolean(cleanNote)
    };
    const token = encodeSharePack(packObj);
    const _decCanonical = decodeSharePack(token);
    if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
    const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
    const headerTitle = isExpedition
      ? `ЭКСПЕДИЦИЯ (${_host.formatExpeditionDateShort(expStart)}–${_host.formatExpeditionDateShort(expEnd)} • Ключ ${crewKey})`
      : `ЭКИПАЖ (72 ч • Ключ ${crewKey})`;
    const summaryText =
      headerTitle + ' • Клёв ПРО\n' +
      'Водоём: ' + locDisplay + ' (~' + s.depth.toFixed(1) + ' м) • От: ' + author + '\n' +
      'Рыба: ' + fish.name + ' • Вода ~' + packObj.tw + '°C • Снасть: ' + shortRigWeight + ' (' + shortBait + ')' +
      (cleanNote ? ('\nЗаметка: ' + cleanNote) : '');
    return { mode, packObj, token, webUrl, tgMiniAppUrl, summaryText };
  }
  if (mode === 'workshop') {
    const curWT = day.waterTemp ?? 10;
    const curP = day.pressAvg ?? 754;
    const flowLabel = prof.flow >= 1.8 ? 'быстрое течение' : (prof.flow >= 1.1 ? 'умеренное течение' : 'стоячая вода');
    const twMin = Math.max(0.2, Math.round((curWT - 3.5) * 10) / 10);
    const twMax = Math.min(28.0, Math.round((curWT + 3.5) * 10) / 10);
    const packObj = {
      t: 'workshop',
      id: `ws_${now.toString(36)}`,
      did: deviceId,
      fid: ident.fisherId,
      ca: now,
      au: author,
      rk: expertInfo.tier,
      fi: fish.id,
      fn: fish.name,
      wt: s.water,
      fl: flowLabel,
      dp: s.depth,
      mt: s.method,
      bt: shortBait,
      rw: rig.weight,
      rl: rig.line,
      rt: rig.tactic,
      tw: curWT,
      twMin,
      twMax,
      pr: curP,
      nt: cleanNote || `Рабочий монтаж на ${fish.name} (${flowLabel}, вода ${twMin}..${twMax}°C)`,
      _hasCustomNote: Boolean(cleanNote)
    };
    const token = encodeSharePack(packObj);
    const _decCanonical = decodeSharePack(token);
    if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
    const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
    const summaryText =
      'МАСТЕРСКАЯ СНАСТЕЙ • Клёв ПРО\n' +
      'Рыба: ' + fish.name + ' • ' + prof.shortName + ' (~' + s.depth.toFixed(1) + ' м, вода ' + twMin + '–' + twMax + '°C)\n' +
      'Оснастка: ' + shortRigWeight + ' • Приманка: ' + shortBait + ' • От: ' + author +
      (cleanNote ? ('\nЗаметка: ' + cleanNote) : '');
    return { mode, packObj, token, webUrl, tgMiniAppUrl, summaryText };
  }
  const baseLat = overrideCatch?.lat ?? s.lat;
  const baseLon = overrideCatch?.lon ?? s.lon;
  const blurred = blurCoordsForCircle(baseLat, baseLon, `${now}_${fish.id}`);
  const packObj = {
    t: 'circle',
    id: `cir_${now.toString(36)}`,
    did: deviceId,
    fid: ident.fisherId,
    ca: now,
    au: author,
    rk: expertInfo.tier,
    rw_w: expertInfo.weight,
    lb: s.locLabel,
    wn: waterName,
    wt: overrideCatch?.water || s.water,
    lat: blurred.cellLat,
    lon: blurred.cellLon,
    br: blurred.blurRadiusKm,
    poly: blurred.polygon,
    dp: overrideCatch?.depth ?? s.depth,
    fi: fish.id,
    fn: fish.name,
    kg: overrideCatch?.weightKg || 0,
    mt: overrideCatch?.method || s.method,
    bt: shortBait,
    tw: overrideCatch?.waterTemp ?? day.waterTemp ?? 10,
    pr: overrideCatch?.press ?? day.pressAvg ?? 754,
    ph: overrideCatch?.photoHash || '',
    nt: cleanNote || (overrideCatch ? `Поимка: ${fish.name} (${overrideCatch.weightKg || 0.8} кг)` : `Разведка Круга: ${fish.name}`),
    _hasCustomNote: Boolean(cleanNote)
  };
  const token = encodeSharePack(packObj);
  const _decCanonical = decodeSharePack(token);
  if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
  const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
  const summaryText =
    'СВОДКА В КРУГ (±5 км) • Клёв ПРО\n' +
    'Сектор: ' + locDisplay + ' (~' + packObj.dp + ' м) • От: ' + author + '\n' +
    'Рыба: ' + fish.name + (packObj.kg ? (' (' + packObj.kg + ' кг)') : '') + ' • Вода ~' + packObj.tw + '°C • Приманка: ' + shortBait +
    (cleanNote ? ('\nЗаметка: ' + cleanNote) : '');
  return { mode: 'circle', packObj, token, webUrl, tgMiniAppUrl, summaryText };
}
export function purgeExpiredCircleItems(items = []) {
  const now = Date.now();
  const blockedFidsSet = new Set(getBlockedFisherIds());
  const reportedIdsSet = new Set(getReportedUgcIds());
  const valid = (Array.isArray(items) ? items : []).filter(item => {
    if (!item) return false;
    const itemId = String(item.id || '').trim();
    if (itemId && reportedIdsSet.has(itemId)) return false;
    const itemAuthorId = String(item.fid || item.authorId || item.fisherId || '').trim().toUpperCase();
    if (itemAuthorId && blockedFidsSet.has(itemAuthorId)) return false;
    // Сигналы SOS истекают через 72 часа, а точки Экипажей и Экспедиций (item.t === 'crew' && !item.sos) сохраняются у пользователей НАВСЕГДА!
    if (item.t === 'crew' && item.sos && Number.isFinite(item.ea) && item.ea < now) {
      return false;
    }
    if (item.t === 'circle' && !item.isDemoSeed && getCircleHexDecayState(item, now).expired) {
      return false;
    }
    return true;
  });
  const seenIds = new Set();
  const seenRecentTwin = [];
  const result = [];
  for (const it of valid) {
    if (it.id) {
      if (seenIds.has(it.id)) continue;
      seenIds.add(it.id);
    }
    const fidKey = String(it.fid || it.did || '').toUpperCase();
    const tKey = String(it.t || 'circle');
    const fiKey = String(it.fi || '');
    const caVal = Number(it.ca) || 0;
    if (fidKey && caVal > 0) {
      const isTwin = seenRecentTwin.some(prev =>
        prev.fidKey === fidKey &&
        prev.tKey === tKey &&
        prev.fiKey === fiKey &&
        Boolean(prev.sos) === Boolean(it.sos) &&
        Math.abs(prev.caVal - caVal) < 90000
      );
      if (isTwin) continue;
      seenRecentTwin.push({ fidKey, tKey, fiKey, sos: it.sos, caVal });
    }
    result.push(it);
  }
  return result;
}
async function _persistCrewPointForeverToSpots(item) {
  if (!item || item.t !== 'crew' || item.sos) return;
  try {
    const spotId = `crew_forever_${item.id || Date.now().toString(36)}`;
    const prefixLabel = item.isExpedition && item.expStart && item.expEnd
      ? `Экспедиция ${item.crewKey || ''} (${_host.formatExpeditionDateShort(item.expStart)}–${_host.formatExpeditionDateShort(item.expEnd)})`
      : `Экипаж ${item.crewKey || ''}`;
    const spotObj = {
      id: spotId,
      name: `${prefixLabel}: ${item.wn || item.lb || 'Точка'} (${item.fn || 'Рыба'})`,
      category: 'camp',
      lat: Number(item.lat) || Number(store.getState()?.lat) || 55.7558,
      lon: Number(item.lon) || Number(store.getState()?.lon) || 37.6173,
      basinCode: detectBasinByCoords(Number(item.lat) || Number(store.getState()?.lat) || 55.7558, Number(item.lon) || Number(store.getState()?.lon) || 37.6173),
      water: item.wt || 'small_river',
      selectedWaterName: item.wn || item.lb || '',
      depth: Number(item.dp) || 2.5,
      fid: item.fid || '',
      au: item.au || '',
      crewKey: item.crewKey || '',
      isExpedition: Boolean(item.isExpedition),
      expStart: item.expStart || '',
      expEnd: item.expEnd || '',
      savedForever: true,
      visibility: 'crew_forever',
      createdAt: new Date(Number(item.ca) || Date.now()).toISOString()
    };
    await storage.putToStore('spots', spotObj);
    const allSpots = await storage.getAllFromStore('spots');
    store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpots });
  } catch (e) {}
}
function saveOwnSharePackLocally(finalPack, showFeedbackToast = false) {
  if (!finalPack || !finalPack.packObj) return null;
  const s = store.getState();
  const now = Date.now();
  const item = {
    ...finalPack.packObj,
    packToken: finalPack.token || '',
    offlinePending: true,
    publishedAt: now,
    importedAt: 0
  };
  if (item.t === 'crew' && !item.sos && item.crewKey) {
    item.savedForever = true;
    store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: item.crewKey });
    _persistCrewPointForeverToSpots(item);
  }
  if (item.id) {
    _host._recentlyPublishedLocalIds.set(item.id, now);
    _host._explicitlyDeletedLocalIds.delete(item.id);
  }
  const existing = purgeExpiredCircleItems(s.circleItems || []);
  const filtered = existing.filter(x => {
    if (!x) return false;
    if (x.id === item.id) return false;
    const sameAuthor = String(x.fid || '').toUpperCase() === String(item.fid || '').toUpperCase();
    if (sameAuthor && x.t === item.t && x.fi === item.fi && Math.abs((Number(x.ca) || 0) - (Number(item.ca) || now)) < 90000) {
      return false;
    }
    return true;
  });
  const updated = [item, ...filtered].slice(0, 80);
  _host.commitCircleItems(updated, 'publish');
  _host.syncCircleNavBadge();
  syncToTelegramCloud('klev_circle_v2', updated.slice(0, 8));
  if (showFeedbackToast) {
    const label = item.sos
      ? 'Сигнал SOS опубликован в Круге и отправлен на сервер!'
      : (item.t === 'crew'
          ? `Точка Экипажа (${item.crewKey}) опубликована!`
          : `Сводка по виду «${item.fn}» (${item.wn || item.lb}) опубликована в Круге!`);
    showToast(label, 'good');
  }
  return item;
}

// ── Модалки шаринга, импорта пакетов и добавления тематических точек ──

export function openShareCatchToChatModal(preselectedCatch = null) {
  if (!_host.requireRegisteredFisherId('отправки улова в чат')) return;
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  const catches = Array.isArray(s.catches) ? s.catches : [];
  const allItems = purgeExpiredCircleItems(s.circleItems || []);
  const visibleCrews = allItems.filter(x => x.t === 'crew' && !x.sos && canUserAccessCrewItem(x, s));
  const crewKeysSet = new Set([
    ...ident.unlockedCrewKeys.map(k => String(k).toUpperCase()),
    ...visibleCrews.map(c => String(c.crewKey || '').toUpperCase()).filter(Boolean)
  ]);
  if (crewKeysSet.size === 0) {
    const defHash = _host.computeCrewKeyHash(`${s.lat.toFixed(2)}_${s.lon.toFixed(2)}_${ident.fisherId}`);
    crewKeysSet.add(_host.formatCrewKeyFromHash(defHash));
  }
  const channels = [];
  for (const k of crewKeysSet) {
    const cItem = visibleCrews.find(c => String(c.crewKey || '').toUpperCase() === k);
    channels.push({
      channelId: `crew:${k}`,
      label: `Чат Экипажа ${k}${cItem ? ` (${cItem.wn || cItem.lb})` : ''}`,
      crewKey: k
    });
  }
  for (const m of (s.chatMessages || [])) {
    if (!m || !String(m.channelId || '').startsWith('dm:')) continue;
    if (!channels.some(c => c.channelId === m.channelId)) {
      const peerId = m.senderId === ident.fisherId ? (m.peerId || 'FP_89VIP089') : m.senderId;
      const peerName = m.senderId === ident.fisherId ? (m.peerName || peerId) : (m.senderName || peerId);
      channels.push({
        channelId: m.channelId,
        label: `Личный чат: ${peerName} (${peerId})`,
        peerId,
        peerName
      });
    }
  }
  const defaultChanId = _host.activeChatChannelId || channels[0]?.channelId || '';
  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:9px 11px;background:rgba(16,185,129,0.12);border:1px solid var(--good);border-radius:var(--r-sm);font-size:var(--fs-xs);line-height:1.42;">
        <b>Поделиться уловом в зашифрованном чате:</b> напарники увидят карточку вашего трофея (рыба, вес, наживка, температура воды, давление) и смогут в 1 касание открыть сектор поимки на карте!
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">1. ВЫБЕРИТЕ УЛОВ ДЛЯ ОТПРАВКИ:</label>
        <select id="scCatchSelect" style="width:100%;">
          ${preselectedCatch ? `
            <option value="${escapeHtml(preselectedCatch.id)}" selected>
 ${escapeHtml(preselectedCatch.fishName)} ${preselectedCatch.weightKg ? `• ${escapeHtml(preselectedCatch.weightKg)} кг` : ''} (${escapeHtml(preselectedCatch.dateLabel || 'Сегодня')}, ${escapeHtml(preselectedCatch.locLabel || s.locLabel)})
 </option>
          ` : ''}
          ${catches.filter(c => !preselectedCatch || c.id !== preselectedCatch.id).map(c => `
            <option value="${escapeHtml(c.id)}">
 ${escapeHtml(c.fishName)} ${c.weightKg ? `• ${escapeHtml(c.weightKg)} кг` : ''} (${escapeHtml(c.dateLabel || c.date)}, ${escapeHtml(c.locLabel || s.locLabel)})
 </option>
          `).join('')}
          <option value="__current_spot__" ${(!preselectedCatch && catches.length === 0) ? 'selected' : ''}>
 Текущая рыба и точка с экрана (${escapeHtml((FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0]).name)} • ${escapeHtml(s.locLabel)})
 </option>
        </select>
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">2. КУДА ОТПРАВИТЬ (ЭКИПАЖ ИЛИ ЛИЧНЫЙ ЧАТ ПО ID):</label>
        <select id="scChannelSelect" style="width:100%;">
          ${channels.map(ch => `
            <option value="${escapeHtml(ch.channelId)}" ${ch.channelId === defaultChanId ? 'selected' : ''}>${escapeHtml(String(ch.label || '').replace(/<[^>]+>/g, '').trim())}</option>
          `).join('')}
          <option value="__new_dm__"> Ввести ID рыбака (FP_89AAA001) для личного чата...</option>
        </select>
        <input type="text" id="scCustomPeerIdInput" class="input" placeholder="Введите ID рыбака (напр. FP_89VIP089)..." style="display:none;margin-top:6px;text-transform:uppercase;">
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">3. КОММЕНТАРИЙ К УЛОВУ (ПО ЖЕЛАНИЮ):</label>
        <input type="text" id="scCommentInput" class="input" maxlength="80" placeholder="Например: Взяла на бровке 3.5 м с утра на паузе!">
      </div>
      <div style="margin-top:4px;">
        <button type="button" class="btn btn-accent" id="scSendTelegramDirectBtn" style="width:100%;min-height:44px;">В Telegram</button>
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="scConfirmSendChatBtn" style="min-height:44px;font-weight:900;">В чат</button>
  `;
  openModal('Поделиться уловом в чате', html, (bodyEl, footerEl) => {
    const chanSel = bodyEl.querySelector('#scChannelSelect');
    const peerInp = bodyEl.querySelector('#scCustomPeerIdInput');
    if (chanSel && peerInp) {
      chanSel.addEventListener('change', () => {
        peerInp.style.display = chanSel.value === '__new_dm__' ? 'block' : 'none';
      });
    }
    const buildCatchChatPayload = () => {
      const chosenCatchId = bodyEl.querySelector('#scCatchSelect')?.value || '';
      const comment = (bodyEl.querySelector('#scCommentInput')?.value || '').trim();
      const targetCatch = chosenCatchId === '__current_spot__'
        ? null
        : ((preselectedCatch && preselectedCatch.id === chosenCatchId) ? preselectedCatch : catches.find(x => x.id === chosenCatchId));
      const sharePack = createSharePackFromContext('circle', comment, targetCatch || null);
      const fishName = targetCatch?.fishName || sharePack.packObj.fn || 'Рыба';
      const weightStr = targetCatch?.weightKg ? `${targetCatch.weightKg} кг` : '';
      const lenStr = targetCatch?.lengthCm ? `${targetCatch.lengthCm} см` : '';
      const trophyMeta = [weightStr, lenStr].filter(Boolean).join(', ');
      const baitStr = targetCatch?.bait || sharePack.packObj.bt || 'по сезону';
      const spotStr = targetCatch?.locLabel || `${s.locLabel} (${sharePack.packObj.wn || ''})`;
      const waterTemp = targetCatch?.waterTemp ?? sharePack.packObj.tw ?? 10;
      const press = targetCatch?.press ?? sharePack.packObj.pr ?? 754;
      const chatText =
        'УЛОВ: ' + fishName + (trophyMeta ? (' (' + trophyMeta + ')') : '') + '\n' +
        'Водоём: ' + spotStr + ' • Глубина ~' + (targetCatch?.depth ?? s.depth) + ' м\n' +
        'Приманка: ' + baitStr + ' • Вода ' + waterTemp + '°C • ' + press + ' мм\n' +
        'Рыбак: ' + ident.callsign +
        (comment ? ('\nЗаметка: ' + comment) : '') +
        '\nКод точки: ' + sharePack.token;
      return {
        chatText,
        sharePack,
        catchMeta: {
          fishName,
          weightKg: targetCatch?.weightKg || 0,
          lengthCm: targetCatch?.lengthCm || 0,
          bait: baitStr,
          spot: spotStr,
          token: sharePack.token,
          webUrl: sharePack.webUrl,
          fisherId: ident.fisherId
        }
      };
    };
    (footerEl?.querySelector('#scConfirmSendChatBtn') || bodyEl.querySelector('#scConfirmSendChatBtn'))?.addEventListener('click', async () => {
      const { chatText, sharePack, catchMeta } = buildCatchChatPayload();
      let targetChannelId = chanSel?.value || defaultChanId;
      let crewKey = '';
      let peerId = '';
      if (targetChannelId === '__new_dm__') {
        const rawPeer = (peerInp?.value || '').trim().toUpperCase();
        if (!rawPeer) {
          showToast('Введите ID рыбака (например: FP_89VIP089)', 'warn');
          return;
        }
        peerId = _host.normalizeFisherId(rawPeer, _host.resolveRussianRegionCode(s));
        targetChannelId = `dm:${[ident.fisherId, peerId].sort().join(':')}`;
      } else if (targetChannelId.startsWith('crew:')) {
        crewKey = targetChannelId.replace(/^crew:/, '');
        store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: crewKey });
      } else if (targetChannelId.startsWith('dm:')) {
        const parts = targetChannelId.replace(/^dm:/, '').split(':');
        peerId = parts.find(p => p !== ident.fisherId) || parts[0] || '';
      }
      // Отправка карточки улова в чат НЕ создаёт и НЕ публикует точку в общий «Круг»
      _host.activeChatChannelId = targetChannelId;
      await _host.sendFishermanChatMessage({
        channelId: targetChannelId,
        text: chatText,
        crewKey,
        peerId,
        catchMeta
      });
      closeModal();
      router.navigate('chats');
      _host.renderChatsSection();
      showToast('Карточка улова отправлена в чат (без публикации в Круг)', 'good');
    });
    bodyEl.querySelector('#scSendTelegramDirectBtn')?.addEventListener('click', async () => {
      const { sharePack } = buildCatchChatPayload();
      closeModal();
      shareToTelegramChat(sharePack.webUrl, sharePack.summaryText);
    });
  }, true, { footerHtml });
}
export async function importSharePackToken(rawInput, silent = false, unlockCrewOnImport = true) {
  const str = String(rawInput || '').trim();
  const e2eMatch = str.match(/KPE2E_[A-Za-z0-9_-]+/);
  if (e2eMatch) {
    const s = store.getState();
    const ident = _host.getCurrentFisherIdentity(s);
    const candidateKeys = [
      ...ident.unlockedCrewKeys,
      ...(s.circleItems || []).map(x => x.crewKey).filter(Boolean)
    ];
    for (const k of candidateKeys) {
      const decMsg = decryptChatPayload(e2eMatch[0], k);
      if (decMsg && decMsg.id && decMsg.text) {
        _host.appendIncomingChatMessage(decMsg, !silent);
        if (!silent) showToast(` Зашифрованное сообщение Экипажа (${k}) расшифровано и сохранено!`, 'good');
        return decMsg;
      }
    }
  }
  const decoded = decodeSharePack(str);
  if (!decoded) {
    if (!silent) showToast(' Не удалось распознать код пакета «Клёв ПРО: Круг». Проверьте ссылку #p=KP1_...', 'bad');
    return null;
  }
  const now = Date.now();
  if (decoded.t === 'crew' && Number.isFinite(decoded.ea) && decoded.ea < now) {
    const expMsg = decoded.isExpedition && decoded.expEnd
      ? ` Срок действия ссылки на экспедицию истёк (00:01 после ${_host.formatExpeditionDateShort(decoded.expEnd)}).`
      : ' Срок действия ссылки на экипаж (72 часа) истёк.';
    if (!silent) showToast(expMsg, 'warn');
    return null;
  }
  if (decoded.t === 'circle' && Number.isFinite(decoded.lat) && Number.isFinite(decoded.lon)) {
    const effR = getEffectiveCircleRadiusKm(decoded, now);
    const hex = computeHexPolygonForCircle(decoded.lat, decoded.lon, effR, decoded.id || 'cir');
    decoded.lat = hex.cellLat;
    decoded.lon = hex.cellLon;
    decoded.poly = hex.vertices;
  }
  if (decoded.t === 'crew' && !decoded.sos) {
    decoded.savedForever = true;
    if (decoded.crewKey && unlockCrewOnImport) {
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: decoded.crewKey });
    }
    _persistCrewPointForeverToSpots(decoded);
  }
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  if (!decoded.fid) {
    decoded.fid = ident.fisherId;
  }
  const existing = purgeExpiredCircleItems(s.circleItems || []);
  const isNewItem = !existing.some(x => x.id === decoded.id);
  const filtered = existing.filter(x => x.id !== decoded.id);
  const isMine = _host.isCircleItemMine(decoded, s) && !decoded.isDemoSeed;
  if (isMine && decoded.id) {
    _host._recentlyPublishedLocalIds.set(decoded.id, now);
    _host._explicitlyDeletedLocalIds.delete(decoded.id);
  }
  const updated = [{
    ...decoded,
    packToken: str.startsWith(_host.PACK_PREFIX) ? str : (decoded.packToken || ''),
    offlinePending: isMine ? true : false,
    publishedAt: isMine ? now : 0,
    importedAt: isMine ? 0 : now
  }, ...filtered].slice(0, 80);
  _host.commitCircleItems(updated, 'publish');
  syncToTelegramCloud('klev_circle_v2', updated.slice(0, 8));
  const isExternal = !isMine || decoded.isDemoSeed;
  if (isNewItem && isExternal) {
    const distKm = (Number.isFinite(decoded.lat) && Number.isFinite(decoded.lon))
      ? calcGeoDistanceKm(s.lat, s.lon, decoded.lat, decoded.lon)
      : 0;
    const maxRadius = s.waterRadiusKm || 50;
    if (decoded.sos) {
      _host.pushAppNotification({
        category: 'sos',
        title: `СИГНАЛ SOS НА ВОДЕ (${decoded.wn || decoded.lb})`,
        body: `Координаты: ${Number(decoded.lat).toFixed(4)}°N, ${Number(decoded.lon).toFixed(4)}°E • От ${decoded.fid || decoded.au}`,
        subTab: 'radar',
        itemId: decoded.id || '',
        lat: decoded.lat,
        lon: decoded.lon,
        silentToast: !silent
      });
    } else if (decoded.t === 'crew' && canUserAccessCrewItem(decoded, store.getState())) {
      _host.pushAppNotification({
        category: 'crew',
        title: `Новая точка Экипажа (${decoded.crewKey || '72ч'})`,
        body: `${decoded.wn || decoded.lb}: ${decoded.fn} (~${decoded.dp} м) • От ${decoded.fid}`,
        subTab: 'radar',
        itemId: decoded.id || '',
        lat: decoded.lat,
        lon: decoded.lon,
        silentToast: !silent
      });
    } else if (decoded.t === 'circle' && distKm <= Math.max(120, maxRadius)) {
      _host.pushAppNotification({
        category: 'circle',
        title: `Сводка Круга рядом (${Math.round(distKm)} км)`,
        body: `${decoded.wn || decoded.lb}: ${decoded.fn} на «${decoded.bt || 'по сезону'}» • ${decoded.fid}`,
        subTab: 'radar',
        itemId: decoded.id || '',
        lat: decoded.lat,
        lon: decoded.lon,
        silentToast: !silent
      });
    } else if (decoded.t === 'workshop') {
      _host.pushAppNotification({
        category: 'workshop',
        title: `Новая оснастка в Мастерской`,
        body: `${decoded.fn}: ${decoded.rw || 'монтаж'} (${decoded.bt || 'приманка'}) • ${decoded.fid}`,
        subTab: 'radar',
        silentToast: !silent
      });
    }
  }
  triggerHaptic('success');
  if (!silent) {
    const typeLabel = decoded.sos
      ? `Сигнал SOS: ${decoded.wn || decoded.lb}`
      : (decoded.t === 'crew'
          ? `Точка Экипажа (${decoded.crewKey || '72ч'}): ${decoded.wn || decoded.lb}`
          : (decoded.t === 'workshop'
              ? `Снасть Мастерской: ${decoded.fn}`
              : `Сводка Круга (±${getEffectiveCircleRadiusKm(decoded, now)} км): ${decoded.fn}`));
    showToast(` Добавлено: ${typeLabel} ( ${decoded.fid})`, 'good');
  }
  return decoded;
}
export function evaluateCircleFieldConfirmation(fish, lat, lon, circleItems = [], catches = []) {
  const now = Date.now();
  const maxAgeMs = 72 * 3600 * 1000;
  const radiusKm = 35;
  const s = store.getState();
  const validExternalCircle = purgeExpiredCircleItems(circleItems).filter(item => {
    if (isCircleItemHidden(item, s)) return false;
    if (item.t !== 'circle' && item.t !== 'crew') return false;
    if (item.t === 'crew' && !canUserAccessCrewItem(item, s)) return false;
    if (!Number.isFinite(item.lat) || !Number.isFinite(item.lon)) return false;
    const ageMs = Math.max(0, now - (item.ca || now));
    if (ageMs > maxAgeMs) return false;
    if (_host.isCircleItemMine(item, s)) return false;
    return calcGeoDistanceKm(lat, lon, item.lat, item.lon) <= radiusKm;
  });
  const matchingSpeciesCircle = validExternalCircle.filter(item => item.fi === fish?.id);
  const kAnonReady = validExternalCircle.length >= _host.REGIONAL_K_ANONYMITY_THRESHOLD;
  if (matchingSpeciesCircle.length === 0 && validExternalCircle.length === 0) {
    return {
      hasSignal: false,
      val: 0,
      kAnonCount: 0,
      kAnonReady: false,
      note: 'Полевые сводки Круга: нет внешних сигналов от других участников в радиусе 35 км за 72 ч',
      commentary: 'Независимых отчётов от других участников вашего Круга в радиусе 35 км за последние 72 ч пока нет (ваши собственные точки и уловы учитываются отдельно без петли самоподтверждения).'
    };
  }
  if (matchingSpeciesCircle.length > 0) {
    let weightedSum = 0;
    let expertCount = 0;
    for (const item of matchingSpeciesCircle) {
      const ageHours = Math.max(0, Math.min(72, (now - (item.ca || now)) / 3600000));
      const timeDecay = 1.0 - (ageHours / 72) * 0.7;
      const authorWeight = Number.isFinite(item.rw_w) ? item.rw_w : (item.rk === 'expert' ? 1.5 : 1.0);
      if (item.rk === 'expert') expertCount++;
      weightedSum += 3.8 * timeDecay * authorWeight;
    }
    const boost = Math.max(2, Math.min(10, Math.round(weightedSum)));
    const bestBait = matchingSpeciesCircle[0]?.bt || 'по сезону';
    const authors = Array.from(new Set(matchingSpeciesCircle.map(x => x.fid || x.au).filter(Boolean))).slice(0, 2).join(', ');
    const expertBadgeNote = expertCount > 0 ? `, из них ${expertCount} от Экспертов` : '';
    return {
      hasSignal: true,
      val: boost,
      kAnonCount: validExternalCircle.length,
      kAnonReady,
      note: `Полевое подтверждение Круга: +${boost}% (${matchingSpeciesCircle.length} независ. отч. за 72ч${expertBadgeNote}, лимит ±10%)`,
      commentary: `За последние 72 ч в радиусе 35 км получено ${matchingSpeciesCircle.length} независимых подтверждений по виду «${fish.name}»${authors ? ` (от: ${authors}${expertBadgeNote})` : ''}. Лучшая приманка на воде: «${bestBait}» (+${boost}% из макс. 10%).`
    };
  }
  const otherFishNames = Array.from(new Set(validExternalCircle.map(x => x.fn).filter(Boolean))).slice(0, 2).join(', ');
  return {
    hasSignal: true,
    val: +2,
    kAnonCount: validExternalCircle.length,
    kAnonReady,
    note: `Активность в секторе Круга (+2%, клюёт: ${otherFishNames || 'соседние виды'})`,
    commentary: `В радиусе 35 км есть свежие независимые сигналы Круга по соседним видам (${otherFishNames}), общая кормовая активность водоёма подтверждена.`
  };
}
export function openAddThematicMapPointModal(initialCat = 'slip', explicitCoords = null) {
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  const targetLat = Number.isFinite(Number(explicitCoords?.lat)) ? Number(explicitCoords.lat) : Number(s.lat);
  const targetLon = Number.isFinite(Number(explicitCoords?.lon)) ? Number(explicitCoords.lon) : Number(s.lon);
  const wTitle = explicitCoords?.title || s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.locLabel || 'Водоём';
  const normalizedInitCat = (initialCat === 'hole' || initialCat === 'spot') ? 'bite' : (initialCat === 'hazard' ? 'danger' : (initialCat || 'slip'));
  let chosenCat = SPOT_CATEGORIES[normalizedInitCat] ? normalizedInitCat : 'slip';
  let chosenScope = ident.isRegistered ? 'shared' : 'private';
  let spotPhotoDataUrl = '';

  const getCategoryFieldsConfig = (catId) => {
    switch (catId) {
      case 'slip':
        return {
          titleLabel: '2. ОРИЕНТИР / ОПИСАНИЕ СЛИПА:',
          titlePlaceholder: 'Напр.: Бетонный слип у моста, пологий песчаный спуск...',
          hasDepth: false,
          hasClip: true,
          meta1Label: 'ПОДЪЕЗД И ПОКРЫТИЕ СЛИПА:',
          meta1Options: [
            'Плиты / Бетон (любой авто)',
            'Песок / Галька (кроссовер)',
            'Грунт / Берег (только 4x4)',
            'Дикий берег (ПВХ на руках)'
          ],
          meta2Label: '',
          meta2Options: []
        };
      case 'snag':
        return {
          titleLabel: '2. ОРИЕНТИР / РЕЛЬЕФ ДНА:',
          titlePlaceholder: 'Напр.: Затопленный коряжник, резкий свал в русло...',
          hasDepth: true,
          hasClip: false,
          meta1Label: 'ХАРАКТЕР РЕЛЬЕФА / ЗАЦЕПА:',
          meta1Options: [
            'Коряжник / Топляк (офсетный крючок)',
            'Резкая бровка / Русловой свал',
            'Каменная гряда / Перекат',
            'Ракушечник / Твёрдый стол'
          ],
          meta2Label: '',
          meta2Options: []
        };
      case 'camp':
        return {
          titleLabel: '2. ОРИЕНТИР / МЕСТО СТОЯНКИ (ЛАГЕРЯ):',
          titlePlaceholder: 'Напр.: Сухая поляна в соснах, удобный подъезд к берегу...',
          hasDepth: false,
          hasClip: false,
          meta1Label: 'ПРОЕЗД ДЛЯ ТРАНСПОРТА:',
          meta1Options: [
            'Любой легковой авто',
            'Кроссовер / Высокий клиренс',
            'Только 4x4 / УАЗ / Нива',
            'Только лодка / Снегоход'
          ],
          meta2Label: 'УСЛОВИЯ НА СТОЯНКЕ:',
          meta2Options: [
            'Ровная площадка, есть дрова',
            'Удобная парковка у самой воды',
            'Защита от ветра / Лесной берег',
            'Просторный берег (3–5 палаток)'
          ]
        };
      case 'danger':
    case 'hazard':
        return {
          titleLabel: '2. ОПИСАНИЕ ОПАСНОСТИ / ОРИЕНТИР:',
          titlePlaceholder: 'Напр.: Промоина у мыса, топляк под водой, старая сеть...',
          hasDepth: false,
          hasClip: false,
          meta1Label: 'ТИП ОПАСНОСТИ НА ВОДЕ / ЛЬДУ:',
          meta1Options: [
            'Промоина / Тонкий лёд / Трещина',
            'Мель / Топляк (опасно для винта)',
            'Брошенная сеть / Подводный трос',
            'Опасный обрыв / Наледь на съезде'
          ],
          meta2Label: 'СТЕПЕНЬ РИСКА:',
          meta2Options: [
            'Высокая — обходить стороной!',
            'Средняя — снизить ход / пешнёй'
          ]
        };
      case 'shop':
        return {
          titleLabel: '2. НАЗВАНИЕ МАГАЗИНА / РЫБОЛОВНОЙ БАЗЫ:',
          titlePlaceholder: 'Напр.: Магазин «Рыболов», база у переправы, лодочная...',
          hasDepth: false,
          hasClip: false,
          meta1Label: 'АССОРТИМЕНТ / УСЛУГИ:',
          meta1Options: [
            'Живец, мотыль, опарыш, червь',
            'Снасти, приманки и прикормка',
            'Рыболовная база / Ночлег / Лодки',
            'Топливо / Газ / Продукты в дорогу'
          ],
          meta2Label: 'РЕЖИМ РАБОТЫ / КОНТАКТ:',
          meta2Options: [
            'С утра (06:00–21:00)',
            'Круглосуточно (24/7)',
            'Дневной режим (08:00–20:00)',
            'По предварительному звонку'
          ]
        };
      case 'bite':
      case 'spot':
      default:
        return {
          titleLabel: '2. ОРИЕНТИР ЯМЫ / КАКАЯ РЫБА КЛЮЁТ:',
          titlePlaceholder: 'Напр.: Зимовальная яма, выход судака и щуки у косы...',
          hasDepth: true,
          hasClip: false,
          meta1Label: 'РАБОЧАЯ СНАСТЬ / ПРИМАНКА:',
          meta1Options: [
            'Джиг / Силикон / Поролон',
            'Воблер / Колебалка / Вертушка',
            'Мормышка / Балансир / Виб',
            'Фидер / Донка / Поплавок'
          ],
          meta2Label: '',
          meta2Options: []
        };
    }
  };

  const renderDynamicStep2Fields = (catId, currentTitleVal = '') => {
    const cfg = getCategoryFieldsConfig(catId);
    const defaultTitle = currentTitleVal || `${s.locLabel} (${wTitle})`;
    return `
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div>
          <label for="thematicSpotTitleInp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">${cfg.titleLabel}</label>
          <input type="text" id="thematicSpotTitleInp" class="input" maxlength="72" value="${escapeHtml(defaultTitle)}" placeholder="${escapeHtml(cfg.titlePlaceholder)}">
        </div>
        <div style="display:grid;grid-template-columns:1fr;gap:8px;">
          ${cfg.meta1Label ? `
            <div>
              <label for="thematicSpotMeta1Inp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">${cfg.meta1Label}</label>
              <select id="thematicSpotMeta1Inp" class="input" style="min-height:38px;">
                ${cfg.meta1Options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          ${cfg.meta2Label ? `
            <div>
              <label for="thematicSpotMeta2Inp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">${cfg.meta2Label}</label>
              <select id="thematicSpotMeta2Inp" class="input" style="min-height:38px;">
                ${cfg.meta2Options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          ${cfg.hasDepth ? `
            <div>
              <label for="thematicSpotDepthInp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">ГЛУБИНА В ТОЧКЕ (М):</label>
              <input type="number" id="thematicSpotDepthInp" class="input" min="0.2" max="50" step="0.1" value="${Number(s.depth || 2.5).toFixed(1)}" style="min-height:38px;">
            </div>
          ` : ''}
          ${cfg.hasClip ? `
            <div>
              <label for="thematicSpotClipInp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;" title="Дистанция заброса / клипса (необязательно)">КЛИПСА / ДИСТАНЦИЯ (М):</label>
              <input type="number" id="thematicSpotClipInp" class="input" min="0" max="200" step="1" value="${Number(s.userProfile?.carpClipMeters || 0) || ''}" placeholder="Необязательно (напр. 40)" style="min-height:38px;">
            </div>
          ` : ''}
        </div>
      </div>
    `;
  };

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:9px 11px;background:var(--accent-soft-bg);border:1px solid var(--accent);border-radius:var(--r-sm);font-size:var(--fs-xs);line-height:1.42;">
        <b>Координаты точки:</b> ${targetLat.toFixed(4)}°N, ${targetLon.toFixed(4)}°E (${escapeHtml(wTitle)})
      </div>
      <div>
        <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px;">1. ВЫБЕРИТЕ ТЕМАТИКУ ТОЧКИ НА КАРТЕ:</label>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;" id="thematicCatGrid">
          ${Object.values(SPOT_CATEGORIES).map(cat => `
            <button type="button" class="btn btn-sm ${cat.id === chosenCat ? 'btn-accent' : ''}" data-pick-tcat="${cat.id}" style="justify-content:flex-start;min-height:40px;font-size:12px;border-color:${cat.color};width:100%;">
              <span>${cat.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div id="thematicDynamicFieldsBox">
        ${renderDynamicStep2Fields(chosenCat)}
      </div>
      <div>
        <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:5px;">ФОТО ТОЧКИ / ОРИЕНТИРА (НЕОБЯЗАТЕЛЬНО):</label>
        <input type="file" id="thematicSpotPhotoInp" accept="image/*" style="display:none;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <label for="thematicSpotPhotoInp" class="btn btn-sm btn-accent klev-custom-file-btn" style="min-height:42px;padding:8px 14px;border-radius:14px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;font-weight:800;margin:0;flex:1;">
            <svg class="k-ico" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="4" stroke="currentColor" stroke-width="1.8"/></svg>
            <span id="thematicSpotPhotoBtnLbl">Прикрепить фото точки</span>
          </label>
          <div id="thematicSpotPhotoPreviewWrap" style="display:none;align-items:center;gap:8px;padding:4px 8px;border-radius:12px;background:var(--card);border:1px solid var(--accent);">
            <img id="thematicSpotPhotoThumb" src="" alt="Фото точки" style="width:42px;height:42px;object-fit:cover;border-radius:10px;border:1px solid var(--border);">
            <button type="button" class="btn btn-sm" id="thematicSpotPhotoClearBtn" style="min-height:44px;padding:2px 8px;font-size:11.5px;color:var(--bad);">Убрать</button>
          </div>
        </div>
      </div>
      <div>
        <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:5px;">3. РЕЖИМ ДОСТУПА К ТОЧКЕ:</label>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
          <button type="button" class="btn btn-sm ${chosenScope === 'private' ? 'btn-good' : ''}" data-pick-tscope="private" style="min-height:42px;flex-direction:column;gap:2px;width:100%;">
            <span>Личная закладка</span>
            
          </button>
          <button type="button" class="btn btn-sm ${chosenScope === 'shared' ? 'btn-accent' : ''}" data-pick-tscope="shared" style="min-height:42px;flex-direction:column;gap:2px;width:100%;">
            <span>Общая точка региона</span>
            
          </button>
        </div>
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="thematicSpotSaveConfirmBtn" style="min-height:44px;font-weight:900;">
      Добавить точку
    </button>
  `;
  openModal('Добавить точку на карту', html, (bodyEl, footerEl) => {
    const spotPhotoInp = bodyEl.querySelector('#thematicSpotPhotoInp');
    const spotPhotoWrap = bodyEl.querySelector('#thematicSpotPhotoPreviewWrap');
    const spotPhotoThumb = bodyEl.querySelector('#thematicSpotPhotoThumb');
    const spotPhotoLbl = bodyEl.querySelector('#thematicSpotPhotoBtnLbl');
    const spotPhotoClear = bodyEl.querySelector('#thematicSpotPhotoClearBtn');
    if (spotPhotoInp) {
      spotPhotoInp.addEventListener('change', (ev) => {
        const file = ev.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEv) => {
          const rawUrl = String(loadEv.target?.result || '');
          if (!rawUrl) return;
          const img = new Image();
          img.onload = () => {
            try {
              const maxSide = 420;
              let w = img.naturalWidth || img.width || 320;
              let h = img.naturalHeight || img.height || 240;
              if (w > maxSide || h > maxSide) {
                if (w >= h) { h = Math.round((h * maxSide) / w); w = maxSide; }
                else { w = Math.round((w * maxSide) / h); h = maxSide; }
              }
              const cnv = document.createElement('canvas');
              cnv.width = Math.max(1, w);
              cnv.height = Math.max(1, h);
              const ctx = cnv.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0, cnv.width, cnv.height);
                spotPhotoDataUrl = cnv.toDataURL('image/jpeg', 0.72);
              } else {
                spotPhotoDataUrl = rawUrl;
              }
            } catch (_e) {
              spotPhotoDataUrl = rawUrl;
            }
            if (spotPhotoThumb) spotPhotoThumb.src = spotPhotoDataUrl;
            if (spotPhotoWrap) spotPhotoWrap.style.display = 'inline-flex';
            if (spotPhotoLbl) spotPhotoLbl.textContent = 'Заменить фото точки';
          };
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      });
    }
    if (spotPhotoClear) {
      spotPhotoClear.addEventListener('click', () => {
        spotPhotoDataUrl = '';
        if (spotPhotoInp) spotPhotoInp.value = '';
        if (spotPhotoThumb) spotPhotoThumb.src = '';
        if (spotPhotoWrap) spotPhotoWrap.style.display = 'none';
        if (spotPhotoLbl) spotPhotoLbl.textContent = 'Прикрепить фото точки';
      });
    }
    bodyEl.querySelectorAll('[data-pick-tcat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prevTitle = (bodyEl.querySelector('#thematicSpotTitleInp')?.value || '').trim();
        chosenCat = btn.getAttribute('data-pick-tcat') || 'slip';
        bodyEl.querySelectorAll('[data-pick-tcat]').forEach(b => {
          b.classList.toggle('btn-accent', b.getAttribute('data-pick-tcat') === chosenCat);
        });
        const dynBox = bodyEl.querySelector('#thematicDynamicFieldsBox');
        if (dynBox) {
          dynBox.innerHTML = renderDynamicStep2Fields(chosenCat, prevTitle);
        }
      });
    });
    bodyEl.querySelectorAll('[data-pick-tscope]').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenScope = btn.getAttribute('data-pick-tscope') || 'private';
        bodyEl.querySelectorAll('[data-pick-tscope]').forEach(b => {
          const sc = b.getAttribute('data-pick-tscope');
          b.classList.toggle('btn-good', sc === 'private' && chosenScope === 'private');
          b.classList.toggle('btn-accent', sc === 'shared' && chosenScope === 'shared');
        });
      });
    });
    (footerEl?.querySelector('#thematicSpotSaveConfirmBtn') || bodyEl.querySelector('#thematicSpotSaveConfirmBtn'))?.addEventListener('click', async () => {
      const catObj = SPOT_CATEGORIES[chosenCat] || SPOT_CATEGORIES.slip;
      const cfg = getCategoryFieldsConfig(chosenCat);
      const customName = (bodyEl.querySelector('#thematicSpotTitleInp')?.value || '').trim() || `${catObj.short}: ${s.locLabel}`;
      const meta1Val = (bodyEl.querySelector('#thematicSpotMeta1Inp')?.value || '').trim();
      const meta2Val = (bodyEl.querySelector('#thematicSpotMeta2Inp')?.value || '').trim();
      const depthVal = cfg.hasDepth
        ? Math.max(0.2, Math.min(50, parseFloat(bodyEl.querySelector('#thematicSpotDepthInp')?.value) || s.depth || 2.5))
        : 0;
      const clipMeters = cfg.hasClip
        ? Math.max(0, Math.min(250, parseInt(bodyEl.querySelector('#thematicSpotClipInp')?.value, 10) || 0))
        : 0;
      if (clipMeters > 0) {
        store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { carpClipMeters: clipMeters } });
      }
      const summaryParts = [];
      if (cfg.hasDepth && depthVal > 0) summaryParts.push(`Глубина ~${depthVal} м`);
      if (meta1Val) summaryParts.push(meta1Val);
      if (meta2Val) summaryParts.push(meta2Val);
      if (cfg.hasClip && clipMeters > 0) summaryParts.push(`Клипса ${clipMeters} м`);
      const metaSummary = summaryParts.join(' • ') || catObj.short;
      const now = Date.now();
      const spotObj = {
        id: `spot_${now.toString(36)}`,
        name: customName,
        category: catObj.id,
        clipMeters,
        metaSummary,
        lat: targetLat,
        lon: targetLon,
        basinCode: s.basinCode,
        water: s.water,
        selectedWaterName: s.selectedWaterName,
        depth: depthVal,
        fid: ident.fisherId,
        au: ident.callsign,
        did: storage.getDeviceId ? storage.getDeviceId() : 'dev_local',
        visibility: chosenScope,
        showOnMainMap: true,
        photoDataUrl: spotPhotoDataUrl || '',
        createdAt: now
      };
      if (chosenScope === 'shared') {
        if (!_host.requireRegisteredFisherId('публикации общей точки на карту региона')) {
          spotObj.visibility = 'private';
          await storage.putToStore('spots', spotObj);
          const allSpotsFallback = await storage.getAllFromStore('spots');
          store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpotsFallback });
          showToast(`${catObj.icon} Точка «${spotObj.name}» сохранена в ваши личные закладки!`, 'good');
          closeModal();
          return;
        }
        const roundedLat = Math.round(targetLat * 10000) / 10000;
        const roundedLon = Math.round(targetLon * 10000) / 10000;
        const circleSpotItem = {
          id: `cspot_${now.toString(36)}`,
          t: 'spot',
          cat: catObj.id,
          clipMeters,
          metaSummary,
          lat: roundedLat,
          lon: roundedLon,
          lb: s.locLabel || 'Водоём',
          wn: spotObj.name,
          wt: s.water,
          dp: depthVal,
          fi: '',
          fn: `${catObj.short}: ${spotObj.name}`,
          mt: '',
          bt: '',
          tw: s.weatherDays?.[s.dayIdx]?.waterTemp ?? 8,
          pr: s.weatherDays?.[s.dayIdx]?.pressAvg ?? 754,
          ws: s.weatherDays?.[s.dayIdx]?.windMax ?? 3,
          fid: ident.fisherId,
          au: ident.callsign,
          did: ident.deviceId,
          ca: now,
          ea: now + _host.CREW_TTL_MS,
          photoDataUrl: spotPhotoDataUrl || '',
          nt: metaSummary
        };
        const existing = purgeExpiredCircleItems(store.getState().circleItems || []);
        const filteredExisting = existing.filter(x => {
          if (!x) return false;
          if (x.id === circleSpotItem.id) return false;
          if (x.t === 'spot' && Math.abs(Number(x.lat) - roundedLat) < 0.0003 && Math.abs(Number(x.lon) - roundedLon) < 0.0003 && (x.cat || 'slip') === catObj.id) {
            return false;
          }
          return true;
        });
        const updated = [circleSpotItem, ...filteredExisting].slice(0, 80);
        _host.commitCircleItems(updated, 'import_pack');
        // Удаляем дубликат из личных закладок на тех же координатах, чтобы счётчик точек не задваивался
        try {
          const curSaved = await storage.getAllFromStore('spots');
          const dupSpots = (curSaved || []).filter(sp => sp && Math.abs(Number(sp.lat) - roundedLat) < 0.0005 && Math.abs(Number(sp.lon) - roundedLon) < 0.0005);
          if (dupSpots.length > 0) {
            for (const ds of dupSpots) {
              if (ds.id && storage.deleteFromStore) await storage.deleteFromStore('spots', ds.id);
            }
            const remainingSpots = (curSaved || []).filter(sp => sp && !(Math.abs(Number(sp.lat) - roundedLat) < 0.0005 && Math.abs(Number(sp.lon) - roundedLon) < 0.0005));
            if (storage.saveSpots) storage.saveSpots(remainingSpots);
            store.dispatch({ type: 'SET_SAVED_SPOTS', payload: remainingSpots });
          }
        } catch (e) {}
        _host.publishCircleItemToServer(circleSpotItem, '').catch(() => {});
        showToast(`${catObj.icon} Общая точка «${spotObj.name}» (${catObj.short}) добавлена на карту региона!`, 'good');
      } else {
        await storage.putToStore('spots', spotObj);
        const allSpots = await storage.getAllFromStore('spots');
        if (storage.saveSpots) storage.saveSpots(allSpots);
        store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpots });
        events.emit('geo:forceEnableSpotCategory', { category: catObj.id, lat: targetLat, lon: targetLon });
        showToast(`${catObj.icon} Личная точка «${spotObj.name}» (${catObj.short}) сохранена на карте!`, 'good');
      }
      closeModal();
    });
  }, true, { footerHtml });
}
export function openShareModalForCurrentContext(initialMode = 'circle', overrideCatch = null) {
  if (initialMode === 'sos' && typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_MAP_MODE__ === 'function' && !window.__KLEV_IS_MOBILE_MAP_MODE__()) {
    showToast('Отправка сигнала SOS доступна только с мобильных устройств. На ПК сигналы SOS доступны для просмотра на карте и в ленте.', 'info');
    return;
  }
  if (initialMode === 'spot') {
    openAddThematicMapPointModal('slip');
    return;
  }
  if (!_host.requireRegisteredFisherId('публикации точки в Круг / Экипаж / SOS')) return;
  if (!isGeoDistributionConsentActive()) {
    ensureGeoDistributionConsent('публикации точки и координат в сеть (Круг / Экипаж / SOS)', () => {
      openShareModalForCurrentContext(initialMode, overrideCatch);
    });
    return;
  }
  let currentMode = initialMode;
  let customNote = '';
  let isExpeditionMode = false;
  const _todayIso = new Date().toISOString().slice(0, 10);
  const _nextWeekIso = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  let expStartDate = _todayIso;
  let expEndDate = _nextWeekIso;
  function getExpOpts() {
    return (currentMode === 'crew' && isExpeditionMode)
      ? { isExpedition: true, expStart: expStartDate, expEnd: expEndDate }
      : null;
  }
  function renderModalContent(bodyEl) {
    const pack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
    const ident = _host.getCurrentFisherIdentity();
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        <div style="padding:10px 12px;background:var(--accent-soft-bg);border:1px solid var(--accent);border-radius:var(--r-sm);font-size:var(--fs-xs);line-height:1.45;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
            <b>Автопривязка вашего ID к точке:</b>
            <span class="fisher-id-copy-badge" data-copy-fisher-id="${ident.fisherId}" title="Нажмите для автокопирования ID">${ident.fisherId} <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span>
          </div>
          ${currentMode === 'sos'
            ? '<b>Вспомогательный сигнал SOS для рыболовов поблизости:</b> виден на карте и в Круге при наличии связи. <b>Обязательно дублируйте вызов экстренной помощи по номеру 112 или по морской/речной рации!</b>'
            : (currentMode === 'crew'
                ? `<b>Закрытый Экипаж (${escapeHtml(pack.packObj.crewKey)}):</b> точные координаты и чат экипажа увидят ТОЛЬКО участники с ключом (и Админы из базы).`
                : '<b>Ультракороткая бинарная упаковка V3:</b> вся ссылка занимает ~54 символа (<code>#p=KP1_...</code>) со встроенным ID рыбака и гексагоном ±5/10 км.')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;">
          <button type="button" class="btn btn-sm ${currentMode === 'circle' ? 'btn-accent' : ''}" data-share-mode="circle" style="min-height:44px;flex-direction:column;gap:2px;">
            <span>В Круг (±5/10 км)</span>
            <span style="font-size:11.5px;opacity:0.85;">Гексагон без пина</span>
          </button>
          <button type="button" class="btn btn-sm ${currentMode === 'crew' ? 'btn-accent' : ''}" data-share-mode="crew" style="min-height:44px;flex-direction:column;gap:2px;">
            <span>Экипаж (72 ч)</span>
            <span style="font-size:11.5px;opacity:0.85;">По ключу ${escapeHtml(pack.packObj.crewKey || '')}</span>
          </button>
          <button type="button" class="btn btn-sm ${currentMode === 'sos' ? 'btn-good' : ''}" data-share-mode="sos" style="min-height:44px;flex-direction:column;gap:2px;border-color:var(--bad);color:${currentMode === 'sos' ? '#fff' : 'var(--bad)'};background:${currentMode === 'sos' ? 'var(--bad)' : 'var(--card)'};">
            <span>SOS</span>
            <span style="font-size:11.5px;opacity:0.9;">Дублируйте по 112 / рации</span>
          </button>
        </div>
        ${currentMode === 'crew' ? `
          <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <button type="button" class="btn btn-sm ${!isExpeditionMode ? 'btn-accent' : ''}" data-exp-toggle="0" style="min-height:36px;">Экипаж (72 ч)</button>
              <button type="button" class="btn btn-sm ${isExpeditionMode ? 'btn-accent' : ''}" data-exp-toggle="1" style="min-height:36px;">Экспедиция (по датам)</button>
            </div>
            ${isExpeditionMode ? `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:3px;">НАЧАЛО ЭКСПЕДИЦИИ:</label>
                  <input type="date" id="shareExpStartInput" class="input" value="${escapeHtml(expStartDate)}" style="min-height:36px;padding:4px 8px;font-size:12.5px;">
                </div>
                <div>
                  <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:3px;">ОКОНЧАНИЕ ЭКСПЕДИЦИИ:</label>
                  <input type="date" id="shareExpEndInput" class="input" value="${escapeHtml(expEndDate)}" min="${escapeHtml(expStartDate)}" style="min-height:36px;padding:4px 8px;font-size:12.5px;">
                </div>
              </div>
              <div style="font-size:11px;color:var(--good);line-height:1.35;">
                Ссылка действует до <b>00:01 дня, следующего за ${_host.formatExpeditionDateShort(expEndDate)}</b>. Все точки экипажа и экспедиции сохраняются у участников навсегда.
              </div>
            ` : `
              <div style="font-size:11px;color:var(--muted);line-height:1.35;">
                Ссылка-приглашение действует <b>72 часа</b>. Все точки, которыми делились в экипаже, сохраняются у участников навсегда.
              </div>
            `}
          </div>
        ` : ''}
        <div>
          <label for="shareCustomNoteInput" style="display:block;font-size:var(--fs-xs);color:${currentMode === 'sos' ? 'var(--bad)' : 'var(--muted)'};font-weight:800;margin-bottom:4px;">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> ${currentMode === 'sos' ? 'ПРИЧИНА ПОДАЧИ СИГНАЛА SOS (ТОЛЬКО ТОЧКА И ПРИЧИНА):' : 'КОРОТКИЙ КОММЕНТАРИЙ (ПО ЖЕЛАНИЮ):'}
          </label>
          ${currentMode === 'sos' ? `
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">
              ${['Поломка мотора / техники', 'Наледь / Промоина', 'Нужна буксировка / топливо', 'Травма / Медпомощь'].map(reason => `
                <button type="button" class="w-chip" data-sos-reason-chip="${reason}" style="min-height:28px;padding:3px 9px;font-size:11px;border-color:rgba(239,68,68,0.5);color:var(--text);">${reason}</button>
              `).join('')}
            </div>
          ` : ''}
          <input type="text" id="shareCustomNoteInput" class="input" maxlength="64" value="${escapeHtml(customNote)}" placeholder="${currentMode === 'sos' ? 'Укажите причину SOS: заглох мотор, наледь, нужна буксировка...' : 'Оставьте пустым для минимальной длины ссылки...'}">
        </div>
        <div class="card" style="background:var(--card);padding:10px 12px;border:1px solid ${currentMode === 'sos' ? 'var(--bad)' : 'var(--border)'};font-size:var(--fs-xs);line-height:1.45;color:var(--text);">
          <div style="font-size:11.5px;color:var(--accent);font-weight:800;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;" id="shareShortUrlPreview">
            <span>Координаты упакованы (откроются в 1 клик)</span>
            <span class="pill pill-good" style="font-size:11.5px;padding:1px 7px;">Готово</span>
          </div>
          <div style="white-space:pre-line;" id="sharePreviewBox">${escapeHtml(pack.summaryText)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;margin-bottom:14px;width:100%;box-sizing:border-box;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;">
            <button type="button" class="btn ${currentMode === 'sos' ? 'btn-good' : 'btn-accent'}" id="shareSendTelegramBtn" style="min-height:42px;white-space:nowrap;${currentMode === 'sos' ? 'background:var(--bad);border-color:var(--bad);' : ''}">
              В Telegram
            </button>
            <button type="button" class="btn btn-good" id="shareCopyOrNativeBtn" style="min-height:42px;white-space:nowrap;">
              Скопировать
            </button>
          </div>
          <button type="button" class="btn btn-primary" id="shareSaveLocalCircleBtn" style="width:100%;min-height:44px;font-weight:800;border:1.5px solid var(--accent);background:var(--panel);">
            Опубликовать в Круге
          </button>
          ${currentMode === 'sos' && _host.isUserAdmin(store.getState()) ? `
            <button type="button" class="btn btn-sm" id="shareOpenOffGridCommBtn" style="width:100%;min-height:40px;font-weight:800;border:1.5px solid var(--bad);background:rgba(239,68,68,0.14);color:var(--text);">
              Пульт Авто-SOS, Радиомодема и Маяка выживания (Админ)
            </button>
          ` : ''}
        </div>
      </div>
    `;
    bodyEl.querySelectorAll('[data-share-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentMode = btn.getAttribute('data-share-mode');
        const noteEl = bodyEl.querySelector('#shareCustomNoteInput');
        if (noteEl) customNote = noteEl.value;
        renderModalContent(bodyEl);
      });
    });
    bodyEl.querySelectorAll('[data-exp-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        isExpeditionMode = btn.getAttribute('data-exp-toggle') === '1';
        const noteEl = bodyEl.querySelector('#shareCustomNoteInput');
        if (noteEl) customNote = noteEl.value;
        renderModalContent(bodyEl);
      });
    });
    const startInp = bodyEl.querySelector('#shareExpStartInput');
    const endInp = bodyEl.querySelector('#shareExpEndInput');
    if (startInp) {
      startInp.addEventListener('change', (e) => {
        expStartDate = e.target.value || _todayIso;
        if (expEndDate < expStartDate) expEndDate = expStartDate;
        renderModalContent(bodyEl);
      });
    }
    if (endInp) {
      endInp.addEventListener('change', (e) => {
        expEndDate = e.target.value || expStartDate;
        if (expEndDate < expStartDate) expEndDate = expStartDate;
        renderModalContent(bodyEl);
      });
    }
    bodyEl.querySelectorAll('[data-sos-reason-chip]').forEach(chip => {
      chip.addEventListener('click', () => {
        customNote = chip.getAttribute('data-sos-reason-chip') || '';
        renderModalContent(bodyEl);
      });
    });
    const noteInput = bodyEl.querySelector('#shareCustomNoteInput');
    if (noteInput) {
      noteInput.addEventListener('input', (e) => {
        customNote = e.target.value;
        const updatedPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
        const prevBox = bodyEl.querySelector('#sharePreviewBox');
        const urlBox = bodyEl.querySelector('#shareShortUrlPreview');
        if (prevBox) prevBox.textContent = updatedPack.summaryText;
        if (urlBox) urlBox.innerHTML = `<span>Координаты упакованы (откроются в 1 клик)</span><span class="pill pill-good" style="font-size:11.5px;padding:1px 7px;">Готово</span>`;
      });
    }
    const publishToRelayIfApplicable = async (finalPack) => {
      const s = store.getState();
      const gridBox = `GRID_${Math.round(s.lat)}_${Math.round(s.lon)}`;
      const targetChannel = finalPack.mode === 'sos'
        ? 'SOS_ALL'
        : (finalPack.mode === 'crew' && finalPack.packObj?.crewKey ? `CREW_${finalPack.packObj.crewKey}` : gridBox);
      const [srvOk] = await Promise.all([
        _host.publishCircleItemToServer(finalPack.packObj, finalPack.token),
        _host.pushEncryptedRelayPacket({ channelId: targetChannel, cipherPayload: finalPack.token, kind: 'pack', regionGrid: gridBox })
      ]);
      return srvOk;
    };
    bodyEl.querySelector('#shareSendTelegramBtn')?.addEventListener('click', async () => {
      const finalPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
      saveOwnSharePackLocally(finalPack, false);
      publishToRelayIfApplicable(finalPack).catch(() => {});
      shareToTelegramChat(finalPack.tgMiniAppUrl || finalPack.webUrl, finalPack.summaryText);
    });
    bodyEl.querySelector('#shareCopyOrNativeBtn')?.addEventListener('click', async () => {
      const finalPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
      saveOwnSharePackLocally(finalPack, false);
      const publishPromise = publishToRelayIfApplicable(finalPack);
      await shareOrCopyPack({
        title: currentMode === 'sos' ? 'SOS НА ВОДЕ • Клёв ПРО' : 'Клёв ПРО: Круг',
        text: finalPack.summaryText,
        url: finalPack.webUrl,
        token: finalPack.token
      });
      await publishPromise;
    });
    bodyEl.querySelector('#shareOpenOffGridCommBtn')?.addEventListener('click', () => {
      openOffGridCommModal('timer');
    });
    bodyEl.querySelector('#shareSaveLocalCircleBtn')?.addEventListener('click', async (ev) => {
      const btnEl = ev.currentTarget;
      if (btnEl) {
        if (btnEl.disabled) return;
        btnEl.disabled = true;
        btnEl.innerHTML = 'Сохранение в БД...';
      }
      const finalPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
      saveOwnSharePackLocally(finalPack, true);
      await publishToRelayIfApplicable(finalPack);
      closeModal();
    });
  }
  openModal('Поделиться в «Круг / Экипаж / SOS»', '<div id="shareModalMount"></div>', (bodyEl) => {
    renderModalContent(bodyEl);
  });
}
export function openImportPackModal() {
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);">
        <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);margin-bottom:6px;">БЫСТРЫЙ ВВОД КЛЮЧА ЗАКРЫТОГО ЭКИПАЖА (формат KP-XXXX):</div>
        <div style="display:flex;gap:6px;">
          <input type="text" id="unlockCrewKeyInput" class="input" placeholder="Например: KP-7A3F" style="flex:1;text-transform:uppercase;font-weight:800;">
          <button type="button" class="btn btn-sm btn-accent" id="unlockCrewKeyConfirmBtn">Открыть экипаж</button>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-top:4px;">
          Открытые ключи экипажей: <b>${ident.unlockedCrewKeys.length ? ident.unlockedCrewKeys.join(', ') : 'пока нет'}</b>
        </div>
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">
          ИЛИ ВСТАВЬТЕ ССЫЛКУ <code>#p=KP1_...</code> / ЗАШИФРОВАННОЕ СООБЩЕНИЕ <code>KPE2E_...</code>:
        </label>
        <textarea id="importPackTextarea" class="input" rows="3" placeholder="Вставьте короткую ссылку https://klevpro.ru/#p=KP1_... или код..." style="min-height:80px;font-family:var(--font-mono);font-size:12px;"></textarea>
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="importPackConfirmBtn" style="min-height:44px;font-weight:900;">Расшифровать и добавить</button>
  `;
  openModal('Ключ Экипажа и приём пакета KP1', html, (bodyEl, footerEl) => {
    const keyInput = bodyEl.querySelector('#unlockCrewKeyInput');
    const keyBtn = bodyEl.querySelector('#unlockCrewKeyConfirmBtn');
    if (keyBtn && keyInput) {
      keyBtn.addEventListener('click', () => {
        const rawKey = (keyInput.value || '').trim().toUpperCase();
        if (!rawKey) {
          showToast('Введите ключ экипажа (например, KP-7A3F)', 'warn');
          return;
        }
        const formatted = _host.normalizeCrewSecretKey(rawKey) || (rawKey.startsWith('KP-') ? rawKey : `KP-${rawKey}`);
        store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: formatted });
        _host.activeChatChannelId = `crew:${formatted}`;
        showToast(` Ключ экипажа ${formatted} активирован! Точка и чат экипажа теперь открыты.`, 'good');
        closeModal();
      });
    }
    const ta = bodyEl.querySelector('#importPackTextarea');
    const btn = footerEl?.querySelector('#importPackConfirmBtn') || bodyEl.querySelector('#importPackConfirmBtn');
    if (btn && ta) {
      btn.addEventListener('click', async () => {
        const res = await importSharePackToken(ta.value, false, true);
        if (res) {
          closeModal();
        }
      });
    }
  }, true, { footerHtml });
}
