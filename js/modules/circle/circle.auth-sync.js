/**
 * @file circle.auth-sync.js
 * @description Подмодуль гостевого режима, онбординга, облачной синхронизации профиля,
 * авторизации, политики конфиденциальности и модалок входа/бэкапа (вынесен из circle.module.js).
 */
import { evaluatePasswordStrength, getActiveAtmosphereProfile, triggerAtmosphereImpulse, mountAuthAtmosphereCanvas } from '../../ui/weather-atmosphere.js?v=2.9.3-r322';
import { resolveRegionalBackdropSnapshot } from '../../ui/regional-backdrops.js?v=2.9.3-r322';
import { isTemporaryGuestFisherId } from '../../core/auth.session.js?v=2.9.2-r286';
import { workerFetch } from './circle.api.js?v=2.9.2-r286';
import {
  getCachedUserVipSnap,
  fetchSuperAdminDashboardData,
  comparePolicyRevisions,
  resolveLatestAdminPolicyState,
  getRemovedBetaTestersSet,
  getEffectiveBetaTestersList,
  verifyBetaTesterStatusFromCloud,
  saveLocalBetaTestersList,
  saveLocalBetaGateConfig,
  renderAdminSection,
  renderProfileVipSlot,
  exportUserServerDataToFile,
  openVipRequestModal,
  syncUserVipStatusOnBoot
} from './circle.vip-admin-bridge.js?v=2.9.3-r342';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { storage, safeJsonParse } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { APP_VERSION } from '../../core/config.js?v=2.9.2-r286';
import {
  escapeHtml,
  isAnonymousCallsignValid,
  showToast,
  openModal,
  closeModal,
  copyFisherIdToClipboard,
  openConfirmDeleteModal,
  openUserAgreementModal,
  isUserAgreementAccepted,
  downloadFileCrossPlatform,
  isPolicyVersionAccepted,
  saveRemotePolicyToClientEnv,
  getRemotePolicyFromClientEnv,
  isGeoDistributionConsentActive,
  ensureGeoDistributionConsent,
  setGeoDistributionConsentState
} from '../../ui/components.js?v=2.9.2-r286';
import {
  getTelegramUser,
  checkServerTelegramBindStatus,
  openBotChatInTelegram,
  syncToTelegramCloud
} from '../../core/telegram.js?v=2.9.2-r286';
import { OWNER_BOUND_LOGIN, OWNER_BOUND_FISHER_ID, OWNER_SECONDARY_FISHER_ID, saveAdminCredentialsToStorage, isAdminContourActive, getActiveAdminToken, isOwnerFisherId, isLoginOwnerMatch, getServerAdminSessionToken, setServerAdminSessionToken, setAdminAuthRequired } from '../admin/admin.auth.js?v=2.9.2-r286';

let _host = {};
export function bindAuthSyncHost(host = {}) {
  _host = host || {};
}

export function getAuthRequestInFlight() {
  return _authRequestInFlight;
}

const ONBOARDING_GUIDE_SEEN_KEY = 'klev_pro_onboarding_guide_seen_v1';

export function isMobileClientEnvironment() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const docEl = document.documentElement;
  if (docEl.getAttribute('data-apk-webview') === '1' || typeof window.AndroidBridge !== 'undefined') {
    return true;
  }
  const layoutMode = docEl.getAttribute('data-device-layout') || '';
  if (layoutMode === 'desktop-tablet') {
    return false;
  }
  const w = window.innerWidth || docEl.clientWidth || 390;
  const h = window.innerHeight || docEl.clientHeight || 844;
  if (w >= 900 && h > 540) {
    return false;
  }
  return true;
}

export function isMobileGuestRestricted(stateObj = null) {
  if (isAdminContourActive()) return false;
  if (!isMobileClientEnvironment()) return false;
  const s = stateObj || store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  return Boolean(!ident.isRegistered || ident.isTemporaryReserve);
}

export function syncMobileGuestDomState(stateObj = null) {
  if (typeof document === 'undefined') return false;
  const restricted = isMobileGuestRestricted(stateObj);
  const docEl = document.documentElement;
  const nextVal = restricted ? '1' : '0';
  if (docEl.getAttribute('data-mobile-guest') !== nextVal) {
    docEl.setAttribute('data-mobile-guest', nextVal);
  }
  return restricted;
}

export function promptMobileGuestAuth(reasonText = '') {
  const msg = reasonText || 'Сначала войдите в аккаунт — после авторизации откроются все разделы, прогноз на 10 дней и настройки режимов';
  showToast(msg, 'warn');
  return false;
}

export function openWelcomeOnboardingGuideModal(forceOpen = false) {
  if (typeof localStorage !== 'undefined' && !forceOpen) {
    try {
      if (localStorage.getItem(ONBOARDING_GUIDE_SEEN_KEY) === '1') return;
    } catch (_e) {}
  }
  const steps = [
    {
      num: 'Шаг 1 из 4',
      title: 'Прогноз на 10 дней и 3 режима работы',
      badge: 'Разблокировано',
      desc: 'Теперь вам доступен полный посуточный календарь клёва на 10 дней вперёд, 5-дневный метеоархив барического шока и переключение режимов «Новичок / Рыбак / Профи» в Настройках с ручной калибровкой весов 8 факторов.',
      icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M3 3v18h18" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/><path d="M7 15l4-5 4 3 5-7" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      num: 'Шаг 2 из 4',
      title: 'Слои Яндекс Карт и Офлайн-карты 50 / 120 км',
      badge: 'Картография Z7–Z18',
      desc: 'Во вкладке «Карта» открыты спутниковые и гибридные слои Яндекс Карт, контраст русел и проток, личные закладки, выгрузка .GPX для эхолотов и загрузка полных офлайн-карт квадратов 50 и 120 км до максимального зума Z18.',
      icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z" fill="rgba(56,189,248,0.25)" stroke="#38bdf8" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 3v15M15 6v15" stroke="#38bdf8" stroke-width="1.6"/></svg>'
    },
    {
      num: 'Шаг 3 из 4',
      title: 'Ихтиоатлас 115 видов, Календарь и Журнал уловов',
      badge: 'Аналитика и ИИ',
      desc: 'В верхней панели открыты разделы «Погода», «Рыбы» (115 видов рыб РФ с монтажами и сезонными насадками) и годовой «Календарь», а в нижней панели — личный «Журнал» с автозаполнением метеоусловий и распознаванием рыбы по фото.',
      icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z" fill="rgba(16,185,129,0.28)" stroke="#10b981" stroke-width="1.9" stroke-linejoin="round"/><circle cx="16.5" cy="10.8" r="1.4" fill="#fff"/></svg>'
    },
    {
      num: 'Шаг 4 из 4',
      title: 'Радар «Круг ±5 км», Экипажи 72ч и сигнал SOS',
      badge: 'Постоянный ID',
      desc: 'За вашим логином навсегда закреплён постоянный рыболовный ID на всех устройствах. В разделе «Чаты·Круг» вы можете делиться разведкой в гексагонах ±5 км, создавать закрытые Экипажи по ключу KP-XXXX и передавать сигнал SOS на воде.',
      icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#38bdf8" stroke-width="1.9"/><circle cx="12" cy="12" r="4.5" stroke="#10b981" stroke-width="1.6"/><circle cx="12" cy="12" r="1.8" fill="#10b981"/></svg>'
    }
  ];
  let curStepIdx = 0;

  const markGuideSeenAndClose = () => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ONBOARDING_GUIDE_SEEN_KEY, '1');
      }
    } catch (_e) {}
    closeModal();
    showToast('Полный доступ ко всем разделам открыт — ни хвоста, ни чешуи!', 'good');
  };

  const renderStepContent = (bodyEl) => {
    if (!bodyEl) return;
    const stObj = steps[curStepIdx] || steps[0];
    const isLast = curStepIdx >= steps.length - 1;
    bodyEl.innerHTML = `
      <div id="welcomeMiniGuideRoot" style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="pill pill-good" style="font-size:11px;font-weight:900;">${stObj.num}</span>
          <span class="pill pill-ice" style="font-size:11px;font-weight:800;">${stObj.badge}</span>
        </div>
        <div style="padding:14px;background:var(--card);border:1.5px solid var(--accent);border-radius:14px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:42px;height:42px;border-radius:12px;background:var(--accent-soft-bg);border:1px solid var(--accent);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">
              ${stObj.icon}
            </div>
            <div style="font-size:15px;font-weight:900;color:var(--text);line-height:1.28;">
              ${stObj.title}
            </div>
          </div>
          <div style="font-size:13px;color:var(--text);line-height:1.5;">
            ${stObj.desc}
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;">
          ${steps.map((_, idx) => `
            <button type="button" class="btn btn-sm ${idx === curStepIdx ? 'btn-accent' : ''}" data-guide-step-idx="${idx}" style="min-height:44px;padding:2px 4px;font-size:11.5px;font-weight:800;">
              Шаг ${idx + 1}
            </button>
          `).join('')}
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${curStepIdx > 0 ? `
            <button type="button" class="btn btn-sm" id="welcomeGuidePrevBtn" style="flex:1;min-height:42px;font-weight:800;">
              ‹ Назад
            </button>
          ` : ''}
          <button type="button" class="btn ${isLast ? 'btn-good' : 'btn-accent'}" id="welcomeGuideNextBtn" style="flex:2;min-height:42px;font-weight:900;font-size:13.5px;">
            ${isLast ? 'Начать работу' : 'Дальше ›'}
          </button>
        </div>
        <button type="button" class="btn btn-sm" id="welcomeGuideSkipBtn" style="width:100%;min-height:40px;font-weight:800;color:var(--muted);border-style:dashed;">
          Я в курсе, проходили
        </button>
      </div>
    `;
    bodyEl.querySelectorAll('[data-guide-step-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-guide-step-idx'), 10);
        if (Number.isFinite(idx) && idx >= 0 && idx < steps.length) {
          curStepIdx = idx;
          renderStepContent(bodyEl);
        }
      });
    });
    bodyEl.querySelector('#welcomeGuidePrevBtn')?.addEventListener('click', () => {
      if (curStepIdx > 0) {
        curStepIdx--;
        renderStepContent(bodyEl);
      }
    });
    bodyEl.querySelector('#welcomeGuideNextBtn')?.addEventListener('click', () => {
      if (curStepIdx < steps.length - 1) {
        curStepIdx++;
        renderStepContent(bodyEl);
      } else {
        markGuideSeenAndClose();
      }
    });
    bodyEl.querySelector('#welcomeGuideSkipBtn')?.addEventListener('click', () => {
      markGuideSeenAndClose();
    });
  };

  openModal(
    'Навигация по Клёв ПРО 2.0',
    '<div id="welcomeGuideMount"></div>',
    (bodyEl) => {
      renderStepContent(bodyEl);
    }
  );
}

if (typeof window !== 'undefined') {
  window.__KLEV_IS_MOBILE_GUEST__ = isMobileGuestRestricted;
  window.__KLEV_SYNC_MOBILE_GUEST__ = syncMobileGuestDomState;
  window.__KLEV_PROMPT_GUEST_AUTH__ = promptMobileGuestAuth;
  window.__KLEV_OPEN_WELCOME_GUIDE__ = openWelcomeOnboardingGuideModal;
  window.__KLEV_OPEN_GLASS_AUTH_MODAL__ = openGlassAuthModal;
}


// ── Облачный снимок, авторизация и синхронизация профиля ──

export function buildProfileCloudSnapshot(stateObj = null) {
  const s = stateObj || store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  const up = s?.userProfile || {};
  return {
    fisherId: ident.fisherId,
    deviceId: ident.deviceId || up.deviceId || '',
    login: ident.login || ident.callsign,
    callsign: ident.callsign,
    tgLinkedId: ident.tgLinkedId || up.tgLinkedId || '',
    tgUsername: ident.tgUsername || up.tgUsername || '',
    pinHash: up.pinHash || '',
    geminiApiKey: (up.ownerUnlocked || ident.isOwner) ? (up.geminiApiKey || (() => { try { return typeof localStorage !== 'undefined' ? (localStorage.getItem('klev_gemini_api_key_v2') || '') : ''; } catch (_e) { return ''; } })()) : '',
    ownerUnlocked: Boolean(up.ownerUnlocked || ident.isOwner),
    adminShowAllCrews: up.adminShowAllCrews !== false,
    adminWhitelist: Array.isArray(up.adminWhitelist) ? up.adminWhitelist : [],
    unlockedCrewKeys: Array.isArray(up.unlockedCrewKeys) ? up.unlockedCrewKeys : [],
    notifSettings: ident.notifSettings,
    appMode: s.appMode || 'angler',
    theme: s.theme || 'auto',
    hasUserLocation: Boolean(s.hasUserLocation),
    lat: s.hasUserLocation ? s.lat : null,
    lon: s.hasUserLocation ? s.lon : null,
    locLabel: (s.hasUserLocation && s.locLabel && !String(s.locLabel).includes('определяется')) ? s.locLabel : '',
    locAdmin1: (s.hasUserLocation && s.locAdmin1 && s.locAdmin1 !== 'Регион РФ') ? s.locAdmin1 : '',
    locAdmin2: s.hasUserLocation ? (s.locAdmin2 || '') : '',
    water: s.water,
    method: s.method,
    preferredWaters: up.preferredWaters || [s.water],
    preferredMethods: up.preferredMethods || [s.method],
    targetSpecies: Array.isArray(up.targetSpecies) ? up.targetSpecies.slice(0, 25) : [],
    favorites: Array.isArray(s.favorites) ? s.favorites.slice(0, 25) : [],
    savedSpots: Array.isArray(s.savedSpots)
      ? s.savedSpots.slice(0, 15).map(sp => {
          const catKey = (sp.category === 'hole' || sp.category === 'spot') ? 'bite' : (sp.category === 'hazard' ? 'danger' : (sp.category || 'slip'));
          const hasD = (catKey === 'snag' || catKey === 'bite') && Number(sp.depth) > 0;
          return {
            id: sp.id,
            name: String(sp.name || '').slice(0, 48),
            category: catKey,
            metaSummary: String(sp.metaSummary || '').slice(0, 80),
            clipMeters: catKey === 'slip' ? (Number(sp.clipMeters) || 0) : 0,
            visibility: sp.visibility || 'private',
            lat: Number(Number(sp.lat || 0).toFixed(4)),
            lon: Number(Number(sp.lon || 0).toFixed(4)),
            water: sp.water || 'small_river',
            depth: hasD ? Number(sp.depth) : 0
          };
        })
      : [],
    catches: Array.isArray(s.catches)
      ? s.catches.slice(0, 60).map(c => {
          if (!c || !c.id) return null;
          const cleanPhoto = (typeof c.photo === 'string' && c.photo.length < 3500) ? c.photo : '';
          const cleanPhotoUrl = (typeof c.photoUrl === 'string' && c.photoUrl.length < 3500) ? c.photoUrl : '';
          return {
            id: String(c.id).slice(0, 64),
            date: String(c.date || '').slice(0, 32),
            time: String(c.time || '').slice(0, 16),
            dateLabel: String(c.dateLabel || '').slice(0, 48),
            fishId: String(c.fishId || 'pike').slice(0, 32),
            fishName: String(c.fishName || 'Рыба').slice(0, 48),
            weightKg: Number(c.weightKg) || 0,
            lengthCm: Number(c.lengthCm) || 0,
            count: Number(c.count) || 1,
            water: String(c.water || s.water || 'small_river').slice(0, 32),
            waterName: String(c.waterName || '').slice(0, 80),
            method: String(c.method || s.method || 'spin_jig').slice(0, 32),
            methodText: String(c.methodText || '').slice(0, 80),
            bait: String(c.bait || '').slice(0, 64),
            depth: Number(c.depth) || 0,
            tAir: c.tAir !== undefined ? Number(c.tAir) : null,
            waterTemp: c.waterTemp !== undefined ? Number(c.waterTemp) : null,
            press: c.press !== undefined ? Number(c.press) : null,
            wind: c.wind !== undefined ? Number(c.wind) : null,
            windDir: String(c.windDir || '').slice(0, 8),
            locLabel: String(c.locLabel || '').slice(0, 80),
            lat: Number.isFinite(Number(c.lat)) ? Number(Number(c.lat).toFixed(4)) : null,
            lon: Number.isFinite(Number(c.lon)) ? Number(Number(c.lon).toFixed(4)) : null,
            note: String(c.note || c.notes || '').slice(0, 240),
            visibility: String(c.visibility || 'circle').slice(0, 24),
            crewKey: String(c.crewKey || '').slice(0, 16),
            isZeroBite: Boolean(c.isZeroBite),
            deletedAt: c.deletedAt ? Number(c.deletedAt) : null,
            createdAt: Number(c.createdAt) || Date.now(),
            photo: cleanPhoto,
            photoUrl: cleanPhotoUrl
          };
        }).filter(Boolean)
      : [],
    chatMessages: Array.isArray(s.chatMessages)
      ? s.chatMessages
          .filter(m => m && m.id && m.text && !String(m.id).startsWith('sys_err_'))
          .slice(-60)
          .map(m => ({
            id: String(m.id).slice(0, 64),
            channelId: String(m.channelId || '').slice(0, 64),
            crewKey: String(m.crewKey || '').slice(0, 16),
            peerId: String(m.peerId || '').slice(0, 24),
            peerName: String(m.peerName || '').slice(0, 48),
            senderId: String(m.senderId || '').slice(0, 24),
            senderName: String(m.senderName || '').slice(0, 48),
            text: String(m.text || '').slice(0, 600),
            ts: Number(m.ts) || Date.now(),
            e2ee: true
          }))
      : [],
    updatedAt: Date.now()
  };
}
/**
 * Применяет загруженный из облака профиль к текущему устройству (браузер, APK, Telegram Mini App)
 */
export function applyCloudProfileToDevice(cloudProf, whitelist = null) {
  if (!cloudProf || typeof cloudProf !== 'object') return;
  const s = store.getState();
  const prevUp = s.userProfile || {};
  const mergedKeys = Array.from(new Set([
    ...(Array.isArray(prevUp.unlockedCrewKeys) ? prevUp.unlockedCrewKeys : []),
    ...(Array.isArray(cloudProf.unlockedCrewKeys) ? cloudProf.unlockedCrewKeys : [])
  ]));
  const isCloudOwner = Boolean(
    (cloudProf.ownerUnlocked || isOwnerFisherId(cloudProf.fisherId)) &&
    (getServerAdminSessionToken() || cloudProf.adminSessionToken || prevUp.adminSessionToken || cloudProf.authTokenHash || prevUp.authTokenHash)
  );
  const resolvedFid = isCloudOwner
    ? (String(cloudProf.fisherId || prevUp.fisherId || '').toUpperCase() === OWNER_SECONDARY_FISHER_ID ? OWNER_SECONDARY_FISHER_ID : OWNER_BOUND_FISHER_ID)
    : (cloudProf.fisherId && !_host.isTemporaryReserveId(cloudProf.fisherId) ? cloudProf.fisherId : prevUp.fisherId);
  store.dispatch({
    type: 'UPDATE_USER_PROFILE',
    payload: {
      onboarded: true,
      login: isCloudOwner ? (cloudProf.login || OWNER_BOUND_LOGIN) : (cloudProf.login || prevUp.login || cloudProf.callsign || 'Рыболов'),
      callsign: isCloudOwner ? (cloudProf.callsign || OWNER_BOUND_LOGIN) : (cloudProf.callsign || prevUp.callsign || 'Рыболов'),
      fisherId: resolvedFid,
      tgLinkedId: String(cloudProf.tgLinkedId || cloudProf.tgId || prevUp.tgLinkedId || ''),
      tgUsername: String(cloudProf.tgUsername || prevUp.tgUsername || ''),
      pinHash: cloudProf.pinHash || prevUp.pinHash,
      geminiApiKey: cloudProf.geminiApiKey || prevUp.geminiApiKey || '',
      authTokenHash: cloudProf.authTokenHash || cloudProf.sessionToken || prevUp.authTokenHash,
      sessionToken: cloudProf.sessionToken || cloudProf.authTokenHash || prevUp.sessionToken || '',
      adminSessionToken: isCloudOwner ? (cloudProf.adminSessionToken || getServerAdminSessionToken() || prevUp.adminSessionToken || '') : '',
      isBetaTester: (() => {
        try {
          const normResFid = String(resolvedFid || '').trim().toUpperCase();
          const remSet = getRemovedBetaTestersSet();
          if (isCloudOwner) return true;
          if (remSet.has(normResFid)) return false;
          const effBetaIds = new Set(getEffectiveBetaTestersList({ whitelist }).map(x => String(x?.id || '').toUpperCase()));
          const granted = Boolean(cloudProf.isBetaTester || effBetaIds.has(normResFid) || (Array.isArray(whitelist) && whitelist.some(w => String(w?.id || '').toUpperCase() === normResFid)));
          if (granted && typeof localStorage !== 'undefined') {
            try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
          }
          return Boolean(granted || prevUp.isBetaTester);
        } catch (_betaErr) {
          return Boolean(cloudProf.isBetaTester || prevUp.isBetaTester);
        }
      })(),
      ownerUnlocked: isCloudOwner,
      adminShowAllCrews: (() => {
        try {
          if (typeof localStorage !== 'undefined') {
            const locFlag = localStorage.getItem('klev_admin_show_all_crews_v2');
            if (locFlag === '0') return false;
            if (locFlag === '1') return true;
          }
        } catch (e) {}
        if (typeof prevUp.adminShowAllCrews === 'boolean') return prevUp.adminShowAllCrews;
        return cloudProf.adminShowAllCrews !== undefined ? Boolean(cloudProf.adminShowAllCrews) : true;
      })(),
      unlockedCrewKeys: mergedKeys,
      preferredWater: cloudProf.water || prevUp.preferredWater || s.water,
      preferredMethod: cloudProf.method || prevUp.preferredMethod || s.method,
      preferredWaters: Array.isArray(cloudProf.preferredWaters) ? cloudProf.preferredWaters : (prevUp.preferredWaters || [s.water]),
      preferredMethods: Array.isArray(cloudProf.preferredMethods) ? cloudProf.preferredMethods : (prevUp.preferredMethods || [s.method]),
      targetSpecies: Array.isArray(cloudProf.targetSpecies) ? cloudProf.targetSpecies : (Array.isArray(prevUp.targetSpecies) ? prevUp.targetSpecies : []),
      notifSettings: {
        ...(prevUp.notifSettings || {}),
        ...(cloudProf.notifSettings || {})
      }
    }
  });
  if (cloudProf.geminiApiKey && typeof localStorage !== 'undefined') {
    try { localStorage.setItem('klev_gemini_api_key_v2', String(cloudProf.geminiApiKey).trim()); } catch (e) {}
  }
  if (Array.isArray(whitelist) && whitelist.length > 0) {
    store.dispatch({ type: 'SET_ADMIN_WHITELIST', payload: whitelist });
  } else if (Array.isArray(cloudProf.adminWhitelist) && cloudProf.adminWhitelist.length > 0) {
    store.dispatch({ type: 'SET_ADMIN_WHITELIST', payload: cloudProf.adminWhitelist });
  }
  if (Array.isArray(cloudProf.favorites) && cloudProf.favorites.length > 0 && (!s.favorites || s.favorites.length === 0)) {
    store.dispatch({ type: 'SET_FAVORITES_LIST', payload: cloudProf.favorites });
  }
  if (Array.isArray(cloudProf.savedSpots) && cloudProf.savedSpots.length > 0) {
    const curSpots = Array.isArray(s.savedSpots) ? s.savedSpots : [];
    const spotMap = new Map();
    [...cloudProf.savedSpots, ...curSpots].forEach(sp => {
      if (!sp || !sp.id) return;
      const catKey = (sp.category === 'hole' || sp.category === 'spot') ? 'bite' : (sp.category === 'hazard' ? 'danger' : (sp.category || 'slip'));
      const hasD = (catKey === 'snag' || catKey === 'bite') && Number(sp.depth) > 0;
      const prev = spotMap.get(sp.id) || {};
      spotMap.set(sp.id, {
        ...prev,
        ...sp,
        category: sp.category ? catKey : (prev.category || 'slip'),
        metaSummary: sp.metaSummary || prev.metaSummary || '',
        clipMeters: Number(sp.clipMeters || prev.clipMeters) || 0,
        depth: hasD ? Number(sp.depth) : 0
      });
    });
    const mergedSpots = Array.from(spotMap.values());
    if (mergedSpots.length !== curSpots.length) {
      storage.saveSpots(mergedSpots);
      store.dispatch({ type: 'SET_SAVED_SPOTS', payload: mergedSpots });
    }
  }
  if (Array.isArray(cloudProf.catches) && cloudProf.catches.length > 0) {
    const curCatches = Array.isArray(store.getState().catches) ? store.getState().catches : [];
    const catchMap = new Map();
    [...cloudProf.catches, ...curCatches].forEach(c => {
      if (!c || !c.id) return;
      const prev = catchMap.get(c.id);
      if (!prev) {
        catchMap.set(c.id, c);
      } else {
        const prevDel = Number(prev.deletedAt) || 0;
        const nextDel = Number(c.deletedAt) || 0;
        catchMap.set(c.id, {
          ...prev,
          ...c,
          photo: prev.photo || c.photo || '',
          photoUrl: prev.photoUrl || c.photoUrl || '',
          photoDataUrl: prev.photoDataUrl || c.photoDataUrl || '',
          deletedAt: Math.max(prevDel, nextDel) || null
        });
      }
    });
    const mergedCatches = Array.from(catchMap.values()).sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
    if (mergedCatches.length !== curCatches.length || mergedCatches.some((x, idx) => x.id !== curCatches[idx]?.id)) {
      storage.saveCatches(mergedCatches);
      store.dispatch({ type: 'SET_CATCHES', payload: mergedCatches });
    }
  }
  if (Array.isArray(cloudProf.chatMessages) && cloudProf.chatMessages.length > 0) {
    const curChats = Array.isArray(store.getState().chatMessages) ? store.getState().chatMessages : [];
    const chatMap = new Map();
    curChats.forEach(m => { if (m && m.id) chatMap.set(m.id, m); });
    let addedCloudChat = false;
    cloudProf.chatMessages.forEach(m => {
      if (!m || !m.id || !m.text || _host._explicitlyDeletedLocalIds.has(m.id)) return;
      if (!chatMap.has(m.id)) {
        let chanId = String(m.channelId || '');
        if (chanId.startsWith('dm:')) {
          const otherFid = m.senderId === resolvedFid
            ? (m.peerId || chanId.replace(/^dm:/, '').split(':').find(p => p !== resolvedFid) || resolvedFid)
            : (m.senderId || m.peerId || resolvedFid);
          if (otherFid) {
            chanId = _host.getCanonicalDmChannelId(resolvedFid, otherFid, Array.from(chatMap.values()));
          }
        }
        chatMap.set(m.id, { ...m, channelId: chanId, unread: false });
        addedCloudChat = true;
      }
    });
    if (addedCloudChat) {
      const mergedChats = Array.from(chatMap.values()).sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0)).slice(-500);
      storage.saveChatMessages(mergedChats);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: mergedChats });
      _host.syncCircleNavBadge();
      if (typeof document !== 'undefined') {
        const secChats = document.getElementById('secChats');
        if (secChats && secChats.classList.contains('active')) _host.renderChatsSection(secChats);
      }
    }
  }
  // Восстановление домашней российской локации пользователя, если на ПК VPN подставил зарубежный IP (напр. Glenview 42.06, -87.81)
  const isRuCoord = (la, lo) => Number.isFinite(Number(la)) && Number.isFinite(Number(lo)) && Number(la) >= 41.0 && Number(la) <= 82.5 && (Number(lo) >= 19.0 || Number(lo) <= -168.5);
  const localHasForeignVpn = !isRuCoord(s.lat, s.lon) || /glenview|chicago|illinois|frankfurt|amsterdam|helsinki/i.test(String(s.locLabel || ''));
  if (localHasForeignVpn) {
    const cloudHasRu = isRuCoord(cloudProf.lat, cloudProf.lon) && !/glenview|chicago|illinois/i.test(String(cloudProf.locLabel || ''));
    const homeReg89 = String(resolvedFid || '').toUpperCase().startsWith('FP_89');
    const targetLat = cloudHasRu ? Number(cloudProf.lat) : (homeReg89 ? 66.0833 : 55.7558);
    const targetLon = cloudHasRu ? Number(cloudProf.lon) : (homeReg89 ? 76.6800 : 37.6173);
    const targetCity = (cloudHasRu && cloudProf.locLabel) ? cloudProf.locLabel : (homeReg89 ? 'Новый Уренгой' : 'Москва');
    store.dispatch({
      type: 'SET_LOCATION',
      payload: {
        lat: targetLat,
        lon: targetLon,
        locLabel: targetCity,
        locAdmin1: (cloudHasRu && cloudProf.locAdmin1) ? cloudProf.locAdmin1 : (homeReg89 ? 'Ямало-Ненецкий автономный округ' : 'Москва'),
        locAdmin2: targetCity,
        hasUserLocation: true
      }
    });
  }
  if (cloudProf.appMode && ['novice', 'angler', 'pro'].includes(cloudProf.appMode)) {
    store.dispatch({ type: 'SET_APP_MODE', payload: cloudProf.appMode });
  }
}
/**
 * Регистрация или вход по Логину (или постоянному ID) и Паролю.
 * Постоянный ID выдаётся ОДИН РАЗ и навсегда привязывается СТРОГО к Логину и Паролю (не к телефону!),
 * обеспечивая единый ID и одинаковые данные на Android, iOS, планшетах, ПК и в Telegram Mini App.
 */
let _authRequestInFlight = null;
export async function authenticateAndSyncAccount(rawLogin, rawPassword, mode = 'login', overrideRegionCode = '') {
  if (_authRequestInFlight && mode === 'login') {
    return _authRequestInFlight;
  }
  const runAuth = async () => {
  const s = store.getState();
  const regCode = (overrideRegionCode && /^\d{2}$/.test(String(overrideRegionCode).trim()))
    ? String(overrideRegionCode).trim()
    : _host.resolveRussianRegionCode(s);
  const creds = _host.resolveAccountCredentials(rawLogin, rawPassword, regCode);
  if (!creds.ok) {
    return { ok: false, error: creds.error || 'Укажите логин и пароль' };
  }
  const tgUser = getTelegramUser();
  const prevUp = { ...(s.userProfile || {}) };
  const previousReserveId = (prevUp.fisherId && _host.isTemporaryReserveId(prevUp.fisherId)) ? prevUp.fisherId : '';
  const isSamePrevLogin = Boolean(prevUp.login && prevUp.login.toLowerCase() === creds.login.toLowerCase());
  let effectiveFisherId = (isSamePrevLogin && prevUp.fisherId && !_host.isTemporaryReserveId(prevUp.fisherId) && !isOwnerFisherId(prevUp.fisherId))
    ? _host.normalizeFisherId(prevUp.fisherId, prevUp.fisherId.slice(3, 5) || regCode)
    : (creds.isOwnerCandidate ? creds.fisherId : (prevUp.fisherId || creds.fisherId));
  const rawTgId = tgUser?.id || (isSamePrevLogin ? prevUp.tgLinkedId : '') || '';
  let rawTgUname = tgUser?.username || (isSamePrevLogin ? prevUp.tgUsername : '') || '';
  if (!creds.isOwnerCandidate && isLoginOwnerMatch(rawTgUname)) {
    rawTgUname = '';
  }
  const isLightweightAdminAuth = Boolean(isAdminContourActive() || (creds.isOwnerCandidate && mode === 'login'));
  const snapshot = isLightweightAdminAuth
    ? {
        login: creds.login,
        callsign: creds.callsign,
        previousFisherId: previousReserveId,
        deviceId: storage.getDeviceId ? storage.getDeviceId() : (prevUp.deviceId || 'dev_local')
      }
    : {
        ...buildProfileCloudSnapshot(store.getState()),
        login: creds.login,
        callsign: creds.callsign,
        previousFisherId: previousReserveId,
        deviceId: storage.getDeviceId ? storage.getDeviceId() : (prevUp.deviceId || 'dev_local')
      };
  let cloudSynced = false;
  let finalFisherId = effectiveFisherId;
  try {
    const endpoint = mode === 'sync' ? '/auth/sync' : (mode === 'register' ? '/auth/register' : '/auth/login');
    const authModeFlag = mode === 'register' ? 'register' : (mode === 'login' ? 'login' : 'sync');
    const baseAuthPayload = {
      login: creds.login,
      password: rawPassword,
      authMode: authModeFlag,
      authTokenHash: creds.authTokenHash,
      pinHash: creds.pinHash,
      regionCode: regCode,
      deviceId: snapshot.deviceId,
      previousFisherId: previousReserveId,
      platform: _host.detectClientPlatformLabel(),
      version: APP_VERSION
    };
    const reqPayloadStr = JSON.stringify(
      endpoint === '/auth/sync'
        ? { ...baseAuthPayload, profileSnapshot: snapshot }
        : {
            ...baseAuthPayload,
            callsign: creds.callsign,
            regionName: snapshot.regionName || '',
            city: snapshot.city || ''
          }
    );
    let res = await workerFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: reqPayloadStr
    });
    let data = await res.json().catch(() => null);
    if (endpoint === '/auth/login' && (!res.ok || (data && data.ok === false))) {
      const errMsg = String(data?.error || '');
      const isLockoutOrSyncRetry = res.status === 429 || data?.code === 'BRUTE_FORCE_LOCKED' || errMsg.includes('Слишком много');
      if (isLockoutOrSyncRetry) {
        const syncRes = await workerFetch('/auth/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: reqPayloadStr
        }).catch(() => null);
        if (syncRes) {
          const syncData = await syncRes.json().catch(() => null);
          if (syncRes.ok && syncData && syncData.ok) {
            res = syncRes;
            data = syncData;
          }
        }
      }
    }
    if (!res.ok || (data && data.ok === false)) {
      const errCode = String(data?.code || '');
      const isExplicitWrongPass = errCode === 'LOGIN_TAKEN' || errCode === 'INVALID_CREDENTIALS';
      if (!isExplicitWrongPass && isSamePrevLogin && !_host.isTemporaryReserveId(effectiveFisherId) && prevUp.pinHash && prevUp.pinHash === creds.pinHash) {
        return {
          ok: true,
          isOwner: Boolean(creds.isOwner),
          fisherId: effectiveFisherId,
          login: creds.login,
          callsign: creds.callsign,
          cloudSynced: false
        };
      }
      if (prevUp.pinHash && prevUp.login) {
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            login: prevUp.login,
            callsign: prevUp.callsign || prevUp.login,
            fisherId: prevUp.fisherId,
            pinHash: prevUp.pinHash,
            authTokenHash: prevUp.authTokenHash || '',
            ownerUnlocked: Boolean(prevUp.ownerUnlocked)
          }
        });
      } else {
        const tempId = _host.formatTempReserveFisherId(regCode, storage.getDeviceId ? storage.getDeviceId() : 'dev');
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            login: '',
            callsign: 'Гость (Резерв)',
            fisherId: tempId,
            pinHash: '',
            authTokenHash: '',
            ownerUnlocked: false
          }
        });
      }
      return {
        ok: false,
        code: String(data?.code || ''),
        status: Number(res?.status || 0),
        error: data?.error || (res?.status === 413
          ? 'Превышен допустимый размер запроса авторизации (413).'
          : 'Неверный пароль или логин уже занят другим рыбаком')
      };
    }
    if (data && data.ok && data.profile) {
      _cloudSyncAuthPausedForToken = '';
      const serverVerifiedOwner = Boolean(data.isOwner && (data.adminSessionToken || data.sessionToken || isOwnerFisherId(data.fisherId)));
      if (serverVerifiedOwner) {
        finalFisherId = data.fisherId === OWNER_SECONDARY_FISHER_ID ? OWNER_SECONDARY_FISHER_ID : OWNER_BOUND_FISHER_ID;
        data.profile.fisherId = finalFisherId;
        data.profile.login = creds.login;
        data.profile.callsign = creds.callsign;
        data.profile.ownerUnlocked = true;
        data.profile.adminShowAllCrews = true;
        setServerAdminSessionToken(String(data.adminSessionToken || data.sessionToken || '').trim());
        data.profile.adminSessionToken = getServerAdminSessionToken();
        if (_host._adminDashboardCache) _host._adminDashboardCache.authRequired = false;
        setAdminAuthRequired(false);
        saveAdminCredentialsToStorage({
          login: creds.login,
          adminSessionToken: getServerAdminSessionToken()
        });
      } else if (data.fisherId) {
        const srvHomeReg = String(data.fisherId).slice(3, 5) || regCode;
        finalFisherId = _host.normalizeFisherId(data.fisherId, srvHomeReg);
        data.profile.fisherId = finalFisherId;
        data.profile.ownerUnlocked = false;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(_host.DEVICE_RESERVE_ID_STORAGE_KEY);
        }
      } catch (_e) {}
      if (data.sessionToken && (String(data.sessionToken).startsWith('STOK_') || String(data.sessionToken).startsWith('KTOK_'))) {
        data.profile.authTokenHash = data.sessionToken;
        data.profile.sessionToken = data.sessionToken;
      } else if (creds.authTokenHash) {
        data.profile.authTokenHash = creds.authTokenHash;
      }
      if (typeof data.serverDynamicSlotHtml === 'string' && data.serverDynamicSlotHtml && isAdminContourActive()) {
        _host._serverDynamicAdminSlotHtml = data.serverDynamicSlotHtml;
      }
      if (data.isBetaTester === true) {
        data.profile.isBetaTester = true;
      }
      if (Array.isArray(data.betaTesters) && data.betaTesters.length > 0) {
        saveLocalBetaTestersList(data.betaTesters);
      }
      if (data.betaGateConfig && typeof data.betaGateConfig === 'object') {
        saveLocalBetaGateConfig(data.betaGateConfig);
      }
      applyCloudProfileToDevice(data.profile, data.whitelist);
      if (typeof storage.saveState === 'function') {
        storage.saveState(store.getState());
      } else if (typeof storage.saveSettings === 'function') {
        storage.saveSettings(store.getState());
      }
      try { if (typeof _host.syncBackgroundChatStateWithWorkers === 'function') _host.syncBackgroundChatStateWithWorkers(); } catch (_bgSyncErr) {}
      try { if (typeof _host.pollEncryptedRelayPackets === 'function') _host.pollEncryptedRelayPackets(false).catch(() => {}); } catch (_pollErr) {}
      verifyBetaTesterStatusFromCloud(finalFisherId).catch(() => {});
      if ((endpoint === '/auth/login' || endpoint === '/auth/register') && !data.found) {
        setTimeout(() => { syncCurrentProfileToCloudIfLoggedIn().catch(() => {}); }, 600);
      }
      cloudSynced = true;
      _host._cloudSessionVerified = true;
      return {
        ok: true,
        isOwner: serverVerifiedOwner,
        fisherId: finalFisherId,
        login: creds.login,
        callsign: creds.callsign,
        cloudSynced
      };
    }
  } catch (e) {
    console.error('[KlevAuth] authenticateAndSyncAccount error:', e);
    if (creds.isOwnerCandidate) {
      return { ok: false, error: 'Сервер авторизации недоступен для проверки пароля администратора' };
    }
    return { ok: false, error: 'Ошибка применения профиля при входе. Повторите попытку.' };
  }
  if (creds.isOwnerCandidate) {
    return { ok: false, error: 'Неверный пароль администратора' };
  }
  return {
    ok: true,
    isOwner: false,
    fisherId: finalFisherId,
    login: creds.login,
    callsign: creds.callsign,
    cloudSynced
  };
  };
  if (mode === 'login') {
    _authRequestInFlight = runAuth().finally(() => { _authRequestInFlight = null; });
    return _authRequestInFlight;
  }
  return runAuth();
}
/**
 * Выход из зарегистрированного профиля на текущем устройстве (возвращает устройство на временный резервный ID FP_XXRZYYYY)
 */
export function logoutCurrentFisherAccount() {
  const s = store.getState();
  const regCode = _host.resolveRussianRegionCode(s);
  const devId = storage.getDeviceId ? storage.getDeviceId() : 'dev_local';
  const tempFid = _host.formatTempReserveFisherId(regCode, `rz_v21:${devId}:${regCode}`);
  setServerAdminSessionToken('');
  _host._serverDynamicAdminSlotHtml = '';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('klev_pro_beta_tester_granted_v1');
    }
  } catch (_e) {}
  store.dispatch({
    type: 'UPDATE_USER_PROFILE',
    payload: {
      login: '',
      callsign: 'Гость (Резерв)',
      fisherId: tempFid,
      pinHash: '',
      authTokenHash: '',
      adminSessionToken: '',
      isBetaTester: false,
      ownerUnlocked: false,
      tgLinkedId: '',
      tgUsername: ''
    }
  });
  storage.saveSettings(store.getState());
  syncMobileGuestDomState(store.getState());
  if (s.route !== 'forecast' && s.route !== 'geo') {
    router.navigate('forecast');
  }
  return tempFid;
}
let _cloudSyncAuthPausedForToken = '';
export async function syncCurrentProfileToCloudIfLoggedIn() {
  const s = store.getState();
  const up = s?.userProfile || {};
  const tokenHash = up.authTokenHash || '';
  const login = up.login || up.callsign || '';
  if (!tokenHash || !login || login === 'Рыболов') {
    syncToTelegramCloud('klev_auth_v2', buildProfileCloudSnapshot(s));
    return false;
  }
  if (_cloudSyncAuthPausedForToken && _cloudSyncAuthPausedForToken === tokenHash) {
    return false;
  }
  const snapshot = buildProfileCloudSnapshot(s);
  syncToTelegramCloud('klev_auth_v2', snapshot);
  try {
    const res = await workerFetch('/auth/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        login,
        authTokenHash: tokenHash,
        pinHash: up.pinHash || '',
        regionCode: _host.resolveRussianRegionCode(s),
        platform: _host.detectClientPlatformLabel(),
        version: APP_VERSION,
        profileSnapshot: snapshot
      })
    });
    if (res.status === 401 || res.status === 400) {
      _cloudSyncAuthPausedForToken = tokenHash;
      return false;
    }
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok && data.profile) {
        _cloudSyncAuthPausedForToken = '';
        if (data.sessionToken && (String(data.sessionToken).startsWith('STOK_') || String(data.sessionToken).startsWith('KTOK_'))) {
          data.profile.authTokenHash = data.sessionToken;
          data.profile.sessionToken = data.sessionToken;
        }
        if (data.adminSessionToken) {
          setServerAdminSessionToken(data.adminSessionToken);
          data.profile.adminSessionToken = data.adminSessionToken;
        }
        if (typeof data.serverDynamicSlotHtml === 'string') {
          _host._serverDynamicAdminSlotHtml = data.serverDynamicSlotHtml;
        }
        applyCloudProfileToDevice(data.profile, data.whitelist);
        return true;
      }
    }
  } catch (e) {}
  return false;
}
/**
 * Генерирует компактную шапку-переключатель между 4 раздельными подменю настроек:
 * 1) Вход и ID | 2) Рыбалка | 3) Параметры | 4) Уведомления
 */

// ── Политика, удаление аккаунта, стеклянная авторизация и бэкап ──

export async function syncRemotePolicyFromServer(triggerModal = true) {
  let bestPol = null;
  try {
    const s = store.getState();
    const fid = s?.userProfile?.fisherId || '';
    const srvRes = await workerFetch(`/api/policy/status?fid=${encodeURIComponent(fid)}&_t=${Date.now()}`, { method: 'GET' }, 4000, 0).catch(() => null);
    if (srvRes && srvRes.ok) {
      const srvData = await srvRes.json().catch(() => null);
      if (srvData && srvData.policyVersion) {
        bestPol = srvData;
      }
    }
  } catch (e) {}
  try {
    const pullRes = await workerFetch(`/relay/pull?viewer=POL_SYNC&boxes=SYS_POLICY_BROADCAST_V1&since=0&_t=${Date.now()}`, { method: 'GET' }, 4000, 0).catch(() => null);
    if (pullRes && pullRes.ok) {
      const pullData = await pullRes.json().catch(() => null);
      if (pullData?.policyState && pullData.policyState.policyVersion) {
        bestPol = pullData.policyState;
      }
      if (Array.isArray(pullData?.packets) && pullData.packets.length > 0) {
        const sorted = [...pullData.packets].sort((a, b) => (Number(b?.ts) || 0) - (Number(a?.ts) || 0));
        for (const pkt of sorted) {
          const pObj = safeJsonParse(pkt?.cipherPayload, null);
          if (pObj && pObj.policyVersion) {
            const pTs = Date.parse(pObj.updatedAt || '') || Number(pkt.ts) || 0;
            const bTs = bestPol ? (Date.parse(bestPol.updatedAt || '') || 0) : 0;
            if (!bestPol || pTs >= bTs || pObj.broadcastId !== bestPol.broadcastId) {
              bestPol = pObj;
            }
            break;
          }
        }
      }
    }
  } catch (e) {}
  if (bestPol && bestPol.policyVersion) {
    _host.receiveRemotePolicyBroadcastOnClient(bestPol, { triggerModal });
    return bestPol;
  }
  return getRemotePolicyFromClientEnv();
}

export async function checkAndEnforcePolicyVersionOnStartup() {
  if (typeof window === 'undefined') return;
  window.__KLEV_ON_POLICY_ACCEPTED__ = async ({ policyVersion, appVersion, broadcastId }) => {
    try {
      const sNow = store.getState();
      const ident = _host.getCurrentFisherIdentity(sNow);
      const envPol = getRemotePolicyFromClientEnv();
      await workerFetch('/api/policy/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fisherId: ident.fisherId,
          deviceId: ident.deviceId,
          policyVersion: policyVersion || envPol.policyVersion,
          appVersion: appVersion || envPol.appVersion,
          broadcastId: broadcastId || envPol.broadcastId || '',
          chkPrivacy: true,
          chkTerms: true
        })
      }, 4500, 0);
    } catch (e) {}
  };
  window.__KLEV_ON_GEO_CONSENT_CHANGED__ = async (granted) => {
    if (granted) {
      try {
        const ident = _host.getCurrentFisherIdentity(store.getState());
        await workerFetch('/api/geo/consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fisherId: ident.fisherId, deviceId: ident.deviceId })
        }, 3500, 0);
      } catch (e) {}
    }
  };
  // 1. Всегда проверяем ./policy-version.json и подставляем более новую политику в окружение и админку, если она появилась
  try {
    const r = await fetch('./policy-version.json?t=' + Date.now(), { cache: 'no-store' }).catch(() => null);
    if (r && r.ok) {
      const d = await r.json().catch(() => null);
      if (d && d.policyVersion) {
        const curEnvNow = getRemotePolicyFromClientEnv();
        if (!curEnvNow || comparePolicyRevisions(d, curEnvNow) >= 0) {
          saveRemotePolicyToClientEnv(d);
        }
      }
    }
  } catch (e) {}

  // 2. Запрашиваем актуальную серверную редакцию политики (с записью в окружение клиента)
  await syncRemotePolicyFromServer(true);

  if (isAdminContourActive()) {
    resolveLatestAdminPolicyState(_host._adminDashboardCache || {});
    renderAdminSection();
    return;
  }

  const curEnv = getRemotePolicyFromClientEnv();
  if (!isPolicyVersionAccepted(curEnv.policyVersion, curEnv.appVersion, curEnv.broadcastId)) {
    setTimeout(() => {
      openUserAgreementModal({ requireVerification: false });
    }, 650);
  }

  // 3. Фоновый слушатель для активных клиентских сессий (при развороте приложения и каждые 2.5 минуты)
  if (!_host._policySyncTimerBound && typeof document !== 'undefined') {
    _host._policySyncTimerBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !isAdminContourActive()) {
        syncRemotePolicyFromServer(true).catch(() => {});
      }
    });
    setInterval(() => {
      if ((typeof document !== 'undefined' && document.hidden) || isAdminContourActive()) return;
      syncRemotePolicyFromServer(true).catch(() => {});
    }, 150000);
  }
}

export async function revokeGeoDistributionConsentAndPurge(onDone = null) {
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  openConfirmDeleteModal({
    title: 'Отозвать согласие и удалить все геоданные?',
    message: 'Ваше согласие на распространение геолокации в сети Интернет будет отозвано. Все ранее опубликованные вами точки в «Круге», «Экипаже», «Слипах» и сообщения с координатами в чатах будут немедленно удалены с сервера и с карты.',
    confirmLabel: 'Отозвать и удалить геоданные',
    onConfirm: async () => {
      setGeoDistributionConsentState(false);
      const curItems = store.getState().circleItems || [];
      const remainingItems = curItems.filter(it => !(it && (it.fid === ident.fisherId || it.did === ident.deviceId)));
      _host.commitCircleItems(remainingItems, 'consent_revoke');
      const curMsgs = store.getState().chatMessages || [];
      const remainingMsgs = curMsgs.filter(m => !(m && m.senderId === ident.fisherId && /Координаты:|МОЁ МЕСТОПОЛОЖЕНИЕ:|KP1_/i.test(String(m.text || ''))));
      storage.saveChatMessages(remainingMsgs);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: remainingMsgs });
      try {
        await workerFetch('/api/geo/revoke-consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fisherId: ident.fisherId,
            deviceId: ident.deviceId,
            authTokenHash: s.userProfile?.authTokenHash || '',
            adminToken: getActiveAdminToken(s)
          })
        }, 5000, 1);
      } catch (e) {}
      showToast('Согласие отозвано. Все ваши переданные геоданные и точки удалены из Круга и чатов.', 'good');
      if (typeof onDone === 'function') onDone();
    }
  });
}

export function openDeleteUserAccountConfirmModal(onDone = null) {
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  if (ident.isOwner) {
    showToast('Учётная запись Владельца защищена от удаления', 'warn');
    return;
  }
  openConfirmDeleteModal({
    title: 'Удалить учётную запись (УЗ) и всю историю?',
    message: `Вы действительно хотите полностью удалить учётную запись «${escapeHtml(ident.login || ident.fisherId)}» (${escapeHtml(ident.fisherId)})? Будут безвозвратно удалены: ваш постоянный ID, все точки Круга и Экипажей, все опубликованные уловы, все сообщения во всех региональных и личных чатах, а также привязка к Telegram.`,
    confirmLabel: 'Удалить УЗ и очистить всё',
    extraCheckboxLabel: 'Подтверждаю полное и безвозвратное удаление всех моих данных с сервера и устройства',
    extraCheckboxDefault: true,
    onConfirm: async () => {
      try {
        await workerFetch('/auth/delete-account', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fisherId: ident.fisherId,
            deviceId: ident.deviceId,
            authTokenHash: s.userProfile?.authTokenHash || ''
          })
        }, 6000, 1);
      } catch (e) {}
      setGeoDistributionConsentState(false);
      const remCircle = (store.getState().circleItems || []).filter(it => !(it && (it.fid === ident.fisherId || it.did === ident.deviceId)));
      _host.commitCircleItems(remCircle, 'account_delete');
      const remChats = (store.getState().chatMessages || []).filter(m => !(m && (m.senderId === ident.fisherId || m.peerId === ident.fisherId)));
      storage.saveChatMessages(remChats);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: remChats });
      storage.saveNotifications([]);
      store.dispatch({ type: 'SET_NOTIFICATIONS', payload: [] });
      const newTempId = logoutCurrentFisherAccount();
      showToast(`Учётная запись ${ident.fisherId} и вся история (точки, чаты, Telegram) полностью удалены. Назначен гостевой ID ${newTempId}.`, 'good');
      if (typeof onDone === 'function') onDone();
    }
  });
}

if (typeof window !== 'undefined') {
  window.__KLEV_REVOKE_GEO_CONSENT__ = revokeGeoDistributionConsentAndPurge;
  window.__KLEV_DELETE_ACCOUNT__ = openDeleteUserAccountConfirmModal;
}


let _authAtmosController = null;

export function closeGlassAuthModal() {
  if (_authAtmosController) {
    try { _authAtmosController.destroy(); } catch (_e) {}
    _authAtmosController = null;
  }
  if (typeof document === 'undefined') return;
  const el = document.getElementById('klevGlassAuthModalBackdrop');
  if (el) el.remove();
}

export function openGlassAuthModal(options = {}) {
  if (typeof document === 'undefined' || !document.body) return;
  closeGlassAuthModal();
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  const savedLogin = ident.isRegistered ? (ident.login || ident.callsign) : (isAdminContourActive() ? 'iAthor' : '');
  const curRegCode = _host.resolveRussianRegionCode(s);
  const curRegName = _host.getRegionNameByCode(curRegCode);

  const backdrop = document.createElement('div');
  backdrop.id = 'klevGlassAuthModalBackdrop';
  backdrop.className = 'klev-glass-login-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Авторизация Рыболовного ID');

  const backdropSnap = resolveRegionalBackdropSnapshot(s);
  const atmosProfile = backdropSnap?.atmosProfile || getActiveAtmosphereProfile();
  const tempBadge = Number.isFinite(Number(atmosProfile?.tempC))
    ? `${atmosProfile.tempC > 0 ? '+' : ''}${atmosProfile.tempC}°C`
    : '';
  const liveSubtitle = options.reason
    ? escapeHtml(options.reason)
    : `${escapeHtml(backdropSnap?.regionTitle || curRegName)}${tempBadge ? ` • ${tempBadge}` : ''}`;
  const initialMode = !ident.isRegistered && options.mode === 'register' ? 'register' : 'login';

  backdrop.innerHTML = `
    <div class="klev-auth-live-photo" style="background-image:url('${escapeHtml(backdropSnap?.photoUrl || '')}');"></div>
    <div class="klev-auth-live-scrim"></div>
    <canvas id="klevAuthAtmosCanvas" class="klev-auth-live-canvas" aria-hidden="true"></canvas>
    <form class="klev-glass-login-card${atmosProfile?.showSnowCap ? ' has-snow-cap' : ''}" id="klevGlassAuthForm" autocomplete="on" novalidate>
      <div class="klev-auth-card-head">
        <div class="klev-auth-head-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12c2.5-4.2 6.8-6.5 11.5-6.5 3.2 0 6.1 1.4 8.5 3.8-2.4 2.4-5.3 3.8-8.5 3.8-2.2 0-4.3-.6-6.2-1.8"/><path d="M2 12c2.5 4.2 6.8 6.5 11.5 6.5 3.2 0 6.1-1.4 8.5-3.8"/><circle cx="17" cy="10.5" r="1" fill="currentColor"/></svg>
        </div>
        <div class="klev-auth-head-title-wrap">
          <h2 id="glassAuthHeading" class="klev-auth-head-title">
            ${ident.isRegistered ? `Профиль ${escapeHtml(ident.fisherId)}` : (initialMode === 'register' ? 'Регистрация ID' : 'Вход в профиль')}
          </h2>
          <div id="glassAuthSubtitle" class="klev-auth-head-sub">${liveSubtitle}</div>
        </div>
        <div class="klev-auth-head-actions">
          <span class="klev-auth-head-brand">Клёв ПРО</span>
          <button type="button" id="glassAuthCloseTopBtn" class="klev-auth-close-btn" aria-label="Закрыть окно входа">×</button>
        </div>
      </div>

      ${!ident.isRegistered ? `
        <div class="klev-auth-tabs" role="tablist" aria-label="Режим авторизации">
          <button type="button" role="tab" class="klev-auth-tab${initialMode === 'login' ? ' is-active' : ''}" data-auth-tab="login" aria-selected="${initialMode === 'login' ? 'true' : 'false'}">Вход</button>
          <button type="button" role="tab" class="klev-auth-tab${initialMode === 'register' ? ' is-active' : ''}" data-auth-tab="register" aria-selected="${initialMode === 'register' ? 'true' : 'false'}">Регистрация</button>
        </div>
      ` : ''}

      <div style="display:flex;flex-direction:column;gap:10px;margin-top:2px;">
        <div>
          <input
            type="text"
            id="glassAuthLoginInput"
            class="klev-glass-login-input"
            autocomplete="username"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            value="${escapeHtml(savedLogin)}"
            placeholder="${initialMode === 'register' ? 'Придумайте уникальный позывной' : 'Логин (позывной) или постоянный ID'}"
          >
          <div id="glassAuthLoginHint" style="font-size:11.5px;margin-top:4px;font-weight:700;opacity:0.9;min-height:16px;"></div>
        </div>

        <div>
          <div style="position:relative;display:flex;align-items:center;">
            <input
              type="password"
              id="glassAuthPinInput"
              class="klev-glass-login-input"
              autocomplete="${initialMode === 'register' ? 'new-password' : 'current-password'}"
              style="padding-right:44px;"
              placeholder="${ident.isRegistered ? 'Пароль для синхронизации' : (initialMode === 'register' ? 'Придумайте пароль' : 'Ваш пароль')}"
            >
            <button type="button" id="glassAuthTogglePassBtn" title="Показать или скрыть пароль" style="position:absolute;right:8px;width:32px;height:32px;border:none;background:transparent;color:inherit;opacity:0.82;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;">
              <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8"/></svg>
            </button>
          </div>
          <div id="glassAuthPwdStrengthWrap" class="klev-pwd-strength-wrap" style="display:${!ident.isRegistered && initialMode === 'register' ? 'flex' : 'none'};">
            <div class="klev-pwd-strength-track">
              <div id="glassAuthPwdStrengthFill" class="klev-pwd-strength-fill"></div>
            </div>
            <div id="glassAuthPwdStrengthLabel" class="klev-pwd-strength-label"></div>
          </div>
        </div>

        ${!ident.isRegistered ? `
          <div id="glassAuthRegionWrap" style="display:${initialMode === 'register' ? 'block' : 'none'};">
            <select id="glassAuthRegionSelect" class="klev-glass-login-input" style="height:42px;font-size:12.5px;cursor:pointer;">
              <option value="${curRegCode}">Регион ID: [${curRegCode}] ${escapeHtml(curRegName)}</option>
              ${_host.RUSSIA_REGIONS_DIRECTORY.map(r => `<option value="${r.code}">[${r.code}] ${escapeHtml(r.name)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <button type="submit" class="klev-glass-login-submit" id="glassAuthSubmitBtn">
        ${ident.isRegistered ? 'Синхронизировать с облаком D1' : (initialMode === 'register' ? 'Создать ID' : 'Войти')}
      </button>

      ${ident.isRegistered ? `
        <div id="glassAuthVipSlot" style="display:flex;flex-direction:column;gap:6px;margin-top:2px;">
          <button type="button" id="glassAuthOpenVipReqBtn" style="width:100%;min-height:38px;border-radius:12px;border:1px solid rgba(245,158,11,0.55);background:rgba(245,158,11,0.16);color:#fde68a;font-size:12.5px;font-weight:900;cursor:pointer;">
            Запросить VIP ID / статус
          </button>
        </div>
        <button type="button" id="glassAuthLogoutBtn" style="width:100%;height:38px;border-radius:12px;border:1px solid rgba(239,68,68,0.55);background:rgba(239,68,68,0.16);color:#fecaca;font-size:13px;font-weight:800;cursor:pointer;">
          Выйти из профиля (${escapeHtml(ident.fisherId)})
        </button>
      ` : ''}

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:4px;font-size:12px;font-weight:700;">
        <button type="button" id="glassAuthOpenFullSettingsBtn" style="background:none;border:none;color:inherit;text-decoration:underline;cursor:pointer;padding:2px 0;font-size:12px;font-weight:700;opacity:0.9;">
          Настройки профиля и архив
        </button>
        <button type="button" id="glassAuthContinueGuestBtn" style="background:none;border:none;color:inherit;cursor:pointer;padding:2px 0;font-size:12px;font-weight:700;opacity:0.78;">
          Закрыть
        </button>
      </div>
    </form>
  `;

  document.body.appendChild(backdrop);

  const authCanvas = backdrop.querySelector('#klevAuthAtmosCanvas');
  if (authCanvas) {
    _authAtmosController = mountAuthAtmosphereCanvas(authCanvas, {
      lat: Number(s.lat) || 66.08,
      lon: Number(s.lon) || 76.68,
      regionId: backdropSnap?.regionId || 'north_arctic',
      solarPhase: backdropSnap?.solarPhase || 'night',
      state: s
    });
  }

  const loginInp = backdrop.querySelector('#glassAuthLoginInput');
  const pinInp = backdrop.querySelector('#glassAuthPinInput');
  const hintEl = backdrop.querySelector('#glassAuthLoginHint');
  const submitBtn = backdrop.querySelector('#glassAuthSubmitBtn');
  const togglePassBtn = backdrop.querySelector('#glassAuthTogglePassBtn');

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeGlassAuthModal();
  });
  backdrop.querySelector('#glassAuthCloseTopBtn')?.addEventListener('click', closeGlassAuthModal);
  backdrop.querySelector('#glassAuthContinueGuestBtn')?.addEventListener('click', closeGlassAuthModal);
  backdrop.querySelector('#glassAuthOpenFullSettingsBtn')?.addEventListener('click', () => {
    closeGlassAuthModal();
    openAuthAndBackupModal();
  });
  backdrop.querySelector('#glassAuthOpenVipReqBtn')?.addEventListener('click', () => {
    closeGlassAuthModal();
    openVipRequestModal();
  });
  if (ident.isRegistered) {
    syncUserVipStatusOnBoot(false).then((vip) => {
      const slot = backdrop.querySelector('#glassAuthVipSlot');
      if (!slot || !vip) return;
      const parts = [];
      if (vip.isVip) {
        const untilTxt = (vip.plan === 'forever' || vip.isOwner)
          ? 'Навсегда'
          : (vip.vipUntil ? ('до ' + new Date(vip.vipUntil).toLocaleDateString('ru-RU')) : '');
        parts.push(`<div style="padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.5);font-size:11.5px;font-weight:800;color:#fde68a;">VIP активен: ${escapeHtml(vip.activeFisherId)}${untilTxt ? ' • ' + escapeHtml(untilTxt) : ''} • Сканов: ${vip.usedToday}/${vip.dailyLimit}</div>`);
        if (vip.vipStatus === 'grace_7d') {
          parts.push(`<div style="padding:7px 9px;border-radius:8px;background:rgba(239,68,68,0.18);border:1px solid rgba(239,68,68,0.55);font-size:11px;font-weight:800;color:#fecaca;">Срок VIP истёк. Льготный период: осталось ${vip.graceDaysLeft} дн. Продлите VIP или скачайте данные.</div>`);
        }
      } else {
        parts.push(`<div style="font-size:11px;opacity:0.85;font-weight:700;">Сканов ИИ сегодня: <b>${vip.usedToday} из ${vip.dailyLimit}</b>${vip.betaPermanent ? ' • Бета-тест (навсегда)' : ''}</div>`);
        if (vip.vipStatus === 'expired_reserved_30d' && vip.vipFisherId) {
          parts.push(`<div style="padding:7px 9px;border-radius:8px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);font-size:11px;font-weight:700;color:#fde68a;">Ваш VIP ID <b>${escapeHtml(vip.vipFisherId)}</b> в резерве ещё <b>${vip.reserveDaysLeft} дн.</b></div>`);
        }
      }
      if (vip.canExportServerData) {
        const daysTxt = vip.exportDaysLeft > 0 ? ` (доступно ещё ${vip.exportDaysLeft} дн.)` : '';
        parts.push(`<button type="button" id="glassAuthExportVipDataBtn" style="width:100%;min-height:36px;border-radius:10px;border:1px solid rgba(56,189,248,0.55);background:rgba(56,189,248,0.16);color:#bae6fd;font-size:12px;font-weight:800;cursor:pointer;">Получить мои данные с сервера${daysTxt}</button>`);
      }
      parts.push(`<button type="button" id="glassAuthOpenVipReqBtn" style="width:100%;min-height:38px;border-radius:12px;border:1px solid rgba(245,158,11,0.55);background:rgba(245,158,11,0.16);color:#fde68a;font-size:12.5px;font-weight:900;cursor:pointer;">${vip.isVip || vip.vipStatus === 'expired_reserved_30d' ? 'Продлить / изменить VIP ID' : 'Запросить VIP ID / статус'}</button>`);
      slot.innerHTML = parts.join('');
      slot.querySelector('#glassAuthOpenVipReqBtn')?.addEventListener('click', () => {
        closeGlassAuthModal();
        openVipRequestModal(vip);
      });
      slot.querySelector('#glassAuthExportVipDataBtn')?.addEventListener('click', () => {
        exportUserServerDataToFile(vip.activeFisherId);
      });
    }).catch(() => {});
  }

  if (togglePassBtn && pinInp) {
    togglePassBtn.addEventListener('click', () => {
      pinInp.type = pinInp.type === 'password' ? 'text' : 'password';
    });
  }

  const formEl = backdrop.querySelector('#klevGlassAuthForm');
  const headingEl = backdrop.querySelector('#glassAuthHeading');
  const pwdStrengthWrap = backdrop.querySelector('#glassAuthPwdStrengthWrap');
  const pwdStrengthFill = backdrop.querySelector('#glassAuthPwdStrengthFill');
  const pwdStrengthLabel = backdrop.querySelector('#glassAuthPwdStrengthLabel');
  const regionWrap = backdrop.querySelector('#glassAuthRegionWrap');
  let activeAuthMode = initialMode;
  let lastLoginAvailable = null;

  const updatePwdStrengthUI = () => {
    if (!pwdStrengthFill || !pwdStrengthLabel) return;
    const st = evaluatePasswordStrength(pinInp?.value || '');
    pwdStrengthFill.style.width = `${st.percent}%`;
    pwdStrengthFill.style.backgroundColor = st.color;
    pwdStrengthLabel.style.color = st.level === 'empty' ? 'inherit' : st.color;
    pwdStrengthLabel.textContent = st.label;
  };

  const triggerCardFeedback = (kind) => {
    if (!formEl) return;
    formEl.classList.remove('is-auth-error', 'is-auth-success');
    void formEl.offsetWidth;
    formEl.classList.add(kind === 'success' ? 'is-auth-success' : 'is-auth-error');
    triggerAtmosphereImpulse(kind);
    if (_authAtmosController) _authAtmosController.triggerImpulse(kind);
    if (kind === 'error') {
      setTimeout(() => { formEl.classList.remove('is-auth-error'); }, 560);
    }
  };

  const applyAuthTabMode = (nextMode) => {
    activeAuthMode = nextMode === 'register' ? 'register' : 'login';
    backdrop.querySelectorAll('.klev-auth-tab').forEach((btn) => {
      const isAct = btn.getAttribute('data-auth-tab') === activeAuthMode;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    if (headingEl && !ident.isRegistered) {
      headingEl.textContent = activeAuthMode === 'register' ? 'Регистрация ID' : 'Вход в профиль';
    }
    if (loginInp) {
      loginInp.placeholder = activeAuthMode === 'register'
        ? 'Придумайте уникальный позывной'
        : 'Логин (позывной) или постоянный ID';
    }
    if (pinInp && !ident.isRegistered) {
      pinInp.autocomplete = activeAuthMode === 'register' ? 'new-password' : 'current-password';
      pinInp.placeholder = activeAuthMode === 'register' ? 'Придумайте пароль' : 'Ваш пароль';
    }
    if (pwdStrengthWrap && !ident.isRegistered) {
      pwdStrengthWrap.style.display = activeAuthMode === 'register' ? 'flex' : 'none';
      if (activeAuthMode === 'register') updatePwdStrengthUI();
    }
    if (regionWrap) {
      regionWrap.style.display = activeAuthMode === 'register' ? 'block' : 'none';
    }
    if (submitBtn && !ident.isRegistered) {
      submitBtn.textContent = activeAuthMode === 'register' ? 'Создать ID' : 'Войти';
    }
    if (hintEl) {
      hintEl.textContent = '';
    }
    if (loginInp && (loginInp.value || '').trim().length >= 2) {
      loginInp.dispatchEvent(new Event('input'));
    }
  };

  backdrop.querySelectorAll('.klev-auth-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyAuthTabMode(btn.getAttribute('data-auth-tab'));
    });
  });

  if (pinInp) {
    pinInp.addEventListener('input', () => {
      if (!ident.isRegistered && activeAuthMode === 'register') {
        updatePwdStrengthUI();
      }
    });
  }

  let checkTimer = null;
  if (loginInp && hintEl) {
    loginInp.addEventListener('input', () => {
      clearTimeout(checkTimer);
      lastLoginAvailable = null;
      const val = (loginInp.value || '').trim();
      if (val.length < 2) {
        hintEl.style.color = '';
        hintEl.textContent = 'Позывной от 2 символов (без телефона и e-mail)';
        return;
      }
      const isOwnerInput = isLoginOwnerMatch(val) || isOwnerFisherId(val);
      if (!isOwnerInput) {
        const anonChk = isAnonymousCallsignValid(val);
        if (!anonChk.ok) {
          hintEl.style.color = '#fca5a5';
          hintEl.textContent = anonChk.error;
          return;
        }
      }
      hintEl.style.color = '#94a3b8';
      hintEl.textContent = 'Проверка позывного...';
      checkTimer = setTimeout(async () => {
        try {
          const devId = storage.getDeviceId ? storage.getDeviceId() : '';
          const r = await workerFetch(`/auth/check-login?login=${encodeURIComponent(val)}&deviceId=${encodeURIComponent(devId)}`, { method: 'GET' }, 3200, 0);
          if (!r.ok) return;
          const d = await r.json();
          lastLoginAvailable = Boolean(d.available);
          if (activeAuthMode === 'register') {
            if (d.available) {
              hintEl.style.color = '#6ee7b7';
              hintEl.textContent = `Позывной «${val}» свободен`;
            } else {
              hintEl.style.color = '#fca5a5';
              hintEl.textContent = `Позывной «${val}» уже занят. Выберите другой или перейдите во «Вход»`;
            }
          } else {
            const loginExists = typeof d.exists === 'boolean' ? d.exists : !d.available;
            if (!loginExists) {
              hintEl.style.color = '#fcd34d';
              hintEl.textContent = `Позывной «${val}» не найден. Перейдите в «Регистрация»`;
            } else {
              hintEl.style.color = '#7dd3fc';
              hintEl.textContent = `Позывной «${val}» найден — введите пароль`;
            }
          }
        } catch (_e) {
          hintEl.textContent = '';
        }
      }, 260);
    });
  }

  backdrop.querySelector('#glassAuthLogoutBtn')?.addEventListener('click', () => {
    const tempFid = logoutCurrentFisherAccount();
    showToast(`Вы вышли из профиля. Назначен гостевой ID ${tempFid}`, 'info');
    closeGlassAuthModal();
  });

  backdrop.querySelector('#klevGlassAuthForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawLogin = (loginInp?.value || '').trim();
    const rawPin = (pinInp?.value || '').trim();
    const chosenReg = (backdrop.querySelector('#glassAuthRegionSelect')?.value || curRegCode).trim();
    const prevUp = store.getState().userProfile || {};

    if (!rawPin && ident.isRegistered && (prevUp.pinHash || prevUp.authTokenHash || ident.isOwner)) {
      const synced = await syncCurrentProfileToCloudIfLoggedIn();
      await copyFisherIdToClipboard(ident.fisherId, 'Ваш постоянный ID рыбака');
      if (synced) {
        triggerCardFeedback('success');
        showToast(`Профиль ${ident.fisherId} синхронизирован`, 'good');
        setTimeout(() => closeGlassAuthModal(), 260);
      } else {
        triggerCardFeedback('error');
        showToast(`Не удалось синхронизировать профиль ${ident.fisherId} с сервером. Проверьте подключение.`, 'warn');
      }
      return;
    }

    const minPinLen = activeAuthMode === 'register' ? 6 : 3;
    if (!rawLogin || rawPin.length < minPinLen) {
      triggerCardFeedback('error');
      showToast(
        activeAuthMode === 'register'
          ? 'Введите позывной и пароль (минимум 6 символов)'
          : 'Введите логин и пароль (минимум 3 символа)',
        'warn'
      );
      return;
    }

    const isOwnerTry = isLoginOwnerMatch(rawLogin) || isOwnerFisherId(rawLogin);
    if (!isOwnerTry) {
      const anonChk = isAnonymousCallsignValid(rawLogin);
      if (!anonChk.ok) {
        triggerCardFeedback('error');
        showToast(anonChk.error, 'bad');
        return;
      }
    }

    if (activeAuthMode === 'register' && lastLoginAvailable === false) {
      triggerCardFeedback('error');
      showToast('Этот позывной уже занят. Выберите другой или перейдите на вкладку «Вход».', 'bad');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = activeAuthMode === 'register' ? 'Создание ID...' : 'Проверка доступа...';
    }

    const res = await authenticateAndSyncAccount(rawLogin, rawPin, activeAuthMode, chosenReg);
    if (!res.ok) {
      triggerCardFeedback('error');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = activeAuthMode === 'register' ? 'Создать ID' : 'Войти';
      }
      showToast(res.error || (activeAuthMode === 'register' ? 'Ошибка регистрации' : 'Ошибка входа'), 'bad');
      return;
    }

    triggerCardFeedback('success');
    await copyFisherIdToClipboard(res.fisherId, res.isOwner ? 'Ваш ID Владельца' : 'Ваш постоянный ID рыбака');
    syncMobileGuestDomState(store.getState());
    setTimeout(() => closeGlassAuthModal(), 260);
    if (res.isOwner && isAdminContourActive()) {
      showToast(`Добро пожаловать, ${res.login}! Консоль Супер-Админа активирована.`, 'good');
      router.navigate('admin');
      renderAdminSection();
      fetchSuperAdminDashboardData(true);
    } else {
      showToast(`Постоянный ID ${res.fisherId} закреплён за логином «${res.login}»!`, 'good');
    }
    if (typeof options.onSuccess === 'function') {
      try { options.onSuccess(res); } catch (_e) {}
    }
  });
}

export function openAuthAndBackupModal(onBackToHub = null) {
  const backFn = typeof onBackToHub === 'function'
    ? onBackToHub
    : (() => {
        if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_SETTINGS_ZONE__ === 'function') {
          window.__KLEV_OPEN_SETTINGS_ZONE__('hub');
        }
      });
  try { checkServerTelegramBindStatus(true); } catch (e) {}
  function renderAuthBody(bodyEl) {
    if (!bodyEl) return;
    const s = store.getState();
    const ident = _host.getCurrentFisherIdentity(s);
    const tgUser = getTelegramUser();
    const ownerMode = ident.isOwner;
    const savedLogin = ident.isRegistered ? (ident.login || ident.callsign) : (isAdminContourActive() ? 'iAthor' : '');
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        ${_host.renderSettingsZoneTabsHtml('auth')}
        <div style="padding:12px;background:${ident.isOwner ? 'rgba(16,185,129,0.12)' : (ident.isRegistered ? 'var(--accent-soft-bg)' : 'rgba(245,158,11,0.12)')};border:1.5px solid ${ident.isOwner ? 'var(--good)' : (ident.isRegistered ? 'var(--accent)' : 'var(--warn)')};border-radius:var(--r-sm);font-size:var(--fs-xs);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <span style="font-weight:900;color:${ident.isOwner ? 'var(--good)' : (ident.isRegistered ? 'var(--accent)' : 'var(--warn)')};">
              ${ident.isOwner
                ? 'ID СУПЕР-АДМИНА (ВЛАДЕЛЕЦ):'
                : (ident.isRegistered
                    ? 'ПОСТОЯННЫЙ ID РЫБАКА:'
                    : 'ГОСТЕВОЙ РЕЗЕРВНЫЙ ID:')}
            </span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm ${ident.isRegistered ? 'btn-good' : ''}" data-copy-fisher-id="${ident.fisherId}" style="font-family:var(--font-mono);font-size:13px;font-weight:900;padding:4px 12px;">
                ${ident.fisherId} <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
              </button>
              ${ident.isOwner ? `
                <button type="button" class="btn btn-sm btn-accent" data-copy-fisher-id="${ident.fisherId === OWNER_BOUND_FISHER_ID ? OWNER_SECONDARY_FISHER_ID : OWNER_BOUND_FISHER_ID}" style="font-family:var(--font-mono);font-size:12px;font-weight:900;padding:4px 8px;">
                  ${ident.fisherId === OWNER_BOUND_FISHER_ID ? OWNER_SECONDARY_FISHER_ID : OWNER_BOUND_FISHER_ID} <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
                </button>
              ` : ''}
            </div>
          </div>
          ${ident.isOwner ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-good" id="authOpenSuperAdminTabBtn" style="width:100%;font-weight:900;">
                Открыть вкладку «Супер-Админ и Статистика БД»
              </button>
            </div>
          ` : ''}
        </div>
        <!-- Блок VIP-статуса и лимита ИИ-сканера -->
        <div id="profileAuthVipSlot" class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;"></div>
        <!-- Форма регистрации / входа по Логину и Паролю -->
        <div class="card" style="background:var(--card);padding:12px;border:1.5px solid var(--accent);display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">
              ${ident.isRegistered
                ? `ПРОФИЛЬ АВТОРИЗОВАН (${escapeHtml(savedLogin)} • ${ident.fisherId})`
                : 'РЕГИСТРАЦИЯ ИЛИ ВХОД В ПРОФИЛЬ'}
            </div>
            <button type="button" class="btn btn-sm btn-accent" id="authOpenStandaloneGlassLoginBtn" style="${(ident.isRegistered || ident.isOwner) ? 'display:none !important;' : 'min-height:36px;padding:6px 14px;font-size:12.5px;font-weight:800;'}">
              Регистрация/Вход
            </button>
          </div>
          <div style="display:none !important;">
            <label style="display:block;font-size:var(--fs-xs);color:var(--muted);font-weight:700;margin-bottom:4px;">ЛОГИН ИЛИ ПОСТОЯННЫЙ ID:</label>
            <input type="text" id="authCallsignInput" class="input" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${escapeHtml(savedLogin)}" placeholder="Логин или постоянный ID">
            <div id="authLoginAvailabilityHint" style="font-size:11px;margin-top:4px;color:var(--muted);"></div>
          </div>
          <div style="display:none !important;">
            <label style="display:block;font-size:var(--fs-xs);color:var(--muted);font-weight:700;margin-bottom:4px;">ПАРОЛЬ (ОТ 3 СИМВОЛОВ):</label>
            <div style="display:flex;gap:8px;align-items:center;width:100%;">
              <input type="password" id="authPinInput" class="input" autocomplete="current-password" placeholder="${ident.isRegistered ? '•••••••• (пароль для синхронизации)' : 'Введите пароль (от 3 симв.)...'}" style="flex:1;min-width:0;font-size:13.5px;">
              <button type="button" class="btn btn-sm" id="authTogglePassVisBtn" data-alias="authTogglePinVisBtn" title="Показать / скрыть пароль" style="min-height:40px;width:42px;min-width:42px;padding:0;flex-shrink:0;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8"/></svg></button>
            </div>
          </div>
          ${!ident.isRegistered ? `
            <div style="display:none !important;padding:8px 12px;background:var(--accent-soft-bg);border:1px solid var(--border);border-radius:var(--r-sm);flex-direction:column;gap:8px;">
              <div style="font-size:11.5px;font-weight:800;color:var(--accent);">
                РЕГИОН ПРОФИЛЯ (НЕОБЯЗАТЕЛЬНО):
              </div>
              <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;">
                <select id="authOptionalRegionSelect" class="input" style="min-width:0;font-size:12.5px;">
                  <option value="">[${_host.resolveRussianRegionCode(s)}] ${_host.getRegionNameByCode(_host.resolveRussianRegionCode(s))}</option>
                  ${_host.RUSSIA_REGIONS_DIRECTORY.map(r => `<option value="${r.code}">[${r.code}] ${r.name}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-sm" id="authPickMapPointBtn" style="white-space:nowrap;font-weight:700;">
                  Точка на карте
                </button>
              </div>
            </div>
          ` : ''}
          <!-- Привязка постоянного ID к Telegram -->
          <div style="padding:12px;background:var(--panel);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <span style="font-weight:800;font-size:11.5px;color:var(--accent);">СВЯЗКА С TELEGRAM:</span>
              <div style="display:flex;align-items:center;gap:8px;">
                ${ident.isRegistered && (ident.tgLinkedId || tgUser?.id || (ident.isOwner && ident.tgUsername))
                  ? `<span class="pill pill-good" style="font-size:11.5px;">Связан: ${(ident.tgUsername || tgUser?.username || (ident.isOwner ? 'thorantony82' : '')) ? '@' + (ident.tgUsername || tgUser?.username || 'thorantony82') : 'ID ' + (ident.tgLinkedId || tgUser?.id)}</span>`
                  : `<span class="pill" style="font-size:11.5px;">Не привязан</span>`}
                <button type="button" class="btn btn-sm" id="authCheckTgBindBtn" style="padding:4px 8px;font-size:11.5px;min-height:44px;" title="Проверить статус привязки в боте @KlevProClubBot">Проверить</button>
              </div>
            </div>
            <button type="button" class="btn btn-sm ${ident.isRegistered ? 'btn-accent' : ''}" id="authBindTelegramBtn" style="width:100%;min-height:38px;padding:8px 12px;text-align:center;justify-content:center;font-weight:800;">
              Открыть @KlevProClubBot
            </button>
          </div>
        </div>
        <!-- Заблокированные пользователи -->
        <div class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:var(--fs-xs);font-weight:800;color:var(--accent);">Заблокированные пользователи</div>
          <div id="profileBlockedUsersListWrap">
            ${_host.renderBlockedUsersListHtml()}
          </div>
        </div>
        <!-- Пользовательское соглашение -->
        <div class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:var(--fs-xs);font-weight:800;color:var(--accent);">Пользовательское соглашение «Клёв ПРО 2.0»</div>
          </div>
          <button type="button" class="btn btn-sm" id="authOpenUserAgreementBtn">Прочитать</button>
        </div>
        <!-- Согласие на передачу геолокации (152-ФЗ ст. 10.1) -->
        <div class="card" style="background:var(--card);padding:12px;border:1px solid ${isGeoDistributionConsentActive() ? 'var(--good)' : 'var(--border)'};display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-size:var(--fs-xs);font-weight:800;color:${isGeoDistributionConsentActive() ? 'var(--good)' : 'var(--accent)'};">
              ${isGeoDistributionConsentActive() ? 'Согласие на передачу геолокации активно' : 'Согласие на передачу геолокации не выдано'}
            </div>
            <span class="pill ${isGeoDistributionConsentActive() ? 'pill-good' : 'pill-neutral'}" style="font-size:11.5px;">152-ФЗ ст. 10.1</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
            <button type="button" class="btn btn-sm ${isGeoDistributionConsentActive() ? '' : 'btn-good'}" id="authGrantGeoConsentBtn" style="min-height:38px;font-weight:800;justify-content:center;">
              ${isGeoDistributionConsentActive() ? 'Подтверждено' : 'Дать согласие'}
            </button>
            <button type="button" class="btn btn-sm" id="authRevokeGeoConsentBtn" style="min-height:38px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);justify-content:center;">
              Отозвать геоданные
            </button>
          </div>
        </div>
        <!-- Резервный архив данных -->
        <div class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:var(--fs-xs);font-weight:800;color:var(--accent);">
            Резервный архив данных
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
            <button type="button" class="btn btn-sm btn-good" id="backupExportBtn" data-alias="profileExportBackupBtn" style="min-height:38px;font-weight:800;justify-content:center;">Сохранить архив</button>
            <label class="btn btn-sm btn-accent" data-alias="profileImportBackupBtn" style="cursor:pointer;margin:0;min-height:38px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;">
              Загрузить архив
              <input type="file" id="backupImportFileInput" accept=".json,application/json,*/*" style="display:none;">
            </label>
          </div>
        </div>
        ${ident.isRegistered ? `
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;width:100%;">
            <button type="button" class="btn btn-accent" id="authSaveBtn" data-alias="authLoginSyncBtn" style="min-height:40px;padding:8px 12px;font-size:13px;font-weight:800;justify-content:center;">
              Синхронизировать
            </button>
            <button type="button" class="btn btn-sm" id="authLogoutBtn" style="min-height:40px;padding:8px 12px;color:var(--bad);border-color:rgba(239,68,68,0.4);font-weight:800;justify-content:center;">
              Выйти
            </button>
          </div>
        ` : `
          <button type="button" class="btn btn-accent" id="authSaveBtn" data-alias="authLoginSyncBtn" style="display:none !important;width:100%;min-height:42px;padding:8px 12px;font-size:13.5px;font-weight:800;justify-content:center;">
            Войти / Зарегистрировать ID
          </button>
        `}
        <!-- Полное удаление учётной записи («Удалить УЗ») -->
        ${!ident.isOwner ? `
          <div class="card" style="background:rgba(239,68,68,0.08);padding:12px;border:1.5px solid rgba(239,68,68,0.45);display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:var(--fs-xs);font-weight:900;color:var(--bad);">
              Удаление учётной записи
            </div>
            <button type="button" class="btn btn-sm" id="authDeleteAccountFullBtn" style="width:100%;min-height:38px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;justify-content:center;">
              Удалить УЗ
            </button>
          </div>
        ` : ''}
      </div>
    `;
    _host.bindSettingsZoneTabs(bodyEl);
    const profileVipSlot = bodyEl.querySelector('#profileAuthVipSlot');
    if (profileVipSlot) {
      renderProfileVipSlot(profileVipSlot, ident, getCachedUserVipSnap());
      if (ident.isRegistered && !ident.isTemporaryReserve && !isTemporaryGuestFisherId(ident.fisherId)) {
        syncUserVipStatusOnBoot(false).then((freshVip) => {
          if (!profileVipSlot.isConnected) return;
          const curIdent = _host.getCurrentFisherIdentity(store.getState());
          renderProfileVipSlot(profileVipSlot, curIdent, freshVip || getCachedUserVipSnap());
        }).catch(() => {});
      }
    }
    bodyEl.querySelector('#authOpenStandaloneGlassLoginBtn')?.addEventListener('click', () => {
      closeModal();
      openGlassAuthModal();
    });
    bodyEl.querySelector('#authOpenSuperAdminTabBtn')?.addEventListener('click', () => {
      closeModal();
      router.navigate('admin');
      renderAdminSection();
    });
    const loginInp = bodyEl.querySelector('#authCallsignInput');
    const loginHint = bodyEl.querySelector('#authLoginAvailabilityHint');
    let loginCheckTimer = null;
    if (loginInp && loginHint) {
      loginInp.addEventListener('input', () => {
        clearTimeout(loginCheckTimer);
        const val = (loginInp.value || '').trim();
        if (val.length < 2) {
          loginHint.style.color = 'var(--muted)';
          loginHint.innerHTML = 'Введите рыболовный позывной (от 2 символов, без телефона и e-mail) или ваш постоянный ID.';
          return;
        }
        const anonChk = isAnonymousCallsignValid(val);
        if (!anonChk.ok) {
          loginHint.style.color = 'var(--bad)';
          loginHint.innerHTML = `<svg class="k-ico" style="color:var(--bad);" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><path d="M6 6l12 12" stroke="#ef4444" stroke-width="2.1" stroke-linecap="round"/></svg> ${anonChk.error}`;
          return;
        }
        loginCheckTimer = setTimeout(async () => {
          try {
            const devId = storage.getDeviceId ? storage.getDeviceId() : '';
            const r = await workerFetch(`/auth/check-login?login=${encodeURIComponent(val)}&deviceId=${encodeURIComponent(devId)}`, { method: 'GET' }, 3500, 0);
            if (!r.ok) return;
            const d = await r.json();
            if (d.isOwnerLogin) {
              if (isAdminContourActive()) {
                loginHint.style.color = 'var(--good)';
                loginHint.innerHTML = 'Учётная запись администратора — введите серверный мастер-пароль.';
              } else {
                loginHint.style.color = 'var(--bad)';
                loginHint.innerHTML = 'Этот логин зарезервирован системой. Выберите другой позывной.';
              }
            } else if (d.available) {
              loginHint.style.color = 'var(--good)';
              loginHint.innerHTML = `Логин «${escapeHtml(val)}» свободен! Придумайте пароль, чтобы получить постоянный ID рыбака навсегда.`;
            } else {
              loginHint.style.color = 'var(--accent)';
              loginHint.innerHTML = `Логин «${escapeHtml(val)}» уже зарегистрирован. Если это ваш профиль — введите ваш пароль для входа и восстановления вашего ID.`;
            }
          } catch (e) {}
        }, 300);
      });
    }
    const passInp = bodyEl.querySelector('#authPinInput');
    const toggleVisBtn = bodyEl.querySelector('#authTogglePassVisBtn');
    if (passInp && toggleVisBtn) {
      toggleVisBtn.addEventListener('click', () => {
        const isPass = passInp.type === 'password';
        passInp.type = isPass ? 'text' : 'password';
        toggleVisBtn.innerHTML = isPass ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.4 0-10-7-10-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8"/></svg>';
      });
    }
    bodyEl.querySelector('#authCheckTgBindBtn')?.addEventListener('click', async () => {
      const btn = bodyEl.querySelector('#authCheckTgBindBtn');
      if (btn) btn.innerHTML = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3.5 2" stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round"/></svg>...';
      const st = await checkServerTelegramBindStatus(false);
      if (st && st.bound) {
        showToast(` Telegram успешно связан (@${st.tgUsername || 'KlevProClubBot'})!`, 'good');
      } else {
        showToast('Пока не привязан. Нажмите «Связать с Telegram» ниже и нажмите Start в боте!', 'info');
      }
      renderAuthBody(bodyEl);
    });
    bodyEl.querySelector('#authBindTelegramBtn')?.addEventListener('click', async () => {
      const curIdent = _host.getCurrentFisherIdentity(store.getState());
      if (!curIdent.isRegistered || curIdent.isTemporaryReserve) {
        showToast(' Сначала зарегистрируйте логин и пароль выше, чтобы получить постоянный ID, а затем свяжите его с Telegram!', 'warn');
        return;
      }
      await syncCurrentProfileToCloudIfLoggedIn();
      openBotChatInTelegram(curIdent.fisherId);
    });
    bodyEl.querySelector('#authLogoutBtn')?.addEventListener('click', () => {
      const tempFid = logoutCurrentFisherAccount();
      showToast(` Вы вышли из профиля. Назначен временный резервный ID ${tempFid}`, 'info');
      renderAuthBody(bodyEl);
    });
    bodyEl.querySelector('#authOpenUserAgreementBtn')?.addEventListener('click', () => {
      openUserAgreementModal({ requireVerification: false });
    });
    bodyEl.querySelector('#authGrantGeoConsentBtn')?.addEventListener('click', () => {
      ensureGeoDistributionConsent('передачи геоданных в Круг, Экипаж и Чаты', () => {
        renderAuthBody(bodyEl);
      });
    });
    bodyEl.querySelector('#authRevokeGeoConsentBtn')?.addEventListener('click', () => {
      revokeGeoDistributionConsentAndPurge(() => renderAuthBody(bodyEl));
    });
    bodyEl.querySelector('#authDeleteAccountFullBtn')?.addEventListener('click', () => {
      openDeleteUserAccountConfirmModal(() => renderAuthBody(bodyEl));
    });
    bodyEl.querySelector('#authPickMapPointBtn')?.addEventListener('click', () => {
      _host._explicitMapPointChosenForReg = true;
      closeModal();
      router.navigate('geo');
      showToast(' Выберите свою точку или водоём на карте, затем откройте «Вход и ID» для завершения регистрации', 'info');
    });
    const executeAuthLoginOrRegister = async (rawLogin, rawPin, chosenRegOverride = '') => {
      const saveBtn = bodyEl.querySelector('#authSaveBtn');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = 'Синхронизация с сервером...';
      }
      const res = await authenticateAndSyncAccount(rawLogin, rawPin, 'login', chosenRegOverride);
      if (!res.ok) {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = 'Войти / Зарегистрировать ID';
        }
        showToast(` ${res.error || 'Ошибка входа'}`, 'bad');
        return;
      }
      _host._explicitMapPointChosenForReg = false;
      await copyFisherIdToClipboard(res.fisherId, res.isOwner ? 'Ваш ID Владельца' : 'Ваш постоянный ID рыбака');
      syncMobileGuestDomState(store.getState());
      if (res.isOwner) {
        showToast(`Добро пожаловать, ${res.login}! Консоль Супер-Админа активирована и сохранена.`, 'good');
        closeModal();
        router.navigate('admin');
        renderAdminSection();
        fetchSuperAdminDashboardData(true);
        return;
      } else {
        showToast(`Постоянный ID ${res.fisherId} закреплён за логином «${res.login}» на всех устройствах!`, 'good');
      }
      renderAuthBody(bodyEl);
      const guideAlreadySeen = typeof localStorage !== 'undefined' && localStorage.getItem(ONBOARDING_GUIDE_SEEN_KEY) === '1';
      if (!guideAlreadySeen && !isAdminContourActive()) {
        setTimeout(() => {
          openWelcomeOnboardingGuideModal(false);
        }, 220);
      }
    };
    const proceedWithAgreementAndAuth = async (rawLogin, rawPin, chosenRegOverride = '') => {
      const isOwnerTry = isLoginOwnerMatch(rawLogin) || isOwnerFisherId(rawLogin);
      if (!ident.isRegistered && !isOwnerTry && !isUserAgreementAccepted()) {
        openUserAgreementModal({
          requireVerification: true,
          onAccepted: () => {
            openModal('Регистрация, Вход и Постоянный ID', '<div id="authModalMount"></div>', (bEl) => {
              renderAuthBody(bEl);
              executeAuthLoginOrRegister(rawLogin, rawPin, chosenRegOverride);
            }, true, { onBack: backFn, centered: false });
          }
        });
        return;
      }
      await executeAuthLoginOrRegister(rawLogin, rawPin, chosenRegOverride);
    };
    bodyEl.querySelector('#authSaveBtn')?.addEventListener('click', async () => {
      const rawLogin = (bodyEl.querySelector('#authCallsignInput')?.value || '').trim();
      const rawPin = (bodyEl.querySelector('#authPinInput')?.value || '').trim();
      const chosenRegionCode = (bodyEl.querySelector('#authOptionalRegionSelect')?.value || '').trim();
      const prevUp = store.getState().userProfile || {};
      if (!rawPin && ident.isRegistered && (prevUp.pinHash || prevUp.authTokenHash || ident.isOwner)) {
        const synced = await syncCurrentProfileToCloudIfLoggedIn();
        await copyFisherIdToClipboard(ident.fisherId, ident.isOwner ? 'Ваш ID Владельца' : 'Ваш постоянный ID рыбака');
        if (synced) {
          showToast(`Профиль ${ident.fisherId} синхронизирован`, 'good');
        } else {
          showToast(`Не удалось синхронизировать профиль ${ident.fisherId} с сервером. Проверьте подключение.`, 'warn');
        }
        renderAuthBody(bodyEl);
        return;
      }
      if (!rawLogin || rawPin.length < 3) {
        showToast('Введите логин и пароль (минимум 3 символа)', 'warn');
        return;
      }
      const isOwnerTryPre = isLoginOwnerMatch(rawLogin) || isOwnerFisherId(rawLogin);
      if (!isOwnerTryPre) {
        const anonSaveChk = isAnonymousCallsignValid(rawLogin);
        if (!anonSaveChk.ok) {
          showToast(` ${anonSaveChk.error}`, 'bad');
          return;
        }
      }
      if (!ident.isRegistered && !isOwnerTryPre && !chosenRegionCode && !_host._explicitMapPointChosenForReg && !/^FP_/i.test(rawLogin)) {
        let isNewAccount = true;
        try {
          const devId = storage.getDeviceId ? storage.getDeviceId() : '';
          const chkRes = await workerFetch(`/auth/check-login?login=${encodeURIComponent(rawLogin)}&deviceId=${encodeURIComponent(devId)}`, { method: 'GET' }, 3200, 0);
          if (chkRes && chkRes.ok) {
            const chkData = await chkRes.json();
            if (chkData && chkData.available === false && !chkData.isMine) {
              isNewAccount = false;
            }
          }
        } catch (e) {}
        if (isNewAccount) {
          const curState = store.getState();
          const autoRegCode = _host.resolveRussianRegionCode(curState);
          const autoRegName = _host.getRegionNameByCode(autoRegCode);
          const curSpotName = (curState.locLabel && !String(curState.locLabel).includes('определяется')) ? curState.locLabel : (autoRegName || 'Регион РФ');
          const confirmHtml = `
            <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);line-height:1.48;">
              <div style="padding:12px;background:rgba(245,158,11,0.12);border:1.5px solid var(--warn);border-radius:var(--r-sm);">
                <div style="font-weight:900;color:var(--warn);font-size:14px;margin-bottom:6px;">
                  Подтверждение региональной группы
                </div>
                <div style="color:var(--text);font-size:13.5px;font-weight:700;">
                  Вы уверены, что хотите остаться в этой региональной группе: <span style="color:var(--accent);">[${autoRegCode} — ${escapeHtml(autoRegName)}]</span>?
                </div>
                <div style="font-size:11.5px;color:var(--muted);margin-top:6px;">
                  Текущая точка на карте: <b>${escapeHtml(curSpotName)}</b>. Вы не выбрали регион вручную из списка при регистрации — на основе группы <b>[${autoRegCode}]</b> вам будет присвоен постоянный ID формата <code>FP_${autoRegCode}AAA001</code> и сохранена запись в базе данных.
                </div>
              </div>
            </div>
          `;
          const regFooterHtml = `
            <button type="button" class="btn" id="regConfirmChangeBtn" data-modal-close style="min-height:44px;font-weight:800;border-color:var(--accent);color:var(--accent);">Выбрать другой</button>
            <button type="button" class="btn btn-good" id="regConfirmStayBtn" data-modal-close style="min-height:44px;font-weight:900;">Остаться [${autoRegCode}]</button>
          `;
          openModal('Подтверждение региональной группы', confirmHtml, (cBody, cFooter) => {
            (cFooter?.querySelector('#regConfirmStayBtn') || cBody.querySelector('#regConfirmStayBtn'))?.addEventListener('click', () => {
              openModal('Регистрация, Вход и Постоянный ID', '<div id="authModalMount"></div>', (bEl) => {
                renderAuthBody(bEl);
                const lInp = bEl.querySelector('#authCallsignInput');
                const pInp = bEl.querySelector('#authPinInput');
                if (lInp) lInp.value = rawLogin;
                if (pInp) pInp.value = rawPin;
                proceedWithAgreementAndAuth(rawLogin, rawPin, autoRegCode);
              }, true, { onBack: backFn, centered: false });
            });
            (cFooter?.querySelector('#regConfirmChangeBtn') || cBody.querySelector('#regConfirmChangeBtn'))?.addEventListener('click', () => {
              openModal('Регистрация, Вход и Постоянный ID', '<div id="authModalMount"></div>', (bEl) => {
                renderAuthBody(bEl);
                const lInp = bEl.querySelector('#authCallsignInput');
                const pInp = bEl.querySelector('#authPinInput');
                const rSel = bEl.querySelector('#authOptionalRegionSelect');
                if (lInp) lInp.value = rawLogin;
                if (pInp) pInp.value = rawPin;
                if (rSel) {
                  rSel.focus();
                  rSel.style.boxShadow = '0 0 0 2px var(--accent)';
                }
                showToast(' Выберите ваш регион в выпадающем списке или нажмите « Точка на карте»', 'info');
              }, true, { onBack: backFn, centered: false });
            });
          }, true, { footerHtml: regFooterHtml });
          return;
        }
      }
      await proceedWithAgreementAndAuth(rawLogin, rawPin, chosenRegionCode);
    });
    bodyEl.querySelector('#backupExportBtn')?.addEventListener('click', () => {
      const backup = storage.exportFullProfileBackup(store.getState());
      const fname = `klev-pro-profile-${ident.fisherId}-${new Date().toISOString().slice(0, 10)}.json`;
      downloadFileCrossPlatform(fname, JSON.stringify(backup, null, 2), 'application/json;charset=utf-8');
      showToast(` Резервная копия профиля сохранена: ${fname}`, 'good');
    });
    const fileInp = bodyEl.querySelector('#backupImportFileInput');
    if (fileInp) {
      fileInp.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = safeJsonParse(text);
          const ok = await storage.importFullProfileBackup(parsed);
          if (ok) {
            if (parsed.userProfile) store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: parsed.userProfile });
            if (Array.isArray(parsed.savedSpots)) store.dispatch({ type: 'SET_SAVED_SPOTS', payload: parsed.savedSpots });
            if (Array.isArray(parsed.catches)) store.dispatch({ type: 'SET_CATCHES', payload: parsed.catches });
            if (Array.isArray(parsed.circleItems)) store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: parsed.circleItems });
            if (Array.isArray(parsed.chatMessages)) store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: parsed.chatMessages });
            showToast(' Профиль, точки и чаты успешно восстановлены!', 'good');
            closeModal();
          } else {
            showToast(' Неверный формат файла резервной копии', 'bad');
          }
        } catch (err) {
          showToast(' Ошибка чтения файла резервной копии', 'bad');
        }
      });
    }
  }
  openModal('Регистрация, Вход и Постоянный ID', '<div id="authModalMount"></div>', (bodyEl) => {
    renderAuthBody(bodyEl);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const onVipMigrated = () => {
        if (!bodyEl || !bodyEl.isConnected) {
          window.removeEventListener('klev:vip-id-migrated', onVipMigrated);
          return;
        }
        renderAuthBody(bodyEl);
      };
      window.addEventListener('klev:vip-id-migrated', onVipMigrated);
    }
  }, true, { onBack: backFn, centered: false });
}
