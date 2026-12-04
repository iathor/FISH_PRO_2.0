import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { generateSpawnICS } from '../../core/format.js?v=2.9.2-r286';
import { BASIN_CONFIGS, getSpotEcoregion, isSpeciesInGeoRange } from '../../data/basins.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { showToast, downloadFileCrossPlatform, flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';

const COMPARE_COLORS = ['#10b981', '#38bdf8', '#a855f7'];
const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

let _calViewYear = new Date().getFullYear();
let _calViewMonth = new Date().getMonth();
let _selectedCalDateStr = null;
let _calTopWaterMode = false; // true = «Лучший клёв водоёма (ТОП-рыба дня)», false = выбранный вид s.fishId

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDateISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeSolunarForDate(dateObj, lat = 66.08, lon = 76.68) {
  const synodic = 29.53058867;
  const refNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
  const utcMs = Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 12, 0, 0);
  const daysSince = (utcMs - refNewMoon) / 86400000;
  const phase = ((daysSince % synodic) + synodic) % synodic;
  const moonDay = Math.max(1, Math.min(30, Math.floor(phase) + 1));
  const phaseRatio = phase / synodic;
  const illum = Math.round((1 - Math.cos(phaseRatio * 2 * Math.PI)) * 50);

  // Пик солунарной активности на новолуние (phaseRatio ~ 0) и полнолуние (phaseRatio ~ 0.5)
  const distToSyzygy = Math.min(phaseRatio, Math.abs(phaseRatio - 0.5), 1 - phaseRatio);
  const solunarBonus = Math.round(Math.max(0, (0.25 - distToSyzygy) / 0.25) * 22);

  // 4 суточных пика Солунара: Восход Луны, Верхняя кульминация (Зенит), Заход Луны, Нижняя кульминация (Надир)
  const transitHr = ((12 + phaseRatio * 24 + (lon / 15) * 0.15) % 24 + 24) % 24;
  const nadirHr = (transitHr + 12) % 24;
  const riseHr = (transitHr - 6 + 24) % 24;
  const setHr = (transitHr + 6) % 24;

  const fmtH = (h) => {
    const hh = Math.floor(h) % 24;
    const mm = Math.round((h - Math.floor(h)) * 60) % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };

  let phaseName = 'Растущая Луна';
  if (moonDay <= 2 || moonDay >= 29) phaseName = 'Новолуние';
  else if (moonDay >= 14 && moonDay <= 16) phaseName = 'Полнолуние';
  else if (moonDay >= 7 && moonDay <= 9) phaseName = 'Первая четверть';
  else if (moonDay >= 21 && moonDay <= 23) phaseName = 'Последняя четверть';
  else if (moonDay > 16) phaseName = 'Убывающая Луна';

  return {
    moonDay,
    illum,
    phaseName,
    solunarBonus,
    peaks: {
      rise: { label: 'Восход Луны', hour: riseHr, timeStr: fmtH(riseHr) },
      zenith: { label: 'Зенит (Кульминация)', hour: transitHr, timeStr: fmtH(transitHr) },
      set: { label: 'Заход Луны', hour: setHr, timeStr: fmtH(setHr) },
      nadir: { label: 'Надир', hour: nadirHr, timeStr: fmtH(nadirHr) }
    }
  };
}

export function getSpawnWindows(fishId, basinCode) {
  const fish = FISH_DB.find(f => f.id === fishId) || FISH_DB[0];
  const shiftWeeks = BASIN_CONFIGS[basinCode]?.spawnShiftWeeks || 0;
  const baseMonths = fish.spawnMonth || [];
  const shiftNote = shiftWeeks === 0
    ? 'Базовый (без региональной поправки)'
    : `Региональная поправка бассейна: ${shiftWeeks > 0 ? '+' + shiftWeeks : shiftWeeks} нед.`;
  const monthShift = shiftWeeks >= 2 ? 1 : (shiftWeeks <= -2 ? -1 : 0);
  const shiftedSpawn = baseMonths.map(m => {
    const next = ((m - 1 + monthShift) % 12 + 12) % 12 + 1;
    return next;
  });
  const shiftedActivity = fish.monthActivity.map((_, idx) => {
    const srcIdx = ((idx - monthShift) % 12 + 12) % 12;
    return fish.monthActivity[srcIdx];
  });
  return {
    fish,
    shiftWeeks,
    shiftNote,
    spawnMonths: shiftedSpawn,
    monthActivity: shiftedActivity
  };
}

export function compareSpecies(ids) {
  const s = store.getState();
  const validIds = (ids && ids.length ? ids : s.compareSpeciesIds).slice(0, 3);
  return validIds.map((id, idx) => ({
    ...getSpawnWindows(id, s.basinCode),
    color: COMPARE_COLORS[idx % COMPARE_COLORS.length]
  }));
}

function build35CellMonthMatrix(year, month, s, regionalSpecies, targetFish, info) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayIso = fmtDateISO(today);

  const firstOfMonth = new Date(year, month, 1);
  // Monday = 0 .. Sunday = 6
  const startDow = (firstOfMonth.getDay() + 6) % 7;
  const gridStartDate = new Date(year, month, 1 - startDow);

  const weatherByDate = new Map();
  const weatherDays = Array.isArray(s.weatherDays) ? s.weatherDays : [];
  weatherDays.forEach((d, idx) => {
    if (d && d.date) {
      weatherByDate.set(String(d.date).slice(0, 10), { dayObj: d, dayIdx: idx });
    }
  });
  const archive5 = Array.isArray(s.weatherArchive5Days) ? s.weatherArchive5Days : [];
  archive5.forEach((d) => {
    if (d && d.date && !weatherByDate.has(String(d.date).slice(0, 10))) {
      weatherByDate.set(String(d.date).slice(0, 10), { dayObj: d, dayIdx: -1 });
    }
  });

  const catchesByDate = new Map();
  const allCatches = Array.isArray(s.catches) ? s.catches.filter(c => c && !c.markedForDeletion) : [];
  allCatches.forEach((c) => {
    const dKey = String(c.date || '').slice(0, 10);
    if (!dKey) return;
    if (!catchesByDate.has(dKey)) catchesByDate.set(dKey, []);
    catchesByDate.get(dKey).push(c);
  });

  const candidateSpecies = regionalSpecies.length > 0 ? regionalSpecies.slice(0, 8) : [targetFish];
  const cells = [];

  for (let i = 0; i < 35; i++) {
    const cellDate = new Date(gridStartDate.getFullYear(), gridStartDate.getMonth(), gridStartDate.getDate() + i);
    cellDate.setHours(0, 0, 0, 0);
    const iso = fmtDateISO(cellDate);
    const diffDays = Math.round((cellDate.getTime() - today.getTime()) / 86400000);
    const isCurrentMonth = cellDate.getMonth() === month;
    const isToday = iso === todayIso;
    const dayCatches = catchesByDate.get(iso) || [];
    const wMatch = weatherByDate.get(iso) || null;
    const solunar = computeSolunarForDate(cellDate, s.lat, s.lon);

    let zone = 'zone-bio';
    let zoneBadge = 'БИО';
    if (diffDays < 0) {
      zone = 'zone-archive';
      zoneBadge = 'АРХИВ 4Ч';
    } else if (diffDays >= 0 && diffDays <= 9 && wMatch && !wMatch.dayObj.isArchive) {
      zone = 'zone-exact';
      zoneBadge = 'ТОЧНЫЙ';
    }

    let score = 55;
    let bestFishForDay = targetFish;
    const mIdx = cellDate.getMonth();

    const evalFishOnCell = (fObj) => {
      if (wMatch && wMatch.dayObj) {
        return calcDayBest(fObj, wMatch.dayObj, s.method, s.water, s.depth, s.normPress, wMatch.dayObj.iceState || s.iceState);
      }
      const spInfo = getSpawnWindows(fObj.id, s.basinCode);
      const mAct = spInfo.monthActivity[mIdx] ?? 2;
      const isSp = spInfo.spawnMonths.includes(mIdx + 1);
      const baseBio = isSp ? 28 : (mAct === 3 ? 72 : (mAct === 2 ? 56 : (mAct === 1 ? 41 : 26)));
      const dayWave = Math.round(Math.sin((cellDate.getDate() * 0.65) + (fObj.id.charCodeAt(0) * 0.3)) * 6);
      return Math.max(18, Math.min(94, baseBio + solunar.solunarBonus + dayWave));
    };

    if (_calTopWaterMode) {
      let bestSc = -1;
      for (const cand of candidateSpecies) {
        const sc = evalFishOnCell(cand);
        if (sc > bestSc) {
          bestSc = sc;
          bestFishForDay = cand;
        }
      }
      score = Math.max(18, bestSc);
    } else {
      score = evalFishOnCell(targetFish);
      bestFishForDay = targetFish;
    }

    cells.push({
      iso,
      dayNum: cellDate.getDate(),
      monthIdx: mIdx,
      year: cellDate.getFullYear(),
      diffDays,
      isCurrentMonth,
      isToday,
      zone,
      zoneBadge,
      score,
      bestFish: bestFishForDay,
      dayCatches,
      weatherEntry: wMatch,
      solunar
    });
  }

  return cells;
}

function renderSolunarDayCurveSvg(solunar, baseScore = 62) {
  const w = 320;
  const h = 76;
  const pts = [];
  for (let hr = 0; hr <= 24; hr++) {
    const x = Math.round((hr / 24) * (w - 20)) + 10;
    const dRise = Math.min(Math.abs(hr - solunar.peaks.rise.hour), 24 - Math.abs(hr - solunar.peaks.rise.hour));
    const dZen = Math.min(Math.abs(hr - solunar.peaks.zenith.hour), 24 - Math.abs(hr - solunar.peaks.zenith.hour));
    const dSet = Math.min(Math.abs(hr - solunar.peaks.set.hour), 24 - Math.abs(hr - solunar.peaks.set.hour));
    const dNad = Math.min(Math.abs(hr - solunar.peaks.nadir.hour), 24 - Math.abs(hr - solunar.peaks.nadir.hour));

    const boost =
      Math.max(0, 1 - dZen / 2.6) * 26 +
      Math.max(0, 1 - dNad / 2.4) * 20 +
      Math.max(0, 1 - dRise / 2.0) * 14 +
      Math.max(0, 1 - dSet / 2.0) * 14;
    const sc = Math.max(15, Math.min(98, Math.round(baseScore * 0.72 + boost)));
    const y = Math.round(h - 12 - ((sc / 100) * (h - 24)));
    pts.push({ hr, x, y, sc });
  }
  const pathD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaD = `${pathD} L${pts[pts.length - 1].x},${h - 6} L${pts[0].x},${h - 6} Z`;
  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="76" preserveAspectRatio="none" style="display:block;width:100%;height:76px;">
      <defs>
        <linearGradient id="calSolunarFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(56, 189, 248, 0.38)"/>
          <stop offset="100%" stop-color="rgba(56, 189, 248, 0.02)"/>
        </linearGradient>
      </defs>
      <path d="${areaD}" fill="url(#calSolunarFill)"/>
      <path d="${pathD}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `;
}

export function renderCalendar(container, fishId) {
  if (!container) return;
  const prevMonthScroll = container.querySelector('.month-grid')?.scrollLeft || 0;
  const s = store.getState();
  const targetId = fishId || s.fishId || 'pike';
  const info = getSpawnWindows(targetId, s.basinCode);
  const fish = info.fish;
  const curMonth = new Date().getMonth();
  const maxAct = Math.max(...info.monthActivity);
  const bestMonths = (maxAct > 0
        ? info.monthActivity.map((v, i) => v === maxAct ? RU.monthsShort[i] : null).filter(Boolean).join(', ')
        : 'Круглогодично');
  const spawnText = info.spawnMonths.length
    ? info.spawnMonths.map(m => RU.monthsShort[m - 1]).join(' — ')
    : 'Не выражен';

  const regionalSpeciesForCal = (() => {
    const ecoreg = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName);
    const sigMap = new Map((ecoreg.signatureSpecies || []).map((id, i) => [id, i]));
    const rTypes = new Set((s.nearbyWaters || []).map(w => w.wType).concat([s.water]));
    return FISH_DB
      .filter(f => f.legal !== 'redbook' && isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, s.waterRadiusKm || 50, rTypes, s.isCoastal, rTypes.has('cooling_reservoir'), s.selectedWaterName))
      .sort((a, b) => (sigMap.has(a.id) ? sigMap.get(a.id) : 999) - (sigMap.has(b.id) ? sigMap.get(b.id) : 999))
      .slice(0, 18);
  })();

  const cells35 = build35CellMonthMatrix(_calViewYear, _calViewMonth, s, regionalSpeciesForCal, fish, info);
  const todayIso = fmtDateISO(new Date());
  if (!_selectedCalDateStr || !cells35.some(c => c.iso === _selectedCalDateStr)) {
    const todayCell = cells35.find(c => c.iso === todayIso);
    _selectedCalDateStr = todayCell ? todayCell.iso : cells35[15].iso;
  }
  const activeCell = cells35.find(c => c.iso === _selectedCalDateStr) || cells35[0];
  const activeScoreCol = activeCell.score >= 65 ? 'var(--good)' : (activeCell.score >= 42 ? 'var(--accent)' : 'var(--warn)');

  const planner35Html = `
    <div class="bento-card" style="padding:14px 16px;margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div>
          <div style="font-size:16px;font-weight:900;letter-spacing:-0.2px;">
            Трёхзонный календарь-планировщик клёва (35 дней)
          </div>
          <div style="font-size:12px;color:var(--muted);font-weight:700;margin-top:2px;">
            <span class="zone-archive" style="color:var(--muted);">Зона 1: Архив 4ч + Уловы</span> •
            <span class="zone-exact" style="color:var(--good);">Зона 2: Точный прогноз (10 дней)</span> •
            <span class="zone-bio" style="color:var(--accent);">Зона 3: Био-Солунар (до 30 дней)</span>
          </div>
        </div>
        <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="calMonthPrevBtn" style="min-height:32px;padding:4px 10px;font-weight:900;">‹</button>
          <span style="font-size:13.5px;font-weight:900;min-width:130px;text-align:center;">${MONTHS_NOM[_calViewMonth]} ${_calViewYear}</span>
          <button type="button" class="btn btn-sm" id="calMonthNextBtn" style="min-height:32px;padding:4px 10px;font-weight:900;">›</button>
          <button type="button" class="btn btn-sm btn-accent" id="calMonthTodayBtn" style="min-height:32px;padding:4px 10px;font-size:12px;font-weight:800;">Сегодня</button>
        </div>
      </div>

      <!-- Селектор режима: ТОП-рыба водоёма или конкретный вид -->
      <div class="chip-scroll-row" style="margin-bottom:12px;padding-bottom:4px;display:flex;gap:6px;overflow-x:auto;">
        <button type="button" class="w-chip ${_calTopWaterMode ? 'active' : ''}" id="calPickTopWaterModeBtn" style="min-height:34px;padding:5px 12px;font-size:12px;font-weight:900;flex-shrink:0;">
          Лучший клёв водоёма (ТОП-рыба дня)
        </button>
        ${regionalSpeciesForCal.map(f => `
          <button type="button" class="w-chip ${!_calTopWaterMode && f.id === fish.id ? 'active' : ''}" data-cal-pick-single="${f.id}" style="min-height:34px;padding:5px 11px;font-size:12px;font-weight:800;flex-shrink:0;">
            ${escapeHtml(f.name)}
          </button>
        `).join('')}
      </div>

      <div class="klev-cal-35-layout">
        <!-- Левая колонка (span-8 на ПК, 100% на мобильном): Сетка 7x5 = 35 ячеек -->
        <div class="klev-cal-35-main-col">
          <div class="klev-cal-35-weekdays">
            ${WEEKDAYS_SHORT.map(w => `<span>${w}</span>`).join('')}
          </div>
          <div class="klev-cal-35-grid" id="klevCal35Grid">
            ${cells35.map(c => {
              const scCol = c.score >= 65 ? 'var(--good)' : (c.score >= 42 ? 'var(--accent)' : 'var(--warn)');
              const isSel = c.iso === activeCell.iso;
              const hasCatch = c.dayCatches.length > 0;
              return `
                <div
                  class="klev-cal-35-cell ${c.zone} ${isSel ? 'is-selected' : ''} ${c.isToday ? 'is-today' : ''} ${!c.isCurrentMonth ? 'is-other-month' : ''}"
                  data-cal-35-date="${c.iso}"
                  title="${c.dayNum} ${MONTHS_GEN[c.monthIdx]}: ${c.bestFish.name} (${c.score}%) • ${c.zoneBadge}"
                >
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:2px;min-width:0;">
                    <span style="font-size:12px;font-weight:900;color:${c.isToday ? 'var(--good)' : 'var(--text)'};">${c.dayNum}</span>
                    ${hasCatch
                      ? `<span class="pill pill-good klev-cal-35-zone-txt" style="font-size:12px;padding:1px 4px;font-weight:900;">УЛОВ</span><span class="klev-cal-35-zone-dot" style="background:var(--good);box-shadow:0 0 6px var(--good);"></span>`
                      : `<span class="klev-cal-35-zone-txt" style="font-size:12px;font-weight:800;color:${c.zone === 'zone-exact' ? 'var(--good)' : (c.zone === 'zone-bio' ? 'var(--accent)' : 'var(--muted)')};">${c.zone === 'zone-archive' ? 'АРХ' : (c.zone === 'zone-exact' ? '10Д' : 'БИО')}</span><span class="klev-cal-35-zone-dot" style="background:${c.zone === 'zone-exact' ? 'var(--good)' : (c.zone === 'zone-bio' ? 'var(--accent)' : 'var(--muted)')};"></span>`
                    }
                  </div>
                  <div style="font-size:13px;font-weight:900;color:${scCol};line-height:1.1;">${c.score}%</div>
                  <div style="font-size:12px;font-weight:700;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${escapeHtml(c.bestFish.name.split(' ')[0])}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Правая колонка (span-4 на ПК, под сеткой на мобильном): Инспектор выбранной даты (#desktopCalendarDateInspector) -->
        <div class="klev-cal-35-inspector-col glass-panel" id="desktopCalendarDateInspector" style="padding:14px;border-radius:18px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <div style="font-size:12px;font-weight:800;color:var(--accent);text-transform:uppercase;">Инспектор даты</div>
              <div style="font-size:16px;font-weight:900;color:var(--text);margin-top:2px;">
                ${activeCell.dayNum} ${MONTHS_GEN[activeCell.monthIdx]} ${activeCell.year}
              </div>
            </div>
            <span class="pill ${activeCell.zone === 'zone-exact' ? 'pill-good' : (activeCell.zone === 'zone-bio' ? 'pill-ice' : 'pill-neutral')}" style="font-size:12px;font-weight:900;">
              ${activeCell.zoneBadge}
            </span>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="padding:8px 10px;border-radius:12px;background:rgba(15,23,42,0.34);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);font-weight:700;">Целевая рыба дня</div>
              <div style="font-size:13.5px;font-weight:900;color:var(--text);margin-top:2px;">${escapeHtml(activeCell.bestFish.name)}</div>
            </div>
            <div style="padding:8px 10px;border-radius:12px;background:rgba(15,23,42,0.34);border:1px solid var(--border);">
              <div style="font-size:12px;color:var(--muted);font-weight:700;">Индекс активности</div>
              <div style="font-size:18px;font-weight:900;color:${activeScoreCol};margin-top:1px;">${activeCell.score}%</div>
            </div>
          </div>

          ${activeCell.weatherEntry && activeCell.weatherEntry.dayObj ? (() => {
            const wd = activeCell.weatherEntry.dayObj;
            return `
              <div style="padding:9px 11px;border-radius:12px;background:rgba(15,23,42,0.28);border:1px solid var(--border);font-size:12px;line-height:1.45;">
                <div style="font-weight:800;color:var(--accent);margin-bottom:2px;">
                  ${activeCell.zone === 'zone-archive' ? 'Фактический метеоархив (шаг 4 часа)' : 'Точная метеомодель (10 суток)'}
                </div>
                <div>Воздух: <b>${wd.tDay > 0 ? '+' + wd.tDay : wd.tDay}° / ${wd.tNight > 0 ? '+' + wd.tNight : wd.tNight}°C</b> • Вода: <b>${wd.waterTemp}°C</b></div>
                <div>Давление: <b>${wd.pressAvg} мм рт. ст.</b> • Ветер: <b>${wd.windDir || 'З'} ${wd.windMax || 3} м/с</b></div>
              </div>
            `;
          })() : `
            <div style="padding:9px 11px;border-radius:12px;background:rgba(15,23,42,0.28);border:1px solid var(--border);font-size:12px;line-height:1.42;">
              <div style="font-weight:800;color:var(--accent);margin-bottom:2px;">Долгосрочный расчёт Био-Солунар</div>
              <div>Фаза Луны: <b>${activeCell.solunar.phaseName}</b> (${activeCell.solunar.moonDay} л.д., освещённость ${activeCell.solunar.illum}%)</div>
              <div>Сезонный биоритм вида + лунные кульминации (бонус +${activeCell.solunar.solunarBonus}%)</div>
            </div>
          `}

          <!-- Суточная кривая 4 пиков Солунара -->
          <div style="padding:9px 11px;border-radius:12px;background:rgba(15,23,42,0.28);border:1px solid var(--border);">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;margin-bottom:4px;">
              <span style="color:var(--text);">Суточная кривая Солунара (4 пика)</span>
              <span style="color:var(--accent);">${activeCell.solunar.moonDay} л.д.</span>
            </div>
            ${renderSolunarDayCurveSvg(activeCell.solunar, activeCell.score)}
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-top:4px;font-size:12px;color:var(--muted);font-weight:700;">
              <span>Восход: <b style="color:var(--text);">${activeCell.solunar.peaks.rise.timeStr}</b></span>
              <span>Зенит: <b style="color:var(--good);">${activeCell.solunar.peaks.zenith.timeStr}</b></span>
              <span>Заход: <b style="color:var(--text);">${activeCell.solunar.peaks.set.timeStr}</b></span>
              <span>Надир: <b style="color:var(--accent);">${activeCell.solunar.peaks.nadir.timeStr}</b></span>
            </div>
          </div>

          ${activeCell.dayCatches.length > 0 ? `
            <div style="padding:9px 11px;border-radius:12px;background:rgba(16,185,129,0.14);border:1px solid var(--good);font-size:12px;">
              <div style="font-weight:900;color:var(--good);margin-bottom:4px;">Уловы в Журнале за эту дату (${activeCell.dayCatches.length}):</div>
              ${activeCell.dayCatches.slice(0, 3).map(c => `
                <div style="font-weight:700;color:var(--text);">• ${escapeHtml(c.fishName || c.fishId || 'Рыба')} — ${c.weightKg || 0} кг (${escapeHtml(c.methodText || c.tackle || 'снасть')})</div>
              `).join('')}
            </div>
          ` : ''}

          <div style="display:grid;grid-template-columns:1fr;gap:8px;margin-top:2px;">
            ${activeCell.weatherEntry && activeCell.weatherEntry.dayIdx >= 0 ? `
              <button type="button" class="btn btn-sm btn-accent" id="calOpenDayInForecastBtn" data-cal-open-day-idx="${activeCell.weatherEntry.dayIdx}" data-cal-open-fish-id="${activeCell.bestFish.id}" style="width:100%;min-height:38px;font-weight:800;">
                Открыть этот день в Прогнозе
              </button>
            ` : ''}
            <button type="button" class="btn btn-sm" id="calOpenJournalForDateBtn" data-cal-log-date="${activeCell.iso}" style="width:100%;min-height:36px;font-weight:800;">
              Перейти в Журнал уловов (${activeCell.dayNum} ${MONTHS_GEN[activeCell.monthIdx]})
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const singleHtml = `
    <div class="bento-metrics-grid" style="margin-bottom:12px;">
      <div class="bento-metric-tile">
        <div class="bento-metric-label">Период нереста</div>
        <div class="bento-metric-val" style="color:#f43f5e;">${spawnText}</div>
      </div>
      <div class="bento-metric-tile">
        <div class="bento-metric-label">Правовой статус</div>
        <div class="bento-metric-val" style="font-size:14px;color:${fish.legal === 'redbook' ? 'var(--bad)' : 'var(--warn)'};">${fish.banMonths}</div>
      </div>
      <div class="bento-metric-tile">
        <div class="bento-metric-label">Пик годового клёва</div>
        <div class="bento-metric-val" style="color:var(--good);">${bestMonths}</div>
      </div>
      <div class="bento-metric-tile">
        <div class="bento-metric-label">Рабочий горизонт</div>
        <div class="bento-metric-val" style="color:var(--accent);">${fish.depthOpt[0]}–${fish.depthOpt[1]} м <span style="font-size:12px;color:var(--muted);">(до ${fish.depthMax} м)</span></div>
      </div>
    </div>
    <div class="month-grid">
      ${RU.monthsShort.map((mName, idx) => {
        const act = info.monthActivity[idx];
        const isSpawn = info.spawnMonths.includes(idx + 1);
        let bg = 'var(--border)';
        let label = 'Спад';
        if (isSpawn) { bg = '#e11d48'; label = 'Нерест'; }
        else if (act === 3) { bg = 'var(--good)'; label = 'Жор'; }
        else if (act === 2) { bg = 'var(--warn)'; label = 'Клёв'; }
        else if (act === 1) { bg = '#64748b'; label = 'Слабо'; }
        return `
          <div class="month-cell ${idx === curMonth ? 'current' : ''}">
            <span style="font-weight:800;font-size:var(--fs-xs);">${mName}</span>
            <div style="height:10px;border-radius:4px;background:${bg};"></div>
            <span style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">${label}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;

  const compared = compareSpecies(s.compareSpeciesIds);
  const compareHtml = `
    <div style="margin-bottom:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      <span style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">Сравнить до 3 видов рыб:</span>
      ${regionalSpeciesForCal.slice(0, 16).map(f => {
        const active = s.compareSpeciesIds.includes(f.id);
        return `<button type="button" class="pill-btn ${active ? 'active' : ''}" style="padding:5px 11px;font-size:12px;" data-cal-cmp="${f.id}">${f.name}</button>`;
      }).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:10px;">
      ${compared.map(c => `
        <div style="padding:8px 10px;background:var(--card);border-left:4px solid ${c.color};border-radius:4px;font-size:var(--fs-xs);">
          <div style="font-weight:800;font-size:var(--fs-sm);color:${c.color};">${c.fish.name}</div>
          <div style="color:var(--muted);margin-top:2px;">
            Вода: ${c.fish.tWaterOpt[0]}–${c.fish.tWaterOpt[1]}°C • Нерест: ${(c.spawnMonths || []).map(m => RU.monthsShort[m - 1]).join(', ') || 'нет'}
          </div>
        </div>
      `).join('')}
    </div>
    <div class="month-grid">
      ${RU.monthsShort.map((mName, idx) => {
        const isJointPeak = compared.length >= 2 && compared.every(c => c.monthActivity[idx] >= 2 && !c.spawnMonths.includes(idx + 1));
        return `
          <div class="month-cell ${idx === curMonth ? 'current' : ''}" style="${isJointPeak ? 'border-color:var(--good);background:rgba(16,185,129,0.08);' : ''}">
            <span style="font-weight:800;font-size:var(--fs-xs);">${mName} ${isJointPeak ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2c1.5 3.5 4.5 5.5 4.5 10a5.5 5.5 0 1 1-11 0c0-3 2-5.5 3.5-7 0 2 1.5 3 1.5 3S12 5.5 12 2z" fill="#f97316" stroke="#fbbf24" stroke-width="1.5" stroke-linejoin="round"/></svg>' : ''}</span>
            <div style="display:flex;flex-direction:column;gap:3px;margin:4px 0;">
              ${compared.map(c => {
                const act = c.monthActivity[idx];
                const isSpawn = c.spawnMonths.includes(idx + 1);
                const hPct = isSpawn ? 25 : (act === 3 ? 100 : (act === 2 ? 70 : (act === 1 ? 40 : 15)));
                const barColor = isSpawn ? '#e11d48' : c.color;
                return `<div title="${c.fish.name}: ${isSpawn ? 'Нерест' : act + '/3'}" style="height:7px;width:${hPct}%;background:${barColor};border-radius:3px;"></div>`;
              }).join('')}
            </div>
            <span style="font-size:12px;color:${isJointPeak ? 'var(--good)' : 'var(--muted)'};font-weight:${isJointPeak ? '800' : '500'};">${isJointPeak ? 'Общий жор' : ''}</span>
          </div>
        `;
      }).join('')}
    </div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:10px;font-size:var(--fs-xs);color:var(--muted);padding-top:6px;border-top:1px solid var(--border);">
      <span><b>Общий жор</b> — месяцы совпадения высокой кормовой активности всех выбранных видов</span>
    </div>
  `;

  container.innerHTML = `
    <div class="klev-mobile-subscreen-bar subscreen-nav-bar" style="margin-bottom:12px;">
      <button type="button" class="pill-btn" data-klev-smart-back="1" style="padding:6px 13px;font-size:12.5px;">
        <svg class="k-svg" style="width:16px;height:16px;"><use href="#ui-arrow-left"></use></svg>
        <span>Назад</span>
      </button>
      <span style="font-size:15px;font-weight:800;">Календарь клёва</span>
      <span style="width:36px;"></span>
    </div>
    ${planner35Html}
    <div class="card">
      <div class="section-head">
        <div>
          <span class="section-title">Годовой биологический календарь${s.calendarMode === 'compare' ? ' (Сравнение видов)' : ': ' + fish.name}</span>
          <div style="font-size:var(--fs-xs);color:var(--accent);font-weight:700;margin-top:2px;">${info.shiftNote}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="pill-btn ${s.calendarMode === 'single' ? 'active' : ''}" data-cal-mode="single">Одна рыба</button>
          <button type="button" class="pill-btn ${s.calendarMode === 'compare' ? 'active' : ''}" data-cal-mode="compare">Сравнить 2–3 вида</button>
        </div>
      </div>
      ${s.calendarMode === 'compare' ? compareHtml : singleHtml}
      ${s.calendarMode === 'single' ? `
        <div style="margin-top:12px;padding-top:8px;border-top:1px solid var(--border);font-size:var(--fs-xs);color:var(--muted);display:flex;gap:14px;flex-wrap:wrap;">
          <span><b style="color:var(--good);">■</b> Жор (пик активности)</span>
          <span><b style="color:var(--warn);">■</b> Клёв (умеренное питание)</span>
          <span><b style="color:#64748b;">■</b> Слабо (зимовка)</span>
          <span><b style="color:var(--border);">■</b> Спад (оцепенение)</span>
          <span><b style="color:#e11d48;">■</b> Нерест / Сезонный запрет</span>
        </div>
      ` : ''}
    </div>
  `;
  bindCalendarEvents(container, info);
  if (prevMonthScroll > 0) {
    const mg = container.querySelector('.month-grid');
    if (mg) mg.scrollLeft = prevMonthScroll;
  }
}

function bindCalendarEvents(container, info) {
  container.querySelector('#calMonthPrevBtn')?.addEventListener('click', () => {
    _calViewMonth -= 1;
    if (_calViewMonth < 0) {
      _calViewMonth = 11;
      _calViewYear -= 1;
    }
    renderCalendar(container, info.fish.id);
  });
  container.querySelector('#calMonthNextBtn')?.addEventListener('click', () => {
    _calViewMonth += 1;
    if (_calViewMonth > 11) {
      _calViewMonth = 0;
      _calViewYear += 1;
    }
    renderCalendar(container, info.fish.id);
  });
  container.querySelector('#calMonthTodayBtn')?.addEventListener('click', () => {
    const now = new Date();
    _calViewYear = now.getFullYear();
    _calViewMonth = now.getMonth();
    _selectedCalDateStr = fmtDateISO(now);
    renderCalendar(container, info.fish.id);
  });
  container.querySelector('#calPickTopWaterModeBtn')?.addEventListener('click', () => {
    _calTopWaterMode = true;
    renderCalendar(container, info.fish.id);
  });
  container.querySelectorAll('[data-cal-35-date]').forEach(cell => {
    cell.addEventListener('click', () => {
      const iso = cell.getAttribute('data-cal-35-date');
      if (iso) {
        _selectedCalDateStr = iso;
        renderCalendar(container, info.fish.id);
      }
    });
  });
  container.querySelector('#calOpenDayInForecastBtn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const dIdx = Number(btn.getAttribute('data-cal-open-day-idx'));
    const fId = btn.getAttribute('data-cal-open-fish-id');
    if (fId) store.dispatch({ type: 'SET_FISH', payload: fId });
    if (Number.isFinite(dIdx) && dIdx >= 0) store.dispatch({ type: 'SET_DAY', payload: dIdx });
    router.navigate('forecast');
  });
  container.querySelector('#calOpenJournalForDateBtn')?.addEventListener('click', () => {
    router.navigate('log');
  });
  container.querySelectorAll('[data-cal-pick-single]').forEach(btn => {
    btn.addEventListener('click', () => {
      _calTopWaterMode = false;
      const fid = btn.getAttribute('data-cal-pick-single');
      if (fid) store.dispatch({ type: 'SET_FISH', payload: fid });
    });
  });
  container.querySelectorAll('[data-cal-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.dispatch({ type: 'SET_CALENDAR_MODE', payload: btn.getAttribute('data-cal-mode') });
      flashHighlightElement('#secCalendar .month-grid', { scroll: false, delayMs: 50 });
    });
  });
  container.querySelectorAll('[data-cal-cmp]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.dispatch({ type: 'TOGGLE_COMPARE_SPECIES', payload: btn.getAttribute('data-cal-cmp') });
      flashHighlightElement('#secCalendar .month-grid', { scroll: false, delayMs: 50 });
    });
  });
  const icsBtn = container.querySelector('#calExportIcsBtn');
  if (icsBtn) {
    icsBtn.addEventListener('click', () => {
      const s = store.getState();
      const icsText = generateSpawnICS(info.fish, s.basinName, info.shiftWeeks);
      downloadFileCrossPlatform(`spawn-${info.fish.id}-${s.basinCode}.ics`, icsText, 'text/calendar;charset=utf-8');
      showToast(`Календарь нереста (${info.fish.name}) выгружен в .ics`, 'good');
    });
  }
}

export function render(container) {
  renderCalendar(container, store.getState().fishId);
}

let unsub = null;
export function init(container) {
  render(container);
  unsub = store.subscribe(
    s => ({
      route: s.route,
      fishId: s.fishId,
      basinCode: s.basinCode,
      calendarMode: s.calendarMode,
      compareSpeciesIds: s.compareSpeciesIds,
      catchesCount: (s.catches || []).length
    }),
    (next) => {
      if (next.route && next.route !== 'calendar') {
        if (container) container._calNeedsRender = true;
        return;
      }
      if (container) container._calNeedsRender = false;
      render(container);
    }
  );
}

export function destroy() {
  if (unsub) unsub();
}

export const calendarModule = {
  getSpawnWindows,
  compareSpecies,
  renderCalendar,
  init,
  render,
  destroy
};
