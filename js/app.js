import { APP_VERSION, APP_REVISION } from './core/config.js?v=2.9.2-r286';
import { storage } from './core/storage.js?v=2.9.2-r286';
import { svgIcon } from './ui/icons.js?v=2.9.2-r286';
import { initReleaseUpdater, checkForReleaseUpdate } from './core/updater.js?v=2.9.2-r286';
import { RU } from './i18n/ru.js?v=2.9.2-r286';
import { events, KLEV_EVENTS, safeModuleRun } from './core/events.js?v=2.9.2-r286';
import { store } from './core/store.js?v=2.9.2-r286';
import { initRegionalBackdrops, updateRegionalBackdrop } from './ui/regional-backdrops.js?v=2.9.2-r286';
import { router } from './core/router.js?v=2.9.2-r286';
import { installShortcut, initPwa } from './core/pwa.js?v=2.9.2-r286';
import {
  initTelegramMiniApp,
  extractIncomingDeepLinkParams,
  extractIncomingShareToken,
  clearIncomingShareTokenFromUrl,
  triggerHaptic,
  syncTelegramTheme,
  syncTelegramBackButton,
  getTelegramUser
} from './core/telegram.js?v=2.9.2-r286';
import { FISH_DB } from './data/species.js?v=2.9.2-r286';
import { WATER_PROFILES } from './data/waters.js?v=2.9.2-r286';
import { showToast, openModal, closeModal, initWebStorageNoticeOnce } from './ui/components.js?v=2.9.2-r286';
import { weatherModule } from './modules/weather/weather.module.js?v=2.9.2-r286';
import { geoModule } from './modules/geo/geo.module.js?v=2.9.2-r286';
import { fishModule } from './modules/fish/fish.module.js?v=2.9.2-r286';
import { forecastModule } from './modules/forecast/forecast.module.js?v=2.9.2-r286';
import { calendarModule } from './modules/calendar/calendar.module.js?v=2.9.2-r286';
import { logModule } from './modules/log/log.module.js?v=2.9.2-r286';
import { circleModule } from './modules/circle/circle.module.js?v=2.9.2-r286';
import './shells/shell.desktop.js?v=2.9.2-r286';
import './shells/shell.mobile.js?v=2.9.2-r286';
import './shells/shell.ios-pwa.js?v=2.9.2-r286';
if (typeof window !== 'undefined') {
  window.__KLEV_BOOTSTRAPPED__ = true;
  window.__KLEV_STORE__ = store;
  window.__KLEV_EVENTS__ = events;
  window.__KLEV_SAFE_RUN__ = safeModuleRun;
}
window.addEventListener('message', (e) => { if (!e || (e.origin && e.origin !== window.location.origin && e.origin !== 'null')) return; if (e.data === 'klev_close_admin_console') closeModal(); });
const CLIENT_ERROR_LOG_KEY = 'klev_pro_client_error_log_v1';

export function getClientErrorTelemetryLog() {
  try {
    const raw = localStorage.getItem(CLIENT_ERROR_LOG_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_e) {
    return [];
  }
}

export function clearClientErrorTelemetryLog() {
  try {
    localStorage.removeItem(CLIENT_ERROR_LOG_KEY);
    localStorage.setItem(CLIENT_ERROR_LOG_KEY, '[]');
  } catch (_e) {}
  try {
    localStorage.removeItem(CLIENT_ERROR_BATCH_KEY);
  } catch (_e) {}
  try {
    _klevDiagErrorRing.length = 0;
  } catch (_e) {}
  return [];
}


export function getClientEnvironmentLabel() {
  try {
    if (typeof window === 'undefined') return 'unknown';
    const host = (window.location?.hostname || '').toLowerCase();
    const ua = navigator.userAgent || '';
    if (host.endsWith('androidplatform.net') || /;\s*wv\)|KlevProAPK/i.test(ua) || (typeof document !== 'undefined' && document.documentElement.getAttribute('data-apk-webview') === '1') || typeof window.AndroidBridge !== 'undefined') {
      return 'apk';
    }
    const twa = window.Telegram && window.Telegram.WebApp;
    if (twa && ((typeof twa.initData === 'string' && twa.initData.length > 0) || (twa.initDataUnsafe && twa.initDataUnsafe.user) || (twa.platform && twa.platform !== 'unknown'))) {
      return 'tma';
    }
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    if (hash.includes('tgWebAppData') || search.includes('tgWebAppStartParam') || search.includes('tg_city=') || search.includes('tg_fish=')) {
      return 'tma';
    }
    const isStandalone = (window.navigator && window.navigator.standalone === true) ||
      (typeof document !== 'undefined' && document.referrer && document.referrer.includes('android-app://')) ||
      (window.matchMedia && (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        window.matchMedia('(display-mode: window-controls-overlay)').matches
      ));
    if (isStandalone) {
      return 'pwa';
    }
    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
    const layoutMode = docEl ? (docEl.getAttribute('data-device-layout') || '') : '';
    const w = window.innerWidth || (docEl ? docEl.clientWidth : 1024);
    const h = window.innerHeight || (docEl ? docEl.clientHeight : 768);
    if (layoutMode === 'desktop-tablet' || (w >= 900 && h > 540)) {
      return 'desktop';
    }
    return 'web';
  } catch (_e) {
    return 'web';
  }
}

export function getCurrentUserForTelemetry() {
  try {
    const s = (typeof store !== 'undefined' && store.getState) ? store.getState() : null;
    const up = s?.userProfile || {};
    const rawFid = String(up.fisherId || '').trim().toUpperCase();
    const login = String(up.login || up.callsign || '').trim();
    const isOwner = Boolean(
      typeof window !== 'undefined' &&
      window.__KLEV_ADMIN_CONTOUR__ === true &&
      up.ownerUnlocked &&
      up.adminSessionToken
    );
    const isTemp = Boolean(!rawFid || /^FP_\d{2}RZ\d{4}$/i.test(rawFid) || up.isTemporaryReserve);
    const isRegistered = Boolean(isOwner || (!isTemp && login && login !== 'Рыболов'));
    return {
      fisherId: rawFid || (isOwner ? 'FP_89VIP089' : 'FP_89RZ0001'),
      login: login || (isOwner ? 'iAthor' : (isTemp ? 'Гость (Резерв)' : 'Рыболов')),
      isOwner,
      isRegistered,
      isTemporaryReserve: isTemp
    };
  } catch (_e) {
    return {
      fisherId: 'FP_89RZ0001',
      login: 'Гость',
      isOwner: false,
      isRegistered: false,
      isTemporaryReserve: true
    };
  }
}

const CLIENT_ERROR_BATCH_KEY = 'klev_client_error_batch_queue_v1';
const CLIENT_ERROR_BATCH_SIZE = 5;
const _klevDiagErrorRing = [];

export function getDiagErrorRingLog() {
  return _klevDiagErrorRing.slice();
}

export function logErr(tagOrMsg, errOrSrc, lineno = 0, colno = 0, errObj = null) {
  try {
    const isExtendedSig = errObj !== null || (typeof errOrSrc === 'string' && errOrSrc.startsWith('module:')) || arguments.length >= 3;
    const tag = isExtendedSig ? String(errOrSrc || 'module') : String(tagOrMsg || 'internal');
    const actualErr = isExtendedSig ? (errObj || tagOrMsg) : errOrSrc;
    const msg = isExtendedSig
      ? String(tagOrMsg || (actualErr && actualErr.message) || 'Unknown error')
      : (actualErr && actualErr.message ? actualErr.message : String(actualErr || 'Unknown error'));
    const line = `${new Date().toISOString()} [${tag}]: ${msg}`;
    _klevDiagErrorRing.push(line);
    if (_klevDiagErrorRing.length > 200) _klevDiagErrorRing.shift();
    const stackOrSrc = (actualErr && actualErr.stack) ? String(actualErr.stack).slice(0, 220) : String(tag);
    recordClientErrorTelemetry(tag || 'internal', msg, stackOrSrc);
  } catch (_e) {}
}

if (typeof window !== 'undefined') {
  window.__KLEV_LOG_ERR__ = logErr;
  window.__KLEV_GET_DIAG_LOG__ = () => _klevDiagErrorRing.join('\n');
}

export function recordClientErrorTelemetry(type, message, sourceOrStack = '') {
  try {
    const msgStr = String(message || 'Unknown error').slice(0, 240);
    if (/Offline simulated|Failed to fetch|NetworkError|Load failed|AbortError|aborted|All promises were rejected|AggregateError|ResizeObserver|Script error/i.test(msgStr)) {
      return null;
    }
    const list = getClientErrorTelemetryLog();
    const envLabel = getClientEnvironmentLabel();
    const uInfo = getCurrentUserForTelemetry();

    const entry = {
      id: `ERR_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      ts: Date.now(),
      type: String(type || 'error'),
      msg: msgStr,
      src: String(sourceOrStack || '').slice(0, 220),
      route: String(window.location?.hash || '#/forecast'),
      ver: `${APP_VERSION}-${APP_REVISION}`,
      env: envLabel,
      fisherId: uInfo.fisherId,
      login: uInfo.login,
      isOwner: uInfo.isOwner,
      isRegistered: uInfo.isRegistered,
      isTemporaryReserve: uInfo.isTemporaryReserve,
      notifyMode: 'admin_console_telemetry_batch5',
      ua: String(navigator.userAgent || '').slice(0, 90)
    };
    list.unshift(entry);
    localStorage.setItem(CLIENT_ERROR_LOG_KEY, JSON.stringify(list.slice(0, 30)));

    // Копим ошибки на клиенте до 5 штук, затем отправляем пакет админу на рассмотрение и правку
    let queue = [];
    try {
      const rawQ = localStorage.getItem(CLIENT_ERROR_BATCH_KEY);
      queue = rawQ ? JSON.parse(rawQ) : [];
      if (!Array.isArray(queue)) queue = [];
    } catch (_e) {
      queue = [];
    }
    queue.push(entry);
    localStorage.setItem(CLIENT_ERROR_BATCH_KEY, JSON.stringify(queue.slice(-20)));

    if (queue.length >= CLIENT_ERROR_BATCH_SIZE && typeof navigator !== 'undefined' && navigator.onLine && circleModule && typeof circleModule.workerFetch === 'function') {
      const batchToSend = queue.slice(0, CLIENT_ERROR_BATCH_SIZE);
      const remaining = queue.slice(CLIENT_ERROR_BATCH_SIZE);
      circleModule.workerFetch('/api/telemetry/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch: true, count: batchToSend.length, items: batchToSend })
      }, 6500, 0).then((res) => {
        if (res && res.ok) {
          try { localStorage.setItem(CLIENT_ERROR_BATCH_KEY, JSON.stringify(remaining)); } catch (_e) {}
        }
      }).catch(() => {});
    }

    return entry;
  } catch (_e) {
    return null;
  }
}

function notifyAdminViaChatFromUser(entry, uInfo) {
  try {
    if (typeof window === 'undefined') return;
    const s = (typeof store !== 'undefined' && store.getState) ? store.getState() : null;
    const myFid = uInfo.fisherId || 'FP_89AAA001';
    const myLogin = uInfo.login || 'Рыболов';
    const canonicalChan = `dm:${[myFid, 'FP_89VIP089'].sort().join(':')}`;
    const envUpper = String(entry.env || 'web').toUpperCase();
    const reportText = `[Авто-отчёт об ошибке]: На клиенте ${envUpper} произошёл сбой: «${entry.msg}» (модуль: ${entry.src || entry.route}). Мой ID: ${myFid}`;

    const curMsgs = Array.isArray(s?.chatMessages) ? [...s.chatMessages] : [];
    if (!curMsgs.some(m => m && m.id === `sys_err_${entry.id}`)) {
      const updated = [...curMsgs, {
        id: `sys_err_${entry.id}`,
        channelId: canonicalChan,
        peerId: 'FP_89VIP089',
        peerName: 'Админ («Клёв ПРО»)',
        senderId: myFid,
        senderName: myLogin,
        text: reportText,
        ts: entry.ts,
        e2ee: true,
        unread: false
      }];
      if (typeof storage !== 'undefined' && storage.saveChatMessages) {
        storage.saveChatMessages(updated);
      }
      if (typeof store !== 'undefined' && store.dispatch) {
        store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: updated });
        store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: canonicalChan });
      }
    }

    if (circleModule && typeof circleModule.sendFishermanChatMessage === 'function') {
      circleModule.sendFishermanChatMessage({
        channelId: canonicalChan,
        text: reportText,
        peerId: 'FP_89VIP089'
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Error in notifyAdminViaChatFromUser:', err);
  }
}

if (typeof window !== 'undefined') {
  window.__KLEV_GET_CLIENT_ERRORS__ = getClientErrorTelemetryLog;
  window.__KLEV_CLEAR_CLIENT_ERRORS__ = clearClientErrorTelemetryLog;
  window.__KLEV_RECORD_CLIENT_ERROR__ = recordClientErrorTelemetry;
  window.__KLEV_GET_CLIENT_ENV__ = getClientEnvironmentLabel;
}

window.addEventListener('error', (e) => {
  console.error('[Global Error]:', e.error || e.message);
  recordClientErrorTelemetry(
    'runtime_error',
    e.message || (e.error && e.error.message) || 'Runtime Error',
    `${e.filename || ''}:${e.lineno || 0}:${e.colno || 0}`
  );
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[Unhandled Rejection]:', e.reason);
  const rMsg = e.reason ? (e.reason.message || String(e.reason)) : 'Unhandled Promise Rejection';
  recordClientErrorTelemetry('unhandled_rejection', rMsg, (e.reason && e.reason.stack) ? String(e.reason.stack).slice(0, 180) : '');
});
let _liveSystemSchemeOverride = null;
export function resolveEffectiveTheme(themeMode) {
  if (themeMode === 'dark') return { effective: 'dark', sunriseHr: 7, sunsetHr: 20 };
  if (themeMode === 'light') return { effective: 'light', sunriseHr: 7, sunsetHr: 20 };
  if (themeMode === 'contrast') return { effective: 'contrast', sunriseHr: 7, sunsetHr: 20 };
  const s = store.getState();
  const todayObj = s?.weatherDays?.[2] || s?.weatherDays?.[s?.dayIdx] || s?.weatherDays?.[0] || null;
  const sunriseHr = Number.isFinite(todayObj?.sunriseHr) ? todayObj.sunriseHr : 7;
  const sunsetHr = Number.isFinite(todayObj?.sunsetHr) ? todayObj.sunsetHr : 20;
  if (_liveSystemSchemeOverride === 'light' || _liveSystemSchemeOverride === 'dark') {
    return { effective: _liveSystemSchemeOverride, sunriseHr, sunsetHr };
  }
  const nowHr = new Date().getHours();
  const isDaylight = nowHr >= sunriseHr && nowHr < sunsetHr;
  return {
    effective: isDaylight ? 'light' : 'dark',
    sunriseHr,
    sunsetHr
  };
}
function applyTheme(themeMode, showNotificationToast = false) {
  const mode = ['auto', 'dark', 'light', 'contrast'].includes(themeMode) ? themeMode : 'auto';
  if (mode !== 'auto') {
    _liveSystemSchemeOverride = null;
  }
  const { effective, sunriseHr, sunsetHr } = resolveEffectiveTheme(mode);
  const root = document.documentElement;
  root.setAttribute('data-theme', effective);
  root.setAttribute('data-theme-mode', mode);
  try { updateRegionalBackdrop(store.getState()); } catch (_e) {}
  syncTelegramTheme(effective === 'contrast' ? 'dark' : effective);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', effective === 'contrast' ? '#0f1520' : (effective === 'dark' ? '#07111f' : '#dfeaf5'));
  const btn = document.getElementById('headerThemeBtn');
  if (btn) {
    btn.innerHTML = mode === 'auto' ? svgIcon('moon') : (mode === 'dark' ? svgIcon('moon') : (mode === 'contrast' ? svgIcon('glasses') : svgIcon('sun')));
  }
  if (showNotificationToast) {
    if (mode === 'auto') {
      const fmtSunClock = (hrVal) => {
        const totMin = Math.max(0, Math.round((Number(hrVal) || 0) * 60));
        const hh = String(Math.floor(totMin / 60) % 24).padStart(2, '0');
        const mm = String(totMin % 60).padStart(2, '0');
        return `${hh}:${mm}`;
      };
      showToast(
        `Тема «Авто»: сейчас ${effective === 'light' ? 'День (Светлая)' : 'Ночь (Тёмная)'} • восход ${fmtSunClock(sunriseHr)}, закат ${fmtSunClock(sunsetHr)}`,
        'good'
      );
    } else if (mode === 'dark') {
      showToast(' Включена Тёмная радарная тема', 'info');
    } else if (mode === 'contrast') {
      showToast(' Включена мягкая Контрастная тактическая тема', 'good');
    } else {
      showToast(' Включена Светлая дневная тема', 'info');
    }
  }
}
let _autoThemeBound = false;
function initAutoThemeListeners() {
  if (typeof window === 'undefined' || _autoThemeBound) return;
  _autoThemeBound = true;
  try {
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onMqChange = (e) => {
        if ((store.getState().theme || 'auto') === 'auto') {
          _liveSystemSchemeOverride = e.matches ? 'dark' : 'light';
          applyTheme('auto', false);
        }
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onMqChange);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(onMqChange);
      }
    }
  } catch (e) {}
  try {
    if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.onEvent === 'function') {
      window.Telegram.WebApp.onEvent('themeChanged', () => {
        if ((store.getState().theme || 'auto') === 'auto') {
          const tgScheme = window.Telegram.WebApp.colorScheme;
          if (tgScheme === 'dark' || tgScheme === 'light') {
            _liveSystemSchemeOverride = tgScheme;
            applyTheme('auto', false);
          }
        }
      });
    }
  } catch (e) {}
  setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if ((store.getState().theme || 'auto') === 'auto') {
      applyTheme('auto', false);
    }
  }, 60000);
}
export function applyLiquidGlassMode(enabled, showNotificationToast = false) {
  const isOn = enabled !== false;
  document.documentElement.setAttribute('data-liquid-glass', isOn ? '1' : '0');
  try { updateRegionalBackdrop(store.getState()); } catch (_e) {}
  const lgBtn = document.getElementById('headerLiquidGlassBtn');
  if (lgBtn) {
    lgBtn.classList.toggle('liquid-glass-active', isOn);
    lgBtn.style.borderColor = isOn ? 'var(--accent)' : 'var(--border)';
    lgBtn.style.opacity = isOn ? '1' : '0.68';
    lgBtn.title = isOn
      ? 'Эффект «Жидкое стекло»: ВКЛЮЧЁН (нажмите для возврата к классической отрисовке)'
      : 'Эффект «Жидкое стекло»: ВЫКЛЮЧЕН (классическая отрисовка • нажмите для включения)';
  }
  if (showNotificationToast) {
    showToast(
      isOn
        ? ' Включён эффект «Жидкое стекло» (Liquid Glass) на кнопках и панелях'
        : ' Эффект «Жидкое стекло» отключён — включена классическая отрисовка компонентов',
      isOn ? 'good' : 'info'
    );
  }
}
if (typeof window !== 'undefined') {
  window.__KLEV_APPLY_LIQUID_GLASS__ = applyLiquidGlassMode;
}
export function applyAppTheme(themeMode, showNotificationToast = false) {
  applyTheme(themeMode, showNotificationToast);
}
if (typeof window !== 'undefined') {
  window.__KLEV_APPLY_THEME__ = applyTheme;
}
let _adminModLoaded = false;
function updateHeaderUI() {
  const s = store.getState();
  const statusBlock = document.getElementById('headerStatusBlock');
  const statusDot = document.getElementById('headerStatusDot');
  const seasonMain = document.getElementById('headerSeasonMainText');
  const seasonSub = document.getElementById('headerSeasonSubText');
  const topWeatherIco = document.getElementById('topNavWeatherIco');
  const topWeatherLbl = document.getElementById('topNavWeatherLbl');
  const isOff = !navigator.onLine || (s.weatherSource || '').includes('Автономный');
  if (statusDot) {
    statusDot.innerHTML = isOff ? `${svgIcon('radar', 'var(--warn)')}` : `${svgIcon('dot', 'var(--good)')}`;
    statusDot.style.padding = '1px 3px';
    statusDot.title = isOff ? 'Офлайн-режим' : 'Онлайн';
  }
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0];
  const ice = day?.iceState || s.iceState || 'open_water';
  const thick = day?.iceThickness ?? s.iceThickness ?? 0;
  const subState = day?.iceSubState || '';
  const wTemp = day?.waterTemp ?? 8;
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const flowShort = prof.flow >= 1.8 ? 'быстрое теч.' : (prof.flow >= 1.1 ? 'умеренное теч.' : 'стоячая вода');
  if (topWeatherIco && topWeatherLbl) {
    if (ice === 'ice_safe' || ice === 'ice_danger') {
      topWeatherIco.innerHTML = svgIcon('snow');
      topWeatherLbl.textContent = 'Погода';
    } else if (ice === 'ice_slush') {
      topWeatherIco.innerHTML = svgIcon('wave');
      topWeatherLbl.textContent = 'Погода';
    } else {
      topWeatherIco.innerHTML = svgIcon('weather');
      topWeatherLbl.textContent = 'Погода';
    }
  }
  if (statusBlock) {
    const stripCls = ice === 'ice_safe'
      ? 'ice-safe'
      : (ice === 'ice_danger' ? 'ice-danger' : (ice === 'ice_slush' ? 'ice-slush' : 'open-water'));
    statusBlock.className = 'header-status-block ' + stripCls;
  }
  if (seasonMain && seasonSub) {
    if (!_adminModLoaded && (typeof window === 'undefined' || window.__KLEV_BUILD_TARGET__ !== 'user')) {
      _adminModLoaded = true;
      import(/* webpackMode: "eager" */ './modules/admin/admin.module.js?v=2.9.2-r286')
        .then((m) => {
          if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true && m && typeof m.renderAdminSection === 'function') {
            const admSec = document.getElementById('secAdmin');
            if (!admSec || !admSec.children || admSec.children.length === 0) {
              m.renderAdminSection();
            }
          }
        })
        .catch(() => {});
    }
  if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) {
      seasonMain.textContent = 'КЛЁВ ПРО АДМИН';
      seasonSub.innerHTML = '<span>Консоль D1 • Управление • 152-ФЗ</span>';
      if (statusBlock) {
        statusBlock.classList.remove('ice-mode');
        statusBlock.classList.add('open-water');
      }
    } else
    if (ice === 'ice_safe') {
      seasonMain.innerHTML = `Лёд ~${thick || 12} см`;
      seasonSub.innerHTML = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg><span>Вода ~${wTemp}°C</span>`;
    } else if (ice === 'ice_danger') {
      seasonMain.innerHTML = subState === 'spring_rotten_ice' ? `Рыхлый ~${thick} см` : `Опасный ~${thick} см`;
      seasonSub.innerHTML = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg><span>Вода ~${wTemp}°C</span>`;
    } else if (ice === 'ice_slush') {
      seasonMain.innerHTML = `Шуга / Забереги`;
      seasonSub.innerHTML = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg><span>Вода ~${wTemp}°C</span>`;
    } else {
      seasonMain.innerHTML = `Чистая вода`;
      seasonSub.innerHTML = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg><span>Вода ~${wTemp}°C</span>`;
    }
  }
  const profBtn = document.getElementById('headerProfileBtn');
  const idCodeEl = document.getElementById('headerProfileIdCode');
  const idSubEl = document.getElementById('headerProfileIdSub');
  const idAvatarEl = document.getElementById('headerProfileAvatar');
  const topAdminBtn = document.getElementById('topNavAdminBtn');
  const topNavBar = document.getElementById('topSectionNavBar');
  const okrugLabel = s.locAdmin1 || 'Регион РФ';
  if (circleModule && typeof circleModule.syncMobileGuestDomState === 'function') {
    circleModule.syncMobileGuestDomState(s);
  }
  if (circleModule && typeof circleModule.getCurrentFisherIdentity === 'function') {
    const ident = circleModule.getCurrentFisherIdentity(s);
    if (idCodeEl && idSubEl) {
      if (ident.isOwner) {
        idCodeEl.textContent = `ID: ${ident.fisherId}`;
        idCodeEl.style.color = 'var(--good)';
        idSubEl.textContent = okrugLabel;
        if (idAvatarEl) idAvatarEl.innerHTML = svgIcon('crown', '#fbbf24');
        if (profBtn) profBtn.style.borderColor = 'var(--good)';
      } else if (ident.isRegistered) {
        idCodeEl.textContent = `ID: ${ident.fisherId}`;
        idCodeEl.style.color = 'var(--accent)';
        idSubEl.textContent = okrugLabel;
        if (idAvatarEl) idAvatarEl.innerHTML = svgIcon('shield', 'var(--good)');
        if (profBtn) profBtn.style.borderColor = 'var(--accent)';
      } else {
        idCodeEl.textContent = `ID: ${ident.fisherId}`;
        idCodeEl.style.color = 'var(--text)';
        idSubEl.textContent = `${okrugLabel} (Резерв)`;
        if (idAvatarEl) idAvatarEl.innerHTML = svgIcon('user');
        if (profBtn) profBtn.style.borderColor = 'var(--border)';
      }
    }
    const showAdm = Boolean(typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true);
    if (topAdminBtn) {
      topAdminBtn.style.display = showAdm ? '' : 'none';
    }
    if (topNavBar) {
      topNavBar.setAttribute('data-has-admin', showAdm ? '1' : '0');
    }
  }
}
let _lastCommSubRoute = 'chats';
function bindGlobalShellEvents() {
  const locClickArea = document.getElementById('headerLocClickArea');
  if (locClickArea) {
    locClickArea.addEventListener('click', () => {
      if (store.getState().route !== 'geo') {
        triggerHaptic('selection');
        router.navigate('geo');
      }
    });
  }
  const statusBlock = document.getElementById('headerStatusBlock');
  if (statusBlock) {
    statusBlock.addEventListener('click', () => {
      triggerHaptic('selection');
      if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) {
        if (circleModule && typeof circleModule.fetchSuperAdminDashboardData === 'function') {
          circleModule.fetchSuperAdminDashboardData(true);
        }
        return;
      }
      if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) {
        circleModule.promptMobileGuestAuth('Сначала войдите в аккаунт — подробная метеосводка и радар льда доступны после авторизации');
        return;
      }
      router.navigate('weather');
    });
  }
  const installBtn = document.getElementById('installAppBtn');
  if (installBtn) {
    installBtn.addEventListener('click', () => installShortcut());
  }
  const profileBtn = document.getElementById('headerProfileBtn');
  if (profileBtn) {
    profileBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) {
        router.navigate('admin');
        if (circleModule && typeof circleModule.switchAdminWorkspaceTab === 'function') {
          circleModule.switchAdminWorkspaceTab('dashboard');
        }
        return;
      }
      if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) {
        circleModule.openAuthAndBackupModal();
        return;
      }
      fishModule.openOnboardingModal(true);
    });
  }
  const lgBtn = document.getElementById('headerLiquidGlassBtn');
  if (lgBtn) {
    lgBtn.addEventListener('click', () => {
      triggerHaptic('selection');
      const cur = store.getState().liquidGlass !== false;
      const next = !cur;
      store.dispatch({ type: 'SET_LIQUID_GLASS', payload: next });
      applyLiquidGlassMode(next, true);
    });
  }
  const themeBtn = document.getElementById('headerThemeBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const modes = ['auto', 'dark', 'light', 'contrast'];
      const cur = store.getState().theme || 'auto';
      const next = modes[(modes.indexOf(cur) + 1) % modes.length];
      store.dispatch({ type: 'SET_THEME', payload: next });
      applyTheme(next, true);
    });
  }
  document.querySelectorAll('[data-settings-zone]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const zone = btn.getAttribute('data-settings-zone') || 'app';
      triggerHaptic('selection');
      fishModule.openOnboardingModal(true, zone);
    });
  });
  const sosQuickBtn = document.getElementById('bottomQuickSosBtn');
  if (sosQuickBtn) {
    sosQuickBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_MAP_MODE__ === 'function' && !window.__KLEV_IS_MOBILE_MAP_MODE__()) {
        showToast('Подача сигнала SOS доступна только с мобильных устройств. На ПК сигналы SOS доступны для просмотра на карте.', 'info');
        return;
      }
      triggerHaptic('warning');
      if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) {
        circleModule.promptMobileGuestAuth('Сначала войдите в аккаунт — отправка экстренного сигнала SOS и работа с Экипажем доступны после авторизации');
        return;
      }
      events.emit('circle:openShareModal', { mode: 'sos' });
    });
  }
  document.querySelectorAll('[data-nav-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const bd = document.getElementById('klevCompactMenuBackdrop');
      if (bd) {
        bd.classList.remove('open', 'is-open');
        document.getElementById('klevCompactMenuSheet')?.classList.remove('is-open');
        document.getElementById('bottomNavMenuTriggerBtn')?.classList.remove('active');
      }
      const tab = btn.getAttribute('data-nav-tab');
      triggerHaptic('selection');
      if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) {
        if (!['forecast', 'geo', 'weather', 'fish', 'calendar', 'profile', 'admin'].includes(tab)) {
          circleModule.promptMobileGuestAuth('Сначала войдите в аккаунт — разделы «Чаты·Круг», «SOS» и «Журнал» доступны после регистрации постоянного ID');
          return;
        }
      }
      if (tab === 'profile') {
        fishModule.openOnboardingModal(true, '');
      } else if (btn.id === 'navCircleChatsHubBtn') {
        _lastCommSubRoute = 'chats';
        router.navigate('chats');
      } else {
        if (tab === 'circle' || tab === 'chats') _lastCommSubRoute = tab;
        router.navigate(tab);
      }
    });
  });
  document.addEventListener('click', (e) => {
    const favEdit = e.target && e.target.closest ? e.target.closest('#fishFavEditBtn') : null;
    if (favEdit) {
      e.preventDefault();
      e.stopPropagation();
      fishModule.openFavoritesEditorModal();
    }
  });
  events.on('circle:openShareModal', (payload = {}) => {
    circleModule.openShareModalForCurrentContext(payload.mode || 'circle', payload.catchObj || null);
  });
  events.on('circle:shareCatchToChat', (payload = {}) => {
    circleModule.openShareCatchToChatModal(payload.catchObj || null);
  });

  // --- v2.9.1 (r241): Компактное всплывающее Меню (5 разделов без дублей) и гибридный ползунок SOS ---
  const menuTriggerBtn = document.getElementById('bottomNavMenuTriggerBtn');
  const menuBackdrop = document.getElementById('klevCompactMenuBackdrop');

  const syncCompactMenuControls = () => {
    if (!menuBackdrop) return;
    const st = store.getState();
    const curTheme = st.theme || 'dark';
    const effTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const curGlass = st.liquidGlass !== false;
    menuBackdrop.querySelectorAll('[data-klev-menu-theme]').forEach(b => {
      const tVal = b.getAttribute('data-klev-menu-theme');
      const isAct = (curTheme === 'auto') ? (effTheme === tVal) : (curTheme === tVal);
      b.classList.toggle('active', isAct);
    });
    menuBackdrop.querySelectorAll('[data-klev-menu-glass]').forEach(b => {
      const gVal = b.getAttribute('data-klev-menu-glass') === '1';
      b.classList.toggle('active', curGlass === gVal);
    });
    const curRoute = st.route || 'forecast';
    menuBackdrop.querySelectorAll('[data-klev-menu-route]').forEach(item => {
      const rVal = item.getAttribute('data-klev-menu-route');
      const lensBtn = item.querySelector('.lens-btn');
      if (lensBtn) {
        const isRouteAct = (rVal === 'chats') ? (curRoute === 'chats' || curRoute === 'circle') : (curRoute === rVal);
        lensBtn.classList.toggle('active', isRouteAct);
      }
    });
    const statusLbl = document.getElementById('klevMenuOnlineStatusLbl');
    if (statusLbl) {
      const isOff = !navigator.onLine || (st.weatherSource || '').includes('Автономный');
      statusLbl.textContent = isOff ? 'Автономный режим' : `Онлайн • ${st.locAdmin1 || st.locLabel || 'РФ'}`;
    }
  };

  const closeCompactMenu = (instant = false) => {
    if (menuBackdrop) {
      if (instant) {
        menuBackdrop.style.transition = 'none';
        menuBackdrop.style.display = 'none';
      }
      menuBackdrop.classList.remove('open', 'is-open', 'active');
      document.getElementById('klevCompactMenuSheet')?.classList.remove('is-open');
      menuTriggerBtn?.setAttribute('aria-expanded', 'false');
      if (typeof window !== 'undefined' && typeof window.__klevSyncOverlayScrollLock === 'function') {
        try { window.__klevSyncOverlayScrollLock(); } catch (_e) {}
      }
      if (instant) {
        requestAnimationFrame(() => {
          menuBackdrop.style.display = '';
          menuBackdrop.style.transition = '';
        });
      }
    }
  };

  if (menuTriggerBtn && menuBackdrop) {
    menuTriggerBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerHaptic('selection');
      // Закрываем открытые модальные окна или полноэкранную погоду на карте, если они были открыты
      const openModalEl = document.getElementById('appModalBackdrop');
      if (openModalEl && openModalEl.classList.contains('open')) {
        closeModal();
      }
      const arcWxClose = document.getElementById('arcCloseWeatherModalBtn');
      if (arcWxClose && arcWxClose.offsetParent !== null) {
        try { arcWxClose.click(); } catch (_e) {}
      }
      const willOpen = !menuBackdrop.classList.contains('open');
      if (willOpen) {
        syncCompactMenuControls();
        menuBackdrop.classList.add('open');
      } else {
        closeCompactMenu();
      }
    });
    menuBackdrop.addEventListener('click', (e) => {
      if (e.target === menuBackdrop || !e.target.closest('.compact-menu-popover')) {
        closeCompactMenu();
      }
    });
    menuBackdrop.querySelectorAll('[data-klev-menu-theme]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextTheme = btn.getAttribute('data-klev-menu-theme') || 'dark';
        triggerHaptic('selection');
        store.dispatch({ type: 'SET_THEME', payload: nextTheme });
        applyTheme(nextTheme, false);
        syncCompactMenuControls();
      });
    });
    menuBackdrop.querySelectorAll('[data-klev-menu-glass]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextGlass = btn.getAttribute('data-klev-menu-glass') === '1';
        triggerHaptic('selection');
        store.dispatch({ type: 'SET_LIQUID_GLASS', payload: nextGlass });
        applyLiquidGlassMode(nextGlass, false);
        syncCompactMenuControls();
      });
    });
    menuBackdrop.querySelectorAll('[data-klev-menu-route]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = btn.getAttribute('data-klev-menu-route');
        triggerHaptic('selection');
        closeCompactMenu(target === 'settings');
        if (target === 'settings') {
          if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) {
            circleModule.openAuthAndBackupModal();
            return;
          }
          fishModule.openOnboardingModal(true, 'auth');
        } else if (target === 'chats') {
          if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) {
            circleModule.promptMobileGuestAuth('Сначала войдите в аккаунт — разделы «Чаты·Круг», «SOS» и «Журнал» доступны после регистрации постоянного ID');
            return;
          }
          router.navigate(_lastCommSubRoute || 'circle');
        } else if (target) {
          router.navigate(target);
        }
      });
    });
  }

  // Гибридный ползунок SOS (#klevHybridSosTrack — свайп вправо ИЛИ удержание 2 сек)
  const sosTrack = document.getElementById('klevHybridSosTrack');
  const sosFill = document.getElementById('klevHybridSosFill');
  const sosKnob = document.getElementById('klevHybridSosKnob');
  const sosLabel = document.getElementById('klevHybridSosLabel');
  if (sosTrack && sosFill && sosKnob && sosLabel) {
    let sosDragging = false;
    let sosStartX = 0;
    let sosHoldTimer = null;
    let sosHoldStartMs = 0;
    let sosTriggered = false;

    const resetSosSlider = () => {
      sosDragging = false;
      sosTriggered = false;
      if (sosHoldTimer) {
        clearInterval(sosHoldTimer);
        sosHoldTimer = null;
      }
      sosFill.style.width = '0%';
      sosKnob.style.transform = 'translateX(0px)';
      sosLabel.textContent = 'Свайп вправо или 2 сек для SOS';
    };

    const fireSosModal = () => {
      if (sosTriggered) return;
      sosTriggered = true;
      if (sosHoldTimer) {
        clearInterval(sosHoldTimer);
        sosHoldTimer = null;
      }
      triggerHaptic('warning');
      sosFill.style.width = '100%';
      sosLabel.textContent = 'Открытие SOS-центра...';
      setTimeout(() => {
        resetSosSlider();
        closeCompactMenu();
        if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) {
          circleModule.promptMobileGuestAuth('Сначала войдите в аккаунт — отправка экстренного сигнала SOS и работа с Экипажем доступны после авторизации');
          return;
        }
        events.emit('circle:openShareModal', { mode: 'sos' });
      }, 120);
    };

    sosTrack.addEventListener('pointerdown', (e) => {
      sosDragging = true;
      sosTriggered = false;
      sosStartX = e.clientX;
      sosHoldStartMs = Date.now();
      try { sosTrack.setPointerCapture(e.pointerId); } catch (_e) {}
      if (sosHoldTimer) clearInterval(sosHoldTimer);
      sosHoldTimer = setInterval(() => {
        if (!sosDragging || sosTriggered) return;
        const elapsed = Date.now() - sosHoldStartMs;
        const pct = Math.min(100, Math.round((elapsed / 2000) * 100));
        const curW = parseFloat(sosFill.style.width) || 0;
        if (pct > curW) {
          sosFill.style.width = `${pct}%`;
        }
        const rem = Math.max(0, ((2000 - elapsed) / 1000)).toFixed(1);
        sosLabel.textContent = `Удержание SOS: ${rem} сек...`;
        if (elapsed >= 2000) {
          fireSosModal();
        }
      }, 60);
    });

    sosTrack.addEventListener('pointermove', (e) => {
      if (!sosDragging || sosTriggered) return;
      const trackW = Math.max(140, sosTrack.clientWidth - 48);
      const dx = Math.max(0, Math.min(trackW, e.clientX - sosStartX));
      const swipePct = Math.round((dx / trackW) * 100);
      sosKnob.style.transform = `translateX(${dx}px)`;
      if (swipePct > (parseFloat(sosFill.style.width) || 0)) {
        sosFill.style.width = `${swipePct}%`;
      }
      if (swipePct >= 78) {
        fireSosModal();
      }
    });

    sosTrack.addEventListener('pointerup', resetSosSlider);
    sosTrack.addEventListener('pointercancel', resetSosSlider);
  }

  // Делегирование кнопки «< Назад» на вложенных экранах (Погода, Рыбы, Календарь, Круг/Чаты)
  document.addEventListener('click', (e) => {
    const backBtn = e.target && e.target.closest ? e.target.closest('[data-klev-smart-back]') : null;
    if (backBtn) {
      e.preventDefault();
      e.stopPropagation();
      triggerHaptic('selection');
      if (typeof window.__KLEV_HANDLE_BACK__ === 'function' && window.__KLEV_HANDLE_BACK__('subscreen_back')) {
        return;
      }
      router.navigate('forecast');
    }
  });

  // Свайп «Назад» от левого края экрана (возврат на предыдущий экран)
  let _edgeSwipeStartX = 0;
  let _edgeSwipeStartY = 0;
  let _edgeSwipeValid = false;
  document.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) {
      _edgeSwipeValid = false;
      return;
    }
    const t = e.touches[0];
    if (t.clientX <= 26) {
      _edgeSwipeStartX = t.clientX;
      _edgeSwipeStartY = t.clientY;
      _edgeSwipeValid = true;
    } else {
      _edgeSwipeValid = false;
    }
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!_edgeSwipeValid || !e.changedTouches || !e.changedTouches.length) return;
    _edgeSwipeValid = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - _edgeSwipeStartX;
    const dy = Math.abs(t.clientY - _edgeSwipeStartY);
    if (dx >= 72 && dy < 48) {
      if (typeof window.__KLEV_HANDLE_BACK__ === 'function') {
        window.__KLEV_HANDLE_BACK__('edge_swipe');
      }
    }
  }, { passive: true });

}
let cachedHeaderH = 0;
let scrollRafPending = false;
function syncHeaderLayout(forceMeasure = false) {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const isDesktop = root.getAttribute('data-desktop-web') === '1';
    const isAdmin = root.getAttribute('data-admin-contour') === '1' || (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true);
    if (!isDesktop && !isAdmin) {
      cachedHeaderH = 0;
      root.style.setProperty('--header-h', '0px');
      return 0;
    }
  }
  const header = document.querySelector('.app-header');
  if (!header) return cachedHeaderH || 108;
  const rectH = Math.ceil(header.getBoundingClientRect().height);
  if (rectH > 30) {
    cachedHeaderH = rectH + 6;
    document.documentElement.style.setProperty('--header-h', `${cachedHeaderH}px`);
  }
  return cachedHeaderH || 108;
}
function syncFishDockState(forceMeasure = false, explicitRoute = null) {
  const headerH = syncHeaderLayout(forceMeasure);
  const hashClean = (typeof window !== 'undefined' && window.location.hash)
    ? window.location.hash.replace(/^#\/?/, '').split('?')[0].trim()
    : '';
  const activeTabRoute = (typeof document !== 'undefined')
    ? document.querySelector('.bottom-nav .nav-tab.active')?.getAttribute('data-nav-tab')
    : '';
  const route = explicitRoute || store.getState().route || activeTabRoute || hashClean || 'forecast';
  const secFish = document.getElementById('secFish');
  if (!secFish) {
    document.body.style.paddingTop = `${headerH}px`;
    return;
  }
  const cardEl = secFish.querySelector('.card, .bento-card');
  const resultsArea = document.getElementById('fishResultsArea');
  const sentinel = document.getElementById('fishDockSentinel');
  const placeholder = document.getElementById('fishStripPlaceholder');
  const dockWrap = document.getElementById('fishStripDockWrap');
  const isMiniBarRoute = false;
  if (isMiniBarRoute) {
    if (cardEl) {
      cardEl.setAttribute('data-dock-mode', 'mini');
      Array.from(cardEl.children).forEach(ch => {
        if (ch !== placeholder && ch !== sentinel && ch !== resultsArea && ch.id !== 'fishResultsArea') {
          ch.style.display = 'none';
        } else {
          ch.style.display = '';
        }
      });
      cardEl.style.padding = '0';
      cardEl.style.border = 'none';
      cardEl.style.background = 'transparent';
      cardEl.style.boxShadow = 'none';
    }
    if (placeholder) {
      placeholder.style.height = '0px';
      placeholder.style.minHeight = '0px';
    }
    if (dockWrap && !dockWrap.classList.contains('docked-mini')) {
      dockWrap.classList.add('docked-mini');
    }
    document.body.style.paddingTop = `${headerH + 46}px`;
    return;
  }
  if (cardEl) {
    cardEl.setAttribute('data-dock-mode', 'full');
    Array.from(cardEl.children).forEach(ch => {
      if (ch === placeholder || ch === sentinel) return;
      if (ch.id === 'fishSearchWrap') {
        ch.style.display = 'flex';
      } else if (ch.classList.contains('fish-toolbar-onerow')) {
        ch.style.display = 'grid';
      } else if (ch.classList.contains('chip-scroll-row') || ch.classList.contains('section-head') || ch.classList.contains('bento-card-head')) {
        ch.style.display = 'flex';
      } else {
        ch.style.display = '';
      }
    });
    cardEl.style.padding = '';
    cardEl.style.border = '';
    cardEl.style.background = '';
    cardEl.style.boxShadow = '';
  }
  if (dockWrap && dockWrap.classList.contains('docked-mini')) {
    dockWrap.classList.remove('docked-mini');
  }
  if (placeholder) {
    placeholder.style.height = '';
    placeholder.style.minHeight = '';
  }
  document.body.style.paddingTop = `${headerH}px`;
}
window.syncFishDockState = syncFishDockState;
function safeInit(name, fn) {
  try {
    fn();
  } catch (err) {
    console.error(`[Bootstrap] Module ${name} init error:`, err);
  }
}
function scheduleIdleInit(fn, fallbackDelayMs = 60) {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(fn, { timeout: fallbackDelayMs });
  } else {
    setTimeout(fn, fallbackDelayMs);
  }
}
function applyIncomingDeepLinkToStore(deepLink, triggerNetworkFetch = false) {
  if (!deepLink) return;
  const hasCoords = Number.isFinite(deepLink.lat) && Number.isFinite(deepLink.lon);
  if (hasCoords) {
    const rLat = Math.round(deepLink.lat * 10000) / 10000;
    const rLon = Math.round(deepLink.lon * 10000) / 10000;
    store.dispatch({
      type: 'SET_LOCATION',
      payload: {
        lat: rLat,
        lon: rLon,
        locLabel: deepLink.city || undefined,
        locAdmin2: deepLink.city || undefined,
        hasUserLocation: true
      }
    });
    if (triggerNetworkFetch) {
      geoModule.setLocation(rLat, rLon, Boolean(deepLink.city));
    }
  } else if (deepLink.city) {
    store.dispatch({
      type: 'SET_LOCATION_LABELS',
      payload: { locLabel: deepLink.city, locAdmin2: deepLink.city }
    });
  }
  if (deepLink.fish) {
    const targetFishObj = FISH_DB.find(f => f.id === deepLink.fish);
    if (targetFishObj) {
      const st = store.getState();
      if (st.onlyFavoritesFilter && !(st.favorites || []).includes(targetFishObj.id)) {
        store.dispatch({ type: 'TOGGLE_ONLY_FAVORITES' });
      }
      if (Array.isArray(targetFishObj.waters) && targetFishObj.waters.length > 0 && !targetFishObj.waters.includes(st.water)) {
        const compatWater = targetFishObj.waters.includes('big_river') ? 'big_river' : targetFishObj.waters[0];
        store.dispatch({
          type: 'SET_WATER',
          payload: {
            water: compatWater,
            depth: WATER_PROFILES[compatWater]?.defD || 2.5,
            selectedWaterName: deepLink.water || ''
          }
        });
      } else if (deepLink.water) {
        store.dispatch({
          type: 'SET_WATER',
          payload: {
            water: st.water,
            depth: st.depth,
            selectedWaterName: deepLink.water
          }
        });
      }
      store.dispatch({ type: 'SET_FISH', payload: targetFishObj.id });
      const checkList = fishModule.getFilteredFishList(store.getState());
      if (!checkList.some(f => f.id === targetFishObj.id) && !store.getState().showAllSpecies) {
        store.dispatch({ type: 'TOGGLE_SHOW_ALL' });
      }
    }
  }
}

function syncSystemFontScaleCompensation() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.style.setProperty('--sys-font-comp', '1');
}

let _lastScrollYForPeek = 0;
let _scrollPeekRaf = false;
function initScrollCompactMenus() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const rootEl = document.documentElement;
  const applyScrollDelta = (curY) => {
    if (rootEl.getAttribute('data-desktop-web') !== '1') return;
    if (rootEl.getAttribute('data-arc-map-active') === '1') return;
    const dy = curY - _lastScrollYForPeek;
    if (curY <= 24 || dy < -10) {
      if (rootEl.getAttribute('data-scroll-compact') === '1') {
        rootEl.setAttribute('data-scroll-compact', '0');
      }
      _lastScrollYForPeek = Math.max(0, curY);
    } else if (curY > 48 && dy > 14) {
      if (rootEl.getAttribute('data-scroll-compact') !== '1') {
        rootEl.setAttribute('data-scroll-compact', '1');
      }
      _lastScrollYForPeek = curY;
    }
  };
  window.addEventListener('scroll', () => {
    if (_scrollPeekRaf) return;
    _scrollPeekRaf = true;
    requestAnimationFrame(() => {
      _scrollPeekRaf = false;
      applyScrollDelta(window.scrollY || document.documentElement.scrollTop || 0);
    });
  }, { passive: true });
  const expandMenusOnTap = () => {
    if (rootEl.getAttribute('data-scroll-compact') === '1') {
      rootEl.setAttribute('data-scroll-compact', '0');
    }
  };
  document.querySelector('.app-header')?.addEventListener('pointerdown', expandMenusOnTap, { passive: true });
  document.querySelector('.bottom-nav')?.addEventListener('pointerdown', expandMenusOnTap, { passive: true });
}
function syncDesktopWebLayoutMode(reRenderModules = false) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const prevAttr = document.documentElement.getAttribute('data-desktop-web');
  let isDesk = false;
  if (typeof window.__KLEV_SYNC_DESKTOP_WEB_ATTR__ === 'function') {
    isDesk = Boolean(window.__KLEV_SYNC_DESKTOP_WEB_ATTR__());
  } else if (typeof window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__ === 'function') {
    isDesk = Boolean(window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__());
    const _nextDeskAttr = isDesk ? '1' : '0'; if (document.documentElement.getAttribute('data-desktop-web') !== _nextDeskAttr) { document.documentElement.setAttribute('data-desktop-web', _nextDeskAttr); }
  } else {
    const ua = navigator.userAgent || '';
    const inApk = /;\s*wv\)|KlevProAPK/i.test(ua) || typeof window.AndroidBridge !== 'undefined';
    const hasMobUa = /\b(Android|iPhone|iPad|iPod|Mobile|Tablet|Windows Phone)\b/i.test(ua);
    const w = window.innerWidth || document.documentElement.clientWidth || 1024;
    isDesk = !inApk && !hasMobUa && (w >= 768 || Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
    const _nextDeskAttr = isDesk ? '1' : '0'; if (document.documentElement.getAttribute('data-desktop-web') !== _nextDeskAttr) { document.documentElement.setAttribute('data-desktop-web', _nextDeskAttr); }
  }
  const nextAttr = isDesk ? '1' : '0';
  if (reRenderModules && prevAttr !== null && prevAttr !== nextAttr) {
    syncHeaderLayout(true);
    syncFishDockState(true);
    const secFc = document.getElementById('secForecast');
    if (secFc && forecastModule && typeof forecastModule.render === 'function') {
      secFc.innerHTML = '';
      forecastModule.render(secFc);
    }
    const secG = document.getElementById('secGeo');
    if (secG && geoModule && typeof geoModule.render === 'function') {
      geoModule.render(secG);
    }
  }
  return isDesk;
}

function bootstrapApp() {
  window.__KLEV_BOOTSTRAPPED__ = true;
  syncDesktopWebLayoutMode(false);
  let _desktopWebResizeTimer = null;
  window.addEventListener('resize', () => {
    if (_desktopWebResizeTimer) clearTimeout(_desktopWebResizeTimer);
    _desktopWebResizeTimer = setTimeout(() => {
      _desktopWebResizeTimer = null;
      syncDesktopWebLayoutMode(true);
    }, 120);
  }, { passive: true });
  syncSystemFontScaleCompensation();
  initScrollCompactMenus();
  window.__KLEV_STORE__ = store;
  applyTheme(store.getState().theme || 'auto', false);
  applyLiquidGlassMode(store.getState().liquidGlass !== false, false);
  initAutoThemeListeners();
  const earlyDeepLink = extractIncomingDeepLinkParams();
  const earlyShareToken = extractIncomingShareToken();
  if (earlyDeepLink) {
    applyIncomingDeepLinkToStore(earlyDeepLink, false);
  }
  try {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
  } catch (_e) {}
  safeInit('router', () => { router.init(); window.__KLEV_NAVIGATE_SECTION__ = (r) => router.navigate(r); });
  safeInit('regionalBackdrops', () => { initRegionalBackdrops(store); });
  safeInit('pwa', () => initPwa());
  safeInit('shellEvents', () => bindGlobalShellEvents());
  // Неблокирующая инициализация: сначала активный экран прогноза и метеоядро, остальные модули — в микротасках без фриза радара
  safeInit('weather', () => weatherModule.init(document.getElementById('secWeather')));
  safeInit('forecast', () => forecastModule.init(document.getElementById('secForecast')));
  setTimeout(() => {
    safeInit('fish', () => fishModule.init(document.getElementById('secFish')));
    safeInit('geo', () => geoModule.init(document.getElementById('secGeo')));
  }, 0);
  scheduleIdleInit(() => {
    safeInit('circle', () => circleModule.init(document.getElementById('secCircle'), document.getElementById('secChats'), document.getElementById('secAdmin')));
    safeInit('calendar', () => calendarModule.init(document.getElementById('secCalendar')));
    safeInit('log', () => logModule.init(document.getElementById('secLog')));
  }, 80);
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  } catch (_e) {}
  safeInit('telegram', () => {
    initTelegramMiniApp(
      async (incomingToken) => {
        const imported = await circleModule.importSharePackToken(incomingToken, false);
        clearIncomingShareTokenFromUrl();
        if (imported) {
          router.navigate('circle');
        }
      },
      (deepLink) => {
        applyIncomingDeepLinkToStore(deepLink, false);
        if (Number.isFinite(deepLink.lat) && Number.isFinite(deepLink.lon) && !deepLink.city) {
          geoModule.resolveReverseGeocode(deepLink.lat, deepLink.lon);
        }
        router.navigate('forecast');
      }
    );
    const tgUser = getTelegramUser();
    if (tgUser && tgUser.displayName) {
      const curCallsign = store.getState().userProfile?.callsign;
      if (!curCallsign || curCallsign === 'Рыболов') {
        store.dispatch({ type: 'SET_USER_CALLSIGN', payload: tgUser.displayName });
      }
    }
    syncTelegramBackButton(store.getState().route || 'forecast', () => {
      if (typeof window.__KLEV_HANDLE_BACK__ === 'function' && window.__KLEV_HANDLE_BACK__('telegram')) return;
      router.navigate('forecast');
    });
  });
  updateHeaderUI();
  syncFishDockState();
  if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) {
    router.navigate('admin');
    if (circleModule && typeof circleModule.renderAdminSection === 'function') {
      circleModule.renderAdminSection();
    }
    document.addEventListener('click', (e) => {
      const tabBtn = e.target && e.target.closest ? e.target.closest('[data-adm-workspace-tab]') : null;
      if (!tabBtn) return;
      e.preventDefault();
      e.stopPropagation();
      const tabId = tabBtn.getAttribute('data-adm-workspace-tab') || 'dashboard';
      triggerHaptic('selection');
      router.navigate('admin');
      if (circleModule && typeof circleModule.switchAdminWorkspaceTab === 'function') {
        circleModule.switchAdminWorkspaceTab(tabId);
      }
    });
  } else if (circleModule && typeof circleModule.checkAndEnforcePolicyVersionOnStartup === 'function') {
    circleModule.checkAndEnforcePolicyVersionOnStartup();
  }
  window.addEventListener('scroll', () => {
    if (!scrollRafPending) {
      scrollRafPending = true;
      requestAnimationFrame(() => {
        scrollRafPending = false;
        syncFishDockState();
      });
    }
  }, { passive: true });
  window.addEventListener('resize', () => {
    syncSystemFontScaleCompensation();
    if (circleModule && typeof circleModule.syncMobileGuestDomState === 'function') {
      circleModule.syncMobileGuestDomState();
    }
    if (router && typeof router.syncNavGliders === 'function') {
      router.syncNavGliders(store.getState().route);
    }
    syncFishDockState(true);
  }, { passive: true });
  const headerEl = document.querySelector('.app-header');
  if (headerEl && typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      syncFishDockState(true);
    });
    ro.observe(headerEl);
  }
  const curProfile = store.getState().userProfile;
  const isMobGuestStartup = circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted();
  const isAdmContour = Boolean(typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true);
  if (!isAdmContour && (!curProfile || !curProfile.onboarded) && !earlyDeepLink && !earlyShareToken && !isMobGuestStartup) {
    setTimeout(() => {
      if (circleModule && typeof circleModule.isMobileGuestRestricted === 'function' && circleModule.isMobileGuestRestricted()) return;
      fishModule.openOnboardingModal(false);
    }, 450);
  }
  store.subscribe(
    s => ({
      theme: s.theme,
      liquidGlass: s.liquidGlass,
      appMode: s.appMode,
      locLabel: s.locLabel,
      locAdmin1: s.locAdmin1,
      selectedWaterName: s.selectedWaterName,
      basinName: s.basinName,
      weatherSource: s.weatherSource,
      iceState: s.iceState,
      iceThickness: s.iceThickness,
      dayIdx: s.dayIdx,
      weatherDays: s.weatherDays,
      fishId: s.fishId,
      showAllSpecies: s.showAllSpecies,
      onlyFavoritesFilter: s.onlyFavoritesFilter,
      water: s.water,
      waterRadiusKm: s.waterRadiusKm,
      userProfile: s.userProfile,
      route: s.route
    }),
    (next, prev) => {
      if (!prev || next.theme !== prev.theme || (next.theme === 'auto' && next.weatherDays !== prev.weatherDays)) {
        applyTheme(next.theme || 'auto', false);
      }
      if (!prev || next.liquidGlass !== prev.liquidGlass) {
        applyLiquidGlassMode(next.liquidGlass !== false, false);
      }
      const curRoute = store.getState().route || 'forecast';
      updateHeaderUI();
      if (!prev || next.route !== prev.route) {
        router.applyVisibility(curRoute);
        try { updateRegionalBackdrop(store.getState()); } catch (_e) {}
        syncTelegramBackButton(curRoute, () => {
          if (typeof window.__KLEV_HANDLE_BACK__ === 'function' && window.__KLEV_HANDLE_BACK__('telegram')) return;
          router.navigate('forecast');
        });
      }
      syncFishDockState();
    }
  );
  window.addEventListener('hashchange', async () => {
    const tok = extractIncomingShareToken();
    if (tok) {
      const imported = await circleModule.importSharePackToken(tok, false);
      clearIncomingShareTokenFromUrl();
      if (imported) router.navigate('circle');
    }
  });
  setTimeout(() => {
    const sp = document.getElementById('appSplashScreen');
    if (sp) sp.classList.add('splash-hide');
  }, 7000);
  safeInit('updater', () => initReleaseUpdater());
  safeInit('storageNotice', () => initWebStorageNoticeOnce());
  setTimeout(() => {
    if (circleModule && typeof circleModule.syncCurrentProfileToCloudIfLoggedIn === 'function') {
      circleModule.syncCurrentProfileToCloudIfLoggedIn().catch(() => {});
    }
  }, 1800);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapApp);
} else {
  bootstrapApp();
}