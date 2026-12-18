/* ==========================================================================
   KlevPro 2.0: Glass Lab r361 - Exact APK Forecast Clone + Real 3D Refraction
   File: js/ui/glass-lab-screen.js
   - Exact replica of the first APK screen "Прогноз" inside KlevPro SPA
   - Real Convex Squircle SDF <feDisplacementMap> sized per glass element
   - Cloned viewport-aligned .gl-refract-bg layers (zero nested backdrop-filter)
   - Foreground-only fish blips on 3D glass sonar table, zero canvas captions
   - 6 dynamic KlevPro scenes + 3 themes + full Tactile Matte toggle
   - Strictly beta-gated in-app overlay; Android Back / Escape supported
   ========================================================================== */

const SCENES = {
  summer_day: {
    id: 'summer_day',
    label: 'Ясный летний день',
    location: 'Карелия • Пт, 18 июн',
    meta: '09:00 • 758 мм • +21.4°C • ЮЗ 2.1 м/с',
    sun: 'Восход 03:42 • Закат 22:18',
    photo: 'assets/backdrops/karelia_northwest_summer_day.webp',
    fallback: 'assets/backdrops/karelia_northwest.jpg',
    photoFilter: 'brightness(1.02) saturate(1.16) contrast(1.04)',
    atmo: 'radial-gradient(ellipse at 50% 18%, rgba(56, 189, 248, 0.14) 0%, rgba(8, 22, 42, 0.22) 100%)'
  },
  overcast: {
    id: 'overcast',
    label: 'Пасмурная погода',
    location: 'Рыбинское • Сб, 19 сен',
    meta: '12:00 • 749 мм • +11.2°C • С 3.4 м/с',
    sun: 'Восход 06:18 • Закат 18:42',
    photo: 'assets/backdrops/central_golden_ring.jpg',
    fallback: 'assets/backdrops/central_golden_ring_summer_day.webp',
    photoFilter: 'brightness(0.84) saturate(0.56) contrast(1.02)',
    atmo: 'linear-gradient(180deg, rgba(100, 116, 139, 0.28) 0%, rgba(15, 23, 42, 0.42) 100%)'
  },
  rainy: {
    id: 'rainy',
    label: 'Дождливая погода',
    location: 'р. Чусовая • Вс, 11 окт',
    meta: '14:00 • 741 мм • +7.8°C • З 4.2 м/с',
    sun: 'Восход 07:34 • Закат 18:05',
    photo: 'assets/backdrops/ural_kama.jpg',
    fallback: 'assets/backdrops/ural_kama_dawn_dusk.webp',
    photoFilter: 'brightness(0.70) saturate(0.78) contrast(1.12)',
    atmo: 'radial-gradient(ellipse at 50% 14%, rgba(56, 189, 248, 0.16) 0%, rgba(4, 10, 22, 0.56) 100%)'
  },
  winter_day: {
    id: 'winter_day',
    label: 'Зимний день',
    location: 'Байкал • Пт, 18 дек',
    meta: '11:00 • 768 мм • -14.2°C • СВ 1.0 м/с',
    sun: 'Восход 08:52 • Закат 16:40',
    photo: 'assets/backdrops/baikal_east_siberia_summer_day.webp',
    fallback: 'assets/backdrops/north_arctic.jpg',
    photoFilter: 'brightness(1.30) saturate(0.45) contrast(0.96)',
    atmo: 'linear-gradient(180deg, rgba(224, 242, 254, 0.48) 0%, rgba(186, 220, 248, 0.30) 100%)'
  },
  winter_night: {
    id: 'winter_night',
    label: 'Зимняя ночь',
    location: 'Седе-Яха • Пт, 18 дек',
    meta: '07:00 • 757 мм • -22.7°C • СЗ 0.1 м/с',
    sun: 'Восход 10:27 • Закат 13:11',
    photo: 'assets/backdrops/north_arctic_winter_night.webp',
    fallback: 'assets/backdrops/north_arctic.jpg',
    photoFilter: 'brightness(0.92) saturate(1.18) contrast(1.06)',
    atmo: 'radial-gradient(ellipse at 50% 18%, rgba(16, 185, 129, 0.10) 0%, rgba(2, 8, 20, 0.42) 100%)'
  },
  autumn_sunset: {
    id: 'autumn_sunset',
    label: 'Осенний закат',
    location: 'Ахтуба • Пт, 24 окт',
    meta: '17:00 • 755 мм • +8.4°C • Ю 1.8 м/с',
    sun: 'Восход 07:12 • Закат 17:48',
    photo: 'assets/backdrops/lower_volga_caspian_dawn_dusk.webp',
    fallback: 'assets/backdrops/lower_volga_caspian.jpg',
    photoFilter: 'brightness(0.96) saturate(1.30) contrast(1.05)',
    atmo: 'radial-gradient(ellipse at 50% 24%, rgba(245, 158, 11, 0.22) 0%, rgba(12, 8, 22, 0.42) 100%)'
  }
};

const FISH_LIST = [
  { id: 'burbot', name: 'Налим', pct: 66, morning: 72, evening: 58, curve: [28, 34, 42, 55, 68, 74, 62, 50, 44, 58, 66, 54, 40] },
  { id: 'pike', name: 'Щука', pct: 43, morning: 47, evening: 30, curve: [18, 18, 18, 20, 22, 58, 56, 26, 20, 18, 18, 18, 18] },
  { id: 'perch', name: 'Окунь', pct: 52, morning: 61, evening: 39, curve: [14, 16, 22, 34, 52, 64, 58, 42, 38, 34, 24, 16, 12] },
  { id: 'grayling', name: 'Хариус', pct: 38, morning: 44, evening: 31, curve: [12, 14, 18, 28, 42, 46, 38, 30, 28, 26, 20, 14, 12] }
];

const FISH_SVG = {
  pike: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#84a96c"/><stop offset="55%" stop-color="#4d6e3f"/><stop offset="100%" stop-color="#dce4c8"/></linearGradient></defs><path d="M12 24 C24 14, 58 11, 86 18 L108 10 L101 24 L108 38 L86 30 C58 37, 26 35, 12 24 Z" fill="url(#g)" stroke="#e4ecd2" stroke-opacity="0.6" stroke-width="1.2"/><circle cx="24" cy="22" r="2.6" fill="#fef08a"/><circle cx="23.5" cy="22" r="1.3" fill="#0f172a"/></svg>'
  ),
  burbot: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8a7654"/><stop offset="55%" stop-color="#534633"/><stop offset="100%" stop-color="#c2b28d"/></linearGradient></defs><path d="M12 25 C22 14, 52 13, 84 18 C98 20, 108 21, 111 25 C108 30, 96 31, 82 32 C52 35, 24 35, 12 25 Z" fill="url(#b)" stroke="#e2d5b8" stroke-opacity="0.55" stroke-width="1.2"/><circle cx="22" cy="22" r="2.5" fill="#fde68a"/><circle cx="21.5" cy="22" r="1.2" fill="#0f172a"/></svg>'
  ),
  perch: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48"><defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5d8a52"/><stop offset="55%" stop-color="#8eb060"/><stop offset="100%" stop-color="#ece3b4"/></linearGradient></defs><path d="M16 25 C28 11, 60 10, 86 20 L106 12 L100 24 L106 36 L86 28 C60 38, 28 37, 16 25 Z" fill="url(#p)" stroke="#eef2d0" stroke-opacity="0.6" stroke-width="1.2"/><path d="M40 34 L50 42 L55 34 Z" fill="#ef4444" opacity="0.9"/><circle cx="26" cy="22" r="2.7" fill="#fde047"/><circle cx="25.5" cy="22" r="1.3" fill="#0f172a"/></svg>'
  ),
  grayling: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48"><defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#94a3b8"/><stop offset="55%" stop-color="#64748b"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient></defs><path d="M14 25 C28 14, 58 13, 86 20 L108 12 L102 24 L108 36 L86 29 C58 36, 28 35, 14 25 Z" fill="url(#h)" stroke="#f1f5f9" stroke-opacity="0.65" stroke-width="1.2"/><path d="M36 14 C48 4, 68 4, 78 16 Z" fill="#818cf8" opacity="0.72"/><circle cx="25" cy="22" r="2.5" fill="#e2e8f0"/><circle cx="24.5" cy="22" r="1.2" fill="#0f172a"/></svg>'
  )
};

let _overlayEl = null;
let _prevOverflow = '';
let _popHandler = null;
let _keyHandler = null;
let _resizeHandler = null;
let _onParallaxScroll = null;
let _rafAlign = 0;
let _rafParallax = 0;
let _currentScene = 'winter_night';
let _currentTheme = 'dark';
let _currentGlass = true;
let _currentFishId = 'pike';
let _resolvedPhotoUrl = '';
const _sdfCache = new Map();

/**
 * Generates a physical Convex Squircle SDF displacement map for an element's
 * exact width, height and border-radius (per kube.io / archisvaze/liquid-glass).
 * y(x) = (1 - (1 - x)^4)^(1/4) gives smooth rounded optical refraction at the rim.
 */
function buildConvexSquircleMapUrl(w, h, radius, bezelPx) {
  const key = `${Math.round(w)}x${Math.round(h)}_${Math.round(radius)}_${Math.round(bezelPx)}`;
  if (_sdfCache.has(key)) return _sdfCache.get(key);

  const scale = 0.5;
  const cw = Math.max(48, Math.round(w * scale));
  const ch = Math.max(48, Math.round(h * scale));
  const r = Math.min(cw, ch) * 0.48 * Math.min(1, radius / Math.max(1, Math.min(w, h) * 0.5));
  const bz = Math.max(8, Math.round(bezelPx * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(cw, ch);
  const d = img.data;
  const hw = cw * 0.5;
  const hh = ch * 0.5;

  for (let py = 0; py < ch; py++) {
    const sy = py + 0.5 - hh;
    const ay = Math.abs(sy) - (hh - r);
    for (let px = 0; px < cw; px++) {
      const sx = px + 0.5 - hw;
      const ax = Math.abs(sx) - (hw - r);

      const ox = Math.max(ax, 0);
      const oy = Math.max(ay, 0);
      const outDist = Math.hypot(ox, oy);
      const inDist = Math.min(Math.max(ax, ay), 0);
      const sdf = outDist + inDist - r; // negative inside rounded rect

      let vx = 0;
      let vy = 0;

      if (sdf <= 0 && sdf > -bz) {
        const u = Math.min(1, Math.max(0, -sdf / bz)); // 0 at edge, 1 inside
        const oneMinus = 1 - u;
        const slope = Math.pow(oneMinus, 3) / Math.max(0.08, Math.pow(1 - Math.pow(oneMinus, 4), 0.75));
        const mag = Math.min(1, slope * 0.45);

        let nx = 0;
        let ny = 0;
        if (ax > 0 || ay > 0) {
          const len = Math.max(0.0001, outDist);
          nx = (ox / len) * (sx < 0 ? -1 : 1);
          ny = (oy / len) * (sy < 0 ? -1 : 1);
        } else if (ax > ay) {
          nx = sx < 0 ? -1 : 1;
        } else {
          ny = sy < 0 ? -1 : 1;
        }
        vx = -nx * mag;
        vy = -ny * mag;
      }

      const idx = (py * cw + px) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(128 + vx * 118)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + vy * 118)));
      d[idx + 2] = 128;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  _sdfCache.set(key, url);
  return url;
}

function buildMarkup() {
  return `
    <svg id="glSvgDefs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;" aria-hidden="true">
      <defs>
        <filter id="glLensHero" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feImage id="glImgHero" result="disp" preserveAspectRatio="none" />
          <feDisplacementMap in="SourceGraphic" in2="disp" scale="28" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="glLensChart" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feImage id="glImgChart" result="disp" preserveAspectRatio="none" />
          <feDisplacementMap in="SourceGraphic" in2="disp" scale="24" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="glLensBar" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
          <feImage id="glImgBar" result="disp" preserveAspectRatio="none" />
          <feDisplacementMap in="SourceGraphic" in2="disp" scale="18" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>

    <div class="gl-bg-stage" aria-hidden="true">
      <div class="gl-bg-photo" id="glBgPhoto"></div>
      <div class="gl-bg-atmo" id="glBgAtmo"></div>
    </div>

    <div class="gl-apk-scroll" id="glApkScroll">
      <div class="gl-apk-col">
        <!-- Top row: back + exact APK location pill + scene switcher button -->
        <div class="gl-top-bar">
          <button type="button" class="gl-glass gl-pill-btn gl-icon-btn" id="glBackBtn" aria-label="Назад">
            <div class="gl-refract-bg" data-gl-lens="bar"><div class="gl-refract-img"></div></div>
            <div class="gl-glass-sheen"></div>
            <span class="gl-glass-inner">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
          </button>

          <div class="gl-glass gl-loc-pill">
            <div class="gl-refract-bg" data-gl-lens="bar"><div class="gl-refract-img"></div></div>
            <div class="gl-glass-sheen"></div>
            <span class="gl-glass-inner" style="display:inline-flex;align-items:center;gap:8px;">
              <span class="gl-live-dot"></span>
              <span id="glLocText">Седе-Яха • Пт, 18 дек</span>
            </span>
          </div>

          <button type="button" class="gl-glass gl-pill-btn gl-scenes-btn" id="glOpenDrawerBtn">
            <div class="gl-refract-bg" data-gl-lens="bar"><div class="gl-refract-img"></div></div>
            <div class="gl-glass-sheen"></div>
            <span class="gl-glass-inner">Сцены</span>
          </button>
        </div>

        <!-- Hero Card: Exact APK "Прогноз клёва • Щука" with 3D glass sonar table -->
        <section class="gl-glass gl-hero-card" id="glHeroCard">
          <div class="gl-refract-bg" data-gl-lens="hero"><div class="gl-refract-img"></div></div>
          <div class="gl-glass-sheen"></div>
          <div class="gl-glass-inner">
            <h1 class="gl-hero-title" id="glHeroTitle">Прогноз клёва • Щука</h1>
            <div class="gl-sonar-stage">
              <canvas class="gl-sonar-canvas" id="glSonarCanvas" width="800" height="496"></canvas>
              <div class="gl-sonar-pct" id="glSonarPct">43%</div>
            </div>
            <div class="gl-windows-grid">
              <div class="gl-window-pill">
                <svg class="gl-window-ico" viewBox="0 0 24 24" fill="none"><path d="M12 4v3M5.6 7.6l2.1 2.1M18.4 7.6l-2.1 2.1M3 16h18M7 16a5 5 0 0 1 10 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                <div class="gl-window-meta">
                  <span class="gl-window-label" id="glMorningLbl">Утро (47%)</span>
                  <span class="gl-window-time">09:00-12:00</span>
                </div>
              </div>
              <div class="gl-window-pill">
                <svg class="gl-window-ico" viewBox="0 0 24 24" fill="none"><path d="M17.5 14.5A6.5 6.5 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                <div class="gl-window-meta">
                  <span class="gl-window-label" id="glEveningLbl">Вечер (30%)</span>
                  <span class="gl-window-time">13:00-15:00</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Horizontal fish strip -->
        <div class="gl-fish-strip" id="glFishStrip">
          ${FISH_LIST.map(f => `
            <button type="button" class="gl-pill-btn gl-fish-pill ${f.id === _currentFishId ? 'is-active' : ''}" data-gl-fish="${f.id}">
              <img src="${FISH_SVG[f.id]}" alt="${f.name}" />
              <span>${f.name} ${f.pct}%</span>
            </button>
          `).join('')}
        </div>

        <!-- 4-tab segmented bar -->
        <nav class="gl-glass gl-tabs-bar" aria-label="Разделы прогноза">
          <div class="gl-refract-bg" data-gl-lens="bar"><div class="gl-refract-img"></div></div>
          <div class="gl-glass-sheen"></div>
          <div class="gl-glass-inner gl-tabs-grid">
            <button type="button" class="gl-pill-btn gl-tab-btn is-active">Обзор</button>
            <button type="button" class="gl-pill-btn gl-tab-btn">Снасти</button>
            <button type="button" class="gl-pill-btn gl-tab-btn">10 дней</button>
            <button type="button" class="gl-pill-btn gl-tab-btn">Погода</button>
          </div>
        </nav>

        <!-- Hourly wave chart card -->
        <section class="gl-glass gl-chart-card" id="glChartCard">
          <div class="gl-refract-bg" data-gl-lens="chart"><div class="gl-refract-img"></div></div>
          <div class="gl-glass-sheen"></div>
          <div class="gl-glass-inner">
            <div class="gl-chart-meta-pill" id="glChartMeta">07:00 • 757 мм • -22.7°C • СЗ 0.1 м/с</div>
            <div class="gl-sun-row" id="glSunRow">Восход 10:27 • Закат 13:11</div>
            <canvas class="gl-chart-canvas" id="glChartCanvas" width="760" height="316"></canvas>
          </div>
        </section>
      </div>
    </div>

    <!-- Bottom fixed 5-tab APK navigation bar -->
    <nav class="gl-glass gl-bottom-nav" aria-label="Навигация">
      <div class="gl-refract-bg" data-gl-lens="bar"><div class="gl-refract-img"></div></div>
      <div class="gl-glass-sheen"></div>
      <div class="gl-glass-inner gl-bottom-grid">
        <button type="button" class="gl-nav-item is-active">
          <svg viewBox="0 0 24 24" fill="none"><path d="M4 20l14-14M18 6v7M14 14l4-1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          <span>Прогноз</span>
        </button>
        <button type="button" class="gl-nav-item">
          <svg viewBox="0 0 24 24" fill="none"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>
          <span>Карта</span>
        </button>
        <button type="button" class="gl-nav-item">
          <svg viewBox="0 0 24 24" fill="none"><rect x="5" y="4" width="14" height="16" rx="2" stroke="currentColor" stroke-width="1.9"/><path d="M9 9h6M9 13h6M9 17h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
          <span>Журнал</span>
        </button>
        <button type="button" class="gl-nav-item">
          <svg viewBox="0 0 24 24" fill="none"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4V6z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>
          <span>Чаты</span>
        </button>
        <button type="button" class="gl-nav-item">
          <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5.5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="18.5" r="1.5" fill="currentColor"/></svg>
          <span>Ещё</span>
        </button>
      </div>
    </nav>

    <!-- Compact Scene / Theme / Material drawer -->
    <div class="gl-drawer-backdrop" id="glDrawerBackdrop">
      <div class="gl-glass gl-drawer-sheet">
        <div class="gl-glass-sheen"></div>
        <div class="gl-glass-inner">
          <div class="gl-drawer-head">
            <span class="gl-drawer-title">Glass Lab r365 • Стенд</span>
            <button type="button" class="gl-chip" id="glCloseDrawerBtn">Закрыть</button>
          </div>
          <div class="gl-drawer-section-lbl">Фоновая сцена (6 сред)</div>
          <div class="gl-drawer-grid-2">
            ${Object.values(SCENES).map(sc => `
              <button type="button" class="gl-chip ${sc.id === _currentScene ? 'is-active' : ''}" data-gl-scene-btn="${sc.id}">${sc.label}</button>
            `).join('')}
          </div>
          <div class="gl-drawer-section-lbl">Тема KlevPro</div>
          <div class="gl-drawer-grid-3">
            <button type="button" class="gl-chip ${_currentTheme === 'dark' ? 'is-active' : ''}" data-gl-theme-btn="dark">Тёмная</button>
            <button type="button" class="gl-chip ${_currentTheme === 'contrast' ? 'is-active' : ''}" data-gl-theme-btn="contrast">Контраст</button>
            <button type="button" class="gl-chip ${_currentTheme === 'light' ? 'is-active' : ''}" data-gl-theme-btn="light">Светлая</button>
          </div>
          <div class="gl-drawer-section-lbl">Режим материала</div>
          <div class="gl-drawer-grid-2">
            <button type="button" class="gl-chip ${_currentGlass ? 'is-active' : ''}" data-gl-glass-btn="1">3D Liquid Glass</button>
            <button type="button" class="gl-chip ${!_currentGlass ? 'is-active' : ''}" data-gl-glass-btn="0">Tactile Matte</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function getCssVar(name, fallback) {
  if (!_overlayEl) return fallback;
  return getComputedStyle(_overlayEl).getPropertyValue(name).trim() || fallback;
}

function drawSonarTable() {
  const canvas = _overlayEl?.querySelector('#glSonarCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const frameColor = getCssVar('--gl-sonar-frame', '#c9a25e');
  const gridColor = getCssVar('--gl-sonar-grid', 'rgba(245, 198, 110, 0.24)');
  const sweepColor = getCssVar('--gl-sonar-sweep', 'rgba(245, 192, 82, 0.40)');

  // Outer translucent perspective slab trapezoid (wide edge-to-edge like APK ref)
  const topY = 104;
  const botY = 446;
  const topHalf = 290;
  const botHalf = 386;
  const cx = w * 0.5;
  const thickness = 34;

  // Extruded front glass thickness edge
  ctx.beginPath();
  ctx.moveTo(cx - botHalf, botY);
  ctx.lineTo(cx + botHalf, botY);
  ctx.lineTo(cx + botHalf - 10, botY + thickness);
  ctx.lineTo(cx - botHalf + 10, botY + thickness);
  ctx.closePath();
  const edgeGrad = ctx.createLinearGradient(0, botY, 0, botY + thickness);
  edgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  edgeGrad.addColorStop(0.5, 'rgba(10, 22, 40, 0.72)');
  edgeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
  ctx.fillStyle = edgeGrad;
  ctx.fill();
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Translucent glass top surface
  ctx.beginPath();
  ctx.moveTo(cx - topHalf, topY);
  ctx.lineTo(cx + topHalf, topY);
  ctx.lineTo(cx + botHalf, botY);
  ctx.lineTo(cx - botHalf, botY);
  ctx.closePath();
  const deckGrad = ctx.createLinearGradient(0, topY, 0, botY);
  deckGrad.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  deckGrad.addColorStop(0.55, 'rgba(12, 26, 44, 0.22)');
  deckGrad.addColorStop(1, 'rgba(6, 14, 28, 0.34)');
  ctx.fillStyle = deckGrad;
  ctx.fill();
  // Thick double metallic-glass chamfer frame
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Clip interior grid, sweep and foreground fish
  ctx.save();
  ctx.clip();

  // Perspective grid lines
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const xTop = cx - topHalf + (topHalf * 2) * t;
    const xBot = cx - botHalf + (botHalf * 2) * t;
    ctx.beginPath();
    ctx.moveTo(xTop, topY);
    ctx.lineTo(xBot, botY);
    ctx.stroke();
  }
  for (let j = 1; j < 6; j++) {
    const t = j / 6;
    const y = topY + (botY - topY) * t;
    const half = topHalf + (botHalf - topHalf) * t;
    ctx.beginPath();
    ctx.moveTo(cx - half, y);
    ctx.lineTo(cx + half, y);
    ctx.stroke();
  }

  // Concentric radar ellipses
  const rcy = 276;
  [0.34, 0.62, 0.90].forEach(k => {
    ctx.beginPath();
    ctx.ellipse(cx, rcy, 250 * k, 118 * k, 0, 0, Math.PI * 2);
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Glowing sweep arc
  ctx.beginPath();
  ctx.ellipse(cx, rcy, 225, 106, 0, -Math.PI * 0.20, Math.PI * 0.44);
  ctx.strokeStyle = sweepColor;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Radar sector beam
  ctx.beginPath();
  ctx.moveTo(cx, rcy);
  ctx.lineTo(cx - 190, rcy + 70);
  ctx.lineTo(cx - 95, rcy + 104);
  ctx.closePath();
  const beam = ctx.createRadialGradient(cx, rcy, 10, cx, rcy, 220);
  beam.addColorStop(0, sweepColor);
  beam.addColorStop(1, 'transparent');
  ctx.fillStyle = beam;
  ctx.fill();

  // Dynamic chaotic fish count by %: Math.max(1, Math.ceil(pct / 5))
  const curFish = FISH_LIST.find(f => f.id === _currentFishId) || FISH_LIST[1];
  const fishCount = Math.max(1, Math.min(20, Math.ceil(curFish.pct / 5)));
  const fishBlips = [];
  for (let i = 0; i < fishCount; i++) {
    const a = (i * 2.39996 + curFish.pct * 0.17) % (Math.PI * 2);
    const rr = 0.22 + ((i * 0.37) % 0.68);
    const fx = cx + Math.cos(a) * 245 * rr;
    const fy = rcy + Math.sin(a) * 116 * rr;
    if (fy < rcy - 18 && Math.abs(fx - cx) < 92) continue;
    fishBlips.push({ x: fx, y: fy });
  }
  fishBlips.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.strokeStyle = frameColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 7, 3.6, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
  });

  ctx.restore();
}

function drawChart() {
  const canvas = _overlayEl?.querySelector('#glChartCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fish = FISH_LIST.find(f => f.id === _currentFishId) || FISH_LIST[1];
  const pts = fish.curve;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const accent = getCssVar('--gl-accent-strong', '#ffca55');
  const gridCol = 'rgba(255, 255, 255, 0.16)';
  const textCol = getCssVar('--gl-text-soft', 'rgba(226, 240, 255, 0.88)');

  const padL = 22;
  const padR = 22;
  const padT = 20;
  const padB = 44;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  // Vertical hour ticks
  ctx.font = '700 21px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = textCol;
  const labels = ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '24:00'];
  labels.forEach((lbl, i) => {
    const x = padL + (plotW * i) / (labels.length - 1);
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();
    ctx.fillText(lbl, x, h - 10);
  });

  // Compute curve coordinates
  const coords = pts.map((v, i) => ({
    x: padL + (plotW * i) / (pts.length - 1),
    y: padT + plotH - (v / 100) * plotH
  }));

  // Gradient area fill
  ctx.beginPath();
  ctx.moveTo(coords[0].x, padT + plotH);
  coords.forEach((c, i) => {
    if (i === 0) ctx.lineTo(c.x, c.y);
    else {
      const prev = coords[i - 1];
      const mx = (prev.x + c.x) * 0.5;
      ctx.bezierCurveTo(mx, prev.y, mx, c.y, c.x, c.y);
    }
  });
  ctx.lineTo(coords[coords.length - 1].x, padT + plotH);
  ctx.closePath();
  const area = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  area.addColorStop(0, accent + '66');
  area.addColorStop(1, 'transparent');
  ctx.fillStyle = area;
  ctx.fill();

  // Smooth stroke line
  ctx.beginPath();
  coords.forEach((c, i) => {
    if (i === 0) ctx.moveTo(c.x, c.y);
    else {
      const prev = coords[i - 1];
      const mx = (prev.x + c.x) * 0.5;
      ctx.bezierCurveTo(mx, prev.y, mx, c.y, c.x, c.y);
    }
  });
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Vertical cursor at 07:00
  const curX = padL + plotW * (7 / 24);
  const curY = coords[3].y;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(curX, padT);
  ctx.lineTo(curX, padT + plotH);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(curX, curY, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#07111f';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.stroke();
}

function syncRefractParallax() {
  if (!_overlayEl || !_currentGlass) return;
  const ovRect = _overlayEl.getBoundingClientRect();
  const ox = ovRect.left;
  const oy = ovRect.top;
  _overlayEl.querySelectorAll('.gl-refract-bg').forEach(el => {
    const img = el.querySelector('.gl-refract-img');
    if (!img) return;
    const r = el.getBoundingClientRect();
    img.style.transform = `translate3d(${Math.round(ox - r.left)}px, ${Math.round(oy - r.top)}px, 0)`;
  });
}

function alignRefractLayers() {
  if (!_overlayEl || !_currentGlass) return;
  const ovRect = _overlayEl.getBoundingClientRect();
  const vw = Math.round(ovRect.width || window.innerWidth);
  const vh = Math.round(ovRect.height || window.innerHeight);
  const hero = _overlayEl.querySelector('#glHeroCard');
  const chart = _overlayEl.querySelector('#glChartCard');

  const imgHero = _overlayEl.querySelector('#glImgHero');
  const imgChart = _overlayEl.querySelector('#glImgChart');
  const imgBar = _overlayEl.querySelector('#glImgBar');

  if (hero && imgHero) {
    const r = hero.getBoundingClientRect();
    if (r.width > 20 && r.height > 20) {
      imgHero.setAttribute('href', buildConvexSquircleMapUrl(r.width, r.height, 28, 28));
    }
  }
  if (chart && imgChart) {
    const r = chart.getBoundingClientRect();
    if (r.width > 20 && r.height > 20) {
      imgChart.setAttribute('href', buildConvexSquircleMapUrl(r.width, r.height, 26, 24));
    }
  }
  if (imgBar) {
    imgBar.setAttribute('href', buildConvexSquircleMapUrl(Math.max(120, vw - 24), 56, 24, 18));
  }

  _overlayEl.querySelectorAll('.gl-refract-bg').forEach(el => {
    let img = el.querySelector('.gl-refract-img');
    if (!img) {
      img = document.createElement('div');
      img.className = 'gl-refract-img';
      el.appendChild(img);
    }
    img.style.backgroundImage = _resolvedPhotoUrl ? `url("${_resolvedPhotoUrl}")` : 'none';
    img.style.width = `${vw}px`;
    img.style.height = `${vh}px`;

    const lens = el.getAttribute('data-gl-lens');
    const filterPrefix = lens === 'hero' ? 'url(#glLensHero) ' : (lens === 'chart' ? 'url(#glLensChart) ' : 'url(#glLensBar) ');
    el.style.filter = `${filterPrefix}${getCssVar('--gl-refract-filter', 'brightness(1.06) saturate(1.65)')} blur(1.2px)`;
  });

  syncRefractParallax();
}

function scheduleAlign() {
  if (_rafAlign) cancelAnimationFrame(_rafAlign);
  _rafAlign = requestAnimationFrame(() => {
    _rafAlign = 0;
    alignRefractLayers();
  });
}

function applyScene(sceneId) {
  const sc = SCENES[sceneId] || SCENES.winter_night;
  _currentScene = sc.id;
  if (!_overlayEl) return;
  _overlayEl.setAttribute('data-gl-scene', sc.id);

  const bgPhoto = _overlayEl.querySelector('#glBgPhoto');
  const bgAtmo = _overlayEl.querySelector('#glBgAtmo');
  const locEl = _overlayEl.querySelector('#glLocText');
  const metaEl = _overlayEl.querySelector('#glChartMeta');
  const sunEl = _overlayEl.querySelector('#glSunRow');

  if (locEl) locEl.textContent = sc.location;
  if (metaEl) metaEl.textContent = sc.meta;
  if (sunEl) sunEl.textContent = sc.sun;
  if (bgAtmo) bgAtmo.style.background = sc.atmo;

  const probe = new Image();
  probe.onload = () => {
    _resolvedPhotoUrl = sc.photo;
    if (bgPhoto) {
      bgPhoto.style.backgroundImage = `url("${sc.photo}")`;
      bgPhoto.style.filter = sc.photoFilter;
    }
    alignRefractLayers();
  };
  probe.onerror = () => {
    _resolvedPhotoUrl = sc.fallback;
    if (bgPhoto) {
      bgPhoto.style.backgroundImage = `url("${sc.fallback}")`;
      bgPhoto.style.filter = sc.photoFilter;
    }
    alignRefractLayers();
  };
  probe.src = sc.photo;

  _overlayEl.querySelectorAll('[data-gl-scene-btn]').forEach(b => {
    b.classList.toggle('is-active', b.getAttribute('data-gl-scene-btn') === sc.id);
  });
  drawSonarTable();
  drawChart();
  syncRefractParallax();
}

function applyFish(fishId) {
  const fish = FISH_LIST.find(f => f.id === fishId) || FISH_LIST[1];
  _currentFishId = fish.id;
  if (!_overlayEl) return;

  const title = _overlayEl.querySelector('#glHeroTitle');
  const pct = _overlayEl.querySelector('#glSonarPct');
  const morn = _overlayEl.querySelector('#glMorningLbl');
  const eve = _overlayEl.querySelector('#glEveningLbl');

  if (title) title.textContent = `Прогноз клёва • ${fish.name}`;
  if (pct) pct.textContent = `${fish.pct}%`;
  if (morn) morn.textContent = `Утро (${fish.morning}%)`;
  if (eve) eve.textContent = `Вечер (${fish.evening}%)`;

  _overlayEl.querySelectorAll('[data-gl-fish]').forEach(b => {
    b.classList.toggle('is-active', b.getAttribute('data-gl-fish') === fish.id);
  });
  drawChart();
  syncRefractParallax();
}

function applyTheme(theme) {
  _currentTheme = theme;
  if (!_overlayEl) return;
  _overlayEl.setAttribute('data-gl-theme', theme);
  _overlayEl.querySelectorAll('[data-gl-theme-btn]').forEach(b => {
    b.classList.toggle('is-active', b.getAttribute('data-gl-theme-btn') === theme);
  });
  drawSonarTable();
  drawChart();
}

function applyGlassMode(enabled) {
  _currentGlass = Boolean(enabled);
  if (!_overlayEl) return;
  _overlayEl.setAttribute('data-gl-glass', _currentGlass ? '1' : '0');
  _overlayEl.querySelectorAll('[data-gl-glass-btn]').forEach(b => {
    const val = b.getAttribute('data-gl-glass-btn') === '1';
    b.classList.toggle('is-active', val === _currentGlass);
  });
  if (_currentGlass) scheduleAlign();
}

export function closeGlassLabScreen() {
  if (_rafAlign) {
    cancelAnimationFrame(_rafAlign);
    _rafAlign = 0;
  }
  if (_rafParallax) {
    cancelAnimationFrame(_rafParallax);
    _rafParallax = 0;
  }
  if (_popHandler) {
    window.removeEventListener('popstate', _popHandler);
    _popHandler = null;
  }
  if (_keyHandler) {
    window.removeEventListener('keydown', _keyHandler);
    _keyHandler = null;
  }
  if (_resizeHandler) {
    window.removeEventListener('resize', _resizeHandler);
    _resizeHandler = null;
  }
  if (_onParallaxScroll) {
    _overlayEl?.querySelector('#glApkScroll')?.removeEventListener('scroll', _onParallaxScroll);
    _onParallaxScroll = null;
  }
  if (_overlayEl) {
    _overlayEl.remove();
    _overlayEl = null;
  }
  document.body.style.overflow = _prevOverflow;
}

export function openGlassLabScreen() {
  if (_overlayEl) return;
  _prevOverflow = document.body.style.overflow || '';
  document.body.style.overflow = 'hidden';

  const el = document.createElement('div');
  el.id = 'klevGlassLabOverlay';
  el.className = 'gl-lab-overlay';
  el.setAttribute('data-gl-scene', _currentScene);
  el.setAttribute('data-gl-theme', _currentTheme);
  el.setAttribute('data-gl-glass', _currentGlass ? '1' : '0');
  el.innerHTML = buildMarkup();
  document.body.appendChild(el);
  _overlayEl = el;

  el.querySelector('#glBackBtn')?.addEventListener('click', () => closeGlassLabScreen());
  el.querySelector('#glOpenDrawerBtn')?.addEventListener('click', () => {
    el.querySelector('#glDrawerBackdrop')?.classList.add('is-open');
  });
  el.querySelector('#glCloseDrawerBtn')?.addEventListener('click', () => {
    el.querySelector('#glDrawerBackdrop')?.classList.remove('is-open');
  });
  el.querySelector('#glDrawerBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'glDrawerBackdrop') e.currentTarget.classList.remove('is-open');
  });

  el.querySelectorAll('[data-gl-scene-btn]').forEach(btn => {
    btn.addEventListener('click', () => applyScene(btn.getAttribute('data-gl-scene-btn')));
  });
  el.querySelectorAll('[data-gl-theme-btn]').forEach(btn => {
    btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-gl-theme-btn')));
  });
  el.querySelectorAll('[data-gl-glass-btn]').forEach(btn => {
    btn.addEventListener('click', () => applyGlassMode(btn.getAttribute('data-gl-glass-btn') === '1'));
  });
  el.querySelectorAll('[data-gl-fish]').forEach(btn => {
    btn.addEventListener('click', () => applyFish(btn.getAttribute('data-gl-fish')));
  });

  _onParallaxScroll = () => {
    if (_rafParallax) return;
    _rafParallax = requestAnimationFrame(() => {
      _rafParallax = 0;
      syncRefractParallax();
    });
  };
  _resizeHandler = () => scheduleAlign();
  _keyHandler = (e) => {
    if (e.key === 'Escape') closeGlassLabScreen();
  };
  _popHandler = () => closeGlassLabScreen();

  el.querySelector('#glApkScroll')?.addEventListener('scroll', _onParallaxScroll, { passive: true });
  window.addEventListener('resize', _resizeHandler, { passive: true });
  window.addEventListener('keydown', _keyHandler);
  window.addEventListener('popstate', _popHandler);
  try { history.pushState({ klevGlassLab: true }, ''); } catch (_e) {}

  applyScene(_currentScene);
  applyFish(_currentFishId);
  requestAnimationFrame(() => alignRefractLayers());
}

if (typeof window !== 'undefined') {
  window.__KLEV_GLASS_LAB_API__ = {
    open: openGlassLabScreen,
    close: closeGlassLabScreen,
    setScene: applyScene,
    setTheme: applyTheme,
    setGlass: applyGlassMode,
    setFish: applyFish
  };
}
