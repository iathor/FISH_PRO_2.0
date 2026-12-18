/**
 * @file forecast.sonar.js
 * @description Интерактивный 3D-сонарный стол клёва (Pure 2D Canvas, перспективная проекция, скульптурный корпус с угловыми накладками, scrub по графику и Pin-Hour).
 */
import { store } from '../../core/store.js?v=2.9.2-r286';
import { flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { clampHour } from './forecast.math.js?v=2.9.2-r286';

let _host = {
  updateMobileSelectedHourInPlace: () => false,
};
export function bindSonarHost(hostObj = {}) {
  _host = { ..._host, ...hostObj };
}

export function getLastSonarContextKey() { return _lastSonarContextKey; }
export function setLastSonarContextKey(v) { _lastSonarContextKey = String(v || ''); }
export function getHeroSonarScrubOverrideScore() { return _heroSonarScrubOverrideScore; }
export function getPinnedHourScoreValue() { return _pinnedHourScore; }

export function _scrollForecastToTopAndHighlight() {
  if (typeof window !== 'undefined') {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_e) {
      window.scrollTo(0, 0);
    }
  }
  if (typeof document !== 'undefined') {
    if (document.scrollingElement) {
      try {
        document.scrollingElement.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (_e) {
        document.scrollingElement.scrollTop = 0;
      }
    }
    const appContent = document.querySelector('.app-content');
    if (appContent) {
      try {
        appContent.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (_e) {
        appContent.scrollTop = 0;
      }
    }
  }
  flashHighlightElement(['#bentoSwipeHeroCard', '.bento-top-species-strip'], { scroll: false, delayMs: 80 });
}

let _heroSonarAnimId = null;
let _heroSonarBoundCanvas = null;
let _heroSonarClearTimerId = null;
let _heroSonarSweepAngle = 0.55;
let _heroSonarPulsePhase = 0.25;
let _heroSonarTargetScore = 75;
let _heroSonarBlips = [];
let _heroSonarStaticCanvas = null;
let _heroSonarStaticKey = '';
let _heroSonarLastFrameMs = 0;

let _heroSonarDisplayScore = 0;
let _heroSonarReloadStartMs = 0;
let _heroSonarReloadFromScore = 0;
let _heroSonarScrubOverrideScore = null;
let _heroSonarPrevTickMs = 0;
let _lastSonarContextKey = '';
let _pinnedHourIdx = null;
let _pinnedHourScore = null;
let _heroSonarModeText = 'Средний пик';
let _heroSonarModeTone = 'default';

function _sampleRandomSonarFishPos(existingList = []) {
  for (let tries = 0; tries < 28; tries++) {
    const r = Math.sqrt(Math.random()) * 0.78 + 0.10;
    const theta = Math.random() * Math.PI * 2;
    const ux = Math.cos(theta) * r;
    const uy = Math.sin(theta) * r * 0.94;
    // Не ставим рыбу прямо за парящими цифрами % в верхней центральной зоне
    if (uy < -0.10 && uy > -0.62 && Math.abs(ux) < 0.36) continue;
    let tooClose = false;
    for (let j = 0; j < existingList.length; j++) {
      const o = existingList[j];
      if (!o) continue;
      if (Math.hypot(o.ux - ux, o.uy - uy) < 0.19) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      return { ux, uy, ang: Math.atan2(uy, ux), dist: Math.hypot(ux, uy) };
    }
  }
  const ang = Math.random() * Math.PI * 2;
  const dist = 0.28 + Math.random() * 0.48;
  return { ux: Math.cos(ang) * dist, uy: Math.sin(ang) * dist * 0.92, ang, dist };
}

function _rebuildHeroSonarBlips(scorePct) {
  const sc = Math.max(0, Math.min(100, Number(scorePct) || 0));
  // Динамическое количество: 0-5% -> 1, 35% -> 7, 60% -> 12, 90% -> 18, 100% -> 20
  const count = Math.max(1, Math.min(20, Math.ceil(sc / 5)));
  const arr = [];
  for (let i = 0; i < count; i++) {
    const pos = _sampleRandomSonarFishPos(arr);
    const depthM = (1.8 + Math.random() * 8.2).toFixed(1);
    const dir = Math.random() >= 0.5 ? 1 : -1;
    const size = 0.88 + Math.random() * 0.34;
    arr.push({
      ux: pos.ux,
      uy: pos.uy,
      ang: pos.ang,
      dist: pos.dist,
      depthM,
      dir,
      size,
      wasLit: false,
      visible: false
    });
  }
  _heroSonarBlips = arr;
}

function _setHeroSonarPctNodesText(text, color = null) {
  if (typeof document === 'undefined') return;
  const pctTextEl = document.getElementById('bentoHeroSonarPctText');
  const pctValEl = document.getElementById('bentoHeroSonarPctVal');
  if (pctTextEl) {
    pctTextEl.textContent = text;
    if (color) pctTextEl.style.color = color;
  }
  if (pctValEl) {
    if (!pctTextEl) pctValEl.textContent = text;
    if (color) pctValEl.style.color = color;
    // Скрываем DOM-цифры визуально, чтобы избежать дублирования с 3D-цифрами на Canvas
    pctValEl.style.opacity = '0';
  }
}

function _setHeroSonarModeSubNode(text, tone = 'default') {
  _heroSonarModeText = String(text || 'Средний пик');
  _heroSonarModeTone = tone;
  if (typeof document === 'undefined') return;
  const subEl = document.getElementById('bentoHeroSonarModeSub');
  if (subEl) {
    subEl.textContent = _heroSonarModeText;
    subEl.style.color = tone === 'pinned' ? '#fbbf24' : (tone === 'scrub' ? 'var(--accent)' : 'var(--muted)');
    subEl.style.opacity = '0';
  }
}

export function getPinnedHourIdx() {
  return _pinnedHourIdx;
}

export function setPinnedHourIdx(idx, hourScore = null) {
  if (idx === null || idx === undefined || !Number.isFinite(Number(idx))) {
    _pinnedHourIdx = null;
    _pinnedHourScore = null;
    if (typeof window !== 'undefined') {
      window.__KLEV_PINNED_HOUR_IDX__ = null;
      if (typeof window.__KLEV_UPDATE_REGIONAL_BACKDROP__ === 'function') window.__KLEV_UPDATE_REGIONAL_BACKDROP__();
    }
    clearHeroSonarScrubScore(true);
    return null;
  }
  const hIdx = Math.max(0, Math.min(23, Math.round(Number(idx))));
  _pinnedHourIdx = hIdx;
  if (hourScore !== null && Number.isFinite(Number(hourScore))) {
    _pinnedHourScore = Math.max(0, Math.min(100, Math.round(Number(hourScore))));
  }
  if (typeof window !== 'undefined') {
    window.__KLEV_PINNED_HOUR_IDX__ = hIdx;
    if (typeof window.__KLEV_UPDATE_REGIONAL_BACKDROP__ === 'function') window.__KLEV_UPDATE_REGIONAL_BACKDROP__();
  }
  setHeroSonarScrubScore(_pinnedHourScore ?? _heroSonarTargetScore, hIdx, true);
  return _pinnedHourIdx;
}

export function easeOutQuint(t) {
  const x = Math.max(0, Math.min(1, Number(t) || 0));
  return 1 - Math.pow(1 - x, 5);
}

export function triggerHeroSonarReloadAnimation(targetScore) {
  const sc = Math.max(0, Math.min(100, Math.round(Number(targetScore) || 50)));
  _heroSonarTargetScore = sc;
  _heroSonarReloadFromScore = 0;
  _heroSonarDisplayScore = 0;
  _heroSonarReloadStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  _rebuildHeroSonarBlips(sc);
}

export function setHeroSonarScrubScore(hourScore, hourNum = null, isPinned = false) {
  const sc = Math.max(0, Math.min(100, Math.round(Number(hourScore) || 0)));
  if (_heroSonarClearTimerId) {
    clearTimeout(_heroSonarClearTimerId);
    _heroSonarClearTimerId = null;
  }
  _heroSonarScrubOverrideScore = sc;
  _rebuildHeroSonarBlips(sc);
  _setHeroSonarPctNodesText(`${sc}%`);
  const baseHourLabel = hourNum !== null && Number.isFinite(Number(hourNum)) ? 'Час ' + String(hourNum).padStart(2, '0') + ':00' : 'По часам';
  const pinnedActive = isPinned || (_pinnedHourIdx !== null && Number(hourNum) === _pinnedHourIdx);
  const nextLabel = pinnedActive ? `${baseHourLabel} • Зафиксирован` : baseHourLabel;
  _setHeroSonarModeSubNode(nextLabel, pinnedActive ? 'pinned' : 'scrub');
  if (!_heroSonarAnimId && typeof document !== 'undefined' && document.getElementById('bentoHeroSonarCanvas')) {
    initOrUpdateHeroSonarCanvas(_heroSonarTargetScore, false);
  }
}

export function clearHeroSonarScrubScore(forceUnpin = false) {
  if (forceUnpin) {
    _pinnedHourIdx = null;
    _pinnedHourScore = null;
  }
  if (_pinnedHourIdx !== null && !forceUnpin) {
    const pSc = _pinnedHourScore !== null ? _pinnedHourScore : _heroSonarTargetScore;
    setHeroSonarScrubScore(pSc, _pinnedHourIdx, true);
    return;
  }
  _setHeroSonarModeSubNode('Средний пик', 'default');
  const wasScrubbing = _heroSonarScrubOverrideScore !== null;
  const fromSc = wasScrubbing ? _heroSonarScrubOverrideScore : _heroSonarDisplayScore;
  _heroSonarScrubOverrideScore = null;
  if (wasScrubbing || Math.round(_heroSonarDisplayScore) !== Math.round(_heroSonarTargetScore)) {
    _heroSonarReloadFromScore = fromSc;
    _heroSonarReloadStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    _rebuildHeroSonarBlips(_heroSonarTargetScore);
  }
  if (!_heroSonarAnimId) {
    initOrUpdateHeroSonarCanvas(_heroSonarTargetScore, false);
  }
  if (_heroSonarClearTimerId) clearTimeout(_heroSonarClearTimerId);
  _heroSonarClearTimerId = setTimeout(() => {
    _heroSonarClearTimerId = null;
    if (_heroSonarScrubOverrideScore === null && _pinnedHourIdx === null) {
      _heroSonarDisplayScore = _heroSonarTargetScore;
      _heroSonarReloadStartMs = 0;
      _setHeroSonarPctNodesText(`${Math.round(_heroSonarTargetScore)}%`);
      _setHeroSonarModeSubNode('Средний пик', 'default');
    }
  }, 620);
}

/**
 * Создаёт перспективный проектор для наклонного скульптурного 3D-стола (~55 градусов)
 * с горизонтальными отступами (breathing room) и утопленным стеклянным колодцем экрана.
 */
function _createTableProjector(w, h) {
  const aspect = w / Math.max(1, h);
  const isWide = aspect > 1.35;
  const cx = w * 0.5;
  // Масштаб стола как на референсе: выходит краями за границы карточки и аккуратно обрезается по ним
  const padX = 0;
  const botHalfW = isWide ? w * 0.565 : w * 0.54;
  const topHalfW = isWide ? Math.round(w * 0.435) : Math.round(w * 0.38);
  const topY = isWide ? h * 0.20 : h * 0.34;
  const botY = isWide ? h * 0.94 : h * 0.88;
  const bevelDepth = Math.max(12, Math.round(isWide ? h * 0.058 : h * 0.034));
  const cornerR = isWide ? Math.round(h * 0.046) : Math.round(h * 0.032);
  const wellScale = 0.90;

  // Перспективное сокращение глубины (наклон ~55 deg)
  const zFar = 1.66;
  const zNear = 1.0;
  const invFar = 1 / zFar;
  const invSpan = (1 / zNear) - invFar;

  function projectTablePoint(nx, ny) {
    const u = (ny + 1) * 0.5;
    const z = zFar + (zNear - zFar) * u;
    const t = ((1 / z) - invFar) / invSpan;
    const halfW = topHalfW + (botHalfW - topHalfW) * t;
    const x = cx + nx * halfW;
    const y = topY + (botY - topY) * t;
    const scale = halfW / ((topHalfW + botHalfW) * 0.5);
    return { x, y, scale, t };
  }

  function projectWellPoint(nx, ny) {
    return projectTablePoint(nx * wellScale, ny * wellScale);
  }

  const fl = projectTablePoint(-1, -1);
  const fr = projectTablePoint(1, -1);
  const nr = projectTablePoint(1, 1);
  const nl = projectTablePoint(-1, 1);

  const wfl = projectWellPoint(-1, -1);
  const wfr = projectWellPoint(1, -1);
  const wnr = projectWellPoint(1, 1);
  const wnl = projectWellPoint(-1, 1);
  const center = projectTablePoint(0, 0);

  function _defineQuadPath(ctx, pFL, pFR, pNR, pNL, r, offsetY = 0) {
    const dxLeft = pNL.x - pFL.x;
    const dyLeft = pNL.y - pFL.y;
    const lenLeft = Math.hypot(dxLeft, dyLeft) || 1;
    const uxL = (dxLeft / lenLeft) * r;
    const uyL = (dyLeft / lenLeft) * r;

    const dxRight = pNR.x - pFR.x;
    const dyRight = pNR.y - pFR.y;
    const lenRight = Math.hypot(dxRight, dyRight) || 1;
    const uxR = (dxRight / lenRight) * r;
    const uyR = (dyRight / lenRight) * r;

    ctx.beginPath();
    ctx.moveTo(pFL.x + r, pFL.y + offsetY);
    ctx.lineTo(pFR.x - r, pFR.y + offsetY);
    ctx.quadraticCurveTo(pFR.x, pFR.y + offsetY, pFR.x + uxR, pFR.y + uyR + offsetY);
    ctx.lineTo(pNR.x - uxR, pNR.y - uyR + offsetY);
    ctx.quadraticCurveTo(pNR.x, pNR.y + offsetY, pNR.x - r, pNR.y + offsetY);
    ctx.lineTo(pNL.x + r, pNL.y + offsetY);
    ctx.quadraticCurveTo(pNL.x, pNL.y + offsetY, pNL.x - uxL, pNL.y - uyL + offsetY);
    ctx.lineTo(pFL.x + uxL, pFL.y + uyL + offsetY);
    ctx.quadraticCurveTo(pFL.x, pFL.y + offsetY, pFL.x + r, pFL.y + offsetY);
    ctx.closePath();
  }

  function defineTablePath(ctx, offsetY = 0) {
    _defineQuadPath(ctx, fl, fr, nr, nl, cornerR, offsetY);
  }

  function defineWellPath(ctx, offsetY = 0) {
    _defineQuadPath(ctx, wfl, wfr, wnr, wnl, Math.max(6, Math.round(cornerR * 0.72)), offsetY);
  }

  return {
    w,
    h,
    cx,
    padX,
    isWide,
    topY,
    botY,
    topHalfW,
    botHalfW,
    bevelDepth,
    cornerR,
    wellScale,
    fl,
    fr,
    nr,
    nl,
    wfl,
    wfr,
    wnr,
    wnl,
    center,
    projectTablePoint,
    projectWellPoint,
    defineTablePath,
    defineWellPath,
  };
}

function _getThemePalette(theme) {
  if (theme === 'light') {
    return {
      isLight: true,
      isContrast: false,
      underGlow: 'rgba(37, 99, 235, 0.20)',
      contactShadow: 'rgba(15, 23, 42, 0.14)',
      frameTopStops: ['rgba(235, 246, 255, 0.64)', 'rgba(202, 228, 252, 0.54)', 'rgba(170, 208, 245, 0.62)'],
      frameOuterRim: 'rgba(255, 255, 255, 0.96)',
      bevelStops: ['rgba(147, 197, 253, 0.60)', 'rgba(96, 165, 250, 0.56)', 'rgba(59, 130, 246, 0.66)'],
      bevelMidHighlight: 'rgba(255, 255, 255, 0.68)',
      bevelBottomLine: 'rgba(30, 64, 175, 0.42)',
      bracketTopStops: ['rgba(248, 252, 255, 0.68)', 'rgba(219, 234, 254, 0.58)', 'rgba(147, 197, 253, 0.66)'],
      bracketSideFill: 'rgba(96, 165, 250, 0.60)',
      bracketHighlight: 'rgba(255, 255, 255, 0.98)',
      bracketSeam: 'rgba(30, 58, 138, 0.28)',
      wellLipDark: 'rgba(30, 58, 138, 0.26)',
      wellLipBright: 'rgba(255, 255, 255, 0.92)',
      surfaceStops: ['rgba(232, 246, 255, 0.24)', 'rgba(210, 236, 255, 0.34)', 'rgba(186, 224, 252, 0.42)'],
      sheenTop: 'rgba(255, 255, 255, 0.46)',
      sheenMid: 'rgba(255, 255, 255, 0.12)',
      glassBand: 'rgba(255, 255, 255, 0.28)',
      wellInnerShadow: 'rgba(15, 23, 42, 0.12)',
      gridLine: 'rgba(2, 132, 199, 0.24)',
      gridAxis: 'rgba(37, 99, 235, 0.36)',
      ringLine: 'rgba(2, 132, 199, 0.34)',
      tickStroke: 'rgba(2, 132, 199, 0.44)',
      frontLipHighlight: 'rgba(255, 255, 255, 0.96)',
      trackInactive: 'rgba(15, 23, 42, 0.14)',
      sweepRgb: '2, 132, 199',
      sweepLead: 'rgba(37, 99, 235, 0.94)',
      hubGlow: 'rgba(2, 132, 199, 0.62)',
      pulseRgb: '37, 99, 235',
      fishRgb: '2, 132, 199',
      beaconCore: '#ffffff',
      beaconHalo: 'rgba(37, 99, 235, 0.88)',
      holoConeStops: ['rgba(56, 189, 248, 0.24)', 'rgba(37, 99, 235, 0.02)'],
      holoRayColor: 'rgba(2, 132, 199, 0.16)',
      digitDepthColors: ['#bfdbfe', '#93c5fd', '#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7', '#1d4ed8', '#1e3a8a'],
      digitFaceStops: ['#0f172a', '#1e3a8a', '#1d4ed8'],
      digitStroke: 'rgba(15, 23, 42, 0.45)',
      digitSpecular: 'rgba(255, 255, 255, 0.72)',
      digitReflection: 'rgba(30, 58, 138, 0.16)',
      digitShadow: 'rgba(15, 23, 42, 0.24)',
      domPctColor: '#0F172A',
    };
  }
  if (theme === 'contrast') {
    return {
      isLight: false,
      isContrast: true,
      underGlow: 'rgba(245, 158, 11, 0.34)',
      contactShadow: 'rgba(0, 0, 0, 0.42)',
      frameTopStops: ['rgba(94, 66, 22, 0.62)', 'rgba(52, 36, 14, 0.52)', 'rgba(30, 21, 9, 0.64)'],
      frameOuterRim: 'rgba(253, 224, 71, 0.78)',
      bevelStops: ['rgba(74, 50, 14, 0.58)', 'rgba(152, 102, 22, 0.64)', 'rgba(40, 26, 8, 0.66)'],
      bevelMidHighlight: 'rgba(254, 243, 199, 0.56)',
      bevelBottomLine: 'rgba(251, 191, 36, 0.46)',
      bracketTopStops: ['rgba(148, 98, 24, 0.66)', 'rgba(88, 58, 16, 0.56)', 'rgba(48, 32, 10, 0.66)'],
      bracketSideFill: 'rgba(42, 26, 8, 0.62)',
      bracketHighlight: 'rgba(254, 243, 199, 0.95)',
      bracketSeam: 'rgba(0, 0, 0, 0.54)',
      wellLipDark: 'rgba(0, 0, 0, 0.58)',
      wellLipBright: 'rgba(251, 191, 36, 0.62)',
      surfaceStops: ['rgba(28, 24, 18, 0.26)', 'rgba(16, 15, 14, 0.35)', 'rgba(10, 10, 12, 0.44)'],
      sheenTop: 'rgba(254, 243, 199, 0.18)',
      sheenMid: 'rgba(251, 191, 36, 0.05)',
      glassBand: 'rgba(254, 243, 199, 0.11)',
      wellInnerShadow: 'rgba(0, 0, 0, 0.36)',
      gridLine: 'rgba(251, 191, 36, 0.22)',
      gridAxis: 'rgba(253, 224, 71, 0.38)',
      ringLine: 'rgba(251, 191, 36, 0.32)',
      tickStroke: 'rgba(253, 224, 71, 0.48)',
      frontLipHighlight: 'rgba(254, 243, 199, 0.94)',
      trackInactive: 'rgba(251, 191, 36, 0.16)',
      sweepRgb: '245, 158, 11',
      sweepLead: 'rgba(254, 240, 138, 0.98)',
      hubGlow: 'rgba(251, 191, 36, 0.78)',
      pulseRgb: '251, 191, 36',
      fishRgb: '253, 224, 71',
      beaconCore: '#fffbeb',
      beaconHalo: 'rgba(251, 191, 36, 0.96)',
      holoConeStops: ['rgba(245, 158, 11, 0.26)', 'rgba(245, 158, 11, 0.01)'],
      holoRayColor: 'rgba(253, 224, 71, 0.18)',
      digitDepthColors: ['#1f0d02', '#331504', '#4a1e05', '#632908', '#7c360c', '#9a440e', '#b85710', '#d97706'],
      digitFaceStops: ['#fffbeb', '#fde68a', '#fbbf24'],
      digitStroke: 'rgba(120, 53, 15, 0.58)',
      digitSpecular: 'rgba(255, 251, 235, 0.96)',
      digitReflection: 'rgba(251, 191, 36, 0.24)',
      digitShadow: 'rgba(0, 0, 0, 0.54)',
      domPctColor: '#FBBF24',
    };
  }
  return {
    isLight: false,
    isContrast: false,
    underGlow: 'rgba(0, 229, 255, 0.28)',
    contactShadow: 'rgba(2, 8, 20, 0.42)',
    frameTopStops: ['rgba(36, 82, 124, 0.60)', 'rgba(20, 50, 82, 0.50)', 'rgba(10, 28, 52, 0.62)'],
    frameOuterRim: 'rgba(165, 243, 252, 0.78)',
    bevelStops: ['rgba(16, 56, 92, 0.58)', 'rgba(38, 112, 162, 0.62)', 'rgba(10, 30, 52, 0.66)'],
    bevelMidHighlight: 'rgba(224, 247, 255, 0.52)',
    bevelBottomLine: 'rgba(0, 229, 255, 0.44)',
    bracketTopStops: ['rgba(52, 112, 158, 0.66)', 'rgba(28, 68, 106, 0.56)', 'rgba(14, 38, 66, 0.66)'],
    bracketSideFill: 'rgba(10, 30, 54, 0.62)',
    bracketHighlight: 'rgba(224, 247, 255, 0.96)',
    bracketSeam: 'rgba(2, 10, 22, 0.56)',
    wellLipDark: 'rgba(2, 10, 22, 0.58)',
    wellLipBright: 'rgba(125, 211, 252, 0.60)',
    surfaceStops: ['rgba(12, 36, 64, 0.26)', 'rgba(8, 24, 46, 0.34)', 'rgba(4, 15, 32, 0.43)'],
    sheenTop: 'rgba(186, 230, 253, 0.22)',
    sheenMid: 'rgba(56, 189, 248, 0.05)',
    glassBand: 'rgba(224, 247, 255, 0.12)',
    wellInnerShadow: 'rgba(1, 8, 18, 0.36)',
    gridLine: 'rgba(56, 189, 248, 0.22)',
    gridAxis: 'rgba(0, 229, 255, 0.36)',
    ringLine: 'rgba(56, 189, 248, 0.30)',
    tickStroke: 'rgba(125, 211, 252, 0.46)',
    frontLipHighlight: 'rgba(224, 247, 255, 0.95)',
    trackInactive: 'rgba(148, 163, 184, 0.16)',
    sweepRgb: '0, 229, 255',
    sweepLead: 'rgba(207, 250, 254, 0.98)',
    hubGlow: 'rgba(0, 229, 255, 0.78)',
    pulseRgb: '56, 189, 248',
    fishRgb: '125, 211, 252',
    beaconCore: '#ffffff',
    beaconHalo: 'rgba(0, 229, 255, 0.96)',
    holoConeStops: ['rgba(0, 229, 255, 0.24)', 'rgba(14, 165, 233, 0.01)'],
    holoRayColor: 'rgba(165, 243, 252, 0.17)',
    digitDepthColors: ['#041526', '#062038', '#082c4d', '#0a3a63', '#0b4a7a', '#035c91', '#0273ab', '#0ea5e9'],
    digitFaceStops: ['#ffffff', '#e0f2fe', '#7dd3fc'],
    digitStroke: 'rgba(7, 41, 71, 0.56)',
    digitSpecular: 'rgba(255, 255, 255, 0.96)',
    digitReflection: 'rgba(125, 211, 252, 0.22)',
    digitShadow: 'rgba(2, 12, 27, 0.54)',
    domPctColor: '#F8FAFC',
  };
}

function _getScoreThresholdColors(scorePct, theme) {
  const sc = Math.max(0, Math.min(100, Number(scorePct) || 0));
  if (sc < 25) {
    return {
      primary: '#ef4444',
      bright: '#fb7185',
      glow: 'rgba(239, 68, 68, 0.58)',
      gradStart: '#dc2626',
      gradEnd: '#fb7185',
    };
  }
  if (sc < 50) {
    return {
      primary: '#f59e0b',
      bright: '#fbbf24',
      glow: 'rgba(245, 158, 11, 0.58)',
      gradStart: '#d97706',
      gradEnd: '#fde047',
    };
  }
  if (sc < 70) {
    return {
      primary: theme === 'light' ? '#65a30d' : '#84cc16',
      bright: theme === 'light' ? '#84cc16' : '#bef264',
      glow: theme === 'light' ? 'rgba(101, 163, 13, 0.52)' : 'rgba(163, 230, 53, 0.58)',
      gradStart: theme === 'light' ? '#d97706' : '#eab308',
      gradEnd: theme === 'light' ? '#16a34a' : '#34d399',
    };
  }
  return {
    primary: '#10b981',
    bright: '#2dd4bf',
    glow: 'rgba(16, 185, 129, 0.62)',
    gradStart: '#10b981',
    gradEnd: '#22d3ee',
  };
}

function _traceProjectedRing(ctx, proj, radiusNorm, segments = 64) {
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const pt = proj.projectWellPoint(Math.cos(a) * radiusNorm, Math.sin(a) * radiusNorm);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath();
}

/**
 * Рисует ступенчатую угловую L-образную накладку корпуса (armor bracket) в перспективе стола.
 */
function _drawCornerArmorBracket(ctx, proj, cornerId, pal) {
  const sx = cornerId === 'fl' || cornerId === 'nl' ? -1 : 1;
  const sy = cornerId === 'fl' || cornerId === 'fr' ? -1 : 1;
  const isNear = sy > 0;
  const armX = isNear ? 0.34 : 0.38;
  const armY = isNear ? 0.38 : 0.34;
  const thickX = 0.115;
  const thickY = 0.135;
  const outX = 1.015;
  const outY = 1.015;
  const cham = 0.05;

  // Полигон L-образной угловой пластины со скошенным внешним углом
  const normPts = [
    [sx * (outX - armX), sy * outY],
    [sx * (outX - cham), sy * outY],
    [sx * outX, sy * (outY - cham)],
    [sx * outX, sy * (outY - armY)],
    [sx * (outX - thickX), sy * (outY - armY)],
    [sx * (outX - thickX), sy * (outY - thickY)],
    [sx * (outX - armX), sy * (outY - thickY)],
  ];

  const liftY = isNear ? -3.0 : -2.0;
  const stepH = isNear ? Math.max(4.5, proj.bevelDepth * 0.34) : Math.max(3.0, proj.bevelDepth * 0.22);

  const topPts = normPts.map(([nx, ny]) => {
    const p = proj.projectTablePoint(nx, ny);
    return { x: p.x, y: p.y + liftY };
  });

  // 1. Тень-шов под угловой накладкой на основном корпусе
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < topPts.length; i++) {
    const p = topPts[i];
    if (i === 0) ctx.moveTo(p.x, p.y + stepH + 1.5);
    else ctx.lineTo(p.x, p.y + stepH + 1.5);
  }
  ctx.closePath();
  ctx.fillStyle = pal.bracketSeam;
  ctx.fill();

  // 2. Боковая толщина приподнятой пластины (экструзия вниз)
  ctx.beginPath();
  for (let i = 0; i < topPts.length; i++) {
    const p = topPts[i];
    if (i === 0) ctx.moveTo(p.x, p.y + stepH);
    else ctx.lineTo(p.x, p.y + stepH);
  }
  ctx.closePath();
  ctx.fillStyle = pal.bracketSideFill;
  ctx.fill();

  // Соединяем видимые внешние грани с нижней кромкой накладки
  for (let i = 0; i < 3; i++) {
    const a = topPts[i];
    const b = topPts[i + 1];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(b.x, b.y + stepH);
    ctx.lineTo(a.x, a.y + stepH);
    ctx.closePath();
    ctx.fillStyle = pal.bracketSideFill;
    ctx.fill();
  }

  // 3. Верхняя грань угловой металлической накладки
  const minY = Math.min(...topPts.map((p) => p.y));
  const maxY = Math.max(...topPts.map((p) => p.y));
  const grad = ctx.createLinearGradient(topPts[0].x, minY, topPts[3].x, maxY);
  grad.addColorStop(0, pal.bracketTopStops[0]);
  grad.addColorStop(0.55, pal.bracketTopStops[1]);
  grad.addColorStop(1, pal.bracketTopStops[2]);

  ctx.beginPath();
  for (let i = 0; i < topPts.length; i++) {
    const p = topPts[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = pal.bracketSeam;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // 4. Чёткий металлический блик по верхнему гребню угловой скобы
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y + 0.6);
  ctx.lineTo(topPts[1].x, topPts[1].y + 0.6);
  ctx.lineTo(topPts[2].x, topPts[2].y + 0.6);
  ctx.lineTo(topPts[3].x, topPts[3].y + 0.6);
  ctx.strokeStyle = pal.bracketHighlight;
  ctx.lineWidth = isNear ? 1.8 : 1.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function _ensureHeroSonarStaticDial(w, h, theme) {
  const key = `${w}x${h}_table3d_r358_${theme}`;
  if (_heroSonarStaticCanvas && _heroSonarStaticKey === key) {
    return _heroSonarStaticCanvas;
  }
  const off = _heroSonarStaticCanvas || document.createElement('canvas');
  off.width = w;
  off.height = h;
  _heroSonarStaticCanvas = off;
  _heroSonarStaticKey = key;

  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const proj = _createTableProjector(w, h);
  const pal = _getThemePalette(theme);

  ctx.clearRect(0, 0, w, h);

  // 1. Мягкое тематическое подсвечивание и контактная тень под передним бортом 3D-стола
  const glowY = proj.botY + proj.bevelDepth * 0.85;
  const underGrad = ctx.createRadialGradient(
    proj.cx, glowY, proj.botHalfW * 0.08,
    proj.cx, glowY, proj.botHalfW * 1.04
  );
  underGrad.addColorStop(0, pal.underGlow);
  underGrad.addColorStop(0.65, pal.underGlow);
  underGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.scale(1, 0.22);
  ctx.beginPath();
  ctx.arc(proj.cx, glowY / 0.22, proj.botHalfW * 1.02, 0, Math.PI * 2);
  ctx.fillStyle = underGrad;
  ctx.fill();
  ctx.restore();

  // Контактная тень корпуса для эффекта парения
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(proj.cx, proj.botY + proj.bevelDepth + 3, proj.botHalfW * 0.94, Math.max(5, proj.bevelDepth * 0.45), 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.contactShadow;
  ctx.fill();
  ctx.restore();

  // 2. Объёмная 3D-толщина передней и боковых граней корпуса (скульптурная фаска)
  const bevelGrad = ctx.createLinearGradient(proj.nl.x, proj.botY, proj.nr.x, proj.botY + proj.bevelDepth);
  bevelGrad.addColorStop(0, pal.bevelStops[0]);
  bevelGrad.addColorStop(0.32, pal.bevelStops[1]);
  bevelGrad.addColorStop(0.68, pal.bevelStops[1]);
  bevelGrad.addColorStop(1, pal.bevelStops[2]);

  ctx.save();
  proj.defineTablePath(ctx, proj.bevelDepth);
  ctx.fillStyle = bevelGrad;
  ctx.fill();
  ctx.strokeStyle = pal.bevelBottomLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Левая и правая наклонные торцевые стенки корпуса
  ctx.beginPath();
  ctx.moveTo(proj.fl.x, proj.fl.y);
  ctx.lineTo(proj.nl.x, proj.nl.y);
  ctx.lineTo(proj.nl.x, proj.nl.y + proj.bevelDepth);
  ctx.lineTo(proj.fl.x, proj.fl.y + proj.bevelDepth);
  ctx.closePath();
  ctx.fillStyle = pal.bevelStops[0];
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(proj.fr.x, proj.fr.y);
  ctx.lineTo(proj.nr.x, proj.nr.y);
  ctx.lineTo(proj.nr.x, proj.nr.y + proj.bevelDepth);
  ctx.lineTo(proj.fr.x, proj.fr.y + proj.bevelDepth);
  ctx.closePath();
  ctx.fillStyle = pal.bevelStops[2];
  ctx.fill();

  // Горизонтальная шлифованная световая полоса вдоль передней юбки корпуса
  const midLipY = proj.botY + proj.bevelDepth * 0.52;
  const midLipGrad = ctx.createLinearGradient(proj.nl.x, midLipY, proj.nr.x, midLipY);
  midLipGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  midLipGrad.addColorStop(0.20, pal.bevelMidHighlight);
  midLipGrad.addColorStop(0.50, pal.bevelMidHighlight);
  midLipGrad.addColorStop(0.80, pal.bevelMidHighlight);
  midLipGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath();
  ctx.moveTo(proj.nl.x + proj.cornerR * 0.8, midLipY);
  ctx.lineTo(proj.nr.x - proj.cornerR * 0.8, midLipY);
  ctx.strokeStyle = midLipGrad;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // 3. Верхняя скошенная металлическая рама корпуса (outer chamfer frame)
  ctx.save();
  proj.defineTablePath(ctx, 0);
  const frameGrad = ctx.createLinearGradient(proj.cx, proj.topY, proj.cx, proj.botY);
  frameGrad.addColorStop(0, pal.frameTopStops[0]);
  frameGrad.addColorStop(0.55, pal.frameTopStops[1]);
  frameGrad.addColorStop(1, pal.frameTopStops[2]);
  ctx.fillStyle = frameGrad;
  ctx.fill();
  ctx.strokeStyle = pal.frameOuterRim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // 4. Утопленный внутренний колодец экрана (recessed glass screen well)
  ctx.save();
  proj.defineWellPath(ctx, -1.5);
  ctx.strokeStyle = pal.wellLipDark;
  ctx.lineWidth = 3.0;
  ctx.stroke();
  proj.defineWellPath(ctx, 1.2);
  ctx.strokeStyle = pal.wellLipBright;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  proj.defineWellPath(ctx, 0);
  ctx.clip();

  const surfGrad = ctx.createLinearGradient(proj.cx, proj.wfl.y, proj.cx, proj.wnl.y);
  surfGrad.addColorStop(0, pal.surfaceStops[0]);
  surfGrad.addColorStop(0.50, pal.surfaceStops[1]);
  surfGrad.addColorStop(1, pal.surfaceStops[2]);
  ctx.fillStyle = surfGrad;
  ctx.fillRect(0, proj.topY - 6, w, (proj.botY - proj.topY) + 18);

  // Мягкий стеклянный блик и диагональная световая полоса Liquid Glass по поверхности экрана
  const sheenGrad = ctx.createLinearGradient(proj.wfl.x, proj.wfl.y, proj.wnr.x, proj.wnr.y);
  sheenGrad.addColorStop(0, pal.sheenTop);
  sheenGrad.addColorStop(0.42, pal.sheenMid);
  sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, proj.topY - 6, w, (proj.botY - proj.topY) + 18);

  const bandGrad = ctx.createLinearGradient(proj.wfl.x, proj.wfl.y, proj.wnr.x, proj.wnr.y);
  bandGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0)');
  bandGrad.addColorStop(0.32, pal.glassBand);
  bandGrad.addColorStop(0.44, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, proj.topY - 6, w, (proj.botY - proj.topY) + 18);

  // Внутренняя тень по верхнему краю колодца для глубины посадки стекла
  const wellTopShadow = ctx.createLinearGradient(proj.cx, proj.wfl.y, proj.cx, proj.wfl.y + (proj.wnl.y - proj.wfl.y) * 0.20);
  wellTopShadow.addColorStop(0, pal.wellInnerShadow);
  wellTopShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wellTopShadow;
  ctx.fillRect(0, proj.wfl.y - 2, w, (proj.wnl.y - proj.wfl.y) * 0.24);

  // 4a. Перспективная сетка внутри стеклянного колодца
  const cols = [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8];
  for (let i = 0; i < cols.length; i++) {
    const nx = cols[i];
    const p0 = proj.projectWellPoint(nx, -1);
    const p1 = proj.projectWellPoint(nx, 1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = nx === 0 ? pal.gridAxis : pal.gridLine;
    ctx.lineWidth = nx === 0 ? 1.3 : 0.9;
    ctx.stroke();
  }

  const rows = [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75];
  for (let i = 0; i < rows.length; i++) {
    const ny = rows[i];
    const p0 = proj.projectWellPoint(-1, ny);
    const p1 = proj.projectWellPoint(1, ny);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = ny === 0 ? pal.gridAxis : pal.gridLine;
    ctx.lineWidth = ny === 0 ? 1.3 : 0.9;
    ctx.stroke();
  }

  // 4b. Радиальные лучи компаса из центра
  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = 0.9;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const pEnd = proj.projectWellPoint(Math.cos(a) * 0.92, Math.sin(a) * 0.92);
    ctx.beginPath();
    ctx.moveTo(proj.center.x, proj.center.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();
  }

  // 4c. Концентрические перспективные кольца-эллипсы
  const ringRadii = [0.24, 0.48, 0.70, 0.91];
  for (let rIdx = 0; rIdx < ringRadii.length; rIdx++) {
    _traceProjectedRing(ctx, proj, ringRadii[rIdx], 64);
    ctx.strokeStyle = pal.ringLine;
    ctx.lineWidth = rIdx === ringRadii.length - 1 ? 1.4 : 1.05;
    ctx.stroke();
  }

  // 4d. Тонкие градусные насечки по внешнему периметру сонара (36 делений)
  ctx.strokeStyle = pal.tickStroke;
  for (let tIdx = 0; tIdx < 36; tIdx++) {
    const a = (tIdx / 36) * Math.PI * 2;
    const isMajor = tIdx % 3 === 0;
    const r0 = isMajor ? 0.855 : 0.878;
    const r1 = 0.918;
    const p0 = proj.projectWellPoint(Math.cos(a) * r0, Math.sin(a) * r0);
    const p1 = proj.projectWellPoint(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineWidth = isMajor ? 1.4 : 0.9;
    ctx.stroke();
  }

  // Центральный излучатель сонара
  ctx.beginPath();
  ctx.ellipse(proj.center.x, proj.center.y, proj.isWide ? 11 : 7, proj.isWide ? 4.8 : 3.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.gridAxis;
  ctx.fill();

  ctx.restore();

  // 5. Спекулярный блик по передней кромке рамы
  ctx.save();
  const lipGrad = ctx.createLinearGradient(proj.nl.x, proj.botY, proj.nr.x, proj.botY);
  lipGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  lipGrad.addColorStop(0.24, pal.frontLipHighlight);
  lipGrad.addColorStop(0.5, pal.frontLipHighlight);
  lipGrad.addColorStop(0.76, pal.frontLipHighlight);
  lipGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath();
  ctx.moveTo(proj.nl.x + proj.cornerR, proj.botY);
  ctx.lineTo(proj.nr.x - proj.cornerR, proj.botY);
  ctx.strokeStyle = lipGrad;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // 6. Четыре ступенчатые угловые броненакладки (top-left, top-right, bottom-left, bottom-right)
  _drawCornerArmorBracket(ctx, proj, 'fl', pal);
  _drawCornerArmorBracket(ctx, proj, 'fr', pal);
  _drawCornerArmorBracket(ctx, proj, 'nl', pal);
  _drawCornerArmorBracket(ctx, proj, 'nr', pal);

  return off;
}

/**
 * Плавная светящаяся градиентная дуга процента клёва по периметру сонарного кольца
 * с мягким внешним свечением и ярким лидирующим наконечником.
 */
function _drawGlowingScoreArc(ctx, proj, scorePct, theme, pal) {
  const pct = Math.max(0, Math.min(100, Number(scorePct) || 0));
  const scoreCol = _getScoreThresholdColors(pct, theme);
  const rArc = 0.815;
  const startBase = -Math.PI / 2;

  // Неактивный кольцевой трек
  _traceProjectedRing(ctx, proj, rArc, 72);
  ctx.strokeStyle = pal.trackInactive;
  ctx.lineWidth = proj.isWide ? 6.0 : 4.6;
  ctx.stroke();

  if (pct <= 0.5) return;

  const totalSteps = Math.max(12, Math.round((pct / 100) * 76));
  const spanRad = (pct / 100) * Math.PI * 2;
  const arcPts = [];
  for (let i = 0; i <= totalSteps; i++) {
    const a = startBase + (i / totalSteps) * spanRad;
    arcPts.push(proj.projectWellPoint(Math.cos(a) * rArc, Math.sin(a) * rArc));
  }

  const traceArc = () => {
    ctx.beginPath();
    for (let i = 0; i < arcPts.length; i++) {
      if (i === 0) ctx.moveTo(arcPts[i].x, arcPts[i].y);
      else ctx.lineTo(arcPts[i].x, arcPts[i].y);
    }
  };

  const arcGrad = ctx.createLinearGradient(proj.wfl.x, proj.wfl.y, proj.wnr.x, proj.wnr.y);
  arcGrad.addColorStop(0, scoreCol.gradStart || scoreCol.primary);
  arcGrad.addColorStop(0.55, scoreCol.primary);
  arcGrad.addColorStop(1, scoreCol.gradEnd || scoreCol.bright);

  // Многослойное свечение (мягкий ореол + чёткое светящееся ядро)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  traceArc();
  ctx.strokeStyle = scoreCol.glow;
  ctx.lineWidth = proj.isWide ? 11.5 : 8.5;
  ctx.globalAlpha = pal.isLight ? 0.28 : 0.36;
  ctx.stroke();

  traceArc();
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = proj.isWide ? 5.6 : 4.2;
  ctx.globalAlpha = 0.96;
  ctx.stroke();

  traceArc();
  ctx.strokeStyle = scoreCol.bright;
  ctx.lineWidth = proj.isWide ? 2.1 : 1.6;
  ctx.globalAlpha = 0.85;
  ctx.stroke();

  // Светящаяся лидирующая точка-комета на конце дуги
  const tip = arcPts[arcPts.length - 1];
  if (tip) {
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, proj.isWide ? 4.4 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = pal.beaconCore;
    ctx.shadowColor = scoreCol.glow;
    ctx.shadowBlur = 12;
    ctx.fill();
  }
  ctx.restore();
}

function _drawPulseWaves(ctx, proj, pulsePhase, pal) {
  for (let wIdx = 0; wIdx < 2; wIdx++) {
    const p = (pulsePhase + wIdx * 0.5) % 1;
    const r = 0.06 + p * 0.80;
    const alpha = Math.pow(1 - p, 1.55) * (pal.isLight ? 0.30 : 0.40);
    if (alpha <= 0.01) continue;
    _traceProjectedRing(ctx, proj, r, 56);
    ctx.strokeStyle = `rgba(${pal.pulseRgb}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.8 * (1 - p * 0.45);
    ctx.stroke();
  }
}

/**
 * Широкий полупрозрачный сектор луча сонара (~46 deg) с плавным шлейфом и яркой кромкой.
 */
function _drawSweepBeam(ctx, proj, sweepAngle, pal) {
  const sweepSteps = 20;
  const sweepSpan = 0.80; // ~45.8 deg
  const rBeam = 0.785;

  for (let s = 0; s < sweepSteps; s++) {
    const frac0 = s / sweepSteps;
    const frac1 = (s + 1) / sweepSteps;
    const a0 = sweepAngle - frac0 * sweepSpan;
    const a1 = sweepAngle - frac1 * sweepSpan;
    const falloff = Math.pow(1 - frac0, 1.35);
    const alpha = falloff * (pal.isLight ? 0.24 : 0.34);
    const p0 = proj.projectWellPoint(Math.cos(a0) * rBeam, Math.sin(a0) * rBeam);
    const p1 = proj.projectWellPoint(Math.cos(a1) * rBeam, Math.sin(a1) * rBeam);

    ctx.beginPath();
    ctx.moveTo(proj.center.x, proj.center.y);
    ctx.lineTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.closePath();
    ctx.fillStyle = `rgba(${pal.sweepRgb}, ${alpha.toFixed(3)})`;
    ctx.fill();
  }

  // Мягкий ореол и чёткий лидирующий луч
  const pLead = proj.projectWellPoint(Math.cos(sweepAngle) * rBeam, Math.sin(sweepAngle) * rBeam);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(proj.center.x, proj.center.y);
  ctx.lineTo(pLead.x, pLead.y);
  ctx.strokeStyle = `rgba(${pal.sweepRgb}, ${pal.isLight ? 0.30 : 0.42})`;
  ctx.lineWidth = 6.0;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(proj.center.x, proj.center.y);
  ctx.lineTo(pLead.x, pLead.y);
  ctx.strokeStyle = pal.sweepLead;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Свечение центрального хаба излучателя
  const hubGrad = ctx.createRadialGradient(
    proj.center.x, proj.center.y, 1,
    proj.center.x, proj.center.y, proj.isWide ? 22 : 14
  );
  hubGrad.addColorStop(0, pal.hubGlow);
  hubGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.ellipse(proj.center.x, proj.center.y, proj.isWide ? 22 : 14, proj.isWide ? 10 : 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Парящие 3D-цифры процента клёва с голографическими лучами и чистой безрамочной подписью статуса.
 */
function _drawFloating3DDigitsAndCaption(ctx, proj, scoreText, _modeText, _modeTone, pal) {
  const fontSize = proj.isWide ? Math.round(proj.h * 0.345) : Math.round(proj.h * 0.225);
  const digitX = proj.cx;
  const digitY = proj.isWide ? proj.h * 0.255 : proj.h * 0.36;
  const fontSpec = `900 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  // 1. Восходящий голографический конус и тонкие лучи проекции от центра стола к цифрам
  const coneTopHalfW = Math.min(proj.w * 0.25, fontSize * 1.48);
  const coneBotHalfW = proj.isWide ? proj.w * 0.13 : proj.w * 0.16;
  const coneGrad = ctx.createLinearGradient(digitX, proj.center.y, digitX, digitY - fontSize * 0.55);
  coneGrad.addColorStop(0, pal.holoConeStops[0]);
  coneGrad.addColorStop(1, pal.holoConeStops[1]);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(proj.center.x - coneBotHalfW, proj.center.y + 4);
  ctx.lineTo(proj.center.x + coneBotHalfW, proj.center.y + 4);
  ctx.lineTo(digitX + coneTopHalfW, digitY - fontSize * 0.45);
  ctx.lineTo(digitX - coneTopHalfW, digitY - fontSize * 0.45);
  ctx.closePath();
  ctx.fillStyle = coneGrad;
  ctx.fill();

  // Деликатные восходящие световые лучи голограммы
  ctx.strokeStyle = pal.holoRayColor;
  ctx.lineWidth = 1.2;
  const rayOffsets = [-0.72, -0.34, 0, 0.34, 0.72];
  for (let i = 0; i < rayOffsets.length; i++) {
    const k = rayOffsets[i];
    ctx.beginPath();
    ctx.moveTo(proj.center.x + k * coneBotHalfW * 0.75, proj.center.y);
    ctx.lineTo(digitX + k * coneTopHalfW * 0.85, digitY - fontSize * 0.42);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Многослойная 3D-экструзия цифр (8 слоёв глубины + лицевой градиент + верхний блик)
  ctx.save();
  ctx.font = fontSpec;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const depthLayers = 8;
  const stepX = proj.isWide ? 0.42 : 0.34;
  const stepY = proj.isWide ? 1.45 : 1.15;

  for (let layer = depthLayers; layer >= 1; layer--) {
    const ox = digitX + layer * stepX;
    const oy = digitY + layer * stepY;
    ctx.save();
    if (layer === depthLayers) {
      ctx.shadowColor = pal.digitShadow;
      ctx.shadowBlur = proj.isWide ? 18 : 13;
      ctx.shadowOffsetY = 7;
    }
    ctx.fillStyle = pal.digitDepthColors[depthLayers - layer] || pal.digitDepthColors[0];
    ctx.fillText(scoreText, ox, oy);
    ctx.restore();
  }

  // Лицевая грань цифр
  const faceGrad = ctx.createLinearGradient(digitX, digitY - fontSize * 0.52, digitX, digitY + fontSize * 0.48);
  faceGrad.addColorStop(0, pal.digitFaceStops[0]);
  faceGrad.addColorStop(0.54, pal.digitFaceStops[1]);
  faceGrad.addColorStop(1, pal.digitFaceStops[2]);
  ctx.fillStyle = faceGrad;
  ctx.fillText(scoreText, digitX, digitY);

  ctx.lineWidth = proj.isWide ? 1.5 : 1.2;
  ctx.strokeStyle = pal.digitStroke;
  ctx.strokeText(scoreText, digitX, digitY);

  // Верхний спекулярный блик по контуру цифр
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, digitY - fontSize * 0.62, proj.w, fontSize * 0.34);
  ctx.clip();
  ctx.strokeStyle = pal.digitSpecular;
  ctx.lineWidth = 1.7;
  ctx.strokeText(scoreText, digitX, digitY - 0.8);
  ctx.restore();
  ctx.restore();
}

export function initOrUpdateHeroSonarCanvas(scorePct, forceReloadAnim = false) {
  if (typeof document === 'undefined') return;
  const sc = Math.max(0, Math.min(100, Math.round(Number(scorePct) || 50)));
  if (forceReloadAnim || sc !== _heroSonarTargetScore || !_heroSonarBlips.length) {
    _heroSonarTargetScore = sc;
    _rebuildHeroSonarBlips(sc);
    if (forceReloadAnim) {
      _heroSonarReloadFromScore = 0;
      _heroSonarDisplayScore = 0;
      _heroSonarReloadStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    } else if (!_heroSonarReloadStartMs) {
      _heroSonarDisplayScore = sc;
    }
  }
  const curCanvas = document.getElementById('bentoHeroSonarCanvas');
  if (_heroSonarAnimId !== null && curCanvas !== _heroSonarBoundCanvas) {
    cancelAnimationFrame(_heroSonarAnimId);
    _heroSonarAnimId = null;
    _heroSonarBoundCanvas = null;
  }
  if (!forceReloadAnim && _heroSonarScrubOverrideScore === null && _pinnedHourIdx === null) {
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    const pal = _getThemePalette(theme);
    _setHeroSonarPctNodesText(`${sc}%`, pal.domPctColor);
  }
  if (_heroSonarScrubOverrideScore === null && _pinnedHourIdx === null) {
    _setHeroSonarModeSubNode('Средний пик', 'default');
  }
  if (_heroSonarAnimId) return;

  _heroSonarBoundCanvas = curCanvas;
  _heroSonarPrevTickMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const drawFrame = (nowMs) => {
    const curRoute = store.getState().route;
    if (document.hidden || (curRoute && curRoute !== 'forecast')) {
      _heroSonarAnimId = null;
      return;
    }
    const canvas = document.getElementById('bentoHeroSonarCanvas');
    if (!canvas || !canvas.isConnected) {
      _heroSonarAnimId = null;
      return;
    }
    // Автономная частота ~42 FPS (24 мс) с расчётом реального dt
    if (nowMs - _heroSonarLastFrameMs < 24) {
      _heroSonarAnimId = requestAnimationFrame(drawFrame);
      return;
    }
    const dtSec = Math.max(0.016, Math.min(0.14, (nowMs - (_heroSonarPrevTickMs || nowMs)) / 1000));
    _heroSonarPrevTickMs = nowMs;
    _heroSonarLastFrameMs = nowMs;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      _heroSonarAnimId = null;
      return;
    }
    const w = canvas.width || 760;
    const h = canvas.height || 380;
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    const pal = _getThemePalette(theme);
    const proj = _createTableProjector(w, h);

    // Текущий отображаемый процент клёва (с учётом скраббинга или перезагрузки радара)
    let buildProgress = 1;
    if (_heroSonarScrubOverrideScore !== null) {
      _heroSonarDisplayScore += (_heroSonarScrubOverrideScore - _heroSonarDisplayScore) * 0.48;
      if (Math.abs(_heroSonarScrubOverrideScore - _heroSonarDisplayScore) < 0.4) {
        _heroSonarDisplayScore = _heroSonarScrubOverrideScore;
      }
    } else if (_heroSonarReloadStartMs > 0) {
      const elapsed = Math.max(0, nowMs - _heroSonarReloadStartMs);
      const dur = 1150;
      const rawT = Math.min(1, elapsed / dur);
      const eased = easeOutQuint(rawT);
      buildProgress = eased;
      _heroSonarDisplayScore = _heroSonarReloadFromScore + (_heroSonarTargetScore - _heroSonarReloadFromScore) * eased;
      if (rawT >= 1) {
        _heroSonarDisplayScore = _heroSonarTargetScore;
        _heroSonarReloadStartMs = 0;
      }
    } else {
      _heroSonarDisplayScore = _heroSonarTargetScore;
    }

    const activeDrawScore = Math.max(0, Math.min(100, _heroSonarDisplayScore));
    const scoreText = `${Math.round(activeDrawScore)}%`;

    // Обновляем фазы луча и концентрических волн
    const speedBoost = _heroSonarReloadStartMs > 0 ? 1.85 : (_heroSonarScrubOverrideScore !== null ? 1.35 : 1.0);
    _heroSonarSweepAngle = (_heroSonarSweepAngle + dtSec * 1.25 * speedBoost) % (Math.PI * 2);
    _heroSonarPulsePhase = (_heroSonarPulsePhase + dtSec * 0.42 * speedBoost) % 1;

    // 1. Очищаем холст и рисуем закэшированный скульптурный 3D-стол с угловыми накладками
    const staticDial = _ensureHeroSonarStaticDial(w, h, theme);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(staticDial, 0, 0);

    // 2. Все плоскостные элементы сонара строго внутри клиппинга утопленного стеклянного колодца
    const activeFishBeacons = [];
    ctx.save();
    proj.defineWellPath(ctx, 0);
    ctx.clip();

    // 2a. Плавная светящаяся дуга процента клёва по периметру сонара
    _drawGlowingScoreArc(ctx, proj, activeDrawScore, theme, pal);

    // 2b. Расходящиеся концентрические импульсные волны из центра
    _drawPulseWaves(ctx, proj, _heroSonarPulsePhase, pal);

    // 2c. Широкий полупрозрачный луч сонара на наклонной плоскости
    _drawSweepBeam(ctx, proj, _heroSonarSweepAngle, pal);

    // 2d. Мягкое зеркальное отражение 3D-цифр на стеклянной поверхности прямо под ними
    const reflFontSize = proj.isWide ? Math.round(h * 0.32) : Math.round(h * 0.215);
    const reflY = proj.isWide ? proj.center.y - h * 0.04 : proj.center.y + h * 0.02;
    ctx.save();
    ctx.translate(proj.cx, reflY);
    ctx.scale(1, -0.40);
    ctx.font = `900 ${reflFontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.digitReflection;
    ctx.fillText(scoreText, 0, 0);
    ctx.restore();

    // 2e. Чёткие светящиеся силуэты рыб на наклонной плоскости стола
    const appearScale = _heroSonarReloadStartMs > 0 ? Math.max(0.15, buildProgress) : 1;
    for (let i = 0; i < _heroSonarBlips.length; i++) {
      const b = _heroSonarBlips[i];
      const posScale = 0.55 + 0.45 * appearScale;
      const ux = (Number.isFinite(b.ux) ? b.ux : Math.cos(b.ang) * b.dist * 0.76) * posScale;
      const uy = (Number.isFinite(b.uy) ? b.uy : Math.sin(b.ang) * b.dist * 0.76) * posScale;
      const pt = proj.projectWellPoint(ux, uy);
      let diff = (_heroSonarSweepAngle - b.ang) % (Math.PI * 2);
      if (diff < 0) diff += Math.PI * 2;
      if (diff < 0.35) {
        b.visible = true;
        b.wasLit = true;
      } else if (b.wasLit && diff > 4.2) {
        const nextPos = _sampleRandomSonarFishPos(_heroSonarBlips);
        b.ux = nextPos.ux;
        b.uy = nextPos.uy;
        b.ang = nextPos.ang;
        b.dist = nextPos.dist;
        b.dir = Math.random() >= 0.5 ? 1 : -1;
        b.size = 0.88 + Math.random() * 0.34;
        b.wasLit = false;
        b.visible = false;
      }
      if (!b.visible) continue;
      const glow = diff < 4.2 ? Math.max(0, 1 - diff / 4.2) : 0;
      const fishAlpha = Math.min(0.98, glow * 0.96 * appearScale);
      if (fishAlpha <= 0.02) continue;
      const sz = b.size * pt.scale * (proj.isWide ? 1.16 : 0.90);
      const dir = b.dir || 1;

      ctx.save();
      ctx.translate(pt.x, pt.y);

      // Эллиптический пинг-контур вокруг цели на стекле
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.5 * sz, 5.2 * sz, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${pal.fishRgb}, ${(fishAlpha * 0.52).toFixed(2)})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Силуэт рыбы (обтекаемое тело + раздвоенный хвост)
      ctx.scale(dir, 1);
      ctx.fillStyle = `rgba(${pal.fishRgb}, ${fishAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(-1.5 * sz, 0, 6.2 * sz, 2.5 * sz, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3.8 * sz, 0);
      ctx.lineTo(8.2 * sz, -2.9 * sz);
      ctx.lineTo(6.8 * sz, 0);
      ctx.lineTo(8.2 * sz, 2.9 * sz);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (glow >= 0.22) {
        activeFishBeacons.push({ x: pt.x, y: pt.y, glow, scale: pt.scale, size: b.size });
      }
    }

    ctx.restore();

    // 3. Вертикальные голографические стойки-маячки с кольцевым ореолом, поднимающиеся от рыб
    for (let i = 0; i < activeFishBeacons.length; i++) {
      const fb = activeFishBeacons[i];
      const stemH = Math.min(fb.y - 12, (14 + 28 * fb.glow) * fb.size * fb.scale);
      if (stemH <= 3) continue;
      const tipY = fb.y - stemH;

      const stemGrad = ctx.createLinearGradient(fb.x, fb.y, fb.x, tipY);
      stemGrad.addColorStop(0, `rgba(${pal.fishRgb}, 0.12)`);
      stemGrad.addColorStop(1, `rgba(${pal.fishRgb}, ${(0.50 + 0.48 * fb.glow).toFixed(2)})`);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fb.x, fb.y);
      ctx.lineTo(fb.x, tipY);
      ctx.strokeStyle = stemGrad;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Тонкое кольцевое гало вокруг вершины маячка
      const haloR = (4.8 + 2.4 * fb.glow) * fb.scale;
      ctx.beginPath();
      ctx.arc(fb.x, tipY, haloR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${pal.fishRgb}, ${(0.35 + 0.45 * fb.glow).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Яркое ядро маячка
      ctx.beginPath();
      ctx.arc(fb.x, tipY, (2.3 + 1.6 * fb.glow) * fb.scale, 0, Math.PI * 2);
      ctx.fillStyle = pal.beaconCore;
      ctx.shadowColor = pal.beaconHalo;
      ctx.shadowBlur = 11;
      ctx.fill();
      ctx.restore();
    }

    // 4. Парящие 3D-цифры процента клёва и чистая безрамочная статусная подпись над столом
    _drawFloating3DDigitsAndCaption(ctx, proj, scoreText, _heroSonarModeText, _heroSonarModeTone, pal);

    // Синхронизируем скрытые DOM-узлы для скринридеров и автотестов
    _setHeroSonarPctNodesText(scoreText, pal.domPctColor);

    _heroSonarAnimId = requestAnimationFrame(drawFrame);
  };

  _heroSonarAnimId = requestAnimationFrame(drawFrame);
}
