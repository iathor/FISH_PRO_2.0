/**
 * @file forecast.module.js
 * @description Главный оркестратор модуля прогноза клёва (декомпозирован на math, tackle, sonar, desktop-ui и mobile-ui).
 */
import { getFilteredFishList, openFishDetail } from '../fish/fish.module.js?v=2.9.2-r286';
import { logBlankTrip } from '../log/log.module.js?v=2.9.2-r286';
import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { getSpotEcoregion } from '../../data/basins.js?v=2.9.2-r286';
import { getSeasonalBaitsForContext, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD } from '../../core/format.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { showToast, openFishLightbox, flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { requireRegisteredFisherId } from '../circle/circle.module.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';

import {
  escapeHtml,
  getPreceding5DaysForTarget,
  evaluate5DayArchiveAndBaricShock,
  evaluateLogbookInsight,
  getSpeciesBioProfile,
  computeHourFactors,
  calcHourly,
  calcDayBest,
  getBestBiteWindowText,
  getFactorBreakdown,
  renderBaitWithColorDots,
  calcDynamicRig,
  generateAdaptiveGuides,
  buildPlainLanguageSummary,
  computeModel30DayValidation,
  buildLiebigFlasks8Data,
  clampHour,
  _normalizeWarmDayIce,
  clearDayBestMemo
} from './forecast.math.js?v=2.9.2-r286';

import {
  generateTripChecklist,
  openTripChecklistModal,
  openChecklistCompleteMapPromptModal,
  bindChecklistCompletionToMap10km,
  openRigEncyclopediaModal,
  startCarpRecastTimer,
  stopCarpRecastTimer
} from './forecast.tackle.js?v=2.9.2-r286';

import {
  bindSonarHost,
  _scrollForecastToTopAndHighlight,
  getPinnedHourIdx,
  setPinnedHourIdx,
  easeOutQuint,
  triggerHeroSonarReloadAnimation,
  setHeroSonarScrubScore,
  clearHeroSonarScrubScore,
  initOrUpdateHeroSonarCanvas
} from './forecast.sonar.js?v=2.9.2-r286';

import {
  bindDesktopUiHost,
  getDesktopOpenWaterSeasonOverride,
  setDesktopOpenWaterSeasonOverride,
  getDesktopCardWidthOverrides,
  getSelectedArchiveDateOverride,
  setSelectedArchiveDateOverride,
  drawDesktopHourlyWaveCanvas,
  renderExpress,
  renderWeek,
  renderHourly
} from './forecast.desktop-ui.js?v=2.9.2-r286';

import {
  bindMobileUiHost,
  getActiveForecastSubTab,
  setActiveForecastSubTab,
  getOpenWaterCarpPreview,
  setOpenWaterCarpPreview,
  getSliderDragActive,
  setSliderDragActive,
  updateMobileSelectedHourInPlace,
  openShareForecastAndTackleModal,
  renderMobileRedesignForecast
} from './forecast.mobile-ui.js?v=2.9.2-r286';

export {
  getPreceding5DaysForTarget,
  evaluate5DayArchiveAndBaricShock,
  evaluateLogbookInsight,
  getSpeciesBioProfile,
  computeHourFactors,
  calcHourly,
  calcDayBest,
  getBestBiteWindowText,
  getFactorBreakdown,
  renderBaitWithColorDots,
  calcDynamicRig,
  generateAdaptiveGuides,
  buildPlainLanguageSummary,
  computeModel30DayValidation,
  buildLiebigFlasks8Data,
  generateTripChecklist,
  openTripChecklistModal,
  openChecklistCompleteMapPromptModal,
  bindChecklistCompletionToMap10km,
  openRigEncyclopediaModal,
  getPinnedHourIdx,
  setPinnedHourIdx,
  easeOutQuint,
  triggerHeroSonarReloadAnimation,
  setHeroSonarScrubScore,
  clearHeroSonarScrubScore,
  initOrUpdateHeroSonarCanvas,
  drawDesktopHourlyWaveCanvas,
  renderExpress,
  renderWeek,
  renderHourly,
  openShareForecastAndTackleModal
};


bindSonarHost({ updateMobileSelectedHourInPlace });
bindDesktopUiHost({ render, renderMobileRedesignForecast, bindForecastEvents });
bindMobileUiHost({ bindForecastEvents });

export function render(container) {
  if (!container) return;
  if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
    if (store.getState().dayIdx !== 2) {
      store.dispatch({ type: 'SET_DAY', payload: 2 });
    }
  }
  const isDesktopWeb = typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1';
  if (!isDesktopWeb) {
    renderMobileRedesignForecast(container);
    return;
  }
  const splashEl = typeof document !== 'undefined' ? document.getElementById('appSplashScreen') : null;
  const isSplashActive = Boolean(splashEl && !splashEl.classList.contains('splash-hide'));
  const savedWinScrollY = (typeof window !== 'undefined' && !isSplashActive) ? window.scrollY : 0;
  const savedWeekScroll = container.querySelector('.week-strip')?.scrollLeft || 0;
  const savedHourlyScroll = container.querySelector('.bite-timeline')?.scrollLeft || 0;
  if (!container.querySelector('#fcWeekBox') || !container.querySelector('#fcStickySpeciesBar')) {
    container.innerHTML = `
      <div id="fcStickySpeciesBar" class="fc-sticky-species-bar"></div>
      <div id="fcExpressBox"></div>
      <div id="fcWeekBox" style="margin-top:14px;"></div>
      <div id="fcHourlyBox" style="margin-top:14px;"></div>
    `;
  }
  renderExpress(container.querySelector('#fcExpressBox'));
  renderWeek(container.querySelector('#fcWeekBox'));
  renderHourly(container.querySelector('#fcHourlyBox'));
  bindForecastEvents(container);
  if (savedWeekScroll > 0) {
    const ws = container.querySelector('.week-strip');
    if (ws) ws.scrollLeft = savedWeekScroll;
  }
  if (savedHourlyScroll > 0) {
    const hs = container.querySelector('.bite-timeline');
    if (hs) hs.scrollLeft = savedHourlyScroll;
  }
  if (typeof window !== 'undefined') {
    if (isSplashActive) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } else if (savedWinScrollY > 0 && Math.abs(window.scrollY - savedWinScrollY) > 4) {
      window.scrollTo({ top: savedWinScrollY, behavior: 'instant' });
    }
  }
}
function updateLiveWeightLabelsAndScores(container) {
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') !== '1') {
    const rootSec = document.getElementById('secForecast') || container;
    if (rootSec && rootSec.id === 'secForecast') {
      renderMobileRedesignForecast(rootSec);
    }
    return;
  }
  if (!container) return;
  const s = store.getState();
  const pw = s.proFactorWeights || { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 };
  const mapIds = {
    temp: '#proWTempVal',
    press: '#proWPressVal',
    archive_shock: '#proWShockVal',
    circle_field: '#proWCircleVal'
  };
  for (const [k, sel] of Object.entries(mapIds)) {
    const el = container.querySelector(sel);
    if (el) el.textContent = `${Number(pw[k] ?? 1.0).toFixed(1)}x`;
    const rng = container.querySelector(`[data-pro-weight="${k}"]`);
    if (rng && document.activeElement !== rng) {
      rng.value = String(pw[k] ?? 1.0);
    }
  }
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const activeDayObj = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0];
  if (activeDayObj) {
    const calScoreNow = calcDayBest(fish, activeDayObj, s.method, s.water, s.depth, s.normPress, s.iceState);
    const sumEl = container.querySelector('#proCalibLiveSummary');
    if (sumEl) {
      sumEl.innerHTML = `Активность «${escapeHtml(fish.name)}» с текущей калибровкой весов: <b>${calScoreNow}%</b>`;
    }
  }
  const savedWinScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
  renderWeek(container.querySelector('#fcWeekBox'));
  renderHourly(container.querySelector('#fcHourlyBox'));
  const expBox = document.createElement('div');
  renderExpress(expBox);
  const newGrid = expBox.querySelector('#fcExpressCardsGrid');
  const curGrid = container.querySelector('#fcExpressCardsGrid');
  if (newGrid && curGrid) {
    curGrid.innerHTML = newGrid.innerHTML;
  }
  if (typeof window !== 'undefined' && savedWinScrollY > 0 && Math.abs(window.scrollY - savedWinScrollY) > 4) {
    window.scrollTo({ top: savedWinScrollY, behavior: 'instant' });
  }
}
/**
 * Делегированная привязка событий на корневой контейнер #secForecast.
 * Привязывается ОДИН РАЗ и никогда не слетает при частичном перерендере #fcHourlyBox или #fcWeekBox!
 */
function bindForecastEvents(container) {
  if (!container || container.__fcDelegatedBound) return;
  container.__fcDelegatedBound = true;
  container.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const subTabBtn = target.closest('[data-klev-fc-subtab]');
    if (subTabBtn) {
      e.stopPropagation();
      triggerHaptic('selection');
      const tabId = subTabBtn.getAttribute('data-klev-fc-subtab') || 'overview';
      setActiveForecastSubTab(tabId);
      container.querySelectorAll('[data-klev-fc-subtab]').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-klev-fc-subtab') === tabId);
      });
      container.querySelectorAll('[data-fc-pane]').forEach(p => {
        p.style.display = (p.getAttribute('data-fc-pane') === tabId) ? 'flex' : 'none';
      });
      return;
    }
    if (target.closest('#fcOpenLocationSheetBtn')) {
      e.stopPropagation();
      if (typeof window.__KLEV_OPEN_SETTINGS_ZONE__ === 'function') {
        window.__KLEV_OPEN_SETTINGS_ZONE__('fishing');
      } else if (typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
        window.__KLEV_NAVIGATE_SECTION__('geo');
      }
      return;
    }
    if (target.closest('#fcOpenFullWeatherScreenBtn')) {
      e.stopPropagation();
      if (typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
        window.__KLEV_NAVIGATE_SECTION__('weather');
      }
      return;
    }
    const carpToggle = target.closest('#fcOpenWaterCarpToggle');
    if (carpToggle) {
      setOpenWaterCarpPreview(Boolean(carpToggle.checked));
      render(container);
      return;
    }
    const expCard = target.closest('[data-express-day]');
    if (expCard) {
      setSelectedArchiveDateOverride(null);
      const idx = parseInt(expCard.getAttribute('data-express-day'), 10);
      store.dispatch({ type: 'SET_DAY', payload: idx });
      flashHighlightElement(['#bentoSwipeHeroCard', '#bentoWaveChartCard'], { scroll: true, block: 'center', delayMs: 70 });
      return;
    }
    const weekCard = target.closest('[data-week-day]');
    if (weekCard) {
      triggerHaptic('selection');
      const idx = parseInt(weekCard.getAttribute('data-week-day'), 10);
      if (idx !== 2 && typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
        if (typeof window.__KLEV_PROMPT_GUEST_AUTH__ === 'function') {
          window.__KLEV_PROMPT_GUEST_AUTH__('Сначала войдите в аккаунт — посуточный прогноз на 10 дней и архив клёва доступны после авторизации');
        }
        return;
      }
      setSelectedArchiveDateOverride(null);
      const strip = container.querySelector('.week-strip');
      const savedStripLeft = strip ? strip.scrollLeft : 0;
      const prevIdx = store.getState().dayIdx;
      store.dispatch({ type: 'SET_DAY', payload: idx });
      requestAnimationFrame(() => {
        const nextStrip = container.querySelector('.week-strip');
        if (nextStrip && savedStripLeft > 0) nextStrip.scrollLeft = savedStripLeft;
      });
      if (idx === prevIdx) {
        _scrollForecastToTopAndHighlight();
      }
      return;
    }
    const hourBtn = target.closest('[data-scrub-hour]');
    if (hourBtn) {
      const hr = parseInt(hourBtn.getAttribute('data-scrub-hour'), 10);
      if (Number.isFinite(hr)) {
        const timeline = container.querySelector('.bite-timeline');
        const savedLeft = timeline ? timeline.scrollLeft : 0;
        store.dispatch({ type: 'SET_HOUR', payload: hr });
        if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1') {
          renderHourly(container.querySelector('#fcHourlyBox'));
        } else {
          updateMobileSelectedHourInPlace(container);
        }
        const nextTimeline = container.querySelector('.bite-timeline');
        if (nextTimeline && savedLeft > 0) nextTimeline.scrollLeft = savedLeft;
        flashHighlightElement('#fcSelectedHourDetailCard', { scroll: true, block: 'nearest', delayMs: 50 });
      }
      return;
    }
    if (target.closest('#fcCleanArchiveBtn')) {
      if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
        if (typeof window.__KLEV_PROMPT_GUEST_AUTH__ === 'function') {
          window.__KLEV_PROMPT_GUEST_AUTH__('Сначала войдите в аккаунт — управление архивом клёва доступно после авторизации');
        }
        return;
      }
      const res = storage.clearWeatherArchiveKeep5Days();
      showToast(` Архив погоды очищен: удалено старых записей — ${res.removedCount}, сохранены последние 5 дней архива (${res.keptArchiveCount} дн.)`, 'good');
      render(container);
      return;
    }
    const modeBtn = target.closest('[data-set-app-mode]');
    if (modeBtn) {
      const m = modeBtn.getAttribute('data-set-app-mode');
      store.dispatch({ type: 'SET_APP_MODE', payload: m });
      const titles = { novice: 'Режим «Новичок»', angler: 'Режим «Рыбак»', pro: 'Режим «Профи»' };
      showToast(`Включён ${titles[m] || m}`, 'good');
      return;
    }
    const lbBtn = target.closest('[data-open-fish-lightbox]');
    if (lbBtn) {
      e.stopPropagation();
      const fid = lbBtn.getAttribute('data-open-fish-lightbox');
      const fObj = FISH_DB.find(x => x.id === fid) || FISH_DB[0];
      if (fObj && typeof openFishLightbox === 'function') {
        const boxEl = lbBtn.closest('.bento-splash-fish-box');
        const loadedImg = boxEl?.querySelector('img.fish-visual-img');
        const zoomHtml = (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0)
          ? `<img class="fish-visual-img" src="${loadedImg.src}" alt="${fObj.name}" style="width:100%;height:auto;max-height:60vh;object-fit:contain;display:block;margin:0 auto;">`
          : renderFishVisual(fObj);
        openFishLightbox(fObj.name, fObj.latin || '', zoomHtml, fObj.id);
      }
      return;
    }
    const zoomFishBox = target.closest('[data-open-fish-zoom]');
    if (zoomFishBox) {
      e.stopPropagation();
      const fid = zoomFishBox.getAttribute('data-open-fish-zoom');
      if (fid && typeof openFishDetail === 'function') openFishDetail(fid);
      return;
    }
    if (target.closest('#bentoPrevFishBtn') || target.closest('#bentoNextFishBtn')) {
      e.stopPropagation();
      const isNext = Boolean(target.closest('#bentoNextFishBtn'));
      const stNow = store.getState();
      const list = getFilteredFishList(stNow).filter(f => f.legal !== 'redbook');
      if (list.length > 1) {
        const curIdx = Math.max(0, list.findIndex(f => f.id === stNow.fishId));
        const nextIdx = (curIdx + (isNext ? 1 : -1) + list.length) % list.length;
        const nextFish = list[nextIdx];
        if (nextFish) {
          store.dispatch({ type: 'SET_FISH', payload: nextFish.id });
          showToast(` Выбрана рыба: ${nextFish.name}`, 'info');
        }
      }
      return;
    }
    if (target.closest('#fcQuickBlankTripBtn')) {
      e.stopPropagation();
      logBlankTrip();
      return;
    }
    if (target.closest('#fcSaveCarpSwimBtn')) {
      e.stopPropagation();
      const clipInp = container.querySelector('#fcCarpClipInput');
      const botSel = container.querySelector('#fcCarpBottomSelect');
      const clipMeters = Math.max(5, Math.min(250, parseInt(clipInp?.value, 10) || 42));
      const bottomType = botSel?.value || 'Ракушечник / Бровка';
      store.dispatch({
        type: 'UPDATE_USER_PROFILE',
        payload: { carpClipMeters: clipMeters, carpBottomType: bottomType }
      });
      const badgeEl = container.querySelector('#fcCarpClipBadgeVal');
      if (badgeEl) badgeEl.textContent = `${clipMeters} м`;
      showToast(` Свим сохранён: клипса ${clipMeters} м (${bottomType})`, 'good');
      return;
    }
    const timerBtn = target.closest('[data-recast-timer-min]');
    if (timerBtn) {
      e.stopPropagation();
      const mins = parseInt(timerBtn.getAttribute('data-recast-timer-min'), 10) || 15;
      startCarpRecastTimer(mins, container);
      return;
    }
    if (target.closest('#fcStopRecastTimerBtn')) {
      e.stopPropagation();
      stopCarpRecastTimer();
      return;
    }
    if (target.closest('#fcOpenRigGuideBtn')) {
      e.stopPropagation();
      const stNow = store.getState();
      const curFish = FISH_DB.find(f => f.id === stNow.fishId) || FISH_DB[0];
      openRigEncyclopediaModal(curFish);
      return;
    }
    const novFishBtn = target.closest('[data-novice-pick-fish]');
    if (novFishBtn) {
      triggerHaptic('selection');
      const fid = novFishBtn.getAttribute('data-novice-pick-fish');
      if (fid) {
        store.dispatch({ type: 'SET_FISH', payload: fid });
        flashHighlightElement(['#bentoSwipeHeroCard', '#bentoWaveChartCard'], { scroll: false, delayMs: 60 });
      }
      return;
    }
    if (target.closest('#bentoOpenAllFishBtn, #desktopOpenAll115FishBtn')) {
      e.stopPropagation();
      if (typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
        window.__KLEV_NAVIGATE_SECTION__('fish');
      } else if (typeof window !== 'undefined' && window.router && typeof window.router.navigate === 'function') {
        window.router.navigate('fish');
      }
      flashHighlightElement('#secFish .card', { scroll: true, block: 'start', delayMs: 100 });
      return;
    }
    const resetTodayBtn = target.closest('[data-reset-today-day]');
    if (resetTodayBtn) {
      e.stopPropagation();
      triggerHaptic('selection');
      setSelectedArchiveDateOverride(null);
      store.dispatch({ type: 'SET_DAY', payload: 2 });
      return;
    }
    const unpinBtn = target.closest('[data-unpin-hour]');
    if (unpinBtn) {
      e.stopPropagation();
      triggerHaptic('selection');
      setPinnedHourIdx(null);
      render(container);
      return;
    }
    const widthCycleBtn = target.closest('[data-cycle-card-width]');
    if (widthCycleBtn) {
      e.stopPropagation();
      const cardEl = widthCycleBtn.closest('[data-bento-card-id]');
      if (cardEl) {
        const cardId = cardEl.getAttribute('data-bento-card-id');
        const cycleOrder = ['span-4', 'span-5', 'span-6', 'span-7', 'span-8', 'span-12'];
        const curSpan = Array.from(cardEl.classList).find(c => c.startsWith('span-')) || 'span-6';
        const curIdx = cycleOrder.indexOf(curSpan);
        const nextSpan = cycleOrder[(curIdx + 1) % cycleOrder.length];
        cycleOrder.forEach(c => cardEl.classList.remove(c));
        cardEl.classList.add(nextSpan);
        cardEl.style.gridColumn = `span ${nextSpan.replace('span-', '')}`;
        if (cardId) getDesktopCardWidthOverrides().set(cardId, nextSpan);
      }
      return;
    }
    const desktopSeasonToggle = target.closest('#fcDesktopOpenWaterSeasonToggle');
    if (desktopSeasonToggle) {
      setDesktopOpenWaterSeasonOverride(Boolean(desktopSeasonToggle.checked));
      render(container);
      return;
    }
    if (target.closest('#bentoScrollToFactorsBtn')) {
      const hrBox = container.querySelector('#fcHourlyBox');
      if (hrBox) {
        const sp = hrBox.querySelector('details.forecast-why-spoiler');
        if (sp) sp.open = true;
        flashHighlightElement(sp || hrBox, { scroll: true, block: 'center', delayMs: 60 });
      }
      return;
    }
    const waveCardClick = target.closest('#bentoWaveChartCard');
    if (waveCardClick) {
      if (target.closest('[data-reset-today-day], [data-unpin-hour], [data-cycle-card-width], .drag-handle')) {
        return;
      }
      if (container._waveScrubSuppressClickUntil && Date.now() < container._waveScrubSuppressClickUntil) {
        return;
      }
      const isDesktopWeb = typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1';
      const clickedCanvasOrStage = target.closest('#bentoHourlyWaveCanvas, #bentoWaveChartStage, [data-pin-hour]');
      if (isDesktopWeb || clickedCanvasOrStage) {
        const pinCell = target.closest('[data-pin-hour]');
        const ptsData = parseWavePoints(waveCardClick);
        if (ptsData && ptsData.length) {
          let clickedHrIdx = null;
          if (pinCell) {
            clickedHrIdx = parseInt(pinCell.getAttribute('data-pin-hour'), 10);
          } else {
            const stageEl = waveCardClick.querySelector('#bentoHourlyWaveCanvas') || waveCardClick.querySelector('#bentoWaveChartStage') || waveCardClick;
            const rect = stageEl.getBoundingClientRect();
            const width = Math.max(1, rect.width || 320);
            const ratio = Math.max(0, Math.min(1, ((e.clientX || rect.left) - rect.left) / width));
            clickedHrIdx = Math.max(0, Math.min(ptsData.length - 1, Math.round(ratio * (ptsData.length - 1))));
          }
          if (getPinnedHourIdx() !== null && getPinnedHourIdx() === clickedHrIdx) {
            setPinnedHourIdx(null);
            resetWaveScrubState(waveCardClick);
            if (isDesktopWeb) renderExpress(container.querySelector('#fcExpressBox') || container);
            return;
          }
          const pt = ptsData[clickedHrIdx];
          if (pt) {
            setPinnedHourIdx(pt.hr, pt.sc);
            store.dispatch({ type: 'SET_HOUR', payload: pt.hr });
            if (isDesktopWeb) {
              renderExpress(container.querySelector('#fcExpressBox') || container);
            } else {
              applyWaveScrubAtClientX(waveCardClick, e.clientX || 0);
            }
            return;
          }
        }
      }
      const weekBox = container.querySelector('#fcWeekBox');
      const hrBox = container.querySelector('#fcHourlyBox');
      const targets = [weekBox, hrBox].filter(Boolean);
      if (targets.length > 0) {
        flashHighlightElement(targets, { scroll: true, block: 'center', delayMs: 40 });
      }
      return;
    }
    if (target.closest('#bentoOpenCrewBadge')) {
      e.stopPropagation();
      if (typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') window.__KLEV_NAVIGATE_SECTION__('circle');
      return;
    }
    if (target.closest('#bentoMapRadarCard')) {
      if (typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') window.__KLEV_NAVIGATE_SECTION__('geo');
      flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 110 });
      return;
    }
    if (target.closest('#bentoWeatherIceCard')) {
      if (typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') window.__KLEV_NAVIGATE_SECTION__('weather');
      flashHighlightElement('#secWeather .card', { scroll: true, block: 'start', delayMs: 100 });
      return;
    }
    if (target.closest('#proResetWeightsBtn')) {
      clearDayBestMemo();
      store.dispatch({
        type: 'SET_PRO_FACTOR_WEIGHTS',
        payload: { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 }
      });
      updateLiveWeightLabelsAndScores(container);
      showToast('Веса факторов сброшены к эталонным (1.0x)', 'info');
      return;
    }
    if (target.closest('#fcOpenChecklistBtn, #proOpenChecklistBtn')) {
      openTripChecklistModal();
      return;
    }
    if (target.closest('#fcShareForecastTgBtn')) {
      e.stopPropagation();
      openShareForecastAndTackleModal();
      return;
    }
    const archQuickBtn = target.closest('[data-arch-quick-date]');
    if (archQuickBtn) {
      const dStr = archQuickBtn.getAttribute('data-arch-quick-date');
      if (dStr) {
        setSelectedArchiveDateOverride(dStr);
        renderHourly(container.querySelector('#fcHourlyBox'));
      }
      return;
    }
    const archBtn = target.closest('#archOpenCatchBtn');
    if (archBtn) {
      const s = store.getState();
      const chosenBait = container.querySelector('#archBaitSel')?.value || s.selectedBait;
      const chosenDate = archBtn.getAttribute('data-arch-active-date') || getSelectedArchiveDateOverride() || s.weatherDays[s.dayIdx]?.date;
      events.emit('forecast:hourSelected', {
        dayIdx: s.dayIdx,
        date: chosenDate,
        hour: s.selectedHour,
        fishId: s.fishId,
        bait: chosenBait
      });
      return;
    }
  });
  let _heroTouchStartX = 0;
  let _heroTouchStartY = 0;
  container.addEventListener('touchstart', (e) => {
    const hero = e.target && e.target.closest ? e.target.closest('#bentoSwipeHeroCard') : null;
    if (!hero || !e.touches || !e.touches[0]) {
      _heroTouchStartX = 0;
      return;
    }
    _heroTouchStartX = e.touches[0].clientX;
    _heroTouchStartY = e.touches[0].clientY;
  }, { passive: true });
  container.addEventListener('touchend', (e) => {
    if (!_heroTouchStartX || !e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - _heroTouchStartX;
    const dy = e.changedTouches[0].clientY - _heroTouchStartY;
    _heroTouchStartX = 0;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const stNow = store.getState();
      const list = getFilteredFishList(stNow).filter(f => f.legal !== 'redbook');
      if (list.length > 1) {
        const curIdx = Math.max(0, list.findIndex(f => f.id === stNow.fishId));
        const step = dx < 0 ? 1 : -1;
        const nextFish = list[(curIdx + step + list.length) % list.length];
        if (nextFish) {
          store.dispatch({ type: 'SET_FISH', payload: nextFish.id });
          showToast(` ${nextFish.name}`, 'info');
          flashHighlightElement('#bentoSwipeHeroCard', { scroll: false, delayMs: 40 });
        }
      }
    }
  }, { passive: true });

  // Интерактивный скраббинг по почасовому графику клёва (#bentoWaveChartCard):
  // зажали и двигаем влево/вправо — смотрим каждый час (00:00..23:00), отпустили — возврат к исходному виду,
  // просто тапнули без сдвига — плавный скролл к суточному прогнозу с подсветкой.
  let _wavePtrDown = false;
  let _waveScrubActive = false;
  let _waveStartX = 0;
  let _waveStartY = 0;
  let _waveHoldTimer = null;

  const parseWavePoints = (waveCard) => {
    if (!waveCard) return null;
    const raw = waveCard.getAttribute('data-hourly-points');
    if (!raw) return null;
    if (waveCard._cachedPts && waveCard._cachedPtsRaw === raw) return waveCard._cachedPts;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        waveCard._cachedPts = parsed;
        waveCard._cachedPtsRaw = raw;
        return parsed;
      }
    } catch (_e) {}
    return null;
  };

  const applyWaveScrubAtClientX = (waveCard, clientX) => {
    if (!waveCard) return;
    const ptsData = parseWavePoints(waveCard);
    if (!ptsData || !ptsData.length) return;
    const stageEl = waveCard.querySelector('#bentoWaveChartStage') || waveCard;
    const rect = stageEl.getBoundingClientRect();
    const width = Math.max(1, rect.width || 320);
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / width));
    const hrIdx = Math.max(0, Math.min(ptsData.length - 1, Math.round(ratio * (ptsData.length - 1))));
    const pt = ptsData[hrIdx];
    if (!pt) return;

    waveCard.classList.add('is-scrubbing');
    waveCard.setAttribute('data-scrubbing-hour', String(pt.hr));

    const lineEl = waveCard.querySelector('#bentoScrubCursorLine');
    const dotEl = waveCard.querySelector('#bentoScrubCursorDot');
    const hudEl = waveCard.querySelector('#bentoScrubHudBadge');
    const headLbl = waveCard.querySelector('#bentoChartTimeRangeLabel');
    const peaksRow = waveCard.querySelector('#bentoChartPeaksRow');
    const liveRow = waveCard.querySelector('#bentoChartScrubLiveRow');

    const hrStr = `${String(pt.hr).padStart(2, '0')}:00`;
    const tStr = `${pt.tAir > 0 ? '+' + pt.tAir : pt.tAir}°C`;
    const toneColor = pt.sc >= 60 ? '#10b981' : (pt.sc >= 38 ? '#fbbf24' : '#ef4444');

    if (lineEl) {
      lineEl.style.left = `${pt.xPct}%`;
    }
    if (dotEl) {
      dotEl.style.left = `${pt.xPct}%`;
      dotEl.style.top = `${pt.yPct}%`;
      dotEl.style.background = toneColor;
    }
    if (hudEl) {
      const clampedHudX = Math.max(18, Math.min(82, pt.xPct));
      hudEl.style.left = `${clampedHudX}%`;
      hudEl.style.borderColor = toneColor;
      hudEl.innerHTML = `<span style="color:${toneColor};">${hrStr} • Клёв ${pt.sc}%</span> <span style="opacity:0.88;">(${tStr} • ${pt.press} мм • ${pt.windDir} ${pt.wind} м/с)</span>`;
    }
    if (headLbl) {
      if (!headLbl.dataset.origText) headLbl.dataset.origText = headLbl.textContent;
      headLbl.style.color = toneColor;
      headLbl.textContent = `${hrStr} • Клёв ${pt.sc}%`;
    }
    if (peaksRow) peaksRow.style.display = 'none';
    if (liveRow) {
      liveRow.style.display = 'flex';
      liveRow.innerHTML = `<span>Час: <b style="color:${toneColor};">${hrStr}</b> — Клёв <b style="color:${toneColor};">${pt.sc}%</b></span><span>Воздух <b>${tStr}</b> • <b>${pt.press} мм</b> • Ветер <b>${pt.windDir} ${pt.wind} м/с</b></span>`;
    }
    const nearestTick = Math.min(21, Math.round(pt.hr / 3) * 3);
    waveCard.querySelectorAll('.bento-chart-tick-cell[data-tick-hour]').forEach(cell => {
      const th = parseInt(cell.getAttribute('data-tick-hour'), 10);
      cell.classList.toggle('scrub-active-tick', th === nearestTick);
    });
    setHeroSonarScrubScore(pt.sc, pt.hr);
    const heroCard = container.querySelector('#bentoSwipeHeroCard');
    if (heroCard) {
      const gaugePct = heroCard.querySelector('.bento-gauge-pct');
      const gaugeSub = heroCard.querySelector('.bento-gauge-sub');
      const gaugeLvl = heroCard.querySelector('.bento-gauge-lvl');
      const gaugeArc = heroCard.querySelector('.bento-gauge-svg-box path[stroke-dasharray]');
      if (gaugePct) {
        if (!heroCard.dataset.origPct) heroCard.dataset.origPct = gaugePct.textContent;
        gaugePct.textContent = `${pt.sc}%`;
      }
      if (gaugeSub) {
        if (!heroCard.dataset.origSub) heroCard.dataset.origSub = gaugeSub.textContent;
        gaugeSub.textContent = `Час ${hrStr}:`;
      }
      if (gaugeLvl) {
        if (!heroCard.dataset.origLvl) heroCard.dataset.origLvl = gaugeLvl.textContent;
        gaugeLvl.textContent = pt.sc >= 65 ? 'Отличный' : (pt.sc >= 42 ? 'Умеренный' : (pt.sc >= 15 ? 'Слабый' : 'Нет клёва'));
      }
      if (gaugeArc) {
        if (!heroCard.dataset.origDash) heroCard.dataset.origDash = gaugeArc.getAttribute('stroke-dasharray') || '';
        gaugeArc.setAttribute('stroke-dasharray', `${Math.round((pt.sc / 100) * 195)} 200`);
      }
    }
  };

  const resetWaveScrubState = (waveCard) => {
    if (_waveHoldTimer) {
      clearTimeout(_waveHoldTimer);
      _waveHoldTimer = null;
    }
    if (!waveCard) {
      waveCard = container.querySelector('#bentoWaveChartCard');
    }
    if (waveCard) {
      if (getPinnedHourIdx() !== null) {
        const ptsData = parseWavePoints(waveCard);
        const pinPt = ptsData ? ptsData[getPinnedHourIdx()] : null;
        if (pinPt) {
          setHeroSonarScrubScore(pinPt.sc, pinPt.hr, true);
          drawDesktopHourlyWaveCanvas(ptsData, getPinnedHourIdx());
          const heroCardPin = container.querySelector('#bentoSwipeHeroCard');
          if (heroCardPin) {
            const gPct = heroCardPin.querySelector('.bento-gauge-pct');
            const gSub = heroCardPin.querySelector('.bento-gauge-sub');
            if (gPct) gPct.textContent = `${pinPt.sc}%`;
            if (gSub) gSub.textContent = `Час ${String(pinPt.hr).padStart(2, '0')}:00:`;
          }
        }
        _wavePtrDown = false;
        _waveScrubActive = false;
        return;
      }
      const scrubbedHrStr = waveCard.getAttribute('data-scrubbing-hour');
      waveCard.classList.remove('is-scrubbing');
      waveCard.removeAttribute('data-scrubbing-hour');
      clearHeroSonarScrubScore();
      const curNowHr = clampHour(new Date().getHours());
      if (store.getState().selectedHour !== curNowHr) {
        store.dispatch({ type: 'SET_HOUR', payload: curNowHr });
      }
      updateMobileSelectedHourInPlace(container);
      const headLbl = waveCard.querySelector('#bentoChartTimeRangeLabel');
      if (headLbl && headLbl.dataset.origText) {
        headLbl.textContent = headLbl.dataset.origText;
        headLbl.style.color = 'var(--text)';
      }
      const peaksRow = waveCard.querySelector('#bentoChartPeaksRow');
      const liveRow = waveCard.querySelector('#bentoChartScrubLiveRow');
      if (peaksRow) peaksRow.style.display = 'flex';
      if (liveRow) {
        liveRow.style.display = 'none';
        liveRow.innerHTML = '';
      }
      waveCard.querySelectorAll('.bento-chart-tick-cell.scrub-active-tick').forEach(cell => {
        cell.classList.remove('scrub-active-tick');
      });
    }
    const heroCard = container.querySelector('#bentoSwipeHeroCard');
    if (heroCard) {
      const gaugePct = heroCard.querySelector('.bento-gauge-pct');
      const gaugeSub = heroCard.querySelector('.bento-gauge-sub');
      const gaugeLvl = heroCard.querySelector('.bento-gauge-lvl');
      const gaugeArc = heroCard.querySelector('.bento-gauge-svg-box path[stroke-dasharray]');
      if (gaugePct && heroCard.dataset.origPct) {
        gaugePct.textContent = heroCard.dataset.origPct;
        delete heroCard.dataset.origPct;
      }
      if (gaugeSub && heroCard.dataset.origSub) {
        gaugeSub.textContent = heroCard.dataset.origSub;
        delete heroCard.dataset.origSub;
      }
      if (gaugeLvl && heroCard.dataset.origLvl) {
        gaugeLvl.textContent = heroCard.dataset.origLvl;
        delete heroCard.dataset.origLvl;
      }
      if (gaugeArc && heroCard.dataset.origDash) {
        gaugeArc.setAttribute('stroke-dasharray', heroCard.dataset.origDash);
        delete heroCard.dataset.origDash;
      }
    }
    _wavePtrDown = false;
    _waveScrubActive = false;
    detachWaveTouchMove();
  };

  let _waveTouchMoveTarget = null;
  const onWaveTouchMove = (e) => {
    if (!_wavePtrDown || !e.touches || !e.touches[0]) return;
    const waveCard = container.querySelector('#bentoWaveChartCard');
    if (!waveCard) return;
    const cx = e.touches[0].clientX;
    const cy = e.touches[0].clientY;
    const dx = cx - _waveStartX;
    const dy = cy - _waveStartY;
    if (!_waveScrubActive) {
      if (Math.abs(dx) >= 6 && Math.abs(dx) >= Math.abs(dy) * 0.75) {
        if (_waveHoldTimer) {
          clearTimeout(_waveHoldTimer);
          _waveHoldTimer = null;
        }
        _waveScrubActive = true;
      } else if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
        resetWaveScrubState(waveCard);
        return;
      }
    }
    if (_waveScrubActive) {
      if (e.cancelable) e.preventDefault();
      applyWaveScrubAtClientX(waveCard, cx);
    }
  };
  const detachWaveTouchMove = () => {
    if (_waveTouchMoveTarget) {
      _waveTouchMoveTarget.removeEventListener('touchmove', onWaveTouchMove);
      _waveTouchMoveTarget = null;
    }
  };

  container.addEventListener('touchstart', (e) => {
    const waveCard = e.target && e.target.closest ? e.target.closest('#bentoWaveChartCard') : null;
    if (!waveCard || !e.touches || !e.touches[0]) return;
    detachWaveTouchMove();
    _waveTouchMoveTarget = waveCard;
    waveCard.addEventListener('touchmove', onWaveTouchMove, { passive: false });
    _wavePtrDown = true;
    _waveScrubActive = false;
    _waveStartX = e.touches[0].clientX;
    _waveStartY = e.touches[0].clientY;
    if (_waveHoldTimer) clearTimeout(_waveHoldTimer);
    _waveHoldTimer = setTimeout(() => {
      if (_wavePtrDown) {
        _waveScrubActive = true;
        applyWaveScrubAtClientX(waveCard, _waveStartX);
      }
    }, 150);
  }, { passive: true });

  const handleWaveTouchEnd = () => {
    if (!_wavePtrDown && !_waveScrubActive) return;
    const wasScrubbing = _waveScrubActive;
    const waveCard = container.querySelector('#bentoWaveChartCard');
    resetWaveScrubState(waveCard);
    if (wasScrubbing) {
      container._waveScrubSuppressClickUntil = Date.now() + 360;
    }
  };
  container.addEventListener('touchend', handleWaveTouchEnd, { passive: true });
  container.addEventListener('touchcancel', handleWaveTouchEnd, { passive: true });

  container.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const waveCard = e.target && e.target.closest ? e.target.closest('#bentoWaveChartCard') : null;
    if (!waveCard) return;
    _wavePtrDown = true;
    _waveScrubActive = false;
    _waveStartX = e.clientX;
    _waveStartY = e.clientY;
    if (_waveHoldTimer) clearTimeout(_waveHoldTimer);
    _waveHoldTimer = setTimeout(() => {
      if (_wavePtrDown) {
        _waveScrubActive = true;
        applyWaveScrubAtClientX(waveCard, _waveStartX);
      }
    }, 150);
  });

  container.addEventListener('mousemove', (e) => {
    const waveCard = container.querySelector('#bentoWaveChartCard');
    if (!waveCard) return;
    if (!_wavePtrDown) {
      const isDesktopWeb = typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1';
      if (isDesktopWeb && getPinnedHourIdx() === null) {
        const hoverStage = e.target && e.target.closest ? e.target.closest('#bentoWaveChartStage, #bentoHourlyWaveCanvas') : null;
        if (hoverStage) {
          applyWaveScrubAtClientX(waveCard, e.clientX);
        } else if (waveCard.classList.contains('is-scrubbing')) {
          resetWaveScrubState(waveCard);
        }
      }
      return;
    }
    const dx = e.clientX - _waveStartX;
    const dy = e.clientY - _waveStartY;
    if (!_waveScrubActive && Math.abs(dx) >= 5 && Math.abs(dx) >= Math.abs(dy) * 0.7) {
      if (_waveHoldTimer) {
        clearTimeout(_waveHoldTimer);
        _waveHoldTimer = null;
      }
      _waveScrubActive = true;
    }
    if (_waveScrubActive) {
      applyWaveScrubAtClientX(waveCard, e.clientX);
    }
  });

  const handleWaveMouseUp = () => {
    if (!_wavePtrDown && !_waveScrubActive) return;
    const wasScrubbing = _waveScrubActive;
    const waveCard = container.querySelector('#bentoWaveChartCard');
    resetWaveScrubState(waveCard);
    if (wasScrubbing) {
      container._waveScrubSuppressClickUntil = Date.now() + 360;
    }
  };
  container.addEventListener('mouseup', handleWaveMouseUp);
  container.addEventListener('mouseleave', handleWaveMouseUp);
  container.addEventListener('input', (e) => {
    const rng = e.target && e.target.closest ? e.target.closest('[data-pro-weight]') : null;
    if (!rng) return;
    setSliderDragActive(true);
    const key = rng.getAttribute('data-pro-weight');
    const val = parseFloat(rng.value);
    if (!key || !Number.isFinite(val)) return;
    clearDayBestMemo();
    store.dispatch({ type: 'SET_PRO_FACTOR_WEIGHTS', payload: { [key]: val } });
    updateLiveWeightLabelsAndScores(container);
    setTimeout(() => { setSliderDragActive(false); }, 80);
  });
  container.addEventListener('change', (e) => {
    const t = e.target;
    if (!t) return;
    if (t.matches && t.matches('[data-pro-weight]')) {
      setSliderDragActive(true);
      const key = t.getAttribute('data-pro-weight');
      const val = parseFloat(t.value);
      if (key && Number.isFinite(val)) {
        clearDayBestMemo();
        store.dispatch({ type: 'SET_PRO_FACTOR_WEIGHTS', payload: { [key]: val } });
        updateLiveWeightLabelsAndScores(container);
      }
      setTimeout(() => { setSliderDragActive(false); }, 80);
      return;
    }
    if (t.id === 'fcTopMethodSelect') {
      triggerHaptic('selection');
      store.dispatch({ type: 'SET_METHOD', payload: t.value });
      flashHighlightElement(['#bentoSwipeHeroCard', '#fcTackleControlsCard'], { scroll: false, delayMs: 60 });
      return;
    }
    if (t.id === 'fcTopBaitSelect' || t.id === 'fcSeasonalBaitSel' || t.id === 'archBaitSel') {
      triggerHaptic('selection');
      store.dispatch({ type: 'SET_BAIT', payload: t.value });
      flashHighlightElement(['#bentoSwipeHeroCard', '#fcTackleControlsCard'], { scroll: false, delayMs: 60 });
      return;
    }
    if (t.id === 'archCalendarDate') {
      if (t.value) {
        setSelectedArchiveDateOverride(t.value);
        renderHourly(container.querySelector('#fcHourlyBox'));
      }
      return;
    }
    if (t.id === 'archFishSel') {
      const newFishId = t.value;
      const s = store.getState();
      const fObj = FISH_DB.find(x => x.id === newFishId) || FISH_DB[0];
      store.dispatch({ type: 'SET_FISH', payload: newFishId });
      const dayObj = s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0] || {};
      const newMethods = getCompatibleMethods(fObj, dayObj.iceState || s.iceState, s.water, dayObj.waterTemp ?? 12);
      const archMethod = container.querySelector('#archMethodSel');
      const archBait = container.querySelector('#archBaitSel');
      if (archMethod) {
        archMethod.innerHTML = newMethods.map(m => `<option value="${escapeHtml(m.val)}">${escapeHtml(String(m.text || '').replace(/<[^>]+>/g, '').trim())}</option>`).join('');
        const chosenMethod = newMethods[0]?.val;
        store.dispatch({ type: 'SET_METHOD', payload: chosenMethod });
        const newBaits = getSeasonalBaitsForContext(fObj, chosenMethod, dayObj.waterTemp ?? 12, dayObj.iceState || s.iceState);
        if (archBait) {
          archBait.innerHTML = newBaits.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
          store.dispatch({ type: 'SET_BAIT', payload: newBaits[0] || '' });
        }
      }
      return;
    }
    if (t.id === 'archMethodSel') {
      const chosenMethod = t.value;
      store.dispatch({ type: 'SET_METHOD', payload: chosenMethod });
      const s = store.getState();
      const fObj = FISH_DB.find(x => x.id === s.fishId) || FISH_DB[0];
      const day = s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0] || {};
      const newBaits = getSeasonalBaitsForContext(fObj, chosenMethod, day.waterTemp ?? 12, day.iceState || s.iceState);
      const archBait = container.querySelector('#archBaitSel');
      if (archBait) {
        archBait.innerHTML = newBaits.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
        store.dispatch({ type: 'SET_BAIT', payload: newBaits[0] || '' });
      }
      return;
    }
    if (t.id === 'archHourSel') {
      store.dispatch({ type: 'SET_HOUR', payload: parseInt(t.value, 10) });
      return;
    }
    if (t.id === 'archWaterSel') {
      const [wType, wName] = t.value.split('|');
      store.dispatch({ type: 'SET_WATER', payload: { water: wType, selectedWaterName: wName } });
      return;
    }
  });
}
let unsub = null;
let _lastForecastDayIdx = null;
let _fcNeedsRender = false;
export function init(container) {
  _lastForecastDayIdx = store.getState().dayIdx;
  render(container);
  unsub = store.subscribe(
    s => ({
      route: s.route,
      fishId: s.fishId,
      dayIdx: s.dayIdx,
      selectedHour: s.selectedHour,
      water: s.water,
      selectedWaterName: s.selectedWaterName,
      method: s.method,
      selectedBait: s.selectedBait,
      depth: s.depth,
      weatherDays: s.weatherDays,
      weatherArchive5Days: s.weatherArchive5Days,
      hasRealArchive: s.hasRealArchive,
      appMode: s.appMode,
      circleItems: s.circleItems,
      proFactorWeights: s.proFactorWeights,
      catches: s.catches,
      iceState: s.iceState,
      theme: s.theme
    }),
    (next, prev) => {
      const isVisible = !next.route || next.route === 'forecast';
      if (!isVisible) {
        _fcNeedsRender = true;
        return;
      }
      if (_fcNeedsRender || prev?.route !== 'forecast') {
        _fcNeedsRender = false;
        render(container);
        return;
      }
      if (getSliderDragActive() && prev && next.proFactorWeights !== prev.proFactorWeights) {
        return;
      }
      if (prev && next.proFactorWeights !== prev.proFactorWeights && next.appMode === prev.appMode) {
        clearDayBestMemo();
        updateLiveWeightLabelsAndScores(container);
        return;
      }
      if (prev &&
          next.fishId === prev.fishId &&
          next.water === prev.water &&
          next.selectedWaterName === prev.selectedWaterName &&
          next.method === prev.method &&
          next.selectedBait === prev.selectedBait &&
          next.depth === prev.depth &&
          next.appMode === prev.appMode &&
          next.theme === prev.theme &&
          next.weatherDays === prev.weatherDays &&
          next.proFactorWeights === prev.proFactorWeights) {
        if (container) {
          const isDesktopWeb = typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1';
          const dayChanged = (_lastForecastDayIdx !== null && next.dayIdx !== _lastForecastDayIdx) || (prev && next.dayIdx !== prev.dayIdx);
          if (dayChanged) {
            setDesktopOpenWaterSeasonOverride(null);
          }
          _lastForecastDayIdx = next.dayIdx;
          if (!isDesktopWeb) {
            if (!dayChanged && next.dayIdx === prev.dayIdx && next.selectedHour !== prev.selectedHour) {
              updateMobileSelectedHourInPlace(container);
              return;
            }
            const savedWinY = typeof window !== 'undefined' ? window.scrollY : 0;
            renderMobileRedesignForecast(container);
            if (dayChanged) {
              _scrollForecastToTopAndHighlight();
            } else if (typeof window !== 'undefined' && savedWinY > 0 && Math.abs(window.scrollY - savedWinY) > 4) {
              window.scrollTo({ top: savedWinY, behavior: 'instant' });
            }
            return;
          }
          const savedWinY = typeof window !== 'undefined' ? window.scrollY : 0;
          renderWeek(container.querySelector('#fcWeekBox'));
          renderExpress(container.querySelector('#fcExpressBox'));
          renderHourly(container.querySelector('#fcHourlyBox'));
          if (dayChanged) {
            _scrollForecastToTopAndHighlight();
          } else if (typeof window !== 'undefined' && savedWinY > 0 && Math.abs(window.scrollY - savedWinY) > 4) {
            window.scrollTo({ top: savedWinY, behavior: 'instant' });
          }
          return;
        }
      }
      render(container);
    }
  );
}
export const forecastModule = {
  init,
  render,
  calcHourly,
  calcDayBest,
  getBestBiteWindowText,
  getFactorBreakdown,
  calcDynamicRig
};
