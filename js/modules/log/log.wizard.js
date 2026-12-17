/**
 * @file log.wizard.js
 * @description Мастер записи улова «Я поймал» с календарём, 5-дневным кэшем погоды, выбором точки и ИИ-фото.
 */
import { isSpeciesInGeoRange } from '../../data/basins.js?v=2.9.2-r286';
import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { getSeasonalBaitsForContext, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { setLocation } from '../geo/geo.module.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD, fmtDeltaPress } from '../../core/format.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { escapeHtml, showToast, openModal, closeModal, flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { calcHourly, calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';
import { analyzeFishPhotoHybrid, requestAppCameraAndPhotoAccess } from '../fish/scanner.js?v=2.9.2-r286';
import {
  openCatchPhotoViewerModal,
  downloadPhotoCrossPlatform,
  sanitizeCatchPhotoAndComputeHash,
  resolveDayWeatherForDate,
  logCatch,
  isGuestJournalRestricted
} from './log.data.js?v=2.9.2-r286';

const escHtml = escapeHtml;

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
