/**
 * @file forecast.desktop-ui.js
 * @description Десктопный Bento-интерфейс прогноза, недельный и почасовой графики, архивный логгер.
 */
import { getFilteredFishList, openFishDetail } from '../fish/fish.module.js?v=2.9.2-r286';
import { logBlankTrip } from '../log/log.module.js?v=2.9.2-r286';
import { getSpotEcoregion, isSpeciesInGeoRange, rankSpeciesWithUserPriority } from '../../data/basins.js?v=2.9.2-r286';
import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { getSeasonalBaitsForContext, getCompatibleMethods } from '../../core/config.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD, fmtDeltaPress, fmtHM } from '../../core/format.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { renderFiveFish, renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { createPill, showToast, openFishLightbox } from '../../ui/components.js?v=2.9.2-r286';
import { computeIceSafetyIndex, evaluateRoadAndWeatherHazards } from '../weather/weather.module.js?v=2.9.2-r286';
import {
  escapeHtml,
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
  computeHourFactors,
  computeDayKpAndDaylight,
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
  setPinnedHourIdx,
  getPinnedHourScoreValue,
  setHeroSonarScrubScore,
  getLastSonarContextKey,
  setLastSonarContextKey,
  initOrUpdateHeroSonarCanvas
} from './forecast.sonar.js?v=2.9.2-r286';

let _host = {
  render: () => {},
  renderMobileRedesignForecast: () => {},
  bindForecastEvents: () => {},
};
export function bindDesktopUiHost(hostObj = {}) {
  _host = { ..._host, ...hostObj };
}

export function getDesktopOpenWaterSeasonOverride() { return _desktopOpenWaterSeasonOverride; }
export function setDesktopOpenWaterSeasonOverride(v) { _desktopOpenWaterSeasonOverride = v; }
export function getDesktopCardWidthOverrides() { return _desktopCardWidthOverrides; }
export function getSelectedArchiveDateOverride() { return selectedArchiveDateOverride; }
export function setSelectedArchiveDateOverride(v) { selectedArchiveDateOverride = v; }

let _desktopOpenWaterSeasonOverride = null;
const _desktopCardWidthOverrides = new Map();

const _WIDTH_CYCLE_SVG = `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16"/><path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/></svg>`;

function _getDesktopCardSpanClass(cardId, defaultSpanClass) {
  return _desktopCardWidthOverrides.get(cardId) || defaultSpanClass;
}


export function drawDesktopHourlyWaveCanvas(pts = [], activeHrIdx = null) {
  if (typeof document === 'undefined') return;
  const canvas = document.getElementById('bentoHourlyWaveCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width || 720;
  const h = canvas.height || 236;
  ctx.clearRect(0, 0, w, h);
  if (!Array.isArray(pts) || pts.length === 0) return;

  const scaleX = w / 360;
  const scaleY = h / 118;
  const baseLineY = (118 - 6) * scaleY;

  pts.forEach((p, idx) => {
    const x = p.x * scaleX;
    const y = p.y * scaleY;
    const bh = Math.max(6, baseLineY - y);
    const isPinnedOrActive = activeHrIdx !== null && Number(activeHrIdx) === idx;
    ctx.fillStyle = isPinnedOrActive
      ? 'rgba(251, 191, 36, 0.55)'
      : (p.sc >= 60 ? 'rgba(16, 185, 129, 0.25)' : (p.sc >= 38 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.16)'));
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - 5, y, 10, bh, 4) : ctx.rect(x - 5, y, 10, bh);
    ctx.fill();
  });
}

export function renderExpress(container) {
  const _pinnedHourIdx = getPinnedHourIdx();
  let _pinnedHourScore = getPinnedHourScoreValue();
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') !== '1') {
    const rootSec = document.getElementById('secForecast') || container;
    if (rootSec && rootSec.id === 'secForecast') {
      _host.renderMobileRedesignForecast(rootSec);
    }
    return;
  }
  if (!container) return;
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const curTheme = typeof document !== 'undefined' ? (document.documentElement.getAttribute('data-theme') || 'dark') : 'dark';
  const appMode = s.appMode || 'angler';
  const todayObj = s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const activeDayForTackle = s.weatherDays?.[s.dayIdx] || todayObj || {};
  const effIceForTackle = _normalizeWarmDayIce(activeDayForTackle, s.iceState);
  const effWaterTempForTackle = activeDayForTackle.waterTemp ?? 10;
  const compatibleMethodsTop = getCompatibleMethods(fish, effIceForTackle, s.water, effWaterTempForTackle);
  const seasonalBaitsTop = getSeasonalBaitsForContext(fish, s.method, effWaterTempForTackle, effIceForTackle);
  const activeBaitTop = s.selectedBait && seasonalBaitsTop.includes(s.selectedBait) ? s.selectedBait : (seasonalBaitsTop[0] || '');
  const rigTop = calcDynamicRig(s.method, s.water, s.depth, activeDayForTackle.windMax || 3, fish, effWaterTempForTackle, effIceForTackle);
  const activeHeroScore = calcDayBest(fish, activeDayForTackle, s.method, s.water, s.depth, s.normPress, effIceForTackle);
  const activeHeroWin = getBestBiteWindowText(fish, activeDayForTackle, s.method, s.water, s.depth, s.normPress, effIceForTackle);

  const ecoregBento = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName);
  const sigOrderBento = ecoregBento.signatureSpecies || [];
  const sigMapBento = new Map(sigOrderBento.map((id, idx) => [id, idx]));
  const radiusTypesBento = new Set((s.nearbyWaters || []).map(w => w.wType).concat([s.water]));
  const hasCoolingBento = s.water === 'cooling_reservoir' || radiusTypesBento.has('cooling_reservoir');
  const regionalPool = FISH_DB.filter(f =>
    f.legal !== 'redbook' &&
    isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, s.waterRadiusKm || 50, radiusTypesBento, s.isCoastal, hasCoolingBento, s.selectedWaterName)
  );
  const rankedSpecies = rankSpeciesWithUserPriority(
    (regionalPool.length ? regionalPool : FISH_DB.slice(0, 12)).map(f => {
      const fMethod = f.id === fish.id ? s.method : (getCompatibleMethods(f, effIceForTackle, s.water, effWaterTempForTackle)[0]?.val || s.method);
      const scDay = calcDayBest(f, activeDayForTackle, fMethod, s.water, s.depth, s.normPress, effIceForTackle);
      const sigIdx = sigMapBento.has(f.id) ? sigMapBento.get(f.id) : -1;
      const bonus = sigIdx >= 0 ? Math.max(6, 24 - sigIdx * 2) : -6;
      return { fish: f, scDay, rankSc: scDay + bonus };
    }),
    s.userProfile?.targetSpecies || [],
    s.favorites || []
  );
  const stripSpeciesList = rankedSpecies.slice(0, 14);
  if (!stripSpeciesList.some(item => item.fish.id === fish.id)) {
    stripSpeciesList.unshift({ fish, scDay: activeHeroScore, rankSc: 999 });
  }
  const top3Bento = rankedSpecies.slice(0, 3);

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
  const shortMethodName = methodLabelsShort[s.method] || 'Спиннинг';
  const shortBaitClean = String(activeBaitTop || 'по сезону').split('(')[0].trim();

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

  const svgW = 360, svgH = 118, padL = 14, padR = 14, padT = 26, padB = 18;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const rawMinSc = Math.min(...hrScores);
  const rawMaxSc = Math.max(...hrScores);
  const spanSc = Math.max(12, rawMaxSc - rawMinSc);
  const floorSc = 0;
  const ceilSc = Math.max(68, Math.min(100, rawMaxSc + Math.max(4, spanSc * 0.15)));
  const effRange = Math.max(10, ceilSc - floorSc);
  const visScores = hrScores.map((sc, i) => {
    if (i === 0 || i === hrScores.length - 1) return sc;
    const prev = hrScores[i - 1];
    const next = hrScores[i + 1];
    if (sc >= prev && sc >= next) return sc;
    if (sc <= rawMinSc) return sc;
    const maxDelta = Math.max(Math.abs(sc - prev), Math.abs(next - sc));
    if (maxDelta <= 10) return sc;
    const blended = prev * 0.18 + sc * 0.64 + next * 0.18;
    return Math.max(0, Math.min(100, blended));
  });
  const pts = hrScores.map((sc, idx) => {
    const x = Math.round((padL + (idx / 23) * plotW) * 10) / 10;
    const vSc = visScores[idx];
    const norm = Math.max(0.06, Math.min(0.96, (vSc - floorSc) / effRange));
    const y = Math.round((padT + (1 - norm) * plotH) * 10) / 10;
    return { x, y, sc, hr: idx };
  });
  const nPts = pts.length;
  let wavePathD = 'M ' + pts[0].x + ' ' + pts[0].y;
  for (let i = 0; i < nPts - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const mx = Math.round(((p0.x + p1.x) * 0.5) * 10) / 10;
    wavePathD += ' C ' + mx + ' ' + p0.y + ', ' + mx + ' ' + p1.y + ', ' + p1.x + ' ' + p1.y;
  }
  const baseLineY = svgH - 6;
  const waveAreaD = wavePathD + ' L ' + pts[nPts - 1].x + ' ' + baseLineY + ' L ' + pts[0].x + ' ' + baseLineY + ' Z';
  const hourlyBarsSvg = pts.map(p => {
    const bh = Math.max(4, Math.round((baseLineY - p.y) * 10) / 10);
    const isPin = _pinnedHourIdx !== null && p.hr === _pinnedHourIdx;
    const col = isPin
      ? 'rgba(251,191,36,0.52)'
      : (p.sc >= 60 ? 'rgba(16,185,129,0.22)' : (p.sc >= 38 ? 'rgba(56,189,248,0.20)' : 'rgba(148,163,184,0.15)'));
    return '<rect data-bar-hour="' + p.hr + '" x="' + (p.x - 3.2).toFixed(1) + '" y="' + p.y + '" width="6.4" height="' + bh + '" rx="2.5" fill="' + col + '"/>';
  }).join('');
  const mPt = pts[morningPeakHr] || pts[7];
  const ePt = pts[eveningPeakHr] || pts[17];

  const effectiveHourIdx = _pinnedHourIdx !== null ? _pinnedHourIdx : clampHour(s.selectedHour ?? new Date().getHours());
  if (_pinnedHourIdx !== null) {
    _pinnedHourScore = hrScores[_pinnedHourIdx] ?? activeHeroScore;
    setPinnedHourIdx(_pinnedHourIdx, _pinnedHourScore);
  }
  const displayRadarScore = _pinnedHourIdx !== null ? (_pinnedHourScore ?? activeHeroScore) : activeHeroScore;
  const displayRadarSubText = _pinnedHourIdx !== null
    ? `Час ${String(_pinnedHourIdx).padStart(2, '0')}:00 • Зафиксирован`
    : 'Средний пик';
  const displayRadarSubColor = _pinnedHourIdx !== null ? '#fbbf24' : 'var(--muted)';

  const heroTone = displayRadarScore >= 70 ? '#10b981' : (displayRadarScore >= 50 ? '#38bdf8' : (displayRadarScore >= 25 ? '#f59e0b' : '#ef4444'));
  const gaugeGradStart = displayRadarScore >= 70 ? '#0ea5e9' : (displayRadarScore >= 50 ? '#0284c7' : (displayRadarScore >= 25 ? '#ea580c' : '#991b1b'));
  const gaugeGradEnd = displayRadarScore >= 70 ? '#10b981' : (displayRadarScore >= 50 ? '#38bdf8' : (displayRadarScore >= 25 ? '#f59e0b' : '#ef4444'));
  const gaugeLevelWord = displayRadarScore >= 70 ? 'Высокий' : (displayRadarScore >= 50 ? 'Средний' : (displayRadarScore >= 25 ? 'Слабый' : 'Бесклёвье'));
  const arcLenTotal = 188.5;
  const arcFillLen = Math.round((Math.max(5, Math.min(100, displayRadarScore)) / 100) * arcLenTotal * 10) / 10;

  const selHrObj = hrsArr[effectiveHourIdx] || hrsArr[12] || {};
  const selBreakdown = computeHourFactors(fish, activeDayForTackle, selHrObj, s.method, s.water, s.depth, s.normPress, effIceForTackle);
  const flasksData = buildLiebigFlasks8Data(fish, activeDayForTackle, selHrObj, selBreakdown, s);
  const astro = computeDayKpAndDaylight(activeDayForTackle);

  const isNonTodayDay = (s.dayIdx ?? 2) !== 2;
  const activeDayTitleLabel = activeDayForTackle.relTitle
    ? `${activeDayForTackle.relTitle} (${activeDayForTackle.label || ''})`
    : (activeDayForTackle.label || 'Выбранный день');

  const buildDayResetBadgeHtml = () => {
    if (!isNonTodayDay) return '';
    return `
      <span class="klev-selected-day-amber-badge" style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.65);color:var(--warn);font-size:12px;font-weight:800;white-space:nowrap;">
        <span>${escapeHtml(activeDayTitleLabel)}</span>
        <button type="button" class="btn btn-sm" data-reset-today-day="1" title="Вернуться на Сегодня" style="min-height:44px;padding:1px 7px;border-radius:999px;font-size:12px;font-weight:900;background:rgba(245,158,11,0.24);border:1px solid var(--warn);color:#fff;cursor:pointer;">Сегодня</button>
      </span>
    `;
  };

  const buildPinResetBadgeHtml = () => {
    if (_pinnedHourIdx === null) return '';
    const pHrStr = `${String(_pinnedHourIdx).padStart(2, '0')}:00`;
    return `
      <button type="button" class="pill pill-warn" data-unpin-hour="1" title="Сбросить фиксацию часа и вернуть Средний пик" style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:800;cursor:pointer;border:1px solid var(--warn);background:rgba(251,191,36,0.18);color:var(--warn);">
        <span>Час ${pHrStr} • Зафиксирован ×</span>
      </button>
    `;
  };

  // Синхронизация тумблера Сезон открытой воды по умолчанию с реальным состоянием льда/открытой воды водоёма
  const realIsOpenWater = effIceForTackle === 'open_water';
  const showOpenWaterSeason = _desktopOpenWaterSeasonOverride !== null ? _desktopOpenWaterSeasonOverride : realIsOpenWater;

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

  const days = s.weatherDays || [];
  const days10GridHtml = days.map((d, idx) => {
    const dIce = _normalizeWarmDayIce(d, s.iceState);
    const score = calcDayBest(fish, d, s.method, s.water, s.depth, s.normPress, dIce);
    const isPriority = idx === 2 || idx === 3;
    const isArchiveCard = Boolean(d.isArchive || idx === 0 || idx === 1);
    const col = isArchiveCard ? '#94a3b8' : (score >= 60 ? 'var(--good)' : (score >= 38 ? 'var(--warn)' : 'var(--bad)'));
    const isSelected = idx === s.dayIdx;
    const selBorder = isSelected
      ? 'border:2px solid var(--accent);background:linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(14, 165, 233, 0.08));box-shadow:0 0 0 1px rgba(56, 189, 248, 0.35), 0 8px 20px rgba(2, 132, 199, 0.18);'
      : (isArchiveCard ? 'border:1.5px dashed rgba(148, 163, 184, 0.55);' : '');
    const selBadge = isSelected ? '<span class="pill pill-ice" style="font-size:12px;padding:1px 6px;font-weight:900;border-color:var(--accent);color:var(--accent);">ВЫБРАНО</span>' : '';
    const relTitleText = idx === 0 ? (d.relTitle || 'Позавчера') : (idx === 1 ? (d.relTitle || 'Вчера') : (idx === 2 ? 'Сегодня' : (idx === 3 ? 'Завтра' : (d.relTitle || d.label))));

    if (isArchiveCard) {
      return `
        <div class="day-card archive-day zone-archive ${isSelected ? 'active' : ''}" data-week-day="${idx}" data-guest-locked-day="1" style="min-width:0;max-width:none;width:100%;box-sizing:border-box;${selBorder}">
          <div class="day-status-stripe" style="background:${col};"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;font-weight:800;font-size:12px;color:var(--muted);">
            <span>${escapeHtml(relTitleText)}</span>
            ${selBadge}
          </div>
          <div style="font-weight:700;font-size:12px;">${escapeHtml(d.label || '')}</div>
          <div style="font-size:var(--fs-sm);font-weight:800;">${d.tDay > 0 ? '+' + d.tDay : d.tDay}° / ${d.tNight > 0 ? '+' + d.tNight : d.tNight}°C</div>
          <div style="font-size:12px;color:var(--muted);line-height:1.3;">
            Вода ${d.waterTemp}°C • ${d.pressAvg} мм
          </div>
          <div style="margin-top:auto;padding-top:4px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <span style="color:var(--accent);font-size:12px;font-weight:800;">Архив 4 ч</span>
            <span style="font-size:12px;font-weight:900;color:var(--text);">${score}%</span>
          </div>
        </div>
      `;
    }

    const topBadge = idx === 2
      ? `<span class="pill pill-good" style="font-size:12px;padding:2px 8px;">Сегодня</span>`
      : (idx === 3
          ? `<span class="pill pill-ice" style="font-size:12px;padding:2px 8px;">Завтра</span>`
          : (d.relTitle ? `<span style="font-size:12px;color:var(--accent);font-weight:700;">${escapeHtml(d.relTitle)}</span>` : ''));
    const bestWindow = isPriority ? getBestBiteWindowText(fish, d, s.method, s.water, s.depth, s.normPress, dIce) : '';
    return `
      <div class="day-card ${idx <= 4 ? 'zone-exact' : 'zone-bio'} ${isPriority ? 'priority-day' : ''} ${isSelected ? 'active' : ''}" data-week-day="${idx}" data-guest-locked-day="${idx === 2 ? '0' : '1'}" style="min-width:0;max-width:none;width:100%;box-sizing:border-box;${selBorder}">
        <div class="day-status-stripe" style="background:${col};"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
          <span style="font-weight:800;font-size:12px;">${escapeHtml(d.label || '')}</span>
          <span style="display:inline-flex;align-items:center;gap:4px;">${selBadge}${topBadge}</span>
        </div>
        <div style="font-size:var(--fs-md);font-weight:800;">${d.tDay > 0 ? '+' + d.tDay : d.tDay}° / ${d.tNight > 0 ? '+' + d.tNight : d.tNight}°C</div>
        <div style="font-size:12px;color:var(--muted);line-height:1.38;">
          Вода ${d.waterTemp}°C<br>
          ${d.pressAvg} мм (${fmtDeltaPress(d.dP)})<br>
          ${d.windDir} ${d.windMax} м/с
        </div>
        ${isPriority ? `
          <div style="padding:4px 7px;border-radius:6px;background:var(--panel);border:1px solid var(--border);font-size:12px;line-height:1.35;">
            <div style="color:var(--accent);font-weight:800;">Пик: ${bestWindow}</div>
          </div>
        ` : ''}
        <div style="margin-top:auto;padding-top:6px;border-top:1px solid var(--border);">
          ${renderFiveFish(score, 14, curTheme, true, fish.legal === 'redbook' ? `Прилов ${score}% (Отпусти)` : null)}
        </div>
      </div>
    `;
  }).join('');

  const stickyRoot = (typeof document !== 'undefined') ? document.getElementById('fcStickySpeciesBar') : null;
  if (stickyRoot) {
    stickyRoot.innerHTML = '';
    stickyRoot.style.display = 'none';
  }

  let proCalibBannerHtml = '';
  if (appMode === 'pro') {
    const pw = s.proFactorWeights || { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 };
    const val30 = computeModel30DayValidation(s.catches || []);
    proCalibBannerHtml = `
      <div class="card span-12" style="margin-bottom:12px;padding:10px 12px;background:var(--card);border:1px dashed var(--accent);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <div>
            <span style="font-size:12px;font-weight:800;color:var(--accent);">ПАНЕЛЬ ПРОФИ: РУЧНАЯ КАЛИБРОВКА ВЕСОВ 8-ФАКТОРНОЙ МОДЕЛИ</span>
            <div style="font-size:12px;color:var(--good);font-weight:700;margin-top:2px;">${val30.label}</div>
            <div id="proCalibLiveSummary" style="font-size:12px;color:var(--accent);font-weight:800;margin-top:3px;">
              Активность «${escapeHtml(fish.name)}» с текущей калибровкой весов: <b>${activeHeroScore}%</b>
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="proOpenChecklistBtn" style="min-height:44px;padding:2px 8px;font-size:12px;">Чек-лист выезда</button>
            <button type="button" class="btn btn-sm" id="proResetWeightsBtn" style="min-height:44px;padding:2px 8px;font-size:12px;">Сбросить (1.0x)</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:10px;font-size:12px;">
          <div>
            <label style="display:flex;justify-content:space-between;font-weight:700;">
              <span>Термика воды:</span><b id="proWTempVal" style="color:var(--accent);">${Number(pw.temp ?? 1).toFixed(1)}x</b>
            </label>
            <input type="range" min="0.5" max="1.5" step="0.1" value="${pw.temp ?? 1}" data-pro-weight="temp" style="width:100%;">
          </div>
          <div>
            <label style="display:flex;justify-content:space-between;font-weight:700;">
              <span>Давление (сутки):</span><b id="proWPressVal" style="color:var(--accent);">${Number(pw.press ?? 1).toFixed(1)}x</b>
            </label>
            <input type="range" min="0.5" max="1.5" step="0.1" value="${pw.press ?? 1}" data-pro-weight="press" style="width:100%;">
          </div>
          <div>
            <label style="display:flex;justify-content:space-between;font-weight:700;">
              <span>Барический шок (5 дн.):</span><b id="proWShockVal" style="color:var(--accent);">${Number(pw.archive_shock ?? 1).toFixed(1)}x</b>
            </label>
            <input type="range" min="0.5" max="1.5" step="0.1" value="${pw.archive_shock ?? 1}" data-pro-weight="archive_shock" style="width:100%;">
          </div>
          <div>
            <label style="display:flex;justify-content:space-between;font-weight:700;">
              <span>Сигналы Круга (35 км):</span><b id="proWCircleVal" style="color:var(--accent);">${Number(pw.circle_field ?? 1).toFixed(1)}x</b>
            </label>
            <input type="range" min="0.5" max="1.5" step="0.1" value="${pw.circle_field ?? 1}" data-pro-weight="circle_field" style="width:100%;">
          </div>
        </div>
      </div>
    `;
  }

  const span1 = _getDesktopCardSpanClass('fish_strip', 'span-12');
  const span2 = _getDesktopCardSpanClass('radar_sonar', 'span-5');
  const span3 = _getDesktopCardSpanClass('hourly_chart', 'span-7');
  const span4 = _getDesktopCardSpanClass('factors_flasks', 'span-6');
  const span5 = _getDesktopCardSpanClass('tackle_baits', 'span-6');
  const span6 = _getDesktopCardSpanClass('days_10', 'span-12');

  container.innerHTML = `
    <div class="bento-dashboard-wrap klev-desktop-bento-grid klev-desktop-bento-grid-12" style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px;align-items:stretch;">
      ${proCalibBannerHtml}

      <!-- БЛОК 1 (span-12, data-bento-card-id="fish_strip"): Рыбы водоёма -->
      <div class="bento-card ${span1}" data-bento-card-id="fish_strip" style="--stagger-idx: 0;grid-column:span ${span1.replace('span-', '')};padding:14px 16px;">
        <div class="bento-card-head" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;margin-bottom:10px;">
          <span class="drag-handle" title="Перетащить блок">[::]</span>
          <div class="bento-card-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <span>Рыбы водоёма</span>
          </div>
          <div class="card-actions-right" style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" class="btn btn-sm" id="desktopOpenAll115FishBtn" style="min-height:44px;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:800;color:var(--accent);border-color:var(--accent);white-space:nowrap;">Все 115 рыб РФ</button>
            <button type="button" class="bento-width-cycle-btn card-span-btn" data-cycle-card-width="1" title="Изменить ширину блока">${_WIDTH_CYCLE_SVG}</button>
          </div>
        </div>
        <div class="chip-scroll-row bento-top-species-strip" id="mainFishStrip" role="listbox" aria-label="Рыбы водоёма" style="display:flex;align-items:center;gap:10px;overflow-x:auto;padding:4px 2px;">
          ${stripSpeciesList.map(item => {
            const isSel = item.fish.id === fish.id;
            const ringDeg = Math.round((Math.max(4, Math.min(100, item.scDay)) / 100) * 360);
            const ringCol = item.scDay >= 65 ? '#10b981' : (item.scDay >= 42 ? '#38bdf8' : '#f59e0b');
            return `
              <button type="button" class="w-chip fish-chip ${isSel ? 'active' : ''}" data-novice-pick-fish="${item.fish.id}" style="padding:6px 12px;min-height:44px;display:inline-flex;align-items:center;gap:8px;flex-shrink:0;white-space:nowrap;border-radius:999px;">
                <span style="width:36px;height:20px;display:inline-flex;align-items:center;justify-content:center;">${renderFishVisual(item.fish)}</span>
                <span style="font-size:13px;font-weight:800;">${escapeHtml(item.fish.name)}</span>
                <span class="fish-mini-pct-ring" style="width:28px;height:28px;border-radius:50%;background:conic-gradient(${ringCol} ${ringDeg}deg, rgba(148,163,184,0.2) 0deg);display:inline-flex;align-items:center;justify-content:center;padding:2px;">
                  <span style="width:100%;height:100%;border-radius:50%;background:var(--card, #0f172a);display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:${ringCol};">${item.scDay}%</span>
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- БЛОК 2 (span-5, data-bento-card-id="radar_sonar"): Радар клёва -->
      <div class="bento-card bento-hero-card ${span2}" id="bentoSwipeHeroCard" data-bento-card-id="radar_sonar" style="--stagger-idx: 1;grid-column:span ${span2.replace('span-', '')};padding:14px 16px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
        <div class="bento-card-head" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;">
          <span class="drag-handle" title="Перетащить блок">[::]</span>
          <div class="bento-card-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <span>Радар клёва</span>
          </div>
          <div class="card-actions-right" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${buildDayResetBadgeHtml()}
            ${buildPinResetBadgeHtml()}
            <button type="button" class="btn btn-sm" id="bentoPrevFishBtn" title="Предыдущая рыба" style="min-height:44px;padding:2px 8px;font-size:14px;font-weight:900;border-radius:999px;">‹</button>
            <button type="button" class="btn btn-sm" id="bentoNextFishBtn" title="Следующая рыба" style="min-height:44px;padding:2px 8px;font-size:14px;font-weight:900;border-radius:999px;">›</button>
            <button type="button" class="bento-width-cycle-btn card-span-btn" data-cycle-card-width="1" title="Изменить ширину блока">${_WIDTH_CYCLE_SVG}</button>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-around;gap:12px;flex-wrap:wrap;">
          <!-- Круговой стеклянный сонар с центральной линзой процента -->
          <div class="bento-hero-sonar-stage" id="bentoHeroSonarStage" style="position:relative;width:220px;height:220px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <canvas id="bentoHeroSonarCanvas" width="472" height="472" style="width:220px;height:220px;display:block;border-radius:50%;"></canvas>
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;pointer-events:none;">
              <span id="bentoHeroSonarPctVal" style="font-size:32px;font-weight:900;letter-spacing:-1px;line-height:1;font-variant-numeric:tabular-nums;"><span id="bentoHeroSonarPctText">${displayRadarScore}%</span></span>
              <span id="bentoHeroSonarModeSub" style="font-size:12px;font-weight:800;letter-spacing:0.2px;color:${displayRadarSubColor};line-height:1.1;white-space:nowrap;">${displayRadarSubText}</span>
            </div>
          </div>

          <!-- Иллюстрация выбранной рыбы и дублирующий полукруглый спидометр для совместимости -->
          <div class="bento-gauge-col" style="display:flex;flex-direction:column;align-items:center;gap:8px;min-width:150px;flex:1;">
            <div class="bento-splash-fish-box" data-open-fish-zoom="${fish.id}" style="cursor:zoom-in;position:relative;width:136px;height:68px;display:flex;align-items:center;justify-content:center;" title="Открыть паспорт вида «${escapeHtml(fish.name)}»">
              ${renderFishVisual(fish)}
              <span data-open-fish-lightbox="${fish.id}" title="Увеличить изображение" style="position:absolute;bottom:2px;right:2px;width:20px;height:20px;border-radius:6px;background:rgba(7,17,31,0.78);border:1px solid var(--border);display:inline-flex;align-items:center;justify-content:center;font-size:12px;cursor:zoom-in;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
            </div>
            <div class="bento-gauge-svg-box" style="position:relative;width:140px;height:82px;">
              <svg viewBox="0 0 156 92" width="140" height="82" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="bentoGaugeGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="${gaugeGradStart}"/>
                    <stop offset="100%" stop-color="${gaugeGradEnd}"/>
                  </linearGradient>
                </defs>
                <path d="M 16 80 A 62 62 0 0 1 140 80" stroke="var(--gauge-track, rgba(148,163,184,0.18))" stroke-width="6.5" stroke-opacity="0.22" stroke-linecap="round" fill="none"/>
                <path d="M 16 80 A 62 62 0 0 1 140 80" stroke="url(#bentoGaugeGrad)" stroke-width="6.5" stroke-opacity="0.42" stroke-linecap="round" fill="none" stroke-dasharray="${arcFillLen} 200"/>
              </svg>
              <div class="bento-gauge-center-text">
                <span class="bento-gauge-sub">${_pinnedHourIdx !== null ? `Час ${String(_pinnedHourIdx).padStart(2, '0')}:00:` : 'Пик дня:'}</span>
                <span class="bento-gauge-lvl" style="color:${heroTone};">${gaugeLevelWord}</span>
                <span class="bento-gauge-pct" style="color:${heroTone};">${displayRadarScore}%</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 2 стеклянные капсулы утреннего и вечернего пиковых окон -->
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
          <div class="glass-panel" style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:14px;">
            <svg class="k-svg" style="width:20px;height:20px;color:var(--good);flex-shrink:0;" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.5" stroke="currentColor" stroke-width="1.8"/><path d="M12 3v3M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            <div style="display:flex;flex-direction:column;line-height:1.25;min-width:0;">
              <span style="font-size:12px;font-weight:700;color:var(--text);">Утренний пик (${mPt.sc}%)</span>
              <span style="font-size:12px;font-weight:800;color:var(--good);font-variant-numeric:tabular-nums;">${mWinStart}–${mWinEnd}</span>
            </div>
          </div>
          <div class="glass-panel" style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:14px;">
            <svg class="k-svg" style="width:20px;height:20px;color:var(--accent);flex-shrink:0;" viewBox="0 0 24 24" fill="none"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" stroke="currentColor" stroke-width="1.8"/></svg>
            <div style="display:flex;flex-direction:column;line-height:1.25;min-width:0;">
              <span style="font-size:12px;font-weight:700;color:var(--text);">Вечерний пик (${ePt.sc}%)</span>
              <span style="font-size:12px;font-weight:800;color:var(--accent);font-variant-numeric:tabular-nums;">${eWinStart}–${eWinEnd}</span>
            </div>
          </div>
        </div>

        <!-- Ряд ТОП-3 активные рыбы водоёма (#1 Название рыбы в 2 строки без троеточия) -->
        <div>
          <div class="bento-top3-label" style="font-size:12px;font-weight:800;color:var(--muted);margin-bottom:6px;">ТОП-3 активные рыбы водоёма</div>
          <div class="bento-top3-row" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:stretch;">
            ${top3Bento.map((item, rankIdx) => `
              <button type="button" class="bento-top3-item ${item.fish.id === fish.id ? 'active' : ''}" data-novice-pick-fish="${item.fish.id}" title="Выбрать рыбу «${item.fish.name}» (${rankIdx + 1}-е место сегодня)" style="display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:4px;padding:8px 6px;">
                <span style="width:54px;height:26px;display:inline-flex;align-items:center;justify-content:center;">${renderFishVisual(item.fish)}</span>
                <span class="bento-top3-name" style="font-size:12px;font-weight:800;line-height:1.22;text-align:center;white-space:normal;overflow:visible;text-overflow:clip;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">#${rankIdx + 1} ${item.fish.name}</span>
                <span class="bento-top3-pct" style="font-size:12px;font-weight:900;">${item.scDay}%</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- БЛОК 3 (span-7, data-bento-card-id="hourly_chart"): Почасовой клёв -->
      <div class="bento-card bento-chart-card ${span3}" id="bentoWaveChartCard" data-bento-card-id="hourly_chart" data-hourly-points="${scrubPtsJson}" style="--stagger-idx: 2;grid-column:span ${span3.replace('span-', '')};padding:14px 16px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;cursor:pointer;" title="Наведите курсор для просмотра по часам, кликните по столбику часа для фиксации (повторный клик — сброс)">
        <div class="bento-card-head" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;">
          <span class="drag-handle" title="Перетащить блок">[::]</span>
          <div class="bento-card-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <span>Почасовой клёв</span>
          </div>
          <div class="card-actions-right" style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${buildDayResetBadgeHtml()}
            ${buildPinResetBadgeHtml()}
            <span id="bentoChartTimeRangeLabel" style="font-size:12px;font-weight:800;color:var(--muted);">00:00–24:00</span>
            <button type="button" class="bento-width-cycle-btn card-span-btn" data-cycle-card-width="1" title="Изменить ширину блока">${_WIDTH_CYCLE_SVG}</button>
          </div>
        </div>

        <div style="width:100%;overflow:hidden;">
          <div class="bento-chart-stage" id="bentoWaveChartStage" style="position:relative;width:100%;height:152px;">
            <canvas id="bentoHourlyWaveCanvas" width="720" height="236" style="position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:auto;"></canvas>
            <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" preserveAspectRatio="none" style="position:relative;z-index:1;display:block;width:100%;height:100%;pointer-events:none;">
              <defs>
                <linearGradient id="bentoWaveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="var(--wave-fill-top, rgba(56,189,248,0.42))"/>
                  <stop offset="100%" stop-color="var(--wave-fill-bot, rgba(56,189,248,0.03))"/>
                </linearGradient>
              </defs>
              <line x1="${padL}" y1="${padT + plotH * 0.25}" x2="${svgW - padR}" y2="${padT + plotH * 0.25}" stroke="var(--border)" stroke-dasharray="3 3" stroke-width="1" vector-effect="non-scaling-stroke" opacity="0.45"/>
              <line x1="${padL}" y1="${padT + plotH * 0.65}" x2="${svgW - padR}" y2="${padT + plotH * 0.65}" stroke="var(--border)" stroke-dasharray="3 3" stroke-width="1" vector-effect="non-scaling-stroke" opacity="0.55"/>
              ${hourlyBarsSvg}
              <path class="klev-wave-area-anim" d="${waveAreaD}" fill="url(#bentoWaveFill)"/>
              <path class="klev-wave-stroke-anim" d="${wavePathD}" fill="none" stroke="var(--wave-stroke, #38bdf8)" stroke-width="2.8" vector-effect="non-scaling-stroke" stroke-linecap="round"/>
              <line x1="${mPt.x}" y1="${mPt.y}" x2="${mPt.x}" y2="${svgH - 6}" stroke="#10b981" stroke-dasharray="3 3" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity="0.75"/>
              <line x1="${ePt.x}" y1="${ePt.y}" x2="${ePt.x}" y2="${svgH - 6}" stroke="#38bdf8" stroke-dasharray="3 3" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity="0.75"/>
            </svg>
            <div class="bento-chart-dot bento-chart-default-marker" style="left:${((mPt.x / svgW) * 100).toFixed(1)}%;top:${((mPt.y / svgH) * 100).toFixed(1)}%;background:var(--good);z-index:2;"></div>
            <div class="bento-chart-badge bento-chart-default-marker" style="left:${Math.max(14, Math.min(44, (mPt.x / svgW) * 100)).toFixed(1)}%;top:${Math.max(18, ((mPt.y / svgH) * 100) - 6).toFixed(1)}%;border-color:rgba(16,185,129,0.55);z-index:2;">
              ${String(mPt.hr).padStart(2, '0')}:00 (${mPt.sc}%)
            </div>
            <div class="bento-chart-dot bento-chart-default-marker" style="left:${((ePt.x / svgW) * 100).toFixed(1)}%;top:${((ePt.y / svgH) * 100).toFixed(1)}%;background:var(--ice);z-index:2;"></div>
            <div class="bento-chart-badge bento-chart-default-marker" style="left:${Math.max(58, Math.min(86, (ePt.x / svgW) * 100)).toFixed(1)}%;top:${Math.max(18, ((ePt.y / svgH) * 100) - 6).toFixed(1)}%;border-color:var(--accent);z-index:2;">
              ${String(ePt.hr).padStart(2, '0')}:00 (${ePt.sc}%)
            </div>
            <div class="bento-scrub-cursor-line" id="bentoScrubCursorLine" style="left:${_pinnedHourIdx !== null ? ((pts[_pinnedHourIdx].x / svgW) * 100).toFixed(1) : '50'}%;${_pinnedHourIdx !== null ? 'display:block;opacity:1;' : ''}z-index:3;"></div>
            <div class="bento-scrub-cursor-dot" id="bentoScrubCursorDot" style="left:${_pinnedHourIdx !== null ? ((pts[_pinnedHourIdx].x / svgW) * 100).toFixed(1) : '50'}%;top:${_pinnedHourIdx !== null ? ((pts[_pinnedHourIdx].y / svgH) * 100).toFixed(1) : '50'}%;${_pinnedHourIdx !== null ? 'display:block;opacity:1;background:var(--warn);' : ''}z-index:3;"></div>
            <div class="bento-scrub-hud-badge" id="bentoScrubHudBadge" style="left:50%;z-index:4;"></div>
          </div>

          <div class="bento-chart-ticks-grid" style="margin-top:6px;">
            ${[0, 3, 6, 9, 12, 15, 18, 21].map(hIdx => {
              const pObj = pts[hIdx] || pts[0];
              const scVal = pObj ? pObj.sc : 50;
              const colTone = scVal >= 65 ? 'var(--good)' : (scVal >= 42 ? 'var(--accent)' : 'var(--muted)');
              const isTickPin = _pinnedHourIdx !== null && Math.round(_pinnedHourIdx / 3) * 3 === hIdx;
              return `
                <div class="bento-chart-tick-cell ${isTickPin ? 'scrub-active-tick' : ''}" data-tick-hour="${hIdx}" data-pin-hour="${hIdx}">
                  <span class="bento-chart-tick-hr">${String(hIdx).padStart(2, '0')}:00</span>
                  <span class="bento-chart-tick-val" style="color:${colTone};">${scVal}%</span>
                </div>
              `;
            }).join('')}
          </div>

          <div id="bentoChartPeaksRow" style="display:flex;justify-content:space-between;align-items:center;padding:4px 4px 0;font-size:12px;font-weight:800;color:var(--muted);flex-wrap:wrap;gap:6px;">
            <span style="color:var(--good);">Утренний пик: ${String(morningPeakHr).padStart(2, '0')}:00 (${mPt.sc}%)</span>
            <span style="color:var(--accent);">Вечерний пик: ${String(eveningPeakHr).padStart(2, '0')}:00 (${ePt.sc}%)</span>
          </div>
          <div id="bentoChartScrubLiveRow" style="display:none;justify-content:space-between;align-items:center;padding:5px 8px;margin-top:4px;border-radius:7px;background:rgba(251,191,36,0.14);border:1px solid rgba(251,191,36,0.55);font-size:12px;font-weight:900;color:var(--text);flex-wrap:wrap;gap:6px;"></div>

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:8px;padding-top:8px;border-top:1px dashed var(--border);font-size:12px;font-weight:800;">
            <span style="color:var(--muted);">Восход <b>${fmtHM(astro.sr)}</b></span>
            <span style="color:var(--muted);">Закат <b>${fmtHM(astro.ss)}</b></span>
            <span style="color:var(--accent);">Световой день <b>${astro.daylightStr}</b></span>
            <span style="color:${astro.kpTone};">Геомагнитный Kp-индекс: <b>Kp-${astro.kpVal} (${astro.kpLabel})</b></span>
          </div>
        </div>
      </div>

      <!-- БЛОК 4 (span-6, data-bento-card-id="factors_flasks"): Факторы клёва (8 вертикальных стеклянных колб Либиха–Шелфорда) -->
      <div class="bento-card ${span4}" id="fcFactorsFlasksCard" data-bento-card-id="factors_flasks" style="--stagger-idx: 3;grid-column:span ${span4.replace('span-', '')};padding:14px 16px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
        <div class="bento-card-head" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;">
          <span class="drag-handle" title="Перетащить блок">[::]</span>
          <div class="bento-card-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <span>Факторы клёва</span>
          </div>
          <div class="card-actions-right" style="display:inline-flex;align-items:center;gap:8px;">
            <span class="pill pill-ice" style="font-size:12px;font-weight:800;">${String(effectiveHourIdx).padStart(2, '0')}:00</span>
            <button type="button" class="bento-width-cycle-btn card-span-btn" data-cycle-card-width="1" title="Изменить ширину блока">${_WIDTH_CYCLE_SVG}</button>
          </div>
        </div>

        <div class="klev-flasks-grid-8">
          ${flasksData.flasks.map(fl => `
            <div class="klev-flask-card ${fl.isLimiting ? 'is-limiting-factor' : ''}" data-flask-id="${fl.id}">
              <div class="klev-flask-lbl" style="font-size:12px;font-weight:800;color:var(--text);white-space:normal;">${escapeHtml(fl.title)}</div>
              <div class="klev-glass-flask">
                <div class="klev-flask-liquid ${fl.toneClass}" style="height: ${fl.pct}%; --flask-idx: ${fl.idx}; --flask-fill: ${fl.pct}%;"></div>
              </div>
              <div class="klev-flask-val" style="font-size:12px;color:${fl.toneCol};">${fl.pct}% (${fl.contribStr})</div>
              <div class="klev-flask-lbl" style="font-size:12px;white-space:normal;">${escapeHtml(fl.phys)}</div>
            </div>
          `).join('')}
        </div>

        <div class="klev-liebig-verdict-formula glass-panel" id="fcLiebigFormulaBar" style="padding:10px 12px;border-radius:12px;border:1px dashed var(--accent);font-size:12px;font-weight:800;color:var(--text);text-align:center;line-height:1.4;">
          ${flasksData.formulaText}
        </div>
      </div>

      <!-- БЛОК 5 (span-6, data-bento-card-id="tackle_baits"): Снасти и приманки -->
      <div class="bento-card bento-tackle-controls-card ${span5}" id="fcTackleControlsCard" data-bento-card-id="tackle_baits" style="--stagger-idx: 4;grid-column:span ${span5.replace('span-', '')};padding:14px 16px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
        <div class="bento-card-head" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;">
          <span class="drag-handle" title="Перетащить блок">[::]</span>
          <div class="bento-card-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <span>Снасти и приманки</span>
          </div>
          <div class="card-actions-right" style="display:inline-flex;align-items:center;gap:8px;">
            <span class="pill pill-good" style="font-size:12px;font-weight:800;">${escapeHtml(shortMethodName)}</span>
            <button type="button" class="bento-width-cycle-btn card-span-btn" data-cycle-card-width="1" title="Изменить ширину блока">${_WIDTH_CYCLE_SVG}</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
          <div>
            <label for="fcTopMethodSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:4px;">Снасть:</label>
            <select id="fcTopMethodSelect" class="form-select" style="width:100%;min-height:44px;">
              ${compatibleMethodsTop.map(m => `<option value="${m.val}" ${m.val === s.method ? 'selected' : ''}>${String(m.text || '').replace(/<[^>]+>/g, '').trim()}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="fcTopBaitSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:800;margin-bottom:4px;">Приманка / насадка:</label>
            <select id="fcTopBaitSelect" class="form-select" style="width:100%;min-height:44px;">
              ${seasonalBaitsTop.map(b => `<option value="${b}" ${b === activeBaitTop ? 'selected' : ''}>${b}</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- Строка Огрузка • Леска • Горизонт -->
        <div class="glass-panel" style="padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.45;color:var(--text);">
          <div style="font-weight:800;color:var(--accent);margin-bottom:2px;">Огрузка • Леска • Горизонт</div>
          <div><b>Огрузка:</b> ${escapeHtml(rigTop.weight)} • <b>Леска:</b> ${escapeHtml(rigTop.line)} • <b>Горизонт:</b> ${s.depth.toFixed(1)} м (${renderBaitWithColorDots(shortBaitClean)})</div>
        </div>

        <!-- Тумблер Сезон открытой воды (синхронизирован по умолчанию с реальным состоянием льда/открытой воды) -->
        <div class="glass-panel" style="padding:10px 12px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:13px;font-weight:800;color:var(--text);">Сезон открытой воды</div>
            <div style="font-size:12px;color:var(--muted);">${showOpenWaterSeason ? 'Дистанция клипсы и таймер перезаброса раскрыты' : 'Подлёдный режим (включите для расчёта клипсы и таймера)'}</div>
          </div>
          <label class="klev-switch" aria-label="Сезон открытой воды">
            <input type="checkbox" id="fcDesktopOpenWaterSeasonToggle" ${showOpenWaterSeason ? 'checked' : ''}>
            <span class="klev-switch-slider"></span>
          </label>
        </div>

        <div id="fcDesktopOpenWaterCarpPanel" style="display:${showOpenWaterSeason ? 'block' : 'none'};">
          ${buildSpecializedTacticalHtml(fish, s, activeDayForTackle, effWaterTempForTackle, showOpenWaterSeason ? 'open_water' : effIceForTackle)}
        </div>

        <!-- 3 равновеликие кнопки в CSS Grid: Монтажи и узлы, Чек-лист выезда, Поделиться -->
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:stretch;">
          <button type="button" class="btn" id="fcOpenRigGuideBtn" data-action-id="btnOpenKnotsGuide" style="min-height:44px;font-weight:800;font-size:12px;padding:8px 8px;white-space:normal;line-height:1.2;border-radius:14px;">Монтажи и узлы</button>
          <button type="button" class="btn" id="fcOpenChecklistBtn" data-action-id="btnOpenSmartGearDrawer" style="min-height:44px;font-weight:800;font-size:12px;padding:8px 8px;white-space:normal;line-height:1.2;border-radius:14px;">Чек-лист выезда</button>
          <button type="button" class="btn btn-accent" id="fcShareForecastTgBtn" data-action-id="btnShareTackleCard" style="min-height:44px;font-weight:800;font-size:12px;padding:8px 8px;white-space:normal;line-height:1.2;border-radius:14px;">Поделиться</button>
        </div>
      </div>

      <!-- БЛОК 6 (span-12, data-bento-card-id="days_10"): Прогноз на 10 дней -->
      <div class="bento-card ${span6}" data-bento-card-id="days_10" style="--stagger-idx: 5;grid-column:span ${span6.replace('span-', '')};padding:14px 16px;">
        <div class="bento-card-head" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;margin-bottom:10px;">
          <span class="drag-handle" title="Перетащить блок">[::]</span>
          <div class="bento-card-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <span>Прогноз на 10 дней</span>
          </div>
          <div class="card-actions-right" style="display:inline-flex;align-items:center;gap:8px;">
            ${buildDayResetBadgeHtml()}
            <button type="button" class="bento-width-cycle-btn card-span-btn" data-cycle-card-width="1" title="Изменить ширину блока">${_WIDTH_CYCLE_SVG}</button>
          </div>
        </div>
        <div class="week-strip klev-calendar-3zone-strip" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:12px;">
          ${days10GridHtml}
        </div>
      </div>
    </div>
  `;

  const nextContextKey = `${fish.id}_${s.dayIdx}_${s.water}_${s.method}`;
  const shouldReloadSonar = (getLastSonarContextKey() !== nextContextKey);
  setLastSonarContextKey(nextContextKey);
  initOrUpdateHeroSonarCanvas(displayRadarScore, shouldReloadSonar && _pinnedHourIdx === null);
  if (_pinnedHourIdx !== null) {
    setHeroSonarScrubScore(displayRadarScore, _pinnedHourIdx, true);
  }
  drawDesktopHourlyWaveCanvas(pts, _pinnedHourIdx);
  if (typeof window !== 'undefined' && typeof window.__KLEV_APPLY_SAVED_BENTO_ORDER__ === 'function') {
    window.__KLEV_APPLY_SAVED_BENTO_ORDER__(container);
  }
}
export function renderWeek(container) {
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') !== '1') {
    const rootSec = document.getElementById('secForecast') || container;
    if (rootSec && rootSec.id === 'secForecast') {
      _host.renderMobileRedesignForecast(rootSec);
    }
    return;
  }
  if (!container) return;
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1' && container.id === 'fcWeekBox') {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }
  const prevScroll = container.querySelector('.week-strip')?.scrollLeft || 0;
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const curTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  const days = s.weatherDays || [];
  container.innerHTML = `
    <div class="bento-card">
      <div class="bento-card-head">
        <div>
          <div class="bento-card-title"><span>Календарь клёва по дням (10 дней + Архив) • ${fish.name}</span></div>

        </div>
        
      </div>
      <div class="week-strip">
        ${days.map((d, idx) => {
          const score = calcDayBest(fish, d, s.method, s.water, s.depth, s.normPress, s.iceState);
          const isPriority = idx === 2 || idx === 3;
          const col = d.isArchive ? '#94a3b8' : (score >= 60 ? 'var(--good)' : (score >= 38 ? 'var(--warn)' : 'var(--bad)'));
          const isSelected = idx === s.dayIdx;
          const selStyle = isSelected ? 'border:2px solid var(--accent);background:linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(14, 165, 233, 0.08));box-shadow:0 0 0 1px rgba(56, 189, 248, 0.35), 0 8px 20px rgba(2, 132, 199, 0.18);' : '';
          const selBadge = isSelected ? '<span class="pill pill-ice" style="font-size:12px;padding:1px 6px;font-weight:900;border-color:var(--accent);color:var(--accent);">ВЫБРАНО</span>' : '';
          if (d.isArchive) {
            return `
              <div class="day-card archive-day zone-archive ${isSelected ? 'active' : ''}" data-week-day="${idx}" data-guest-locked-day="1" style="${selStyle}">
                <div class="day-status-stripe" style="background:${col};"></div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;font-weight:800;font-size:12px;color:var(--muted);"><span><svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="5" y="3" width="14" height="18" rx="2.5" fill="rgba(56,189,248,0.16)" stroke="currentColor" stroke-width="1.8"/><path d="M9 7h6M9 11h6M9 15h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> ${d.relTitle}</span>${selBadge}</div>
                <div style="font-weight:700;font-size:12px;">${d.label}</div>
                <div style="font-size:var(--fs-sm);font-weight:800;">${d.tDay > 0 ? '+' + d.tDay : d.tDay}° / ${d.tNight > 0 ? '+' + d.tNight : d.tNight}°C</div>
                <div style="font-size:12px;color:var(--muted);line-height:1.3;">
                  <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> ${d.waterTemp}°C • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><polygon points="16,8 13.5,13.5 8,16 10.5,10.5" fill="#38bdf8" stroke="currentColor" stroke-width="1.3"/></svg> ${d.pressAvg} мм
                </div>
                <div style="margin-top:auto;padding-top:4px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <span style="color:var(--accent);font-size:12px;font-weight:800;">Архив (шаг 4ч)</span>
                  <span style="font-size:12px;font-weight:900;color:var(--text);">${score}%</span>
                </div>
              </div>
            `;
          }
          const topBadge = idx === 2
            ? `<span class="pill pill-good" style="font-size:12px;padding:2px 8px;">Сегодня</span>`
            : (idx === 3
                ? `<span class="pill pill-ice" style="font-size:12px;padding:2px 8px;">Завтра</span>`
                : (d.relTitle ? `<span style="font-size:var(--fs-xs);color:var(--accent);font-weight:700;">${d.relTitle}</span>` : ''));
          const bestWindow = isPriority ? getBestBiteWindowText(fish, d, s.method, s.water, s.depth, s.normPress, s.iceState) : '';
          return `
            <div class="day-card ${idx <= 4 ? 'zone-exact' : 'zone-bio'} ${isPriority ? 'priority-day' : ''} ${isSelected ? 'active' : ''}" data-week-day="${idx}" data-guest-locked-day="${idx === 2 ? '0' : '1'}" style="${selStyle}">
              <div class="day-status-stripe" style="background:${col};"></div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
                <span style="font-weight:800;font-size:var(--fs-xs);">${d.label}</span>
                <span style="display:inline-flex;align-items:center;gap:4px;">${selBadge}${topBadge}</span>
              </div>
              <div style="font-size:var(--fs-md);font-weight:800;">${d.tDay > 0 ? '+' + d.tDay : d.tDay}° / ${d.tNight > 0 ? '+' + d.tNight : d.tNight}°C</div>
              <div style="font-size:var(--fs-xs);color:var(--muted);line-height:1.38;">
                Вода ${d.waterTemp}°C<br>
                <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><polygon points="16,8 13.5,13.5 8,16 10.5,10.5" fill="#38bdf8" stroke="currentColor" stroke-width="1.3"/></svg> ${d.pressAvg} мм (${fmtDeltaPress(d.dP)})<br>
                <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> ${d.windDir} ${d.windMax} м/с
              </div>
              ${isPriority ? `
                <div style="padding:4px 7px;border-radius:6px;background:var(--panel);border:1px solid var(--border);font-size:12px;line-height:1.35;">
                  <div style="color:var(--accent);font-weight:800;">Пик клёва: ${bestWindow}</div>
                  <div style="color:var(--muted);"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.5" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/></svg> ${fmtHM(d.sunriseHr)}–${fmtHM(d.sunsetHr)} • ${d.moon.phaseIcon} ${d.moon.moonDay} л.д.</div>
                </div>
              ` : ''}
              <div style="margin-top:auto;padding-top:6px;border-top:1px solid var(--border);">
                ${renderFiveFish(score, 14, curTheme, true, fish.legal === 'redbook' ? `Прилов ${score}% (Отпусти)` : null)}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
  if (prevScroll > 0) {
    const strip = container.querySelector('.week-strip');
    if (strip) strip.scrollLeft = prevScroll;
  } else if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
    const strip = container.querySelector('.week-strip');
    const todayCard = container.querySelector('[data-week-day="2"]');
    if (strip && todayCard) {
      strip.scrollLeft = Math.max(0, todayCard.offsetLeft - 8);
    }
  }
}
export function renderHourly(container) {
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') !== '1') {
    const rootSec = document.getElementById('secForecast') || container;
    if (rootSec && rootSec.id === 'secForecast') {
      _host.renderMobileRedesignForecast(rootSec);
    }
    return;
  }
  if (!container) return;
  const prevScroll = container.querySelector('.bite-timeline')?.scrollLeft || 0;
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const day = s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0];
  if (!day) return;
  if (day.isArchive) {
    container.style.display = 'block';
    renderArchiveDayLogger(container, s, day, fish);
    return;
  }
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1' && container.id === 'fcHourlyBox') {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }
  const curTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  const curH = new Date().getHours();
  const selH = clampHour(s.selectedHour);
  const selHrObj = day.hours[selH] || day.hours[12];
  const selBreakdown = computeHourFactors(fish, day, selHrObj, s.method, s.water, s.depth, s.normPress, s.iceState);
  const rig = calcDynamicRig(s.method, s.water, s.depth, day.windMax, fish, day.waterTemp, day.iceState || s.iceState);
  const seasonalBaits = getSeasonalBaitsForContext(fish, s.method, day.waterTemp, day.iceState || s.iceState);
  const activeBait = s.selectedBait && seasonalBaits.includes(s.selectedBait) ? s.selectedBait : seasonalBaits[0];
  const guides = generateAdaptiveGuides(fish, s.water, s.depth, day, s.method, s.iceState);
  container.innerHTML = `
    <div class="bento-card">
      <div class="bento-card-head">
        <div>
          <div class="bento-card-title"><span>Почасовой разбор и 8 факторов (${day.relTitle ? day.relTitle + ' • ' + day.label : day.label})</span></div>

        </div>
      </div>
      ${fish.legal === 'redbook' ? `
        <div style="padding:10px 12px;margin-bottom:10px;border-radius:var(--r-sm);background:var(--pill-bad-bg);border:1px solid var(--bad);color:var(--pill-bad-text);font-weight:700;line-height:1.42;font-size:var(--fs-xs);">
          <b>${fish.name} — Красная книга (изъятие запрещено).</b> Ниже показан биологический прогноз активности вида (вероятность поклёвки в прилове). При поимке бережно отпустите рыбу!
        </div>
      ` : ''}
      <div class="bite-timeline" role="listbox" aria-label="Почасовой график клёва">
        ${day.hours.map(hr => {
          const sc = calcHourly(fish, day, hr, s.method, s.water, s.depth, s.normPress, s.iceState);
          const col = sc >= 60 ? 'var(--good)' : (sc >= 38 ? 'var(--warn)' : 'var(--bad)');
          const isNow = s.dayIdx === 2 && hr.hour === curH;
          const isTw = Math.abs(hr.hour + 0.5 - day.sunriseHr) <= 1.1 || Math.abs(hr.hour + 0.5 - day.sunsetHr) <= 1.1;
          const isLunar = hr.hour === day.moon.transitHour || hr.hour === day.moon.underfootHour;
          const mark = isTw ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.5" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/></svg>' : (isLunar ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.5" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/></svg>' : '·');
          return `
            <button type="button" class="hour-slot ${hr.hour === selH ? 'active' : ''} ${isNow ? 'now' : ''}" data-scrub-hour="${hr.hour}" aria-label="${hr.hour}:00, активность ${sc}%">
              <span style="font-weight:800;">${String(hr.hour).padStart(2, '0')}</span>
              <span style="font-size:12px;" title="${isTw ? 'Утренняя/вечерняя зорька' : (isLunar ? 'Лунное окно активности' : '')}">${mark}</span>
              <div class="hour-bar-wrap"><div class="hour-bar" style="height:${sc}%;background:${col};"></div></div>
              <span style="font-weight:700;font-size:12px;">${sc}%</span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="card" id="fcSelectedHourDetailCard" style="margin-top:10px;background:var(--card);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div style="flex:1;min-width:240px;">
          <div style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">УСЛОВИЯ В ВЫБРАННЫЙ ЧАС: ${String(selH).padStart(2, '0')}:00 (${day.label})</div>
          <div style="font-size:var(--fs-md);font-weight:800;margin-top:2px;">
            Воздух ${selHrObj.tAir > 0 ? '+' + selHrObj.tAir : selHrObj.tAir}°C • Вода ~${day.waterTemp}°C • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><polygon points="16,8 13.5,13.5 8,16 10.5,10.5" fill="#38bdf8" stroke="currentColor" stroke-width="1.3"/></svg> ${selHrObj.press} мм (за 3ч: ${fmtDeltaPress(selHrObj.dp3h)}) • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> ${selHrObj.windDir} ${selHrObj.wind} м/с
          </div>
          <div style="font-size:var(--fs-xs);color:var(--accent);margin-top:5px;line-height:1.42;">
            Рекомендуемая оснастка: <b>${rig.weight}</b> (${rig.line}) • ${rig.tactic}
          </div>
          <div style="margin-top:6px;font-size:var(--fs-xs);color:var(--good);font-weight:800;display:flex;align-items:center;flex-wrap:wrap;gap:4px;">
            <span>Рабочая приманка в этот час:</span> <b>${renderBaitWithColorDots(activeBait)}</b>
          </div>
        </div>
        <div>
          ${renderFiveFish(selBreakdown.total, 19, curTheme, true, fish.legal === 'redbook' ? `Активность ${selBreakdown.total}% • Отпусти` : null)}
        </div>
      </div>
      <details class="forecast-why-spoiler" ${s.appMode === 'pro' ? 'open' : ''} style="margin-top:12px;">
        <summary>
          <span>Почему такой прогноз? (Разбор 8 факторов + архив 10 км на ${String(selH).padStart(2, '0')}:00)</span>
          <span class="pill ${selBreakdown.total >= 60 ? 'pill-good' : (selBreakdown.total >= 38 ? 'pill-warn' : 'pill-bad')}">Итог ${selBreakdown.total}% ▾</span>
        </summary>
        <div style="margin-top:8px;padding:12px;background:var(--card);border-radius:var(--r-sm);">
          ${selBreakdown.hasRealArchive === false ? `
            <div style="padding:9px 11px;margin-bottom:10px;border-radius:var(--r-sm);background:var(--pill-warn-bg);border:1px solid var(--warn);color:var(--pill-warn-text);font-size:var(--fs-xs);font-weight:800;line-height:1.42;">
              Прогноз может быть менее точным из-за отсутствия архивных данных по погоде (это первый запрос в данной локации 10 км при недоступности внешнего сервера архива; со следующего дня архив накопится автоматически на вашем устройстве).
            </div>
          ` : ''}
          <div style="padding:9px 11px;margin-bottom:10px;border-radius:var(--r-sm);background:var(--panel);border:1px solid var(--border);font-size:var(--fs-xs);line-height:1.45;">
            <div><b>Анализ 5-дневного метеоархива (радиус 10 км):</b> ${selBreakdown.archiveEval?.commentary || ''}</div>
            <div style="margin-top:5px;color:var(--accent);"><b>Анализ вашего Журнала уловов:</b> ${selBreakdown.logInsight?.commentary || ''}</div>
            <div style="margin-top:5px;color:var(--good);"><b>Полевая сводка «Круга» (радиус 35 км):</b> ${selBreakdown.circleEval?.commentary || ''}</div>
          </div>
          ${(() => {
            const sumFactors = (selBreakdown.factors || []).reduce((acc, f) => acc + (Number(f.val) || 0), 0);
            const rawSum = 52 + sumFactors;
            const sumSign = sumFactors >= 0 ? `+${sumFactors}%` : `${sumFactors}%`;
            const compressNote = rawSum !== selBreakdown.total ? ` → с учётом биологического потолка вида: <b>${selBreakdown.total}%</b>` : '';
            return `
              <div style="font-size:var(--fs-xs);color:var(--muted);margin-bottom:8px;padding:7px 10px;border-radius:6px;background:var(--panel);border:1px dashed var(--border);line-height:1.45;">
                <b>Арифметика прогноза на ${String(selH).padStart(2, '0')}:00:</b> База водоёма <b>52%</b> ${sumSign} (сумма факторов ниже) = <b>${rawSum}%</b>${compressNote}.
              </div>
            `;
          })()}
          ${selBreakdown.factors.map(f => {
            const isPos = f.val >= 0;
            const col = isPos ? 'var(--good)' : 'var(--bad)';
            const widthPct = Math.min(100, Math.max(8, Math.abs(f.val) * 3));
            return `
              <div class="factor-row" style="display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:7px 0;border-bottom:1px dashed var(--border);">
                <div style="width:100%;display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
                  <div style="font-weight:800;font-size:var(--fs-sm);color:var(--text);">${f.name}</div>
                  <div style="font-weight:900;font-size:13px;color:${col};flex-shrink:0;">${isPos ? '+' + f.val : f.val}%</div>
                </div>
                <div style="width:100%;font-size:var(--fs-xs);color:var(--muted);line-height:1.35;">${f.note}</div>
                <div class="factor-bar-track" style="width:100%;height:8px;">
                  <div class="factor-bar-fill" style="width:${widthPct}%;background:${col};"></div>
                </div>
              </div>
            `;
          }).join('')}
          <p style="margin-top:10px;font-size:var(--fs-xs);color:var(--muted);">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3v18M5 7h14M5 7l-3 6h6l-3-6zm14 0l-3 6h6l-3-6zM8 21h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg> ${RU.forecastDisclaimer}
          </p>
        </div>
      </details>
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
        <div class="section-title">Ихтиология, снасти и кормовая база: ${fish.name} (${s.depth.toFixed(1)} м)</div>
        <div class="guide-grid">
          <div class="guide-block"><h4>Гидробиология, размеры и стоянки</h4><div>${guides.standAdvice}</div></div>
          <div class="guide-block"><h4>Снасти, монтаж и подача</h4><div>${guides.tackleAdvice}</div></div>
          <div class="guide-block"><h4>Кормовая база и рабочие приманки</h4><div>${guides.baitAdvice}</div></div>
        </div>
      </div>

    </div>
  `;
  if (prevScroll > 0) {
    const strip = container.querySelector('.bite-timeline');
    if (strip) strip.scrollLeft = prevScroll;
  }
}
/**
 * Блок записи архивного улова с обычным календарём (<input type="date">) и быстрыми кнопками за предыдущие 5 дней
 * с автоматической подгрузкой почасового прогноза из кэша 10 км!
 */
let selectedArchiveDateOverride = null;
/**
 * П. 12: Архив погоды (вчерашняя погода и архив за 5 дней с шагом 4 часа: 00:00, 04:00, 08:00, 12:00, 16:00, 20:00)
 * БЕЗ карточки добавления улова (запись улова с выбором за 5 дней и автоподстановкой прогноза находится в разделе «Журнал»).
 */
export function renderArchiveDayLogger(container, s, defaultDay, currentFish) {
  if (!container) return;
  const curTheme = typeof document !== 'undefined' ? (document.documentElement.getAttribute('data-theme') || 'dark') : 'dark';
  const todayDt = new Date();
  todayDt.setHours(0, 0, 0, 0);
  const past5Dates = [];
  for (let offset = -1; offset >= -5; offset--) {
    const dt = new Date(todayDt.getTime() + offset * 86400000);
    const dStr = formatLocalYYYYMMDD(dt);
    const cachedDay = storage.getDayWeatherByDate(s.lat, s.lon, dStr) ||
      (s.weatherDays || []).find(x => x && x.date === dStr) ||
      (s.weatherArchive5Days || []).find(x => x && x.date === dStr);
    const title = offset === -1 ? 'Вчера' : (offset === -2 ? 'Позавчера' : `${Math.abs(offset)} дн. назад`);
    past5Dates.push({
      date: dStr,
      offset,
      title,
      label: `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`,
      dayObj: cachedDay
    });
  }
  const fallbackArchDay = (s.weatherDays || []).find(x => x && x.isArchive && x.relOffset === -1) ||
    (s.weatherDays || [])[1] ||
    defaultDay ||
    past5Dates[0]?.dayObj ||
    (s.weatherDays || [])[0] || {};
  const activeDateStr = selectedArchiveDateOverride || (defaultDay && defaultDay.isArchive ? defaultDay.date : past5Dates[0].date);
  const activeDayObj = storage.getDayWeatherByDate(s.lat, s.lon, activeDateStr) ||
    (s.weatherDays || []).find(x => x && x.date === activeDateStr) ||
    (s.weatherArchive5Days || []).find(x => x && x.date === activeDateStr) ||
    fallbackArchDay;

  const step4Hours = [0, 4, 8, 12, 16, 20];
  const hrsPool = Array.isArray(activeDayObj.hours) && activeDayObj.hours.length === 24
    ? activeDayObj.hours
    : Array.from({ length: 24 }, (_, h) => ({
        hour: h,
        tAir: activeDayObj.tDay ?? 0,
        press: activeDayObj.pressAvg ?? 754,
        wind: activeDayObj.windMax ?? 3,
        windDir: activeDayObj.windDir || 'З',
        cloud: 75,
        precip: 0
      }));

  const sr = Number(activeDayObj.sunriseHr ?? 8.0);
  const ss = Number(activeDayObj.sunsetHr ?? 16.5);
  const dayScore = calcDayBest(currentFish, activeDayObj, s.method, s.water, s.depth, s.normPress, s.iceState);

  const slotsHtml = step4Hours.map(hIdx => {
    const hObj = hrsPool[hIdx] || hrsPool[0];
    const sc = calcHourly(currentFish, activeDayObj, hObj, s.method, s.water, s.depth, s.normPress, s.iceState);
    const tVal = Number(hObj.tAir ?? activeDayObj.tDay ?? 0);
    const tStr = `${tVal > 0 ? '+' + tVal : tVal}°C`;
    const pVal = Number(hObj.press ?? activeDayObj.pressAvg ?? 754);
    const wVal = Number(hObj.wind ?? activeDayObj.windMax ?? 3);
    const wDir = String(hObj.windDir || activeDayObj.windDir || 'З');
    const isDaySlot = (hIdx + 0.5 >= sr) && (hIdx + 0.5 <= ss);
    const cloudVal = Number(hObj.cloud ?? 70);
    const precipVal = Number(hObj.precip ?? 0);
    const scColor = sc >= 70 ? '#10b981' : (sc >= 50 ? '#38bdf8' : (sc >= 25 ? '#f59e0b' : '#94a3b8'));
    const skyIcon = precipVal > 0.2
      ? `<svg class="k-ico" style="width:20px;height:20px;color:var(--ice);" viewBox="0 0 24 24" fill="none"><path d="M7 15h9.5a3.5 3.5 0 0 0 .4-6.97A5 5 0 0 0 7.2 6.5 4 4 0 0 0 7 15z" fill="rgba(148,163,184,0.28)" stroke="currentColor" stroke-width="1.7"/><path d="M9 18v2M13 18v2M17 18v2" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/></svg>`
      : (isDaySlot
          ? (cloudVal >= 75
              ? `<svg class="k-ico" style="width:20px;height:20px;color:#94a3b8;" viewBox="0 0 24 24" fill="none"><path d="M7 17h10a4 4 0 0 0 .4-7.97A5.5 5.5 0 0 0 6.8 7.5 4.5 4.5 0 0 0 7 17z" fill="rgba(148,163,184,0.32)" stroke="currentColor" stroke-width="1.7"/></svg>`
              : `<svg class="k-ico" style="width:20px;height:20px;color:var(--warn);" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.5" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/></svg>`)
          : `<svg class="k-ico" style="width:20px;height:20px;color:#cbd5e1;" viewBox="0 0 24 24" fill="none"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="rgba(251,191,36,0.28)" stroke="currentColor" stroke-width="1.6"/></svg>`);
    return `
      <div class="bento-metric-tile arch-4h-slot" style="padding:8px 6px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;gap:4px;border-radius:12px;">
        <div style="font-size:12px;font-weight:900;color:var(--text);">${String(hIdx).padStart(2, '0')}:00</div>
        <div style="margin:2px 0;">${skyIcon}</div>
        <div style="font-size:14px;font-weight:900;color:var(--text);white-space:nowrap;">${tStr}</div>
        <div style="font-size:12px;font-weight:800;color:var(--muted);white-space:nowrap;">${wDir} ${wVal} м/с</div>
        <div style="font-size:12px;font-weight:900;color:var(--accent);white-space:nowrap;">${pVal} мм</div>
        <div style="margin-top:2px;display:flex;flex-direction:column;align-items:center;gap:2px;">
          ${renderFiveFish(sc, 11, curTheme, false)}
          <span style="font-size:12px;font-weight:900;color:${scColor};">Клёв ${sc}%</span>
        </div>
      </div>
    `;
  }).join('');

  const activeMeta = past5Dates.find(x => x.date === activeDateStr) || past5Dates[0];
  container.innerHTML = `
    <div class="bento-card" id="fcWeatherArchive4hCard">
      <div class="bento-card-head" style="margin-bottom:8px;">
        <div>
          <div class="bento-card-title">
            <span>Архив погоды с шагом 4 часа (${activeMeta.title} • ${activeDayObj.label || activeMeta.label})</span>
          </div>
          <div class="bento-card-sub">
            Почасовая сводка из кэша 10 км: вода ~${activeDayObj.waterTemp ?? 0.2}°C • среднее давление ${activeDayObj.pressAvg ?? 754} мм (ход ${fmtDeltaPress(activeDayObj.dP ?? 0)}) • пик «${currentFish.name}» ${dayScore}%
          </div>
        </div>
        ${createPill({ text: `${activeMeta.title} (${activeDateStr})`, tone: 'neutral' })}
      </div>
      <div class="chip-scroll-row" style="margin-bottom:10px;padding-bottom:2px;">
        ${past5Dates.map(item => `
          <button type="button" class="w-chip ${item.date === activeDateStr ? 'active' : ''}" data-arch-quick-date="${item.date}" style="white-space:nowrap;">
            <span>${item.title} (${item.label})</span>
            ${item.dayObj ? `<span style="opacity:0.85;font-weight:800;">• ${item.dayObj.tDay > 0 ? '+' + item.dayObj.tDay : item.dayObj.tDay}°C, ${item.dayObj.pressAvg} мм</span>` : ''}
          </button>
        `).join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:7px;">
        ${slotsHtml}
      </div>
    </div>
  `;
}
