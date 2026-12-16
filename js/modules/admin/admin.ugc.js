/**
 * @file admin.ugc.js
 * @description Модерация UGC-жалоб и санкций в админ-панели.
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


let _host = {
  renderAdminSection: () => {},
  isAdminUserInteracting: () => false,
  scheduleDeferredAdminSectionRender: () => {},
};
export function bindAdminUgcHost(hostObj = {}) {
  _host = { ..._host, ...hostObj };
}
export function getAdminUgcReportsCache() { return _adminUgcReportsCache; }
export function setAdminUgcReportsCache(v) { _adminUgcReportsCache = Array.isArray(v) ? v : []; }
export function getAdminUgcReportsState() { return { cache: _adminUgcReportsCache, loading: _adminUgcReportsLoading, lastFetchTs: _lastAdminUgcReportsFetchTs }; }

let _adminUgcReportsCache = [];
let _adminUgcReportsLoading = false;
let _lastAdminUgcReportsFetchTs = 0;
let _lastAdminUgcReportsSignature = '';

export function deduplicateActiveUgcReports(rawList = []) {
  if (!Array.isArray(rawList)) return [];
  const sorted = [...rawList].sort((a, b) => (Number(b?.created_at) || 0) - (Number(a?.created_at) || 0));
  const seenIds = new Set();
  const seenTargets = new Set();
  const seenAuthorMsgs = new Set();
  const result = [];
  for (const r of sorted) {
    if (!r) continue;
    const st = String(r.status || 'reported').toLowerCase();
    if (st === 'resolved' || st === 'deleted') continue;
    const repId = String(r.id || '').trim();
    if (repId && seenIds.has(repId)) continue;
    const targetType = String(r.target_type || r.targetType || 'chat').toLowerCase();
    const targetId = String(r.target_id || r.targetId || repId).trim();
    const targetKey = `${targetType}:${targetId}`;
    if (targetId && seenTargets.has(targetKey)) continue;
    const authorId = String(r.author_id || r.authorId || '').trim().toUpperCase();
    const msgTxt = String(r.message_text || r.messageText || '').trim().toLowerCase();
    const authorMsgKey = (authorId && msgTxt) ? `${authorId}::${msgTxt}` : '';
    if (authorMsgKey && seenAuthorMsgs.has(authorMsgKey)) continue;
    if (repId) seenIds.add(repId);
    if (targetId) seenTargets.add(targetKey);
    if (authorMsgKey) seenAuthorMsgs.add(authorMsgKey);
    result.push(r);
  }
  return result;
}

export async function fetchAdminUgcReports(forceToast = false) {
  const tok = getActiveAdminToken();
  if (!tok) return _adminUgcReportsCache;
  if (_adminUgcReportsLoading && !forceToast) return _adminUgcReportsCache;
  _adminUgcReportsLoading = true;
  _lastAdminUgcReportsFetchTs = Date.now();
  try {
    const res = await workerFetch('/api/admin/ugc-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': tok || '' },
      body: JSON.stringify({ adminToken: tok, token: tok })
    }, 6500, 1).catch(() => null);
    if (res && res.ok) {
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.reports)) {
        const cleanReports = deduplicateActiveUgcReports(data.reports);
        const nextSig = cleanReports.map(r => `${r.id || ''}:${r.status || ''}:${r.created_at || ''}`).join('|');
        const sigChanged = nextSig !== _lastAdminUgcReportsSignature;
        _lastAdminUgcReportsSignature = nextSig;
        _adminUgcReportsCache = cleanReports;
        if (!getAdminRuntimeSnapshot().adminDashboardCache) patchAdminRuntimeSnapshot({ adminDashboardCache: {} });
        getAdminRuntimeSnapshot().adminDashboardCache.ugcReports = cleanReports;
        if (!forceToast && !sigChanged) {
          _adminUgcReportsLoading = false;
          return _adminUgcReportsCache;
        }
      }
    }
  } catch (_e) {}
  _adminUgcReportsLoading = false;
  if (forceToast) {
    showToast(`Жалобы обновлены (${_adminUgcReportsCache.length})`, 'good');
  }
  if (!forceToast && _host.isAdminUserInteracting(3000)) {
    _host.scheduleDeferredAdminSectionRender();
    return _adminUgcReportsCache;
  }
  _host.renderAdminSection();
  return _adminUgcReportsCache;
}

export function renderAdminUgcReportsPanelHtml(db = {}) {
  const rawReports = Array.isArray(db.ugcReports) && db.ugcReports.length > 0
    ? db.ugcReports
    : _adminUgcReportsCache;
  const reports = deduplicateActiveUgcReports(rawReports);
  return `
    <div id="admUgcReportsSection" style="display:flex;flex-direction:column;gap:8px;">
      <div style="display:flex;justify-content:flex-end;align-items:center;gap:8px;">
        <button type="button" class="btn btn-sm btn-accent" id="admRefreshUgcReportsBtn" style="min-height:44px;padding:4px 12px;font-weight:800;">
          ${_adminUgcReportsLoading ? 'Загрузка...' : 'Обновить жалобы'}
        </button>
      </div>
      ${reports.length === 0 ? `
        <div style="padding:12px;text-align:center;color:var(--muted);background:var(--panel);border:1px dashed var(--border);border-radius:12px;font-size:12px;">
          Активных жалоб нет.
        </div>
      ` : `
        <div id="admScrollBoxUgcReports" data-adm-scroll-box="ugc_reports" style="display:flex;flex-direction:column;gap:8px;max-height:460px;overflow-y:auto;">
          ${reports.map(r => {
            const repId = String(r.id || '');
            const targetId = String(r.target_id || r.targetId || '');
            const authorFid = String(r.author_id || r.authorId || '').trim();
            const authorName = String(r.author_name || r.authorName || authorFid || 'Рыболов').trim();
            const displayAuthor = (authorFid && authorName.toUpperCase().includes(authorFid.toUpperCase()))
              ? authorName
              : (authorFid ? `${authorName} (${authorFid})` : authorName);
            const reporterId = String(r.reporter_id || r.reporterId || 'anon').trim();
            const reporterName = String(r.reporter_name || r.reporterName || reporterId).trim();
            const displayReporter = (reporterId && reporterName.toUpperCase().includes(reporterId.toUpperCase()))
              ? reporterName
              : (reporterId ? `${reporterName} (${reporterId})` : reporterName);
            const chanId = String(r.channel_id || r.channelId || r.target_type || 'circle');
            const msgTxt = String(r.message_text || r.messageText || r.reason || '');
            const st = String(r.status || 'reported');
            const tsStr = r.created_at ? new Date(Number(r.created_at)).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
            return `
              <div style="padding:12px;background:var(--panel);border:1px solid ${st === 'reported' ? 'var(--warn)' : 'var(--border)'};border-radius:12px;display:flex;flex-direction:column;gap:8px;font-size:12px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <b style="color:var(--warn);">${escapeHtml(displayAuthor)}</b>
                  <div style="display:flex;gap:8px;align-items:center;">
                    <span class="pill ${st === 'reported' ? 'pill-warn' : 'pill-good'}" style="font-size:10px;">${escapeHtml(st)}</span>
                    <span style="font-size:11px;color:var(--muted);">${escapeHtml(tsStr)}</span>
                  </div>
                </div>
                <div style="padding:8px;background:var(--card);border-left:3px solid var(--accent);border-radius:6px;color:var(--text);word-break:break-word;">
                  ${escapeHtml(msgTxt || 'Контент без текста')}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--muted);">
                  <span>Канал: <code>${escapeHtml(chanId)}</code></span>
                  <span>Заявитель: <b>${escapeHtml(displayReporter)}</b></span>
                </div>
                <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
                  <button type="button" class="btn btn-sm" data-adm-sanction="warn" data-adm-ugc-sanction="warn" data-adm-sanction-fid="${escapeHtml(authorFid)}" data-fisher-id="${escapeHtml(authorFid)}" data-adm-sanction-name="${escapeHtml(authorName)}" data-adm-report-id="${escapeHtml(repId)}" data-report-id="${escapeHtml(repId)}" data-target-id="${escapeHtml(targetId)}" data-channel-id="${escapeHtml(chanId)}" style="min-height:36px;font-size:11px;font-weight:800;color:var(--warn);border-color:rgba(245,158,11,0.45);justify-content:center;">
                    Предупреждение
                  </button>
                  <button type="button" class="btn btn-sm" data-adm-sanction="mute_8h" data-adm-ugc-sanction="mute_8h" data-adm-sanction-fid="${escapeHtml(authorFid)}" data-fisher-id="${escapeHtml(authorFid)}" data-adm-sanction-name="${escapeHtml(authorName)}" data-adm-report-id="${escapeHtml(repId)}" data-report-id="${escapeHtml(repId)}" data-target-id="${escapeHtml(targetId)}" data-channel-id="${escapeHtml(chanId)}" style="min-height:36px;font-size:11px;font-weight:800;color:var(--warn);border-color:rgba(245,158,11,0.45);justify-content:center;">
                    Бан чатов 8 ч
                  </button>
                  <button type="button" class="btn btn-sm" data-adm-sanction="mute_24h" data-adm-ugc-sanction="mute_24h" data-adm-sanction-fid="${escapeHtml(authorFid)}" data-fisher-id="${escapeHtml(authorFid)}" data-adm-sanction-name="${escapeHtml(authorName)}" data-adm-report-id="${escapeHtml(repId)}" data-report-id="${escapeHtml(repId)}" data-target-id="${escapeHtml(targetId)}" data-channel-id="${escapeHtml(chanId)}" style="min-height:36px;font-size:11px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);justify-content:center;">
                    Бан чатов 24 ч
                  </button>
                  <button type="button" class="btn btn-sm" data-adm-sanction="mute_forever" data-adm-ugc-sanction="mute_forever" data-adm-sanction-fid="${escapeHtml(authorFid)}" data-fisher-id="${escapeHtml(authorFid)}" data-adm-sanction-name="${escapeHtml(authorName)}" data-adm-report-id="${escapeHtml(repId)}" data-report-id="${escapeHtml(repId)}" data-target-id="${escapeHtml(targetId)}" data-channel-id="${escapeHtml(chanId)}" style="min-height:36px;font-size:11px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);justify-content:center;">
                    Бан чатов навсегда
                  </button>
                  <button type="button" class="btn btn-sm" data-adm-sanction="guest_restrict" data-adm-ugc-sanction="guest_restrict" data-adm-sanction-fid="${escapeHtml(authorFid)}" data-fisher-id="${escapeHtml(authorFid)}" data-adm-sanction-name="${escapeHtml(authorName)}" data-adm-report-id="${escapeHtml(repId)}" data-report-id="${escapeHtml(repId)}" data-target-id="${escapeHtml(targetId)}" data-channel-id="${escapeHtml(chanId)}" style="min-height:36px;font-size:11px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);justify-content:center;">
                    Блок функций (Гость)
                  </button>
                  <button type="button" class="btn btn-sm btn-good" data-adm-sanction="clear" data-adm-ugc-sanction="clear" data-adm-sanction-fid="${escapeHtml(authorFid)}" data-fisher-id="${escapeHtml(authorFid)}" data-adm-sanction-name="${escapeHtml(authorName)}" data-adm-report-id="${escapeHtml(repId)}" data-report-id="${escapeHtml(repId)}" data-target-id="${escapeHtml(targetId)}" data-channel-id="${escapeHtml(chanId)}" style="min-height:36px;font-size:11px;font-weight:800;justify-content:center;">
                    Снять санкции / Закрыть
                  </button>
                  <button type="button" class="btn btn-sm" data-adm-sanction="delete_msg" data-adm-ugc-sanction="delete_msg" data-adm-sanction-fid="${escapeHtml(authorFid)}" data-fisher-id="${escapeHtml(authorFid)}" data-adm-sanction-name="${escapeHtml(authorName)}" data-adm-report-id="${escapeHtml(repId)}" data-report-id="${escapeHtml(repId)}" data-target-id="${escapeHtml(targetId)}" data-channel-id="${escapeHtml(chanId)}" data-message-text="${escapeHtml(msgTxt)}" style="grid-column:1 / -1;min-height:38px;font-size:11.5px;font-weight:900;color:#fff;background:rgba(239,68,68,0.22);border-color:var(--bad);justify-content:center;">
                    Удалить запись из чата
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}
const renderAdminUgcReportsSectionHtml = renderAdminUgcReportsPanelHtml;
