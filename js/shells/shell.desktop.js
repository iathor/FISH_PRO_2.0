/**
 * Десктопная оболочка «Клёв ПРО 2.0: Круг» (html[data-desktop-web="1"])
 * Строгая изоляция от мобильного веба и Android APK:
 * - Если data-desktop-web !== "1" (и не открыт kp-control-89.html), оболочка НЕ создаёт DOM-узлы
 *   и мгновенно удаляет любые десктопные элементы при переключении в мобильный режим.
 * - Никаких бесконечных MutationObserver-циклов и никакого дублирования контента вкладок 2–7.
 */

import { store } from '../core/store.js?v=2.9.2-r286';
import { router } from '../core/router.js?v=2.9.2-r286';
import { FISH_DB } from '../data/species.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../data/waters.js?v=2.9.2-r286';
import { initRegionalBackdrops, updateRegionalBackdrop } from '../ui/regional-backdrops.js?v=2.9.2-r286';

export const DESKTOP_SIDEBAR_PIN_KEY = 'klev_desktop_sidebar_pinned_v2';
export const DESKTOP_BENTO_ORDER_KEY = 'klev_desktop_bento_order_v2';
export const DESKTOP_BENTO_ORDER_LEGACY_KEY = 'klev_desktop_bento_order_v1';

const DEFAULT_BENTO_ORDER = [
  'fish_strip',
  'radar_sonar',
  'hourly_chart',
  'factors_flasks',
  'tackle_baits',
  'days_10'
];

export const DESKTOP_NAV_ITEMS = [
  { id: 'forecast', route: 'forecast', label: 'Прогноз', iconId: 'icon-forecast' },
  { id: 'geo', route: 'geo', label: 'Карта', iconId: 'icon-map' },
  { id: 'weather', route: 'weather', label: 'Погода', iconId: 'icon-weather' },
  { id: 'fish', route: 'fish', label: 'Рыбы', iconId: 'icon-fish' },
  { id: 'calendar', route: 'calendar', label: 'Календарь', iconId: 'icon-calendar' },
  { id: 'chats', route: 'chats', label: 'Чаты и Круг', iconId: 'icon-chats' },
  { id: 'log', route: 'log', label: 'Журнал', iconId: 'icon-journal', hasJournalBadge: true }
];

let _desktopInitialized = false;
let _draggedBentoCard = null;
let _attrObserver = null;

export function isAdminContour() {
  if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    return document.documentElement.getAttribute('data-admin-contour') === '1';
  }
  return false;
}

export function isDesktopWebModeActive() {
  if (typeof document === 'undefined' || !document.documentElement) return false;
  return document.documentElement.getAttribute('data-desktop-web') === '1';
}

export function isUserRegisteredWithFisherId(state = null) {
  const s = state || (store && typeof store.getState === 'function' ? store.getState() : {});
  const fid = s?.userProfile?.fisherId || s?.fisherId || '';
  if (fid && String(fid).trim().length >= 3) return true;
  try {
    const saved = localStorage.getItem('klev_pro_fisher_id_v1') || localStorage.getItem('klev_fisher_id') || '';
    if (saved && saved.trim().length >= 3) return true;
  } catch (_) {}
  return false;
}

function unmountAllDesktopChrome() {
  if (typeof document === 'undefined') return;
  for (const id of [
    'klevDesktopSidebar',
    'klevDesktopTopBar',
    'desktopTopSearchDropdown',
    'desktopChatContextMenu',
    'desktopMapWaterPassportPanel',
    'desktopCalendarDateInspector'
  ]) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }
  const mapBox = document.getElementById('mapBox');
  if (mapBox) {
    mapBox.style.filter = '';
    mapBox.style.transform = '';
  }
  if (document.documentElement) {
    document.documentElement.classList.remove('desktop-sidebar-expanded');
  }
  if (document.body) {
    document.body.classList.remove('desktop-sidebar-pinned', 'desktop-sidebar-hover-push');
  }
}

function readSidebarPinned() {
  try {
    return localStorage.getItem(DESKTOP_SIDEBAR_PIN_KEY) === '1';
  } catch (_) {
    return false;
  }
}

function writeSidebarPinned(pinned) {
  try {
    localStorage.setItem(DESKTOP_SIDEBAR_PIN_KEY, pinned ? '1' : '0');
  } catch (_) {}
}

function applySidebarPinAndHoverState(pinned, hovered = false) {
  if (typeof document === 'undefined' || !isDesktopWebModeActive()) return;
  const docEl = document.documentElement;
  const body = document.body;
  const expanded = Boolean(pinned || hovered);
  if (docEl) {
    docEl.classList.toggle('desktop-sidebar-expanded', expanded);
  }
  if (body) {
    body.classList.toggle('desktop-sidebar-pinned', Boolean(pinned));
    body.classList.toggle('desktop-sidebar-hover-push', Boolean(!pinned && hovered));
  }
  const pinBtn = document.getElementById('desktopSidebarPinBtn');
  if (pinBtn) {
    pinBtn.classList.toggle('is-pinned', Boolean(pinned));
    pinBtn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
    pinBtn.title = pinned ? 'Открепить боковую панель' : 'Закрепить боковую панель';
  }
}

export function closeDesktopQuickSearchDropdown() {
  if (typeof document === 'undefined') return;
  const dropdown = document.getElementById('desktopTopSearchDropdown');
  if (dropdown) {
    dropdown.classList.remove('is-open');
    dropdown.style.display = 'none';
  }
}

export function navigateDesktopSection(routeId) {
  closeDesktopQuickSearchDropdown();
  const targetRoute = routeId === 'journal' ? 'log' : (routeId === 'circle' ? 'chats' : routeId);

  if (typeof window !== 'undefined' && typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
    window.__KLEV_NAVIGATE_SECTION__(targetRoute);
  } else if (router && typeof router.navigate === 'function') {
    router.navigate(targetRoute);
  } else {
    const navBtn = document.querySelector(`.bottom-nav [data-nav-tab="${targetRoute}"], [data-klev-menu-route="${targetRoute}"]`);
    if (navBtn) navBtn.click();
  }

  syncActiveSidebarItem(targetRoute);
  enhanceActiveDesktopSectionOnce(targetRoute);
}

export function syncActiveSidebarItem(activeRoute = null) {
  if (typeof document === 'undefined' || !isDesktopWebModeActive()) return;
  let route = activeRoute;
  if (!route) {
    const activeSec = document.querySelector('main#app > section.section.active[data-route-section]');
    route = activeSec ? activeSec.getAttribute('data-route-section') : 'forecast';
  }
  if (route === 'circle') route = 'chats';
  if (route === 'journal') route = 'log';

  const buttons = document.querySelectorAll('#klevDesktopSidebar .klev-sidebar-nav-btn[data-desktop-nav]');
  buttons.forEach((btn) => {
    const btnRoute = btn.getAttribute('data-desktop-nav');
    const isAct = btnRoute === route;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-current', isAct ? 'page' : 'false');
  });
}

function updateDesktopChromeFromState(state = null) {
  if (typeof document === 'undefined' || !isDesktopWebModeActive()) return;
  const s = state || (store && typeof store.getState === 'function' ? store.getState() : {});

  // 1. Бейдж статуса Журнала (ЗАКРЫТО / D1 ВКЛ)
  const journalBadge = document.getElementById('desktopSidebarJournalBadge');
  if (journalBadge) {
    const isReg = isUserRegisteredWithFisherId(s);
    journalBadge.textContent = isReg ? 'D1 ВКЛ' : 'ЗАКРЫТО';
    journalBadge.style.borderColor = isReg ? 'rgba(16, 185, 129, 0.55)' : 'rgba(245, 158, 11, 0.55)';
    journalBadge.style.color = isReg ? '#10b981' : '#fbbf24';
  }

  // 2. Локация и водоём в TopBar
  const locMainEl = document.getElementById('desktopTopLocMain');
  const locSubEl = document.getElementById('desktopTopLocSub');
  if (locMainEl) {
    locMainEl.textContent = s?.locLabel || 'Ямало-Ненецкий АО';
  }
  if (locSubEl) {
    const waterTitle = s?.selectedWaterName || WATER_PROFILES[s?.water]?.shortName || 'Река';
    const dObj = s?.weatherDays?.[s?.dayIdx ?? 2] || s?.weatherDays?.[2] || {};
    const wt = dObj?.waterTemp ?? 8;
    const pr = dObj?.pressAvg ?? 754;
    locSubEl.textContent = `${waterTitle} • Вода ${wt > 0 ? '+' + wt : wt}°C • ${pr} мм рт. ст.`;
  }

  // 3. Профиль ID в TopBar
  const profCodeEl = document.getElementById('desktopTopProfileCode');
  if (profCodeEl) {
    const fid = s?.userProfile?.fisherId || s?.fisherId || '';
    profCodeEl.textContent = fid ? `ID: ${fid}` : 'Вход • ID Рыбака';
  }
}

function mountUserDesktopChrome() {
  if (typeof document === 'undefined' || !document.body) return;
  if (!isDesktopWebModeActive() || isAdminContour()) return;

  // 1. Левый Push-Dock Sidebar (#klevDesktopSidebar) — 7 разделов, без Админки и без SOS
  if (!document.getElementById('klevDesktopSidebar')) {
    const aside = document.createElement('aside');
    aside.id = 'klevDesktopSidebar';
    aside.className = 'klev-desktop-only-el';
    aside.setAttribute('aria-label', 'Навигация Клёв ПРО 2.0');

    const navButtonsHtml = DESKTOP_NAV_ITEMS.map((item) => `
      <button type="button" class="klev-sidebar-nav-btn ${item.id === 'forecast' ? 'active' : ''}" data-desktop-nav="${item.route}" title="${item.label}">
        <span class="klev-sidebar-nav-ico">
          <svg class="k-svg" width="20" height="20" viewBox="0 0 24 24" fill="none"><use href="#${item.iconId}"></use></svg>
        </span>
        <span class="klev-sidebar-nav-label">${item.label}</span>
        ${item.hasJournalBadge ? '<span class="klev-sidebar-nav-badge" id="desktopSidebarJournalBadge">ЗАКРЫТО</span>' : ''}
      </button>
    `).join('');

    aside.innerHTML = `
      <div class="klev-sidebar-top">
        <div class="klev-sidebar-brand-head">
          <span class="klev-sidebar-logo-mark">
            <svg class="k-svg" width="20" height="20" viewBox="0 0 24 24" fill="none"><use href="#icon-fish"></use></svg>
          </span>
          <div class="klev-sidebar-brand-title-col">
            <span style="font-size:13.5px;font-weight:900;letter-spacing:0.3px;color:var(--text);">КЛЁВ ПРО 2.0</span>
            <span style="font-size:11px;font-weight:700;color:var(--accent);">КРУГ • ДЕСКТОП</span>
          </div>
          <button type="button" id="desktopSidebarPinBtn" title="Закрепить боковую панель" aria-label="Закрепить боковую панель">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 3h6l1 7 3 3v2H5v-2l3-3 1-7z"/></svg>
          </button>
        </div>
        <nav class="klev-sidebar-nav-list" role="navigation">
          ${navButtonsHtml}
        </nav>
      </div>
      <div class="klev-sidebar-footer">
        <button type="button" class="klev-sidebar-nav-btn" id="desktopSidebarSettingsBtn" title="Настройки">
          <span class="klev-sidebar-nav-ico">
            <svg class="k-svg" width="20" height="20" viewBox="0 0 24 24" fill="none"><use href="#icon-settings"></use></svg>
          </span>
          <span class="klev-sidebar-nav-label">Настройки</span>
        </button>
        <button type="button" class="klev-sidebar-nav-btn" id="desktopSidebarResetBentoBtn" title="Сбросить порядок и ширину блоков Прогноза">
          <span class="klev-sidebar-nav-ico">
            <svg class="k-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
          </span>
          <span class="klev-sidebar-nav-label">Сбросить блоки</span>
        </button>
      </div>
    `;

    document.body.prepend(aside);

    const pinnedInit = readSidebarPinned();
    applySidebarPinAndHoverState(pinnedInit, false);

    aside.addEventListener('mouseenter', () => {
      if (!readSidebarPinned()) applySidebarPinAndHoverState(false, true);
    });
    aside.addEventListener('mouseleave', () => {
      if (!readSidebarPinned()) applySidebarPinAndHoverState(false, false);
    });

    const pinBtn = aside.querySelector('#desktopSidebarPinBtn');
    if (pinBtn) {
      pinBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextPin = !readSidebarPinned();
        writeSidebarPinned(nextPin);
        applySidebarPinAndHoverState(nextPin, true);
      });
    }

    aside.addEventListener('click', (e) => {
      const navBtn = e.target.closest('.klev-sidebar-nav-btn[data-desktop-nav]');
      if (navBtn) {
        e.preventDefault();
        const route = navBtn.getAttribute('data-desktop-nav');
        navigateDesktopSection(route);
        return;
      }
      if (e.target.closest('#desktopSidebarSettingsBtn')) {
        e.preventDefault();
        closeDesktopQuickSearchDropdown();
        const origSettingsBtn = document.getElementById('headerSettingsBtn') || document.querySelector('[data-klev-menu-route="settings"]');
        if (origSettingsBtn) origSettingsBtn.click();
        return;
      }
      if (e.target.closest('#desktopSidebarResetBentoBtn')) {
        e.preventDefault();
        resetDesktopBentoOrder();
      }
    });
  }

  // 2. Верхний 3-колоночный TopBar (#klevDesktopTopBar)
  if (!document.getElementById('klevDesktopTopBar')) {
    const header = document.createElement('header');
    header.id = 'klevDesktopTopBar';
    header.className = 'klev-desktop-only-el';
    header.setAttribute('aria-label', 'Верхняя панель управления');

    header.innerHTML = `
      <div style="display:flex;align-items:center;min-width:0;">
        <button type="button" class="klev-topbar-loc-pill" id="desktopTopLocationBtn" title="Выбрать регион, город или водоём">
          <svg class="k-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" style="color:var(--accent);flex-shrink:0;"><use href="#ui-pin"></use></svg>
          <div style="display:flex;flex-direction:column;min-width:0;">
            <span id="desktopTopLocMain" style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Ямало-Ненецкий АО</span>
            <span id="desktopTopLocSub" style="font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Река • Вода +8°C • 754 мм рт. ст.</span>
          </div>
        </button>
      </div>

      <div class="klev-topbar-search-wrap" id="desktopTopSearchWrap">
        <svg class="k-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" style="position:absolute;left:13px;top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none;"><use href="#map-search"></use></svg>
        <input type="search" id="desktopTopQuickSearchInput" placeholder="Поиск: 115 рыб РФ, водоёмы, разделы (Ctrl+K)..." autocomplete="off" aria-label="Быстрый поиск по рыбе и водоёмам">
        <div id="desktopTopSearchDropdown" role="listbox" aria-label="Результаты быстрого поиска" style="display:none;"></div>
      </div>

      <div class="klev-topbar-actions">
        <button type="button" class="klev-topbar-chip-btn" id="desktopTopGlassToggleBtn" title="Включить или выключить оптику Жидкого стекла">
          <span>Стекло</span>
        </button>
        <button type="button" class="klev-topbar-chip-btn" id="desktopTopThemeCycleBtn" title="Переключить тему: Тёмная / Светлая / Контраст OLED">
          <span>Тема</span>
        </button>
        <button type="button" class="klev-topbar-chip-btn" id="desktopTopProfileBtn" title="Профиль рыбака и облачный D1 бекап">
          <span class="status-dot"></span>
          <span id="desktopTopProfileCode">Вход • ID Рыбака</span>
        </button>
      </div>
    `;

    document.body.prepend(header);
    bindDesktopTopBarEvents(header);
  }

  updateDesktopChromeFromState();
  syncActiveSidebarItem();
}

function renderQuickSearchDropdown(queryText = '') {
  const dropdown = document.getElementById('desktopTopSearchDropdown');
  if (!dropdown || !isDesktopWebModeActive()) return;
  const q = String(queryText || '').trim().toLowerCase();
  if (!q) {
    closeDesktopQuickSearchDropdown();
    return;
  }

  const matchedFish = (FISH_DB || [])
    .filter((f) => f && (String(f.name || '').toLowerCase().includes(q) || String(f.family || '').toLowerCase().includes(q)))
    .slice(0, 6);

  const matchedWaters = Object.entries(WATER_PROFILES || {})
    .filter(([k, w]) => String(w?.name || w?.shortName || k).toLowerCase().includes(q))
    .slice(0, 4);

  const matchedSections = DESKTOP_NAV_ITEMS.filter((it) => it.label.toLowerCase().includes(q));

  if (!matchedFish.length && !matchedWaters.length && !matchedSections.length) {
    dropdown.innerHTML = `<div style="padding:10px;font-size:12.5px;color:var(--muted);text-align:center;">Ничего не найдено по запросу «${q.replace(/[<>&"]/g, '')}»</div>`;
    dropdown.classList.add('is-open');
    dropdown.style.display = 'flex';
    return;
  }

  let html = '';
  if (matchedFish.length) {
    html += `<div style="font-size:11px;font-weight:800;color:var(--accent);padding:2px 6px;">РЫБЫ РФ (${matchedFish.length})</div>`;
    matchedFish.forEach((f) => {
      html += `
        <button type="button" class="klev-sidebar-nav-btn" data-search-pick-fish="${f.id}" style="min-height:36px;padding:6px 10px;font-size:12.5px;">
          <span style="font-weight:800;">${f.name}</span>
          <span style="margin-left:auto;font-size:11px;color:var(--muted);">${f.family || 'Вид РФ'}</span>
        </button>
      `;
    });
  }
  if (matchedWaters.length) {
    html += `<div style="font-size:11px;font-weight:800;color:var(--accent);padding:4px 6px 2px;">ТИПЫ ВОДОЁМОВ</div>`;
    matchedWaters.forEach(([wKey, wObj]) => {
      html += `
        <button type="button" class="klev-sidebar-nav-btn" data-search-pick-water="${wKey}" style="min-height:36px;padding:6px 10px;font-size:12.5px;">
          <span style="font-weight:800;">${wObj.name || wObj.shortName || wKey}</span>
        </button>
      `;
    });
  }
  if (matchedSections.length) {
    html += `<div style="font-size:11px;font-weight:800;color:var(--accent);padding:4px 6px 2px;">РАЗДЕЛЫ</div>`;
    matchedSections.forEach((sec) => {
      html += `
        <button type="button" class="klev-sidebar-nav-btn" data-search-pick-route="${sec.route}" style="min-height:36px;padding:6px 10px;font-size:12.5px;">
          <span style="font-weight:800;">Перейти: ${sec.label}</span>
        </button>
      `;
    });
  }

  dropdown.innerHTML = html;
  dropdown.classList.add('is-open');
  dropdown.style.display = 'flex';
}

function bindDesktopTopBarEvents(headerEl) {
  if (!headerEl) return;

  const locBtn = headerEl.querySelector('#desktopTopLocationBtn');
  if (locBtn) {
    locBtn.addEventListener('click', () => {
      closeDesktopQuickSearchDropdown();
      const origLocBtn = document.getElementById('headerLocationQuickBtn') || document.getElementById('headerStatusBlock');
      if (origLocBtn) origLocBtn.click();
    });
  }

  const glassBtn = headerEl.querySelector('#desktopTopGlassToggleBtn');
  if (glassBtn) {
    glassBtn.addEventListener('click', () => {
      closeDesktopQuickSearchDropdown();
      const origGlassBtn = document.getElementById('headerLiquidGlassBtn');
      if (origGlassBtn) {
        origGlassBtn.click();
      } else {
        const cur = document.documentElement.getAttribute('data-liquid-glass') !== '0' ? '0' : '1';
        document.documentElement.setAttribute('data-liquid-glass', cur);
      }
    });
  }

  const themeBtn = headerEl.querySelector('#desktopTopThemeCycleBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      closeDesktopQuickSearchDropdown();
      const origThemeBtn = document.getElementById('headerThemeBtn');
      if (origThemeBtn) {
        origThemeBtn.click();
      } else {
        const cur = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = cur === 'dark' ? 'light' : (cur === 'light' ? 'contrast' : 'dark');
        document.documentElement.setAttribute('data-theme', next);
      }
    });
  }

  const profBtn = headerEl.querySelector('#desktopTopProfileBtn');
  if (profBtn) {
    profBtn.addEventListener('click', () => {
      closeDesktopQuickSearchDropdown();
      if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_GLASS_AUTH_MODAL__ === 'function') {
        window.__KLEV_OPEN_GLASS_AUTH_MODAL__();
        return;
      }
      if (typeof window !== 'undefined' && typeof window.openAuthAndBackupModal === 'function') {
        window.openAuthAndBackupModal();
        return;
      }
      const origProf = document.getElementById('headerProfileBtn');
      if (origProf) origProf.click();
    });
  }

  const searchInput = headerEl.querySelector('#desktopTopQuickSearchInput');
  const dropdown = headerEl.querySelector('#desktopTopSearchDropdown');
  if (searchInput && dropdown) {
    searchInput.addEventListener('input', (e) => {
      renderQuickSearchDropdown(e.target.value);
    });
    searchInput.addEventListener('focus', (e) => {
      if (String(e.target.value || '').trim().length > 0) {
        renderQuickSearchDropdown(e.target.value);
      }
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        searchInput.value = '';
        closeDesktopQuickSearchDropdown();
        searchInput.blur();
      }
    });

    dropdown.addEventListener('click', (e) => {
      const fishBtn = e.target.closest('[data-search-pick-fish]');
      if (fishBtn) {
        const fid = fishBtn.getAttribute('data-search-pick-fish');
        if (fid && store && typeof store.dispatch === 'function') {
          store.dispatch({ type: 'SET_FISH', payload: fid });
        }
        searchInput.value = '';
        closeDesktopQuickSearchDropdown();
        return;
      }
      const waterBtn = e.target.closest('[data-search-pick-water]');
      if (waterBtn) {
        const wid = waterBtn.getAttribute('data-search-pick-water');
        if (wid && store && typeof store.dispatch === 'function') {
          store.dispatch({ type: 'SET_WATER', payload: wid });
        }
        searchInput.value = '';
        closeDesktopQuickSearchDropdown();
        return;
      }
      const routeBtn = e.target.closest('[data-search-pick-route]');
      if (routeBtn) {
        const r = routeBtn.getAttribute('data-search-pick-route');
        searchInput.value = '';
        closeDesktopQuickSearchDropdown();
        if (r) navigateDesktopSection(r);
      }
    });
  }
}

// ============================================================================
// ПОРЯДОК БЛОКОВ ВКЛАДКИ ПРОГНОЗ И HTML5 DRAG-AND-DROP СТРОГО ЗА РУЧКУ .drag-handle
// ============================================================================
export function applySavedBentoOrder(rootContainer = document) {
  if (typeof document === 'undefined' || !isDesktopWebModeActive()) return;
  const grid = (rootContainer || document).querySelector('.klev-desktop-bento-grid-12, .klev-desktop-bento-grid');
  if (!grid) return;

  let savedOrder = null;
  try {
    const raw = localStorage.getItem(DESKTOP_BENTO_ORDER_KEY) || localStorage.getItem(DESKTOP_BENTO_ORDER_LEGACY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= 2) savedOrder = parsed;
    }
  } catch (_) {}

  if (savedOrder && savedOrder.length) {
    const cards = Array.from(grid.querySelectorAll(':scope > .bento-card[data-bento-card-id]'));
    const currentOrder = cards.map((c) => c.getAttribute('data-bento-card-id'));
    const desiredOrder = savedOrder.filter((id) => currentOrder.includes(id));
    currentOrder.forEach((id) => {
      if (!desiredOrder.includes(id)) desiredOrder.push(id);
    });

    const isSameOrder = currentOrder.length === desiredOrder.length && currentOrder.every((id, idx) => id === desiredOrder[idx]);
    if (!isSameOrder) {
      desiredOrder.forEach((id) => {
        const card = cards.find((c) => c.getAttribute('data-bento-card-id') === id);
        if (card) grid.appendChild(card);
      });
    }
  }

  bindBentoGridDragAndDropOnce(grid);
}

function saveCurrentBentoOrder(grid) {
  if (!grid) return;
  const ids = Array.from(grid.querySelectorAll(':scope > .bento-card[data-bento-card-id]'))
    .map((c) => c.getAttribute('data-bento-card-id'))
    .filter(Boolean);
  try {
    localStorage.setItem(DESKTOP_BENTO_ORDER_KEY, JSON.stringify(ids));
    localStorage.setItem(DESKTOP_BENTO_ORDER_LEGACY_KEY, JSON.stringify(ids));
  } catch (_) {}
}

export function resetDesktopBentoOrder() {
  try {
    localStorage.removeItem(DESKTOP_BENTO_ORDER_KEY);
    localStorage.removeItem(DESKTOP_BENTO_ORDER_LEGACY_KEY);
  } catch (_) {}
  const grid = document.querySelector('.klev-desktop-bento-grid-12, .klev-desktop-bento-grid');
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll(':scope > .bento-card[data-bento-card-id]'));
  DEFAULT_BENTO_ORDER.forEach((id) => {
    const card = cards.find((c) => c.getAttribute('data-bento-card-id') === id);
    if (card) grid.appendChild(card);
  });
}

function bindBentoGridDragAndDropOnce(grid) {
  if (!grid || grid._klevDndBound) return;
  grid._klevDndBound = true;

  grid.addEventListener('mousedown', (e) => {
    const handle = e.target.closest('.drag-handle, .bento-drag-handle');
    const card = e.target.closest('.bento-card[data-bento-card-id]');
    if (card) {
      card.setAttribute('draggable', handle ? 'true' : 'false');
    }
  });

  grid.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.bento-card[data-bento-card-id]');
    if (!card || card.getAttribute('draggable') !== 'true') {
      e.preventDefault();
      return;
    }
    _draggedBentoCard = card;
    card.classList.add('is-dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', card.getAttribute('data-bento-card-id') || '');
      } catch (_) {}
    }
  });

  grid.addEventListener('dragover', (e) => {
    if (!_draggedBentoCard) return;
    e.preventDefault();
    const overCard = e.target.closest('.bento-card[data-bento-card-id]');
    if (!overCard || overCard === _draggedBentoCard || overCard.parentElement !== grid) return;
    const rect = overCard.getBoundingClientRect();
    const after = (e.clientY - rect.top) > rect.height * 0.5 || (e.clientX - rect.left) > rect.width * 0.5;
    if (after) {
      grid.insertBefore(_draggedBentoCard, overCard.nextSibling);
    } else {
      grid.insertBefore(_draggedBentoCard, overCard);
    }
  });

  grid.addEventListener('dragend', () => {
    if (_draggedBentoCard) {
      _draggedBentoCard.classList.remove('is-dragging');
      _draggedBentoCard.setAttribute('draggable', 'false');
      _draggedBentoCard = null;
      saveCurrentBentoOrder(grid);
    }
  });
}

// ============================================================================
// НЕНАВЯЗЧИВЫЕ РАСШИРЕНИЯ ВКЛАДОК 2–7 БЕЗ ДУБЛИРОВАНИЯ НАТИВНЫХ БЛОКОВ
// ============================================================================
function enhanceActiveDesktopSectionOnce(routeId = '') {
  if (typeof document === 'undefined' || !isDesktopWebModeActive()) return;

  // Вкладка Карта (#secGeo): компактный переключатель 3 слоёв (Схема 3D / Гибрид Яндекс / Ночь) и сворачиваемый Паспорт водоёма
  if (routeId === 'geo' || !routeId) {
    const secGeo = document.getElementById('secGeo');
    if (secGeo && !secGeo.querySelector('#desktopMapWaterPassportPanel')) {
      const bar = document.createElement('div');
      bar.id = 'desktopMapWaterPassportPanel';
      bar.className = 'klev-desktop-only-el glass-panel';
      bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 14px;margin-bottom:10px;border-radius:16px;';
      const s = store && typeof store.getState === 'function' ? store.getState() : {};
      const wName = s?.selectedWaterName || WATER_PROFILES[s?.water]?.name || 'Водоём региона';
      bar.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span class="pill pill-ice" style="font-size:11.5px;font-weight:800;">Паспорт водоёма</span>
          <strong style="font-size:13px;color:var(--text);">${wName}</strong>
          <span style="font-size:12px;color:var(--muted);">Глубина: ${Number(s?.depth || 3.5).toFixed(1)} м • Течение: умеренное (0.3 м/с)</span>
        </div>
        <div class="map-layer-switcher" style="display:inline-flex;align-items:center;gap:6px;">
          <button type="button" class="pill-btn active" data-desktop-map-layer="scheme3d" style="padding:5px 11px;font-size:12px;">Схема 3D</button>
          <button type="button" class="pill-btn" data-desktop-map-layer="hybrid" style="padding:5px 11px;font-size:12px;">Гибрид Яндекс</button>
          <button type="button" class="pill-btn" data-desktop-map-layer="night" style="padding:5px 11px;font-size:12px;">Ночь</button>
          <button type="button" class="pill-btn" id="desktopMap3DTiltToggleBtn" style="padding:5px 11px;font-size:12px;" title="Наклон камеры 45 градусов">3D Наклон 45°</button>
        </div>
      `;
      secGeo.prepend(bar);

      bar.addEventListener('click', (e) => {
        const layerBtn = e.target.closest('[data-desktop-map-layer]');
        if (layerBtn) {
          bar.querySelectorAll('[data-desktop-map-layer]').forEach((b) => b.classList.remove('active'));
          layerBtn.classList.add('active');
          const mode = layerBtn.getAttribute('data-desktop-map-layer');
          const mapBox = document.getElementById('mapBox');
          if (mapBox) {
            mapBox.style.filter = mode === 'night' ? ' brightness(0.78) contrast(1.12) saturate(0.88)' : 'none';
          }
          return;
        }
        const tiltBtn = e.target.closest('#desktopMap3DTiltToggleBtn');
        if (tiltBtn) {
          tiltBtn.classList.toggle('active');
          const mapBox = document.getElementById('mapBox');
          if (mapBox) {
            const tilted = tiltBtn.classList.contains('active');
            mapBox.style.transform = tilted ? 'perspective(1400px) rotateX(14deg)' : 'none';
            mapBox.style.transition = 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)';
          }
        }
      });
    }
  }

  // Вкладка Календарь (#secCalendar): компактный правый инспектор даты (#desktopCalendarDateInspector) с 3 зонами (zone-archive, zone-exact, zone-bio)
  if (routeId === 'calendar' || !routeId) {
    const secCal = document.getElementById('secCalendar');
    if (secCal && !secCal.querySelector('#desktopCalendarDateInspector')) {
      const insp = document.createElement('div');
      insp.id = 'desktopCalendarDateInspector';
      insp.className = 'klev-desktop-only-el glass-panel';
      insp.style.cssText = 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 14px;margin-bottom:12px;border-radius:16px;';
      insp.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="pill zone-archive" style="font-size:11.5px;font-weight:800;">АРХИВ 4Ч + УЛОВ</span>
          <span class="pill zone-exact" style="font-size:11.5px;font-weight:800;color:var(--good);">ТОЧНЫЙ ПРОГНОЗ (ДНИ 1–3)</span>
          <span class="pill zone-bio" style="font-size:11.5px;font-weight:800;color:var(--accent);">БИО-СОЛУНАР (ДНИ 4–30)</span>
        </div>
        <span style="font-size:12px;color:var(--muted);font-weight:700;">Выберите день в сетке календаря для детальной сводки клёва</span>
      `;
      secCal.prepend(insp);
    }
  }
}

let _isSyncingDesktopLayout = false;
let _backdropsInitialized = false;
let _lastObservedDesktopAttr = null;
let _lastObservedAdminAttr = null;

export function syncDesktopLayout(fromMutationObserver = false) {
  if (_isSyncingDesktopLayout) return false;
  _isSyncingDesktopLayout = true;
  try {
    if (!fromMutationObserver && typeof window !== 'undefined' && typeof window.__KLEV_SYNC_DESKTOP_WEB_ATTR__ === 'function') {
      try {
        window.__KLEV_SYNC_DESKTOP_WEB_ATTR__();
      } catch (_) {}
    }

    const activeDesktop = isDesktopWebModeActive();
    const adminActive = isAdminContour();

    if (!activeDesktop && !adminActive) {
      unmountAllDesktopChrome();
      return false;
    }

    if (activeDesktop || adminActive) {
      if (!_backdropsInitialized) {
        _backdropsInitialized = true;
        initRegionalBackdrops(store);
      } else {
        updateRegionalBackdrop(store && typeof store.getState === 'function' ? store.getState() : {});
      }
    }

    if (activeDesktop && !adminActive) {
      mountUserDesktopChrome();
      applySavedBentoOrder(document);
      enhanceActiveDesktopSectionOnce();
    }

    return true;
  } finally {
    _isSyncingDesktopLayout = false;
  }
}

export function initDesktopShell() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (_desktopInitialized) {
    syncDesktopLayout(false);
    return;
  }
  _desktopInitialized = true;

  syncDesktopLayout(false);

  if (store && typeof store.subscribe === 'function') {
    store.subscribe((nextState) => {
      if (!isDesktopWebModeActive() && !isAdminContour()) return;
      updateDesktopChromeFromState(nextState);
      updateRegionalBackdrop(nextState || {});
      syncActiveSidebarItem(nextState?.route || null);
      setTimeout(() => {
        if (isDesktopWebModeActive() && !isAdminContour()) {
          applySavedBentoOrder(document);
          enhanceActiveDesktopSectionOnce(nextState?.route || '');
        }
      }, 24);
    });
  }

  if (typeof MutationObserver !== 'undefined' && document.documentElement) {
    _lastObservedDesktopAttr = document.documentElement.getAttribute('data-desktop-web');
    _lastObservedAdminAttr = document.documentElement.getAttribute('data-admin-contour');
    _attrObserver = new MutationObserver(() => {
      const curDesk = document.documentElement.getAttribute('data-desktop-web');
      const curAdm = document.documentElement.getAttribute('data-admin-contour');
      if (curDesk === _lastObservedDesktopAttr && curAdm === _lastObservedAdminAttr) {
        return;
      }
      _lastObservedDesktopAttr = curDesk;
      _lastObservedAdminAttr = curAdm;
      syncDesktopLayout(true);
    });
    _attrObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-desktop-web', 'data-admin-contour']
    });
  }


  // Нативное десктопное меню по правому клику мыши (contextmenu) на сообщениях в разделе Чаты и Круг (#secChats и #klevFullScreenChatPortal)
  document.addEventListener('contextmenu', (e) => {
    if (!isDesktopWebModeActive()) return;
    const msgEl = e.target && e.target.closest ? e.target.closest('[data-chat-msg-bubble], #secChats [data-msg-id], #secChats .chat-msg-bubble') : null;
    if (!msgEl) return;
    e.preventDefault();
    const actSpan = msgEl.querySelector('[data-chat-msg-actions]');
    if (actSpan) {
      const isShown = actSpan.style.display !== 'none';
      actSpan.style.display = isShown ? 'none' : 'inline-flex';
      return;
    }
    const actBtn = msgEl.querySelector('[data-chat-msg-actions-toggle], .chat-msg-more-btn');
    if (actBtn) actBtn.click();
  });

  let _desktopResizeTimer = null;
  window.addEventListener('resize', () => {
    if (_desktopResizeTimer) clearTimeout(_desktopResizeTimer);
    _desktopResizeTimer = setTimeout(() => {
      _desktopResizeTimer = null;
      syncDesktopLayout(false);
    }, 120);
  }, { passive: true });
}

// Автоматический запуск десктопной оболочки при загрузке бандла (с защитой от рекурсии MutationObserver)
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.__KLEV_INIT_DESKTOP_SHELL__ = initDesktopShell;
  window.__KLEV_SYNC_DESKTOP_LAYOUT__ = syncDesktopLayout;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initDesktopShell(), { once: true });
  } else {
    initDesktopShell();
  }
  setTimeout(() => syncDesktopLayout(true), 35);
  setTimeout(() => syncDesktopLayout(true), 220);
}
