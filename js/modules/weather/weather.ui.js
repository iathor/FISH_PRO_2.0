import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { fmtHM, fmtDeltaPress } from '../../core/format.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { createSkeleton } from '../../ui/components.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import {
  computeMoon,
  computeIceSafetyIndex,
  isWaveForecastRelevantForContext,
  evaluateRoadAndWeatherHazards
} from './weather.hydro.js?v=2.9.2-r286';
import { fetchWeather, isWeatherBetaUser } from './weather.api.js?v=2.9.2-r286';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let _lastWeatherStripScrollLeft = null;

function bindEvents(container, savedStripScrollLeft) {
  if (!container) return;
  const strip = container.querySelector('#weatherDaysStrip');
  if (strip) {
    if (savedStripScrollLeft !== null && savedStripScrollLeft !== undefined) {
      strip.scrollLeft = savedStripScrollLeft;
      const activeBtn = strip.querySelector('.w-chip.active, [data-weather-day].active, [data-weather-pick-day].active');
      if (activeBtn) {
        const stripWidth = strip.clientWidth || 0;
        if (stripWidth > 0) {
          const btnLeft = activeBtn.offsetLeft;
          const btnRight = btnLeft + activeBtn.offsetWidth;
          const viewLeft = strip.scrollLeft;
          const viewRight = viewLeft + stripWidth;
          const pad = 10;
          if (btnLeft < viewLeft + pad) {
            strip.scrollLeft = Math.max(0, btnLeft - pad);
          } else if (btnRight > viewRight - pad) {
            strip.scrollLeft = Math.max(0, btnRight - stripWidth + pad);
          }
        }
      }
      _lastWeatherStripScrollLeft = strip.scrollLeft;
    } else {
      const activeBtn = strip.querySelector('.w-chip.active, [data-weather-day].active, [data-weather-pick-day].active');
      if (activeBtn && strip.clientWidth > 0) {
        const centerOffset = activeBtn.offsetLeft - (strip.clientWidth / 2) + (activeBtn.offsetWidth / 2);
        strip.scrollLeft = Math.max(0, Math.round(centerOffset));
      }
      _lastWeatherStripScrollLeft = strip.scrollLeft;
    }
    strip.addEventListener('scroll', () => {
      _lastWeatherStripScrollLeft = strip.scrollLeft;
    }, { passive: true });
  }

  container.querySelector('#weatherStickyBackToMapBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && typeof window.__KLEV_HANDLE_BACK__ === 'function') {
      if (window.__KLEV_HANDLE_BACK__('ui_back_btn')) return;
    }
    if (typeof window !== 'undefined' && typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
      window.__KLEV_NAVIGATE_SECTION__('forecast');
    }
  });

  container.querySelectorAll('[data-weather-day], [data-weather-pick-day]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (strip) {
        _lastWeatherStripScrollLeft = strip.scrollLeft;
      }
      const rawIdx = btn.getAttribute('data-weather-day') ?? btn.getAttribute('data-weather-pick-day');
      const idx = parseInt(rawIdx, 10);
      if (idx !== 2 && typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
        if (typeof window.__KLEV_PROMPT_GUEST_AUTH__ === 'function') {
          window.__KLEV_PROMPT_GUEST_AUTH__('При временном ID погода доступна только на сегодня. Войдите в аккаунт для просмотра прогноза на 10 дней.');
        }
        return;
      }
      if (Number.isFinite(idx)) {
        triggerHaptic('selection');
        store.dispatch({ type: 'SET_DAY', payload: idx });
      }
    });
  });

  const refreshNowBtn = container.querySelector('#weatherHeroRefreshBtn');
  if (refreshNowBtn) {
    refreshNowBtn.addEventListener('click', async () => {
      if (strip) {
        _lastWeatherStripScrollLeft = strip.scrollLeft;
      }
      const stNow = store.getState();
      triggerHaptic('light');
      refreshNowBtn.disabled = true;
      refreshNowBtn.textContent = 'Обновление...';
      const skelMount = container.querySelector('#weatherRefreshSkeletonSlot');
      if (skelMount) skelMount.innerHTML = createSkeleton(2);
      await fetchWeather(stNow.lat, stNow.lon, true);
      triggerHaptic('success');
      render(container);
    });
  }
}

export function render(container) {
  if (typeof window !== 'undefined') { window.__KLEV_RENDER_WEATHER__ = render; }
  if (!container) return;
  const prevStrip = container.querySelector('#weatherDaysStrip');
  const savedStripScrollLeft = prevStrip ? prevStrip.scrollLeft : _lastWeatherStripScrollLeft;
  if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
    if (store.getState().dayIdx !== 2) {
      store.dispatch({ type: 'SET_DAY', payload: 2 });
    }
  }
  const s = store.getState();
  const days = s.weatherDays || [];
  if (Array.isArray(s.weatherDays)) {
    s.weatherDays.forEach(d => {
      if (d && (Number(d.tDay) >= 6 || (Number(d.tDay) >= 4 && Number(d.tNight) >= 0.5) || Number(d.waterTemp) >= 3.5)) {
        d.iceState = 'open_water';
        d.iceSubState = 'open_water';
        d.iceThickness = 0;
        d.lakeIceThickness = 0;
        d.riverIceThickness = 0;
        if (Number(d.waterTemp) < 2.0 && Number(d.tDay) >= 6) {
          d.waterTemp = Math.round((Number(d.tDay) * 0.58 + 2.2) * 10) / 10;
        }
        d.iceNote = `Открытая вода (+${Number(d.waterTemp || 8).toFixed(1)}°C)`;
      }
    });
  }
  const dayIdx = Number.isFinite(s.dayIdx) ? s.dayIdx : 2;
  const day = days[dayIdx] || days[2] || days[0];
  if (!day) return;
  const isInsideArcModal = container.id === 'arcWeatherInnerMount';
  const m = day.moon || computeMoon(day.date || '2026-10-30');
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const flowLabel = prof.flow >= 1.8 ? 'быстрое течение' : (prof.flow >= 1.1 ? 'умеренное течение' : 'стоячая вода');
  const safety = computeIceSafetyIndex(day, s.water);
  const waterTitle = s.selectedWaterName || prof.shortName || 'Водоём';
  const isIceSeason = day.iceState === 'ice_safe' || day.iceState === 'ice_danger';
  const isSlushSeason = day.iceState === 'ice_slush';
  const isWinterPeriod = isIceSeason || isSlushSeason || (Number(day.tDay ?? 0) <= 2 && Number(day.tNight ?? 0) <= -1);
  // П. 4: Если лёд уже устоялся (ice_safe и толщина >= 15 см), пункт по допуску безопасности НЕ выводится — только на начальных этапах становления льда!
  const iceCmVal = Number(day.iceThickness) || 0;
  const isInitialIceStage = isSlushSeason || day.iceState === 'ice_danger' || (day.iceState === 'ice_safe' && iceCmVal < 15);

  // Расчёт осадков и накопления снега (П. 4)
  const hrs = Array.isArray(day.hours) && day.hours.length ? day.hours : Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    tAir: Math.round((day.tNight + (day.tDay - day.tNight) * Math.sin(Math.max(0, (h - 5) / 14) * Math.PI)) * 10) / 10,
    press: day.pressAvg || 752,
    precip: 0
  }));
  const rawPrecipDay = Number(day.precip ?? hrs.reduce((acc, h) => acc + (Number(h.precip) || 0), 0));
  const precipDayMm = Math.round(rawPrecipDay * 10) / 10;
  const precipKind = Number(day.tDay ?? 0) <= -0.5
    ? 'снег'
    : (Number(day.tDay ?? 0) <= 2.2 && Number(day.tNight ?? 0) <= 0 ? 'мокрый снег' : 'дождь');
  const snowRatio = Number(day.tDay ?? 0) <= -5 ? 1.35 : (Number(day.tDay ?? 0) <= 1.5 ? 1.05 : 0);
  const freshSnowCm = Math.round(precipDayMm * snowRatio * 10) / 10;
  // Накопление снега за последние дни и общая высота снежного покрова в зимний период
  const prevDaysSlice = days.slice(0, Math.min(days.length, dayIdx + 1));
  const accumPrecipMm = prevDaysSlice.reduce((acc, d) => {
    const dp = Number(d?.precip ?? (Array.isArray(d?.hours) ? d.hours.reduce((s0, h) => s0 + (Number(h.precip) || 0), 0) : 0));
    return acc + (Number(d?.tDay ?? 0) <= 2 ? dp : 0);
  }, 0);
  const snowCoverEstimateCm = isWinterPeriod
    ? Math.max(freshSnowCm > 0 ? Math.ceil(freshSnowCm) : 2, Math.round((iceCmVal * 0.85) + accumPrecipMm * 1.15))
    : 0;

  const heroTitle = isIceSeason
    ? 'Погода и Ледовая обстановка'
    : (isSlushSeason ? 'Погода и Предзимний режим водоёма' : 'Погода и Режим открытой воды');
  const heroVerdictShort = day.iceState === 'ice_safe'
    ? `БЕЗОПАСНЫЙ ЛЁД (~${day.iceThickness || 12} СМ)`
    : (day.iceState === 'ice_danger'
        ? `ОПАСНЫЙ ЛЁД (~${day.iceThickness || 4} СМ)`
        : (day.iceState === 'ice_slush' ? 'ЗАБЕРЕГИ И ШУГА' : 'ОТКРЫТАЯ ВОДА'));
  const heroTone = (day.iceState === 'ice_safe' || day.iceState === 'open_water')
    ? 'var(--good)'
    : (day.iceState === 'ice_slush' ? 'var(--warn)' : 'var(--bad)');
  const openWaterComfort = Math.max(15, Math.min(98, Math.round(92 - Math.max(0, (day.windMax || 3) - 3) * 8 - Math.abs(day.dP || 0) * 3)));
  const gaugeScore = (isIceSeason || isSlushSeason) ? safety.index : openWaterComfort;
  const gaugeArcLen = Math.round((Math.max(6, Math.min(100, gaugeScore)) / 100) * 188.5);
  const gaugeColor = gaugeScore >= 70 ? '#10b981' : (gaugeScore >= 50 ? '#38bdf8' : (gaugeScore >= 30 ? '#f59e0b' : '#ef4444'));
  const gaugeSubTitle = (isIceSeason || isSlushSeason) ? 'Индекс льда:' : 'Комфорт воды:';
  const gaugeLvlWord = (isIceSeason || isSlushSeason)
    ? (safety.footSafe ? 'Устойчивый' : 'Только берег')
    : ((day.windMax || 3) <= 5 ? 'Лодка и берег' : 'Волна у берега');

  // П. 5: Суточный ход атмосферного давления (00:00–24:00) по точным данным метеостанций
  const pVals = hrs.map(h => Number(h.press ?? day.pressAvg ?? 754));
  const minP = Math.min(...pVals);
  const maxP = Math.max(...pVals);
  const spanP = Math.max(3, maxP - minP);
  const floorP = minP - Math.max(1, spanP * 0.18);
  const ceilP = maxP + Math.max(1, spanP * 0.18);
  const rangeP = Math.max(4, ceilP - floorP);
  const svgW = 320, svgH = 92, padL = 12, padR = 12, padT = 20, padB = 16;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  let minIdx = 0, maxIdx = 0;
  pVals.forEach((pv, i) => {
    if (pv <= pVals[minIdx]) minIdx = i;
    if (pv >= pVals[maxIdx]) maxIdx = i;
  });
  if (minIdx === maxIdx && hrs.length > 12) {
    minIdx = 4;
    maxIdx = 16;
  }
  const pts = hrs.map((h, idx) => {
    const x = Math.round((padL + (idx / Math.max(1, hrs.length - 1)) * plotW) * 10) / 10;
    const pVal = Number(h.press ?? day.pressAvg ?? 754);
    const norm = Math.max(0.06, Math.min(0.94, (pVal - floorP) / rangeP));
    const y = Math.round((padT + (1 - norm) * plotH) * 10) / 10;
    return { x, y, t: h.tAir, p: Math.round(pVal * 10) / 10, hr: h.hour };
  });
  let wavePathD = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const cx = Math.round(((p0.x + p1.x) / 2) * 10) / 10;
    wavePathD += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const waveAreaD = `${wavePathD} L ${pts[pts.length - 1].x} ${svgH - 4} L ${pts[0].x} ${svgH - 4} Z`;
  const minPt = pts[minIdx] || pts[4] || pts[0];
  const maxPt = pts[maxIdx] || pts[16] || pts[Math.floor(pts.length / 2)];
  const normPVal = Number(s.normPress || 754);
  const normY = Math.round((padT + (1 - Math.max(0.08, Math.min(0.92, (normPVal - floorP) / rangeP))) * plotH) * 10) / 10;

  const tDayStr = `${day.tDay > 0 ? '+' + day.tDay : day.tDay}°C`;
  const tNightStr = `${day.tNight > 0 ? '+' + day.tNight : day.tNight}°C`;
  const wTempStr = `${day.waterTemp > 0 ? '+' + day.waterTemp : day.waterTemp}°C`;
  container.innerHTML = `
    <div class="bento-dashboard-wrap">
      <div class="weather-sticky-back-bar weather-sticky-header" style="position:sticky;top:0;z-index:940;background:var(--panel);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);padding-bottom:8px;border-bottom:1px solid var(--border);display:flex;flex-direction:column;gap:6px;">
        ${!isInsideArcModal ? `
          <div class="subscreen-nav-bar" style="display:flex;align-items:center;justify-content:space-between;padding:6px 0 2px;">
            <span style="font-size:14.5px;font-weight:800;">Погода и Гидрология</span>
          </div>
        ` : ''}
        <!-- Горизонтальная лента быстрого выбора дня прямо в закреплённой шапке Погоды -->
        <div class="chip-scroll-row" id="weatherDaysStrip" style="padding-bottom:2px;">
          ${days.map((d, idx) => {
            const isAct = idx === dayIdx;
            const dTitle = idx === 2 ? 'Сегодня' : (idx === 3 ? 'Завтра' : (d.relTitle || d.label));
            const dTemp = `${d.tDay > 0 ? '+' + d.tDay : d.tDay}°`;
            return `
              <button type="button" class="w-chip ${isAct ? 'active' : ''}" data-weather-day="${idx}" data-weather-pick-day="${idx}" style="padding:5px 11px;min-height:44px;white-space:nowrap;">
                <span>${dTitle}</span>
                <span style="opacity:0.85;font-weight:800;">${dTemp}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
      <!-- 4 ВЕРХНИЕ МЕТЕО-КАПСУЛЫ (Воздух/Вода, Ветер/Порывы, Барометр/Тренд, Световой день/Луна) -->
      <div class="klev-weather-top-capsules-4" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:12px;margin-bottom:14px;">
        <div class="bento-card" style="padding:11px 13px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;">
          <div style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;">Воздух и Вода</div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
            <span style="font-size:20px;font-weight:900;color:var(--text);">${tDayStr}</span>
            <span style="font-size:13.5px;font-weight:800;color:var(--accent);">Вода ${wTempStr}</span>
          </div>
          <div style="font-size:12px;color:var(--muted);font-weight:700;">Ночью ${tNightStr} • ${flowLabel}</div>
        </div>

        <div class="bento-card" style="padding:11px 13px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;">
          <div style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;">Ветер и Порывы</div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
            <span style="font-size:20px;font-weight:900;color:var(--good);">${day.windDir || 'З'} ${day.windMax || 3} м/с</span>
            <span style="font-size:12px;font-weight:800;color:var(--warn);">до ${Math.round((day.windMax || 3) * 1.35)} м/с</span>
          </div>
          <div style="font-size:12px;color:var(--muted);font-weight:700;">${(day.windMax || 3) >= 9 ? 'Ветровая волна и нагон' : 'Умеренное ветровое перемешивание'}</div>
        </div>

        <div class="bento-card" style="padding:11px 13px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;">
          <div style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;">Барометр и Тренд</div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
            <span style="font-size:20px;font-weight:900;color:var(--text);">${day.pressAvg} мм</span>
            <span style="font-size:12.5px;font-weight:800;color:${Math.abs(day.dP || 0) <= 3 ? 'var(--good)' : 'var(--warn)'};">${fmtDeltaPress(day.dP)}</span>
          </div>
          <div style="font-size:12px;color:var(--muted);font-weight:700;">Норма станции: ${s.normPress} мм (${s.elevation || 40} м)</div>
        </div>

        <div class="bento-card" style="padding:11px 13px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;">
          <div style="font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;">Световой день и Луна</div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
            <span style="font-size:16px;font-weight:900;color:var(--accent);">${fmtHM(day.sunriseHr)}–${fmtHM(day.sunsetHr)}</span>
            <span style="font-size:12px;font-weight:800;color:var(--text);">${m.moonDay} л.д. (${m.illum}%)</span>
          </div>
          <div style="font-size:12px;color:var(--muted);font-weight:700;">${m.phaseName}</div>
        </div>
      </div>

      <!-- КАРТОЧКА 1 (Bento Hero): Компактный сезонный режим водоёма -->
      <div class="bento-card bento-hero-card" style="padding:10px 12px;">
        <div class="bento-card-head" style="margin-bottom:6px;gap:6px;align-items:flex-start;">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <div class="bento-card-title">
                <span>${heroTitle}</span>
              </div>
              ${isWeatherBetaUser(s) ? `
              <div style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" id="weatherHeroRefreshBtn" style="min-height:44px;padding:2px 9px;font-size:12px;font-weight:800;" title="Обновить погоду">
                  <span>Обновить погоду</span>
                </button>
              </div>
              ` : ''}
            </div>
            <div class="bento-card-sub" style="margin-top:2px;">
              ${waterTitle && !String(waterTitle).includes(s.locLabel) ? s.locLabel + ' • ' + waterTitle : (waterTitle || s.locLabel)} (${flowLabel}) • ${day.relTitle || day.label}
            </div>
          </div>
        </div>
        <!-- Верхний ряд: слева статус льда/воды и снежный покров, справа — шкала индекса и температура воды -->
        <div style="display:grid;grid-template-columns:1.12fr 0.88fr;gap:8px;align-items:center;margin-bottom:6px;">
          <div style="min-width:0;">
            <div class="bento-status-verdict" style="color:${heroTone};margin-bottom:4px;">
              ${heroVerdictShort}
            </div>
            <div style="font-size:12px;font-weight:700;color:var(--text);line-height:1.35;">
              ${day.iceNote || (day.iceState === 'open_water' ? `Открытая вода (~${day.waterTemp}°C), льда нет (${flowLabel})` : `Река: ~${day.riverIceThickness || day.iceThickness || 12} см • Озёра: ~${day.lakeIceThickness || Math.round((day.iceThickness || 12) * 1.2)} см`)}
            </div>
            ${isWinterPeriod ? `
              <div id="weatherWinterSnowSummaryBox" style="margin-top:6px;padding:6px 8px;border-radius:9px;background:var(--panel);border:1px solid var(--border);font-size:12px;line-height:1.35;color:var(--text);">
                <div><b>Осадки за сутки:</b> ${precipDayMm} мм (${precipKind})${freshSnowCm > 0 ? ` • <b>Прирост снега:</b> +${freshSnowCm} см` : ''}</div>
                <div style="color:var(--muted);margin-top:2px;"><b>Накопление снега (покров):</b> ~${snowCoverEstimateCm} см</div>
              </div>
            ` : ''}
          </div>
          <div class="bento-gauge-col" style="padding:0;justify-content:flex-start;align-items:center;">
            <div class="bento-gauge-svg-box" style="width:140px;height:78px;margin:0 auto;">
              <svg viewBox="0 0 156 92" width="140" height="78" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M 16 80 A 62 62 0 0 1 140 80" stroke="var(--gauge-track, rgba(148,163,184,0.18))" stroke-width="6.5" stroke-opacity="0.22" stroke-linecap="round" fill="none"/>
                <path d="M 16 80 A 62 62 0 0 1 140 80" stroke="${gaugeColor}" stroke-width="6.5" stroke-opacity="0.42" stroke-linecap="round" fill="none" stroke-dasharray="${gaugeArcLen} 200"/>
              </svg>
              <div class="bento-gauge-center-text" style="bottom:0;">
                <span class="bento-gauge-sub">${gaugeSubTitle}</span>
                <span class="bento-gauge-lvl" style="color:${gaugeColor};">${gaugeLvlWord}</span>
                <span class="bento-gauge-pct" style="color:${gaugeColor};">${gaugeScore}%</span>
              </div>
            </div>
            <div class="bento-tackle-summary" style="margin-top:2px;font-size:12px;line-height:1.2;text-align:center;">
              <span style="color:var(--muted);">Вода с учётом течения:</span>
              <b style="color:var(--accent);margin-left:3px;white-space:nowrap;">${wTempStr}</b>
            </div>
          </div>
        </div>
        ${isInitialIceStage ? `
          <!-- П. 4: Пункт по безопасности выводится ТОЛЬКО во время становления льда на начальных этапах (< 15 см, шуга или опасный лёд) -->
          <div id="weatherRefreshSkeletonSlot"></div>
          <div id="weatherInitialIceSafetyBlock" style="width:100%;padding:7px 10px;border-radius:10px;background:var(--panel);border:1px solid var(--warn);font-size:12px;line-height:1.35;">
            <div style="font-weight:800;color:var(--text);">Этап становления льда: ${safety.vehicleVerdict}</div>
          </div>
        ` : ''}
      </div>
      ${(() => {
        const haz = evaluateRoadAndWeatherHazards(day, s);
        const statusTone = haz.hasDanger ? 'var(--bad)' : (haz.hasWarning ? 'var(--warn)' : 'var(--good)');
        const roadColdNote = day.tNight <= -28 ? `Мороз до ${day.tNight}°C` : (day.tDay >= -2 && day.tNight <= 1 ? 'Риск гололедицы (0°C)' : 'Покрытие по сезону');
        const windStormNote = (day.windMax || 3) >= 12 ? `Штормовой ${day.windDir} ${day.windMax} м/с` : `${day.windDir || 'З'} ${day.windMax || 3} м/с (без шторма)`;
        return `
          <!-- Дорожная и штормовая сводка -->
          <div class="bento-card" id="weatherRoadStormCard" style="padding:10px 12px;border-color:${haz.hasWarning ? statusTone : 'var(--border)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
              <div class="bento-card-title">
                <span>Дорожная и штормовая обстановка</span>
              </div>
              <span class="pill ${haz.hasDanger ? 'pill-bad' : (haz.hasWarning ? 'pill-warn' : 'pill-good')}" style="font-size:12px;white-space:nowrap;">
                ${haz.hasDanger ? 'Шторм / Опасно' : (haz.hasWarning ? 'Внимание в пути' : 'Без угроз')}
              </span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;">
              <div style="padding:7px 9px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                <div style="font-size:12px;color:var(--muted);font-weight:700;">Трасса и зимники</div>
                <div style="font-size:12.5px;font-weight:800;color:var(--text);margin-top:2px;">${roadColdNote}</div>
              </div>
              <div style="padding:7px 9px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                <div style="font-size:12px;color:var(--muted);font-weight:700;">Ветер и метель</div>
                <div style="font-size:12.5px;font-weight:800;color:var(--text);margin-top:2px;white-space:nowrap;">${windStormNote}</div>
              </div>
            </div>
            ${haz.items.length > 0 ? `
              <div style="display:flex;flex-direction:column;gap:5px;margin-top:7px;">
                ${haz.items.map(it => `
                  <div style="padding:6px 9px;border-radius:9px;background:${it.tone === 'bad' ? 'rgba(239,68,68,0.14)' : 'rgba(245,158,11,0.14)'};border:1px solid ${it.tone === 'bad' ? 'var(--bad)' : 'var(--warn)'};font-size:12px;font-weight:700;color:var(--text);">
                    <span style="color:${it.tone === 'bad' ? 'var(--bad)' : 'var(--warn)'};font-weight:800;">${it.title}:</span> ${it.detail}
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
          ${haz.waveRelevant ? `
            <!-- Почасовая высота и направление волны -->
            <div class="bento-card" id="weatherHourlyWaveCard" style="padding:10px 12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                <div class="bento-card-title">
                  <span>Волна по часам (высота и направление)</span>
                </div>
                <span class="pill ${haz.maxWaveM >= 0.8 ? 'pill-bad' : (haz.maxWaveM >= 0.45 ? 'pill-warn' : 'pill-good')}" style="font-size:12px;white-space:nowrap;">
                  Макс. ${haz.maxWaveM.toFixed(1)} м
                </span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
                ${[0, 3, 6, 9, 12, 15, 18, 21].map(hIdx => {
                  const wSlot = haz.waveSeries[hIdx] || haz.waveSeries[0] || { hour: hIdx, waveM: 0.2, dir: day.windDir || 'З', windMs: 3 };
                  const wCol = wSlot.waveM >= 0.8 ? 'var(--bad)' : (wSlot.waveM >= 0.45 ? 'var(--warn)' : 'var(--good)');
                  return `
                    <div style="padding:6px 4px;border-radius:10px;background:var(--panel);border:1px solid var(--border);display:flex;flex-direction:column;align-items:center;gap:2px;">
                      <span style="font-size:12px;font-weight:800;color:var(--muted);">${String(hIdx).padStart(2, '0')}:00</span>
                      <span style="font-size:13.5px;font-weight:900;color:${wCol};white-space:nowrap;">${wSlot.waveM.toFixed(1)} м</span>
                      <span style="font-size:12px;font-weight:800;color:var(--accent);white-space:nowrap;">${wSlot.dir} • ${Math.round(wSlot.windMs)} м/с</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        `;
      })()}
      <!-- КАРТОЧКА 2 (Двойной Bento-ряд 50% / 50%): Температура + Давление, Ветер и Осадки -->
      <div class="bento-bottom-duo">
        <div class="bento-card bento-weather-card" style="cursor:default;">
          <div class="bento-card-title" style="margin-bottom:8px;">
            <span>Воздух и Вода</span>
          </div>
          <div class="bento-weather-rows">
            <div class="bento-temp-split">
              <div>
                <div class="bento-temp-air" style="white-space:nowrap;">${tDayStr}</div>
                <div style="font-size:12px;color:var(--muted);font-weight:700;">Днём (ночью ${tNightStr})</div>
              </div>
              <div class="bento-temp-water-box">
                <div style="font-size:15px;font-weight:900;color:var(--accent);white-space:nowrap;">${wTempStr}</div>
                <div style="font-size:12px;color:var(--muted);font-weight:700;">Вода (${flowLabel})</div>
              </div>
            </div>
            <div class="bento-weather-item-row">
              <div>
                <div style="font-weight:800;color:var(--text);">Биотоп: ${waterTitle}</div>
                <div style="font-size:12px;color:var(--muted);">Глубина в точке: ~${s.depth.toFixed(1)} м</div>
              </div>
            </div>
          </div>
        </div>
        <div class="bento-card bento-radar-card" style="cursor:default;">
          <div class="bento-card-title" style="margin-bottom:8px;">
            <span>Барометр, Ветер и Осадки</span>
          </div>
          <div class="bento-weather-rows">
            <div class="bento-temp-split" style="gap:6px;flex-wrap:wrap;">
              <div style="min-width:0;">
                <div class="bento-temp-air" style="font-size:19px;white-space:nowrap;">${day.pressAvg} <span style="font-size:12px;font-weight:700;">мм</span></div>
                <div style="font-size:12px;color:var(--muted);font-weight:700;white-space:nowrap;">Тренд: ${fmtDeltaPress(day.dP)}</div>
              </div>
              <div class="bento-temp-water-box" style="min-width:0;text-align:right;">
                <div style="font-size:13.5px;font-weight:900;color:var(--good);white-space:nowrap;">${day.windDir} ${day.windMax} м/с</div>
                <div style="font-size:12px;color:var(--muted);font-weight:700;white-space:nowrap;">${isWaveForecastRelevantForContext(s, day) ? "Волна" : "Ветер"}</div>
              </div>
            </div>
            <div class="bento-weather-item-row">
              <div>
                <div style="font-weight:800;color:var(--text);">Норма: ${s.normPress} мм (${s.elevation} м)</div>
                <div style="font-size:12px;color:var(--muted);">
                  Осадки: <b>${precipDayMm} мм</b> (${precipKind})${isWinterPeriod ? ` • Снег: <b>${freshSnowCm > 0 ? '+' + freshSnowCm + ' см' : '~' + snowCoverEstimateCm + ' см'}</b>` : ''}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- КАРТОЧКА 3 (П. 5 — Суточный ход атмосферного давления 00:00–24:00 по метеостанциям) -->
      <div class="bento-card bento-chart-card" id="weatherDiurnalPressureCard">
        <div class="bento-card-head" style="margin-bottom:4px;">
          <div class="bento-card-title">
            <span>Суточный ход атмосферного давления (мм рт. ст.)</span>
          </div>
          <span style="font-size:12px;font-weight:800;color:var(--muted);white-space:nowrap;">Норма: ${s.normPress} мм</span>
        </div>
        <div style="width:100%;overflow:hidden;">
          <div class="bento-chart-stage" style="position:relative;width:100%;height:108px;">
            <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="100%" preserveAspectRatio="none" style="display:block;width:100%;height:100%;">
              <defs>
                <linearGradient id="weatherWaveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="var(--wave-fill-top, rgba(56,189,248,0.34))"/>
                  <stop offset="100%" stop-color="var(--wave-fill-bot, rgba(56,189,248,0.02))"/>
                </linearGradient>
              </defs>
              <line x1="${padL}" y1="${normY}" x2="${svgW - padR}" y2="${normY}" stroke="var(--accent)" stroke-dasharray="4 3" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity="0.65"/>
              <path d="${waveAreaD}" fill="url(#weatherWaveFill)"/>
              <path d="${wavePathD}" fill="none" stroke="var(--wave-stroke, #38bdf8)" stroke-width="2.6" vector-effect="non-scaling-stroke" stroke-linecap="round"/>
            </svg>
            <div class="bento-chart-dot" style="left:${((minPt.x / svgW) * 100).toFixed(1)}%;top:${((minPt.y / svgH) * 100).toFixed(1)}%;background:var(--ice);"></div>
            
            <div class="bento-chart-dot" style="left:${((maxPt.x / svgW) * 100).toFixed(1)}%;top:${((maxPt.y / svgH) * 100).toFixed(1)}%;background:var(--good);"></div>
            
          </div>
          <div class="bento-chart-ticks-grid">
            ${[0, 3, 6, 9, 12, 15, 18, 21].map(hIdx => {
              const pObj = pts[hIdx] || pts[0];
              const pVal = pObj ? Math.round(pObj.p) : day.pressAvg;
              return `
                <div class="bento-chart-tick-cell">
                  <span class="bento-chart-tick-hr">${String(hIdx).padStart(2, '0')}:00</span>
                  <span class="bento-chart-tick-val" style="color:var(--text);white-space:nowrap;">${pVal}</span>
                </div>
              `;
            }).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px 0;font-size:12px;font-weight:700;color:var(--muted);flex-wrap:wrap;gap:6px;">
            <span>Мин: <b>${Math.round(minP)} мм</b></span>
            <span>Среднее: <b>${day.pressAvg} мм</b> (${fmtDeltaPress(day.dP)})</span>
            <span>Макс: <b>${Math.round(maxP)} мм</b></span>
          </div>
        </div>
      </div>
      <!-- 5-СУТОЧНЫЙ БАРОГРАФ (-3 СУТ АРХИВ / СЕГОДНЯ / +2 СУТ ПРОГНОЗ) И ТЕРМОКЛИН -->
      ${(() => {
        const fiveIndices = [Math.max(0, dayIdx - 2), Math.max(0, dayIdx - 1), dayIdx, Math.min(days.length - 1, dayIdx + 1), Math.min(days.length - 1, dayIdx + 2)];
        const fiveDays = fiveIndices.map((dI, slotIdx) => {
          const dObj = days[dI] || day;
          const relLbl = slotIdx === 0 ? '-2 сут (Арх)' : (slotIdx === 1 ? '-1 сут (Арх)' : (slotIdx === 2 ? 'Выбранный' : (slotIdx === 3 ? '+1 сут' : '+2 сут')));
          return { dObj, relLbl, p: Number(dObj.pressAvg || 754), slotIdx };
        });
        const pList5 = fiveDays.map(x => x.p);
        const min5 = Math.min(...pList5, Number(s.normPress || 754) - 4) - 2;
        const max5 = Math.max(...pList5, Number(s.normPress || 754) + 4) + 2;
        const span5 = Math.max(6, max5 - min5);
        const bW = 460, bH = 92;
        const bPts = fiveDays.map((it, i) => {
          const x = Math.round(28 + (i / 4) * (bW - 56));
          const y = Math.round(14 + (1 - (it.p - min5) / span5) * (bH - 28));
          return { ...it, x, y };
        });
        const bPath = bPts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x},${pt.y}`).join(' ');
        const bArea = `${bPath} L${bPts[bPts.length - 1].x},${bH - 8} L${bPts[0].x},${bH - 8} Z`;
        const norm5Y = Math.round(14 + (1 - (Number(s.normPress || 754) - min5) / span5) * (bH - 28));
        const maxBaricJump = Math.round(Math.max(...pList5) - Math.min(...pList5));
        const isShock = maxBaricJump >= 6 || Math.abs(day.dP || 0) >= 5;
        const bladderVerdict = isShock
          ? `Перепад ${maxBaricJump} мм за 5 суток: у закрытопузырных видов (окунь, судак, ёрш) возникает гипертония плавательного пузыря и уход в придонный горизонт; открытопузырные (щука, лещ, плотва, сиговые, налим) сбрасывают газ через пищевод и сохраняют кормовую активность.`
          : `Плавный барический ход (перепад ${maxBaricJump} мм за 5 суток): гидростатическое равновесие плавательного пузыря стабильно как у закрытопузырных (окунь, судак), так и у открытопузырных рыб (щука, карповые, лососевые).`;

        const isFlowingRiver = s.water === 'small_river' || s.water === 'big_river';
        const isShallowWater = Number(s.depth || 3.5) < 3.5;
        const isIceNow = day.iceState !== 'open_water';
        let thermoTitle = 'Термоклин отсутствует (гомотермия)';
        let thermoTone = 'var(--accent)';
        let thermoDesc = '';
        if (isIceNow) {
          thermoTitle = 'Зимняя обратная стратификация подо льдом';
          thermoTone = '#38bdf8';
          thermoDesc = `Подо льдом у поверхности 0.0..+0.4°C, а в придонных ямах (${s.depth.toFixed(1)} м) удерживается наиболее плотный слой +3.6..+4.0°C — основная стоянка леща, плотвы, окуня и налима.`;
        } else if (isShallowWater || isFlowingRiver) {
          thermoTitle = 'Термоклин отсутствует: полное перемешивание';
          thermoTone = 'var(--good)';
          thermoDesc = `${isShallowWater ? `Глубина в точке (${s.depth.toFixed(1)} м < 3.5 м)` : 'Русловое течение реки'} обеспечивает полное ветровое и турбулентное перемешивание воды до дна без температурного расслоения (~${wTempStr}).`;
        } else {
          const thTop = (s.depth * 0.45).toFixed(1);
          const thBot = (s.depth * 0.65).toFixed(1);
          thermoTitle = `Термоклин на горизонте ${thTop}–${thBot} м`;
          thermoTone = 'var(--warn)';
          thermoDesc = `Глубокий стоячий водоём (${s.depth.toFixed(1)} м >= 3.5 м): верхний прогретый слой (эпилимнион ${wTempStr}) отделён от холодного придонного слоя скачком плотности на ${thTop}–${thBot} м — держите приманку строго над верхней границей термоклина.`;
        }

        return `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:14px;margin-bottom:14px;">
            <div class="bento-card" id="weather5DayBarographCard" style="padding:12px 14px;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div class="bento-card-title"><span>5-суточный барограф и плавательный пузырь</span></div>
                <span class="pill ${isShock ? 'pill-warn' : 'pill-good'}" style="font-size:12px;font-weight:800;">
                  ${isShock ? `Скачок ${maxBaricJump} мм` : `Плато (${maxBaricJump} мм)`}
                </span>
              </div>
              <div style="width:100%;height:92px;">
                <svg viewBox="0 0 ${bW} ${bH}" width="100%" height="92" preserveAspectRatio="none" style="display:block;width:100%;height:92px;">
                  <defs>
                    <linearGradient id="baro5Fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="rgba(56,189,248,0.34)"/>
                      <stop offset="100%" stop-color="rgba(56,189,248,0.02)"/>
                    </linearGradient>
                  </defs>
                  <line x1="16" y1="${norm5Y}" x2="${bW - 16}" y2="${norm5Y}" stroke="var(--accent)" stroke-dasharray="4 3" stroke-width="1.2" opacity="0.65"/>
                  <path d="${bArea}" fill="url(#baro5Fill)"/>
                  <path d="${bPath}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/>
                  ${bPts.map(pt => `<circle cx="${pt.x}" cy="${pt.y}" r="${pt.slotIdx === 2 ? 4.5 : 3.2}" fill="${pt.slotIdx === 2 ? '#10b981' : '#38bdf8'}" stroke="#0f172a" stroke-width="1.2"/>`).join('')}
                </svg>
              </div>
              <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;text-align:center;font-size:12px;">
                ${bPts.map(pt => `
                  <div style="padding:3px 2px;border-radius:8px;background:${pt.slotIdx === 2 ? 'var(--accent-soft-bg)' : 'transparent'};">
                    <div style="color:var(--muted);font-weight:700;">${pt.relLbl}</div>
                    <div style="font-weight:900;color:var(--text);">${pt.p} мм</div>
                  </div>
                `).join('')}
              </div>
              <div style="padding:8px 10px;border-radius:10px;background:var(--panel);border:1px solid var(--border);font-size:12px;line-height:1.4;color:var(--text);">
                <b style="color:var(--accent);">Ихтио-вердикт:</b> ${bladderVerdict}
              </div>
            </div>

            <div class="bento-card" id="weatherThermoclineCard" style="padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div class="bento-card-title"><span>Термоклин и стратификация глубин</span></div>
                <span class="pill pill-ice" style="font-size:12px;font-weight:800;">Глубина: ${s.depth.toFixed(1)} м</span>
              </div>
              <div style="padding:9px 11px;border-radius:12px;background:var(--panel);border-left:3.5px solid ${thermoTone};font-size:12.5px;font-weight:800;color:var(--text);">
                ${thermoTitle}
              </div>
              <div style="font-size:12px;color:var(--muted);line-height:1.45;">
                ${thermoDesc}
              </div>
              <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;font-size:12px;text-align:center;">
                <div style="padding:6px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                  <div style="color:var(--muted);font-weight:700;">Поверхность</div>
                  <div style="font-weight:900;color:var(--accent);margin-top:2px;">${isIceNow ? '0.2°C (Лёд)' : wTempStr}</div>
                </div>
                <div style="padding:6px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                  <div style="color:var(--muted);font-weight:700;">Полводы (${(s.depth * 0.5).toFixed(1)} м)</div>
                  <div style="font-weight:900;color:var(--text);margin-top:2px;">${isIceNow ? '+2.1°C' : `${Math.max(4, (day.waterTemp || 10) - (isShallowWater || isFlowingRiver ? 0.3 : 2.5)).toFixed(1)}°C`}</div>
                </div>
                <div style="padding:6px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                  <div style="color:var(--muted);font-weight:700;">У дна (${s.depth.toFixed(1)} м)</div>
                  <div style="font-weight:900;color:var(--good);margin-top:2px;">${isIceNow ? '+3.8°C' : `${Math.max(4, (day.waterTemp || 10) - (isShallowWater || isFlowingRiver ? 0.6 : 5.2)).toFixed(1)}°C`}</div>
                </div>
              </div>
            </div>
          </div>
        `;
      })()}

      <!-- КАРТОЧКА 4: Луна и Солунарные окна -->
      <div class="bento-card bento-solunar-card">
        <div class="bento-card-head">
          <div>
            <div class="bento-card-title">
              <span>Луна: ${m.phaseName} (${m.moonDay} л.д., освещённость ${m.illum}%)</span>
            </div>
            <div class="bento-card-sub">
              Восход ${fmtHM(day.sunriseHr)} • Закат ${fmtHM(day.sunsetHr)}
            </div>
          </div>
        </div>
        <div class="bento-metrics-grid" style="margin-bottom:8px;">
          <div class="bento-metric-tile">
            <div class="bento-metric-label">Главные лунные выходы</div>
            <div class="bento-metric-val" style="font-size:14px;color:var(--good);">${m.majorWindows.join(' • ')}</div>
            <div class="bento-metric-sub">Верхняя и нижняя кульминация Луны</div>
          </div>
          <div class="bento-metric-tile">
            <div class="bento-metric-label">Малые лунные окна</div>
            <div class="bento-metric-val" style="font-size:14px;color:var(--accent);">${m.minorWindows.join(' • ')}</div>
            <div class="bento-metric-sub">Восход и заход Луны над горизонтом</div>
          </div>
        </div>
        <details class="klev-calm-details" style="font-size:12px;color:var(--muted);">
          <summary><span>Как фазы Луны и барический шок влияют на рыбу</span><svg class="k-svg klev-calm-chevron" viewBox="0 0 24 24" fill="none"><polyline points="6 9 12 15 18 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
          <p style="margin-top:6px;line-height:1.45;">${RU.solunarDisclaimer}</p>
        </details>
      </div>
    </div>
  `;
  bindEvents(container, savedStripScrollLeft);
}
