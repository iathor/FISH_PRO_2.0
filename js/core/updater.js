import { store } from './store.js?v=2.9.2-r286';
/**
 * @file updater.js
 * @description Модуль строгого контроля версий и ревизий (v2.9.2 r278):
 * - В Android APK: запрос на обновление выводится ТОЛЬКО если версия/ревизия на сервере СТРОГО ВЫШЕ установленной в APK.
 * - На Сайте и в PWA (кроме Desktop): проверка выхода новой версии/ревизии и админской рассылки обновлений с дифференциальным списком изменений
 *   и бережной очисткой устаревшего кэша и технических куки БЕЗ удаления пользовательских данных (точек, журнала, профиля, чатов, офлайн-карт).
 * - На Desktop (isDesktopWebViewport() === true) мобильные модальные окна обновлений и APK-баннеры никогда не показываются.
 * - На iOS (isIosDevice() === true) кнопка скачивания .apk скрывается, остаётся кнопка ознакомления и обновления веб-приложения.
 */
import { APP_VERSION, APP_BUILD_NUMBER, APP_REVISION, APP_DISPLAY_VERSION, RELEASE_CACHE_KEY, CURRENT_RELEASE_INFO } from './config.js?v=2.9.2-r286';
import { showToast, escapeHtml } from '../ui/components.js?v=2.9.2-r286';
import { RELAY_WORKER_URL } from './telegram.js?v=2.9.2-r286';
import { workerFetch } from '../modules/circle/circle.api.js?v=2.9.2-r286';
import {
  BROADCAST_TEXT_SINCE_250,
  BROADCAST_TEXT_SINCE_280,
  RELEASE_NOTES_HISTORY,
  DEFAULT_APK_GITHUB_URL,
  FALLBACK_APK_URLS,
  resolveLegacyBuildNumber,
  getDifferentialReleaseNotes
} from '../data/release-notes.js?v=2.9.2-r286';

export const PUBLIC_SITE_ORIGIN = 'https://klevpro.ru';
export const APK_MANIFEST_PATH = '/apk/apk-version.json';
export const DEFAULT_APK_DOWNLOAD_URL = DEFAULT_APK_GITHUB_URL;
export const APK_BANNER_DISMISSED_KEY = 'klev_pro_hide_apk_banner_v2.8.3_r235';
const WEB_CACHE_SYNCED_VER_KEY = 'klev_pro_web_cache_synced_ver_v2';
const PRE_MIGRATION_RELEASE_KEY = 'klev_pro_pre_migration_release_v2';
const DISMISSED_BROADCAST_ID_KEY = 'klev_pro_dismissed_update_broadcast_id_v1';

let pendingSwRegistration = null;
let pendingReleaseInfo = null;
let updateBannerShown = false;
let _cachedApkManifest = null;
let _bootInitialInstalledRecord = null;
let _lastCheckedServerBroadcast = null;

export const RUSTORE_APP_CATALOG_URL = 'https://www.rustore.ru/catalog/app/ru.klevpro.app';

export function isRuStoreBuild() {
  try {
    if (typeof window !== 'undefined') {
      if (window.KLEV_IS_RUSTORE_BUILD === true) return true;
      if (window.AndroidBridge && typeof window.AndroidBridge.isRuStoreBuild === 'function' && window.AndroidBridge.isRuStoreBuild() === true) {
        return true;
      }
    }
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
    if (/RuStoreBuild\/1/i.test(ua)) return true;
  } catch (e) {}
  return false;
}

export function isInsideAndroidApk() {
  try {
    if (typeof window === 'undefined') return false;
    if (typeof window.AndroidBridge !== 'undefined') return true;
    const host = (window.location?.hostname || '').toLowerCase();
    if (host.endsWith('androidplatform.net')) return true;
    if (window.location?.protocol === 'file:') return true;
    const ua = navigator.userAgent || '';
    if (/KlevProAPK|KlevProAndroid|;\s*wv\)/i.test(ua)) return true;
    if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-apk-webview') === '1') return true;
  } catch (e) {}
  return false;
}

export function isInsideTelegramMiniApp() {
  try {
    if (typeof window === 'undefined') return false;
    if (typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-webapp') === '1' || document.documentElement.getAttribute('data-tg-miniapp') === '1')) return true;
    const twa = window.Telegram && window.Telegram.WebApp;
    if (twa && ((typeof twa.initData === 'string' && twa.initData.length > 0) || twa.initDataUnsafe?.user)) return true;
    const hash = window.location?.hash || '';
    const search = window.location?.search || '';
    if (hash.includes('tgWebAppData') || search.includes('tgWebAppStartParam') || search.includes('tma=1')) return true;
  } catch (e) {}
  return false;
}

export function isIosDevice() {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    if (isInsideAndroidApk()) return false;
    const ua = navigator.userAgent || '';
    const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
    const isIpadOs = navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints) > 1;
    return isAppleMobile || isIpadOs;
  } catch (e) {
    return false;
  }
}

export function normalizeApkDownloadUrl(rawUrl = '') {
  const s = String(rawUrl || '').trim();
  if (!s) return DEFAULT_APK_GITHUB_URL;
  // Заменяем устаревший репозиторий antonythor/klev-pro на актуальный iathor/FISH_PRO_2.0
  if (/raw\.githubusercontent\.com\/antonythor\/klev-pro\/main\/apk\//i.test(s)) {
    return 'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro.apk';
  }
  return s;
}

export function isDesktopWebViewport() {
  try {
    if (typeof window === 'undefined') return false;
    if (isInsideAndroidApk() || isInsideTelegramMiniApp()) return false;
    if (typeof document !== 'undefined' && document.documentElement) {
      if (document.documentElement.getAttribute('data-desktop-web') === '1') return true;
      if (document.documentElement.getAttribute('data-device-layout') === 'desktop-tablet') return true;
    }
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua)) return false;
    const w = Number(window.innerWidth) || 0;
    if (w >= 768) return true;
  } catch (e) {}
  return false;
}

export function isAndroidWebsiteVisitor() {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    if (isRuStoreBuild()) return false;
    if (isInsideAndroidApk() || isInsideTelegramMiniApp() || isDesktopWebViewport() || isIosDevice()) return false;
    const ua = navigator.userAgent || '';
    const isAndroid = /Android/i.test(ua);
    return isAndroid;
  } catch (e) {
    return false;
  }
}

export function extractBuildRevisionNumber(rawRevOrObj) {
  if (typeof rawRevOrObj === 'number' && Number.isFinite(rawRevOrObj)) {
    return rawRevOrObj > 100000 ? (rawRevOrObj % 1000) : rawRevOrObj;
  }
  if (rawRevOrObj && typeof rawRevOrObj === 'object') {
    const str = String(rawRevOrObj.revision || rawRevOrObj.buildRevision || rawRevOrObj.version || '');
    const m = str.match(/r(\d+)/i);
    const revNum = (m && m[1]) ? parseInt(m[1], 10) : 0;
    const buildNum = Number.isFinite(Number(rawRevOrObj.buildNumber)) ? Number(rawRevOrObj.buildNumber) : 0;
    const best = Math.max(revNum, buildNum);
    if (best > 0) return best;
    if (Number.isFinite(Number(rawRevOrObj.versionCode)) && Number(rawRevOrObj.versionCode) > 100000) {
      return Number(rawRevOrObj.versionCode) % 1000;
    }
    return resolveLegacyBuildNumber(rawRevOrObj.version || '', null);
  }
  const s = String(rawRevOrObj || '').trim();
  const m = s.match(/r(\d+)/i);
  if (m && m[1]) return parseInt(m[1], 10);
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    return n > 100000 ? (n % 1000) : n;
  }
  return resolveLegacyBuildNumber(s, null);
}

export function formatVersionWithRevision(ver = APP_VERSION, rev = APP_REVISION) {
  const cleanVer = String(ver || APP_VERSION).replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
  const revNum = extractBuildRevisionNumber(rev) || resolveLegacyBuildNumber(cleanVer, rev);
  return revNum > 0 ? `v${cleanVer} r${revNum}` : `v${cleanVer}`;
}

export function compareSemverStrings(vA = '', vB = '') {
  const cleanA = String(vA || '').replace(/^v/i, '').replace(/-r\d+$/i, '').replace(/[^0-9.]/g, '').split('.').map(n => parseInt(n, 10) || 0);
  const cleanB = String(vB || '').replace(/^v/i, '').replace(/-r\d+$/i, '').replace(/[^0-9.]/g, '').split('.').map(n => parseInt(n, 10) || 0);
  const len = Math.max(cleanA.length, cleanB.length, 3);
  for (let i = 0; i < len; i++) {
    const a = cleanA[i] || 0;
    const b = cleanB[i] || 0;
    if (a > b) return 1;
    if (a < b) return -1;
  }
  return 0;
}

/**
 * Строгое сравнение двух версий и ревизий (сквозной номер сборки rNNN имеет приоритет в ветке 2.x).
 */
export function compareReleaseVersions(verA, revA, verB, revB) {
  const rA = extractBuildRevisionNumber(revA) || resolveLegacyBuildNumber(verA, revA);
  const rB = extractBuildRevisionNumber(revB) || resolveLegacyBuildNumber(verB, revB);
  if (rA > 0 && rB > 0 && String(verA || '2').replace(/^v/i, '').startsWith('2.') && String(verB || '2').replace(/^v/i, '').startsWith('2.') && rA !== rB) {
    return rA > rB ? 1 : -1;
  }
  const semCmp = compareSemverStrings(verA, verB);
  if (semCmp !== 0) return semCmp;
  if (rA !== rB && (rA > 0 || rB > 0)) {
    return rA > rB ? 1 : -1;
  }
  return 0;
}

/**
 * Определяет установленную версию внутри Android APK.
 */
export function getInstalledApkVersionString() {
  let bridgeVer = '';
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.getAppVersion === 'function') {
      const v = String(window.AndroidBridge.getAppVersion() || '').trim();
      if (v) bridgeVer = v.replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
    }
    if (!bridgeVer) {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      const m = ua.match(/KlevProAPK\/([0-9]+\.[0-9]+\.[0-9]+)/i);
      if (m && m[1]) bridgeVer = m[1];
    }
  } catch (e) {}
  if (bridgeVer && compareSemverStrings(bridgeVer, APP_VERSION) >= 0) {
    return bridgeVer;
  }
  return bridgeVer || APP_VERSION;
}

/**
 * Определяет установленный номер ревизии/сборки внутри Android APK.
 * Учитывает максимум из AndroidBridge.getAppBuildNumber(), extractBuildRevisionNumber(AndroidBridge.getAppRevision())
 * и extractBuildRevisionNumber(AndroidBridge.getAppVersion()).
 */
export function getInstalledApkRevisionNumber() {
  let bridgeRev = 0;
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge) {
      let bnVal = 0;
      let revFromRevision = 0;
      let revFromVersion = 0;
      if (typeof window.AndroidBridge.getAppBuildNumber === 'function') {
        const bn = Number(window.AndroidBridge.getAppBuildNumber());
        if (Number.isFinite(bn) && bn > 0) {
          bnVal = bn > 100000 ? (bn % 1000) : bn;
        }
      }
      if (typeof window.AndroidBridge.getAppRevision === 'function') {
        revFromRevision = extractBuildRevisionNumber(window.AndroidBridge.getAppRevision());
      }
      if (typeof window.AndroidBridge.getAppVersion === 'function') {
        const v = String(window.AndroidBridge.getAppVersion() || '').trim();
        revFromVersion = extractBuildRevisionNumber(v) || resolveLegacyBuildNumber(v, null);
      }
      bridgeRev = Math.max(bnVal, revFromRevision, revFromVersion);
    }
    if (!bridgeRev) {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      const m = ua.match(/KlevProAPK\/[0-9.]+\-r(\d+)/i);
      if (m && m[1]) bridgeRev = parseInt(m[1], 10);
    }
  } catch (e) {}
  if (bridgeRev > 0) return bridgeRev;
  return Math.max(bridgeRev || 0, APP_BUILD_NUMBER);
}

function parseSavedReleaseRecordRaw(rawStr) {
  if (!rawStr || typeof rawStr !== 'string') return null;
  const trimmed = rawStr.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === 'object') {
        const ver = String(obj.version || obj.appVersion || APP_VERSION).replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
        const bNum = resolveLegacyBuildNumber(ver, obj);
        return {
          version: ver,
          buildNumber: bNum || APP_BUILD_NUMBER,
          revision: `r${bNum || APP_BUILD_NUMBER}`
        };
      }
    } catch (_e) {}
  }
  const mVer = trimmed.match(/(\d+\.\d+(?:\.\d+)?)/);
  const ver = mVer ? mVer[1] : APP_VERSION;
  const bNum = resolveLegacyBuildNumber(ver, trimmed);
  if (bNum > 0) {
    return {
      version: ver,
      buildNumber: bNum,
      revision: `r${bNum}`
    };
  }
  return null;
}

export function getInstalledReleaseRecord() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const preMigRaw = localStorage.getItem(PRE_MIGRATION_RELEASE_KEY);
    const relCacheRaw = localStorage.getItem(RELEASE_CACHE_KEY);
    const preRec = parseSavedReleaseRecordRaw(preMigRaw);
    const curRec = parseSavedReleaseRecordRaw(relCacheRaw);
    if (preRec && curRec) {
      // Если до авто-миграции была сохранена более ранняя версия/ревизия и пользователь ещё не закрыл окно обновления текущей ревизии
      const dismissedRev = localStorage.getItem('klev_pro_dismissed_rev') || '';
      const targetKey = `${APP_VERSION}_r${APP_BUILD_NUMBER}`;
      if (preRec.buildNumber < curRec.buildNumber && dismissedRev !== targetKey) {
        return preRec;
      }
      return curRec;
    }
    return preRec || curRec || null;
  } catch (e) {
    return null;
  }
}

export function getEffectiveInstalledClientVersionAndBuild() {
  if (isInsideAndroidApk()) {
    const apkVer = getInstalledApkVersionString();
    const apkRev = getInstalledApkRevisionNumber();
    return {
      version: apkVer,
      buildNumber: apkRev,
      revision: `r${apkRev}`
    };
  }
  const saved = _bootInitialInstalledRecord || getInstalledReleaseRecord();
  if (saved && saved.buildNumber > 0) {
    return {
      version: saved.version || APP_VERSION,
      buildNumber: saved.buildNumber,
      revision: `r${saved.buildNumber}`
    };
  }
  return {
    version: APP_VERSION,
    buildNumber: APP_BUILD_NUMBER,
    revision: APP_REVISION
  };
}

function saveInstalledReleaseRecord(info) {
  try {
    if (typeof localStorage === 'undefined') return;
    const verStr = String(info?.version || APP_VERSION).replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
    const revNum = extractBuildRevisionNumber(info) || APP_BUILD_NUMBER;
    const payloadStr = JSON.stringify({
      version: verStr,
      buildNumber: revNum,
      revision: `r${revNum}`,
      updatedAt: Date.now()
    });
    localStorage.setItem(RELEASE_CACHE_KEY, payloadStr);
    localStorage.setItem(PRE_MIGRATION_RELEASE_KEY, payloadStr);
  } catch (e) {}
}

/**
 * Строит дифференциальный чейнджлог между установленной у пользователя версией/ревизией и целевым манифестом.
 */
export function buildDifferentialChangelog(manifest = null, installedVer = '', installedBuild = null) {
  const effInstalled = (!installedVer && !installedBuild)
    ? getEffectiveInstalledClientVersionAndBuild()
    : {
        version: installedVer || APP_VERSION,
        buildNumber: resolveLegacyBuildNumber(installedVer, installedBuild)
      };

  const customCatalog = Array.isArray(manifest?.releases) && manifest.releases.length > 0
    ? manifest.releases
    : RELEASE_NOTES_HISTORY;

  const diff = getDifferentialReleaseNotes(effInstalled.version, effInstalled.buildNumber, customCatalog);
  const defaultSvg = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  const items = diff.flatChanges.map((line) => {
    const isBugfix = /^Исправлены ошибки в работе/i.test(line);
    const parts = line.split(':');
    if (!isBugfix && parts.length > 1 && parts[0].length < 70) {
      return {
        icon: defaultSvg,
        title: parts[0].trim(),
        text: parts.slice(1).join(':').trim()
      };
    }
    return {
      icon: defaultSvg,
      title: isBugfix ? 'Стабильность и исправления' : 'Новое в приложении',
      text: line
    };
  });

  return {
    ...diff,
    installedVersion: effInstalled.version || APP_VERSION,
    installedDisplay: formatVersionWithRevision(effInstalled.version || APP_VERSION, diff.installedBuild || APP_BUILD_NUMBER),
    latestDisplay: formatVersionWithRevision(diff.latestVersion || manifest?.version || APP_VERSION, diff.latestBuild || manifest?.buildNumber || APP_BUILD_NUMBER),
    items
  };
}

/**
 * Бережная очистка устаревшего кэша и технических куки при обновлении версии на Сайте и в PWA.
 */
export async function safeCleanObsoleteCacheAndCookies() {
  try {
    if (typeof document !== 'undefined' && typeof document.cookie === 'string' && document.cookie.length > 0) {
      const protectedCookiePattern = /^(klev_auth|klev_user|klev_fid|klev_profile|klev_session|auth_token)/i;
      const cookies = document.cookie.split(';');
      for (const rawCookie of cookies) {
        const eqIdx = rawCookie.indexOf('=');
        const name = (eqIdx > -1 ? rawCookie.slice(0, eqIdx) : rawCookie).trim();
        if (!name || protectedCookiePattern.test(name)) {
          continue;
        }
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
      }
    }
  } catch (e) {}

  try {
    if (typeof localStorage !== 'undefined') {
      const transientKeys = [
        'klev_pro_weather_v2.0',
        'klev_pro_geo_weather_archive_v2',
        'klev_vision_ai_cache_v258_direct'
      ];
      transientKeys.forEach(k => {
        try { localStorage.removeItem(k); } catch (_e) {}
      });
    }
    if (typeof sessionStorage !== 'undefined') {
      const sKeys = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && !k.includes('telegram') && !k.includes('auth')) {
          sKeys.push(k);
        }
      }
      sKeys.forEach(k => {
        try { sessionStorage.removeItem(k); } catch (_e) {}
      });
    }
  } catch (e) {}

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter(k => !String(k).toLowerCase().includes('offline-tiles'))
          .map(k => window.caches.delete(k))
      );
    }
  } catch (e) {}

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) {
        try {
          if (r.waiting) {
            r.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          await r.update();
        } catch (_e) {}
      }
    }
  } catch (e) {}
}

function normalizeReleaseChanges(info, installedVer = '', installedBuild = null) {
  const diff = buildDifferentialChangelog(info, installedVer, installedBuild);
  if (Array.isArray(diff?.items) && diff.items.length > 0) {
    return diff.items;
  }
  const rawList = (Array.isArray(info?.highlights) && info.highlights.length > 0)
    ? info.highlights
    : ((Array.isArray(info?.changes) && info.changes.length > 0)
        ? info.changes
        : ((Array.isArray(info?.changelog) && info.changelog.length > 0)
            ? info.changelog
            : ((Array.isArray(info?.items) && info.items.length > 0)
                ? info.items
                : (Array.isArray(CURRENT_RELEASE_INFO?.highlights) ? CURRENT_RELEASE_INFO.highlights : []))));
  const defaultSvg = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  return rawList.map((item) => {
    if (typeof item === 'string') {
      const parts = item.split(':');
      if (parts.length > 1 && parts[0].length < 65) {
        return {
          icon: defaultSvg,
          title: parts[0].trim(),
          text: parts.slice(1).join(':').trim()
        };
      }
      return { icon: defaultSvg, title: 'Новое в приложении', text: item };
    }
    return {
      icon: item?.icon || defaultSvg,
      title: item?.title || 'Новое в приложении',
      text: item?.text || 'Исправлены ошибки в работе карты, навигации, журнала уловов и расчёта прогноза.'
    };
  });
}

function parseManifestJsonPayload(rawJson) {
  if (!rawJson || typeof rawJson !== 'object') return null;
  if (rawJson.content && rawJson.encoding === 'base64') {
    try {
      const cleanB64 = String(rawJson.content).replace(/\s+/g, '');
      const decoded = decodeURIComponent(escape(atob(cleanB64)));
      return JSON.parse(decoded);
    } catch (e) {
      return null;
    }
  }
  return rawJson;
}

/**
 * Запрашивает серверный эндпоинт /api/version/check для получения актуального манифеста и активной админской рассылки broadcast.
 */
export async function fetchServerVersionCheckEndpoint() {
  const ts = Date.now();
  const eff = getEffectiveInstalledClientVersionAndBuild();
  const plat = isInsideAndroidApk() ? 'ANDROID_APK' : (isDesktopWebViewport() ? 'DESKTOP_WEB' : 'MOBILE_WEB');
  const qs = `ver=${encodeURIComponent(eff.version)}&rev=${encodeURIComponent(eff.revision || APP_REVISION)}&build=${encodeURIComponent(eff.buildNumber)}&clientVersion=${encodeURIComponent(eff.version)}&clientBuild=${encodeURIComponent(eff.buildNumber)}&platform=${encodeURIComponent(plat)}&_t=${ts}`;
  const reqHeaders = {
    'X-Client-Version': String(eff.version || APP_VERSION),
    'X-Client-Revision': String(eff.revision || APP_REVISION),
    'X-Client-Build': String(eff.buildNumber || APP_BUILD_NUMBER),
    'X-Client-Platform': plat
  };
  try {
    const wRes = await workerFetch(`/api/version/check?${qs}`, {
      method: 'GET',
      cache: 'no-store',
      headers: reqHeaders
    }, 4500, 1).catch(() => null);
    if (wRes && wRes.ok) {
      const data = await wRes.json().catch(() => null);
      if (data && (data.version || data.latestVersion || data.broadcast)) {
        if (data.broadcast && typeof data.broadcast === 'object') {
          _lastCheckedServerBroadcast = data.broadcast;
        }
        return data;
      }
    }
  } catch (_e) {}
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_e) {} }, 3800) : null;
    const res = await fetch(`${PUBLIC_SITE_ORIGIN}/api/version/check?${qs}`, {
      method: 'GET',
      cache: 'no-store',
      headers: reqHeaders,
      signal: ctrl ? ctrl.signal : undefined
    });
    if (timer) clearTimeout(timer);
    if (res && res.ok) {
      const data = await res.json().catch(() => null);
      if (data && (data.version || data.latestVersion || data.broadcast)) {
        if (data.broadcast && typeof data.broadcast === 'object') {
          _lastCheckedServerBroadcast = data.broadcast;
        }
        return data;
      }
    }
  } catch (_e) {}
  return null;
}

/**
 * Запрашивает актуальный манифест релиза с сервера.
 */
export async function fetchApkReleaseManifest() {
  const ts = Date.now();
  const inApk = isInsideAndroidApk();
  const siteManifestUrl = `${PUBLIC_SITE_ORIGIN}${APK_MANIFEST_PATH}?_t=${ts}`;
  const siteVersionUrl = `${PUBLIC_SITE_ORIGIN}/version.json?_t=${ts}`;
  const ghRawUrl = `https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/apk-version.json?_t=${ts}`;
  const ghApiUrl = `https://api.github.com/repos/iathor/FISH_PRO_2.0/contents/apk/apk-version.json?ref=main&_t=${ts}`;
  const workerCheckPath = `/api/version/check?_t=${ts}`;

  const candidateUrls = inApk
    ? [
        workerCheckPath,
        siteManifestUrl,
        siteVersionUrl,
        ghRawUrl,
        ghApiUrl
      ]
    : [
        `./version.json?_t=${ts}`,
        `./apk/apk-version.json?_t=${ts}`,
        workerCheckPath,
        siteVersionUrl,
        siteManifestUrl
      ];

  let bestManifest = null;
  for (const url of candidateUrls) {
    try {
      let res = null;
      if (url.startsWith('/api/')) {
        res = await workerFetch(url, { method: 'GET', cache: 'no-store' }, 4200, 1).catch(() => null);
      } else {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 3800) : null;
        res = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' },
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
      }
      if (res && res.ok) {
        const rawData = await res.json();
        const data = parseManifestJsonPayload(rawData);
        if (data && data.broadcast && typeof data.broadcast === 'object') {
          _lastCheckedServerBroadcast = data.broadcast;
        }
        if (data && (data.version || data.latestVersion)) {
          const ver = String(data.version || data.latestVersion).replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
          const revNum = extractBuildRevisionNumber(data) || APP_BUILD_NUMBER;
          const revStr = `r${revNum}`;
          const resolvedApkUrl = normalizeApkDownloadUrl(data.apkDownloadUrl || data.apkUrl || data.broadcast?.apkUrl || DEFAULT_APK_GITHUB_URL);
          const candidate = {
            ...CURRENT_RELEASE_INFO,
            ...data,
            version: ver,
            buildNumber: revNum,
            revision: revStr,
            displayVersion: `v${ver} ${revStr}`,
            apkUrl: resolvedApkUrl,
            fallbackApkUrls: Array.isArray(data.fallbackApkUrls) ? data.fallbackApkUrls : FALLBACK_APK_URLS,
            fileSize: data.apkSizeMb || data.fileSize || '38.8 МБ',
            broadcast: data.broadcast || _lastCheckedServerBroadcast || null,
            changes: normalizeReleaseChanges(data)
          };
          if (!bestManifest || compareReleaseVersions(candidate.version, candidate.buildNumber, bestManifest.version, bestManifest.buildNumber) > 0) {
            bestManifest = candidate;
          } else if (bestManifest && candidate.broadcast && !bestManifest.broadcast) {
            bestManifest.broadcast = candidate.broadcast;
          }
        }
      }
    } catch (e) {}
  }

  if (bestManifest) {
    _cachedApkManifest = bestManifest;
    return _cachedApkManifest;
  }

  _cachedApkManifest = {
    ...CURRENT_RELEASE_INFO,
    buildNumber: APP_BUILD_NUMBER,
    revision: APP_REVISION,
    displayVersion: APP_DISPLAY_VERSION,
    apkUrl: CURRENT_RELEASE_INFO.apkUrl || DEFAULT_APK_GITHUB_URL,
    fallbackApkUrls: FALLBACK_APK_URLS,
    fileSize: CURRENT_RELEASE_INFO.fileSize || '38.8 МБ',
    broadcast: _lastCheckedServerBroadcast || null,
    changes: normalizeReleaseChanges(CURRENT_RELEASE_INFO)
  };
  return _cachedApkManifest;
}

export function getCachedApkManifest() {
  return _cachedApkManifest || {
    ...CURRENT_RELEASE_INFO,
    buildNumber: APP_BUILD_NUMBER,
    revision: APP_REVISION,
    displayVersion: APP_DISPLAY_VERSION,
    apkUrl: CURRENT_RELEASE_INFO.apkUrl || DEFAULT_APK_GITHUB_URL,
    fallbackApkUrls: FALLBACK_APK_URLS,
    fileSize: CURRENT_RELEASE_INFO.fileSize || '38.8 МБ',
    changes: normalizeReleaseChanges(CURRENT_RELEASE_INFO)
  };
}

export async function triggerApkFileDownload(customManifest = null) {
  if (isRuStoreBuild()) {
    try {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.openRuStoreAppPage === 'function') {
        window.AndroidBridge.openRuStoreAppPage();
      } else if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(RUSTORE_APP_CATALOG_URL, '_blank', 'noopener');
      }
    } catch (e) {}
    showToast('Переход на страницу приложения в RuStore...', 'info');
    return true;
  }
  if (isIosDevice()) {
    showToast('На устройствах iOS обновление применяется автоматически через веб-приложение.', 'info');
    return false;
  }
  showToast('Проверка актуальной сборки APK...', 'info');
  const manifest = customManifest || (await fetchApkReleaseManifest());
  const ver = manifest?.version || APP_VERSION;
  const rev = manifest?.revision || APP_REVISION;
  const disp = formatVersionWithRevision(ver, rev);
  let rawBaseUrl = normalizeApkDownloadUrl(manifest?.apkUrl || DEFAULT_APK_GITHUB_URL);
  const candidateMirrors = [
    rawBaseUrl,
    'https://klevpro.ru/apk/klev-pro.apk',
    'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro.apk',
    'https://klevpro.ru/apk/klev-pro-latest.apk',
    'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro-latest.apk',
    `${RELAY_WORKER_URL}/apk/klev-pro.apk`
  ].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);
  for (const probeUrl of candidateMirrors) {
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tId = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_e) {} }, 2200) : null;
      const headRes = await fetch(probeUrl, { method: 'HEAD', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
      if (tId) clearTimeout(tId);
      if (headRes && headRes.ok) {
        rawBaseUrl = probeUrl;
        break;
      }
    } catch (_e) {}
  }
  const targetUrl = `${rawBaseUrl}${rawBaseUrl.includes('?') ? '&' : '?'}rev=${encodeURIComponent(rev)}_${Date.now()}`;
  if (isInsideAndroidApk()) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.downloadApkUpdate === 'function') {
        window.AndroidBridge.downloadApkUpdate(targetUrl);
        showToast(`Запущена загрузка обновления Клёв ПРО (${disp})`, 'good');
        return true;
      }
    } catch (e) {}
    try {
      window.open(targetUrl, '_blank', 'noopener');
      showToast(`Запущена загрузка обновления Клёв ПРО (${disp})`, 'good');
      return true;
    } catch (e) {}
  }
  try {
    const a = document.createElement('a');
    a.href = targetUrl;
    a.setAttribute('download', `klev-pro-v${ver}-${rev}.apk`);
    a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Загрузка «Клёв ПРО ${disp}.apk» началась. После скачивания откройте файл для установки.`, 'good');
    return true;
  } catch (e) {
    window.location.href = targetUrl;
    return true;
  }
}

export async function syncAndroidSiteApkDownloadUI() {
  if (typeof document === 'undefined') return;
  const bannerEl = document.getElementById('androidApkSiteBanner');
  if (isDesktopWebViewport() || isIosDevice() || !isAndroidWebsiteVisitor()) {
    if (bannerEl) bannerEl.style.display = 'none';
    return;
  }
  const manifest = await fetchApkReleaseManifest();
  const ver = manifest?.version || APP_VERSION;
  const rev = manifest?.revision || APP_REVISION;
  const disp = escapeHtml(formatVersionWithRevision(ver, rev));
  const sizeStr = manifest?.fileSize ? ` • ${escapeHtml(manifest.fileSize)}` : '';
  let isDismissed = false;
  try {
    isDismissed = localStorage.getItem(APK_BANNER_DISMISSED_KEY) === '1';
  } catch (e) {}
  if (bannerEl) {
    if (isDismissed) {
      bannerEl.style.display = 'none';
    } else {
      bannerEl.style.display = 'flex';
      const titleEl = bannerEl.querySelector('#androidApkBannerTitle');
      const dlBtn = bannerEl.querySelector('#androidApkBannerDownloadBtn');
      const closeBtn = bannerEl.querySelector('#androidApkBannerCloseBtn');
      if (titleEl) {
        titleEl.innerHTML = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="6" y="2" width="12" height="20" rx="2.5" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="18" r="1.2" fill="#38bdf8"/></svg> Приложение «Клёв ПРО 2.0» для Android (${disp}${sizeStr})`;
      }
      if (dlBtn) {
        dlBtn.innerHTML = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg> Скачать APK (${disp})`;
        if (!dlBtn._apkBound) {
          dlBtn._apkBound = true;
          dlBtn.addEventListener('click', () => {
            triggerApkFileDownload(manifest);
          });
        }
      }
      if (closeBtn && !closeBtn._apkBound) {
        closeBtn._apkBound = true;
        closeBtn.addEventListener('click', () => {
          bannerEl.style.display = 'none';
          try {
            localStorage.setItem(APK_BANNER_DISMISSED_KEY, '1');
          } catch (e) {}
          showToast('Кнопка загрузки APK всегда доступна в «Настройках»', 'info');
        });
      }
    }
  }
}

export async function fetchServerReleaseInfo() {
  if (isInsideAndroidApk()) {
    return await fetchApkReleaseManifest();
  }
  const ts = Date.now();
  const urls = [
    `./version.json?_t=${ts}`,
    `./apk/apk-version.json?_t=${ts}`,
    `${RELAY_WORKER_URL}/api/version/check?_t=${ts}`,
    `${PUBLIC_SITE_ORIGIN}/version.json?_t=${ts}`,
    `${PUBLIC_SITE_ORIGIN}${APK_MANIFEST_PATH}?_t=${ts}`
  ];
  let best = null;
  for (const u of urls) {
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 3500) : null;
      const res = await fetch(u, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' },
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (res && res.ok) {
        const data = await res.json();
        if (data && data.broadcast && typeof data.broadcast === 'object') {
          _lastCheckedServerBroadcast = data.broadcast;
        }
        if (data && (data.version || data.latestVersion)) {
          const verClean = String(data.version || data.latestVersion).replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
          const revNum = extractBuildRevisionNumber(data) || APP_BUILD_NUMBER;
          const candidate = {
            ...CURRENT_RELEASE_INFO,
            ...data,
            version: verClean,
            buildNumber: revNum,
            revision: `r${revNum}`,
            displayVersion: formatVersionWithRevision(verClean, `r${revNum}`),
            apkUrl: data.apkUrl || data.apkDownloadUrl || data.broadcast?.apkUrl || DEFAULT_APK_GITHUB_URL,
            broadcast: data.broadcast || _lastCheckedServerBroadcast || null,
            changes: normalizeReleaseChanges(data)
          };
          if (!best || compareReleaseVersions(candidate.version, candidate.buildNumber, best.version, best.buildNumber) > 0) {
            best = candidate;
          } else if (best && candidate.broadcast && !best.broadcast) {
            best.broadcast = candidate.broadcast;
          }
        }
      }
    } catch (e) {}
  }
  if (best) return best;
  return {
    ...CURRENT_RELEASE_INFO,
    buildNumber: APP_BUILD_NUMBER,
    revision: APP_REVISION,
    displayVersion: APP_DISPLAY_VERSION,
    apkUrl: DEFAULT_APK_GITHUB_URL,
    broadcast: _lastCheckedServerBroadcast || null,
    changes: normalizeReleaseChanges(CURRENT_RELEASE_INFO)
  };
}

function markHeaderUpdateAvailable(hasUpdate, releaseInfo = null) {
  const btn = document.getElementById('topNavSettingsBtn');
  if (!btn) return;
  if (hasUpdate) {
    btn.style.borderColor = 'var(--good)';
    btn.style.boxShadow = '0 0 0 2px rgba(16, 185, 129, 0.35)';
    btn.title = `Доступно обновление ${formatVersionWithRevision(releaseInfo?.version, releaseInfo?.revision)}`;
    btn.setAttribute('data-has-update', '1');
  } else {
    btn.style.borderColor = '';
    btn.style.boxShadow = '';
    btn.removeAttribute('data-has-update');
  }
}

export function showReleaseUpdateModal(releaseInfo = CURRENT_RELEASE_INFO, isPendingInstall = false, options = {}) {
  const isPreview = Boolean(options?.isPreview);
  if (!isPreview && isDesktopWebViewport() && !options?.allowDesktopManual) {
    return;
  }

  const info = releaseInfo || CURRENT_RELEASE_INFO;
  const inApk = isInsideAndroidApk();
  const onIos = isIosDevice();
  const effInstalled = options?.installedVersion || options?.installedBuild
    ? {
        version: options.installedVersion || APP_VERSION,
        buildNumber: resolveLegacyBuildNumber(options.installedVersion, options.installedBuild) || APP_BUILD_NUMBER
      }
    : getEffectiveInstalledClientVersionAndBuild();

  const installedVer = inApk ? getInstalledApkVersionString() : effInstalled.version;
  const installedRev = inApk ? getInstalledApkRevisionNumber() : effInstalled.buildNumber;
  const installedDisp = formatVersionWithRevision(installedVer, installedRev);
  const remoteDisp = formatVersionWithRevision(info.version || APP_VERSION, info.revision || info.buildNumber || APP_REVISION);

  const diffReport = buildDifferentialChangelog(info, installedVer, installedRev);
  const changesList = Array.isArray(diffReport?.items) && diffReport.items.length > 0
    ? diffReport.items
    : normalizeReleaseChanges(info, installedVer, installedRev);

  const broadcastObj = options?.broadcast || info?.broadcast || null;
  const customMessageText = String(options?.customMessage || broadcastObj?.message || broadcastObj?.text || broadcastObj?.customText || '').trim();
  const targetApkUrl = String(options?.apkUrl || broadcastObj?.apkUrl || info?.apkUrl || DEFAULT_APK_GITHUB_URL).trim();

  const hasNewerApk = (inApk && compareReleaseVersions(info.version, info.revision || info.buildNumber, installedVer, installedRev) > 0) || Boolean(isPreview && !onIos);
  const needsWebCacheRefresh = !inApk && (Boolean(isPendingInstall) || Boolean(broadcastObj));
  const showApkDownloadButton = !onIos && !isDesktopWebViewport() && (inApk ? hasNewerApk : (isAndroidWebsiteVisitor() || Boolean(broadcastObj) || isPreview));

  let modal = document.getElementById('releaseUpdateModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'releaseUpdateModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '9995';
    document.body.appendChild(modal);
  }

  const defaultChangeSvg = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const changesHtml = changesList.map(item => `
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);padding:10px 12px;margin-bottom:8px;">
      <div style="font-weight:800;font-size:var(--fs-sm);color:var(--accent);margin-bottom:4px;">
        ${item.icon === defaultChangeSvg ? item.icon : escapeHtml(item.icon)} ${escapeHtml(item.title)}
      </div>
      <div style="font-size:var(--fs-xs);color:var(--text);line-height:1.48;">
        ${escapeHtml(item.text)}
      </div>
    </div>
  `).join('');

  const customBroadcastBlockHtml = customMessageText ? `
    <div style="padding:10px 12px;background:rgba(56,189,248,0.10);border:1px solid var(--accent);border-radius:var(--r-sm);font-size:var(--fs-xs);color:var(--text);line-height:1.5;white-space:pre-wrap;margin-bottom:8px;">${escapeHtml(customMessageText)}</div>
  ` : '';

  const headerTitle = broadcastObj
    ? (broadcastObj.title || `Обновление приложения «Клёв ПРО 2.0» (${remoteDisp})`)
    : (hasNewerApk
        ? `Доступна новая версия APK «Клёв ПРО 2.0» (${remoteDisp})`
        : (needsWebCacheRefresh
            ? `Вышло обновление ${remoteDisp}`
            : `Версия приложения «Клёв ПРО 2.0» (${remoteDisp})`));

  const subtitleText = (hasNewerApk || needsWebCacheRefresh || diffReport.isOutdated)
    ? `Ваша предыдущая версия: ${installedDisp} • Актуальная версия: ${remoteDisp}. Показаны все дополнения, вышедшие после вашей версии.`
    : (info.subtitle || 'У вас установлена актуальная версия со всеми последними обновлениями.');

  const safeRemoteDisp = escapeHtml(remoteDisp);
  modal.innerHTML = `
    <div class="modal-box modal-has-sticky-footer" role="dialog" aria-modal="true" aria-label="${escapeHtml(headerTitle)}" style="max-width:540px;border-color:var(--accent);display:flex;flex-direction:column;max-height:88dvh;overflow:hidden;">
      <div style="margin-bottom:8px;flex-shrink:0;">
        <span class="pill ${hasNewerApk || needsWebCacheRefresh ? 'pill-good' : 'pill-neutral'}" style="margin-bottom:6px;">
          ${hasNewerApk ? `Новое обновление APK (${safeRemoteDisp})` : (needsWebCacheRefresh ? `Доступно обновление (${safeRemoteDisp})` : `Актуальная версия ${safeRemoteDisp}`)}
        </span>
        <h3 style="font-size:var(--fs-lg);font-weight:800;color:var(--text);margin-top:4px;line-height:1.3;">
          ${escapeHtml(headerTitle)}
        </h3>
        <div style="font-size:var(--fs-xs);color:var(--muted);margin-top:3px;line-height:1.45;">
          ${escapeHtml(subtitleText)}
        </div>
      </div>
      <div class="modal-dynamic-body" style="flex:1 1 auto;min-height:0;overflow-y:auto;padding-right:2px;margin:8px 0;">
        ${customBroadcastBlockHtml}
        <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);margin:4px 0 6px;">
          Новые функции после вашей версии (${escapeHtml(installedDisp)} -> ${safeRemoteDisp}):
        </div>
        ${changesHtml}
        <div style="padding:9px 11px;background:rgba(16,185,129,0.10);border:1px solid rgba(16,185,129,0.30);border-radius:var(--r-sm);font-size:var(--fs-xs);color:var(--muted);margin-top:8px;">
          <b>Ваши данные надёжно защищены:</b> при обновлении версии все ваши точки на карте, журнал уловов с фото, профиль, чаты и офлайн-карты полностью сохраняются.
        </div>
      </div>
      <div class="modal-sticky-footer" style="flex-shrink:0;display:flex;flex-wrap:wrap;gap:8px;">
        ${showApkDownloadButton ? `
          <button type="button" class="btn btn-good" id="relModalDownloadApkBtn" style="flex:2;min-width:190px;font-weight:800;">
            ${isRuStoreBuild() ? ('Обновить в RuStore (' + safeRemoteDisp + ')') : ('Скачать APK (' + safeRemoteDisp + ')')}
          </button>
        ` : ''}
        ${!inApk && needsWebCacheRefresh ? `
          <button type="button" class="btn ${showApkDownloadButton ? 'btn-accent' : 'btn-good'}" id="relModalConfirmBtn" style="flex:2;min-width:185px;font-weight:800;">
            Ознакомился • Обновить (${safeRemoteDisp})
          </button>
        ` : ''}
        ${!inApk && !needsWebCacheRefresh ? `
          <button type="button" class="btn" id="relModalForceSyncBtn" style="flex:1;min-width:155px;">Обновить кэш (${safeRemoteDisp})</button>
        ` : ''}
        <button type="button" class="btn ${(!showApkDownloadButton && !needsWebCacheRefresh) ? 'btn-accent' : ''}" id="relModalLaterBtn" style="flex:1;min-width:110px;">
          ${isPreview ? 'Закрыть предпросмотр' : (hasNewerApk || needsWebCacheRefresh ? 'Позже' : 'Закрыть')}
        </button>
      </div>
    </div>
  `;

  modal.classList.add('open');
  if (typeof window !== 'undefined' && typeof window.__KLEV_PUSH_BACK_GUARD__ === 'function') {
    window.__KLEV_PUSH_BACK_GUARD__('releaseModal');
  }

  const closeLater = () => {
    if (!isPreview) {
      saveInstalledReleaseRecord(info);
      const revKey = `${info?.version || APP_VERSION}_${info?.revision || APP_REVISION}`;
      try { localStorage.setItem('klev_pro_dismissed_rev', revKey); } catch (e) {}
      try { localStorage.setItem('klev_pro_dismissed_ver', revKey); } catch (e) {}
      try { localStorage.setItem(WEB_CACHE_SYNCED_VER_KEY, revKey); } catch (e) {}
      if (broadcastObj && broadcastObj.broadcastId) {
        try { localStorage.setItem(DISMISSED_BROADCAST_ID_KEY, String(broadcastObj.broadcastId)); } catch (e) {}
      }
    }
    modal.classList.remove('open');
  };

  modal.onclick = (e) => {
    if (e.target === modal) closeLater();
  };
  modal.querySelector('#relModalCloseBtn')?.addEventListener('click', closeLater);
  modal.querySelector('#relModalLaterBtn')?.addEventListener('click', closeLater);
  modal.querySelector('#relModalOkBtn')?.addEventListener('click', closeLater);

  modal.querySelector('#relModalDownloadApkBtn')?.addEventListener('click', async () => {
    if (broadcastObj && broadcastObj.broadcastId && !isPreview) {
      try { localStorage.setItem(DISMISSED_BROADCAST_ID_KEY, String(broadcastObj.broadcastId)); } catch (e) {}
    }
    modal.classList.remove('open');
    await triggerApkFileDownload({
      ...info,
      apkUrl: targetApkUrl || DEFAULT_APK_GITHUB_URL
    });
  });

  modal.querySelector('#relModalConfirmBtn')?.addEventListener('click', async () => {
    if (isPreview) {
      modal.classList.remove('open');
      showToast('Предпросмотр окна обновления закрыт.', 'info');
      return;
    }
    if (broadcastObj && broadcastObj.broadcastId) {
      try { localStorage.setItem(DISMISSED_BROADCAST_ID_KEY, String(broadcastObj.broadcastId)); } catch (e) {}
    }
    const btn = modal.querySelector('#relModalConfirmBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Обновление приложения...';
    }
    await applyFullReleaseUpdate(info);
  });

  modal.querySelector('#relModalForceSyncBtn')?.addEventListener('click', async () => {
    if (isPreview) {
      modal.classList.remove('open');
      return;
    }
    const btn = modal.querySelector('#relModalForceSyncBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Обновление и перезагрузка...';
    }
    await applyFullReleaseUpdate(info);
  });
}

/**
 * Открывает предпросмотр модального окна дифференциального обновления (для консоли Супер-Админа и автотестов).
 */
export function openDifferentialUpdatePreviewModal(opts = {}) {
  const preset = String(opts.preset || 'since250').trim();
  const simInstalledVer = opts.installedVersion || (preset === 'since250' ? '2.5.0' : (preset === 'since280' ? '2.8.0' : '2.9.2'));
  const simInstalledBuild = opts.installedBuild || (preset === 'since250' ? 220 : (preset === 'since280' ? 226 : 265));
  const customMsg = opts.message !== undefined
    ? String(opts.message)
    : (preset === 'since250' ? BROADCAST_TEXT_SINCE_250 : (preset === 'since280' ? BROADCAST_TEXT_SINCE_280 : ''));
  const apkUrl = opts.apkUrl || DEFAULT_APK_GITHUB_URL;

  showReleaseUpdateModal(
    {
      ...CURRENT_RELEASE_INFO,
      version: opts.targetVersion || APP_VERSION,
      buildNumber: Number(opts.targetBuildNumber) || APP_BUILD_NUMBER,
      revision: opts.targetRevision || APP_REVISION,
      apkUrl
    },
    true,
    {
      isPreview: true,
      allowDesktopManual: true,
      installedVersion: simInstalledVer,
      installedBuild: simInstalledBuild,
      customMessage: customMsg,
      apkUrl,
      broadcast: {
        broadcastId: opts.broadcastId || `PREVIEW_${Date.now()}`,
        title: opts.title || `Обновление «Клёв ПРО 2.0» (v${APP_VERSION} ${APP_REVISION})`,
        message: customMsg,
        apkUrl,
        targetBuildNumber: Number(opts.targetBuildNumber) || APP_BUILD_NUMBER
      }
    }
  );
}

export async function applyFullReleaseUpdate(info = CURRENT_RELEASE_INFO) {
  saveInstalledReleaseRecord(info);
  const verClean = String(info?.version || APP_VERSION).replace(/^v/i, '').replace(/-r\d+$/i, '').trim();
  const revNum = extractBuildRevisionNumber(info) || APP_BUILD_NUMBER;
  const revKey = `${verClean}_r${revNum}`;
  try {
    localStorage.setItem('klev_pro_dismissed_rev', revKey);
    localStorage.setItem('klev_pro_dismissed_ver', revKey);
    localStorage.setItem('klev_pro_just_updated_rev', revKey);
    localStorage.setItem(WEB_CACHE_SYNCED_VER_KEY, revKey);
  } catch (e) {}

  await safeCleanObsoleteCacheAndCookies();

  const cleanPath = window.location.pathname || '/';
  const hash = window.location.hash || '#/forecast';
  window.location.replace(`${cleanPath}?v=${encodeURIComponent(verClean)}&rev=r${revNum}_${Date.now()}${hash}`);
}

export async function checkForReleaseUpdate({ manual = false } = {}) {
  // На Desktop никогда не показываем автоматические мобильные модальные окна обновлений
  if (isDesktopWebViewport() && !manual) {
    markHeaderUpdateAvailable(false);
    return false;
  }

  const inApk = isInsideAndroidApk();
  const versionCheckData = await fetchServerVersionCheckEndpoint().catch(() => null);
  const activeBroadcast = versionCheckData?.broadcast || _lastCheckedServerBroadcast || null;
  let dismissedBroadcastId = null;
  try { dismissedBroadcastId = (typeof localStorage !== 'undefined') ? localStorage.getItem(DISMISSED_BROADCAST_ID_KEY) : null; } catch (_e) {}

  // 1. ВНУТРИ ANDROID APK
  if (inApk) {
    const apkManifest = await fetchApkReleaseManifest();
    const installedApkVer = getInstalledApkVersionString();
    const installedApkRev = getInstalledApkRevisionNumber();
    const cmp = compareReleaseVersions(
      apkManifest.version,
      apkManifest.buildNumber || apkManifest.revision,
      installedApkVer,
      installedApkRev
    );
    const isApkStrictlyHigher = cmp > 0;
    const broadcastTargetBuild = Number(activeBroadcast?.targetBuildNumber) || extractBuildRevisionNumber(apkManifest) || APP_BUILD_NUMBER;
    const hasUnreadBroadcastForApk = Boolean(
      activeBroadcast &&
      activeBroadcast.broadcastId &&
      dismissedBroadcastId !== String(activeBroadcast.broadcastId) &&
      installedApkRev < broadcastTargetBuild
    );

    const targetRevKey = `${apkManifest.version}_r${extractBuildRevisionNumber(apkManifest) || APP_BUILD_NUMBER}`;
    let dismissedVer = null;
    try { dismissedVer = (typeof localStorage !== 'undefined') ? localStorage.getItem('klev_pro_dismissed_ver') : null; } catch (_e) {}

    if (isApkStrictlyHigher || hasUnreadBroadcastForApk) {
      pendingReleaseInfo = apkManifest;
      markHeaderUpdateAvailable(true, apkManifest);
      if (manual || hasUnreadBroadcastForApk || (!updateBannerShown && dismissedVer !== targetRevKey)) {
        updateBannerShown = true;
        showReleaseUpdateModal(apkManifest, true, {
          installedVersion: installedApkVer,
          installedBuild: installedApkRev,
          broadcast: hasUnreadBroadcastForApk ? activeBroadcast : null,
          apkUrl: activeBroadcast?.apkUrl || apkManifest.apkUrl || DEFAULT_APK_GITHUB_URL
        });
      }
      return true;
    }

    markHeaderUpdateAvailable(false);
    if (manual) {
      const disp = formatVersionWithRevision(installedApkVer, installedApkRev);
      showToast(`У вас установлена актуальная версия APK (${disp})`, 'good');
      showReleaseUpdateModal({
        ...apkManifest,
        version: installedApkVer,
        buildNumber: installedApkRev,
        revision: `r${installedApkRev}`,
        displayVersion: disp
      }, false, { allowDesktopManual: true });
    }
    return false;
  }

  // 2. НА МОБИЛЬНОМ САЙТЕ, В PWA И TMA (все платформы кроме Desktop !isDesktopWebViewport())
  const serverInfo = await fetchServerReleaseInfo();
  const prevRecord = _bootInitialInstalledRecord || getInstalledReleaseRecord();
  const installedBuildNum = prevRecord?.buildNumber || resolveLegacyBuildNumber(prevRecord?.version, prevRecord?.revision) || APP_BUILD_NUMBER;
  const serverBuildNum = extractBuildRevisionNumber(serverInfo) || APP_BUILD_NUMBER;
  const targetRevKey = `${serverInfo.version}_r${serverBuildNum}`;
  let lastCacheSyncedKey = null;
  let dismissedRev = null;
  try {
    if (typeof localStorage !== 'undefined') {
      lastCacheSyncedKey = localStorage.getItem(WEB_CACHE_SYNCED_VER_KEY);
      dismissedRev = localStorage.getItem('klev_pro_dismissed_rev');
    }
  } catch (_e) {}

  const broadcastTargetBuild = Number(activeBroadcast?.targetBuildNumber) || serverBuildNum;
  const hasUnreadBroadcast = Boolean(
    !isDesktopWebViewport() &&
    activeBroadcast &&
    activeBroadcast.broadcastId &&
    dismissedBroadcastId !== String(activeBroadcast.broadcastId) &&
    installedBuildNum < broadcastTargetBuild
  );

  const isServerHigherThanRunningJs = compareReleaseVersions(serverInfo.version, serverBuildNum, APP_VERSION, APP_BUILD_NUMBER) > 0;
  const isUpgradedFromOlderCachedVersion = Boolean(
    lastCacheSyncedKey !== targetRevKey && (
      (prevRecord && compareReleaseVersions(serverInfo.version, serverBuildNum, prevRecord.version, prevRecord.buildNumber || prevRecord.revision) > 0) ||
      (lastCacheSyncedKey && lastCacheSyncedKey !== targetRevKey)
    )
  );

  if (hasUnreadBroadcast && !isDesktopWebViewport()) {
    pendingReleaseInfo = serverInfo;
    markHeaderUpdateAvailable(true, serverInfo);
    updateBannerShown = true;
    showReleaseUpdateModal(serverInfo, true, {
      installedVersion: prevRecord?.version || APP_VERSION,
      installedBuild: installedBuildNum,
      broadcast: activeBroadcast,
      apkUrl: activeBroadcast.apkUrl || serverInfo.apkUrl || DEFAULT_APK_GITHUB_URL
    });
    return true;
  }

  if (!prevRecord && !isServerHigherThanRunningJs) {
    saveInstalledReleaseRecord(serverInfo);
    try { localStorage.setItem(WEB_CACHE_SYNCED_VER_KEY, targetRevKey); } catch (e) {}
    if (manual) {
      showReleaseUpdateModal(serverInfo, false, { allowDesktopManual: true });
    }
    return false;
  }

  if (isServerHigherThanRunningJs || isUpgradedFromOlderCachedVersion) {
    safeCleanObsoleteCacheAndCookies().catch(() => {});
    pendingReleaseInfo = serverInfo;
    markHeaderUpdateAvailable(true, serverInfo);
    if (!isDesktopWebViewport() && (manual || (!updateBannerShown && dismissedRev !== targetRevKey))) {
      updateBannerShown = true;
      showReleaseUpdateModal(serverInfo, true, {
        installedVersion: prevRecord?.version || APP_VERSION,
        installedBuild: installedBuildNum
      });
    } else if (manual) {
      showReleaseUpdateModal(serverInfo, true, {
        allowDesktopManual: true,
        installedVersion: prevRecord?.version || APP_VERSION,
        installedBuild: installedBuildNum
      });
    }
    return true;
  }

  saveInstalledReleaseRecord(serverInfo);
  markHeaderUpdateAvailable(false);
  if (manual) {
    showToast(`Установлена актуальная версия ${formatVersionWithRevision(serverInfo.version, serverInfo.revision)}`, 'good');
    showReleaseUpdateModal(serverInfo, false, { allowDesktopManual: true });
  }
  return false;
}

/**
 * Принимает входящий пакет рассылки обновления (из /api/version/check или /relay/pull) и показывает окно, если сборка пользователя устарела.
 */
export function handleIncomingReleaseBroadcast(broadcastPayload) {
  if (!broadcastPayload || typeof broadcastPayload !== 'object') return false;
  if (isDesktopWebViewport()) return false;
  _lastCheckedServerBroadcast = broadcastPayload;
  const bId = String(broadcastPayload.broadcastId || broadcastPayload.id || '').trim();
  if (!bId) return false;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(DISMISSED_BROADCAST_ID_KEY) === bId) {
      return false;
    }
  } catch (_e) {}
  const eff = getEffectiveInstalledClientVersionAndBuild();
  const targetBuild = Number(broadcastPayload.targetBuildNumber) || APP_BUILD_NUMBER;
  if (broadcastPayload.onlyOutdated !== false && eff.buildNumber >= targetBuild) {
    return false;
  }
  showReleaseUpdateModal(
    {
      ...CURRENT_RELEASE_INFO,
      version: broadcastPayload.targetVersion || APP_VERSION,
      buildNumber: targetBuild,
      revision: broadcastPayload.targetRevision || `r${targetBuild}`,
      apkUrl: broadcastPayload.apkUrl || DEFAULT_APK_GITHUB_URL
    },
    true,
    {
      installedVersion: eff.version,
      installedBuild: eff.buildNumber,
      broadcast: broadcastPayload,
      apkUrl: broadcastPayload.apkUrl || DEFAULT_APK_GITHUB_URL
    }
  );
  return true;
}

export function initReleaseUpdater() {
  try {
    if (typeof localStorage !== 'undefined') {
      const existingPre = localStorage.getItem(PRE_MIGRATION_RELEASE_KEY);
      const existingCur = localStorage.getItem(RELEASE_CACHE_KEY);
      if (!existingPre && existingCur) {
        localStorage.setItem(PRE_MIGRATION_RELEASE_KEY, existingCur);
      }
    }
  } catch (_e) {}

  _bootInitialInstalledRecord = getInstalledReleaseRecord();

  try {
    const searchStr = typeof window !== 'undefined' ? (window.location?.search || '') : '';
    const revMatch = searchStr.match(/[?&]rev=r?(\d+)/i);
    if (revMatch && revMatch[1]) {
      const urlRevNum = Math.max(APP_BUILD_NUMBER, parseInt(revMatch[1], 10) || APP_BUILD_NUMBER);
      const urlRevStr = `r${urlRevNum}`;
      const urlRevKey = `${APP_VERSION}_${urlRevStr}`;
      const isNewerOrEqualKey = (existingKey) => {
        const sKey = String(existingKey || '').trim();
        if (!sKey) return true;
        const existingVer = sKey.includes('_') ? sKey.split('_')[0] : APP_VERSION;
        return compareReleaseVersions(APP_VERSION, urlRevStr, existingVer || APP_VERSION, sKey) >= 0;
      };
      const canUpdateInstalled = !_bootInitialInstalledRecord ||
        compareReleaseVersions(
          APP_VERSION,
          urlRevStr,
          _bootInitialInstalledRecord.version || APP_VERSION,
          _bootInitialInstalledRecord.revision || _bootInitialInstalledRecord.buildNumber
        ) >= 0;
      if (canUpdateInstalled) {
        saveInstalledReleaseRecord({ version: APP_VERSION, buildNumber: urlRevNum, revision: urlRevStr });
        _bootInitialInstalledRecord = { version: APP_VERSION, buildNumber: urlRevNum, revision: urlRevStr };
      }
      if (typeof localStorage !== 'undefined') {
        if (isNewerOrEqualKey(localStorage.getItem('klev_pro_dismissed_rev'))) {
          localStorage.setItem('klev_pro_dismissed_rev', urlRevKey);
        }
        if (isNewerOrEqualKey(localStorage.getItem('klev_pro_dismissed_ver'))) {
          localStorage.setItem('klev_pro_dismissed_ver', urlRevKey);
        }
        if (isNewerOrEqualKey(localStorage.getItem(WEB_CACHE_SYNCED_VER_KEY))) {
          localStorage.setItem(WEB_CACHE_SYNCED_VER_KEY, urlRevKey);
        }
      }
    }
  } catch (e) {}

  setTimeout(() => {
    syncAndroidSiteApkDownloadUI().catch(() => {});
  }, 900);
  setTimeout(() => {
    checkForReleaseUpdate({ manual: false }).catch(() => {});
  }, 6200);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkForReleaseUpdate({ manual: false }).catch(() => {});
      }
    });
  }
  if (typeof window !== 'undefined') {
    setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      checkForReleaseUpdate({ manual: false }).catch(() => {});
    }, 20 * 60 * 1000);
  }
}
