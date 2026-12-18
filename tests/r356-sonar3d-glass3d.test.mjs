import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadSonarModule() {
  const src = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.sonar.js'), 'utf8');
  const stripped = src
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/\bexport\s+function\s+/g, 'function ')
    .replace(/\bexport\s+const\s+/g, 'const ');

  const fakeNodes = new Map();
  const makeNode = (id) => ({
    id,
    textContent: '',
    style: {},
    width: 760,
    height: 304,
    isConnected: true,
    getContext() {
      return mockCtx;
    },
  });

  const drawCalls = [];
  const mockCtx = {
    clearRect: (...a) => drawCalls.push(['clearRect', ...a]),
    fillRect: () => {},
    strokeRect: () => {},
    drawImage: (...a) => drawCalls.push(['drawImage', ...a]),
    save: () => drawCalls.push(['save']),
    restore: () => drawCalls.push(['restore']),
    clip: () => drawCalls.push(['clip']),
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    roundRect: () => {},
    fill: () => drawCalls.push(['fill']),
    stroke: () => drawCalls.push(['stroke']),
    fillText: (t) => drawCalls.push(['fillText', String(t)]),
    strokeText: (t) => drawCalls.push(['strokeText', String(t)]),
    measureText: (t) => ({ width: String(t).length * 14 }),
    translate: () => {},
    scale: (x, y) => drawCalls.push(['scale', x, y]),
    rotate: () => {},
    setLineDash: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };

  let curTheme = 'dark';
  let rafCb = null;
  const document = {
    hidden: false,
    documentElement: {
      getAttribute: (k) => (k === 'data-theme' ? curTheme : null),
    },
    getElementById: (id) => {
      if (!fakeNodes.has(id)) fakeNodes.set(id, makeNode(id));
      return fakeNodes.get(id);
    },
    createElement: (tag) => {
      if (tag === 'canvas') {
        return { width: 0, height: 0, getContext: () => mockCtx };
      }
      return { style: {} };
    },
    querySelector: () => null,
  };

  const sandbox = {
    store: { getState: () => ({ route: 'forecast' }) },
    flashHighlightElement: () => {},
    clampHour: (h) => Math.max(0, Math.min(23, Number(h) || 0)),
    document,
    window: {},
    performance: { now: () => 1000 },
    requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
    cancelAnimationFrame: () => { rafCb = null; },
    setTimeout,
    clearTimeout,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Date,
    __setTheme: (t) => { curTheme = t; },
    __runFrame: (ms) => { if (rafCb) rafCb(ms); },
    __drawCalls: drawCalls,
    __fakeNodes: fakeNodes,
  };

  vm.runInNewContext(
    stripped + '\nthis.__exports = { initOrUpdateHeroSonarCanvas, setHeroSonarScrubScore, clearHeroSonarScrubScore, setPinnedHourIdx, getPinnedHourIdx, _getScoreThresholdColors, _getThemePalette };',
    sandbox
  );
  return sandbox;
}

test('r356: Compact rectangular 3D sonar table layout, clipping, and pure 2D Canvas engine', () => {
  const mobileUi = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.mobile-ui.js'), 'utf8');
  const sonarJs = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.sonar.js'), 'utf8');

  // 1. Mobile UI layout & bleed clipping
  assert.ok(mobileUi.includes('id="bentoSwipeHeroCard"'), '#bentoSwipeHeroCard must exist');
  assert.ok(mobileUi.includes('overflow:hidden;'), '#bentoSwipeHeroCard must set overflow:hidden');
  assert.ok(mobileUi.includes('width:100%;height:184px;margin:-6px 0 -4px;'), 'Sonar stage must have sculpted 3D 164px height with clean horizontal framing');
  assert.ok(mobileUi.includes('klev-wave-glow-outer') && mobileUi.includes('03:00') && mobileUi.includes('21:00'), 'Hourly chart must render soft dual glow and 3-hour ticks 00:00..24:00');
  assert.ok(sonarJs.includes('_drawCornerArmorBracket') && sonarJs.includes('_drawGlowingScoreArc'), 'Sonar must render sculpted 3D corner armor brackets and smooth glowing score arc');
  assert.ok(!mobileUi.includes('id="bentoHeroSonarCanvas" width="472" height="472"'), 'Old 472x472 circular canvas must be replaced on mobile');
  assert.ok(mobileUi.includes('setHeroSonarScrubScore('), 'updateMobileSelectedHourInPlace must sync sonar on scrub');

  // 2. Pure 2D Canvas, zero Three.js/WebGL, offscreen cache
  assert.ok(!/THREE|WebGLRenderingContext|getContext\(['"]webgl/i.test(sonarJs), 'Sonar must be pure 2D Canvas without Three.js or WebGL');
  assert.ok(sonarJs.includes('_ensureHeroSonarStaticDial'), 'Sonar must use offscreen static dial cache');
  assert.ok(sonarJs.includes('ctx.clip()'), 'Sonar must clip table graphics to trapezoid path');
  assert.ok(sonarJs.includes('document.hidden || (curRoute && curRoute !== \'forecast\')'), 'rAF must pause when hidden or off forecast tab');

  // 3. Runtime render check across all 3 themes and 4 score thresholds
  const env = loadSonarModule();
  let frameMs = 1050;
  for (const theme of ['dark', 'light', 'contrast']) {
    env.__setTheme(theme);
    const pal = env.__exports._getThemePalette(theme);
    assert.ok(pal && Array.isArray(pal.surfaceStops) && Array.isArray(pal.digitFaceStops) && pal.digitDepthColors.length >= 6, `Theme palette must exist for ${theme}`);
    for (const sc of [15, 38, 62, 85]) {
      const thCol = env.__exports._getScoreThresholdColors(sc, theme);
      assert.ok(thCol && thCol.primary && thCol.bright && thCol.glow, `Threshold colors must resolve for ${sc}% in ${theme}`);
    }
    env.__drawCalls.length = 0;
    env.__exports.initOrUpdateHeroSonarCanvas(78, false);
    frameMs += 50;
    env.__runFrame(frameMs);
    assert.ok(env.__drawCalls.some((c) => c[0] === 'clip'), `Frame in ${theme} must clip to table surface`);
    assert.ok(env.__drawCalls.some((c) => c[0] === 'scale' && c[2] < 0), `Frame in ${theme} must render mirror reflection`);
    assert.ok(env.__drawCalls.some((c) => c[0] === 'fillText' && c[1] === '78%'), `Frame in ${theme} must draw 3D percentage digits`);
  }
});

test('r356: Unified volumetric 3D Liquid Glass tokens, mobile conflict fix, and full matte disable', () => {
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const coreCss = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');

  // 1. Mobile conflict removed for top-level cards, preserved for nested elements
  assert.ok(
    !compCss.includes('html:not([data-desktop-web="1"]) .card,\nhtml:not([data-desktop-web="1"]) .bento-card,'),
    'components.css must not strip backdrop-filter from top-level .card/.bento-card on mobile'
  );
  assert.ok(
    !coreCss.includes('html:not([data-desktop-web="1"]) .card,\nhtml:not([data-desktop-web="1"]) .bento-card,'),
    'app-core.css must not strip backdrop-filter from top-level .card/.bento-card on mobile'
  );
  assert.ok(
    compCss.includes('html:not([data-desktop-web="1"]) .fish-card') &&
    compCss.includes('backdrop-filter: none !important;'),
    'Nested/mass inner elements must keep backdrop-filter: none !important for 60 FPS'
  );

  // 2. All 7 unified 3D glass tokens + backdrop filter in all 3 themes
  const requiredTokens = [
    '--glass-bg:',
    '--glass-bg-inner:',
    '--glass-rim-top:',
    '--glass-rim-bot:',
    '--glass-border-grad:',
    '--glass-shadow-inset:',
    '--glass-shadow-drop:',
    '--glass-backdrop-filter:',
  ];
  for (const tok of requiredTokens) {
    const coreCount = coreCss.split(tok).length - 1;
    const compCount = compCss.split(tok).length - 1;
    assert.ok(coreCount >= 3, `app-core.css must define ${tok} for dark, light, contrast (found ${coreCount})`);
    assert.ok(compCount >= 3, `components.css must define ${tok} for dark, light, contrast (found ${compCount})`);
  }
  assert.ok(coreCss.includes('blur(16px) saturate(175%) brightness(1.06)'), 'dark/contrast must use brightness(1.06)');
  assert.ok(coreCss.includes('blur(16px) saturate(175%) brightness(1.02)'), 'light theme must use brightness(1.02) without washout');

  // 3. Full Tactile matte disable when html[data-liquid-glass="0"]
  assert.ok(compCss.includes('html[data-liquid-glass="0"] .card') && compCss.includes('html[data-liquid-glass="0"] .bottom-nav'), 'components.css must disable glass when data-liquid-glass="0"');
  assert.ok(coreCss.includes('html[data-liquid-glass="0"] .card') && coreCss.includes('html[data-liquid-glass="0"] .bento-card'), 'app-core.css must disable glass when data-liquid-glass="0"');

  // 4. Zero emojis in all 4 touched files
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  for (const rel of [
    'js/modules/forecast/forecast.sonar.js',
    'js/modules/forecast/forecast.mobile-ui.js',
    'css/components.css',
    'css/app-core.css',
  ]) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!emojiRe.test(txt), `${rel} must contain 0 emojis`);
  }
});

test('r357: Inactive fish pills contrast/glass fix and amber-gold contrast wave chart', () => {
  const appCore = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  assert.ok(appCore.includes('--wave-fill-top: rgba(245, 158, 11, 0.34);'), 'Contrast theme hourly wave fill must be warm amber-gold');
  assert.ok(appCore.includes('#bentoFishHorizStrip .w-chip:not(.active)'), 'app-core.css must style inactive fish pills explicitly');
  assert.ok(compCss.includes('#bentoFishHorizStrip .w-chip:not(.active)'), 'components.css must style inactive fish pills explicitly');
  assert.ok(appCore.includes('overflow: hidden !important;'), 'r365: sonar stage clips cleanly inside hero card border');
});

test('r358: Larger translucent 3D glass sonar, foreground-only fish, zero canvas caption, and GPU-composited fish pills', () => {
  const appCore = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const mobileUi = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.mobile-ui.js'), 'utf8');
  const sonarJs = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.sonar.js'), 'utf8');
  assert.ok(appCore.includes('backdrop-filter: blur(12px) saturate(160%) !important;') && appCore.includes('transform: translate3d(0, 0, 0) !important;'), 'app-core.css must restore GPU compositing + blur on top-level fish pills');
  assert.ok(compCss.includes('backdrop-filter: blur(12px) saturate(160%) !important;'), 'components.css must restore GPU compositing + blur on top-level fish pills');
  assert.ok(mobileUi.includes('opacity:0.99;font-weight:700;color:inherit;'), 'mobile-ui.js fish chip name span must have stacking layer');
  assert.ok(sonarJs.includes('table3d_r358_'), 'sonar.js must use r358 translucent 3D glass cache key');
  assert.ok(sonarJs.includes('_sampleRandomSonarFishPos') && sonarJs.includes('Math.ceil(sc / 5)'), 'r365: sonar.js uses dynamic scattered fish targets by score percentage');
});
