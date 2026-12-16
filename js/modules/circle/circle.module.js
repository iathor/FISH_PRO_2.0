/**
 * @file circle.module.js
 * @description Модуль «Клёв ПРО: Круг» и выделенная вкладка « Чаты» (Ревизия 2.1.1):
 * - Ультракороткая бинарная упаковка V3 (#p=KP1_<28_символов>) со встроенным 20-битным ID рыбака (FP_89AAA001).
 * - Автоматическая привязка ID рыбака (FP_89AAA001) ко всем точкам: Круг, Экипаж 72ч, SOS, Мастерская, Закладки и Уловы.
 * - Автокопирование ID рыбака (FP_89AAA001) и ключей Экипажа (KP-XXXX) в 1 касание (data-copy-fisher-id).
 * - Разделение всех событий на « МОИ» (с возможностью удаления ) и « ЧУЖИЕ» (только скрытие / возврат ).
 * - Компактный список событий (.circle-compact-list) с раскрывающимися деталями без «взрыва ленты».
 * - Выделенная вкладка « Чаты» на нижней панели навигации + отправка карточки улова прямо в чат.
 * - Закрытый режим Супер-Админа (только для Владельца + управляемая База Администраторов с синхронизацией).
 */
import { events, KLEV_EVENTS, safeModuleRun } from '../../core/events.js?v=2.9.2-r286';
import { evaluatePasswordStrength, getActiveAtmosphereProfile, triggerAtmosphereImpulse, mountAuthAtmosphereCanvas } from '../../ui/weather-atmosphere.js?v=2.9.3-r322';
import { resolveRegionalBackdropSnapshot } from '../../ui/regional-backdrops.js?v=2.9.3-r322';
import {
  TEMP_GUEST_FISHER_ID_RE,
  PERM_FISHER_ID_RE,
  normalizeFisherId as _authNormalizeFisherId,
  isTemporaryGuestFisherId,
  isAuthenticatedUserProfile,
  isOwnerOrAdminProfile,
  buildAuthHeadersForProfile,
  sanitizePersistedSessionProfile
} from '../../core/auth.session.js?v=2.9.2-r286';
import {
  isCircleItemMine as _ownershipIsCircleItemMine,
  isCircleItemHidden,
  canUserAccessCrewItem,
  filterCircleItemsByOwnership
} from './circle.ownership.js?v=2.9.2-r286';
import {
  DB_GATEWAY_CATALOG,
  getCustomDbRelayBridgeUrl,
  setCustomDbRelayBridgeUrl,
  getEffectiveGatewayCatalog,
  getLastActiveDbGatewayLabel,
  getPinnedDbGatewayKind,
  setPinnedDbGatewayKind,
  getGatewayDiagnosticsState,
  resetNearbySyncInFlight,
  workerFetch,
  pullRelayPackets,
  runAdminGatewayDatabaseDiagnostics,
  syncNearbyCirclePointsFromServer
} from './circle.api.js?v=2.9.2-r286';
import {
  formatCleanPeerTitle,
  renderChatsSubView,
  renderFullScreenChatWindowHtml,
  mountFullScreenChatOverlayPortal,
  renderChatsSection as _renderChatsSectionImpl
} from './circle.chat.js?v=2.9.2-r286';
import {
  CIPHER_SALT,
  E2E_PREFIX,
  fnv1a32,
  deriveSecureAuthToken,
  encryptChatPayload,
  decryptChatPayload
} from './circle.crypto.js?v=2.9.3-r333';
import {
  BLOCKED_FISHER_IDS_STORAGE_KEY,
  BLOCKED_FISHERS_META_STORAGE_KEY,
  BLOCKED_BY_PEERS_STORAGE_KEY,
  CREW_KICKED_MAP_STORAGE_KEY,
  REPORTED_UGC_IDS_STORAGE_KEY,
  MODERATION_SANCTION_STATE_KEY,
  getBlockedFisherIds,
  getBlockedFishersMetaList,
  getBlockedByPeersList,
  saveBlockedByPeersList,
  isPeerBlockingMe,
  getReportedUgcIds,
  getCrewKickedMap,
  getCrewKickedIdsForCrew,
  addCrewKickedMemberLocal as _addCrewKickedMemberStorage
} from './circle.moderation.js?v=2.9.3-r333';
import {
  bindOffGridHost,
  crc16Ccitt,
  getOrCreateZeroTrustIdentityKeys,
  signZeroTrustPacket,
  verifyZeroTrustPacket,
  encryptZeroTrustAesGcm,
  decryptZeroTrustAesGcm,
  encodeAfskFrame,
  decodeAfskFrameFromBits,
  computeDistanceAndBearing,
  getDeadmanSwitchState,
  saveDeadmanSwitchState,
  syncDeadmanSwitchToServer,
  getOffGridOutboxQueue,
  enqueueOffGridMicroPacket,
  flushOffGridOutboxQueue,
  openOffGridCommModal
} from './circle.offgrid.js?v=2.9.3-r342';
import {
  bindSharePointsHost,
  CIRCLE_HEX_TTL_HOURS,
  CIRCLE_HEX_TTL_MS,
  getCircleHexDecayState,
  getEffectiveCircleRadiusKm,
  computeHexPolygonForCircle,
  blurCoordsForCircle,
  getUserExpertRank,
  evaluateWorkshopRigMatch,
  encodeSharePack,
  decodeSharePack,
  createSharePackFromContext,
  purgeExpiredCircleItems,
  openShareCatchToChatModal,
  importSharePackToken,
  evaluateCircleFieldConfirmation,
  openAddThematicMapPointModal,
  openShareModalForCurrentContext,
  openImportPackModal
} from './circle.share-points.js?v=2.9.3-r342';
import {
  bindVipAdminBridgeHost,
  getLastAdminDashboardFetchTs,
  setLastAdminDashboardFetchTs,
  getCachedUserVipSnap,
  openFullServerWebConsoleModal,
  fetchSuperAdminDashboardData,
  ADMIN_LOCAL_POLICY_STATE_KEY,
  comparePolicyRevisions,
  resolveLatestAdminPolicyState,
  getRemovedBetaTestersSet,
  saveRemovedBetaTestersSet,
  getEffectiveBetaTestersList,
  pushBetaRegistryToCloudRelay,
  verifyBetaTesterStatusFromCloud,
  saveLocalBetaTestersList,
  getEffectiveBetaGateConfig,
  saveLocalBetaGateConfig,
  renderAdminSection,
  renderProfileVipSlot,
  exportUserServerDataToFile,
  openVipRequestModal,
  syncUserVipStatusOnBoot
} from './circle.vip-admin-bridge.js?v=2.9.3-r342';
import {
  bindAuthSyncHost,
  getAuthRequestInFlight,
  isMobileClientEnvironment,
  isMobileGuestRestricted,
  syncMobileGuestDomState,
  promptMobileGuestAuth,
  openWelcomeOnboardingGuideModal,
  buildProfileCloudSnapshot,
  applyCloudProfileToDevice,
  authenticateAndSyncAccount,
  logoutCurrentFisherAccount,
  syncCurrentProfileToCloudIfLoggedIn,
  syncRemotePolicyFromServer,
  checkAndEnforcePolicyVersionOnStartup,
  revokeGeoDistributionConsentAndPurge,
  openDeleteUserAccountConfirmModal,
  closeGlassAuthModal,
  openGlassAuthModal,
  openAuthAndBackupModal
} from './circle.auth-sync.js?v=2.9.3-r342';
import {
  bindRelayChatUiHost,
  checkMissedBackgroundChatMessagesOnStartup,
  markChatNotificationsRead,
  syncCircleNavBadge,
  navigateToNotificationTarget,
  pushAppNotification,
  pushEncryptedRelayPacket,
  pollCircleUpdates,
  pollEncryptedRelayPackets,
  isAutoGeneratedShareChatMessage,
  appendIncomingChatMessage,
  sendFishermanChatMessage,
  openNotificationsModal,
  executeCrewMemberKick,
  openCrewKickManagementModal,
  openCreateCrewFromDmModal,
  bindChatViewEvents
} from './circle.relay-chat-ui.js?v=2.9.3-r342';

export {
  CIPHER_SALT,
  E2E_PREFIX,
  fnv1a32,
  deriveSecureAuthToken,
  encryptChatPayload,
  decryptChatPayload,
  BLOCKED_FISHER_IDS_STORAGE_KEY,
  BLOCKED_FISHERS_META_STORAGE_KEY,
  BLOCKED_BY_PEERS_STORAGE_KEY,
  CREW_KICKED_MAP_STORAGE_KEY,
  REPORTED_UGC_IDS_STORAGE_KEY,
  MODERATION_SANCTION_STATE_KEY,
  getBlockedFisherIds,
  getBlockedFishersMetaList,
  getBlockedByPeersList,
  saveBlockedByPeersList,
  isPeerBlockingMe,
  getReportedUgcIds,
  getCrewKickedMap,
  getCrewKickedIdsForCrew,
  crc16Ccitt,
  getOrCreateZeroTrustIdentityKeys,
  signZeroTrustPacket,
  verifyZeroTrustPacket,
  encryptZeroTrustAesGcm,
  decryptZeroTrustAesGcm,
  encodeAfskFrame,
  decodeAfskFrameFromBits,
  computeDistanceAndBearing,
  getDeadmanSwitchState,
  saveDeadmanSwitchState,
  syncDeadmanSwitchToServer,
  getOffGridOutboxQueue,
  enqueueOffGridMicroPacket,
  flushOffGridOutboxQueue,
  openOffGridCommModal,
  CIRCLE_HEX_TTL_HOURS,
  CIRCLE_HEX_TTL_MS,
  getCircleHexDecayState,
  getEffectiveCircleRadiusKm,
  computeHexPolygonForCircle,
  blurCoordsForCircle,
  getUserExpertRank,
  evaluateWorkshopRigMatch,
  encodeSharePack,
  decodeSharePack,
  createSharePackFromContext,
  purgeExpiredCircleItems,
  openShareCatchToChatModal,
  importSharePackToken,
  evaluateCircleFieldConfirmation,
  openAddThematicMapPointModal,
  openShareModalForCurrentContext,
  openImportPackModal,
  openFullServerWebConsoleModal,
  fetchSuperAdminDashboardData,
  ADMIN_LOCAL_POLICY_STATE_KEY,
  resolveLatestAdminPolicyState,
  getRemovedBetaTestersSet,
  saveRemovedBetaTestersSet,
  getEffectiveBetaTestersList,
  pushBetaRegistryToCloudRelay,
  verifyBetaTesterStatusFromCloud,
  saveLocalBetaTestersList,
  getEffectiveBetaGateConfig,
  saveLocalBetaGateConfig,
  renderAdminSection,
  isMobileClientEnvironment,
  isMobileGuestRestricted,
  syncMobileGuestDomState,
  promptMobileGuestAuth,
  openWelcomeOnboardingGuideModal,
  buildProfileCloudSnapshot,
  applyCloudProfileToDevice,
  authenticateAndSyncAccount,
  logoutCurrentFisherAccount,
  syncCurrentProfileToCloudIfLoggedIn,
  syncRemotePolicyFromServer,
  checkAndEnforcePolicyVersionOnStartup,
  revokeGeoDistributionConsentAndPurge,
  openDeleteUserAccountConfirmModal,
  closeGlassAuthModal,
  openGlassAuthModal,
  openAuthAndBackupModal,
  checkMissedBackgroundChatMessagesOnStartup,
  markChatNotificationsRead,
  syncCircleNavBadge,
  navigateToNotificationTarget,
  pushAppNotification,
  pushEncryptedRelayPacket,
  pollCircleUpdates,
  pollEncryptedRelayPackets,
  isAutoGeneratedShareChatMessage,
  appendIncomingChatMessage,
  sendFishermanChatMessage,
  openNotificationsModal,
  executeCrewMemberKick,
  openCrewKickManagementModal,
  openCreateCrewFromDmModal,
  bindChatViewEvents
};
import { store } from '../../core/store.js?v=2.9.2-r286';
import { storage, calcGeoDistanceKm, safeJsonParse } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { APP_VERSION, APP_REVISION, APP_DISPLAY_VERSION, getSeasonalBaitsForContext, SPOT_CATEGORIES } from '../../core/config.js?v=2.9.2-r286';
import { detectBasinByCoords, isCoastalInBasin } from '../../data/basins.js?v=2.9.2-r286';
import { findNearestRussianSettlement, getNearestRussianWaters } from '../../data/russia-waters.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { escapeHtml, isAnonymousCallsignValid, createPill, showToast, openModal, closeModal, copyFisherIdToClipboard, openConfirmDeleteModal, openUserAgreementModal, isUserAgreementAccepted, downloadFileCrossPlatform, triggerSystemNotificationCrossPlatform, requestSystemNotificationsAccess, flashHighlightElement, isPolicyVersionAccepted, getSavedPolicyConsentMeta, POLICY_CONSENT_META_KEY, ACTIVE_POLICY_VERSION_DEFAULT, ACTIVE_APP_VERSION_DEFAULT, saveRemotePolicyToClientEnv, getRemotePolicyFromClientEnv, parsePolicySectionsFromEditableText, formatPolicySectionsToEditableText, DEFAULT_POLICY_SECTIONS, isGeoDistributionConsentActive, ensureGeoDistributionConsent, setGeoDistributionConsentState } from '../../ui/components.js?v=2.9.2-r286';
import {
  RELAY_WORKER_URL,
  buildShareUrls,
  shareToTelegramChat,
  shareOrCopyPack,
  getTelegramUser,
  bindFisherIdWithTelegram,
  checkServerTelegramBindStatus,
  openBotChatInTelegram,
  syncToTelegramCloud,
  readFromTelegramCloud,
  triggerHaptic
} from '../../core/telegram.js?v=2.9.2-r286';
import {
  OWNER_BOUND_LOGIN,
  OWNER_BOUND_PIN_HASH,
  OWNER_BOUND_FISHER_ID,
  OWNER_SECONDARY_FISHER_ID,
  ADMIN_SAVED_CREDS_KEY,
  getSavedAdminCredentials,
  loadSavedAdminCredentials,
  saveAdminCredentialsToStorage,
  isAdminContourActive,
  getActiveAdminToken,
  isOwnerFisherId,
  isLoginOwnerMatch,
  isOwnerAdmin,
  getServerAdminSessionToken,
  setServerAdminSessionToken,
  setAdminAuthRequired
} from '../admin/admin.auth.js?v=2.9.2-r286';
import { setLocation } from '../geo/geo.module.js?v=2.9.2-r286';
import { calcDynamicRig } from '../forecast/forecast.module.js?v=2.9.2-r286';
export const CREW_TTL_MS = 72 * 60 * 60 * 1000;

// ── Механизмы модерации UGC (хранилище вынесено в circle.moderation.js) ──
export function addCrewKickedMemberLocal(crewKey = '', targetFisherId = '') {
  const ck = String(crewKey || '').trim().toUpperCase();
  const tf = String(targetFisherId || '').trim().toUpperCase();
  if (!ck || !tf) return;
  try {
    _addCrewKickedMemberStorage(ck, tf);
    const ident = getCurrentFisherIdentity();
    if (ident && ident.fisherId === tf) {
      const s = store.getState();
      const nextKeys = (s.userProfile?.unlockedCrewKeys || []).filter(k => String(k).toUpperCase() !== ck);
      store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { unlockedCrewKeys: nextKeys } });
      storage.saveSettings(store.getState());
    }
  } catch (e) {}
}

export function blockFisherAuthor(authorId = '', authorName = '') {
  const cleanId = String(authorId || '').trim().toUpperCase();
  if (!cleanId || isOwnerFisherId(cleanId)) return false;
  const dispName = String(authorName || cleanId).replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim() || cleanId;
  try {
    const cur = new Set(getBlockedFisherIds());
    cur.add(cleanId);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BLOCKED_FISHER_IDS_STORAGE_KEY, JSON.stringify(Array.from(cur)));
      const metaList = getBlockedFishersMetaList().filter(x => x.id !== cleanId);
      metaList.unshift({ id: cleanId, name: dispName, ts: Date.now() });
      localStorage.setItem(BLOCKED_FISHERS_META_STORAGE_KEY, JSON.stringify(metaList));
    }
  } catch (e) {}
  try {
    const ident = getCurrentFisherIdentity();
    workerFetch('/api/chat/block-peer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        blockerId: ident?.fisherId || '',
        blockerName: ident?.callsign || 'Рыболов',
        blockedId: cleanId,
        blockedName: dispName,
        action: 'block'
      })
    }, 4500, 1).catch(() => {});
  } catch (e) {}
  try {
    const s = store.getState();
    const filteredCircle = (s.circleItems || []).filter(it => {
      const fid = String(it?.fid || it?.authorId || it?.fisherId || '').trim().toUpperCase();
      return fid !== cleanId;
    });
    commitCircleItems(filteredCircle, 'ugc_block_author');
    const secCir = typeof document !== 'undefined' ? document.getElementById('secCircle') : null;
    if (secCir) render(secCir);
    const secChats = typeof document !== 'undefined' ? document.getElementById('secChats') : null;
    if (secChats || isFullScreenChatOpen) renderChatsSection(secChats);
  } catch (e) {}
  showToast(`Пользователь «${dispName}» заблокирован. Он не сможет писать вам в личный чат.`, 'info');
  return true;
}

export function unblockFisherAuthor(authorId = '') {
  const cleanId = String(authorId || '').trim().toUpperCase();
  if (!cleanId) return false;
  let dispName = cleanId;
  try {
    const prevMeta = getBlockedFishersMetaList();
    const found = prevMeta.find(x => x.id === cleanId);
    if (found && found.name) dispName = found.name;
    const cur = new Set(getBlockedFisherIds());
    cur.delete(cleanId);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BLOCKED_FISHER_IDS_STORAGE_KEY, JSON.stringify(Array.from(cur)));
      localStorage.setItem(BLOCKED_FISHERS_META_STORAGE_KEY, JSON.stringify(prevMeta.filter(x => x.id !== cleanId)));
    }
  } catch (e) {}
  try {
    const ident = getCurrentFisherIdentity();
    workerFetch('/api/chat/block-peer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        blockerId: ident?.fisherId || '',
        blockerName: ident?.callsign || 'Рыболов',
        blockedId: cleanId,
        action: 'unblock'
      })
    }, 4500, 1).catch(() => {});
  } catch (e) {}
  try {
    const secCir = typeof document !== 'undefined' ? document.getElementById('secCircle') : null;
    if (secCir) render(secCir);
    const secChats = typeof document !== 'undefined' ? document.getElementById('secChats') : null;
    if (secChats || isFullScreenChatOpen) renderChatsSection(secChats);
  } catch (e) {}
  showToast(`Пользователь «${dispName}» разблокирован.`, 'good');
  return true;
}

export function renderBlockedUsersListHtml() {
  const list = getBlockedFishersMetaList();
  if (list.length === 0) {
    return `<div style="font-size:11.5px;color:var(--muted);">Заблокированных пользователей нет.</div>`;
  }
  return `
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${list.map(u => `
        <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 12px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
          <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;">
            <b>${escapeHtml(u.name || u.id)}</b> <span style="color:var(--muted);font-family:var(--font-mono);font-size:11px;">(${escapeHtml(u.id)})</span>
          </div>
          <button type="button" class="btn btn-sm btn-good" data-unblock-fisher-id="${escapeHtml(u.id)}" style="min-height:44px;padding:4px 12px;font-size:11.5px;font-weight:800;">
            Разблокировать
          </button>
        </div>
      `).join('')}
    </div>
  `;
}

export function unblockAllFisherAuthors() {
  const list = getBlockedFishersMetaList();
  list.forEach(u => unblockFisherAuthor(u.id));
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(BLOCKED_FISHER_IDS_STORAGE_KEY);
      localStorage.removeItem(BLOCKED_FISHERS_META_STORAGE_KEY);
      localStorage.removeItem(REPORTED_UGC_IDS_STORAGE_KEY);
    }
  } catch (e) {}
  showToast('Список заблокированных пользователей очищен.', 'good');
  try {
    const secCir = typeof document !== 'undefined' ? document.getElementById('secCircle') : null;
    if (secCir) render(secCir);
    const secChats = typeof document !== 'undefined' ? document.getElementById('secChats') : null;
    if (secChats || isFullScreenChatOpen) renderChatsSection(secChats);
  } catch (e) {}
  return true;
}

export async function reportCircleUgcContent({ targetType = 'circle', targetId = '', channelId = '', messageText = '', authorId = '', authorName = '', reason = 'Нарушение правил сообщества (п. 3.5 Правил RuStore)' } = {}) {
  const cleanTargetId = String(targetId || '').trim();
  const cleanAuthorId = String(authorId || '').trim().toUpperCase();
  if (isOwnerFisherId(cleanAuthorId)) {
    return { ok: false, ignored: true };
  }
  const existingReportedSet = new Set(getReportedUgcIds());
  if (cleanTargetId && existingReportedSet.has(cleanTargetId)) {
    showToast('Жалоба на эту запись уже отправлена модератору.', 'info');
    return { ok: false, duplicate: true };
  }
  const isChatMsgReport = String(targetType || '') === 'chat_message' || Boolean(channelId);
  const cleanAuthorName = String(authorName || cleanAuthorId).replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim().slice(0, 64);
  const cleanText = String(messageText || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim().slice(0, 280);
  if (cleanTargetId) {
    try {
      existingReportedSet.add(cleanTargetId);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(REPORTED_UGC_IDS_STORAGE_KEY, JSON.stringify(Array.from(existingReportedSet)));
      }
      if (!isChatMsgReport) {
        _explicitlyDeletedLocalIds.add(cleanTargetId);
        _persistRelaySyncState();
      }
    } catch (e) {}
  }
  try {
    const s = store.getState();
    if (cleanTargetId && !isChatMsgReport) {
      store.dispatch({ type: 'HIDE_CIRCLE_ITEM', payload: cleanTargetId });
      const nextCircle = (s.circleItems || []).filter(it => it && String(it.id) !== cleanTargetId);
      commitCircleItems(nextCircle, 'ugc_report');
    }
    const secCir = typeof document !== 'undefined' ? document.getElementById('secCircle') : null;
    if (secCir) render(secCir);
    const secChats = typeof document !== 'undefined' ? document.getElementById('secChats') : null;
    if (secChats || isFullScreenChatOpen) renderChatsSection(secChats);
  } catch (e) {}
  showToast(
    isChatMsgReport
      ? 'Жалоба отправлена в панель модерации Админа (рассмотрение до 24 ч).'
      : 'Жалоба отправлена в панель модерации Админа (рассмотрение до 24 ч). Контент скрыт.',
    'info'
  );
  try {
    const ident = getCurrentFisherIdentity();
    await workerFetch('/api/circle/report', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({
        targetType: String(targetType || 'circle'),
        targetId: cleanTargetId,
        channelId: String(channelId || '').slice(0, 80),
        messageText: cleanText,
        authorId: cleanAuthorId,
        authorName: cleanAuthorName,
        reporterId: ident?.fisherId || 'anon',
        reporterName: ident?.callsign || 'Рыболов',
        reason: String(reason || 'Нарушение правил сообщества (п. 3.5 Правил RuStore)').slice(0, 240)
      })
    }, 4500, 1);
  } catch (e) {}
  return { ok: true, status: 'reported', reviewSlaHours: 24 };
}

export function getLocalModerationSanctionState() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(MODERATION_SANCTION_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function applyServerModerationSanctionState(sanction = null) {
  if (!sanction || typeof sanction !== 'object') return;
  try {
    const ident = getCurrentFisherIdentity();
    if (ident && ident.isOwner) return;
    const prev = getLocalModerationSanctionState() || {};
    const next = {
      sanctionType: String(sanction.sanctionType || sanction.sanction_type || ''),
      chatMuteUntil: Number(sanction.chatMuteUntil ?? sanction.mute_until ?? 0) || 0,
      chatMutedForever: Boolean(sanction.chatMutedForever || sanction.muted_forever),
      restrictedAsGuest: Boolean(sanction.restrictedAsGuest || sanction.guest_restricted),
      moderationWarning: String(sanction.moderationWarning || sanction.warning_text || ''),
      updatedAt: Number(sanction.updatedAt || sanction.updated_at || Date.now())
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MODERATION_SANCTION_STATE_KEY, JSON.stringify(next));
    }
    if (next.moderationWarning && next.updatedAt !== prev.seenWarningTs) {
      next.seenWarningTs = next.updatedAt;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MODERATION_SANCTION_STATE_KEY, JSON.stringify(next));
      }
      openModal('Предупреждение модератора Клёв ПРО', `
        <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
          <div style="padding:12px;background:rgba(245,158,11,0.12);border:1.5px solid var(--warn);border-radius:8px;color:var(--text);line-height:1.45;">
            <b>Предупреждение за нарушение правил общения:</b><br>
            ${escapeHtml(next.moderationWarning)}
          </div>
        </div>
      `, (bEl, footerEl) => {
        (footerEl?.querySelector('#ackModerationWarnBtn') || bEl.querySelector('#ackModerationWarnBtn'))?.addEventListener('click', () => closeModal());
      }, false, {
        footerHtml: `<button type="button" class="btn btn-accent" id="ackModerationWarnBtn" data-modal-close style="width:100%;min-height:44px;font-weight:800;justify-content:center;">Понятно</button>`
      });
    }
    const s = store.getState();
    if (Boolean(s?.userProfile?.restrictedAsGuest) !== next.restrictedAsGuest) {
      store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { restrictedAsGuest: next.restrictedAsGuest } });
      storage.saveSettings(store.getState());
      syncMobileGuestDomState(store.getState());
      if (next.restrictedAsGuest) {
        showToast('Решением модератора ваш аккаунт переведён в ограниченный режим Гостя.', 'warn');
      }
    }
  } catch (e) {}
}

export function checkActiveChatMuteRestriction() {
  const ident = getCurrentFisherIdentity();
  if (ident && ident.isOwner) return null;
  const st = getLocalModerationSanctionState();
  if (!st) return null;
  if (st.restrictedAsGuest) {
    return 'Ваш аккаунт ограничен режимом Гостя по решению модератора. Отправка сообщений недоступна.';
  }
  if (st.chatMutedForever) {
    return 'Отправка сообщений в чаты заблокирована модератором навсегда за нарушение правил сообщества.';
  }
  if (st.chatMuteUntil && st.chatMuteUntil > Date.now()) {
    const remMs = st.chatMuteUntil - Date.now();
    const hrs = Math.floor(remMs / 3600000);
    const mins = Math.max(1, Math.ceil((remMs % 3600000) / 60000));
    return `Отправка сообщений в чаты временно ограничена модератором (осталось: ${hrs > 0 ? `${hrs} ч ` : ''}${mins} мин).`;
  }
  return null;
}

function bindGlobalUgcModerationDelegation() {
  if (typeof document === 'undefined' || window.__KLEV_UGC_MODERATION_DELEGATED__) return;
  window.__KLEV_UGC_MODERATION_DELEGATED__ = true;
  document.addEventListener('click', (e) => {
    const repBtn = e.target && typeof e.target.closest === 'function' ? e.target.closest('.klev-ugc-report-btn, [data-ugc-report-id], [data-chat-report-ugc]') : null;
    if (repBtn) {
      e.preventDefault();
      e.stopPropagation();
      const targetId = repBtn.getAttribute('data-chat-report-ugc') || repBtn.getAttribute('data-ugc-report-id') || '';
      const reportedUgcSet = new Set(getReportedUgcIds());
      if (targetId && reportedUgcSet.has(String(targetId))) {
        showToast('Жалоба на эту запись уже отправлена модератору.', 'info');
        return;
      }
      const targetType = repBtn.getAttribute('data-ugc-report-type') || (repBtn.hasAttribute('data-chat-report-ugc') ? 'chat_message' : 'circle');
      const channelId = repBtn.getAttribute('data-ugc-channel-id') || '';
      const messageText = repBtn.getAttribute('data-ugc-text') || '';
      const authorId = repBtn.getAttribute('data-ugc-author-id') || '';
      const authorName = repBtn.getAttribute('data-ugc-author-name') || '';
      reportCircleUgcContent({ targetType, targetId, channelId, messageText, authorId, authorName });
      return;
    }
    const blkBtn = e.target && typeof e.target.closest === 'function' ? e.target.closest('.klev-ugc-block-btn, [data-ugc-block-author-id]') : null;
    if (blkBtn) {
      e.preventDefault();
      e.stopPropagation();
      const authorId = blkBtn.getAttribute('data-ugc-block-author-id') || '';
      const authorName = blkBtn.getAttribute('data-ugc-block-author-name') || '';
      blockFisherAuthor(authorId, authorName);
      return;
    }
    const unblkBtn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-unblock-fisher-id]') : null;
    if (unblkBtn) {
      e.preventDefault();
      e.stopPropagation();
      const fid = unblkBtn.getAttribute('data-unblock-fisher-id') || '';
      if (fid) {
        unblockFisherAuthor(fid);
        const listWrap = document.getElementById('profileBlockedUsersListWrap');
        if (listWrap) listWrap.innerHTML = renderBlockedUsersListHtml();
      }
    }
  });
}
bindGlobalUgcModerationDelegation();

/**
 * Вычисляет точное время окончания действия ссылки на длинную экспедицию:
 * 00:01 следующего за последним днём дня (в локальном времени).
 */
export function calcExpeditionLinkExpiryMs(endDateStr) {
  if (!endDateStr || typeof endDateStr !== 'string') return Date.now() + CREW_TTL_MS;
  const m = endDateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return Date.now() + CREW_TTL_MS;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  const dt = new Date(year, month - 1, day + 1, 0, 1, 0, 0);
  const ts = dt.getTime();
  return Number.isFinite(ts) ? ts : (Date.now() + CREW_TTL_MS);
}
export function formatExpeditionDateShort(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const m = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateStr;
  return `${m[3]}.${m[2]}.${m[1]}`;
}
export const CIRCLE_BLUR_RADIUS_KM = 5.0;
export const CIRCLE_OLDER_BLUR_RADIUS_KM = 10.0;
export const REGIONAL_K_ANONYMITY_THRESHOLD = 3;
const PACK_PREFIX = 'KP1_';
const EPOCH_2024_MS = 1704067200000; // 2024-01-01T00:00:00Z
const OWNER_TG_USERNAMES = ['thorantony82', 'iathor', 'iathor82'];
export const DEFAULT_ADMIN_IDS = [OWNER_BOUND_FISHER_ID, OWNER_SECONDARY_FISHER_ID];
let _adminDashboardCache = null;
let _adminDashboardLoading = false;
let _serverDynamicAdminSlotHtml = '';
let _activeAdminSubTab = 'dashboard';

export function getAdminRuntimeSnapshot() {
  const gwState = getGatewayDiagnosticsState();
  return {
    activeAdminSubTab: _activeAdminSubTab,
    adminDashboardCache: _adminDashboardCache,
    adminDashboardLoading: _adminDashboardLoading,
    authRequestInFlight: getAuthRequestInFlight(),
    dbGatewayDiagRunning: gwState.dbGatewayDiagRunning,
    lastAdminDashboardFetchTs: getLastAdminDashboardFetchTs(),
    lastDbGatewayDiagReport: gwState.lastDbGatewayDiagReport,
    lastWorkingGatewayKind: gwState.lastWorkingGatewayKind
  };
}

export function patchAdminRuntimeSnapshot(patch = {}) {
  if (!patch || typeof patch !== 'object') return;
  if ('activeAdminSubTab' in patch) _activeAdminSubTab = patch.activeAdminSubTab;
  if ('adminDashboardCache' in patch) {
    _adminDashboardCache = patch.adminDashboardCache;
    setAdminAuthRequired(Boolean(_adminDashboardCache && _adminDashboardCache.authRequired === true));
  }
  if ('adminDashboardLoading' in patch) _adminDashboardLoading = Boolean(patch.adminDashboardLoading);
  if ('lastAdminDashboardFetchTs' in patch) setLastAdminDashboardFetchTs(patch.lastAdminDashboardFetchTs);
}

export function switchAdminWorkspaceTab(tabId = 'dashboard', opts = {}) {
  _activeAdminSubTab = tabId || 'dashboard';
  if (!opts || !opts.keepChatOpen) {
    isFullScreenChatOpen = false;
    activeChatChannelId = '';
    if (typeof mountFullScreenChatOverlayPortal === 'function') {
      mountFullScreenChatOverlayPortal('');
    }
  }
  if (typeof document !== 'undefined') {
    document.querySelectorAll('[data-adm-workspace-tab]').forEach(btn => {
      const isAct = btn.getAttribute('data-adm-workspace-tab') === _activeAdminSubTab;
      btn.classList.toggle('active', isAct);
      btn.classList.toggle('btn-accent', isAct);
    });
  }
  if (typeof window !== 'undefined' && typeof window.__KLEV_SYNC_NAV_GLIDERS__ === 'function') window.__KLEV_SYNC_NAV_GLIDERS__();
  renderAdminSection();
  const admSec = typeof document !== 'undefined' ? document.getElementById('secAdmin') : null;
  if (admSec) {
    admSec.classList.remove('klev-sec-slide-right');
    void admSec.offsetWidth;
    admSec.classList.add('klev-sec-slide-right');
  }
}

if (typeof window !== 'undefined') {
  window.__KLEV_SWITCH_ADMIN_TAB__ = switchAdminWorkspaceTab;
}
let _idAllocationInFlight = false;
export const PACK_WATER_KEYS = ['small_river', 'big_river', 'quarry', 'tundra_lake', 'cooling_reservoir', 'sea_gulf', 'open_sea'];
export const PACK_METHOD_KEYS = ['spin_micro', 'spin_jig', 'spin_lure', 'bottom', 'float', 'winter_jig', 'winter_lure', 'fly', 'sea_rock'];
export const RUSSIA_REGION_CODE_RULES = [
  ['сахалин', '65'], ['курил', '65'],
  ['якут', '14'], ['саха (якут', '14'],
  ['костром', '44'],
  ['томск', '70'], ['колпашево', '70'], ['стрежевой', '70'],
  ['омск', '55'],
  ['ямало', '89'], ['янао', '89'], ['уренгой', '89'], ['салехард', '89'], ['надым', '89'], ['ноябрьск', '89'], ['тарко-сале', '89'], ['тазовск', '89'], ['губкинск', '89'], ['муравленко', '89'], ['лабытнанг', '89'], ['пангод', '89'], ['коротчаев', '89'],
  ['ненецк', '83'], ['нарьян-мар', '83'],
  ['ханты', '86'], ['хмао', '86'], ['югра', '86'], ['сургут', '86'], ['нижневартовск', '86'], ['нефтеюганск', '86'], ['когалым', '86'], ['няган', '86'],
  ['адыге', '01'], ['майкоп', '01'],
  ['башкорт', '02'], ['башкир', '02'], ['уфа', '02'], ['стерлитамак', '02'],
  ['бурят', '03'], ['улан-удэ', '03'], ['северобайкальск', '03'],
  ['республика алтай', '04'], ['горно-алтайск', '04'],
  ['алтайск', '22'], ['барнаул', '22'], ['бийск', '22'],
  ['дагестан', '05'], ['махачкал', '05'], ['дербент', '05'], ['кизляр', '05'],
  ['ингушет', '06'], ['магас', '06'], ['назран', '06'],
  ['кабардино', '07'], ['нальчик', '07'],
  ['калмык', '08'], ['элист', '08'], ['лаган', '08'],
  ['карачаево', '09'], ['черкесск', '09'],
  ['карели', '10'], ['петрозаводск', '10'], ['сортавал', '10'],
  ['коми', '11'], ['сыктывкар', '11'], ['воркут', '11'], ['усинск', '11'], ['ухта', '11'], ['печор', '11'],
  ['марий эл', '12'], ['йошкар-ол', '12'],
  ['мордов', '13'], ['саранск', '13'],
  ['осети', '15'], ['алани', '15'], ['владикавказ', '15'],
  ['татарстан', '16'], ['казан', '16'], ['челны', '16'], ['нижнекамск', '16'],
  ['тыва', '17'], ['тува', '17'], ['кызыл', '17'],
  ['удмурт', '18'], ['ижевск', '18'], ['воткинск', '18'],
  ['хакаси', '19'], ['абакан', '19'], ['саяногорск', '19'],
  ['чечен', '20'], ['грозн', '20'],
  ['чуваш', '21'], ['чебоксар', '21'],
  ['краснодар', '23'], ['сочи', '23'], ['кубан', '23'], ['анап', '23'], ['туапсе', '23'], ['новороссийск', '23'], ['ейск', '23'], ['темрюк', '23'],
  ['красноярск', '24'], ['норильск', '24'], ['дудинк', '24'], ['енисейск', '24'],
  ['приморск', '25'], ['владивосток', '25'], ['находк', '25'], ['уссурийск', '25'],
  ['ставропол', '26'], ['пятигорск', '26'],
  ['хабаровск', '27'], ['комсомольск', '27'],
  ['амурск', '28'], ['благовещенск', '28'], ['зея', '28'], ['тында', '28'],
  ['архангел', '29'], ['северодвинск', '29'], ['котлас', '29'],
  ['астрахан', '30'], ['ахтуб', '30'], ['харабал', '30'], ['камызяк', '30'],
  ['белгород', '31'], ['старый оскол', '31'],
  ['брянск', '32'],
  ['владимир', '33'], ['муром', '33'],
  ['волгоград', '34'], ['камышин', '34'], ['волжский', '34'],
  ['вологод', '35'], ['вологд', '35'], ['череповец', '35'],
  ['воронеж', '36'],
  ['ивановск', '37'], ['иваново', '37'], ['кинешм', '37'],
  ['иркутск', '38'], ['братск', '38'], ['ангарск', '38'], ['листвянк', '38'],
  ['калининград', '39'], ['зеленоградск', '39'], ['балтийск', '39'],
  ['калуж', '40'], ['калуг', '40'], ['обнинск', '40'],
  ['камчат', '41'], ['петропавловск-камчат', '41'], ['елизово', '41'],
  ['кемеров', '42'], ['кузбасс', '42'], ['новокузнецк', '42'],
  ['кировск', '43'], ['киров', '43'], ['вятк', '43'],
  ['курган', '45'], ['шадринск', '45'], ['заурал', '45'], ['шумих', '45'], ['куртамыш', '45'],
  ['курск', '46'], ['курчатов', '46'],
  ['ленинград', '47'], ['выборг', '47'], ['приозерск', '47'], ['ладог', '47'],
  ['липецк', '48'], ['елец', '48'],
  ['магадан', '49'],
  ['московск', '50'], ['подмосков', '50'], ['подольск', '50'], ['коломн', '50'], ['серпухов', '50'], ['дубн', '50'], ['шатур', '50'], ['истр', '50'], ['можайск', '50'], ['руз', '50'],
  ['москва', '77'], ['зеленоград', '77'],
  ['мурманск', '51'], ['териберк', '51'], ['кольск', '51'], ['кандалакш', '51'],
  ['нижегород', '52'], ['нижний новгород', '52'],
  ['новгородск', '53'], ['великий новгород', '53'], ['валдай', '53'],
  ['новосибирск', '54'], ['бердск', '54'], ['барабинск', '54'], ['чаны', '54'],
  ['оренбург', '56'], ['орск', '56'], ['бузулук', '56'],
  ['орловск', '57'], ['орел', '57'],
  ['пенз', '58'],
  ['перм', '59'], ['березник', '59'], ['соликамск', '59'], ['чусов', '59'],
  ['псков', '60'], ['великие луки', '60'], ['гдов', '60'],
  ['ростовск', '61'], ['ростов-на-дону', '61'], ['таганрог', '61'], ['волгодонск', '61'], ['цимлянск', '61'],
  ['рязан', '62'], ['касимов', '62'],
  ['самар', '63'], ['тольятти', '63'], ['сызран', '63'],
  ['саратов', '64'], ['энгельс', '64'], ['балаково', '64'], ['вольск', '64'],
  ['свердловск', '66'], ['екатеринбург', '66'], ['нижний тагил', '66'], ['серов', '66'],
  ['смоленск', '67'], ['десногорск', '67'],
  ['тамбов', '68'],
  ['твер', '69'], ['конаково', '69'], ['ржев', '69'], ['осташков', '69'], ['весьегонск', '69'], ['селигер', '69'],
  ['тульск', '71'], ['тула', '71'],
  ['тюмен', '72'], ['тобольск', '72'], ['ишим', '72'], ['ялуторовск', '72'], ['уват', '72'],
  ['ульяновск', '73'], ['димитровград', '73'],
  ['челябинск', '74'], ['магнитогорск', '74'], ['миасс', '74'], ['увильд', '74'], ['тургояк', '74'],
  ['забайкал', '75'], ['чита', '75'],
  ['ярослав', '76'], ['рыбинск', '76'], ['ростов великий', '76'], ['переславл', '76'], ['углич', '76'],
  ['санкт-петербург', '78'], ['петербург', '78'], ['кронштадт', '78'], ['сестрорецк', '78'],
  ['еврейск', '79'], ['биробиджан', '79'],
  ['донецк', '80'], ['днр', '80'], ['мариупол', '80'],
  ['луганск', '81'], ['лнр', '81'],
  ['севастопол', '92'], ['балаклав', '92'], ['инкерман', '92'],
  ['крым', '82'], ['симферопол', '82'], ['ялт', '82'], ['керч', '82'], ['феодоси', '82'], ['евпатори', '82'], ['судак', '82'],
  ['херсон', '84'], ['геническ', '84'], ['скадовск', '84'],
  ['запорож', '85'], ['мелитопол', '85'], ['бердянск', '85'],
  ['чукот', '87'], ['анадыр', '87']
];
export const RUSSIA_REGIONS_DIRECTORY = [
  { code: '01', name: 'Республика Адыгея' },
  { code: '02', name: 'Республика Башкортостан' },
  { code: '03', name: 'Республика Бурятия' },
  { code: '04', name: 'Республика Алтай' },
  { code: '05', name: 'Республика Дагестан' },
  { code: '06', name: 'Республика Ингушетия' },
  { code: '07', name: 'Кабардино-Балкарская Республика' },
  { code: '08', name: 'Республика Калмыкия' },
  { code: '09', name: 'Карачаево-Черкесская Республика' },
  { code: '10', name: 'Республика Карелия' },
  { code: '11', name: 'Республика Коми' },
  { code: '12', name: 'Республика Марий Эл' },
  { code: '13', name: 'Республика Мордовия' },
  { code: '14', name: 'Республика Саха (Якутия)' },
  { code: '15', name: 'Республика Северная Осетия — Алания' },
  { code: '16', name: 'Республика Татарстан' },
  { code: '17', name: 'Республика Тыва' },
  { code: '18', name: 'Удмуртская Республика' },
  { code: '19', name: 'Республика Хакасия' },
  { code: '20', name: 'Чеченская Республика' },
  { code: '21', name: 'Чувашская Республика' },
  { code: '22', name: 'Алтайский край' },
  { code: '23', name: 'Краснодарский край' },
  { code: '24', name: 'Красноярский край' },
  { code: '25', name: 'Приморский край' },
  { code: '26', name: 'Ставропольский край' },
  { code: '27', name: 'Хабаровский край' },
  { code: '28', name: 'Амурская область' },
  { code: '29', name: 'Архангельская область' },
  { code: '30', name: 'Астраханская область' },
  { code: '31', name: 'Белгородская область' },
  { code: '32', name: 'Брянская область' },
  { code: '33', name: 'Владимирская область' },
  { code: '34', name: 'Волгоградская область' },
  { code: '35', name: 'Вологодская область' },
  { code: '36', name: 'Воронежская область' },
  { code: '37', name: 'Ивановская область' },
  { code: '38', name: 'Иркутская область' },
  { code: '39', name: 'Калининградская область' },
  { code: '40', name: 'Калужская область' },
  { code: '41', name: 'Камчатский край' },
  { code: '42', name: 'Кемеровская область — Кузбасс' },
  { code: '43', name: 'Кировская область' },
  { code: '44', name: 'Костромская область' },
  { code: '45', name: 'Курганская область' },
  { code: '46', name: 'Курская область' },
  { code: '47', name: 'Ленинградская область' },
  { code: '48', name: 'Липецкая область' },
  { code: '49', name: 'Магаданская область' },
  { code: '50', name: 'Московская область' },
  { code: '51', name: 'Мурманская область' },
  { code: '52', name: 'Нижегородская область' },
  { code: '53', name: 'Новгородская область' },
  { code: '54', name: 'Новосибирская область' },
  { code: '55', name: 'Омская область' },
  { code: '56', name: 'Оренбургская область' },
  { code: '57', name: 'Орловская область' },
  { code: '58', name: 'Пензенская область' },
  { code: '59', name: 'Пермский край' },
  { code: '60', name: 'Псковская область' },
  { code: '61', name: 'Ростовская область' },
  { code: '62', name: 'Рязанская область' },
  { code: '63', name: 'Самарская область' },
  { code: '64', name: 'Саратовская область' },
  { code: '65', name: 'Сахалинская область' },
  { code: '66', name: 'Свердловская область' },
  { code: '67', name: 'Смоленская область' },
  { code: '68', name: 'Тамбовская область' },
  { code: '69', name: 'Тверская область' },
  { code: '70', name: 'Томская область' },
  { code: '71', name: 'Тульская область' },
  { code: '72', name: 'Тюменская область' },
  { code: '73', name: 'Ульяновская область' },
  { code: '74', name: 'Челябинская область' },
  { code: '75', name: 'Забайкальский край' },
  { code: '76', name: 'Ярославская область' },
  { code: '77', name: 'г. Москва' },
  { code: '78', name: 'г. Санкт-Петербург' },
  { code: '79', name: 'Еврейская автономная область' },
  { code: '80', name: 'Донецкая Народная Республика' },
  { code: '81', name: 'Луганская Народная Республика' },
  { code: '82', name: 'Республика Крым' },
  { code: '83', name: 'Ненецкий автономный округ' },
  { code: '84', name: 'Херсонская область' },
  { code: '85', name: 'Запорожская область' },
  { code: '86', name: 'Ханты-Мансийский АО — Югра' },
  { code: '87', name: 'Чукотский автономный округ' },
  { code: '89', name: 'Ямало-Ненецкий АО' },
  { code: '92', name: 'г. Севастополь' }
];
export function getRegionNameByCode(regCode = '77') {
  const clean = String(regCode || '89').replace(/\D/g, '').padStart(2, '0').slice(-2);
  const found = RUSSIA_REGIONS_DIRECTORY.find(r => r.code === clean);
  return found ? found.name : `Регион ${clean}`;
}
let filterWorkshopForToday = false;
let activeOwnershipFilter = 'all'; // 'all' | 'mine' | 'foreign' | 'hidden'
let activeCategoryFilter = 'all'; // 'all' | 'sos' | 'crew' | 'circle' | 'workshop'
const expandedCompactIds = new Set();
let activeChatChannelId = ''; // 'crew:KP-XXXX' | 'dm:FP_XXXX:FP_YYYY'
let isFullScreenChatOpen = false;
let _selectedChatMsgId = '';
let _isChatAttachSheetOpen = false;
let _chatComposerDraftText = '';
export const CHAT_MSG_EDIT_MAX_AGE_MS = 3 * 60 * 60 * 1000; // 3 часа
let _cloudSessionVerified = false;
let relayPollTimer = null;
let _relayPollInFlight = false;
let _outboxFlushInFlight = false;
let _iosLifecycleBound = false;
let _explicitMapPointChosenForReg = false;
let _sessionReserveAllocatedFid = '';
const _recentlyPublishedLocalIds = new Map();
const _explicitlyDeletedLocalIds = new Set();
const _seenRelayPacketIds = new Set();
const _deletedChatTimestamps = new Map();
const PENDING_OUTBOX_STORAGE_KEY = 'klev_pro_pending_outbox_v2_1_21';
const RELAY_SYNC_STORAGE_KEY = 'klev_pro_relay_sync_v232';
const DEVICE_RESERVE_ID_STORAGE_KEY = 'klev_pro_device_reserve_v232';
export const RESERVE_ID_TTL_MS = 24 * 60 * 60 * 1000; // 24 часа
let lastRelayPullTs = (() => {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(RELAY_SYNC_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.deletedCircleIds)) {
          parsed.deletedCircleIds.forEach(id => { if (id) _explicitlyDeletedLocalIds.add(id); });
        }
        if (Array.isArray(parsed?.seenPacketIds)) {
          parsed.seenPacketIds.forEach(id => { if (id) _seenRelayPacketIds.add(id); });
        }
        if (parsed?.deletedChatMap && typeof parsed.deletedChatMap === 'object') {
          Object.entries(parsed.deletedChatMap).forEach(([k, ts]) => {
            if (k && Number(ts) > 0) _deletedChatTimestamps.set(k, Number(ts));
          });
        }
        if (Number(parsed?.lastPullTs) > 0) {
          return Number(parsed.lastPullTs);
        }
      }
      const initTs = Date.now() - 30000;
      localStorage.setItem(RELAY_SYNC_STORAGE_KEY, JSON.stringify({
        lastPullTs: initTs,
        deletedCircleIds: [],
        seenPacketIds: [],
        deletedChatMap: {}
      }));
      return initTs;
    }
  } catch (e) {}
  return Date.now() - 30000;
})();
export function getRelaySyncRuntimeRefs() {
  return {
    explicitlyDeletedLocalIds: _explicitlyDeletedLocalIds,
    recentlyPublishedLocalIds: _recentlyPublishedLocalIds
  };
}
export function persistRelaySyncState() {
  return _persistRelaySyncState();
}
export function getChatUiState() {
  return {
    activeChatChannelId,
    isFullScreenChatOpen,
    selectedChatMsgId: _selectedChatMsgId,
    isChatAttachSheetOpen: _isChatAttachSheetOpen,
    chatComposerDraftText: _chatComposerDraftText
  };
}
export function setChatUiState(patch = {}) {
  if (!patch || typeof patch !== 'object') return;
  if ('activeChatChannelId' in patch) activeChatChannelId = patch.activeChatChannelId || '';
  if ('isFullScreenChatOpen' in patch) isFullScreenChatOpen = Boolean(patch.isFullScreenChatOpen);
  if ('selectedChatMsgId' in patch) _selectedChatMsgId = patch.selectedChatMsgId || '';
  if ('isChatAttachSheetOpen' in patch) _isChatAttachSheetOpen = Boolean(patch.isChatAttachSheetOpen);
  if ('chatComposerDraftText' in patch) _chatComposerDraftText = String(patch.chatComposerDraftText ?? '');
}
function commitCircleItems(nextItems = [], reason = 'update', saveToStorage = true) {
  const list = Array.isArray(nextItems) ? nextItems : [];
  if (saveToStorage) storage.saveCircleItems(list);
  store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: list });
  events.emit(KLEV_EVENTS.CIRCLE_UPDATED, {
    items: list,
    count: list.length,
    reason
  });
}
function _persistRelaySyncState() {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RELAY_SYNC_STORAGE_KEY, JSON.stringify({
      lastPullTs: lastRelayPullTs,
      deletedCircleIds: Array.from(_explicitlyDeletedLocalIds).slice(-300),
      seenPacketIds: Array.from(_seenRelayPacketIds).slice(-300),
      deletedChatMap: Object.fromEntries(Array.from(_deletedChatTimestamps.entries()).slice(-200))
    }));
  } catch (e) {}
}
function _getOrCreateLockedDeviceReserveId(regCode = '77', devId = 'dev_local', rawSavedFid = '') {
  const now = Date.now();
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(DEVICE_RESERVE_ID_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.fid && isTemporaryReserveId(parsed.fid) && Number(parsed.createdAt) > 0 && (now - Number(parsed.createdAt)) < RESERVE_ID_TTL_MS) {
          return parsed.fid;
        }
      }
    }
  } catch (e) {}
  let chosenFid = '';
  if (rawSavedFid && isTemporaryReserveId(rawSavedFid)) {
    chosenFid = rawSavedFid;
  } else {
    const dayBucket = Math.floor(now / RESERVE_ID_TTL_MS);
    chosenFid = formatTempReserveFisherId(regCode, `rz_v232:${devId}:${dayBucket}`);
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEVICE_RESERVE_ID_STORAGE_KEY, JSON.stringify({
        fid: chosenFid,
        createdAt: now,
        deviceId: devId
      }));
    }
  } catch (e) {}
  return chosenFid;
}
function _updateLockedDeviceReserveId(srvFid, devId = 'dev_local') {
  if (!srvFid || !isTemporaryReserveId(srvFid)) return;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(DEVICE_RESERVE_ID_STORAGE_KEY);
      const prev = raw ? JSON.parse(raw) : null;
      const createdAt = (prev && prev.createdAt && (Date.now() - Number(prev.createdAt)) < RESERVE_ID_TTL_MS)
        ? Number(prev.createdAt)
        : Date.now();
      localStorage.setItem(DEVICE_RESERVE_ID_STORAGE_KEY, JSON.stringify({
        fid: srvFid,
        createdAt,
        deviceId: devId
      }));
    }
  } catch (e) {}
}
function _isIOSWebKitClient() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function _loadPendingOutbox() {
  try {
    if (typeof localStorage === 'undefined') return { points: [], relays: [] };
    const raw = localStorage.getItem(PENDING_OUTBOX_STORAGE_KEY);
    if (!raw) return { points: [], relays: [] };
    const parsed = JSON.parse(raw);
    return {
      points: Array.isArray(parsed?.points) ? parsed.points.slice(-30) : [],
      relays: Array.isArray(parsed?.relays) ? parsed.relays.slice(-40) : []
    };
  } catch (e) {
    return { points: [], relays: [] };
  }
}
function _savePendingOutbox(box) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PENDING_OUTBOX_STORAGE_KEY, JSON.stringify({
      points: Array.isArray(box?.points) ? box.points.slice(-30) : [],
      relays: Array.isArray(box?.relays) ? box.relays.slice(-40) : []
    }));
  } catch (e) {}
}
function _enqueueOutboxPoint(itemObj, packToken = '') {
  if (!itemObj || !itemObj.id) return;
  const box = _loadPendingOutbox();
  const filtered = box.points.filter(x => x && x.item && x.item.id !== itemObj.id);
  filtered.push({ item: itemObj, packToken: packToken || itemObj.packToken || '', ts: Date.now() });
  box.points = filtered;
  _savePendingOutbox(box);
}
function _removeOutboxPoint(itemId) {
  if (!itemId) return;
  const box = _loadPendingOutbox();
  const next = box.points.filter(x => x && x.item && x.item.id !== itemId);
  if (next.length !== box.points.length) {
    box.points = next;
    _savePendingOutbox(box);
  }
}
function _enqueueOutboxRelay(pktPayload) {
  if (!pktPayload || !pktPayload.channelId || !pktPayload.cipherPayload) return;
  const box = _loadPendingOutbox();
  const key = `${pktPayload.channelId}_${pktPayload.cipherPayload.slice(-24)}`;
  const filtered = box.relays.filter(x => x && x._k !== key);
  filtered.push({ ...pktPayload, _k: key, ts: Date.now() });
  box.relays = filtered;
  _savePendingOutbox(box);
}
function _removeOutboxRelay(key) {
  if (!key) return;
  const box = _loadPendingOutbox();
  const next = box.relays.filter(x => x && x._k !== key);
  if (next.length !== box.relays.length) {
    box.relays = next;
    _savePendingOutbox(box);
  }
}
/**
 * Надёжный сетевой транспорт для iOS (Safari / WebKit / PWA / Telegram Mini App), Android APK и ПК:
 * - Для POST-запросов использует Content-Type: text/plain;charset=UTF-8 (CORS Simple Request без блокирующего OPTIONS preflight в WebKit)
 * - На iOS WebKit включает keepalive, анти-кэш метку _t на всех GET-запросах и быстрый переход на GET ?payload=... при малейшей задержке POST-сокета
 */
// Сетевой транспорт (DB_GATEWAY_CATALOG, workerFetch, runAdminGatewayDatabaseDiagnostics) вынесен в ./circle.api.js
if (typeof window !== 'undefined') {
  window.__KLEV_RUN_DB_GATEWAY_DIAG__ = runAdminGatewayDatabaseDiagnostics;
  window.__KLEV_SET_PINNED_DB_GATEWAY__ = setPinnedDbGatewayKind;
}
export function getCanonicalDmChannelId(myFidRaw, peerFidRaw, allMsgs = []) {
  const reg = resolveRussianRegionCode();
  const myFid = isOwnerFisherId(myFidRaw) ? OWNER_BOUND_FISHER_ID : normalizeFisherId(myFidRaw || '', reg);
  let peerFid = String(peerFidRaw || '').trim().toUpperCase();
  if (peerFid === 'ADMIN_SUPPORT' || isOwnerFisherId(peerFid)) {
    peerFid = OWNER_BOUND_FISHER_ID;
  } else {
    peerFid = normalizeFisherId(peerFid, reg) || peerFid;
  }
  const canonical = `dm:${[myFid, peerFid].sort().join(':')}`;
  if (Array.isArray(allMsgs) && allMsgs.length > 0) {
    const existingMatch = allMsgs.find(m => {
      if (!m || !String(m.channelId || '').startsWith('dm:')) return false;
      if (m.channelId === canonical) return true;
      const mPeer = isOwnerFisherId(m.peerId) ? OWNER_BOUND_FISHER_ID : String(m.peerId || '').toUpperCase();
      const mSender = isOwnerFisherId(m.senderId) ? OWNER_BOUND_FISHER_ID : String(m.senderId || '').toUpperCase();
      return (mPeer === peerFid && mSender === myFid) || (mSender === peerFid && mPeer === myFid);
    });
    if (existingMatch && existingMatch.channelId) {
      return existingMatch.channelId;
    }
  }
  return canonical;
}
/**
 * Определяет 2-значный код региона РФ (01..99, включая новые регионы России 80, 81, 84, 85, 82, 92)
 * по названию субъекта/города или координатам рыбака
 */
export function resolveRussianRegionCode(stateOrText = null, lat = null, lon = null) {
  let text = '';
  let effLat = (lat !== null && lat !== undefined && lat !== '') ? Number(lat) : NaN;
  let effLon = (lon !== null && lon !== undefined && lon !== '') ? Number(lon) : NaN;
  let stateObj = null;
  let hasRealLoc = true;
  if (typeof stateOrText === 'string') {
    text = stateOrText;
  } else if (stateOrText && typeof stateOrText === 'object') {
    stateObj = stateOrText;
    hasRealLoc = Boolean(stateObj.hasUserLocation || (lat !== null && lat !== undefined));
    text = `${stateObj.locAdmin1 || ''} ${stateObj.locLabel || ''} ${stateObj.locAdmin2 || ''}`;
    if (!Number.isFinite(effLat)) effLat = Number(stateObj.lat);
    if (!Number.isFinite(effLon)) effLon = Number(stateObj.lon);
  } else {
    stateObj = store.getState();
    hasRealLoc = Boolean(stateObj?.hasUserLocation || (lat !== null && lat !== undefined));
    text = `${stateObj?.locAdmin1 || ''} ${stateObj?.locLabel || ''} ${stateObj?.locAdmin2 || ''}`;
    if (!Number.isFinite(effLat)) effLat = Number(stateObj?.lat);
    if (!Number.isFinite(effLon)) effLon = Number(stateObj?.lon);
  }
  if (stateObj && lat === null && lon === null) {
    const up = stateObj.userProfile || {};
    const fidUp = String(up.fisherId || '').trim().toUpperCase();
    const loginLow = String(up.login || '').trim().toLowerCase();
    if (up.ownerUnlocked || isOwnerFisherId(fidUp) || isLoginOwnerMatch(loginLow)) {
      return '89';
    }
  }
  const norm = String(text || '').toLowerCase().replace(/ё/g, 'е').trim();
  if (norm) {
    for (const [kw, code] of RUSSIA_REGION_CODE_RULES) {
      if (norm.includes(kw)) return code;
    }
  }
  if (hasRealLoc && Number.isFinite(effLat) && Number.isFinite(effLon)) {
    const nearCity = findNearestRussianSettlement(effLat, effLon);
    if (nearCity && nearCity.admin1) {
      const admNorm = String(nearCity.admin1).toLowerCase().replace(/ё/g, 'е');
      for (const [kw, code] of RUSSIA_REGION_CODE_RULES) {
        if (admNorm.includes(kw)) return code;
      }
    }
  }
  const savedReg = String(stateObj?.userProfile?.regionCode || '').trim();
  if (/^\d{2,3}$/.test(savedReg)) return savedReg;
  return '77';
}
/**
 * Генерирует региональный Рыболовный ID формата FP_<RR><AAA..ZZZ><001..999>
 * Ёмкость: 26^3 * 999 = 17 558 424 уникальных ID на каждый регион РФ!
 * - index0 = 0 -> FP_89AAA001 (1-й рыбак в регионе)
 * - index0 = 998 -> FP_89AAA999 (999-й рыбак в регионе)
 * - index0 = 999 -> FP_89AAB001 (1000-й рыбак в регионе — строго 001, без 000!)
 */
export function formatFisherIdFromIndex(regionCode = '77', index0Based = 0) {
  const regDigits = String(regionCode || '89').replace(/\D/g, '').padStart(2, '0').slice(-2);
  const reg = (regDigits === '00' ? '89' : regDigits);
  const idx = Math.max(0, Math.floor(Number(index0Based) || 0));
  const num = (idx % 999) + 1; // Строго 001..999 (никогда не 000!)
  const letterBlock = Math.floor(idx / 999) % 17576;
  const c1 = String.fromCharCode(65 + (Math.floor(letterBlock / 676) % 26));
  const c2 = String.fromCharCode(65 + (Math.floor(letterBlock / 26) % 26));
  const c3 = String.fromCharCode(65 + (letterBlock % 26));
  return `FP_${reg}${c1}${c2}${c3}${String(num).padStart(3, '0')}`;
}
/**
 * Генерирует временный резервный ID для незарегистрированного рыбака формата FP_XXRZYYYY
 * где XX — код региона РФ (01..92), RZ — шаблон резерва, YYYY — номер от 0001 до 9999.
 */
export function formatTempReserveFisherId(regionCode = '77', seedNumOrStr = 1) {
  const regDigits = String(regionCode || '89').replace(/\D/g, '').padStart(2, '0').slice(-2);
  const reg = (regDigits === '00' ? '89' : regDigits);
  let num = 1;
  if (typeof seedNumOrStr === 'number' && Number.isFinite(seedNumOrStr)) {
    num = ((Math.max(1, Math.floor(seedNumOrStr)) - 1) % 9999) + 1;
  } else {
    num = (fnv1a32(String(seedNumOrStr || 'dev_rz')) % 9999) + 1;
  }
  return `FP_${reg}RZ${String(num).padStart(4, '0')}`;
}
export function isTemporaryReserveId(fid = '') {
  return isTemporaryGuestFisherId(fid);
}
export function normalizeFisherId(rawStr = '', fallbackRegion = '77') {
  return _authNormalizeFisherId(rawStr, fallbackRegion);
}
export function isValidFisherIdFormat(str = '') {
  const s = String(str || '').trim().toUpperCase();
  if (isTemporaryReserveId(s) || isOwnerFisherId(s)) return true;
  return /^FP_(?:\d{2})?[A-Z]{3}(?:00[1-9]|0[1-9]\d|[1-9]\d{2})$/.test(s);
}
export function normalizeCrewSecretKey(rawInput = '') {
  const clean = String(rawInput || '').trim().toUpperCase().replace(/[^0-9A-Z]/g, '');
  const body = clean.startsWith('KP') ? clean.slice(2) : clean;
  // Поддержка новых 80-битных ключей KP-XXXX-XXXX-XXXX-XXXX (16 символов Base32)
  if (body.length >= 16) {
    return `KP-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
  }
  // Обратная совместимость для ранее созданных 72-часовых экипажей KP-XXXX-XXXX
  if (body.length >= 8) {
    const p1 = body.slice(0, 4);
    const p2 = body.slice(4, 8);
    return `KP-${p1}-${p2}`;
  }
  if (body.length >= 4) {
    const p1 = body.slice(0, 4);
    const h2 = (fnv1a32(`crew_ext_v2::${p1}`) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
    return `KP-${p1}-${h2}`;
  }
  return '';
}

export function generateRandomCrewSecretKey(seedStr = '') {
  if (seedStr) {
    const norm = normalizeCrewSecretKey(seedStr);
    if (norm) return norm;
  }
  // Алфавит Base32 (32 символа без похожих 0/O/1/I = ровно 5 бит на символ; 16 символов = 80 бит энтропии)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function' && !seedStr) {
    const rand = new Uint8Array(16);
    crypto.getRandomValues(rand);
    let chars = '';
    for (let i = 0; i < 16; i++) chars += alphabet[rand[i] & 31];
    return `KP-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
  }
  const h1 = (fnv1a32(`ck1::${seedStr || Date.now()}`) >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const h2 = (fnv1a32(`ck2::${h1}::${Date.now()}`) >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `KP-${h1.slice(0, 4)}-${h1.slice(4, 8)}-${h2.slice(0, 4)}-${h2.slice(4, 8)}`;
}

export function computeCrewKeyHash(seedStr = '') {
  const raw = String(seedStr || '').trim().toUpperCase();
  const hexMatch4 = raw.match(/^KP-([0-9A-F]{4})$/);
  if (hexMatch4) {
    const val = parseInt(hexMatch4[1], 16);
    if (Number.isFinite(val) && val > 0) return val & 0xffff;
  }
  const h = fnv1a32(raw || 'crew_default') & 0xffff;
  return h === 0 ? 0x7a3f : h;
}

export function formatCrewKeyFromHash(hash16) {
  const clean = (Number(hash16) || 0x7a3f) & 0xffff;
  const p1 = (clean || 0x7a3f).toString(16).toUpperCase().padStart(4, '0');
  const p2 = (fnv1a32(`crew_ext_v2::${p1}`) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  return `KP-${p1}-${p2}`;
}

export function hashCrewKeyForServer(crewKey = '') {
  const norm = normalizeCrewSecretKey(crewKey) || String(crewKey || '').trim().toUpperCase();
  if (!norm) return '';
  const h1 = fnv1a32(`srv_ckh_1::${norm}::${CIPHER_SALT}`) >>> 0;
  const h2 = fnv1a32(`srv_ckh_2::${h1}::${norm}`) >>> 0;
  return `CKH_${h1.toString(16).toUpperCase().padStart(8, '0')}_${h2.toString(16).toUpperCase().padStart(8, '0')}`;
}

export async function encryptPayloadAesGcm(plainObj, secretKeyStr = '') {
  const normKey = normalizeCrewSecretKey(secretKeyStr) || String(secretKeyStr || 'default').trim().toUpperCase();
  const jsonBytes = new TextEncoder().encode(JSON.stringify(plainObj || {}));
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const salt = new Uint8Array(16);
      const iv = new Uint8Array(12);
      crypto.getRandomValues(salt);
      crypto.getRandomValues(iv);
      const baseKey = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(`KlevPro_E2EE_v2::${normKey}`),
        'PBKDF2',
        false,
        ['deriveKey']
      );
      const aesKey = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt']
      );
      const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, jsonBytes);
      const cipherBytes = new Uint8Array(cipherBuf);
      const combined = new Uint8Array(28 + cipherBytes.length);
      combined.set(salt, 0);
      combined.set(iv, 16);
      combined.set(cipherBytes, 28);
      let bin = '';
      for (let i = 0; i < combined.length; i++) bin += String.fromCharCode(combined[i]);
      const b64 = (typeof btoa === 'function' ? btoa(bin) : Buffer.from(combined).toString('base64'))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return `KPGCM1_${b64}`;
    } catch (_e) {}
  }
  return encryptChatPayload(plainObj, normKey);
}

export async function decryptPayloadAesGcm(cipherStr, secretKeyStr = '') {
  if (!cipherStr || typeof cipherStr !== 'string') return null;
  const clean = cipherStr.trim();
  const normKey = normalizeCrewSecretKey(secretKeyStr) || String(secretKeyStr || 'default').trim().toUpperCase();
  if (clean.startsWith('KPGCM1_') && typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      let b64 = clean.slice(7).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4 !== 0) b64 += '=';
      let combined;
      if (typeof atob === 'function') {
        const bin = atob(b64);
        combined = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) combined[i] = bin.charCodeAt(i);
      } else {
        combined = new Uint8Array(Buffer.from(b64, 'base64'));
      }
      if (combined.length < 44) return null;
      const salt = combined.slice(0, 16);
      const iv = combined.slice(16, 28);
      const cipherBytes = combined.slice(28);
      const baseKey = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(`KlevPro_E2EE_v2::${normKey}`),
        'PBKDF2',
        false,
        ['deriveKey']
      );
      const aesKey = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
      );
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, cipherBytes);
      return JSON.parse(new TextDecoder().decode(new Uint8Array(plainBuf)));
    } catch (_e) {
      return null;
    }
  }
  return decryptChatPayload(clean, normKey);
}
/**
 * Упаковывает Рыболовный ID (как региональный FP_89AAA001, так и VIP/Владельца FP_89VIP089)
 * в 32-битное целое число (0 .. 1 755 842 399 < 2^31) без единой потери и обратно!
 */
export function encodeFisherIdTo32Bit(fisherIdStr = '') {
  const norm = normalizeFisherId(fisherIdStr || OWNER_BOUND_FISHER_ID);
  const regMatch = norm.match(/^FP_(\d{2})([A-Z]{3})(\d{3})$/);
  if (regMatch) {
    const reg = Math.max(1, Math.min(99, parseInt(regMatch[1], 10) || 89));
    const lets = regMatch[2];
    const num = Math.max(1, Math.min(999, parseInt(regMatch[3], 10) || 1));
    const lIdx = (lets.charCodeAt(0) - 65) * 676 + (lets.charCodeAt(1) - 65) * 26 + (lets.charCodeAt(2) - 65);
    return (((reg * 17576 + lIdx) * 999) + (num - 1)) >>> 0;
  }
  const vipMatch = norm.match(/^FP_([A-Z]{3})(\d{3})$/);
  if (vipMatch) {
    const lets = vipMatch[1];
    const num = Math.max(1, Math.min(999, parseInt(vipMatch[2], 10) || 1));
    const lIdx = (lets.charCodeAt(0) - 65) * 676 + (lets.charCodeAt(1) - 65) * 26 + (lets.charCodeAt(2) - 65);
    return ((lIdx * 999) + (num - 1)) >>> 0;
  }
  return encodeFisherIdTo32Bit('FP_89AAA001');
}
export function decodeFisherIdFrom32Bit(val32) {
  const v = (Number(val32) >>> 0) & 0x7fffffff;
  const num = (v % 999) + 1;
  const rem = Math.floor(v / 999);
  const lIdx = rem % 17576;
  const reg = Math.floor(rem / 17576);
  const c1 = String.fromCharCode(65 + (Math.floor(lIdx / 676) % 26));
  const c2 = String.fromCharCode(65 + (Math.floor(lIdx / 26) % 26));
  const c3 = String.fromCharCode(65 + (lIdx % 26));
  const numStr = String(num).padStart(3, '0');
  if (reg <= 0) {
    return `FP_${c1}${c2}${c3}${numStr}`;
  }
  return `FP_${String(Math.min(99, reg)).padStart(2, '0')}${c1}${c2}${c3}${numStr}`;
}
export function parseFisherIdTo20Bit(fisherIdStr = '') {
  return encodeFisherIdTo32Bit(fisherIdStr);
}
export function formatFisherIdFrom20Bit(val20) {
  const clean = (Number(val20) || 0) & 0xfffff;
  if (clean === 0x89a01) return OWNER_BOUND_FISHER_ID;
  return formatFisherIdFromIndex('89', clean % 99999);
}
/**
 * Проверяет логин и пароль рыбака; распознаёт постоянный аккаунт Владельца (iAthor -> FP_89VIP089)
 * и детерминированно/последовательно формирует региональный ID рыбака (FP_<RR><AAA><001..999>).
 */
export function resolveAccountCredentials(rawLogin = '', rawPassword = '', preferredRegionCode = null) {
  const loginClean = String(rawLogin || '').trim().slice(0, 48);
  const loginNorm = loginClean.toLowerCase().replace(/[@\s]/g, '');
  const passClean = String(rawPassword || '').trim();
  const isOwnerLogin = isLoginOwnerMatch(loginClean);
  if (isOwnerLogin) {
    if (passClean.length < 4) {
      return { ok: false, error: 'Введите серверный мастер-пароль Владельца (ADMIN_SECRET_PASSWORD)' };
    }
    const preferredFid = (loginNorm === 'fp_fmp089' || loginNorm === 'fmp089') ? OWNER_SECONDARY_FISHER_ID : OWNER_BOUND_FISHER_ID;
    return {
      ok: true,
      isOwnerCandidate: true,
      isOwner: false,
      login: loginNorm === 'iathor82' ? 'iAthor82' : OWNER_BOUND_LOGIN,
      callsign: loginNorm === 'iathor82' ? 'iAthor82' : OWNER_BOUND_LOGIN,
      fisherId: preferredFid,
      ownerIds: [OWNER_BOUND_FISHER_ID, OWNER_SECONDARY_FISHER_ID],
      pinHash: '',
      authTokenHash: ''
    };
  }
  if (!loginNorm || passClean.length < 3) {
    return { ok: false, error: 'Введите логин и пароль (минимум 3 символа) для регистрации постоянного ID' };
  }
  const anonCheck = isAnonymousCallsignValid(loginClean);
  if (!anonCheck.ok) {
    return { ok: false, error: anonCheck.error };
  }
  const pinHash = fnv1a32(`pin::${passClean}`).toString(16);
  const authTokenHash = deriveSecureAuthToken(loginNorm, passClean);
  const regCode = preferredRegionCode || resolveRussianRegionCode();
  const seed = `${loginNorm}:${pinHash}`;
  const detIdx = fnv1a32(seed) % (26 * 999);
  const fisherId = formatFisherIdFromIndex(regCode, detIdx);
  return {
    ok: true,
    isOwner: false,
    login: loginClean,
    callsign: loginClean,
    fisherId,
    pinHash,
    authTokenHash,
    regionCode: regCode
  };
}
/**
 * Возвращает полный список администраторов из базы (Владелец FP_89VIP089 + FP_FMP089 + добавленные им в базу рыбаки)
 */
export function getAdminWhitelistEntries(stateObj = null) {
  const s = stateObj || store.getState();
  const up = s?.userProfile || {};
  const list = Array.isArray(up.adminWhitelist) ? up.adminWhitelist : [];
  const map = new Map([
    [OWNER_BOUND_FISHER_ID, { id: OWNER_BOUND_FISHER_ID, label: 'iAthor • Антон (Владелец / Основной VIP ID)', addedAt: '2026-10-25' }],
    [OWNER_SECONDARY_FISHER_ID, { id: OWNER_SECONDARY_FISHER_ID, label: 'iAthor82 • Антон (Владелец / Спец-ID FP_FMP089)', addedAt: '2026-10-25' }]
  ]);
  for (const item of list) {
    if (item && item.id) {
      const cleanId = String(item.id).trim().toUpperCase();
      map.set(cleanId, {
        id: cleanId,
        label: item.label || 'Модератор Круга',
        addedAt: item.addedAt || ''
      });
    }
  }
  return Array.from(map.values());
}
/**
 * Проверяет, имеет ли текущий пользователь права Администратора
 */
export function isUserAdmin(stateObj = null) {
  const s = stateObj || store.getState();
  if (isOwnerAdmin(s)) return true;
  const up = s?.userProfile || {};
  const myFisherId = String(up.fisherId || '').trim().toUpperCase();
  if (!myFisherId || isTemporaryReserveId(myFisherId)) return false;
  const tgUser = getTelegramUser();
  const myUname = String(tgUser?.username || up.tgUsername || '').trim().toUpperCase().replace(/^@/, '');
  const whitelist = getAdminWhitelistEntries(s);
  return whitelist.some(entry => {
    const eid = String(entry.id || '').trim().toUpperCase().replace(/^@/, '');
    return (myFisherId && eid === myFisherId) || (myUname && eid === myUname);
  });
}
/**
 * Возвращает текущую учётную запись рыбака:
 * 1. Без регистрации (нет логина и пароля): выдаётся ВРЕМЕННЫЙ РЕЗЕРВНЫЙ ID формата FP_XXRZYYYY (напр. FP_89RZ0001).
 * 2. При регистрации логина и пароля: выдаётся ПОСТОЯННЫЙ ID формата FP_XXAAA001, жёстко привязанный ТОЛЬКО к логину и паролю на всех устройствах!
 * 3. Для Владельца (iAthor / iAthor82): эксклюзивные неприкосновенные ID FP_89VIP089 и FP_FMP089.
 */
export function getCurrentFisherIdentity(stateObj = null) {
  const s = stateObj || store.getState();
  const up = s?.userProfile || {};
  const tgUser = getTelegramUser();
  const devId = storage.getDeviceId ? storage.getDeviceId() : 'dev_local';
  const isOwner = isOwnerAdmin(s) || isOwnerOrAdminProfile(up) || Boolean((isOwnerFisherId(up.fisherId) || isLoginOwnerMatch(up.login)) && (up.ownerUnlocked || up.authTokenHash || up.adminSessionToken));
  const hasCredentials = Boolean(isOwner || isAuthenticatedUserProfile(up) || (up.login && up.login !== 'Рыболов' && up.login !== 'Гость (Резерв)' && (up.pinHash || up.authTokenHash || up.sessionToken)));
  const regCode = resolveRussianRegionCode(s);
  const rawSavedFid = String(up.fisherId || '').trim().toUpperCase();
  let fisherId = '';
  let callsign = 'Рыболов';
  let login = '';
  if (isOwner) {
    fisherId = rawSavedFid === OWNER_SECONDARY_FISHER_ID ? OWNER_SECONDARY_FISHER_ID : OWNER_BOUND_FISHER_ID;
    login = up.login && isLoginOwnerMatch(up.login) ? up.login : OWNER_BOUND_LOGIN;
    callsign = up.callsign && up.callsign !== 'Рыболов' ? up.callsign : login;
  } else if (hasCredentials) {
    login = String(up.login || up.callsign || '').trim();
    callsign = (up.callsign && up.callsign !== 'Рыболов' && up.callsign !== 'Гость (Резерв)') ? up.callsign : login;
    if (rawSavedFid && isValidFisherIdFormat(rawSavedFid) && !isTemporaryReserveId(rawSavedFid) && !isOwnerFisherId(rawSavedFid)) {
      const savedReg = rawSavedFid.slice(3, 5) || regCode;
      fisherId = normalizeFisherId(rawSavedFid, savedReg);
    } else {
      const detIdx = 1 + (fnv1a32(`auth_v21:${login.toLowerCase()}:${up.pinHash || up.authTokenHash}`) % (26 * 999 - 2));
      fisherId = formatFisherIdFromIndex(regCode, detIdx);
    }
  } else {
    login = '';
    callsign = 'Гость (Резерв)';
    fisherId = _getOrCreateLockedDeviceReserveId(regCode, devId, rawSavedFid);
  }
  const isTemp = isTemporaryReserveId(fisherId);
  const locSanction = getLocalModerationSanctionState();
  const isGuestRestrictedByMod = Boolean(!isOwner && (up.restrictedAsGuest || locSanction?.restrictedAsGuest));
  const isRegistered = Boolean(isOwner || (hasCredentials && !isTemp && !isGuestRestrictedByMod));
  const baseFisherId = String(up.baseFisherId || '').trim().toUpperCase();
  const aliasSet = new Set([fisherId]);
  if (baseFisherId && !isTemporaryReserveId(baseFisherId)) aliasSet.add(baseFisherId);
  if (isOwner) {
    aliasSet.add(OWNER_BOUND_FISHER_ID);
    aliasSet.add(OWNER_SECONDARY_FISHER_ID);
  }
  return {
    callsign,
    login,
    fisherId,
    baseFisherId: (baseFisherId && baseFisherId !== fisherId) ? baseFisherId : '',
    aliasFisherIds: Array.from(aliasSet),
    ownerIds: isOwner ? [OWNER_BOUND_FISHER_ID, OWNER_SECONDARY_FISHER_ID] : [],
    deviceId: devId,
    isRegistered,
    isTemporaryReserve: isTemp,
    isAuthenticated: isRegistered,
    isOwner,
    isAdmin: isUserAdmin(s),
    tgLinkedId: isRegistered ? (tgUser?.id || up.tgLinkedId || '') : '',
    tgUsername: isRegistered ? (tgUser?.username || up.tgUsername || '') : '',
    unlockedCrewKeys: Array.isArray(up.unlockedCrewKeys) ? up.unlockedCrewKeys : [],
    hiddenCircleIds: Array.isArray(up.hiddenCircleIds) ? up.hiddenCircleIds : [],
    notifSettings: {
      sos: true,
      crew: true,
      circle: true,
      workshop: true,
      dm: true,
      sound: true,
      ...(up.notifSettings || {})
    }
  };
}
/**
 * Блокирует отправку точек/сообщений/пакетов для незарегистрированных рыбаков с временным резервным ID (FP_XXRZYYYY)
 * и открывает окно регистрации Логина и Пароля!
 */
// Подмодуль гостевого режима, онбординга, авторизации и облачной синхронизации вынесен в ./circle.auth-sync.js
export function requireRegisteredFisherId(actionLabel = 'отправки данных') {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  if (ident.isRegistered && !ident.isTemporaryReserve) {
    return true;
  }
  showToast(
    `Сначала войдите в аккаунт (задайте логин и пароль в профиле)! С временным резервным ID (${ident.fisherId}) функция ${actionLabel} недоступна.`,
    'warn'
  );
  return false;
}
export function isCircleItemMine(item, stateObj = null) {
  // Делегирует в circle.ownership.js (itemAu === myLogin)
  return _ownershipIsCircleItemMine(item, stateObj);
}
/**
 * Синхронизация базы администраторов с Cloudflare Worker (/admin/whitelist)
 */
export async function syncAdminWhitelistWithCloud(pushChange = null) {
  try {
    if (pushChange && isOwnerAdmin()) {
      const res = await workerFetch('/admin/whitelist', {
        method: 'POST',
        body: JSON.stringify({
          ownerSecret: getServerAdminSessionToken() || store.getState().userProfile?.adminSessionToken || store.getState().userProfile?.authTokenHash || '',
          action: pushChange.action || 'set',
          entry: pushChange.entry || null,
          targetId: pushChange.targetId || '',
          list: getAdminWhitelistEntries()
        })
      }, 4500, 1);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.whitelist)) {
          store.dispatch({ type: 'SET_ADMIN_WHITELIST', payload: data.whitelist });
        }
      }
      return true;
    }
    const res = await workerFetch('/admin/whitelist', { method: 'GET' }, 4500, 1);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.whitelist) && data.whitelist.length > 0) {
        const local = store.getState().userProfile?.adminWhitelist || [];
        const mergedMap = new Map();
        [...local, ...data.whitelist].forEach(it => {
          if (it && it.id) mergedMap.set(String(it.id).toUpperCase(), it);
        });
        store.dispatch({ type: 'SET_ADMIN_WHITELIST', payload: Array.from(mergedMap.values()) });
      }
    }
    return true;
  } catch (e) {
    return false;
  }
}
export function detectClientPlatformLabel() {
  if (typeof window === 'undefined') return 'WEB';
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (window.AndroidBridge || /KlevProAndroid|wv\)/i.test(ua)) return 'APK';
  if (window.Telegram?.WebApp?.initData) return isIOS ? 'iOS-TG' : 'TG-MiniApp';
  if ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator?.standalone === true) {
    return isIOS ? 'iOS-PWA' : 'PWA';
  }
  return isIOS ? 'iOS-Web' : 'WEB';
}
/**
 * Гарантирует фиксацию уникального ID устройства и выделение уникального серверного ID рыбака (/api/id/allocate)
 */
export async function ensureFisherIdentityInitialized(forceReallocateForRegion = false) {
  const s = store.getState();
  const up = s?.userProfile || {};
  const regCode = resolveRussianRegionCode(s);
  const hasRealLoc = Boolean(s?.hasUserLocation);
  const ident = getCurrentFisherIdentity(s);
  if (!up.fisherId || up.fisherId !== ident.fisherId || !up.deviceId || (ident.isOwner && !up.ownerUnlocked)) {
    store.dispatch({
      type: 'UPDATE_USER_PROFILE',
      payload: {
        fisherId: ident.fisherId,
        login: ident.login,
        callsign: ident.callsign,
        ownerUnlocked: ident.isOwner ? true : Boolean(up.ownerUnlocked),
        deviceId: ident.deviceId,
        regionConfirmed: Boolean(up.regionConfirmed || hasRealLoc),
        tgLinkedId: ident.tgLinkedId,
        tgUsername: ident.tgUsername
      }
    });
    storage.saveSettings(store.getState());
  }
  if (ident.isTemporaryReserve && _sessionReserveAllocatedFid === ident.fisherId && !forceReallocateForRegion) {
    return ident.fisherId;
  }
  if (_idAllocationInFlight && !forceReallocateForRegion) return ident.fisherId;
  _idAllocationInFlight = true;
  try {
    const curStateNow = store.getState();
    const curUpNow = curStateNow?.userProfile || {};
    const res = await workerFetch('/api/id/allocate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: ident.deviceId,
        currentFisherId: ident.fisherId,
        regionCode: hasRealLoc ? regCode : (curUpNow.regionCode || ''),
        hasUserLocation: hasRealLoc,
        regionConfirmed: Boolean(curUpNow.regionConfirmed || hasRealLoc),
        profileBackup: null,
        locLabel: hasRealLoc ? (s.locLabel || '') : '',
        locAdmin1: hasRealLoc ? (s.locAdmin1 || '') : '',
        login: ident.isRegistered ? (ident.login || curUpNow.login || '') : '',
        authTokenHash: ident.isRegistered ? (curUpNow.authTokenHash || curUpNow.sessionToken || curUpNow.adminSessionToken || '') : '',
        pinHash: ident.isRegistered ? (curUpNow.pinHash || '') : '',
        callsign: ident.isRegistered ? (ident.callsign || ident.login || 'Рыболов') : 'Гость (Резерв)',
        tgId: ident.isRegistered ? (ident.tgLinkedId || '') : '',
        tgUsername: ident.isRegistered ? (ident.tgUsername || '') : '',
        platform: detectClientPlatformLabel(),
        version: APP_VERSION,
        lat: hasRealLoc ? s.lat : null,
        lon: hasRealLoc ? s.lon : null
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok && data.fisherId) {
        if (data.cfGeo && Number.isFinite(Number(data.cfGeo.lat)) && Number.isFinite(Number(data.cfGeo.lon))) {
          if (!store.getState().hasUserLocation && (typeof window === 'undefined' || !window.__KLEV_MANUAL_LOC_SESSION__)) {
            store.dispatch({
              type: 'SET_LOCATION',
              payload: {
                lat: Number(data.cfGeo.lat),
                lon: Number(data.cfGeo.lon),
                locCountry: 'Россия',
                locAdmin1: data.cfGeo.locAdmin1 || data.cfGeo.admin1 || 'Регион РФ',
                locAdmin2: data.cfGeo.locAdmin2 || data.cfGeo.cityName || data.cfGeo.locLabel || '',
                locLabel: data.cfGeo.locLabel || data.cfGeo.cityName || 'Водоём РФ',
                hasUserLocation: false
              }
            });
          }
        }
        const curState = store.getState();
        const curUp = curState.userProfile || {};
        const curIdent = getCurrentFisherIdentity(curState);
        const srvReg = data.regionCode || regCode;
        let srvFid = normalizeFisherId(data.fisherId, srvReg);
        if (curIdent.isOwner) {
          srvFid = curIdent.fisherId;
        } else if (curIdent.isRegistered && !curIdent.isTemporaryReserve && isTemporaryReserveId(srvFid)) {
          srvFid = curIdent.fisherId;
        }
        if (isTemporaryReserveId(srvFid)) {
          _updateLockedDeviceReserveId(srvFid, curIdent.deviceId);
          _sessionReserveAllocatedFid = srvFid;
        }
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            fisherId: srvFid,
            regionCode: srvReg,
            deviceId: curIdent.deviceId,
            serverIdAllocated: true,
            regionConfirmed: Boolean(curUp.regionConfirmed || hasRealLoc || Boolean(data.cfGeo))
          }
        });
        storage.saveSettings(store.getState());
        _idAllocationInFlight = false;
        return srvFid;
      }
    }
  } catch (e) {}
  _idAllocationInFlight = false;
  return ident.fisherId;
}
/**
 * Публикует точку Круга, Экипажа, SOS или Мастерской на сервер (/api/circle/publish)
 * (доступно ТОЛЬКО зарегистрированным рыбакам с постоянным ID FP_XXAAA001 или Владельцу!)
 */
export async function publishCircleItemToServer(itemObj, packToken = '') {
  if (!itemObj || !itemObj.t) return false;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  if (!ident.isRegistered || ident.isTemporaryReserve) {
    return false;
  }
  const now = Date.now();
  const itemPayload = {
    ...itemObj,
    fid: itemObj.fid || ident.fisherId,
    did: itemObj.did || ident.deviceId,
    au: itemObj.au || ident.callsign,
    ca: itemObj.ca || now
  };
  delete itemPayload.poly;
  delete itemPayload.offlinePending;
  delete itemPayload.publishedAt;
  let effectivePackToken = packToken || itemObj.packToken || '';
  if (itemPayload.t === 'crew' && !itemPayload.sos && itemPayload.crewKey) {
    const normCrewKey = normalizeCrewSecretKey(itemPayload.crewKey) || itemPayload.crewKey;
    const e2eeCipher = await encryptPayloadAesGcm({
      lat: itemObj.lat,
      lon: itemObj.lon,
      wn: itemObj.wn,
      lb: itemObj.lb,
      nt: itemObj.nt,
      dp: itemObj.dp,
      bt: itemObj.bt,
      crewKey: normCrewKey
    }, normCrewKey);
    itemPayload.e2eeCrewCipher = e2eeCipher;
    itemPayload.crewKeyHash = hashCrewKeyForServer(normCrewKey);
    itemPayload.crewKey = itemPayload.crewKeyHash;
    itemPayload.lat = 0;
    itemPayload.lon = 0;
    itemPayload.wn = 'Закрытая точка Экипажа';
    itemPayload.lb = 'Координаты зашифрованы (E2EE)';
    itemPayload.nt = '';
    effectivePackToken = '';
  }
  if (itemPayload.id) {
    _recentlyPublishedLocalIds.set(itemPayload.id, now);
    _explicitlyDeletedLocalIds.delete(itemPayload.id);
    _enqueueOutboxPoint(itemObj, packToken);
  }
  try {
    const res = await workerFetch('/api/circle/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item: itemPayload,
        packToken: effectivePackToken,
        deviceId: ident.deviceId,
        authTokenHash: s.userProfile?.authTokenHash || '',
        adminToken: getActiveAdminToken(s),
        platform: detectClientPlatformLabel(),
        version: APP_VERSION
      })
    }, 4800, 2);
    if (res && res.ok) {
      const data = await res.json().catch(() => null);
      if (itemPayload.id) {
        _removeOutboxPoint(itemPayload.id);
      }
      const curItems = store.getState().circleItems || [];
      let changed = false;
      const updatedItems = curItems.map(it => {
        if (it && it.id === itemPayload.id) {
          changed = true;
          return { ...it, offlinePending: false, syncedAt: Date.now() };
        }
        return it;
      });
      if (!changed && data && data.item && data.item.id) {
        const srvCopy = { ...data.item, offlinePending: false, syncedAt: Date.now() };
        if (srvCopy.t === 'circle' && Number.isFinite(srvCopy.lat) && Number.isFinite(srvCopy.lon) && !Array.isArray(srvCopy.poly)) {
          const effR = getEffectiveCircleRadiusKm(srvCopy, Date.now());
          const hex = computeHexPolygonForCircle(srvCopy.lat, srvCopy.lon, effR, srvCopy.id);
          srvCopy.lat = hex.cellLat;
          srvCopy.lon = hex.cellLon;
          srvCopy.poly = hex.vertices;
        }
        updatedItems.unshift(srvCopy);
        changed = true;
      }
      if (changed) {
        commitCircleItems(updatedItems, 'local_edit');
        syncCircleNavBadge();
      }
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}
export async function flushPendingOutboxToServer() {
  if (_outboxFlushInFlight) return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  if (!ident.isRegistered || ident.isTemporaryReserve) return;
  const box = _loadPendingOutbox();
  if (!box.points.length && !box.relays.length) return;
  _outboxFlushInFlight = true;
  try {
    for (const entry of box.points) {
      if (!entry || !entry.item || !entry.item.id) continue;
      if (_explicitlyDeletedLocalIds.has(entry.item.id)) {
        _removeOutboxPoint(entry.item.id);
        continue;
      }
      await publishCircleItemToServer(entry.item, entry.packToken || '');
    }
    for (const rel of box.relays) {
      if (!rel || !rel.channelId || !rel.cipherPayload) continue;
      const ok = await pushEncryptedRelayPacket(rel, true);
      if (ok && rel._k) {
        _removeOutboxRelay(rel._k);
      }
    }
  } catch (e) {}
  _outboxFlushInFlight = false;
}
export async function deleteCircleItemFromServer(itemId) {
  if (!itemId) return false;
  _explicitlyDeletedLocalIds.add(itemId);
  _persistRelaySyncState();
  _recentlyPublishedLocalIds.delete(itemId);
  _removeOutboxPoint(itemId);
  try {
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    const res = await workerFetch('/api/circle/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: itemId,
        fid: ident.fisherId,
        deviceId: ident.deviceId,
        authTokenHash: s.userProfile?.authTokenHash || '',
        adminToken: getServerAdminSessionToken() || s.userProfile?.adminSessionToken || ''
      })
    }, 4800, 2);
    return Boolean(res && res.ok);
  } catch (e) {
    return false;
  }
}
// syncNearbyCirclePointsFromServer вынесена в ./circle.api.js
/**
 * Клиентское сквозное шифрование (E2EE) сообщений чата рыбаков и экипажа.
 */
/**
 * Формирует слепок настроек профиля и рыбалки для межплатформенной облачной синхронизации
 */
export function isCurrentUserBetaTester(stateObj = null) {
  const s = stateObj || store.getState();
  if (isUserAdmin(s)) return true;
  const fid = String(s?.userProfile?.fisherId || '').trim().toUpperCase();
  const remSet = getRemovedBetaTestersSet();
  if (fid && remSet.has(fid)) return false;
  if (s?.userProfile?.isBetaTester === true) return true;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1') return true;
  } catch (e) {}
  if (fid && !isTemporaryReserveId(fid)) {
    const betaList = getEffectiveBetaTestersList({ whitelist: s?.userProfile?.adminWhitelist || [] });
    if (betaList.some(it => it && String(it.id || '').toUpperCase() === fid)) {
      return true;
    }
  }
  const gateCfg = getEffectiveBetaGateConfig();
  if (gateCfg && (gateCfg.phase2BetaOnly === false || gateCfg.phase3BetaOnly === false)) {
    return true;
  }
  return false;
}

export function renderSettingsZoneTabsHtml(activeZone = 'auth') {
  const effZone = activeZone === 'notif' ? 'app' : activeZone;
  const betaOrAdmin = isCurrentUserBetaTester(store.getState());
  const zones = [
    {
      id: 'auth',
      label: 'Профиль',
      locked: false,
      svg: `<svg class="k-ico" width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.9"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`
    },
    {
      id: 'fishing',
      label: 'Рыбалка',
      locked: false,
      svg: `<svg class="k-ico" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M4 20C5 11 11 5 20 4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M20 4v6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><ellipse cx="20" cy="13.5" rx="1.8" ry="3" fill="rgba(56,189,248,0.28)" stroke="currentColor" stroke-width="1.7"/><path d="M20 16.5v2.2c0 1.1-.9 2-2 2s-2-.9-2-2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`
    },
    {
      id: 'app',
      label: 'Система',
      locked: false,
      svg: `<svg class="k-ico" width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z" stroke="currentColor" stroke-width="1.6"/></svg>`
    },
    {
      id: 'offgrid',
      label: 'SOS',
      locked: !betaOrAdmin,
      svg: `<svg class="k-ico" width="22" height="18" viewBox="0 0 28 20" fill="none"><rect x="1.5" y="2" width="25" height="16" rx="4.5" fill="rgba(239,68,68,0.16)" stroke="currentColor" stroke-width="1.8"/><text x="14" y="13.5" text-anchor="middle" font-size="8.8" font-family="sans-serif" font-weight="900" fill="currentColor" stroke="none">SOS</text></svg>`
    }
  ];
  return `
    <div class="settings-zone-grid-tabs" role="tablist" aria-label="Зоны настроек" style="position:sticky;top:0;z-index:45;background:var(--panel);padding:4px 0 10px;margin-bottom:8px;border-bottom:1px solid var(--border);display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;align-items:stretch;">
      ${zones.map(z => {
        const isAct = effZone === z.id;
        return `
        <button type="button" class="btn btn-sm settings-zone-tab ${isAct ? 'btn-accent active' : ''}" data-switch-settings-zone="${z.id}" ${z.locked ? 'disabled aria-disabled="true" title="Доступно участникам бета-тестирования"' : ''} role="tab" aria-selected="${isAct ? 'true' : 'false'}" style="min-height:50px;padding:6px 4px;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0;width:100%;${z.locked ? 'opacity:0.45;cursor:not-allowed;' : ''}">
          ${z.svg}
          <span style="font-size:11.5px;font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">${z.label}</span>
        </button>
      `;
      }).join('')}
    </div>
  `;
}
export function bindSettingsZoneTabs(bodyEl) {
  if (!bodyEl) return;
  const modalBox = typeof bodyEl.closest === 'function' ? bodyEl.closest('.modal-box') : null;
  if (modalBox) {
    const pinnedSlot = modalBox.querySelector('#modalPinnedTopTabs');
    const inBodyTabs = bodyEl.querySelector('.settings-zone-grid-tabs');
    if (pinnedSlot && inBodyTabs) {
      inBodyTabs.style.position = 'static';
      inBodyTabs.style.marginBottom = '0';
      inBodyTabs.style.padding = '0 0 8px 0';
      pinnedSlot.innerHTML = '';
      pinnedSlot.appendChild(inBodyTabs);
      pinnedSlot.style.display = 'block';
    }
  }
  const scopeRoot = modalBox || bodyEl;
  scopeRoot.querySelectorAll('[data-switch-settings-zone]').forEach(btn => {
    if (btn.__klevZoneTabBound) return;
    btn.__klevZoneTabBound = true;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetZone = btn.getAttribute('data-switch-settings-zone');
      if (targetZone === 'fishing' && isMobileGuestRestricted()) {
        promptMobileGuestAuth('Сначала войдите в аккаунт — персональная настройка водоёмов, снастей и избранных рыб доступна после авторизации');
        return;
      }
      if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_SETTINGS_ZONE__ === 'function') {
        window.__KLEV_OPEN_SETTINGS_ZONE__(targetZone);
      }
    });
  });
}
let _cachedSonarAudioEl = null;
export function playNotificationPing(kind = 'normal', forceModeOverride = '') {
  try {
    const st = store.getState();
    const prefs = st?.userProfile?.notifSettings || {};
    if (prefs.sound === false && !forceModeOverride) return;
    const soundMode = forceModeOverride || prefs.soundMode || 'sonar_wav';
    if (soundMode === 'silent') return;
    if (soundMode === 'sonar_wav' && typeof Audio !== 'undefined') {
      try {
        if (!_cachedSonarAudioEl) {
          _cachedSonarAudioEl = new Audio('assets/audio/sonar-ping.wav');
          _cachedSonarAudioEl.preload = 'auto';
        }
        _cachedSonarAudioEl.currentTime = 0;
        _cachedSonarAudioEl.volume = kind === 'sos' ? 1.0 : 0.85;
        const playPromise = _cachedSonarAudioEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => playWebAudioFallbackPing(kind, 'sonar_wav'));
        }
        return;
      } catch (_e) {}
    }
    playWebAudioFallbackPing(kind, soundMode);
  } catch (e) {}
}

function playWebAudioFallbackPing(kind = 'normal', soundMode = 'sonar_wav') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (kind === 'sos') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(660, now + 0.14);
      osc.frequency.setValueAtTime(880, now + 0.28);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.46);
    } else if (soundMode === 'sonar_wav') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1850, now);
      osc.frequency.setValueAtTime(1880, now + 0.24);
      gain.gain.setValueAtTime(0.20, now);
      gain.gain.exponentialRampToValueAtTime(0.02, now + 0.22);
      gain.gain.setValueAtTime(0.11, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.start(now);
      osc.stop(now + 0.60);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    }
    const sirenTimer = setTimeout(() => {
      try { ctx.close(); } catch (_e) {}
    }, 700);
    if (osc && typeof osc.onended !== 'undefined') {
      osc.onended = () => {
        clearTimeout(sirenTimer);
        try { ctx.close(); } catch (_e) {}
      };
    }
  } catch (e) {}
}

if (typeof window !== 'undefined') {
  window.__KLEV_PLAY_SONAR_PING__ = playNotificationPing;
}
/**
 * Обновляет бейджи непрочитанных событий на нижней вкладке « Круг» и непрочитанных сообщений на вкладке « Чаты»
 */
export function markCircleNotificationsRead() {
  try {
    const s = store.getState();
    const notifs = Array.isArray(s.notifications) ? s.notifications : [];
    if (notifs.some(n => !n.read)) {
      const updated = notifs.map(n => ({ ...n, read: true }));
      store.dispatch({ type: 'SET_NOTIFICATIONS', payload: updated });
      if (typeof storage !== 'undefined' && typeof storage.saveNotifications === 'function') {
        storage.saveNotifications(updated);
      }
      syncCircleNavBadge();
    }
  } catch (e) {}
}
const LAST_BG_NOTIFIED_MSG_TS_KEY = 'klev_last_bg_notified_msg_ts_v1';

export function syncBackgroundChatStateWithWorkers() {
  try {
    if (typeof window === 'undefined') return;
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    if (!ident || !ident.fisherId) return;
    const regionCode = resolveRussianRegionCode(s);
    const apiBase = String(RELAY_WORKER_URL || 'https://klevprohbot.thorantony82.workers.dev').trim().replace(/\/+$/, '');
    let storedBgTs = 0;
    try {
      storedBgTs = Number(localStorage.getItem(LAST_BG_NOTIFIED_MSG_TS_KEY)) || 0;
    } catch (_e) {}
    const msgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
    let maxMsgTs = storedBgTs;
    for (const m of msgs) {
      if (m && Number(m.ts) > maxMsgTs) maxMsgTs = Number(m.ts);
    }
    const lastNotifiedTs = Math.max(storedBgTs, maxMsgTs, Number(lastRelayPullTs) || 0);
    try {
      if (lastNotifiedTs > storedBgTs && typeof localStorage !== 'undefined') {
        localStorage.setItem(LAST_BG_NOTIFIED_MSG_TS_KEY, String(lastNotifiedTs));
      }
    } catch (_e) {}
    const channels = Array.isArray(ident.unlockedCrewKeys)
      ? ident.unlockedCrewKeys.map(k => `crew:${String(k).toUpperCase()}`)
      : [];
    const payload = {
      fisherId: ident.fisherId,
      login: ident.callsign || s?.userProfile?.login || '',
      regionCode,
      apiBase,
      lastNotifiedTs,
      channels,
      authTokenHash: String(s?.userProfile?.sessionToken || s?.userProfile?.authTokenHash || s?.userProfile?.adminSessionToken || ''),
      deviceId: String(ident.deviceId || '')
    };
    if (typeof caches !== 'undefined') {
      caches.open('klev-bg-notify-state-v1').then(cache => {
        cache.put(
          '/__klev_bg_notify_state__.json',
          new Response(JSON.stringify(payload), { headers: { 'Content-Type': 'application/json' } })
        ).catch(() => {});
      }).catch(() => {});
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'SYNC_BG_CHAT_STATE', payload });
      }
      navigator.serviceWorker.ready.then(reg => {
        if (!reg) return;
        if (reg.active) reg.active.postMessage({ type: 'SYNC_BG_CHAT_STATE', payload });
        if (reg.periodicSync && typeof reg.periodicSync.register === 'function') {
          reg.periodicSync.register('klev-chat-bg-sync', { minInterval: 60 * 1000 }).catch(() => {});
        }
        if (reg.sync && typeof reg.sync.register === 'function') {
          reg.sync.register('klev-chat-bg-sync').catch(() => {});
        }
      }).catch(() => {});
    }
    try {
      const contactNames = {};
      const putContactName = (fid, name) => {
        const k = String(fid || '').trim().toUpperCase();
        const v = String(name || '').trim();
        if (k && v && k !== v.toUpperCase() && !/^FP_\d{2}/i.test(v)) {
          contactNames[k] = v;
        }
      };
      for (const m of msgs) {
        if (m) putContactName(m.senderId, m.senderName);
      }
      const chList = Array.isArray(s.chatChannels) ? s.chatChannels : [];
      for (const ch of chList) {
        if (ch && ch.peerId) putContactName(ch.peerId, ch.peerName || ch.title);
      }
      const cItems = Array.isArray(s.circleItems) ? s.circleItems : [];
      for (const ci of cItems) {
        if (ci && ci.fid) putContactName(ci.fid, ci.au);
      }
      const cUsers = Array.isArray(s.cloudUsers) ? s.cloudUsers : [];
      for (const cu of cUsers) {
        if (cu && cu.fisherId) putContactName(cu.fisherId, cu.login || cu.name);
      }
      const seenIds = msgs
        .filter(m => m && m.id && !String(m.id).startsWith('sys_'))
        .slice(-120)
        .map(m => String(m.id));

      let effectiveLastTs = lastNotifiedTs;
      try {
        const rawNative = window.AndroidBridge?.getNativeNotifiedStateJson?.() || window.KlevAndroidNav?.getNativeNotifiedStateJson?.() || '';
        if (rawNative) {
          const parsedNative = JSON.parse(rawNative);
          const nTs = Number(parsedNative?.lastNotifiedTs) || 0;
          if (nTs > effectiveLastTs) {
            effectiveLastTs = nTs;
            if (typeof localStorage !== 'undefined') {
              localStorage.setItem(LAST_BG_NOTIFIED_MSG_TS_KEY, String(nTs));
            }
          }
        }
      } catch (_ne) {}

      const authHash = String(s?.userProfile?.sessionToken || s?.userProfile?.authTokenHash || s?.userProfile?.adminSessionToken || '');
      const devId = String(ident.deviceId || '');
      if (typeof window.AndroidBridge?.setBackgroundChatIdentityFull === 'function') {
        window.AndroidBridge.setBackgroundChatIdentityFull(ident.fisherId, regionCode, apiBase, authHash, devId);
      } else {
        window.AndroidBridge?.setBackgroundChatIdentity?.(ident.fisherId, regionCode, apiBase);
      }
      if (typeof window.AndroidBridge?.syncBackgroundChatState === 'function') {
        window.AndroidBridge.syncBackgroundChatState(effectiveLastTs, JSON.stringify(seenIds), JSON.stringify(contactNames));
      }
      if (typeof window.KlevAndroidNav?.setBackgroundChatIdentityFull === 'function') {
        window.KlevAndroidNav.setBackgroundChatIdentityFull(ident.fisherId, regionCode, apiBase, authHash, devId);
      } else {
        window.KlevAndroidNav?.setBackgroundChatIdentity?.(ident.fisherId, regionCode, apiBase);
      }
      if (typeof window.KlevAndroidNav?.syncBackgroundChatState === 'function') {
        window.KlevAndroidNav.syncBackgroundChatState(effectiveLastTs, JSON.stringify(seenIds), JSON.stringify(contactNames));
      }
    } catch (_e) {}
  } catch (_e) {}
}

// Подмодуль шифрованного релея, уведомлений, двустороннего удаления и событий чата вынесен в ./circle.relay-chat-ui.js
let _lastHandledPolicyBroadcastKey = '';
let _policySyncTimerBound = false;

export function receiveRemotePolicyBroadcastOnClient(incomingPol, { triggerModal = true } = {}) {
  if (!incomingPol || typeof incomingPol !== 'object' || !incomingPol.policyVersion) return false;
  const prevEnv = getRemotePolicyFromClientEnv();
  if (prevEnv && comparePolicyRevisions(incomingPol, prevEnv) < 0) {
    return false;
  }
  const prevKey = `${prevEnv.policyVersion || ''}::${prevEnv.broadcastId || ''}`;
  const savedEnv = saveRemotePolicyToClientEnv(incomingPol);
  const nextKey = `${savedEnv.policyVersion || ''}::${savedEnv.broadcastId || ''}`;
  const changed = prevKey !== nextKey;

  if (typeof window !== 'undefined' && isAdminContourActive()) {
    if (!_adminDashboardCache) _adminDashboardCache = {};
    _adminDashboardCache.policyState = savedEnv;
    return changed;
  }

  if (triggerModal && !isPolicyVersionAccepted(savedEnv.policyVersion, savedEnv.appVersion, savedEnv.broadcastId)) {
    if (_lastHandledPolicyBroadcastKey !== nextKey) {
      _lastHandledPolicyBroadcastKey = nextKey;
      if (changed) {
        showToast(`Получено обновление Политики и Пользовательского соглашения (${savedEnv.policyVersion})`, 'info');
      }
      setTimeout(() => {
        openUserAgreementModal({ requireVerification: false, isRemotePushUpdate: Boolean(changed) });
      }, 450);
    }
  }
  return changed;
}

function formatRemainingHours(expiresAt) {
  const diffMs = (expiresAt || 0) - Date.now();
  if (diffMs <= 0) return 'Истекло';
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return `${hrs}ч ${mins}м`;
}
/**
 * Отрисовка выделенной вкладки « Чаты» (Экипажи по ключу + Личные диалоги 1-на-1)
 */
// formatCleanPeerTitle и renderChatsSubView вынесены в ./circle.chat.js
function renderCompactCircleRow(item, s, ident, now) {
  const mine = isCircleItemMine(item, s);
  const hidden = isCircleItemHidden(item, s);
  const isExpanded = expandedCompactIds.has(item.id);
  const itemFid = item.fid || (mine ? ident.fisherId : 'FP_89AAA001');
  const authorDisplay = formatCleanPeerTitle(item.au, itemFid);
  const ageMin = Math.max(1, Math.round((now - (item.ca || now)) / 60000));
  const ageLabel = ageMin < 60 ? `${ageMin} мин` : `${Math.round(ageMin / 60)} ч`;
  let catBadge = '';
  let titleText = '';
  let subMetaText = '';
  let rowBorderColor = mine ? 'rgba(16,185,129,0.55)' : 'var(--border)';
  let rowBg = 'var(--card)';
  if (item.t === 'crew' && item.sos) {
    catBadge = `<span class="pill pill-bad" style="font-size:11.5px;padding:1px 6px;">SOS</span>`;
    titleText = escapeHtml(`${item.lb || 'Водоём'}${item.wn && item.wn !== item.lb ? ` • ${item.wn}` : ''}`);
    subMetaText = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" stroke="#38bdf8" stroke-width="1.6"/><circle cx="12" cy="12" r="1.8" fill="#10b981"/></svg> ${Number(item.lat).toFixed(3)}°N, ${Number(item.lon).toFixed(3)}°E • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3.5 2" stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round"/></svg> ${formatRemainingHours(item.ea)}`;
    rowBorderColor = 'var(--bad)';
    rowBg = 'rgba(239,68,68,0.08)';
  } else if (item.t === 'crew') {
    const cKey = escapeHtml(item.crewKey || formatCrewKeyFromHash(computeCrewKeyHash(item.id)));
    catBadge = `<span class="pill pill-ice" style="font-size:11.5px;padding:1px 6px;">Экипаж ${cKey}</span>`;
    titleText = escapeHtml(`${item.fn || 'Рыба'} • ${item.wn || item.lb || 'Точка'}`);
    subMetaText = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="3" y="8" width="18" height="8" rx="2" transform="rotate(-35 12 12)" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8"/><path d="M8 11l1.5 2M11 9l1.5 2M14 7l1.5 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg> ${Number(item.dp) || 2}м • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> ${Number(item.tw ?? 8)}°C • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3.5 2" stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round"/></svg> ${formatRemainingHours(item.ea)}`;
  } else if (item.t === 'spot') {
    const normCat = (item.cat === 'hole' || item.cat === 'spot') ? 'bite' : (item.cat === 'hazard' ? 'danger' : (item.cat || 'slip'));
    const spCat = SPOT_CATEGORIES[normCat] || SPOT_CATEGORIES.slip;
    catBadge = `<span class="pill" style="font-size:11.5px;padding:1px 6px;border:1px solid ${spCat.color};color:${spCat.color};">${spCat.icon} ${spCat.short}</span>`;
    titleText = escapeHtml(`${item.wn || item.fn || item.lb || 'Точка на карте'}`);
    const hasDepthForCat = (normCat === 'snag' || normCat === 'bite') && Number(item.dp) > 0;
    const hasClipForCat = normCat === 'slip' && Number(item.clipMeters) > 0;
    const fallbackSpotMeta = `${hasDepthForCat ? `Глубина ~${Number(item.dp)}м` : spCat.short}${hasClipForCat ? ` • Клипса ${Number(item.clipMeters)}м` : ''}`;
    let cleanSpotNote = String(item.metaSummary || item.nt || '').replace(/<[^>]+>/g, '').trim();
    if (!hasDepthForCat && cleanSpotNote) {
      cleanSpotNote = cleanSpotNote.replace(/\s*•?\s*глубина\s*~?\s*[\d.,]+\s*м/gi, '').replace(/^•\s*|\s*•$/g, '').trim();
    }
    subMetaText = `${escapeHtml(cleanSpotNote || fallbackSpotMeta)} • ${ageLabel}`;
    rowBorderColor = spCat.color;
  } else if (item.t === 'workshop') {
    catBadge = `<span class="pill pill-warn" style="font-size:11.5px;padding:1px 6px;">Снасть</span>`;
    titleText = escapeHtml(`${item.fn || 'Рыба'}: ${(item.rw || 'Монтаж').split(',')[0]}`);
    subMetaText = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 18c0-4 4-4 4-8s4-4 4-6 5-1 5 3-3 5-3 8 4 4 6 2" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/></svg> ${escapeHtml(item.bt || 'приманка')} • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> ${Number(item.twMin ?? 4)}..${Number(item.twMax ?? 16)}°C`;
  } else {
    const decay = getCircleHexDecayState(item, now);
    catBadge = `<span class="pill pill-good" style="font-size:11.5px;padding:1px 6px;">⬡ ±${decay.radiusKm}км • ~${decay.hoursLeft}ч</span>`;
    titleText = escapeHtml(`${item.fn || 'Рыба'}${item.kg ? ` (${item.kg} кг)` : ''} • ${item.wn || item.lb || 'Сектор'}`);
    subMetaText = `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 18c0-4 4-4 4-8s4-4 4-6 5-1 5 3-3 5-3 8 4 4 6 2" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/></svg> ${escapeHtml(item.bt || 'по сезону')} • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 3c0 0-6 7.1-6 11.5a6 6 0 0 0 12 0C18 10.1 12 3 12 3z" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="1.8"/><path d="M9.5 15.5c.5 1.2 1.7 2 3 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg> ${Number(item.tw ?? 8)}°C • Свежесть ${Math.round(decay.freshness * 100)}% (${ageLabel})`;
  }
  const ownerPill = mine
    ? `<span class="pill pill-good" style="font-size:11.5px;padding:1px 6px;">Моё</span>`
    : `<span class="pill pill-neutral" style="font-size:11.5px;padding:1px 6px;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" stroke="currentColor" stroke-width="1.6"/></svg> ${authorDisplay}</span>`;
  const cKey = item.t === 'crew' && !item.sos ? (item.crewKey || formatCrewKeyFromHash(computeCrewKeyHash(item.id))) : '';
  const canApplyRig = !item.sos && item.t !== 'spot' && Boolean(item.t === 'workshop' || (item.fi && FISH_DB.some(f => f.id === item.fi)));
  return `
    <div class="circle-compact-row" style="background:${rowBg};border:1px solid ${rowBorderColor};border-radius:var(--r-sm);padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%;cursor:pointer;" data-toggle-compact-row="${escapeHtml(item.id)}">
        ${item.photoDataUrl ? `<img src="${escapeHtml(item.photoDataUrl)}" alt="Фото точки" style="width:40px;height:40px;object-fit:cover;border-radius:10px;border:1px solid var(--accent);flex-shrink:0;">` : ''}
        ${catBadge}
        ${ownerPill}
        <span style="font-weight:800;font-size:var(--fs-xs);color:var(--text);">${titleText}</span>
        <span style="font-size:11px;color:var(--muted);">${subMetaText}</span>
      </div>
      ${isExpanded ? `
        <div style="padding:10px;background:var(--panel);border-radius:var(--r-sm);border:1px solid ${item.sos ? 'var(--bad)' : 'var(--border)'};margin-top:4px;display:flex;flex-direction:column;gap:6px;font-size:var(--fs-xs);">
          ${item.sos ? `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;">
              <span style="font-weight:900;color:var(--bad);">ЭКСТРЕННЫЙ СИГНАЛ SOS НА ВОДЕ / ЛЬДУ</span>
              <span style="color:var(--muted);font-size:11px;">Активен ещё: <b>${formatRemainingHours(item.ea || (item.ca ? item.ca + 72*3600000 : now + 72*3600000))}</b></span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin:2px 0;">
              <div><b>Точные координаты:</b> <span style="font-family:var(--font-mono);font-weight:900;">${Number(item.lat).toFixed(4)}°N, ${Number(item.lon).toFixed(4)}°E</span></div>
              <div><b>Ориентир / Водоём:</b> ${escapeHtml(item.wn || item.lb || 'Водоём')}</div>
              <div><b>Отправитель:</b> ${authorDisplay} (${escapeHtml(itemFid)})</div>
            </div>
          ` : (item.t === 'spot' ? `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;">
              <span style="font-weight:900;color:var(--accent);">${catBadge} ${escapeHtml(item.wn || item.fn || item.lb || 'Точка на карте')}</span>
              <span style="color:var(--muted);font-size:11px;">Добавлено: <b>${ageLabel} назад</b></span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin:2px 0;">
              <div><b>Локация:</b> ${escapeHtml(item.lb || 'Водоём')}</div>
              ${Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon)) ? `<div><b>Координаты:</b> <span style="font-family:var(--font-mono);font-weight:800;">${Number(item.lat).toFixed(4)}°N, ${Number(item.lon).toFixed(4)}°E</span></div>` : ''}
              ${(item.cat === 'snag' || item.cat === 'bite' || item.cat === 'hole') && Number(item.dp) > 0 ? `<div><b>Глубина:</b> ~${Number(item.dp)} м</div>` : ''}
              ${item.cat === 'slip' && Number(item.clipMeters) > 0 ? `<div><b>Дистанция / Клипса:</b> ${Number(item.clipMeters)} м</div>` : ''}
              <div><b>Автор:</b> ${authorDisplay}</div>
            </div>
          ` : `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;">
              <span style="font-weight:900;color:var(--accent);"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M2 12s4-6 11-6c4.2 0 7 2.5 9 6-2 3.5-4.8 6-9 6-7 0-11-6-11-6z" fill="rgba(56,189,248,0.28)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 12l-1.5-3.5L5 10.5M2 12l-1.5 3.5L5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.5" cy="10.8" r="1.3" fill="currentColor"/></svg> ${escapeHtml(item.fn || 'Рыба')}${item.kg ? ` • Вес: ${item.kg} кг` : ''}</span>
              <span style="color:var(--muted);font-size:11px;">До истечения: <b>${formatRemainingHours(item.ea || (item.ca ? item.ca + 72*3600000 : now + 72*3600000))}</b></span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin:2px 0;">
              <div><b>Водоём:</b> ${escapeHtml(item.wn || item.lb || 'Водоём')}</div>
              <div><b>Глубина:</b> ${item.dp || 1.5} м</div>
              <div><b>Вода:</b> ${item.tw ?? 8}°C</div>
              <div><b>Атм. давление:</b> ${item.pr ?? 755} мм</div>
              <div><b>Ветер:</b> ${item.ws ?? 4} м/с</div>
              <div><b>Насадка:</b> ${escapeHtml(item.bt || 'мотыль / блесна')}</div>
              <div><b>Снасть:</b> ${escapeHtml(item.rw || item.rg || 'по сезону')}</div>
              <div><b>Автор:</b> ${authorDisplay}</div>
            </div>
          `)}
          ${cKey ? `<div style="color:var(--good);font-weight:800;">Ключ закрытого экипажа: <code>${escapeHtml(cKey)}</code></div>` : ''}
          ${item.nt ? `<div style="padding:6px 8px;background:var(--card);border-left:3px solid ${item.sos ? 'var(--bad)' : 'var(--accent)'};border-radius:4px;color:var(--text);font-style:italic;">«${escapeHtml(String(item.nt || '').replace(/<[^>]+>/g, '').trim())}»</div>` : ''}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
            ${item.t !== 'workshop' ? `<button type="button" class="btn btn-sm btn-accent" data-goto-circle="${escapeHtml(item.id)}" style="padding:4px 10px;font-size:11.5px;">Показать на карте</button><button type="button" class="btn btn-sm btn-good" data-route-circle="${escapeHtml(item.id)}" style="padding:4px 10px;font-size:11.5px;">Маршрут до точки</button>` : ''}
            ${canApplyRig ? `<button type="button" class="btn btn-sm btn-good" data-apply-workshop="${escapeHtml(item.id)}" style="padding:4px 10px;font-size:11.5px;">Применить снасть</button>` : ''}
            ${cKey ? `<button type="button" class="btn btn-sm btn-good" data-open-crew-chat="${escapeHtml(cKey)}" style="padding:4px 10px;font-size:11.5px;">Чат экипажа (${escapeHtml(cKey)})</button>` : (!mine ? `<button type="button" class="btn btn-sm" data-open-dm="${escapeHtml(itemFid)}" data-open-dm-name="${authorDisplay}" style="padding:4px 10px;font-size:11.5px;">Написать в ЛС</button>` : '')}
            ${(mine || (ident.isOwner && isAdminContourActive()))
              ? `<button type="button" class="btn btn-sm" data-del-my-circle="${escapeHtml(item.id)}" style="padding:4px 10px;font-size:11.5px;color:var(--bad);border-color:rgba(239,68,68,0.4);">Удалить</button>`
              : (!isOwnerFisherId(itemFid)
                  ? `<button type="button" class="btn btn-sm klev-ugc-report-btn" data-ugc-report-id="${escapeHtml(item.id)}" data-ugc-report-type="${escapeHtml(item.t || 'circle')}" data-ugc-author-id="${escapeHtml(itemFid)}" data-ugc-author-name="${authorDisplay}" data-ugc-text="${escapeHtml(String(item.nt || item.wn || item.fn || '').slice(0, 200))}" style="padding:4px 10px;font-size:11.5px;color:var(--warn);border-color:rgba(245,158,11,0.45);"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><line x1="4" y1="22" x2="4" y2="15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> Пожаловаться</button>`
                  : '')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
function getDeduplicatedPersonalSavedSpots(s, visibleSpotCircleItems = []) {
  const rawSpots = Array.isArray(s?.savedSpots) ? s.savedSpots : [];
  const seenCoords = new Set();
  visibleSpotCircleItems.forEach(ci => {
    if (ci && Number.isFinite(Number(ci.lat)) && Number.isFinite(Number(ci.lon))) {
      seenCoords.add(`${Number(ci.lat).toFixed(3)}_${Number(ci.lon).toFixed(3)}`);
    }
  });
  const result = [];
  for (const sp of rawSpots) {
    if (!sp || !Number.isFinite(Number(sp.lat)) || !Number.isFinite(Number(sp.lon))) continue;
    const coordKey = `${Number(sp.lat).toFixed(3)}_${Number(sp.lon).toFixed(3)}`;
    const hasCircleDup = visibleSpotCircleItems.some(ci =>
      ci && Math.abs(Number(ci.lat) - Number(sp.lat)) < 0.0008 && Math.abs(Number(ci.lon) - Number(sp.lon)) < 0.0008
    );
    if (hasCircleDup || seenCoords.has(coordKey)) continue;
    seenCoords.add(coordKey);
    result.push(sp);
  }
  return result;
}

export function renderCircleChatsHubBar(activeMode = 'radar') {
  const s = store.getState();
  const unreadChats = (s.chatMessages || []).filter(m => m && m.unread).length;
  const allItems = purgeExpiredCircleItems(s.circleItems || []);
  const radarCount = allItems.filter(x => x && x.t !== 'workshop' && !isCircleItemHidden(x, s)).length;
  const visibleSpotCircleItems = allItems.filter(x => x && x.t === 'spot' && !isCircleItemHidden(x, s));
  const uniquePersonalSpots = getDeduplicatedPersonalSavedSpots(s, visibleSpotCircleItems);
  const totalSpotsCount = visibleSpotCircleItems.length + uniquePersonalSpots.length;
  return `
    <div class="klev-mobile-subscreen-bar subscreen-nav-bar" style="margin-bottom:8px;">
      <span style="font-size:15px;font-weight:800;">Круг (±5 км) и Чаты</span>
    </div>
    <div class="circle-chats-hub-bar" role="tablist" aria-label="Единый центр связи: Чаты, Круг и Точки">
      <button type="button" class="btn circle-chats-hub-btn ${activeMode === 'chats' ? 'btn-accent' : ''}" data-hub-switch="chats" role="tab" aria-selected="${activeMode === 'chats' ? 'true' : 'false'}">
        <span>Чаты</span>
        ${unreadChats > 0 ? `<span class="pill pill-bad" style="font-size:11.5px;padding:1px 5px;margin-left:2px;">+${unreadChats}</span>` : ''}
      </button>
      <button type="button" class="btn circle-chats-hub-btn ${activeMode === 'radar' ? 'btn-accent' : ''}" data-hub-switch="radar" role="tab" aria-selected="${activeMode === 'radar' ? 'true' : 'false'}">
        <span>Круг (${radarCount})</span>
      </button>
      <button type="button" class="btn circle-chats-hub-btn ${activeMode === 'spots' ? 'btn-accent' : ''}" data-hub-switch="spots" role="tab" aria-selected="${activeMode === 'spots' ? 'true' : 'false'}">
        <span>Слипы (${totalSpotsCount})</span>
      </button>
    </div>
  `;
}
function handleHubSwitchAction(target, fallbackContainer = null) {
  if (!target) return;
  triggerHaptic('selection');
  if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
    try { document.activeElement.blur(); } catch (_e) {}
  }
  if (isFullScreenChatOpen) {
    isFullScreenChatOpen = false;
    activeChatChannelId = '';
    _selectedChatMsgId = '';
    _isChatAttachSheetOpen = false;
    mountFullScreenChatOverlayPortal('');
  }
  if (target === 'chats') {
    router.navigate('chats');
    const secChats = typeof document !== 'undefined' ? document.getElementById('secChats') : null;
    renderChatsSection(secChats || fallbackContainer);
  } else if (target === 'spots') {
    activeCategoryFilter = 'spot';
    router.navigate('circle');
    const secCir = typeof document !== 'undefined' ? document.getElementById('secCircle') : null;
    render(secCir || fallbackContainer);
  } else if (target === 'workshop') {
    activeCategoryFilter = 'workshop';
    router.navigate('circle');
    const secCir = typeof document !== 'undefined' ? document.getElementById('secCircle') : null;
    render(secCir || fallbackContainer);
  } else {
    if (activeCategoryFilter === 'workshop' || activeCategoryFilter === 'spot') activeCategoryFilter = 'all';
    router.navigate('circle');
    const secCir = typeof document !== 'undefined' ? document.getElementById('secCircle') : null;
    render(secCir || fallbackContainer);
  }
}

export function bindCircleChatsHubBarEvents(container) {
  if (!container) return;
  container.querySelectorAll('[data-hub-switch]').forEach(btn => {
    if (btn.__klevHubSwitchBound) return;
    btn.__klevHubSwitchBound = true;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = btn.getAttribute('data-hub-switch');
      handleHubSwitchAction(target, container);
    });
  });
  if (typeof document !== 'undefined' && !window.__KLEV_GLOBAL_HUB_SWITCH_DELEGATED__) {
    window.__KLEV_GLOBAL_HUB_SWITCH_DELEGATED__ = true;
    document.addEventListener('click', (e) => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-hub-switch]') : null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      handleHubSwitchAction(btn.getAttribute('data-hub-switch'));
    });
  }
}
const _chatAttachSlipSpotBtnTemplate = `
  <button type="button" class="btn" id="chatAttachSlipSpotBtn" title="Добавить слип или точку на карту" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:10px 6px;border-radius:14px;background:var(--panel);border:1px solid var(--border);">
    <span style="width:42px;height:42px;border-radius:50%;background:var(--accent-soft-bg);border:1.5px solid var(--accent);display:inline-flex;align-items:center;justify-content:center;color:var(--accent);">
      <svg class="k-svg" style="width:20px;height:20px;"><use href="#point-slip"></use></svg>
    </span>
    <span style="font-size:11.5px;font-weight:800;color:var(--text);">Слипы</span>
  </button>
`;
export function renderChatsSection(customContainer = null) {
  return safeModuleRun('circle:renderChats', () => _renderChatsSectionImpl(customContainer, { attachSlipSpotBtnHtml: _chatAttachSlipSpotBtnTemplate }));
}
/**
 * Отрисовка вкладки « Круг»
 */
export function render(container) {
  return safeModuleRun('circle:render', () => {
    if (!container) return;
    markCircleNotificationsRead();
    const s = store.getState();
    const now = Date.now();
    const ident = getCurrentFisherIdentity(s);
    const allItems = purgeExpiredCircleItems(s.circleItems || []);
    const {
      hiddenLockedCrewsCount,
      nonHiddenItems,
      hiddenItems,
      mineItems,
      foreignItems,
      radarBaseList,
      filteredList
    } = filterCircleItemsByOwnership(allItems, s, activeOwnershipFilter, activeCategoryFilter);
    const isSpotsTab = activeCategoryFilter === 'spot';
  const hubMode = isSpotsTab ? 'spots' : (activeCategoryFilter === 'workshop' ? 'workshop' : 'radar');
  const visibleSpotCircleItems = allItems.filter(x => x && x.t === 'spot' && !isCircleItemHidden(x, s));
  const personalSavedSpots = getDeduplicatedPersonalSavedSpots(s, visibleSpotCircleItems);

  container.innerHTML = `
    <div class="card">
      ${renderCircleChatsHubBar(hubMode)}
      ${isSpotsTab ? `
        <!-- Выделенная 3-я вкладка: все 6 категорий точек (Слипы, Коряги, Стоянки, Ямы, Опасности, Магазины) -->
        <div class="card" style="padding:12px;background:var(--card);border:1.5px solid var(--warn);margin-bottom:12px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:900;font-size:var(--fs-sm);color:var(--warn);">
                Точка на карту (6 категорий)
              </div>

            </div>
            <span class="pill pill-warn" style="font-size:11.5px;">Кластер &lt; 1 км/см</span>
          </div>
          <div class="circle-spot-add-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
            <button type="button" class="btn btn-sm btn-accent" data-add-spot-cat="slip" style="min-height:38px;font-weight:800;width:100%;justify-content:flex-start;">${SPOT_CATEGORIES.slip.icon} Слип / Спуск лодки</button>
            <button type="button" class="btn btn-sm" data-add-spot-cat="snag" style="min-height:38px;font-weight:800;border-color:var(--warn);width:100%;justify-content:flex-start;">${SPOT_CATEGORIES.snag.icon} Коряжник / Свал</button>
            <button type="button" class="btn btn-sm" data-add-spot-cat="camp" style="min-height:38px;font-weight:800;border-color:var(--good);width:100%;justify-content:flex-start;">${SPOT_CATEGORIES.camp.icon} Стоянка / Лагерь</button>
            <button type="button" class="btn btn-sm" data-add-spot-cat="bite" style="min-height:38px;font-weight:800;border-color:var(--accent);width:100%;justify-content:flex-start;">${SPOT_CATEGORIES.bite.icon} Рабочая яма / Клёв</button>
            <button type="button" class="btn btn-sm" data-add-spot-cat="danger" style="min-height:38px;font-weight:800;border-color:var(--bad);color:var(--bad);width:100%;justify-content:flex-start;">${(SPOT_CATEGORIES.danger || SPOT_CATEGORIES.hazard).icon} Опасность / Промоина</button>
            <button type="button" class="btn btn-sm" data-add-spot-cat="shop" style="min-height:38px;font-weight:800;border-color:#c084fc;color:#c084fc;width:100%;justify-content:flex-start;">${SPOT_CATEGORIES.shop.icon} Магазин / База</button>
          </div>
        </div>
        ${personalSavedSpots.length > 0 ? `
          <div style="margin-bottom:12px;">
            <div style="font-size:11px;font-weight:900;color:var(--accent);text-transform:uppercase;margin-bottom:6px;">
              МОИ ЛИЧНЫЕ ТОЧКИ НА КАРТЕ (${personalSavedSpots.length}):
            </div>
            <div class="circle-personal-spots-grid" style="display:flex;flex-direction:column;gap:8px;">
              ${personalSavedSpots.map(sp => {
                const spCatKey = (sp.category === 'hole' || sp.category === 'spot') ? 'bite' : (sp.category === 'hazard' ? 'danger' : (sp.category || 'slip'));
                const spCatObj = SPOT_CATEGORIES[spCatKey] || SPOT_CATEGORIES.slip;
                const hasSpDepth = (spCatKey === 'snag' || spCatKey === 'bite') && Number(sp.depth) > 0;
                const cleanMeta = sp.metaSummary || (hasSpDepth ? `Глубина ~${sp.depth} м` : spCatObj.short);
                const savedExpandKey = `saved_spot_${sp.id}`;
                const isSavedExpanded = expandedCompactIds.has(savedExpandKey);
                return `
                <div class="card circle-compact-row" style="padding:10px 12px;background:var(--card);border:1px solid ${isSavedExpanded ? 'var(--accent)' : 'var(--border)'};display:flex;flex-direction:column;gap:8px;">
                  <div style="min-width:0;width:100%;cursor:pointer;display:flex;align-items:center;gap:10px;" data-toggle-compact-row="${escapeHtml(savedExpandKey)}">
                    ${sp.photoDataUrl ? `<img src="${escapeHtml(sp.photoDataUrl)}" alt="Фото точки" style="width:44px;height:44px;object-fit:cover;border-radius:10px;border:1px solid var(--accent);flex-shrink:0;">` : ''}
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:800;font-size:13px;color:var(--text);display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        ${spCatObj.icon}
                        <span>${escapeHtml(sp.name || "Точка на воде")}</span>
                        <span class="pill pill-good" style="font-size:11px;padding:1px 6px;">Личная</span>
                      </div>
                      <div style="font-size:11px;color:var(--muted);margin-top:4px;">
                        ${escapeHtml(cleanMeta)}${spCatKey === 'slip' && sp.clipMeters ? ` • Клипса ${sp.clipMeters} м` : ""} • ${Number(sp.lat || 0).toFixed(4)}°N, ${Number(sp.lon || 0).toFixed(4)}°E
                      </div>
                    </div>
                  </div>
                  ${isSavedExpanded ? `
                    <div style="padding:10px;background:var(--panel);border-radius:var(--r-sm);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;font-size:var(--fs-xs);">
                      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;">
                        <div><b>Категория:</b> ${escapeHtml(spCatObj.label || spCatObj.short)}</div>
                        <div><b>Координаты:</b> <span style="font-family:var(--font-mono);font-weight:800;">${Number(sp.lat || 0).toFixed(4)}°N, ${Number(sp.lon || 0).toFixed(4)}°E</span></div>
                        ${hasSpDepth ? `<div><b>Глубина:</b> ~${Number(sp.depth)} м</div>` : ''}
                        ${spCatKey === 'slip' && sp.clipMeters ? `<div><b>Клипса:</b> ${escapeHtml(sp.clipMeters)} м</div>` : ''}
                      </div>
                      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
                        <button type="button" class="btn btn-sm btn-accent" data-goto-saved-spot="${escapeHtml(sp.id)}" style="min-height:36px;padding:4px 10px;font-size:11.5px;width:100%;justify-content:center;">Показать на карте</button>
                        <button type="button" class="btn btn-sm" data-del-saved-spot="${escapeHtml(sp.id)}" title="Удалить личную точку" style="min-height:36px;padding:4px 10px;font-size:11.5px;color:var(--bad);border-color:rgba(239,68,68,0.4);width:100%;justify-content:center;">Удалить точку</button>
                      </div>
                    </div>
                  ` : ''}
                </div>
              `;
              }).join("")}
            </div>
          </div>
        ` : ""}
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:8px;">
          <button type="button" class="btn btn-sm ${activeOwnershipFilter === 'all' ? 'btn-accent' : ''}" data-circle-owner="all" style="min-height:44px;padding:4px 6px;white-space:nowrap;">
            Все (${nonHiddenItems.filter(x => x.t === 'spot').length})
          </button>
          <button type="button" class="btn btn-sm ${activeOwnershipFilter === 'mine' ? 'btn-good' : ''}" data-circle-owner="mine" style="min-height:44px;padding:4px 6px;white-space:nowrap;">
            Мои (${mineItems.filter(x => x.t === 'spot').length})
          </button>
          <button type="button" class="btn btn-sm ${activeOwnershipFilter === 'foreign' ? 'btn-accent' : ''}" data-circle-owner="foreign" style="min-height:44px;padding:4px 6px;white-space:nowrap;">
            Чужие (${foreignItems.filter(x => x.t === 'spot').length})
          </button>
        </div>
        <div style="font-size:11px;font-weight:900;color:var(--muted);text-transform:uppercase;margin-bottom:6px;">
          ОБЩИЕ ТОЧКИ РЕГИОНА В КРУГЕ (${filteredList.length}):
        </div>
        <div class="circle-compact-list" style="display:flex;flex-direction:column;gap:6px;">
          ${filteredList.length === 0 ? `
            <div style="padding:14px;background:var(--card);border:1px dashed var(--border);border-radius:var(--r-sm);font-size:var(--fs-xs);color:var(--muted);text-align:center;">
              Общих региональных точек (слипов и коряг) за последние 72 часа пока нет. Выберите категорию выше, чтобы добавить первую точку.
            </div>
          ` : filteredList.map(item => renderCompactCircleRow(item, s, ident, now)).join("")}
        </div>
      ` : `
        <!-- 2. Две главные карточки Круга и Экипажа (Точки слипов/коряг вынесены в 3-ю вкладку «Слипы») -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:12px;">
          <button type="button" class="card" data-quick-share="circle" style="text-align:left;cursor:pointer;padding:10px 12px;background:var(--card);border:1.5px solid var(--good);display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span style="font-weight:900;font-size:var(--fs-sm);color:var(--good);">Сводка в Круг (±5 км)</span>
              <span class="pill pill-good" style="font-size:11.5px;">Приватно</span>
            </div>

          </button>
          <button type="button" class="card" data-quick-share="crew" style="text-align:left;cursor:pointer;padding:10px 12px;background:var(--card);border:1.5px solid var(--accent);display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span style="font-weight:900;font-size:var(--fs-sm);color:var(--accent);">Экипаж (72 ч)</span>
              <span class="pill pill-ice" style="font-size:11.5px;">По ключу</span>
            </div>

          </button>
        </div>
        <!-- 3. Панель фильтрации радара (Принадлежность + Тип сигнала без обрезки кнопок) -->
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:8px;">
          <button type="button" class="btn btn-sm ${activeOwnershipFilter === 'all' ? 'btn-accent' : ''}" data-circle-owner="all" style="min-height:44px;padding:4px 6px;white-space:nowrap;">
            Все (${nonHiddenItems.filter(x => x.t !== 'workshop').length})
          </button>
          <button type="button" class="btn btn-sm ${activeOwnershipFilter === 'mine' ? 'btn-good' : ''}" data-circle-owner="mine" style="min-height:44px;padding:4px 6px;white-space:nowrap;">
            Мои (${mineItems.filter(x => x.t !== 'workshop').length})
          </button>
          <button type="button" class="btn btn-sm ${activeOwnershipFilter === 'foreign' ? 'btn-accent' : ''}" data-circle-owner="foreign" style="min-height:44px;padding:4px 6px;white-space:nowrap;">
            Чужие (${foreignItems.filter(x => x.t !== 'workshop').length})
          </button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:10px;">
          <button type="button" class="btn btn-sm ${activeCategoryFilter === 'all' ? 'btn-accent' : ''}" data-circle-cat="all" style="min-height:44px;padding:4px 4px;font-size:11px;white-space:nowrap;">Все (${radarBaseList.length})</button>
          <button type="button" class="btn btn-sm ${activeCategoryFilter === 'circle' ? 'btn-accent' : ''}" data-circle-cat="circle" style="min-height:44px;padding:4px 4px;font-size:11px;white-space:nowrap;">Круг (${radarBaseList.filter(x => x.t === 'circle').length})</button>
          <button type="button" class="btn btn-sm ${activeCategoryFilter === 'crew' ? 'btn-accent' : ''}" data-circle-cat="crew" style="min-height:44px;padding:4px 4px;font-size:11px;white-space:nowrap;">Экипаж (${radarBaseList.filter(x => x.t === 'crew' && !x.sos).length})</button>
          <button type="button" class="btn btn-sm ${activeCategoryFilter === 'sos' ? 'btn-good' : ''}" data-circle-cat="sos" style="min-height:44px;padding:4px 4px;font-size:11px;white-space:nowrap;${activeCategoryFilter === 'sos' ? 'background:var(--bad);border-color:var(--bad);' : 'color:var(--bad);border-color:rgba(239,68,68,0.45);'}">SOS (${radarBaseList.filter(x => x.t === 'crew' && x.sos).length})</button>
        </div>
        <!-- 4. Компактный список событий радара -->
        <div class="circle-compact-list" style="display:flex;flex-direction:column;gap:6px;">
          ${filteredList.length === 0 ? `
            <div style="padding:16px;background:var(--card);border:1px dashed var(--border);border-radius:var(--r-sm);font-size:var(--fs-xs);color:var(--muted);text-align:center;">
              ${activeOwnershipFilter === 'mine'
                ? 'У вас пока нет опубликованных сводок Круга или Экипажей. Выберите карточку выше, чтобы поделиться сводкой.'
                : 'В выбранной категории пока нет активных сигналов за последние 72 часа. Нажмите «Обновить радар» для проверки новых сигналов.'}
            </div>
          ` : filteredList.map(item => renderCompactCircleRow(item, s, ident, now)).join('')}
        </div>
      `}
    </div>
  `;
  bindCircleChatsHubBarEvents(container);
    bindCircleEvents(container);
  });
}
/**
 * Загружает с сервера полную статистику и реестр пользователей для вкладки Супер-Админа (« Админ»)
 */
// Подмодуль VIP-статуса, бета-реестра и серверной веб-консоли вынесен в ./circle.vip-admin-bridge.js
function bindCircleEvents(container) {
  container.querySelectorAll("[data-add-spot-cat]").forEach(btn => {
    btn.addEventListener("click", () => {
      const cat = btn.getAttribute("data-add-spot-cat") || "slip";
      openAddThematicMapPointModal(cat);
    });
  });
  container.querySelectorAll("[data-goto-saved-spot]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const spId = btn.getAttribute("data-goto-saved-spot");
      const sp = (store.getState().savedSpots || []).find(x => x && String(x.id) === String(spId));
      const lat = Number(sp?.lat);
      const lon = Number(sp?.lon);
      if (sp && Number.isFinite(lat) && Number.isFinite(lon)) {
        store.dispatch({
          type: "SET_LOCATION",
          payload: {
            lat,
            lon,
            label: sp.name || "Точка на карте",
            water: sp.water || store.getState().water,
            depth: Number(sp.depth) || store.getState().depth
          }
        });
        if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
        setLocation(lat, lon, true, 15);
        if (typeof window !== "undefined" && typeof window.__KLEV_FOCUS_MAP_CIRCLE__ === "function") {
          window.__KLEV_FOCUS_MAP_CIRCLE__(sp.id, lat, lon);
        } else {
          router.navigate("geo");
          flashHighlightElement(["#mapBox", "#geoWaterIchthyoCard"], { scroll: true, block: "center", delayMs: 120 });
        }
      }
    });
  });
  container.querySelectorAll("[data-del-saved-spot]").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const spId = btn.getAttribute("data-del-saved-spot");
      if (!spId) return;
      try {
        if (storage.deleteFromStore) await storage.deleteFromStore('spots', spId);
      } catch (err) {}
      const remaining = (store.getState().savedSpots || []).filter(x => x && String(x.id) !== String(spId));
      if (storage.saveSpots) storage.saveSpots(remaining);
      store.dispatch({ type: 'SET_SAVED_SPOTS', payload: remaining });
      render(container);
      showToast('Личная точка удалена с карты', 'info');
    });
  });
  container.querySelector('#circleImportPackBtn')?.addEventListener('click', () => {
    openImportPackModal();
  });
  container.querySelector('#circleUnlockHiddenCrewBtn')?.addEventListener('click', () => {
    openImportPackModal();
  });
  container.querySelector('#circleRefreshRadarBtn')?.addEventListener('click', () => {
    syncNearbyCirclePointsFromServer(true);
  });
  container.querySelector('#circleAuthModalBtn')?.addEventListener('click', () => {
    openAuthAndBackupModal();
  });
  container.querySelector('#circleGoAdminTabBtn')?.addEventListener('click', () => {
    router.navigate('admin');
    renderAdminSection();
  });
  container.querySelectorAll('[data-circle-owner]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeOwnershipFilter = btn.getAttribute('data-circle-owner') || 'all';
      render(container);
    });
  });
  container.querySelectorAll('[data-circle-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategoryFilter = btn.getAttribute('data-circle-cat') || 'all';
      render(container);
    });
  });
  container.querySelector('#circleUnhideAllBtn')?.addEventListener('click', () => {
    store.dispatch({ type: 'CLEAR_HIDDEN_CIRCLE_ITEMS' });
    activeOwnershipFilter = 'all';
    showToast(' Все скрытые записи возвращены в ленту и на карту', 'good');
    render(container);
  });
  container.querySelectorAll('[data-toggle-compact-row]').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-copy-fisher-id]')) return;
      const id = el.getAttribute('data-toggle-compact-row');
      if (!id) return;
      if (expandedCompactIds.has(id)) expandedCompactIds.delete(id);
      else expandedCompactIds.add(id);
      render(container);
    });
  });
  container.querySelectorAll('[data-quick-share]').forEach(btn => {
    btn.addEventListener('click', () => {
      openShareModalForCurrentContext(btn.getAttribute('data-quick-share'));
    });
  });
  container.querySelectorAll('[data-open-crew-chat]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cKey = btn.getAttribute('data-open-crew-chat');
      if (cKey) {
        const chanId = `crew:${cKey}`;
        store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
        store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: cKey });
        activeChatChannelId = chanId;
        isFullScreenChatOpen = true;
        router.navigate('chats');
        renderChatsSection();
      }
    });
  });
  container.querySelectorAll('[data-open-dm]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!requireRegisteredFisherId('отправки личного сообщения')) return;
      const peerId = String(btn.getAttribute('data-open-dm') || '').toUpperCase();
      const peerName = formatCleanPeerTitle(btn.getAttribute('data-open-dm-name'), peerId);
      if (!peerId) return;
      const ident = getCurrentFisherIdentity();
      const existing = store.getState().chatMessages || [];
      const chanId = getCanonicalDmChannelId(ident.fisherId, peerId, existing);
      store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
      activeChatChannelId = chanId;
      isFullScreenChatOpen = true;
      if (!existing.some(m => m && m.channelId === chanId)) {
        appendIncomingChatMessage({
          id: `sys_${Date.now()}`,
          channelId: chanId,
          peerId,
          peerName,
          senderId: ident.fisherId,
          senderName: ident.callsign,
          text: 'Открыт личный диалог с ' + String(peerName || '').replace(/<[^>]+>/g, '').trim() + '.',
          ts: Date.now(),
          e2ee: true,
          unread: false
        }, false);
      }
      router.navigate('chats');
      renderChatsSection();
    });
  });
  container.querySelectorAll('[data-del-my-circle]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-del-my-circle');
      const st = store.getState();
      const target = (st.circleItems || []).find(x => x.id === id);
      if (target && !isCircleItemMine(target, st) && !isOwnerAdmin(st)) {
        showToast('Чужие записи нельзя удалить — используйте кнопку « Скрыть»', 'warn');
        return;
      }
      openConfirmDeleteModal({
        title: 'Удалить запись из Круга и с карты?',
        message: `Запись «${escapeHtml(target?.fn || target?.wn || target?.lb || 'Сводка')}» будет удалена из ленты Круга, с карты и с сервера.`,
        confirmLabel: 'Да, удалить',
        onConfirm: () => {
          const next = (store.getState().circleItems || []).filter(x => x.id !== id);
          commitCircleItems(next, 'ui_delete');
          deleteCircleItemFromServer(id);
          showToast(' Точка удалена из Круга, с карты и с сервера', 'info');
        }
      });
    });
  });
  container.querySelectorAll('[data-hide-foreign-circle]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-hide-foreign-circle');
      if (!id) return;
      store.dispatch({ type: 'HIDE_CIRCLE_ITEM', payload: id });
      showToast(' Чужая точка скрыта с карты и из ленты', 'info');
    });
  });
  container.querySelectorAll('[data-unhide-circle]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-unhide-circle');
      if (!id) return;
      store.dispatch({ type: 'UNHIDE_CIRCLE_ITEM', payload: id });
      showToast(' Запись возвращена в ленту и на карту', 'good');
    });
  });
  container.querySelectorAll('[data-route-circle]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-route-circle');
      const item = (store.getState().circleItems || []).find(x => x && x.id === id);
      if (item && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon))) {
        const tLat = Number(item.lat);
        const tLon = Number(item.lon);
        const tTitle = item.wn || item.fn || item.lb || 'Точка на карте';
        const tCat = item.sos ? 'SOS' : (item.t === 'spot' ? ((SPOT_CATEGORIES[item.cat === 'hazard' ? 'danger' : (item.cat || 'slip')] || SPOT_CATEGORIES.slip).short) : (item.t === 'crew' ? 'Экипаж' : 'Круг'));
        if (typeof window !== 'undefined' && typeof window.__KLEV_FOCUS_MAP_CIRCLE__ === 'function') {
          window.__KLEV_FOCUS_MAP_CIRCLE__(item.id, tLat, tLon);
        } else {
          if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
          setLocation(tLat, tLon, true);
          router.navigate('geo');
        }
        if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_NAV_SPOT_MODAL__ === 'function') {
          setTimeout(() => {
            window.__KLEV_OPEN_NAV_SPOT_MODAL__({ lat: tLat, lon: tLon, title: tTitle, categoryLabel: tCat });
          }, 180);
        }
      }
    });
  });
  container.querySelectorAll('[data-goto-circle]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-goto-circle');
      const item = (store.getState().circleItems || []).find(x => x.id === id);
      if (item && Number.isFinite(item.lat) && Number.isFinite(item.lon)) {
        if (typeof window !== 'undefined' && typeof window.__KLEV_FOCUS_MAP_CIRCLE__ === 'function') {
          window.__KLEV_FOCUS_MAP_CIRCLE__(item.id, item.lat, item.lon);
        } else {
          if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
          setLocation(item.lat, item.lon, true);
          router.navigate('geo');
        }
        showToast(
          item.sos
            ? `Пеленг сигнала SOS: ${item.wn || item.lb}`
            : (item.t === 'spot'
                ? `Точка на карте: ${item.wn || item.fn || item.lb}`
                : (item.t === 'crew'
                    ? `Точка Экипажа (${item.crewKey || '72ч'}): ${item.wn || item.lb}`
                    : `⬡ Сектор Круга (±${getEffectiveCircleRadiusKm(item)} км): ${item.wn || item.lb}`)),
          'info'
        );
        flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 130 });
      }
    });
  });
  container.querySelectorAll('[data-apply-workshop]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-apply-workshop');
      const item = (store.getState().circleItems || []).find(x => x.id === id);
      if (item && item.t !== 'spot') {
        const matchedFish = item.fi ? FISH_DB.find(f => f.id === item.fi) : null;
        if (matchedFish) store.dispatch({ type: 'SET_FISH', payload: matchedFish.id });
        if (item.mt) store.dispatch({ type: 'SET_METHOD', payload: item.mt });
        if (item.bt) store.dispatch({ type: 'SET_BAIT', payload: item.bt });
        if (Number.isFinite(item.dp) && item.dp > 0) store.dispatch({ type: 'SET_DEPTH', payload: item.dp });
        const fishTitle = matchedFish ? matchedFish.name : (item.fn || 'Рыба');
        showToast(`Применена рабочая снасть для вида «${fishTitle}» — расчёт обновлён`, 'good');
        router.navigate('forecast');
        flashHighlightElement(['#fcTackleControlsCard', '#bentoSwipeHeroCard', '.bento-tackle-summary', '.bento-tackle-rec'], {
          scroll: true,
          block: 'center',
          delayMs: 120
        });
      }
    });
  });
}
let unsub = null;
export async function init(container, chatsContainer = null, adminContainer = null) {
  const savedItems = purgeExpiredCircleItems(storage.loadCircleItems ? storage.loadCircleItems() : [])
    .filter(it => it && it.id && !_explicitlyDeletedLocalIds.has(it.id));
  store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: savedItems });
  const savedChats = storage.loadChatMessages ? storage.loadChatMessages() : [];
  store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: savedChats });
  const savedNotifs = storage.loadNotifications ? storage.loadNotifications() : [];
  store.dispatch({ type: 'SET_NOTIFICATIONS', payload: savedNotifs });
  events.on('circle:deleteSharedCatchItem', ({ catchObj = null, circleItemId = '' } = {}) => safeModuleRun('circle:deleteSharedCatchItem', () => {
    const curList = store.getState().circleItems || [];
    const ident = getCurrentFisherIdentity();
    const toRemove = curList.filter(it => {
      if (!it) return false;
      if (circleItemId && it.id === circleItemId) return true;
      if (catchObj) {
        if (it.catchId && it.catchId === catchObj.id) return true;
        const isMine = String(it.fid || '').toUpperCase() === String(ident.fisherId).toUpperCase();
        if (isMine && it.t === 'circle' && it.fi === catchObj.fishId && Number(it.kg || 0) === Number(catchObj.weightKg || 0)) {
          return true;
        }
      }
      return false;
    });
    if (toRemove.length > 0) {
      const removeIds = new Set(toRemove.map(x => x.id));
      const remaining = curList.filter(x => x && !removeIds.has(x.id));
      commitCircleItems(remaining, 'catch_delete');
      toRemove.forEach(pt => {
        deleteCircleItemFromServer(pt.id);
      });
    }
  }));
  if (typeof window !== 'undefined') {
    window.__KLEV_CLOSE_FULLSCREEN_CHAT__ = () => {
      const portal = document.getElementById('klevFullScreenChatPortal');
      const hasPortal = !!(portal && portal.innerHTML.trim() !== '');
      if (isFullScreenChatOpen || hasPortal) {
        isFullScreenChatOpen = false;
        activeChatChannelId = '';
        mountFullScreenChatOverlayPortal('');
        document.body.style.overflow = '';
        renderChatsSection();
        return true;
      }
      return false;
    };
  }
  events.on('location:changed', () => safeModuleRun('circle:locationChanged', () => {
    syncNearbyCirclePointsFromServer(false);
  }));
  ensureFisherIdentityInitialized(false).then(() => {
    syncNearbyCirclePointsFromServer(false);
  }).catch(() => {});
  render(container);
  renderChatsSection(chatsContainer || (typeof document !== 'undefined' ? document.getElementById('secChats') : null));
  renderAdminSection(adminContainer || (typeof document !== 'undefined' ? document.getElementById('secAdmin') : null));
  syncCircleNavBadge();
  if (unsub) unsub();
  unsub = store.subscribe(
    st => ({
      route: st.route,
      circleItems: st.circleItems,
      savedSpots: st.savedSpots,
      chatMessages: st.chatMessages,
      catches: st.catches,
      notifications: st.notifications,
      lat: st.lat,
      lon: st.lon,
      locLabel: st.locLabel,
      userProfile: st.userProfile
    }),
    (next, prev) => {
      syncCircleNavBadge();
      if (prev && next.catches !== prev.catches) {
        syncCurrentProfileToCloudIfLoggedIn().catch(() => {});
      }
      if (prev && (next.lat !== prev.lat || next.lon !== prev.lon || next.locLabel !== prev.locLabel)) {
        syncNearbyCirclePointsFromServer(false);
      }
      if (next.route === 'chats') {
        if (prev && prev.route === 'chats' && prev.chatMessages === next.chatMessages && prev.circleItems === next.circleItems && prev.savedSpots === next.savedSpots) {
          return;
        }
        const secChats = typeof document !== 'undefined' ? document.getElementById('secChats') : null;
        if (secChats && secChats.contains(document.activeElement) && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
          return;
        }
        renderChatsSection();
      } else if (next.route === 'admin') {
        if (prev && prev.route === 'admin') {
          return;
        }
        renderAdminSection();
      } else if (next.route === 'circle') {
        if (prev && prev.route === 'circle' && prev.circleItems === next.circleItems && prev.savedSpots === next.savedSpots && prev.notifications === next.notifications) {
          return;
        }
        if (typeof document !== 'undefined' && container && container.contains(document.activeElement) && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
          return;
        }
        render(container);
      }
    }
  );
  if (relayPollTimer) clearInterval(relayPollTimer);
  relayPollTimer = setInterval(() => safeModuleRun('circle:pollTick', () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      pollCircleUpdates(false);
      const curIdent = getCurrentFisherIdentity();
      if (curIdent.isRegistered && !_cloudSessionVerified) {
        _cloudSessionVerified = true;
        syncCurrentProfileToCloudIfLoggedIn().catch(() => {});
      }
    }
  }), 12000);
  if (typeof window !== 'undefined' && !_iosLifecycleBound) {
    _iosLifecycleBound = true;
    const onWakeOrOnline = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      _relayPollInFlight = false;
      resetNearbySyncInFlight();
      flushPendingOutboxToServer().then(() => {
        syncNearbyCirclePointsFromServer(false, true);
        pollEncryptedRelayPackets(false);
      }).catch(() => {});
    };
    window.addEventListener('pageshow', onWakeOrOnline);
    window.addEventListener('online', onWakeOrOnline);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') onWakeOrOnline();
      });
    }
  }
  setTimeout(() => {
    try {
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.consumePendingNotificationAction === 'function') {
        const rawAct = window.AndroidBridge.consumePendingNotificationAction();
        if (rawAct && String(rawAct).trim()) {
          navigateToNotificationTarget(String(rawAct).trim());
        }
      }
      if (typeof window !== 'undefined' && window.location && window.location.search && window.location.search.includes('notif_action=') ) {
        const params = new URLSearchParams(window.location.search);
        const navAct = params.get('notif_action');
        if (navAct) navigateToNotificationTarget(navAct);
      }
      checkMissedBackgroundChatMessagesOnStartup();
      pollEncryptedRelayPackets(false).then(() => {
        syncBackgroundChatStateWithWorkers();
      }).catch(() => {});
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !window.__KLEV_SW_NOTIF_BOUND__) {
        window.__KLEV_SW_NOTIF_BOUND__ = true;
        navigator.serviceWorker.addEventListener('message', (ev) => {
          if (!ev.data) return;
          if (ev.data.type === 'OPEN_CHAT_FROM_NOTIFICATION') {
            const chanId = ev.data.channelId || ev.data.payload?.channelId || '';
            if (chanId) {
              navigateToNotificationTarget({
                category: chanId.startsWith('crew:') ? 'crew' : 'dm',
                subTab: 'chats',
                channelId: chanId
              });
            } else if (ev.data.payload) {
              navigateToNotificationTarget(ev.data.payload);
            }
          } else if (ev.data.type === 'KLEV_NOTIFICATION_CLICK' && ev.data.payload) {
            navigateToNotificationTarget(ev.data.payload);
          }
        });
      }
    } catch (_e) {}
  }, 320);
  syncAdminWhitelistWithCloud(null).then(() => {
    const stNow = store.getState();
    const curFid = stNow?.userProfile?.fisherId || '';
    if (curFid && !isTemporaryReserveId(curFid)) {
      verifyBetaTesterStatusFromCloud(curFid).catch(() => {});
    }
  }).catch(() => {});
}

// Подмодуль автономной связи и Zero-Trust вынесен в ./circle.offgrid.js
bindRelayChatUiHost({
  CHAT_MSG_EDIT_MAX_AGE_MS,
  LAST_BG_NOTIFIED_MSG_TS_KEY,
  RUSSIA_REGIONS_DIRECTORY,
  get _adminDashboardCache() { return _adminDashboardCache; },
  get _chatComposerDraftText() { return _chatComposerDraftText; },
  set _chatComposerDraftText(v) { _chatComposerDraftText = v; },
  _deletedChatTimestamps,
  _enqueueOutboxRelay,
  _explicitlyDeletedLocalIds,
  get _isChatAttachSheetOpen() { return _isChatAttachSheetOpen; },
  set _isChatAttachSheetOpen(v) { _isChatAttachSheetOpen = v; },
  _persistRelaySyncState,
  get _relayPollInFlight() { return _relayPollInFlight; },
  set _relayPollInFlight(v) { _relayPollInFlight = v; },
  _removeOutboxRelay,
  _seenRelayPacketIds,
  get _selectedChatMsgId() { return _selectedChatMsgId; },
  set _selectedChatMsgId(v) { _selectedChatMsgId = v; },
  get activeChatChannelId() { return activeChatChannelId; },
  set activeChatChannelId(v) { activeChatChannelId = v; },
  addCrewKickedMemberLocal,
  applyServerModerationSanctionState,
  bindSettingsZoneTabs,
  blockFisherAuthor,
  checkActiveChatMuteRestriction,
  commitCircleItems,
  computeCrewKeyHash,
  formatCrewKeyFromHash,
  getCanonicalDmChannelId,
  getCurrentFisherIdentity,
  get isFullScreenChatOpen() { return isFullScreenChatOpen; },
  set isFullScreenChatOpen(v) { isFullScreenChatOpen = v; },
  get lastRelayPullTs() { return lastRelayPullTs; },
  set lastRelayPullTs(v) { lastRelayPullTs = v; },
  normalizeCrewSecretKey,
  normalizeFisherId,
  playNotificationPing,
  receiveRemotePolicyBroadcastOnClient,
  renderChatsSection,
  renderSettingsZoneTabsHtml,
  requireRegisteredFisherId,
  resolveRussianRegionCode,
  switchAdminWorkspaceTab,
  syncBackgroundChatStateWithWorkers,
  unblockFisherAuthor
});
bindAuthSyncHost({
  DEVICE_RESERVE_ID_STORAGE_KEY,
  RUSSIA_REGIONS_DIRECTORY,
  get _adminDashboardCache() { return _adminDashboardCache; },
  get _cloudSessionVerified() { return _cloudSessionVerified; },
  set _cloudSessionVerified(v) { _cloudSessionVerified = v; },
  get _explicitMapPointChosenForReg() { return _explicitMapPointChosenForReg; },
  set _explicitMapPointChosenForReg(v) { _explicitMapPointChosenForReg = v; },
  _explicitlyDeletedLocalIds,
  get _policySyncTimerBound() { return _policySyncTimerBound; },
  set _policySyncTimerBound(v) { _policySyncTimerBound = v; },
  get _serverDynamicAdminSlotHtml() { return _serverDynamicAdminSlotHtml; },
  set _serverDynamicAdminSlotHtml(v) { _serverDynamicAdminSlotHtml = v; },
  bindSettingsZoneTabs,
  commitCircleItems,
  detectClientPlatformLabel,
  formatTempReserveFisherId,
  getCanonicalDmChannelId,
  getCurrentFisherIdentity,
  getRegionNameByCode,
  isTemporaryReserveId,
  normalizeFisherId,
  receiveRemotePolicyBroadcastOnClient,
  renderBlockedUsersListHtml,
  renderChatsSection,
  renderSettingsZoneTabsHtml,
  resolveAccountCredentials,
  resolveRussianRegionCode,
  syncCircleNavBadge,
  syncBackgroundChatStateWithWorkers,
  pollEncryptedRelayPackets
});
bindVipAdminBridgeHost({
  DEVICE_RESERVE_ID_STORAGE_KEY,
  get _adminDashboardCache() { return _adminDashboardCache; },
  set _adminDashboardCache(v) { _adminDashboardCache = v; },
  get _adminDashboardLoading() { return _adminDashboardLoading; },
  set _adminDashboardLoading(v) { _adminDashboardLoading = v; },
  get lastRelayPullTs() { return lastRelayPullTs; },
  set lastRelayPullTs(v) { lastRelayPullTs = v; },
  appendIncomingChatMessage,
  commitCircleItems,
  deleteCircleItemFromServer,
  getCanonicalDmChannelId,
  getCurrentFisherIdentity,
  isCurrentUserBetaTester,
  normalizeFisherId,
  pollEncryptedRelayPackets,
  pollRelayBoxes: pollEncryptedRelayPackets,
  syncNearbyCirclePointsFromServer,
  render,
  renderChatsSection,
  resolveRussianRegionCode,
  syncBackgroundChatStateWithWorkers,
  syncCurrentProfileToCloudIfLoggedIn,
  syncMobileGuestDomState
});
bindSharePointsHost({
  CIRCLE_BLUR_RADIUS_KM,
  CREW_TTL_MS,
  EPOCH_2024_MS,
  PACK_METHOD_KEYS,
  PACK_PREFIX,
  PACK_WATER_KEYS,
  REGIONAL_K_ANONYMITY_THRESHOLD,
  _explicitlyDeletedLocalIds,
  _recentlyPublishedLocalIds,
  get activeChatChannelId() { return activeChatChannelId; },
  set activeChatChannelId(v) { activeChatChannelId = v; },
  appendIncomingChatMessage,
  calcExpeditionLinkExpiryMs,
  commitCircleItems,
  computeCrewKeyHash,
  decodeFisherIdFrom32Bit,
  encodeFisherIdTo32Bit,
  formatCrewKeyFromHash,
  formatExpeditionDateShort,
  formatFisherIdFrom20Bit,
  generateRandomCrewSecretKey,
  getCurrentFisherIdentity,
  isCircleItemMine,
  isUserAdmin,
  normalizeCrewSecretKey,
  normalizeFisherId,
  publishCircleItemToServer,
  pushAppNotification,
  pushEncryptedRelayPacket,
  renderChatsSection,
  requireRegisteredFisherId,
  resolveRussianRegionCode,
  sendFishermanChatMessage,
  syncCircleNavBadge
});
bindOffGridHost({
  bindSettingsZoneTabs,
  getCurrentFisherIdentity,
  isCurrentUserBetaTester,
  isUserAdmin,
  openGlassAuthModal,
  publishCircleItemToServer,
  renderSettingsZoneTabsHtml
});

export function destroy() {
  if (unsub) unsub();
  if (relayPollTimer) clearInterval(relayPollTimer);
}
export const circleModule = {
  CREW_TTL_MS,
  CIRCLE_BLUR_RADIUS_KM,
  CIRCLE_OLDER_BLUR_RADIUS_KM,
  REGIONAL_K_ANONYMITY_THRESHOLD,
  OWNER_BOUND_FISHER_ID,
  OWNER_SECONDARY_FISHER_ID,
  computeCrewKeyHash,
  formatCrewKeyFromHash,
  formatTempReserveFisherId,
  isTemporaryReserveId,
  isOwnerFisherId,
  isMobileClientEnvironment,
  isMobileGuestRestricted,
  syncMobileGuestDomState,
  promptMobileGuestAuth,
  openWelcomeOnboardingGuideModal,
  requireRegisteredFisherId,
  parseFisherIdTo20Bit,
  formatFisherIdFrom20Bit,
  resolveAccountCredentials,
  authenticateAndSyncAccount,
  logoutCurrentFisherAccount,
  syncCurrentProfileToCloudIfLoggedIn,
  renderSettingsZoneTabsHtml,
  bindSettingsZoneTabs,
  getCurrentFisherIdentity,
  ensureFisherIdentityInitialized,
  publishCircleItemToServer,
  deleteCircleItemFromServer,
  syncNearbyCirclePointsFromServer,
  isOwnerAdmin,
  isUserAdmin,
  getAdminWhitelistEntries,
  isCircleItemMine,
  isCircleItemHidden,
  canUserAccessCrewItem,
  encryptChatPayload,
  decryptChatPayload,
  pushAppNotification,
  syncCircleNavBadge,
  getEffectiveCircleRadiusKm,
  computeHexPolygonForCircle,
  blurCoordsForCircle,
  getUserExpertRank,
  evaluateWorkshopRigMatch,
  encodeSharePack,
  decodeSharePack,
  createSharePackFromContext,
  purgeExpiredCircleItems,
  importSharePackToken,
  evaluateCircleFieldConfirmation,
  openAddThematicMapPointModal,
  openShareModalForCurrentContext,
  openShareCatchToChatModal,
  openImportPackModal,
  openNotificationsModal,
  openAuthAndBackupModal,
  openOffGridCommModal,
  signZeroTrustPacket,
  verifyZeroTrustPacket,
  encryptZeroTrustAesGcm,
  decryptZeroTrustAesGcm,
  encodeAfskFrame,
  decodeAfskFrameFromBits,
  getCanonicalDmChannelId,
  appendIncomingChatMessage,
  sendFishermanChatMessage,
  pollEncryptedRelayPackets,
  fetchSuperAdminDashboardData,
  switchAdminWorkspaceTab,
  isAdminContourActive,
  getSavedAdminCredentials,
  saveAdminCredentialsToStorage,
  getActiveAdminToken,
  checkAndEnforcePolicyVersionOnStartup,
  revokeGeoDistributionConsentAndPurge,
  openDeleteUserAccountConfirmModal,
  isCurrentUserBetaTester,
  verifyBetaTesterStatusFromCloud,
  pushBetaRegistryToCloudRelay,
  playNotificationPing,
  getBlockedFisherIds,
  getBlockedFishersMetaList,
  getBlockedByPeersList,
  isPeerBlockingMe,
  getCrewKickedIdsForCrew,
  getReportedUgcIds,
  blockFisherAuthor,
  unblockFisherAuthor,
  renderBlockedUsersListHtml,
  unblockAllFisherAuthors,
  reportCircleUgcContent,
  applyServerModerationSanctionState,
  checkActiveChatMuteRestriction,
  openCreateCrewFromDmModal,
  openCrewKickManagementModal,
  executeCrewMemberKick,
  renderChatsSection,
  renderAdminSection,
  init,
  render,
  destroy
};
// ============================================================================
// КЛИЕНТСКИЙ МОДУЛЬ VIP: ЗАЯВКА, АНИМАЦИЯ РАСПАДА ID, ВЫГРУЗКА ДАННЫХ (v2.9.3 r291)
// ============================================================================

export {
  isCircleItemHidden,
  canUserAccessCrewItem,
  filterCircleItemsByOwnership,
  DB_GATEWAY_CATALOG,
  getCustomDbRelayBridgeUrl,
  setCustomDbRelayBridgeUrl,
  getEffectiveGatewayCatalog,
  getLastActiveDbGatewayLabel,
  getPinnedDbGatewayKind,
  setPinnedDbGatewayKind,
  workerFetch,
  pullRelayPackets,
  runAdminGatewayDatabaseDiagnostics,
  syncNearbyCirclePointsFromServer,
  formatCleanPeerTitle,
  renderChatsSubView,
  renderFullScreenChatWindowHtml,
  mountFullScreenChatOverlayPortal,
  OWNER_BOUND_LOGIN,
  OWNER_BOUND_PIN_HASH,
  OWNER_BOUND_FISHER_ID,
  OWNER_SECONDARY_FISHER_ID,
  ADMIN_SAVED_CREDS_KEY,
  getSavedAdminCredentials,
  loadSavedAdminCredentials,
  saveAdminCredentialsToStorage,
  isAdminContourActive,
  getActiveAdminToken,
  isOwnerFisherId,
  isLoginOwnerMatch,
  isOwnerAdmin,
  TEMP_GUEST_FISHER_ID_RE,
  PERM_FISHER_ID_RE,
  isTemporaryGuestFisherId,
  isAuthenticatedUserProfile,
  isOwnerOrAdminProfile,
  buildAuthHeadersForProfile,
  sanitizePersistedSessionProfile
};
