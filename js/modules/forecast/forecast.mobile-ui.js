/**
 * @file forecast.mobile-ui.js
 * @description Мобильный интерфейс прогноза (Liquid Glass v3), шаринг прогноза и карточка выбранного часа.
 */
import { getFilteredFishList, openFishDetail } from '../fish/fish.module.js?v=2.9.2-r286';
import { getSpotEcoregion, isSpeciesInGeoRange, rankSpeciesWithUserPriority } from '../../data/basins.js?v=2.9.2-r286';
import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { getSeasonalBaitsForContext, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD, fmtHM, fmtDeltaPress } from '../../core/format.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { showToast, openModal, closeModal } from '../../ui/components.js?v=2.9.2-r286';
import { computeIceSafetyIndex, evaluateRoadAndWeatherHazards } from '../weather/weather.module.js?v=2.9.2-r286';
import { shareToTelegramChat, buildForecastShareUrls } from '../../core/telegram.js?v=2.9.2-r286';
import {
  escapeHtml,
  calcHourly,
  calcDayBest,
  getBestBiteWindowText,
  getFactorBreakdown,
  renderBaitWithColorDots,
  calcDynamicRig,
  generateAdaptiveGuides,
  computeHourFactors,
  computeDayKpAndDaylight,
  buildPlainLanguageSummary,
  clampHour,
  _normalizeWarmDayIce
} from './forecast.math.js?v=2.9.2-r286';
import {
  generateTripChecklist,
  bindChecklistCompletionToMap10km,
  buildSpecializedTacticalHtml
} from './forecast.tackle.js?v=2.9.2-r286';
import {
  getPinnedHourIdx,
  getPinnedHourScoreValue,
  getHeroSonarScrubOverrideScore,
  getLastSonarContextKey,
  setLastSonarContextKey,
  setHeroSonarScrubScore,
  initOrUpdateHeroSonarCanvas
} from './forecast.sonar.js?v=2.9.2-r286';
import { renderArchiveDayLogger } from './forecast.desktop-ui.js?v=2.9.2-r286';

let _host = {
  bindForecastEvents: () => {},
};
export function bindMobileUiHost(hostObj = {}) {
  _host = { ..._host, ...hostObj };
}

let _sliderDragActive = false;

let _activeForecastSubTab = 'overview';
let _openWaterCarpPreview = false;
let _lastForecastDayIdx = null;

export function getActiveForecastSubTab() { return _activeForecastSubTab; }
export function setActiveForecastSubTab(v) { _activeForecastSubTab = String(v || 'overview'); }
export function getOpenWaterCarpPreview() { return _openWaterCarpPreview; }
export function setOpenWaterCarpPreview(v) { _openWaterCarpPreview = Boolean(v); }
export function getSliderDragActive() { return _sliderDragActive; }
export function setSliderDragActive(v) { _sliderDragActive = Boolean(v); }

export function updateMobileSelectedHourInPlace(container) {
  if (!container) return false;
  const detailCard = container.querySelector('#fcSelectedHourDetailCard');
  const waveCard = container.querySelector('#bentoWaveChartCard');
  if (!detailCard || !waveCard) return false;

  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const todayObj = s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const activeDayForTackle = s.weatherDays?.[s.dayIdx] || todayObj || {};
  const effIceForTackle = _normalizeWarmDayIce(activeDayForTackle, s.iceState);
  const effWaterTempForTackle = activeDayForTackle.waterTemp ?? 8;
  const seasonalBaitsTop = getSeasonalBaitsForContext(fish, s.method, effWaterTempForTackle, effIceForTackle);
  const activeBaitTop = s.selectedBait && seasonalBaitsTop.includes(s.selectedBait) ? s.selectedBait : (seasonalBaitsTop[0] || '');
  const rigTop = calcDynamicRig(s.method, s.water, s.depth, activeDayForTackle.windMax || 3, fish, effWaterTempForTackle, effIceForTackle);
  const hrsArr = Array.isArray(activeDayForTackle.hours) && activeDayForTackle.hours.length === 24
    ? activeDayForTackle.hours
    : Array.from({ length: 24 }, (_, h) => ({ hour: h, tAir: 3, press: 754, wind: 3, windDir: 'З' }));
  const selH = clampHour(s.selectedHour);
  const selHrObj = hrsArr[selH] || hrsArr[12] || {};
  const selBreakdown = computeHourFactors(fish, activeDayForTackle, selHrObj, s.method, s.water, s.depth, s.normPress, effIceForTackle);
  const guides = generateAdaptiveGuides(fish, s.water, s.depth, activeDayForTackle, s.method, effIceForTackle);

  const methodLabelsShort = {
    spin_micro: 'Микроджиг / Мормышинг',
    spin_jig: 'Спиннинг (Джиг)',
    spin_lure: 'Спиннинг (Блесна/Воблер)',
    bottom: 'Донка / Фидер',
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
  const shortMethodName = methodLabelsShort[s.method] || 'Снасть по сезону';

  const headLbl = waveCard.querySelector('#bentoChartTimeRangeLabel');
  if (headLbl) {
    const tAirVal = Math.round(Number(selHrObj.tAir ?? activeDayForTackle.tDay ?? 0));
    const tAirStr = `${tAirVal > 0 ? '+' + tAirVal : tAirVal}°C`;
    const txt = `${String(selH).padStart(2, '0')}:00 • ${selHrObj.press ?? activeDayForTackle.pressAvg ?? 754} мм • ${tAirStr} • ${selHrObj.windDir || activeDayForTackle.windDir || 'З'} ${selHrObj.wind ?? activeDayForTackle.windMax ?? 3} м/с`;
    headLbl.textContent = txt;
    headLbl.dataset.origText = txt;
    headLbl.style.color = 'var(--text)';
  }

  try {
    const ptsAttr = waveCard.getAttribute('data-hourly-points');
    if (ptsAttr) {
      const ptsArr = JSON.parse(ptsAttr);
      const pt = ptsArr[selH];
      if (pt) {
        const lineEl = waveCard.querySelector('#bentoScrubCursorLine');
        const dotEl = waveCard.querySelector('#bentoScrubCursorDot');
        if (lineEl) lineEl.style.left = `${pt.xPct}%`;
        if (dotEl) {
          dotEl.style.left = `${pt.xPct}%`;
          dotEl.style.top = `${pt.yPct}%`;
        }
        const pinnedH = getPinnedHourIdx();
        if (getHeroSonarScrubOverrideScore() !== null || pinnedH === selH) {
          setHeroSonarScrubScore(pt.sc, selH, pinnedH === selH);
        }
      }
    }
  } catch (_e) {}

  detailCard.innerHTML = buildMobileSelectedHourDetailCardInnerHtml(
    fish, s, activeDayForTackle, selH, selHrObj, selBreakdown, guides, shortMethodName, rigTop, activeBaitTop
  );
  const accEl = detailCard.querySelector('#fcTacticsAccordionDetails');
  if (accEl) {
    accEl.addEventListener('toggle', () => {
      _mobileTacticsExpanded = accEl.open;
    });
  }
  return true;
}

let _mobileTacticsExpanded = false;


export function openShareForecastAndTackleModal() {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const effIce = _normalizeWarmDayIce(day, s.iceState);
  const effWaterTemp = Number(day.waterTemp ?? 8);
  const sc = calcDayBest(fish, day, s.method, s.water, s.depth, s.normPress, effIce);
  const win = getBestBiteWindowText(fish, day, s.method, s.water, s.depth, s.normPress, effIce);
  const rig = calcDynamicRig(s.method, s.water, s.depth, day.windMax || 3, fish, effWaterTemp, effIce);
  const seasonalBaits = getSeasonalBaitsForContext(fish, s.method, effWaterTemp, effIce);
  const activeBait = s.selectedBait && seasonalBaits.includes(s.selectedBait) ? s.selectedBait : (seasonalBaits[0] || 'По сезону');
  const waterTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || 'водоём';
  const dayLabel = day.relTitle ? `${day.relTitle} (${day.label})` : (day.label || 'Сегодня');
  const { botStartUrl } = buildForecastShareUrls(s.lat, s.lon, s.locLabel, fish.id);

  const summaryText =
    `Клёв ПРО 2.0 • Прогноз и снасть (${dayLabel})\n` +
    `Водоём: ${s.locLabel}${waterTitle && waterTitle !== s.locLabel ? ' • ' + waterTitle : ''}\n` +
    `Рыба: ${fish.name} — прогноз клёва ${sc}% (лучшее окно: ${win})\n` +
    `Условия: вода ~${effWaterTemp > 0 ? '+' + effWaterTemp : effWaterTemp}°C • давление ${day.pressAvg || 754} мм • ветер ${day.windDir || 'З'} ${day.windMax || 3} м/с\n` +
    `Снасть: ${rig.weight} (${rig.line}) • Насадка: ${activeBait}`;

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div class="glass-panel" style="padding:12px 14px;border-radius:16px;border:1.5px solid var(--accent);display:flex;flex-direction:column;gap:6px;">
        <div style="font-size:13.5px;font-weight:900;color:var(--text);width:100%;">Предпросмотр карточки для отправки</div>
        <div style="font-size:12px;line-height:1.48;color:var(--text);">
          <div><b>Водоём и дата:</b> ${escapeHtml(s.locLabel)} (${escapeHtml(waterTitle)}) • ${escapeHtml(dayLabel)}</div>
          <div><b>Целевая рыба:</b> <span style="color:var(--accent);font-weight:800;">${escapeHtml(fish.name)} — клёв ${sc}%</span> (пик: ${escapeHtml(win)})</div>
          <div><b>Погода и вода:</b> воздух ${day.tDay > 0 ? '+' + day.tDay : day.tDay}°C, вода ~${effWaterTemp > 0 ? '+' + effWaterTemp : effWaterTemp}°C, ${day.pressAvg || 754} мм, ветер ${day.windDir || 'З'} ${day.windMax || 3} м/с</div>
          <div><b>Рабочая снасть:</b> ${escapeHtml(rig.weight)} (${escapeHtml(rig.line)})</div>
          <div><b>Насадка / приманка:</b> ${escapeHtml(activeBait)}</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="btn btn-accent" id="fcSharePublishCrewBtn" style="width:100%;min-height:44px;font-weight:900;">
          Отправить в Экипаж (72 ч)
        </button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn" id="fcShareCopyTextBtn" style="min-height:44px;font-weight:800;">
            Скопировать сводку
          </button>
          <button type="button" class="btn" id="fcShareSendTgExternalBtn" style="min-height:44px;font-weight:800;">
            В Telegram
          </button>
        </div>
      </div>
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn btn-good" id="fcSharePublishCircleBtn" style="min-height:44px;font-weight:900;">В Круг (±5/10 км)</button>
  `;

  openModal('Поделиться прогнозом и снастью', html, (bodyEl, footerEl) => {
    const publishToFeed = (mode) => {
      const stNow = store.getState();
      const up = stNow.userProfile || {};
      const newItem = {
        id: `${mode}_${Date.now()}`,
        t: mode,
        ts: Date.now(),
        ea: mode === 'crew' ? (Date.now() + 72 * 3600 * 1000) : (Date.now() + 48 * 3600 * 1000),
        fid: up.fisherId || 'FP_89AAA014',
        au: up.callsign || up.login || 'Рыболов',
        lat: Number(stNow.lat ?? 55.7558),
        lon: Number(stNow.lon ?? 37.6173),
        lb: stNow.locLabel || 'Водоём',
        wn: waterTitle,
        fi: fish.id,
        fn: fish.name,
        sc,
        mt: stNow.method,
        bt: activeBait,
        dp: stNow.depth || 2.5,
        nt: `Прогноз клёва ${sc}% (${win}) • Снасть: ${rig.weight} • Насадка: ${activeBait}`,
        crewKey: up.crewKey || 'KP-7777'
      };
      const nextCircle = Array.isArray(stNow.circleItems) ? [newItem, ...stNow.circleItems] : [newItem];
      store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: nextCircle });
      try { storage.saveCircleItems(nextCircle); } catch (_e) {}
      closeModal();
      showToast(mode === 'crew' ? 'Сводка прогноза и снасти отправлена в Экипаж (72 ч)' : 'Сводка прогноза и снасти опубликована в Круге', 'good');
    };

    (footerEl?.querySelector('#fcSharePublishCircleBtn') || bodyEl.querySelector('#fcSharePublishCircleBtn'))?.addEventListener('click', () => publishToFeed('circle'));
    bodyEl.querySelector('#fcSharePublishCrewBtn')?.addEventListener('click', () => publishToFeed('crew'));
    bodyEl.querySelector('#fcShareCopyTextBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(summaryText);
        showToast('Сводка прогноза и снасти скопирована в буфер обмена', 'good');
      } catch (_e) {
        showToast('Текст сводки готов к отправке', 'info');
      }
      closeModal();
    });
    bodyEl.querySelector('#fcShareSendTgExternalBtn')?.addEventListener('click', () => {
      closeModal();
      shareToTelegramChat(botStartUrl, summaryText);
    });
  }, true, { footerHtml });
}

export function buildMobileSelectedHourDetailCardInnerHtml(fish, s, activeDayForTackle, selH, selHrObj, selBreakdown, guides, shortMethodName, rigTop, activeBaitTop) {
  const tAirVal = Math.round(Number(selHrObj.tAir ?? activeDayForTackle.tDay ?? 0));
  const tAirStr = `${tAirVal > 0 ? '+' + tAirVal : tAirVal}°C`;
  const scTone = selBreakdown.total >= 60 ? 'var(--good)' : (selBreakdown.total >= 38 ? 'var(--accent)' : 'var(--warn)');
  return `
    <details class="klev-tactics-accordion klev-calm-details" id="fcTacticsAccordionDetails" ${_mobileTacticsExpanded ? 'open' : ''}>
      <summary style="list-style:none;cursor:pointer;display:flex;flex-direction:column;gap:4px;width:100%;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">
          <span style="font-size:14px;font-weight:800;color:var(--text);">Тактика и 8 факторов клёва</span>
          <span style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:900;color:${scTone};">
            <span>${String(selH).padStart(2, '0')}:00 • ${selBreakdown.total}%</span>
            <svg class="k-svg klev-acc-chevron" style="width:16px;height:16px;transition:transform 0.2s ease;" viewBox="0 0 24 24" fill="none"><polyline points="6 9 12 15 18 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
        </div>
        <div style="font-size:12px;color:var(--muted);line-height:1.35;">
          ${escapeHtml(shortMethodName)} (${escapeHtml(rigTop.weight)}) • ${tAirStr} • ${selHrObj.press ?? activeDayForTackle.pressAvg ?? 754} мм • Нажмите для разбора
        </div>
      </summary>
      <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
        ${fish.legal === 'redbook' ? `
          <div style="padding:8px 10px;border-radius:14px;background:var(--pill-bad-bg);border:1px solid var(--bad);color:var(--pill-bad-text);font-weight:700;font-size:12px;">
            <b>${fish.name} — Красная книга (изъятие запрещено).</b> При поимке бережно отпустите рыбу.
          </div>
        ` : ''}
        <div style="font-size:12px;color:var(--muted);line-height:1.45;">
          Рекомендуемая снасть: <b style="color:var(--text);">${shortMethodName} (${rigTop.weight}, ${rigTop.line})</b> • Насадка: <b>${renderBaitWithColorDots(activeBaitTop)}</b> • Горизонт: ${s.depth.toFixed(1)} м (${rigTop.tactic}).
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${selBreakdown.factors.map((f) => {
            const isPos = f.val >= 0;
            const col = isPos ? 'var(--good)' : 'var(--bad)';
            const pctScore = Math.max(15, Math.min(99, 72 + f.val * 2));
            return `
              <div style="display:flex;flex-direction:column;gap:3px;padding:5px 0;border-bottom:1px dashed var(--border);">
                <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12px;font-weight:800;">
                  <span>${f.name}</span>
                  <span style="color:var(--accent);font-weight:900;">${pctScore}% (${isPos ? '+' + f.val : f.val}%)</span>
                </div>
                <div style="font-size:12px;color:var(--muted);line-height:1.3;">${f.note}</div>
                <div style="width:100%;height:5px;border-radius:99px;background:rgba(148,163,184,0.16);overflow:hidden;">
                  <div style="width:${pctScore}%;height:100%;background:${col};border-radius:99px;"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <details class="klev-calm-details" style="margin-top:4px;background:var(--panel);font-size:12px;line-height:1.42;color:var(--muted);">
          <summary>
            <span>Метеоархив (5 дней), стоянки и подача снасти</span>
            <svg class="k-svg klev-calm-chevron" viewBox="0 0 24 24" fill="none"><polyline points="6 9 12 15 18 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </summary>
          <div class="klev-calm-body">
            <div><b style="color:var(--text);">Метеоархив (5 дней):</b> ${selBreakdown.archiveEval?.commentary || ''}</div>
            <div><b style="color:var(--text);">Гидробиология и стоянки:</b> ${guides.standAdvice}</div>
            <div><b style="color:var(--text);">Подача снасти:</b> ${guides.tackleAdvice}</div>
          </div>
        </details>
      </div>
    </details>
  `;
}

export function renderMobileRedesignForecast(container) {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const todayObj = s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const activeDayForTackle = s.weatherDays?.[s.dayIdx] || todayObj || {};
  const effIceForTackle = _normalizeWarmDayIce(activeDayForTackle, s.iceState);
  const effWaterTempForTackle = activeDayForTackle.waterTemp ?? 8;
  const nearWaterTitle = s.selectedWaterName || s.nearbyWaters?.[0]?.name || WATER_PROFILES[s.water]?.shortName || s.locLabel || 'Водоём';
  const compatibleMethodsTop = getCompatibleMethods(fish, effIceForTackle, s.water, effWaterTempForTackle);
  const seasonalBaitsTop = getSeasonalBaitsForContext(fish, s.method, effWaterTempForTackle, effIceForTackle);
  const activeBaitTop = s.selectedBait && seasonalBaitsTop.includes(s.selectedBait) ? s.selectedBait : (seasonalBaitsTop[0] || '');
  const rigTop = calcDynamicRig(s.method, s.water, s.depth, activeDayForTackle.windMax || 3, fish, effWaterTempForTackle, effIceForTackle);
  const activeHeroScore = calcDayBest(fish, activeDayForTackle, s.method, s.water, s.depth, s.normPress, effIceForTackle);

  const ecoregBento = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName);
  const sigOrderBento = ecoregBento.signatureSpecies || [];
  const sigMapBento = new Map(sigOrderBento.map((id, idx) => [id, idx]));
  const radiusTypesBento = new Set((s.nearbyWaters || []).map(w => w.wType).concat([s.water]));
  const hasCoolingBento = s.water === 'cooling_reservoir' || radiusTypesBento.has('cooling_reservoir');
  const regionalPool = FISH_DB.filter(f =>
    f.legal !== 'redbook' &&
    isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, s.waterRadiusKm || 50, radiusTypesBento, s.isCoastal, hasCoolingBento, s.selectedWaterName)
  );
  const speciesStripList = rankSpeciesWithUserPriority(
    (regionalPool.length ? regionalPool : FISH_DB.slice(0, 12)).map(f => {
      const fMethod = f.id === fish.id ? s.method : (getCompatibleMethods(f, effIceForTackle, s.water, effWaterTempForTackle)[0]?.val || s.method);
      const scDay = calcDayBest(f, activeDayForTackle, fMethod, s.water, s.depth, s.normPress, effIceForTackle);
      const sigIdx = sigMapBento.has(f.id) ? sigMapBento.get(f.id) : -1;
      const bonus = sigIdx >= 0 ? Math.max(6, 24 - sigIdx * 2) : -6;
      return { fish: f, scDay, rankSc: scDay + bonus };
    }),
    s.userProfile?.targetSpecies || [],
    s.favorites || []
  ).slice(0, 14);
  if (!speciesStripList.some(item => item.fish.id === fish.id)) {
    speciesStripList.unshift({ fish, scDay: activeHeroScore, rankSc: 999 });
  }

  const hrsArr = Array.isArray(activeDayForTackle.hours) && activeDayForTackle.hours.length === 24
    ? activeDayForTackle.hours
    : Array.from({ length: 24 }, (_, h) => ({ hour: h, tAir: 3, press: 754, wind: 3, windDir: 'З' }));
  const hrScores = hrsArr.map(hr => calcHourly(fish, activeDayForTackle, hr, s.method, s.water, s.depth, s.normPress, effIceForTackle));

  let morningPeakHr = 7, morningPeakSc = -1;
  let eveningPeakHr = 17, eveningPeakSc = -1;
  hrScores.forEach((sc, h) => {
    if (h >= 4 && h <= 12 && sc > morningPeakSc) { morningPeakSc = sc; morningPeakHr = h; }
    if (h >= 13 && h <= 22 && sc > eveningPeakSc) { eveningPeakSc = sc; eveningPeakHr = h; }
  });
  const mWinStart = `${String(Math.max(4, morningPeakHr - 1)).padStart(2, '0')}:00`;
  const mWinEnd = `${String(Math.min(12, morningPeakHr + 2)).padStart(2, '0')}:00`;
  const eWinStart = `${String(Math.max(13, eveningPeakHr - 1)).padStart(2, '0')}:00`;
  const eWinEnd = `${String(Math.min(23, eveningPeakHr + 2)).padStart(2, '0')}:00`;

  const svgW = 360, svgH = 122, padL = 14, padR = 14, padT = 22, padB = 16;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const rawMinSc = Math.min(...hrScores);
  const rawMaxSc = Math.max(...hrScores);
  const spanSc = Math.max(12, rawMaxSc - rawMinSc);
  const floorSc = 0;
  const ceilSc = Math.max(68, Math.min(100, rawMaxSc + Math.max(4, spanSc * 0.15)));
  const effRange = Math.max(10, ceilSc - floorSc);
  const pts = hrScores.map((sc, idx) => {
    const x = Math.round((padL + (idx / 23) * plotW) * 10) / 10;
    const norm = Math.max(0.06, Math.min(0.96, (sc - floorSc) / effRange));
    const y = Math.round((padT + (1 - norm) * plotH) * 10) / 10;
    return { x, y, sc, hr: idx };
  });
  const baseLineY = svgH - 6;
  const nPts = pts.length;
  const secants = [];
  for (let i = 0; i < nPts - 1; i++) {
    const dx = Math.max(0.1, pts[i + 1].x - pts[i].x);
    secants.push((pts[i + 1].y - pts[i].y) / dx);
  }
  const tangents = new Array(nPts).fill(0);
  tangents[0] = secants[0] || 0;
  tangents[nPts - 1] = secants[nPts - 2] || 0;
  for (let i = 1; i < nPts - 1; i++) {
    const d0 = secants[i - 1];
    const d1 = secants[i];
    if (d0 * d1 <= 0) {
      tangents[i] = 0;
    } else {
      const avg = (d0 + d1) * 0.5;
      const lim = 3 * Math.min(Math.abs(d0), Math.abs(d1));
      tangents[i] = Math.max(-lim, Math.min(lim, avg));
    }
  }
  let wavePathD = 'M ' + pts[0].x + ' ' + pts[0].y;
  for (let i = 0; i < nPts - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const dx = p1.x - p0.x;
    const cp1x = Math.round((p0.x + dx / 3) * 10) / 10;
    const cp1y = Math.round(Math.max(padT, Math.min(baseLineY, p0.y + (tangents[i] * dx) / 3)) * 10) / 10;
    const cp2x = Math.round((p1.x - dx / 3) * 10) / 10;
    const cp2y = Math.round(Math.max(padT, Math.min(baseLineY, p1.y - (tangents[i + 1] * dx) / 3)) * 10) / 10;
    wavePathD += ' C ' + cp1x + ' ' + cp1y + ', ' + cp2x + ' ' + cp2y + ', ' + p1.x + ' ' + p1.y;
  }
  const waveAreaD = wavePathD + ' L ' + pts[pts.length - 1].x + ' ' + baseLineY + ' L ' + pts[0].x + ' ' + baseLineY + ' Z';
  const mPt = pts[morningPeakHr] || pts[7];
  const ePt = pts[eveningPeakHr] || pts[17];

  const selH = clampHour(s.selectedHour);
  const selPt = pts[selH] || pts[8] || pts[0];
  const selHrObj = hrsArr[selH] || hrsArr[12] || {};
  const selBreakdown = computeHourFactors(fish, activeDayForTackle, selHrObj, s.method, s.water, s.depth, s.normPress, effIceForTackle);
  const astro = computeDayKpAndDaylight(activeDayForTackle);
  const guides = generateAdaptiveGuides(fish, s.water, s.depth, activeDayForTackle, s.method, effIceForTackle);

  const tWatStr = `${effWaterTempForTackle > 0 ? '+' + effWaterTempForTackle : effWaterTempForTackle}°C`;
  const iceThickVal = effIceForTackle === 'open_water' ? 0 : Number(activeDayForTackle.iceThickness ?? s.iceThickness ?? 0);
  const hasRealIceNow = (effIceForTackle === 'ice_safe' || effIceForTackle === 'ice_danger' || effIceForTackle === 'ice_slush') && iceThickVal > 0;

  const methodLabelsShort = {
    spin_micro: 'Микроджиг / Мормышинг',
    spin_jig: 'Спиннинг (Джиг)',
    spin_lure: 'Спиннинг (Блесна/Воблер)',
    bottom: 'Донка / Фидер',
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
  const shortMethodName = methodLabelsShort[s.method] || 'Снасть по сезону';

  const scrubPtsJson = JSON.stringify(pts.map((p, h) => {
    const hObj = hrsArr[h] || {};
    return {
      hr: h,
      sc: p.sc,
      xPct: Number(((p.x / svgW) * 100).toFixed(2)),
      yPct: Number(((p.y / svgH) * 100).toFixed(2)),
      tAir: Math.round(Number(hObj.tAir ?? activeDayForTackle.tDay ?? 3)),
      press: Math.round(Number(hObj.press ?? activeDayForTackle.pressAvg ?? 754)),
      wind: Math.round(Number(hObj.wind ?? activeDayForTackle.windMax ?? 3) * 10) / 10,
      windDir: String(hObj.windDir || activeDayForTackle.windDir || 'З')
    };
  })).replace(/"/g, '&quot;');

  const isOpenWaterNow = effIceForTackle === 'open_water';
  const showCarpSwimBlock = isOpenWaterNow || _openWaterCarpPreview;

  const daysArr = s.weatherDays || [];
  const daysCardsHtml = daysArr.map((d, idx) => {
    const dIce = _normalizeWarmDayIce(d, s.iceState);
    const sc = calcDayBest(fish, d, s.method, s.water, s.depth, s.normPress, dIce);
    const isSelected = idx === s.dayIdx;
    const dayHeader = `${d.relTitle ? d.relTitle + ' • ' : ''}${d.label}${d.isArchive ? ' (Архив)' : ''}`;
    const tDayS = `${d.tDay > 0 ? '+' + d.tDay : d.tDay}°C`;
    const tWatS = `${d.waterTemp > 0 ? '+' + d.waterTemp : d.waterTemp}°C`;
    const scColor = sc >= 65 ? 'var(--good)' : (sc >= 42 ? 'var(--accent)' : 'var(--warn)');
    const cardBorder = isSelected ? '2px solid var(--accent)' : '1.5px solid var(--border)';
    const cardBg = isSelected ? 'background:linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(14, 165, 233, 0.08));' : '';
    const cardShadow = isSelected ? 'box-shadow:0 0 0 1px rgba(56, 189, 248, 0.35), 0 8px 20px rgba(2, 132, 199, 0.18);' : '';
    return `
      <div class="glass-panel klev-day-row-card ${isSelected ? 'active' : ''}" data-week-day="${idx}" data-guest-locked-day="${idx === 2 ? '0' : '1'}" style="padding:10px 13px;border-radius:16px;display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;border:${cardBorder};${cardBg}${cardShadow}">
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
            <span style="font-size:13.5px;font-weight:800;color:var(--text);">${dayHeader}</span>
            ${isSelected ? `<span class="pill pill-ice" style="font-size:12px;font-weight:900;padding:2px 7px;border-color:var(--accent);color:var(--accent);letter-spacing:0.3px;">ВЫБРАНО</span>` : ''}
          </div>
          <div style="font-size:12px;color:var(--muted);margin-top:2px;line-height:1.35;">
            Воздух ${tDayS} • Вода ${tWatS} • ${d.pressAvg} мм (${fmtDeltaPress(d.dP)}) • ${d.windDir} ${d.windMax} м/с
          </div>
        </div>
        <span style="padding:5px 10px;border-radius:14px;background:var(--accent-soft-bg);border:1px solid ${scColor};color:${scColor};font-size:13px;font-weight:900;flex-shrink:0;">${sc}%</span>
      </div>
    `;
  }).join('');

  const pVals = hrsArr.map(h => Number(h.press ?? activeDayForTackle.pressAvg ?? 754));
  const minP = Math.min(...pVals);
  const maxP = Math.max(...pVals);
  const spanP = Math.max(3, maxP - minP);
  const floorP = minP - Math.max(1, spanP * 0.22);
  const ceilP = maxP + Math.max(1, spanP * 0.22);
  const rangeP = Math.max(4, ceilP - floorP);
  const pSvgW = 340, pSvgH = 92, pPadL = 14, pPadR = 14, pPadT = 18, pPadB = 16;
  const pPlotW = pSvgW - pPadL - pPadR;
  const pPlotH = pSvgH - pPadT - pPadB;
  const pPts = pVals.map((pv, idx) => {
    const x = Math.round((pPadL + (idx / 23) * pPlotW) * 10) / 10;
    const norm = Math.max(0.08, Math.min(0.92, (pv - floorP) / rangeP));
    const y = Math.round((pPadT + (1 - norm) * pPlotH) * 10) / 10;
    return { x, y, p: Math.round(pv), hr: idx };
  });
  let pPathD = `M ${pPts[0].x} ${pPts[0].y}`;
  for (let i = 0; i < pPts.length - 1; i++) {
    const a = pPts[i], b = pPts[i + 1];
    const cx = Math.round(((a.x + b.x) / 2) * 10) / 10;
    pPathD += ` C ${cx} ${a.y}, ${cx} ${b.y}, ${b.x} ${b.y}`;
  }
  const pAreaD = `${pPathD} L ${pPts[pPts.length - 1].x} ${pSvgH - 4} L ${pPts[0].x} ${pSvgH - 4} Z`;
  const normPVal = Number(s.normPress || 754);
  const normPY = Math.round((pPadT + (1 - Math.max(0.08, Math.min(0.92, (normPVal - floorP) / rangeP))) * pPlotH) * 10) / 10;

  const windDirAngles = { 'С': 180, 'СВ': 225, 'В': 270, 'ЮВ': 315, 'Ю': 0, 'ЮЗ': 45, 'З': 90, 'СЗ': 135 };
  const windRotDeg = windDirAngles[String(activeDayForTackle.windDir || 'З').toUpperCase()] ?? 90;
  const daylightPct = Math.max(12, Math.min(92, Math.round(((astro.ss - astro.sr) / 24) * 100)));

  const prevSpeciesScroll = container.querySelector('.bento-top-species-strip')?.scrollLeft || 0;

  container.innerHTML = `
    <div id="fcStickySpeciesBar" style="display:none;"></div>
    <div id="fcRedesignMobileRoot" class="klev-v291-forecast-shell" style="display:flex;flex-direction:column;gap:10px;">
      <!-- 1. Компактная верхняя капсула выбора водоёма и даты (1 строка) -->
      <div style="display:flex;align-items:center;justify-content:center;padding-top:2px;">
        <button type="button" class="pill-btn" id="fcOpenLocationSheetBtn" style="padding:7px 15px;border-radius:14px;font-size:12.5px;font-weight:700;display:inline-flex;align-items:center;gap:8px;">
          <span class="status-dot"></span>
          <span>${nearWaterTitle} • ${activeDayForTackle.label || 'Сегодня'}</span>
        </button>
      </div>

      <!-- 2. Адаптивная Bento-сетка -->
      <div class="klev-fc-mobile-bento-grid">
        <!-- ЛЕВАЯ КОЛОНКА: Центрированная Hero-карточка с Живым Радаром-Сонаром -->
        <div class="klev-fc-bento-hero-col" style="display:flex;flex-direction:column;gap:10px;min-width:0;">
          <div class="bento-card fc-hero-box" id="bentoSwipeHeroCard" style="padding:10px 14px 10px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:10px;text-align:center;height:auto;overflow:hidden;">
            <div style="font-size:15.5px;font-weight:900;letter-spacing:-0.2px;width:100%;margin-bottom:0;line-height:1.15;">Прогноз клёва • ${fish.name}</div>

            <!-- Крупный скульптурный 3D-сонарный стол (760x380 Retina Canvas с прозрачным 3D Liquid Glass, угловыми накладками и 3D-цифрами) -->
            <div class="bento-hero-sonar-stage bento-hero-sonar-3d-stage" id="bentoHeroSonarStage" style="position:relative;width:100%;height:184px;margin:-6px 0 -4px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
              <canvas id="bentoHeroSonarCanvas" width="760" height="380" style="width:100%;height:184px;display:block;"></canvas>
              <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;pointer-events:none;">
                <span id="bentoHeroSonarPctVal" style="opacity:0;position:absolute;pointer-events:none;font-size:34px;font-weight:900;letter-spacing:-1.2px;line-height:1;font-variant-numeric:tabular-nums;"><span id="bentoHeroSonarPctText">${activeHeroScore}%</span></span>
                <span id="bentoHeroSonarModeSub" style="opacity:0;position:absolute;pointer-events:none;font-size:12px;font-weight:800;letter-spacing:0.2px;color:var(--muted);line-height:1.1;white-space:nowrap;">Средний пик</span>
              </div>
            </div>

            <!-- Две компактные капсулы окон активности: Утро и Вечер -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%;">
              <div class="glass-panel" style="display:flex;align-items:center;gap:7px;padding:6px 10px;border-radius:12px;text-align:left;">
                <svg class="k-svg" style="width:18px;height:18px;color:var(--accent);flex-shrink:0;"><use href="#ui-sunrise"></use></svg>
                <div style="display:flex;flex-direction:column;line-height:1.2;min-width:0;">
                  <span style="font-size:12px;font-weight:700;color:var(--text);">Утро (${mPt.sc}%)</span>
                  <span style="font-size:12px;font-weight:800;color:var(--accent);font-variant-numeric:tabular-nums;">${mWinStart}–${mWinEnd}</span>
                </div>
              </div>
              <div class="glass-panel" style="display:flex;align-items:center;gap:7px;padding:6px 10px;border-radius:12px;text-align:left;">
                <svg class="k-svg" style="width:18px;height:18px;color:var(--accent);flex-shrink:0;"><use href="#ui-moon"></use></svg>
                <div style="display:flex;flex-direction:column;line-height:1.2;min-width:0;">
                  <span style="font-size:12px;font-weight:700;color:var(--text);">Вечер (${ePt.sc}%)</span>
                  <span style="font-size:12px;font-weight:800;color:var(--accent);font-variant-numeric:tabular-nums;">${eWinStart}–${eWinEnd}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ПОЛНОШИРИННАЯ СТРОКА ВИДОВ РЫБ (на смартфоне под радаром, на планшете — на всю ширину обеих колонок grid-column: 1 / -1) -->
        <div class="klev-fc-bento-species-fullrow" style="min-width:0;width:100%;">
          <!-- Горизонтальная лента выбора рыбы (пользовательские PNG из assets/fish/*.png через IMG_SEARCH_DIRS) -->
          <div class="chip-scroll-row bento-top-species-strip species-strip-wrap" id="bentoFishHorizStrip" style="padding:2px 2px 4px;">
            ${speciesStripList.map(item => `
              <button type="button" class="fish-chip w-chip ${item.fish.id === fish.id ? 'active' : ''}" data-novice-pick-fish="${item.fish.id}" style="position:relative;z-index:1;transform:translate3d(0,0,0);padding:6px 12px;min-height:44px;display:inline-flex;align-items:center;gap:7px;flex-shrink:0;white-space:nowrap;border-radius:999px;">
                <span style="width:28px;height:16px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${renderFishVisual(item.fish)}</span>
                <span style="position:relative;z-index:1;display:inline-block;opacity:0.99;font-weight:700;color:inherit;">${item.fish.name}</span>
                <span style="font-size:12px;opacity:0.88;font-weight:800;color:inherit;">${item.scDay}%</span>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- ПРАВАЯ КОЛОНКА: 4 Внутренние вкладки (Обзор | Снасти | 10 дней | Погода) -->
        <div class="klev-fc-bento-right-col" style="display:flex;flex-direction:column;gap:10px;min-width:0;">
          <div class="seg-bar klev-fc-subtabs-bar" role="tablist" aria-label="Внутренние вкладки прогноза" style="display:grid;grid-template-columns:repeat(4,1fr);">
            <button type="button" class="seg-btn ${_activeForecastSubTab === 'overview' ? 'active' : ''}" data-klev-fc-subtab="overview">Обзор</button>
            <button type="button" class="seg-btn ${_activeForecastSubTab === 'tackle' ? 'active' : ''}" data-klev-fc-subtab="tackle">Снасти</button>
            <button type="button" class="seg-btn ${_activeForecastSubTab === 'days' ? 'active' : ''}" data-klev-fc-subtab="days">10 дней</button>
            <button type="button" class="seg-btn ${_activeForecastSubTab === 'ice' ? 'active' : ''}" data-klev-fc-subtab="ice">Погода</button>
          </div>

          <!-- ВКЛАДКА 1: ОБЗОР -->
          <div class="fc-subtab-pane" data-fc-pane="overview" style="display:${_activeForecastSubTab === 'overview' ? 'flex' : 'none'};flex-direction:column;gap:10px;">
            <div class="bento-card bento-chart-card" id="bentoWaveChartCard" data-hourly-points="${scrubPtsJson}" style="padding:11px 13px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                <div class="chart-floating-badge" id="bentoChartTimeRangeLabel" style="margin-bottom:0;">
                  ${String(selH).padStart(2, '0')}:00 • ${selHrObj.press ?? activeDayForTackle.pressAvg ?? 754} мм • ${(selHrObj.tAir ?? activeDayForTackle.tDay ?? 0) > 0 ? '+' + (selHrObj.tAir ?? activeDayForTackle.tDay ?? 0) : (selHrObj.tAir ?? activeDayForTackle.tDay ?? 0)}°C • ${selHrObj.windDir || activeDayForTackle.windDir || 'З'} ${selHrObj.wind ?? activeDayForTackle.windMax ?? 3} м/с
                </div>
                <span style="font-size:12px;font-weight:800;color:var(--accent);">Восход ${fmtHM(astro.sr)} • Закат ${fmtHM(astro.ss)}</span>
              </div>

              <div class="bento-chart-stage" id="bentoWaveChartStage" style="position:relative;width:100%;height:112px;cursor:ew-resize;user-select:none;touch-action:pan-y;">
                <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" preserveAspectRatio="none" style="display:block;width:100%;height:100%;">
                  <defs>
                    <linearGradient id="bentoWaveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="var(--wave-fill-top, rgba(56,189,248,0.38))"/>
                      <stop offset="100%" stop-color="var(--wave-fill-bot, rgba(56,189,248,0.02))"/>
                    </linearGradient>
                  </defs>
                  <g stroke="currentColor" stroke-opacity="0.10" stroke-width="1">
                    ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
                      const gx = Math.round((padL + (k / 8) * plotW) * 10) / 10;
                      return `<line x1="${gx}" y1="14" x2="${gx}" y2="${baseLineY}"/>`;
                    }).join('')}
                    <line x1="${padL}" y1="${baseLineY}" x2="${svgW - padR}" y2="${baseLineY}" stroke-opacity="0.22"/>
                  </g>
                  <path id="bentoWaveAreaPath" class="klev-wave-area-anim" d="${waveAreaD}" fill="url(#bentoWaveFill)"/>
                  <path class="klev-wave-glow-outer" d="${wavePathD}" fill="none" stroke="var(--accent)" stroke-width="6.5" opacity="0.22" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
                  <path class="klev-wave-glow-inner" d="${wavePathD}" fill="none" stroke="var(--accent)" stroke-width="3.8" opacity="0.38" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
                  <path id="bentoWaveStrokePath" class="klev-wave-stroke-anim" d="${wavePathD}" fill="none" stroke="var(--accent)" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <div class="bento-scrub-cursor-line" id="bentoScrubCursorLine" style="display:block;opacity:0.85;left:${((selPt.x / svgW) * 100).toFixed(1)}%;"></div>
                <div class="bento-scrub-cursor-dot" id="bentoScrubCursorDot" style="display:block;opacity:1;left:${((selPt.x / svgW) * 100).toFixed(1)}%;top:${((selPt.y / svgH) * 100).toFixed(1)}%;"></div>
                <div class="bento-scrub-hud-badge" id="bentoScrubHudBadge" style="left:50%;"></div>
              </div>

              <div class="hourly-time-axis" style="display:flex;justify-content:space-between;align-items:center;font-size:clamp(10px,2.7vw,10.5px);font-weight:700;color:var(--muted);font-variant-numeric:tabular-nums;margin-top:6px;gap:2px;">
                <span data-scrub-hour="0" style="cursor:pointer;white-space:nowrap;">00:00</span>
                <span data-scrub-hour="3" style="cursor:pointer;white-space:nowrap;">03:00</span>
                <span data-scrub-hour="6" style="cursor:pointer;white-space:nowrap;">06:00</span>
                <span data-scrub-hour="9" style="cursor:pointer;white-space:nowrap;">09:00</span>
                <span data-scrub-hour="12" style="cursor:pointer;white-space:nowrap;">12:00</span>
                <span data-scrub-hour="15" style="cursor:pointer;white-space:nowrap;">15:00</span>
                <span data-scrub-hour="18" style="cursor:pointer;white-space:nowrap;">18:00</span>
                <span data-scrub-hour="21" style="cursor:pointer;white-space:nowrap;">21:00</span>
                <span data-scrub-hour="23" style="cursor:pointer;white-space:nowrap;">24:00</span>
              </div>
              <div id="bentoChartScrubLiveRow" style="display:none;justify-content:space-between;align-items:center;padding:5px 8px;margin-top:5px;border-radius:14px;background:var(--accent-soft-bg);border:1px solid var(--accent);font-size:12px;font-weight:800;color:var(--text);flex-wrap:wrap;gap:6px;"></div>
            </div>

            <!-- Карточка: Тактика и 8 факторов (свёрнута по умолчанию!) -->
            <div class="bento-card" id="fcSelectedHourDetailCard" style="padding:11px 13px;display:flex;flex-direction:column;gap:6px;">
              ${buildMobileSelectedHourDetailCardInnerHtml(fish, s, activeDayForTackle, selH, selHrObj, selBreakdown, guides, shortMethodName, rigTop, activeBaitTop)}
            </div>

            <button type="button" class="cta-full-btn" id="bentoMapRadarCard">
              <svg class="k-svg" style="width:18px;height:18px;"><use href="#ui-pin"></use></svg>
              <span>Показать точки на карте</span>
            </button>
          </div>

          <!-- ВКЛАДКА 2: СНАСТИ -->
          <div class="fc-subtab-pane" data-fc-pane="tackle" style="display:${_activeForecastSubTab === 'tackle' ? 'flex' : 'none'};flex-direction:column;gap:10px;">
            <div class="bento-card" style="padding:11px 13px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div style="min-width:0;flex:1;">
                <div style="font-size:13.5px;font-weight:800;width:100%;">Сезон открытой воды (Фидер / Карп)</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">${showCarpSwimBlock ? 'Карта свима, клипса и таймер перезаброса активны' : 'Зимой (лёд) карта свима и таймер скрыты'}</div>
              </div>
              <label class="klev-switch" aria-label="Режим открытой воды для карты свима и таймера">
                <input type="checkbox" id="fcOpenWaterCarpToggle" ${showCarpSwimBlock ? 'checked' : ''}>
                <span class="klev-switch-slider"></span>
              </label>
            </div>

            <div class="bento-card" id="fcTackleControlsCard" style="padding:12px 14px;display:flex;flex-direction:column;gap:9px;">
              <div style="width:100%;display:flex;flex-direction:column;gap:4px;">
                <div style="font-size:14.5px;font-weight:800;width:100%;">Снасть и сезонная насадка</div>
                <div><span class="pill pill-good" style="font-size:12px;font-weight:800;display:inline-flex;">${rigTop.weight} • Глубина ${s.depth.toFixed(1)} м</span></div>
              </div>
              <div style="display:flex;flex-direction:column;gap:7px;">
                <div>
                  <label for="fcTopMethodSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:3px;">Метод ловли (адаптивно под лёд/открытую воду):</label>
                  <select id="fcTopMethodSelect" class="form-select" style="width:100%;min-height:44px;">
                    ${compatibleMethodsTop.map(m => `<option value="${m.val}" ${m.val === s.method ? 'selected' : ''}>${String(m.text || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label for="fcTopBaitSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:3px;">Рабочая приманка / насадка:</label>
                  <select id="fcTopBaitSelect" class="form-select" style="width:100%;min-height:44px;">
                    ${seasonalBaitsTop.map(b => `<option value="${b}" ${b === activeBaitTop ? 'selected' : ''}>${b}</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>

            <div id="fcCarpSwimOpenWaterWrap" style="display:${showCarpSwimBlock ? 'block' : 'none'};">
              ${buildSpecializedTacticalHtml(fish, s, activeDayForTackle, effWaterTempForTackle, showCarpSwimBlock ? 'open_water' : effIceForTackle)}
            </div>

            <div class="bento-card" style="padding:11px 13px;display:flex;flex-direction:column;gap:7px;">
              <div style="font-size:13px;font-weight:800;color:var(--text);">Быстрый контроль снастей на выезд</div>
              ${[
                `Основная снасть: ${shortMethodName} (${rigTop.weight})`,
                `Рабочая насадка: ${activeBaitTop}`,
                `Глубомер / клипса под горизонт ${s.depth.toFixed(1)} м`
              ].map((lbl, idx) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:14px;background:var(--card);border:1px solid var(--border);font-size:12px;">
                  <span style="flex:1;min-width:0;font-weight:700;">${escapeHtml(lbl)}</span>
                  <label class="klev-switch"><input type="checkbox" data-tackle-check="${idx}"><span class="klev-switch-slider"></span></label>
                </div>
              `).join('')}
            </div>

            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch;">
              <button type="button" class="btn pill-btn" id="fcOpenRigGuideBtn" data-action-id="btnOpenKnotsGuide" style="min-height:44px;font-weight:800;font-size:12px;padding:8px 6px;white-space:normal;line-height:1.15;border-radius:14px;">Монтажи и узлы</button>
              <button type="button" class="btn pill-btn" id="fcOpenChecklistBtn" data-action-id="btnOpenSmartGearDrawer" style="min-height:44px;font-weight:800;font-size:12px;padding:8px 6px;white-space:normal;line-height:1.15;border-radius:14px;">Чек-лист</button>
              <button type="button" class="btn pill-btn" id="fcShareForecastTgBtn" data-action-id="btnShareTackleCard" style="min-height:44px;font-weight:800;font-size:12px;padding:8px 6px;white-space:normal;line-height:1.15;border-radius:14px;">Поделиться</button>
            </div>
          </div>

          <!-- ВКЛАДКА 3: 10 ДНЕЙ -->
          <div class="fc-subtab-pane" data-fc-pane="days" id="fcRedesignWeekPane" style="display:${_activeForecastSubTab === 'days' ? 'flex' : 'none'};flex-direction:column;gap:12px;">
            <div class="bento-card" id="fcMobile10DaysCard" style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;">
              <div style="font-size:14px;font-weight:800;width:100%;">Прогноз на 10 дней и архив • ${fish.name}</div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${daysCardsHtml}
              </div>
            </div>
            <div id="fcMobileArchive4hSlot"></div>
          </div>

          <!-- ВКЛАДКА 4: ПОГОДА -->
          <div class="fc-subtab-pane" data-fc-pane="ice" style="display:${_activeForecastSubTab === 'ice' ? 'flex' : 'none'};flex-direction:column;gap:10px;">
            ${(() => {
              const haz = evaluateRoadAndWeatherHazards(activeDayForTackle, s);
              const statusTone = haz.hasDanger ? 'var(--bad)' : (haz.hasWarning ? 'var(--warn)' : 'var(--good)');
              const roadColdNote = activeDayForTackle.tNight <= -28 ? `Мороз до ${activeDayForTackle.tNight}°C` : (activeDayForTackle.tDay >= -2 && activeDayForTackle.tNight <= 1 ? 'Риск гололедицы (0°C)' : 'Покрытие по сезону');
              const windStormNote = (activeDayForTackle.windMax || 3) >= 12 ? `Штормовой ${activeDayForTackle.windDir || 'З'} ${activeDayForTackle.windMax} м/с` : `${activeDayForTackle.windDir || 'З'} ${activeDayForTackle.windMax || 3} м/с (без шторма)`;
              return `
                <div class="bento-card" id="fcWeatherRoadStormCard" style="padding:12px 14px;display:flex;flex-direction:column;gap:8px;border-color:${haz.hasWarning ? statusTone : 'var(--border)'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <div style="font-size:14px;font-weight:800;">Дорожная и штормовая обстановка</div>
                    <span class="pill ${haz.hasDanger ? 'pill-bad' : (haz.hasWarning ? 'pill-warn' : 'pill-good')}" style="font-size:12px;white-space:nowrap;">
                      ${haz.hasDanger ? 'Шторм / Опасно' : (haz.hasWarning ? 'Внимание в пути' : 'Без угроз')}
                    </span>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                    <div class="glass-panel" style="padding:8px 10px;border-radius:12px;min-width:0;overflow:hidden;">
                      <div style="font-size:12px;color:var(--muted);font-weight:700;">Трасса и зимники</div>
                      <div style="font-size:12.5px;font-weight:800;color:var(--text);margin-top:2px;">${roadColdNote}</div>
                    </div>
                    <div class="glass-panel" style="padding:8px 10px;border-radius:12px;min-width:0;overflow:hidden;">
                      <div style="font-size:12px;color:var(--muted);font-weight:700;">Ветер и метель</div>
                      <div style="font-size:12.5px;font-weight:800;color:var(--text);margin-top:2px;white-space:normal;line-height:1.25;word-break:break-word;">${windStormNote}</div>
                    </div>
                  </div>
                  ${haz.items.length > 0 ? `
                    <div style="display:flex;flex-direction:column;gap:5px;">
                      ${haz.items.map(it => `
                        <div style="padding:6px 9px;border-radius:9px;background:${it.tone === 'bad' ? 'rgba(239,68,68,0.14)' : 'rgba(245,158,11,0.14)'};border:1px solid ${it.tone === 'bad' ? 'var(--bad)' : 'var(--warn)'};font-size:12px;font-weight:700;color:var(--text);">
                          <span style="color:${it.tone === 'bad' ? 'var(--bad)' : 'var(--warn)'};font-weight:800;">${escapeHtml(it.title)}:</span> ${escapeHtml(it.detail)}
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
                ${haz.waveRelevant ? `
                  <div class="bento-card" id="fcWeatherHourlyWaveCard" style="padding:12px 14px;display:flex;flex-direction:column;gap:8px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <div style="font-size:14px;font-weight:800;">Волна по часам (высота и направление)</div>
                      <span class="pill ${haz.maxWaveM >= 0.8 ? 'pill-bad' : (haz.maxWaveM >= 0.45 ? 'pill-warn' : 'pill-good')}" style="font-size:12px;white-space:nowrap;">
                        Макс. ${haz.maxWaveM.toFixed(1)} м
                      </span>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
                      ${[0, 3, 6, 9, 12, 15, 18, 21].map(hIdx => {
                        const wSlot = haz.waveSeries[hIdx] || haz.waveSeries[0] || { hour: hIdx, waveM: 0.2, dir: activeDayForTackle.windDir || 'З', windMs: 3 };
                        const wCol = wSlot.waveM >= 0.8 ? 'var(--bad)' : (wSlot.waveM >= 0.45 ? 'var(--warn)' : 'var(--good)');
                        return `
                          <div class="glass-panel" style="padding:6px 4px;border-radius:14px;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;overflow:hidden;">
                            <span style="font-size:12px;font-weight:800;color:var(--muted);">${String(hIdx).padStart(2, '0')}:00</span>
                            <span style="font-size:13.5px;font-weight:900;color:${wCol};white-space:nowrap;">${wSlot.waveM.toFixed(1)} м</span>
                            <span style="font-size:12px;font-weight:800;color:var(--accent);white-space:nowrap;">${escapeHtml(wSlot.dir)} • ${Math.round(wSlot.windMs)} м/с</span>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}
              `;
            })()}
            ${hasRealIceNow ? `
              <div class="bento-card" style="padding:12px 14px;display:flex;flex-direction:column;gap:8px;">
                <div style="font-size:14px;font-weight:800;width:100%;">Ледовая обстановка</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div class="glass-panel" style="padding:9px 11px;border-radius:14px;min-width:0;overflow:hidden;">
                    <div style="font-size:12px;color:var(--muted);">Река (${escapeHtml(nearWaterTitle)})</div>
                    <div style="font-size:18px;font-weight:900;color:var(--accent);margin:2px 0;">~${iceThickVal} см</div>
                    <div style="font-size:12px;color:${effIceForTackle === 'ice_safe' ? 'var(--good)' : 'var(--bad)'};font-weight:700;">
                      ${effIceForTackle === 'ice_safe' ? 'Безопасный лёд' : 'Опасный лёд'}
                    </div>
                  </div>
                  <div class="glass-panel" style="padding:9px 11px;border-radius:14px;min-width:0;overflow:hidden;">
                    <div style="font-size:12px;color:var(--muted);">Озёра и заливы</div>
                    <div style="font-size:18px;font-weight:900;color:var(--accent);margin:2px 0;">~${Math.round(iceThickVal * 1.25)} см</div>
                    <div style="font-size:12px;color:var(--muted);font-weight:700;">Вода подо льдом ${tWatStr}</div>
                  </div>
                </div>
              </div>
            ` : ''}

            <div class="bento-card" style="padding:12px 14px;display:flex;flex-direction:column;gap:8px;">
              <div style="width:100%;display:flex;flex-direction:column;gap:2px;">
                <div style="font-size:14px;font-weight:800;width:100%;">Давление</div>
                <div style="font-size:12px;color:var(--muted);font-weight:700;">
                  Среднее: <b style="color:var(--text);">${activeDayForTackle.pressAvg || 754} мм</b> • Норма: ${s.normPress} мм • Тренд: <b style="color:${Math.abs(activeDayForTackle.dP || 0) <= 3 ? 'var(--good)' : 'var(--warn)'};">${fmtDeltaPress(activeDayForTackle.dP)}</b>
                </div>
              </div>
              <div class="bento-chart-stage" style="position:relative;width:100%;height:96px;">
                <svg viewBox="0 0 ${pSvgW} ${pSvgH}" width="100%" height="100%" preserveAspectRatio="none" style="display:block;width:100%;height:100%;">
                  <defs>
                    <linearGradient id="fcPressSubGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="var(--wave-fill-top, rgba(56,189,248,0.34))"/>
                      <stop offset="100%" stop-color="var(--wave-fill-bot, rgba(56,189,248,0.02))"/>
                    </linearGradient>
                  </defs>
                  <line x1="${pPadL}" y1="${normPY}" x2="${pSvgW - pPadR}" y2="${normPY}" stroke="var(--accent)" stroke-dasharray="4 3" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity="0.65"/>
                  <path d="${pAreaD}" fill="url(#fcPressSubGrad)"/>
                  <path d="${pPathD}" fill="none" stroke="var(--accent)" stroke-width="2.6" vector-effect="non-scaling-stroke" stroke-linecap="round"/>
                </svg>
              </div>
              <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;text-align:center;">
                ${[0, 4, 8, 12, 16, 20].map(hIdx => {
                  const pObj = pPts[hIdx] || pPts[0];
                  return `
                    <div style="display:flex;flex-direction:column;gap:1px;">
                      <span style="font-size:12px;color:var(--muted);font-weight:700;">${String(hIdx).padStart(2, '0')}:00</span>
                      <span style="font-size:12px;font-weight:900;color:var(--text);">${pObj.p}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="bento-card" style="padding:12px 14px;display:flex;flex-direction:column;gap:10px;">
              <div style="font-size:14px;font-weight:800;width:100%;">Ветер и геомагнитный фон</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div class="glass-panel" style="padding:10px 11px;border-radius:14px;display:flex;align-items:center;gap:10px;">
                  <div style="width:42px;height:42px;border-radius:50%;border:1.5px solid var(--accent);background:var(--accent-soft-bg);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style="transform:rotate(${windRotDeg}deg);">
                      <path d="M12 3L16.5 19L12 15.8L7.5 19L12 3Z" fill="var(--accent-soft-bg)" stroke="var(--accent)" stroke-width="1.8" stroke-linejoin="round"/>
                    </svg>
                  </div>
                  <div style="min-width:0;flex:1;">
                    <div style="font-size:12px;color:var(--muted);font-weight:700;">Ветер и воздух</div>
                    <div style="font-size:15px;font-weight:900;color:var(--text);white-space:nowrap;">${activeDayForTackle.windDir || 'З'} ${activeDayForTackle.windMax || 3} м/с</div>
                    <div style="font-size:12px;color:var(--accent);font-weight:800;white-space:nowrap;">${activeDayForTackle.tDay > 0 ? '+' + activeDayForTackle.tDay : activeDayForTackle.tDay}° / ${activeDayForTackle.tNight > 0 ? '+' + activeDayForTackle.tNight : activeDayForTackle.tNight}°C</div>
                  </div>
                </div>

                <div class="glass-panel" style="padding:10px 11px;border-radius:14px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                    <span style="font-size:12px;color:var(--muted);font-weight:700;">Магнитосфера</span>
                    <span style="font-size:12px;font-weight:900;color:${astro.kpTone};">Kp ${astro.kpVal}</span>
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(9,1fr);gap:2px;height:10px;align-items:end;">
                    ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => {
                      const barCol = k <= 2 ? '#10b981' : (k <= 4 ? '#f59e0b' : '#ef4444');
                      const isOn = k <= astro.kpVal;
                      const hPct = 35 + k * 7;
                      return `<div style="height:${hPct}%;border-radius:2px;background:${isOn ? barCol : 'rgba(148,163,184,0.22)'};"></div>`;
                    }).join('')}
                  </div>
                  <div style="font-size:12px;font-weight:800;color:${astro.kpTone};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${astro.kpLabel}</div>
                </div>
              </div>

              <div class="glass-panel" style="padding:9px 12px;border-radius:14px;display:flex;flex-direction:column;gap:5px;">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;">
                  <span style="color:var(--muted);">Восход <b style="color:var(--text);">${fmtHM(astro.sr)}</b></span>
                  <span style="color:var(--accent);">Световой день ${astro.daylightStr}</span>
                  <span style="color:var(--muted);">Закат <b style="color:var(--text);">${fmtHM(astro.ss)}</b></span>
                </div>
                <div style="width:100%;height:6px;border-radius:99px;background:rgba(148,163,184,0.18);overflow:hidden;">
                  <div style="width:${daylightPct}%;height:100%;border-radius:99px;background:linear-gradient(90deg, var(--ice), var(--warn), var(--accent-strong));"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  if (activeDayForTackle.isArchive) {
    const archSlot = container.querySelector('#fcMobileArchive4hSlot');
    if (archSlot) {
      renderArchiveDayLogger(archSlot, s, activeDayForTackle, fish);
    }
  }

  if (prevSpeciesScroll > 0) {
    const spStrip = container.querySelector('.bento-top-species-strip');
    if (spStrip) spStrip.scrollLeft = prevSpeciesScroll;
  }

  const accEl = container.querySelector('#fcTacticsAccordionDetails');
  if (accEl) {
    accEl.addEventListener('toggle', () => {
      _mobileTacticsExpanded = accEl.open;
    });
  }

  const nextContextKey = `${fish.id}_${s.dayIdx}_${s.water}_${s.method}`;
  const shouldReloadSonarAndWave = (getLastSonarContextKey() !== nextContextKey);
  setLastSonarContextKey(nextContextKey);
  initOrUpdateHeroSonarCanvas(activeHeroScore, shouldReloadSonarAndWave);
  bindChecklistCompletionToMap10km(container);
  _host.bindForecastEvents(container);
}

