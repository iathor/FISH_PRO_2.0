
/**
 * Полноэкранный модальный просмотр фотографии улова с возможностью зума и скачивания на устройство
 */
function resolveCatchPhotoSrc(c) {
  if (!c) return '';
  const candidates = [c.photoDataUrl, c.photoUrl, c.photo];
  for (const raw of candidates) {
    const src = String(raw || '').trim();
    if (!src) continue;
    if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(src) || /^https?:\/\//i.test(src) || /^assets\//i.test(src)) {
      return src;
    }
  }
  return '';
}

export function openCatchPhotoViewerModal({ photoUrl, fishName = 'Улов', dateLabel = '', weightKg = 0, lengthCm = 0 }) {
  if (!photoUrl || typeof document === 'undefined') return;
  const sizeInfo = [weightKg ? `${weightKg} кг` : '', lengthCm ? `${lengthCm} см` : ''].filter(Boolean).join(', ');
  const cleanTitle = `${fishName}${sizeInfo ? ` • ${sizeInfo}` : ''}`;
  const safeDate = (dateLabel || new Date().toISOString().slice(0, 10)).replace(/[^0-9A-Za-zА-Яа-я_-]/g, '_');
  const safeFish = fishName.replace(/[^0-9A-Za-zА-Яа-я_-]/g, '_').toLowerCase();
  const downloadName = `klev_catch_${safeFish}_${safeDate}.jpg`;

  let lb = document.getElementById('klevCatchPhotoLightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'klevCatchPhotoLightbox';
    lb.style.cssText = 'position:fixed;inset:0;z-index:9850;background:rgba(5,10,20,0.92);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
    document.body.appendChild(lb);
  }

  lb.innerHTML = `
    <div style="width:100%;max-width:560px;background:var(--panel);border:1.5px solid var(--accent);border-radius:14px;padding:12px 14px;box-shadow:0 20px 50px rgba(0,0,0,0.85);display:flex;flex-direction:column;gap:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="font-weight:900;font-size:var(--fs-sm);color:var(--accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          Фото улова: ${escapeHtml(cleanTitle)}
        </div>
        <button type="button" class="btn btn-sm" id="catchViewerTopCloseBtn" style="min-height:44px;padding:2px 8px;font-weight:800;">Закрыть</button>
      </div>
      <div style="width:100%;max-height:68vh;overflow:hidden;border-radius:10px;background:#050811;display:flex;align-items:center;justify-content:center;border:1px solid var(--border);">
        <img id="catchViewerImg" src="${photoUrl}" alt="${escapeHtml(cleanTitle)}" style="max-width:100%;max-height:66vh;object-fit:contain;border-radius:8px;display:block;">
      </div>
      <div style="font-size:12px;color:var(--muted);text-align:center;">
        ${escapeHtml(cleanTitle)}${dateLabel ? ` • ${escapeHtml(dateLabel)}` : ''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;">
        <button type="button" class="btn btn-sm btn-good" id="catchViewerDownloadBtn" style="min-height:44px;font-weight:900;justify-content:center;">
          Скачать фото
        </button>
        <button type="button" class="btn btn-sm" id="catchViewerCloseBtn" style="min-height:44px;font-weight:800;justify-content:center;">
          Закрыть просмотр
        </button>
      </div>
    </div>
  `;
  lb.style.display = 'flex';
  const closeLb = () => {
    lb.style.display = 'none';
    lb.innerHTML = '';
  };
  lb.onclick = (e) => {
    if (e.target === lb) closeLb();
  };
  lb.querySelector('#catchViewerTopCloseBtn')?.addEventListener('click', closeLb);
  lb.querySelector('#catchViewerCloseBtn')?.addEventListener('click', closeLb);
  lb.querySelector('#catchViewerDownloadBtn')?.addEventListener('click', () => {
    downloadPhotoCrossPlatform(downloadName, photoUrl);
  });
}

function downloadPhotoCrossPlatform(filename, dataUrl) {
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.saveBase64ImageToGallery === 'function') {
      const ok = window.AndroidBridge.saveBase64ImageToGallery(dataUrl, filename);
      if (ok) {
        showToast(`Фото сохранено в галерею смартфона: ${filename}`, 'good');
        return true;
      }
    }
  } catch (_e) {}
  try {
    const parts = dataUrl.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bstr = atob(parts[1] || parts[0]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    const blob = new Blob([u8arr], { type: mime });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(blobUrl);
    }, 1500);
    showToast(`Фото улова скачано: ${filename}`, 'good');
    return true;
  } catch (err) {
    try {
      const w = window.open(dataUrl, '_blank');
      if (w) showToast('Фото открыто в новой вкладке для сохранения', 'info');
    } catch (_e) {}
  }
}

import { isSpeciesInGeoRange } from '../../data/basins.js?v=2.9.2-r286';
import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import { getSeasonalBaitsForContext, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { setLocation } from '../geo/geo.module.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD, fmtDeltaPress } from '../../core/format.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { escapeHtml, createPill, showToast, openModal, closeModal, openConfirmDeleteModal, downloadFileCrossPlatform, flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { sliceWindowedItems, renderVirtualSentinelHtml, bindInfiniteScrollSentinel } from '../../ui/virtual-list.js?v=2.9.2-r286';
import { captureScrollAndFocusState, restoreScrollAndFocusState } from '../../ui/render-scheduler.js?v=2.9.2-r286';
const escHtml = escapeHtml;
let activeLogTab = 'active'; // 'active' | 'trash'
import { computeMoon } from '../weather/weather.module.js?v=2.9.2-r286';
import { calcHourly, calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';
import { openFishPhotoScannerModal, analyzeFishPhotoHybrid, requestAppCameraAndPhotoAccess } from '../fish/scanner.js?v=2.9.2-r286';

const expandedEntryIds = new Set();
const filterState = {
  fishIds: new Set(),
  tackles: new Set(),
  seasons: new Set(),
  fishId: 'all',
  cond: 'all'
};
let currentFilter = filterState;
let activeLogDropdownMenu = null; // 'fish' | 'tackle' | 'season' | null
let isLogBackupMenuOpen = false;

const LOG_TACKLE_CATEGORIES = [
  'Спиннинг',
  'Фидер / Донка',
  'Поплавок',
  'Карпфишинг',
  'Зимняя снасть',
  'Нахлыст / Другое'
];

const LOG_SEASON_CATEGORIES = [
  'Весна',
  'Лето',
  'Осень',
  'Зима'
];

/**
 * Очищает подпись даты от старых относительных префиксов «Сегодня (...)», «Вчера (...)», «Позавчера (...)», «N дн. назад (...)»
 */
export function cleanCatchDateLabel(rawLabel, entry = null) {
  let str = String(rawLabel || '').trim();
  if (str) {
    str = str
      .replace(/^(?:Сегодня|Вчера|Позавчера|\d+\s*дн\.?\s*назад)\s*\(([^)]+)\)/i, '$1')
      .replace(/^(?:Сегодня|Вчера|Позавчера|\d+\s*дн\.?\s*назад)\s*[,•\-–]?\s*/i, '')
      .replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, '')
      .trim();
  }
  if (!str && entry) {
    const rawDate = entry.date || entry.dateISO || '';
    if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      const dt = new Date(rawDate.slice(0, 10) + 'T00:00:00');
      if (!Number.isNaN(dt.getTime())) {
        str = `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`;
      } else {
        str = rawDate.slice(0, 10);
      }
    } else if (Number.isFinite(entry.timestamp)) {
      const dt = new Date(entry.timestamp);
      str = `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`;
    }
  }
  return str || 'Дата улова';
}

function classifyCatchTackleCategory(entry) {
  if (!entry) return 'Нахлыст / Другое';
  const raw = `${entry.tackle || ''} ${entry.method || ''} ${entry.bait || ''}`.toLowerCase();
  if (raw.includes('карп') || raw.includes('бойл') || raw.includes('флэт') || raw.includes('метод') || raw.includes('волосян')) {
    return 'Карпфишинг';
  }
  if (raw.includes('winter_') || raw.includes('зимн') || raw.includes('мормыш') || raw.includes('балансир') || raw.includes('жерлиц') || raw.includes('стукалк') || raw.includes('гирлянд') || raw.includes('лёд') || raw.includes('лед')) {
    return 'Зимняя снасть';
  }
  if (raw.includes('spin') || raw.includes('спиннинг') || raw.includes('джиг') || raw.includes('воблер') || raw.includes('блесн')) {
    return 'Спиннинг';
  }
  if (raw.includes('bottom') || raw.includes('фидер') || raw.includes('донк') || raw.includes('кормушк')) {
    return 'Фидер / Донка';
  }
  if (raw.includes('float') || raw.includes('поплав') || raw.includes('махов') || raw.includes('матч') || raw.includes('болон')) {
    return 'Поплавок';
  }
  return 'Нахлыст / Другое';
}

function classifyCatchSeasonCategory(entry) {
  if (!entry) return 'Лето';
  const condStr = String(entry.cond || entry.season || '').toLowerCase();
  if (condStr.includes('весн') || condStr === 'spring') return 'Весна';
  if (condStr.includes('лет') || condStr === 'summer') return 'Лето';
  if (condStr.includes('осен') || condStr === 'autumn' || condStr === 'fall') return 'Осень';
  if (condStr.includes('зим') || condStr === 'winter') return 'Зима';

  let monthIdx = null;
  const isoStr = String(entry.date || entry.dateISO || '').trim();
  const isoMatch = isoStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    monthIdx = parseInt(isoMatch[2], 10) - 1;
  }
  if (monthIdx === null && entry.dateLabel) {
    const lbl = String(entry.dateLabel).toLowerCase();
    const mMap = [
      ['янв', 0], ['фев', 1], ['мар', 2], ['апр', 3], ['ма', 4], ['июн', 5],
      ['июл', 6], ['авг', 7], ['сен', 8], ['окт', 9], ['ноя', 10], ['дек', 11]
    ];
    for (const [prefix, idx] of mMap) {
      if (lbl.includes(prefix)) {
        monthIdx = idx;
        break;
      }
    }
  }
  if (monthIdx === null && Number.isFinite(entry.timestamp)) {
    monthIdx = new Date(entry.timestamp).getMonth();
  }
  if (monthIdx === 2 || monthIdx === 3 || monthIdx === 4) return 'Весна';
  if (monthIdx === 5 || monthIdx === 6 || monthIdx === 7) return 'Лето';
  if (monthIdx === 8 || monthIdx === 9 || monthIdx === 10) return 'Осень';
  return 'Зима';
}

function getMethodDisplayLabel(methodVal) {
  const map = {
    spin_micro: 'Микроджиг / Мормышинг',
    spin_jig: 'Спиннинг (Джиг)',
    spin_lure: 'Спиннинг (Блесна / Воблер)',
    bottom: 'Фидер / Донка',
    float: 'Поплавочная снасть',
    fly: 'Нахлыст / Бомбарда',
    winter_jig: 'Зимняя мормышка',
    winter_lure: 'Зимний балансир / Виб',
    winter_livebait: 'Жерлица (Живец)',
    winter_stuka: 'Зимняя стукалка',
    winter_cisco: 'Зимняя гирлянда',
    sea_rock: 'Морской рокфишинг',
    sea_surf: 'Морская донка',
    sea_boat: 'Морской лов с лодки'
  };
  return map[methodVal] || methodVal || 'Снасть по сезону';
}

/**
 * Биологические верхние пределы веса (кг) для защиты от накрутки и опечаток
 */
const SPECIES_MAX_WEIGHT_KG = {
  bleak: 0.25, gudgeon: 0.30, tugun: 0.25, smelt: 0.45, vendace: 0.8, cisco: 1.2,
  ruffe: 0.5, rotan: 0.8, dace: 0.8, roach: 2.5, rudd: 2.5, perch: 3.5,
  crucian: 4.5, peled: 5.0, pizhyan: 6.0, chir: 12.0, whitefish: 10.0,
  grayling: 4.5, baikal_grayling: 4.0, trout: 12.0, chub: 6.5, ide: 6.5,
  tench: 6.5, bream: 9.0, asp: 12.0, zander: 18.0, volga_zander: 3.5,
  burbot: 24.0, pike: 32.0, carp: 40.0, grass_carp: 45.0, silver_carp: 55.0,
  salmon: 35.0, chinook_salmon: 50.0, catfish: 120.0, halibut: 150.0
};
export function getBiologicalMaxWeightKg(fish) {
  if (!fish) return 45;
  if (SPECIES_MAX_WEIGHT_KG[fish.id]) return SPECIES_MAX_WEIGHT_KG[fish.id];
  return fish.type === "predator" ? 35 : 15;
}
/**
 * Вычисляет детерминированный 64-битный перцептивный хэш (dHash / контент-отпечаток) фото
 */
export function computeDataUrlFingerprint(dataUrl) {
  const s = String(dataUrl || "");
  if (!s) return "";
  let h1 = 0xdeadbeef ^ s.length;
  let h2 = 0x41c6ce57 ^ s.length;
  const step = Math.max(1, Math.floor(s.length / 512));
  for (let i = 0; i < s.length; i += step) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return "dh_" + (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}
/**
 * Очищает фотографии улова от всех скрытых EXIF GPS-тегов камеры через перерисовку на <canvas>
 * и возвращает очищенный DataURL + 64-битный перцептивный хэш (dHash) для защиты от дубликатов.
 */
export async function sanitizeCatchPhotoAndComputeHash(rawDataUrl) {
  if (!rawDataUrl || typeof rawDataUrl !== "string") {
    return { cleanDataUrl: "", dHash: "", exifStripped: false };
  }
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return {
      cleanDataUrl: rawDataUrl,
      dHash: computeDataUrlFingerprint(rawDataUrl),
      exifStripped: true
    };
  }
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const hc = document.createElement("canvas");
          hc.width = 9;
          hc.height = 8;
          const hctx = hc.getContext("2d");
          let dHash = "";
          if (hctx) {
            hctx.drawImage(img, 0, 0, 9, 8);
            const px = hctx.getImageData(0, 0, 9, 8).data;
            let bits = "";
            for (let y = 0; y < 8; y++) {
              for (let x = 0; x < 8; x++) {
                const i1 = (y * 9 + x) * 4;
                const i2 = (y * 9 + x + 1) * 4;
                const g1 = px[i1] * 0.299 + px[i1 + 1] * 0.587 + px[i1 + 2] * 0.114;
                const g2 = px[i2] * 0.299 + px[i2 + 1] * 0.587 + px[i2 + 2] * 0.114;
                bits += g1 < g2 ? "1" : "0";
              }
            }
            const hex1 = parseInt(bits.slice(0, 32), 2).toString(16).padStart(8, "0");
            const hex2 = parseInt(bits.slice(32, 64), 2).toString(16).padStart(8, "0");
            dHash = "dh_" + hex1 + hex2;
          }
          hc.width = 0; hc.height = 0;
          const maxDim = 1280;
          let w = img.width || 800;
          let h = img.height || 600;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const cleanDataUrl = canvas.toDataURL("image/jpeg", 0.84);
            canvas.width = 0; canvas.height = 0;
            resolve({
              cleanDataUrl,
              dHash: dHash || computeDataUrlFingerprint(cleanDataUrl),
              exifStripped: true
            });
            return;
          }
        } catch (e) {}
        resolve({
          cleanDataUrl: rawDataUrl,
          dHash: computeDataUrlFingerprint(rawDataUrl),
          exifStripped: true
        });
      };
      img.onerror = () => {
        resolve({
          cleanDataUrl: rawDataUrl,
          dHash: computeDataUrlFingerprint(rawDataUrl),
          exifStripped: false
        });
      };
      img.src = rawDataUrl;
    } catch (e) {
      resolve({
        cleanDataUrl: rawDataUrl,
        dHash: computeDataUrlFingerprint(rawDataUrl),
        exifStripped: false
      });
    }
  });
}
/**
 * Находит суточный и почасовой (24 ч) метеопрогноз из 10-км кэша локации по выбранной календарной дате YYYY-MM-DD
 */
export function resolveDayWeatherForDate(s, dateStr = null, fallbackDayIdx = null) {
  const todayDt = new Date();
  todayDt.setHours(0, 0, 0, 0);
  const todayStr = formatLocalYYYYMMDD(todayDt);
  let targetDate = dateStr;
  if (!targetDate && Number.isFinite(fallbackDayIdx) && s.weatherDays?.[fallbackDayIdx]) {
    targetDate = s.weatherDays[fallbackDayIdx].date;
  }
  if (!targetDate) targetDate = todayStr;
  const fromGeoCache = storage.getDayWeatherByDate(s.lat, s.lon, targetDate);
  if (fromGeoCache && Array.isArray(fromGeoCache.hours) && fromGeoCache.hours.length > 0) {
    return fromGeoCache;
  }
  const fromArchive5 = (s.weatherArchive5Days || []).find(d => d && d.date === targetDate);
  if (fromArchive5 && Array.isArray(fromArchive5.hours) && fromArchive5.hours.length > 0) {
    return fromArchive5;
  }
  const fromWeatherDays = (s.weatherDays || []).find(d => d && d.date === targetDate);
  if (fromWeatherDays && Array.isArray(fromWeatherDays.hours) && fromWeatherDays.hours.length > 0) {
    return fromWeatherDays;
  }
  const refDay = s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const dt = new Date(targetDate + 'T00:00:00');
  const diffDays = Math.round((dt.getTime() - todayDt.getTime()) / 86400000);
  const relTitle = diffDays === 0 ? 'Сегодня' : (diffDays === -1 ? 'Вчера' : (diffDays === -2 ? 'Позавчера' : (diffDays < 0 ? `${Math.abs(diffDays)} дн. назад` : '')));
  const label = `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`;
  const moon = computeMoon(targetDate);
  const baseHours = Array.isArray(refDay.hours) && refDay.hours.length === 24 ? refDay.hours : [];
  const hours = [];
  for (let h = 0; h < 24; h++) {
    const bh = baseHours[h] || { tAir: refDay.tDay || 8, press: refDay.pressAvg || 754, dp3h: 0, wind: refDay.windMax || 3, windDir: 'З', cloud: 50, precip: 0 };
    hours.push({ ...bh, hour: h });
  }
  return {
    date: targetDate,
    relTitle,
    label,
    tDay: refDay.tDay ?? 8,
    tNight: refDay.tNight ?? 2,
    waterTemp: refDay.waterTemp ?? 8,
    pressAvg: refDay.pressAvg ?? 754,
    dP: refDay.dP ?? 0,
    windMax: refDay.windMax ?? 3,
    windDir: refDay.windDir || 'З',
    iceState: refDay.iceState || s.iceState || 'open_water',
    moon,
    hours
  };
}
export async function logCatch(catchData) {
  const s = store.getState();
  const day = resolveDayWeatherForDate(s, catchData.date, catchData.dayIdx ?? s.dayIdx);
  const chosenHour = Number.isFinite(catchData.hour) ? catchData.hour : s.selectedHour;
  const hr = (day.hours && day.hours[chosenHour]) || {
    hour: chosenHour ?? new Date().getHours(),
    tAir: day.tDay || 10,
    press: day.pressAvg || 754,
    dp3h: 0,
    wind: day.windMax || 3,
    windDir: day.windDir || 'З'
  };
  const fish = FISH_DB.find(f => f.id === (catchData.fishId || s.fishId)) || FISH_DB[0];
  const predScore = day.hours ? calcHourly(fish, day, hr, catchData.method || s.method, s.water, s.depth, s.normPress, s.iceState) : 50;
  const waterTitle = catchData.waterName || s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.locLabel;
  const dt = new Date((day.date || new Date().toISOString().slice(0, 10)) + 'T00:00:00');
  const dayLabel = cleanCatchDateLabel(
    catchData.dateLabel || day.label || `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`,
    { date: day.date }
  );
  const rawWeight = Math.max(0, parseFloat(catchData.weightKg) || 0);
  const maxBioWeight = getBiologicalMaxWeightKg(fish);
  const validatedWeight = rawWeight > maxBioWeight ? maxBioWeight : rawWeight;
  if (rawWeight > maxBioWeight) {
    showToast(` Вес ${rawWeight} кг превышает биологический максимум для вида «${fish.name}» (${maxBioWeight} кг) — скорректировано до ${maxBioWeight} кг.`, "warn");
  }
  let cleanPhoto = catchData.photoDataUrl || "";
  let photoHash = catchData.photoHash || "";
  if (cleanPhoto && !photoHash) {
    const sanitized = await sanitizeCatchPhotoAndComputeHash(cleanPhoto);
    cleanPhoto = sanitized.cleanDataUrl;
    photoHash = sanitized.dHash;
  }
  if (photoHash && storage.loadPhotoHashes) {
    const knownHashes = storage.loadPhotoHashes();
    const isDupInCatches = (s.catches || []).some(c => c && c.photoHash === photoHash);
    if (knownHashes.includes(photoHash) || isDupInCatches) {
      showToast(" Этот снимок уже загружался ранее (повторное фото) — запись сохранена в вашем журнале.", "warn");
    } else if (storage.savePhotoHash) {
      storage.savePhotoHash(photoHash);
    }
  }
  const up = s.userProfile || {};
  const record = {
    id: `catch_${Date.now()}`,
    timestamp: Date.now(),
    fid: up.fisherId || "",
    au: up.callsign || "Рыболов",
    date: day.date || new Date().toISOString().slice(0, 10),
    dateLabel: dayLabel,
    hour: hr.hour,
    fishId: fish.id,
    fishName: catchData.fishName || fish.name,
    isBlankTrip: Boolean(catchData.isBlankTrip),
    weightKg: validatedWeight,
    lengthCm: parseFloat(catchData.lengthCm) || 0,
    method: catchData.method || s.method,
    bait: (catchData.bait || '').trim() || 'Сезонная оснастка',
    matchedForecast: catchData.matchedForecast !== false,
    photoDataUrl: cleanPhoto,
    photoHash: photoHash,
    exifStripped: Boolean(cleanPhoto),
    locLabel: catchData.locLabel || `${s.locLabel} • ${waterTitle}`,
    waterName: waterTitle,
    lat: s.lat,
    lon: s.lon,
    water: s.water,
    depth: s.depth,
    tAir: hr.tAir ?? day.tDay ?? 10,
    waterTemp: day.waterTemp ?? 10,
    press: hr.press ?? 754,
    dP: day.dP ?? 0,
    wind: hr.wind ?? 3,
    windDir: hr.windDir || 'З',
    moonDay: day.moon?.moonDay || 15,
    moonPhase: day.moon?.phaseName || 'Луна',
    predictedScore: predScore
  };
  await storage.putToStore('catches', record);
  const all = await storage.getAllFromStore('catches');
  all.sort((a, b) => b.timestamp - a.timestamp);
  store.dispatch({ type: 'SET_CATCHES', payload: all });
  showToast(` Улов (${fish.name}, ${record.dateLabel}) записан в журнал и учтён в прогнозе клёва!`, 'good');
  return record;
}
export async function markCatchForDeletion(id, removeSharedFromCircle = true) {
  const all = await storage.getAllFromStore('catches');
  const target = all.find(c => c && c.id === id);
  if (!target) return;
  const updated = { ...target, markedForDeletion: true, deletedAt: Date.now() };
  await storage.putToStore('catches', updated);
  const nextAll = await storage.getAllFromStore('catches');
  nextAll.sort((a, b) => b.timestamp - a.timestamp);
  store.dispatch({ type: 'SET_CATCHES', payload: nextAll });
  if (removeSharedFromCircle) {
    events.emit('circle:deleteSharedCatchItem', { catchObj: target });
  }
  showToast(` Запись «${target.fishName}» перемещена в «Помеченные на удаление»`, 'info');
}
export async function restoreCatchFromTrash(id) {
  const all = await storage.getAllFromStore('catches');
  const target = all.find(c => c && c.id === id);
  if (!target) return;
  const updated = { ...target, markedForDeletion: false, deletedAt: null };
  await storage.putToStore('catches', updated);
  const nextAll = await storage.getAllFromStore('catches');
  nextAll.sort((a, b) => b.timestamp - a.timestamp);
  store.dispatch({ type: 'SET_CATCHES', payload: nextAll });
  showToast(` Запись «${target.fishName}» восстановлена в Журнал уловов!`, 'good');
}
export async function deleteCatch(id, removeSharedFromCircle = true) {
  const existing = (store.getState().catches || []).find(c => c && c.id === id);
  await storage.deleteFromStore('catches', id);
  const all = await storage.getAllFromStore('catches');
  all.sort((a, b) => b.timestamp - a.timestamp);
  store.dispatch({ type: 'SET_CATCHES', payload: all });
  if (removeSharedFromCircle && existing) {
    events.emit('circle:deleteSharedCatchItem', { catchObj: existing });
  }
}
export function getCatches(filter = filterState) {
  const list = (store.getState().catches || []).filter(c => c && !c.markedForDeletion);
  const fObj = filter || filterState;
  const fishSet = fObj.fishIds instanceof Set ? fObj.fishIds : new Set();
  const tackleSet = fObj.tackles instanceof Set ? fObj.tackles : new Set();
  const seasonSet = fObj.seasons instanceof Set ? fObj.seasons : new Set();

  return list.filter(c => {
    if (fishSet.size > 0 && !fishSet.has(c.fishId)) return false;
    if (fishSet.size === 0 && fObj.fishId && fObj.fishId !== 'all' && c.fishId !== fObj.fishId) return false;

    if (tackleSet.size > 0) {
      const cat = classifyCatchTackleCategory(c);
      if (!tackleSet.has(cat)) return false;
    }

    if (seasonSet.size > 0) {
      const sCat = classifyCatchSeasonCategory(c);
      if (!seasonSet.has(sCat)) return false;
    }

    if (fObj.cond === 'press_drop' && c.dP >= -1) return false;
    if (fObj.cond === 'full_moon' && (c.moonDay < 14 || c.moonDay > 17)) return false;
    if (fObj.cond === 'wind_strong' && c.wind <= 5) return false;
    return true;
  });
}
export async function logBlankTrip(customFishId = '') {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === (customFishId || s.fishId)) || FISH_DB[0];
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const wTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.locLabel;
  const dt = new Date((day.date || new Date().toISOString().slice(0, 10)) + 'T00:00:00');
  const cleanDayLbl = cleanCatchDateLabel(
    day.label || `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`,
    { date: day.date }
  );
  const rec = await logCatch({
    fishId: fish.id,
    fishName: `${fish.name} (Выезд без улова • 0 поклёвок)`,
    isBlankTrip: true,
    weightKg: 0,
    lengthCm: 0,
    method: s.method,
    bait: s.selectedBait || 'по сезону',
    water: s.water,
    locLabel: `${s.locLabel} (${wTitle})`,
    date: day.date,
    dateLabel: cleanDayLbl,
    dayIdx: s.dayIdx ?? 2,
    hour: s.selectedHour ?? 12,
    matchedForecast: false
  });
  showToast(`Выезд без улова (0 поклёвок • ${fish.name}) записан в журнал для калибровки прогноза!`, 'info');
  return rec;
}
export function getPersonalStats(fishId) {
  const all = (store.getState().catches || []).filter(c => c && !c.markedForDeletion);
  const byFish = fishId && fishId !== 'all' ? all.filter(c => c.fishId === fishId) : all;
  const successList = byFish.filter(c => !c.isBlankTrip && !String(c.fishName || '').includes('Холостой'));
  const blankCount = byFish.length - successList.length;
  if (!byFish.length) {
    return {
      count: 0,
      successCount: 0,
      blankCount: 0,
      matchRate: null,
      avgWaterTemp: null,
      avgPress: null,
      topBait: '—',
      top3Baits: []
    };
  }
  const baseForEnv = successList.length > 0 ? successList : byFish;
  const matched = byFish.filter(c => c.matchedForecast).length;
  const matchRate = Math.round((matched / byFish.length) * 100);
  const avgWaterTemp = Math.round((baseForEnv.reduce((a, b) => a + (b.waterTemp || 10), 0) / baseForEnv.length) * 10) / 10;
  const avgPress = Math.round(baseForEnv.reduce((a, b) => a + (b.press || 754), 0) / baseForEnv.length);
  const baitCounts = {};
  baseForEnv.forEach(c => {
    if (c.bait) baitCounts[c.bait] = (baitCounts[c.bait] || 0) + 1;
  });
  const sortedBaits = Object.entries(baitCounts).sort((a, b) => b[1] - a[1]);
  const topBait = sortedBaits[0]?.[0] || '—';
  const top3Baits = sortedBaits.slice(0, 3).map(([bName, cnt], i) => `${i + 1}. ${bName.split('(')[0].trim()} (${cnt})`);
  return {
    count: byFish.length,
    successCount: successList.length,
    blankCount,
    matchRate,
    avgWaterTemp,
    avgPress,
    topBait,
    top3Baits
  };
}
/**
 * Ревизия 2.0.15:
 * Окно записи улова « Я поймал» с обычным календарём (<input type="date">),
 * быстрыми кнопками выбора за предыдущие 5 дней (и Сегодня) и автоматической подгрузкой почасового прогноза из кэша 10 км!
 */
function isGuestJournalRestricted() {
  const s = store.getState();
  const fid = String(s?.userProfile?.fisherId || s?.fisherId || '').trim();
  if (!fid || /^FP_\d{2}RZ\d{4}$/i.test(fid)) return true;
  return false;
}

function isDesktopLogViewOnlyMode() {
  return false;
}

export function openCatchWizard(prefill = {}) {
  if (isGuestJournalRestricted()) {
    if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_GLASS_AUTH_MODAL__ === 'function') {
      window.__KLEV_OPEN_GLASS_AUTH_MODAL__({
        reason: 'Войдите в постоянный Рыболовный ID для записи уловов и облачной синхронизации D1'
      });
      return;
    }
  }
  const s = store.getState();
  const todayDt = new Date();
  todayDt.setHours(0, 0, 0, 0);
  const todayStr = formatLocalYYYYMMDD(todayDt);
  const initialDayIdx = prefill.dayIdx ?? s.dayIdx;
  const initialDateStr = prefill.date || s.weatherDays[initialDayIdx]?.date || todayStr;
  let activeDateStr = initialDateStr > todayStr ? todayStr : initialDateStr;
  let activeHour = prefill.hour ?? s.selectedHour;
  const targetFishId = prefill.fishId || s.fishId;
  const quickDates = [];
  for (let offset = 0; offset >= -5; offset--) {
    const dt = new Date(todayDt.getTime() + offset * 86400000);
    const dStr = formatLocalYYYYMMDD(dt);
    const title = offset === 0 ? 'Сегодня' : (offset === -1 ? 'Вчера' : (offset === -2 ? 'Позавчера' : `${Math.abs(offset)} дн. назад`));
    const shortLbl = `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`;
    quickDates.push({ date: dStr, title, shortLbl });
  }
  let day = resolveDayWeatherForDate(s, activeDateStr, initialDayIdx);
  let hr = (day.hours && day.hours[activeHour]) || { hour: activeHour, tAir: day.tDay || 8, press: day.pressAvg || 754, wind: day.windMax || 3, windDir: 'З' };
  const currentFish = FISH_DB.find(f => f.id === targetFishId) || FISH_DB[0];
  const favSet = new Set(s.favorites || []);
  const sortedSpecies = [...FISH_DB]
    .filter(f => f.legal !== 'redbook' && isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, 120, new Set(['small_river', 'big_river', 'quarry', 'tundra_lake', ...(s.isCoastal ? ['sea_gulf', 'open_sea'] : [])]), s.isCoastal, true, s.selectedWaterName))
    .sort((a, b) => (favSet.has(b.id) ? 1 : 0) - (favSet.has(a.id) ? 1 : 0));
  const compatibleMethods = getCompatibleMethods(currentFish, day.iceState || s.iceState, s.water, day.waterTemp);
  const currentMethodVal = compatibleMethods.some(m => m.val === (prefill.method || s.method)) ? (prefill.method || s.method) : compatibleMethods[0]?.val;
  const seasonalBaits = getSeasonalBaitsForContext(currentFish, currentMethodVal, day.waterTemp ?? 12, day.iceState || s.iceState);
  const defaultBait = prefill.bait || s.selectedBait || seasonalBaits[0];
  const availWaters = getAvailableWaterTypes(s.basinCode, s.lat, s.lon);
  const initialWaterName = prefill.waterName || s.selectedWaterName || (s.nearbyWaters && s.nearbyWaters[0]?.name) || WATER_PROFILES[s.water]?.shortName || 'Река / озеро';
  let photoDataUrl = prefill.photoDataUrl || '';
  const initialWeightVal = prefill.weightKg ? String(prefill.weightKg) : '';
  const initialLengthVal = prefill.lengthCm ? String(prefill.lengthCm) : '';

  // Сбор сохранённых закладок с вкладки «Карта» (s.savedSpots + тематические точки карты)
  const buildMapBookmarksList = (stateObj) => {
    const list = [];
    const seen = new Set();
    (Array.isArray(stateObj.savedSpots) ? stateObj.savedSpots : []).forEach(sp => {
      if (!sp || !Number.isFinite(Number(sp.lat)) || !Number.isFinite(Number(sp.lon))) return;
      const k = `${Number(sp.lat).toFixed(4)}_${Number(sp.lon).toFixed(4)}`;
      if (seen.has(k)) return;
      seen.add(k);
      list.push({
        id: sp.id || `bm_${k}`,
        name: sp.name || sp.selectedWaterName || 'Закладка на карте',
        waterName: sp.selectedWaterName || sp.name || '',
        lat: Number(sp.lat),
        lon: Number(sp.lon),
        depth: Number(sp.depth) || stateObj.depth || 3
      });
    });
    (Array.isArray(stateObj.circleItems) ? stateObj.circleItems : []).forEach(ci => {
      if (!ci || ci.t !== 'spot' || !Number.isFinite(Number(ci.lat)) || !Number.isFinite(Number(ci.lon))) return;
      const k = `${Number(ci.lat).toFixed(4)}_${Number(ci.lon).toFixed(4)}`;
      if (seen.has(k)) return;
      seen.add(k);
      list.push({
        id: ci.id || `bm_${k}`,
        name: ci.wn || ci.lb || 'Точка на карте',
        waterName: ci.wn || ci.lb || '',
        lat: Number(ci.lat),
        lon: Number(ci.lon),
        depth: Number(ci.dp) || stateObj.depth || 3
      });
    });
    return list;
  };
  const mapBookmarks = buildMapBookmarksList(s);

  const formatSummaryBanner = (dObj, hObj, fishObj = currentFish, methodVal = currentMethodVal) => {
    const stNow = store.getState();
    const fUse = fishObj || currentFish;
    const mUse = methodVal || stNow.method;
    const hrPred = dObj.hours ? calcHourly(fUse, dObj, hObj, mUse, stNow.water, stNow.depth, stNow.normPress, dObj.iceState || stNow.iceState) : 50;
    const dayPeakPred = dObj.hours ? calcDayBest(fUse, dObj, mUse, stNow.water, stNow.depth, stNow.normPress, dObj.iceState || stNow.iceState) : hrPred;
    const tAirStr = (hObj.tAir > 0 ? '+' + hObj.tAir : hObj.tAir) + '°C';
    const predCol = hrPred >= 65 ? 'var(--good)' : (hrPred >= 35 ? 'var(--accent)' : 'var(--warn)');
    return `<b>Метеоархив и прогноз 10 км (${dObj.date}, ${String(hObj.hour).padStart(2, '0')}:00):</b> Воздух ${tAirStr} • Вода ~${dObj.waterTemp ?? 10}°C • Давление ${hObj.press} мм (Δ ${fmtDeltaPress(dObj.dP ?? 0)}) • Ветер ${hObj.windDir} ${hObj.wind} м/с • ${dObj.moon?.moonDay || 12} л.д.<br><span style="color:${predCol};font-weight:900;">Расчётный прогноз клёва «${escapeHtml(fUse.name)}» в этот час: ${hrPred}% (пик дня: ${dayPeakPred}%)</span>`;
  };
  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
      <div id="cwWeatherSummaryBox" style="padding:9px 11px;border-radius:var(--r-sm);background:var(--card);border:1px solid var(--border);font-size:var(--fs-xs);color:var(--accent);line-height:1.4;">
        ${formatSummaryBanner(day, hr)}
      </div>

      <!-- 1. Блок выбора локации улова (На карте или Из закладок карты) -->
      <div id="cwLocationPickerBlock" style="padding:9px 11px;border-radius:var(--r-sm);background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">
            ЛОКАЦИЯ УЛОВА (НА КАРТЕ ИЛИ ИЗ ЗАКЛАДОК):
          </label>
          <span id="cwCurrentLocBadge" style="font-size:12px;font-weight:800;color:var(--good);font-family:var(--font-mono);">
            ${escapeHtml(s.locLabel)} (${s.lat.toFixed(4)}°N, ${s.lon.toFixed(4)}°E)
          </span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;">
          <button type="button" class="btn btn-sm btn-accent" id="cwPickOnMapBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">
            Выбрать на карте
          </button>
          <button type="button" class="btn btn-sm" id="cwQuickAddBookmarkBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg>
            + В закладки карты
          </button>
        </div>
        <div>
          <select id="cwBookmarkSelect" style="width:100%;min-height:44px;">
            <option value="">Выбрать сохранённую точку из закладок карты (${mapBookmarks.length})...</option>
            ${mapBookmarks.map((bm, idx) => `
              <option value="${idx}">${escapeHtml(bm.name)} (${bm.lat.toFixed(3)}°N, ${bm.lon.toFixed(3)}°E)</option>
            `).join('')}
          </select>
        </div>
      </div>

      <!-- 2. Дата улова: аккуратные горизонтальные плашки 2x3 + календарь -->
      <div style="padding:9px 11px;border-radius:var(--r-sm);background:var(--card);border:1px solid var(--border);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <label for="cwDateInput" style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">ДАТА УЛОВА (ПЛАШКИ ДАТ ИЛИ КАЛЕНДАРЬ):</label>
          <input type="date" id="cwDateInput" class="input" value="${activeDateStr}" max="${todayStr}" style="max-width:165px;min-height:44px;padding:3px 8px;">
        </div>
        <div class="cw-date-plaques-grid" id="cwQuickDatesRow">
          ${quickDates.map(qd => `
            <button type="button" class="cw-date-plaque ${qd.date === activeDateStr ? 'active' : ''}" data-cw-quick-date="${qd.date}">
              <span style="font-weight:900;">${qd.title}</span>
              <span style="font-size:12px;opacity:0.85;">${qd.shortLbl}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div style="border-left:3px solid var(--accent);padding-left:8px;margin-bottom:2px;">
        <span style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">СТРОГАЯ ЦЕПОЧКА ПОИМКИ (УЧИТЫВАЕТСЯ В ПРОГНОЗЕ КЛЁВА):</span>
      </div>

      <!-- Шаг 1 без дублирующей кнопки ИИ-определителя (выбор фото с ИИ находится внизу формы) -->
      <div>
        <label for="cwFishId" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);">ШАГ 1. ПОЙМАННАЯ РЫБА (ИЗБРАННЫЕ ВВЕРХУ)</label>
        <select id="cwFishId" style="margin-top:3px;width:100%;">
          ${sortedSpecies.map(item => `<option value="${escHtml(item.id)}" data-fish="${escHtml(item.fish || item.name)}" ${item.id === currentFish.id ? 'selected' : ''}>${favSet.has(item.id) ? '' : ''}${escHtml(item.name)}</option>`).join('')}
        </select>
      </div>

      <div>
        <label for="cwMethod" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);">ШАГ 2. СНАСТЬ (ПОДХОДЯЩАЯ ПОД РЫБУ)</label>
        <select id="cwMethod" style="margin-top:3px;width:100%;">
          ${compatibleMethods.map(m => `<option value="${m.val}" ${m.val === currentMethodVal ? 'selected' : ''}>${String(m.text || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('')}
        </select>
      </div>

      <div>
        <label for="cwBaitSelect" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);">ШАГ 3. СЕЗОННАЯ НАЖИВКА / ПРИМАНКА</label>
        <select id="cwBaitSelect" style="margin-top:3px;width:100%;">
          ${seasonalBaits.map(b => `<option value="${escHtml(b)}" ${b === defaultBait ? 'selected' : ''}>${escHtml(b)}</option>`).join('')}
          <option value="__custom__">Свой вариант наживки / воблера...</option>
        </select>
        <input type="text" id="cwBaitCustom" class="input" value="${escHtml(defaultBait)}" placeholder="Уточните модель воблера, насадку или цвет..." style="margin-top:6px;width:100%;">
      </div>

      <!-- Шаг 4 и Шаг 5 выровнены на всю ширину без перекоса заголовков и без обрезания названий водоёмов и часов -->
      <div style="display:flex;flex-direction:column;gap:8px;padding:9px 11px;border-radius:var(--r-sm);background:var(--card);border:1px solid var(--border);">
        <div>
          <label for="cwWaterSelect" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);">ШАГ 4. БЛИЖАЙШИЙ ВОДОЁМ И ТОЧНОЕ НАЗВАНИЕ</label>
          <select id="cwWaterSelect" style="margin-top:3px;width:100%;">
            ${(s.nearbyWaters || []).map(w => `<option value="${escHtml(w.name || w.label)}" ${s.selectedWaterName === w.name ? 'selected' : ''}>${escHtml(String(w.label || '').replace(/<[^>]+>/g, '').replace(/\s*\[[^\]]*\]/g, '').trim())}</option>`).join('')}
            ${availWaters.map(w => `<option value="${escHtml(w.shortName)}">${escHtml(String(w.shortName || w.name || '').replace(/<[^>]+>/g, '').replace(/\s*\[[^\]]*\]/g, '').trim())}</option>`).join('')}
          </select>
          <input type="text" id="cwWaterName" class="input" value="${escapeHtml(initialWaterName)}" placeholder="Точное название реки, озера или протоки..." style="margin-top:6px;width:100%;">
        </div>
        <div>
          <label for="cwHour" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);">ШАГ 5. ЧАС ПОИМКИ (ПОЧАСОВОЙ КЭШ ПОГОДЫ)</label>
          <select id="cwHour" style="margin-top:3px;width:100%;">
            ${(day.hours || []).map(h => `<option value="${h.hour}" ${h.hour === activeHour ? 'selected' : ''}>${String(h.hour).padStart(2, '0')}:00 (${h.tAir > 0 ? '+' + h.tAir : h.tAir}°C, ${h.press} мм, ${h.wind} м/с)</option>`).join('')}
          </select>
        </div>
      </div>

      <!-- Вес и Длина в симметричной строке с выравниванием по нижнему краю (align-items: end), Совпадение с прогнозом — на всю ширину -->
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:end;">
        <div>
          <label for="cwWeight" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">ВЕС ТРОФЕЯ (КГ)</label>
          <input type="number" id="cwWeight" class="input" step="0.05" min="0" value="${initialWeightVal}" placeholder="Напр. 1.85" style="margin-top:3px;width:100%;">
        </div>
        <div>
          <label for="cwLength" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">ДЛИНА РЫБЫ (СМ)</label>
          <input type="number" id="cwLength" class="input" step="1" min="0" value="${initialLengthVal}" placeholder="Напр. 52" style="margin-top:3px;width:100%;">
        </div>
      </div>

      <div>
        <label for="cwMatch" style="display:block;font-weight:700;font-size:var(--fs-xs);color:var(--muted);">СОВПАДЕНИЕ С ПРОГНОЗОМ</label>
        <select id="cwMatch" style="margin-top:3px;width:100%;">
          <option value="yes" selected>Прогноз оправдался</option>
          <option value="no">Клёв вопреки прогнозу</option>
        </select>
      </div>

      <div id="cwPhotoSection" style="display:${(typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1')) ? 'none' : 'block'};">
        <div style="font-weight:700;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">ФОТОГРАФИЯ УЛОВА (АВТО-РАСПОЗНАВАНИЕ ВИДА И ВЕСА ИИ)</div>
        <input type="file" id="cwPhoto" accept="image/*" style="display:none;">
        <label for="cwPhoto" id="cwPhotoCustomPickerBtn" class="btn btn-accent klev-custom-file-btn" style="width:100%;min-height:44px;padding:8px 14px;border-radius:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;font-weight:800;margin:0;">
          <svg class="k-ico" width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="4" stroke="currentColor" stroke-width="1.8"/></svg>
          <span id="cwPhotoCustomPickerLbl">${photoDataUrl ? 'Заменить фотографию улова' : 'Выбрать или сделать фото улова'}</span>
        </label>
        <div id="cwPhotoPreviewRow" style="margin-top:6px;display:${photoDataUrl ? 'flex' : 'none'};align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:8px;">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
            <img id="cwPhotoThumbImg" src="${photoDataUrl || ''}" alt="Превью" style="width:48px;height:48px;object-fit:cover;border-radius:6px;border:1px solid var(--border);flex-shrink:0;cursor:pointer;">
            <div style="font-size:12px;line-height:1.35;min-width:0;">
              <b style="color:var(--good);">Фото прикреплено к записи</b>
              <div style="font-size:12px;color:var(--muted);">EXIF и GPS очищены в целях приватности</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button type="button" class="btn btn-sm" id="cwViewAttachedPhotoBtn" style="min-height:44px;padding:2px 8px;font-size:12px;font-weight:800;">Посмотреть</button>
            <button type="button" class="btn btn-sm btn-accent" id="cwDownloadAttachedPhotoBtn" style="min-height:44px;padding:2px 8px;font-size:12px;font-weight:800;">Скачать</button>
          </div>
        </div>
        <div id="cwAiPhotoBadge" style="margin-top:6px;display:none;padding:10px 12px;border-radius:var(--r-sm);font-size:12px;line-height:1.45;"></div>
      </div>

      <div style="margin-top:6px;">
        <button type="button" class="btn btn-accent" id="cwSubmitAndChatBtn" style="width:100%;min-height:44px;">Записать и отправить в чат</button>
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="cwSubmitBtn" style="min-height:44px;font-weight:900;">Записать в журнал</button>
  `;
  openModal('Запись улова «Я поймал» (календарь + 5-дневный кэш)', html, (bodyEl, footerEl) => {
    const dateInput = bodyEl.querySelector('#cwDateInput');
    const summaryBox = bodyEl.querySelector('#cwWeatherSummaryBox');
    const hourSel = bodyEl.querySelector('#cwHour');
    const fishSel = bodyEl.querySelector('#cwFishId');
    const methodSel = bodyEl.querySelector('#cwMethod');
    const baitSel = bodyEl.querySelector('#cwBaitSelect');
    const baitCustom = bodyEl.querySelector('#cwBaitCustom');
    const waterSel = bodyEl.querySelector('#cwWaterSelect');
    const waterNameInput = bodyEl.querySelector('#cwWaterName');
    const locBadge = bodyEl.querySelector('#cwCurrentLocBadge');
    const bookmarkSel = bodyEl.querySelector('#cwBookmarkSelect');

    const syncDateAndHourWeather = (nextDateStr, nextHourVal) => {
      if (nextDateStr) activeDateStr = nextDateStr;
      if (Number.isFinite(nextHourVal)) activeHour = nextHourVal;
      day = resolveDayWeatherForDate(store.getState(), activeDateStr, initialDayIdx);
      hr = (day.hours && day.hours[activeHour]) || day.hours?.[12] || { hour: activeHour, tAir: day.tDay || 8, press: day.pressAvg || 754, wind: day.windMax || 3, windDir: 'З' };
      if (dateInput && dateInput.value !== activeDateStr) {
        dateInput.value = activeDateStr;
      }
      bodyEl.querySelectorAll('[data-cw-quick-date]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-cw-quick-date') === activeDateStr);
      });
      const stCur = store.getState();
      const chosenFishObj = FISH_DB.find(x => x.id === (fishSel?.value || currentFish.id)) || currentFish;
      const chosenMethodVal = methodSel?.value || currentMethodVal;
      if (hourSel && Array.isArray(day.hours)) {
        hourSel.innerHTML = day.hours.map(h => {
          const hSc = calcHourly(chosenFishObj, day, h, chosenMethodVal, stCur.water, stCur.depth, stCur.normPress, day.iceState || stCur.iceState);
          return `<option value="${h.hour}" ${h.hour === activeHour ? 'selected' : ''}>${String(h.hour).padStart(2, '0')}:00 (${h.tAir > 0 ? '+' + h.tAir : h.tAir}°C, ${h.press} мм, ${h.wind} м/с • Прогноз ${hSc}%)</option>`;
        }).join('');
      }
      if (summaryBox) {
        summaryBox.innerHTML = formatSummaryBanner(day, hr, chosenFishObj, chosenMethodVal);
      }
    };

    // 1. Выбор точки на карте с возвратом в окно записи улова
    bodyEl.querySelector('#cwPickOnMapBtn')?.addEventListener('click', () => {
      const draft = {
        date: activeDateStr,
        dayIdx: initialDayIdx,
        hour: parseInt(hourSel?.value ?? activeHour, 10),
        fishId: fishSel?.value || currentFish.id,
        method: methodSel?.value || currentMethodVal,
        bait: baitCustom?.value || defaultBait,
        waterName: waterNameInput?.value || initialWaterName,
        weightKg: bodyEl.querySelector('#cwWeight')?.value || '',
        lengthCm: bodyEl.querySelector('#cwLength')?.value || '',
        photoDataUrl
      };
      if (typeof window !== 'undefined') {
        window.__KLEV_CATCH_WIZARD_PICK_SPOT__ = {
          active: true,
          prevRoute: store.getState().route || 'log',
          prefill: draft
        };
      }
      closeModal();
      router.navigate('geo');
      showToast('Нажмите на карту в месте поимки и нажмите «Подтвердить точку для улова»', 'info');
      flashHighlightElement(['#cwMapPickFloatingBanner', '#mapBox'], { scroll: true, block: 'center', delayMs: 120 });
    });

    // 2. Быстрое сохранение текущей точки в закладки карты прямо из окна записи улова
    bodyEl.querySelector('#cwQuickAddBookmarkBtn')?.addEventListener('click', async () => {
      const stNow = store.getState();
      const customTitle = (waterNameInput?.value || '').trim() || stNow.selectedWaterName || stNow.locLabel || 'Моя точка улова';
      const newSpot = {
        id: `spot_${Date.now()}`,
        name: `${stNow.locLabel} • ${customTitle}`,
        category: 'bite',
        lat: stNow.lat,
        lon: stNow.lon,
        water: stNow.water,
        selectedWaterName: customTitle,
        depth: stNow.depth,
        normPress: stNow.normPress
      };
      await storage.putToStore('spots', newSpot);
      const allSpots = await storage.getAllFromStore('spots');
      store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpots });
      const refreshedList = buildMapBookmarksList(store.getState());
      mapBookmarks.length = 0;
      refreshedList.forEach(x => mapBookmarks.push(x));
      if (bookmarkSel) {
        bookmarkSel.innerHTML = `<option value="">Выбрать сохранённую точку из закладок карты (${mapBookmarks.length})...</option>` +
          mapBookmarks.map((bm, idx) => `<option value="${idx}" ${bm.id === newSpot.id ? 'selected' : ''}>${escapeHtml(bm.name)} (${bm.lat.toFixed(3)}°N, ${bm.lon.toFixed(3)}°E)</option>`).join('');
      }
      showToast(`Точка «${newSpot.name}» добавлена в закладки карты`, 'good');
    });

    // 3. Выбор сохранённой закладки из выпадающего списка
    if (bookmarkSel) {
      bookmarkSel.addEventListener('change', (e) => {
        const idx = parseInt(e.target.value, 10);
        const chosenBm = Number.isFinite(idx) ? mapBookmarks[idx] : null;
        if (!chosenBm) return;
        setLocation(chosenBm.lat, chosenBm.lon, true);
        const stAfter = store.getState();
        if (waterNameInput) {
          waterNameInput.value = chosenBm.waterName || chosenBm.name || stAfter.selectedWaterName || initialWaterName;
        }
        if (locBadge) {
          locBadge.textContent = `${stAfter.locLabel} (${chosenBm.lat.toFixed(4)}°N, ${chosenBm.lon.toFixed(4)}°E)`;
        }
        syncDateAndHourWeather(activeDateStr, activeHour);
        showToast(`Выбрана закладка: ${chosenBm.name}`, 'good');
      });
    }

    if (dateInput) {
      dateInput.addEventListener('change', (e) => {
        if (e.target.value) {
          syncDateAndHourWeather(e.target.value, activeHour);
        }
      });
    }
    bodyEl.querySelectorAll('[data-cw-quick-date]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dStr = btn.getAttribute('data-cw-quick-date');
        if (dStr) syncDateAndHourWeather(dStr, activeHour);
      });
    });
    if (hourSel) {
      hourSel.addEventListener('change', (e) => {
        syncDateAndHourWeather(activeDateStr, parseInt(e.target.value, 10));
      });
    }
    if (fishSel) {
      fishSel.addEventListener('change', (e) => {
        const chosenId = e.target.value;
        const fObj = FISH_DB.find(x => x.id === chosenId) || FISH_DB[0];
        const newMethods = getCompatibleMethods(fObj, day.iceState || s.iceState, s.water, day.waterTemp);
        if (methodSel) {
          methodSel.innerHTML = newMethods.map(m => `<option value="${m.val}">${String(m.text || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('');
          const mVal = newMethods[0]?.val;
          const newBaits = getSeasonalBaitsForContext(fObj, mVal, day.waterTemp ?? 12, day.iceState || s.iceState);
          if (baitSel) {
            baitSel.innerHTML = newBaits.map(b => `<option value="${escHtml(b)}">${escHtml(b)}</option>`).join('') + '<option value="__custom__">Свой вариант...</option>';
            if (baitCustom) baitCustom.value = newBaits[0] || '';
          }
        }
      });
    }
    if (methodSel) {
      methodSel.addEventListener('change', (e) => {
        const chosenMethod = e.target.value;
        const chosenFishId = fishSel?.value || currentFish.id;
        const fObj = FISH_DB.find(x => x.id === chosenFishId) || currentFish;
        const newBaits = getSeasonalBaitsForContext(fObj, chosenMethod, day.waterTemp ?? 12, day.iceState || s.iceState);
        if (baitSel) {
          baitSel.innerHTML = newBaits.map(b => `<option value="${escHtml(b)}">${escHtml(b)}</option>`).join('') + '<option value="__custom__">Свой вариант...</option>';
          if (baitCustom) baitCustom.value = newBaits[0] || '';
        }
      });
    }
    if (baitSel && baitCustom) {
      baitSel.addEventListener('change', (e) => {
        if (e.target.value !== '__custom__') {
          baitCustom.value = e.target.value;
        } else {
          baitCustom.value = '';
          baitCustom.focus();
        }
      });
    }
    if (waterSel && waterNameInput) {
      waterSel.addEventListener('change', (e) => {
        waterNameInput.value = e.target.value;
      });
    }
    let photoHash = '';
    const fileInput = bodyEl.querySelector('#cwPhoto');
    const aiBadgeEl = bodyEl.querySelector('#cwAiPhotoBadge');
    if (fileInput) {
      fileInput.addEventListener('click', () => requestAppCameraAndPhotoAccess());
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
          const rawUrl = String(reader.result || '');
          const sanitized = await sanitizeCatchPhotoAndComputeHash(rawUrl);
          photoDataUrl = sanitized.cleanDataUrl;
          photoHash = sanitized.dHash;
          const prevRow = bodyEl.querySelector('#cwPhotoPreviewRow');
          const prevThumb = bodyEl.querySelector('#cwPhotoThumbImg');
          if (prevRow && prevThumb) {
            prevThumb.src = photoDataUrl;
            prevRow.style.display = 'flex';
          }
          const customPickerLbl = bodyEl.querySelector('#cwPhotoCustomPickerLbl');
          if (customPickerLbl) customPickerLbl.textContent = 'Заменить фотографию улова';
          showToast('Фото прикреплено (EXIF скрыт). Выполняется ИИ-проверка вида...', 'good');
          try {
            const aiRes = await analyzeFishPhotoHybrid(photoDataUrl, false);
            const top = aiRes?.topMatch;
            if (top && aiBadgeEl) {
              aiBadgeEl.style.display = 'block';
              const curSelectedFishId = fishSel?.value || currentFish.id;
              const curSelectedFishObj = FISH_DB.find(x => x.id === curSelectedFishId) || currentFish;
              const isDiffFromCurrent = (top.fishId !== curSelectedFishId);

              if (top.isRedBook) {
                aiBadgeEl.style.borderColor = 'var(--bad)';
                aiBadgeEl.style.background = 'rgba(239,68,68,0.12)';
                aiBadgeEl.innerHTML = `<b style="color:var(--bad);">ВНИМАНИЕ (ИИ ${top.confidence}%): ${escapeHtml(top.fish.name)} — КРАСНАЯ КНИГА!</b><br>Вид запрещён к изъятию (поймал — отпусти).`;
              } else if (isDiffFromCurrent) {
                aiBadgeEl.style.borderColor = 'var(--warn)';
                aiBadgeEl.style.background = 'rgba(245,158,11,0.12)';
                aiBadgeEl.innerHTML = `
                  <div style="display:flex;flex-direction:column;gap:6px;">
                    <div>
                      <b style="color:var(--warn);">Смотри, что определил ИИ по фото (${top.confidence}%):</b> <b>${escapeHtml(top.fish.name)}</b> (~${top.estimatedWeightKg} кг, ~${top.estimatedLengthCm} см).<br>
                      В настройках записи сейчас выбран <b>«${escapeHtml(curSelectedFishObj.name)}»</b>. Заменить рыбу для журнала?
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:2px;">
                      <button type="button" class="btn btn-sm btn-good" id="cwApplyAiDetectedBtn" style="min-height:44px;font-weight:900;">Да, заменить на «${escapeHtml(top.fish.name)}»</button>
                      <button type="button" class="btn btn-sm" id="cwKeepCurrentFishBtn" style="min-height:44px;font-weight:800;">Нет, оставить «${escapeHtml(curSelectedFishObj.name)}»</button>
                    </div>
                  </div>
                `;
              } else {
                aiBadgeEl.style.borderColor = 'var(--good)';
                aiBadgeEl.style.background = 'rgba(16,185,129,0.12)';
                aiBadgeEl.innerHTML = `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span><b>ИИ подтвердил (${top.confidence}%):</b> ${escapeHtml(top.fish.name)} • ~${top.estimatedWeightKg} кг (~${top.estimatedLengthCm} см)</span>
                    <button type="button" class="btn btn-sm btn-good" id="cwApplyAiDetectedBtn" style="min-height:44px;padding:2px 8px;font-size:12px;">Подставить вес/длину</button>
                  </div>
                `;
              }

              aiBadgeEl.querySelector('#cwApplyAiDetectedBtn')?.addEventListener('click', () => {
                if (fishSel) {
                  if (!Array.from(fishSel.options).some(o => o.value === top.fishId)) {
                    const opt = document.createElement('option');
                    opt.value = top.fishId;
                    opt.textContent = top.fish.name;
                    fishSel.prepend(opt);
                  }
                  fishSel.value = top.fishId;
                  fishSel.dispatchEvent(new Event('change'));
                }
                const wInp = bodyEl.querySelector('#cwWeight');
                const lInp = bodyEl.querySelector('#cwLength');
                if (wInp) wInp.value = String(top.estimatedWeightKg);
                if (lInp) lInp.value = String(top.estimatedLengthCm);
                aiBadgeEl.style.display = 'none';
                showToast(`Заменено на: ${top.fish.name} (${top.estimatedWeightKg} кг, ${top.estimatedLengthCm} см)`, 'good');
              });

              aiBadgeEl.querySelector('#cwKeepCurrentFishBtn')?.addEventListener('click', () => {
                aiBadgeEl.style.display = 'none';
                showToast(`Оставлен ваш выбор: ${curSelectedFishObj.name}`, 'info');
              });
            }
          } catch (err) {}
        };
        reader.readAsDataURL(file);
      });
    }
    const openAttachedViewer = () => {
      if (!photoDataUrl) return;
      const curFishObj = FISH_DB.find(x => x.id === (fishSel?.value || currentFish.id)) || currentFish;
      openCatchPhotoViewerModal({
        photoUrl: photoDataUrl,
        fishName: curFishObj.name || 'Улов',
        dateLabel: activeDateStr,
        weightKg: parseFloat(bodyEl.querySelector('#cwWeight')?.value) || 0,
        lengthCm: parseFloat(bodyEl.querySelector('#cwLength')?.value) || 0
      });
    };
    bodyEl.querySelector('#cwPhotoThumbImg')?.addEventListener('click', openAttachedViewer);
    bodyEl.querySelector('#cwViewAttachedPhotoBtn')?.addEventListener('click', openAttachedViewer);
    bodyEl.querySelector('#cwDownloadAttachedPhotoBtn')?.addEventListener('click', () => {
      if (!photoDataUrl) return;
      const curFishObj = FISH_DB.find(x => x.id === (fishSel?.value || currentFish.id)) || currentFish;
      downloadPhotoCrossPlatform(`klev_attached_${curFishObj.name}_${activeDateStr}.jpg`, photoDataUrl);
    });

    const saveWizardCatch = async () => {
      const chosenHr = parseInt(bodyEl.querySelector('#cwHour')?.value ?? activeHour, 10);
      const chosenDate = bodyEl.querySelector('#cwDateInput')?.value || activeDateStr;
      return await logCatch({
        date: chosenDate,
        dayIdx: initialDayIdx,
        hour: chosenHr,
        waterName: bodyEl.querySelector('#cwWaterName')?.value || '',
        fishId: bodyEl.querySelector('#cwFishId')?.value || currentFish.id,
        method: bodyEl.querySelector('#cwMethod')?.value || currentMethodVal,
        weightKg: bodyEl.querySelector('#cwWeight')?.value || 0,
        lengthCm: bodyEl.querySelector('#cwLength')?.value || 0,
        bait: bodyEl.querySelector('#cwBaitCustom')?.value || defaultBait,
        matchedForecast: bodyEl.querySelector('#cwMatch')?.value === 'yes',
        photoDataUrl: (typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1')) ? '' : photoDataUrl,
        photoHash: (typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1')) ? '' : photoHash
      });
    };
    const submitBtn = footerEl?.querySelector('#cwSubmitBtn') || bodyEl.querySelector('#cwSubmitBtn');
    if (submitBtn) {
      submitBtn.addEventListener('click', async () => {
        await saveWizardCatch();
        closeModal();
      });
    }
    const submitChatBtn = bodyEl.querySelector('#cwSubmitAndChatBtn');
    if (submitChatBtn) {
      submitChatBtn.addEventListener('click', async () => {
        const savedRec = await saveWizardCatch();
        closeModal();
        if (savedRec) {
          events.emit('circle:shareCatchToChat', { catchObj: savedRec });
        }
      });
    }
  }, true, { footerHtml });
}
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_CATCH_WIZARD__ = openCatchWizard;
  window.__KLEV_RENDER_LOG__ = renderLog;
}

function buildCatchFilterPopoverHtml(menuKey, activeRecords) {
  if (!menuKey) return '';
  if (menuKey === 'fish') {
    const caughtIds = new Set(activeRecords.map(c => c.fishId).filter(Boolean));
    const mainIds = ['pike', 'zander', 'perch', 'bream', 'crucian', 'carp', 'roach', 'burbot', 'chub', 'asp', 'tench', 'catfish', 'trout', 'grayling', 'whitefish', 'peled'];
    const fishOptions = [];
    const seen = new Set();
    FISH_DB.forEach(f => {
      if (caughtIds.has(f.id) && !seen.has(f.id)) {
        seen.add(f.id);
        const cnt = activeRecords.filter(c => c.fishId === f.id).length;
        fishOptions.push({ id: f.id, label: `${f.name} (${cnt})` });
      }
    });
    mainIds.forEach(fid => {
      if (!seen.has(fid)) {
        const f = FISH_DB.find(x => x.id === fid);
        if (f) {
          seen.add(f.id);
          fishOptions.push({ id: f.id, label: f.name });
        }
      }
    });
    return `
      <div class="glass-panel" id="logFilterPopoverBox" style="padding:10px 12px;margin-bottom:10px;border:1.5px solid var(--accent);border-radius:14px;background:var(--panel);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:12.5px;font-weight:900;color:var(--accent);">Фильтр по видам рыб</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn" data-filter-select-all="fish" style="padding:4px 9px;font-size:12px;">Выбрать все</button>
            <button type="button" class="pill-btn" data-filter-clear="fish" style="padding:4px 9px;font-size:12px;">Сбросить</button>
            <button type="button" class="pill-btn active" data-filter-done="1" style="padding:4px 10px;font-size:12px;font-weight:800;">Готово</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;max-height:230px;overflow-y:auto;padding-right:2px;">
          ${fishOptions.map(opt => {
            const isChecked = filterState.fishIds.has(opt.id);
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:var(--card);border:1px solid ${isChecked ? 'var(--accent)' : 'var(--border)'};cursor:pointer;font-size:12px;">
                <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(opt.label)}</span>
                <span class="klev-switch" style="flex-shrink:0;">
                  <input type="checkbox" data-log-filter-item="fish" value="${escHtml(opt.id)}" ${isChecked ? 'checked' : ''}>
                  <span class="klev-switch-slider"></span>
                </span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  if (menuKey === 'tackle') {
    return `
      <div class="glass-panel" id="logFilterPopoverBox" style="padding:10px 12px;margin-bottom:10px;border:1.5px solid var(--accent);border-radius:14px;background:var(--panel);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:12.5px;font-weight:900;color:var(--accent);">Фильтр по снасти</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn" data-filter-select-all="tackle" style="padding:4px 9px;font-size:12px;">Выбрать все</button>
            <button type="button" class="pill-btn" data-filter-clear="tackle" style="padding:4px 9px;font-size:12px;">Сбросить</button>
            <button type="button" class="pill-btn active" data-filter-done="1" style="padding:4px 10px;font-size:12px;font-weight:800;">Готово</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;">
          ${LOG_TACKLE_CATEGORIES.map(tName => {
            const isChecked = filterState.tackles.has(tName);
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:var(--card);border:1px solid ${isChecked ? 'var(--accent)' : 'var(--border)'};cursor:pointer;font-size:12px;">
                <span style="font-weight:700;">${escapeHtml(tName)}</span>
                <span class="klev-switch" style="flex-shrink:0;">
                  <input type="checkbox" data-log-filter-item="tackle" value="${escHtml(tName)}" ${isChecked ? 'checked' : ''}>
                  <span class="klev-switch-slider"></span>
                </span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  if (menuKey === 'season') {
    return `
      <div class="glass-panel" id="logFilterPopoverBox" style="padding:10px 12px;margin-bottom:10px;border:1.5px solid var(--accent);border-radius:14px;background:var(--panel);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:12.5px;font-weight:900;color:var(--accent);">Фильтр по сезону</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn" data-filter-select-all="season" style="padding:4px 9px;font-size:12px;">Выбрать все</button>
            <button type="button" class="pill-btn" data-filter-clear="season" style="padding:4px 9px;font-size:12px;">Сбросить</button>
            <button type="button" class="pill-btn active" data-filter-done="1" style="padding:4px 10px;font-size:12px;font-weight:800;">Готово</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          ${LOG_SEASON_CATEGORIES.map(sName => {
            const isChecked = filterState.seasons.has(sName);
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:var(--card);border:1px solid ${isChecked ? 'var(--accent)' : 'var(--border)'};cursor:pointer;font-size:12px;">
                <span style="font-weight:700;">${escapeHtml(sName)}</span>
                <span class="klev-switch" style="flex-shrink:0;">
                  <input type="checkbox" data-log-filter-item="season" value="${escHtml(sName)}" ${isChecked ? 'checked' : ''}>
                  <span class="klev-switch-slider"></span>
                </span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  return '';
}

export function renderLog(container) {
  if (!container) return;
  const s = store.getState();
  const activeFish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const allRecords = Array.isArray(s.catches) ? s.catches : [];
  const activeRecords = allRecords.filter(c => c && !c.markedForDeletion);
  const trashRecords = allRecords.filter(c => c && c.markedForDeletion);
  const filteredCatches = getCatches(filterState);
  const filtered = filteredCatches;
  const windowedCatches = sliceWindowedItems('log-catches', filteredCatches, 40);
  const visibleCatches = windowedCatches.visibleItems;
  const isDesktopViewOnly = isDesktopLogViewOnlyMode();
  if (isDesktopViewOnly && activeLogTab === 'trash') {
    activeLogTab = 'active';
  }
  const statsAll = getPersonalStats('all');
  const statsFish = getPersonalStats(activeFish.id);

  const fishCount = filterState.fishIds.size;
  const tackleCount = filterState.tackles.size;
  const seasonCount = filterState.seasons.size;
  const hasAnyFilter = fishCount > 0 || tackleCount > 0 || seasonCount > 0 || (filterState.fishId && filterState.fishId !== 'all') || (filterState.cond && filterState.cond !== 'all');

  container.innerHTML = `
    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;margin-bottom:10px;">
        <h2 style="font-size:clamp(18px,4.8vw,22px);font-weight:900;margin:0;letter-spacing:-0.4px;white-space:nowrap;flex-shrink:0;">Журнал</h2>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:nowrap;flex-shrink:0;">
          <button type="button" class="pill-btn" id="logOpenAiScannerBtn" style="padding:7px 11px;font-size:clamp(11.5px,3vw,13px);white-space:nowrap;flex-shrink:0;" title="Определить вид рыбы и вес по фотографии">
            <span>По фото (ИИ)</span>
          </button>
          <button type="button" class="pill-btn active" id="logOpenWizardBtn" style="padding:7px 11px;font-size:clamp(11.5px,3vw,13px);white-space:nowrap;flex-shrink:0;">
            <span>+ Запись</span>
          </button>
        </div>
      </div>

      <!-- 3 KPI-карточки в ряд строго по макету ux_journal.jpg -->
      ${(() => {
        const totalKg = Math.round(activeRecords.reduce((acc, r) => acc + (parseFloat(r.weightKg) || 0), 0) * 10) / 10;
        const bestPressVal = statsAll.avgPress || statsFish.avgPress || 756;
        return `
          <div class="journal-kpi-grid" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">
            <div class="glass-panel" style="position:relative;padding:11px 12px;border-radius:18px;">
              <span style="position:absolute;top:9px;right:10px;color:var(--muted);opacity:0.85;"><svg class="k-svg" style="width:18px;height:18px;"><use href="#icon-forecast"></use></svg></span>
              <div style="font-size:20px;font-weight:900;line-height:1.15;margin-top:6px;">${activeRecords.length}</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700;">выездов (${statsAll.successCount}/${statsAll.blankCount})</div>
            </div>
            <div class="glass-panel" style="position:relative;padding:11px 12px;border-radius:18px;">
              <span style="position:absolute;top:9px;right:10px;color:var(--muted);opacity:0.85;"><svg class="k-svg" style="width:18px;height:18px;"><use href="#ui-scale"></use></svg></span>
              <div style="font-size:20px;font-weight:900;line-height:1.15;margin-top:6px;">${totalKg} кг</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700;">общий улов</div>
            </div>
            <div class="glass-panel" style="position:relative;padding:11px 12px;border-radius:18px;">
              <span style="position:absolute;top:9px;right:10px;color:var(--muted);opacity:0.85;"><svg class="k-svg" style="width:18px;height:18px;"><use href="#icon-fish"></use></svg></span>
              <div style="font-size:20px;font-weight:900;line-height:1.15;margin-top:6px;">${bestPressVal} мм</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700;">лучший клёв</div>
            </div>
          </div>
        `;
      })()}

      <!-- Блок автоматического подтягивания 4-часового метеоархива (00:00..20:00) и статус D1 / Гость -->
      ${(() => {
        const guestLocked = isGuestJournalRestricted();
        const curDay = (s.weatherDays && (s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0])) || null;
        const hrs = (curDay && Array.isArray(curDay.hours)) ? curDay.hours : [];
        const slices4h = [0, 4, 8, 12, 16, 20].map(h => {
          const hObj = hrs.find(x => Number(x.hour) === h) || hrs[h] || { hour: h, tAir: curDay?.tDay ?? 8, press: curDay?.pressAvg ?? 754, wind: curDay?.windMax ?? 3 };
          return { hour: h, tAir: Math.round(Number(hObj.tAir ?? 8)), press: Math.round(Number(hObj.press ?? 754)), wind: Math.round(Number(hObj.wind ?? 3)) };
        });
        return `
          <div class="glass-panel" id="logDesktopMeteoArchiveCard" style="padding:10px 12px;margin-bottom:10px;border-radius:14px;border:1px solid ${guestLocked ? 'var(--warn)' : 'var(--accent)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <div style="font-size:12.5px;font-weight:900;color:${guestLocked ? 'var(--warn)' : 'var(--accent)'};">
                  ${guestLocked ? 'ДЕМО-РЕЖИМ ЖУРНАЛА (СТАТУС: ЗАКРЫТО • ГОСТЕВОЙ ID)' : 'МЕТЕОАРХИВ 4Ч ДЛЯ БЫСТРОЙ ЗАПИСИ УЛОВА (D1 ВКЛ)'}
                </div>
                <div style="font-size:12px;color:var(--muted);font-weight:700;">
                  ${guestLocked
                    ? 'Для сохранения уловов и привязки метеоархива войдите в постоянный Рыболовный ID'
                    : 'Нажмите на 4-часовой срез погоды, чтобы открыть запись улова с автоподстановкой давления и температуры'}
                </div>
              </div>
              ${guestLocked ? `
                <button type="button" class="btn btn-sm btn-accent" id="logGuestOpenGlassAuthBtn" style="min-height:44px;padding:4px 12px;font-size:12px;font-weight:800;">
                  Войти в Рыболовный ID
                </button>
              ` : `<span class="pill pill-good" style="font-size:12px;font-weight:900;">D1 ВКЛ</span>`}
            </div>
            <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;">
              ${slices4h.map(sl => `
                <button type="button" class="btn btn-sm" data-log-prefill-hour="${sl.hour}" style="padding:6px 4px;border-radius:10px;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;">
                  <span style="font-size:12px;font-weight:900;color:var(--accent);">${String(sl.hour).padStart(2, '0')}:00</span>
                  <span style="font-size:12px;font-weight:800;color:var(--text);">${sl.tAir > 0 ? '+' + sl.tAir : sl.tAir}°C</span>
                  <span style="font-size:12px;color:var(--muted);font-weight:700;">${sl.press} мм</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      })()}

      <!-- Панель вкладок Активные / Корзина и единой кнопки меню «Резервная копия и перенос ▾» -->
      <div class="glass-panel" style="padding:10px 12px;margin-bottom:10px;display:flex;flex-direction:column;gap:8px;position:relative;">
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
            <button type="button" class="pill-btn ${activeLogTab === 'active' ? 'active' : ''}" style="padding:6px 6px;font-size:12px;justify-content:center;width:100%;" id="logTabActiveBtn">
              Активные (${activeRecords.length})
            </button>
            <button type="button" class="pill-btn ${activeLogTab === 'trash' ? 'active' : ''}" style="padding:6px 6px;font-size:12px;justify-content:center;width:100%;" id="logTabTrashBtn">
              Корзина (${trashRecords.length})
            </button>
            <button type="button" class="pill-btn" id="logBlankTripBtn" style="padding:6px 6px;font-size:12px;justify-content:center;width:100%;" title="Зафиксировать выезд без поклёвок">
              0 поклёвок
            </button>
          </div>
          <div style="display:grid;grid-template-columns:${activeLogTab === 'trash' && trashRecords.length > 0 ? 'repeat(2,minmax(0,1fr))' : '1fr'};gap:6px;position:relative;">
            ${activeLogTab === 'trash' && trashRecords.length > 0 ? `
              <button type="button" class="pill-btn" id="logPurgeAllTrashBtn" style="padding:6px 10px;font-size:12px;color:var(--bad);border-color:var(--bad);justify-content:center;width:100%;">
                Очистить корзину
              </button>
            ` : ''}
            <button type="button" class="pill-btn ${isLogBackupMenuOpen ? 'active' : ''}" style="padding:6px 11px;font-size:12px;font-weight:800;white-space:nowrap;justify-content:center;width:100%;" id="logBackupMenuBtn">
              Резервная копия и перенос ▾
            </button>
          </div>
        </div>

        <!-- Выпадающее меню (поповер) резервного копирования -->
        <div id="logBackupMenuPopover" style="display:${isLogBackupMenuOpen ? 'flex' : 'none'};flex-direction:column;gap:6px;padding:10px;border-radius:12px;background:var(--card);border:1.5px solid var(--accent);margin-top:2px;">
          <button type="button" class="btn btn-sm" id="logExportBtn" data-log-export-json="1" style="width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;text-align:left;min-height:44px;">
            <span id="logExportJsonBtn" style="font-weight:800;font-size:12.5px;color:var(--text);">Сохранить резервную копию (.JSON)</span>
            <span style="font-size:12px;color:var(--muted);font-weight:500;">Все уловы, фото, точки и маршруты для переноса на другое устройство</span>
          </button>
          <button type="button" class="btn btn-sm" id="logExportCsvBtn" style="width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;text-align:left;min-height:44px;">
            <span style="font-weight:800;font-size:12.5px;color:var(--text);">Выгрузить таблицу для Excel (.CSV)</span>
            <span style="font-size:12px;color:var(--muted);font-weight:500;">Таблица уловов для анализа на компьютере</span>
          </button>
          <button type="button" class="btn btn-sm" id="logImportBtn" style="width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;text-align:left;min-height:44px;">
            <span id="logImportFileLabel" style="font-weight:800;font-size:12.5px;color:var(--accent);">Восстановить данные из файла</span>
            <span style="font-size:12px;color:var(--muted);font-weight:500;">Загрузить ранее сохранённую копию .JSON или .CSV</span>
          </button>
          <input type="file" id="logImportInput" data-log-import-input="1" accept=".json,.csv,application/json,text/csv,*/*" style="display:none;">
          <input type="file" id="logImportFileInput" data-log-import-input="1" accept=".json,.csv,application/json,text/csv,*/*" style="display:none;">
        </div>

        ${statsAll.top3Baits.length > 0 ? `
          <div style="font-size:12px;color:var(--muted);padding-top:4px;border-top:1px solid var(--border);">
            Рабочие приманки: <b style="color:var(--accent);">${statsAll.top3Baits.map(escapeHtml).join(' • ')}</b>
            ${statsAll.matchRate !== null ? ` • Точность прогноза: <b style="color:var(--good);">${statsAll.matchRate}%</b>` : ''}
          </div>
        ` : ''}
      </div>

      ${activeLogTab === 'trash' ? `
        <div style="padding:10px 12px;margin-bottom:10px;background:rgba(245,158,11,0.10);border:1px solid var(--warn);border-radius:var(--r-sm);font-size:var(--fs-xs);color:var(--text);line-height:1.42;">
          <b>Защита от случайного удаления:</b> помеченные записи хранятся здесь до вашего подтверждения. Вы можете вернуть любую запись обратно в журнал или окончательно удалить её (вместе с публикацией в «Круге»).
        </div>
        ${trashRecords.length === 0 ? `
          <div style="padding:18px;text-align:center;background:var(--card);border:1px dashed var(--border);border-radius:var(--r-sm);color:var(--muted);font-size:var(--fs-sm);">
            В разделе «Помеченные на удаление» сейчас пусто.
          </div>
        ` : `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:10px;">
            ${trashRecords.map(c => {
              const cleanDateStr = cleanCatchDateLabel(c.dateLabel || c.date, c);
              return `
              <div class="glass-panel" style="background:var(--card);padding:10px 12px;border:1.5px dashed var(--warn);border-radius:16px;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span style="font-weight:800;font-size:var(--fs-md);color:var(--warn);"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg> ${escapeHtml(c.fishName)} ${c.weightKg ? `• ${c.weightKg} кг` : ''}</span>
                  <span class="pill pill-warn" style="font-size:12px;">На удаление</span>
                </div>
                <div style="font-size:var(--fs-xs);color:var(--muted);">
                  <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="16" rx="3" fill="rgba(56,189,248,0.14)" stroke="currentColor" stroke-width="1.8"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="7" y="13" width="3" height="3" rx="0.8" fill="#38bdf8"/><rect x="14" y="13" width="3" height="3" rx="0.8" fill="#10b981"/></svg> ${escapeHtml(cleanDateStr)}, ${String(c.hour ?? 12).padStart(2, '0')}:00 • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> ${escapeHtml(c.locLabel || 'Водоём')}
                </div>
                <div style="font-size:var(--fs-xs);color:var(--accent);">Наживка / приманка: <b>${escapeHtml(c.bait || '—')}</b></div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                  <button type="button" class="pill-btn active" data-restore-catch="${escHtml(c.id)}" data-fish="${escHtml(c.fish || c.fishName || '')}" data-water="${escHtml(c.water || c.waterName || '')}" style="flex:1;padding:6px 10px;font-size:12px;color:var(--good);border-color:var(--good);">Восстановить</button>
                  <button type="button" class="pill-btn" data-purge-catch="${escHtml(c.id)}" style="flex:1;padding:6px 10px;font-size:12px;color:var(--bad);border-color:var(--bad);">Удалить навсегда</button>
                </div>
              </div>
            `;
            }).join('')}
          </div>
        `}
      ` : `

        <!-- 3 выпадающих мультиселект-фильтра (Рыбы, Снасть, Сезон) -->
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" class="pill-btn ${activeLogDropdownMenu === 'fish' || fishCount > 0 ? 'active' : ''}" data-log-filter-menu="fish" style="flex:1;min-width:92px;justify-content:space-between;padding:6px 10px;font-size:12px;font-weight:800;white-space:nowrap;">
            <span>Рыбы${fishCount > 0 ? ` (${fishCount})` : ''}</span>
            <span style="font-size:12px;opacity:0.8;">▾</span>
          </button>
          <button type="button" class="pill-btn ${activeLogDropdownMenu === 'tackle' || tackleCount > 0 ? 'active' : ''}" data-log-filter-menu="tackle" style="flex:1;min-width:92px;justify-content:space-between;padding:6px 10px;font-size:12px;font-weight:800;white-space:nowrap;">
            <span>Снасть${tackleCount > 0 ? ` (${tackleCount})` : ''}</span>
            <span style="font-size:12px;opacity:0.8;">▾</span>
          </button>
          <button type="button" class="pill-btn ${activeLogDropdownMenu === 'season' || seasonCount > 0 ? 'active' : ''}" data-log-filter-menu="season" style="flex:1;min-width:92px;justify-content:space-between;padding:6px 10px;font-size:12px;font-weight:800;white-space:nowrap;">
            <span>Сезон${seasonCount > 0 ? ` (${seasonCount})` : ''}</span>
            <span style="font-size:12px;opacity:0.8;">▾</span>
          </button>
          ${hasAnyFilter ? `
            <button type="button" class="pill-btn" id="logResetAllFiltersBtn" style="padding:6px 10px;font-size:12px;color:var(--warn);border-color:var(--warn);white-space:nowrap;">
              Сбросить
            </button>
          ` : ''}
        </div>

        ${buildCatchFilterPopoverHtml(activeLogDropdownMenu, activeRecords)}

        ${filtered.length === 0 ? `
          <div style="padding:16px;text-align:center;background:var(--card);border-radius:var(--r-sm);color:var(--muted);font-size:var(--fs-sm);">
            ${hasAnyFilter ? 'Нет записей, подходящих под выбранные фильтры. Нажмите «Сбросить», чтобы показать все уловы.' : 'Записей пока нет. Нажмите <b>«+ Запись»</b>, чтобы выбрать дату за последние 5 дней (или сегодня) — почасовой прогноз подставится автоматически!'}
          </div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${visibleCatches.map(c => {
              const isExpanded = expandedEntryIds.has(c.id);
              const cleanDate = cleanCatchDateLabel(c.dateLabel || c.date, c);
              const timeStr = `${String(c.hour ?? 12).padStart(2, '0')}:00`;
              const catchPhotoSrc = resolveCatchPhotoSrc(c);
              const hasPhoto = Boolean(catchPhotoSrc);
              const badgeText = c.isBlankTrip
                ? '0 поклёвок'
                : ([c.weightKg ? `${c.weightKg} кг` : '', c.lengthCm ? `${c.lengthCm} см` : '', c.count ? `${c.count} шт.` : ''].filter(Boolean).join(' • ') || 'Улов');
              const waterLabel = c.waterName || c.locLabel || 'Водоём';
              const tackleName = getMethodDisplayLabel(c.method);
              const seasonName = classifyCatchSeasonCategory(c);

              return `
              <div class="glass-panel catch-item ${isExpanded ? 'expanded' : 'collapsed'}" data-catch-card-id="${escHtml(c.id)}" style="background:var(--card);padding:10px 12px;border-radius:16px;border:1px solid ${isExpanded ? 'var(--accent)' : 'var(--border)'};display:flex;flex-direction:column;gap:8px;cursor:pointer;transition:border-color 0.2s ease;">
                <!-- Компактная строка-шапка карточки улова -->
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;" data-toggle-catch-card="${escHtml(c.id)}">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
                    ${hasPhoto ? `
                      <img src="${escapeHtml(catchPhotoSrc)}" alt="${escHtml(c.fishName)}" data-catch-Photo-zoom="${escHtml(c.id)}" data-view-catch-photo="${escHtml(c.id)}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;border:1px solid var(--border);flex-shrink:0;">
                    ` : `
                      <div style="width:44px;height:44px;border-radius:10px;background:rgba(56,189,248,0.10);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--accent);overflow:hidden;padding:3px;">
                        <img src="assets/fish/${escHtml(c.fish || 'pike')}.png" alt="${escHtml(c.fishName)}" style="width:100%;height:100%;object-fit:contain;display:block;" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='block';">
                        <svg class="k-svg" style="width:20px;height:20px;display:none;"><use href="#icon-fish"></use></svg>
                      </div>
                    `}
                    <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;">
                      <div class="catch-item-row1-date" style="font-size:12px;color:var(--muted);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                        ${escapeHtml(cleanDate)}, ${timeStr} • ${escapeHtml(waterLabel)}
                      </div>
                      <div class="catch-item-row2-fish" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="font-weight:800;font-size:14px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.fishName)}</span>
                        <span class="pill ${c.isBlankTrip ? 'pill-warn' : 'pill-good'}" style="font-size:12px;padding:1px 7px;font-weight:800;">${escapeHtml(badgeText)}</span>
                      </div>
                    </div>
                  </div>

                </div>

                <!-- Полный блок деталей (показывается при раскрытии) -->
                <div class="catch-item-details" style="display:${isExpanded ? 'flex' : 'none'};flex-direction:column;gap:8px;padding-top:8px;border-top:1px solid var(--border);">
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;font-size:12px;">
                    <div style="padding:6px 8px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                      <div style="color:var(--muted);font-size:12px;">Снасть и сезон</div>
                      <div style="font-weight:800;color:var(--text);margin-top:1px;">${escapeHtml(tackleName)} • ${escapeHtml(seasonName)}</div>
                    </div>
                    <div style="padding:6px 8px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                      <div style="color:var(--muted);font-size:12px;">Приманка / насадка</div>
                      <div style="font-weight:800;color:var(--accent);margin-top:1px;">${escapeHtml(c.bait || 'По сезону')}</div>
                    </div>
                    <div style="padding:6px 8px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                      <div style="color:var(--muted);font-size:12px;">Локация и глубина</div>
                      <div style="font-weight:800;color:var(--text);margin-top:1px;">${escapeHtml(c.locLabel || waterLabel)} (${Number(c.depth || 2).toFixed(1)} м)</div>
                    </div>
                  </div>

                  <div style="display:flex;gap:4px;flex-wrap:wrap;">
                    ${createPill({ text: `Воздух ${(c.tAir ?? 10) > 0 ? '+' + (c.tAir ?? 10) : (c.tAir ?? 10)}°C`, tone: 'neutral' })}
                    ${createPill({ text: `Вода ${c.waterTemp ?? 10}°C`, tone: 'neutral' })}
                    ${createPill({ text: `${c.press ?? 754} мм (Δ${c.dP ?? 0})`, tone: 'neutral' })}
                    ${createPill({ text: `${c.windDir || 'З'} ${c.wind ?? 3} м/с`, tone: 'neutral' })}
                    ${Number.isFinite(c.predictedScore) ? createPill({ text: `Прогноз: ${c.predictedScore}%`, tone: c.predictedScore >= 60 ? 'good' : (c.predictedScore >= 35 ? 'ice' : 'warn') }) : ''}
                    ${createPill({ text: c.matchedForecast ? 'Прогноз совпал' : 'Вопреки прогнозу', tone: c.matchedForecast ? 'good' : 'warn' })}
                  </div>

                  ${c.notes ? `
                    <div style="font-size:12px;color:var(--text);padding:6px 8px;border-radius:8px;background:var(--panel);border:1px solid var(--border);">
                      <b>Заметка:</b> ${escapeHtml(c.notes)}
                    </div>
                  ` : ''}

                  ${hasPhoto ? `
                    <div style="display:flex;flex-direction:column;gap:6px;">
                      <div style="position:relative;cursor:pointer;overflow:hidden;border-radius:10px;border:1px solid var(--border);background:#050811;" data-catch-Photo-zoom="${escHtml(c.id)}" data-view-catch-photo="${escHtml(c.id)}" title="Нажмите для полноэкранного просмотра фото">
                        <img src="${escapeHtml(catchPhotoSrc)}" alt="Улов ${escHtml(c.fishName || c.fish)}" style="width:100%;max-height:175px;object-fit:cover;display:block;">
                      </div>
                      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
                        <button type="button" class="pill-btn" data-catch-Photo-zoom="${escHtml(c.id)}" data-view-catch-photo="${escHtml(c.id)}" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;">
                          Посмотреть фото
                        </button>
                        <button type="button" class="pill-btn active" data-download-catch-photo="${escHtml(c.id)}" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;">
                          Скачать фото
                        </button>
                      </div>
                    </div>
                  ` : ''}

                  <!-- Кнопки действий в раскрытой карточке -->
                  <div style="display:flex;gap:6px;flex-wrap:wrap;padding-top:4px;">
                    <button type="button" class="pill-btn active" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;" data-share-circle-id="${escHtml(c.id)}" data-share-catch="${escHtml(c.id)}" title="Отправить улов в Круг с размытием координат ±5 км">
                      Поделиться в Круге
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;" data-chat-share-catch="${escHtml(c.id)}" title="Отправить карточку улова в чат">
                      В чат
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;" data-goto-map-lat="${Number(c.lat ?? s.lat)}" data-goto-map-lon="${Number(c.lon ?? s.lon)}" data-goto-map-id="${escHtml(c.id)}" title="Показать точку улова на карте">
                      На карте
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;color:var(--good);border-color:rgba(16,185,129,0.45);font-weight:800;" data-clone-id="${escHtml(c.id)}" data-apply-catch-rig="${escHtml(c.id)}" data-fish="${escHtml(c.fish || c.fishName || '')}" data-water="${escHtml(c.water || c.waterName || '')}" title="Повторить запись или применить снасть">
                      Дубль
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;color:var(--bad);border-color:rgba(239,68,68,0.45);font-weight:800;" data-delete-id="${escHtml(c.id)}" data-del-catch="${escHtml(c.id)}" title="Пометить на удаление">
                      Удалить
                    </button>
                  </div>
                </div>
              </div>
            `;
            }).join('')}
            ${renderVirtualSentinelHtml('log-catches', windowedCatches.remainingCount, 'Показать ещё уловы')}
          </div>
        `}
      `}
    </div>
  `;
  bindLogEvents(container);
  bindInfiniteScrollSentinel(container, 'log-catches', () => {
    const snap = captureScrollAndFocusState(container);
    renderLog(container);
    restoreScrollAndFocusState(container, snap);
  });
}

function bindLogEvents(container) {
  const openBtn = container.querySelector('#logOpenWizardBtn');
  if (openBtn) openBtn.addEventListener('click', () => openCatchWizard());
  const aiScanBtn = container.querySelector('#logOpenAiScannerBtn');
  if (aiScanBtn) aiScanBtn.addEventListener('click', () => openFishPhotoScannerModal());
  const blankBtn = container.querySelector('#logBlankTripBtn');
  if (blankBtn) blankBtn.addEventListener('click', () => logBlankTrip());

  container.querySelector('#logTabActiveBtn')?.addEventListener('click', () => {
    activeLogTab = 'active';
    renderLog(container);
  });
  container.querySelector('#logTabTrashBtn')?.addEventListener('click', () => {
    activeLogTab = 'trash';
    renderLog(container);
  });

  // Меню «Резервная копия и перенос ▾»
  const backupMenuBtn = container.querySelector('#logBackupMenuBtn');
  if (backupMenuBtn) {
    backupMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      isLogBackupMenuOpen = !isLogBackupMenuOpen;
      const pop = container.querySelector('#logBackupMenuPopover');
      if (pop) {
        pop.style.display = isLogBackupMenuOpen ? 'flex' : 'none';
      }
      backupMenuBtn.classList.toggle('active', isLogBackupMenuOpen);
    });
  }

  // Мультиселект-фильтры: открытие / закрытие поповеров
  container.querySelectorAll('[data-log-filter-menu]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      triggerHaptic('selection');
      e.stopPropagation();
      const key = btn.getAttribute('data-log-filter-menu');
      activeLogDropdownMenu = (activeLogDropdownMenu === key) ? null : key;
      renderLog(container);
    });
  });

  container.querySelectorAll('[data-filter-done]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      activeLogDropdownMenu = null;
      renderLog(container);
    });
  });

  container.querySelectorAll('[data-filter-select-all]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.getAttribute('data-filter-select-all');
      if (key === 'fish') {
        container.querySelectorAll('input[data-log-filter-item="fish"]').forEach(inp => {
          filterState.fishIds.add(inp.value);
        });
      } else if (key === 'tackle') {
        LOG_TACKLE_CATEGORIES.forEach(t => filterState.tackles.add(t));
      } else if (key === 'season') {
        LOG_SEASON_CATEGORIES.forEach(s => filterState.seasons.add(s));
      }
      renderLog(container);
    });
  });

  container.querySelectorAll('[data-filter-clear]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.getAttribute('data-filter-clear');
      if (key === 'fish') {
        filterState.fishIds.clear();
        filterState.fishId = 'all';
      } else if (key === 'tackle') {
        filterState.tackles.clear();
      } else if (key === 'season') {
        filterState.seasons.clear();
      }
      renderLog(container);
    });
  });

  container.querySelector('#logResetAllFiltersBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    filterState.fishIds.clear();
    filterState.tackles.clear();
    filterState.seasons.clear();
    filterState.fishId = 'all';
    filterState.cond = 'all';
    activeLogDropdownMenu = null;
    renderLog(container);
  });

  container.querySelectorAll('input[data-log-filter-item]').forEach(inp => {
    inp.addEventListener('change', (e) => {
      triggerHaptic('selection');
      e.stopPropagation();
      const group = inp.getAttribute('data-log-filter-item');
      const val = inp.value;
      const targetSet = group === 'fish' ? filterState.fishIds : (group === 'tackle' ? filterState.tackles : filterState.seasons);
      if (inp.checked) {
        targetSet.add(val);
      } else {
        targetSet.delete(val);
      }
      if (group === 'fish') {
        filterState.fishId = filterState.fishIds.size === 1 ? Array.from(filterState.fishIds)[0] : 'all';
      }
      renderLog(container);
    });
  });

  // Сворачивание / разворачивание карточек улова
  container.querySelectorAll('.catch-item[data-catch-card-id]').forEach(cardEl => {
    cardEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-delete-id], [data-del-catch], [data-clone-id], [data-apply-catch-rig], [data-share-circle-id], [data-share-catch], [data-chat-share-catch], [data-goto-map-lat], [data-catch-Photo-zoom], [data-view-catch-photo], [data-download-catch-photo]')) {
        return;
      }
      const id = cardEl.getAttribute('data-catch-card-id');
      if (!id) return;
      if (expandedEntryIds.has(id)) {
        expandedEntryIds.delete(id);
      } else {
        expandedEntryIds.add(id);
      }
      renderLog(container);
    });
  });

  container.querySelector('#logPurgeAllTrashBtn')?.addEventListener('click', () => {
    const trashList = (store.getState().catches || []).filter(c => c && c.markedForDeletion);
    if (!trashList.length) return;
    openConfirmDeleteModal({
      title: 'Очистить «Помеченные на удаление»?',
      message: `Вы действительно хотите безвозвратно удалить все помеченные записи (${trashList.length} шт.) из журнала уловов?`,
      confirmLabel: `Удалить все (${trashList.length})`,
      extraCheckboxLabel: 'Также удалить связанные с этими уловами публикации из «Круга» и с карты',
      extraCheckboxDefault: true,
      onConfirm: async (removeCircle) => {
        for (const item of trashList) {
          await deleteCatch(item.id, removeCircle);
        }
        activeLogTab = 'active';
        showToast(' Все помеченные записи окончательно удалены', 'info');
        renderLog(container);
      }
    });
  });

  const handleExportJson = (e) => {
    if (e) e.stopPropagation();
    const sNow = store.getState();
    const fullBackup = storage.exportFullProfileBackup(sNow);
    const cCount = fullBackup.summary?.catchesCount || 0;
    const pCount = fullBackup.summary?.catchesWithPhotoCount || 0;
    const spCount = (fullBackup.summary?.savedSpotsCount || 0) + (fullBackup.summary?.personalMapPointsCount || 0);
    const fname = `klev-pro-backup-full-${new Date().toISOString().slice(0, 10)}.json`;
    downloadFileCrossPlatform(fname, JSON.stringify(fullBackup, null, 2), 'application/json;charset=utf-8');
    isLogBackupMenuOpen = false;
    showToast(`Сохранён полный архив: уловов ${cCount} (с фото: ${pCount}), личных точек/слипов: ${spCount}`, 'good');
    renderLog(container);
  };
  container.querySelector('#logExportBtn')?.addEventListener('click', handleExportJson);

  const expCsvBtn = container.querySelector('#logExportCsvBtn');
  if (expCsvBtn) {
    expCsvBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const list = (store.getState().catches || []).filter(c => c && !c.markedForDeletion);
      const header = ['date', 'hour', 'fishId', 'fishName', 'weightKg', 'lengthCm', 'locLabel', 'waterName', 'depth', 'method', 'bait', 'tAir', 'waterTemp', 'press', 'wind', 'matchedForecast'];
      const rows = list.map(c => header.map(k => `"${String(c[k] ?? '').replace(/"/g, '""')}"`).join(','));
      const csv = '\uFEFF' + header.join(',') + '\n' + rows.join('\n');
      const fname = `klev-pro-catches-${new Date().toISOString().slice(0, 10)}.csv`;
      downloadFileCrossPlatform(fname, csv, 'text/csv;charset=utf-8');
      isLogBackupMenuOpen = false;
      showToast(` Таблица уловов (${list.length} зап.) сохранена в файл ${fname}`, 'good');
      renderLog(container);
    });
  }

  const impBtn = container.querySelector('#logImportBtn');
  const impInputPrimary = container.querySelector('#logImportInput') || container.querySelector('#logImportFileInput');
  if (impBtn && impInputPrimary) {
    impBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      impInputPrimary.click();
    });
  }

  container.querySelectorAll('input[data-log-import-input]').forEach(impLogInput => {
    impLogInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const text = String(reader.result || '').trim();
          let incoming = [];
          let restoredSpotsCount = 0;
          let restoredRoutesCount = 0;
          if (text.startsWith('[') || text.startsWith('{')) {
            const parsed = JSON.parse(text);
            if (parsed && !Array.isArray(parsed) && (parsed.schema === 'KlevProFullBackup_v3' || parsed.schema === 'KlevProProfileBackup_v2' || Array.isArray(parsed.savedSpots) || Array.isArray(parsed.personalMapPoints))) {
              await storage.importFullProfileBackup(parsed, true);
              const allSpots = await storage.getAllFromStore('spots');
              if (Array.isArray(allSpots) && allSpots.length > 0) {
                store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpots });
                restoredSpotsCount += allSpots.length;
              }
              const allCir = storage.loadCircleItems();
              if (Array.isArray(allCir) && allCir.length > 0) {
                store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: allCir });
                restoredSpotsCount += allCir.filter(x => x && x.t === 'spot').length;
              }
              if (Array.isArray(parsed.savedRoutes)) {
                restoredRoutesCount = parsed.savedRoutes.length;
              }
              if (Array.isArray(parsed.favorites) && parsed.favorites.length > 0) {
                store.dispatch({ type: 'SET_FAVORITES', payload: parsed.favorites });
              }
            }
            incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.catches) ? parsed.catches : (Array.isArray(parsed?.data?.catches) ? parsed.data.catches : []));
          } else {
            const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
            if (lines.length > 1) {
              const cols = lines[0].split(',').map(s => s.replace(/^"|"$/g, '').trim());
              for (let i = 1; i < lines.length; i++) {
                const vals = lines[i].match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g) || [];
                const obj = {};
                cols.forEach((colName, idx) => {
                  obj[colName] = (vals[idx] || '').replace(/^"|"$/g, '').replace(/""/g, '"').trim();
                });
                if (obj.fishId || obj.fishName) {
                  incoming.push({
                    id: `catch_csv_${Date.now()}_${i}`,
                    date: obj.date || formatLocalYYYYMMDD(new Date()),
                    hour: parseInt(obj.hour, 10) || 12,
                    fishId: obj.fishId || 'pike',
                    fishName: obj.fishName || 'Рыба',
                    weightKg: parseFloat(obj.weightKg) || 0,
                    lengthCm: parseFloat(obj.lengthCm) || 0,
                    locLabel: obj.locLabel || '',
                    waterName: obj.waterName || '',
                    depth: parseFloat(obj.depth) || 2.0,
                    method: obj.method || 'spin_jig',
                    bait: obj.bait || '',
                    tAir: parseFloat(obj.tAir) || 10,
                    waterTemp: parseFloat(obj.waterTemp) || 10,
                    press: parseFloat(obj.press) || 754,
                    wind: parseFloat(obj.wind) || 3,
                    matchedForecast: obj.matchedForecast !== 'false',
                    timestamp: Date.now()
                  });
                }
              }
            }
          }
          let addedCount = 0;
          for (const rec of incoming) {
            if (rec && (rec.fishId || rec.fishName)) {
              const cleanRec = {
                ...rec,
                id: rec.id || `catch_imp_${Date.now()}_${addedCount}`,
                dateLabel: cleanCatchDateLabel(rec.dateLabel || rec.date, rec),
                timestamp: rec.timestamp || Date.now()
              };
              await storage.putToStore('catches', cleanRec);
              addedCount++;
            }
          }
          isLogBackupMenuOpen = false;
          if (addedCount > 0 || restoredSpotsCount > 0 || restoredRoutesCount > 0) {
            const all = await storage.getAllFromStore('catches');
            store.dispatch({ type: 'SET_CATCHES', payload: all });
            const photosRestored = (all || []).filter(c => c && c.photoDataUrl).length;
            renderLog(container);
            showToast(`Загружено с устройства: уловов ${addedCount} шт. (с фото: ${photosRestored}), точек/слипов: ${restoredSpotsCount}, маршрутов: ${restoredRoutesCount}`, 'good');
          } else {
            showToast('Не найдено записей уловов или точек в выбранном файле (.JSON / .CSV)', 'warn');
          }
        } catch (err) {
          showToast('Ошибка чтения файла журнала уловов', 'bad');
        }
        impLogInput.value = '';
      };
      reader.readAsText(file);
    });
  });

  container.querySelectorAll('[data-clone-id], [data-apply-catch-rig]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-clone-id') || btn.getAttribute('data-apply-catch-rig');
      const cObj = (store.getState().catches || []).find(x => x && x.id === id);
      if (cObj) {
        if (cObj.fishId) store.dispatch({ type: 'SET_FISH', payload: cObj.fishId });
        if (cObj.method) store.dispatch({ type: 'SET_METHOD', payload: cObj.method });
        if (cObj.bait) store.dispatch({ type: 'SET_BAIT', payload: cObj.bait });
        if (Number.isFinite(Number(cObj.depth))) store.dispatch({ type: 'SET_DEPTH', payload: Number(cObj.depth) });
        openCatchWizard({
          date: cObj.date,
          hour: cObj.hour,
          fishId: cObj.fishId,
          method: cObj.method,
          bait: cObj.bait,
          waterName: cObj.waterName || cObj.locLabel,
          weightKg: cObj.weightKg,
          lengthCm: cObj.lengthCm
        });
      }
    });
  });

  container.querySelectorAll('[data-goto-map-lat]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lat = parseFloat(btn.getAttribute('data-goto-map-lat'));
      const lon = parseFloat(btn.getAttribute('data-goto-map-lon'));
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        setLocation(lat, lon, true);
      }
      router.navigate('geo');
      flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 100 });
    });
  });

  container.querySelectorAll('[data-chat-share-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-chat-share-catch');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      if (cObj) {
        events.emit('circle:shareCatchToChat', { catchObj: cObj });
      }
    });
  });

  container.querySelectorAll('[data-share-circle-id], [data-share-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-share-circle-id') || btn.getAttribute('data-share-catch');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      if (cObj) {
        events.emit('circle:openShareModal', { mode: 'circle', catchObj: cObj });
      }
    });
  });

  container.querySelectorAll('[data-download-catch-photo]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-download-catch-photo');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      const dlSrc = resolveCatchPhotoSrc(cObj);
      if (dlSrc) {
        const safeFish = (cObj.fishName || 'улов').replace(/[^0-9A-Za-zА-Яа-я_-]/g, '_').toLowerCase();
        const safeDate = (cObj.date || 'photo').replace(/[^0-9A-Za-zА-Яа-я_-]/g, '_');
        downloadPhotoCrossPlatform(`klev_catch_${safeFish}_${safeDate}.jpg`, dlSrc);
      }
    });
  });

  container.querySelectorAll('[data-catch-Photo-zoom], [data-view-catch-photo]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.getAttribute('data-catch-Photo-zoom') || el.getAttribute('data-view-catch-photo');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      const viewSrc = resolveCatchPhotoSrc(cObj);
      if (viewSrc) {
        openCatchPhotoViewerModal({
          photoUrl: viewSrc,
          fishName: cObj.fishName || 'Улов',
          dateLabel: cleanCatchDateLabel(cObj.dateLabel || cObj.date || '', cObj),
          weightKg: cObj.weightKg || 0,
          lengthCm: cObj.lengthCm || 0
        });
      }
    });
  });

  container.querySelectorAll('[data-delete-id], [data-del-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-delete-id') || btn.getAttribute('data-del-catch');
      const cObj = (store.getState().catches || []).find(x => x && x.id === id);
      if (!cObj) return;
      openConfirmDeleteModal({
        title: 'Пометить улов на удаление?',
        message: `Запись «${escapeHtml(cObj.fishName)}${cObj.weightKg ? ' (' + cObj.weightKg + ' кг)' : ''}» будет перемещена в раздел «Помеченные на удаление», откуда её можно восстановить или удалить навсегда.`,
        confirmLabel: 'В помеченные на удаление',
        extraCheckboxLabel: 'Также сразу удалить связанную публикацию из «Круга» и с карты (если вы делились этим уловом)',
        extraCheckboxDefault: true,
        onConfirm: async (removeShared) => {
          await markCatchForDeletion(id, removeShared);
        }
      });
    });
  });

  container.querySelectorAll('[data-restore-catch]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-restore-catch');
      if (id) await restoreCatchFromTrash(id);
    });
  });

  container.querySelectorAll('[data-purge-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-purge-catch');
      const cObj = (store.getState().catches || []).find(x => x && x.id === id);
      if (!cObj) return;
      openConfirmDeleteModal({
        title: 'Удалить запись об улове навсегда?',
        message: `Запись «${escapeHtml(cObj.fishName)}${cObj.weightKg ? ' (' + cObj.weightKg + ' кг)' : ''}» будет окончательно удалена без возможности восстановления.`,
        confirmLabel: 'Удалить навсегда',
        extraCheckboxLabel: 'Также удалить связанную публикацию из «Круга» и с карты',
        extraCheckboxDefault: true,
        onConfirm: async (removeShared) => {
          await deleteCatch(id, removeShared);
          showToast(' Запись окончательно удалена из журнала', 'info');
        }
      });
    });
  });
}
export function render(container) {
  renderLog(container);
}
let unsub = null;
let unsubEvent = null;
export async function init(container) {
  if (typeof window !== 'undefined') {
    window.__KLEV_OPEN_CATCH_WIZARD__ = openCatchWizard;
    window.__KLEV_RENDER_LOG__ = renderLog;
  }
  const localCatches = storage.getLocalBackup ? storage.getLocalBackup('catches') : [];
  if (Array.isArray(localCatches) && localCatches.length > 0) {
    localCatches.sort((a, b) => b.timestamp - a.timestamp);
    store.dispatch({ type: 'SET_CATCHES', payload: localCatches });
  }
  render(container);
  if (unsub) unsub();
  unsub = store.subscribe(
    s => ({ route: s.route, catches: s.catches, fishId: s.fishId }),
    (next) => {
      if (next.route && next.route !== 'log') {
        if (container) container._logNeedsRender = true;
        return;
      }
      if (container) container._logNeedsRender = false;
      render(container);
    }
  );
  if (unsubEvent) unsubEvent();
  unsubEvent = events.on('forecast:hourSelected', (payload) => {
    openCatchWizard(payload);
  });
  try {
    const idbCatches = await storage.getAllFromStore('catches');
    const backupCatches = storage.getLocalBackup ? storage.getLocalBackup('catches') : [];
    const mergedMap = new Map();
    for (const c of (Array.isArray(backupCatches) ? backupCatches : [])) {
      if (c && c.id) mergedMap.set(c.id, c);
    }
    const idbSet = new Set();
    for (const c of (Array.isArray(idbCatches) ? idbCatches : [])) {
      if (c && c.id) {
        idbSet.add(c.id);
        mergedMap.set(c.id, c);
      }
    }
    const mergedAll = Array.from(mergedMap.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    for (const c of mergedAll) {
      if (c && c.id && !idbSet.has(c.id)) {
        try { await storage.putToStore('catches', c); } catch (err) {}
      }
    }
    store.dispatch({ type: 'SET_CATCHES', payload: mergedAll });
  } catch (e) {}
}
export function destroy() {
  if (unsub) unsub();
  if (unsubEvent) unsubEvent();
}
export const logModule = {
  cleanCatchDateLabel,
  resolveDayWeatherForDate,
  getBiologicalMaxWeightKg,
  computeDataUrlFingerprint,
  sanitizeCatchPhotoAndComputeHash,
  logCatch,
  markCatchForDeletion,
  restoreCatchFromTrash,
  deleteCatch,
  getCatches,
  getPersonalStats,
  openCatchWizard,
  renderLog,
  init,
  render,
  destroy
};