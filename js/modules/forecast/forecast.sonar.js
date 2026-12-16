/**
 * @file forecast.sonar.js
 * @description Интерактивный живой радар/сонар клёва (Canvas 60 FPS, scrub по графику и Pin-Hour).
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
let _heroSonarTargetScore = 75;
let _heroSonarBlips = [];
let _heroSonarStaticCanvas = null;
let _heroSonarStaticKey = '';
let _heroSonarLastFrameMs = 0;


function _rebuildHeroSonarBlips(scorePct) {
  const sc = Math.max(0, Math.min(100, Number(scorePct) || 50));
  const count = Math.max(2, Math.min(14, Math.round((sc / 100) * 13)));
  const arr = [];
  for (let i = 0; i < count; i++) {
    const ang = ((i * 137.5 + 24) % 360) * (Math.PI / 180);
    const dist = 0.26 + ((i * 0.618) % 1) * 0.50;
    const depthM = (2.2 + ((i * 2.1) % 7.4)).toFixed(1);
    arr.push({ ang, dist, depthM, size: i % 3 === 0 ? 1.15 : 0.92 });
  }
  _heroSonarBlips = arr;
}

let _heroSonarDisplayScore = 0;
let _heroSonarReloadStartMs = 0;
let _heroSonarReloadFromScore = 0;
let _heroSonarScrubOverrideScore = null;
let _heroSonarPrevTickMs = 0;
let _lastSonarContextKey = '';
let _pinnedHourIdx = null;
let _pinnedHourScore = null;

function _setHeroSonarPctNodesText(text, color = null) {
  if (typeof document === 'undefined') return;
  const pctTextEl = document.getElementById('bentoHeroSonarPctText');
  const pctValEl = document.getElementById('bentoHeroSonarPctVal');
  if (pctTextEl) {
    pctTextEl.textContent = text;
    if (color) pctTextEl.style.color = color;
    if (pctValEl && color) pctValEl.style.color = color;
  } else if (pctValEl) {
    pctValEl.textContent = text;
    if (color) pctValEl.style.color = color;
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
  const subEl = typeof document !== 'undefined' ? document.getElementById('bentoHeroSonarModeSub') : null;
  if (subEl) {
    const baseHourLabel = hourNum !== null && Number.isFinite(Number(hourNum)) ? 'Час ' + String(hourNum).padStart(2, '0') + ':00' : 'По часам';
    const pinnedActive = isPinned || (_pinnedHourIdx !== null && Number(hourNum) === _pinnedHourIdx);
    subEl.textContent = pinnedActive ? `${baseHourLabel} • Зафиксирован` : baseHourLabel;
    subEl.style.color = pinnedActive ? '#fbbf24' : 'var(--accent)';
  }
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
  const subEl = typeof document !== 'undefined' ? document.getElementById('bentoHeroSonarModeSub') : null;
  if (subEl) {
    subEl.textContent = 'Средний пик';
    subEl.style.color = 'var(--muted)';
  }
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
      const modeSubNode = typeof document !== 'undefined' ? document.getElementById('bentoHeroSonarModeSub') : null;
      if (modeSubNode) {
        modeSubNode.textContent = 'Средний пик';
        modeSubNode.style.color = 'var(--muted)';
      }
    }
  }, 620);
}

function _ensureHeroSonarStaticDial(w, h, theme) {
  const key = `${w}x${h}_base_${theme}`;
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
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(cx, cy) - 14;
  const isLight = theme === 'light';
  const isContrast = theme === 'contrast';

  ctx.clearRect(0, 0, w, h);

  // 1. Фон радара
  const bgGrad = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R);
  if (isLight) {
    bgGrad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
    bgGrad.addColorStop(1, 'rgba(186, 230, 253, 0.72)');
  } else if (isContrast) {
    bgGrad.addColorStop(0, 'rgba(18, 16, 8, 0.96)');
    bgGrad.addColorStop(1, 'rgba(5, 8, 14, 0.98)');
  } else {
    bgGrad.addColorStop(0, 'rgba(12, 34, 58, 0.92)');
    bgGrad.addColorStop(1, 'rgba(6, 17, 32, 0.96)');
  }
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  // 2. Концентрические кольца и перекрестие
  const ringStroke = isLight
    ? 'rgba(2, 132, 199, 0.25)'
    : (isContrast ? 'rgba(245, 158, 11, 0.30)' : 'rgba(56, 189, 248, 0.24)');
  ctx.strokeStyle = ringStroke;
  ctx.lineWidth = 1.4;
  [0.32, 0.56, 0.78, 0.98].forEach(f => {
    ctx.beginPath();
    ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.beginPath();
  ctx.moveTo(cx - R * 0.95, cy);
  ctx.lineTo(cx + R * 0.95, cy);
  ctx.moveTo(cx, cy - R * 0.95);
  ctx.lineTo(cx, cy + R * 0.95);
  ctx.stroke();

  // 72 деления азимутальной шкалы (рендерятся 1 раз в буфер!)
  for (let d = 0; d < 360; d += 5) {
    const rad = (d - 90) * (Math.PI / 180);
    const isMajor = d % 30 === 0;
    const r1 = R * (isMajor ? 0.91 : 0.945);
    const r2 = R * 0.98;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.lineTo(cx + Math.cos(rad) * r2, cy + Math.sin(rad) * r2);
    ctx.strokeStyle = isMajor
      ? (isLight ? 'rgba(2, 132, 199, 0.62)' : (isContrast ? 'rgba(251, 191, 36, 0.72)' : 'rgba(56, 189, 248, 0.65)'))
      : ringStroke;
    ctx.lineWidth = isMajor ? 2.2 : 1.1;
    ctx.stroke();
  }

  // 3. Фоновая дорожка под градиентную шкалу клёва
  const trackR = R * 0.855;
  ctx.beginPath();
  ctx.arc(cx, cy, trackR, 0, Math.PI * 2);
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 13;
  ctx.stroke();

  return off;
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
    const col = theme === 'light' ? '#0F172A' : (theme === 'contrast' ? '#FBBF24' : '#F8FAFC');
    _setHeroSonarPctNodesText(`${sc}%`, col);
  }
  const subEl = document.getElementById('bentoHeroSonarModeSub');
  if (subEl && _heroSonarScrubOverrideScore === null && _pinnedHourIdx === null) {
    subEl.textContent = 'Средний пик';
    subEl.style.color = 'var(--muted)';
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
    // Автономная частота ~42 FPS (24 мс) с расчётом реального dt, чтобы радар работал автономно и быстрее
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
    const w = canvas.width || 472;
    const h = canvas.height || 472;
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(cx, cy) - 14;
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    const isLight = theme === 'light';
    const isContrast = theme === 'contrast';

    // Вычисляем текущий отображаемый процент клёва (с учётом скраббинга по графику или анимации перезагрузки радара)
    let buildProgress = 1;
    if (_heroSonarScrubOverrideScore !== null) {
      _heroSonarDisplayScore += (_heroSonarScrubOverrideScore - _heroSonarDisplayScore) * 0.48;
      if (Math.abs(_heroSonarScrubOverrideScore - _heroSonarDisplayScore) < 0.4) {
        _heroSonarDisplayScore = _heroSonarScrubOverrideScore;
      }
    } else if (_heroSonarReloadStartMs > 0) {
      const elapsed = Math.max(0, nowMs - _heroSonarReloadStartMs);
      const dur = 1150; // 1150ms easeOutQuint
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

    // 1. Копируем закэшированный базовый циферблат
    const staticDial = _ensureHeroSonarStaticDial(w, h, theme);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(staticDial, 0, 0);

    // 1.5. Динамическая дуга процента клёва (плавно строится при выборе рыбы/дня и перестраивается при скраббинге по графику)
    const trackR = R * 0.855;
    const startAng = -Math.PI / 2;
    const endAng = startAng + (Math.PI * 2) * (activeDrawScore / 100);
    if (activeDrawScore > 0.5) {
      const scaleGrad = ctx.createLinearGradient(cx - trackR, cy + trackR, cx + trackR, cy - trackR);
      if (isContrast) {
        scaleGrad.addColorStop(0, 'rgba(245, 158, 11, 0.52)');
        scaleGrad.addColorStop(0.6, 'rgba(251, 191, 36, 0.62)');
        scaleGrad.addColorStop(1, 'rgba(16, 185, 129, 0.66)');
      } else if (isLight) {
        scaleGrad.addColorStop(0, 'rgba(2, 132, 199, 0.48)');
        scaleGrad.addColorStop(0.55, 'rgba(14, 165, 233, 0.56)');
        scaleGrad.addColorStop(1, 'rgba(16, 185, 129, 0.62)');
      } else {
        scaleGrad.addColorStop(0, 'rgba(14, 165, 233, 0.48)');
        scaleGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.58)');
        scaleGrad.addColorStop(1, 'rgba(16, 185, 129, 0.65)');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, trackR, startAng, endAng, false);
      ctx.strokeStyle = scaleGrad;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // 2. Автономный вращающийся луч сонара (ускоренный до 1.25 рад/с + импульс при перестроении)
    const speedBoost = _heroSonarReloadStartMs > 0 ? 1.85 : (_heroSonarScrubOverrideScore !== null ? 1.35 : 1.0);
    _heroSonarSweepAngle = (_heroSonarSweepAngle + dtSec * 1.25 * speedBoost) % (Math.PI * 2);
    const sweepSteps = 14;
    const sweepSpan = 0.68;
    for (let s = 0; s < sweepSteps; s++) {
      const frac = s / sweepSteps;
      const a0 = _heroSonarSweepAngle - frac * sweepSpan;
      const a1 = _heroSonarSweepAngle - ((s + 1) / sweepSteps) * sweepSpan;
      const alpha = (1 - frac) * (isLight ? 0.20 : 0.26);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R * 0.78, a1, a0);
      ctx.closePath();
      ctx.fillStyle = isContrast
        ? `rgba(245, 158, 11, ${alpha.toFixed(3)})`
        : (isLight ? `rgba(2, 132, 199, ${alpha.toFixed(3)})` : `rgba(56, 189, 248, ${alpha.toFixed(3)})`);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(_heroSonarSweepAngle) * (R * 0.79), cy + Math.sin(_heroSonarSweepAngle) * (R * 0.79));
    ctx.strokeStyle = isContrast ? 'rgba(251, 191, 36, 0.90)' : (isLight ? 'rgba(2, 132, 199, 0.88)' : 'rgba(125, 211, 252, 0.92)');
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 3. Силуэты рыб на радаре (с плавным появлением при перестроении радара)
    for (let i = 0; i < _heroSonarBlips.length; i++) {
      const b = _heroSonarBlips[i];
      const appearScale = _heroSonarReloadStartMs > 0 ? Math.max(0.15, buildProgress) : 1;
      const bx = cx + Math.cos(b.ang) * (R * b.dist * (0.4 + 0.6 * appearScale));
      const by = cy + Math.sin(b.ang) * (R * b.dist * (0.4 + 0.6 * appearScale));
      let diff = (_heroSonarSweepAngle - b.ang) % (Math.PI * 2);
      if (diff < 0) diff += Math.PI * 2;
      const glow = diff < 1.35 ? (1 - diff / 1.35) : 0.18;
      const fishAlpha = Math.min(0.95, (0.30 + glow * 0.65) * appearScale);

      ctx.save();
      ctx.translate(bx, by);
      ctx.beginPath();
      ctx.arc(0, 0, 11 * b.size * appearScale, 0, Math.PI * 2);
      ctx.strokeStyle = isContrast
        ? `rgba(251, 191, 36, ${(fishAlpha * 0.55).toFixed(2)})`
        : (isLight ? `rgba(2, 132, 199, ${(fishAlpha * 0.55).toFixed(2)})` : `rgba(56, 189, 248, ${(fishAlpha * 0.55).toFixed(2)})`);
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = isContrast
        ? `rgba(251, 191, 36, ${fishAlpha.toFixed(2)})`
        : (isLight ? `rgba(2, 132, 199, ${fishAlpha.toFixed(2)})` : `rgba(56, 189, 248, ${fishAlpha.toFixed(2)})`);
      ctx.beginPath();
      ctx.ellipse(-1.5, 0, 6.2 * b.size, 2.8 * b.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4.0 * b.size, 0);
      ctx.lineTo(8.2 * b.size, -3.2 * b.size);
      ctx.lineTo(8.2 * b.size, 3.2 * b.size);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 4. Центральный медальон под процент клёва
    const centerR = R * 0.39;
    ctx.beginPath();
    ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
    ctx.fillStyle = isLight
      ? 'rgba(255, 255, 255, 0.88)'
      : (isContrast ? 'rgba(0, 0, 0, 0.88)' : 'rgba(11, 23, 42, 0.84)');
    ctx.fill();
    ctx.strokeStyle = isLight
      ? 'rgba(2, 132, 199, 0.38)'
      : (isContrast ? 'rgba(245, 158, 11, 0.52)' : 'rgba(56, 189, 248, 0.38)');
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const pctCol = isLight ? '#0F172A' : (isContrast ? '#FBBF24' : '#F8FAFC');
    _setHeroSonarPctNodesText(`${Math.round(activeDrawScore)}%`, pctCol);

    _heroSonarAnimId = requestAnimationFrame(drawFrame);
  };

  _heroSonarAnimId = requestAnimationFrame(drawFrame);
}

