/**
 * @file shell.desktop.js
 * @description Полнофункциональная десктоп-оболочка iOS 26 / visionOS Liquid Glass & Bento Grid
 * для релиза «Клёв ПРО 2.0: Круг» (v2.9.2 r278, код сборки 293278).
 * Изолирована в контуре html[data-desktop-web="1"].
 * Строго 0 эмодзи (только векторные SVG-иконки stroke-width: 1.75px и чистый текст).
 * Категорический запрет на «Админку» и «SOS» в пользовательском десктопе (window.__KLEV_ADMIN_CONTOUR__ !== true).
 */

import { safeModuleRun, events } from '../core/events.js?v=2.9.2-r278';
import { store } from '../core/store.js?v=2.9.2-r278';
import { router } from '../core/router.js?v=2.9.2-r278';
import { storage } from '../core/storage.js?v=2.9.2-r278';
import { formatLocalYYYYMMDD, fmtDeltaPress } from '../core/format.js?v=2.9.2-r278';
import { getCompatibleMethods, getSeasonalBaitsForContext, SPOT_CATEGORIES } from '../core/config.js?v=2.9.2-r278';
import { RU } from '../i18n/ru.js?v=2.9.2-r278';
import { FISH_DB, getLocalizedFishDisplayName } from '../data/species.js?v=2.9.2-r278';
import { WATER_PROFILES, getAvailableWaterTypes } from '../data/waters.js?v=2.9.2-r278';
import { RUSSIA_WATERS, RUSSIA_CITIES, getNearestRussianWaters } from '../data/russia-waters.js?v=2.9.2-r278';
import { getSpotEcoregion, isSpeciesInGeoRange } from '../data/basins.js?v=2.9.2-r278';
import { closeModal, openModal, showToast, escapeHtml, flashHighlightElement } from '../ui/components.js?v=2.9.2-r278';
import { renderFishVisual, renderFiveFish } from '../ui/svg.js?v=2.9.2-r278';
import {
 initRegionalBackdrops,
 updateRegionalBackdrop,
 resolveBackdropScene
} from '../ui/regional-backdrops.js?v=2.9.2-r278';
import { fishModule } from '../modules/fish/fish.module.js?v=2.9.2-r278';
import {
 forecastModule,
 calcDayBest,
 calcHourly,
 getBestBiteWindowText,
 calcDynamicRig
} from '../modules/forecast/forecast.module.js?v=2.9.2-r278';
import { geoModule } from '../modules/geo/geo.module.js?v=2.9.2-r278';
import { weatherModule, computeMoon } from '../modules/weather/weather.module.js?v=2.9.2-r278';
import { calendarModule } from '../modules/calendar/calendar.module.js?v=2.9.2-r278';
import { circleModule } from '../modules/circle/circle.module.js?v=2.9.2-r278';
import { logModule } from '../modules/log/log.module.js?v=2.9.2-r278';

const SIDEBAR_PIN_STORAGE_KEY = 'klev_desktop_sidebar_pinned_v2';
const BENTO_ORDER_STORAGE_KEY = 'klev_desktop_bento_order_v2';
const MAP_3D_TILT_STORAGE_KEY = 'klev_desktop_map_3d_tilt_v2';
const MAP_PASSPORT_COLLAPSED_KEY = 'klev_desktop_map_passport_collapsed_v2';

const DEFAULT_BENTO_ORDER = [
 'fish_strip',
 'radar_sonar',
 'hourly_chart',
 'factors_flasks',
 'tackle_baits',
 'days_10'
];

const DEFAULT_BENTO_SPANS = {
 fish_strip: 'span-12',
 radar_sonar: 'span-5',
 hourly_chart: 'span-7',
 factors_flasks: 'span-6',
 tackle_baits: 'span-6',
 days_10: 'span-12'
};

const DESKTOP_PAIRED_NEIGHBORS = {
 radar_sonar: 'hourly_chart',
 hourly_chart: 'radar_sonar',
 factors_flasks: 'tackle_baits',
 tackle_baits: 'factors_flasks',
 fish_strip: 'days_10',
 days_10: 'fish_strip'
};

/* Векторные SVG-иконки со строгой толщиной линий stroke-width: 1.75px (0 эмодзи) */
const DESKTOP_SVG_ICONS = {
 brandLogo: `<svg class="k-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>`,
 pin: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4.5l-4 4L7 10l-1.5 1.5 7 7L14 17l1.5-4 4-4"/><path d="M9 15l-4.5 4.5"/><path d="M14.5 4L20 9.5"/></svg>`,
 forecast: `<svg class="k-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 12l5.5-5.5"/><path d="M12 3v3"/><path d="M21 12h-3"/><circle cx="12" cy="12" r="2"/></svg>`,
 geo: `<svg class="k-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z"/><path d="M9 3v15"/><path d="M15 6v15"/></svg>`,
 weather: `<svg class="k-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`,
 fish: `<svg class="k-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z"/><path d="M2 12l-1.5-3.5L5 10.5"/><path d="M2 12l-1.5 3.5L5 13.5"/><circle cx="16.5" cy="10.8" r="1.2" fill="currentColor"/></svg>`,
 calendar: `<svg class="k-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18"/><path d="M8 3v4"/><path d="M16 3v4"/></svg>`,
 chats: `<svg class="k-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
 log: `<svg class="k-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 7h6"/><path d="M9 11h6"/><path d="M9 15h4"/></svg>`,
 settings: `<svg class="k-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z"/></svg>`,
 resetLayout: `<svg class="k-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`,
 locationPin: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>`,
 search: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`,
 waterDrop: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z"/></svg>`,
 themeMoon: `<svg class="k-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>`,
 themeSun: `<svg class="k-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>`,
 themeContrast: `<svg class="k-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17V3.5z" fill="currentColor"/></svg>`,
 userShield: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l7 3.2v5.8c0 5-3 9.3-7 10.8-4-1.5-7-5.8-7-10.8V5.7l7-3.2z"/></svg>`,
 layers3d: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`,
 compass: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16,8 13.5,13.5 8,16 10.5,10.5"/></svg>`,
 lock: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
 radio: `<svg class="k-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>`
};

let _sidebarHoverTimer = null;
let _searchActiveIndex = -1;
let _searchFlatItems = [];
let _glareRafPending = false;
let _lastPointerEvent = null;
let _draggedBentoCard = null;
let _dragAllowedFromHandle = false;
let _expandedDesktopFishId = null;
let _desktopFishScopeFilter = 'water'; // 'water' | 'region' | 'all115'
let _desktopFishDietFilter = 'all'; // 'all' | 'predator' | 'peaceful'
let _desktopCalendarTargetFish = '__best_water__';
let _desktopCalendarSelectedDateStr = '';
let _desktopCalendarMonthOffset = 0;
let _desktopChatsActiveContour = 'circle_35km'; // 'circle_35km' | 'regional' | 'dm' | 'crew' | 'support'
let _sectionMutationObserver = null;
let _isApplyingDesktopEnhancements = false;

/**
 * Проверка активного десктопного режима (html[data-desktop-web="1"])
 */
export function isDesktopWebModeActive() {
 if (typeof window === 'undefined' || typeof document === 'undefined') return false;
 const docEl = document.documentElement;
 if (!docEl) return false;
 if (docEl.getAttribute('data-desktop-web') === '1') return true;
 const width = window.innerWidth || docEl.clientWidth || 1024;
 return width >= 900 && docEl.getAttribute('data-apk-webview') !== '1';
}

/**
 * Проверка контура администратора ( строго только kp-control-89.html )
 */
function isAdminContour() {
 return Boolean(typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true);
}

/**
 * Подключение таблицы стилей css/desktop-liquid-glass.css, если она ещё не подключена в <head>
 */
function ensureDesktopLiquidGlassStylesheet() {
 if (typeof document === 'undefined' || !document.head) return;
 if (document.getElementById('klevDesktopLiquidGlassCss')) return;
 const existing = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).find(
 l => (l.getAttribute('href') || '').includes('desktop-liquid-glass.css')
 );
 if (existing) {
 existing.id = 'klevDesktopLiquidGlassCss';
 return;
 }
 const link = document.createElement('link');
 link.id = 'klevDesktopLiquidGlassCss';
 link.rel = 'stylesheet';
 link.href = 'css/desktop-liquid-glass.css?v=2.9.2-r278';
 document.head.appendChild(link);
}

/**
 * Безопасный вызов движка региональных и биотопных SVG-панорам
 */
function safeResolveBackdropScene(stateObj) {
 try {
 if (typeof resolveBackdropScene === 'function') {
 return resolveBackdropScene(stateObj);
 }
 if (typeof window !== 'undefined' && window.__KLEV_BACKDROP_ENGINE__ && typeof window.__KLEV_BACKDROP_ENGINE__.resolveBackdropScene === 'function') {
 return window.__KLEV_BACKDROP_ENGINE__.resolveBackdropScene(stateObj);
 }
 } catch (_e) {}
 return {
 sceneKey: 'default_scene',
 regionId: 'arctic_yanao',
 regionTitle: stateObj?.locAdmin1 || 'Регион РФ',
 biotopeId: 'river_taiga',
 biotopeTitle: 'Таёжная река',
 timeOfDay: 'day',
 season: 'open_water'
 };
}

function safeInitRegionalBackdrops() {
 try {
 if (typeof initRegionalBackdrops === 'function') {
 return initRegionalBackdrops();
 }
 if (typeof window !== 'undefined' && window.__KLEV_BACKDROP_ENGINE__ && typeof window.__KLEV_BACKDROP_ENGINE__.initRegionalBackdrops === 'function') {
 return window.__KLEV_BACKDROP_ENGINE__.initRegionalBackdrops();
 }
 } catch (_e) {}
 return null;
}

function safeUpdateRegionalBackdrop(stateObj) {
 try {
 if (typeof updateRegionalBackdrop === 'function') {
 return updateRegionalBackdrop(stateObj);
 }
 if (typeof window !== 'undefined' && window.__KLEV_BACKDROP_ENGINE__ && typeof window.__KLEV_BACKDROP_ENGINE__.updateRegionalBackdrop === 'function') {
 return window.__KLEV_BACKDROP_ENGINE__.updateRegionalBackdrop(stateObj);
 }
 } catch (_e) {}
 return safeResolveBackdropScene(stateObj);
}

/**
 * Синхронизация атрибутов десктопной раскладки на <html>
 */
function syncDesktopLayout() {
 if (typeof window === 'undefined' || typeof document === 'undefined') return;
 const docEl = document.documentElement;
 if (!docEl) return;
 const width = window.innerWidth || docEl.clientWidth || 1024;
 if (width >= 900) {
 if (docEl.getAttribute('data-device-layout') !== 'desktop-tablet') {
 docEl.setAttribute('data-device-layout', 'desktop-tablet');
 }
 if (docEl.getAttribute('data-apk-webview') !== '1') {
 docEl.setAttribute('data-desktop-web', '1');
 }
 } else if (typeof window.__KLEV_SYNC_DEVICE_LAYOUT__ === 'function') {
 window.__KLEV_SYNC_DEVICE_LAYOUT__();
 }

 if (isAdminContour()) {
 docEl.setAttribute('data-admin-contour', '1');
 } else {
 docEl.removeAttribute('data-admin-contour');
 purgeAdminAndSosFromUserDesktop();
 }
}

/**
 * Категорический запрет на «Админку» и «SOS» в пользовательском десктопе
 */
function purgeAdminAndSosFromUserDesktop() {
 if (typeof document === 'undefined' || isAdminContour()) return;
 const sidebar = document.getElementById('klevDesktopSidebar');
 if (sidebar) {
 sidebar.querySelectorAll('[data-desktop-nav="admin"], [data-desktop-nav="sos"], .klev-sidebar-sos-btn, #desktopSidebarSosBtn, #desktopSidebarAdminBtn').forEach(el => el.remove());
 }
 const topbar = document.getElementById('klevDesktopTopBar');
 if (topbar) {
 topbar.querySelectorAll('[data-desktop-nav="admin"], [data-desktop-nav="sos"], #desktopTopSosBtn, #desktopTopAdminBtn').forEach(el => el.remove());
 }
 if (isDesktopWebModeActive()) {
 const mobileSosBtn = document.getElementById('bottomQuickSosBtn');
 if (mobileSosBtn) mobileSosBtn.style.display = 'none';
 const topAdminBtn = document.getElementById('topNavAdminBtn');
 if (topAdminBtn) topAdminBtn.style.display = 'none';
 }
}

/**
 * Чтение и сохранение состояния булавки сайдбара (localStorage['klev_desktop_sidebar_pinned_v2'])
 */
function isSidebarPinned() {
 try {
 const raw = localStorage.getItem(SIDEBAR_PIN_STORAGE_KEY);
 return raw === '1' || raw === 'true';
 } catch (_e) {
 return false;
 }
}

function setSidebarPinned(pinned) {
 const isPinned = Boolean(pinned);
 try {
 localStorage.setItem(SIDEBAR_PIN_STORAGE_KEY, isPinned ? '1' : '0');
 } catch (_e) {}
 if (typeof document !== 'undefined' && document.documentElement) {
 document.documentElement.setAttribute('data-sidebar-pinned', isPinned ? '1' : '0');
 }
 const sidebar = document.getElementById('klevDesktopSidebar');
 if (sidebar && isPinned) {
 sidebar.classList.remove('is-hover-expanded');
 }
 const pinBtn = document.getElementById('desktopSidebarPinBtn');
 if (pinBtn) {
 pinBtn.setAttribute('aria-pressed', isPinned ? 'true' : 'false');
 pinBtn.title = isPinned ? 'Открепить панель (свернуть в док 72px)' : 'Закрепить панель (Push-Grid Reflow 238px)';
 }
}

/**
 * Проверка статуса авторизации рыбака (гость FP_XXRZYYYY vs авторизованный D1 ВКЛ)
 */
function getFisherAuthInfo(stateObj) {
 const s = stateObj || store.getState();
 if (circleModule && typeof circleModule.getCurrentFisherIdentity === 'function') {
 const ident = circleModule.getCurrentFisherIdentity(s);
 const fid = String(ident.fisherId || 'FP_89RZ0001').trim().toUpperCase();
 const isGuest = Boolean(!ident.isRegistered || ident.isTemporaryReserve || /^FP_\d{2}RZ\d{4}$/i.test(fid));
 const callsign = ident.isOwner ? 'iAthor' : (ident.login || ident.callsign || (isGuest ? 'Гость' : 'Рыболов'));
 return {
 fisherId: fid,
 callsign,
 isOwner: Boolean(ident.isOwner && isAdminContour()),
 isRegistered: !isGuest,
 isGuest
 };
 }
 const up = s?.userProfile || {};
 const rawFid = String(up.fisherId || 'FP_89RZ0001').trim().toUpperCase();
 const isGuest = Boolean(!rawFid || /^FP_\d{2}RZ\d{4}$/i.test(rawFid) || up.isTemporaryReserve);
 const callsign = String(up.login || up.callsign || (isGuest ? 'Гость' : 'Рыболов')).trim();
 return {
 fisherId: rawFid,
 callsign,
 isOwner: false,
 isRegistered: !isGuest,
 isGuest
 };
}

/**
 * Оформление десктопной панели администратора (kp-control-89.html, window.__KLEV_ADMIN_CONTOUR__ === true)
 * в едином стиле iOS 26 Liquid Glass с региональным пейзажным фоном
 */
function enhanceAdminDesktopContour() {
 if (typeof document === 'undefined' || !isAdminContour()) return;
 document.documentElement.setAttribute('data-admin-contour', '1');
 document.documentElement.setAttribute('data-desktop-web', '1');
 safeInitRegionalBackdrops();
 const scene = safeUpdateRegionalBackdrop(store.getState());
 const subEl = document.getElementById('headerSeasonSubText');
 if (subEl && scene) {
 subEl.innerHTML = `<span>Консоль D1 • ${escapeHtml(scene.regionTitle)} (${escapeHtml(scene.biotopeTitle)}) • 152-ФЗ</span>`;
 }
}

/**
 * Создание и монтирование левой выдвижной панели #klevDesktopSidebar
 * и верхней контекстной строки #klevDesktopTopBar (только в пользовательском контуре)
 */
function mountUserDesktopChrome() {
 if (typeof document === 'undefined' || !document.body) return;
 if (isAdminContour()) {
 enhanceAdminDesktopContour();
 return;
 }

 const pinned = isSidebarPinned();
 document.documentElement.setAttribute('data-sidebar-pinned', pinned ? '1' : '0');

 // 1. Левая выдвижная панель #klevDesktopSidebar (Push-Dock Left Sidebar)
 let sidebar = document.getElementById('klevDesktopSidebar');
 if (!sidebar) {
 sidebar = document.createElement('aside');
 sidebar.id = 'klevDesktopSidebar';
 sidebar.setAttribute('aria-label', 'Навигационная панель Клёв ПРО 2.0');
 sidebar.innerHTML = `
 <div class="klev-sidebar-top">
 <div class="klev-sidebar-brand-row">
 <div class="klev-sidebar-logo-wrap" id="desktopSidebarBrandLogo" title="Клёв ПРО 2.0: Круг • Тактическая экосистема рыбалки" style="cursor:pointer;">
 <span class="klev-sidebar-logo-badge">${DESKTOP_SVG_ICONS.brandLogo}</span>
 <div style="min-width:0;overflow:hidden;">
 <div class="klev-sidebar-brand-title">КЛЁВ ПРО 2.0</div>
 <div id="desktopSidebarWaterStatusSub" class="klev-sidebar-lbl" style="font-size:11.5px;color:var(--accent);font-weight:700;">Чистая вода</div>
 </div>
 </div>
 <button type="button" class="klev-sidebar-pin-btn" id="desktopSidebarPinBtn" aria-label="Закрепить панель" aria-pressed="${pinned ? 'true' : 'false'}" title="Закрепить панель">
 ${DESKTOP_SVG_ICONS.pin}
 </button>
 </div>

 <nav class="klev-sidebar-nav-list" role="navigation" aria-label="Основные разделы">
 <button type="button" class="klev-sidebar-nav-btn active" data-desktop-nav="forecast" title="Прогноз клёва">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.forecast}</span>
 <span class="klev-sidebar-lbl">Прогноз</span>
 </button>
 <button type="button" class="klev-sidebar-nav-btn" data-desktop-nav="geo" title="Карта водоёмов и батиметрия">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.geo}</span>
 <span class="klev-sidebar-lbl">Карта</span>
 </button>
 <button type="button" class="klev-sidebar-nav-btn" data-desktop-nav="weather" title="Погода, барограф и термоклин">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.weather}</span>
 <span class="klev-sidebar-lbl">Погода</span>
 </button>
 <button type="button" class="klev-sidebar-nav-btn" data-desktop-nav="fish" title="Ихтиобаза 115 видов РФ">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.fish}</span>
 <span class="klev-sidebar-lbl">Рыбы</span>
 </button>
 <button type="button" class="klev-sidebar-nav-btn" data-desktop-nav="calendar" title="Трёхзонный календарь клёва">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.calendar}</span>
 <span class="klev-sidebar-lbl">Календарь</span>
 </button>
 <button type="button" class="klev-sidebar-nav-btn" data-desktop-nav="chats" title="Чаты и Круг ±35 км">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.chats}</span>
 <span class="klev-sidebar-lbl" style="display:inline-flex;align-items:center;justify-content:space-between;flex:1;gap:6px;">
 <span>Чаты и Круг</span>
 <span id="desktopSidebarChatsUnreadBadge" class="pill pill-bad" style="display:none;font-size:11px;padding:1px 6px;font-weight:900;">0</span>
 </span>
 </button>
 <button type="button" class="klev-sidebar-nav-btn" data-desktop-nav="log" title="Журнал уловов и синхронизация D1">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.log}</span>
 <span class="klev-sidebar-lbl" style="display:inline-flex;align-items:center;justify-content:space-between;flex:1;gap:6px;">
 <span>Журнал</span>
 <span id="desktopSidebarJournalBadge" style="font-size:10.5px;padding:2px 6px;border-radius:999px;font-weight:900;letter-spacing:0.2px;">ЗАКРЫТО</span>
 </span>
 </button>
 </nav>
 </div>

 <div class="klev-sidebar-footer">
 <button type="button" class="klev-sidebar-nav-btn" id="desktopSidebarSettingsBtn" title="Настройки приложения и профиля">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.settings}</span>
 <span class="klev-sidebar-lbl">Настройки</span>
 </button>
 <button type="button" class="klev-sidebar-nav-btn" id="desktopResetBentoLayoutBtn" title="Сбросить порядок и ширину блоков к эталону">
 <span class="klev-sidebar-ico">${DESKTOP_SVG_ICONS.resetLayout}</span>
 <span class="klev-sidebar-lbl">Сбросить блоки</span>
 </button>
 </div>
 `;
 document.body.prepend(sidebar);
 bindDesktopSidebarEvents(sidebar);
 }

 // 2. Верхняя контекстная строка #klevDesktopTopBar (строго 3-колоночный CSS Grid)
 let topbar = document.getElementById('klevDesktopTopBar');
 if (!topbar) {
 topbar = document.createElement('header');
 topbar.id = 'klevDesktopTopBar';
 topbar.setAttribute('aria-label', 'Верхняя контекстная панель Клёв ПРО 2.0');
 topbar.innerHTML = `
 <!-- Левая ячейка: капсула текущей локации, водоёма, глубины и названия пейзажной сцены -->
 <div class="klev-topbar-col-left">
 <button type="button" class="klev-topbar-chip klev-topbar-loc-pill" id="desktopTopLocCapsule" title="Нажмите для выбора водоёма или точки на карте">
 <span style="color:var(--accent);display:inline-flex;align-items:center;flex-shrink:0;">${DESKTOP_SVG_ICONS.locationPin}</span>
 <span id="desktopTopLocText" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800;">Загрузка локации...</span>
 </button>
 </div>

 <!-- Центральная ячейка: стеклянная строка быстрого поиска рыбы или водоёма + компактная кнопка Водоём -->
 <div class="klev-topbar-col-center" style="position:relative;overflow:visible;">
 <div id="desktopTopQuickSearchWrap" style="position:relative;flex:1;max-width:440px;min-width:160px;display:flex;align-items:center;">
 <span style="position:absolute;left:11px;color:var(--muted);pointer-events:none;display:inline-flex;align-items:center;">${DESKTOP_SVG_ICONS.search}</span>
 <input
 type="search"
 id="desktopTopQuickSearchInput"
 autocomplete="off"
 spellcheck="false"
 placeholder="Быстрый поиск водоёма, города или рыбы (115 видов)..."
 aria-label="Быстрый поиск рыбы или водоёма"
 style="width:100%;height:38px;padding:6px 12px 6px 34px;border-radius:12px;background:var(--slot-bg);border:1px solid var(--slot-border);color:var(--text);font-size:13px;font-weight:700;outline:none;"
 >
 <div
 id="desktopTopSearchDropdown"
 role="listbox"
 aria-label="Результаты быстрого поиска"
 style="display:none;position:absolute;top:44px;left:0;right:0;max-height:380px;overflow-y:auto;z-index:4200;padding:8px;border-radius:16px;background:var(--card-bg);backdrop-filter:var(--glass-blur);-webkit-backdrop-filter:var(--glass-blur);border:1.5px solid var(--card-border-top);box-shadow:var(--card-shadow);flex-direction:column;gap:6px;"
 ></div>
 </div>
 <button type="button" class="klev-topbar-btn klev-topbar-water-pill" id="desktopTopWaterSelectBtn" title="Быстрый выбор типа водоёма и глубины ловли">
 <span style="color:var(--accent);display:inline-flex;align-items:center;flex-shrink:0;">${DESKTOP_SVG_ICONS.waterDrop}</span>
 <span id="desktopTopWaterBtnLabel" style="white-space:nowrap;">Водоём</span>
 </button>
 </div>

 <!-- Правая ячейка: переключатель темы, переключатель поверхности, капсула Рыболовного ID и кнопка Настройки -->
 <div class="klev-topbar-col-right">
 <div class="klev-topbar-chip" id="desktopTopThemeSwitch" role="group" aria-label="Переключатель темы" style="padding:3px 6px;gap:4px;">
 <button type="button" class="card-span-btn" data-desktop-theme="dark" title="Тёмная тема" style="min-height:28px;padding:3px 8px;display:inline-flex;align-items:center;gap:4px;">
 ${DESKTOP_SVG_ICONS.themeMoon}<span>Тёмная</span>
 </button>
 <button type="button" class="card-span-btn" data-desktop-theme="light" title="Светлая тема" style="min-height:28px;padding:3px 8px;display:inline-flex;align-items:center;gap:4px;">
 ${DESKTOP_SVG_ICONS.themeSun}<span>Светлая</span>
 </button>
 <button type="button" class="card-span-btn" data-desktop-theme="contrast" title="Контрастная тема OLED" style="min-height:28px;padding:3px 8px;display:inline-flex;align-items:center;gap:4px;">
 ${DESKTOP_SVG_ICONS.themeContrast}<span>OLED</span>
 </button>
 </div>

 <div class="klev-topbar-chip" id="desktopTopGlassSwitch" role="group" aria-label="Переключатель поверхности" style="padding:3px 6px;gap:4px;">
 <button type="button" class="card-span-btn" data-desktop-glass="1" title="Поверхность Стекло iOS 26 Liquid Glass" style="min-height:28px;padding:3px 8px;">Стекло iOS</button>
 <button type="button" class="card-span-btn" data-desktop-glass="0" title="Обычный матовый корпус без размытия" style="min-height:28px;padding:3px 8px;">Обычный</button>
 </div>

 <button type="button" class="klev-topbar-btn" id="desktopTopFisherIdBtn" title="Рыболовный ID и облачная синхронизация D1">
 <span style="color:var(--accent);display:inline-flex;align-items:center;flex-shrink:0;">${DESKTOP_SVG_ICONS.userShield}</span>
 <span id="desktopTopFisherIdLabel" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">ID: Гость</span>
 </button>

 <button type="button" class="klev-topbar-btn" id="desktopTopSettingsBtn" title="Настройки приложения" aria-label="Настройки">
 ${DESKTOP_SVG_ICONS.settings}
 <span>Настройки</span>
 </button>
 </div>
 `;
 document.body.prepend(topbar);
 bindDesktopTopBarEvents(topbar);
 }

 purgeAdminAndSosFromUserDesktop();
 updateDesktopChromeFromStore(store.getState());
}

/**
 * Привязка событий левого сайдбара #klevDesktopSidebar (включая hover-intent 180ms и булавку)
 */
function bindDesktopSidebarEvents(sidebar) {
 if (!sidebar || sidebar.__desktopSidebarBound) return;
 sidebar.__desktopSidebarBound = true;

 // Защита от случайного сдвига экрана: hover-intent 180ms, когда панель не закреплена булавкой
 sidebar.addEventListener('pointerenter', () => {
 if (isSidebarPinned()) return;
 if (_sidebarHoverTimer) clearTimeout(_sidebarHoverTimer);
 _sidebarHoverTimer = setTimeout(() => {
 if (!isSidebarPinned()) {
 sidebar.classList.add('is-hover-expanded');
 }
 }, 180);
 });

 sidebar.addEventListener('pointerleave', () => {
 if (_sidebarHoverTimer) {
 clearTimeout(_sidebarHoverTimer);
 _sidebarHoverTimer = null;
 }
 sidebar.classList.remove('is-hover-expanded');
 });

 const pinBtn = sidebar.querySelector('#desktopSidebarPinBtn');
 if (pinBtn) {
 pinBtn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 const nextPinned = !isSidebarPinned();
 setSidebarPinned(nextPinned);
 showToast(
 nextPinned
 ? 'Панель закреплена (Push-Grid Reflow 238px)'
 : 'Панель свёрнута в компактный док (72px)',
 'info'
 );
 });
 }

 const brandLogo = sidebar.querySelector('#desktopSidebarBrandLogo');
 if (brandLogo) {
 brandLogo.addEventListener('click', () => {
 router.navigate('forecast');
 });
 }

 sidebar.querySelectorAll('[data-desktop-nav]').forEach(btn => {
 btn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 const targetRoute = btn.getAttribute('data-desktop-nav') || 'forecast';
 if (targetRoute === 'admin' || targetRoute === 'sos') return;
 router.navigate(targetRoute);
 updateDesktopChromeFromStore(store.getState());
 });
 });

 const settingsBtn = sidebar.querySelector('#desktopSidebarSettingsBtn');
 if (settingsBtn) {
 settingsBtn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 if (fishModule && typeof fishModule.openOnboardingModal === 'function') {
 fishModule.openOnboardingModal(true, 'app');
 }
 });
 }

 const resetBentoBtn = sidebar.querySelector('#desktopResetBentoLayoutBtn');
 if (resetBentoBtn) {
 resetBentoBtn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 resetDesktopBentoLayoutToDefault();
 });
 }
}

/**
 * Привязка событий верхней контекстной панели #klevDesktopTopBar
 * (поиск с клавиатурной навигацией ArrowDown/ArrowUp/Enter/Escape, выбор водоёма, тема, стекло, ID, настройки)
 */
function bindDesktopTopBarEvents(topbar) {
 if (!topbar || topbar.__desktopTopBarBound) return;
 topbar.__desktopTopBarBound = true;

 const locCapsule = topbar.querySelector('#desktopTopLocCapsule');
 if (locCapsule) {
 locCapsule.addEventListener('click', (e) => {
 e.preventDefault();
 router.navigate('geo');
 });
 }

 const waterBtn = topbar.querySelector('#desktopTopWaterSelectBtn');
 if (waterBtn) {
 waterBtn.addEventListener('click', (e) => {
 e.preventDefault();
 openDesktopQuickWaterSelectModal();
 });
 }

 const searchInput = topbar.querySelector('#desktopTopQuickSearchInput');
 const dropdown = topbar.querySelector('#desktopTopSearchDropdown');

 if (searchInput && dropdown) {
 searchInput.addEventListener('focus', () => {
 renderQuickSearchDropdown(searchInput.value, dropdown);
 });

 searchInput.addEventListener('input', () => {
 _searchActiveIndex = -1;
 renderQuickSearchDropdown(searchInput.value, dropdown);
 });

 searchInput.addEventListener('keydown', (e) => {
 if (e.key === 'Escape') {
 e.stopPropagation();
 dropdown.style.display = 'none';
 searchInput.blur();
 return;
 }
 if (dropdown.style.display === 'none' || !_searchFlatItems.length) {
 if (e.key === 'ArrowDown') {
 renderQuickSearchDropdown(searchInput.value, dropdown);
 }
 return;
 }
 if (e.key === 'ArrowDown') {
 e.preventDefault();
 _searchActiveIndex = (_searchActiveIndex + 1) % _searchFlatItems.length;
 highlightQuickSearchOption(dropdown, _searchActiveIndex);
 } else if (e.key === 'ArrowUp') {
 e.preventDefault();
 _searchActiveIndex = (_searchActiveIndex - 1 + _searchFlatItems.length) % _searchFlatItems.length;
 highlightQuickSearchOption(dropdown, _searchActiveIndex);
 } else if (e.key === 'Enter') {
 e.preventDefault();
 const chosen = _searchFlatItems[_searchActiveIndex >= 0 ? _searchActiveIndex : 0];
 if (chosen) {
 applyQuickSearchSelection(chosen, searchInput, dropdown);
 }
 }
 });

 dropdown.addEventListener('click', (e) => {
 const opt = e.target.closest('[data-quick-search-idx]');
 if (!opt) return;
 e.preventDefault();
 e.stopPropagation();
 const idx = parseInt(opt.getAttribute('data-quick-search-idx'), 10);
 if (Number.isFinite(idx) && _searchFlatItems[idx]) {
 applyQuickSearchSelection(_searchFlatItems[idx], searchInput, dropdown);
 }
 });

 document.addEventListener('click', (e) => {
 if (!e.target.closest('#desktopTopQuickSearchWrap')) {
 dropdown.style.display = 'none';
 }
 });
 }

 // Переключатель темы (Тёмная / Светлая / OLED)
 topbar.querySelectorAll('[data-desktop-theme]').forEach(btn => {
 btn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 const nextTheme = btn.getAttribute('data-desktop-theme') || 'dark';
 store.dispatch({ type: 'SET_THEME', payload: nextTheme });
 if (typeof window.__KLEV_APPLY_THEME__ === 'function') {
 window.__KLEV_APPLY_THEME__(nextTheme, true);
 } else {
 document.documentElement.setAttribute('data-theme', nextTheme);
 }
 updateDesktopChromeFromStore(store.getState());
 });
 });

 // Переключатель поверхности (Стекло iOS / Обычный)
 topbar.querySelectorAll('[data-desktop-glass]').forEach(btn => {
 btn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 const isGlass = btn.getAttribute('data-desktop-glass') === '1';
 store.dispatch({ type: 'SET_LIQUID_GLASS', payload: isGlass });
 if (typeof window.__KLEV_APPLY_LIQUID_GLASS__ === 'function') {
 window.__KLEV_APPLY_LIQUID_GLASS__(isGlass, true);
 } else {
 document.documentElement.setAttribute('data-liquid-glass', isGlass ? '1' : '0');
 }
 updateDesktopChromeFromStore(store.getState());
 });
 });

 // Капсула Рыболовного ID
 const fisherIdBtn = topbar.querySelector('#desktopTopFisherIdBtn');
 if (fisherIdBtn) {
 fisherIdBtn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 const auth = getFisherAuthInfo(store.getState());
 if (auth.isGuest && circleModule && typeof circleModule.openAuthAndBackupModal === 'function') {
 circleModule.openAuthAndBackupModal();
 } else if (fishModule && typeof fishModule.openOnboardingModal === 'function') {
 fishModule.openOnboardingModal(true, 'auth');
 }
 });
 }

 // Кнопка Настройки в TopBar
 const topSettingsBtn = topbar.querySelector('#desktopTopSettingsBtn');
 if (topSettingsBtn) {
 topSettingsBtn.addEventListener('click', (e) => {
 e.preventDefault();
 e.stopPropagation();
 if (fishModule && typeof fishModule.openOnboardingModal === 'function') {
 fishModule.openOnboardingModal(true, 'app');
 }
 });
 }
}

/**
 * Рендер выпадающего списка быстрого поиска (#desktopTopSearchDropdown)
 * с разделением на 2 группы: «Водоёмы и города РФ» и «Виды рыб»
 */
function renderQuickSearchDropdown(rawQuery, dropdownEl) {
 if (!dropdownEl) return;
 const s = store.getState();
 const q = String(rawQuery || '').trim().toLowerCase();

 // Группа 1: Водоёмы и города РФ
 const waterMatches = [];
 const nearbyList = Array.isArray(s.nearbyWaters) && s.nearbyWaters.length
 ? s.nearbyWaters
 : getNearestRussianWaters(s.lat || 55.75, s.lon || 37.62, s.basinCode, s.isCoastal, 16, 120);

 for (const nw of nearbyList) {
 if (!nw || !nw.name) continue;
 if (!q || nw.name.toLowerCase().includes(q) || String(nw.region || '').toLowerCase().includes(q)) {
 waterMatches.push({
 kind: 'water',
 title: nw.name,
 subtitle: `${nw.region || s.locAdmin1 || 'РФ'} • ${WATER_PROFILES[nw.wType]?.shortName || 'Водоём'}`,
 lat: Number.isFinite(Number(nw.lat)) ? Number(nw.lat) : s.lat,
 lon: Number.isFinite(Number(nw.lon)) ? Number(nw.lon) : s.lon,
 wType: nw.wType || s.water || 'small_river',
 depth: Number(nw.defD || WATER_PROFILES[nw.wType]?.defD || s.depth || 2.5)
 });
 }
 if (waterMatches.length >= 5) break;
 }

 if (q.length >= 2) {
 for (const rw of RUSSIA_WATERS) {
 if (waterMatches.length >= 7) break;
 if (!rw || !rw.name) continue;
 if (rw.name.toLowerCase().includes(q) || String(rw.region || '').toLowerCase().includes(q)) {
 if (!waterMatches.some(x => x.title === rw.name)) {
 waterMatches.push({
 kind: 'water',
 title: rw.name,
 subtitle: `${rw.region || 'РФ'} • ${WATER_PROFILES[rw.wType]?.shortName || 'Водоём'}`,
 lat: rw.lat,
 lon: rw.lon,
 wType: rw.wType || 'big_river',
 depth: WATER_PROFILES[rw.wType]?.defD || 3.5
 });
 }
 }
 }
 for (const rc of RUSSIA_CITIES) {
 if (waterMatches.length >= 9) break;
 if (!rc || !rc.name) continue;
 if (rc.name.toLowerCase().includes(q) || String(rc.admin1 || '').toLowerCase().includes(q)) {
 waterMatches.push({
 kind: 'city',
 title: rc.name,
 subtitle: `${rc.admin1 || 'Город РФ'} (${Number(rc.lat).toFixed(2)}°N, ${Number(rc.lon).toFixed(2)}°E)`,
 lat: rc.lat,
 lon: rc.lon
 });
 }
 }
 }

 // Группа 2: Виды рыб (из 115 видов РФ)
 const fishMatches = [];
 for (const f of FISH_DB) {
 if (!f) continue;
 const localName = getLocalizedFishDisplayName(f, s.basinCode, s.locAdmin1, s.lat, s.lon);
 const matchName = f.name.toLowerCase().includes(q) ||
 localName.toLowerCase().includes(q) ||
 String(f.latin || '').toLowerCase().includes(q) ||
 (Array.isArray(f.aliases) && f.aliases.some(a => String(a).toLowerCase().includes(q)));
 if (!q || matchName) {
 fishMatches.push({
 kind: 'fish',
 fishId: f.id,
 title: localName,
 subtitle: `${f.family || f.group || 'Ихтиобаза РФ'} • Горизонт ${f.depthOpt?.[0] ?? 1}–${f.depthOpt?.[1] ?? 4} м`
 });
 }
 if (fishMatches.length >= 7) break;
 }

 _searchFlatItems = [...waterMatches, ...fishMatches];
 if (_searchFlatItems.length === 0) {
 dropdownEl.innerHTML = `
 <div style="padding:10px 12px;font-size:12.5px;color:var(--muted);text-align:center;">
 Ничего не найдено по запросу «${escapeHtml(rawQuery)}»
 </div>
 `;
 dropdownEl.style.display = 'flex';
 return;
 }

 let flatIdx = 0;
 let html = '';

 if (waterMatches.length > 0) {
 html += `<div style="font-size:11px;font-weight:900;color:var(--accent);text-transform:uppercase;letter-spacing:0.4px;padding:4px 8px 2px;">Водоёмы и города РФ</div>`;
 for (const wm of waterMatches) {
 const idx = flatIdx++;
 html += `
 <button type="button" class="klev-quick-search-item" data-quick-search-idx="${idx}" role="option" style="width:100%;padding:7px 10px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--text);display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;cursor:pointer;">
 <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:800;">${escapeHtml(wm.title)}</span>
 <span style="font-size:11.5px;color:var(--muted);white-space:nowrap;flex-shrink:0;">${escapeHtml(wm.subtitle)}</span>
 </button>
 `;
 }
 }

 if (fishMatches.length > 0) {
 html += `<div style="font-size:11px;font-weight:900;color:var(--good);text-transform:uppercase;letter-spacing:0.4px;padding:6px 8px 2px;border-top:1px solid rgba(165,228,255,0.14);">Виды рыб</div>`;
 for (const fm of fishMatches) {
 const idx = flatIdx++;
 html += `
 <button type="button" class="klev-quick-search-item" data-quick-search-idx="${idx}" role="option" style="width:100%;padding:7px 10px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--text);display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;cursor:pointer;">
 <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:800;">${escapeHtml(fm.title)}</span>
 <span style="font-size:11.5px;color:var(--muted);white-space:nowrap;flex-shrink:0;">${escapeHtml(fm.subtitle)}</span>
 </button>
 `;
 }
 }

 dropdownEl.innerHTML = html;
 dropdownEl.style.display = 'flex';
}

function highlightQuickSearchOption(dropdownEl, activeIdx) {
 if (!dropdownEl) return;
 const items = dropdownEl.querySelectorAll('[data-quick-search-idx]');
 items.forEach((el, idx) => {
 const isAct = idx === activeIdx;
 el.style.background = isAct ? 'rgba(0, 229, 255, 0.22)' : 'transparent';
 el.style.borderColor = isAct ? 'var(--accent)' : 'transparent';
 if (isAct && typeof el.scrollIntoView === 'function') {
 el.scrollIntoView({ block: 'nearest' });
 }
 });
}

function applyQuickSearchSelection(item, inputEl, dropdownEl) {
 if (!item) return;
 if (dropdownEl) dropdownEl.style.display = 'none';
 if (inputEl) inputEl.value = '';

 if (item.kind === 'fish' && item.fishId) {
 store.dispatch({ type: 'SET_FISH', payload: item.fishId });
 showToast(`Выбрана рыба: ${item.title}`, 'good');
 if (store.getState().route === 'fish') {
 _expandedDesktopFishId = item.fishId;
 enhanceDesktopFishSection();
 } else if (store.getState().route === 'calendar') {
 _desktopCalendarTargetFish = item.fishId;
 enhanceDesktopCalendarSection();
 }
 return;
 }

 if (item.kind === 'water') {
 if (Number.isFinite(item.lat) && Number.isFinite(item.lon)) {
 if (geoModule && typeof geoModule.setLocation === 'function') {
 geoModule.setLocation(item.lat, item.lon, false);
 } else {
 store.dispatch({
 type: 'SET_LOCATION',
 payload: { lat: item.lat, lon: item.lon, hasUserLocation: true }
 });
 }
 }
 store.dispatch({
 type: 'SET_WATER',
 payload: {
 water: item.wType || 'small_river',
 depth: item.depth || 2.5,
 selectedWaterName: item.title
 }
 });
 showToast(`Выбран водоём: ${item.title}`, 'good');
 return;
 }

 if (item.kind === 'city' && Number.isFinite(item.lat) && Number.isFinite(item.lon)) {
 if (geoModule && typeof geoModule.setLocation === 'function') {
 geoModule.setLocation(item.lat, item.lon, false);
 } else {
 store.dispatch({
 type: 'SET_LOCATION',
 payload: { lat: item.lat, lon: item.lon, locLabel: item.title, hasUserLocation: true }
 });
 }
 showToast(`Локация обновлена: ${item.title}`, 'good');
 }
}

/**
 * Модальное окно быстрого выбора водоёма и глубины по кнопке #desktopTopWaterSelectBtn («Водоём»)
 */
function openDesktopQuickWaterSelectModal() {
 const s = store.getState();
 const availTypes = getAvailableWaterTypes(s.basinCode, s.lat, s.lon);
 const nearWaters = Array.isArray(s.nearbyWaters) && s.nearbyWaters.length
 ? s.nearbyWaters
 : getNearestRussianWaters(s.lat || 55.75, s.lon || 37.62, s.basinCode, s.isCoastal, 12, 120);

 const html = `
 <div style="display:flex;flex-direction:column;gap:12px;">
 <div style="font-size:12.5px;color:var(--muted);font-weight:700;">
 Текущая локация: <b style="color:var(--text);">${escapeHtml(s.locLabel || 'Россия')}</b> (${escapeHtml(s.locAdmin1 || s.basinName || 'РФ')})
 </div>
 <div>
 <div style="font-size:12px;font-weight:800;color:var(--accent);margin-bottom:6px;text-transform:uppercase;">Ближайшие водоёмы региона:</div>
 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
 ${nearWaters.slice(0, 8).map(w => {
 const isAct = s.selectedWaterName === w.name;
 return `
 <button type="button" class="btn btn-sm ${isAct ? 'btn-accent' : ''}" data-modal-pick-water-name="${escapeHtml(w.name)}" data-modal-pick-water-type="${escapeHtml(w.wType || 'small_river')}" data-modal-pick-water-depth="${Number(w.defD || WATER_PROFILES[w.wType]?.defD || 2.5)}" style="justify-content:flex-start;min-height:38px;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
 <span>${escapeHtml(w.name)}</span>
 </button>
 `;
 }).join('')}
 </div>
 </div>
 <div>
 <div style="font-size:12px;font-weight:800;color:var(--accent);margin-bottom:6px;text-transform:uppercase;">Биотоп и рабочая глубина:</div>
 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
 ${availTypes.map(wt => {
 const prof = WATER_PROFILES[wt] || WATER_PROFILES.small_river;
 const isAct = s.water === wt;
 return `
 <button type="button" class="btn btn-sm ${isAct ? 'btn-good' : ''}" data-modal-pick-biotope="${escapeHtml(wt)}" data-modal-pick-depth="${prof.defD}" style="justify-content:space-between;min-height:38px;">
 <span>${escapeHtml(prof.shortName || prof.name)}</span>
 <span style="opacity:0.8;font-size:11.5px;">~${prof.defD} м</span>
 </button>
 `;
 }).join('')}
 </div>
 </div>
 </div>
 `;

 const footerHtml = `
 <button type="button" class="btn btn-accent" id="modalOpenFullMapBtn">Открыть карту глубин</button>
 <button type="button" class="btn" data-modal-close>Закрыть</button>
 `;

 openModal('Выбор водоёма и биотопа', html, (bodyEl, footerEl) => {
 bodyEl?.querySelectorAll('[data-modal-pick-water-name]').forEach(btn => {
 btn.addEventListener('click', () => {
 const wName = btn.getAttribute('data-modal-pick-water-name') || '';
 const wType = btn.getAttribute('data-modal-pick-water-type') || 'small_river';
 const wDepth = parseFloat(btn.getAttribute('data-modal-pick-water-depth')) || 2.5;
 store.dispatch({
 type: 'SET_WATER',
 payload: { water: wType, depth: wDepth, selectedWaterName: wName }
 });
 closeModal();
 showToast(`Водоём: ${wName} (~${wDepth.toFixed(1)} м)`, 'good');
 });
 });

 bodyEl?.querySelectorAll('[data-modal-pick-biotope]').forEach(btn => {
 btn.addEventListener('click', () => {
 const wType = btn.getAttribute('data-modal-pick-biotope') || 'small_river';
 const wDepth = parseFloat(btn.getAttribute('data-modal-pick-depth')) || 2.5;
 const prof = WATER_PROFILES[wType] || WATER_PROFILES.small_river;
 store.dispatch({
 type: 'SET_WATER',
 payload: { water: wType, depth: wDepth, selectedWaterName: prof.shortName || '' }
 });
 closeModal();
 showToast(`Биотоп: ${prof.shortName} (~${wDepth.toFixed(1)} м)`, 'good');
 });
 });

 const mapBtn = (footerEl || bodyEl)?.querySelector('#modalOpenFullMapBtn');
 if (mapBtn) {
 mapBtn.addEventListener('click', () => {
 closeModal();
 router.navigate('geo');
 });
 }
 }, true, { hideTopClose: true, footerHtml });
}

/**
 * Синхронизация состояния #klevDesktopSidebar, #klevDesktopTopBar и #klevDesktopBackdropStage со store
 */
function updateDesktopChromeFromStore(stateObj) {
 const s = stateObj || store.getState();
 const scene = safeUpdateRegionalBackdrop(s);

 if (isAdminContour()) {
 enhanceAdminDesktopContour();
 return;
 }

 const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
 const waterTitle = s.selectedWaterName || prof.shortName || 'Водоём';
 const depthVal = Number.isFinite(Number(s.depth)) ? Number(s.depth).toFixed(1) : '2.5';
 const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
 const ice = day.iceState || s.iceState || 'open_water';
 const wTemp = day.waterTemp ?? 8;

 // 1. Обновление левого сайдбара
 const sidebar = document.getElementById('klevDesktopSidebar');
 if (sidebar) {
 const waterSub = sidebar.querySelector('#desktopSidebarWaterStatusSub');
 if (waterSub) {
 const iceLabel = ice === 'ice_safe'
 ? `Лёд ~${day.iceThickness || s.iceThickness || 14} см`
 : (ice === 'ice_danger' ? 'Опасный лёд' : (ice === 'ice_slush' ? 'Шуга' : 'Открытая вода'));
 waterSub.textContent = `${iceLabel} • +${wTemp}°C`;
 }

 const curRoute = s.route || 'forecast';
 sidebar.querySelectorAll('[data-desktop-nav]').forEach(btn => {
 const navAttr = btn.getAttribute('data-desktop-nav');
 const isAct = navAttr === 'chats'
 ? (curRoute === 'chats' || curRoute === 'circle')
 : (navAttr === curRoute);
 btn.classList.toggle('active', isAct);
 btn.setAttribute('aria-current', isAct ? 'page' : 'false');
 });

 // Бейдж непрочитанных сообщений в «Чаты и Круг»
 const unreadBadge = sidebar.querySelector('#desktopSidebarChatsUnreadBadge');
 if (unreadBadge) {
 const unreadCnt = (Array.isArray(s.chatMessages) ? s.chatMessages : []).filter(m => m && m.unread).length;
 if (unreadCnt > 0) {
 unreadBadge.textContent = `+${unreadCnt}`;
 unreadBadge.style.display = 'inline-flex';
 } else {
 unreadBadge.style.display = 'none';
 }
 }

 // Динамический бейдж раздела «Журнал» (#desktopSidebarJournalBadge):
 // янтарный «ЗАКРЫТО» для гостя FP_XXRZYYYY и зелёный «D1 ВКЛ» для авторизованного рыбака
 const journalBadge = sidebar.querySelector('#desktopSidebarJournalBadge');
 if (journalBadge) {
 const auth = getFisherAuthInfo(s);
 if (auth.isGuest) {
 journalBadge.textContent = 'ЗАКРЫТО';
 journalBadge.style.background = 'rgba(245, 158, 11, 0.20)';
 journalBadge.style.border = '1px solid rgba(245, 158, 11, 0.65)';
 journalBadge.style.color = '#fbbf24';
 } else {
 journalBadge.textContent = 'D1 ВКЛ';
 journalBadge.style.background = 'rgba(16, 185, 129, 0.22)';
 journalBadge.style.border = '1px solid rgba(16, 185, 129, 0.65)';
 journalBadge.style.color = '#34d399';
 }
 }
 }

 // 2. Обновление верхней контекстной строки #klevDesktopTopBar
 const topbar = document.getElementById('klevDesktopTopBar');
 if (topbar) {
 const locText = topbar.querySelector('#desktopTopLocText');
 if (locText) {
 const sceneLabel = scene ? `${scene.regionTitle} • ${scene.biotopeTitle}` : (s.locAdmin1 || 'РФ');
 locText.textContent = `${s.locLabel || 'Локация'} • ${waterTitle} (${depthVal} м) • ${sceneLabel}`;
 }

 const waterBtnLbl = topbar.querySelector('#desktopTopWaterBtnLabel');
 if (waterBtnLbl) {
 waterBtnLbl.textContent = `Водоём: ${waterTitle}`;
 }

 const effTheme = document.documentElement.getAttribute('data-theme') || (s.theme === 'light' ? 'light' : (s.theme === 'contrast' ? 'contrast' : 'dark'));
 topbar.querySelectorAll('[data-desktop-theme]').forEach(btn => {
 const tVal = btn.getAttribute('data-desktop-theme');
 btn.classList.toggle('active', tVal === effTheme);
 });

 const isGlassOn = s.liquidGlass !== false && document.documentElement.getAttribute('data-liquid-glass') !== '0';
 topbar.querySelectorAll('[data-desktop-glass]').forEach(btn => {
 const gVal = btn.getAttribute('data-desktop-glass') === '1';
 btn.classList.toggle('active', gVal === isGlassOn);
 });

 const fisherLbl = topbar.querySelector('#desktopTopFisherIdLabel');
 const fisherBtn = topbar.querySelector('#desktopTopFisherIdBtn');
 if (fisherLbl) {
 const auth = getFisherAuthInfo(s);
 if (auth.isGuest) {
 fisherLbl.textContent = `ID: ${auth.fisherId} • Гость`;
 if (fisherBtn) fisherBtn.style.borderColor = 'rgba(245, 158, 11, 0.52)';
 } else {
 fisherLbl.textContent = `ID: ${auth.fisherId} • ${auth.callsign}`;
 if (fisherBtn) fisherBtn.style.borderColor = 'rgba(16, 185, 129, 0.58)';
 }
 }
 }
}

/**
 * Оптический блик Френеля за курсором мыши (pointermove через requestAnimationFrame -> --mx, --my)
 */
function initDesktopSpecularCursorGlare() {
 if (typeof window === 'undefined' || typeof document === 'undefined') return;
 if (window.__KLEV_DESKTOP_GLARE_BOUND__) return;
 window.__KLEV_DESKTOP_GLARE_BOUND__ = true;

 document.addEventListener('pointermove', (e) => {
 _lastPointerEvent = e;
 if (_glareRafPending) return;
 _glareRafPending = true;
 requestAnimationFrame(() => {
 _glareRafPending = false;
 if (!_lastPointerEvent || !isDesktopWebModeActive()) return;
 const target = _lastPointerEvent.target;
 if (!target || typeof target.closest !== 'function') return;
 const card = target.closest('.bento-card, .card');
 if (!card) return;
 const rect = card.getBoundingClientRect();
 if (!rect || rect.width <= 0 || rect.height <= 0) return;
 const mx = Math.round(_lastPointerEvent.clientX - rect.left);
 const my = Math.round(_lastPointerEvent.clientY - rect.top);
 card.style.setProperty('--mx', `${mx}px`);
 card.style.setProperty('--my', `${my}px`);
 });
 }, { passive: true });
}

/**
 * Чтение и сохранение раскладки 6 блоков вкладки «Прогноз» в localStorage['klev_desktop_bento_order_v2']
 */
function loadSavedBentoLayout() {
 try {
 const raw = localStorage.getItem(BENTO_ORDER_STORAGE_KEY);
 if (!raw) {
 return { order: [...DEFAULT_BENTO_ORDER], spans: { ...DEFAULT_BENTO_SPANS } };
 }
 const parsed = JSON.parse(raw);
 if (Array.isArray(parsed)) {
 return { order: parsed, spans: { ...DEFAULT_BENTO_SPANS } };
 }
 const order = Array.isArray(parsed?.order) && parsed.order.length
 ? parsed.order
 : [...DEFAULT_BENTO_ORDER];
 const spans = (parsed?.spans && typeof parsed.spans === 'object')
 ? { ...DEFAULT_BENTO_SPANS, ...parsed.spans }
 : { ...DEFAULT_BENTO_SPANS };
 return { order, spans };
 } catch (_e) {
 return { order: [...DEFAULT_BENTO_ORDER], spans: { ...DEFAULT_BENTO_SPANS } };
 }
}

function saveBentoLayout(order, spans) {
 try {
 localStorage.setItem(BENTO_ORDER_STORAGE_KEY, JSON.stringify({ order, spans }));
 } catch (_e) {}
}

/**
 * Сброс порядка и ширин 6 Bento-блоков вкладки «Прогноз» к эталону
 */
export function resetDesktopBentoLayoutToDefault() {
 try {
 localStorage.removeItem(BENTO_ORDER_STORAGE_KEY);
 } catch (_e) {}
 const secFc = document.getElementById('secForecast');
 if (secFc && forecastModule && typeof forecastModule.render === 'function') {
 forecastModule.render(secFc);
 }
 applyDesktopForecastBentoLayout(true);
 showToast('Раскладка и ширина 6 блоков Прогноза сброшены к эталону', 'good');
}

/**
 * Автоматическое выравнивание соседней карточки в парном ряду до 12 колонок
 * при переключении ширины (span-5 / span-6 / span-7 / span-12)
 */
function setBentoCardSpanWithNeighborAlignment(cardEl, nextSpanClass) {
 if (!cardEl) return;
 const grid = cardEl.closest('.klev-desktop-bento-grid, .klev-desktop-bento-grid-12, .bento-dashboard-wrap');
 if (!grid) return;

 const cardId = cardEl.getAttribute('data-bento-card-id') || '';
 const layout = loadSavedBentoLayout();
 const validSpans = ['span-4', 'span-5', 'span-6', 'span-7', 'span-8', 'span-12'];

 const applySpanToNode = (node, spanCls) => {
 if (!node) return;
 validSpans.forEach(c => node.classList.remove(c));
 node.classList.add(spanCls);
 const colNum = spanCls.replace('span-', '');
 node.style.gridColumn = `span ${colNum}`;
 const nid = node.getAttribute('data-bento-card-id');
 if (nid) layout.spans[nid] = spanCls;
 node.querySelectorAll('.card-span-btn[data-bento-set-span]').forEach(b => {
 b.classList.toggle('active', b.getAttribute('data-bento-set-span') === spanCls);
 });
 };

 applySpanToNode(cardEl, nextSpanClass);

 // Вычисляем парного соседа в текущем ряду (по порядку карточек или по карте пар)
 const complementaryMap = {
 'span-5': 'span-7',
 'span-6': 'span-6',
 'span-7': 'span-5'
 };
 const complementSpan = complementaryMap[nextSpanClass];
 if (complementSpan) {
 const allCards = Array.from(grid.querySelectorAll('.bento-card[data-bento-card-id]'));
 const idx = allCards.indexOf(cardEl);
 let neighborEl = null;
 const pairedId = DESKTOP_PAIRED_NEIGHBORS[cardId];
 if (pairedId) {
 neighborEl = grid.querySelector(`.bento-card[data-bento-card-id="${pairedId}"]`);
 }
 if (!neighborEl && idx !== -1) {
 neighborEl = allCards[idx % 2 === 0 ? idx + 1 : idx - 1] || null;
 }
 if (neighborEl && neighborEl !== cardEl) {
 applySpanToNode(neighborEl, complementSpan);
 }
 }

 const currentOrder = Array.from(grid.querySelectorAll('.bento-card[data-bento-card-id]'))
 .map(el => el.getAttribute('data-bento-card-id'))
 .filter(Boolean);
 if (currentOrder.length) {
 layout.order = currentOrder;
 }
 saveBentoLayout(layout.order, layout.spans);
}

/**
 * Применение сохранённого порядка и ширин 6 карточек вкладки «Прогноз»
 * + подсветка лимитирующего фактора в 8 колбах Либиха-Шелфорда
 */
function applyDesktopForecastBentoLayout(triggerFresnelSweep = false) {
 if (typeof document === 'undefined' || !isDesktopWebModeActive()) return;
 const secFc = document.getElementById('secForecast');
 if (!secFc) return;

 const grid = secFc.querySelector('.klev-desktop-bento-grid-12, .bento-dashboard-wrap');
 if (!grid) return;
 grid.classList.add('klev-desktop-bento-grid');

 const layout = loadSavedBentoLayout();
 const cardsMap = new Map();
 Array.from(grid.querySelectorAll('.bento-card[data-bento-card-id]')).forEach(card => {
 const cid = card.getAttribute('data-bento-card-id');
 if (cid) cardsMap.set(cid, card);
 });

 if (cardsMap.size > 0) {
 const orderedIds = [
 ...layout.order.filter(id => cardsMap.has(id)),
 ...Array.from(cardsMap.keys()).filter(id => !layout.order.includes(id))
 ];

 orderedIds.forEach((cid, idx) => {
 const card = cardsMap.get(cid);
 if (!card) return;
 grid.appendChild(card);
 card.style.setProperty('--stagger-idx', String(idx));

 // По умолчанию draggable="false" — перетаскивание строго только за ручку .drag-handle!
 card.setAttribute('draggable', 'false');

 const targetSpan = layout.spans[cid] || DEFAULT_BENTO_SPANS[cid] || 'span-6';
 ['span-4', 'span-5', 'span-6', 'span-7', 'span-8', 'span-12'].forEach(c => card.classList.remove(c));
 card.classList.add(targetSpan);
 card.style.gridColumn = `span ${targetSpan.replace('span-', '')}`;

 // Добавляем компактные кнопки переключения ширины (5 / 6 / 7 / 12) в .card-actions-right
 const actionsRight = card.querySelector('.card-actions-right');
 if (actionsRight && !actionsRight.querySelector('[data-bento-span-group]')) {
 const spanGroup = document.createElement('span');
 spanGroup.setAttribute('data-bento-span-group', '1');
 spanGroup.style.display = 'inline-flex';
 spanGroup.style.alignItems = 'center';
 spanGroup.style.gap = '3px';
 spanGroup.innerHTML = ['span-5', 'span-6', 'span-7', 'span-12'].map(sp => {
 const shortLbl = sp.replace('span-', '');
 return `<button type="button" class="card-span-btn ${sp === targetSpan ? 'active' : ''}" data-bento-set-span="${sp}" title="Ширина блока ${shortLbl}/12 колонок">${shortLbl}</button>`;
 }).join('');
 actionsRight.prepend(spanGroup);
 } else if (actionsRight) {
 actionsRight.querySelectorAll('.card-span-btn[data-bento-set-span]').forEach(b => {
 b.classList.toggle('active', b.getAttribute('data-bento-set-span') === targetSpan);
 });
 }

 if (triggerFresnelSweep) {
 card.classList.remove('is-fresnel-sweeping');
 void card.offsetWidth;
 card.classList.add('is-fresnel-sweeping');
 }
 });
 }

 // Выделяем лимитирующий фактор по закону минимума Либиха среди 8 колб
 const flasksContainer = secFc.querySelector('.klev-flasks-grid-8');
 if (flasksContainer) {
 const flaskNodes = Array.from(flasksContainer.querySelectorAll('[data-flask-id]'));
 let minPct = Infinity;
 let minNode = null;
 flaskNodes.forEach(node => {
 node.classList.add('klev-flask-card');
 const liq = node.querySelector('.klev-flask-liquid');
 const hVal = liq ? parseFloat(liq.style.height) : 50;
 if (Number.isFinite(hVal) && hVal < minPct) {
 minPct = hVal;
 minNode = node;
 }
 });
 flaskNodes.forEach(node => node.classList.toggle('is-limiting-factor', node === minNode));
 }
}

/**
 * Инициализация HTML5 Drag-and-Drop 6 блоков вкладки «Прогноз»
 * СТРОГО ТОЛЬКО при захвате за ручку .drag-handle ([::]) в шапке карточки!
 */
function initDesktopBentoDragAndDrop() {
 if (typeof window === 'undefined' || typeof document === 'undefined') return;
 if (window.__KLEV_DESKTOP_BENTO_DND_BOUND__) return;
 window.__KLEV_DESKTOP_BENTO_DND_BOUND__ = true;

 // Разрешаем draggable="true" только в момент нажатия на .drag-handle
 document.addEventListener('pointerdown', (e) => {
 const target = e.target;
 if (!target || typeof target.closest !== 'function') return;

 const handle = target.closest('.drag-handle');
 if (handle) {
 const card = handle.closest('.bento-card[data-bento-card-id]');
 if (card) {
 _dragAllowedFromHandle = true;
 card.setAttribute('draggable', 'true');
 }
 return;
 }

 // Если клик по графику клёва, сонару или любому другому месту — строго запрещаем drag карточки
 _dragAllowedFromHandle = false;
 document.querySelectorAll('.bento-card[data-bento-card-id][draggable="true"]').forEach(c => {
 c.setAttribute('draggable', 'false');
 });
 }, { capture: true });

 const resetDraggableFlags = () => {
 _dragAllowedFromHandle = false;
 document.querySelectorAll('.bento-card[data-bento-card-id]').forEach(c => {
 c.setAttribute('draggable', 'false');
 c.classList.remove('is-dragging', 'is-drop-target');
 });
 };

 document.addEventListener('pointerup', resetDraggableFlags, { passive: true });
 document.addEventListener('pointercancel', resetDraggableFlags, { passive: true });

 // Клик по кнопкам ширины колонок (span-5 / span-6 / span-7 / span-12 и [data-cycle-card-width])
 document.addEventListener('click', (e) => {
 const target = e.target;
 if (!target || typeof target.closest !== 'function') return;

 const spanBtn = target.closest('.card-span-btn[data-bento-set-span]');
 if (spanBtn) {
 e.preventDefault();
 e.stopPropagation();
 const card = spanBtn.closest('.bento-card[data-bento-card-id]');
 const nextSpan = spanBtn.getAttribute('data-bento-set-span') || 'span-6';
 if (card) {
 setBentoCardSpanWithNeighborAlignment(card, nextSpan);
 }
 return;
 }

 const cycleBtn = target.closest('[data-cycle-card-width]');
 if (cycleBtn && isDesktopWebModeActive()) {
 e.preventDefault();
 e.stopPropagation();
 const card = cycleBtn.closest('.bento-card[data-bento-card-id]');
 if (card) {
 const cycleOrder = ['span-5', 'span-6', 'span-7', 'span-12'];
 const curSpan = Array.from(card.classList).find(c => cycleOrder.includes(c)) || 'span-6';
 const nextSpan = cycleOrder[(cycleOrder.indexOf(curSpan) + 1) % cycleOrder.length];
 setBentoCardSpanWithNeighborAlignment(card, nextSpan);
 }
 }
 }, { capture: true });

 document.addEventListener('dragstart', (e) => {
 const target = e.target;
 if (!target || typeof target.closest !== 'function') return;
 const card = target.closest('.bento-card[data-bento-card-id]');
 if (!card) return;

 if (!_dragAllowedFromHandle) {
 e.preventDefault();
 card.setAttribute('draggable', 'false');
 return;
 }

 _draggedBentoCard = card;
 card.classList.add('is-dragging');
 if (e.dataTransfer) {
 e.dataTransfer.effectAllowed = 'move';
 try {
 e.dataTransfer.setData('text/plain', card.getAttribute('data-bento-card-id') || '');
 } catch (_err) {}
 }
 });

 document.addEventListener('dragover', (e) => {
 if (!_draggedBentoCard) return;
 const target = e.target;
 if (!target || typeof target.closest !== 'function') return;
 const overCard = target.closest('.bento-card[data-bento-card-id]');
 if (!overCard || overCard === _draggedBentoCard) return;
 e.preventDefault();
 if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
 document.querySelectorAll('.bento-card.is-drop-target').forEach(c => {
 if (c !== overCard) c.classList.remove('is-drop-target');
 });
 overCard.classList.add('is-drop-target');
 });

 document.addEventListener('dragleave', (e) => {
 const target = e.target;
 if (!target || typeof target.closest !== 'function') return;
 const overCard = target.closest('.bento-card[data-bento-card-id]');
 if (overCard) overCard.classList.remove('is-drop-target');
 });

 document.addEventListener('drop', (e) => {
 if (!_draggedBentoCard) return;
 const target = e.target;
 const dropCard = (target && typeof target.closest === 'function')
 ? target.closest('.bento-card[data-bento-card-id]')
 : null;
 if (!dropCard || dropCard === _draggedBentoCard) {
 resetDraggableFlags();
 _draggedBentoCard = null;
 return;
 }
 e.preventDefault();
 const grid = dropCard.parentElement;
 if (grid) {
 const cards = Array.from(grid.querySelectorAll('.bento-card[data-bento-card-id]'));
 const fromIdx = cards.indexOf(_draggedBentoCard);
 const toIdx = cards.indexOf(dropCard);
 if (fromIdx < toIdx) {
 grid.insertBefore(_draggedBentoCard, dropCard.nextSibling);
 } else {
 grid.insertBefore(_draggedBentoCard, dropCard);
 }
 const layout = loadSavedBentoLayout();
 layout.order = Array.from(grid.querySelectorAll('.bento-card[data-bento-card-id]'))
 .map(c => c.getAttribute('data-bento-card-id'))
 .filter(Boolean);
 saveBentoLayout(layout.order, layout.spans);
 showToast('Порядок блоков Прогноза сохранён', 'info');
 }
 resetDraggableFlags();
 _draggedBentoCard = null;
 });

 document.addEventListener('dragend', () => {
 resetDraggableFlags();
 _draggedBentoCard = null;
 });
}

/* ==========================================================================
 ДЕСКТОП-УЛУЧШЕНИЯ ДЛЯ ВКЛАДОК 2–7 (РАЗДЕЛЫ 5.2–5.7 ТЗ)
 ========================================================================== */

/**
 * Вкладка 2 (Карта, #secGeo):
 * - Скрывает/удаляет переключатель слоя «Направление течения рек» с карты
 * - Добавляет верхнюю стеклянную капсулу .map-layer-switcher строго из 3 слоёв:
 *   1) «Схема 3D» (по умолчанию, с рельефом/высотами и переключателем наклона камеры #desktopMap3DTiltToggleBtn)
 *   2) «Гибрид Яндекс»
 *   3) «Ночь»
 * - Добавляет сворачиваемую правую панель «Паспорт водоёма» (#desktopMapWaterPassportPanel, span-4)
 *   с кнопкой сворачивания на весь экран, глубинами, грунтом, льдом/водой, скоростью и направлением течения
 *   (Течение: X.X м/с) и списком разведанных точек стоянки рыбы с быстрым наведением камеры.
 */
function enhanceDesktopGeoSection() {
 if (typeof document === 'undefined' || !isDesktopWebModeActive() || isAdminContour()) return;
 const secGeo = document.getElementById('secGeo');
 if (!secGeo) return;

 // 1. Скрываем/удаляем любой переключатель «Направление течения рек» с карты в десктопном режиме
 secGeo.querySelectorAll('button, label, .w-chip, [data-arc-flow], #arcFlowToggleBtn').forEach(el => {
 const txt = (el.textContent || '').trim();
 if (/направление течения рек/i.test(txt) || el.getAttribute('data-arc-flow')) {
 el.remove();
 }
 });

 const mapBox = secGeo.querySelector('#mapBox');
 if (!mapBox) return;

 const s = store.getState();
 const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
 const waterTitle = s.selectedWaterName || prof.shortName || 'Водоём';
 const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
 const ice = day.iceState || s.iceState || 'open_water';
 const wTemp = day.waterTemp ?? 8;

 const avgDepth = Number(s.depth || prof.defD || 2.8).toFixed(1);
 const maxDepth = (Number(avgDepth) * 2.15).toFixed(1);
 const flowMps = (Number(prof.flow || 1.0) * 0.45).toFixed(1);
 const flowDirText = Number(flowMps) >= 0.25 ? `${flowMps} м/с (русловой вектор СЗ -> ЮВ)` : '0.0 м/с (стоячая вода)';
 const bottomSoilText = Number(prof.flow || 1) >= 1.5
 ? 'Песчано-галечный свал, ракушечник, русловая бровка'
 : (s.water === 'quarry' ? 'Твёрдая глина, каменистые гряды, затопленный коряжник' : 'Илисто-песчаное дно, бровки и прибрежный камыш');
 const iceWaterStatus = ice === 'ice_safe'
 ? `Безопасный лёд (~${day.iceThickness || s.iceThickness || 15} см) • Вода +${wTemp}°C`
 : (ice === 'ice_danger'
 ? `Опасный тонкий лёд (~${day.iceThickness || 5} см) • Вода +${wTemp}°C`
 : (ice === 'ice_slush' ? `Шуга и забереги • Вода +${wTemp}°C` : `Открытая вода • Температура +${wTemp}°C`));

 const isTilt3D = (() => {
 try { return localStorage.getItem(MAP_3D_TILT_STORAGE_KEY) !== '0'; } catch (_e) { return true; }
 })();
 const isPassportCollapsed = (() => {
 try { return localStorage.getItem(MAP_PASSPORT_COLLAPSED_KEY) === '1'; } catch (_e) { return false; }
 })();

 // Определяем активный слой из кнопок geo.module.js
 const activeLayerBtn = secGeo.querySelector('.map-layer-btn.btn-accent[data-map-layer]');
 const curLayerKey = activeLayerBtn ? activeLayerBtn.getAttribute('data-map-layer') : 'yandex_map';

 // Скрываем старую 4-кнопочную строку слоёв Яндекса, заменяя её на стеклянную капсулу из 3 слоёв
 const oldLayersRow = secGeo.querySelector('.map-layers-row');
 if (oldLayersRow) {
 oldLayersRow.style.display = 'none';
 }

 // Формируем список разведанных точек стоянки рыбы (из личных точек + точек Круга + базовых точек водоёма)
 const rawSpots = [
 ...(Array.isArray(s.savedSpots) ? s.savedSpots : []),
 ...(Array.isArray(s.circleItems) ? s.circleItems.filter(x => x && x.t === 'spot') : [])
 ];
 const scoutedSpots = rawSpots.slice(0, 6).map((sp, i) => ({
 id: sp.id || `spot_${i}`,
 title: sp.name || sp.lb || `Точка стоянки #${i + 1}`,
 meta: sp.metaSummary || (sp.depth ? `Глубина ~${sp.depth} м` : 'Русловая бровка / свал'),
 lat: Number.isFinite(Number(sp.lat)) ? Number(sp.lat) : (s.lat + (i + 1) * 0.004),
 lon: Number.isFinite(Number(sp.lon)) ? Number(sp.lon) : (s.lon + (i + 1) * 0.006)
 }));
 if (scoutedSpots.length === 0) {
 scoutedSpots.push(
 {
 id: 'def_drop_1',
 title: `Русловая яма • ${waterTitle}`,
 meta: `Глубина ~${maxDepth} м • Стоянка судака и щуки`,
 lat: Number((s.lat + 0.0045).toFixed(4)),
 lon: Number((s.lon + 0.0062).toFixed(4))
 },
 {
 id: 'def_drop_2',
 title: `Верхняя бровка и ракушечник`,
 meta: `Глубина ~${avgDepth} м • Кормовой стол леща и окуня`,
 lat: Number((s.lat - 0.0038).toFixed(4)),
 lon: Number((s.lon + 0.0041).toFixed(4))
 },
 {
 id: 'def_drop_3',
 title: `Прибрежный затон и коряжник`,
 meta: `Глубина ~${Math.max(1.4, Number(avgDepth) * 0.7).toFixed(1)} м • Укрытие хищника`,
 lat: Number((s.lat + 0.0024).toFixed(4)),
 lon: Number((s.lon - 0.0052).toFixed(4))
 }
 );
 }

 let splitGrid = secGeo.querySelector('#desktopGeoSplitBentoGrid');
 if (!splitGrid) {
 splitGrid = document.createElement('div');
 splitGrid.id = 'desktopGeoSplitBentoGrid';
 splitGrid.className = 'klev-desktop-bento-grid';
 splitGrid.style.marginBottom = '12px';

 const mapCol = document.createElement('div');
 mapCol.id = 'desktopGeoMapCol';
 mapCol.className = isPassportCollapsed ? 'span-12' : 'span-8';
 mapCol.style.position = 'relative';
 mapCol.style.display = 'flex';
 mapCol.style.flexDirection = 'column';
 mapCol.style.gap = '10px';

 const switcherBar = document.createElement('div');
 switcherBar.id = 'desktopMapTopControlsRow';
 switcherBar.style.display = 'flex';
 switcherBar.style.alignItems = 'center';
 switcherBar.style.justifyContent = 'space-between';
 switcherBar.style.flexWrap = 'wrap';
 switcherBar.style.gap = '8px';

 const passportCol = document.createElement('aside');
 passportCol.id = 'desktopMapWaterPassportPanel';
 passportCol.className = 'bento-card span-4';
 passportCol.style.display = isPassportCollapsed ? 'none' : 'flex';
 passportCol.style.flexDirection = 'column';
 passportCol.style.justifyContent = 'space-between';
 passportCol.style.gap = '12px';

 mapBox.parentNode.insertBefore(splitGrid, mapBox);
 mapCol.appendChild(switcherBar);
 mapCol.appendChild(mapBox);
 splitGrid.appendChild(mapCol);
 splitGrid.appendChild(passportCol);
 }

 // Применяем 3D-наклон или 2D-вид к контейнеру карты
 mapBox.style.minHeight = '470px';
 mapBox.style.borderRadius = '18px';
 mapBox.style.transition = 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 520ms ease';
 if (isTilt3D && curLayerKey === 'yandex_map') {
 mapBox.style.transform = 'perspective(1280px) rotateX(14deg)';
 mapBox.style.transformOrigin = '50% 62%';
 mapBox.setAttribute('data-map-3d-tilt', '1');
 } else {
 mapBox.style.transform = 'none';
 mapBox.setAttribute('data-map-3d-tilt', '0');
 }

 const switcherBar = secGeo.querySelector('#desktopMapTopControlsRow');
 if (switcherBar) {
 switcherBar.innerHTML = `
 <div class="map-layer-switcher" id="desktopMapLayerSwitcher" role="tablist" aria-label="Слои карты (3 режима)" style="display:inline-flex;align-items:center;gap:6px;padding:4px 6px;border-radius:14px;background:var(--slot-bg);border:1px solid var(--slot-border);">
 <button type="button" class="card-span-btn ${curLayerKey === 'yandex_map' ? 'active' : ''}" data-desktop-map-layer="yandex_map" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 Схема 3D
 </button>
 <button type="button" class="card-span-btn ${curLayerKey === 'yandex_hybrid' || curLayerKey === 'yandex_sat' ? 'active' : ''}" data-desktop-map-layer="yandex_hybrid" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 Гибрид Яндекс
 </button>
 <button type="button" class="card-span-btn ${curLayerKey === 'yandex_dark' ? 'active' : ''}" data-desktop-map-layer="yandex_dark" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 Ночь
 </button>
 </div>

 <div style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;">
 <button type="button" class="klev-topbar-btn" id="desktopMap3DTiltToggleBtn" style="min-height:34px;padding:4px 12px;font-size:12px;border-color:${isTilt3D ? 'var(--accent)' : 'var(--slot-border)'};">
 ${DESKTOP_SVG_ICONS.layers3d}
 <span>${isTilt3D ? '3D Наклон 35° ВКЛ' : '2D Вид сверху'}</span>
 </button>
 <button type="button" class="klev-topbar-btn" id="desktopMapPassportToggleBtn" style="min-height:34px;padding:4px 12px;font-size:12px;">
 <span>${isPassportCollapsed ? '<- Паспорт водоёма' : 'Свернуть паспорт ->'}</span>
 </button>
 </div>
 `;
 }

 const passportCol = secGeo.querySelector('#desktopMapWaterPassportPanel');
 const mapCol = secGeo.querySelector('#desktopGeoMapCol');
 if (mapCol) {
 mapCol.className = isPassportCollapsed ? 'span-12' : 'span-8';
 }
 if (passportCol) {
 passportCol.style.display = isPassportCollapsed ? 'none' : 'flex';
 passportCol.innerHTML = `
 <div style="display:flex;flex-direction:column;gap:10px;">
 <div style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;border-bottom:1px solid rgba(165,228,255,0.18);padding-bottom:8px;">
 <span style="color:var(--accent);display:inline-flex;">${DESKTOP_SVG_ICONS.compass}</span>
 <div style="min-width:0;overflow:hidden;">
 <div style="font-size:14.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Паспорт водоёма</div>
 <div style="font-size:12px;color:var(--accent);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(waterTitle)} • ${escapeHtml(s.locLabel || '')}</div>
 </div>
 <button type="button" class="card-span-btn" id="desktopPassportInnerCollapseBtn" title="Свернуть паспорт на весь экран">Свернуть -></button>
 </div>

 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Средняя / Макс. глубина</div>
 <div style="font-size:15px;font-weight:900;color:var(--text);margin-top:2px;">${avgDepth} м / ${maxDepth} м</div>
 </div>
 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Скорость и вектор</div>
 <div style="font-size:13.5px;font-weight:900;color:var(--accent);margin-top:2px;">Течение: ${escapeHtml(flowDirText)}</div>
 </div>
 </div>

 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Тип донного грунта и рельеф</div>
 <div style="font-size:12.5px;font-weight:800;color:var(--text);margin-top:3px;line-height:1.35;">${escapeHtml(bottomSoilText)}</div>
 </div>

 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Состояние льда и температура воды</div>
 <div style="font-size:12.5px;font-weight:800;color:var(--good);margin-top:3px;line-height:1.35;">${escapeHtml(iceWaterStatus)}</div>
 </div>

 <div>
 <div style="font-size:11.5px;font-weight:900;color:var(--accent);text-transform:uppercase;letter-spacing:0.3px;margin-bottom:6px;">
 Разведанные точки стоянки рыбы (${scoutedSpots.length}):
 </div>
 <div style="display:flex;flex-direction:column;gap:6px;max-height:210px;overflow-y:auto;">
 ${scoutedSpots.map(sp => `
 <div class="bento-slot" style="padding:8px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
 <div style="min-width:0;flex:1;">
 <div style="font-size:12.5px;font-weight:800;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sp.title)}</div>
 <div style="font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sp.meta)}</div>
 </div>
 <button type="button" class="card-span-btn" data-passport-focus-lat="${sp.lat}" data-passport-focus-lon="${sp.lon}" data-passport-focus-title="${escapeHtml(sp.title)}" style="flex-shrink:0;min-height:28px;padding:3px 9px;">
 Навести
 </button>
 </div>
 `).join('')}
 </div>
 </div>
 </div>
 `;
 }

 // Привязываем обработчики переключения слоёв, 3D-наклона, сворачивания паспорта и наведения камеры
 secGeo.querySelectorAll('[data-desktop-map-layer]').forEach(btn => {
 btn.onclick = (e) => {
 e.preventDefault();
 e.stopPropagation();
 const layerKey = btn.getAttribute('data-desktop-map-layer') || 'yandex_map';
 const origBtn = secGeo.querySelector(`.map-layer-btn[data-map-layer="${layerKey}"]`);
 if (origBtn) origBtn.click();
 enhanceDesktopGeoSection();
 };
 });

 const tiltBtn = secGeo.querySelector('#desktopMap3DTiltToggleBtn');
 if (tiltBtn) {
 tiltBtn.onclick = (e) => {
 e.preventDefault();
 e.stopPropagation();
 const nextTilt = !isTilt3D;
 try { localStorage.setItem(MAP_3D_TILT_STORAGE_KEY, nextTilt ? '1' : '0'); } catch (_err) {}
 enhanceDesktopGeoSection();
 };
 }

 const togglePassport = () => {
 const nextCollapsed = !isPassportCollapsed;
 try { localStorage.setItem(MAP_PASSPORT_COLLAPSED_KEY, nextCollapsed ? '1' : '0'); } catch (_err) {}
 enhanceDesktopGeoSection();
 setTimeout(() => {
 if (typeof window.__KLEV_RENDER_MAP__ === 'function' && mapBox) {
 window.__KLEV_RENDER_MAP__(mapBox);
 }
 }, 60);
 };

 const passToggleBtn = secGeo.querySelector('#desktopMapPassportToggleBtn');
 if (passToggleBtn) passToggleBtn.onclick = togglePassport;
 const innerPassCollapse = secGeo.querySelector('#desktopPassportInnerCollapseBtn');
 if (innerPassCollapse) innerPassCollapse.onclick = togglePassport;

 secGeo.querySelectorAll('[data-passport-focus-lat]').forEach(btn => {
 btn.onclick = (e) => {
 e.preventDefault();
 e.stopPropagation();
 const lat = parseFloat(btn.getAttribute('data-passport-focus-lat'));
 const lon = parseFloat(btn.getAttribute('data-passport-focus-lon'));
 const title = btn.getAttribute('data-passport-focus-title') || 'Точка стоянки';
 if (Number.isFinite(lat) && Number.isFinite(lon)) {
 if (typeof window.__KLEV_FOCUS_MAP_CIRCLE__ === 'function') {
 window.__KLEV_FOCUS_MAP_CIRCLE__('passport_spot', lat, lon);
 } else if (geoModule && typeof geoModule.setLocation === 'function') {
 geoModule.setLocation(lat, lon, true);
 }
 showToast(`Камера наведена: ${title} (${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E)`, 'info');
 }
 };
 });
}

/**
 * Вкладка 3 (Погода, #secWeather):
 * - Верхний ряд из 4 стеклянных метео-капсул:
 *   1) «Температура воздуха / Ощущается»
 *   2) «Атмосферное давление»
 *   3) «Ветер и порывы»
 *   4) «Придонная вода и кислород O2»
 * - Левый блок (span-7): «5-суточный барограф (Индекс барической пилы: -3 сут архив / Сегодня / +2 сут прогноз)»
 *   с вердиктом влияния на плавательный пузырь рыбы
 * - Правый блок (span-5): «Термоклин и слои воды по глубинам», привязанный к реальной глубине и течению водоёма
 *   (при глубине < 3.5 м или быстром течении показывать статус полного перемешивания слоёв без термоклина).
 */
function enhanceDesktopWeatherSection() {
 if (typeof document === 'undefined' || !isDesktopWebModeActive() || isAdminContour()) return;
 const secWeather = document.getElementById('secWeather');
 if (!secWeather) return;

 const s = store.getState();
 const days = Array.isArray(s.weatherDays) ? s.weatherDays : [];
 const dayIdx = Number.isFinite(s.dayIdx) ? s.dayIdx : 2;
 const day = days[dayIdx] || days[2] || days[0];
 if (!day) return;

 const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
 const depthM = Number(s.depth || prof.defD || 2.5);
 const flowFactor = Number(prof.flow || 1.0);
 const flowMps = Number((flowFactor * 0.45).toFixed(1));

 const tDay = Number(day.tDay ?? 8);
 const tNight = Number(day.tNight ?? 2);
 const windMax = Number(day.windMax ?? 3);
 const windGusts = Math.round((windMax * 1.45 + 1.2) * 10) / 10;
 const feelsLike = Math.round((tDay - Math.max(0, windMax - 2) * 0.75) * 10) / 10;
 const pressAvg = Math.round(Number(day.pressAvg ?? 754));
 const dP = Number(day.dP ?? 0);
 const wTempSurf = Number(day.waterTemp ?? 8);
 const isIce = day.iceState === 'ice_safe' || day.iceState === 'ice_danger';
 const wTempBottom = isIce
 ? Math.min(4.0, Math.max(1.8, Number((wTempSurf + 1.4).toFixed(1))))
 : (depthM >= 4.5 && flowFactor < 1.4 ? Math.max(4.2, Number((wTempSurf - 3.6).toFixed(1))) : Number((wTempSurf - 0.4).toFixed(1)));
 const o2MgL = Math.max(5.5, Math.min(14.2, Math.round((13.6 - Math.max(0, wTempSurf) * 0.23 + (flowFactor >= 1.5 ? 0.8 : 0)) * 10) / 10));
 const o2SatPct = Math.min(100, Math.round((o2MgL / 11.4) * 100));

 // Расчёт 5-суточного барографа (-3 сут архив / Сегодня / +2 сут прогноз)
 const baroPoints = [
 { label: '-3 сут (Архив)', p: Math.round(Number(days[0]?.pressAvg ?? (pressAvg - dP - 2))) },
 { label: '-2 сут (Архив)', p: Math.round(Number(days[0]?.pressAvg ?? (pressAvg - dP))) },
 { label: 'Вчера (Архив)', p: Math.round(Number(days[1]?.pressAvg ?? (pressAvg - Math.round(dP * 0.6)))) },
 { label: 'Сегодня', p: pressAvg, isToday: true },
 { label: 'Завтра', p: Math.round(Number(days[3]?.pressAvg ?? (pressAvg + 2))) },
 { label: '+2 сут (Прогноз)', p: Math.round(Number(days[4]?.pressAvg ?? (pressAvg + 3))) }
 ];
 const pValues = baroPoints.map(x => x.p);
 const minBaro = Math.min(...pValues);
 const maxBaro = Math.max(...pValues);
 const sawAmp = Math.round(maxBaro - minBaro);
 const swimBladderVerdict = sawAmp >= 12
 ? `Выраженная барическая пила (размах ${sawAmp} мм рт. ст. за 5 суток): компрессионный спазм плавательного пузыря. Закрытопузырные рыбы (окунь, судак, щука) прижаты ко дну и атакуют только медленную приманку с паузой до 5–7 сек.`
 : (sawAmp >= 6
 ? `Умеренное колебание давления (размах ${sawAmp} мм рт. ст.): плавательный пузырь адаптируется за 6–8 часов. Карповые и хищник смещаются на верхнюю бровку.`
 : `Ровное барическое плато (размах всего ${sawAmp} мм рт. ст.): нулевой стресс для плавательного пузыря, рыба активно кормится во всех горизонтах.`);

 const svgPMin = minBaro - 4;
 const svgPRange = Math.max(8, (maxBaro + 4) - svgPMin);
 const bCoords = baroPoints.map((pt, i) => {
 const x = Math.round(36 + (i / (baroPoints.length - 1)) * 448);
 const y = Math.round(112 - ((pt.p - svgPMin) / svgPRange) * 76);
 return { ...pt, x, y };
 });
 const polyPoints = bCoords.map(c => `${c.x},${c.y}`).join(' ');

 // Проверка условия термоклина: при глубине < 3.5 м или быстром течении (flowFactor >= 1.5) — полное перемешивание слоёв без термоклина
 const isFullyMixed = depthM < 3.5 || flowFactor >= 1.5;

 let desktopWxMount = secWeather.querySelector('#desktopWeatherBentoMount');
 if (!desktopWxMount) {
 desktopWxMount = document.createElement('div');
 desktopWxMount.id = 'desktopWeatherBentoMount';
 desktopWxMount.style.marginBottom = '16px';
 const stickyBar = secWeather.querySelector('.weather-sticky-header');
 if (stickyBar && stickyBar.nextSibling) {
 stickyBar.parentNode.insertBefore(desktopWxMount, stickyBar.nextSibling);
 } else {
 secWeather.prepend(desktopWxMount);
 }
 }

 desktopWxMount.innerHTML = `
 <div class="klev-desktop-bento-grid" style="margin-top:8px;">
 <!-- Верхний ряд из 4 стеклянных метео-капсул -->
 <div id="desktopWeatherTopCapsules" class="span-12" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;">
 <div class="bento-card" style="padding:14px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:800;text-transform:uppercase;">Температура воздуха / Ощущается</div>
 <div style="font-size:22px;font-weight:900;color:var(--text);margin-top:4px;">${tDay > 0 ? '+' + tDay : tDay}°C <span style="font-size:14px;color:var(--muted);font-weight:700;">/ ночь ${tNight > 0 ? '+' + tNight : tNight}°C</span></div>
 <div style="font-size:12px;color:var(--accent);font-weight:800;margin-top:4px;">Ощущается на воде: ${feelsLike > 0 ? '+' + feelsLike : feelsLike}°C</div>
 </div>

 <div class="bento-card" style="padding:14px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:800;text-transform:uppercase;">Атмосферное давление</div>
 <div style="font-size:22px;font-weight:900;color:var(--text);margin-top:4px;">${pressAvg} мм <span style="font-size:13px;color:${Math.abs(dP) >= 5 ? 'var(--warn)' : 'var(--good)'};">(${fmtDeltaPress(dP)})</span></div>
 <div style="font-size:12px;color:var(--muted);font-weight:700;margin-top:4px;">Норма региона: ${s.normPress || 754} мм рт. ст.</div>
 </div>

 <div class="bento-card" style="padding:14px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:800;text-transform:uppercase;">Ветер и порывы</div>
 <div style="font-size:22px;font-weight:900;color:var(--text);margin-top:4px;">${escapeHtml(day.windDir || 'З')} ${windMax} м/с</div>
 <div style="font-size:12px;color:${windGusts >= 10 ? 'var(--warn)' : 'var(--good)'};font-weight:800;margin-top:4px;">Порывы до ${windGusts} м/с • ${windMax <= 4 ? 'Волна слабая' : 'Ветровая рябь'}</div>
 </div>

 <div class="bento-card" style="padding:14px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:800;text-transform:uppercase;">Придонная вода и кислород O2</div>
 <div style="font-size:22px;font-weight:900;color:var(--accent);margin-top:4px;">+${wTempBottom}°C <span style="font-size:13px;color:var(--good);">• ${o2MgL} мг/л</span></div>
 <div style="font-size:12px;color:var(--muted);font-weight:700;margin-top:4px;">Поверхность +${wTempSurf}°C • Насыщение O2: ${o2SatPct}%</div>
 </div>
 </div>

 <!-- Левый блок (span-7): 5-суточный барограф (Индекс барической пилы: -3 сут архив / Сегодня / +2 сут прогноз) -->
 <div class="bento-card span-7" id="desktopWeatherBarograph5dCard" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
 <div style="font-size:15px;font-weight:900;color:var(--text);">5-суточный барограф (Индекс барической пилы: -3 сут архив / Сегодня / +2 сут прогноз)</div>
 <span class="pill ${sawAmp >= 10 ? 'pill-warn' : 'pill-good'}" style="font-size:12px;font-weight:800;">Амплитуда: ${sawAmp} мм рт. ст.</span>
 </div>

 <div class="bento-slot" style="padding:10px 12px;">
 <svg viewBox="0 0 520 140" width="100%" height="140" style="display:block;overflow:visible;">
 <line x1="28" y1="74" x2="492" y2="74" stroke="rgba(165,228,255,0.25)" stroke-dasharray="4 4" stroke-width="1.2"/>
 <polyline fill="none" stroke="#00e5ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}"/>
 ${bCoords.map(c => `
 <g>
 <circle cx="${c.x}" cy="${c.y}" r="${c.isToday ? 6 : 4.2}" fill="${c.isToday ? '#10b981' : '#38bdf8'}" stroke="#ffffff" stroke-width="1.5"/>
 <text x="${c.x}" y="${c.y - 11}" text-anchor="middle" fill="currentColor" font-size="11.5" font-weight="900">${c.p}</text>
 <text x="${c.x}" y="132" text-anchor="middle" fill="var(--muted)" font-size="10.5" font-weight="700">${escapeHtml(c.label)}</text>
 </g>
 `).join('')}
 </svg>
 </div>

 <div class="bento-slot" style="padding:10px 12px;font-size:12.5px;line-height:1.45;">
 <div style="font-weight:900;color:var(--accent);margin-bottom:2px;">Влияние на плавательный пузырь рыбы:</div>
 <div style="color:var(--text);">${escapeHtml(swimBladderVerdict)}</div>
 </div>
 </div>

 <!-- Правый блок (span-5): Термоклин и слои воды по глубинам -->
 <div class="bento-card span-5" id="desktopWeatherThermoclineCard" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
 <div style="font-size:15px;font-weight:900;color:var(--text);">Термоклин и слои воды по глубинам</div>
 <span class="pill pill-ice" style="font-size:12px;font-weight:800;">Глубина ${depthM.toFixed(1)} м • ${flowMps} м/с</span>
 </div>

 ${isFullyMixed ? `
 <div class="bento-slot" style="padding:12px;border:1.5px solid var(--good);display:flex;flex-direction:column;gap:8px;">
 <div style="font-size:13px;font-weight:900;color:var(--good);">
 Полное перемешивание слоёв без термоклина
 </div>
 <div style="font-size:12px;color:var(--text);line-height:1.42;">
 ${depthM < 3.5
 ? `Малая глубина водоёма (${depthM.toFixed(1)} м < 3.5 м) обеспечивает полное ветровое и конвективное перемешивание от поверхности до дна.`
 : `Активное русловое течение (${flowMps} м/с) полностью разрушает температурное расслоение и насыщает придонный горизонт кислородом (${o2MgL} мг/л).`}
 </div>
 <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:4px;">
 <div class="bento-metric-tile" style="padding:8px;text-align:center;">
 <div style="font-size:11px;color:var(--muted);">Поверхность (0–1 м)</div>
 <div style="font-size:14px;font-weight:900;color:var(--accent);">+${wTempSurf}°C</div>
 </div>
 <div class="bento-metric-tile" style="padding:8px;text-align:center;">
 <div style="font-size:11px;color:var(--muted);">Толща воды</div>
 <div style="font-size:14px;font-weight:900;color:var(--good);">+${((wTempSurf + wTempBottom) / 2).toFixed(1)}°C</div>
 </div>
 <div class="bento-metric-tile" style="padding:8px;text-align:center;">
 <div style="font-size:11px;color:var(--muted);">У дна (${depthM.toFixed(1)} м)</div>
 <div style="font-size:14px;font-weight:900;color:var(--accent);">+${wTempBottom}°C</div>
 </div>
 </div>
 </div>
 ` : `
 <div style="display:flex;flex-direction:column;gap:8px;">
 <div class="bento-slot" style="padding:9px 11px;display:flex;justify-content:space-between;align-items:center;">
 <div>
 <div style="font-size:12.5px;font-weight:900;color:var(--text);">1. Эпилимнион (0.0 – ${(depthM * 0.35).toFixed(1)} м)</div>
 <div style="font-size:11.5px;color:var(--muted);">Верхний прогретый слой, максимум кормового планктона</div>
 </div>
 <span style="font-size:14px;font-weight:900;color:var(--good);">+${wTempSurf}°C • ${o2MgL} мг/л</span>
 </div>
 <div class="bento-slot" style="padding:9px 11px;border-color:var(--accent);display:flex;justify-content:space-between;align-items:center;">
 <div>
 <div style="font-size:12.5px;font-weight:900;color:var(--accent);">2. Термоклин (${(depthM * 0.35).toFixed(1)} – ${(depthM * 0.68).toFixed(1)} м)</div>
 <div style="font-size:11.5px;color:var(--muted);">Горизонт охоты трофейного судака, щуки и пелагического окуня</div>
 </div>
 <span style="font-size:14px;font-weight:900;color:var(--accent);">+${((wTempSurf + wTempBottom) * 0.5).toFixed(1)}°C</span>
 </div>
 <div class="bento-slot" style="padding:9px 11px;display:flex;justify-content:space-between;align-items:center;">
 <div>
 <div style="font-size:12.5px;font-weight:900;color:var(--text);">3. Гиполимнион (${(depthM * 0.68).toFixed(1)} – ${depthM.toFixed(1)} м)</div>
 <div style="font-size:11.5px;color:var(--muted);">Холодный придонный слой у русловой бровки</div>
 </div>
 <span style="font-size:14px;font-weight:900;color:var(--muted);">+${wTempBottom}°C</span>
 </div>
 </div>
 `}
 </div>
 </div>
 `;
}

/**
 * Вкладка 4 (Рыбы, #secFish):
 * - Панель быстрой фильтрации («В текущем водоёме» / «В регионе» / «Все 115 видов РФ» + «Все / Хищные / Мирные»)
 * - Плавное раскрытие карточки рыбы по клику (In-Place Expand, 520ms, на всю ширину ряда grid-column: 1 / -1)
 *   в полный тактический паспорт вида (утренние и вечерние окна выхода, горизонт стоянки, кормовая база,
 *   рекомендуемые монтажи/леска и кнопка «Рассчитать прогноз и снасти для этой рыбы»).
 */
function enhanceDesktopFishSection() {
 if (typeof document === 'undefined' || !isDesktopWebModeActive() || isAdminContour()) return;
 const secFish = document.getElementById('secFish');
 if (!secFish) return;

 const s = store.getState();

 // Синхронизируем состояние переключателя с текущим состоянием store.showAllSpecies
 if (s.showAllSpecies && _desktopFishScopeFilter !== 'all115') {
 _desktopFishScopeFilter = 'all115';
 } else if (!s.showAllSpecies && _desktopFishScopeFilter === 'all115') {
 _desktopFishScopeFilter = 'water';
 }

 let filterBar = secFish.querySelector('#desktopFishQuickFilterBar');
 if (!filterBar) {
 filterBar = document.createElement('div');
 filterBar.id = 'desktopFishQuickFilterBar';
 filterBar.className = 'bento-slot';
 filterBar.style.padding = '10px 12px';
 filterBar.style.marginBottom = '10px';
 filterBar.style.display = 'flex';
 filterBar.style.alignItems = 'center';
 filterBar.style.justifyContent = 'space-between';
 filterBar.style.flexWrap = 'wrap';
 filterBar.style.gap = '10px';

 const cardRoot = secFish.querySelector('.card, .bento-card') || secFish;
 const searchWrap = cardRoot.querySelector('#fishSearchWrap');
 if (searchWrap) {
 cardRoot.insertBefore(filterBar, searchWrap);
 } else {
 cardRoot.prepend(filterBar);
 }
 }

 filterBar.innerHTML = `
 <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;" role="group" aria-label="Ареал фильтрации рыб">
 <button type="button" class="card-span-btn ${_desktopFishScopeFilter === 'water' ? 'active' : ''}" data-desktop-fish-scope="water" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 В текущем водоёме
 </button>
 <button type="button" class="card-span-btn ${_desktopFishScopeFilter === 'region' ? 'active' : ''}" data-desktop-fish-scope="region" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 В регионе
 </button>
 <button type="button" class="card-span-btn ${_desktopFishScopeFilter === 'all115' ? 'active' : ''}" data-desktop-fish-scope="all115" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 Все 115 видов РФ
 </button>
 </div>

 <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;" role="group" aria-label="Тип питания рыб">
 <button type="button" class="card-span-btn ${_desktopFishDietFilter === 'all' ? 'active' : ''}" data-desktop-fish-diet="all" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 Все
 </button>
 <button type="button" class="card-span-btn ${_desktopFishDietFilter === 'predator' ? 'active' : ''}" data-desktop-fish-diet="predator" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 Хищные
 </button>
 <button type="button" class="card-span-btn ${_desktopFishDietFilter === 'peaceful' ? 'active' : ''}" data-desktop-fish-diet="peaceful" style="min-height:32px;padding:4px 12px;font-size:12.5px;">
 Мирные
 </button>
 </div>
 `;

 filterBar.querySelectorAll('[data-desktop-fish-scope]').forEach(btn => {
 btn.onclick = (e) => {
 e.preventDefault();
 e.stopPropagation();
 const nextScope = btn.getAttribute('data-desktop-fish-scope') || 'water';
 _desktopFishScopeFilter = nextScope;
 const curShowAll = Boolean(store.getState().showAllSpecies);
 if (nextScope === 'all115' && !curShowAll) {
 store.dispatch({ type: 'TOGGLE_SHOW_ALL' });
 } else if (nextScope !== 'all115' && curShowAll) {
 store.dispatch({ type: 'TOGGLE_SHOW_ALL' });
 }
 if (fishModule && typeof fishModule.render === 'function') {
 fishModule.render(secFish);
 }
 enhanceDesktopFishSection();
 };
 });

 filterBar.querySelectorAll('[data-desktop-fish-diet]').forEach(btn => {
 btn.onclick = (e) => {
 e.preventDefault();
 e.stopPropagation();
 _desktopFishDietFilter = btn.getAttribute('data-desktop-fish-diet') || 'all';
 applyDesktopFishGridFilterAndInlinePassport(secFish);
 enhanceDesktopFishSection();
 };
 });

 applyDesktopFishGridFilterAndInlinePassport(secFish);
}

function applyDesktopFishGridFilterAndInlinePassport(secFish) {
 if (!secFish) return;
 const s = store.getState();
 const fishGrid = secFish.querySelector('#mainFishStrip');
 if (!fishGrid) return;

 // Удаляем прежний раскрытый паспорт перед пересборкой
 fishGrid.querySelectorAll('.fish-passport-inline-card').forEach(el => el.remove());

 const cards = Array.from(fishGrid.querySelectorAll('.fish-card[data-select-fish]'));
 cards.forEach(card => {
 const fid = card.getAttribute('data-select-fish');
 const fObj = FISH_DB.find(x => x.id === fid);
 if (!fObj) return;

 // Фильтр по водоёму vs региону
 let visibleByScope = true;
 if (_desktopFishScopeFilter === 'water' && Array.isArray(fObj.waters) && fObj.waters.length > 0) {
 visibleByScope = fObj.waters.includes(s.water);
 }

 // Фильтр Все / Хищные / Мирные
 let visibleByDiet = true;
 const isPredator = fObj.group === 'predator' || fObj.group === 'salmon' || /щук|судак|окун|сом|жерех|налим|таймен|форел|хариус|голец|кумж|берш|ротан|змееголов|треск|камбал|минтай/i.test(fObj.name);
 if (_desktopFishDietFilter === 'predator') {
 visibleByDiet = isPredator;
 } else if (_desktopFishDietFilter === 'peaceful') {
 visibleByDiet = !isPredator;
 }

 card.style.display = (visibleByScope && visibleByDiet) ? '' : 'none';
 card.classList.toggle('is-expanded-active', _expandedDesktopFishId === fid);
 });

 // Перехват клика по карточке рыбы для плавного In-Place Expand (520ms, grid-column: 1 / -1)
 if (!secFish.__desktopFishExpandBound) {
 secFish.__desktopFishExpandBound = true;
 secFish.addEventListener('click', (e) => {
 if (!isDesktopWebModeActive()) return;
 const calcBtn = e.target.closest('[data-desktop-calc-fish]');
 if (calcBtn) {
 e.preventDefault();
 e.stopPropagation();
 const fid = calcBtn.getAttribute('data-desktop-calc-fish');
 const fObj = FISH_DB.find(x => x.id === fid);
 if (fid) {
 store.dispatch({ type: 'SET_FISH', payload: fid });
 router.navigate('forecast');
 if (fObj) showToast(`Рассчитан прогноз и снасти: ${fObj.name}`, 'good');
 flashHighlightElement(['#bentoSwipeHeroCard', '#bentoWaveChartCard'], { scroll: true, block: 'center', delayMs: 90 });
 }
 return;
 }

 const closeInlineBtn = e.target.closest('[data-close-inline-fish-passport]');
 if (closeInlineBtn) {
 e.preventDefault();
 e.stopPropagation();
 _expandedDesktopFishId = null;
 applyDesktopFishGridFilterAndInlinePassport(secFish);
 return;
 }

 if (e.target.closest('[data-fav-fish]')) return;

 const infoBtn = e.target.closest('[data-info-fish]');
 const cardEl = e.target.closest('.fish-card[data-select-fish]');
 if (infoBtn || cardEl) {
 e.preventDefault();
 e.stopPropagation();
 const fid = (infoBtn && infoBtn.getAttribute('data-info-fish')) || (cardEl && cardEl.getAttribute('data-select-fish'));
 if (!fid) return;
 store.dispatch({ type: 'SET_FISH', payload: fid });
 _expandedDesktopFishId = (_expandedDesktopFishId === fid) ? null : fid;
 applyDesktopFishGridFilterAndInlinePassport(secFish);
 }
 }, { capture: true });
 }

 // Если выбрана рыба для In-Place Expand — вставляем тактический паспорт вида прямо после её карточки на всю ширину ряда
 if (_expandedDesktopFishId) {
 const targetCard = fishGrid.querySelector(`.fish-card[data-select-fish="${_expandedDesktopFishId}"]`);
 const fish = FISH_DB.find(x => x.id === _expandedDesktopFishId);
 if (targetCard && fish && targetCard.style.display !== 'none') {
 const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
 const effIce = day.iceState || s.iceState || 'open_water';
 const wTemp = day.waterTemp ?? 10;
 const compatMethods = getCompatibleMethods(fish, effIce, s.water, wTemp);
 const topMethod = compatMethods[0]?.val || s.method;
 const rig = calcDynamicRig(topMethod, s.water, s.depth, day.windMax || 3, fish, wTemp, effIce);
 const baits = getSeasonalBaitsForContext(fish, topMethod, wTemp, effIce);
 const scDay = day ? calcDayBest(fish, day, topMethod, s.water, s.depth, s.normPress, effIce) : 65;

 const passportEl = document.createElement('div');
 passportEl.className = 'bento-card klev-fish-passport-expanded fish-passport-inline-card';
 passportEl.style.gridColumn = '1 / -1';
 passportEl.innerHTML = `
 <div style="display:flex;flex-direction:column;gap:12px;">
 <div style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;border-bottom:1px solid rgba(165,228,255,0.2);padding-bottom:10px;">
 <div style="width:110px;height:56px;display:flex;align-items:center;justify-content:center;background:var(--slot-bg);border-radius:12px;padding:4px;">
 ${renderFishVisual(fish)}
 </div>
 <div style="min-width:0;">
 <div style="font-size:17px;font-weight:900;color:var(--text);display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
 <span>Тактический паспорт вида: ${escapeHtml(getLocalizedFishDisplayName(fish, s.basinCode, s.locAdmin1, s.lat, s.lon))}</span>
 <span class="pill pill-good" style="font-size:12px;">Активность сегодня: ${scDay}%</span>
 </div>
 <div style="font-size:12px;color:var(--muted);font-style:italic;margin-top:2px;">
 ${escapeHtml(fish.latin || '')}${fish.family ? ` • ${escapeHtml(fish.family)}` : ''} • Оптимум воды: ${fish.tWaterOpt?.[0] ?? 8}–${fish.tWaterOpt?.[1] ?? 18}°C
 </div>
 </div>
 <button type="button" class="card-span-btn" data-close-inline-fish-passport="1" style="min-height:32px;padding:4px 12px;">Свернуть ×</button>
 </div>

 <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Окна выхода (Утро / Вечер)</div>
 <div style="font-size:13.5px;font-weight:900;color:var(--good);margin-top:3px;">Утро 06:00–09:30 • Вечер 17:00–20:30</div>
 </div>
 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Горизонт стоянки</div>
 <div style="font-size:13.5px;font-weight:900;color:var(--accent);margin-top:3px;">${fish.depthOpt?.[0] ?? 1.5}–${fish.depthOpt?.[1] ?? 4.5} м (макс. до ${fish.depthMax ?? 12} м)</div>
 </div>
 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Кормовая база и насадки</div>
 <div style="font-size:12.5px;font-weight:800;color:var(--text);margin-top:3px;">${escapeHtml(baits.slice(0, 2).join(' • ') || fish.feedBase || 'Сезонный корм')}</div>
 </div>
 <div class="bento-metric-tile" style="padding:10px;">
 <div style="font-size:11.5px;color:var(--muted);font-weight:700;">Рекомендуемые монтажи и леска</div>
 <div style="font-size:12.5px;font-weight:800;color:var(--text);margin-top:3px;">${escapeHtml(rig.weight)} • ${escapeHtml(rig.line)}</div>
 </div>
 </div>

 <div style="display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;">
 <div class="bento-slot" style="padding:10px 12px;font-size:12.5px;line-height:1.42;color:var(--text);">
 <b>Биотоп и тактика подачи:</b> ${escapeHtml(fish.baseAdvice || rig.tactic || '')}
 </div>
 <button type="button" class="btn btn-accent" data-desktop-calc-fish="${escapeHtml(fish.id)}" style="min-height:44px;padding:0 18px;font-weight:900;border-radius:14px;white-space:nowrap;">
 Рассчитать прогноз и снасти для этой рыбы
 </button>
 </div>
 </div>
 `;
 targetCard.insertAdjacentElement('afterend', passportEl);
 }
 }
}

/**
 * Вкладка 5 (Календарь, #secCalendar):
 * Десктопный трёхзонный месячный планировщик (span-8 сетка месяца 35 ячеек Пн–Вс + span-4 правый инспектор #desktopCalendarDateInspector)
 * с селектором целевой рыбы в шапке (первый пункт — «Лучший клёв водоёма (ТОП-рыба дня)», далее — рыбы водоёма и все виды):
 * - Зона 1 (.zone-archive, бейдж АРХИВ 4Ч): прошедшие дни месяца, золотой бейдж УЛОВ и карточка трофея + 4-часовой архивный график
 * - Зона 2 (.zone-exact, бейджи СЕГОДНЯ / ТОЧНЫЙ): окно 10 суток (Сегодня + 9 дней), кнопка «Открыть почасовой график этого дня в Прогнозе»
 * - Зона 3 (.zone-bio, бейдж БИО, ~XX%): дни +11 .. Конец месяца, суточная кривая Солунара Луны и честное пояснение про 10 суток.
 */
function enhanceDesktopCalendarSection() {
 if (typeof document === 'undefined' || !isDesktopWebModeActive() || isAdminContour()) return;
 const secCal = document.getElementById('secCalendar');
 if (!secCal) return;

 const s = store.getState();
 const days = Array.isArray(s.weatherDays) ? s.weatherDays : [];
 const todayDayObj = days[2] || days[0] || {};
 const todayDateStr = todayDayObj.date || formatLocalYYYYMMDD(new Date());

 if (!_desktopCalendarSelectedDateStr) {
 _desktopCalendarSelectedDateStr = todayDateStr;
 }

 // Формируем список рыб водоёма и всех 115 видов для селектора в шапке
 const ecoreg = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName);
 const sigMap = new Map((ecoreg.signatureSpecies || []).map((id, i) => [id, i]));
 const rTypes = new Set((s.nearbyWaters || []).map(w => w.wType).concat([s.water]));
 const waterFishes = FISH_DB
 .filter(f => f.legal !== 'redbook' && isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, s.waterRadiusKm || 50, rTypes, s.isCoastal, rTypes.has('cooling_reservoir'), s.selectedWaterName))
 .sort((a, b) => (sigMap.has(a.id) ? sigMap.get(a.id) : 999) - (sigMap.has(b.id) ? sigMap.get(b.id) : 999));
 const waterFishIds = new Set(waterFishes.map(f => f.id));
 const otherFishes = FISH_DB.filter(f => !waterFishIds.has(f.id));

 // Определяем базовый месяц планировщика
 const baseParts = String(todayDateStr).split('-').map(Number);
 const baseYear = baseParts[0] || 2026;
 const baseMonth0 = (baseParts[1] || 12) - 1;
 const viewMonthDate = new Date(baseYear, baseMonth0 + _desktopCalendarMonthOffset, 1);
 const viewYear = viewMonthDate.getFullYear();
 const viewMonth = viewMonthDate.getMonth();
 const monthNamesNom = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
 const monthTitle = `${monthNamesNom[viewMonth]} ${viewYear}`;

 // Строим 35 ячеек (5 недель Пн–Вс), охватывающих текущий месяц
 const firstDayDow = (viewMonthDate.getDay() + 6) % 7; // 0 = Пн .. 6 = Вс
 const gridStartDate = new Date(viewYear, viewMonth, 1 - firstDayDow);
 const todayMidnight = new Date(baseYear, baseMonth0, baseParts[2] || 1).getTime();

 const catchesByDate = new Map();
 (Array.isArray(s.catches) ? s.catches : []).forEach(c => {
 if (!c || c.markedForDeletion) return;
 const dKey = String(c.date || '').slice(0, 10);
 if (dKey) {
 if (!catchesByDate.has(dKey)) catchesByDate.set(dKey, []);
 catchesByDate.get(dKey).push(c);
 }
 });

 const resolveFishAndScoreForCell = (dStr, diffDays, weatherDayObj, moonObj, mIdx) => {
 const candidatePool = _desktopCalendarTargetFish === '__best_water__'
 ? (waterFishes.length ? waterFishes.slice(0, 8) : FISH_DB.slice(0, 6))
 : [FISH_DB.find(f => f.id === _desktopCalendarTargetFish) || FISH_DB[0]];

 let bestFish = candidatePool[0] || FISH_DB[0];
 let bestScore = 54;

 if (weatherDayObj) {
 candidatePool.forEach(f => {
 const sc = calcDayBest(f, weatherDayObj, s.method, s.water, s.depth, s.normPress, weatherDayObj.iceState || s.iceState);
 if (sc >= bestScore || f === candidatePool[0]) {
 bestScore = sc;
 bestFish = f;
 }
 });
 } else {
 candidatePool.forEach(f => {
 const mAct = (Array.isArray(f.monthActivity) ? f.monthActivity[mIdx] : 2) ?? 2;
 const lunarBonus = Number(moonObj?.solunarScore ?? 65) * 0.28;
 const dayHash = ((dStr.charCodeAt(8) || 48) * 7 + (dStr.charCodeAt(9) || 49) * 13) % 11;
 const sc = Math.max(24, Math.min(92, Math.round(34 + mAct * 12 + lunarBonus + dayHash - 5)));
 if (sc >= bestScore || f === candidatePool[0]) {
 bestScore = sc;
 bestFish = f;
 }
 });
 }
 return { fish: bestFish, score: bestScore };
 };

 const cells35 = [];
 for (let i = 0; i < 35; i++) {
 const cellDt = new Date(gridStartDate.getTime() + i * 86400000);
 const dStr = formatLocalYYYYMMDD(cellDt);
 const diffDays = Math.round((cellDt.getTime() - todayMidnight) / 86400000);
 const isCurrentMonth = cellDt.getMonth() === viewMonth;
 const matchedWeatherDayIdx = days.findIndex(d => d && d.date === dStr);
 const matchedWeatherDay = matchedWeatherDayIdx !== -1
 ? days[matchedWeatherDayIdx]
 : storage.getDayWeatherByDate(s.lat, s.lon, dStr);
 const moonObj = matchedWeatherDay?.moon || computeMoon(dStr);
 const { fish: cellFish, score } = resolveFishAndScoreForCell(dStr, diffDays, matchedWeatherDay, moonObj, cellDt.getMonth());
 const dayCatches = catchesByDate.get(dStr) || [];

 let zone = 'zone-bio';
 let zoneBadge = 'БИО';
 if (diffDays < 0) {
 zone = 'zone-archive';
 zoneBadge = 'АРХИВ 4Ч';
 } else if (diffDays === 0) {
 zone = 'zone-exact';
 zoneBadge = 'СЕГОДНЯ';
 } else if (diffDays >= 1 && diffDays <= 9) {
 zone = 'zone-exact';
 zoneBadge = 'ТОЧНЫЙ';
 }

 cells35.push({
 dStr,
 dayNum: cellDt.getDate(),
 diffDays,
 isCurrentMonth,
 zone,
 zoneBadge,
 fish: cellFish,
 score,
 moon: moonObj,
 weatherDay: matchedWeatherDay,
 weatherDayIdx: matchedWeatherDayIdx,
 catches: dayCatches
 });
 }

 const selectedCell = cells35.find(c => c.dStr === _desktopCalendarSelectedDateStr) ||
 cells35.find(c => c.diffDays === 0) ||
 cells35[15];

 let plannerMount = secCal.querySelector('#desktopCalendarMonthlyPlanner');
 if (!plannerMount) {
 plannerMount = document.createElement('div');
 plannerMount.id = 'desktopCalendarMonthlyPlanner';
 plannerMount.style.marginBottom = '16px';
 secCal.prepend(plannerMount);
 }

 // Строим HTML правого инспектора выбранной даты (#desktopCalendarDateInspector) по зоне 1 / 2 / 3
 const buildInspectorContentHtml = (cell) => {
 if (!cell) return '';
 const step4Hours = [0, 4, 8, 12, 16, 20];
 if (cell.zone === 'zone-archive') {
 const hrs = Array.isArray(cell.weatherDay?.hours) && cell.weatherDay.hours.length >= 24
 ? cell.weatherDay.hours
 : Array.from({ length: 24 }, (_, h) => ({
 hour: h,
 tAir: Math.round((cell.weatherDay?.tDay ?? 4) - Math.cos((h / 24) * Math.PI * 2) * 3),
 press: cell.weatherDay?.pressAvg ?? 753,
 wind: cell.weatherDay?.windMax ?? 3
 }));
 return `
 <div style="display:flex;flex-direction:column;gap:10px;">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
 <span class="pill pill-ice" style="font-size:11.5px;font-weight:900;">АРХИВ 4Ч • ${escapeHtml(cell.dStr)}</span>
 ${cell.catches.length > 0 ? `<span class="pill" style="background:rgba(251,191,36,0.22);border:1px solid #fbbf24;color:#fde68a;font-size:11.5px;font-weight:900;">УЛОВ (${cell.catches.length})</span>` : ''}
 </div>
 <div style="font-size:14.5px;font-weight:900;color:var(--text);">
 ${escapeHtml(cell.fish.name)} • Факт-индекс ${cell.score}%
 </div>
 ${cell.catches.length > 0 ? cell.catches.map(ct => `
 <div class="bento-slot" style="padding:10px;border:1.5px solid #fbbf24;background:rgba(251,191,36,0.12);">
 <div style="font-size:11.5px;font-weight:900;color:#fbbf24;text-transform:uppercase;">Трофей из Журнала D1</div>
 <div style="font-size:14px;font-weight:900;color:var(--text);margin-top:2px;">${escapeHtml(ct.fishName || cell.fish.name)} ${ct.weightKg ? `• ${ct.weightKg} кг` : ''}</div>
 <div style="font-size:12px;color:var(--muted);margin-top:2px;">Снасть: ${escapeHtml(ct.bait || 'По сезону')} • ${ct.press || 754} мм рт. ст.</div>
 </div>
 `).join('') : `
 <div class="bento-slot" style="padding:9px 11px;font-size:12px;color:var(--muted);">
 Записей в журнале уловов за ${escapeHtml(cell.dStr)} нет. Ниже приведён 4-часовой метеоархив дня.
 </div>
 `}
 <div>
 <div style="font-size:11.5px;font-weight:900;color:var(--accent);text-transform:uppercase;margin-bottom:6px;">4-часовой архивный график клёва и давления:</div>
 <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
 ${step4Hours.map(h => {
 const hObj = hrs[h] || hrs[0];
 const sc = cell.weatherDay
 ? calcHourly(cell.fish, cell.weatherDay, hObj, s.method, s.water, s.depth, s.normPress, s.iceState)
 : Math.max(25, Math.min(92, cell.score + ((h === 8 || h === 16) ? 8 : -6)));
 return `
 <div class="bento-metric-tile" style="padding:7px;text-align:center;">
 <div style="font-size:11px;font-weight:800;color:var(--muted);">${String(h).padStart(2, '0')}:00</div>
 <div style="font-size:13px;font-weight:900;color:var(--good);margin-top:2px;">${sc}%</div>
 <div style="font-size:11px;color:var(--accent);">${Math.round(Number(hObj.press ?? 754))} мм</div>
 </div>
 `;
 }).join('')}
 </div>
 </div>
 </div>
 `;
 }

 if (cell.zone === 'zone-exact') {
 const wDay = cell.weatherDay || todayDayObj;
 const bestWin = getBestBiteWindowText(cell.fish, wDay, s.method, s.water, s.depth, s.normPress, wDay.iceState || s.iceState);
 return `
 <div style="display:flex;flex-direction:column;gap:10px;">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
 <span class="pill pill-good" style="font-size:11.5px;font-weight:900;">${cell.diffDays === 0 ? 'СЕГОДНЯ' : 'ТОЧНЫЙ 10 СУТ'} • ${escapeHtml(cell.dStr)}</span>
 <span style="font-size:14px;font-weight:900;color:var(--good);">${cell.score}%</span>
 </div>
 <div style="font-size:15px;font-weight:900;color:var(--text);">
 ${escapeHtml(cell.fish.name)} • Пик: ${escapeHtml(bestWin)}
 </div>
 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
 <div class="bento-metric-tile" style="padding:9px;">
 <div style="font-size:11px;color:var(--muted);">Воздух / Вода</div>
 <div style="font-size:13.5px;font-weight:900;color:var(--text);margin-top:2px;">${wDay.tDay > 0 ? '+' + wDay.tDay : wDay.tDay}°C / +${wDay.waterTemp ?? 8}°C</div>
 </div>
 <div class="bento-metric-tile" style="padding:9px;">
 <div style="font-size:11px;color:var(--muted);">Барометр и ветер</div>
 <div style="font-size:13.5px;font-weight:900;color:var(--accent);margin-top:2px;">${wDay.pressAvg ?? 754} мм • ${wDay.windMax ?? 3} м/с</div>
 </div>
 </div>
 <button type="button" class="btn btn-accent" id="desktopCalOpenForecastDayBtn" data-open-fc-day-idx="${cell.weatherDayIdx >= 0 ? cell.weatherDayIdx : 2}" data-open-fc-fish="${escapeHtml(cell.fish.id)}" style="width:100%;min-height:42px;font-weight:900;border-radius:14px;">
 Открыть почасовой график этого дня в Прогнозе
 </button>
 </div>
 `;
 }

 // Зона 3: Долгосрочный Солунар + Сезонный биоритм вида (.zone-bio)
 const transitH = Number(cell.moon?.transitHour ?? 6);
 const underfootH = Number(cell.moon?.underfootHour ?? 18);
 const solPts = Array.from({ length: 13 }, (_, idx) => {
 const hr = idx * 2;
 const d1 = Math.abs(hr - transitH);
 const d2 = Math.abs(hr - underfootH);
 const peakBoost = Math.max(0, 32 - Math.min(d1, d2) * 7);
 const sc = Math.max(18, Math.min(94, Math.round(cell.score - 12 + peakBoost)));
 const x = Math.round(16 + (idx / 12) * 248);
 const y = Math.round(78 - (sc / 100) * 58);
 return { hr, sc, x, y };
 });
 return `
 <div style="display:flex;flex-direction:column;gap:10px;">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
 <span class="pill pill-warn" style="font-size:11.5px;font-weight:900;">БИО • СОЛУНАР • ${escapeHtml(cell.dStr)}</span>
 <span style="font-size:14px;font-weight:900;color:var(--accent);">~${cell.score}%</span>
 </div>
 <div style="font-size:15px;font-weight:900;color:var(--text);">
 ${escapeHtml(cell.fish.name)} • ${escapeHtml(cell.moon?.phaseName || 'Фаза Луны')} (${cell.moon?.moonDay || 12} л.д.)
 </div>
 <div class="bento-slot" style="padding:10px;">
 <div style="font-size:11.5px;font-weight:800;color:var(--accent);margin-bottom:4px;">Суточная кривая Солунара Луны (зенит ${String(transitH).padStart(2, '0')}:00 / надир ${String(underfootH).padStart(2, '0')}:00):</div>
 <svg viewBox="0 0 280 92" width="100%" height="92" style="display:block;">
 <polyline fill="none" stroke="#10b981" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${solPts.map(p => `${p.x},${p.y}`).join(' ')}"/>
 ${solPts.filter((_, i) => i % 2 === 0).map(p => `
 <circle cx="${p.x}" cy="${p.y}" r="3" fill="#34d399"/>
 <text x="${p.x}" y="88" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">${String(p.hr).padStart(2, '0')}</text>
 `).join('')}
 </svg>
 </div>
 <div class="bento-slot" style="padding:10px 12px;border:1px dashed var(--accent);font-size:12px;line-height:1.42;color:var(--text);">
 <b>Методика расчёта Зоны 3 (+11..30 сут):</b> оценка <b>~${cell.score}%</b> построена по гравитационному Солунару Луны и сезонному биоритму вида в бассейне. Синоптическая барическая поправка включится за 10 суток до даты.
 </div>
 </div>
 `;
 };

 plannerMount.innerHTML = `
 <div class="bento-card" style="margin-bottom:14px;">
 <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid rgba(165,228,255,0.18);">
 <div>
 <div style="font-size:16px;font-weight:900;color:var(--text);">Трёхзонный месячный планировщик рыболова • ${escapeHtml(monthTitle)}</div>
 <div style="font-size:12px;color:var(--muted);font-weight:700;margin-top:2px;">
 Зона 1: Факт-Архив 4ч + Уловы D1 • Зона 2: Точный Метео + 8 факторов (10 суток) • Зона 3: Долгосрочный Солунар + Биоритм (~XX%)
 </div>
 </div>

 <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
 <select id="desktopCalendarFishSelect" class="input" style="min-height:36px;font-size:12.5px;font-weight:800;min-width:260px;">
 <option value="__best_water__" ${_desktopCalendarTargetFish === '__best_water__' ? 'selected' : ''}>Лучший клёв водоёма (ТОП-рыба дня)</option>
 <optgroup label="Рыбы текущего водоёма (${waterFishes.length})">
 ${waterFishes.map(f => `<option value="${escapeHtml(f.id)}" ${_desktopCalendarTargetFish === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
 </optgroup>
 <optgroup label="Все виды рыб РФ (${otherFishes.length})">
 ${otherFishes.map(f => `<option value="${escapeHtml(f.id)}" ${_desktopCalendarTargetFish === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
 </optgroup>
 </select>
 <button type="button" class="card-span-btn" id="desktopCalPrevMonthBtn" style="min-height:34px;padding:4px 10px;">‹ Пред.</button>
 <button type="button" class="card-span-btn" id="desktopCalTodayMonthBtn" style="min-height:34px;padding:4px 10px;">Сегодня</button>
 <button type="button" class="card-span-btn" id="desktopCalNextMonthBtn" style="min-height:34px;padding:4px 10px;">След. ›</button>
 </div>
 </div>

 <div class="klev-desktop-bento-grid">
 <!-- Левая колонка (span-8): Сетка месяца 35 ячеек Пн-Вс -->
 <div class="span-8">
 <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin-bottom:6px;text-align:center;font-size:11.5px;font-weight:900;color:var(--muted);">
 <span>ПН</span><span>ВТ</span><span>СР</span><span>ЧТ</span><span>ПТ</span><span style="color:var(--accent);">СБ</span><span style="color:var(--accent);">ВС</span>
 </div>
 <div id="desktopCalendar35Grid" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;">
 ${cells35.map(cell => {
 const isSel = selectedCell && cell.dStr === selectedCell.dStr;
 const scoreLabel = cell.zone === 'zone-bio' ? `~${cell.score}%` : `${cell.score}%`;
 const scoreColor = cell.score >= 65 ? 'var(--good)' : (cell.score >= 42 ? 'var(--accent)' : 'var(--warn)');
 return `
 <button
 type="button"
 class="day-card ${cell.zone} ${isSel ? 'active' : ''}"
 data-desktop-cal-date="${escapeHtml(cell.dStr)}"
 style="padding:7px 8px;min-height:82px;display:flex;flex-direction:column;justify-content:space-between;text-align:left;cursor:pointer;opacity:${cell.isCurrentMonth ? '1' : '0.52'};"
 >
 <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;width:100%;">
 <span style="font-size:13px;font-weight:900;color:var(--text);">${cell.dayNum}</span>
 <span style="font-size:9.5px;font-weight:900;padding:1px 5px;border-radius:6px;background:rgba(15,23,42,0.55);color:${cell.zone === 'zone-exact' ? 'var(--accent)' : (cell.zone === 'zone-bio' ? 'var(--good)' : 'var(--muted)')};">${cell.zoneBadge}</span>
 </div>
 <div style="font-size:11px;font-weight:800;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;">
 ${escapeHtml(cell.fish.name)}
 </div>
 <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;width:100%;">
 <span style="font-size:12px;font-weight:900;color:${scoreColor};">${scoreLabel}</span>
 ${cell.catches.length > 0 ? `<span style="font-size:9.5px;font-weight:900;padding:1px 5px;border-radius:6px;background:rgba(251,191,36,0.28);border:1px solid #fbbf24;color:#fde68a;">УЛОВ</span>` : ''}
 </div>
 </button>
 `;
 }).join('')}
 </div>
 </div>

 <!-- Правая колонка (span-4): Инспектор выбранной даты #desktopCalendarDateInspector -->
 <aside class="bento-slot span-4" id="desktopCalendarDateInspector" style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;">
 ${buildInspectorContentHtml(selectedCell)}
 </aside>
 </div>
 </div>
 `;

 const fishSel = plannerMount.querySelector('#desktopCalendarFishSelect');
 if (fishSel) {
 fishSel.onchange = (e) => {
 _desktopCalendarTargetFish = e.target.value || '__best_water__';
 if (_desktopCalendarTargetFish !== '__best_water__') {
 store.dispatch({ type: 'SET_FISH', payload: _desktopCalendarTargetFish });
 }
 enhanceDesktopCalendarSection();
 };
 }

 const prevBtn = plannerMount.querySelector('#desktopCalPrevMonthBtn');
 if (prevBtn) {
 prevBtn.onclick = () => {
 _desktopCalendarMonthOffset -= 1;
 enhanceDesktopCalendarSection();
 };
 }
 const todayBtn = plannerMount.querySelector('#desktopCalTodayMonthBtn');
 if (todayBtn) {
 todayBtn.onclick = () => {
 _desktopCalendarMonthOffset = 0;
 _desktopCalendarSelectedDateStr = todayDateStr;
 enhanceDesktopCalendarSection();
 };
 }
 const nextBtn = plannerMount.querySelector('#desktopCalNextMonthBtn');
 if (nextBtn) {
 nextBtn.onclick = () => {
 _desktopCalendarMonthOffset += 1;
 enhanceDesktopCalendarSection();
 };
 }

 plannerMount.querySelectorAll('[data-desktop-cal-date]').forEach(btn => {
 btn.onclick = (e) => {
 e.preventDefault();
 _desktopCalendarSelectedDateStr = btn.getAttribute('data-desktop-cal-date') || todayDateStr;
 enhanceDesktopCalendarSection();
 };
 });

 const openFcBtn = plannerMount.querySelector('#desktopCalOpenForecastDayBtn');
 if (openFcBtn) {
 openFcBtn.onclick = (e) => {
 e.preventDefault();
 const dIdx = parseInt(openFcBtn.getAttribute('data-open-fc-day-idx'), 10);
 const fId = openFcBtn.getAttribute('data-open-fc-fish');
 if (fId) store.dispatch({ type: 'SET_FISH', payload: fId });
 if (Number.isFinite(dIdx) && dIdx >= 0) {
 store.dispatch({ type: 'SET_DAY', payload: dIdx });
 }
 router.navigate('forecast');
 flashHighlightElement(['#bentoWaveChartCard', '#bentoSwipeHeroCard'], { scroll: true, block: 'center', delayMs: 80 });
 };
 }
}

/**
 * Вкладка 6 (Чаты и Круг, #secChats / #secCircle):
 * - Сохраняет все 5 контуров общения:
 *   1) «Вести Круга ±35 км»
 *   2) «Региональный чат»
 *   3) «Личные диалоги»
 *   4) «Экипажи KP-XXXX»
 *   5) «Поддержка»
 *   в десктопной двухколоночной раскладке (span-7 лента/чат + span-5 радиоканал Экипажа и статус шифрования D1)
 * - Добавляет вызов меню действий над сообщением по правому клику мыши (contextmenu).
 */
function enhanceDesktopChatsAndCircleSection() {
 if (typeof document === 'undefined' || !isDesktopWebModeActive() || isAdminContour()) return;
 const s = store.getState();
 const activeRoute = s.route === 'circle' ? 'circle' : 'chats';
 const activeSec = document.getElementById(activeRoute === 'circle' ? 'secCircle' : 'secChats');
 if (!activeSec) return;

 const auth = getFisherAuthInfo(s);
 const regCode = (circleModule && typeof circleModule.resolveRussianRegionCode === 'function')
 ? circleModule.resolveRussianRegionCode(s)
 : '89';
 const regName = (circleModule && typeof circleModule.getRegionNameByCode === 'function')
 ? circleModule.getRegionNameByCode(regCode)
 : (s.locAdmin1 || 'Регион РФ');
 const crewKeys = Array.isArray(s.userProfile?.unlockedCrewKeys) ? s.userProfile.unlockedCrewKeys : [];
 const activeCrewCount = crewKeys.length;
 const circleCount = (Array.isArray(s.circleItems) ? s.circleItems : []).filter(x => x && x.t !== 'workshop').length;

 let twoColWrapper = activeSec.querySelector('#desktopChatsTwoColLayout');
 if (!twoColWrapper) {
 const existingChildren = Array.from(activeSec.childNodes);
 twoColWrapper = document.createElement('div');
 twoColWrapper.id = 'desktopChatsTwoColLayout';
 twoColWrapper.className = 'klev-desktop-bento-grid';

 const leftCol = document.createElement('div');
 leftCol.id = 'desktopChatsLeftMainCol';
 leftCol.className = 'span-7';
 leftCol.style.display = 'flex';
 leftCol.style.flexDirection = 'column';
 leftCol.style.gap = '10px';

 const contourBar = document.createElement('div');
 contourBar.id = 'desktopChats5ContoursBar';
 contourBar.className = 'bento-card';
 contourBar.style.padding = '10px 12px';

 const mainMount = document.createElement('div');
 mainMount.id = 'desktopChatsOriginalMount';
 existingChildren.forEach(ch => mainMount.appendChild(ch));

 leftCol.appendChild(contourBar);
 leftCol.appendChild(mainMount);

 const rightCol = document.createElement('aside');
 rightCol.id = 'desktopChatsRightCrewPanel';
 rightCol.className = 'bento-card span-5';
 rightCol.style.display = 'flex';
 rightCol.style.flexDirection = 'column';
 rightCol.style.justifyContent = 'space-between';
 rightCol.style.gap = '12px';

 twoColWrapper.appendChild(leftCol);
 twoColWrapper.appendChild(rightCol);
 activeSec.appendChild(twoColWrapper);
 }

 const contourBar = activeSec.querySelector('#desktopChats5ContoursBar');
 if (contourBar) {
 contourBar.innerHTML = `
 <div style="font-size:11.5px;font-weight:900;color:var(--accent);text-transform:uppercase;margin-bottom:6px;">
 5 контуров тактической связи «Клёв ПРО: Круг» (ПКМ по сообщению — меню действий):
 </div>
 <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;">
 <button type="button" class="card-span-btn ${_desktopChatsActiveContour === 'circle_35km' ? 'active' : ''}" data-desktop-chat-contour="circle_35km" style="min-height:34px;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
 Вести Круга ±35 км (${circleCount})
 </button>
 <button type="button" class="card-span-btn ${_desktopChatsActiveContour === 'regional' ? 'active' : ''}" data-desktop-chat-contour="regional" style="min-height:34px;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
 Региональный чат (${regCode})
 </button>
 <button type="button" class="card-span-btn ${_desktopChatsActiveContour === 'dm' ? 'active' : ''}" data-desktop-chat-contour="dm" style="min-height:34px;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
 Личные диалоги
 </button>
 <button type="button" class="card-span-btn ${_desktopChatsActiveContour === 'crew' ? 'active' : ''}" data-desktop-chat-contour="crew" style="min-height:34px;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
 Экипажи KP-XXXX
 </button>
 <button type="button" class="card-span-btn ${_desktopChatsActiveContour === 'support' ? 'active' : ''}" data-desktop-chat-contour="support" style="min-height:34px;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
 Поддержка
 </button>
 </div>
 `;

 contourBar.querySelectorAll('[data-desktop-chat-contour]').forEach(btn => {
 btn.onclick = (e) => {
 e.preventDefault();
 e.stopPropagation();
 const cType = btn.getAttribute('data-desktop-chat-contour') || 'circle_35km';
 _desktopChatsActiveContour = cType;
 if (cType === 'circle_35km') {
 router.navigate('circle');
 } else {
 if (store.getState().route !== 'chats') router.navigate('chats');
 setTimeout(() => {
 const secCh = document.getElementById('secChats');
 if (!secCh) return;
 if (cType === 'regional') {
 const openRegBtn = secCh.querySelector('#regChatOpenSelectedBtn');
 if (openRegBtn) openRegBtn.click();
 } else if (cType === 'support') {
 const writeAdmBtn = secCh.querySelector('#chatWriteAdminBtn');
 if (writeAdmBtn) writeAdmBtn.click();
 } else if (cType === 'crew') {
 const crewInp = secCh.querySelector('#chatJoinCrewKeyInput');
 if (crewInp) crewInp.focus();
 } else if (cType === 'dm') {
 const dmInp = secCh.querySelector('#chatStartDmIdInput');
 if (dmInp) dmInp.focus();
 }
 }, 40);
 }
 enhanceDesktopChatsAndCircleSection();
 };
 });
 }

 const rightCol = activeSec.querySelector('#desktopChatsRightCrewPanel');
 if (rightCol) {
 rightCol.innerHTML = `
 <div style="display:flex;flex-direction:column;gap:10px;">
 <div style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;border-bottom:1px solid rgba(165,228,255,0.18);padding-bottom:8px;">
 <span style="color:var(--good);display:inline-flex;">${DESKTOP_SVG_ICONS.radio}</span>
 <div style="min-width:0;overflow:hidden;">
 <div style="font-size:14.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Радиоканал Экипажа и статус D1</div>
 <div style="font-size:11.5px;color:var(--accent);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Регион ${escapeHtml(regCode)} • ${escapeHtml(regName)}</div>
 </div>
 <span class="pill pill-good" style="font-size:11px;font-weight:900;">AES-GCM 256</span>
 </div>

 <div class="bento-slot" style="padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
 <div style="display:flex;justify-content:space-between;align-items:center;">
 <span style="font-size:12px;font-weight:800;color:var(--muted);">Статус шифрования Cloudflare D1:</span>
 <span style="font-size:12px;font-weight:900;color:var(--good);">АКТИВНО (Zero-PII 152-ФЗ)</span>
 </div>
 <div style="font-size:12px;color:var(--text);line-height:1.4;">
 Позывной: <b>${escapeHtml(auth.callsign)}</b> (<code>${escapeHtml(auth.fisherId)}</code>) • Координаты в «Круге» размыты гексагоном ±5..10 км, точные точки доступны только участникам вашего Экипажа по ключу <code>KP-XXXX</code> (TTL 72 ч).
 </div>
 </div>

 <div class="bento-slot" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px;">
 <div style="font-size:12px;font-weight:900;color:var(--accent);text-transform:uppercase;">Быстрое подключение к Экипажу (72 ч):</div>
 <div style="display:flex;gap:8px;">
 <input type="text" id="desktopRightCrewKeyInput" class="input" placeholder="Ключ экипажа (напр. KP-89A4)" style="flex:1;min-height:36px;text-transform:uppercase;">
 <button type="button" class="btn btn-sm btn-accent" id="desktopRightCrewJoinBtn" style="min-height:36px;font-weight:900;">Подключить</button>
 </div>
 <div style="font-size:11.5px;color:var(--muted);">
 Активных ключей Экипажей в сессии: <b style="color:var(--text);">${activeCrewCount}</b>
 </div>
 </div>

 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
 <button type="button" class="btn btn-sm btn-good" id="desktopRightPublishCircleBtn" style="min-height:38px;font-weight:800;">
 Опубликовать сводку в Круг
 </button>
 <button type="button" class="btn btn-sm" id="desktopRightOpenSupportBtn" style="min-height:38px;font-weight:800;">
 Связь с Поддержкой
 </button>
 </div>
 </div>
 `;

 const joinBtn = rightCol.querySelector('#desktopRightCrewJoinBtn');
 const joinInp = rightCol.querySelector('#desktopRightCrewKeyInput');
 if (joinBtn && joinInp) {
 joinBtn.onclick = () => {
 const val = String(joinInp.value || '').trim().toUpperCase();
 if (!val) return;
 router.navigate('chats');
 setTimeout(() => {
 const origInp = document.getElementById('chatJoinCrewKeyInput');
 const origBtn = document.getElementById('chatJoinCrewKeyBtn');
 if (origInp && origBtn) {
 origInp.value = val;
 origBtn.click();
 }
 }, 40);
 };
 }

 const pubBtn = rightCol.querySelector('#desktopRightPublishCircleBtn');
 if (pubBtn) {
 pubBtn.onclick = () => {
 events.emit('circle:openShareModal', { mode: 'circle' });
 };
 }

 const supBtn = rightCol.querySelector('#desktopRightOpenSupportBtn');
 if (supBtn) {
 supBtn.onclick = () => {
 _desktopChatsActiveContour = 'support';
 router.navigate('chats');
 setTimeout(() => {
 const writeAdmBtn = document.getElementById('chatWriteAdminBtn');
 if (writeAdmBtn) writeAdmBtn.click();
 }, 50);
 };
 }
 }
}

/**
 * Глобальное контекстное меню над сообщением чата по правому клику мыши (contextmenu) на десктопе
 */
function initDesktopChatContextMenu() {
 if (typeof window === 'undefined' || typeof document === 'undefined') return;
 if (window.__KLEV_DESKTOP_CHAT_CTX_BOUND__) return;
 window.__KLEV_DESKTOP_CHAT_CTX_BOUND__ = true;

 const closeCtxMenu = () => {
 const existing = document.getElementById('desktopChatContextMenu');
 if (existing) existing.remove();
 };

 document.addEventListener('click', (e) => {
 if (!e.target.closest('#desktopChatContextMenu')) {
 closeCtxMenu();
 }
 });

 document.addEventListener('contextmenu', (e) => {
 if (!isDesktopWebModeActive()) return;
 const target = e.target;
 if (!target || typeof target.closest !== 'function') return;

 const msgBubble = target.closest('[data-chat-msg-bubble]');
 if (!msgBubble) return;

 e.preventDefault();
 e.stopPropagation();
 closeCtxMenu();

 const msgId = msgBubble.getAttribute('data-chat-msg-bubble') || '';
 const msgTextEl = msgBubble.querySelector('[data-chat-msg-text]');
 const msgText = msgTextEl ? (msgTextEl.textContent || '').trim() : '';

 // Показываем встроенную панель действий сообщения
 const actionsSpan = msgBubble.querySelector(`[data-chat-msg-actions="${msgId}"]`);
 if (actionsSpan) {
 actionsSpan.style.display = 'inline-flex';
 }

 const editBtn = msgBubble.querySelector(`[data-edit-chat-msg="${msgId}"]`);
 const delBtn = msgBubble.querySelector(`[data-del-chat-msg="${msgId}"]`);
 const reportBtn = msgBubble.querySelector(`[data-chat-report-ugc="${msgId}"]`);
 const kickBtn = msgBubble.querySelector('[data-crew-kick-member]');

 const menu = document.createElement('div');
 menu.id = 'desktopChatContextMenu';
 menu.setAttribute('role', 'menu');
 const x = Math.min(window.innerWidth - 230, Math.max(12, e.clientX));
 const y = Math.min(window.innerHeight - 200, Math.max(12, e.clientY));
 menu.style.cssText = `
 position: fixed;
 left: ${x}px;
 top: ${y}px;
 z-index: 12000;
 min-width: 210px;
 padding: 8px;
 border-radius: 16px;
 background: var(--card-bg);
 backdrop-filter: var(--glass-blur);
 -webkit-backdrop-filter: var(--glass-blur);
 border: 1.5px solid var(--card-border-top);
 box-shadow: var(--card-shadow);
 display: flex;
 flex-direction: column;
 gap: 4px;
 `;

 menu.innerHTML = `
 <button type="button" class="klev-topbar-btn" data-ctx-action="copy" style="width:100%;justify-content:flex-start;min-height:34px;font-size:12.5px;">
 Копировать текст
 </button>
 ${editBtn ? `
 <button type="button" class="klev-topbar-btn" data-ctx-action="edit" style="width:100%;justify-content:flex-start;min-height:34px;font-size:12.5px;color:var(--accent);">
 Редактировать сообщение
 </button>
 ` : ''}
 ${reportBtn && !reportBtn.disabled ? `
 <button type="button" class="klev-topbar-btn" data-ctx-action="report" style="width:100%;justify-content:flex-start;min-height:34px;font-size:12.5px;color:var(--warn);">
 Пожаловаться модератору
 </button>
 ` : ''}
 ${kickBtn ? `
 <button type="button" class="klev-topbar-btn" data-ctx-action="kick" style="width:100%;justify-content:flex-start;min-height:34px;font-size:12.5px;color:var(--warn);">
 Исключить из экипажа
 </button>
 ` : ''}
 ${delBtn ? `
 <button type="button" class="klev-topbar-btn" data-ctx-action="delete" style="width:100%;justify-content:flex-start;min-height:34px;font-size:12.5px;color:var(--bad);">
 Удалить сообщение
 </button>
 ` : ''}
 `;

 document.body.appendChild(menu);

 menu.querySelectorAll('[data-ctx-action]').forEach(btn => {
 btn.addEventListener('click', (ev) => {
 ev.preventDefault();
 ev.stopPropagation();
 const act = btn.getAttribute('data-ctx-action');
 closeCtxMenu();
 if (act === 'copy') {
 try {
 if (navigator.clipboard && navigator.clipboard.writeText) {
 navigator.clipboard.writeText(msgText);
 }
 } catch (_err) {}
 showToast('Текст сообщения скопирован', 'good');
 } else if (act === 'edit' && editBtn) {
 editBtn.click();
 } else if (act === 'report' && reportBtn) {
 reportBtn.click();
 } else if (act === 'kick' && kickBtn) {
 kickBtn.click();
 } else if (act === 'delete' && delBtn) {
 delBtn.click();
 }
 });
 });
 });
}

/**
 * Вкладка 7 (Журнал, #secLog):
 * - Для гостя (FP_XXRZYYYY): разрешает вход на вкладку в демо-режиме предпросмотра (ЗАКРЫТО),
 *   а при клике на «+ Записать улов», попытке отправки формы или кнопке «Войти для синхронизации D1»
 *   открывает стеклянное модальное окно авторизации (circleModule.openAuthAndBackupModal()).
 * - Для авторизованного рыбака (D1 ВКЛ): span-8 список уловов с мультифильтрами и кнопкой резервной копии
 *   + span-4 форма быстрого добавления улова с автоматическим подтягиванием давления и температуры
 *   из 4-часового метеоархива на выбранную дату и час поимки.
 */
function enhanceDesktopLogSection() {
 if (typeof document === 'undefined' || !isDesktopWebModeActive() || isAdminContour()) return;
 const secLog = document.getElementById('secLog');
 if (!secLog) return;

 const s = store.getState();
 const auth = getFisherAuthInfo(s);
 const days = Array.isArray(s.weatherDays) ? s.weatherDays : [];
 const todayDay = days[2] || days[0] || {};
 const todayDateStr = todayDay.date || formatLocalYYYYMMDD(new Date());

 // Функция подтягивания давления и температуры из 4-часового метеоархива на дату и час поимки
 const lookupArchiveWeatherForDateAndHour = (dateStr, hourNum) => {
 const matchedDay = (logModule && typeof logModule.resolveDayWeatherForDate === 'function')
 ? logModule.resolveDayWeatherForDate(s, dateStr)
 : (days.find(d => d && d.date === dateStr) || storage.getDayWeatherByDate(s.lat, s.lon, dateStr) || todayDay);
 const hrs = Array.isArray(matchedDay?.hours) && matchedDay.hours.length >= 24 ? matchedDay.hours : [];
 const snapped4h = Math.floor(Math.max(0, Math.min(23, Number(hourNum) || 12)) / 4) * 4;
 const hrObj = hrs[Number(hourNum)] || hrs[snapped4h] || {};
 return {
 press: Math.round(Number(hrObj.press ?? matchedDay?.pressAvg ?? 754)),
 tAir: Math.round(Number(hrObj.tAir ?? matchedDay?.tDay ?? 8) * 10) / 10,
 waterTemp: Math.round(Number(matchedDay?.waterTemp ?? 8) * 10) / 10,
 wind: Math.round(Number(hrObj.wind ?? matchedDay?.windMax ?? 3) * 10) / 10,
 windDir: String(hrObj.windDir || matchedDay?.windDir || 'З')
 };
 };

 let twoColGrid = secLog.querySelector('#desktopLogTwoColGrid');
 if (!twoColGrid) {
 const existingNodes = Array.from(secLog.childNodes);
 twoColGrid = document.createElement('div');
 twoColGrid.id = 'desktopLogTwoColGrid';
 twoColGrid.className = 'klev-desktop-bento-grid';

 const guestBannerSlot = document.createElement('div');
 guestBannerSlot.id = 'desktopLogGuestDemoBannerSlot';
 guestBannerSlot.className = 'span-12';

 const leftListCol = document.createElement('div');
 leftListCol.id = 'desktopLogLeftListCol';
 leftListCol.className = 'span-8';
 existingNodes.forEach(n => leftListCol.appendChild(n));

 const rightFormCol = document.createElement('aside');
 rightFormCol.id = 'desktopLogQuickAddFormCard';
 rightFormCol.className = 'bento-card span-4';

 twoColGrid.appendChild(guestBannerSlot);
 twoColGrid.appendChild(leftListCol);
 twoColGrid.appendChild(rightFormCol);
 secLog.appendChild(twoColGrid);
 }

 const guestBannerSlot = secLog.querySelector('#desktopLogGuestDemoBannerSlot');
 if (guestBannerSlot) {
 if (auth.isGuest) {
 guestBannerSlot.style.display = 'block';
 guestBannerSlot.innerHTML = `
 <div class="bento-card" id="desktopLogGuestDemoBanner" style="border:1.5px solid rgba(245,158,11,0.68);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
 <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
 <span style="color:#fbbf24;display:inline-flex;">${DESKTOP_SVG_ICONS.lock}</span>
 <div style="min-width:0;">
 <div style="font-size:14px;font-weight:900;color:#fbbf24;">Демо-режим предпросмотра Журнала (ЗАКРЫТО • Гость ${escapeHtml(auth.fisherId)})</div>
 <div style="font-size:12px;color:var(--text);">Запись уловов, подтягивание 4-часового метеоархива и облачная синхронизация Cloudflare D1 доступны после входа под постоянным ID.</div>
 </div>
 </div>
 <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
 <button type="button" class="btn btn-sm" id="desktopLogGuestAddCatchBtn" style="min-height:38px;font-weight:800;border-color:#fbbf24;color:#fbbf24;">+ Записать улов</button>
 <button type="button" class="btn btn-sm btn-accent" id="desktopLogGuestAuthBtn" style="min-height:38px;font-weight:900;">Войти для синхронизации D1</button>
 </div>
 </div>
 `;
 } else {
 guestBannerSlot.style.display = 'none';
 guestBannerSlot.innerHTML = '';
 }
 }

 const initWx = lookupArchiveWeatherForDateAndHour(todayDateStr, 8);
 const rightFormCol = secLog.querySelector('#desktopLogQuickAddFormCard');
 if (rightFormCol) {
 const activeFish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
 const compatMethods = getCompatibleMethods(activeFish, s.iceState, s.water, initWx.waterTemp);
 const baits = getSeasonalBaitsForContext(activeFish, s.method, initWx.waterTemp, s.iceState);

 rightFormCol.innerHTML = `
 <form id="desktopLogQuickCatchForm" style="display:flex;flex-direction:column;gap:10px;">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid rgba(165,228,255,0.18);padding-bottom:8px;">
 <div style="font-size:14.5px;font-weight:900;color:var(--text);">+ Записать улов (Авто-архив 4ч)</div>
 <span class="pill ${auth.isGuest ? 'pill-warn' : 'pill-good'}" style="font-size:11px;font-weight:900;">${auth.isGuest ? 'ЗАКРЫТО' : 'D1 ВКЛ'}</span>
 </div>

 <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:8px;">
 <div>
 <label for="desktopLogQuickDateInput" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Дата поимки:</label>
 <input type="date" id="desktopLogQuickDateInput" class="input" value="${escapeHtml(todayDateStr)}" style="width:100%;min-height:38px;">
 </div>
 <div>
 <label for="desktopLogQuickHourSelect" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Час поимки:</label>
 <select id="desktopLogQuickHourSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
 ${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === 8 ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}
 </select>
 </div>
 </div>

 <div>
 <label for="desktopLogQuickFishSelect" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Вид рыбы:</label>
 <select id="desktopLogQuickFishSelect" class="input" style="width:100%;min-height:38px;font-weight:800;">
 ${FISH_DB.map(f => `<option value="${escapeHtml(f.id)}" ${f.id === activeFish.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
 </select>
 </div>

 <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
 <div>
 <label for="desktopLogQuickWeightInput" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Вес (кг):</label>
 <input type="number" step="0.1" min="0.05" max="120" id="desktopLogQuickWeightInput" class="input" value="1.4" style="width:100%;min-height:38px;">
 </div>
 <div>
 <label for="desktopLogQuickLengthInput" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Длина (см):</label>
 <input type="number" step="1" min="5" max="250" id="desktopLogQuickLengthInput" class="input" value="46" style="width:100%;min-height:38px;">
 </div>
 <div>
 <label for="desktopLogQuickCountInput" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Кол-во (шт.):</label>
 <input type="number" step="1" min="1" max="200" id="desktopLogQuickCountInput" class="input" value="1" style="width:100%;min-height:38px;">
 </div>
 </div>

 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
 <div>
 <label for="desktopLogQuickMethodSelect" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Снасть:</label>
 <select id="desktopLogQuickMethodSelect" class="input" style="width:100%;min-height:38px;">
 ${compatMethods.map(m => `<option value="${escapeHtml(m.val)}" ${m.val === s.method ? 'selected' : ''}>${escapeHtml(String(m.text || '').replace(/<[^>]+>/g, '').trim())}</option>`).join('')}
 </select>
 </div>
 <div>
 <label for="desktopLogQuickBaitInput" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Приманка / насадка:</label>
 <input type="text" id="desktopLogQuickBaitInput" class="input" value="${escapeHtml(baits[0] || s.selectedBait || 'По сезону')}" style="width:100%;min-height:38px;">
 </div>
 </div>

 <!-- Автоматически подтянутые метеоданные из 4-часового архива -->
 <div class="bento-slot" style="padding:10px;display:flex;flex-direction:column;gap:6px;">
 <div style="font-size:11px;font-weight:900;color:var(--accent);text-transform:uppercase;">
 Метеоархив 4ч на дату и час поимки (автоподстановка):
 </div>
 <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
 <div>
 <label for="desktopLogQuickPressInput" style="display:block;font-size:10.5px;color:var(--muted);">Давление (мм):</label>
 <input type="number" id="desktopLogQuickPressInput" class="input" value="${initWx.press}" style="width:100%;min-height:32px;font-weight:800;">
 </div>
 <div>
 <label for="desktopLogQuickTAirInput" style="display:block;font-size:10.5px;color:var(--muted);">Воздух (°C):</label>
 <input type="number" step="0.5" id="desktopLogQuickTAirInput" class="input" value="${initWx.tAir}" style="width:100%;min-height:32px;font-weight:800;">
 </div>
 <div>
 <label for="desktopLogQuickTWaterInput" style="display:block;font-size:10.5px;color:var(--muted);">Вода (°C):</label>
 <input type="number" step="0.5" id="desktopLogQuickTWaterInput" class="input" value="${initWx.waterTemp}" style="width:100%;min-height:32px;font-weight:800;">
 </div>
 </div>
 </div>

 <div>
 <label for="desktopLogQuickNotesInput" style="display:block;font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:3px;">Заметка (проводка, горизонт, ориентир):</label>
 <input type="text" id="desktopLogQuickNotesInput" class="input" placeholder="Напр. Поклёвка на паузе 3 сек у русловой бровки..." style="width:100%;min-height:36px;">
 </div>

 <button type="submit" class="btn btn-accent" id="desktopLogQuickSubmitBtn" style="width:100%;min-height:42px;font-weight:900;border-radius:14px;">
 + Записать улов
 </button>
 </form>
 `;

 const dateInp = rightFormCol.querySelector('#desktopLogQuickDateInput');
 const hourSel = rightFormCol.querySelector('#desktopLogQuickHourSelect');
 const pressInp = rightFormCol.querySelector('#desktopLogQuickPressInput');
 const tAirInp = rightFormCol.querySelector('#desktopLogQuickTAirInput');
 const tWatInp = rightFormCol.querySelector('#desktopLogQuickTWaterInput');

 const syncWeatherArchiveFields = () => {
 const dStr = dateInp ? dateInp.value : todayDateStr;
 const hVal = hourSel ? parseInt(hourSel.value, 10) : 8;
 const wx = lookupArchiveWeatherForDateAndHour(dStr, hVal);
 if (pressInp) pressInp.value = String(wx.press);
 if (tAirInp) tAirInp.value = String(wx.tAir);
 if (tWatInp) tWatInp.value = String(wx.waterTemp);
 };

 if (dateInp) dateInp.addEventListener('change', syncWeatherArchiveFields);
 if (hourSel) hourSel.addEventListener('change', syncWeatherArchiveFields);

 const formEl = rightFormCol.querySelector('#desktopLogQuickCatchForm');
 if (formEl) {
 formEl.addEventListener('submit', async (e) => {
 e.preventDefault();
 e.stopPropagation();
 const curAuth = getFisherAuthInfo(store.getState());
 if (curAuth.isGuest) {
 if (circleModule && typeof circleModule.openAuthAndBackupModal === 'function') {
 circleModule.openAuthAndBackupModal();
 }
 return;
 }
 const fId = rightFormCol.querySelector('#desktopLogQuickFishSelect')?.value || s.fishId || 'pike';
 const fObj = FISH_DB.find(x => x.id === fId) || FISH_DB[0];
 const dStr = dateInp?.value || todayDateStr;
 const hVal = parseInt(hourSel?.value || '8', 10);
 const weightKg = parseFloat(rightFormCol.querySelector('#desktopLogQuickWeightInput')?.value || '1.0') || 1.0;
 const lengthCm = parseInt(rightFormCol.querySelector('#desktopLogQuickLengthInput')?.value || '40', 10) || 40;
 const count = parseInt(rightFormCol.querySelector('#desktopLogQuickCountInput')?.value || '1', 10) || 1;
 const method = rightFormCol.querySelector('#desktopLogQuickMethodSelect')?.value || s.method;
 const bait = rightFormCol.querySelector('#desktopLogQuickBaitInput')?.value || 'По сезону';
 const press = parseInt(pressInp?.value || '754', 10) || 754;
 const tAir = parseFloat(tAirInp?.value || '8') || 8;
 const waterTemp = parseFloat(tWatInp?.value || '8') || 8;
 const notes = rightFormCol.querySelector('#desktopLogQuickNotesInput')?.value || '';

 if (logModule && typeof logModule.logCatch === 'function') {
 await logModule.logCatch({
 fish: fObj.id,
 fishName: fObj.name,
 date: dStr,
 dateLabel: dStr,
 hour: hVal,
 weightKg,
 lengthCm,
 count,
 method,
 bait,
 press,
 tAir,
 waterTemp,
 notes,
 lat: s.lat,
 lon: s.lon,
 locLabel: s.locLabel,
 waterName: s.selectedWaterName || (WATER_PROFILES[s.water]?.shortName || 'Водоём'),
 depth: s.depth
 });
 showToast(`Улов записан в Журнал и синхронизирован с D1: ${fObj.name} (${weightKg} кг)`, 'good');
 enhanceDesktopLogSection();
 }
 });
 }
 }

 // Для гостя: перехватываем клики по «+ Записать улов», «+ Запись» и «Войти для синхронизации D1»
 const openGuestAuth = (e) => {
 if (!getFisherAuthInfo(store.getState()).isGuest) return;
 e.preventDefault();
 e.stopPropagation();
 if (circleModule && typeof circleModule.openAuthAndBackupModal === 'function') {
 circleModule.openAuthAndBackupModal();
 }
 };

 const guestAuthBtn = secLog.querySelector('#desktopLogGuestAuthBtn');
 if (guestAuthBtn) guestAuthBtn.onclick = openGuestAuth;
 const guestAddBtn = secLog.querySelector('#desktopLogGuestAddCatchBtn');
 if (guestAddBtn) guestAddBtn.onclick = openGuestAuth;

 const wizardBtn = secLog.querySelector('#logOpenWizardBtn');
 if (wizardBtn && auth.isGuest) {
 wizardBtn.onclick = openGuestAuth;
 }
}

/**
 * Единый диспетчер десктопных улучшений для всех 7 вкладок
 */
export function applyAllDesktopTabEnhancements() {
 if (_isApplyingDesktopEnhancements || typeof document === 'undefined' || !isDesktopWebModeActive()) return;
 _isApplyingDesktopEnhancements = true;
 try {
 if (isAdminContour()) {
 enhanceAdminDesktopContour();
 return;
 }
 purgeAdminAndSosFromUserDesktop();
 applyDesktopForecastBentoLayout(false);
 const route = store.getState().route || 'forecast';
 if (route === 'geo') {
 enhanceDesktopGeoSection();
 } else if (route === 'weather') {
 enhanceDesktopWeatherSection();
 } else if (route === 'fish') {
 enhanceDesktopFishSection();
 } else if (route === 'calendar') {
 enhanceDesktopCalendarSection();
 } else if (route === 'chats' || route === 'circle') {
 enhanceDesktopChatsAndCircleSection();
 } else if (route === 'log') {
 enhanceDesktopLogSection();
 }
 } catch (_err) {
 } finally {
 _isApplyingDesktopEnhancements = false;
 }
}

/**
 * Наблюдатель MutationObserver за перерендером секций модулями,
 * чтобы десктоп-раскладка Bento и панели мгновенно восстанавливались после любого обновления DOM
 */
function initDesktopSectionsMutationObserver() {
 if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
 if (_sectionMutationObserver) return;
 const appMain = document.getElementById('app');
 if (!appMain) return;

 let rafScheduled = false;
 _sectionMutationObserver = new MutationObserver(() => {
 if (_isApplyingDesktopEnhancements || rafScheduled || !isDesktopWebModeActive()) return;
 rafScheduled = true;
 requestAnimationFrame(() => {
 rafScheduled = false;
 applyAllDesktopTabEnhancements();
 });
 });

 _sectionMutationObserver.observe(appMain, {
 childList: true,
 subtree: true
 });
}

/**
 * Главная точка входа десктоп-оболочки initDesktopShell()
 */
export function initDesktopShell() {
 return safeModuleRun('shell:desktop', () => {
 if (typeof window === 'undefined' || typeof document === 'undefined') return false;
 if (window.__KLEV_SHELL_DESKTOP_INIT__) return true;
 window.__KLEV_SHELL_DESKTOP_INIT__ = true;

 ensureDesktopLiquidGlassStylesheet();
 syncDesktopLayout();
 safeInitRegionalBackdrops();

 const mountAll = () => {
 syncDesktopLayout();
 mountUserDesktopChrome();
 initDesktopSpecularCursorGlare();
 initDesktopBentoDragAndDrop();
 initDesktopChatContextMenu();
 initDesktopSectionsMutationObserver();
 setTimeout(() => {
 updateDesktopChromeFromStore(store.getState());
 applyAllDesktopTabEnhancements();
 }, 45);
 };

 if (document.readyState === 'loading') {
 document.addEventListener('DOMContentLoaded', mountAll);
 } else {
 mountAll();
 }

 // Подписка на любые изменения store (locLabel, locAdmin1, water, selectedWaterName, dayIdx, iceState, theme, route, userProfile, chatMessages)
 if (store && typeof store.subscribe === 'function') {
 store.subscribe(
 s => ({
 locLabel: s.locLabel,
 locAdmin1: s.locAdmin1,
 water: s.water,
 selectedWaterName: s.selectedWaterName,
 depth: s.depth,
 dayIdx: s.dayIdx,
 iceState: s.iceState,
 theme: s.theme,
 liquidGlass: s.liquidGlass,
 route: s.route,
 fishId: s.fishId,
 userProfile: s.userProfile,
 chatMessages: s.chatMessages,
 catches: s.catches
 }),
 (nextState) => {
 safeUpdateRegionalBackdrop(nextState);
 updateDesktopChromeFromStore(nextState);
 requestAnimationFrame(() => {
 applyAllDesktopTabEnhancements();
 });
 }
 );
 }

 window.addEventListener('resize', () => {
 safeModuleRun('shell:desktop:resize', () => {
 syncDesktopLayout();
 updateDesktopChromeFromStore(store.getState());
 applyAllDesktopTabEnhancements();
 });
 }, { passive: true });

 document.addEventListener('keydown', (e) => {
 if (!e || e.key !== 'Escape') return;
 safeModuleRun('shell:desktop:escape', () => {
 const dropdown = document.getElementById('desktopTopSearchDropdown');
 if (dropdown && dropdown.style.display !== 'none') {
 dropdown.style.display = 'none';
 return;
 }
 const ctxMenu = document.getElementById('desktopChatContextMenu');
 if (ctxMenu) {
 ctxMenu.remove();
 return;
 }
 closeModal();
 });
 });

 if (typeof window !== 'undefined') {
 window.__KLEV_RESET_DESKTOP_BENTO__ = resetDesktopBentoLayoutToDefault;
 window.__KLEV_ENHANCE_DESKTOP_TABS__ = applyAllDesktopTabEnhancements;
 }

 return true;
 }, false);
}

initDesktopShell();
