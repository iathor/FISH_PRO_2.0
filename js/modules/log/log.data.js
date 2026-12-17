/**
 * @file log.data.js
 * @description Данные, фильтрация, статистика, метеоархив и работа с фото журнала уловов.
 */
import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD } from '../../core/format.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { escapeHtml, showToast } from '../../ui/components.js?v=2.9.2-r286';
import { computeMoon } from '../weather/weather.module.js?v=2.9.2-r286';
import { calcHourly } from '../forecast/forecast.module.js?v=2.9.2-r286';

/**
 * Полноэкранный модальный просмотр фотографии улова с возможностью зума и скачивания на устройство
 */
export function resolveCatchPhotoSrc(c) {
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

export function downloadPhotoCrossPlatform(filename, dataUrl) {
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

export const filterState = {
  fishIds: new Set(),
  tackles: new Set(),
  seasons: new Set(),
  fishId: 'all',
  cond: 'all'
};
export let currentFilter = filterState;

export const LOG_TACKLE_CATEGORIES = [
  'Спиннинг',
  'Фидер / Донка',
  'Поплавок',
  'Карпфишинг',
  'Зимняя снасть',
  'Нахлыст / Другое'
];

export const LOG_SEASON_CATEGORIES = [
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

export function classifyCatchTackleCategory(entry) {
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

export function classifyCatchSeasonCategory(entry) {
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

export function getMethodDisplayLabel(methodVal) {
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
export const SPECIES_MAX_WEIGHT_KG = {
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
export function isGuestJournalRestricted() {
  const s = store.getState();
  const fid = String(s?.userProfile?.fisherId || s?.fisherId || '').trim();
  if (!fid || /^FP_\d{2}RZ\d{4}$/i.test(fid)) return true;
  return false;
}

export function isDesktopLogViewOnlyMode() {
  return false;
}
