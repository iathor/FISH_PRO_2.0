/**
 * @file admin.ui.js
 * @description Рендеринг консоли Супер-Админа (#secAdmin), аккордеоны, скролл-трекинг и модалка VIP.
 */
import { safeModuleRun } from '../../core/events.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { APP_VERSION, APP_BUILD_NUMBER, APP_REVISION, APP_DISPLAY_VERSION, APP_VERSION_CODE, CURRENT_RELEASE_INFO } from '../../core/config.js?v=2.9.2-r286';
import {
  BROADCAST_TEXT_SINCE_250,
  BROADCAST_TEXT_SINCE_280,
  RELEASE_NOTES_HISTORY,
  DEFAULT_APK_GITHUB_URL,
  getDifferentialReleaseNotes
} from '../../data/release-notes.js?v=2.9.2-r286';
import { openDifferentialUpdatePreviewModal } from '../../core/updater.js?v=2.9.2-r286';
import {
  escapeHtml,
  showToast,
  openModal,
  closeModal,
  openConfirmDeleteModal,
  openUserAgreementModal,
  downloadFileCrossPlatform,
  saveRemotePolicyToClientEnv,
  parsePolicySectionsFromEditableText,
  formatPolicySectionsToEditableText,
  DEFAULT_POLICY_SECTIONS
} from '../../ui/components.js?v=2.9.2-r286';
import { RELAY_WORKER_URL, getTelegramUser, openBotChatInTelegram } from '../../core/telegram.js?v=2.9.2-r286';
import { RUSSIA_CITIES, RUSSIA_WATERS } from '../../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { BASIN_CONFIGS, detectBasinByCoords } from '../../data/basins.js?v=2.9.2-r286';
import {
  OWNER_BOUND_FISHER_ID,
  OWNER_SECONDARY_FISHER_ID,
  getSavedAdminCredentials,
  saveAdminCredentialsToStorage,
  isAdminContourActive,
  getActiveAdminToken,
  isOwnerAdmin,
  isOwnerFisherId,
  getServerAdminSessionToken
} from './admin.auth.js?v=2.9.2-r286';
import {
  DB_GATEWAY_CATALOG,
  DEFAULT_ADMIN_IDS,
  ADMIN_LOCAL_POLICY_STATE_KEY,
  appendIncomingChatMessage,
  authenticateAndSyncAccount,
  deleteCircleItemFromServer,
  fetchSuperAdminDashboardData,
  getAdminRuntimeSnapshot,
  patchAdminRuntimeSnapshot,
  getAdminWhitelistEntries,
  getCanonicalDmChannelId,
  getCurrentFisherIdentity,
  getCustomDbRelayBridgeUrl,
  getEffectiveBetaGateConfig,
  getEffectiveBetaTestersList,
  getEffectiveGatewayCatalog,
  getLastActiveDbGatewayLabel,
  getPinnedDbGatewayKind,
  getRemovedBetaTestersSet,
  isCircleItemMine,
  isCurrentUserBetaTester,
  isTemporaryReserveId,
  mountFullScreenChatOverlayPortal,
  normalizeFisherId,
  openFullServerWebConsoleModal,
  pushBetaRegistryToCloudRelay,
  render,
  renderChatsSection,
  resolveLatestAdminPolicyState,
  resolveRussianRegionCode,
  runAdminGatewayDatabaseDiagnostics,
  saveLocalBetaGateConfig,
  saveLocalBetaTestersList,
  saveRemovedBetaTestersSet,
  getChatUiState,
  setChatUiState,
  setCustomDbRelayBridgeUrl,
  setPinnedDbGatewayKind,
  switchAdminWorkspaceTab,
  syncAdminWhitelistWithCloud,
  syncCurrentProfileToCloudIfLoggedIn,
  workerFetch
} from '../circle/circle.module.js?v=2.9.2-r286';

import {
  ADMIN_CUR_VERSION,
  ADMIN_CUR_REVISION,
  ADMIN_CUR_DISPLAY_VERSION,
  ADMIN_CUR_BUILD_NUM,
  ADMIN_CUR_VERSION_CODE,
  ADMIN_DEFAULT_APK_URL,
  SECURITY_AUDIT_LOCAL_KEY,
  getAdminSecurityFactorFilter,
  getIsSyncingMeteoinfoD1,
  getD1UploadProgressState,
  formatBetaAddedAt,
  getMergedSecurityAuditReport,
  getEffectiveD1DatabaseStatus,
  getEffectiveMeteoinfoD1Status
} from './admin.security-d1.js?v=2.9.2-r286';
import {
  getAdminUgcReportsCache,
  getAdminUgcReportsState,
  deduplicateActiveUgcReports,
  fetchAdminUgcReports,
  renderAdminUgcReportsPanelHtml
} from './admin.ugc.js?v=2.9.2-r286';

let _host = {
  bindAdminSectionEvents: () => {},
};
export function bindAdminUiHost(hostObj = {}) {
  _host = { ..._host, ...hostObj };
}

export function getAdminSearchFilter() { return _adminSearchFilter; }
export function setAdminSearchFilter(v) { _adminSearchFilter = String(v || ''); }
export function getAdminReleaseBroadcastPreset() { return _adminReleaseBroadcastPreset; }
export function setAdminReleaseBroadcastPreset(v) { _adminReleaseBroadcastPreset = String(v || 'since250'); }
export function getAdminReleaseBroadcastText() { return _adminReleaseBroadcastText; }
export function setAdminReleaseBroadcastText(v) { _adminReleaseBroadcastText = String(v || ''); }
export function getAdminReleaseBroadcastApkUrl() { return _adminReleaseBroadcastApkUrl; }
export function setAdminReleaseBroadcastApkUrl(v) { _adminReleaseBroadcastApkUrl = String(v || ''); }
export function getAdminReleaseBroadcastOnlyOutdated() { return _adminReleaseBroadcastOnlyOutdated; }
export function setAdminReleaseBroadcastOnlyOutdated(v) { _adminReleaseBroadcastOnlyOutdated = Boolean(v); }
export function getAdminReleaseBroadcastExcludeDesktop() { return _adminReleaseBroadcastExcludeDesktop; }
export function setAdminReleaseBroadcastExcludeDesktop(v) { _adminReleaseBroadcastExcludeDesktop = Boolean(v); }
export function getAdminReleaseBroadcastDiffAppend() { return _adminReleaseBroadcastDiffAppend; }
export function setAdminReleaseBroadcastDiffAppend(v) { _adminReleaseBroadcastDiffAppend = Boolean(v); }
export function getAdminReleaseBroadcastSending() { return _adminReleaseBroadcastSending; }
export function setAdminReleaseBroadcastSending(v) { _adminReleaseBroadcastSending = Boolean(v); }


let _adminReleaseBroadcastPreset = 'since250';
let _adminReleaseBroadcastText = BROADCAST_TEXT_SINCE_250;
let _adminReleaseBroadcastApkUrl = ADMIN_DEFAULT_APK_URL;

let _adminReleaseBroadcastOnlyOutdated = true;
let _adminReleaseBroadcastExcludeDesktop = true;
let _adminReleaseBroadcastDiffAppend = true;
let _adminReleaseBroadcastSending = false;

let _adminSearchFilter = '';
export const ADMIN_COLLAPSED_BLOCKS_KEY = 'klev_pro_admin_collapsed_v2';

export function openVipActionModal(opts = {}) {
  const {
    title = 'Управление VIP',
    subtitle = '',
    vipId = '',
    plan = 'month',
    wantBeta = true,
    adminNote = '',
    showVipId = true,
    showPlan = true,
    showBeta = true,
    showNote = true,
    noteLabel = 'Комментарий (необязательно)',
    notePlaceholder = 'Заметка администратора',
    confirmText = 'Сохранить',
    confirmBtnClass = 'btn-good',
    onConfirm = null
  } = opts;
  const safePlan = (plan === 'year' || plan === 'forever') ? plan : 'month';
  const bodyHtml = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${subtitle ? `<div style="font-size:12px;line-height:1.45;color:var(--muted);padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">${escapeHtml(subtitle)}</div>` : ''}
      ${showVipId ? `
        <div style="display:flex;flex-direction:column;gap:4px;">
          <label for="admVipModalIdInput" style="font-size:11px;font-weight:800;color:var(--muted);">КРАСИВЫЙ VIP ID:</label>
          <input type="text" id="admVipModalIdInput" class="input" value="${escapeHtml(vipId)}" placeholder="FP_89VIP007" style="width:100%;min-height:42px;font-family:monospace;font-size:13.5px;font-weight:900;text-transform:uppercase;">
        </div>
      ` : ''}
      ${showPlan ? `
        <div style="display:flex;flex-direction:column;gap:4px;">
          <label for="admVipModalPlanSelect" style="font-size:11px;font-weight:800;color:var(--muted);">ТАРИФ / СРОК:</label>
          <select id="admVipModalPlanSelect" class="input" style="width:100%;min-height:42px;font-size:13px;font-weight:800;">
            <option value="month" ${safePlan === 'month' ? 'selected' : ''}>Месяц (month)</option>
            <option value="year" ${safePlan === 'year' ? 'selected' : ''}>Год (year)</option>
            <option value="forever" ${safePlan === 'forever' ? 'selected' : ''}>Навсегда (forever)</option>
          </select>
        </div>
      ` : ''}
      ${showBeta ? `
        <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;font-weight:800;cursor:pointer;padding:9px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <span style="min-width:0;flex:1;">Доступ к бета-тесту (навсегда)</span>
          <span class="klev-switch"><input type="checkbox" id="admVipModalBetaChk" ${wantBeta ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
        </label>
      ` : ''}
      ${showNote ? `
        <div style="display:flex;flex-direction:column;gap:4px;">
          <label for="admVipModalNoteInput" style="font-size:11px;font-weight:800;color:var(--muted);">${escapeHtml(noteLabel.toUpperCase())}:</label>
          <input type="text" id="admVipModalNoteInput" class="input" value="${escapeHtml(adminNote)}" placeholder="${escapeHtml(notePlaceholder)}" style="width:100%;min-height:40px;font-size:12.5px;">
        </div>
      ` : ''}
    </div>
  `;
  const footerHtml = `
    <button type="button" class="btn" id="admVipModalCancelBtn" data-modal-close style="min-width:0;min-height:44px;width:100%;font-weight:800;justify-content:center;">Отмена</button>
    <button type="button" class="btn ${confirmBtnClass}" id="admVipModalConfirmBtn" style="min-width:0;min-height:44px;width:100%;font-weight:900;justify-content:center;">${escapeHtml(confirmText)}</button>
  `;
  openModal(title, bodyHtml, (bodyEl, footerEl) => {
    const confirmBtn = footerEl?.querySelector('#admVipModalConfirmBtn');
    const idInp = bodyEl?.querySelector('#admVipModalIdInput');
    const planSel = bodyEl?.querySelector('#admVipModalPlanSelect');
    const betaChk = bodyEl?.querySelector('#admVipModalBetaChk');
    const noteInp = bodyEl?.querySelector('#admVipModalNoteInput');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const desiredVipId = idInp ? String(idInp.value || '').trim().toUpperCase() : String(vipId || '').trim().toUpperCase();
        if (showVipId && !desiredVipId) {
          showToast('Укажите VIP ID', 'warn');
          if (idInp) idInp.focus();
          return;
        }
        const selectedPlan = planSel ? String(planSel.value || 'month').trim().toLowerCase() : safePlan;
        const betaVal = betaChk ? Boolean(betaChk.checked) : Boolean(wantBeta);
        const noteVal = noteInp ? String(noteInp.value || '').trim() : String(adminNote || '').trim();
        closeModal();
        if (typeof onConfirm === 'function') {
          onConfirm({
            desiredVipId,
            plan: selectedPlan,
            wantBeta: betaVal,
            adminNote: noteVal
          });
        }
      });
    }
  }, true, { footerHtml });
}

const _persistedAdminScrollMap = new Map();
let _lastAdminUserScrollOrTouchTs = 0;
let _adminDeferredRerenderTimer = null;

export function markAdminUserInteraction(ts = Date.now()) {
  _lastAdminUserScrollOrTouchTs = ts;
  if (typeof window !== 'undefined') {
    window.__KLEV_LAST_ADMIN_INTERACT_TS__ = ts;
  }
}

export function isAdminUserInteracting(windowMs = 3000) {
  if (typeof document !== 'undefined' && document.activeElement) {
    const ae = document.activeElement;
    const tag = String(ae.tagName || '').toUpperCase();
    if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && ae.closest && ae.closest('#secAdmin')) {
      return true;
    }
  }
  const winTs = (typeof window !== 'undefined' && Number(window.__KLEV_LAST_ADMIN_INTERACT_TS__)) || 0;
  const lastTs = Math.max(_lastAdminUserScrollOrTouchTs, winTs);
  return lastTs > 0 && (Date.now() - lastTs) < windowMs;
}

export function scheduleDeferredAdminSectionRender(customContainer = null, delayMs = 3100) {
  if (_adminDeferredRerenderTimer) clearTimeout(_adminDeferredRerenderTimer);
  _adminDeferredRerenderTimer = setTimeout(() => {
    _adminDeferredRerenderTimer = null;
    if (isAdminUserInteracting(2500)) {
      scheduleDeferredAdminSectionRender(customContainer, 1500);
      return;
    }
    renderAdminSection(customContainer);
  }, delayMs);
}

export function bindAdminScrollAndTouchTracking(container) {
  if (!container || container._klevAdminScrollTrackingBound) return;
  container._klevAdminScrollTrackingBound = true;
  const onInteract = () => {
    markAdminUserInteraction(Date.now());
  };
  const onCaptureScroll = (ev) => {
    markAdminUserInteraction(Date.now());
    const t = ev && ev.target;
    if (t && typeof t.getAttribute === 'function') {
      const boxKey = t.getAttribute('data-adm-scroll-box');
      if (boxKey) {
        _persistedAdminScrollMap.set(boxKey, {
          top: Number(t.scrollTop) || 0,
          left: Number(t.scrollLeft) || 0
        });
      }
    }
  };
  try {
    container.addEventListener('touchstart', onInteract, { capture: true, passive: true });
    container.addEventListener('touchmove', onInteract, { capture: true, passive: true });
    container.addEventListener('wheel', onInteract, { capture: true, passive: true });
    container.addEventListener('scroll', onCaptureScroll, { capture: true, passive: true });
  } catch (_e) {
    container.addEventListener('touchstart', onInteract, true);
    container.addEventListener('touchmove', onInteract, true);
    container.addEventListener('wheel', onInteract, true);
    container.addEventListener('scroll', onCaptureScroll, true);
  }
}

export function captureAdminScrollPositions(container) {
  const savedScrollMap = new Map();
  if (!container) return { savedScrollMap, savedWinY: 0, savedContainerTop: 0, savedContainerLeft: 0 };
  const savedWinY = (typeof window !== 'undefined' && Number.isFinite(window.scrollY)) ? window.scrollY : 0;
  const savedContainerTop = Number(container.scrollTop) || 0;
  const savedContainerLeft = Number(container.scrollLeft) || 0;
  container.querySelectorAll('[data-adm-scroll-box]').forEach(el => {
    const key = el.getAttribute('data-adm-scroll-box');
    if (!key) return;
    const pos = {
      top: Number(el.scrollTop) || 0,
      left: Number(el.scrollLeft) || 0
    };
    savedScrollMap.set(key, pos);
    const isVisible = (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects?.().length > 0 || pos.top > 0 || pos.left > 0);
    if (isVisible) {
      _persistedAdminScrollMap.set(key, pos);
    }
  });
  return { savedScrollMap, savedWinY, savedContainerTop, savedContainerLeft };
}

export function restoreAdminScrollPositions(container, snapshot) {
  if (!container || !snapshot) return;
  const { savedScrollMap, savedWinY, savedContainerTop, savedContainerLeft } = snapshot;
  const applyScrolls = () => {
    container.querySelectorAll('[data-adm-scroll-box]').forEach(el => {
      const key = el.getAttribute('data-adm-scroll-box');
      if (!key) return;
      const pos = (savedScrollMap && savedScrollMap.get(key)) || _persistedAdminScrollMap.get(key);
      if (pos) {
        if (Number.isFinite(pos.top)) el.scrollTop = pos.top;
        if (Number.isFinite(pos.left)) el.scrollLeft = pos.left;
      }
    });
    if (Number.isFinite(savedContainerTop) && savedContainerTop > 0) {
      container.scrollTop = savedContainerTop;
    }
    if (Number.isFinite(savedContainerLeft) && savedContainerLeft > 0) {
      container.scrollLeft = savedContainerLeft;
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function' && Number.isFinite(savedWinY)) {
      if (Math.abs((window.scrollY || 0) - savedWinY) > 1) {
        try {
          window.scrollTo(window.scrollX || 0, savedWinY);
        } catch (_e) {}
      }
    }
  };
  applyScrolls();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      applyScrolls();
    });
  }
}


let _adminCollapsedSet = null;
export function setAdminCollapsedSet(v) { _adminCollapsedSet = v; }
export function getAdminCollapsedSet() {
  if (_adminCollapsedSet) return _adminCollapsedSet;
  const defaults = ['adm_blk_gateways', 'adm_blk_regions', 'adm_blk_mods', 'adm_blk_errors'];
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ADMIN_COLLAPSED_BLOCKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          _adminCollapsedSet = new Set(parsed);
          return _adminCollapsedSet;
        }
      }
    }
  } catch (e) {}
  _adminCollapsedSet = new Set(defaults);
  return _adminCollapsedSet;
}

export function toggleAdminBlockCollapsed(blockId) {
  if (!blockId) return;
  const set = getAdminCollapsedSet();
  if (set.has(blockId)) set.delete(blockId);
  else set.add(blockId);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADMIN_COLLAPSED_BLOCKS_KEY, JSON.stringify(Array.from(set)));
    }
  } catch (e) {}
}

export function renderAdminAccordionCard({ id, title, badgeHtml = '', borderColor = 'var(--border)', bg = 'var(--card)', bodyHtml = '' }) {
  const isCollapsed = getAdminCollapsedSet().has(id);
  return `
    <div class="card" id="card_${id}" style="border-radius:18px;border:1.5px solid ${borderColor};background:${bg};padding:12px 14px;display:flex;flex-direction:column;gap:${isCollapsed ? '0' : '10px'};">
      <div data-adm-collapse-toggle="${id}" role="button" tabindex="0" style="display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer;user-select:none;min-height:28px;">
        <div style="font-size:14px;font-weight:800;color:var(--text);line-height:1.25;flex:1;min-width:0;">${title}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          ${badgeHtml}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style="flex-shrink:0;color:var(--accent);transform:rotate(${isCollapsed ? '0deg' : '180deg'});transition:transform 0.2s ease;">
            <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
      </div>
      <div id="body_${id}" style="display:${isCollapsed ? 'none' : 'flex'};flex-direction:column;gap:10px;padding-top:${isCollapsed ? '0' : '10px'};border-top:${isCollapsed ? 'none' : '1px solid var(--border)'};">
        ${bodyHtml}
      </div>
    </div>
  `;
}

export function renderAdminSection(customContainer = null) {
  if (!isAdminContourActive()) return;
  const container = customContainer || (typeof document !== 'undefined' ? document.getElementById('secAdmin') : null);
  if (!container) return;
  bindAdminScrollAndTouchTracking(container);
  const scrollSnapshot = captureAdminScrollPositions(container);
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);

  // Sync top header bar active tab buttons
  if (typeof document !== 'undefined') {
    document.querySelectorAll('[data-adm-workspace-tab]').forEach(btn => {
      const isAct = btn.getAttribute('data-adm-workspace-tab') === getAdminRuntimeSnapshot().activeAdminSubTab;
      btn.classList.toggle('active', isAct);
      btn.classList.toggle('btn-accent', isAct);
    });
  }

  if (!ident.isOwner) {
    const savedCreds = getSavedAdminCredentials();
    const prefLogin = savedCreds?.login || 'iAthor';
    const prefPass = '';
    container.innerHTML = `
      <div class="card" style="max-width:480px;margin:16px auto;border:2px solid var(--accent);padding:18px;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--border);padding-bottom:10px;">
          <svg class="k-ico" style="color:var(--warn);width:26px;height:26px;flex-shrink:0;" viewBox="0 0 24 24" fill="none"><path d="M3 18h18l-2-11-5 4-2-6-2 6-5-4-2 11z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg>
          <div>
            <div style="font-size:var(--fs-md);font-weight:900;color:var(--accent);">Вход в «Клёв ПРО Админ»</div>
            <div style="font-size:11.5px;color:var(--muted);">Введите логин и мастер-пароль Владельца (сохраняются на устройстве)</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <label for="admDirectLoginInput" style="font-size:11.5px;font-weight:800;color:var(--muted);">ЛОГИН ВЛАДЕЛЬЦА:</label>
          <input type="text" id="admDirectLoginInput" class="input" value="${escapeHtml(prefLogin)}" placeholder="iAthor" style="min-height:42px;font-weight:800;">
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <label for="admDirectPassInput" style="font-size:11.5px;font-weight:800;color:var(--muted);">СЕРВЕРНЫЙ МАСТЕР-ПАРОЛЬ (ADMIN_SECRET_PASSWORD):</label>
          <input type="password" id="admDirectPassInput" class="input" value="${escapeHtml(prefPass)}" placeholder="Введите мастер-пароль..." style="min-height:42px;font-weight:800;">
        </div>
        <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;cursor:pointer;padding:8px 10px;background:rgba(16,185,129,0.08);border:1px solid var(--border);border-radius:8px;">
          <span style="min-width:0;flex:1;"><b>Сохранить логин и пароль в памяти приложения</b> (вход без повторного запроса)</span>
          <span class="klev-switch"><input type="checkbox" id="admDirectRememberChk" checked><span class="klev-switch-slider"></span></span>
        </label>
        <button type="button" class="btn btn-good" id="admDirectSignInSubmitBtn" style="width:100%;min-height:44px;font-size:14px;font-weight:900;justify-content:center;">
          Войти в консоль Супер-Админа
        </button>
      </div>
    `;
    const doDirectSignIn = async () => {
      const lVal = (container.querySelector('#admDirectLoginInput')?.value || 'iAthor').trim();
      const pVal = (container.querySelector('#admDirectPassInput')?.value || '').trim();
      const remChk = Boolean(container.querySelector('#admDirectRememberChk')?.checked);
      const btn = container.querySelector('#admDirectSignInSubmitBtn');
      if (!pVal || pVal.length < 4) {
        showToast('Введите серверный мастер-пароль Владельца', 'warn');
        return;
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Проверка на сервере...';
      }
      const res = await authenticateAndSyncAccount(lVal, pVal, 'login', '89');
      if (!res.ok) {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Войти в консоль Супер-Админа';
        }
        showToast(res.error || 'Неверный мастер-пароль', 'bad');
        return;
      }
      if (remChk) {
        saveAdminCredentialsToStorage({
          login: lVal,
          adminSessionToken: getServerAdminSessionToken() || store.getState()?.userProfile?.adminSessionToken || ''
        });
      }
      showToast('Вход выполнен! Данные входа сохранены.', 'good');
      renderAdminSection(container);
      fetchSuperAdminDashboardData(true);
    };
    container.querySelector('#admDirectSignInSubmitBtn')?.addEventListener('click', doDirectSignIn);
    container.querySelector('#admDirectPassInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doDirectSignIn();
      }
    });
    if (prefPass && prefPass.length >= 6 && !getAdminRuntimeSnapshot().authRequestInFlight) {
      setTimeout(() => {
        if (!isOwnerAdmin()) doDirectSignIn();
      }, 150);
    }
    return;
  }

  if ((!getAdminRuntimeSnapshot().adminDashboardCache || (Date.now() - getAdminRuntimeSnapshot().lastAdminDashboardFetchTs > 30000)) && !getAdminRuntimeSnapshot().adminDashboardLoading && !getAdminRuntimeSnapshot().dbGatewayDiagRunning) {
    fetchSuperAdminDashboardData(false);
  }
  const _ugcStNow = getAdminUgcReportsState();
  if ((Date.now() - _ugcStNow.lastFetchTs > 30000) && !_ugcStNow.loading) {
    fetchAdminUgcReports(false);
  }
  const db = getAdminRuntimeSnapshot().adminDashboardCache || {};
  const users = Array.isArray(db.users) ? db.users : [];
  const srvPoints = Array.isArray(db.points) ? db.points : (s.circleItems || []);
  const counters = db.counters || {};
  const reserveCounters = db.reserveCounters || {};
  const now = Date.now();
  const permanentUsers = users.filter(u => u && !isTemporaryReserveId(u.fisherId));
  const reserveUsers = users.filter(u => u && isTemporaryReserveId(u.fisherId));
  const tgBoundUsers = users.filter(u => u && (u.tgId || u.tgUsername));
  const active24h = users.filter(u => u && (now - (u.lastSeen || 0)) < 86400000).length;
  const active7d = users.filter(u => u && (now - (u.lastSeen || 0)) < 7 * 86400000).length;
  const apkCount = users.filter(u => String(u?.platform || '').toUpperCase().includes('APK')).length;
  const iosCount = users.filter(u => String(u?.platform || '').toUpperCase().includes('IOS')).length;
  const tgCount = users.filter(u => String(u?.platform || '').toUpperCase().includes('TG')).length;
  const webCount = Math.max(0, users.length - apkCount - iosCount - tgCount);

  const regStats = {};
  for (const u of users) {
    const rc = u.regionCode || 'РФ';
    if (!regStats[rc]) regStats[rc] = { perm: 0, rz: 0 };
    if (isTemporaryReserveId(u.fisherId)) regStats[rc].rz++;
    else regStats[rc].perm++;
  }
  const allRegs = Array.from(new Set([...Object.keys(regStats), '89']))
    .filter(rc => rc === '89' || (regStats[rc] && (regStats[rc].perm > 0 || regStats[rc].rz > 0)))
    .sort();
  const adminList = getAdminWhitelistEntries(s);
  const showAllCrewsFlag = s.userProfile?.adminShowAllCrews !== false;
  const betaList = getEffectiveBetaTestersList(db);
  const betaIdsSet = new Set(betaList.map(b => String(b.id).toUpperCase()));
  const gateCfg = getEffectiveBetaGateConfig(db);
  const qNorm = (_adminSearchFilter || '').trim().toLowerCase();
  const filteredUsers = users.filter(u => {
    if (!qNorm) return true;
    const hay = `${u.fisherId || ''} ${u.login || ''} ${u.callsign || ''} ${u.tgUsername || ''} ${u.locLabel || ''} ${u.regionCode || ''} ${u.platform || ''}`.toLowerCase();
    return hay.includes(qNorm);
  });

  // Render strictly the active tab's collapsible blocks!
  let tabContentHtml = '';

  if (getAdminRuntimeSnapshot().activeAdminSubTab === 'dashboard') {
    // ВКЛАДКА 1: СЕРВЕР, D1 И ИИ GEMINI
    const summaryBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm ${ident.fisherId === OWNER_BOUND_FISHER_ID ? 'btn-good' : ''}" data-switch-owner-fid="${OWNER_BOUND_FISHER_ID}" style="min-height:38px;font-family:monospace;font-weight:900;justify-content:center;">
          ${ident.fisherId === OWNER_BOUND_FISHER_ID ? 'Активен: ' : 'Включить: '}${OWNER_BOUND_FISHER_ID}
        </button>
        <button type="button" class="btn btn-sm ${ident.fisherId === OWNER_SECONDARY_FISHER_ID ? 'btn-good' : ''}" data-switch-owner-fid="${OWNER_SECONDARY_FISHER_ID}" style="min-height:38px;font-family:monospace;font-weight:900;justify-content:center;">
          ${ident.fisherId === OWNER_SECONDARY_FISHER_ID ? 'Активен: ' : 'Включить: '}${OWNER_SECONDARY_FISHER_ID}
        </button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;text-align:center;">
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:18px;font-weight:900;color:var(--good);">${users.length}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">Всего ID в БД</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:18px;font-weight:900;color:var(--accent);">${permanentUsers.length}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">Постоянных ID</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:18px;font-weight:900;color:var(--warn);">${reserveUsers.length}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">Резервных RZ</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:16px;font-weight:900;color:var(--good);">${tgBoundUsers.length}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">В Telegram</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:16px;font-weight:900;color:var(--text);">${active24h} / ${active7d}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">Активны 24ч/7д</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:16px;font-weight:900;color:var(--accent);">${srvPoints.length}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">Точек на карте</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-accent" id="admRefreshServerBtn" style="min-height:42px;font-weight:900;justify-content:center;">
          ${getAdminRuntimeSnapshot().adminDashboardLoading ? 'Синхронизация с D1...' : 'Обновить базу D1'}
        </button>
        <button type="button" class="btn btn-sm" id="admOpenFullConsoleBtn" style="min-height:42px;font-weight:800;justify-content:center;">
          Табличная консоль D1
        </button>
        <button type="button" class="btn btn-sm" id="admExportUsersJsonBtn" style="min-height:40px;font-weight:800;justify-content:center;">
          Выгрузить базу (.JSON)
        </button>
        <button type="button" class="btn btn-sm" id="admExportUsersCsvBtn" style="min-height:40px;font-weight:800;justify-content:center;">
          Выгрузить таблицу (.CSV)
        </button>
        <button type="button" class="btn btn-sm btn-good" id="admOpenUpdateBroadcastBtn" style="grid-column:1 / -1;min-height:42px;font-weight:900;justify-content:center;">
          Рассылка информации по обновлению
        </button>
      </div>
    `;

    // Блок 1.1-Б: Рассылка информации по обновлению и контроль версий
    const latestRelObj = RELEASE_NOTES_HISTORY[0] || { version: ADMIN_CUR_VERSION, revision: ADMIN_CUR_REVISION, buildNumber: ADMIN_CUR_BUILD_NUM, changes: [] };
    const latestBuildNum = Number(latestRelObj.buildNumber) || ADMIN_CUR_BUILD_NUM;
    const latestRevLabel = String(APP_REVISION || latestRelObj.revision || ADMIN_CUR_REVISION);
    const latestDisplayLabel = ADMIN_CUR_DISPLAY_VERSION;
    const latestPresetText = [
      `Вышло обновление приложения Клёв ПРО 2.0 (версия ${latestDisplayLabel}).`,
      '',
      'Что нового в этом релизе:',
      ...(Array.isArray(latestRelObj.changes) ? latestRelObj.changes.map((c, idx) => `${idx + 1}. ${c}`) : []),
      '',
      `Скачать актуальный установочный файл APK (${latestDisplayLabel}): ${_adminReleaseBroadcastApkUrl || ADMIN_DEFAULT_APK_URL}`
    ].join('\n');

    const extractUserBuildNum = (u) => {
      const b = Number(u?.clientBuild || u?.buildNumber || 0);
      if (Number.isFinite(b) && b > 0) return b > 100000 ? (b % 1000) : b;
      const revStr = String(u?.clientRevision || u?.revision || u?.clientVersion || u?.appVersion || '');
      const m = revStr.match(/r(\d+)/i);
      if (m && m[1]) return parseInt(m[1], 10);
      return 0;
    };
    const isDesktopUserRecord = (u) => {
      const pl = String(u?.clientPlatform || u?.platform || '').toUpperCase();
      return pl.includes('DESKTOP');
    };
    const onLatestBuildCount = users.filter(u => u && extractUserBuildNum(u) >= latestBuildNum).length;
    const outdatedMobileUsersCount = users.filter(u => u && !isDesktopUserRecord(u) && extractUserBuildNum(u) < latestBuildNum).length;
    const tgBotUsersCount = tgBoundUsers.length;
    const apkPwaMobileWebCount = users.filter(u => u && !isDesktopUserRecord(u)).length;

    const releaseBroadcastBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;text-align:center;">
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--good);border-radius:8px;">
          <div style="font-size:17px;font-weight:900;color:var(--good);">${onLatestBuildCount}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">На актуальной сборке ${escapeHtml(latestRevLabel)}</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--warn);border-radius:8px;">
          <div style="font-size:17px;font-weight:900;color:var(--warn);">${outdatedMobileUsersCount}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">Устаревшие версии (кроме Desktop)</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--accent);border-radius:8px;">
          <div style="font-size:17px;font-weight:900;color:var(--accent);">${tgBotUsersCount}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">С Telegram-ботом</div>
        </div>
        <div style="padding:8px 6px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:17px;font-weight:900;color:var(--text);">${apkPwaMobileWebCount}</div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;">В APK / PWA / Mobile Web</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        <div style="font-size:11px;font-weight:800;color:var(--accent);">ШАБЛОН ТЕКСТА РАССЫЛКИ ОБНОВЛЕНИЯ:</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button type="button" class="btn btn-sm ${_adminReleaseBroadcastPreset === 'since250' ? 'btn-good' : ''}" data-adm-rel-preset="since250" style="min-height:38px;font-size:11px;font-weight:900;justify-content:center;">
            С версии 2.5.0 по ${escapeHtml(latestDisplayLabel)}
          </button>
          <button type="button" class="btn btn-sm ${_adminReleaseBroadcastPreset === 'since280' ? 'btn-good' : ''}" data-adm-rel-preset="since280" style="min-height:38px;font-size:11px;font-weight:900;justify-content:center;">
            С версии 2.8.0 по ${escapeHtml(latestDisplayLabel)}
          </button>
          <button type="button" class="btn btn-sm ${_adminReleaseBroadcastPreset === 'latest' ? 'btn-good' : ''}" data-adm-rel-preset="latest" style="min-height:38px;font-size:11px;font-weight:800;justify-content:center;">
            Текущий релиз ${escapeHtml(latestRevLabel)}
          </button>
          <button type="button" class="btn btn-sm ${_adminReleaseBroadcastPreset === 'custom' ? 'btn-good' : ''}" data-adm-rel-preset="custom" style="min-height:38px;font-size:11px;font-weight:800;justify-content:center;">
            Свой текст + дифф. блок
          </button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label for="admBroadcastMessageTextarea" style="font-size:10.5px;font-weight:800;color:var(--muted);">ТЕКСТ СООБЩЕНИЯ ДЛЯ ПОЛЬЗОВАТЕЛЕЙ (БЕЗ ТЕХНИЧЕСКИХ ТЕРМИНОВ И ЭМОДЗИ):</label>
        <textarea id="admBroadcastMessageTextarea" class="input" rows="8" style="width:100%;min-height:145px;font-size:11.5px;line-height:1.45;font-family:inherit;resize:vertical;">${escapeHtml(_adminReleaseBroadcastText || BROADCAST_TEXT_SINCE_250)}</textarea>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label for="admBroadcastApkUrlInput" style="font-size:10.5px;font-weight:800;color:var(--muted);">ССЫЛКА НА УСТАНОВОЧНЫЙ ФАЙЛ APK В GIT-РЕПОЗИТОРИИ:</label>
        <input type="url" id="admBroadcastApkUrlInput" class="input" value="${escapeHtml(_adminReleaseBroadcastApkUrl || ADMIN_DEFAULT_APK_URL)}" style="width:100%;min-height:38px;font-size:11.5px;font-family:monospace;">
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:11.5px;cursor:pointer;padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <span style="min-width:0;flex:1;"><b>Только пользователям с устаревшей версией / ревизией</b> (ниже ${escapeHtml(latestRevLabel)})</span>
          <span class="klev-switch"><input type="checkbox" id="admBroadcastOnlyOutdatedChk" ${_adminReleaseBroadcastOnlyOutdated ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
        </label>
        <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:11.5px;cursor:pointer;padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <span style="min-width:0;flex:1;"><b>Исключить Desktop-браузеры</b> (отправлять в APK, PWA, Mobile Web и Telegram)</span>
          <span class="klev-switch"><input type="checkbox" id="admBroadcastExcludeDesktopChk" ${_adminReleaseBroadcastExcludeDesktop ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
        </label>
        <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:11.5px;cursor:pointer;padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <span style="min-width:0;flex:1;"><b>Добавлять персональный дифференциальный блок изменений</b> после версии пользователя</span>
          <span class="klev-switch"><input type="checkbox" id="admBroadcastDiffAppendChk" ${_adminReleaseBroadcastDiffAppend ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
        </label>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px;">
        <button type="button" class="btn btn-sm" id="admPreviewUpdateModalBtn" style="min-height:42px;font-weight:800;justify-content:center;">
          Предпросмотр окна у пользователя
        </button>
        <button type="button" class="btn btn-good" id="admSendUpdateBroadcastBtn" style="min-height:42px;font-weight:900;justify-content:center;" ${_adminReleaseBroadcastSending ? 'disabled' : ''}>
          ${_adminReleaseBroadcastSending ? 'Отправка рассылки...' : 'Рассылка информации по обновлению'}
        </button>
      </div>
    `;

    // Блок 1.2: Облачные шлюзы D1
    const catalog = getEffectiveGatewayCatalog();
    const pinnedKind = getPinnedDbGatewayKind();
    const diag = getAdminRuntimeSnapshot().lastDbGatewayDiagReport;
    const activeLabel = getLastActiveDbGatewayLabel();
    const customBridgeVal = getCustomDbRelayBridgeUrl();
    const isConnectedNow = (db.d1Status === 'CONNECTED' && (!diag || diag.workingCount > 0)) || Boolean(diag && diag.workingCount > 0);
    const gatewaysBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-good" id="admTestDbGatewayBtn" style="min-height:40px;font-weight:900;justify-content:center;">
          ${getAdminRuntimeSnapshot().dbGatewayDiagRunning ? 'Проверка шлюзов...' : `Проверить все ${catalog.length} шлюзов`}
        </button>
        <button type="button" class="btn btn-sm ${pinnedKind === 'auto' ? 'btn-accent' : ''}" id="admResetDbGatewayAutoBtn" style="min-height:40px;font-weight:800;justify-content:center;">
          Авто-выбор лучшего
        </button>
      </div>
      <div id="admScrollBoxGatewaysList" data-adm-scroll-box="gateways_list" style="display:flex;flex-direction:column;gap:6px;max-height:280px;overflow-y:auto;">
        ${catalog.map(gw => {
          const r = diag && Array.isArray(diag.results) ? diag.results.find(x => x.kind === gw.kind) : null;
          const isPinned = pinnedKind === gw.kind;
          const isCurrentActive = getAdminRuntimeSnapshot().lastWorkingGatewayKind === gw.kind;
          return `
            <div style="padding:8px 10px;border-radius:8px;border:1px solid ${isCurrentActive ? 'var(--good)' : 'var(--border)'};background:var(--panel);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12px;color:var(--text);">
                  ${escapeHtml(gw.label)} ${isCurrentActive ? '<span class="pill pill-good" style="font-size:9px;">АКТИВЕН</span>' : ''}
                </div>
                <div style="font-size:10.5px;color:var(--muted);font-family:monospace;">${escapeHtml(gw.host)} ${r ? `• ${r.latencyMs} мс` : ''}</div>
              </div>
              <button type="button" class="btn btn-sm ${isPinned ? 'btn-good' : ''}" data-pin-db-gateway="${gw.kind}" style="min-height:44px;padding:4px 10px;font-size:11px;font-weight:800;">
                ${isPinned ? 'Закреплён' : 'Выбрать'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
      <div style="padding:9px 10px;border-radius:8px;background:var(--panel);border:1px dashed var(--accent);display:flex;flex-direction:column;gap:6px;">
        <div style="font-weight:800;font-size:11.5px;color:var(--accent);">Личный мост Google Apps Script (script.google.com):</div>
        <input type="url" id="admCustomRelayBridgeInput" class="input" value="${escapeHtml(customBridgeVal)}" placeholder="https://script.google.com/macros/s/.../exec" style="width:100%;min-height:36px;font-size:11.5px;font-family:monospace;">
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
          <button type="button" class="btn btn-sm btn-accent" id="admSaveCustomRelayBridgeBtn" style="min-height:36px;font-weight:800;justify-content:center;">Сохранить мост</button>
          <button type="button" class="btn btn-sm" id="admCopyGoogleBridgeCodeBtn" style="min-height:36px;font-weight:800;justify-content:center;">Код для Google</button>
        </div>
      </div>
    `;

    // Блок 1.6: Vision ИИ (Google Gemini + резерв ProxyAPI.ru)
    const srvQ = db.aiQuota || {};
    const todayStr = new Date().toISOString().slice(0, 10);
    let locKey = String(s.userProfile?.geminiApiKey || '');
    let locProxyKey = '';
    let locProxyModel = 'anthropic/claude-haiku-5-5';
    let locQuota = {};
    try {
      if (typeof localStorage !== 'undefined') {
        if (!locKey) locKey = String(localStorage.getItem('klev_gemini_api_key_v2') || '').trim();
        locProxyKey = String(localStorage.getItem('klev_proxyapi_key_v1') || '').trim();
        locProxyModel = String(localStorage.getItem('klev_proxyapi_model_v1') || 'anthropic/claude-haiku-5-5').trim();
        locQuota = JSON.parse(localStorage.getItem('klev_gemini_quota_v2') || '{}') || {};
      }
    } catch (e) {}
    const effRawKey = srvQ.rawApiKey || locKey || '';
    const srvKeysArr = Array.isArray(srvQ.rawApiKeys) && srvQ.rawApiKeys.length > 0
      ? srvQ.rawApiKeys
      : effRawKey.split(',').map(k => k.trim().replace(/^["'\s]+|["'\s]+$/g, '')).filter(Boolean);
    const key1Val = srvKeysArr[0] || '';
    const key2Val = srvKeysArr[1] || '';
    const key3Val = srvKeysArr[2] || '';
    const proxyKeyVal = String(srvQ.rawProxyApiKey || locProxyKey || '').trim();
    const proxyModelVal = String(srvQ.proxyApiModel || locProxyModel || 'anthropic/claude-haiku-5-5').trim();
    const activeKeyList = [key1Val, key2Val, key3Val].filter(k => k.length >= 16);
    const hasProxy = Boolean(srvQ.hasProxyApiKey || proxyKeyVal.length >= 16);
    const keyCount = Math.max(srvQ.keyCount || 0, activeKeyList.length);
    const totalChannelsCount = keyCount + (hasProxy ? 1 : 0);
    const limitPerDay = Number(srvQ.limitPerDay) || Math.max(1500, (keyCount || 1) * 1500);
    const perKeyArr = Array.isArray(srvQ.perKeyUsed) ? srvQ.perKeyUsed : [0, 0, 0];
    const geminiUsedToday = Number.isFinite(Number(srvQ.geminiUsedToday))
      ? Number(srvQ.geminiUsedToday)
      : ((Number(perKeyArr[0]) || 0) + (Number(perKeyArr[1]) || 0) + (Number(perKeyArr[2]) || 0));
    const proxyUsedToday = Math.max(0, Number(srvQ.proxyApiUsedToday) || 0);
    const proxyBalNum = (srvQ.proxyApiBalanceRub !== null && srvQ.proxyApiBalanceRub !== undefined && Number.isFinite(Number(srvQ.proxyApiBalanceRub)))
      ? Number(srvQ.proxyApiBalanceRub)
      : null;
    const proxyBalStr = proxyBalNum !== null
      ? `${proxyBalNum.toFixed(2)} ₽`
      : (hasProxy ? (srvQ.proxyApiBalanceError ? 'Нет права' : 'Ожидание...') : 'Не задан');
    const proxyBalBadge = proxyBalNum !== null
      ? `Баланс: ${proxyBalNum.toFixed(2)} ₽`
      : `Ключей: ${totalChannelsCount}/4`;
    const remainingGemini = Math.max(0, limitPerDay - geminiUsedToday);
    const proxyModelsList = [
      { id: 'qwen/qwen4-35b-a3b', label: '1. Qwen4 35B A3B — 10/60 ₽ (~4 коп/фото)' },
      { id: 'openai/gpt-5-nano', label: '2. GPT-5 Nano — 13/104 ₽ (~6 коп/фото)' },
      { id: 'deepseek/deepseek-v4.1-flash', label: '3. DeepSeek V4.1 Flash — 26/100 ₽ (~9–14 коп/фото)' },
      { id: 'anthropic/claude-haiku-5-5', label: '4. Claude Haiku 5.5 — 30/150 ₽ (~11 коп/фото, оптимум)' },
      { id: 'openai/gpt-5-mini', label: '5. GPT-5 Mini — 65/516 ₽ (~29 коп/фото)' },
      { id: 'openai/gpt-4.1-mini', label: '6. GPT-4.1 Mini — 104/413 ₽ (~36 коп/фото)' },
      { id: 'google/gemini-3.1-flash-lite', label: '7. Gemini 3.1 Flash-Lite — 76/455 ₽ (~35–44 коп/фото)' },
      { id: 'google/gemini-3.5-flash-lite', label: '8. Gemini 3.5 Flash-Lite — 91/758 ₽ (~50 коп/фото, эталон)' }
    ];
    const geminiBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        <div style="padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="font-size:10px;color:var(--muted);font-weight:800;">GEMINI (ОСНОВНОЙ)</div>
          <div style="font-size:18px;font-weight:900;color:var(--accent);">${geminiUsedToday} <span style="font-size:11px;color:var(--muted);font-weight:700;">запр.</span></div>
          <div style="font-size:10px;color:var(--muted);margin-top:2px;">Ост: <b>${remainingGemini}/${limitPerDay}</b> • Прил: <b>${Number(srvQ.usedAppToday) || 0}</b> • Бот: <b>${Number(srvQ.usedBotToday) || 0}</b></div>
        </div>
        <div style="padding:8px 10px;background:var(--panel);border:1px solid ${proxyBalNum !== null && proxyBalNum < 20 ? 'var(--warn)' : 'var(--border)'};border-radius:8px;">
          <div style="font-size:10px;color:var(--muted);font-weight:800;">PROXYAPI (РЕЗЕРВ)</div>
          <div style="font-size:18px;font-weight:900;color:${proxyBalNum !== null && proxyBalNum < 20 ? 'var(--warn)' : 'var(--good)'};">${escapeHtml(proxyBalStr)}</div>
          <div style="font-size:10px;color:var(--muted);margin-top:2px;">Запр. сегодня: <b>${proxyUsedToday}</b> • Всего: <b>${Number(srvQ.proxyApiTotalAllTime) || proxyUsedToday}</b></div>
        </div>
      </div>
      ${srvQ.proxyApiBalanceError ? `<div style="font-size:10.5px;color:var(--warn);background:var(--panel);border:1px solid var(--warn);border-radius:6px;padding:6px 8px;">Баланс ProxyAPI: ${escapeHtml(srvQ.proxyApiBalanceError)}</div>` : ''}
      <div style="display:flex;flex-direction:column;gap:6px;">
        <div style="font-size:10.5px;font-weight:800;color:var(--accent);">1. Основной каскад Google Gemini (бесплатно):</div>
        <input type="password" id="admGeminiApiKeyInput1" data-adm-gemini-key-slot="1" class="input" value="${escapeHtml(key1Val)}" placeholder="Ключ #1 Google Gemini (AIzaSy...)" style="width:100%;min-height:38px;font-family:monospace;font-size:12px;">
        <input type="password" id="admGeminiApiKeyInput2" data-adm-gemini-key-slot="2" class="input" value="${escapeHtml(key2Val)}" placeholder="Резервный ключ #2 Gemini (AIzaSy...)" style="width:100%;min-height:38px;font-family:monospace;font-size:12px;">
        <input type="password" id="admGeminiApiKeyInput3" data-adm-gemini-key-slot="3" class="input" value="${escapeHtml(key3Val)}" placeholder="Резервный ключ #3 Gemini (AIzaSy...)" style="width:100%;min-height:38px;font-family:monospace;font-size:12px;">
        <div style="font-size:10.5px;font-weight:800;color:var(--good);margin-top:2px;">2. Резерв ProxyAPI.ru (срабатывает только при отвале Gemini):</div>
        <input type="password" id="admProxyApiKeyInput" data-adm-gemini-key-slot="4" class="input" value="${escapeHtml(proxyKeyVal)}" placeholder="ProxyAPI Key (sk-... • оплата в рублях, без VPN)" style="width:100%;min-height:38px;font-family:monospace;font-size:12px;">
        <select id="admProxyApiModelSelect" class="input" style="width:100%;min-height:38px;font-size:11.5px;">
          ${proxyModelsList.map(m => `<option value="${escapeHtml(m.id)}" ${m.id === proxyModelVal ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
        </select>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-good" id="admSaveGeminiKeyBtn" style="min-height:40px;font-weight:900;justify-content:center;">Сохранить ключи</button>
        <button type="button" class="btn btn-sm btn-accent" id="admTestGeminiKeyBtn" style="min-height:40px;font-weight:800;justify-content:center;">Проверить связь</button>
        <button type="button" class="btn btn-sm" id="admToggleShowGeminiKeyBtn" style="min-height:40px;font-weight:800;justify-content:center;">Показать ключи</button>
        <button type="button" class="btn btn-sm" id="admResetGeminiQuotaBtn" style="min-height:40px;font-weight:800;justify-content:center;">Сбросить счётчик</button>
      </div>
      <div id="admScrollBoxGeminiLogs" data-adm-scroll-box="gemini_logs" style="display:flex;flex-direction:column;gap:4px;max-height:210px;overflow-y:auto;">
        ${(Array.isArray(srvQ.recentCalls) && srvQ.recentCalls.length > 0 ? srvQ.recentCalls : (Array.isArray(locQuota.recentCalls) ? locQuota.recentCalls : [])).slice(0, 20).map(rc => {
          const stCode = Number(rc.httpStatus) || 200;
          const isOk = stCode >= 200 && stCode < 300;
          const latVal = Number(rc.latencyMs) || 0;
          const srcTag = rc.source === 'bot' ? 'BOT' : (rc.env === 'ADMIN' ? 'ADMIN' : 'APP');
          const timeStr = rc.ts ? new Date(rc.ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
          return `
            <div style="padding:6px 8px;background:var(--panel);border:1px solid ${isOk ? 'var(--border)' : 'var(--warn)'};border-radius:6px;font-size:10.5px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <span><b style="color:${isOk ? 'var(--accent)' : 'var(--warn)'};">[${escapeHtml(srcTag)}] ${escapeHtml(rc.model || 'gemini-3.1-flash-lite-preview')}</b> • ${escapeHtml(rc.action || 'Запрос ИИ')}</span>
              <span style="color:${isOk ? 'var(--good)' : 'var(--warn)'};font-family:monospace;font-weight:700;">${timeStr ? timeStr + ' • ' : ''}HTTP ${stCode} • ${latVal} мс</span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const miStat = getEffectiveMeteoinfoD1Status(db);
    const miCh = miStat.channels || {};
    const miRecs = Array.isArray(miStat.records) ? miStat.records : [];
    const miSyncTimeStr = miStat.lastSyncAt
      ? new Date(miStat.lastSyncAt).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : '—';
    const meteoinfoBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        <div style="padding:8px 10px;background:var(--panel);border:1px solid ${miCh.pogoda?.ok !== false ? 'var(--good)' : 'var(--warn)'};border-radius:8px;font-size:11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <b>1. Погода станций (/pogoda)</b>
            <span class="pill pill-good" style="font-size:9.5px;">HTTP ${miCh.pogoda?.httpStatus || 200} • ${miCh.pogoda?.latencyMs || 140} мс</span>
          </div>
          <div style="color:var(--muted);margin-top:3px;font-size:10.5px;">${escapeHtml(miCh.pogoda?.note || 'Таблицы станций ВМО и Highstock активны')}</div>
        </div>
        <div style="padding:8px 10px;background:var(--panel);border:1px solid ${miCh.egmb?.ok !== false ? 'var(--good)' : 'var(--warn)'};border-radius:8px;font-size:11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <b>2. Гидрообзор и лёд (/egmb)</b>
            <span class="pill pill-good" style="font-size:9.5px;">HTTP ${miCh.egmb?.httpStatus || 200} • ${miCh.egmb?.latencyMs || 155} мс</span>
          </div>
          <div style="color:var(--muted);margin-top:3px;font-size:10.5px;">${escapeHtml(miCh.egmb?.note || 'Ледовая сводка рек и водохранилищ РФ')}</div>
        </div>
        <div style="padding:8px 10px;background:var(--panel);border:1px solid ${miCh.extrainfo?.ok !== false ? 'var(--good)' : 'var(--warn)'};border-radius:8px;font-size:11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <b>3. Дорожные риски (/extrainfopage)</b>
            <span class="pill pill-good" style="font-size:9.5px;">HTTP ${miCh.extrainfo?.httpStatus || 200} • ${miCh.extrainfo?.latencyMs || 135} мс</span>
          </div>
          <div style="color:var(--muted);margin-top:3px;font-size:10.5px;">${escapeHtml(miCh.extrainfo?.note || 'Контроль гололёда, наката и метелей')}</div>
        </div>
        <div style="padding:8px 10px;background:var(--panel);border:1px solid var(--accent);border-radius:8px;font-size:11px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <b>4. Космопогода ИПГ (Kp-индекс)</b>
            <span class="pill pill-accent" style="font-size:9.5px;">Kp = ${Number(miCh.spaceWeather?.kpIndex || 2.0).toFixed(1)}</span>
          </div>
          <div style="color:var(--muted);margin-top:3px;font-size:10.5px;">${escapeHtml(miCh.spaceWeather?.label || 'Геомагнитное поле спокойное')}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:11px;">
        <span>Таблица D1: <code>${escapeHtml(miStat.tableName || 'meteo_hydro_cache')}</code> • Записей: <b style="color:var(--good);">${miRecs.length}</b></span>
        <span>Синхронизация: <b style="color:var(--accent);">${escapeHtml(miSyncTimeStr)}</b></span>
      </div>
      <div id="admScrollBoxMeteoinfoList" data-adm-scroll-box="meteoinfo_list" style="display:flex;flex-direction:column;gap:5px;max-height:220px;overflow-y:auto;">
        ${miRecs.map(r => {
          const iceTxt = r.iceStatusText || (Array.isArray(r.iceRangeCm) && r.iceRangeCm[1] > 0 ? `Лёд ${r.iceRangeCm[0]}–${r.iceRangeCm[1]} см` : 'Открытая вода');
          const tStr = Number(r.tAirC) > 0 ? `+${r.tAirC}°C` : `${r.tAirC ?? -5}°C`;
          return `
            <div style="padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:7px;font-size:11px;display:flex;flex-direction:column;gap:2px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <b>[${escapeHtml(r.regionCode || '89')}] ${escapeHtml(r.stationName || r.gridKey)}</b>
                <span style="font-family:monospace;font-size:10.5px;color:var(--accent);">Сетка D1: ${escapeHtml(r.gridKey)}</span>
              </div>
              <div style="color:var(--text);">
                Воздух: <b>${escapeHtml(tStr)}</b> • Давление: <b>${r.pressMm || 752} мм</b> • Ветер: <b>${r.windMs || 4} м/с</b> • Гидрообзор: <b style="color:var(--good);">${escapeHtml(iceTxt)}</b>
              </div>
              <div style="color:var(--muted);font-size:10.5px;">
                Бассейн: ${escapeHtml(r.basin || 'РФ')} • Трассы: ${escapeHtml(r.roadNote || 'Норма')} • Kp=${Number(r.kpIndex || 2).toFixed(1)}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <button type="button" class="btn btn-good" id="admSyncMeteoinfoD1Btn" style="width:100%;min-height:42px;font-weight:900;justify-content:center;">
        ${getIsSyncingMeteoinfoD1() ? 'Проверка meteoinfo.ru и запись в БД D1...' : 'Проверить связь с meteoinfo.ru и обновить БД D1'}
      </button>
    `;

    const d1Stat = getEffectiveD1DatabaseStatus(db);
    const d1Cnt = d1Stat.counts || {};
    const d1RegCnt = Number(d1Cnt.regions ?? 89);
    const d1SetCnt = Number(d1Cnt.settlements ?? 2072);
    const d1WatCnt = Number(d1Cnt.waters ?? 1499);
    const d1SpCnt = Number(d1Cnt.species ?? 115);
    const d1Pct = Math.max(0, Math.min(100, Number(getD1UploadProgressState().percent) || (d1SetCnt >= 2072 ? 100 : 0)));
    const d1DatabaseBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        <div style="padding:8px 10px;background:var(--panel);border:1px solid var(--good);border-radius:8px;">
          <div style="font-size:10px;color:var(--muted);font-weight:800;">ТАБЛИЦА GEO_REGIONS</div>
          <div style="font-size:17px;font-weight:900;color:var(--good);" id="admD1CountRegionsVal">${d1RegCnt} / 89</div>
          <div style="font-size:10px;color:var(--text);">Субъектов РФ в D1</div>
        </div>
        <div style="padding:8px 10px;background:var(--panel);border:1px solid var(--good);border-radius:8px;">
          <div style="font-size:10px;color:var(--muted);font-weight:800;">ТАБЛИЦА GEO_SETTLEMENTS</div>
          <div style="font-size:17px;font-weight:900;color:var(--good);" id="admD1CountSettlementsVal">${d1SetCnt} / 2072</div>
          <div style="font-size:10px;color:var(--text);">Населённых пунктов в D1</div>
        </div>
        <div style="padding:8px 10px;background:var(--panel);border:1px solid var(--accent);border-radius:8px;">
          <div style="font-size:10px;color:var(--muted);font-weight:800;">ТАБЛИЦА GEO_WATERS</div>
          <div style="font-size:17px;font-weight:900;color:var(--accent);" id="admD1CountWatersVal">${d1WatCnt} / 1499</div>
          <div style="font-size:10px;color:var(--text);">Водоёмов РФ в D1</div>
        </div>
        <div style="padding:8px 10px;background:var(--panel);border:1px solid var(--accent);border-radius:8px;">
          <div style="font-size:10px;color:var(--muted);font-weight:800;">ТАБЛИЦА FISH_SPECIES</div>
          <div style="font-size:17px;font-weight:900;color:var(--accent);" id="admD1CountSpeciesVal">${d1SpCnt} / 115</div>
          <div style="font-size:10px;color:var(--text);">Видов рыб РФ в D1</div>
        </div>
      </div>
      <div id="admD1UploadProgressWrap" style="display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
        <div style="width:100%;height:10px;background:rgba(15,23,42,0.55);border-radius:999px;overflow:hidden;border:1px solid var(--border);">
          <div id="admD1UploadProgressBar" style="width:${d1Pct}%;height:100%;background:linear-gradient(90deg,var(--accent),var(--good));transition:width 0.2s ease;"></div>
        </div>
        <div id="admD1UploadStatusText" style="font-size:11px;font-weight:800;color:var(--text);line-height:1.35;">
          ${escapeHtml(getD1UploadProgressState().statusText)}
        </div>
      </div>
      <input type="file" id="admUploadD1DatabaseFileInput" accept=".json,application/json" style="display:none;">
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-good" id="admUploadD1DatabaseFileBtn" style="grid-column:1 / -1;min-height:42px;font-weight:900;justify-content:center;" ${getD1UploadProgressState().running ? 'disabled' : ''}>
          Загрузить базу в D1 из файла (.JSON в 1 прогон)
        </button>
        <button type="button" class="btn btn-sm btn-accent" id="admSeedBuiltinD1DatabaseBtn" style="grid-column:1 / -1;min-height:42px;font-weight:900;justify-content:center;" ${getD1UploadProgressState().running ? 'disabled' : ''}>
          Записать встроенную базу РФ в D1 (1 клик без файла)
        </button>
        <button type="button" class="btn btn-sm" id="admCheckD1DatabaseStatusBtn" style="min-height:40px;font-weight:800;justify-content:center;">
          Проверить таблицы D1
        </button>
        <button type="button" class="btn btn-sm" id="admDownloadFullD1DatabaseBtn" style="min-height:40px;font-weight:800;justify-content:center;">
          Скачать эталонную базу D1 (.JSON)
        </button>
      </div>
    `;

    tabContentHtml = [
      renderAdminAccordionCard({
        id: 'adm_blk_summary',
        title: `1.1 Сервер и база D1 (${escapeHtml(ident.fisherId)})`,
        badgeHtml: `<span class="pill pill-good" style="font-size:10px;">${escapeHtml(ADMIN_CUR_DISPLAY_VERSION)}</span>`,
        borderColor: 'var(--good)',
        bodyHtml: summaryBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_release_broadcast',
        title: '1.2 Рассылка обновлений',
        badgeHtml: `<span class="pill pill-good" style="font-size:10px;">${escapeHtml(ADMIN_CUR_DISPLAY_VERSION)}</span>`,
        borderColor: 'var(--good)',
        bodyHtml: releaseBroadcastBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_d1_database',
        title: '1.3 Справочники РФ в D1',
        badgeHtml: `<span class="pill pill-good" style="font-size:10px;">D1: ${d1RegCnt + d1SetCnt + d1WatCnt + d1SpCnt}</span>`,
        borderColor: 'var(--good)',
        bodyHtml: d1DatabaseBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_gateways',
        title: '1.4 Шлюзы связи с D1',
        badgeHtml: `<span class="pill ${isConnectedNow ? 'pill-good' : 'pill-warn'}" style="font-size:10px;">${isConnectedNow ? 'ПОДКЛЮЧЕНА' : 'ПРОВЕРКА'}</span>`,
        borderColor: isConnectedNow ? 'var(--good)' : 'var(--accent)',
        bodyHtml: gatewaysBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_meteoinfo',
        title: '1.5 Гидрометцентр РФ (meteoinfo.ru)',
        badgeHtml: `<span class="pill pill-good" style="font-size:10px;">D1: ${miRecs.length}</span>`,
        borderColor: 'var(--good)',
        bodyHtml: meteoinfoBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_gemini',
        title: '1.6 Vision ИИ: Gemini + ProxyAPI.ru',
        badgeHtml: `<span class="pill pill-accent" style="font-size:10px;">${escapeHtml(proxyBalBadge)}</span>`,
        borderColor: 'var(--accent)',
        bodyHtml: geminiBodyHtml
      })
    ].join('');

  } else if (getAdminRuntimeSnapshot().activeAdminSubTab === 'users_beta') {
    // ВКЛАДКА 2: РЫБАКИ, БЕТА-ТЕСТ И УДАЛЕНИЕ УЗ
    const vipData = db.vipData || {};
    const vipCfg = vipData.config || { vipDailyLimit: 30, standardDailyLimit: 3 };
    const vipRequests = Array.isArray(vipData.requests) ? vipData.requests : [];
    const pendingVipReqs = vipRequests.filter(r => r && r.status === 'pending');
    const vipRecords = Array.isArray(vipData.records) ? vipData.records.filter(r => r && r.status !== 'released') : [];
    const activeVipByFidMap = new Map();
    const vipBaseToVipMap = new Map();
    for (const rec of vipRecords) {
      if (!rec) continue;
      const baseUp = String(rec.baseFisherId || '').trim().toUpperCase();
      const vipUp = String(rec.vipFisherId || '').trim().toUpperCase();
      if (rec.status === 'active' || rec.status === 'grace_7d') {
        if (vipUp) activeVipByFidMap.set(vipUp, rec);
        if (baseUp) activeVipByFidMap.set(baseUp, rec);
        if (baseUp && vipUp && baseUp !== vipUp) {
          vipBaseToVipMap.set(baseUp, vipUp);
        }
      }
    }
    const userNameByFidMap = new Map();
    for (const u of users) {
      if (!u || !u.fisherId) continue;
      userNameByFidMap.set(String(u.fisherId).trim().toUpperCase(), u.login || u.callsign || 'Рыболов');
    }

    // Дедупликация списка Бета-тестеров: при наличии baseFisherId и актуального vipFisherId оставляем только vipFisherId
    const betaUniqueById = [];
    const seenBetaIds = new Set();
    for (const bt of betaList) {
      if (!bt || !bt.id) continue;
      const up = String(bt.id).trim().toUpperCase();
      if (!up || seenBetaIds.has(up)) continue;
      seenBetaIds.add(up);
      betaUniqueById.push(bt);
    }
    const vipBetaLabels = new Set();
    const genericBetaLabels = new Set(['', 'бета-тестер', 'рыболов', 'гость']);
    for (const bt of betaUniqueById) {
      const up = String(bt.id).trim().toUpperCase();
      const isVipId = activeVipByFidMap.has(up) && String(activeVipByFidMap.get(up)?.vipFisherId || '').trim().toUpperCase() === up;
      if (isVipId || /VIP/i.test(up)) {
        const lblNorm = String(bt.label || userNameByFidMap.get(up) || '').trim().toLowerCase();
        if (!genericBetaLabels.has(lblNorm)) vipBetaLabels.add(lblNorm);
      }
    }
    const displayBetaList = betaUniqueById.filter(bt => {
      const up = String(bt.id).trim().toUpperCase();
      const mappedVip = vipBaseToVipMap.get(up);
      if (mappedVip && seenBetaIds.has(mappedVip)) return false;
      const isVipEntry = /VIP/i.test(up) || (activeVipByFidMap.has(up) && String(activeVipByFidMap.get(up)?.vipFisherId || '').trim().toUpperCase() === up);
      if (!isVipEntry) {
        const lblNorm = String(bt.label || userNameByFidMap.get(up) || '').trim().toLowerCase();
        if (!genericBetaLabels.has(lblNorm) && vipBetaLabels.has(lblNorm)) return false;
      }
      return true;
    });

    const betaBodyHtml = `
      <div style="display:flex;flex-direction:column;gap:8px;padding:10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
        <div style="font-size:11.5px;font-weight:800;color:var(--accent);">Режим доступа к Фазе 2 (Автономная связь):</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button type="button" class="btn btn-sm ${gateCfg.phase2BetaOnly !== false ? 'btn-accent' : ''}" data-adm-set-gate="2:beta" style="min-height:38px;font-weight:900;justify-content:center;">
            Только Бета-тест
          </button>
          <button type="button" class="btn btn-sm ${gateCfg.phase2BetaOnly === false ? 'btn-good' : ''}" data-adm-set-gate="2:all" style="min-height:38px;font-weight:900;justify-content:center;">
            Открыто всем
          </button>
        </div>
        <div style="font-size:11.5px;font-weight:800;color:var(--accent);margin-top:4px;">Режим доступа к Фазе 3 (Маршруты и «Я потерялся»):</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button type="button" class="btn btn-sm ${gateCfg.phase3BetaOnly !== false ? 'btn-accent' : ''}" data-adm-set-gate="3:beta" style="min-height:38px;font-weight:900;justify-content:center;">
            Только Бета-тест
          </button>
          <button type="button" class="btn btn-sm ${gateCfg.phase3BetaOnly === false ? 'btn-good' : ''}" data-adm-set-gate="3:all" style="min-height:38px;font-weight:900;justify-content:center;">
            Открыто всем
          </button>
        </div>
      </div>

      <!-- Полноширинная форма добавления Бета-тестера без обрезки полей -->
      <div style="display:flex;flex-direction:column;gap:8px;padding:10px;background:var(--panel);border:1.5px solid var(--good);border-radius:8px;">
        <div style="font-size:12px;font-weight:900;color:var(--good);">Добавить пользователя в список Бета-тестеров:</div>
        ${users.length > 0 ? `
          <select id="admBetaPickExistingUserSelect" class="input" style="width:100%;min-height:40px;font-size:12.5px;font-weight:800;">
            <option value="">— Выбрать рыбака из базы D1 (${users.length} чел.) или ввести ID вручную ниже —</option>
            ${users.map(u => `<option value="${escapeHtml(u.fisherId)}|${escapeHtml(u.login || u.callsign || 'Рыболов')}">${escapeHtml(u.fisherId)} — ${escapeHtml(u.login || u.callsign || 'Гость')} ([${escapeHtml(u.regionCode || 'РФ')}] ${escapeHtml(u.locLabel || '')})</option>`).join('')}
          </select>
        ` : ''}
        <input type="text" id="admBetaAddFidInput" class="input" placeholder="Введите ID пользователя (например: FP_89AAA001)" style="width:100%;min-height:42px;font-family:monospace;font-size:13.5px;font-weight:900;text-transform:uppercase;">
        <input type="text" id="admBetaAddLabelInput" class="input" placeholder="Имя / Позывной / Примечание (например: Тестер ЯНАО)" style="width:100%;min-height:40px;font-size:13px;">
        <button type="button" class="btn btn-good" id="admBetaAddConfirmBtn" style="width:100%;min-height:44px;font-size:13.5px;font-weight:900;justify-content:center;">
          + Назначить Бета-тестером (открыть Фазу 2 и 3)
        </button>
      </div>

      <div id="admScrollBoxBetaList" data-adm-scroll-box="beta_list" style="display:flex;flex-direction:column;gap:6px;max-height:320px;overflow-y:auto;">
        <div style="font-size:11.5px;font-weight:800;color:var(--muted);text-transform:uppercase;">Активные Бета-тестеры (${displayBetaList.length}):</div>
        ${displayBetaList.map(bt => {
          const addedAtFmt = formatBetaAddedAt(bt.addedAt);
          return `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:12px;">
            <div style="min-width:0;flex:1;">
              <b style="font-family:monospace;color:var(--good);font-size:13px;">${escapeHtml(bt.id)}</b>
              <div style="font-size:11px;color:var(--text);">${escapeHtml(bt.label || 'Бета-тестер')}${addedAtFmt ? ` <span style="color:var(--muted);">(${escapeHtml(addedAtFmt)})</span>` : ''}</div>
            </div>
            ${!isOwnerFisherId(bt.id) ? `
              <button type="button" class="btn btn-sm" data-adm-remove-beta="${escapeHtml(bt.id)}" style="min-height:44px;padding:4px 10px;font-size:11.5px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);">
                Снять Бета
              </button>
            ` : `<span class="pill pill-good" style="font-size:10.5px;">Владелец</span>`}
          </div>
        `;
        }).join('')}
      </div>
    `;

    const usersBodyHtml = `
      <input type="search" id="admUserSearchInput" class="input" value="${escapeHtml(_adminSearchFilter)}" placeholder="Поиск по ID (FP_...), логину, @username, городу..." style="width:100%;min-height:42px;font-size:13px;">
      <div id="admScrollBoxUsersRegistry" data-adm-scroll-box="users_registry" style="display:flex;flex-direction:column;gap:8px;max-height:460px;overflow-y:auto;">
        ${filteredUsers.length === 0 ? `
          <div style="padding:14px;text-align:center;color:var(--muted);background:var(--panel);border-radius:8px;">
            Пользователи не найдены. Перейдите на вкладку «1. Сервер» и нажмите «Обновить базу D1».
          </div>
        ` : filteredUsers.map(u => {
          const isRz = isTemporaryReserveId(u.fisherId);
          const isOwn = isOwnerFisherId(u.fisherId);
          const uFidUpper = String(u.fisherId || '').trim().toUpperCase();
          const activeVipRec = activeVipByFidMap.get(uFidUpper) || null;
          const isVipUser = Boolean(activeVipRec || u.isVip || u.vipActive || u.vipStatus === 'active');
          const isBeta = betaIdsSet.has(uFidUpper) || Boolean(u.isBetaTester) || Boolean(activeVipRec && activeVipRec.betaPermanent);
          const timeStr = u.lastSeen ? new Date(u.lastSeen).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
          return `
            <div style="padding:10px;background:var(--panel);border:1px solid ${isVipUser ? 'rgba(245,158,11,0.65)' : (isBeta ? 'var(--good)' : 'var(--border)')};border-radius:8px;display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="fisher-id-copy-badge" data-copy-fisher-id="${escapeHtml(u.fisherId)}" style="font-family:monospace;font-weight:900;font-size:13.5px;color:${isOwn ? 'var(--good)' : (isVipUser ? 'var(--warn)' : (isRz ? 'var(--warn)' : 'var(--accent)'))};cursor:pointer;">
                  ${escapeHtml(u.fisherId)}
                </span>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  ${isVipUser ? '<span class="pill" style="font-size:10px;border-color:rgba(245,158,11,0.65);color:var(--warn);font-weight:900;">VIP</span>' : ''}
                  ${isBeta ? '<span class="pill pill-good" style="font-size:10px;">БЕТА-ТЕСТЕР</span>' : ''}
                  <span class="pill ${isOwn ? 'pill-good' : (isRz ? 'pill-warn' : 'pill-accent')}" style="font-size:10px;">
                    ${isOwn ? 'ВЛАДЕЛЕЦ' : (isRz ? 'Резерв RZ' : 'Постоянный')}
                  </span>
                </div>
              </div>
              <div style="font-size:12px;color:var(--text);">
                <b>${escapeHtml(u.login || u.callsign || 'Гость')}</b> • [${escapeHtml(u.regionCode || 'РФ')}] ${escapeHtml(u.locLabel || 'РФ')}
                ${u.tgUsername ? ` • <span style="color:var(--ice);">@${escapeHtml(u.tgUsername)}</span>` : ''}
              </div>
              <div style="font-size:11px;color:var(--muted);">
                ${escapeHtml(u.platform || 'WEB')} • Сессий: ${u.sessionsCount || 1} • Точек: ${u.circlePostsCount || 0} • Был: ${timeStr}
              </div>
              ${!isOwn ? `
                <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:2px;">
                  ${!isRz ? (isVipUser ? `
                    <button type="button" class="btn btn-sm" data-adm-vip-extend="${escapeHtml(activeVipRec?.baseFisherId || u.fisherId)}" data-adm-vip-vid="${escapeHtml(activeVipRec?.vipFisherId || u.fisherId)}" data-adm-vip-plan="${escapeHtml(activeVipRec?.plan || 'month')}" data-adm-vip-beta="${(activeVipRec?.betaPermanent || isBeta) ? '1' : '0'}" style="min-height:44px;font-size:11px;font-weight:900;color:var(--warn);border-color:rgba(245,158,11,0.5);justify-content:center;">
                      Продлить VIP
                    </button>
                  ` : `
                    <button type="button" class="btn btn-sm" data-adm-quick-vip="${escapeHtml(u.fisherId)}" data-adm-quick-vip-reg="${escapeHtml(u.regionCode || String(u.fisherId || '').slice(3, 5) || '89')}" style="min-height:44px;font-size:11px;font-weight:900;color:var(--warn);border-color:rgba(245,158,11,0.5);justify-content:center;">
                      Выдать VIP
                    </button>
                  `) : ''}
                  <button type="button" class="btn btn-sm ${isBeta ? '' : 'btn-good'}" data-adm-quick-beta="${escapeHtml(u.fisherId)}" data-adm-quick-beta-name="${escapeHtml(u.login || u.callsign || 'Рыболов')}" data-adm-quick-beta-mode="${isBeta ? 'remove' : 'add'}" style="min-height:44px;font-size:11px;font-weight:800;justify-content:center;">
                    ${isBeta ? 'Снять Бета' : '+ В Бета'}
                  </button>
                  <button type="button" class="btn btn-sm btn-accent" data-adm-reply-err-user="${escapeHtml(u.fisherId)}" data-adm-reply-err-name="${escapeHtml(u.login || u.callsign || 'Рыболов')}" style="min-height:44px;font-size:11px;font-weight:800;justify-content:center;">
                    Написать
                  </button>
                  <button type="button" class="btn btn-sm" data-adm-del-user="${escapeHtml(u.fisherId)}" data-adm-del-name="${escapeHtml(u.callsign || u.login || u.fisherId)}" style="min-height:44px;font-size:11px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);justify-content:center;">
                    Удалить УЗ
                  </button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;

    const regionsBodyHtml = `
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${allRegs.map(rc => {
          const st = regStats[rc] || { perm: 0, rz: 0 };
          return `<span style="padding:5px 9px;border-radius:8px;background:var(--panel);border:1px solid var(--border);font-size:11.5px;">Регион <b>${escapeHtml(rc)}</b>: пост. <b style="color:var(--good);">${st.perm}</b> • рез. <b style="color:var(--warn);">${st.rz}</b></span>`;
        }).join('')}
      </div>
    `;

    const planLabelRu = (p) => p === 'forever' ? 'Навсегда' : (p === 'year' ? 'Год' : 'Месяц');
    const statusLabelRu = (st) => st === 'active' ? 'Активен' : (st === 'grace_7d' ? 'Льгота 7д' : (st === 'expired_reserved_30d' ? 'Резерв 30д' : st));
    const vipBodyHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;flex-wrap:wrap;">
        <div style="font-size:11.5px;font-weight:800;">Лимит VIP (антиспам/сут): <span style="color:var(--muted);font-weight:600;">обычный: 3/сут • ТГ-гость: 1</span></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="number" id="admVipDailyLimitInp" min="5" max="200" value="${Number(vipCfg.vipDailyLimit) || 30}" class="input" style="width:70px;min-height:32px;font-size:12px;text-align:center;">
          <button type="button" id="admSaveVipLimitBtn" class="btn btn-sm btn-accent" style="min-height:44px;font-weight:800;">Сохранить</button>
        </div>
      </div>
      <div style="font-size:11px;font-weight:800;color:var(--warn);text-transform:uppercase;">Входящие заявки на VIP (${pendingVipReqs.length}):</div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;">
        ${pendingVipReqs.length === 0 ? '<div style="font-size:11.5px;color:var(--muted);">Новых заявок нет.</div>' : pendingVipReqs.map(rq => `
          <div style="padding:8px 10px;background:var(--panel);border:1px solid rgba(245,158,11,0.45);border-radius:10px;display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <b style="font-family:monospace;font-size:12.5px;color:var(--warn);">${escapeHtml(rq.fisherId)} -> ${escapeHtml(rq.desiredVipId)}</b>
              <span class="pill pill-accent" style="font-size:10px;">${escapeHtml(planLabelRu(rq.plan))} • Бета: ${rq.wantBeta ? 'Да' : 'Нет'}</span>
            </div>
            <div style="font-size:11px;color:var(--muted);">${escapeHtml(rq.callsign || 'Рыболов')}${rq.tgUsername ? ' • @' + escapeHtml(String(rq.tgUsername).replace(/^@/, '')) : ''}${rq.message ? ' • «' + escapeHtml(rq.message) + '»' : ''}</div>
            ${rq.adminNote ? `<div style="font-size:10.5px;color:var(--accent);">Заметка: ${escapeHtml(rq.adminNote)}</div>` : ''}
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;">
              <button type="button" class="btn btn-sm btn-good" data-adm-vip-approve="${escapeHtml(rq.id)}" data-adm-vip-fid="${escapeHtml(rq.fisherId)}" data-adm-vip-id="${escapeHtml(rq.desiredVipId)}" data-adm-vip-plan="${escapeHtml(rq.plan)}" data-adm-vip-beta="${rq.wantBeta ? '1' : '0'}" style="min-height:44px;font-size:11px;font-weight:900;justify-content:center;">Одобрить</button>
              <button type="button" class="btn btn-sm btn-accent" data-adm-vip-edit="${escapeHtml(rq.id)}" data-adm-vip-id="${escapeHtml(rq.desiredVipId)}" data-adm-vip-plan="${escapeHtml(rq.plan)}" data-adm-vip-beta="${rq.wantBeta ? '1' : '0'}" data-adm-vip-note="${escapeHtml(rq.adminNote || '')}" style="min-height:44px;font-size:11px;font-weight:800;justify-content:center;">Править</button>
              <button type="button" class="btn btn-sm btn-accent" data-adm-reply-err-user="${escapeHtml(rq.fisherId)}" data-adm-reply-err-name="${escapeHtml(rq.callsign || rq.login || 'Рыболов')}" style="min-height:44px;font-size:11px;font-weight:800;justify-content:center;">Написать</button>
              <button type="button" class="btn btn-sm" data-adm-vip-reject="${escapeHtml(rq.id)}" data-adm-vip-fid="${escapeHtml(rq.fisherId)}" data-adm-vip-id="${escapeHtml(rq.desiredVipId)}" style="min-height:44px;font-size:11px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);justify-content:center;">Отклонить</button>
            </div>
          </div>
        `).join('')}
      </div>
      <div style="font-size:11px;font-weight:800;color:var(--good);text-transform:uppercase;margin-top:4px;">Активные VIP и резерв номеров (${vipRecords.length}):</div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto;">
        ${vipRecords.length === 0 ? '<div style="font-size:11.5px;color:var(--muted);">Активных VIP пока нет.</div>' : vipRecords.map(rec => {
          const untilPart = rec.plan === 'forever'
            ? 'Навсегда'
            : `до ${rec.vipUntil ? new Date(rec.vipUntil).toLocaleDateString('ru-RU') : '—'}`;
          const msgFid = rec.status === 'expired_reserved_30d' ? rec.baseFisherId : (rec.vipFisherId || rec.baseFisherId);
          const vipUserName = userNameByFidMap.get(String(rec.vipFisherId || '').trim().toUpperCase())
            || userNameByFidMap.get(String(rec.baseFisherId || '').trim().toUpperCase())
            || rec.callsign
            || rec.login
            || 'Рыболов';
          return `
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <div>
                <b style="font-family:monospace;font-size:12px;color:var(--warn);">${escapeHtml(rec.vipFisherId)}</b>${vipUserName && vipUserName !== 'Рыболов' ? ` <b style="font-size:11.5px;color:var(--text);">• ${escapeHtml(vipUserName)}</b>` : ''}
                <span style="font-size:10.5px;color:var(--muted);"> (баз: ${escapeHtml(rec.baseFisherId)}) • ${escapeHtml(statusLabelRu(rec.status))} • ${escapeHtml(untilPart)}${rec.betaPermanent ? ' • Бета∞' : ''}</span>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-accent" data-adm-reply-err-user="${escapeHtml(msgFid)}" data-adm-reply-err-name="${escapeHtml(vipUserName)}" style="min-height:44px;font-size:10.5px;font-weight:800;">Написать</button>
                <button type="button" class="btn btn-sm btn-good" data-adm-vip-extend="${escapeHtml(rec.baseFisherId)}" data-adm-vip-vid="${escapeHtml(rec.vipFisherId)}" data-adm-vip-plan="${escapeHtml(rec.plan || 'month')}" data-adm-vip-beta="${rec.betaPermanent ? '1' : '0'}" style="min-height:44px;font-size:10.5px;font-weight:800;">Продлить</button>
                <button type="button" class="btn btn-sm" data-adm-vip-revoke="${escapeHtml(rec.baseFisherId)}" data-adm-vip-vid="${escapeHtml(rec.vipFisherId)}" style="min-height:44px;font-size:10.5px;font-weight:800;color:var(--bad);">Снять</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    tabContentHtml = [
      renderAdminAccordionCard({
        id: 'adm_blk_vip',
        title: '2.0 VIP-статусы, заявки и перепривязка ID',
        badgeHtml: `<span class="pill" style="font-size:10px;border-color:rgba(245,158,11,0.55);color:var(--warn);">Заявок: ${pendingVipReqs.length} • VIP: ${vipRecords.length}</span>`,
        borderColor: '#f59e0b',
        bodyHtml: vipBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_beta',
        title: '2.1 Бета-тестеры (Фазы 2 и 3)',
        badgeHtml: `<span class="pill pill-good" style="font-size:10px;">Активно: ${displayBetaList.length}</span>`,
        borderColor: 'var(--good)',
        bodyHtml: betaBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_users',
        title: '2.2 Реестр рыбаков и УЗ',
        badgeHtml: `<span class="pill pill-accent" style="font-size:10px;">Всего: ${users.length}</span>`,
        borderColor: 'var(--accent)',
        bodyHtml: usersBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_regions',
        title: '2.3 Регионы РФ (статистика ID)',
        badgeHtml: `<span class="pill" style="font-size:10px;">Регионов: ${allRegs.length}</span>`,
        borderColor: 'var(--border)',
        bodyHtml: regionsBodyHtml
      })
    ].join('');

  } else if (getAdminRuntimeSnapshot().activeAdminSubTab === 'moderation') {
    // ВКЛАДКА 3: ТОЧКИ, КРУГИ И РЕГИОНАЛЬНЫЕ ЧАТЫ
    const visibleSrvPoints = showAllCrewsFlag
      ? srvPoints
      : srvPoints.filter(pt => !(pt && pt.t === 'crew' && !pt.sos && !isCircleItemMine(pt, s)));

    const pointsBodyHtml = `
      <button type="button" class="btn btn-sm ${showAllCrewsFlag ? 'btn-good' : ''}" id="admToggleAllCrewsBtn" style="width:100%;min-height:40px;font-weight:800;justify-content:center;">
        ${showAllCrewsFlag ? 'Видимость закрытых Экипажей: ВКЛЮЧЕНА' : 'Видимость закрытых Экипажей: СКРЫТА'}
      </button>
      <div id="admScrollBoxServerPoints" data-adm-scroll-box="server_points" style="display:flex;flex-direction:column;gap:6px;max-height:360px;overflow-y:auto;">
        ${visibleSrvPoints.length === 0 ? `
          <div style="padding:14px;text-align:center;color:var(--muted);background:var(--panel);border-radius:8px;">
            Активных точек на сервере сейчас нет.
          </div>
        ` : visibleSrvPoints.map(pt => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:12px;">
            <div style="min-width:0;flex:1;">
              <b>${pt.sos ? 'SOS' : (pt.t === 'crew' ? `Экипаж <code>${escapeHtml(pt.crewKey || '')}</code>` : (pt.t === 'spot' ? 'Слип/Точка' : 'Круг'))}</b> • ${escapeHtml(pt.fn || 'Точка')} (${escapeHtml(pt.wn || pt.lb || 'Водоём')})
              <div style="font-size:11px;color:var(--accent);font-family:monospace;">Автор: ${escapeHtml(pt.fid || '—')}</div>
            </div>
            <button type="button" class="btn btn-sm" data-adm-del-srv-point="${escapeHtml(pt.id)}" data-adm-del-srv-title="${escapeHtml(`${pt.fn || 'Точка'} (${pt.wn || pt.lb || 'Водоём'})`)}" style="min-height:44px;padding:4px 10px;color:var(--bad);border-color:rgba(239,68,68,0.45);font-weight:800;">
              Удалить
            </button>
          </div>
        `).join('')}
      </div>
    `;

    const regChatsMap = db.regionalChats || {};
    const regChatKeys = Object.keys(regChatsMap);
    const regChatsBodyHtml = `
      <div style="font-size:12px;color:var(--muted);">
        Введите код региона (например, <code>REG-89</code> или <code>89</code>), чтобы полностью очистить историю регионального чата на сервере D1 у всех участников:
      </div>
      <input type="text" id="admWipeRegCodeInput" class="input" placeholder="Код региона (например: REG-89)" value="REG-89" style="width:100%;min-height:42px;font-family:monospace;font-weight:900;">
      <button type="button" class="btn btn-sm" id="admWipeRegChatBtn" style="width:100%;min-height:42px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;justify-content:center;">
        Очистить региональный чат на сервере D1
      </button>
    `;

    const modsBodyHtml = `
      <input type="text" id="admAddModIdInput" class="input" placeholder="ID рыбака (например: FP_89AAA001)" style="width:100%;min-height:40px;font-family:monospace;text-transform:uppercase;">
      <input type="text" id="admAddModLabelInput" class="input" placeholder="Имя / Примечание" style="width:100%;min-height:40px;">
      <button type="button" class="btn btn-sm btn-good" id="admAddModConfirmBtn" style="width:100%;min-height:40px;font-weight:900;justify-content:center;">
        + Назначить модератором Круга
      </button>
      <div id="admScrollBoxModsList" data-adm-scroll-box="mods_list" style="display:flex;flex-direction:column;gap:6px;max-height:280px;overflow-y:auto;">
        ${adminList.map(adm => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:12px;">
            <span><b style="font-family:monospace;color:var(--good);">${escapeHtml(adm.id)}</b> • ${escapeHtml(adm.label)}</span>
            ${DEFAULT_ADMIN_IDS.includes(adm.id)
              ? `<span class="pill pill-good" style="font-size:10px;">Владелец</span>`
              : `<button type="button" class="btn btn-sm" data-adm-remove-mod="${escapeHtml(adm.id)}" data-adm-remove-label="${escapeHtml(adm.label)}" style="min-height:44px;padding:2px 8px;color:var(--bad);">Снять</button>`}
          </div>
        `).join('')}
      </div>
    `;

    const allChatMsgsCount = Array.isArray(s.chatMessages) ? s.chatMessages.length : 0;
    const unreadChatMsgsCount = Array.isArray(s.chatMessages) ? s.chatMessages.filter(m => m && m.unread).length : 0;
    const activeUgcCount = deduplicateActiveUgcReports(Array.isArray(db.ugcReports) && db.ugcReports.length > 0 ? db.ugcReports : getAdminUgcReportsCache()).length;
    tabContentHtml = [
      renderAdminAccordionCard({
        id: 'adm_blk_ugc_reports_mod',
        title: '3.0-А Жалобы и модерация чатов (UGC)',
        badgeHtml: `<span class="pill ${activeUgcCount > 0 ? 'pill-warn' : 'pill-good'}" style="font-size:10px;">Жалоб: ${activeUgcCount}</span>`,
        borderColor: 'var(--warn)',
        bodyHtml: renderAdminUgcReportsPanelHtml(db)
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_livechats',
        title: '3.0 Чаты и личные диалоги',
        badgeHtml: `<span class="pill ${unreadChatMsgsCount > 0 ? 'pill-bad' : 'pill-good'}" style="font-size:10px;">${unreadChatMsgsCount > 0 ? `Новых: +${unreadChatMsgsCount}` : `Сообщений: ${allChatMsgsCount}`}</span>`,
        borderColor: 'var(--good)',
        bodyHtml: `<div id="admEmbeddedChatsBox"></div>`
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_points',
        title: '3.1 Точки на сервере (Круг, Слипы, SOS)',
        badgeHtml: `<span class="pill pill-accent" style="font-size:10px;">Точек: ${visibleSrvPoints.length}</span>`,
        borderColor: 'var(--accent)',
        bodyHtml: pointsBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_regchats',
        title: '3.2 Очистка региональных чатов',
        badgeHtml: `<span class="pill pill-warn" style="font-size:10px;">Каналов: ${regChatKeys.length}</span>`,
        borderColor: 'var(--warn)',
        bodyHtml: regChatsBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_mods',
        title: '3.3 Модераторы Круга',
        badgeHtml: `<span class="pill" style="font-size:10px;">Модераторов: ${adminList.length}</span>`,
        borderColor: 'var(--border)',
        bodyHtml: modsBodyHtml
      })
    ].join('');

  } else {
    // ВКЛАДКА 4: ЩИТ ИБ, ПОЛИТИКИ (152-ФЗ) И ОШИБКИ
    const polState = resolveLatestAdminPolicyState(db);
    const editableSectionsStr = formatPolicySectionsToEditableText(
      Array.isArray(polState.sections) && polState.sections.length > 0 ? polState.sections : DEFAULT_POLICY_SECTIONS
    );
    const consentsMap = (db && db.userConsents && typeof db.userConsents === 'object') ? db.userConsents : {};
    const acceptedCurrCount = Object.values(consentsMap).filter(c => c && c.policyVersion === polState.policyVersion && c.chkPrivacy && c.chkTerms).length;

    const policyBodyHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:11px;">
        <span>Активная редакция: <b style="color:var(--accent);">${escapeHtml(polState.policyVersion || '2026.11.10-v2.8.3')}</b></span>
        <span>Приняли в D1: <b style="color:var(--good);">${acceptedCurrCount} чел.</b></span>
        <button type="button" class="btn btn-sm" id="admBumpPolicyVerBtn" style="min-height:44px;padding:2px 8px;font-size:10.5px;font-weight:800;">+ Новая дата/номер</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <div>
          <label style="font-size:10.5px;font-weight:800;color:var(--muted);">РЕДАКЦИЯ ПОЛИТИКИ:</label>
          <input type="text" id="admPolicyVerInput" class="input" value="${escapeHtml(polState.policyVersion || '2026.11.10-v2.8.3')}" style="width:100%;min-height:40px;font-weight:800;">
        </div>
        <div>
          <label style="font-size:10.5px;font-weight:800;color:var(--muted);">ВЕРСИЯ ПРИЛОЖЕНИЯ:</label>
          <input type="text" id="admPolicyAppVerInput" class="input" value="${escapeHtml(polState.appVersion || '2.8.3')}" style="width:100%;min-height:40px;font-weight:800;">
        </div>
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:800;color:var(--muted);">КРАТКОЕ ОПИСАНИЕ ИЗМЕНЕНИЙ (SUMMARY В ШАПКЕ ОКНА СОГЛАШЕНИЯ):</label>
        <input type="text" id="admPolicySummaryInput" class="input" value="${escapeHtml(polState.summary || '')}" placeholder="Краткое описание изменений в политике..." style="width:100%;min-height:40px;">
      </div>
      <div>
        <label style="font-size:10.5px;font-weight:800;color:var(--muted);">ПОЛНЫЙ ТЕКСТ И РАЗДЕЛЫ СОГЛАШЕНИЯ (ЗАПИСЫВАЮТСЯ В ОКРУЖЕНИЕ КЛИЕНТОВ):</label>
        <textarea id="admPolicySectionsTextarea" class="input" rows="8" style="width:100%;min-height:150px;font-size:11.5px;line-height:1.42;font-family:inherit;resize:vertical;">${escapeHtml(editableSectionsStr)}</textarea>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1.5fr;gap:8px;">
        <button type="button" class="btn btn-sm" id="admPreviewPolicyModalBtn" style="min-height:42px;font-weight:800;justify-content:center;">
          Предпросмотр окна
        </button>
        <button type="button" class="btn btn-good" id="admPublishPolicyVerBtn" style="min-height:42px;font-weight:900;justify-content:center;">
          Отправить в клиентские сессии
        </button>
      </div>
    `;

    const secRep = getMergedSecurityAuditReport();
    const c = secRep.counters || {};
    const factorDefs = [
      { key: 'sqli', short: '01 SQL-инъекции', count: c.sqli || 0 },
      { key: 'idor', short: '02 IDOR / BOLA', count: c.idor || 0 },
      { key: 'mass_assign', short: '03 Формы / Роли', count: c.mass_assign || 0 },
      { key: 'deserialization', short: '04 Файлы / JSON', count: c.deserialization || 0 },
      { key: 'data_exposure', short: '05 Утечки API', count: c.data_exposure || 0 },
      { key: 'brute_force', short: '06 Анти-Брутфорс', count: c.brute_force || 0 },
      { key: 'xss', short: '07 Анти-XSS', count: c.xss || 0 }
    ];
    const filteredEvs = getAdminSecurityFactorFilter() === 'all'
      ? secRep.events
      : secRep.events.filter(ev => ev.factorKey === getAdminSecurityFactorFilter());

    const shieldBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        ${factorDefs.map(f => `
          <div style="padding:7px 9px;background:var(--panel);border:1px solid ${f.count > 0 ? 'var(--warn)' : 'var(--border)'};border-radius:8px;display:flex;justify-content:space-between;align-items:center;font-size:11.5px;">
            <b>${f.short}</b>
            <span class="pill ${f.count > 0 ? 'pill-warn' : 'pill-good'}" style="font-size:9.5px;">${f.count > 0 ? `Блок: ${f.count}` : 'OK'}</span>
          </div>
        `).join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-accent" id="admRunSecuritySelfTestBtn" style="min-height:40px;font-weight:800;justify-content:center;">
          Тест 7 рубежей ИБ
        </button>
        <button type="button" class="btn btn-sm btn-good" id="admSyncSecurityAuditBtn" style="min-height:40px;font-weight:800;justify-content:center;">
          Синхронизировать
        </button>
        <button type="button" class="btn btn-sm" id="admClearSecurityAuditBtn" style="grid-column:1 / -1;min-height:38px;font-weight:800;justify-content:center;">
          Очистить журнал ИБ (${secRep.totalBlocked})
        </button>
      </div>
      <div id="admScrollBoxSecurityEvents" data-adm-scroll-box="security_events" style="display:flex;flex-direction:column;gap:5px;max-height:200px;overflow-y:auto;">
        ${filteredEvs.length === 0 ? `
          <div style="padding:10px;background:var(--panel);border-radius:8px;text-align:center;color:var(--muted);font-size:11.5px;">
            Атак не зафиксировано. Все 7 рубежей бэкенда активны.
          </div>
        ` : filteredEvs.slice(0, 20).map(ev => `
          <div style="padding:7px 10px;background:var(--panel);border:1px solid var(--border);border-radius:7px;font-size:11px;">
            <b style="color:var(--accent);">[${escapeHtml(ev.factorTitle || ev.factorKey)}]</b> — ${escapeHtml(ev.detail || '')}
          </div>
        `).join('')}
      </div>
    `;

    const localErrs = (typeof window !== 'undefined' && typeof window.__KLEV_GET_CLIENT_ERRORS__ === 'function')
      ? window.__KLEV_GET_CLIENT_ERRORS__()
      : [];
    const remoteErrs = Array.isArray(db.clientErrors) ? db.clientErrors : [];
    const errList = [...localErrs, ...remoteErrs].slice(0, 15);
    const errorsBodyHtml = `
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-accent" id="admTestErrorCaptureBtn" style="min-height:38px;font-weight:800;justify-content:center;">Тест перехвата</button>
        <button type="button" class="btn btn-sm" id="admClearErrorLogBtn" style="min-height:38px;font-weight:800;justify-content:center;">Очистить (${errList.length})</button>
      </div>
      <div id="admScrollBoxClientErrors" data-adm-scroll-box="client_errors" style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;">
        ${errList.length === 0 ? `<div style="padding:10px;text-align:center;color:var(--muted);font-size:11.5px;">Сбоев на клиентах не зафиксировано.</div>` : errList.map(er => `
          <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:7px;font-size:11px;">
            <b style="color:var(--warn);">[${escapeHtml(er.type || 'ERR')}]</b> ${escapeHtml(er.msg || '')}
          </div>
        `).join('')}
      </div>
    `;

    tabContentHtml = [
      renderAdminAccordionCard({
        id: 'adm_blk_policy',
        title: '4.1 Политика и согласия (152-ФЗ)',
        badgeHtml: `<span class="pill pill-warn" style="font-size:10px;">${escapeHtml(polState.policyVersion || '2026.11.10-v2.8.3')}</span>`,
        borderColor: 'var(--warn)',
        bodyHtml: policyBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_shield',
        title: '4.2 Щит ИБ (7 рубежей)',
        badgeHtml: `<span class="pill ${secRep.totalBlocked === 0 ? 'pill-good' : 'pill-warn'}" style="font-size:10px;">Блок: ${secRep.totalBlocked}</span>`,
        borderColor: 'var(--accent)',
        bodyHtml: shieldBodyHtml
      }),
      renderAdminAccordionCard({
        id: 'adm_blk_errors',
        title: '4.3 Журнал ошибок клиента',
        badgeHtml: `<span class="pill ${errList.length === 0 ? 'pill-good' : 'pill-warn'}" style="font-size:10px;">Сбоев: ${errList.length}</span>`,
        borderColor: 'var(--border)',
        bodyHtml: errorsBodyHtml
      })
    ].join('');
  }

  const needsMasterPassBanner = Boolean(db.authRequired || !getActiveAdminToken(s));
  const savedPassVal = '';
  const masterPassBannerHtml = needsMasterPassBanner ? `
    <div class="card" style="border:2px solid var(--warn);background:rgba(245,158,11,0.12);padding:12px;display:flex;flex-direction:column;gap:8px;">
      <div style="font-size:13px;font-weight:900;color:var(--warn);">Подключение к закрытой базе D1 (после очистки кэша)</div>
      <div style="font-size:11.5px;color:var(--text);line-height:1.4;">
        Введите серверный мастер-пароль Владельца (<code>ADMIN_SECRET_PASSWORD</code>), чтобы загрузить всех пользователей и точки из базы D1 и сохранить ключ в памяти приложения:
      </div>
      <input type="password" id="admInlineMasterPassInput" class="input" value="${escapeHtml(savedPassVal)}" placeholder="Введите мастер-пароль Владельца..." style="width:100%;min-height:42px;font-weight:800;">
      <button type="button" class="btn btn-good" id="admInlineMasterPassSaveBtn" style="width:100%;min-height:42px;font-weight:900;justify-content:center;">
        Сохранить пароль и загрузить базу D1
      </button>
    </div>
  ` : '';

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;padding-bottom:24px;">
      ${masterPassBannerHtml}
      ${(typeof document !== 'undefined' && document.getElementById('adminTopTabBar')) ? '' : `
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:6px;background:var(--panel);border:1.5px solid var(--accent);border-radius:10px;">
        <button type="button" class="btn btn-sm ${getAdminRuntimeSnapshot().activeAdminSubTab === 'dashboard' ? 'btn-accent' : ''}" data-adm-subtab-btn="dashboard" style="min-height:40px;padding:4px 2px;font-size:11px;font-weight:900;justify-content:center;">
          1. Сервер·D1
        </button>
        <button type="button" class="btn btn-sm ${getAdminRuntimeSnapshot().activeAdminSubTab === 'users_beta' ? 'btn-accent' : ''}" data-adm-subtab-btn="users_beta" style="min-height:40px;padding:4px 2px;font-size:11px;font-weight:900;justify-content:center;">
          2. Бета·Люди
        </button>
        <button type="button" class="btn btn-sm ${getAdminRuntimeSnapshot().activeAdminSubTab === 'moderation' ? 'btn-accent' : ''}" data-adm-subtab-btn="moderation" style="min-height:40px;padding:4px 2px;font-size:11px;font-weight:900;justify-content:center;">
          3. Чаты·Точки
        </button>
        <button type="button" class="btn btn-sm ${getAdminRuntimeSnapshot().activeAdminSubTab === 'security_policy' ? 'btn-accent' : ''}" data-adm-subtab-btn="security_policy" style="min-height:40px;padding:4px 2px;font-size:11px;font-weight:900;justify-content:center;">
          4. 152-ФЗ·ИБ
        </button>
      </div>`}
      ${tabContentHtml}
    </div>
  `;
  try {
    if (typeof document !== 'undefined' && document.body) document.body.style.overflow = '';
  } catch (e) {}
  const admChatsBox = container.querySelector('#admEmbeddedChatsBox');
  if (admChatsBox) {
    renderChatsSection(admChatsBox);
  } else {
    setChatUiState({ isFullScreenChatOpen: false });
    mountFullScreenChatOverlayPortal('');
  }
  _host.bindAdminSectionEvents(container, users);
  restoreAdminScrollPositions(container, scrollSnapshot);
}

