/**
 * @file forecast.sonar.js
 * @description Интерактивный 3D-сонарный стол клёва (Pure 2D Canvas, перспективная проекция, scrub по графику и Pin-Hour).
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
let _heroSonarSweepAngle = 0;
let _heroSonarPulsePhase = 0;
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

function _rebuildHeroSonarBlips(scorePct) {
  const sc = Math.max(0, Math.min(100, Number(scorePct) || 50));
  const count = Math.max(3, Math.min(14, Math.round((sc / 100) * 13)));
  const arr = [];
  for (let i = 0; i < count; i++) {
    const ang = ((i * 137.5 + 24) % 360) * (Math.PI / 180);
    const dist = 0.24 + ((i * 0.618) % 1) * 0.54;
    const depthM = (2.2 + ((i * 2.1) % 7.4)).toFixed(1);
    arr.push({ ang, dist, depthM, size: i % 3 === 0 ? 1.15 : 0.92 });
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
 * Создаёт перспективный проектор для наклонного 3D-стола (~55 градусов).
 * Адаптируется к любым размерам холста (760x304 на мобильном и 472x472 на десктопе).
 */
function _createTableProjector(w, h) {
  const aspect = w / Math.max(1, h);
  const isWide = aspect > 1.35;
  const cx = w * 0.5;
  const topY = isWide ? h * 0.36 : h * 0.44;
  const botY = isWide ? h * 0.90 : h * 0.80;
  const topHalfW = isWide ? w * 0.34 : w * 0.30;
  const botHalfW = isWide ? w * 0.53 : w * 0.44;
  const bevelDepth = Math.max(8, Math.round(isWide ? h * 0.036 : h * 0.022));
  const cornerR = isWide ? Math.round(h * 0.045) : Math.round(h * 0.032);

  // Перспективное сокращение глубины (наклон ~55 deg)
  const zFar = 1.68;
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

  const fl = projectTablePoint(-1, -1);
  const fr = projectTablePoint(1, -1);
  const nr = projectTablePoint(1, 1);
  const nl = projectTablePoint(-1, 1);
  const center = projectTablePoint(0, 0);

  function defineTablePath(ctx, offsetY = 0) {
    const r = cornerR;
    const dxLeft = nl.x - fl.x;
    const dyLeft = nl.y - fl.y;
    const lenLeft = Math.hypot(dxLeft, dyLeft) || 1;
    const uxL = (dxLeft / lenLeft) * r;
    const uyL = (dyLeft / lenLeft) * r;

    const dxRight = nr.x - fr.x;
    const dyRight = nr.y - fr.y;
    const lenRight = Math.hypot(dxRight, dyRight) || 1;
    const uxR = (dxRight / lenRight) * r;
    const uyR = (dyRight / lenRight) * r;

    ctx.beginPath();
    ctx.moveTo(fl.x + r, fl.y + offsetY);
    ctx.lineTo(fr.x - r, fr.y + offsetY);
    ctx.quadraticCurveTo(fr.x, fr.y + offsetY, fr.x + uxR, fr.y + uyR + offsetY);
    ctx.lineTo(nr.x - uxR, nr.y - uyR + offsetY);
    ctx.quadraticCurveTo(nr.x, nr.y + offsetY, nr.x - r, nr.y + offsetY);
    ctx.lineTo(nl.x + r, nl.y + offsetY);
    ctx.quadraticCurveTo(nl.x, nl.y + offsetY, nl.x - uxL, nl.y - uyL + offsetY);
    ctx.lineTo(fl.x + uxL, fl.y + uyL + offsetY);
    ctx.quadraticCurveTo(fl.x, fl.y + offsetY, fl.x + r, fl.y + offsetY);
    ctx.closePath();
  }

  return {
    w,
    h,
    cx,
    isWide,
    topY,
    botY,
    topHalfW,
    botHalfW,
    bevelDepth,
    cornerR,
    fl,
    fr,
    nr,
    nl,
    center,
    projectTablePoint,
    defineTablePath,
  };
}

function _getThemePalette(theme) {
  if (theme === 'light') {
    return {
      isLight: true,
      isContrast: false,
      underGlow: 'rgba(37, 99, 235, 0.16)',
      bevelStops: ['#bfdbfe', '#60a5fa', '#2563eb'],
      bevelBottomLine: 'rgba(30, 64, 175, 0.42)',
      surfaceStops: ['rgba(232, 245, 255, 0.94)', 'rgba(209, 234, 252, 0.95)', 'rgba(186, 224, 250, 0.97)'],
      sheenTop: 'rgba(255, 255, 255, 0.56)',
      sheenMid: 'rgba(255, 255, 255, 0.08)',
      gridLine: 'rgba(2, 132, 199, 0.20)',
      gridAxis: 'rgba(37, 99, 235, 0.30)',
      ringLine: 'rgba(2, 132, 199, 0.28)',
      rimStroke: 'rgba(2, 132, 199, 0.62)',
      frontLipHighlight: 'rgba(255, 255, 255, 0.92)',
      trackInactive: 'rgba(15, 23, 42, 0.10)',
      sweepRgb: '2, 132, 199',
      sweepLead: 'rgba(37, 99, 235, 0.90)',
      pulseRgb: '37, 99, 235',
      fishRgb: '2, 132, 199',
      beaconCore: '#ffffff',
      beaconHalo: 'rgba(37, 99, 235, 0.85)',
      holoConeStops: ['rgba(56, 189, 248, 0.18)', 'rgba(37, 99, 235, 0.03)'],
      digitDepthColors: ['#93c5fd', '#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7', '#1d4ed8', '#1e3a8a'],
      digitFaceStops: ['#0f172a', '#1e3a8a', '#1d4ed8'],
      digitStroke: 'rgba(15, 23, 42, 0.45)',
      digitSpecular: 'rgba(255, 255, 255, 0.62)',
      digitReflection: 'rgba(30, 58, 138, 0.16)',
      digitShadow: 'rgba(15, 23, 42, 0.24)',
      pillBg: 'rgba(241, 248, 255, 0.88)',
      pillBorder: 'rgba(2, 132, 199, 0.34)',
      pillTextDefault: '#0f172a',
      pillTextScrub: '#0369a1',
      pillTextPinned: '#b45309',
      domPctColor: '#0F172A',
    };
  }
  if (theme === 'contrast') {
    return {
      isLight: false,
      isContrast: true,
      underGlow: 'rgba(245, 158, 11, 0.26)',
      bevelStops: ['#3a2b10', '#785012', '#1b1409'],
      bevelBottomLine: 'rgba(251, 191, 36, 0.34)',
      surfaceStops: ['rgba(26, 25, 28, 0.94)', 'rgba(16, 16, 20, 0.96)', 'rgba(9, 10, 14, 0.98)'],
      sheenTop: 'rgba(251, 191, 36, 0.14)',
      sheenMid: 'rgba(251, 191, 36, 0.02)',
      gridLine: 'rgba(245, 158, 11, 0.20)',
      gridAxis: 'rgba(251, 191, 36, 0.32)',
      ringLine: 'rgba(245, 158, 11, 0.28)',
      rimStroke: 'rgba(251, 191, 36, 0.72)',
      frontLipHighlight: 'rgba(254, 243, 199, 0.88)',
      trackInactive: 'rgba(251, 191, 36, 0.14)',
      sweepRgb: '245, 158, 11',
      sweepLead: 'rgba(253, 224, 71, 0.95)',
      pulseRgb: '251, 191, 36',
      fishRgb: '251, 191, 36',
      beaconCore: '#fffbeb',
      beaconHalo: 'rgba(251, 191, 36, 0.92)',
      holoConeStops: ['rgba(245, 158, 11, 0.22)', 'rgba(245, 158, 11, 0.01)'],
      digitDepthColors: ['#291303', '#451a03', '#5c2406', '#78350f', '#92400e', '#b45309', '#d97706'],
      digitFaceStops: ['#fffbeb', '#fde68a', '#fbbf24'],
      digitStroke: 'rgba(120, 53, 15, 0.55)',
      digitSpecular: 'rgba(255, 251, 235, 0.92)',
      digitReflection: 'rgba(251, 191, 36, 0.22)',
      digitShadow: 'rgba(0, 0, 0, 0.52)',
      pillBg: 'rgba(14, 14, 18, 0.84)',
      pillBorder: 'rgba(251, 191, 36, 0.46)',
      pillTextDefault: '#fde68a',
      pillTextScrub: '#fbbf24',
      pillTextPinned: '#fef08a',
      domPctColor: '#FBBF24',
    };
  }
  return {
    isLight: false,
    isContrast: false,
    underGlow: 'rgba(0, 229, 255, 0.22)',
    bevelStops: ['#0d3254', '#16527c', '#071b31'],
    bevelBottomLine: 'rgba(0, 229, 255, 0.30)',
    surfaceStops: ['rgba(10, 34, 60, 0.91)', 'rgba(7, 23, 44, 0.94)', 'rgba(4, 15, 30, 0.97)'],
    sheenTop: 'rgba(125, 211, 252, 0.16)',
    sheenMid: 'rgba(56, 189, 248, 0.02)',
    gridLine: 'rgba(56, 189, 248, 0.19)',
    gridAxis: 'rgba(0, 229, 255, 0.30)',
    ringLine: 'rgba(56, 189, 248, 0.26)',
    rimStroke: 'rgba(56, 189, 248, 0.65)',
    frontLipHighlight: 'rgba(186, 230, 253, 0.92)',
    trackInactive: 'rgba(148, 163, 184, 0.15)',
    sweepRgb: '0, 229, 255',
    sweepLead: 'rgba(165, 243, 252, 0.95)',
    pulseRgb: '56, 189, 248',
    fishRgb: '56, 189, 248',
    beaconCore: '#ffffff',
    beaconHalo: 'rgba(0, 229, 255, 0.92)',
    holoConeStops: ['rgba(0, 229, 255, 0.20)', 'rgba(14, 165, 233, 0.01)'],
    digitDepthColors: ['#061d33', '#082947', '#0a365c', '#0c4673', '#03598a', '#0270a8', '#0ea5e9'],
    digitFaceStops: ['#ffffff', '#e0f2fe', '#7dd3fc'],
    digitStroke: 'rgba(7, 41, 71, 0.55)',
    digitSpecular: 'rgba(255, 255, 255, 0.94)',
    digitReflection: 'rgba(125, 211, 252, 0.20)',
    digitShadow: 'rgba(2, 12, 27, 0.52)',
    pillBg: 'rgba(6, 20, 38, 0.80)',
    pillBorder: 'rgba(56, 189, 248, 0.40)',
    pillTextDefault: '#cbd5e1',
    pillTextScrub: '#38bdf8',
    pillTextPinned: '#fbbf24',
    domPctColor: '#F8FAFC',
  };
}

function _getScoreThresholdColors(scorePct, theme) {
  const sc = Math.max(0, Math.min(100, Number(scorePct) || 0));
  if (sc < 25) {
    return {
      primary: '#ef4444',
      bright: '#f87171',
      glow: 'rgba(239, 68, 68, 0.55)',
    };
  }
  if (sc < 50) {
    return {
      primary: '#f59e0b',
      bright: '#fbbf24',
      glow: 'rgba(245, 158, 11, 0.55)',
    };
  }
  if (sc < 70) {
    return {
      primary: theme === 'light' ? '#0284c7' : '#0ea5e9',
      bright: theme === 'light' ? '#38bdf8' : '#00e5ff',
      glow: 'rgba(14, 165, 233, 0.55)',
    };
  }
  return {
    primary: '#10b981',
    bright: '#34d399',
    glow: 'rgba(16, 185, 129, 0.58)',
  };
}

function _traceProjectedRing(ctx, proj, radiusNorm, segments = 64) {
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const pt = proj.projectTablePoint(Math.cos(a) * radiusNorm, Math.sin(a) * radiusNorm);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath();
}

function _ensureHeroSonarStaticDial(w, h, theme) {
  const key = `${w}x${h}_table3d_${theme}`;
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

  // 1. Мягкое подсвечивание под передней гранью 3D-стола
  const glowY = proj.botY + proj.bevelDepth * 0.7;
  const underGrad = ctx.createRadialGradient(
    proj.cx, glowY, proj.botHalfW * 0.12,
    proj.cx, glowY, proj.botHalfW * 1.02
  );
  underGrad.addColorStop(0, pal.underGlow);
  underGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.scale(1, 0.24);
  ctx.beginPath();
  ctx.arc(proj.cx, glowY / 0.24, proj.botHalfW * 1.0, 0, Math.PI * 2);
  ctx.fillStyle = underGrad;
  ctx.fill();
  ctx.restore();

  // 2. Объёмная 3D-толщина передней и боковых граней стола (экструдированная фаска)
  const bevelGrad = ctx.createLinearGradient(proj.nl.x, proj.botY, proj.nr.x, proj.botY + proj.bevelDepth);
  bevelGrad.addColorStop(0, pal.bevelStops[0]);
  bevelGrad.addColorStop(0.5, pal.bevelStops[1]);
  bevelGrad.addColorStop(1, pal.bevelStops[2]);

  ctx.save();
  proj.defineTablePath(ctx, proj.bevelDepth);
  ctx.fillStyle = bevelGrad;
  ctx.fill();
  ctx.strokeStyle = pal.bevelBottomLine;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Боковые вертикальные соединительные грани между верхним стеклом и нижней фаской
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
  ctx.restore();

  // 3. Стеклянная поверхность стола (строго внутри defineTablePath clip)
  ctx.save();
  proj.defineTablePath(ctx, 0);
  ctx.clip();

  const surfGrad = ctx.createLinearGradient(proj.cx, proj.topY, proj.cx, proj.botY);
  surfGrad.addColorStop(0, pal.surfaceStops[0]);
  surfGrad.addColorStop(0.52, pal.surfaceStops[1]);
  surfGrad.addColorStop(1, pal.surfaceStops[2]);
  ctx.fillStyle = surfGrad;
  ctx.fillRect(0, proj.topY - 4, w, (proj.botY - proj.topY) + 12);

  // Мягкий стеклянный блик по диагонали
  const sheenGrad = ctx.createLinearGradient(proj.fl.x, proj.topY, proj.nr.x, proj.botY);
  sheenGrad.addColorStop(0, pal.sheenTop);
  sheenGrad.addColorStop(0.45, pal.sheenMid);
  sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, proj.topY - 4, w, (proj.botY - proj.topY) + 12);

  // 3a. Перспективная сетка (линии, сходящиеся к точке схода, и горизонтальные ряды)
  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = 1.1;
  const cols = [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8];
  for (let i = 0; i < cols.length; i++) {
    const nx = cols[i];
    const p0 = proj.projectTablePoint(nx, -1);
    const p1 = proj.projectTablePoint(nx, 1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = nx === 0 ? pal.gridAxis : pal.gridLine;
    ctx.lineWidth = nx === 0 ? 1.4 : 1.0;
    ctx.stroke();
  }

  const rows = [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75];
  for (let i = 0; i < rows.length; i++) {
    const ny = rows[i];
    const p0 = proj.projectTablePoint(-1, ny);
    const p1 = proj.projectTablePoint(1, ny);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = ny === 0 ? pal.gridAxis : pal.gridLine;
    ctx.lineWidth = ny === 0 ? 1.4 : 1.0;
    ctx.stroke();
  }

  // 3b. Радиальные лучи компаса из центра стола
  ctx.strokeStyle = pal.gridLine;
  ctx.lineWidth = 1.0;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const pEnd = proj.projectTablePoint(Math.cos(a) * 0.94, Math.sin(a) * 0.94);
    ctx.beginPath();
    ctx.moveTo(proj.center.x, proj.center.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();
  }

  // 3c. Концентрические перспективные кольца-эллипсы на наклонной плоскости
  const ringRadii = [0.24, 0.48, 0.70, 0.92];
  for (let rIdx = 0; rIdx < ringRadii.length; rIdx++) {
    _traceProjectedRing(ctx, proj, ringRadii[rIdx], 64);
    ctx.strokeStyle = pal.ringLine;
    ctx.lineWidth = rIdx === ringRadii.length - 1 ? 1.6 : 1.2;
    ctx.stroke();
  }

  // Центральная точка-излучатель на стекле
  ctx.beginPath();
  ctx.ellipse(proj.center.x, proj.center.y, proj.isWide ? 10 : 7, proj.isWide ? 4.5 : 3.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.gridAxis;
  ctx.fill();

  ctx.restore();

  // 4. Яркий зеркальный ободок верхней грани стола и передней кромки
  ctx.save();
  proj.defineTablePath(ctx, 0);
  ctx.strokeStyle = pal.rimStroke;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Спекулярный блик по переднему ребру
  const lipGrad = ctx.createLinearGradient(proj.nl.x, proj.botY, proj.nr.x, proj.botY);
  lipGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  lipGrad.addColorStop(0.22, pal.frontLipHighlight);
  lipGrad.addColorStop(0.5, pal.frontLipHighlight);
  lipGrad.addColorStop(0.78, pal.frontLipHighlight);
  lipGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath();
  ctx.moveTo(proj.nl.x + proj.cornerR, proj.botY);
  ctx.lineTo(proj.nr.x - proj.cornerR, proj.botY);
  ctx.strokeStyle = lipGrad;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  return off;
}

function _drawSegmentedScoreArc(ctx, proj, scorePct, theme, pal) {
  const totalSegments = 40;
  const activeCount = Math.round((Math.max(0, Math.min(100, scorePct)) / 100) * totalSegments);
  const scoreCol = _getScoreThresholdColors(scorePct, theme);
  const rInner = 0.80;
  const rOuter = 0.89;
  const startBase = -Math.PI / 2;
  const segStep = (Math.PI * 2) / totalSegments;
  const segGap = segStep * 0.24;

  for (let i = 0; i < totalSegments; i++) {
    const a0 = startBase + i * segStep + segGap * 0.5;
    const a1 = startBase + (i + 1) * segStep - segGap * 0.5;
    const p0i = proj.projectTablePoint(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
    const p1i = proj.projectTablePoint(Math.cos(a1) * rInner, Math.sin(a1) * rInner);
    const p1o = proj.projectTablePoint(Math.cos(a1) * rOuter, Math.sin(a1) * rOuter);
    const p0o = proj.projectTablePoint(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);

    ctx.beginPath();
    ctx.moveTo(p0i.x, p0i.y);
    ctx.lineTo(p1i.x, p1i.y);
    ctx.lineTo(p1o.x, p1o.y);
    ctx.lineTo(p0o.x, p0o.y);
    ctx.closePath();

    if (i < activeCount) {
      const isLead = i >= activeCount - 2;
      ctx.fillStyle = isLead ? scoreCol.bright : scoreCol.primary;
      if (isLead) {
        ctx.save();
        ctx.shadowColor = scoreCol.glow;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fill();
      }
    } else {
      ctx.fillStyle = pal.trackInactive;
      ctx.fill();
    }
  }
}

function _drawPulseWaves(ctx, proj, pulsePhase, pal) {
  for (let wIdx = 0; wIdx < 2; wIdx++) {
    const p = (pulsePhase + wIdx * 0.5) % 1;
    const r = 0.06 + p * 0.84;
    const alpha = Math.pow(1 - p, 1.55) * (pal.isLight ? 0.34 : 0.44);
    if (alpha <= 0.01) continue;
    _traceProjectedRing(ctx, proj, r, 56);
    ctx.strokeStyle = `rgba(${pal.pulseRgb}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.0 * (1 - p * 0.45);
    ctx.stroke();
  }
}

function _drawSweepBeam(ctx, proj, sweepAngle, pal) {
  const sweepSteps = 12;
  const sweepSpan = 0.72;
  const rBeam = 0.79;
  for (let s = 0; s < sweepSteps; s++) {
    const frac0 = s / sweepSteps;
    const frac1 = (s + 1) / sweepSteps;
    const a0 = sweepAngle - frac0 * sweepSpan;
    const a1 = sweepAngle - frac1 * sweepSpan;
    const alpha = (1 - frac0) * (pal.isLight ? 0.20 : 0.28);
    const p0 = proj.projectTablePoint(Math.cos(a0) * rBeam, Math.sin(a0) * rBeam);
    const p1 = proj.projectTablePoint(Math.cos(a1) * rBeam, Math.sin(a1) * rBeam);
    ctx.beginPath();
    ctx.moveTo(proj.center.x, proj.center.y);
    ctx.lineTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.closePath();
    ctx.fillStyle = `rgba(${pal.sweepRgb}, ${alpha.toFixed(3)})`;
    ctx.fill();
  }

  const pLead = proj.projectTablePoint(Math.cos(sweepAngle) * rBeam, Math.sin(sweepAngle) * rBeam);
  ctx.beginPath();
  ctx.moveTo(proj.center.x, proj.center.y);
  ctx.lineTo(pLead.x, pLead.y);
  ctx.strokeStyle = pal.sweepLead;
  ctx.lineWidth = 2.4;
  ctx.stroke();
}

function _drawFloating3DDigitsAndPill(ctx, proj, scoreText, modeText, modeTone, pal) {
  const fontSize = proj.isWide ? Math.round(proj.h * 0.335) : Math.round(proj.h * 0.215);
  const digitX = proj.cx;
  const digitY = proj.isWide ? proj.h * 0.435 : proj.h * 0.435;
  const fontSpec = `900 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  // 1. Восходящий голографический конус проекции от центра стола к цифрам
  const coneTopHalfW = Math.min(proj.w * 0.24, fontSize * 1.45);
  const coneBotHalfW = proj.isWide ? proj.w * 0.14 : proj.w * 0.17;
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
  ctx.restore();

  // 2. Многослойная 3D-экструзия цифр (7 слоёв глубины + лицевой градиент + верхний блик)
  ctx.save();
  ctx.font = fontSpec;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const depthLayers = 7;
  const stepX = proj.isWide ? 0.45 : 0.35;
  const stepY = proj.isWide ? 1.45 : 1.15;

  for (let layer = depthLayers; layer >= 1; layer--) {
    const ox = digitX + layer * stepX;
    const oy = digitY + layer * stepY;
    ctx.save();
    if (layer === depthLayers) {
      ctx.shadowColor = pal.digitShadow;
      ctx.shadowBlur = proj.isWide ? 16 : 12;
      ctx.shadowOffsetY = 6;
    }
    ctx.fillStyle = pal.digitDepthColors[depthLayers - layer] || pal.digitDepthColors[0];
    ctx.fillText(scoreText, ox, oy);
    ctx.restore();
  }

  // Лицевая грань цифр
  const faceGrad = ctx.createLinearGradient(digitX, digitY - fontSize * 0.52, digitX, digitY + fontSize * 0.48);
  faceGrad.addColorStop(0, pal.digitFaceStops[0]);
  faceGrad.addColorStop(0.55, pal.digitFaceStops[1]);
  faceGrad.addColorStop(1, pal.digitFaceStops[2]);
  ctx.fillStyle = faceGrad;
  ctx.fillText(scoreText, digitX, digitY);

  ctx.lineWidth = proj.isWide ? 1.5 : 1.2;
  ctx.strokeStyle = pal.digitStroke;
  ctx.strokeText(scoreText, digitX, digitY);

  // Верхний спекулярный блик по контуру цифр
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, digitY - fontSize * 0.6, proj.w, fontSize * 0.34);
  ctx.clip();
  ctx.strokeStyle = pal.digitSpecular;
  ctx.lineWidth = 1.6;
  ctx.strokeText(scoreText, digitX, digitY - 0.8);
  ctx.restore();
  ctx.restore();

  // 3. Чёткая статусная подпись прямо под 3D-цифрами
  const subFontSize = proj.isWide ? Math.round(proj.h * 0.082) : Math.round(proj.h * 0.056);
  const pillY = digitY + fontSize * 0.54 + subFontSize * 0.62;
  ctx.save();
  ctx.font = `800 ${subFontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textW = ctx.measureText(modeText).width;
  const padX = proj.isWide ? 18 : 14;
  const pillW = textW + padX * 2;
  const pillH = Math.round(subFontSize * 1.62);
  const pillX = digitX - pillW * 0.5;
  const pillTop = pillY - pillH * 0.5;
  const rad = pillH * 0.5;

  ctx.beginPath();
  ctx.moveTo(pillX + rad, pillTop);
  ctx.lineTo(pillX + pillW - rad, pillTop);
  ctx.quadraticCurveTo(pillX + pillW, pillTop, pillX + pillW, pillTop + rad);
  ctx.quadraticCurveTo(pillX + pillW, pillTop + pillH, pillX + pillW - rad, pillTop + pillH);
  ctx.lineTo(pillX + rad, pillTop + pillH);
  ctx.quadraticCurveTo(pillX, pillTop + pillH, pillX, pillTop + rad);
  ctx.quadraticCurveTo(pillX, pillTop, pillX + rad, pillTop);
  ctx.closePath();

  ctx.fillStyle = pal.pillBg;
  ctx.fill();
  ctx.strokeStyle = modeTone === 'pinned' ? 'rgba(251, 191, 36, 0.72)' : pal.pillBorder;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = modeTone === 'pinned'
    ? pal.pillTextPinned
    : (modeTone === 'scrub' ? pal.pillTextScrub : pal.pillTextDefault);
  ctx.fillText(modeText, digitX, pillY + 0.5);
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
    const h = canvas.height || 304;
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

    // 1. Очищаем холст и рисуем закэшированный 3D-стол
    const staticDial = _ensureHeroSonarStaticDial(w, h, theme);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(staticDial, 0, 0);

    // 2. Все плоскостные элементы сонара строго внутри клиппинга стеклянной поверхности стола
    const activeFishBeacons = [];
    ctx.save();
    proj.defineTablePath(ctx, 0);
    ctx.clip();

    // 2a. Сегментированная дуга процента клёва по периметру стола (цвета по порогам)
    _drawSegmentedScoreArc(ctx, proj, activeDrawScore, theme, pal);

    // 2b. Расходящиеся концентрические импульсные волны из центра стола
    _drawPulseWaves(ctx, proj, _heroSonarPulsePhase, pal);

    // 2c. Вращающийся луч сонара с полупрозрачным шлейфом на наклонной плоскости
    _drawSweepBeam(ctx, proj, _heroSonarSweepAngle, pal);

    // 2d. Мягкое зеркальное отражение цифр на стеклянной поверхности стола
    const reflFontSize = proj.isWide ? Math.round(h * 0.335) : Math.round(h * 0.215);
    const reflY = proj.isWide ? proj.center.y + h * 0.08 : proj.center.y + h * 0.05;
    ctx.save();
    ctx.translate(proj.cx, reflY);
    ctx.scale(1, -0.42);
    ctx.font = `900 ${reflFontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.digitReflection;
    ctx.fillText(scoreText, 0, 0);
    ctx.restore();

    // 2e. Цели-рыбы на наклонной плоскости стола
    const appearScale = _heroSonarReloadStartMs > 0 ? Math.max(0.15, buildProgress) : 1;
    for (let i = 0; i < _heroSonarBlips.length; i++) {
      const b = _heroSonarBlips[i];
      const radNorm = b.dist * 0.78 * (0.4 + 0.6 * appearScale);
      const pt = proj.projectTablePoint(Math.cos(b.ang) * radNorm, Math.sin(b.ang) * radNorm);
      let diff = (_heroSonarSweepAngle - b.ang) % (Math.PI * 2);
      if (diff < 0) diff += Math.PI * 2;
      const glow = diff < 1.35 ? (1 - diff / 1.35) : 0.14;
      const fishAlpha = Math.min(0.95, (0.28 + glow * 0.67) * appearScale);
      const sz = b.size * pt.scale * (proj.isWide ? 1.05 : 0.85);

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 * sz, 5.2 * sz, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${pal.fishRgb}, ${(fishAlpha * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = `rgba(${pal.fishRgb}, ${fishAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(-1.4 * sz, 0, 5.6 * sz, 2.2 * sz, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3.6 * sz, 0);
      ctx.lineTo(7.4 * sz, -2.4 * sz);
      ctx.lineTo(7.4 * sz, 2.4 * sz);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (glow > 0.18) {
        activeFishBeacons.push({ x: pt.x, y: pt.y, glow, scale: pt.scale, size: b.size });
      }
    }

    ctx.restore();

    // 3. Голографические вертикальные стойки-маячки, поднимающиеся над столом при проходе луча
    for (let i = 0; i < activeFishBeacons.length; i++) {
      const fb = activeFishBeacons[i];
      const stemH = Math.min(fb.y - 10, (12 + 24 * fb.glow) * fb.size * fb.scale);
      if (stemH <= 3) continue;
      const tipY = fb.y - stemH;

      const stemGrad = ctx.createLinearGradient(fb.x, fb.y, fb.x, tipY);
      stemGrad.addColorStop(0, `rgba(${pal.fishRgb}, 0.08)`);
      stemGrad.addColorStop(1, `rgba(${pal.fishRgb}, ${(0.45 + 0.5 * fb.glow).toFixed(2)})`);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fb.x, fb.y);
      ctx.lineTo(fb.x, tipY);
      ctx.strokeStyle = stemGrad;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(fb.x, tipY, (2.4 + 1.8 * fb.glow) * fb.scale, 0, Math.PI * 2);
      ctx.fillStyle = pal.beaconCore;
      ctx.shadowColor = pal.beaconHalo;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();
    }

    // 4. Парящие 3D-цифры процента клёва и статусная подпись над столом
    _drawFloating3DDigitsAndPill(ctx, proj, scoreText, _heroSonarModeText, _heroSonarModeTone, pal);

    // Синхронизируем скрытые DOM-узлы для скринридеров и автотестов
    _setHeroSonarPctNodesText(scoreText, pal.domPctColor);

    _heroSonarAnimId = requestAnimationFrame(drawFrame);
  };

  _heroSonarAnimId = requestAnimationFrame(drawFrame);
}
