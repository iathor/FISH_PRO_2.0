/* ==========================================================================
   KlevPro 2.0: Glass Lab In-App Screen (Beta-Test Only)
   File: js/ui/glass-lab-screen.js
   - Fullscreen isolated SPA overlay inside index.html (zero page reload)
   - Strictly gated for beta testers / admin
   - 4 reference 3D Liquid Glass components + 6 dynamic KlevPro scenes
   - Theme switcher (dark / contrast / light) & full Tactile Matte fallback
   - Native Android WebView Back button (history.popstate) + Escape support
   ========================================================================== */

const SCENES = {
  summer_day: {
    id: 'summer_day',
    label: 'Ясный летний день',
    region: 'Карелия • Ладожское озеро',
    weather: '+22°C • Ясно • 758 мм',
    photo: 'assets/backdrops/karelia_northwest_summer_day.webp',
    fallbackPhoto: 'assets/backdrops/karelia_northwest.jpg',
    photoFilter: 'brightness(1.04) saturate(114%) contrast(103%)',
    atmoOverlay: 'radial-gradient(ellipse at 50% 16%, rgba(56, 189, 248, 0.14) 0%, rgba(14, 165, 233, 0.06) 44%, rgba(6, 18, 34, 0.24) 100%)'
  },
  overcast: {
    id: 'overcast',
    label: 'Пасмурная погода',
    region: 'Верхняя Волга • Рыбинское вдхр.',
    weather: '+11°C • Облачно • 749 мм',
    photo: 'assets/backdrops/central_golden_ring.jpg',
    fallbackPhoto: 'assets/backdrops/central_golden_ring_summer_day.webp',
    photoFilter: 'brightness(0.84) saturate(54%) contrast(102%)',
    atmoOverlay: 'linear-gradient(180deg, rgba(100, 116, 139, 0.34) 0%, rgba(51, 65, 85, 0.28) 52%, rgba(15, 23, 42, 0.44) 100%)'
  },
  rainy: {
    id: 'rainy',
    label: 'Дождливая погода',
    region: 'Урал • Река Чусовая',
    weather: '+8°C • Дождь • 741 мм',
    photo: 'assets/backdrops/ural_kama.jpg',
    fallbackPhoto: 'assets/backdrops/ural_kama_dawn_dusk.webp',
    photoFilter: 'brightness(0.68) saturate(72%) contrast(114%) hue-rotate(8deg)',
    atmoOverlay: 'radial-gradient(ellipse at 50% 15%, rgba(56, 189, 248, 0.16) 0%, rgba(15, 23, 42, 0.42) 55%, rgba(4, 10, 22, 0.64) 100%)'
  },
  winter_day: {
    id: 'winter_day',
    label: 'Зимний день',
    region: 'Байкал • Чистый лёд',
    weather: '-14°C • Солнечно • 768 мм',
    photo: 'assets/backdrops/baikal_east_siberia_summer_day.webp',
    fallbackPhoto: 'assets/backdrops/north_arctic.jpg',
    photoFilter: 'brightness(1.36) saturate(48%) contrast(94%) hue-rotate(-6deg)',
    atmoOverlay: 'linear-gradient(180deg, rgba(224, 242, 254, 0.56) 0%, rgba(241, 248, 255, 0.42) 48%, rgba(186, 220, 248, 0.36) 100%)'
  },
  winter_night: {
    id: 'winter_night',
    label: 'Зимняя ночь',
    region: 'ЯНАО • Седе-Яха',
    weather: '-21°C • Сияние • 760 мм',
    photo: 'assets/backdrops/north_arctic_winter_night.webp',
    fallbackPhoto: 'assets/backdrops/north_arctic.jpg',
    photoFilter: 'brightness(0.88) saturate(118%) contrast(108%)',
    atmoOverlay: 'radial-gradient(ellipse at 50% 18%, rgba(16, 185, 129, 0.14) 0%, rgba(14, 165, 233, 0.10) 45%, rgba(2, 8, 20, 0.50) 100%)'
  },
  autumn_sunset: {
    id: 'autumn_sunset',
    label: 'Осенний закат',
    region: 'Нижняя Волга • Ахтуба',
    weather: '+7°C • Закат • 755 мм',
    photo: 'assets/backdrops/lower_volga_caspian_dawn_dusk.webp',
    fallbackPhoto: 'assets/backdrops/lower_volga_caspian.jpg',
    photoFilter: 'brightness(0.95) saturate(130%) contrast(106%)',
    atmoOverlay: 'radial-gradient(ellipse at 50% 24%, rgba(245, 158, 11, 0.24) 0%, rgba(190, 24, 93, 0.12) 48%, rgba(12, 8, 22, 0.44) 100%)'
  }
};

const FISH_SVG_FALLBACKS = {
  pike: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48" fill="none">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#84a96c"/><stop offset="55%" stop-color="#4d6e3f"/><stop offset="100%" stop-color="#d7dfc4"/></linearGradient></defs>' +
    '<path d="M14 24 C24 14, 58 11, 86 18 L106 11 L101 24 L108 37 L86 30 C58 37, 26 35, 14 24 Z" fill="url(#g)" stroke="#dce8c8" stroke-opacity="0.55" stroke-width="1.2"/>' +
    '<path d="M58 14 L74 8 L78 16 Z" fill="#5e7c49" opacity="0.9"/>' +
    '<path d="M62 33 L76 40 L79 31 Z" fill="#8ca36a" opacity="0.85"/>' +
    '<path d="M36 31 L48 39 L52 32 Z" fill="#9fb27d" opacity="0.85"/>' +
    '<ellipse cx="42" cy="21" rx="3" ry="1.4" fill="#e8efc8" opacity="0.55"/>' +
    '<ellipse cx="54" cy="24" rx="3.4" ry="1.5" fill="#e8efc8" opacity="0.5"/>' +
    '<ellipse cx="66" cy="22" rx="3" ry="1.4" fill="#e8efc8" opacity="0.48"/>' +
    '<circle cx="24" cy="22" r="2.6" fill="#fef08a"/><circle cx="23.6" cy="22" r="1.3" fill="#0f172a"/>' +
    '</svg>'
  ),
  burbot: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48" fill="none">' +
    '<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7c6c4e"/><stop offset="55%" stop-color="#4e4332"/><stop offset="100%" stop-color="#b5a582"/></linearGradient></defs>' +
    '<path d="M12 25 C22 14, 52 13, 84 18 C98 20, 108 21, 111 25 C108 30, 96 31, 82 32 C52 35, 24 35, 12 25 Z" fill="url(#b)" stroke="#e2d5b8" stroke-opacity="0.5" stroke-width="1.2"/>' +
    '<path d="M44 14 C64 11, 86 14, 104 20 L84 18 Z" fill="#63553e" opacity="0.9"/>' +
    '<path d="M48 33 C66 37, 88 35, 104 29 L82 32 Z" fill="#7d6e52" opacity="0.85"/>' +
    '<path d="M15 28 Q12 34 16 36" stroke="#c8ba99" stroke-width="1.5" stroke-linecap="round"/>' +
    '<circle cx="38" cy="22" r="2.5" fill="#c7b992" opacity="0.42"/><circle cx="52" cy="25" r="3" fill="#c7b992" opacity="0.38"/><circle cx="68" cy="23" r="2.6" fill="#c7b992" opacity="0.38"/>' +
    '<circle cx="22" cy="22" r="2.4" fill="#fde68a"/><circle cx="21.7" cy="22" r="1.2" fill="#0f172a"/>' +
    '</svg>'
  ),
  perch: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48" fill="none">' +
    '<defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5d8a52"/><stop offset="55%" stop-color="#87a95c"/><stop offset="100%" stop-color="#e7dfb3"/></linearGradient></defs>' +
    '<path d="M16 25 C28 11, 60 10, 86 20 L106 12 L100 24 L106 36 L86 28 C60 38, 28 37, 16 25 Z" fill="url(#p)" stroke="#e6ecc8" stroke-opacity="0.55" stroke-width="1.2"/>' +
    '<path d="M36 14 L58 6 L64 15 Z" fill="#46683d"/><path d="M64 15 L78 10 L82 19 Z" fill="#63874c"/>' +
    '<path d="M40 34 L50 42 L55 34 Z" fill="#ef4444" opacity="0.88"/><path d="M68 31 L78 39 L82 29 Z" fill="#ef4444" opacity="0.82"/>' +
    '<path d="M44 15 L41 29 M54 14 L51 30 M64 16 L61 29 M74 18 L71 28" stroke="#1e2f1c" stroke-width="2.6" stroke-linecap="round" opacity="0.55"/>' +
    '<circle cx="26" cy="22" r="2.7" fill="#fde047"/><circle cx="25.6" cy="22" r="1.3" fill="#0f172a"/>' +
    '</svg>'
  )
};

let _cachedDispMapUrl = '';
let _prevBodyOverflow = '';
let _popstateHandler = null;
let _keydownHandler = null;
let _historyPushed = false;

function buildBevelDisplacementMapDataUrl() {
  if (_cachedDispMapUrl) return _cachedDispMapUrl;
  try {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const rimWidth = 0.16;

    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5) / size;
      const dyTop = ny;
      const dyBot = 1 - ny;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5) / size;
        const dxLeft = nx;
        const dxRight = 1 - nx;

        let vx = 0;
        let vy = 0;

        if (dxLeft < rimWidth) {
          const t = 1 - dxLeft / rimWidth;
          vx -= Math.sin(t * Math.PI * 0.5);
        } else if (dxRight < rimWidth) {
          const t = 1 - dxRight / rimWidth;
          vx += Math.sin(t * Math.PI * 0.5);
        }

        if (dyTop < rimWidth) {
          const t = 1 - dyTop / rimWidth;
          vy -= Math.sin(t * Math.PI * 0.5);
        } else if (dyBot < rimWidth) {
          const t = 1 - dyBot / rimWidth;
          vy += Math.sin(t * Math.PI * 0.5);
        }

        const idx = (y * size + x) * 4;
        data[idx] = Math.max(0, Math.min(255, Math.round(128 + vx * 112)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + vy * 112)));
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    _cachedDispMapUrl = canvas.toDataURL('image/png');
    return _cachedDispMapUrl;
  } catch (_e) {
    return '';
  }
}

function applyFishFallback(imgEl) {
  if (!imgEl || imgEl.dataset.glFallbackApplied === '1') return;
  const key = imgEl.getAttribute('data-gl-fish-fallback') || 'pike';
  imgEl.dataset.glFallbackApplied = '1';
  imgEl.src = FISH_SVG_FALLBACKS[key] || FISH_SVG_FALLBACKS.pike;
}

function buildGlassLabMarkup() {
  return `
    <svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;" aria-hidden="true">
      <defs>
        <filter id="glLensEdgeFilter" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">
          <feImage id="glLensDisplacementImage" result="dispMap" preserveAspectRatio="none" />
          <feDisplacementMap in="SourceGraphic" in2="dispMap" scale="16" xChannelSelector="R" yChannelSelector="G" result="refracted" />
        </filter>
      </defs>
    </svg>

    <div class="gl-backdrop-stage" aria-hidden="true">
      <div class="gl-backdrop-photo" id="glBackdropPhoto"></div>
      <div class="gl-backdrop-atmo" id="glBackdropAtmo"></div>
      <div class="gl-backdrop-rain"></div>
    </div>

    <main class="gl-page-shell">
      <header class="gl-header">
        <button type="button" class="gl-btn gl-btn-icon-only" id="glBackToAppBtn" aria-label="Назад в приложение" title="Назад">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <div class="gl-header-title-wrap">
          <h1 class="gl-header-title">Glass Lab • 3D Liquid Glass</h1>
          <div class="gl-header-sub">Эталон материала • Только бета</div>
        </div>
        <span class="gl-pill" style="min-height:32px;padding:4px 10px;font-size:11px;cursor:default;">БЕТА</span>
      </header>

      <section aria-label="Компактная стеклянная капсула-индикатор">
        <div class="gl-pill-strip" style="justify-content:center;">
          <div class="gl-pill" role="status" aria-live="polite">
            <span class="gl-pill-dot" aria-hidden="true"></span>
            <span id="glLocationPillText">ЯНАО • Седе-Яха • -21°C • Сияние • 760 мм</span>
          </div>
        </div>
      </section>

      <section class="gl-slab gl-card-forecast" aria-label="Стеклянная карточка прогноза клёва">
        <div class="gl-slab-refract-ring" aria-hidden="true"></div>
        <div class="gl-slab-content">
          <div class="gl-forecast-head">
            <div>
              <div class="gl-forecast-kicker">Эталонный 3D-материал • Слой 1</div>
              <h2 class="gl-forecast-title" id="glForecastTitle">Прогноз клёва • Щука</h2>
            </div>
            <span class="gl-pill" style="min-height:30px;padding:4px 11px;font-size:11.5px;cursor:default;">
              <span class="gl-pill-dot" aria-hidden="true"></span>
              <span>Выход сейчас</span>
            </span>
          </div>

          <div class="gl-forecast-hero-row">
            <div class="gl-score-orb" aria-label="Индекс клёва 78 процентов">
              <svg viewBox="0 0 108 108" fill="none" aria-hidden="true">
                <circle cx="54" cy="54" r="46" stroke="rgba(255,255,255,0.16)" stroke-width="5"/>
                <circle cx="54" cy="54" r="46" stroke="var(--gl-accent)" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="226 289" transform="rotate(-90 54 54)"/>
              </svg>
              <div class="gl-score-num" id="glForecastScore">78%</div>
              <div class="gl-score-lbl">Активно</div>
            </div>

            <div class="gl-fish-meta-col">
              <div class="gl-fish-banner">
                <img class="gl-fish-thumb" id="glForecastFishImg" src="assets/fish/pike.png" data-gl-fish-fallback="pike" alt="Щука">
                <div class="gl-fish-status-text">
                  Ровный барический фон и слабый ветер поддерживают стабильный выход хищника на бровках 2.5-4.0 м.
                </div>
              </div>
            </div>
          </div>

          <div class="gl-nested-well" aria-label="Вложенная стеклянная панель">
            <div class="gl-nested-well-head">
              <span class="gl-nested-well-title">Окна активности • Вложенная панель (Слой 2)</span>
              <span style="font-size:11.5px;font-weight:800;color:var(--gl-accent);">Глубина: -4px</span>
            </div>
            <div class="gl-nested-grid-2">
              <div class="gl-nested-tile">
                <span class="gl-tile-label">Утренний выход</span>
                <span class="gl-tile-value">82% • Пик</span>
                <span class="gl-tile-sub">06:00 - 09:30</span>
              </div>
              <div class="gl-nested-tile">
                <span class="gl-tile-label">Вечерний выход</span>
                <span class="gl-tile-value">64% • Ровно</span>
                <span class="gl-tile-sub">17:30 - 20:00</span>
              </div>
            </div>
          </div>

          <div class="gl-metrics-row-3">
            <div class="gl-nested-tile" style="padding:8px 10px;">
              <span class="gl-tile-label">Вода</span>
              <span class="gl-tile-value">+4.2°C</span>
            </div>
            <div class="gl-nested-tile" style="padding:8px 10px;">
              <span class="gl-tile-label">Давление</span>
              <span class="gl-tile-value">758 мм</span>
            </div>
            <div class="gl-nested-tile" style="padding:8px 10px;">
              <span class="gl-tile-label">Ветер</span>
              <span class="gl-tile-value">ЮЗ 3 м/с</span>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Стеклянные капсулы видов рыб">
        <div class="gl-pill-strip" style="justify-content:center;">
          <button type="button" class="gl-pill" data-gl-fish-pill="burbot" data-gl-fish-name="Налим" data-gl-fish-score="66">
            <img class="gl-pill-fish-ico" src="assets/fish/burbot.png" data-gl-fish-fallback="burbot" alt="Налим">
            <span>Налим</span>
            <span style="opacity:0.84;">66%</span>
          </button>
          <button type="button" class="gl-pill is-active" data-gl-fish-pill="pike" data-gl-fish-name="Щука" data-gl-fish-score="78">
            <img class="gl-pill-fish-ico" src="assets/fish/pike.png" data-gl-fish-fallback="pike" alt="Щука">
            <span>Щука</span>
            <span style="opacity:0.92;">78%</span>
          </button>
          <button type="button" class="gl-pill" data-gl-fish-pill="perch" data-gl-fish-name="Окунь" data-gl-fish-score="54">
            <img class="gl-pill-fish-ico" src="assets/fish/perch.png" data-gl-fish-fallback="perch" alt="Окунь">
            <span>Окунь</span>
            <span style="opacity:0.84;">54%</span>
          </button>
        </div>
      </section>

      <section aria-label="Стеклянные кнопки">
        <div class="gl-btn-grid">
          <button type="button" class="gl-btn gl-btn-primary" id="glPrimaryActionBtn" data-gl-action="Маршрут на точку">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" stroke="currentColor" stroke-width="2"/>
              <circle cx="12" cy="11" r="2.2" fill="currentColor"/>
            </svg>
            <span>На точку</span>
          </button>
          <button type="button" class="gl-btn" id="glSecondaryActionBtn" data-gl-action="Записать в журнал">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="5" y="3" width="14" height="18" rx="2.5" stroke="currentColor" stroke-width="2"/>
              <path d="M9 8h6M9 12h6M9 16h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span>В журнал</span>
          </button>
        </div>
        <div class="gl-press-status" id="glPressStatus">Нажмите и удерживайте кнопку для проверки физического отклика</div>
      </section>

      <section class="gl-slab gl-controls-card" aria-label="Переключатель сцен и режимов Glass Lab">
        <div class="gl-slab-refract-ring" aria-hidden="true"></div>
        <div class="gl-slab-content" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <div class="gl-controls-label" style="margin-bottom:8px;">Демонстрационные фоновые сцены (6 сред)</div>
            <div class="gl-scene-grid">
              <button type="button" class="gl-scene-btn" data-gl-pick-scene="summer_day">
                <span>Ясный летний день</span>
                <span class="gl-scene-swatch" data-swatch="summer_day"></span>
              </button>
              <button type="button" class="gl-scene-btn" data-gl-pick-scene="overcast">
                <span>Пасмурная погода</span>
                <span class="gl-scene-swatch" data-swatch="overcast"></span>
              </button>
              <button type="button" class="gl-scene-btn" data-gl-pick-scene="rainy">
                <span>Дождливая погода</span>
                <span class="gl-scene-swatch" data-swatch="rainy"></span>
              </button>
              <button type="button" class="gl-scene-btn" data-gl-pick-scene="winter_day">
                <span>Зимний день</span>
                <span class="gl-scene-swatch" data-swatch="winter_day"></span>
              </button>
              <button type="button" class="gl-scene-btn is-active" data-gl-pick-scene="winter_night">
                <span>Зимняя ночь</span>
                <span class="gl-scene-swatch" data-swatch="winter_night"></span>
              </button>
              <button type="button" class="gl-scene-btn" data-gl-pick-scene="autumn_sunset">
                <span>Осенний закат</span>
                <span class="gl-scene-swatch" data-swatch="autumn_sunset"></span>
              </button>
            </div>
          </div>

          <div>
            <div class="gl-controls-label" style="margin-bottom:6px;">Тема KlevPro</div>
            <div class="gl-seg-row">
              <button type="button" class="gl-scene-btn is-active" data-gl-pick-theme="dark" style="justify-content:center;">Тёмная</button>
              <button type="button" class="gl-scene-btn" data-gl-pick-theme="contrast" style="justify-content:center;">Контраст</button>
              <button type="button" class="gl-scene-btn" data-gl-pick-theme="light" style="justify-content:center;">Светлая</button>
            </div>
          </div>

          <div>
            <div class="gl-controls-label" style="margin-bottom:6px;">Режим материала</div>
            <div class="gl-seg-row-2">
              <button type="button" class="gl-scene-btn is-active" data-gl-pick-mode="1" style="justify-content:center;">3D Liquid Glass</button>
              <button type="button" class="gl-scene-btn" data-gl-pick-mode="0" style="justify-content:center;">Tactile Matte</button>
            </div>
          </div>
        </div>
      </section>
    </main>
  `;
}

export function closeGlassLabScreen(fromPopstate = false) {
  if (typeof document === 'undefined') return;
  const overlay = document.getElementById('klevGlassLabOverlay');
  if (overlay) overlay.remove();
  if (document.body) {
    document.body.style.overflow = _prevBodyOverflow;
  }
  if (_popstateHandler && typeof window !== 'undefined') {
    window.removeEventListener('popstate', _popstateHandler);
    _popstateHandler = null;
  }
  if (_keydownHandler && typeof document !== 'undefined') {
    document.removeEventListener('keydown', _keydownHandler);
    _keydownHandler = null;
  }
  if (_historyPushed && !fromPopstate && typeof window !== 'undefined' && window.history) {
    _historyPushed = false;
    try {
      if (window.history.state && window.history.state.klevGlassLab) {
        window.history.back();
      }
    } catch (_e) {}
  } else {
    _historyPushed = false;
  }
}

export function openGlassLabScreen(opts = {}) {
  if (typeof document === 'undefined' || !document.body) return null;

  // Close existing instance if open
  if (document.getElementById('klevGlassLabOverlay')) {
    closeGlassLabScreen(true);
  }

  const initScene = SCENES[opts.scene] ? opts.scene : 'winter_night';
  const currentDocTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  const initTheme = ['dark', 'contrast', 'light'].includes(opts.theme)
    ? opts.theme
    : (['dark', 'contrast', 'light'].includes(currentDocTheme) ? currentDocTheme : 'dark');
  const initGlass = opts.glass === false || opts.glass === '0' ? '0' : '1';

  const overlay = document.createElement('div');
  overlay.id = 'klevGlassLabOverlay';
  overlay.className = 'gl-lab-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Glass Lab 3D Liquid Glass');
  overlay.setAttribute('data-gl-scene', initScene);
  overlay.setAttribute('data-gl-theme', initTheme);
  overlay.setAttribute('data-gl-glass', initGlass);
  overlay.innerHTML = buildGlassLabMarkup();

  _prevBodyOverflow = document.body.style.overflow || '';
  document.body.style.overflow = 'hidden';
  document.body.appendChild(overlay);

  // Inject SVG bevel lens displacement map
  const feImg = overlay.querySelector('#glLensDisplacementImage');
  const dispUrl = buildBevelDisplacementMapDataUrl();
  if (feImg && dispUrl) {
    feImg.setAttribute('href', dispUrl);
    feImg.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', dispUrl);
  }

  // Fish icon SVG fallbacks
  overlay.querySelectorAll('img[data-gl-fish-fallback]').forEach((imgEl) => {
    imgEl.addEventListener('error', () => applyFishFallback(imgEl));
    if (imgEl.complete && imgEl.naturalWidth === 0) {
      applyFishFallback(imgEl);
    }
  });

  const applyScene = (sceneId) => {
    const scene = SCENES[sceneId] || SCENES.winter_night;
    overlay.setAttribute('data-gl-scene', scene.id);
    const photoEl = overlay.querySelector('#glBackdropPhoto');
    const atmoEl = overlay.querySelector('#glBackdropAtmo');
    if (photoEl) {
      photoEl.style.backgroundImage = `url("${scene.photo}"), url("${scene.fallbackPhoto}")`;
      photoEl.style.filter = scene.photoFilter;
    }
    if (atmoEl) {
      atmoEl.style.background = scene.atmoOverlay;
    }
    const locPill = overlay.querySelector('#glLocationPillText');
    if (locPill) {
      locPill.textContent = `${scene.region} • ${scene.weather}`;
    }
    overlay.querySelectorAll('[data-gl-pick-scene]').forEach((btn) => {
      const active = btn.getAttribute('data-gl-pick-scene') === scene.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  const applyTheme = (themeId) => {
    const theme = ['dark', 'contrast', 'light'].includes(themeId) ? themeId : 'dark';
    overlay.setAttribute('data-gl-theme', theme);
    overlay.querySelectorAll('[data-gl-pick-theme]').forEach((btn) => {
      const active = btn.getAttribute('data-gl-pick-theme') === theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  const applyGlassMode = (enabled) => {
    const val = enabled ? '1' : '0';
    overlay.setAttribute('data-gl-glass', val);
    overlay.querySelectorAll('[data-gl-pick-mode]').forEach((btn) => {
      const active = btn.getAttribute('data-gl-pick-mode') === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  // Interactive pointer speculars
  overlay.querySelectorAll('.gl-slab, .gl-btn').forEach((el) => {
    el.addEventListener('pointermove', (ev) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.max(0, Math.min(100, ((ev.clientX - rect.left) / rect.width) * 100));
      const y = Math.max(0, Math.min(100, ((ev.clientY - rect.top) / rect.height) * 100));
      el.style.setProperty('--gl-mx', `${x.toFixed(1)}%`);
      el.style.setProperty('--gl-my', `${y.toFixed(1)}%`);
    }, { passive: true });
  });

  // Physical button press feedback
  const pressStatus = overlay.querySelector('#glPressStatus');
  overlay.querySelectorAll('.gl-btn[data-gl-action]').forEach((btn) => {
    btn.addEventListener('pointerdown', () => btn.classList.add('is-pressed'));
    const release = () => btn.classList.remove('is-pressed');
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('click', () => {
      const label = btn.getAttribute('data-gl-action') || 'Действие';
      if (pressStatus) pressStatus.textContent = `Нажатие подтверждено: ${label}`;
    });
  });

  // Fish pills
  overlay.querySelectorAll('.gl-pill[data-gl-fish-pill]').forEach((pill) => {
    pill.addEventListener('click', () => {
      overlay.querySelectorAll('.gl-pill[data-gl-fish-pill]').forEach((p) => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      const fishName = pill.getAttribute('data-gl-fish-name') || 'Щука';
      const score = pill.getAttribute('data-gl-fish-score') || '78';
      const fid = pill.getAttribute('data-gl-fish-pill') || 'pike';
      const titleEl = overlay.querySelector('#glForecastTitle');
      const scoreEl = overlay.querySelector('#glForecastScore');
      const imgEl = overlay.querySelector('#glForecastFishImg');
      if (titleEl) titleEl.textContent = `Прогноз клёва • ${fishName}`;
      if (scoreEl) scoreEl.textContent = `${score}%`;
      if (imgEl) {
        imgEl.dataset.glFallbackApplied = '0';
        imgEl.setAttribute('data-gl-fish-fallback', fid);
        imgEl.src = `assets/fish/${fid}.png`;
      }
    });
  });

  // Controls
  overlay.querySelectorAll('[data-gl-pick-scene]').forEach((btn) => {
    btn.addEventListener('click', () => applyScene(btn.getAttribute('data-gl-pick-scene')));
  });
  overlay.querySelectorAll('[data-gl-pick-theme]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-gl-pick-theme')));
  });
  overlay.querySelectorAll('[data-gl-pick-mode]').forEach((btn) => {
    btn.addEventListener('click', () => applyGlassMode(btn.getAttribute('data-gl-pick-mode') === '1'));
  });
  overlay.querySelector('#glBackToAppBtn')?.addEventListener('click', () => closeGlassLabScreen(false));

  applyScene(initScene);
  applyTheme(initTheme);
  applyGlassMode(initGlass === '1');

  // Native Back button & Escape support
  if (typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function') {
    try {
      window.history.pushState({ klevGlassLab: true }, '');
      _historyPushed = true;
    } catch (_e) {}
    _popstateHandler = () => closeGlassLabScreen(true);
    window.addEventListener('popstate', _popstateHandler);
  }
  _keydownHandler = (ev) => {
    if (ev.key === 'Escape') closeGlassLabScreen(false);
  };
  document.addEventListener('keydown', _keydownHandler);

  return {
    overlay,
    applyScene,
    applyTheme,
    applyGlassMode,
    close: () => closeGlassLabScreen(false)
  };
}

if (typeof window !== 'undefined') {
  window.__KLEV_GLASS_LAB_API__ = {
    open: openGlassLabScreen,
    close: closeGlassLabScreen,
    SCENES
  };
}
