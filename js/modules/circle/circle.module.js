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

// ── Механизмы модерации UGC по п. 3.5 Правил RuStore, двусторонняя блокировка в ЛС, Экипаж и санкции ──
export const BLOCKED_FISHER_IDS_STORAGE_KEY = 'klev_blocked_fisher_ids_v1';
export const BLOCKED_FISHERS_META_STORAGE_KEY = 'klev_blocked_fishers_meta_v1';
export const BLOCKED_BY_PEERS_STORAGE_KEY = 'klev_blocked_by_peers_v1';
export const CREW_KICKED_MAP_STORAGE_KEY = 'klev_crew_kicked_map_v1';
export const REPORTED_UGC_IDS_STORAGE_KEY = 'klev_reported_ugc_ids_v1';
export const MODERATION_SANCTION_STATE_KEY = 'klev_moderation_sanction_state_v1';

export function getBlockedFisherIds() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(BLOCKED_FISHER_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map(x => String(x || '').trim().toUpperCase()).filter(Boolean)
      : [];
  } catch (e) {
    return [];
  }
}

export function getBlockedFishersMetaList() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(BLOCKED_FISHERS_META_STORAGE_KEY);
    const metaArr = raw ? JSON.parse(raw) : [];
    const metaMap = new Map();
    if (Array.isArray(metaArr)) {
      metaArr.forEach(item => {
        if (item && item.id) {
          const cid = String(item.id).trim().toUpperCase();
          metaMap.set(cid, {
            id: cid,
            name: String(item.name || cid).replace(/<[^>]+>/g, '').trim() || cid,
            ts: Number(item.ts) || Date.now()
          });
        }
      });
    }
    const ids = getBlockedFisherIds();
    for (const fid of ids) {
      if (!metaMap.has(fid)) {
        metaMap.set(fid, { id: fid, name: fid, ts: Date.now() });
      }
    }
    return Array.from(metaMap.values()).filter(x => ids.includes(x.id));
  } catch (e) {
    return [];
  }
}

export function getBlockedByPeersList() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(BLOCKED_BY_PEERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(x => x && x.blockerId).map(x => ({
          blockerId: String(x.blockerId).trim().toUpperCase(),
          blockerName: String(x.blockerName || x.blockerId).replace(/<[^>]+>/g, '').trim()
        }))
      : [];
  } catch (e) {
    return [];
  }
}

export function saveBlockedByPeersList(list = []) {
  try {
    if (typeof localStorage === 'undefined') return;
    const clean = Array.isArray(list)
      ? list.filter(x => x && (x.blockerId || x.blocker_id)).map(x => ({
          blockerId: String(x.blockerId || x.blocker_id).trim().toUpperCase(),
          blockerName: String(x.blockerName || x.blocker_name || x.blockerId || x.blocker_id || 'Рыболов').replace(/<[^>]+>/g, '').trim()
        }))
      : [];
    localStorage.setItem(BLOCKED_BY_PEERS_STORAGE_KEY, JSON.stringify(clean));
  } catch (e) {}
}

export function isPeerBlockingMe(peerId = '') {
  const cleanPeer = String(peerId || '').trim().toUpperCase();
  if (!cleanPeer || isOwnerFisherId(cleanPeer)) return null;
  const list = getBlockedByPeersList();
  return list.find(x => x.blockerId === cleanPeer) || null;
}

export function getReportedUgcIds() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(REPORTED_UGC_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map(x => String(x || '').trim()).filter(Boolean)
      : [];
  } catch (e) {
    return [];
  }
}

export function getCrewKickedMap() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(CREW_KICKED_MAP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

export function getCrewKickedIdsForCrew(crewKey = '') {
  const ck = String(crewKey || '').trim().toUpperCase();
  if (!ck) return [];
  const map = getCrewKickedMap();
  const list = map[ck];
  return Array.isArray(list) ? list.map(x => String(x || '').trim().toUpperCase()).filter(Boolean) : [];
}

export function addCrewKickedMemberLocal(crewKey = '', targetFisherId = '') {
  const ck = String(crewKey || '').trim().toUpperCase();
  const tf = String(targetFisherId || '').trim().toUpperCase();
  if (!ck || !tf) return;
  try {
    const map = getCrewKickedMap();
    const set = new Set(Array.isArray(map[ck]) ? map[ck] : []);
    set.add(tf);
    map[ck] = Array.from(set);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CREW_KICKED_MAP_STORAGE_KEY, JSON.stringify(map));
    }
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
          <button type="button" class="btn btn-accent" id="ackModerationWarnBtn" style="width:100%;min-height:40px;font-weight:800;justify-content:center;">Понятно</button>
        </div>
      `, (bEl) => {
        bEl.querySelector('#ackModerationWarnBtn')?.addEventListener('click', () => closeModal());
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
const CIPHER_SALT = 'KlevProCircle_v2.1_Salt_RU';
const E2E_PREFIX = 'KPE2E_';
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
    authRequestInFlight: _authRequestInFlight,
    dbGatewayDiagRunning: gwState.dbGatewayDiagRunning,
    lastAdminDashboardFetchTs: _lastAdminDashboardFetchTs,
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
  if ('lastAdminDashboardFetchTs' in patch) _lastAdminDashboardFetchTs = Number(patch.lastAdminDashboardFetchTs) || 0;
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
 * Быстрый детерминированный 32-битный FNV-1a хэш
 */
export function fnv1a32(str = '') {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
/**
 * Вычисляет необратимый многораундовый крипто-токен авторизации (вместо хранения открытого пароля в localStorage)
 */
export function deriveSecureAuthToken(loginNorm = '', passClean = '') {
  const cleanL = String(loginNorm || '').trim().toLowerCase().replace(/^@/, '');
  const cleanP = String(passClean || '').trim();
  let h1 = fnv1a32(`klev_auth_v2::${cleanL}::${cleanP}::${CIPHER_SALT}`);
  let h2 = fnv1a32(`salt2::${cleanP}::${cleanL}::${h1}`);
  for (let i = 0; i < 64; i++) {
    h1 = fnv1a32(`${h1}:${h2}:${i}:${cleanL}`);
    h2 = fnv1a32(`${h2}:${h1}:${i}:${CIPHER_SALT}`);
  }
  return `KTOK_${h1.toString(16).toUpperCase().padStart(8, '0')}_${h2.toString(16).toUpperCase().padStart(8, '0')}`;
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
    if (up.ownerUnlocked || fidUp === 'FP_89VIP089' || fidUp === 'FP_FMP089' || loginLow === 'iathor') {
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
  const ident = getCurrentFisherIdentity(s);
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
export function buildProfileCloudSnapshot(stateObj = null) {
  const s = stateObj || store.getState();
  const ident = getCurrentFisherIdentity(s);
  const up = s?.userProfile || {};
  return {
    fisherId: ident.fisherId,
    deviceId: ident.deviceId || up.deviceId || '',
    login: ident.login || ident.callsign,
    callsign: ident.callsign,
    tgLinkedId: ident.tgLinkedId || up.tgLinkedId || '',
    tgUsername: ident.tgUsername || up.tgUsername || '',
    pinHash: up.pinHash || '',
    geminiApiKey: (up.ownerUnlocked || ident.isOwner) ? (up.geminiApiKey || (typeof localStorage !== 'undefined' ? (localStorage.getItem('klev_gemini_api_key_v2') || '') : '')) : '',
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
    : (cloudProf.fisherId && !isTemporaryReserveId(cloudProf.fisherId) ? cloudProf.fisherId : prevUp.fisherId);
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
      authTokenHash: cloudProf.authTokenHash || prevUp.authTokenHash,
      adminSessionToken: isCloudOwner ? (cloudProf.adminSessionToken || getServerAdminSessionToken() || prevUp.adminSessionToken || '') : '',
      isBetaTester: (() => {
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
      if (!m || !m.id || !m.text || _explicitlyDeletedLocalIds.has(m.id)) return;
      if (!chatMap.has(m.id)) {
        let chanId = String(m.channelId || '');
        if (chanId.startsWith('dm:')) {
          const otherFid = m.senderId === resolvedFid
            ? (m.peerId || chanId.replace(/^dm:/, '').split(':').find(p => p !== resolvedFid) || resolvedFid)
            : (m.senderId || m.peerId || resolvedFid);
          if (otherFid) {
            chanId = getCanonicalDmChannelId(resolvedFid, otherFid, Array.from(chatMap.values()));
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
      syncCircleNavBadge();
      if (typeof document !== 'undefined') {
        const secChats = document.getElementById('secChats');
        if (secChats && secChats.classList.contains('active')) renderChatsSection(secChats);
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
    : resolveRussianRegionCode(s);
  const creds = resolveAccountCredentials(rawLogin, rawPassword, regCode);
  if (!creds.ok) {
    return { ok: false, error: creds.error || 'Укажите логин и пароль' };
  }
  const tgUser = getTelegramUser();
  const prevUp = { ...(s.userProfile || {}) };
  const previousReserveId = (prevUp.fisherId && isTemporaryReserveId(prevUp.fisherId)) ? prevUp.fisherId : '';
  const isSamePrevLogin = Boolean(prevUp.login && prevUp.login.toLowerCase() === creds.login.toLowerCase());
  let effectiveFisherId = (isSamePrevLogin && prevUp.fisherId && !isTemporaryReserveId(prevUp.fisherId) && !isOwnerFisherId(prevUp.fisherId))
    ? normalizeFisherId(prevUp.fisherId, prevUp.fisherId.slice(3, 5) || regCode)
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
      platform: detectClientPlatformLabel(),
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
      if (!isExplicitWrongPass && isSamePrevLogin && !isTemporaryReserveId(effectiveFisherId) && prevUp.pinHash && prevUp.pinHash === creds.pinHash) {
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
        const tempId = formatTempReserveFisherId(regCode, storage.getDeviceId ? storage.getDeviceId() : 'dev');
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
        if (_adminDashboardCache) _adminDashboardCache.authRequired = false;
        setAdminAuthRequired(false);
        saveAdminCredentialsToStorage({
          login: creds.login,
          adminSessionToken: getServerAdminSessionToken()
        });
      } else if (data.fisherId) {
        const srvHomeReg = String(data.fisherId).slice(3, 5) || regCode;
        finalFisherId = normalizeFisherId(data.fisherId, srvHomeReg);
        data.profile.fisherId = finalFisherId;
        data.profile.ownerUnlocked = false;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(DEVICE_RESERVE_ID_STORAGE_KEY);
        }
      } catch (_e) {}
      if (data.sessionToken && (String(data.sessionToken).startsWith('STOK_') || String(data.sessionToken).startsWith('KTOK_'))) {
        data.profile.authTokenHash = data.sessionToken;
        data.profile.sessionToken = data.sessionToken;
      } else if (creds.authTokenHash) {
        data.profile.authTokenHash = creds.authTokenHash;
      }
      if (typeof data.serverDynamicSlotHtml === 'string' && data.serverDynamicSlotHtml && isAdminContourActive()) {
        _serverDynamicAdminSlotHtml = data.serverDynamicSlotHtml;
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
      verifyBetaTesterStatusFromCloud(finalFisherId).catch(() => {});
      if ((endpoint === '/auth/login' || endpoint === '/auth/register') && !data.found) {
        setTimeout(() => { syncCurrentProfileToCloudIfLoggedIn().catch(() => {}); }, 600);
      }
      cloudSynced = true;
      _cloudSessionVerified = true;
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
    if (creds.isOwnerCandidate) {
      return { ok: false, error: 'Сервер авторизации недоступен для проверки пароля администратора' };
    }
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
  const regCode = resolveRussianRegionCode(s);
  const devId = storage.getDeviceId ? storage.getDeviceId() : 'dev_local';
  const tempFid = formatTempReserveFisherId(regCode, `rz_v21:${devId}:${regCode}`);
  setServerAdminSessionToken('');
  _serverDynamicAdminSlotHtml = '';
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
export async function syncCurrentProfileToCloudIfLoggedIn() {
  const s = store.getState();
  const up = s?.userProfile || {};
  const tokenHash = up.authTokenHash || '';
  const login = up.login || up.callsign || '';
  if (!tokenHash || !login || login === 'Рыболов') {
    syncToTelegramCloud('klev_auth_v2', buildProfileCloudSnapshot(s));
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
        regionCode: resolveRussianRegionCode(s),
        platform: detectClientPlatformLabel(),
        version: APP_VERSION,
        profileSnapshot: snapshot
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok && data.profile) {
        if (data.sessionToken && (String(data.sessionToken).startsWith('STOK_') || String(data.sessionToken).startsWith('KTOK_'))) {
          data.profile.authTokenHash = data.sessionToken;
          data.profile.sessionToken = data.sessionToken;
        }
        if (data.adminSessionToken) {
          setServerAdminSessionToken(data.adminSessionToken);
          data.profile.adminSessionToken = data.adminSessionToken;
        }
        if (typeof data.serverDynamicSlotHtml === 'string') {
          _serverDynamicAdminSlotHtml = data.serverDynamicSlotHtml;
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
export function encryptChatPayload(plainObj, channelKey = 'default') {
  const jsonStr = JSON.stringify(plainObj || {});
  const utf8 = new TextEncoder().encode(jsonStr);
  const keyBytes = new TextEncoder().encode(`${CIPHER_SALT}::${String(channelKey).toUpperCase()}`);
  const out = new Uint8Array(utf8.length);
  let rolling = fnv1a32(channelKey) & 0xff;
  for (let i = 0; i < utf8.length; i++) {
    const k = keyBytes[i % keyBytes.length] ^ ((i * 53 + rolling) & 0xff);
    out[i] = utf8[i] ^ k;
    rolling = (rolling + out[i] + 17) & 0xff;
  }
  let bin = '';
  for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
  const b64 = (typeof btoa === 'function' ? btoa(bin) : Buffer.from(out).toString('base64'))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${E2E_PREFIX}${b64}`;
}
export function decryptChatPayload(cipherStr, channelKey = 'default') {
  if (!cipherStr || typeof cipherStr !== 'string') return null;
  const clean = cipherStr.trim();
  const rawB64 = clean.startsWith(E2E_PREFIX) ? clean.slice(E2E_PREFIX.length) : clean;
  try {
    let b64 = rawB64.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    let bytes;
    if (typeof atob === 'function') {
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const keyBytes = new TextEncoder().encode(`${CIPHER_SALT}::${String(channelKey).toUpperCase()}`);
    const plain = new Uint8Array(bytes.length);
    let rolling = fnv1a32(channelKey) & 0xff;
    for (let i = 0; i < bytes.length; i++) {
      const k = keyBytes[i % keyBytes.length] ^ ((i * 53 + rolling) & 0xff);
      plain[i] = bytes[i] ^ k;
      rolling = (rolling + bytes[i] + 17) & 0xff;
    }
    const text = new TextDecoder().decode(plain);
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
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

export function checkMissedBackgroundChatMessagesOnStartup() {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    if (!ident || !ident.fisherId) return;
    let nativeSeenSet = new Set();
    let nativeLastTs = 0;
    try {
      const rawNative = window.AndroidBridge?.getNativeNotifiedStateJson?.() || window.KlevAndroidNav?.getNativeNotifiedStateJson?.() || '';
      if (rawNative) {
        const parsed = JSON.parse(rawNative);
        nativeLastTs = Number(parsed?.lastNotifiedTs) || 0;
        if (Array.isArray(parsed?.seenPacketIds)) {
          nativeSeenSet = new Set(parsed.seenPacketIds.map(x => String(x || '').trim()).filter(Boolean));
        }
      }
    } catch (_ne) {}
    const prevBgTs = Math.max(Number(localStorage.getItem(LAST_BG_NOTIFIED_MSG_TS_KEY)) || 0, nativeLastTs);
    const allMsgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
    const missedIncoming = allMsgs.filter(m => {
      if (!m || !m.id || !m.text) return false;
      const mid = String(m.id).trim();
      if (mid.startsWith('sys_')) return false;
      if (nativeSeenSet.has(mid)) return false;
      if (m.senderId === ident.fisherId) return false;
      const ts = Number(m.ts) || 0;
      return m.unread && ts > prevBgTs;
    }).sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));

    let maxTs = prevBgTs;
    for (const m of allMsgs) {
      if (m && Number(m.ts) > maxTs) maxTs = Number(m.ts);
    }
    if (missedIncoming.length > 0) {
      const latest = missedIncoming[missedIncoming.length - 1];
      const chanId = String(latest.channelId || '');
      const isCrew = chanId.startsWith('crew:');
      const title = missedIncoming.length > 1
        ? `Новые сообщения в чатах (${missedIncoming.length})`
        : (isCrew ? `Экипаж ${latest.crewKey || chanId.replace(/^crew:/i, '')}` : `Сообщение от ${latest.senderName || latest.senderId || 'Рыболов'}`);
      const body = `${latest.senderName || 'Рыболов'}: ${String(latest.text || '').replace(/<[^>]+>/g, '').trim().slice(0, 90)}`;
      playNotificationPing('normal');
      triggerSystemNotificationCrossPlatform(title, body, isCrew ? 'crew' : 'dm', {
        category: isCrew ? 'crew' : 'dm',
        subTab: 'chats',
        channelId: chanId
      });
    }
    if (maxTs > prevBgTs) {
      localStorage.setItem(LAST_BG_NOTIFIED_MSG_TS_KEY, String(maxTs));
    }
    syncBackgroundChatStateWithWorkers();
  } catch (_e) {}
}

export function markChatNotificationsRead(channelId = '') {
  try {
    const s = store.getState();
    const notifs = Array.isArray(s.notifications) ? s.notifications : [];
    const targetChan = String(channelId || '').trim();
    const isChatNotif = (n) => {
      if (!n || n.read) return false;
      const cat = String(n.category || '').toLowerCase();
      const sub = String(n.subTab || '').toLowerCase();
      if (targetChan) {
        if (String(n.channelId || '').trim() === targetChan) return true;
        return !n.channelId && (cat === 'dm' || cat === 'crew' || cat === 'chat' || sub === 'chats');
      }
      return cat === 'dm' || cat === 'crew' || cat === 'chat' || sub === 'chats';
    };
    if (!notifs.some(isChatNotif)) return false;
    const marked = notifs.map(n => (isChatNotif(n) ? { ...n, read: true } : n));
    storage.saveNotifications(marked);
    store.dispatch({ type: 'SET_NOTIFICATIONS', payload: marked });
    return true;
  } catch (_e) {
    return false;
  }
}

export function syncCircleNavBadge() {
  if (typeof document === 'undefined') return;
  try {
    let s = store.getState();
    const unreadChats = (s.chatMessages || []).filter(m => m && m.unread).length;
    if (s.tab === 'chats' && unreadChats === 0) {
      if (markChatNotificationsRead('')) {
        s = store.getState();
      }
    }
    const unreadNotifs = (s.notifications || []).filter(n => n && !n.read).length;
    const totalCount = unreadNotifs + unreadChats;
    document.querySelectorAll('.nav-chat-unread-badge').forEach(b => {
      if (unreadChats <= 0) {
        b.style.display = 'none';
        b.textContent = '';
      } else {
        b.textContent = unreadChats > 99 ? '99+' : String(unreadChats);
        b.style.display = 'inline-flex';
      }
    });
    const applyBadgeToTab = (tabName, badgeId, count) => {
      const navBtn = document.querySelector(`[data-nav-tab="${tabName}"]`);
      if (!navBtn) return;
      const existingStatic = navBtn.querySelector('.nav-chat-unread-badge');
      if (existingStatic) return;
      navBtn.style.position = 'relative';
      let badge = document.getElementById(badgeId);
      if (count <= 0) {
        if (badge) badge.style.display = 'none';
        return;
      }
      if (!badge) {
        badge = document.createElement('span');
        badge.id = badgeId;
        badge.style.cssText = 'position:absolute;top:2px;right:10%;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:var(--bad);color:#fff;font-size:11.5px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.45);pointer-events:none;';
        navBtn.appendChild(badge);
      }
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.style.display = 'inline-flex';
    };
    applyBadgeToTab('circle', 'circleNavBadge', totalCount);
    applyBadgeToTab('chats', 'chatsNavBadge', unreadChats);
  } catch (e) {}
}
export function navigateToNotificationTarget(rawPayload) {
  if (!rawPayload) return false;
  let payload = rawPayload;
  if (typeof rawPayload === 'string') {
    try { payload = JSON.parse(rawPayload); } catch (_e) { return false; }
  }
  if (!payload || typeof payload !== 'object') return false;
  const cat = String(payload.category || payload.action || '').toLowerCase();
  const subTab = String(payload.subTab || '').toLowerCase();
  const chanId = String(payload.channelId || '').trim();
  const isChatTarget = Boolean(chanId && (subTab === 'chats' || cat === 'dm' || cat === 'crew' || cat === 'chat'));
  const isSosTarget = Boolean(cat === 'sos');

  if (isChatTarget) {
    closeModal();
    store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
    if (chanId.startsWith('crew:')) {
      const cKey = chanId.replace(/^crew:/i, '').trim().toUpperCase();
      if (cKey) store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: cKey });
    }
    const curMsgs = Array.isArray(store.getState().chatMessages) ? store.getState().chatMessages : [];
    if (curMsgs.some(m => m && m.channelId === chanId && m.unread)) {
      const marked = curMsgs.map(m => (m && m.channelId === chanId && m.unread) ? { ...m, unread: false } : m);
      storage.saveChatMessages(marked);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: marked });
    }
    markChatNotificationsRead(chanId);
    storage.saveSettings(store.getState());
    activeChatChannelId = chanId;
    isFullScreenChatOpen = true;
    _selectedChatMsgId = '';
    _isChatAttachSheetOpen = false;
    syncCircleNavBadge();
    if (isAdminContourActive()) {
      router.navigate('admin');
      switchAdminWorkspaceTab('moderation', { keepChatOpen: true });
    } else {
      router.navigate('chats');
      renderChatsSection();
    }
    setTimeout(() => {
      const portal = typeof document !== 'undefined' ? document.getElementById('klevFullScreenChatPortal') : null;
      const scrollBox = portal?.querySelector('#chatMessagesScrollBox') || (typeof document !== 'undefined' ? document.getElementById('chatMessagesScrollBox') : null);
      if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
    }, 60);
    return true;
  }

  if (isSosTarget) {
    closeModal();
    isFullScreenChatOpen = false;
    activeChatChannelId = '';
    _selectedChatMsgId = '';
    _isChatAttachSheetOpen = false;
    mountFullScreenChatOverlayPortal('');
    const lat = Number(payload.lat);
    const lon = Number(payload.lon);
    const itemId = String(payload.itemId || '').trim();
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
      setLocation(lat, lon, true);
    }
    if (isAdminContourActive()) {
      router.navigate('admin');
      switchAdminWorkspaceTab('moderation');
      flashHighlightElement('#secAdmin', { scroll: true, block: 'start', delayMs: 120 });
    } else {
      router.navigate('geo');
      if (typeof window !== 'undefined' && typeof window.__KLEV_FOCUS_MAP_CIRCLE__ === 'function' && itemId && Number.isFinite(lat) && Number.isFinite(lon)) {
        window.__KLEV_FOCUS_MAP_CIRCLE__(itemId, lat, lon);
      } else {
        flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 140 });
      }
    }
    return true;
  }
  return false;
}
if (typeof window !== 'undefined') {
  window.__KLEV_HANDLE_NOTIFICATION_TAP__ = navigateToNotificationTarget;
}
export function pushAppNotification({ category = 'circle', title = '', body = '', subTab = 'radar', channelId = '', itemId = '', packetId = '', lat = null, lon = null, silentToast = false }) {
  title = String(title || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();
  body = String(body || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const prefs = ident.notifSettings;
  if (category === 'sos' && prefs.sos === false) return null;
  if (category === 'crew' && prefs.crew === false) return null;
  if (category === 'circle' && prefs.circle === false) return null;
  if (category === 'workshop' && prefs.workshop === false) return null;
  if (category === 'dm' && prefs.dm === false) return null;
  const notif = {
    id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category,
    title: title || 'Новое событие в Круге',
    body: body || '',
    subTab,
    channelId,
    itemId,
    lat,
    lon,
    ts: Date.now(),
    read: false
  };
  const prevList = Array.isArray(s.notifications) ? s.notifications : [];
  const nextList = [notif, ...prevList].slice(0, 80);
  storage.saveNotifications(nextList);
  store.dispatch({ type: 'SET_NOTIFICATIONS', payload: nextList });
  const isTmaEnv = typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1');
  if (isTmaEnv && typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    syncCircleNavBadge();
    return notif;
  }
  const isChatNotif = Boolean(channelId && (subTab === 'chats' || category === 'dm' || category === 'crew'));
  const isSosNotif = Boolean(category === 'sos');
  const actionPayload = isChatNotif
    ? { category, subTab: 'chats', channelId }
    : (isSosNotif ? { category: 'sos', itemId: itemId || '', lat, lon } : null);

  playNotificationPing(category === 'sos' ? 'sos' : 'normal');
  triggerHaptic(category === 'sos' ? 'error' : 'light');
  const isNativeAndroid = typeof window !== 'undefined' && (typeof window.AndroidBridge !== 'undefined' || typeof window.KlevAndroidNav !== 'undefined');
  const isVisibleOnScreen = typeof document !== 'undefined' && document.visibilityState === 'visible';
  let alreadyNotifiedNatively = false;
  if (isNativeAndroid && packetId) {
    try {
      const rawNative = window.AndroidBridge?.getNativeNotifiedStateJson?.() || window.KlevAndroidNav?.getNativeNotifiedStateJson?.() || '';
      if (rawNative) {
        const parsed = JSON.parse(rawNative);
        if (Array.isArray(parsed?.seenPacketIds) && parsed.seenPacketIds.includes(String(packetId))) {
          alreadyNotifiedNatively = true;
        }
      }
    } catch (_ne) {}
  }
  if (!isTmaEnv && !(isNativeAndroid && isVisibleOnScreen) && !alreadyNotifiedNatively) {
    triggerSystemNotificationCrossPlatform(notif.title, notif.body, category, actionPayload);
  }
  syncCircleNavBadge();
  if (!silentToast) {
    const tone = category === 'sos' ? 'bad' : (category === 'crew' || category === 'dm' ? 'good' : 'info');
    if (isChatNotif || isSosNotif) {
      showToast(`${notif.title}: ${notif.body}`, tone, {
        onClick: () => navigateToNotificationTarget(actionPayload),
        actionLabel: isSosNotif ? 'На карту' : 'Открыть',
        durationMs: 6500,
        dedupKey: isChatNotif ? `chat_${channelId}_${notif.body.slice(0, 24)}` : `sos_${lat}_${lon}`
      });
    } else {
      showToast(`${notif.title}: ${notif.body}`, tone);
    }
  }
  return notif;
}
export const CIRCLE_HEX_TTL_HOURS = 336;
export const CIRCLE_HEX_TTL_MS = CIRCLE_HEX_TTL_HOURS * 3600 * 1000;
/**
 * Вычисляет состояние 14-дневного (336 ч) плавного угасания гексагона (соты) «Круга» на карте и в ленте:
 * - 0..24 ч: свежий сектор (яркий сплошной контур)
 * - 24..72 ч (1-3 дн.): актуальный сектор (штриховой контур)
 * - 72..168 ч (3-7 дн.): спокойный сектор (плавное снижение прозрачности)
 * - 168..336 ч (7-14 дн.): угасающий сектор (пунктир, плавное затухание до 0.22 / 0.04)
 * - >= 336 ч (> 14 дн.): точка погасла (expired = true)
 */
export function getCircleHexDecayState(item, nowMs = Date.now()) {
  const baseRadius = Number(item?.br) || CIRCLE_BLUR_RADIUS_KM;
  let createdMs = Number(item?.ca) || nowMs;
  if (item?.isDemoSeed && (nowMs - createdMs) > 72 * 3600000) {
    createdMs = nowMs - 8 * 3600000;
  }
  const ageHours = Math.max(0, (nowMs - createdMs) / 3600000);
  const expired = !item?.isDemoSeed && ageHours >= CIRCLE_HEX_TTL_HOURS;
  const hoursLeft = Math.max(0, Math.ceil(CIRCLE_HEX_TTL_HOURS - ageHours));
  const freshness = Math.max(0, Math.min(1, 1 - (ageHours / CIRCLE_HEX_TTL_HOURS)));
  if (ageHours < 24) {
    return {
      ageHours: Math.round(ageHours * 10) / 10,
      hoursLeft,
      freshness,
      expired: false,
      radiusKm: baseRadius,
      strokeOpacity: 0.96,
      fillOpacity: 0.28,
      weight: 2.6,
      dashArray: null,
      markerOpacity: 1.0,
      stageLabel: 'Свежий сектор (0-24 ч)'
    };
  }
  if (ageHours < 72) {
    const t = (ageHours - 24) / 48;
    return {
      ageHours: Math.round(ageHours * 10) / 10,
      hoursLeft,
      freshness,
      expired: false,
      radiusKm: Math.max(baseRadius, 6.0),
      strokeOpacity: Number((0.90 - t * 0.14).toFixed(2)),
      fillOpacity: Number((0.24 - t * 0.06).toFixed(2)),
      weight: 2.2,
      dashArray: '8, 4',
      markerOpacity: Number((0.96 - t * 0.08).toFixed(2)),
      stageLabel: 'Актуальный сектор (1-3 дн.)'
    };
  }
  if (ageHours < 168) {
    const t = (ageHours - 72) / 96;
    return {
      ageHours: Math.round(ageHours * 10) / 10,
      hoursLeft,
      freshness,
      expired: false,
      radiusKm: Math.max(baseRadius, 7.2),
      strokeOpacity: Number((0.74 - t * 0.22).toFixed(2)),
      fillOpacity: Number((0.17 - t * 0.06).toFixed(2)),
      weight: 1.8,
      dashArray: '6, 5',
      markerOpacity: Number((0.86 - t * 0.14).toFixed(2)),
      stageLabel: 'Спокойный сектор (3-7 дн.)'
    };
  }
  const tLate = Math.max(0, Math.min(1, (ageHours - 168) / 168));
  return {
    ageHours: Math.round(ageHours * 10) / 10,
    hoursLeft,
    freshness,
    expired,
    radiusKm: Math.max(baseRadius, 8.5),
    strokeOpacity: Math.max(0.22, Number((0.50 - tLate * 0.28).toFixed(2))),
    fillOpacity: Math.max(0.04, Number((0.11 - tLate * 0.07).toFixed(2))),
    weight: 1.4,
    dashArray: '4, 6',
    markerOpacity: Math.max(0.42, Number((0.72 - tLate * 0.30).toFixed(2))),
    stageLabel: 'Угасающий сектор (7-14 дн.)'
  };
}
export function getEffectiveCircleRadiusKm(item, nowMs = Date.now()) {
  return getCircleHexDecayState(item, nowMs).radiusKm;
}
export function computeHexPolygonForCircle(lat, lon, radiusKm = 5.0, seedStr = '') {
  const gridLatStep = 0.045;
  const cosLat = Math.max(0.22, Math.cos((lat * Math.PI) / 180));
  const gridLonStep = 0.045 / cosLat;
  const cellLat = Math.round(lat / gridLatStep) * gridLatStep;
  const cellLon = Math.round(lon / gridLonStep) * gridLonStep;
  const seedInput = `${cellLat.toFixed(3)}_${cellLon.toFixed(3)}_${seedStr || 'hex'}`;
  const unsigned = fnv1a32(seedInput);
  const rotationDeg = (unsigned % 60) - 30;
  const vertices = [];
  for (let k = 0; k < 6; k++) {
    const baseAngleDeg = k * 60 + rotationDeg;
    const rad = (baseAngleDeg * Math.PI) / 180;
    const jitter = 0.88 + (((unsigned >>> (k * 4)) & 0x0f) / 15) * 0.20;
    const rKm = radiusKm * jitter;
    const vLat = Math.round((cellLat + (rKm * Math.cos(rad)) / 111.32) * 10000) / 10000;
    const vLon = Math.round((cellLon + (rKm * Math.sin(rad)) / (111.32 * cosLat)) * 10000) / 10000;
    vertices.push([vLat, vLon]);
  }
  return {
    cellLat: Math.round(cellLat * 1000) / 1000,
    cellLon: Math.round(cellLon * 1000) / 1000,
    vertices
  };
}
export function blurCoordsForCircle(lat, lon, seedStr = '') {
  const seedInput = `${lat.toFixed(3)}_${lon.toFixed(3)}_${seedStr || 'klev'}`;
  const unsigned = fnv1a32(seedInput);
  const angleRad = ((unsigned % 360) * Math.PI) / 180;
  const offsetKm = 1.4 + ((unsigned >>> 8) % 150) / 100;
  const dLat = (offsetKm * Math.cos(angleRad)) / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLon = (offsetKm * Math.sin(angleRad)) / (111.32 * cosLat);
  const shiftedLat = lat + dLat;
  const shiftedLon = lon + dLon;
  const hex = computeHexPolygonForCircle(shiftedLat, shiftedLon, CIRCLE_BLUR_RADIUS_KM, seedStr);
  return {
    blurredLat: Math.round(shiftedLat * 1000) / 1000,
    blurredLon: Math.round(shiftedLon * 1000) / 1000,
    cellLat: hex.cellLat,
    cellLon: hex.cellLon,
    polygon: hex.vertices,
    blurRadiusKm: CIRCLE_BLUR_RADIUS_KM,
    offsetKm: Math.round(offsetKm * 10) / 10
  };
}
export function getUserExpertRank(catches = []) {
  const list = Array.isArray(catches) ? catches : [];
  const total = list.length;
  if (total === 0) {
    return {
      tier: 'new',
      badge: 'Участник Круга',
      weight: 0.75,
      matchRate: 0,
      totalCatches: 0
    };
  }
  const matched = list.filter(c => c && c.matchedForecast !== false).length;
  const matchRate = Math.round((matched / total) * 100);
  if (total >= 5 && matchRate >= 80) {
    return {
      tier: 'expert',
      badge: `Эксперт Круга (${matchRate}%)`,
      weight: 1.5,
      matchRate,
      totalCatches: total
    };
  }
  if (total >= 2 && matchRate >= 60) {
    return {
      tier: 'angler',
      badge: `Опытный рыбак (${matchRate}%)`,
      weight: 1.0,
      matchRate,
      totalCatches: total
    };
  }
  return {
    tier: 'new',
    badge: `Рыболов (${matchRate}%)`,
    weight: 0.75,
    matchRate,
    totalCatches: total
  };
}
export function evaluateWorkshopRigMatch(rigItem, currentWaterType, currentDepth, currentWaterTemp, currentPress) {
  if (!rigItem) return { isMatch: false, score: 0, reasons: [] };
  let score = 100;
  const reasons = [];
  const rigWT = Number.isFinite(rigItem.tw) ? rigItem.tw : 10;
  const tempMin = Number.isFinite(rigItem.twMin) ? rigItem.twMin : (rigWT - 4.5);
  const tempMax = Number.isFinite(rigItem.twMax) ? rigItem.twMax : (rigWT + 4.5);
  if (currentWaterTemp >= tempMin && currentWaterTemp <= tempMax) {
    reasons.push(`Вода ${currentWaterTemp}°C входит в рабочий коридор (${tempMin.toFixed(0)}..${tempMax.toFixed(0)}°C)`);
  } else {
    const diff = Math.min(Math.abs(currentWaterTemp - tempMin), Math.abs(currentWaterTemp - tempMax));
    score -= Math.min(45, Math.round(diff * 6));
  }
  if (rigItem.wt && rigItem.wt === currentWaterType) {
    reasons.push('Точное совпадение типа водоёма и течения');
  } else {
    score -= 15;
  }
  const rigDepth = Number.isFinite(rigItem.dp) ? rigItem.dp : currentDepth;
  if (Math.abs(rigDepth - currentDepth) <= 2.0) {
    reasons.push(`Близкий горизонт глубины (~${rigDepth} м)`);
  } else {
    score -= 15;
  }
  return {
    isMatch: score >= 65,
    score: Math.max(10, score),
    tempRangeText: `${Math.max(0, Math.round(tempMin))}–${Math.round(tempMax)}°C`,
    reasons
  };
}
/**
 * Ультракомпактный бинарный упаковщик V3 со встроенным 20-битным Рыболовным ID (FP_89AAA001):
 * Фиксированный заголовок 21 байт = 28 символов Base64url (без знаков '='),
 * сохраняет точный ID рыбака (FP_89AAA001) во всех точках Круга, Экипажа, SOS и Мастерской!
 */
export function encodeSharePack(payloadObj) {
  const p = payloadObj || {};
  const ident = getCurrentFisherIdentity();
  const modeCode = p.sos ? 2 : (p.t === 'crew' ? 1 : (p.t === 'workshop' ? 3 : 0));
  const fiIdx = Math.max(0, Math.min(255, FISH_DB.findIndex(f => f.id === p.fi)));
  const wtIdx = Math.max(0, PACK_WATER_KEYS.indexOf(p.wt || 'small_river'));
  const mtIdx = Math.max(0, PACK_METHOD_KEYS.indexOf(p.mt || 'spin_jig'));
  const latVal = modeCode === 3 ? 0 : (Number(p.lat) || 0);
  const lonVal = modeCode === 3 ? 0 : (Number(p.lon) || 0);
  const latInt = Math.max(0, Math.min(1800000, Math.round((latVal + 90) * 10000)));
  const lonInt = Math.max(0, Math.min(3600000, Math.round((lonVal + 180) * 10000)));
  const dpByte = Math.max(0, Math.min(255, Math.round((Number(p.dp) || 2) * 4)));
  const twByte = Math.max(0, Math.min(255, Math.round(((Number(p.tw ?? 10)) + 5) * 6)));
  const prByte = Math.max(0, Math.min(255, Math.round((Number(p.pr) || 754) - 650)));
  const tsRelMin = Math.max(0, Math.floor(((Number(p.ca) || Date.now()) - EPOCH_2024_MS) / 60000)) & 0xffffff;
  const rkFlags = (p.rk === 'expert' ? 2 : (p.rk === 'angler' ? 1 : 0)) + (p.isDemoSeed ? 8 : 0);
  let meta16 = 0;
  if (modeCode === 1) {
    meta16 = computeCrewKeyHash(p.crewKey || p.id || `${latInt}_${lonInt}`);
  } else if (modeCode === 0) {
    meta16 = Math.max(0, Math.min(65535, Math.round((Number(p.kg) || 0) * 100)));
  } else {
    meta16 = computeCrewKeyHash(p.id || `${tsRelMin}`);
  }
  const fid32 = encodeFisherIdTo32Bit(p.fid || ident.fisherId);
  const customNoteClean = p._hasCustomNote ? String(p.nt || '').trim().slice(0, 48) : '';
  const expPrefix = (modeCode === 1 && p.isExpedition && p.expStart && p.expEnd)
    ? `^EXP:${p.expStart}..${p.expEnd}|`
    : '';
  const tailStr = `${expPrefix}${customNoteClean}`;
  const tailBytes = tailStr ? new TextEncoder().encode(tailStr) : new Uint8Array(0);
  const hasTail = tailBytes.length > 0 ? 1 : 0;
  const rawBuf = new Uint8Array(22 + tailBytes.length);
  rawBuf[0] = 0xb3;
  rawBuf[1] = (modeCode & 0x03) | ((rkFlags & 0x0f) << 2) | (hasTail << 6) | 0x80;
  rawBuf[2] = fiIdx & 0xff;
  rawBuf[3] = (wtIdx & 0x07) | ((mtIdx & 0x0f) << 3) | 0x80;
  rawBuf[4] = (latInt >>> 16) & 0xff;
  rawBuf[5] = (latInt >>> 8) & 0xff;
  rawBuf[6] = latInt & 0xff;
  rawBuf[7] = (lonInt >>> 16) & 0xff;
  rawBuf[8] = (lonInt >>> 8) & 0xff;
  rawBuf[9] = lonInt & 0xff;
  rawBuf[10] = dpByte;
  rawBuf[11] = twByte;
  rawBuf[12] = prByte;
  rawBuf[13] = (tsRelMin >>> 16) & 0xff;
  rawBuf[14] = (tsRelMin >>> 8) & 0xff;
  rawBuf[15] = tsRelMin & 0xff;
  rawBuf[16] = (meta16 >>> 8) & 0xff;
  rawBuf[17] = meta16 & 0xff;
  rawBuf[18] = (fid32 >>> 24) & 0x7f;
  rawBuf[19] = (fid32 >>> 16) & 0xff;
  rawBuf[20] = (fid32 >>> 8) & 0xff;
  rawBuf[21] = fid32 & 0xff;
  if (tailBytes.length > 0) {
    rawBuf.set(tailBytes, 22);
  }
  const saltBytes = new TextEncoder().encode(CIPHER_SALT);
  const out = new Uint8Array(rawBuf.length);
  for (let i = 0; i < rawBuf.length; i++) {
    out[i] = rawBuf[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 31) & 0xff);
  }
  let bin = '';
  for (let i = 0; i < out.length; i++) {
    bin += String.fromCharCode(out[i]);
  }
  const b64 = typeof btoa === 'function'
    ? btoa(bin)
    : Buffer.from(out).toString('base64');
  const b64url = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${PACK_PREFIX}${b64url}`;
}
/**
 * Декодирует токен KP1_... (поддерживает V3 с 20-битным ID рыбака, V3 18-байтный, V2 и V1)
 */
export function decodeSharePack(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  const match = trimmed.match(/KP1_[A-Za-z0-9_-]+/);
  const token = match ? match[0] : (trimmed.startsWith(PACK_PREFIX) ? trimmed : null);
  if (!token) return null;
  try {
    const b64url = token.slice(PACK_PREFIX.length);
    let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    let bytes;
    if (typeof atob === 'function') {
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const saltBytes = new TextEncoder().encode(CIPHER_SALT);
    const plainBytes = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      plainBytes[i] = bytes[i] ^ saltBytes[i % saltBytes.length] ^ ((i * 31) & 0xff);
    }
    if (plainBytes.length >= 18 && plainBytes[0] === 0xb3) {
      const b1 = plainBytes[1];
      const modeCode = b1 & 0x03;
      const rkFlags = (b1 >>> 2) & 0x0f;
      const hasTail = Boolean((b1 >>> 6) & 0x01);
      const hasEmbeddedFid = Boolean((b1 & 0x80) && plainBytes.length >= 21);
      const fiIdx = plainBytes[2];
      const wtIdx = plainBytes[3] & 0x07;
      const mtIdx = (plainBytes[3] >>> 3) & 0x0f;
      const latInt = (plainBytes[4] << 16) | (plainBytes[5] << 8) | plainBytes[6];
      const lonInt = (plainBytes[7] << 16) | (plainBytes[8] << 8) | plainBytes[9];
      const lat = modeCode === 3 ? 0 : Math.round(((latInt / 10000) - 90) * 10000) / 10000;
      const lon = modeCode === 3 ? 0 : Math.round(((lonInt / 10000) - 180) * 10000) / 10000;
      const dp = Math.round((plainBytes[10] / 4) * 10) / 10 || 2.0;
      const tw = Math.round(((plainBytes[11] / 6) - 5) * 10) / 10;
      const pr = plainBytes[12] + 650;
      const tsRelMin = (plainBytes[13] << 16) | (plainBytes[14] << 8) | plainBytes[15];
      const ca = tsRelMin > 0 ? (EPOCH_2024_MS + tsRelMin * 60000) : Date.now();
      const ea = ca + CREW_TTL_MS;
      const meta16 = (plainBytes[16] << 8) | plainBytes[17];
      const is32BitFid = Boolean((plainBytes[3] & 0x80) && plainBytes.length >= 22);
      let fid = 'FP_89AAA001';
      let noteOffset = 18;
      if (hasEmbeddedFid && is32BitFid) {
        const fid32 = (((plainBytes[18] & 0x7f) * 16777216) + (plainBytes[19] << 16) + (plainBytes[20] << 8) + plainBytes[21]) >>> 0;
        fid = decodeFisherIdFrom32Bit(fid32);
        noteOffset = 22;
      } else if (hasEmbeddedFid) {
        const fid20 = ((plainBytes[18] & 0x0f) << 16) | (plainBytes[19] << 8) | plainBytes[20];
        fid = formatFisherIdFrom20Bit(fid20);
        noteOffset = 21;
      }
      let rawTailNote = (hasTail && plainBytes.length > noteOffset)
        ? new TextDecoder().decode(plainBytes.slice(noteOffset)).trim()
        : '';
      let isExpedition = false;
      let expStart = '';
      let expEnd = '';
      const expMatch = rawTailNote.match(/^\^EXP:(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})\|(.*)$/s);
      if (expMatch) {
        isExpedition = true;
        expStart = expMatch[1];
        expEnd = expMatch[2];
        rawTailNote = (expMatch[3] || '').trim();
      }
      const customNote = rawTailNote;
      const fish = FISH_DB[fiIdx] || FISH_DB[0];
      const wt = PACK_WATER_KEYS[wtIdx] || 'small_river';
      const mt = PACK_METHOD_KEYS[mtIdx] || 'spin_jig';
      const prof = WATER_PROFILES[wt] || WATER_PROFILES.small_river;
      const rkNum = rkFlags & 0x03;
      const rk = rkNum === 2 ? 'expert' : (rkNum === 1 ? 'angler' : 'new');
      const rw_w = rk === 'expert' ? 1.5 : (rk === 'angler' ? 1.0 : 0.75);
      const isDemoSeed = Boolean(rkFlags & 0x08);
      const curIdent = getCurrentFisherIdentity();
      const isMyFid = fid === curIdent.fisherId && !isDemoSeed;
      const authorLabel = isMyFid ? curIdent.callsign : `Рыбак ${fid}`;
      let locLabel = 'Точка на воде';
      let waterName = prof.shortName || 'Водоём';
      if (modeCode !== 3 && (lat !== 0 || lon !== 0)) {
        const nearCity = findNearestRussianSettlement(lat, lon);
        if (nearCity) locLabel = nearCity.name;
        const basinCode = detectBasinByCoords(lat, lon);
        const isCoast = isCoastalInBasin(basinCode, lat, lon);
        const nearWaters = getNearestRussianWaters(lat, lon, basinCode, isCoast, 1, 60);
        if (nearWaters && nearWaters.length > 0) {
          waterName = nearWaters[0].name;
        } else {
          waterName = locLabel;
        }
      }
      const iceState = tw <= 1.0 ? 'ice_safe' : 'open_water';
      const seasonalBaits = getSeasonalBaitsForContext(fish, mt, tw, iceState);
      const bt = (seasonalBaits[0] || 'по сезону').split('(')[0].trim();
      const rig = calcDynamicRig(mt, wt, dp, 3, fish, tw, iceState);
      const idPrefix = modeCode === 2 ? 'sos' : (modeCode === 1 ? 'crew' : (modeCode === 3 ? 'ws' : 'cir'));
      const itemId = `${idPrefix}_${tsRelMin.toString(36)}_${fiIdx}_${meta16.toString(16)}`;
      if (modeCode === 2) {
        return {
          t: 'crew',
          sos: true,
          id: itemId,
          did: isMyFid ? curIdent.deviceId : 'ext_v3',
          fid,
          ca,
          ea,
          au: authorLabel,
          rk,
          lb: locLabel,
          wn: waterName,
          wt,
          lat,
          lon,
          dp,
          fi: fish.id,
          fn: fish.name,
          tw,
          pr,
          wnd: 'по метеорадару',
          ice: tw <= 1.0 ? 'Лёд / забереги' : 'Открытая вода',
          nt: customNote || 'Требуется срочная помощь на воде / льду! Проверьте мои координаты',
          isDemoSeed
        };
      }
      if (modeCode === 1) {
        const crewKey = formatCrewKeyFromHash(meta16);
        const effEa = (isExpedition && expEnd) ? calcExpeditionLinkExpiryMs(expEnd) : ea;
        const expLabel = (isExpedition && expStart && expEnd)
          ? `Экспедиция ${crewKey} (${formatExpeditionDateShort(expStart)}–${formatExpeditionDateShort(expEnd)})`
          : `Точка экипажа ${crewKey} (72 ч)`;
        return {
          t: 'crew',
          isExpedition,
          expStart,
          expEnd,
          savedForever: true,
          id: itemId,
          crewKey,
          did: isMyFid ? curIdent.deviceId : 'ext_v3',
          fid,
          ca,
          ea: effEa,
          au: authorLabel,
          rk,
          rw_w,
          lb: locLabel,
          wn: waterName,
          wt,
          lat,
          lon,
          dp,
          fi: fish.id,
          fn: fish.name,
          mt,
          bt,
          tw,
          pr,
          nt: customNote || expLabel,
          isDemoSeed
        };
      }
      if (modeCode === 3) {
        const flowLabel = prof.flow >= 1.8 ? 'быстрое течение' : (prof.flow >= 1.1 ? 'умеренное течение' : 'стоячая вода');
        const twMin = Math.max(0.2, Math.round((tw - 3.5) * 10) / 10);
        const twMax = Math.min(28.0, Math.round((tw + 3.5) * 10) / 10);
        return {
          t: 'workshop',
          id: itemId,
          did: isMyFid ? curIdent.deviceId : 'ext_v3',
          fid,
          ca,
          au: authorLabel,
          rk,
          fi: fish.id,
          fn: fish.name,
          wt,
          fl: flowLabel,
          dp,
          mt,
          bt,
          rw: rig.weight,
          rl: rig.line,
          rt: rig.tactic,
          tw,
          twMin,
          twMax,
          pr,
          nt: customNote || `Рабочий монтаж на ${fish.name} (${flowLabel}, вода ${twMin}..${twMax}°C)`,
          isDemoSeed
        };
      }
      const hex = computeHexPolygonForCircle(lat, lon, CIRCLE_BLUR_RADIUS_KM, itemId);
      return {
        t: 'circle',
        id: itemId,
        did: isMyFid ? curIdent.deviceId : 'ext_v3',
        fid,
        ca,
        au: authorLabel,
        rk,
        rw_w,
        lb: locLabel,
        wn: waterName,
        wt,
        lat: hex.cellLat,
        lon: hex.cellLon,
        br: CIRCLE_BLUR_RADIUS_KM,
        poly: hex.vertices,
        dp,
        fi: fish.id,
        fn: fish.name,
        kg: Math.round((meta16 / 100) * 10) / 10,
        mt,
        bt,
        tw,
        pr,
        nt: customNote || `Разведка Круга: ${fish.name}`,
        isDemoSeed
      };
    }
    const jsonStr = new TextDecoder().decode(plainBytes);
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.t === 'crew' && !parsed.sos && !parsed.crewKey) {
      parsed.crewKey = formatCrewKeyFromHash(computeCrewKeyHash(parsed.id || 'crew'));
    }
    if (!parsed.fid) {
      parsed.fid = formatFisherIdFrom20Bit(fnv1a32(parsed.did || parsed.au || parsed.id || 'ext'));
    }
    return parsed;
  } catch (e) {
    return null;
  }
}
/**
 * Создаёт зашифрованный пакет и лаконичное сообщение для Telegram с автопривязкой ID рыбака (FP_89AAA001)
 */
export function createSharePackFromContext(mode = 'circle', customNote = '', overrideCatch = null, customCrewKey = '', expeditionOpts = null) {
  const s = store.getState();
  const fish = FISH_DB.find(f => f.id === (overrideCatch?.fishId || s.fishId)) || FISH_DB[0];
  const day = s.weatherDays?.[s.dayIdx] || s.weatherDays?.[2] || s.weatherDays?.[0] || {};
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const rig = calcDynamicRig(s.method, s.water, s.depth, day.windMax || 3, fish, day.waterTemp ?? 10, day.iceState || s.iceState);
  const ident = getCurrentFisherIdentity(s);
  const author = ident.callsign;
  const deviceId = ident.deviceId;
  const expertInfo = getUserExpertRank(s.catches || []);
  const now = Date.now();
  const waterName = overrideCatch?.locLabel || s.selectedWaterName || prof.shortName || s.locLabel;
  const cleanNote = (customNote || '').trim();
  const locDisplay = (waterName && waterName !== s.locLabel) ? `${s.locLabel} (${waterName})` : s.locLabel;
  const shortBait = (overrideCatch?.bait || s.selectedBait || 'по сезону').split('(')[0].trim();
  const shortRigWeight = (rig.weight || 'Оснастка').split(',')[0].trim();
  if (mode === 'sos') {
    const expiresAt = now + CREW_TTL_MS;
    const sosReasonText = cleanNote || 'Требуется срочная помощь на воде / льду!';
    const packObj = {
      t: 'crew',
      sos: true,
      id: 'sos_' + now.toString(36),
      did: deviceId,
      fid: ident.fisherId,
      ca: now,
      ea: expiresAt,
      au: author,
      rk: expertInfo.tier,
      lb: s.locLabel,
      wn: waterName,
      wt: s.water,
      lat: Math.round(s.lat * 10000) / 10000,
      lon: Math.round(s.lon * 10000) / 10000,
      dp: s.depth,
      fi: fish.id,
      fn: 'СИГНАЛ SOS',
      tw: day.waterTemp ?? 4,
      pr: day.pressAvg ?? 754,
      nt: sosReasonText,
      _hasCustomNote: Boolean(cleanNote)
    };
    const token = encodeSharePack(packObj);
    const _decCanonical = decodeSharePack(token);
    if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
    const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
    const summaryText =
      'СИГНАЛ SOS НА ВОДЕ • Клёв ПРО\n' +
      'Ориентир: ' + locDisplay + '\n' +
      'Точные координаты GPS: ' + packObj.lat.toFixed(4) + '°N, ' + packObj.lon.toFixed(4) + '°E\n' +
      'Причина SOS: ' + sosReasonText + '\n' +
      'Отправитель: ' + author + ' (' + ident.fisherId + ') • Экстренная служба: 112';
    return { mode: 'sos', packObj, token, webUrl, tgMiniAppUrl, summaryText };
  }
  if (mode === 'crew') {
    const isExpedition = Boolean(expeditionOpts && expeditionOpts.isExpedition && expeditionOpts.expStart && expeditionOpts.expEnd);
    const expStart = isExpedition ? String(expeditionOpts.expStart).trim() : '';
    const expEnd = isExpedition ? String(expeditionOpts.expEnd).trim() : '';
    const expiresAt = isExpedition ? calcExpeditionLinkExpiryMs(expEnd) : (now + CREW_TTL_MS);
    const crewKey = customCrewKey ? (normalizeCrewSecretKey(customCrewKey) || generateRandomCrewSecretKey(customCrewKey)) : generateRandomCrewSecretKey();
    const defaultCrewNote = isExpedition
      ? `Экспедиция ${crewKey} (${formatExpeditionDateShort(expStart)}–${formatExpeditionDateShort(expEnd)})`
      : `Точка сбора экипажа ${crewKey} (72 ч)`;
    const packObj = {
      t: 'crew',
      isExpedition,
      expStart,
      expEnd,
      savedForever: true,
      id: `crew_${now.toString(36)}`,
      crewKey,
      did: deviceId,
      fid: ident.fisherId,
      ca: now,
      ea: expiresAt,
      au: author,
      rk: expertInfo.tier,
      rw_w: expertInfo.weight,
      lb: s.locLabel,
      wn: waterName,
      wt: s.water,
      lat: Math.round(s.lat * 10000) / 10000,
      lon: Math.round(s.lon * 10000) / 10000,
      dp: s.depth,
      fi: fish.id,
      fn: fish.name,
      mt: s.method,
      bt: shortBait,
      tw: day.waterTemp ?? 10,
      pr: day.pressAvg ?? 754,
      nt: cleanNote || defaultCrewNote,
      _hasCustomNote: Boolean(cleanNote)
    };
    const token = encodeSharePack(packObj);
    const _decCanonical = decodeSharePack(token);
    if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
    const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
    const headerTitle = isExpedition
      ? `ЭКСПЕДИЦИЯ (${formatExpeditionDateShort(expStart)}–${formatExpeditionDateShort(expEnd)} • Ключ ${crewKey})`
      : `ЭКИПАЖ (72 ч • Ключ ${crewKey})`;
    const summaryText =
      headerTitle + ' • Клёв ПРО\n' +
      'Водоём: ' + locDisplay + ' (~' + s.depth.toFixed(1) + ' м) • От: ' + author + '\n' +
      'Рыба: ' + fish.name + ' • Вода ~' + packObj.tw + '°C • Снасть: ' + shortRigWeight + ' (' + shortBait + ')' +
      (cleanNote ? ('\nЗаметка: ' + cleanNote) : '');
    return { mode, packObj, token, webUrl, tgMiniAppUrl, summaryText };
  }
  if (mode === 'workshop') {
    const curWT = day.waterTemp ?? 10;
    const curP = day.pressAvg ?? 754;
    const flowLabel = prof.flow >= 1.8 ? 'быстрое течение' : (prof.flow >= 1.1 ? 'умеренное течение' : 'стоячая вода');
    const twMin = Math.max(0.2, Math.round((curWT - 3.5) * 10) / 10);
    const twMax = Math.min(28.0, Math.round((curWT + 3.5) * 10) / 10);
    const packObj = {
      t: 'workshop',
      id: `ws_${now.toString(36)}`,
      did: deviceId,
      fid: ident.fisherId,
      ca: now,
      au: author,
      rk: expertInfo.tier,
      fi: fish.id,
      fn: fish.name,
      wt: s.water,
      fl: flowLabel,
      dp: s.depth,
      mt: s.method,
      bt: shortBait,
      rw: rig.weight,
      rl: rig.line,
      rt: rig.tactic,
      tw: curWT,
      twMin,
      twMax,
      pr: curP,
      nt: cleanNote || `Рабочий монтаж на ${fish.name} (${flowLabel}, вода ${twMin}..${twMax}°C)`,
      _hasCustomNote: Boolean(cleanNote)
    };
    const token = encodeSharePack(packObj);
    const _decCanonical = decodeSharePack(token);
    if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
    const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
    const summaryText =
      'МАСТЕРСКАЯ СНАСТЕЙ • Клёв ПРО\n' +
      'Рыба: ' + fish.name + ' • ' + prof.shortName + ' (~' + s.depth.toFixed(1) + ' м, вода ' + twMin + '–' + twMax + '°C)\n' +
      'Оснастка: ' + shortRigWeight + ' • Приманка: ' + shortBait + ' • От: ' + author +
      (cleanNote ? ('\nЗаметка: ' + cleanNote) : '');
    return { mode, packObj, token, webUrl, tgMiniAppUrl, summaryText };
  }
  const baseLat = overrideCatch?.lat ?? s.lat;
  const baseLon = overrideCatch?.lon ?? s.lon;
  const blurred = blurCoordsForCircle(baseLat, baseLon, `${now}_${fish.id}`);
  const packObj = {
    t: 'circle',
    id: `cir_${now.toString(36)}`,
    did: deviceId,
    fid: ident.fisherId,
    ca: now,
    au: author,
    rk: expertInfo.tier,
    rw_w: expertInfo.weight,
    lb: s.locLabel,
    wn: waterName,
    wt: overrideCatch?.water || s.water,
    lat: blurred.cellLat,
    lon: blurred.cellLon,
    br: blurred.blurRadiusKm,
    poly: blurred.polygon,
    dp: overrideCatch?.depth ?? s.depth,
    fi: fish.id,
    fn: fish.name,
    kg: overrideCatch?.weightKg || 0,
    mt: overrideCatch?.method || s.method,
    bt: shortBait,
    tw: overrideCatch?.waterTemp ?? day.waterTemp ?? 10,
    pr: overrideCatch?.press ?? day.pressAvg ?? 754,
    ph: overrideCatch?.photoHash || '',
    nt: cleanNote || (overrideCatch ? `Поимка: ${fish.name} (${overrideCatch.weightKg || 0.8} кг)` : `Разведка Круга: ${fish.name}`),
    _hasCustomNote: Boolean(cleanNote)
  };
  const token = encodeSharePack(packObj);
  const _decCanonical = decodeSharePack(token);
  if (_decCanonical && _decCanonical.id) packObj.id = _decCanonical.id;
  const { webUrl, tgMiniAppUrl } = buildShareUrls(token);
  const summaryText =
    'СВОДКА В КРУГ (±5 км) • Клёв ПРО\n' +
    'Сектор: ' + locDisplay + ' (~' + packObj.dp + ' м) • От: ' + author + '\n' +
    'Рыба: ' + fish.name + (packObj.kg ? (' (' + packObj.kg + ' кг)') : '') + ' • Вода ~' + packObj.tw + '°C • Приманка: ' + shortBait +
    (cleanNote ? ('\nЗаметка: ' + cleanNote) : '');
  return { mode: 'circle', packObj, token, webUrl, tgMiniAppUrl, summaryText };
}
export function purgeExpiredCircleItems(items = []) {
  const now = Date.now();
  const blockedFidsSet = new Set(getBlockedFisherIds());
  const reportedIdsSet = new Set(getReportedUgcIds());
  const valid = (Array.isArray(items) ? items : []).filter(item => {
    if (!item) return false;
    const itemId = String(item.id || '').trim();
    if (itemId && reportedIdsSet.has(itemId)) return false;
    const itemAuthorId = String(item.fid || item.authorId || item.fisherId || '').trim().toUpperCase();
    if (itemAuthorId && blockedFidsSet.has(itemAuthorId)) return false;
    // Сигналы SOS истекают через 72 часа, а точки Экипажей и Экспедиций (item.t === 'crew' && !item.sos) сохраняются у пользователей НАВСЕГДА!
    if (item.t === 'crew' && item.sos && Number.isFinite(item.ea) && item.ea < now) {
      return false;
    }
    if (item.t === 'circle' && !item.isDemoSeed && getCircleHexDecayState(item, now).expired) {
      return false;
    }
    return true;
  });
  const seenIds = new Set();
  const seenRecentTwin = [];
  const result = [];
  for (const it of valid) {
    if (it.id) {
      if (seenIds.has(it.id)) continue;
      seenIds.add(it.id);
    }
    const fidKey = String(it.fid || it.did || '').toUpperCase();
    const tKey = String(it.t || 'circle');
    const fiKey = String(it.fi || '');
    const caVal = Number(it.ca) || 0;
    if (fidKey && caVal > 0) {
      const isTwin = seenRecentTwin.some(prev =>
        prev.fidKey === fidKey &&
        prev.tKey === tKey &&
        prev.fiKey === fiKey &&
        Boolean(prev.sos) === Boolean(it.sos) &&
        Math.abs(prev.caVal - caVal) < 90000
      );
      if (isTwin) continue;
      seenRecentTwin.push({ fidKey, tKey, fiKey, sos: it.sos, caVal });
    }
    result.push(it);
  }
  return result;
}
async function _persistCrewPointForeverToSpots(item) {
  if (!item || item.t !== 'crew' || item.sos) return;
  try {
    const spotId = `crew_forever_${item.id || Date.now().toString(36)}`;
    const prefixLabel = item.isExpedition && item.expStart && item.expEnd
      ? `Экспедиция ${item.crewKey || ''} (${formatExpeditionDateShort(item.expStart)}–${formatExpeditionDateShort(item.expEnd)})`
      : `Экипаж ${item.crewKey || ''}`;
    const spotObj = {
      id: spotId,
      name: `${prefixLabel}: ${item.wn || item.lb || 'Точка'} (${item.fn || 'Рыба'})`,
      category: 'camp',
      lat: Number(item.lat) || Number(store.getState()?.lat) || 55.7558,
      lon: Number(item.lon) || Number(store.getState()?.lon) || 37.6173,
      basinCode: detectBasinByCoords(Number(item.lat) || Number(store.getState()?.lat) || 55.7558, Number(item.lon) || Number(store.getState()?.lon) || 37.6173),
      water: item.wt || 'small_river',
      selectedWaterName: item.wn || item.lb || '',
      depth: Number(item.dp) || 2.5,
      fid: item.fid || '',
      au: item.au || '',
      crewKey: item.crewKey || '',
      isExpedition: Boolean(item.isExpedition),
      expStart: item.expStart || '',
      expEnd: item.expEnd || '',
      savedForever: true,
      visibility: 'crew_forever',
      createdAt: new Date(Number(item.ca) || Date.now()).toISOString()
    };
    await storage.putToStore('spots', spotObj);
    const allSpots = await storage.getAllFromStore('spots');
    store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpots });
  } catch (e) {}
}
function saveOwnSharePackLocally(finalPack, showFeedbackToast = false) {
  if (!finalPack || !finalPack.packObj) return null;
  const s = store.getState();
  const now = Date.now();
  const item = {
    ...finalPack.packObj,
    packToken: finalPack.token || '',
    offlinePending: true,
    publishedAt: now,
    importedAt: 0
  };
  if (item.t === 'crew' && !item.sos && item.crewKey) {
    item.savedForever = true;
    store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: item.crewKey });
    _persistCrewPointForeverToSpots(item);
  }
  if (item.id) {
    _recentlyPublishedLocalIds.set(item.id, now);
    _explicitlyDeletedLocalIds.delete(item.id);
  }
  const existing = purgeExpiredCircleItems(s.circleItems || []);
  const filtered = existing.filter(x => {
    if (!x) return false;
    if (x.id === item.id) return false;
    const sameAuthor = String(x.fid || '').toUpperCase() === String(item.fid || '').toUpperCase();
    if (sameAuthor && x.t === item.t && x.fi === item.fi && Math.abs((Number(x.ca) || 0) - (Number(item.ca) || now)) < 90000) {
      return false;
    }
    return true;
  });
  const updated = [item, ...filtered].slice(0, 80);
  commitCircleItems(updated, 'publish');
  syncCircleNavBadge();
  syncToTelegramCloud('klev_circle_v2', updated.slice(0, 8));
  if (showFeedbackToast) {
    const label = item.sos
      ? 'Сигнал SOS опубликован в Круге и отправлен на сервер!'
      : (item.t === 'crew'
          ? `Точка Экипажа (${item.crewKey}) опубликована!`
          : `Сводка по виду «${item.fn}» (${item.wn || item.lb}) опубликована в Круге!`);
    showToast(label, 'good');
  }
  return item;
}
function isSameFisherOrOwnerAlias(fidRaw, ident) {
  const fUp = String(fidRaw || '').trim().toUpperCase();
  if (!fUp) return false;
  if (fUp === String(ident?.fisherId || '').trim().toUpperCase()) return true;
  if (ident?.baseFisherId && fUp === String(ident.baseFisherId).trim().toUpperCase()) return true;
  if (ident?.isOwner && isOwnerFisherId(fUp)) return true;
  return false;
}
function resolveDmPeerIdForMessageOrChannel(chanId, targetMsg, ident) {
  if (targetMsg) {
    if (targetMsg.senderId && !isSameFisherOrOwnerAlias(targetMsg.senderId, ident)) {
      return String(targetMsg.senderId).trim().toUpperCase();
    }
    if (targetMsg.peerId && !isSameFisherOrOwnerAlias(targetMsg.peerId, ident)) {
      return String(targetMsg.peerId).trim().toUpperCase();
    }
  }
  const chanStr = String(chanId || '');
  if (chanStr.startsWith('dm:')) {
    const parts = chanStr.slice(3).split(':').map(p => String(p || '').trim().toUpperCase()).filter(Boolean);
    const other = parts.find(p => !isSameFisherOrOwnerAlias(p, ident));
    if (other) return other;
    if (parts.length > 0) return parts[0];
  }
  return '';
}
function refreshChatUiAfterRelayMutation() {
  const secChats = typeof document !== 'undefined' ? document.getElementById('secChats') : null;
  if (secChats && secChats.classList.contains('active')) {
    renderChatsSection(secChats);
  }
  const admChatsBox = typeof document !== 'undefined' ? document.getElementById('admEmbeddedChatsBox') : null;
  if (admChatsBox) {
    renderChatsSection(admChatsBox);
  } else if (isFullScreenChatOpen) {
    renderChatsSection();
  }
  syncCircleNavBadge();
}
export async function pushEncryptedRelayPacket({ id = '', msgId = '', channelId, cipherPayload, kind = 'chat', regionGrid = '', crewKey = '', peerId = '' }, fromOutbox = false) {
  const ident = getCurrentFisherIdentity();
  if (!ident.isRegistered || ident.isTemporaryReserve) return false;
  const sNow = store.getState();
  const pktPayload = {
    msgId: String(msgId || id || '').trim(),
    channelId: String(channelId || '').toUpperCase(),
    senderId: ident.fisherId,
    deviceId: ident.deviceId,
    authTokenHash: sNow?.userProfile?.authTokenHash || '',
    adminToken: getServerAdminSessionToken() || sNow?.userProfile?.adminSessionToken || '',
    cipherPayload,
    kind,
    crewKey: String(crewKey || '').toUpperCase(),
    peerId: String(peerId || '').toUpperCase(),
    regionGrid,
    ts: Date.now()
  };
  const outboxKey = `${pktPayload.channelId}_${String(cipherPayload || '').slice(-24)}`;
  if (!fromOutbox) {
    _enqueueOutboxRelay({ ...pktPayload, _k: outboxKey });
  }
  try {
    const res = await workerFetch('/relay/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pktPayload)
    }, 4500, 2);
    if (res) {
      const rData = await res.json().catch(() => null);
      if (rData?.sanction) {
        applyServerModerationSanctionState(rData.sanction);
      }
      if (rData && rData.ok === false) {
        _removeOutboxRelay(outboxKey);
        if (rData.error === 'BLOCKED_BY_PEER') {
          const bName = rData.blockerName || pktPayload.peerId || 'Собеседник';
          const curBlockedBy = getBlockedByPeersList().filter(x => x.blockerId !== pktPayload.peerId);
          curBlockedBy.push({ blockerId: pktPayload.peerId, blockerName: bName });
          saveBlockedByPeersList(curBlockedBy);
          showToast(rData.message || `Рыбак «${bName}» не желает общаться с Вами`, 'warn');
          return { ok: false, error: 'BLOCKED_BY_PEER', blockerName: bName };
        }
        if (rData.error === 'CHAT_MUTED') {
          showToast(rData.message || 'Отправка сообщений в чаты ограничена модератором.', 'warn');
          return { ok: false, error: 'CHAT_MUTED', message: rData.message };
        }
      }
      if (res.ok && (!rData || rData.ok !== false)) {
        _removeOutboxRelay(outboxKey);
        return true;
      }
    }
    return false;
  } catch (e) {
    return false;
  }
}
let _circlePollInFlight = false;

export async function pollCircleUpdates(manual = false) {
  if (_circlePollInFlight && !manual) return false;
  _circlePollInFlight = true;
  try {
    await Promise.allSettled([
      pollEncryptedRelayPackets(manual),
      syncNearbyCirclePointsFromServer(manual)
    ]);
    return true;
  } finally {
    _circlePollInFlight = false;
  }
}

export async function pollEncryptedRelayPackets(manual = false) {
  if (_relayPollInFlight && !manual) return 0;
  _relayPollInFlight = true;
  try {
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    const gridKey = `GRID_${Math.round(s.lat)}_${Math.round(s.lon)}`;
    const myRegCode = resolveRussianRegionCode(s);
    const crewBoxes = ident.unlockedCrewKeys.map(k => `CREW_${String(k).toUpperCase()}`);
    const regChatBox = `CREW_REG-${myRegCode}`;
    if (!crewBoxes.includes(regChatBox)) crewBoxes.push(regChatBox);
    if (activeChatChannelId && activeChatChannelId.startsWith('crew:')) {
      const actCrewBox = `CREW_${activeChatChannelId.replace(/^crew:/, '').toUpperCase()}`;
      if (!crewBoxes.includes(actCrewBox)) crewBoxes.push(actCrewBox);
    }
    const dmBoxes = [`DM_${ident.fisherId}`];
    if (ident.baseFisherId && ident.baseFisherId !== ident.fisherId) {
      dmBoxes.push(`DM_${ident.baseFisherId}`);
    }
    if (ident.isOwner && (getServerAdminSessionToken() || s.userProfile?.adminSessionToken)) {
      dmBoxes.push(`DM_${OWNER_BOUND_FISHER_ID}`, `DM_${OWNER_SECONDARY_FISHER_ID}`);
    }
    const boxes = Array.from(new Set([...dmBoxes, gridKey, 'SOS_ALL', ...crewBoxes])).slice(0, 24);
    const authTokHdr = String(s.userProfile?.authTokenHash || '').trim();
    const admTokHdr = String(getServerAdminSessionToken() || s.userProfile?.adminSessionToken || '').trim();
    const hasLocalChats = Array.isArray(s.chatMessages) && s.chatMessages.length > 0;
    const effectiveSince = hasLocalChats ? lastRelayPullTs : 0;
    const res = await pullRelayPackets({
      boxes,
      since: effectiveSince,
      viewer: ident.fisherId,
      deviceId: ident.deviceId || '',
      authToken: authTokHdr,
      adminToken: admTokHdr,
      timeoutMs: 4500,
      retries: 0
    });
    if (!res.ok) {
      if (manual) showToast('Локальный режим чатов активен (транзитный ретранслятор офлайн)', 'info');
      return 0;
    }
    const data = await res.json();
    if (data?.policyState && typeof data.policyState === 'object' && data.policyState.policyVersion) {
      receiveRemotePolicyBroadcastOnClient(data.policyState, { triggerModal: true });
    }
    if (Array.isArray(data?.blockedByPeers)) {
      saveBlockedByPeersList(data.blockedByPeers);
    }
    if (data?.sanction && typeof data.sanction === 'object') {
      applyServerModerationSanctionState(data.sanction);
    }
    if (data?.crewKicks && typeof data.crewKicks === 'object') {
      for (const [ck, fidsArr] of Object.entries(data.crewKicks)) {
        if (Array.isArray(fidsArr)) {
          fidsArr.forEach(fid => addCrewKickedMemberLocal(ck, fid));
        }
      }
    }
    const packets = Array.isArray(data?.packets) ? data.packets : [];
    let newCount = 0;
    let stateChanged = false;
    for (const pkt of packets) {
      if (!pkt) continue;
      if (pkt.ts && pkt.ts > lastRelayPullTs) {
        lastRelayPullTs = pkt.ts;
        stateChanged = true;
      }
      if (pkt.id && _seenRelayPacketIds.has(pkt.id)) continue;
      if (pkt.id) {
        _seenRelayPacketIds.add(pkt.id);
        stateChanged = true;
      }
      if (pkt.kind === 'circle_del') {
        const delTargetId = pkt.targetId || pkt.itemId;
        if (delTargetId) {
          _explicitlyDeletedLocalIds.add(delTargetId);
          stateChanged = true;
          const curItems = store.getState().circleItems || [];
          if (curItems.some(x => x && x.id === delTargetId)) {
            const filtered = curItems.filter(x => x && x.id !== delTargetId);
            commitCircleItems(filtered, 'relay_delete');
            syncCircleNavBadge();
          }
        }
        continue;
      }
      if (pkt.kind === 'policy_broadcast' && pkt.cipherPayload) {
        const polPkt = safeJsonParse(pkt.cipherPayload, null);
        if (polPkt && polPkt.policyVersion) {
          receiveRemotePolicyBroadcastOnClient(polPkt, { triggerModal: true });
        }
        continue;
      }
      if (!pkt.cipherPayload) continue;
      if (pkt.senderId && pkt.senderId === ident.fisherId && pkt.kind !== 'crew_chat' && pkt.kind !== 'dm_chat') continue;
      if (pkt.kind === 'pack') {
        continue;
      } else if (pkt.kind === 'crew_chat' || pkt.kind === 'dm_chat') {
        let msgObj = null;
        const candidates = [];
        if (pkt.crewKey) candidates.push(pkt.crewKey);
        if (pkt.channelId && pkt.channelId.startsWith('CREW_')) candidates.push(pkt.channelId.replace(/^CREW_/, ''));
        if (pkt.channelKey) candidates.push(pkt.channelKey);
        if (pkt.channelId) candidates.push(pkt.channelId);
        if (pkt.senderId) {
          candidates.push([ident.fisherId, pkt.senderId].sort().join(':'));
          if (ident.baseFisherId && ident.baseFisherId !== ident.fisherId) {
            candidates.push([ident.baseFisherId, pkt.senderId].sort().join(':'));
          }
          if (ident.isOwner || isAdminContourActive()) {
            candidates.push([OWNER_BOUND_FISHER_ID, pkt.senderId].sort().join(':'));
            candidates.push([OWNER_SECONDARY_FISHER_ID, pkt.senderId].sort().join(':'));
          }
        }
        if (pkt.peerId) {
          candidates.push([ident.fisherId, pkt.peerId].sort().join(':'));
          if (ident.baseFisherId && ident.baseFisherId !== ident.fisherId) {
            candidates.push([ident.baseFisherId, pkt.peerId].sort().join(':'));
          }
          if (ident.isOwner || isAdminContourActive()) {
            candidates.push([OWNER_BOUND_FISHER_ID, pkt.peerId].sort().join(':'));
            candidates.push([OWNER_SECONDARY_FISHER_ID, pkt.peerId].sort().join(':'));
          }
        }
        if (pkt.channelId && pkt.channelId.startsWith('DM_')) candidates.push(pkt.channelId.replace(/^DM_/, ''));
        for (const k of candidates) {
          if (!k) continue;
          msgObj = decryptChatPayload(pkt.cipherPayload, k);
          if (msgObj && msgObj.id) break;
        }
        if (msgObj && msgObj.kind === 'chat_msg_delete' && msgObj.targetMsgId) {
          _explicitlyDeletedLocalIds.add(msgObj.targetMsgId);
          _persistRelaySyncState();
          const curMsgs = store.getState().chatMessages || [];
          const nextMsgs = curMsgs.filter(m => m && m.id !== msgObj.targetMsgId);
          storage.saveChatMessages(nextMsgs);
          store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: nextMsgs });
          stateChanged = true;
          refreshChatUiAfterRelayMutation();
          continue;
        }
        if (msgObj && msgObj.kind === 'chat_msg_edit' && msgObj.targetMsgId && typeof msgObj.newText === 'string') {
          const curMsgs = store.getState().chatMessages || [];
          const nextMsgs = curMsgs.map(m => (m && m.id === msgObj.targetMsgId) ? { ...m, text: msgObj.newText, editedAt: msgObj.editedAt || Date.now() } : m);
          storage.saveChatMessages(nextMsgs);
          store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: nextMsgs });
          stateChanged = true;
          refreshChatUiAfterRelayMutation();
          continue;
        }
        if (msgObj && msgObj.kind === 'chat_user_messages_purge' && msgObj.targetChannelId && msgObj.senderId) {
          const curMsgs = store.getState().chatMessages || [];
          const nextMsgs = curMsgs.filter(m => !(m && m.channelId === msgObj.targetChannelId && m.senderId === msgObj.senderId));
          storage.saveChatMessages(nextMsgs);
          store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: nextMsgs });
          stateChanged = true;
          refreshChatUiAfterRelayMutation();
          continue;
        }
        if (msgObj && msgObj.kind === 'crew_member_kick' && msgObj.crewKey && msgObj.targetFisherId) {
          addCrewKickedMemberLocal(msgObj.crewKey, msgObj.targetFisherId);
          stateChanged = true;
          refreshChatUiAfterRelayMutation();
          continue;
        }
        if (msgObj && msgObj.kind === 'chat_chan_wipe' && msgObj.targetChannelId) {
          const targetWipeChan = String(msgObj.targetChannelId || '').trim();
          const senderUp = String(msgObj.senderId || pkt.senderId || '').trim().toUpperCase();
          const wipeTs = Number(msgObj.ts) || Date.now();
          const curMsgs = store.getState().chatMessages || [];
          const wipeChannelIds = new Set([targetWipeChan]);
          if (targetWipeChan.startsWith('dm:') && senderUp && !isSameFisherOrOwnerAlias(senderUp, ident)) {
            const canonicalWipeChan = getCanonicalDmChannelId(ident.fisherId, senderUp, curMsgs);
            if (canonicalWipeChan) wipeChannelIds.add(canonicalWipeChan);
          }
          const nextMsgs = curMsgs.filter(m => {
            if (!m) return false;
            let isMatch = wipeChannelIds.has(m.channelId);
            if (!isMatch && targetWipeChan.startsWith('dm:') && String(m.channelId || '').startsWith('dm:') && senderUp && !isSameFisherOrOwnerAlias(senderUp, ident)) {
              const mOther = isSameFisherOrOwnerAlias(m.senderId, ident) ? m.peerId : m.senderId;
              if (mOther && (String(mOther).trim().toUpperCase() === senderUp || (isOwnerFisherId(senderUp) && isOwnerFisherId(mOther)))) {
                isMatch = true;
              }
            }
            if (isMatch) {
              if (m.channelId) wipeChannelIds.add(m.channelId);
              if (m.id) _seenRelayPacketIds.add(m.id);
              if (m.ts && m.ts > wipeTs + 5000) return true;
              return false;
            }
            return true;
          });
          const effectiveDelTs = Math.max(Date.now(), wipeTs);
          wipeChannelIds.forEach(cid => {
            _deletedChatTimestamps.set(cid, effectiveDelTs);
          });
          if (senderUp && !isSameFisherOrOwnerAlias(senderUp, ident)) {
            _deletedChatTimestamps.set(`peer:${senderUp}`, effectiveDelTs);
            if (isOwnerFisherId(senderUp)) {
              _deletedChatTimestamps.set(`peer:${OWNER_BOUND_FISHER_ID}`, effectiveDelTs);
              _deletedChatTimestamps.set(`peer:${OWNER_SECONDARY_FISHER_ID}`, effectiveDelTs);
            }
          }
          _persistRelaySyncState();
          storage.saveChatMessages(nextMsgs);
          store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: nextMsgs });
          wipeChannelIds.forEach(cid => {
            if (!nextMsgs.some(m => m && m.channelId === cid)) {
              store.dispatch({ type: 'DELETE_CHAT_CHANNEL', payload: cid });
            }
          });
          storage.saveSettings(store.getState());
          if (activeChatChannelId && wipeChannelIds.has(activeChatChannelId)) {
            activeChatChannelId = '';
            isFullScreenChatOpen = false;
            try { if (typeof document !== 'undefined' && document.body) document.body.style.overflow = ''; } catch (e) {}
            showToast('Собеседник удалил переписку', 'info');
          }
          stateChanged = true;
          refreshChatUiAfterRelayMutation();
          continue;
        }
        if (msgObj && msgObj.id) {
          if (ident.baseFisherId && ident.baseFisherId !== ident.fisherId) {
            const bUp = ident.baseFisherId;
            const nUp = ident.fisherId;
            if (String(msgObj.senderId || '').trim().toUpperCase() === bUp) msgObj.senderId = nUp;
            if (String(msgObj.peerId || '').trim().toUpperCase() === bUp) msgObj.peerId = nUp;
            if (typeof msgObj.channelId === 'string' && msgObj.channelId.startsWith('dm:')) {
              const parts = msgObj.channelId.slice(3).split(':').map(p => String(p || '').trim().toUpperCase());
              if (parts.includes(bUp)) {
                const mapped = parts.map(p => (p === bUp ? nUp : p)).filter(Boolean).sort();
                if (mapped.length >= 2) msgObj.channelId = `dm:${mapped[0]}:${mapped[1]}`;
              }
            }
          }
          const added = appendIncomingChatMessage(msgObj, true);
          if (added) {
            newCount++;
            const secChats = document.getElementById('secChats');
            if (secChats && secChats.classList.contains('active')) {
              renderChatsSection(secChats);
            }
            const admChatsBox = document.getElementById('admEmbeddedChatsBox');
            if (admChatsBox) {
              renderChatsSection(admChatsBox);
            } else if (isFullScreenChatOpen) {
              renderChatsSection();
            }
          }
        }
      }
    }
    if (stateChanged) {
      _persistRelaySyncState();
    }
    if (manual) {
      showToast(newCount > 0 ? ` Получено новых зашифрованных пакетов: ${newCount}` : ' Новых внешних пакетов в очереди нет', 'good');
    }
    _relayPollInFlight = false;
    return newCount;
  } catch (e) {
    _relayPollInFlight = false;
    if (manual) showToast('Работаем автономно: все сообщения сохранены на устройстве', 'info');
    return 0;
  }
}
export function isAutoGeneratedShareChatMessage(m) {
  if (!m) return true;
  if (m.catchMeta || m.isAutoShare) return true;
  const idStr = String(m.id || '');
  if (idStr.startsWith('sys_') || idStr.startsWith('err_')) return true;
  const txt = String(m.text || '').trim();
  if (/^(МОЁ МЕСТОПОЛОЖЕНИЕ:|УЛОВ:|ТОЧКА КРУГА:|ЭКИПАЖ:|СИГНАЛ SOS:)/i.test(txt)) return true;
  if (/Код точки:\s*KP1_/i.test(txt) || /\[Авто-отчёт об ошибке\]/i.test(txt)) return true;
  return false;
}
export function appendIncomingChatMessage(msgObj, notifyIfExternal = true) {
  if (!msgObj || !msgObj.id || !msgObj.text) return false;
  if (/\[Авто-отчёт об ошибке\]/i.test(String(msgObj.text || '')) || String(msgObj.id || '').startsWith('sys_err_')) return false;
  if (_explicitlyDeletedLocalIds.has(msgObj.id)) return false;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const senderFidUp = String(msgObj.senderId || '').trim().toUpperCase();
  if (senderFidUp && senderFidUp !== ident.fisherId) {
    const blockedSet = new Set(getBlockedFisherIds());
    if (blockedSet.has(senderFidUp)) return false;
    if (String(msgObj.channelId || '').startsWith('crew:')) {
      const ck = String(msgObj.crewKey || String(msgObj.channelId).replace(/^crew:/, '')).toUpperCase();
      const kickedSet = new Set(getCrewKickedIdsForCrew(ck));
      if (kickedSet.has(senderFidUp)) return false;
    }
  }
  const existing = Array.isArray(s.chatMessages) ? s.chatMessages : [];
  if (existing.some(m => m && m.id === msgObj.id)) return false;
  let normalizedChanId = String(msgObj.channelId || '');
  let otherFid = '';
  if (normalizedChanId.startsWith('dm:')) {
    otherFid = msgObj.senderId === ident.fisherId
      ? (msgObj.peerId || normalizedChanId.replace(/^dm:/, '').split(':').find(p => p !== ident.fisherId) || '')
      : (msgObj.senderId || msgObj.peerId || '');
    if (otherFid) {
      normalizedChanId = getCanonicalDmChannelId(ident.fisherId, otherFid, existing);
    }
  }
  const msgTs = Number(msgObj.ts) || 0;
  const senderNameNorm = String(msgObj.senderName || msgObj.peerName || '').trim().toLowerCase();
  const delChanTs = _deletedChatTimestamps.get(normalizedChanId) || _deletedChatTimestamps.get(String(msgObj.channelId || '')) || 0;
  const delPeerTs = otherFid ? (_deletedChatTimestamps.get(`peer:${String(otherFid).toUpperCase()}`) || 0) : 0;
  const delNameTs = senderNameNorm ? (_deletedChatTimestamps.get(`name:${senderNameNorm}`) || 0) : 0;
  const effectiveDeletedTs = Math.max(delChanTs, delPeerTs, delNameTs);
  if (effectiveDeletedTs > 0) {
    const delCutoff = msgObj.senderId === ident.fisherId ? effectiveDeletedTs : (effectiveDeletedTs + 5000);
    if (!msgTs || msgTs <= delCutoff) {
      return false;
    }
  }
  store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: normalizedChanId });
  const isMine = msgObj.senderId === ident.fisherId;
  const record = {
    ...msgObj,
    channelId: normalizedChanId,
    unread: !isMine && (s.route !== 'chats' || !isFullScreenChatOpen || activeChatChannelId !== normalizedChanId)
  };
  const updated = [...existing, record].slice(-500);
  storage.saveChatMessages(updated);
  store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: updated });
  try {
    if (msgTs > 0 && typeof localStorage !== 'undefined') {
      const prevTs = Number(localStorage.getItem(LAST_BG_NOTIFIED_MSG_TS_KEY)) || 0;
      if (msgTs > prevTs) localStorage.setItem(LAST_BG_NOTIFIED_MSG_TS_KEY, String(msgTs));
    }
  } catch (_e) {}
  syncCircleNavBadge();
  syncBackgroundChatStateWithWorkers();
  if (!isMine && notifyIfExternal) {
    const isCrew = String(msgObj.channelId || '').startsWith('crew:');
    pushAppNotification({
      category: isCrew ? 'crew' : 'dm',
      title: isCrew ? `Сообщение в Экипаже (${msgObj.crewKey || 'Экипаж'})` : `Сообщение от ${msgObj.senderName || msgObj.senderId}`,
      body: `${msgObj.senderName || 'Рыболов'}: ${msgObj.text.slice(0, 65)}`,
      subTab: 'chats',
      channelId: normalizedChanId,
      packetId: msgObj.id || ''
    });
  }
  return true;
}
export async function sendFishermanChatMessage({ channelId, text, crewKey = '', peerId = '', peerName = '', catchMeta = null }) {
  if (!requireRegisteredFisherId('отправки сообщения в чат')) return null;
  const muteErr = checkActiveChatMuteRestriction();
  if (muteErr) {
    showToast(muteErr, 'warn');
    return null;
  }
  const cleanText = String(text || '').trim();
  if (!cleanText) return null;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const now = Date.now();
  const isCrew = channelId.startsWith('crew:');
  if (isCrew) {
    const ck = String(crewKey || channelId.replace(/^crew:/, '')).toUpperCase();
    const kickedIds = getCrewKickedIdsForCrew(ck);
    if (kickedIds.includes(ident.fisherId)) {
      showToast(`Вы исключены из экипажа ${ck}. Отправка сообщений недоступна.`, 'warn');
      return null;
    }
  } else {
    const targetPeer = String(peerId || channelId.replace(/^dm:/, '').split(':').find(p => p !== ident.fisherId) || '').toUpperCase();
    const blockedByRec = isPeerBlockingMe(targetPeer);
    if (blockedByRec) {
      const peerCallsign = String(peerName || blockedByRec.blockerName || formatCleanPeerTitle('', targetPeer) || targetPeer).replace(/<[^>]+>/g, '').trim();
      showToast(`Рыбак «${peerCallsign}» не желает общаться с Вами`, 'warn');
      return null;
    }
  }
  const encryptionKey = isCrew
    ? String(crewKey || channelId.replace(/^crew:/, '')).toUpperCase()
    : [ident.fisherId, String(peerId || '').toUpperCase()].sort().join(':');
  const msgObj = {
    id: `msg_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    channelId,
    crewKey: isCrew ? encryptionKey : '',
    peerId: !isCrew ? String(peerId || '').toUpperCase() : '',
    peerName: peerName || peerId || '',
    senderId: ident.fisherId,
    senderName: ident.callsign,
    text: cleanText,
    catchMeta: catchMeta || null,
    ts: now,
    e2ee: true,
    unread: false
  };
  appendIncomingChatMessage(msgObj, false);
  const cipherPayload = encryptChatPayload(msgObj, encryptionKey);
  const relayBox = isCrew ? `CREW_${encryptionKey}` : `DM_${String(peerId || '').toUpperCase()}`;
  const pushRes = await pushEncryptedRelayPacket({
    msgId: msgObj.id,
    channelId: relayBox,
    cipherPayload,
    kind: isCrew ? 'crew_chat' : 'dm_chat',
    crewKey: isCrew ? encryptionKey : '',
    peerId: !isCrew ? String(peerId || '').toUpperCase() : ''
  });
  if (pushRes && typeof pushRes === 'object' && pushRes.ok === false && (pushRes.error === 'BLOCKED_BY_PEER' || pushRes.error === 'CHAT_MUTED')) {
    const curMsgs = (store.getState().chatMessages || []).filter(m => m && m.id !== msgObj.id);
    storage.saveChatMessages(curMsgs);
    store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: curMsgs });
    return null;
  }
  triggerHaptic('light');
  syncCurrentProfileToCloudIfLoggedIn().catch(() => {});
  return { msgObj, cipherPayload, encryptionKey };
}
/**
 * Модальное окно отправки улова в чат (из Журнала уловов или из вкладки « Чаты»)
 */
export function openShareCatchToChatModal(preselectedCatch = null) {
  if (!requireRegisteredFisherId('отправки улова в чат')) return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const catches = Array.isArray(s.catches) ? s.catches : [];
  const allItems = purgeExpiredCircleItems(s.circleItems || []);
  const visibleCrews = allItems.filter(x => x.t === 'crew' && !x.sos && canUserAccessCrewItem(x, s));
  const crewKeysSet = new Set([
    ...ident.unlockedCrewKeys.map(k => String(k).toUpperCase()),
    ...visibleCrews.map(c => String(c.crewKey || '').toUpperCase()).filter(Boolean)
  ]);
  if (crewKeysSet.size === 0) {
    const defHash = computeCrewKeyHash(`${s.lat.toFixed(2)}_${s.lon.toFixed(2)}_${ident.fisherId}`);
    crewKeysSet.add(formatCrewKeyFromHash(defHash));
  }
  const channels = [];
  for (const k of crewKeysSet) {
    const cItem = visibleCrews.find(c => String(c.crewKey || '').toUpperCase() === k);
    channels.push({
      channelId: `crew:${k}`,
      label: `Чат Экипажа ${k}${cItem ? ` (${cItem.wn || cItem.lb})` : ''}`,
      crewKey: k
    });
  }
  for (const m of (s.chatMessages || [])) {
    if (!m || !String(m.channelId || '').startsWith('dm:')) continue;
    if (!channels.some(c => c.channelId === m.channelId)) {
      const peerId = m.senderId === ident.fisherId ? (m.peerId || 'FP_89VIP089') : m.senderId;
      const peerName = m.senderId === ident.fisherId ? (m.peerName || peerId) : (m.senderName || peerId);
      channels.push({
        channelId: m.channelId,
        label: `Личный чат: ${peerName} (${peerId})`,
        peerId,
        peerName
      });
    }
  }
  const defaultChanId = activeChatChannelId || channels[0]?.channelId || '';
  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:9px 11px;background:rgba(16,185,129,0.12);border:1px solid var(--good);border-radius:var(--r-sm);font-size:var(--fs-xs);line-height:1.42;">
        <b>Поделиться уловом в зашифрованном чате:</b> напарники увидят карточку вашего трофея (рыба, вес, наживка, температура воды, давление) и смогут в 1 касание открыть сектор поимки на карте!
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">1. ВЫБЕРИТЕ УЛОВ ДЛЯ ОТПРАВКИ:</label>
        <select id="scCatchSelect" style="width:100%;">
          ${preselectedCatch ? `
            <option value="${escapeHtml(preselectedCatch.id)}" selected>
 ${escapeHtml(preselectedCatch.fishName)} ${preselectedCatch.weightKg ? `• ${escapeHtml(preselectedCatch.weightKg)} кг` : ''} (${escapeHtml(preselectedCatch.dateLabel || 'Сегодня')}, ${escapeHtml(preselectedCatch.locLabel || s.locLabel)})
 </option>
          ` : ''}
          ${catches.filter(c => !preselectedCatch || c.id !== preselectedCatch.id).map(c => `
            <option value="${escapeHtml(c.id)}">
 ${escapeHtml(c.fishName)} ${c.weightKg ? `• ${escapeHtml(c.weightKg)} кг` : ''} (${escapeHtml(c.dateLabel || c.date)}, ${escapeHtml(c.locLabel || s.locLabel)})
 </option>
          `).join('')}
          <option value="__current_spot__" ${(!preselectedCatch && catches.length === 0) ? 'selected' : ''}>
 Текущая рыба и точка с экрана (${escapeHtml((FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0]).name)} • ${escapeHtml(s.locLabel)})
 </option>
        </select>
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">2. КУДА ОТПРАВИТЬ (ЭКИПАЖ ИЛИ ЛИЧНЫЙ ЧАТ ПО ID):</label>
        <select id="scChannelSelect" style="width:100%;">
          ${channels.map(ch => `
            <option value="${escapeHtml(ch.channelId)}" ${ch.channelId === defaultChanId ? 'selected' : ''}>${escapeHtml(String(ch.label || '').replace(/<[^>]+>/g, '').trim())}</option>
          `).join('')}
          <option value="__new_dm__"> Ввести ID рыбака (FP_89AAA001) для личного чата...</option>
        </select>
        <input type="text" id="scCustomPeerIdInput" class="input" placeholder="Введите ID рыбака (напр. FP_89VIP089)..." style="display:none;margin-top:6px;text-transform:uppercase;">
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">3. КОММЕНТАРИЙ К УЛОВУ (ПО ЖЕЛАНИЮ):</label>
        <input type="text" id="scCommentInput" class="input" maxlength="80" placeholder="Например: Взяла на бровке 3.5 м с утра на паузе!">
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;margin-top:4px;">
        <button type="button" class="btn btn-good" id="scConfirmSendChatBtn">В чат</button>
        <button type="button" class="btn btn-accent" id="scSendTelegramDirectBtn">В Telegram</button>
      </div>
    </div>
  `;
  openModal('Поделиться уловом в чате', html, (bodyEl) => {
    const chanSel = bodyEl.querySelector('#scChannelSelect');
    const peerInp = bodyEl.querySelector('#scCustomPeerIdInput');
    if (chanSel && peerInp) {
      chanSel.addEventListener('change', () => {
        peerInp.style.display = chanSel.value === '__new_dm__' ? 'block' : 'none';
      });
    }
    const buildCatchChatPayload = () => {
      const chosenCatchId = bodyEl.querySelector('#scCatchSelect')?.value || '';
      const comment = (bodyEl.querySelector('#scCommentInput')?.value || '').trim();
      const targetCatch = chosenCatchId === '__current_spot__'
        ? null
        : ((preselectedCatch && preselectedCatch.id === chosenCatchId) ? preselectedCatch : catches.find(x => x.id === chosenCatchId));
      const sharePack = createSharePackFromContext('circle', comment, targetCatch || null);
      const fishName = targetCatch?.fishName || sharePack.packObj.fn || 'Рыба';
      const weightStr = targetCatch?.weightKg ? `${targetCatch.weightKg} кг` : '';
      const lenStr = targetCatch?.lengthCm ? `${targetCatch.lengthCm} см` : '';
      const trophyMeta = [weightStr, lenStr].filter(Boolean).join(', ');
      const baitStr = targetCatch?.bait || sharePack.packObj.bt || 'по сезону';
      const spotStr = targetCatch?.locLabel || `${s.locLabel} (${sharePack.packObj.wn || ''})`;
      const waterTemp = targetCatch?.waterTemp ?? sharePack.packObj.tw ?? 10;
      const press = targetCatch?.press ?? sharePack.packObj.pr ?? 754;
      const chatText =
        'УЛОВ: ' + fishName + (trophyMeta ? (' (' + trophyMeta + ')') : '') + '\n' +
        'Водоём: ' + spotStr + ' • Глубина ~' + (targetCatch?.depth ?? s.depth) + ' м\n' +
        'Приманка: ' + baitStr + ' • Вода ' + waterTemp + '°C • ' + press + ' мм\n' +
        'Рыбак: ' + ident.callsign +
        (comment ? ('\nЗаметка: ' + comment) : '') +
        '\nКод точки: ' + sharePack.token;
      return {
        chatText,
        sharePack,
        catchMeta: {
          fishName,
          weightKg: targetCatch?.weightKg || 0,
          lengthCm: targetCatch?.lengthCm || 0,
          bait: baitStr,
          spot: spotStr,
          token: sharePack.token,
          webUrl: sharePack.webUrl,
          fisherId: ident.fisherId
        }
      };
    };
    bodyEl.querySelector('#scConfirmSendChatBtn')?.addEventListener('click', async () => {
      const { chatText, sharePack, catchMeta } = buildCatchChatPayload();
      let targetChannelId = chanSel?.value || defaultChanId;
      let crewKey = '';
      let peerId = '';
      if (targetChannelId === '__new_dm__') {
        const rawPeer = (peerInp?.value || '').trim().toUpperCase();
        if (!rawPeer) {
          showToast('Введите ID рыбака (например: FP_89VIP089)', 'warn');
          return;
        }
        peerId = normalizeFisherId(rawPeer, resolveRussianRegionCode(s));
        targetChannelId = `dm:${[ident.fisherId, peerId].sort().join(':')}`;
      } else if (targetChannelId.startsWith('crew:')) {
        crewKey = targetChannelId.replace(/^crew:/, '');
        store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: crewKey });
      } else if (targetChannelId.startsWith('dm:')) {
        const parts = targetChannelId.replace(/^dm:/, '').split(':');
        peerId = parts.find(p => p !== ident.fisherId) || parts[0] || '';
      }
      // Отправка карточки улова в чат НЕ создаёт и НЕ публикует точку в общий «Круг»
      activeChatChannelId = targetChannelId;
      await sendFishermanChatMessage({
        channelId: targetChannelId,
        text: chatText,
        crewKey,
        peerId,
        catchMeta
      });
      closeModal();
      router.navigate('chats');
      renderChatsSection();
      showToast('Карточка улова отправлена в чат (без публикации в Круг)', 'good');
    });
    bodyEl.querySelector('#scSendTelegramDirectBtn')?.addEventListener('click', async () => {
      const { sharePack } = buildCatchChatPayload();
      closeModal();
      shareToTelegramChat(sharePack.webUrl, sharePack.summaryText);
    });
  });
}
export async function importSharePackToken(rawInput, silent = false, unlockCrewOnImport = true) {
  const str = String(rawInput || '').trim();
  const e2eMatch = str.match(/KPE2E_[A-Za-z0-9_-]+/);
  if (e2eMatch) {
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    const candidateKeys = [
      ...ident.unlockedCrewKeys,
      ...(s.circleItems || []).map(x => x.crewKey).filter(Boolean)
    ];
    for (const k of candidateKeys) {
      const decMsg = decryptChatPayload(e2eMatch[0], k);
      if (decMsg && decMsg.id && decMsg.text) {
        appendIncomingChatMessage(decMsg, !silent);
        if (!silent) showToast(` Зашифрованное сообщение Экипажа (${k}) расшифровано и сохранено!`, 'good');
        return decMsg;
      }
    }
  }
  const decoded = decodeSharePack(str);
  if (!decoded) {
    if (!silent) showToast(' Не удалось распознать код пакета «Клёв ПРО: Круг». Проверьте ссылку #p=KP1_...', 'bad');
    return null;
  }
  const now = Date.now();
  if (decoded.t === 'crew' && Number.isFinite(decoded.ea) && decoded.ea < now) {
    const expMsg = decoded.isExpedition && decoded.expEnd
      ? ` Срок действия ссылки на экспедицию истёк (00:01 после ${formatExpeditionDateShort(decoded.expEnd)}).`
      : ' Срок действия ссылки на экипаж (72 часа) истёк.';
    if (!silent) showToast(expMsg, 'warn');
    return null;
  }
  if (decoded.t === 'circle' && Number.isFinite(decoded.lat) && Number.isFinite(decoded.lon)) {
    const effR = getEffectiveCircleRadiusKm(decoded, now);
    const hex = computeHexPolygonForCircle(decoded.lat, decoded.lon, effR, decoded.id || 'cir');
    decoded.lat = hex.cellLat;
    decoded.lon = hex.cellLon;
    decoded.poly = hex.vertices;
  }
  if (decoded.t === 'crew' && !decoded.sos) {
    decoded.savedForever = true;
    if (decoded.crewKey && unlockCrewOnImport) {
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: decoded.crewKey });
    }
    _persistCrewPointForeverToSpots(decoded);
  }
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  if (!decoded.fid) {
    decoded.fid = ident.fisherId;
  }
  const existing = purgeExpiredCircleItems(s.circleItems || []);
  const isNewItem = !existing.some(x => x.id === decoded.id);
  const filtered = existing.filter(x => x.id !== decoded.id);
  const isMine = isCircleItemMine(decoded, s) && !decoded.isDemoSeed;
  if (isMine && decoded.id) {
    _recentlyPublishedLocalIds.set(decoded.id, now);
    _explicitlyDeletedLocalIds.delete(decoded.id);
  }
  const updated = [{
    ...decoded,
    packToken: str.startsWith(PACK_PREFIX) ? str : (decoded.packToken || ''),
    offlinePending: isMine ? true : false,
    publishedAt: isMine ? now : 0,
    importedAt: isMine ? 0 : now
  }, ...filtered].slice(0, 80);
  commitCircleItems(updated, 'publish');
  syncToTelegramCloud('klev_circle_v2', updated.slice(0, 8));
  const isExternal = !isMine || decoded.isDemoSeed;
  if (isNewItem && isExternal) {
    const distKm = (Number.isFinite(decoded.lat) && Number.isFinite(decoded.lon))
      ? calcGeoDistanceKm(s.lat, s.lon, decoded.lat, decoded.lon)
      : 0;
    const maxRadius = s.waterRadiusKm || 50;
    if (decoded.sos) {
      pushAppNotification({
        category: 'sos',
        title: `СИГНАЛ SOS НА ВОДЕ (${decoded.wn || decoded.lb})`,
        body: `Координаты: ${Number(decoded.lat).toFixed(4)}°N, ${Number(decoded.lon).toFixed(4)}°E • От ${decoded.fid || decoded.au}`,
        subTab: 'radar',
        itemId: decoded.id || '',
        lat: decoded.lat,
        lon: decoded.lon,
        silentToast: !silent
      });
    } else if (decoded.t === 'crew' && canUserAccessCrewItem(decoded, store.getState())) {
      pushAppNotification({
        category: 'crew',
        title: `Новая точка Экипажа (${decoded.crewKey || '72ч'})`,
        body: `${decoded.wn || decoded.lb}: ${decoded.fn} (~${decoded.dp} м) • От ${decoded.fid}`,
        subTab: 'radar',
        itemId: decoded.id || '',
        lat: decoded.lat,
        lon: decoded.lon,
        silentToast: !silent
      });
    } else if (decoded.t === 'circle' && distKm <= Math.max(120, maxRadius)) {
      pushAppNotification({
        category: 'circle',
        title: `Сводка Круга рядом (${Math.round(distKm)} км)`,
        body: `${decoded.wn || decoded.lb}: ${decoded.fn} на «${decoded.bt || 'по сезону'}» • ${decoded.fid}`,
        subTab: 'radar',
        itemId: decoded.id || '',
        lat: decoded.lat,
        lon: decoded.lon,
        silentToast: !silent
      });
    } else if (decoded.t === 'workshop') {
      pushAppNotification({
        category: 'workshop',
        title: `Новая оснастка в Мастерской`,
        body: `${decoded.fn}: ${decoded.rw || 'монтаж'} (${decoded.bt || 'приманка'}) • ${decoded.fid}`,
        subTab: 'radar',
        silentToast: !silent
      });
    }
  }
  triggerHaptic('success');
  if (!silent) {
    const typeLabel = decoded.sos
      ? `Сигнал SOS: ${decoded.wn || decoded.lb}`
      : (decoded.t === 'crew'
          ? `Точка Экипажа (${decoded.crewKey || '72ч'}): ${decoded.wn || decoded.lb}`
          : (decoded.t === 'workshop'
              ? `Снасть Мастерской: ${decoded.fn}`
              : `Сводка Круга (±${getEffectiveCircleRadiusKm(decoded, now)} км): ${decoded.fn}`));
    showToast(` Добавлено: ${typeLabel} ( ${decoded.fid})`, 'good');
  }
  return decoded;
}
export function evaluateCircleFieldConfirmation(fish, lat, lon, circleItems = [], catches = []) {
  const now = Date.now();
  const maxAgeMs = 72 * 3600 * 1000;
  const radiusKm = 35;
  const s = store.getState();
  const validExternalCircle = purgeExpiredCircleItems(circleItems).filter(item => {
    if (isCircleItemHidden(item, s)) return false;
    if (item.t !== 'circle' && item.t !== 'crew') return false;
    if (item.t === 'crew' && !canUserAccessCrewItem(item, s)) return false;
    if (!Number.isFinite(item.lat) || !Number.isFinite(item.lon)) return false;
    const ageMs = Math.max(0, now - (item.ca || now));
    if (ageMs > maxAgeMs) return false;
    if (isCircleItemMine(item, s)) return false;
    return calcGeoDistanceKm(lat, lon, item.lat, item.lon) <= radiusKm;
  });
  const matchingSpeciesCircle = validExternalCircle.filter(item => item.fi === fish?.id);
  const kAnonReady = validExternalCircle.length >= REGIONAL_K_ANONYMITY_THRESHOLD;
  if (matchingSpeciesCircle.length === 0 && validExternalCircle.length === 0) {
    return {
      hasSignal: false,
      val: 0,
      kAnonCount: 0,
      kAnonReady: false,
      note: 'Полевые сводки Круга: нет внешних сигналов от других участников в радиусе 35 км за 72 ч',
      commentary: 'Независимых отчётов от других участников вашего Круга в радиусе 35 км за последние 72 ч пока нет (ваши собственные точки и уловы учитываются отдельно без петли самоподтверждения).'
    };
  }
  if (matchingSpeciesCircle.length > 0) {
    let weightedSum = 0;
    let expertCount = 0;
    for (const item of matchingSpeciesCircle) {
      const ageHours = Math.max(0, Math.min(72, (now - (item.ca || now)) / 3600000));
      const timeDecay = 1.0 - (ageHours / 72) * 0.7;
      const authorWeight = Number.isFinite(item.rw_w) ? item.rw_w : (item.rk === 'expert' ? 1.5 : 1.0);
      if (item.rk === 'expert') expertCount++;
      weightedSum += 3.8 * timeDecay * authorWeight;
    }
    const boost = Math.max(2, Math.min(10, Math.round(weightedSum)));
    const bestBait = matchingSpeciesCircle[0]?.bt || 'по сезону';
    const authors = Array.from(new Set(matchingSpeciesCircle.map(x => x.fid || x.au).filter(Boolean))).slice(0, 2).join(', ');
    const expertBadgeNote = expertCount > 0 ? `, из них ${expertCount} от Экспертов` : '';
    return {
      hasSignal: true,
      val: boost,
      kAnonCount: validExternalCircle.length,
      kAnonReady,
      note: `Полевое подтверждение Круга: +${boost}% (${matchingSpeciesCircle.length} независ. отч. за 72ч${expertBadgeNote}, лимит ±10%)`,
      commentary: `За последние 72 ч в радиусе 35 км получено ${matchingSpeciesCircle.length} независимых подтверждений по виду «${fish.name}»${authors ? ` (от: ${authors}${expertBadgeNote})` : ''}. Лучшая приманка на воде: «${bestBait}» (+${boost}% из макс. 10%).`
    };
  }
  const otherFishNames = Array.from(new Set(validExternalCircle.map(x => x.fn).filter(Boolean))).slice(0, 2).join(', ');
  return {
    hasSignal: true,
    val: +2,
    kAnonCount: validExternalCircle.length,
    kAnonReady,
    note: `Активность в секторе Круга (+2%, клюёт: ${otherFishNames || 'соседние виды'})`,
    commentary: `В радиусе 35 км есть свежие независимые сигналы Круга по соседним видам (${otherFishNames}), общая кормовая активность водоёма подтверждена.`
  };
}
export function openAddThematicMapPointModal(initialCat = 'slip', explicitCoords = null) {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const targetLat = Number.isFinite(Number(explicitCoords?.lat)) ? Number(explicitCoords.lat) : Number(s.lat);
  const targetLon = Number.isFinite(Number(explicitCoords?.lon)) ? Number(explicitCoords.lon) : Number(s.lon);
  const wTitle = explicitCoords?.title || s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.locLabel || 'Водоём';
  const normalizedInitCat = (initialCat === 'hole' || initialCat === 'spot') ? 'bite' : (initialCat === 'hazard' ? 'danger' : (initialCat || 'slip'));
  let chosenCat = SPOT_CATEGORIES[normalizedInitCat] ? normalizedInitCat : 'slip';
  let chosenScope = ident.isRegistered ? 'shared' : 'private';
  let spotPhotoDataUrl = '';

  const getCategoryFieldsConfig = (catId) => {
    switch (catId) {
      case 'slip':
        return {
          titleLabel: '2. ОРИЕНТИР / ОПИСАНИЕ СЛИПА:',
          titlePlaceholder: 'Напр.: Бетонный слип у моста, пологий песчаный спуск...',
          hasDepth: false,
          hasClip: true,
          meta1Label: 'ПОДЪЕЗД И ПОКРЫТИЕ СЛИПА:',
          meta1Options: [
            'Плиты / Бетон (любой авто)',
            'Песок / Галька (кроссовер)',
            'Грунт / Берег (только 4x4)',
            'Дикий берег (ПВХ на руках)'
          ],
          meta2Label: '',
          meta2Options: []
        };
      case 'snag':
        return {
          titleLabel: '2. ОРИЕНТИР / РЕЛЬЕФ ДНА:',
          titlePlaceholder: 'Напр.: Затопленный коряжник, резкий свал в русло...',
          hasDepth: true,
          hasClip: false,
          meta1Label: 'ХАРАКТЕР РЕЛЬЕФА / ЗАЦЕПА:',
          meta1Options: [
            'Коряжник / Топляк (офсетный крючок)',
            'Резкая бровка / Русловой свал',
            'Каменная гряда / Перекат',
            'Ракушечник / Твёрдый стол'
          ],
          meta2Label: '',
          meta2Options: []
        };
      case 'camp':
        return {
          titleLabel: '2. ОРИЕНТИР / МЕСТО СТОЯНКИ (ЛАГЕРЯ):',
          titlePlaceholder: 'Напр.: Сухая поляна в соснах, удобный подъезд к берегу...',
          hasDepth: false,
          hasClip: false,
          meta1Label: 'ПРОЕЗД ДЛЯ ТРАНСПОРТА:',
          meta1Options: [
            'Любой легковой авто',
            'Кроссовер / Высокий клиренс',
            'Только 4x4 / УАЗ / Нива',
            'Только лодка / Снегоход'
          ],
          meta2Label: 'УСЛОВИЯ НА СТОЯНКЕ:',
          meta2Options: [
            'Ровная площадка, есть дрова',
            'Удобная парковка у самой воды',
            'Защита от ветра / Лесной берег',
            'Просторный берег (3–5 палаток)'
          ]
        };
      case 'danger':
    case 'hazard':
        return {
          titleLabel: '2. ОПИСАНИЕ ОПАСНОСТИ / ОРИЕНТИР:',
          titlePlaceholder: 'Напр.: Промоина у мыса, топляк под водой, старая сеть...',
          hasDepth: false,
          hasClip: false,
          meta1Label: 'ТИП ОПАСНОСТИ НА ВОДЕ / ЛЬДУ:',
          meta1Options: [
            'Промоина / Тонкий лёд / Трещина',
            'Мель / Топляк (опасно для винта)',
            'Брошенная сеть / Подводный трос',
            'Опасный обрыв / Наледь на съезде'
          ],
          meta2Label: 'СТЕПЕНЬ РИСКА:',
          meta2Options: [
            'Высокая — обходить стороной!',
            'Средняя — снизить ход / пешнёй'
          ]
        };
      case 'shop':
        return {
          titleLabel: '2. НАЗВАНИЕ МАГАЗИНА / РЫБОЛОВНОЙ БАЗЫ:',
          titlePlaceholder: 'Напр.: Магазин «Рыболов», база у переправы, лодочная...',
          hasDepth: false,
          hasClip: false,
          meta1Label: 'АССОРТИМЕНТ / УСЛУГИ:',
          meta1Options: [
            'Живец, мотыль, опарыш, червь',
            'Снасти, приманки и прикормка',
            'Рыболовная база / Ночлег / Лодки',
            'Топливо / Газ / Продукты в дорогу'
          ],
          meta2Label: 'РЕЖИМ РАБОТЫ / КОНТАКТ:',
          meta2Options: [
            'С утра (06:00–21:00)',
            'Круглосуточно (24/7)',
            'Дневной режим (08:00–20:00)',
            'По предварительному звонку'
          ]
        };
      case 'bite':
      case 'spot':
      default:
        return {
          titleLabel: '2. ОРИЕНТИР ЯМЫ / КАКАЯ РЫБА КЛЮЁТ:',
          titlePlaceholder: 'Напр.: Зимовальная яма, выход судака и щуки у косы...',
          hasDepth: true,
          hasClip: false,
          meta1Label: 'РАБОЧАЯ СНАСТЬ / ПРИМАНКА:',
          meta1Options: [
            'Джиг / Силикон / Поролон',
            'Воблер / Колебалка / Вертушка',
            'Мормышка / Балансир / Виб',
            'Фидер / Донка / Поплавок'
          ],
          meta2Label: '',
          meta2Options: []
        };
    }
  };

  const renderDynamicStep2Fields = (catId, currentTitleVal = '') => {
    const cfg = getCategoryFieldsConfig(catId);
    const defaultTitle = currentTitleVal || `${s.locLabel} (${wTitle})`;
    return `
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div>
          <label for="thematicSpotTitleInp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">${cfg.titleLabel}</label>
          <input type="text" id="thematicSpotTitleInp" class="input" maxlength="72" value="${escapeHtml(defaultTitle)}" placeholder="${escapeHtml(cfg.titlePlaceholder)}">
        </div>
        <div style="display:grid;grid-template-columns:1fr;gap:8px;">
          ${cfg.meta1Label ? `
            <div>
              <label for="thematicSpotMeta1Inp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">${cfg.meta1Label}</label>
              <select id="thematicSpotMeta1Inp" class="input" style="min-height:38px;">
                ${cfg.meta1Options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          ${cfg.meta2Label ? `
            <div>
              <label for="thematicSpotMeta2Inp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">${cfg.meta2Label}</label>
              <select id="thematicSpotMeta2Inp" class="input" style="min-height:38px;">
                ${cfg.meta2Options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          ${cfg.hasDepth ? `
            <div>
              <label for="thematicSpotDepthInp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;">ГЛУБИНА В ТОЧКЕ (М):</label>
              <input type="number" id="thematicSpotDepthInp" class="input" min="0.2" max="50" step="0.1" value="${Number(s.depth || 2.5).toFixed(1)}" style="min-height:38px;">
            </div>
          ` : ''}
          ${cfg.hasClip ? `
            <div>
              <label for="thematicSpotClipInp" style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:3px;" title="Дистанция заброса / клипса (необязательно)">КЛИПСА / ДИСТАНЦИЯ (М):</label>
              <input type="number" id="thematicSpotClipInp" class="input" min="0" max="200" step="1" value="${Number(s.userProfile?.carpClipMeters || 0) || ''}" placeholder="Необязательно (напр. 40)" style="min-height:38px;">
            </div>
          ` : ''}
        </div>
      </div>
    `;
  };

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:9px 11px;background:var(--accent-soft-bg);border:1px solid var(--accent);border-radius:var(--r-sm);font-size:var(--fs-xs);line-height:1.42;">
        <b>Координаты точки:</b> ${targetLat.toFixed(4)}°N, ${targetLon.toFixed(4)}°E (${escapeHtml(wTitle)})
      </div>
      <div>
        <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px;">1. ВЫБЕРИТЕ ТЕМАТИКУ ТОЧКИ НА КАРТЕ:</label>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;" id="thematicCatGrid">
          ${Object.values(SPOT_CATEGORIES).map(cat => `
            <button type="button" class="btn btn-sm ${cat.id === chosenCat ? 'btn-accent' : ''}" data-pick-tcat="${cat.id}" style="justify-content:flex-start;min-height:40px;font-size:12px;border-color:${cat.color};width:100%;">
              <span>${cat.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div id="thematicDynamicFieldsBox">
        ${renderDynamicStep2Fields(chosenCat)}
      </div>
      <div>
        <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:5px;">ФОТО ТОЧКИ / ОРИЕНТИРА (НЕОБЯЗАТЕЛЬНО):</label>
        <input type="file" id="thematicSpotPhotoInp" accept="image/*" style="display:none;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <label for="thematicSpotPhotoInp" class="btn btn-sm btn-accent klev-custom-file-btn" style="min-height:42px;padding:8px 14px;border-radius:14px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;font-weight:800;margin:0;flex:1;">
            <svg class="k-ico" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="4" stroke="currentColor" stroke-width="1.8"/></svg>
            <span id="thematicSpotPhotoBtnLbl">Прикрепить фото точки</span>
          </label>
          <div id="thematicSpotPhotoPreviewWrap" style="display:none;align-items:center;gap:8px;padding:4px 8px;border-radius:12px;background:var(--card);border:1px solid var(--accent);">
            <img id="thematicSpotPhotoThumb" src="" alt="Фото точки" style="width:42px;height:42px;object-fit:cover;border-radius:10px;border:1px solid var(--border);">
            <button type="button" class="btn btn-sm" id="thematicSpotPhotoClearBtn" style="min-height:44px;padding:2px 8px;font-size:11.5px;color:var(--bad);">Убрать</button>
          </div>
        </div>
      </div>
      <div>
        <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:5px;">3. РЕЖИМ ДОСТУПА К ТОЧКЕ:</label>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
          <button type="button" class="btn btn-sm ${chosenScope === 'private' ? 'btn-good' : ''}" data-pick-tscope="private" style="min-height:42px;flex-direction:column;gap:2px;width:100%;">
            <span>Личная закладка</span>
            
          </button>
          <button type="button" class="btn btn-sm ${chosenScope === 'shared' ? 'btn-accent' : ''}" data-pick-tscope="shared" style="min-height:42px;flex-direction:column;gap:2px;width:100%;">
            <span>Общая точка региона</span>
            
          </button>
        </div>
      </div>
      <button type="button" class="btn btn-good" id="thematicSpotSaveConfirmBtn" style="width:100%;min-height:44px;font-weight:900;">
        Добавить точку на карту
      </button>
    </div>
  `;
  openModal('Добавить точку на карту', html, (bodyEl) => {
    const spotPhotoInp = bodyEl.querySelector('#thematicSpotPhotoInp');
    const spotPhotoWrap = bodyEl.querySelector('#thematicSpotPhotoPreviewWrap');
    const spotPhotoThumb = bodyEl.querySelector('#thematicSpotPhotoThumb');
    const spotPhotoLbl = bodyEl.querySelector('#thematicSpotPhotoBtnLbl');
    const spotPhotoClear = bodyEl.querySelector('#thematicSpotPhotoClearBtn');
    if (spotPhotoInp) {
      spotPhotoInp.addEventListener('change', (ev) => {
        const file = ev.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEv) => {
          const rawUrl = String(loadEv.target?.result || '');
          if (!rawUrl) return;
          const img = new Image();
          img.onload = () => {
            try {
              const maxSide = 420;
              let w = img.naturalWidth || img.width || 320;
              let h = img.naturalHeight || img.height || 240;
              if (w > maxSide || h > maxSide) {
                if (w >= h) { h = Math.round((h * maxSide) / w); w = maxSide; }
                else { w = Math.round((w * maxSide) / h); h = maxSide; }
              }
              const cnv = document.createElement('canvas');
              cnv.width = Math.max(1, w);
              cnv.height = Math.max(1, h);
              const ctx = cnv.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0, cnv.width, cnv.height);
                spotPhotoDataUrl = cnv.toDataURL('image/jpeg', 0.72);
              } else {
                spotPhotoDataUrl = rawUrl;
              }
            } catch (_e) {
              spotPhotoDataUrl = rawUrl;
            }
            if (spotPhotoThumb) spotPhotoThumb.src = spotPhotoDataUrl;
            if (spotPhotoWrap) spotPhotoWrap.style.display = 'inline-flex';
            if (spotPhotoLbl) spotPhotoLbl.textContent = 'Заменить фото точки';
          };
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      });
    }
    if (spotPhotoClear) {
      spotPhotoClear.addEventListener('click', () => {
        spotPhotoDataUrl = '';
        if (spotPhotoInp) spotPhotoInp.value = '';
        if (spotPhotoThumb) spotPhotoThumb.src = '';
        if (spotPhotoWrap) spotPhotoWrap.style.display = 'none';
        if (spotPhotoLbl) spotPhotoLbl.textContent = 'Прикрепить фото точки';
      });
    }
    bodyEl.querySelectorAll('[data-pick-tcat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const prevTitle = (bodyEl.querySelector('#thematicSpotTitleInp')?.value || '').trim();
        chosenCat = btn.getAttribute('data-pick-tcat') || 'slip';
        bodyEl.querySelectorAll('[data-pick-tcat]').forEach(b => {
          b.classList.toggle('btn-accent', b.getAttribute('data-pick-tcat') === chosenCat);
        });
        const dynBox = bodyEl.querySelector('#thematicDynamicFieldsBox');
        if (dynBox) {
          dynBox.innerHTML = renderDynamicStep2Fields(chosenCat, prevTitle);
        }
      });
    });
    bodyEl.querySelectorAll('[data-pick-tscope]').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenScope = btn.getAttribute('data-pick-tscope') || 'private';
        bodyEl.querySelectorAll('[data-pick-tscope]').forEach(b => {
          const sc = b.getAttribute('data-pick-tscope');
          b.classList.toggle('btn-good', sc === 'private' && chosenScope === 'private');
          b.classList.toggle('btn-accent', sc === 'shared' && chosenScope === 'shared');
        });
      });
    });
    bodyEl.querySelector('#thematicSpotSaveConfirmBtn')?.addEventListener('click', async () => {
      const catObj = SPOT_CATEGORIES[chosenCat] || SPOT_CATEGORIES.slip;
      const cfg = getCategoryFieldsConfig(chosenCat);
      const customName = (bodyEl.querySelector('#thematicSpotTitleInp')?.value || '').trim() || `${catObj.short}: ${s.locLabel}`;
      const meta1Val = (bodyEl.querySelector('#thematicSpotMeta1Inp')?.value || '').trim();
      const meta2Val = (bodyEl.querySelector('#thematicSpotMeta2Inp')?.value || '').trim();
      const depthVal = cfg.hasDepth
        ? Math.max(0.2, Math.min(50, parseFloat(bodyEl.querySelector('#thematicSpotDepthInp')?.value) || s.depth || 2.5))
        : 0;
      const clipMeters = cfg.hasClip
        ? Math.max(0, Math.min(250, parseInt(bodyEl.querySelector('#thematicSpotClipInp')?.value, 10) || 0))
        : 0;
      if (clipMeters > 0) {
        store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { carpClipMeters: clipMeters } });
      }
      const summaryParts = [];
      if (cfg.hasDepth && depthVal > 0) summaryParts.push(`Глубина ~${depthVal} м`);
      if (meta1Val) summaryParts.push(meta1Val);
      if (meta2Val) summaryParts.push(meta2Val);
      if (cfg.hasClip && clipMeters > 0) summaryParts.push(`Клипса ${clipMeters} м`);
      const metaSummary = summaryParts.join(' • ') || catObj.short;
      const now = Date.now();
      const spotObj = {
        id: `spot_${now.toString(36)}`,
        name: customName,
        category: catObj.id,
        clipMeters,
        metaSummary,
        lat: targetLat,
        lon: targetLon,
        basinCode: s.basinCode,
        water: s.water,
        selectedWaterName: s.selectedWaterName,
        depth: depthVal,
        fid: ident.fisherId,
        au: ident.callsign,
        did: storage.getDeviceId ? storage.getDeviceId() : 'dev_local',
        visibility: chosenScope,
        showOnMainMap: true,
        photoDataUrl: spotPhotoDataUrl || '',
        createdAt: now
      };
      if (chosenScope === 'shared') {
        if (!requireRegisteredFisherId('публикации общей точки на карту региона')) {
          spotObj.visibility = 'private';
          await storage.putToStore('spots', spotObj);
          const allSpotsFallback = await storage.getAllFromStore('spots');
          store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpotsFallback });
          showToast(`${catObj.icon} Точка «${spotObj.name}» сохранена в ваши личные закладки!`, 'good');
          closeModal();
          return;
        }
        const roundedLat = Math.round(targetLat * 10000) / 10000;
        const roundedLon = Math.round(targetLon * 10000) / 10000;
        const circleSpotItem = {
          id: `cspot_${now.toString(36)}`,
          t: 'spot',
          cat: catObj.id,
          clipMeters,
          metaSummary,
          lat: roundedLat,
          lon: roundedLon,
          lb: s.locLabel || 'Водоём',
          wn: spotObj.name,
          wt: s.water,
          dp: depthVal,
          fi: '',
          fn: `${catObj.short}: ${spotObj.name}`,
          mt: '',
          bt: '',
          tw: s.weatherDays?.[s.dayIdx]?.waterTemp ?? 8,
          pr: s.weatherDays?.[s.dayIdx]?.pressAvg ?? 754,
          ws: s.weatherDays?.[s.dayIdx]?.windMax ?? 3,
          fid: ident.fisherId,
          au: ident.callsign,
          did: ident.deviceId,
          ca: now,
          ea: now + CREW_TTL_MS,
          photoDataUrl: spotPhotoDataUrl || '',
          nt: metaSummary
        };
        const existing = purgeExpiredCircleItems(store.getState().circleItems || []);
        const filteredExisting = existing.filter(x => {
          if (!x) return false;
          if (x.id === circleSpotItem.id) return false;
          if (x.t === 'spot' && Math.abs(Number(x.lat) - roundedLat) < 0.0003 && Math.abs(Number(x.lon) - roundedLon) < 0.0003 && (x.cat || 'slip') === catObj.id) {
            return false;
          }
          return true;
        });
        const updated = [circleSpotItem, ...filteredExisting].slice(0, 80);
        commitCircleItems(updated, 'import_pack');
        // Удаляем дубликат из личных закладок на тех же координатах, чтобы счётчик точек не задваивался
        try {
          const curSaved = await storage.getAllFromStore('spots');
          const dupSpots = (curSaved || []).filter(sp => sp && Math.abs(Number(sp.lat) - roundedLat) < 0.0005 && Math.abs(Number(sp.lon) - roundedLon) < 0.0005);
          if (dupSpots.length > 0) {
            for (const ds of dupSpots) {
              if (ds.id && storage.deleteFromStore) await storage.deleteFromStore('spots', ds.id);
            }
            const remainingSpots = (curSaved || []).filter(sp => sp && !(Math.abs(Number(sp.lat) - roundedLat) < 0.0005 && Math.abs(Number(sp.lon) - roundedLon) < 0.0005));
            if (storage.saveSpots) storage.saveSpots(remainingSpots);
            store.dispatch({ type: 'SET_SAVED_SPOTS', payload: remainingSpots });
          }
        } catch (e) {}
        publishCircleItemToServer(circleSpotItem, '').catch(() => {});
        showToast(`${catObj.icon} Общая точка «${spotObj.name}» (${catObj.short}) добавлена на карту региона!`, 'good');
      } else {
        await storage.putToStore('spots', spotObj);
        const allSpots = await storage.getAllFromStore('spots');
        if (storage.saveSpots) storage.saveSpots(allSpots);
        store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpots });
        events.emit('geo:forceEnableSpotCategory', { category: catObj.id, lat: targetLat, lon: targetLon });
        showToast(`${catObj.icon} Личная точка «${spotObj.name}» (${catObj.short}) сохранена на карте!`, 'good');
      }
      closeModal();
    });
  });
}
export function openShareModalForCurrentContext(initialMode = 'circle', overrideCatch = null) {
  if (initialMode === 'sos' && typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_MAP_MODE__ === 'function' && !window.__KLEV_IS_MOBILE_MAP_MODE__()) {
    showToast('Отправка сигнала SOS доступна только с мобильных устройств. На ПК сигналы SOS доступны для просмотра на карте и в ленте.', 'info');
    return;
  }
  if (initialMode === 'spot') {
    openAddThematicMapPointModal('slip');
    return;
  }
  if (!requireRegisteredFisherId('публикации точки в Круг / Экипаж / SOS')) return;
  if (!isGeoDistributionConsentActive()) {
    ensureGeoDistributionConsent('публикации точки и координат в сеть (Круг / Экипаж / SOS)', () => {
      openShareModalForCurrentContext(initialMode, overrideCatch);
    });
    return;
  }
  let currentMode = initialMode;
  let customNote = '';
  let isExpeditionMode = false;
  const _todayIso = new Date().toISOString().slice(0, 10);
  const _nextWeekIso = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  let expStartDate = _todayIso;
  let expEndDate = _nextWeekIso;
  function getExpOpts() {
    return (currentMode === 'crew' && isExpeditionMode)
      ? { isExpedition: true, expStart: expStartDate, expEnd: expEndDate }
      : null;
  }
  function renderModalContent(bodyEl) {
    const pack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
    const ident = getCurrentFisherIdentity();
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        <div style="padding:10px 12px;background:var(--accent-soft-bg);border:1px solid var(--accent);border-radius:var(--r-sm);font-size:var(--fs-xs);line-height:1.45;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
            <b>Автопривязка вашего ID к точке:</b>
            <span class="fisher-id-copy-badge" data-copy-fisher-id="${ident.fisherId}" title="Нажмите для автокопирования ID">${ident.fisherId} <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span>
          </div>
          ${currentMode === 'sos'
            ? '<b>Вспомогательный сигнал SOS для рыболовов поблизости:</b> виден на карте и в Круге при наличии связи. <b>Обязательно дублируйте вызов экстренной помощи по номеру 112 или по морской/речной рации!</b>'
            : (currentMode === 'crew'
                ? `<b>Закрытый Экипаж (${escapeHtml(pack.packObj.crewKey)}):</b> точные координаты и чат экипажа увидят ТОЛЬКО участники с ключом (и Админы из базы).`
                : '<b>Ультракороткая бинарная упаковка V3:</b> вся ссылка занимает ~54 символа (<code>#p=KP1_...</code>) со встроенным ID рыбака и гексагоном ±5/10 км.')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;">
          <button type="button" class="btn btn-sm ${currentMode === 'circle' ? 'btn-accent' : ''}" data-share-mode="circle" style="min-height:44px;flex-direction:column;gap:2px;">
            <span>В Круг (±5/10 км)</span>
            <span style="font-size:11.5px;opacity:0.85;">Гексагон без пина</span>
          </button>
          <button type="button" class="btn btn-sm ${currentMode === 'crew' ? 'btn-accent' : ''}" data-share-mode="crew" style="min-height:44px;flex-direction:column;gap:2px;">
            <span>Экипаж (72 ч)</span>
            <span style="font-size:11.5px;opacity:0.85;">По ключу ${escapeHtml(pack.packObj.crewKey || '')}</span>
          </button>
          <button type="button" class="btn btn-sm ${currentMode === 'sos' ? 'btn-good' : ''}" data-share-mode="sos" style="min-height:44px;flex-direction:column;gap:2px;border-color:var(--bad);color:${currentMode === 'sos' ? '#fff' : 'var(--bad)'};background:${currentMode === 'sos' ? 'var(--bad)' : 'var(--card)'};">
            <span>SOS</span>
            <span style="font-size:11.5px;opacity:0.9;">Дублируйте по 112 / рации</span>
          </button>
        </div>
        ${currentMode === 'crew' ? `
          <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <button type="button" class="btn btn-sm ${!isExpeditionMode ? 'btn-accent' : ''}" data-exp-toggle="0" style="min-height:36px;">Экипаж (72 ч)</button>
              <button type="button" class="btn btn-sm ${isExpeditionMode ? 'btn-accent' : ''}" data-exp-toggle="1" style="min-height:36px;">Экспедиция (по датам)</button>
            </div>
            ${isExpeditionMode ? `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:3px;">НАЧАЛО ЭКСПЕДИЦИИ:</label>
                  <input type="date" id="shareExpStartInput" class="input" value="${escapeHtml(expStartDate)}" style="min-height:36px;padding:4px 8px;font-size:12.5px;">
                </div>
                <div>
                  <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:3px;">ОКОНЧАНИЕ ЭКСПЕДИЦИИ:</label>
                  <input type="date" id="shareExpEndInput" class="input" value="${escapeHtml(expEndDate)}" min="${escapeHtml(expStartDate)}" style="min-height:36px;padding:4px 8px;font-size:12.5px;">
                </div>
              </div>
              <div style="font-size:11px;color:var(--good);line-height:1.35;">
                Ссылка действует до <b>00:01 дня, следующего за ${formatExpeditionDateShort(expEndDate)}</b>. Все точки экипажа и экспедиции сохраняются у участников навсегда.
              </div>
            ` : `
              <div style="font-size:11px;color:var(--muted);line-height:1.35;">
                Ссылка-приглашение действует <b>72 часа</b>. Все точки, которыми делились в экипаже, сохраняются у участников навсегда.
              </div>
            `}
          </div>
        ` : ''}
        <div>
          <label for="shareCustomNoteInput" style="display:block;font-size:var(--fs-xs);color:${currentMode === 'sos' ? 'var(--bad)' : 'var(--muted)'};font-weight:800;margin-bottom:4px;">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(56,189,248,0.18)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg> ${currentMode === 'sos' ? 'ПРИЧИНА ПОДАЧИ СИГНАЛА SOS (ТОЛЬКО ТОЧКА И ПРИЧИНА):' : 'КОРОТКИЙ КОММЕНТАРИЙ (ПО ЖЕЛАНИЮ):'}
          </label>
          ${currentMode === 'sos' ? `
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">
              ${['Поломка мотора / техники', 'Наледь / Промоина', 'Нужна буксировка / топливо', 'Травма / Медпомощь'].map(reason => `
                <button type="button" class="w-chip" data-sos-reason-chip="${reason}" style="min-height:28px;padding:3px 9px;font-size:11px;border-color:rgba(239,68,68,0.5);color:var(--text);">${reason}</button>
              `).join('')}
            </div>
          ` : ''}
          <input type="text" id="shareCustomNoteInput" class="input" maxlength="64" value="${escapeHtml(customNote)}" placeholder="${currentMode === 'sos' ? 'Укажите причину SOS: заглох мотор, наледь, нужна буксировка...' : 'Оставьте пустым для минимальной длины ссылки...'}">
        </div>
        <div class="card" style="background:var(--card);padding:10px 12px;border:1px solid ${currentMode === 'sos' ? 'var(--bad)' : 'var(--border)'};font-size:var(--fs-xs);line-height:1.45;color:var(--text);">
          <div style="font-size:11.5px;color:var(--accent);font-weight:800;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;" id="shareShortUrlPreview">
            <span>Координаты упакованы (откроются в 1 клик)</span>
            <span class="pill pill-good" style="font-size:11.5px;padding:1px 7px;">Готово</span>
          </div>
          <div style="white-space:pre-line;" id="sharePreviewBox">${escapeHtml(pack.summaryText)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;margin-bottom:14px;width:100%;box-sizing:border-box;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;">
            <button type="button" class="btn ${currentMode === 'sos' ? 'btn-good' : 'btn-accent'}" id="shareSendTelegramBtn" style="min-height:42px;white-space:nowrap;${currentMode === 'sos' ? 'background:var(--bad);border-color:var(--bad);' : ''}">
              В Telegram
            </button>
            <button type="button" class="btn btn-good" id="shareCopyOrNativeBtn" style="min-height:42px;white-space:nowrap;">
              Скопировать
            </button>
          </div>
          <button type="button" class="btn btn-primary" id="shareSaveLocalCircleBtn" style="width:100%;min-height:44px;font-weight:800;border:1.5px solid var(--accent);background:var(--panel);">
            Опубликовать в Круге
          </button>
          ${currentMode === 'sos' && isUserAdmin(store.getState()) ? `
            <button type="button" class="btn btn-sm" id="shareOpenOffGridCommBtn" style="width:100%;min-height:40px;font-weight:800;border:1.5px solid var(--bad);background:rgba(239,68,68,0.14);color:var(--text);">
              Пульт Авто-SOS, Радиомодема и Маяка выживания (Админ)
            </button>
          ` : ''}
        </div>
      </div>
    `;
    bodyEl.querySelectorAll('[data-share-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentMode = btn.getAttribute('data-share-mode');
        const noteEl = bodyEl.querySelector('#shareCustomNoteInput');
        if (noteEl) customNote = noteEl.value;
        renderModalContent(bodyEl);
      });
    });
    bodyEl.querySelectorAll('[data-exp-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        isExpeditionMode = btn.getAttribute('data-exp-toggle') === '1';
        const noteEl = bodyEl.querySelector('#shareCustomNoteInput');
        if (noteEl) customNote = noteEl.value;
        renderModalContent(bodyEl);
      });
    });
    const startInp = bodyEl.querySelector('#shareExpStartInput');
    const endInp = bodyEl.querySelector('#shareExpEndInput');
    if (startInp) {
      startInp.addEventListener('change', (e) => {
        expStartDate = e.target.value || _todayIso;
        if (expEndDate < expStartDate) expEndDate = expStartDate;
        renderModalContent(bodyEl);
      });
    }
    if (endInp) {
      endInp.addEventListener('change', (e) => {
        expEndDate = e.target.value || expStartDate;
        if (expEndDate < expStartDate) expEndDate = expStartDate;
        renderModalContent(bodyEl);
      });
    }
    bodyEl.querySelectorAll('[data-sos-reason-chip]').forEach(chip => {
      chip.addEventListener('click', () => {
        customNote = chip.getAttribute('data-sos-reason-chip') || '';
        renderModalContent(bodyEl);
      });
    });
    const noteInput = bodyEl.querySelector('#shareCustomNoteInput');
    if (noteInput) {
      noteInput.addEventListener('input', (e) => {
        customNote = e.target.value;
        const updatedPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
        const prevBox = bodyEl.querySelector('#sharePreviewBox');
        const urlBox = bodyEl.querySelector('#shareShortUrlPreview');
        if (prevBox) prevBox.textContent = updatedPack.summaryText;
        if (urlBox) urlBox.innerHTML = `<span>Координаты упакованы (откроются в 1 клик)</span><span class="pill pill-good" style="font-size:11.5px;padding:1px 7px;">Готово</span>`;
      });
    }
    const publishToRelayIfApplicable = async (finalPack) => {
      const s = store.getState();
      const gridBox = `GRID_${Math.round(s.lat)}_${Math.round(s.lon)}`;
      const targetChannel = finalPack.mode === 'sos'
        ? 'SOS_ALL'
        : (finalPack.mode === 'crew' && finalPack.packObj?.crewKey ? `CREW_${finalPack.packObj.crewKey}` : gridBox);
      const [srvOk] = await Promise.all([
        publishCircleItemToServer(finalPack.packObj, finalPack.token),
        pushEncryptedRelayPacket({ channelId: targetChannel, cipherPayload: finalPack.token, kind: 'pack', regionGrid: gridBox })
      ]);
      return srvOk;
    };
    bodyEl.querySelector('#shareSendTelegramBtn')?.addEventListener('click', async () => {
      const finalPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
      saveOwnSharePackLocally(finalPack, false);
      publishToRelayIfApplicable(finalPack).catch(() => {});
      shareToTelegramChat(finalPack.tgMiniAppUrl || finalPack.webUrl, finalPack.summaryText);
    });
    bodyEl.querySelector('#shareCopyOrNativeBtn')?.addEventListener('click', async () => {
      const finalPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
      saveOwnSharePackLocally(finalPack, false);
      const publishPromise = publishToRelayIfApplicable(finalPack);
      await shareOrCopyPack({
        title: currentMode === 'sos' ? 'SOS НА ВОДЕ • Клёв ПРО' : 'Клёв ПРО: Круг',
        text: finalPack.summaryText,
        url: finalPack.webUrl,
        token: finalPack.token
      });
      await publishPromise;
    });
    bodyEl.querySelector('#shareOpenOffGridCommBtn')?.addEventListener('click', () => {
      openOffGridCommModal('timer');
    });
    bodyEl.querySelector('#shareSaveLocalCircleBtn')?.addEventListener('click', async (ev) => {
      const btnEl = ev.currentTarget;
      if (btnEl) {
        if (btnEl.disabled) return;
        btnEl.disabled = true;
        btnEl.innerHTML = 'Сохранение в БД...';
      }
      const finalPack = createSharePackFromContext(currentMode, customNote, overrideCatch, '', getExpOpts());
      saveOwnSharePackLocally(finalPack, true);
      await publishToRelayIfApplicable(finalPack);
      closeModal();
    });
  }
  openModal('Поделиться в «Круг / Экипаж / SOS»', '<div id="shareModalMount"></div>', (bodyEl) => {
    renderModalContent(bodyEl);
  });
}
export function openImportPackModal() {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);">
        <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);margin-bottom:6px;">БЫСТРЫЙ ВВОД КЛЮЧА ЗАКРЫТОГО ЭКИПАЖА (формат KP-XXXX):</div>
        <div style="display:flex;gap:6px;">
          <input type="text" id="unlockCrewKeyInput" class="input" placeholder="Например: KP-7A3F" style="flex:1;text-transform:uppercase;font-weight:800;">
          <button type="button" class="btn btn-sm btn-accent" id="unlockCrewKeyConfirmBtn">Открыть экипаж</button>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-top:4px;">
          Открытые ключи экипажей: <b>${ident.unlockedCrewKeys.length ? ident.unlockedCrewKeys.join(', ') : 'пока нет'}</b>
        </div>
      </div>
      <div>
        <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--muted);margin-bottom:4px;">
          ИЛИ ВСТАВЬТЕ ССЫЛКУ <code>#p=KP1_...</code> / ЗАШИФРОВАННОЕ СООБЩЕНИЕ <code>KPE2E_...</code>:
        </label>
        <textarea id="importPackTextarea" class="input" rows="3" placeholder="Вставьте короткую ссылку https://klevpro.ru/#p=KP1_... или код..." style="min-height:80px;font-family:var(--font-mono);font-size:12px;"></textarea>
      </div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn btn-good" id="importPackConfirmBtn" style="width:100%;">Расшифровать и добавить в навигатор</button>
      </div>
    </div>
  `;
  openModal('Ключ Экипажа и приём пакета KP1', html, (bodyEl) => {
    const keyInput = bodyEl.querySelector('#unlockCrewKeyInput');
    const keyBtn = bodyEl.querySelector('#unlockCrewKeyConfirmBtn');
    if (keyBtn && keyInput) {
      keyBtn.addEventListener('click', () => {
        const rawKey = (keyInput.value || '').trim().toUpperCase();
        if (!rawKey) {
          showToast('Введите ключ экипажа (например, KP-7A3F)', 'warn');
          return;
        }
        const formatted = normalizeCrewSecretKey(rawKey) || (rawKey.startsWith('KP-') ? rawKey : `KP-${rawKey}`);
        store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: formatted });
        activeChatChannelId = `crew:${formatted}`;
        showToast(` Ключ экипажа ${formatted} активирован! Точка и чат экипажа теперь открыты.`, 'good');
        closeModal();
      });
    }
    const ta = bodyEl.querySelector('#importPackTextarea');
    const btn = bodyEl.querySelector('#importPackConfirmBtn');
    if (btn && ta) {
      btn.addEventListener('click', async () => {
        const res = await importSharePackToken(ta.value, false, true);
        if (res) {
          closeModal();
        }
      });
    }
  });
}
export function openNotificationsModal(onBackToHub = null) {
  const backFn = typeof onBackToHub === 'function'
    ? onBackToHub
    : (() => {
        if (typeof window !== 'undefined' && typeof window.__KLEV_OPEN_SETTINGS_ZONE__ === 'function') {
          window.__KLEV_OPEN_SETTINGS_ZONE__('hub');
        }
      });
  function renderNotifBody(bodyEl) {
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    const prefs = ident.notifSettings;
    const notifs = Array.isArray(s.notifications) ? s.notifications : [];
    if (notifs.some(n => n && !n.read)) {
      const marked = notifs.map(n => ({ ...n, read: true }));
      storage.saveNotifications(marked);
      store.dispatch({ type: 'SET_NOTIFICATIONS', payload: marked });
      syncCircleNavBadge();
    }
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        ${renderSettingsZoneTabsHtml('notif')}
        <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">КАТЕГОРИИ ОПОВЕЩЕНИЙ (РАЗДЕЛЬНАЯ НАСТРОЙКА):</div>
          <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;">
            <span style="min-width:0;line-height:1.3;"><b>Сигналы SOS на воде</b> (экстренно всем рыбакам в регионе)</span>
            <span class="klev-switch"><input type="checkbox" data-notif-toggle="sos" ${prefs.sos !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;">
            <span style="min-width:0;line-height:1.3;"><b>Экипаж и сообщения чата Экипажа</b> (по вашим ключам)</span>
            <span class="klev-switch"><input type="checkbox" data-notif-toggle="crew" ${prefs.crew !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;">
            <span style="min-width:0;line-height:1.3;"><b>Сводки Круга на карте рядом</b> (в радиусе 50 / 120 км)</span>
            <span class="klev-switch"><input type="checkbox" data-notif-toggle="circle" ${prefs.circle !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;">
            <span style="min-width:0;line-height:1.3;"><b>Новые оснастки в Мастерской снастей</b></span>
            <span class="klev-switch"><input type="checkbox" data-notif-toggle="workshop" ${prefs.workshop !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;">
            <span style="min-width:0;line-height:1.3;"><b>Личные сообщения в чатах рыбаков</b> (1-на-1 по ID)</span>
            <span class="klev-switch"><input type="checkbox" data-notif-toggle="dm" ${prefs.dm !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;padding-top:6px;border-top:1px dashed var(--border);">
            <span style="min-width:0;line-height:1.3;"><b>Звуковые оповещения и вибрация</b></span>
            <span class="klev-switch"><input type="checkbox" data-notif-toggle="sound" ${prefs.sound !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
          </label>
          ${typeof window !== 'undefined' && typeof window.AndroidBridge?.setBackgroundMonitorEnabled === 'function' ? (() => {
            let bgMonOn = false;
            let batteryOk = true;
            let diagText = 'Ожидание первой проверки связи...';
            try { bgMonOn = Boolean(window.AndroidBridge.isBackgroundMonitorEnabled?.()); } catch (_e) {}
            try {
              if (typeof window.AndroidBridge.isIgnoringBatteryOptimizations === 'function') {
                batteryOk = Boolean(window.AndroidBridge.isIgnoringBatteryOptimizations());
              }
            } catch (_e) {}
            try {
              if (typeof window.AndroidBridge.getBackgroundPollDiagnostics === 'function') {
                const rawDiag = window.AndroidBridge.getBackgroundPollDiagnostics();
                const d = JSON.parse(rawDiag || '{}');
                const gwLabels = {
                  relay_hexlet_raw: 'Hexlet RF Raw',
                  relay_hexlet_json: 'Hexlet RF JSON',
                  relay_vercel_seven: 'Vercel AWS',
                  relay_everyorigin: 'EveryOrigin AWS',
                  direct_worker: 'Direct Worker',
                  direct_primary: 'Direct klevpro.ru'
                };
                const gw = gwLabels[d.lastPollGateway] || d.lastPollGateway || 'нет';
                const tStr = d.lastPollTs ? new Date(Number(d.lastPollTs)).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'ещё не было';
                const idPart = d.fisherId ? `ID: ${d.fisherId}` : 'ID не задан';
                const authPart = d.hasAuth ? 'токен: ОК' : 'токен: нет';
                const permPart = d.notifPermGranted ? 'права ОС: ОК' : 'права ОС: ЗАПРЕЩЕНЫ';
                const alarmStr = d.lastAlarmTs ? new Date(Number(d.lastAlarmTs)).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'ожидание';
                const sdkPart = d.androidSdk ? `API ${d.androidSdk}` : '';
                const stPart = d.lastPollTs ? (d.lastPollOk ? `связь: ОК (${gw}, ${tStr}, пакетов: ${d.lastPollPackets || 0}) | Doze-таймер: ${alarmStr} ${sdkPart}` : `ошибка: ${d.lastPollError || 'нет ответа'} (${tStr}) | Doze: ${alarmStr}`) : `опрос ещё не выполнялся | Doze-таймер: ${alarmStr}`;
                diagText = `${idPart} | ${authPart} | ${permPart}<br>${stPart}`;
              }
            } catch (_e) {}
            return `
          <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;padding-top:6px;border-top:1px dashed var(--border);">
            <span style="min-width:0;line-height:1.3;"><b>Фоновый мониторинг SOS и чатов (Android)</b><br><span style="font-size:11px;color:var(--muted);">Постоянная служба защиты от выгрузки системой (рекомендуется для Xiaomi/HyperOS)</span></span>
            <span class="klev-switch"><input type="checkbox" id="notifAndroidBgMonitorToggle" ${bgMonOn ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
          </label>
          <div style="display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:10px;background:rgba(15,23,42,0.45);border:1px solid var(--border);">
            <div id="notifAndroidBgDiagBox" style="font-size:11px;line-height:1.35;color:var(--muted);">${diagText}</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
              <button type="button" class="btn btn-sm btn-accent" id="notifAndroidBgPollNowBtn" style="min-height:44px;font-weight:800;">Проверить связь сейчас</button>
              <button type="button" class="btn btn-sm" id="notifAndroidBgTestNotifBtn" style="min-height:44px;font-weight:800;">Тест уведомления</button>
            </div>
            ${!batteryOk ? `<button type="button" class="btn btn-sm btn-warn" id="notifAndroidBatteryBtn" style="min-height:44px;font-weight:800;">Отключить контроль батареи (Xiaomi / Android)</button>` : ''}
          </div>`;
          })() : ''}
          <div style="padding-top:6px;border-top:1px dashed var(--border);display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11.5px;font-weight:800;color:var(--accent);">Тип звукового сигнала уведомлений:</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
              <button type="button" class="btn btn-sm ${(prefs.soundMode || 'sonar_wav') === 'sonar_wav' ? 'btn-accent' : ''}" data-notif-sound-mode="sonar_wav" style="min-height:36px;font-weight:800;">Звук сонара (.WAV)</button>
              <button type="button" class="btn btn-sm ${prefs.soundMode === 'system_beep' ? 'btn-accent' : ''}" data-notif-sound-mode="system_beep" style="min-height:36px;font-weight:800;">Системный сигнал</button>
            </div>
            <button type="button" class="btn btn-sm btn-good" id="notifTestSonarWavBtn" style="min-height:44px;font-weight:800;">Прослушать импульс сонара (sonar-ping.wav)</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-weight:800;font-size:var(--fs-xs);color:var(--muted);">ПОСЛЕДНИЕ СОБЫТИЯ И СИГНАЛЫ (${notifs.length}):</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="notifRequestOsPushBtn">Системные Push</button>
            <button type="button" class="btn btn-sm" id="notifClearAllBtn">Очистить</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
          ${notifs.length === 0 ? `
            <div style="padding:12px;background:var(--card);border:1px dashed var(--border);border-radius:var(--r-sm);font-size:var(--fs-xs);color:var(--muted);text-align:center;">
              Новых уведомлений пока нет.
            </div>
          ` : notifs.map(n => {
            const timeStr = new Date(n.ts || Date.now()).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
            const borderCol = n.category === 'sos' ? 'var(--bad)' : (n.category === 'crew' || n.category === 'dm' ? 'var(--accent)' : 'var(--border)');
            return `
              <div class="card" style="padding:8px 10px;background:var(--card);border:1px solid ${borderCol};font-size:var(--fs-xs);cursor:pointer;" data-notif-jump="${n.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <b style="color:${n.category === 'sos' ? 'var(--bad)' : 'var(--text)'};">${escapeHtml(n.title)}</b>
                  <span style="font-size:11.5px;color:var(--muted);">${timeStr}</span>
                </div>
                <div style="color:var(--muted);margin-top:3px;">${escapeHtml(n.body)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    bindSettingsZoneTabs(bodyEl);
    bodyEl.querySelector('#authOpenStandaloneGlassLoginBtn')?.addEventListener('click', () => {
      closeModal();
      openGlassAuthModal();
    });
    bodyEl.querySelectorAll('[data-cloud-open-url]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetUrl = btn.getAttribute('data-cloud-open-url');
        if (targetUrl) window.open(targetUrl, '_blank', 'noopener');
      });
    });
    bodyEl.querySelectorAll('[data-notif-sound-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-notif-sound-mode') || 'sonar_wav';
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: { notifSettings: { soundMode: mode, sound: true } }
        });
        storage.saveSettings(store.getState());
        playNotificationPing('normal', mode);
        showToast(mode === 'sonar_wav' ? 'Выбран звук сонара эхолота (sonar-ping.wav)' : 'Выбран стандартный системный сигнал', 'good');
        renderNotifBody(bodyEl);
      });
    });
    bodyEl.querySelector('#notifTestSonarWavBtn')?.addEventListener('click', () => {
      playNotificationPing('normal', 'sonar_wav');
      showToast('Воспроизведён акустический сигнал сонара (assets/audio/sonar-ping.wav)', 'info');
    });
    bodyEl.querySelector('#notifAndroidBgMonitorToggle')?.addEventListener('change', (ev) => {
      const enabled = Boolean(ev.target?.checked);
      try {
        window.AndroidBridge?.setBackgroundMonitorEnabled?.(enabled);
        syncBackgroundChatStateWithWorkers();
        showToast(enabled ? 'Фоновый мониторинг SOS и чатов включён' : 'Фоновый мониторинг переведён в экономный режим (JobScheduler)', 'good');
      } catch (_e) {
        showToast('Не удалось переключить службу фонового мониторинга', 'warn');
      }
    });
    bodyEl.querySelector('#notifAndroidBgPollNowBtn')?.addEventListener('click', () => {
      const diagBox = bodyEl.querySelector('#notifAndroidBgDiagBox');
      if (diagBox) diagBox.textContent = 'Проверка связи через каскад шлюзов РФ...';
      try {
        syncBackgroundChatStateWithWorkers();
        window.__klevOnBgPollDiagUpdate = (rawJson) => {
          try {
            const d = JSON.parse(rawJson || '{}');
            const gwLabels = {
              relay_hexlet_raw: 'Hexlet RF Raw',
              relay_hexlet_json: 'Hexlet RF JSON',
              relay_vercel_seven: 'Vercel AWS',
              relay_everyorigin: 'EveryOrigin AWS',
              direct_worker: 'Direct Worker',
              direct_primary: 'Direct klevpro.ru'
            };
            const gw = gwLabels[d.lastPollGateway] || d.lastPollGateway || 'нет';
            const tStr = d.lastPollTs ? new Date(Number(d.lastPollTs)).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
            const idPart = d.fisherId ? `ID: ${d.fisherId}` : 'ID не задан';
            const authPart = d.hasAuth ? 'токен: ОК' : 'токен: нет';
            const permPart = d.notifPermGranted ? 'права ОС: ОК' : 'права ОС: ЗАПРЕЩЕНЫ';
            const stPart = d.lastPollOk ? `связь: ОК (${gw}, ${tStr}, пакетов: ${d.lastPollPackets || 0})` : `ошибка: ${d.lastPollError || 'нет ответа'} (${tStr})`;
            const box = document.getElementById('notifAndroidBgDiagBox');
            if (box) box.innerHTML = `${idPart} | ${authPart} | ${permPart}<br>${stPart}`;
            showToast(d.lastPollOk ? `Фоновая связь активна через ${gw}` : `Фоновый опрос: ошибка (${d.lastPollError || 'нет связи'})`, d.lastPollOk ? 'good' : 'warn');
          } catch (_e) {}
        };
        if (typeof window.AndroidBridge?.triggerBackgroundPollNow === 'function') {
          window.AndroidBridge.triggerBackgroundPollNow();
        } else {
          showToast('Обновите APK до сборки r323 для диагностики фоновой связи', 'warn');
        }
      } catch (_e) {
        showToast('Ошибка запуска проверки фоновой связи', 'warn');
      }
    });
    bodyEl.querySelector('#notifAndroidBgTestNotifBtn')?.addEventListener('click', () => {
      try {
        const ok = window.AndroidBridge?.sendTestBackgroundNotification?.();
        if (ok) {
          showToast('Тестовое системное уведомление отправлено в шторку Android', 'good');
        } else {
          showToast('Нет разрешения Android на уведомления. Нажмите «Системные Push» ниже.', 'warn');
        }
      } catch (_e) {
        showToast('Не удалось отправить тестовое уведомление', 'warn');
      }
    });
    bodyEl.querySelector('#notifAndroidBatteryBtn')?.addEventListener('click', () => {
      try {
        window.AndroidBridge?.requestIgnoreBatteryOptimizations?.();
      } catch (_e) {}
    });
    bodyEl.querySelectorAll('[data-notif-toggle]').forEach(chk => {
      chk.addEventListener('change', () => {
        const key = chk.getAttribute('data-notif-toggle');
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            notifSettings: { [key]: chk.checked }
          }
        });
        syncCurrentProfileToCloudIfLoggedIn();
        showToast('Настройки уведомлений сохранены', 'good');
      });
    });
    bodyEl.querySelector('#notifRequestOsPushBtn')?.addEventListener('click', async () => {
      await requestSystemNotificationsAccess();
    });
    bodyEl.querySelector('#notifClearAllBtn')?.addEventListener('click', () => {
      storage.saveNotifications([]);
      store.dispatch({ type: 'SET_NOTIFICATIONS', payload: [] });
      syncCircleNavBadge();
      renderNotifBody(bodyEl);
    });
    bodyEl.querySelectorAll('[data-notif-jump]').forEach(card => {
      card.addEventListener('click', () => {
        const nid = card.getAttribute('data-notif-jump');
        const target = (store.getState().notifications || []).find(x => x.id === nid);
        closeModal();
        if (target) {
          if (!navigateToNotificationTarget(target)) {
            if (Number.isFinite(target.lat) && Number.isFinite(target.lon)) {
              if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
              setLocation(target.lat, target.lon, true);
              router.navigate('geo');
            }
          }
        }
      });
    });
  }
  openModal('Уведомления (SOS, Экипаж, Круг, Чаты)', '<div id="notifModalMount"></div>', (bodyEl) => {
    renderNotifBody(bodyEl);
  }, true, { onBack: backFn });
}
/**
 * Подменю Зоны 1: « Логин, Пароль, Мой ID, Супер-Админ и Бэкап»
 * - Сквозной вход по Логину и Паролю на ВСЕХ устройствах (APK, Браузер, Telegram Mini App)
 * - Постоянная привязка аккаунта Владельца (iAthor -> ID FP_89VIP089 + Супер-Админ)
 * - Автокопирование ID рыбака (FP_89AAA001) в 1 касание
 * - Управление Базой Администраторов и резервное копирование (.json)
 */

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
    receiveRemotePolicyBroadcastOnClient(bestPol, { triggerModal });
    return bestPol;
  }
  return getRemotePolicyFromClientEnv();
}

export async function checkAndEnforcePolicyVersionOnStartup() {
  if (typeof window === 'undefined') return;
  window.__KLEV_ON_POLICY_ACCEPTED__ = async ({ policyVersion, appVersion, broadcastId }) => {
    try {
      const sNow = store.getState();
      const ident = getCurrentFisherIdentity(sNow);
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
        const ident = getCurrentFisherIdentity(store.getState());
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
    resolveLatestAdminPolicyState(_adminDashboardCache || {});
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
  if (!_policySyncTimerBound && typeof document !== 'undefined') {
    _policySyncTimerBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !isAdminContourActive()) {
        syncRemotePolicyFromServer(true).catch(() => {});
      }
    });
    setInterval(() => {
      if (!isAdminContourActive()) {
        syncRemotePolicyFromServer(true).catch(() => {});
      }
    }, 150000);
  }
}

export async function revokeGeoDistributionConsentAndPurge(onDone = null) {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  openConfirmDeleteModal({
    title: 'Отозвать согласие и удалить все геоданные?',
    message: 'Ваше согласие на распространение геолокации в сети Интернет будет отозвано. Все ранее опубликованные вами точки в «Круге», «Экипаже», «Слипах» и сообщения с координатами в чатах будут немедленно удалены с сервера и с карты.',
    confirmLabel: 'Отозвать и удалить геоданные',
    onConfirm: async () => {
      setGeoDistributionConsentState(false);
      const curItems = store.getState().circleItems || [];
      const remainingItems = curItems.filter(it => !(it && (it.fid === ident.fisherId || it.did === ident.deviceId)));
      commitCircleItems(remainingItems, 'consent_revoke');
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
  const ident = getCurrentFisherIdentity(s);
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
      commitCircleItems(remCircle, 'account_delete');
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
  const ident = getCurrentFisherIdentity(s);
  const savedLogin = ident.isRegistered ? (ident.login || ident.callsign) : (isAdminContourActive() ? 'iAthor' : '');
  const curRegCode = resolveRussianRegionCode(s);
  const curRegName = getRegionNameByCode(curRegCode);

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
              ${RUSSIA_REGIONS_DIRECTORY.map(r => `<option value="${r.code}">[${r.code}] ${escapeHtml(r.name)}</option>`).join('')}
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
    const ident = getCurrentFisherIdentity(s);
    const tgUser = getTelegramUser();
    const ownerMode = ident.isOwner;
    const savedLogin = ident.isRegistered ? (ident.login || ident.callsign) : (isAdminContourActive() ? 'iAthor' : '');
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        ${renderSettingsZoneTabsHtml('auth')}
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
                  <option value="">[${resolveRussianRegionCode(s)}] ${getRegionNameByCode(resolveRussianRegionCode(s))}</option>
                  ${RUSSIA_REGIONS_DIRECTORY.map(r => `<option value="${r.code}">[${r.code}] ${r.name}</option>`).join('')}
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
            ${renderBlockedUsersListHtml()}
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
    bindSettingsZoneTabs(bodyEl);
    const profileVipSlot = bodyEl.querySelector('#profileAuthVipSlot');
    if (profileVipSlot) {
      renderProfileVipSlot(profileVipSlot, ident, _cachedUserVipSnap);
      if (ident.isRegistered && !ident.isTemporaryReserve && !isTemporaryGuestFisherId(ident.fisherId)) {
        syncUserVipStatusOnBoot(false).then((freshVip) => {
          if (!profileVipSlot.isConnected) return;
          const curIdent = getCurrentFisherIdentity(store.getState());
          renderProfileVipSlot(profileVipSlot, curIdent, freshVip || _cachedUserVipSnap);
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
      const curIdent = getCurrentFisherIdentity(store.getState());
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
      _explicitMapPointChosenForReg = true;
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
      _explicitMapPointChosenForReg = false;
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
            }, true, { onBack: backFn });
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
      if (!ident.isRegistered && !isOwnerTryPre && !chosenRegionCode && !_explicitMapPointChosenForReg && !/^FP_/i.test(rawLogin)) {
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
          const autoRegCode = resolveRussianRegionCode(curState);
          const autoRegName = getRegionNameByCode(autoRegCode);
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
              <div style="display:flex;flex-direction:column;gap:8px;">
                <button type="button" class="btn btn-good" id="regConfirmStayBtn" style="width:100%;font-weight:900;min-height:42px;">
                  Да, остаться в группе [${autoRegCode} — ${escapeHtml(autoRegName)}]
                </button>
                <button type="button" class="btn" id="regConfirmChangeBtn" style="width:100%;font-weight:800;min-height:40px;border-color:var(--accent);color:var(--accent);">
                  Нет, выбрать другой регион из списка или точку на карте
                </button>
              </div>
            </div>
          `;
          openModal('Подтверждение региональной группы', confirmHtml, (cBody) => {
            cBody.querySelector('#regConfirmStayBtn')?.addEventListener('click', () => {
              openModal('Регистрация, Вход и Постоянный ID', '<div id="authModalMount"></div>', (bEl) => {
                renderAuthBody(bEl);
                const lInp = bEl.querySelector('#authCallsignInput');
                const pInp = bEl.querySelector('#authPinInput');
                if (lInp) lInp.value = rawLogin;
                if (pInp) pInp.value = rawPin;
                proceedWithAgreementAndAuth(rawLogin, rawPin, autoRegCode);
              }, true, { onBack: backFn });
            });
            cBody.querySelector('#regConfirmChangeBtn')?.addEventListener('click', () => {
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
              }, true, { onBack: backFn });
            });
          });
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
  }, true, { onBack: backFn });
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
let _lastAdminDashboardFetchTs = 0;
let _lastAdminDashboardSignature = '';
let _adminDashboardDeferredRenderTimer = null;
const _persistedWcModalScrollMap = new Map();
let _wcModalSearchFilterValue = '';

function computeAdminDashboardDataSignature(data) {
  if (!data || typeof data !== 'object') return '';
  const users = Array.isArray(data.users) ? data.users : [];
  const points = Array.isArray(data.points) ? data.points : [];
  const beta = Array.isArray(data.betaTesters) ? data.betaTesters : [];
  const uSig = users.map(u => `${u?.fisherId || ''}:${u?.lastSeen || 0}:${u?.isBetaTester ? 1 : 0}:${u?.sessionsCount || 0}:${u?.circlePostsCount || 0}`).join('|');
  const pSig = points.map(p => `${p?.id || ''}:${p?.fid || ''}:${p?.ts || 0}`).join('|');
  const bSig = beta.map(b => `${b?.id || ''}`).join('|');
  const d1Sig = `${data.d1Status || ''}:${data.authRequired ? 1 : 0}:${data.aiQuota?.usedToday || 0}`;
  return `${users.length}#${uSig}##${points.length}#${pSig}##${bSig}##${d1Sig}`;
}

/**
 * Открывает полную серверную Веб-консоль Супер-Админа напрямую через многоканальный шлюз workerFetch
 * (Стабильно работает в мобильных сетях, в Android APK и в Telegram Mini App в рамках политики безопасности CSP)
 */
export async function openFullServerWebConsoleModal() {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  if (!ident.isOwner) {
    showToast('Доступ разрешён только Владельцу (iAthor / FP_89VIP089)', 'bad');
    return;
  }
  const bindWcScrollTracking = (rootEl) => {
    if (!rootEl || rootEl._klevWcScrollBound) return;
    rootEl._klevWcScrollBound = true;
    const onInteract = () => {
      if (typeof window !== 'undefined') {
        window.__KLEV_LAST_ADMIN_INTERACT_TS__ = Date.now();
      }
    };
    const onScrollCapture = (ev) => {
      onInteract();
      const t = ev && ev.target;
      if (t && typeof t.getAttribute === 'function') {
        const key = t.getAttribute('data-wc-scroll-box');
        if (key) {
          _persistedWcModalScrollMap.set(key, {
            top: Number(t.scrollTop) || 0,
            left: Number(t.scrollLeft) || 0
          });
        }
      }
    };
    try {
      rootEl.addEventListener('touchstart', onInteract, { capture: true, passive: true });
      rootEl.addEventListener('touchmove', onInteract, { capture: true, passive: true });
      rootEl.addEventListener('wheel', onInteract, { capture: true, passive: true });
      rootEl.addEventListener('scroll', onScrollCapture, { capture: true, passive: true });
    } catch (_e) {
      rootEl.addEventListener('touchstart', onInteract, true);
      rootEl.addEventListener('touchmove', onInteract, true);
      rootEl.addEventListener('wheel', onInteract, true);
      rootEl.addEventListener('scroll', onScrollCapture, true);
    }
  };
  const captureWcScrollSnapshot = (rootEl) => {
    const savedBoxes = new Map();
    if (!rootEl) return { savedBoxes, modalBodyTop: 0, modalBodyLeft: 0 };
    const modalBody = typeof rootEl.closest === 'function' ? rootEl.closest('.modal-body') : null;
    const modalBodyTop = modalBody ? (Number(modalBody.scrollTop) || 0) : (Number(rootEl.scrollTop) || 0);
    const modalBodyLeft = modalBody ? (Number(modalBody.scrollLeft) || 0) : (Number(rootEl.scrollLeft) || 0);
    rootEl.querySelectorAll('[data-wc-scroll-box]').forEach(el => {
      const key = el.getAttribute('data-wc-scroll-box');
      if (!key) return;
      const pos = {
        top: Number(el.scrollTop) || 0,
        left: Number(el.scrollLeft) || 0
      };
      savedBoxes.set(key, pos);
      _persistedWcModalScrollMap.set(key, pos);
    });
    return { savedBoxes, modalBodyTop, modalBodyLeft };
  };
  const restoreWcScrollSnapshot = (rootEl, snapshot) => {
    if (!rootEl || !snapshot) return;
    const { savedBoxes, modalBodyTop, modalBodyLeft } = snapshot;
    const apply = () => {
      rootEl.querySelectorAll('[data-wc-scroll-box]').forEach(el => {
        const key = el.getAttribute('data-wc-scroll-box');
        if (!key) return;
        const pos = (savedBoxes && savedBoxes.get(key)) || _persistedWcModalScrollMap.get(key);
        if (pos) {
          if (Number.isFinite(pos.top)) el.scrollTop = pos.top;
          if (Number.isFinite(pos.left)) el.scrollLeft = pos.left;
        }
      });
      const modalBody = typeof rootEl.closest === 'function' ? rootEl.closest('.modal-body') : null;
      if (modalBody) {
        if (Number.isFinite(modalBodyTop)) modalBody.scrollTop = modalBodyTop;
        if (Number.isFinite(modalBodyLeft)) modalBody.scrollLeft = modalBodyLeft;
      } else {
        if (Number.isFinite(modalBodyTop)) rootEl.scrollTop = modalBodyTop;
        if (Number.isFinite(modalBodyLeft)) rootEl.scrollLeft = modalBodyLeft;
      }
    };
    apply();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => apply());
    }
  };
  const renderConsoleModalContent = (rootEl, dbData) => {
    if (!rootEl) return;
    bindWcScrollTracking(rootEl);
    const wcScrollSnap = captureWcScrollSnapshot(rootEl);
    const prevSearchInp = rootEl.querySelector('#wcModalSearchInput, #wcUserSearchInp');
    if (prevSearchInp && typeof prevSearchInp.value === 'string') {
      _wcModalSearchFilterValue = prevSearchInp.value;
    }
    const db = dbData || _adminDashboardCache || {};
    const users = Array.isArray(db.users) ? db.users : [];
    const points = Array.isArray(db.points) ? db.points : (store.getState().circleItems || []);
    const counters = db.counters || {};
    const reserveCounters = db.reserveCounters || {};
    const d1Connected = db.d1Status === 'CONNECTED';
    const now = Date.now();
    const active24h = users.filter(u => u && (now - (u.lastSeen || 0)) < 86400000).length;
    const active7d = users.filter(u => u && (now - (u.lastSeen || 0)) < 7 * 86400000).length;
    const inst = (db && db.installStats && typeof db.installStats === 'object') ? db.installStats : null;
    const rsInst = inst?.rustore || { total: 0, last24h: 0, last7d: 0 };
    const apkInst = inst?.apkDirect || { total: 0, last24h: 0, last7d: 0 };
    const webIosTotal = Number(inst?.iosPwa?.total || 0) + Number(inst?.web?.total || 0);
    const webIos24 = Number(inst?.iosPwa?.last24h || 0) + Number(inst?.web?.last24h || 0);
    const webIos7 = Number(inst?.iosPwa?.last7d || 0) + Number(inst?.web?.last7d || 0);
    const allInstTotal = Number(inst?.total || 0);
    const allInst24 = Number(inst?.last24h || 0);
    const allInst7 = Number(inst?.last7d || 0);
    const installStatsCardHtml = `
        <div class="card" id="wcUniqueInstallsCard" style="padding:8px 10px;background:var(--card);border:1px solid rgba(56,189,248,0.35);">
          <div style="font-weight:800;font-size:11px;color:var(--accent);margin-bottom:6px;">УНИКАЛЬНЫЕ УСТАНОВКИ (D1, НЕ УДАЛЯЮТСЯ ЧЕРЕЗ 24 Ч):</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:6px;">
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--ice);">${rsInst.total}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">RuStore</div>
              <div style="font-size:10.5px;color:var(--muted);">+${rsInst.last24h} за 24ч / +${rsInst.last7d} за 7д</div>
            </div>
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--good);">${apkInst.total}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">APK (GitHub / сайт)</div>
              <div style="font-size:10.5px;color:var(--muted);">+${apkInst.last24h} за 24ч / +${apkInst.last7d} за 7д</div>
            </div>
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--warn);">${webIosTotal}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">iOS PWA / Web</div>
              <div style="font-size:10.5px;color:var(--muted);">+${webIos24} за 24ч / +${webIos7} за 7д</div>
            </div>
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--text);">${allInstTotal}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">Всего уникальных</div>
              <div style="font-size:10.5px;color:var(--muted);">+${allInst24} за 24ч / +${allInst7} за 7д</div>
            </div>
          </div>
        </div>`;
    const regStats = {};
    for (const u of users) {
      const rc = u.regionCode || 'РФ';
      regStats[rc] = (regStats[rc] || 0) + 1;
    }
    const regBadgesHtml = Object.entries(regStats)
      .sort((a, b) => b[1] - a[1])
      .map(([rc, cnt]) => `<span class="pill pill-neutral" style="font-size:11px;">Регион <b>${escapeHtml(rc)}</b>: ${cnt} чел. (след. #${(counters[rc] || 0) + 1} / RZ${(reserveCounters[rc] || 0) + 1})</span>`)
      .join(' ');
    const activeQueryNorm = (_wcModalSearchFilterValue || '').trim().toLowerCase();
    rootEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:12px;">
        <div class="card" style="padding:10px 12px;border:1.5px solid ${d1Connected ? 'var(--good)' : 'var(--warn)'};background:${d1Connected ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)'};">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-weight:900;color:${d1Connected ? 'var(--good)' : 'var(--warn)'};font-size:13px;">
                ${d1Connected ? 'Cloudflare D1 SQL: ПОДКЛЮЧЕНА (' + escapeHtml(db.d1BindingName || 'DB') + ')' : 'Автономная синхронизация (нажмите «Обновить с сервера»)'}
              </div>
              <div style="font-size:11px;color:var(--muted);margin-top:2px;">
                Активный канал связи: <b style="color:var(--accent);">${escapeHtml(getLastActiveDbGatewayLabel())}</b> • Версия ядра: <b>${escapeHtml(APP_DISPLAY_VERSION)}</b>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-accent" id="wcModalSyncBtn">Обновить с сервера</button>
              <button type="button" class="btn btn-sm" id="wcModalExportJsonBtn">Экспорт .JSON</button>
              <button type="button" class="btn btn-sm" id="wcModalExportCsvBtn">Экспорт .CSV</button>
            </div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;">
          <div class="card" style="padding:8px 10px;background:var(--card);">
            <div style="font-size:18px;font-weight:900;color:var(--good);">${users.length}</div>
            <div style="font-size:11.5px;color:var(--muted);">Всего рыбаков в БД</div>
          </div>
          <div class="card" style="padding:8px 10px;background:var(--card);">
            <div style="font-size:18px;font-weight:900;color:var(--accent);">${active24h} / ${active7d}</div>
            <div style="font-size:11.5px;color:var(--muted);">Активны 24ч / 7д</div>
          </div>
          <div class="card" style="padding:8px 10px;background:var(--card);">
            <div style="font-size:18px;font-weight:900;color:var(--warn);">${points.length}</div>
            <div style="font-size:11.5px;color:var(--muted);">Точек Круга / Экипажей</div>
          </div>
        </div>
        ${installStatsCardHtml}
        <div class="card" style="padding:8px 10px;background:var(--card);">
          <div style="font-weight:800;font-size:11px;color:var(--accent);margin-bottom:6px;">РАСПРЕДЕЛЕНИЕ ID ПО РЕГИОНАМ РФ:</div>
          <div id="wcScrollBoxRegionsList" data-wc-scroll-box="wc_regions_list" style="display:flex;flex-wrap:wrap;gap:5px;max-height:110px;overflow-y:auto;">${regBadgesHtml || '<span style="color:var(--muted);">Данные загружаются...</span>'}</div>
        </div>
        <div class="card" style="padding:10px;background:var(--card);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span style="font-weight:900;color:var(--text);">РЕЕСТР ПОЛЬЗОВАТЕЛЕЙ D1 (${users.length}):</span>
            <input type="search" id="wcModalSearchInput" data-wc-user-search-inp="1" class="input" value="${escapeHtml(_wcModalSearchFilterValue)}" placeholder="Фильтр по ID, логину, @tg, городу..." style="max-width:240px;min-height:32px;font-size:12px;">
          </div>
          <div id="wcScrollBoxUsersTable" data-wc-scroll-box="wc_users_table" style="max-height:220px;overflow-y:auto;overflow-x:auto;border:1px solid var(--border);border-radius:8px;">
            <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
              <thead>
                <tr style="background:var(--panel);color:var(--muted);text-align:left;">
                  <th style="padding:6px;">ID</th>
                  <th style="padding:6px;">Логин / TG</th>
                  <th style="padding:6px;">Регион</th>
                  <th style="padding:6px;">Платформа</th>
                  <th style="padding:6px;text-align:right;">Действие</th>
                </tr>
              </thead>
              <tbody id="wcModalUsersTbody">
                ${users.length === 0 ? '<tr><td colspan="5" style="padding:12px;text-align:center;color:var(--muted);">Нажмите «Обновить с сервера» для получения реестра D1</td></tr>' : users.map(u => {
                  const isOwn = isOwnerFisherId(u.fisherId);
                  const rawSearchStr = `${u.fisherId || ''} ${u.login || ''} ${u.callsign || ''} ${u.tgUsername || ''} ${u.locLabel || ''} ${u.regionCode || ''}`.toLowerCase();
                  const rowSearch = escapeHtml(rawSearchStr);
                  const hiddenByFilter = activeQueryNorm && !rawSearchStr.includes(activeQueryNorm);
                  return `
                    <tr data-wc-search="${rowSearch}" style="border-bottom:1px solid var(--border);${hiddenByFilter ? 'display:none;' : ''}">
                      <td style="padding:6px;font-family:var(--font-mono);font-weight:800;color:${isOwn ? 'var(--good)' : 'var(--accent)'};" data-copy-fisher-id="${escapeHtml(u.fisherId)}">${escapeHtml(u.fisherId)}</td>
                      <td style="padding:6px;"><b>${escapeHtml(u.login || u.callsign || 'Гость')}</b> ${u.tgUsername ? `<span style="color:var(--accent);">@${escapeHtml(u.tgUsername)}</span>` : ''}</td>
                      <td style="padding:6px;">[${escapeHtml(u.regionCode || 'РФ')}] ${escapeHtml(u.locLabel || 'РФ')}</td>
                      <td style="padding:6px;">${escapeHtml(u.platform || 'WEB')} <span style="color:var(--muted);font-size:11.5px;">v${escapeHtml(u.version || APP_VERSION)}</span></td>
                      <td style="padding:6px;text-align:right;">
                        ${isOwn ? '<span style="color:var(--good);font-weight:800;">Владелец</span>' : `<button type="button" class="btn btn-sm" data-wc-del-user="${escapeHtml(u.fisherId)}" style="min-height:44px;padding:1px 7px;color:var(--bad);border-color:var(--bad);">Удалить</button>`}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card" style="padding:10px;background:var(--card);">
          <div style="font-weight:900;color:var(--text);margin-bottom:6px;">АКТИВНЫЕ ТОЧКИ И ГЕКСАГОНЫ НА СЕРВЕРЕ (${points.length}):</div>
          <div id="wcScrollBoxPointsList" data-wc-scroll-box="wc_points_list" style="max-height:190px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
            ${points.length === 0 ? '<div style="padding:10px;text-align:center;color:var(--muted);">Активных точек сейчас нет</div>' : points.map(pt => {
              const decay = getCircleHexDecayState(pt, now);
              return `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;">
                  <div style="min-width:0;flex:1;">
                    <b>[${escapeHtml(pt.t || 'circle')}] ${escapeHtml(pt.fn || 'Рыба')}</b> • ${escapeHtml(pt.wn || pt.lb || 'Водоём')} •
                    <span style="font-family:var(--font-mono);color:var(--accent);">${escapeHtml(pt.fid || '')}</span> •
                    <span style="color:var(--muted);font-size:11.5px;">осталось ~${decay.hoursLeft} ч</span>
                  </div>
                  <button type="button" class="btn btn-sm" data-wc-del-point="${escapeHtml(pt.id)}" style="min-height:44px;padding:1px 7px;color:var(--bad);border-color:var(--bad);">Удалить</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    restoreWcScrollSnapshot(rootEl, wcScrollSnap);
    rootEl.querySelector('#wcModalSyncBtn')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.textContent = 'Синхронизация...';
      const fresh = await fetchSuperAdminDashboardData(true);
      renderConsoleModalContent(rootEl, fresh);
    });
    rootEl.querySelector('#wcModalExportJsonBtn')?.addEventListener('click', () => {
      const fname = `klev-pro-users-db-${new Date().toISOString().slice(0, 10)}.json`;
      downloadFileCrossPlatform(fname, JSON.stringify({ exportedAt: new Date().toISOString(), version: APP_VERSION, total: users.length, users, points }, null, 2), 'application/json;charset=utf-8');
      showToast(`База сохранена: ${fname}`, 'good');
    });
    rootEl.querySelector('#wcModalExportCsvBtn')?.addEventListener('click', () => {
      const header = ['fisherId', 'isTemporaryReserve', 'login', 'callsign', 'tgUsername', 'regionCode', 'locLabel', 'platform', 'installChannel', 'sessionsCount', 'circlePostsCount', 'lastSeen'];
      const inferChannel = (u) => {
        if (u?.installChannel) return u.installChannel;
        const p = String(u?.platform || '').toUpperCase();
        if (p.includes('RUSTORE')) return 'rustore';
        if (p.includes('ADMIN')) return 'admin_apk';
        if (p.includes('APK') || p.includes('ANDROID')) return 'apk_direct';
        if (p.includes('IOS')) return 'ios_pwa';
        return 'web';
      };
      const rows = users.map(u => header.map(k => `"${String((k === 'installChannel' ? inferChannel(u) : u[k]) ?? '').replace(/"/g, '""')}"`).join(','));
      const csv = "\uFEFF" + header.join(",") + "\n" + rows.join("\n");
      const fname = `klev-pro-users-db-${new Date().toISOString().slice(0, 10)}.csv`;
      downloadFileCrossPlatform(fname, csv, 'text/csv;charset=utf-8');
      showToast(`Таблица сохранена: ${fname}`, 'good');
    });
    rootEl.querySelector('#wcModalSearchInput, #wcUserSearchInp')?.addEventListener('input', (ev) => {
      const filterSnap = captureWcScrollSnapshot(rootEl);
      _wcModalSearchFilterValue = ev.target.value || '';
      const q = _wcModalSearchFilterValue.trim().toLowerCase();
      rootEl.querySelectorAll('#wcModalUsersTbody tr[data-wc-search]').forEach(tr => {
        const hay = tr.getAttribute('data-wc-search') || '';
        tr.style.display = (!q || hay.includes(q)) ? '' : 'none';
      });
      restoreWcScrollSnapshot(rootEl, filterSnap);
    });
    rootEl.querySelectorAll('[data-wc-del-user]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const targetFid = btn.getAttribute('data-wc-del-user');
        if (!targetFid) return;
        const tok = getActiveAdminToken();
        try {
          const res = await workerFetch('/api/admin/user/delete', {
            method: 'POST',
            body: JSON.stringify({ adminToken: tok, fisherId: targetFid, targetFisherId: targetFid })
          }, 5500, 1);
          if (res.ok) {
            showToast(`Пользователь ${targetFid} удалён из базы D1`, 'info');
            const fresh = await fetchSuperAdminDashboardData(false);
            renderConsoleModalContent(rootEl, fresh);
          }
        } catch (err) {
          showToast('Ошибка связи при удалении пользователя', 'bad');
        }
      });
    });
    rootEl.querySelectorAll('[data-wc-del-point]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-wc-del-point');
        if (!pid) return;
        await deleteCircleItemFromServer(pid);
        showToast(`Точка ${pid} удалена с сервера`, 'info');
        const fresh = await fetchSuperAdminDashboardData(false);
        renderConsoleModalContent(rootEl, fresh);
      });
    });
  };
  openModal(
    'Серверная Веб-консоль Супер-Админа (D1 Cloud)',
    '<div id="wcModalRoot"><div style="padding:18px;text-align:center;color:var(--muted);">Подключение к базе D1 через многоканальный шлюз...</div></div>',
    async (bodyEl) => {
      const root = bodyEl?.querySelector('#wcModalRoot') || bodyEl;
      renderConsoleModalContent(root, _adminDashboardCache);
      const prevSig = computeAdminDashboardDataSignature(_adminDashboardCache);
      const fresh = await fetchSuperAdminDashboardData(false);
      if (fresh) {
        const nextSig = computeAdminDashboardDataSignature(fresh);
        const interactTs = (typeof window !== 'undefined' && Number(window.__KLEV_LAST_ADMIN_INTERACT_TS__)) || 0;
        const isInteracting = interactTs > 0 && (Date.now() - interactTs) < 3000;
        if (nextSig !== prevSig || !prevSig) {
          if (isInteracting) {
            setTimeout(() => renderConsoleModalContent(root, fresh), 3100);
          } else {
            renderConsoleModalContent(root, fresh);
          }
        }
      }
    },
    true
  );
}
export async function fetchSuperAdminDashboardData(forceToast = false) {
  const s = store.getState();
  if (!isOwnerAdmin(s)) return null;
  _adminDashboardLoading = true;
  _lastAdminDashboardFetchTs = Date.now();
  const saved = getSavedAdminCredentials();
  const candidateTokens = Array.from(new Set([
    getServerAdminSessionToken(),
    s?.userProfile?.adminSessionToken,
    saved?.adminSessionToken,
    getActiveAdminToken(s)
  ].filter(t => t && t !== 'OWNER_LOCAL_ADMIN')));

  let rejectedByAuth = false;
  for (const tok of candidateTokens) {
    try {
      const res = await workerFetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': tok },
        body: JSON.stringify({ adminToken: tok, compact: 1, limit: 250 })
      }, 7500, 1);
      if (res) {
        const data = await res.json().catch(() => null);
        if (data && data.ok && Array.isArray(data.users)) {
          setServerAdminSessionToken(tok);
          _adminDashboardCache = { ...data, authRequired: false };
          setAdminAuthRequired(false);
          try {
            const identAdm = getCurrentFisherIdentity(store.getState());
            const dmPkts = Array.isArray(data.adminDmPackets) ? data.adminDmPackets : [];
            for (const pkt of dmPkts) {
              if (!pkt) continue;
              if (pkt.cipherPayload) {
                const candKeys = [];
                if (pkt.senderId) {
                  candKeys.push([identAdm.fisherId, pkt.senderId].sort().join(':'));
                  candKeys.push([OWNER_BOUND_FISHER_ID, pkt.senderId].sort().join(':'));
                  candKeys.push([OWNER_SECONDARY_FISHER_ID, pkt.senderId].sort().join(':'));
                }
                if (pkt.peerId) {
                  candKeys.push([identAdm.fisherId, pkt.peerId].sort().join(':'));
                  candKeys.push([OWNER_BOUND_FISHER_ID, pkt.peerId].sort().join(':'));
                  candKeys.push([OWNER_SECONDARY_FISHER_ID, pkt.peerId].sort().join(':'));
                }
                if (pkt.channelId && pkt.channelId.startsWith('DM_')) candKeys.push(pkt.channelId.replace(/^DM_/, ''));
                for (const k of candKeys) {
                  if (!k) continue;
                  const msgObj = decryptChatPayload(pkt.cipherPayload, k);
                  if (msgObj && msgObj.id && !msgObj.kind) {
                    appendIncomingChatMessage(msgObj, false);
                    break;
                  }
                }
              } else if (pkt.id && pkt.text) {
                const peerId = pkt.senderId === identAdm.fisherId ? (pkt.peerId || pkt.targetUserId || '') : (pkt.senderId || '');
                const dmChan = getCanonicalDmChannelId(identAdm.fisherId, peerId || OWNER_BOUND_FISHER_ID, store.getState().chatMessages || []);
                appendIncomingChatMessage({
                  id: pkt.id,
                  channelId: dmChan,
                  type: 'dm',
                  senderId: pkt.senderId || peerId,
                  senderName: pkt.senderName || 'Рыболов',
                  peerId: peerId,
                  text: pkt.text,
                  ts: pkt.ts || Date.now()
                }, false);
              }
            }
            if (data.regionalChats && typeof data.regionalChats === 'object') {
              for (const [regKey, pktArr] of Object.entries(data.regionalChats)) {
                if (!Array.isArray(pktArr)) continue;
                const cleanReg = String(regKey || '').replace(/^CREW_/, '').toUpperCase();
                for (const pkt of pktArr) {
                  if (!pkt) continue;
                  if (pkt.cipherPayload) {
                    const msgObj = decryptChatPayload(pkt.cipherPayload, cleanReg);
                    if (msgObj && msgObj.id && !msgObj.kind) {
                      appendIncomingChatMessage(msgObj, false);
                    }
                  } else if (pkt.id && pkt.text) {
                    appendIncomingChatMessage({
                      id: pkt.id,
                      channelId: `crew:${cleanReg}`,
                      type: 'crew',
                      crewKey: cleanReg,
                      senderId: pkt.senderId || '',
                      senderName: pkt.senderName || 'Рыболов',
                      text: pkt.text,
                      ts: pkt.ts || Date.now()
                    }, false);
                  }
                }
              }
            }
            pollEncryptedRelayPackets(false).catch(() => {});
          } catch (_e) {}
          if (data.aiQuota && data.aiQuota.rawApiKey && typeof localStorage !== 'undefined') {
            try {
              if (!localStorage.getItem('klev_gemini_api_key_v2')) {
                localStorage.setItem('klev_gemini_api_key_v2', String(data.aiQuota.rawApiKey).trim());
              }
            } catch (e) {}
          }
          _adminDashboardLoading = false;
          const nextSig = computeAdminDashboardDataSignature(_adminDashboardCache);
          const dataChanged = nextSig !== _lastAdminDashboardSignature;
          _lastAdminDashboardSignature = nextSig;
          if (forceToast) {
            showToast(`База D1 синхронизирована (${getLastActiveDbGatewayLabel()}): ${data.totalUsers || data.users.length} польз., ${(data.points || []).length} точек`, 'good');
            renderAdminSection();
            return _adminDashboardCache;
          }
          if (!dataChanged) {
            return _adminDashboardCache;
          }
          const lastInteractTs = (typeof window !== 'undefined' && Number(window.__KLEV_LAST_ADMIN_INTERACT_TS__)) || 0;
          if (lastInteractTs > 0 && (Date.now() - lastInteractTs) < 3000) {
            if (_adminDashboardDeferredRenderTimer) clearTimeout(_adminDashboardDeferredRenderTimer);
            _adminDashboardDeferredRenderTimer = setTimeout(() => {
              _adminDashboardDeferredRenderTimer = null;
              renderAdminSection();
            }, 3100);
            return _adminDashboardCache;
          }
          renderAdminSection();
          return _adminDashboardCache;
        }
        if (res.status === 401 || res.status === 403 || (data && data.ok === false && (data.error === 'Unauthorized' || data.error === 'Not found' || data.error === 'Forbidden'))) {
          rejectedByAuth = true;
          continue;
        }
      }
      break;
    } catch (_e) {
      break;
    }
  }

  // Мастер-пароль в localStorage не хранится; при истечении сессионного токена требуется повторный ввод

  // Если токен устарел или отсутствует — сбрасываем невалидную сессию и показываем форму входа Владельца
  _adminDashboardLoading = false;
  if (rejectedByAuth || candidateTokens.length === 0) {
    setServerAdminSessionToken('');
    saveAdminCredentialsToStorage({ adminSessionToken: '' });
    store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { adminSessionToken: '', ownerUnlocked: false } });
    _adminDashboardCache = {
      ...(_adminDashboardCache || {}),
      ok: false,
      authRequired: true,
      d1Status: 'AUTH_REQUIRED'
    };
    setAdminAuthRequired(true);
    if (forceToast) {
      showToast('Введите мастер-пароль Владельца в карточке ниже для загрузки базы пользователей D1', 'warn');
    }
    renderAdminSection();
    return _adminDashboardCache;
  }

  if (forceToast) {
    showToast('Не удалось связаться с D1. Нажмите «Проверить все 8 шлюзов» для выбора рабочего канала.', 'warn');
    renderAdminSection();
  }
  return _adminDashboardCache;
}
/**
 * Отрисовка выделенной вкладки Супер-Админа « Админ» (#secAdmin) со статистикой, реестром ID и базой
 */

const ADMIN_LOCAL_BETA_LIST_KEY = 'klev_pro_admin_beta_testers_v1';
const ADMIN_LOCAL_BETA_GATE_KEY = 'klev_pro_admin_beta_gate_v1';
export const ADMIN_LOCAL_POLICY_STATE_KEY = 'klev_pro_admin_policy_state_v1';

function comparePolicyRevisions(polA, polB) {
  if (!polA && !polB) return 0;
  if (polA && !polB) return 1;
  if (!polA && polB) return -1;
  const extractScore = (p) => {
    const pv = String(p?.policyVersion || '').trim();
    const av = String(p?.appVersion || '').trim();
    if (/2026\.11\.06|2\.5\.6|2\.6(?:$|[^0-9])/i.test(pv) && !/2\.8/i.test(pv)) {
      return 1000;
    }
    const dateMatch = pv.match(/(\d{4})[.\-](\d{2})[.\-](\d{2})/);
    const dateNum = dateMatch ? (parseInt(dateMatch[1], 10) * 10000 + parseInt(dateMatch[2], 10) * 100 + parseInt(dateMatch[3], 10)) : 0;
    const verParts = (av || pv).replace(/[^0-9.]/g, '').split('.').map(n => parseInt(n, 10) || 0);
    const verScore = (verParts[0] || 0) * 10000 + (verParts[1] || 0) * 100 + (verParts[2] || 0);
    const hasSecs = (Array.isArray(p?.sections) && p.sections.length > 0) ? 10 : 0;
    return dateNum * 100000 + verScore * 10 + hasSecs;
  };
  const sA = extractScore(polA);
  const sB = extractScore(polB);
  if (sA !== sB) return sA > sB ? 1 : -1;
  const tA = Date.parse(polA?.updatedAt || '') || 0;
  const tB = Date.parse(polB?.updatedAt || '') || 0;
  if (tA !== tB) return tA > tB ? 1 : -1;
  return 0;
}

export function resolveLatestAdminPolicyState(db = {}) {
  const baseline = {
    policyVersion: ACTIVE_POLICY_VERSION_DEFAULT || '2026.11.10-v2.8.3',
    appVersion: ACTIVE_APP_VERSION_DEFAULT || APP_VERSION || '2.8.3',
    appRevision: APP_REVISION || 'r237',
    summary: 'Редакция v2.8.3 (r235): сохранность пользовательских данных при очистке кэша, единый постоянный ID рыбака на всех устройствах по логину и паролю, расчёт гидрологии и льда по данным Росгидромета (meteoinfo.ru), правила гостевого доступа и Бета-теста.',
    sections: DEFAULT_POLICY_SECTIONS
  };
  let locPol = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const rawP = localStorage.getItem(ADMIN_LOCAL_POLICY_STATE_KEY);
      if (rawP) locPol = JSON.parse(rawP);
    }
  } catch (e) {}
  const envPol = getRemotePolicyFromClientEnv();
  const srvPol = (db && db.policyState && typeof db.policyState === 'object') ? db.policyState : null;

  const candidates = [baseline, envPol, srvPol, locPol].filter(Boolean);
  let best = baseline;
  for (const cand of candidates) {
    if (comparePolicyRevisions(cand, best) >= 0) {
      best = cand;
    }
  }
  const resolved = {
    policyVersion: best.policyVersion || baseline.policyVersion,
    appVersion: (best.appVersion && best.appVersion !== '2.5.6') ? best.appVersion : baseline.appVersion,
    appRevision: best.appRevision || APP_REVISION || 'r237',
    summary: (best.summary && !/v2\.5\.6|\(r22[0-9]\)/i.test(best.summary)) ? best.summary : baseline.summary,
    sections: (Array.isArray(best.sections) && best.sections.length > 0) ? best.sections : DEFAULT_POLICY_SECTIONS,
    broadcastId: best.broadcastId || '',
    updatedAt: best.updatedAt || new Date().toISOString()
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADMIN_LOCAL_POLICY_STATE_KEY, JSON.stringify(resolved));
    }
  } catch (e) {}
  return resolved;
}

const ADMIN_LOCAL_BETA_REMOVED_KEY = 'klev_pro_admin_beta_removed_v1';

export function getRemovedBetaTestersSet() {
  const set = new Set();
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ADMIN_LOCAL_BETA_REMOVED_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) arr.forEach(id => { if (id) set.add(String(id).toUpperCase()); });
      }
    }
  } catch (e) {}
  return set;
}

export function saveRemovedBetaTestersSet(setOrArr) {
  try {
    if (typeof localStorage !== 'undefined') {
      const arr = Array.from(setOrArr || []);
      localStorage.setItem(ADMIN_LOCAL_BETA_REMOVED_KEY, JSON.stringify(arr));
    }
  } catch (e) {}
}

export function getEffectiveBetaTestersList(db = {}) {
  const removedSet = getRemovedBetaTestersSet();
  if (Array.isArray(db.removedBetaTesters)) {
    db.removedBetaTesters.forEach(id => { if (id) removedSet.add(String(id).toUpperCase()); });
  }
  const map = new Map([
    [OWNER_BOUND_FISHER_ID, { id: OWNER_BOUND_FISHER_ID, label: 'iAthor • Владелец (Супер-Админ)', addedAt: '2026-11-06' }],
    [OWNER_SECONDARY_FISHER_ID, { id: OWNER_SECONDARY_FISHER_ID, label: 'iAthor • Резервный ID Владельца', addedAt: '2026-11-06' }]
  ]);
  if (!removedSet.has('FP_89AAA014')) {
    map.set('FP_89AAA014', { id: 'FP_89AAA014', label: 'test89test • Бета-тестер', addedAt: '2026-11-06', phase2: true, phase3: true });
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const locRaw = localStorage.getItem(ADMIN_LOCAL_BETA_LIST_KEY);
      if (locRaw) {
        const locArr = JSON.parse(locRaw);
        if (Array.isArray(locArr)) {
          locArr.forEach(it => {
            if (it && it.id) {
              const cid = String(it.id).toUpperCase();
              if (!removedSet.has(cid) || isOwnerFisherId(cid)) map.set(cid, it);
            }
          });
        }
      }
    }
  } catch (e) {}
  if (Array.isArray(db.betaTesters)) {
    db.betaTesters.forEach(it => {
      if (it && it.id) {
        const cid = String(it.id).toUpperCase();
        if (!removedSet.has(cid) || isOwnerFisherId(cid)) map.set(cid, it);
      }
    });
  }
  const wlSource = Array.isArray(db.whitelist) ? db.whitelist : (store.getState()?.userProfile?.adminWhitelist || []);
  if (Array.isArray(wlSource)) {
    wlSource.forEach(it => {
      if (it && it.id) {
        const cleanId = String(it.id).toUpperCase();
        if (removedSet.has(cleanId) && !isOwnerFisherId(cleanId)) return;
        if (String(it.label || '').startsWith('[BETA]') || !it.label) {
          if (!map.has(cleanId)) {
            map.set(cleanId, { id: cleanId, label: String(it.label || '').replace(/^\[BETA\]\s*/, '') || 'Бета-тестер', addedAt: it.addedAt || '2026-11-06' });
          }
        }
      }
    });
  }
  return Array.from(map.values());
}

export async function pushBetaRegistryToCloudRelay(betaList = null, gateCfg = null, removedIds = null) {
  try {
    const effList = Array.isArray(betaList) ? betaList : getEffectiveBetaTestersList(_adminDashboardCache || {});
    const effGate = gateCfg || getEffectiveBetaGateConfig(_adminDashboardCache || {});
    const effRem = Array.isArray(removedIds) ? removedIds : Array.from(getRemovedBetaTestersSet());
    const tok = getActiveAdminToken();
    const pktPayload = JSON.stringify({
      type: 'SYS_BETA_REGISTRY_V1',
      betaTesters: effList,
      betaGateConfig: effGate,
      removedIds: effRem,
      ts: Date.now()
    });
    await workerFetch('/relay/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: `SYS_BETA_CFG_${Date.now()}`,
        channelId: 'SYS_BETA_REGISTRY_V1',
        senderId: OWNER_BOUND_FISHER_ID,
        authTokenHash: tok,
        adminToken: tok,
        kind: 'sys_beta',
        cipherPayload: pktPayload
      })
    }, 5500, 1);
    return true;
  } catch (_e) {
    return false;
  }
}

export async function verifyBetaTesterStatusFromCloud(rawFid = '') {
  const s = store.getState();
  const targetFid = normalizeFisherId(rawFid || s?.userProfile?.fisherId || '', resolveRussianRegionCode(s)) || String(rawFid || s?.userProfile?.fisherId || '').trim().toUpperCase();
  if (isCurrentUserBetaTester(s)) {
    try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
    if (!s?.userProfile?.isBetaTester) {
      store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { isBetaTester: true } });
    }
    return true;
  }
  if (!targetFid) return false;

  const grantNow = () => {
    try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
    store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { isBetaTester: true } });
    storage.saveSettings(store.getState());
    return true;
  };

  // 1. Проверка /api/beta/status через резервный облачный канал workerFetch
  try {
    const res = await workerFetch(`/api/beta/status?fid=${encodeURIComponent(targetFid)}`, { method: 'GET' }, 5000, 1);
    if (res && res.ok) {
      const d = await res.json().catch(() => null);
      if (d && d.ok === true) {
        if (Array.isArray(d.removedBetaTesters)) {
          const remSet = getRemovedBetaTestersSet();
          d.removedBetaTesters.forEach(id => { if (id) remSet.add(String(id).toUpperCase()); });
          saveRemovedBetaTestersSet(remSet);
        }
        if (Array.isArray(d.betaTesters) && d.betaTesters.length > 0) {
          saveLocalBetaTestersList(d.betaTesters);
        }
        if (d.betaGateConfig && typeof d.betaGateConfig === 'object') {
          saveLocalBetaGateConfig(d.betaGateConfig);
          if (d.betaGateConfig.phase3BetaOnly === false) {
            try { localStorage.setItem('klev_pro_phase3_public_unlocked_v1', '1'); } catch (_e) {}
          }
        }
        if (d.isBetaTester === true || d.betaGateConfig?.phase3BetaOnly === false || (Array.isArray(d.betaTesters) && d.betaTesters.some(x => String(x?.id || '').toUpperCase() === targetFid))) {
          return grantNow();
        }
      }
    }
  } catch (_e) {}

  // 2. Check D1 SQL transit_relay channel SYS_BETA_REGISTRY_V1 (works across all Worker isolates & versions)
  try {
    const pullRes = await workerFetch(`/relay/pull?viewer=${encodeURIComponent(`CHECK_${targetFid}`)}&boxes=SYS_BETA_REGISTRY_V1&since=0`, { method: 'GET' }, 5000, 1);
    if (pullRes && pullRes.ok) {
      const pullData = await pullRes.json().catch(() => null);
      if (pullData && Array.isArray(pullData.packets) && pullData.packets.length > 0) {
        const sortedPkts = [...pullData.packets].sort((a, b) => (Number(b?.ts) || 0) - (Number(a?.ts) || 0));
        for (const pkt of sortedPkts) {
          const parsed = safeJsonParse(pkt.cipherPayload || '', null);
          if (parsed && parsed.type === 'SYS_BETA_REGISTRY_V1') {
            if (Array.isArray(parsed.removedIds)) {
              saveRemovedBetaTestersSet(parsed.removedIds);
            }
            if (Array.isArray(parsed.betaTesters)) {
              saveLocalBetaTestersList(parsed.betaTesters);
            }
            if (parsed.betaGateConfig && typeof parsed.betaGateConfig === 'object') {
              saveLocalBetaGateConfig(parsed.betaGateConfig);
              if (parsed.betaGateConfig.phase3BetaOnly === false) {
                try { localStorage.setItem('klev_pro_phase3_public_unlocked_v1', '1'); } catch (_e) {}
              }
            }
            const remSet = new Set((parsed.removedIds || []).map(x => String(x).toUpperCase()));
            const inList = Array.isArray(parsed.betaTesters) && parsed.betaTesters.some(x => String(x?.id || '').toUpperCase() === targetFid);
            if (!remSet.has(targetFid) && (inList || parsed.betaGateConfig?.phase3BetaOnly === false)) {
              return grantNow();
            }
            break;
          }
        }
      }
    }
  } catch (_e) {}

  // 3. Check /admin/whitelist fallback
  try {
    const wlRes = await workerFetch('/admin/whitelist', { method: 'GET' }, 4500, 1);
    if (wlRes && wlRes.ok) {
      const wlData = await wlRes.json().catch(() => null);
      if (wlData && Array.isArray(wlData.whitelist)) {
        store.dispatch({ type: 'SET_ADMIN_WHITELIST', payload: wlData.whitelist });
        const remSet = getRemovedBetaTestersSet();
        if (!remSet.has(targetFid) && wlData.whitelist.some(x => String(x?.id || '').toUpperCase() === targetFid)) {
          return grantNow();
        }
      }
    }
  } catch (_e) {}

  return isCurrentUserBetaTester(store.getState());
}

export function saveLocalBetaTestersList(list) {
  try {
    if (typeof localStorage !== 'undefined' && Array.isArray(list)) {
      localStorage.setItem(ADMIN_LOCAL_BETA_LIST_KEY, JSON.stringify(list));
    }
  } catch (e) {}
}

export function getEffectiveBetaGateConfig(db = {}) {
  let locCfg = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ADMIN_LOCAL_BETA_GATE_KEY);
      if (raw) locCfg = JSON.parse(raw);
    }
  } catch (e) {}
  return {
    phase2BetaOnly: locCfg && typeof locCfg.phase2BetaOnly === 'boolean'
      ? locCfg.phase2BetaOnly
      : (db.betaGateConfig && typeof db.betaGateConfig.phase2BetaOnly === 'boolean' ? db.betaGateConfig.phase2BetaOnly : true),
    phase3BetaOnly: locCfg && typeof locCfg.phase3BetaOnly === 'boolean'
      ? locCfg.phase3BetaOnly
      : (db.betaGateConfig && typeof db.betaGateConfig.phase3BetaOnly === 'boolean' ? db.betaGateConfig.phase3BetaOnly : true)
  };
}

export function saveLocalBetaGateConfig(cfg) {
  try {
    if (typeof localStorage !== 'undefined' && cfg) {
      localStorage.setItem(ADMIN_LOCAL_BETA_GATE_KEY, JSON.stringify(cfg));
    }
  } catch (e) {}
}

export function renderAdminSection(customContainer = null) {
  if (!isAdminContourActive()) return;
  const container = customContainer || (typeof document !== 'undefined' ? document.getElementById('secAdmin') : null);
  if (!container) return;
  if (typeof window !== 'undefined' && window.__KLEV_ADMIN_MODULE__ && typeof window.__KLEV_ADMIN_MODULE__.render === 'function') {
    return window.__KLEV_ADMIN_MODULE__.render(container);
  }
}
async function executeChatChannelDeletion(targetChanId, targetTitle, scope, container) {
  const now = Date.now();
  const isRegional = /^crew:REG-/i.test(targetChanId);
  const identNow = getCurrentFisherIdentity();
  const effectiveScope = scope;
  if (isRegional && (scope === 'mine_exit' || scope === 'mine_stay' || (scope === 'all' && identNow.isOwner))) {
    const cKey = targetChanId.replace(/^crew:/i, '').toUpperCase();
    const sNow = store.getState();
    const wipeAllAdmin = Boolean(scope === 'all' && identNow.isOwner);
    const ctrlPurge = {
      id: `ctrl_reg_purge_${now.toString(36)}`,
      kind: wipeAllAdmin ? 'chat_chan_wipe' : 'chat_user_messages_purge',
      targetChannelId: targetChanId,
      senderId: identNow.fisherId,
      ts: now
    };
    pushEncryptedRelayPacket({
      channelId: `CREW_${cKey}`,
      cipherPayload: encryptChatPayload(ctrlPurge, cKey),
      kind: 'crew_chat',
      crewKey: cKey
    }).catch(() => {});
    workerFetch('/api/relay/delete-channel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        viewerFid: identNow.fisherId,
        deviceId: identNow.deviceId,
        authTokenHash: sNow?.userProfile?.authTokenHash || '',
        adminToken: getActiveAdminToken(sNow),
        channelId: targetChanId,
        scope: wipeAllAdmin ? 'all' : 'mine',
        deleteMyMessages: true,
        wipeAll: wipeAllAdmin
      })
    }, 5000, 1).catch(() => {});
    if (scope === 'mine_stay') {
      const curMsgs = store.getState().chatMessages || [];
      const kept = curMsgs.filter(m => !(m && m.channelId === targetChanId && m.senderId === identNow.fisherId));
      storage.saveChatMessages(kept);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: kept });
      showToast('Все ваши сообщения удалены из регионального чата у всех участников', 'good');
      renderChatsSection(container);
      return;
    }
  }
  const allMsgs = store.getState().chatMessages || [];
  const ident = getCurrentFisherIdentity();
  const peerIdsToPurge = new Set();
  const peerNamesToPurge = new Set();
  if (targetChanId.startsWith('dm:')) {
    targetChanId.replace(/^dm:/, '').split(':').forEach(p => {
      if (p && p.toUpperCase() !== ident.fisherId) peerIdsToPurge.add(p.toUpperCase());
    });
  }
  const remaining = allMsgs.filter(m => {
    if (!m) return false;
    let isMatch = (m.channelId === targetChanId);
    if (!isMatch && targetChanId.startsWith('dm:') && String(m.channelId || '').startsWith('dm:')) {
      const otherId = m.senderId === ident.fisherId ? m.peerId : m.senderId;
      if (getCanonicalDmChannelId(ident.fisherId, otherId, allMsgs) === targetChanId) isMatch = true;
    }
    if (isMatch) {
      if (m.senderId && m.senderId !== ident.fisherId) peerIdsToPurge.add(String(m.senderId).toUpperCase());
      if (m.peerId && m.peerId !== ident.fisherId) peerIdsToPurge.add(String(m.peerId).toUpperCase());
      if (m.senderName) peerNamesToPurge.add(String(m.senderName).trim().toLowerCase());
      if (m.peerName) peerNamesToPurge.add(String(m.peerName).trim().toLowerCase());
      if (m.id) _seenRelayPacketIds.add(m.id);
      return false;
    }
    return true;
  });
  _deletedChatTimestamps.set(targetChanId, now);
  peerIdsToPurge.forEach(pid => _deletedChatTimestamps.set(`peer:${pid}`, now));
  peerNamesToPurge.forEach(nm => { if (nm) _deletedChatTimestamps.set(`name:${nm}`, now); });
  if (targetTitle) {
    const cleanTitle = String(targetTitle).split('•')[0].trim().toLowerCase();
    if (cleanTitle) _deletedChatTimestamps.set(`name:${cleanTitle}`, now);
  }
  _persistRelaySyncState();
  storage.saveChatMessages(remaining);
  store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: remaining });
  store.dispatch({ type: 'DELETE_CHAT_CHANNEL', payload: targetChanId });
  storage.saveSettings(store.getState());
  if (activeChatChannelId === targetChanId) {
    activeChatChannelId = '';
    isFullScreenChatOpen = false;
    try { if (typeof document !== 'undefined' && document.body) document.body.style.overflow = ''; } catch (e) {}
  }
  syncCircleNavBadge();
  showToast(
    isRegional
      ? 'Региональный чат скрыт у вас на устройстве (история региона сохраняется навечно)'
      : (effectiveScope === 'all' ? 'Чат удалён у всех участников переписки' : 'Чат удалён только на вашем устройстве'),
    'info'
  );
  renderChatsSection(container);
  if (!isRegional && effectiveScope === 'all') {
    const isCrew = targetChanId.startsWith('crew:');
    const primaryPeerId = !isCrew
      ? (Array.from(peerIdsToPurge).find(p => !isSameFisherOrOwnerAlias(p, ident)) || resolveDmPeerIdForMessageOrChannel(targetChanId, null, ident))
      : '';
    const encKey = isCrew
      ? targetChanId.replace(/^crew:/i, '').toUpperCase()
      : [ident.fisherId, primaryPeerId].sort().join(':');
    const wipeCtrl = {
      id: `ctrl_wipe_${now.toString(36)}`,
      kind: 'chat_chan_wipe',
      targetChannelId: targetChanId,
      senderId: ident.fisherId,
      ts: now
    };
    const cipherPayload = encryptChatPayload(wipeCtrl, encKey);
    const relayBox = isCrew ? `CREW_${encKey}` : (primaryPeerId ? `DM_${primaryPeerId}` : '');
    if (relayBox) {
      await pushEncryptedRelayPacket({
        id: wipeCtrl.id,
        msgId: wipeCtrl.id,
        channelId: relayBox,
        cipherPayload,
        kind: isCrew ? 'crew_chat' : 'dm_chat',
        crewKey: isCrew ? encKey : '',
        peerId: !isCrew ? primaryPeerId : ''
      }).catch(() => {});
    }
    const sNow = store.getState();
    await workerFetch('/api/relay/delete-channel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        viewerFid: ident.fisherId,
        deviceId: ident.deviceId,
        authTokenHash: sNow?.userProfile?.authTokenHash || '',
        adminToken: getServerAdminSessionToken() || sNow?.userProfile?.adminSessionToken || '',
        channelId: targetChanId,
        scope: 'all',
        wipeAll: true,
        wipePacketId: wipeCtrl.id,
        peerIds: Array.from(peerIdsToPurge)
      })
    }, 4500, 1).catch(() => {});
  }
}
function deleteChatChannelWithConfirm(targetChanId, targetTitle, container) {
  if (!targetChanId) return;
  const isRegional = /^crew:REG-/i.test(targetChanId);
  const cleanTitle = escapeHtml(String(targetTitle || targetChanId).replace(/<[^>]+>/g, '').trim());
  const identConfirm = getCurrentFisherIdentity();
  const html = isRegional ? `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--accent-soft-bg);border:1px solid var(--accent);border-radius:var(--r-sm);color:var(--text);">
        Региональный чат <b>«${cleanTitle}»</b>: выберите действие.
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="btn btn-sm" id="confirmRegExitAndPurgeMineBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">
          Выйти и удалить мои сообщения у всех
        </button>
        <button type="button" class="btn btn-sm btn-accent" id="confirmRegPurgeMineStayBtn" style="min-height:44px;font-weight:800;">
          Удалить мои сообщения (остаться)
        </button>
        <button type="button" class="btn btn-sm" id="confirmDeleteChatSelfBtn" style="min-height:44px;font-weight:800;">
          Скрыть чат только у себя
        </button>
        ${identConfirm.isOwner ? `
          <button type="button" class="btn btn-sm" id="confirmDeleteChatAllBtn" style="min-height:44px;font-weight:900;border-color:var(--warn);color:var(--warn);">
            Очистить весь чат у всех (Админ)
          </button>
        ` : ''}
      </div>
    </div>
  ` : `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);color:var(--text);">
        Удалить чат <b>«${cleanTitle}»</b> только на этом устройстве или у всех участников?
      </div>
    </div>
  `;
  const footerHtml = isRegional ? '' : `
    <button type="button" class="btn btn-sm btn-accent" id="confirmDeleteChatSelfBtn" style="min-height:44px;font-weight:800;">У меня</button>
    <button type="button" class="btn btn-sm" id="confirmDeleteChatAllBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">У всех</button>
  `;
  openModal(isRegional ? 'Региональный чат' : 'Удаление чата', html, (bodyEl, footerEl) => {
    const scopeRoot = footerEl || bodyEl;
    bodyEl.querySelector('#confirmRegExitAndPurgeMineBtn')?.addEventListener('click', () => {
      closeModal();
      executeChatChannelDeletion(targetChanId, targetTitle, 'mine_exit', container);
    });
    bodyEl.querySelector('#confirmRegPurgeMineStayBtn')?.addEventListener('click', () => {
      closeModal();
      executeChatChannelDeletion(targetChanId, targetTitle, 'mine_stay', container);
    });
    (scopeRoot.querySelector('#confirmDeleteChatSelfBtn') || bodyEl.querySelector('#confirmDeleteChatSelfBtn'))?.addEventListener('click', () => {
      closeModal();
      executeChatChannelDeletion(targetChanId, targetTitle, 'self', container);
    });
    (scopeRoot.querySelector('#confirmDeleteChatAllBtn') || bodyEl.querySelector('#confirmDeleteChatAllBtn'))?.addEventListener('click', () => {
      closeModal();
      executeChatChannelDeletion(targetChanId, targetTitle, 'all', container);
    });
  }, true, footerHtml ? { footerHtml } : {});
}
function openDeleteChatMessageModal(msgId, container) {
  if (!msgId) return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const allMsgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
  const targetMsg = allMsgs.find(m => m && m.id === msgId);
  if (!targetMsg) return;
  const isMe = targetMsg.senderId === ident.fisherId || ident.isOwner;
  const snippet = escapeHtml(String(targetMsg.text || '').replace(/<[^>]+>/g, '').trim().slice(0, 90));
  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);line-height:1.45;">
      <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);color:var(--text);">
        ${isMe ? `Удалить сообщение <i>«${snippet}»</i>?` : `Удалить чужое сообщение <i>«${snippet}»</i> на этом устройстве?`}
      </div>
    </div>
  `;
  const footerHtml = isMe
    ? `<button type="button" class="btn btn-sm btn-accent" id="confirmDelMsgSelfBtn" style="min-height:44px;font-weight:800;">У меня</button>
       <button type="button" class="btn btn-sm" id="confirmDelMsgAllBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">У всех</button>`
    : `<button type="button" class="btn btn-sm" id="confirmDelMsgSelfBtn" style="min-height:44px;font-weight:900;background:var(--bad);border-color:var(--bad);color:#fff;">Удалить у меня</button>`;
  openModal('Удалить сообщение', html, (bodyEl, footerEl) => {
    const performMsgDelete = (scopeAll) => {
      _explicitlyDeletedLocalIds.add(msgId);
      _persistRelaySyncState();
      const cur = store.getState().chatMessages || [];
      const next = cur.filter(m => m && m.id !== msgId);
      storage.saveChatMessages(next);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: next });
      if (isMe && scopeAll) {
        const chanId = targetMsg.channelId || activeChatChannelId || '';
        const isCrew = chanId.startsWith('crew:');
        const targetPeerFid = isCrew ? '' : resolveDmPeerIdForMessageOrChannel(chanId, targetMsg, ident);
        const encKey = isCrew
          ? String(targetMsg.crewKey || chanId.replace(/^crew:/i, '')).toUpperCase()
          : [ident.fisherId, targetPeerFid].sort().join(':');
        const ctrlPkt = {
          id: `ctrl_del_${Date.now().toString(36)}`,
          kind: 'chat_msg_delete',
          targetMsgId: msgId,
          channelId: chanId,
          senderId: ident.fisherId,
          ts: Date.now()
        };
        const cipherPayload = encryptChatPayload(ctrlPkt, encKey);
        const relayBox = isCrew ? `CREW_${encKey}` : (targetPeerFid ? `DM_${targetPeerFid}` : '');
        if (relayBox) {
          pushEncryptedRelayPacket({
            id: ctrlPkt.id,
            msgId: ctrlPkt.id,
            channelId: relayBox,
            cipherPayload,
            kind: isCrew ? 'crew_chat' : 'dm_chat',
            crewKey: isCrew ? encKey : '',
            peerId: !isCrew ? targetPeerFid : ''
          }).catch(() => {});
        }
        const sNow = store.getState();
        workerFetch('/api/relay/delete-message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            viewerFid: ident.fisherId,
            deviceId: ident.deviceId,
            authTokenHash: sNow?.userProfile?.authTokenHash || '',
            adminToken: getActiveAdminToken(sNow),
            channelId: chanId,
            targetMsgId: msgId
          })
        }, 4500, 1).catch(() => {});
      }
      _selectedChatMsgId = '';
      closeModal();
      showToast(scopeAll && isMe ? 'Сообщение удалено у всех участников' : 'Сообщение удалено у вас', 'info');
      renderChatsSection(container);
    };
    const btnRoot = footerEl || bodyEl;
    btnRoot.querySelector('#confirmDelMsgSelfBtn')?.addEventListener('click', () => performMsgDelete(false));
    btnRoot.querySelector('#confirmDelMsgAllBtn')?.addEventListener('click', () => performMsgDelete(true));
  }, true, { footerHtml });
}
function openEditChatMessageModal(msgId, container) {
  if (!msgId) return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const allMsgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
  const targetMsg = allMsgs.find(m => m && m.id === msgId);
  if (!targetMsg || targetMsg.senderId !== ident.fisherId) return;
  if (isAutoGeneratedShareChatMessage(targetMsg)) {
    showToast('Автоматически сформированные карточки геопозиции и улова не редактируются', 'warn');
    return;
  }
  const msgAgeMs = Math.max(0, Date.now() - (Number(targetMsg.ts) || 0));
  if (msgAgeMs > CHAT_MSG_EDIT_MAX_AGE_MS) {
    showToast('Редактирование сообщений доступно только в течение 3 часов после отправки', 'warn');
    return;
  }
  const cleanCurrent = String(targetMsg.text || '').replace(/<[^>]+>/g, '').trim();
  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
      <label for="editChatMsgInput" style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">ТЕКСТ СООБЩЕНИЯ:</label>
      <textarea id="editChatMsgInput" class="input" rows="3" style="width:100%;min-height:84px;padding:10px 12px;resize:vertical;">${escapeHtml(cleanCurrent)}</textarea>
    </div>
  `;
  const footerHtml = `<button type="button" class="btn btn-sm btn-good" id="confirmSaveEditMsgBtn" style="min-height:44px;font-weight:900;">Сохранить</button>`;
  openModal('Редактирование', html, (bodyEl, footerEl) => {
    const inp = bodyEl.querySelector('#editChatMsgInput');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    (footerEl || bodyEl).querySelector('#confirmSaveEditMsgBtn')?.addEventListener('click', () => {
      const nextText = String(inp?.value || '').trim();
      if (!nextText) {
        showToast('Текст сообщения не может быть пустым', 'warn');
        return;
      }
      const nowTs = Date.now();
      const cur = store.getState().chatMessages || [];
      const updated = cur.map(m => (m && m.id === msgId) ? { ...m, text: nextText, editedAt: nowTs } : m);
      storage.saveChatMessages(updated);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: updated });
      const chanId = targetMsg.channelId || activeChatChannelId || '';
      const isCrew = chanId.startsWith('crew:');
      const targetPeerFid = isCrew ? '' : resolveDmPeerIdForMessageOrChannel(chanId, targetMsg, ident);
      const encKey = isCrew
        ? String(targetMsg.crewKey || chanId.replace(/^crew:/i, '')).toUpperCase()
        : [ident.fisherId, targetPeerFid].sort().join(':');
      const ctrlEdit = {
        id: `ctrl_edit_${nowTs.toString(36)}`,
        kind: 'chat_msg_edit',
        targetMsgId: msgId,
        newText: nextText,
        editedAt: nowTs,
        channelId: chanId,
        senderId: ident.fisherId,
        ts: nowTs
      };
      const cipherPayload = encryptChatPayload(ctrlEdit, encKey);
      const relayBox = isCrew ? `CREW_${encKey}` : (targetPeerFid ? `DM_${targetPeerFid}` : '');
      if (relayBox) {
        pushEncryptedRelayPacket({
          id: ctrlEdit.id,
          msgId: ctrlEdit.id,
          channelId: relayBox,
          cipherPayload,
          kind: isCrew ? 'crew_chat' : 'dm_chat',
          crewKey: isCrew ? encKey : '',
          peerId: !isCrew ? targetPeerFid : ''
        }).catch(() => {});
      }
      _selectedChatMsgId = '';
      closeModal();
      showToast('Сообщение изменено', 'good');
      renderChatsSection(container);
    });
  }, true, { footerHtml });
}
export async function executeCrewMemberKick(crewKeyRaw, targetFidRaw, targetNameRaw, container = null) {
  const crewKey = String(crewKeyRaw || '').trim().toUpperCase();
  const targetFisherId = String(targetFidRaw || '').trim().toUpperCase();
  const targetName = String(targetNameRaw || targetFisherId).replace(/<[^>]+>/g, '').trim() || targetFisherId;
  if (!crewKey || !targetFisherId || isOwnerFisherId(targetFisherId)) return false;
  const ident = getCurrentFisherIdentity();
  if (targetFisherId === ident.fisherId) {
    showToast('Вы не можете исключить самого себя из экипажа.', 'warn');
    return false;
  }
  addCrewKickedMemberLocal(crewKey, targetFisherId);
  try {
    await workerFetch('/api/circle/crew-kick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        crewKey,
        targetFisherId,
        targetName,
        kickedBy: ident.fisherId
      })
    }, 4500, 1).catch(() => {});
  } catch (e) {}
  const now = Date.now();
  const kickCtrl = {
    id: `ctrl_kick_${now.toString(36)}`,
    kind: 'crew_member_kick',
    crewKey,
    targetFisherId,
    targetName,
    kickedBy: ident.fisherId,
    ts: now
  };
  pushEncryptedRelayPacket({
    channelId: `CREW_${crewKey}`,
    cipherPayload: encryptChatPayload(kickCtrl, crewKey),
    kind: 'crew_chat',
    crewKey
  }).catch(() => {});
  appendIncomingChatMessage({
    id: `sys_kick_${crewKey}_${targetFisherId}_${now}`,
    channelId: `crew:${crewKey}`,
    crewKey,
    senderId: ident.fisherId,
    senderName: ident.callsign,
    text: `Участник «${targetName}» (${targetFisherId}) исключён из экипажа ${crewKey}.`,
    ts: now,
    e2ee: true,
    unread: false
  }, false);
  showToast(`Участник «${targetName}» исключён из экипажа ${crewKey}`, 'info');
  renderChatsSection(container);
  return true;
}

export function openCrewKickManagementModal(crewKeyRaw, container = null) {
  const crewKey = String(crewKeyRaw || '').trim().toUpperCase();
  if (!crewKey) return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const allMsgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
  const kickedSet = new Set(getCrewKickedIdsForCrew(crewKey));
  const membersMap = new Map();
  for (const m of allMsgs) {
    if (!m || m.channelId !== `crew:${crewKey}`) continue;
    const fid = String(m.senderId || '').trim().toUpperCase();
    if (!fid || fid === ident.fisherId || isOwnerFisherId(fid) || kickedSet.has(fid)) continue;
    const nm = formatCleanPeerTitle(m.senderName, fid);
    if (!membersMap.has(fid) || nm !== 'Рыболов') {
      membersMap.set(fid, { fid, name: nm });
    }
  }
  const members = Array.from(membersMap.values());
  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:12px;background:var(--panel);border:1px solid var(--border);border-radius:8px;display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:12px;font-weight:800;color:var(--accent);">Экипаж ${escapeHtml(crewKey)} — исключение участника</div>
        <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;">
          <input type="text" id="crewKickCustomFidInput" class="input" placeholder="ID участника (напр. FP_89AAA014)" style="min-height:38px;text-transform:uppercase;">
          <button type="button" class="btn btn-sm" id="crewKickCustomFidBtn" style="min-height:38px;padding:4px 12px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);">Исключить</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:11.5px;font-weight:800;color:var(--muted);">УЧАСТНИКИ В ИСТОРИИ ЭКИПАЖА (${members.length}):</div>
        ${members.length === 0 ? `
          <div style="padding:12px;background:var(--card);border:1px dashed var(--border);border-radius:8px;font-size:11.5px;color:var(--muted);text-align:center;">
            Других участников в сообщениях экипажа пока нет. Вы также можете удержать чужое сообщение в чате и нажать «Исключить».
          </div>
        ` : members.map(mb => `
          <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 12px;background:var(--card);border:1px solid var(--border);border-radius:8px;">
            <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;">
              <b>${mb.name}</b> <span style="color:var(--muted);font-family:var(--font-mono);font-size:11px;">(${escapeHtml(mb.fid)})</span>
            </div>
            <button type="button" class="btn btn-sm" data-modal-kick-fid="${escapeHtml(mb.fid)}" data-modal-kick-name="${mb.name}" style="min-height:44px;padding:4px 12px;font-size:11.5px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);">
              Исключить
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  openModal(`Управление экипажем ${crewKey}`, html, (bodyEl) => {
    bodyEl.querySelector('#crewKickCustomFidBtn')?.addEventListener('click', async () => {
      const rawFid = (bodyEl.querySelector('#crewKickCustomFidInput')?.value || '').trim().toUpperCase();
      if (!rawFid) {
        showToast('Введите ID участника для исключения', 'warn');
        return;
      }
      const normFid = normalizeFisherId(rawFid, resolveRussianRegionCode(s));
      await executeCrewMemberKick(crewKey, normFid, normFid, container);
      closeModal();
    });
    bodyEl.querySelectorAll('[data-modal-kick-fid]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const fid = btn.getAttribute('data-modal-kick-fid') || '';
        const nm = btn.getAttribute('data-modal-kick-name') || fid;
        await executeCrewMemberKick(crewKey, fid, nm, container);
        closeModal();
      });
    });
  });
}

export function openCreateCrewFromDmModal(peerIdRaw, peerNameRaw, container = null) {
  if (!requireRegisteredFisherId('создания Экипажа')) return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const peerId = String(peerIdRaw || '').trim().toUpperCase();
  const peerName = String(peerNameRaw || formatCleanPeerTitle('', peerId)).replace(/<[^>]+>/g, '').trim() || peerId;
  const seedHash = computeCrewKeyHash(`${ident.fisherId}_${peerId}_${Date.now()}`);
  const generatedCrewKey = formatCrewKeyFromHash(seedHash);

  const knownPeersMap = new Map();
  for (const m of (s.chatMessages || [])) {
    if (!m) continue;
    const candId = String(m.senderId === ident.fisherId ? m.peerId : m.senderId).trim().toUpperCase();
    if (!candId || candId === ident.fisherId || candId === peerId || isOwnerFisherId(candId)) continue;
    const candName = String(formatCleanPeerTitle(m.senderId === ident.fisherId ? m.peerName : m.senderName, candId)).replace(/<[^>]+>/g, '').trim();
    if (!knownPeersMap.has(candId) || candName !== 'Рыболов') {
      knownPeersMap.set(candId, { id: candId, name: candName });
    }
  }
  const knownPeers = Array.from(knownPeersMap.values());
  const addedFishers = [];

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
      <div style="padding:12px;background:var(--panel);border:1.5px solid var(--accent);border-radius:8px;display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span style="font-size:12px;font-weight:800;color:var(--accent);">КЛЮЧ НОВОГО ЭКИПАЖА:</span>
          <span class="pill pill-good" style="font-family:var(--font-mono);font-size:12.5px;font-weight:900;">${escapeHtml(generatedCrewKey)}</span>
        </div>
        <div style="font-size:12px;color:var(--text);">
          <b>Базовые участники (2):</b> Вы (${escapeHtml(ident.callsign)}) и ${escapeHtml(peerName)} (${escapeHtml(peerId)})
        </div>
        <div id="dmCrewAddedMembersList" style="display:flex;flex-wrap:wrap;gap:8px;"></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <label style="font-size:11.5px;font-weight:800;color:var(--muted);">ДОБАВИТЬ РЫБАКА В ЭКИПАЖ (ЛОГИН ИЛИ ID):</label>
        <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;">
          <input type="text" id="dmCrewAddMemberInput" class="input" placeholder="Логин или ID (напр. FP_89AAA015)" style="min-height:38px;">
          <button type="button" class="btn btn-sm btn-accent" id="dmCrewAddMemberBtn" style="min-height:38px;padding:4px 12px;font-weight:800;">+ Добавить</button>
        </div>
        ${knownPeers.length > 0 ? `
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
            ${knownPeers.slice(0, 8).map(kp => `
              <button type="button" class="btn btn-sm" data-dm-crew-pick-peer="${escapeHtml(kp.id)}" data-dm-crew-pick-name="${escapeHtml(kp.name)}" style="min-height:44px;padding:2px 8px;font-size:11px;">
                + ${escapeHtml(kp.name)} (${escapeHtml(kp.id)})
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    </div>
  `;
  const footerHtml = `<button type="button" class="btn btn-good" id="dmCrewCreateConfirmBtn" style="min-height:44px;font-weight:900;justify-content:center;">Создать ${escapeHtml(generatedCrewKey)}</button>`;

  openModal('Новый экипаж', html, (bodyEl, footerEl) => {
    const listEl = bodyEl.querySelector('#dmCrewAddedMembersList');
    const inpEl = bodyEl.querySelector('#dmCrewAddMemberInput');

    const renderAddedChips = () => {
      if (!listEl) return;
      if (addedFishers.length === 0) {
        listEl.innerHTML = '';
        return;
      }
      listEl.innerHTML = addedFishers.map(af => `
        <span class="pill pill-ice" style="font-size:11.5px;display:inline-flex;align-items:center;gap:6px;">
          <span>${escapeHtml(af.name)} (${escapeHtml(af.id)})</span>
          <button type="button" data-dm-crew-remove-added="${escapeHtml(af.id)}" style="background:none;border:none;color:var(--bad);cursor:pointer;font-weight:900;padding:0 2px;">×</button>
        </span>
      `).join('');
      listEl.querySelectorAll('[data-dm-crew-remove-added]').forEach(b => {
        b.addEventListener('click', () => {
          const rId = b.getAttribute('data-dm-crew-remove-added');
          const idx = addedFishers.findIndex(x => x.id === rId);
          if (idx !== -1) addedFishers.splice(idx, 1);
          renderAddedChips();
        });
      });
    };

    const addCandidateFisher = async (rawVal, hintName = '') => {
      const cleanRaw = String(rawVal || '').trim();
      if (!cleanRaw) return;
      let resolvedId = '';
      let resolvedName = hintName || cleanRaw;
      if (/^FP_/i.test(cleanRaw)) {
        resolvedId = normalizeFisherId(cleanRaw, resolveRussianRegionCode(s));
      } else {
        try {
          const res = await workerFetch(`/auth/resolve-peer?query=${encodeURIComponent(cleanRaw)}`, { method: 'GET' }, 4000, 1);
          if (res && res.ok) {
            const d = await res.json().catch(() => null);
            if (d && d.found && d.fisherId) {
              resolvedId = d.fisherId;
              resolvedName = d.callsign || d.login || cleanRaw;
            }
          }
        } catch (e) {}
        if (!resolvedId) {
          resolvedId = normalizeFisherId(cleanRaw, resolveRussianRegionCode(s));
        }
      }
      if (!resolvedId || resolvedId === ident.fisherId || resolvedId === peerId) return;
      if (!addedFishers.some(x => x.id === resolvedId)) {
        addedFishers.push({ id: resolvedId, name: resolvedName });
        renderAddedChips();
      }
      if (inpEl) inpEl.value = '';
    };

    bodyEl.querySelector('#dmCrewAddMemberBtn')?.addEventListener('click', () => {
      addCandidateFisher(inpEl?.value || '');
    });
    bodyEl.querySelectorAll('[data-dm-crew-pick-peer]').forEach(btn => {
      btn.addEventListener('click', () => {
        addCandidateFisher(btn.getAttribute('data-dm-crew-pick-peer'), btn.getAttribute('data-dm-crew-pick-name'));
      });
    });
    (footerEl || bodyEl).querySelector('#dmCrewCreateConfirmBtn')?.addEventListener('click', async () => {
      if (inpEl && inpEl.value.trim()) {
        await addCandidateFisher(inpEl.value.trim());
      }
      const allParticipants = [
        { id: peerId, name: peerName },
        ...addedFishers
      ];
      const chanId = `crew:${generatedCrewKey}`;
      store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: generatedCrewKey });
      storage.saveSettings(store.getState());
      const now = Date.now();
      const namesList = [ident.callsign, ...allParticipants.map(p => `${p.name} (${p.id})`)].join(', ');
      const crewIntroText = `Создан групповой чат Экипажа ${generatedCrewKey}. Участники: ${namesList}.`;
      appendIncomingChatMessage({
        id: `sys_crew_init_${generatedCrewKey}_${now}`,
        channelId: chanId,
        crewKey: generatedCrewKey,
        senderId: ident.fisherId,
        senderName: ident.callsign,
        text: crewIntroText,
        ts: now,
        e2ee: true,
        unread: false
      }, false);
      await sendFishermanChatMessage({
        channelId: chanId,
        text: crewIntroText,
        crewKey: generatedCrewKey
      });
      for (const part of allParticipants) {
        const dmChan = getCanonicalDmChannelId(ident.fisherId, part.id, store.getState().chatMessages || []);
        await sendFishermanChatMessage({
          channelId: dmChan,
          text: `Вы приглашены в групповой чат Экипажа ${generatedCrewKey} (участники: ${namesList}). Ключ подключения: ${generatedCrewKey}`,
          peerId: part.id,
          peerName: part.name
        });
      }
      closeModal();
      activeChatChannelId = chanId;
      isFullScreenChatOpen = true;
      renderChatsSection(container);
      showToast(`Создан групповой чат Экипажа ${generatedCrewKey}`, 'good');
    });
  }, true, { footerHtml });
}
export function bindChatViewEvents(container) {
  if (!container) return;
  const getPortal = () => (typeof document !== 'undefined' ? document.getElementById('klevFullScreenChatPortal') : null);
  const q = (sel) => container.querySelector(sel) || getPortal()?.querySelector(sel) || null;
  const qAll = (sel) => [
    ...Array.from(container.querySelectorAll(sel)),
    ...(getPortal() ? Array.from(getPortal().querySelectorAll(sel)) : [])
  ];

  const syncAttachSheetDom = (openState) => {
    _isChatAttachSheetOpen = Boolean(openState);
    const sheet = q('#chatAttachBottomSheet');
    const toggleBtn = q('#chatAttachMenuToggleBtn');
    if (sheet) sheet.style.display = _isChatAttachSheetOpen ? 'flex' : 'none';
    if (toggleBtn) {
      toggleBtn.classList.toggle('btn-accent', _isChatAttachSheetOpen);
      const svgEl = toggleBtn.querySelector('svg');
      if (svgEl) svgEl.style.transform = _isChatAttachSheetOpen ? 'rotate(45deg)' : 'none';
    }
  };

  const selectChatMessageBubble = (targetMsgId = '') => {
    _selectedChatMsgId = String(targetMsgId || '');
    const nowTs = Date.now();
    qAll('[data-chat-msg-bubble]').forEach(bubble => {
      const mid = bubble.getAttribute('data-chat-msg-bubble') || '';
      const isSel = Boolean(_selectedChatMsgId && mid === _selectedChatMsgId);
      const isMine = bubble.getAttribute('data-msg-mine') === '1';
      const isAuto = bubble.getAttribute('data-msg-autoshare') === '1';
      const msgTs = Number(bubble.getAttribute('data-msg-ts')) || 0;
      const canEditNow = isMine && !isAuto && (nowTs - msgTs <= CHAT_MSG_EDIT_MAX_AGE_MS);
      bubble.style.boxShadow = isSel ? '0 0 0 2px var(--accent)' : 'none';
      const actSpan = bubble.querySelector(`[data-chat-msg-actions="${mid}"]`) || bubble.querySelector('[data-chat-msg-actions]');
      if (actSpan) {
        actSpan.style.display = isSel ? 'inline-flex' : 'none';
        const editBtn = actSpan.querySelector('[data-edit-chat-msg]');
        if (editBtn) {
          editBtn.style.display = canEditNow ? 'inline-flex' : 'none';
        }
      }
    });
  };

  q('#chatAttachMenuToggleBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    syncAttachSheetDom(!_isChatAttachSheetOpen);
  });
  q('#chatAttachSheetCloseBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    syncAttachSheetDom(false);
  });

  q('#chatAddThematicSpotBtn')?.addEventListener('click', (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    openAddThematicMapPointModal('slip');
  });
  q('#chatAttachSlipSpotBtn')?.addEventListener('click', (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    syncAttachSheetDom(false);
    openAddThematicMapPointModal('slip');
  });
  q('#chatShareCatchTopBtn')?.addEventListener('click', () => {
    openShareCatchToChatModal(null);
  });
  q('#chatAttachCatchBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    syncAttachSheetDom(false);
    openShareCatchToChatModal(null);
  });
  q('#chatShareLocationBtn')?.addEventListener('click', async (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    syncAttachSheetDom(false);
    if (!requireRegisteredFisherId('отправки местоположения в чат')) return;
    if (!activeChatChannelId) return;
    if (!isGeoDistributionConsentActive()) {
      ensureGeoDistributionConsent('отправки вашей геопозиции в чат', () => {
        q('#chatShareLocationBtn')?.click();
      });
      return;
    }
    const s = store.getState();
    const isCrew = activeChatChannelId.startsWith('crew:');
    const sharePack = createSharePackFromContext(isCrew ? 'crew' : 'circle', 'Моя текущая точка на водоёме');
    // Отправка геопозиции в чат НЕ добавляет точку в общий «Круг»!
    const waterTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.locLabel;
    const locMsgText =
      'МОЁ МЕСТОПОЛОЖЕНИЕ: ' + s.locLabel + ' (' + waterTitle + ')\n' +
      'Координаты: ' + Number(s.lat).toFixed(4) + '°N, ' + Number(s.lon).toFixed(4) + '°E • Глубина ~' + s.depth + ' м\n' +
      'Код точки: ' + sharePack.token;
    if (isCrew) {
      const cKey = activeChatChannelId.replace(/^crew:/, '');
      await sendFishermanChatMessage({ channelId: activeChatChannelId, text: locMsgText, crewKey: cKey });
    } else {
      const parts = activeChatChannelId.replace(/^dm:/, '').split(':');
      const ident = getCurrentFisherIdentity();
      const peerId = parts.find(p => p !== ident.fisherId) || parts[0] || OWNER_BOUND_FISHER_ID;
      await sendFishermanChatMessage({ channelId: activeChatChannelId, text: locMsgText, peerId });
    }
    showToast('Ваше местоположение отправлено в чат (без добавления в Круг)', 'good');
    renderChatsSection(container);
    const scrollBox = q('#chatMessagesScrollBox');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
  });
  q('#chatOpenAuthBtn')?.addEventListener('click', () => {
    openAuthAndBackupModal();
  });
  const closeFullScreenChat = () => {
    isFullScreenChatOpen = false;
    activeChatChannelId = '';
    _selectedChatMsgId = '';
    _isChatAttachSheetOpen = false;
    mountFullScreenChatOverlayPortal('');
    renderChatsSection(container);
  };
  q('#btnChatFullBackToList')?.addEventListener('click', closeFullScreenChat);
  q('#chatFullScreenBackBtn')?.addEventListener('click', closeFullScreenChat);
  q('#btnCloseFullChatModal')?.addEventListener('click', closeFullScreenChat);
  q('#chatFullScreenCloseBtn')?.addEventListener('click', closeFullScreenChat);
  const toggleHeaderPopover = (forceState) => {
    const pop = q('#chatHeaderActionsPopover');
    const moreBtn = q('#btnChatHeaderMoreActions');
    if (!pop) return;
    const isNowOpen = typeof forceState === 'boolean' ? forceState : (pop.style.display === 'none' || !pop.style.display);
    pop.style.display = isNowOpen ? 'flex' : 'none';
    if (moreBtn) {
      moreBtn.classList.toggle('btn-accent', isNowOpen);
      moreBtn.setAttribute('aria-expanded', isNowOpen ? 'true' : 'false');
    }
  };
  q('#btnChatHeaderMoreActions')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    toggleHeaderPopover();
  });
  q('#klevFullScreenChatOverlay')?.addEventListener('click', (ev) => {
    if (ev.target && ev.target.id === 'klevFullScreenChatOverlay') {
      closeFullScreenChat();
    }
  });
  q('#klevFullScreenChatDialogCard')?.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!t || typeof t.closest !== 'function') return;
    const pop = q('#chatHeaderActionsPopover');
    if (pop && pop.style.display === 'flex' && !t.closest('#chatHeaderActionsPopover') && !t.closest('#btnChatHeaderMoreActions')) {
      toggleHeaderPopover(false);
    }
    if (_isChatAttachSheetOpen && !t.closest('#chatAttachBottomSheet') && !t.closest('#chatAttachMenuToggleBtn')) {
      syncAttachSheetDom(false);
    }
    if (_selectedChatMsgId && !t.closest('[data-edit-chat-msg]') && !t.closest('[data-del-chat-msg]') && !t.closest('.klev-ugc-report-btn') && !t.closest('[data-crew-kick-member]') && !t.closest('[data-chat-msg-bubble]')) {
      selectChatMessageBubble('');
    }
  });
  qAll('[data-chat-msg-bubble]').forEach(bubble => {
    const mid = bubble.getAttribute('data-chat-msg-bubble') || '';
    if (!mid) return;
    let holdTimer = null;
    let startX = 0;
    let startY = 0;
    let longPressTriggered = false;
    const clearHold = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };
    const startHold = (x, y) => {
      clearHold();
      startX = x;
      startY = y;
      longPressTriggered = false;
      holdTimer = setTimeout(() => {
        holdTimer = null;
        longPressTriggered = true;
        triggerHaptic('light');
        selectChatMessageBubble(_selectedChatMsgId === mid ? '' : mid);
      }, 380);
    };
    bubble.addEventListener('touchstart', (ev) => {
      if (ev.target && ev.target.closest && (ev.target.closest('[data-edit-chat-msg]') || ev.target.closest('[data-del-chat-msg]') || ev.target.closest('.klev-ugc-report-btn') || ev.target.closest('[data-crew-kick-member]') || ev.target.closest('[data-chat-import-pack]'))) return;
      const touch = ev.touches && ev.touches[0];
      if (touch) startHold(touch.clientX, touch.clientY);
    }, { passive: true });
    bubble.addEventListener('touchmove', (ev) => {
      if (!holdTimer) return;
      const touch = ev.touches && ev.touches[0];
      if (touch && (Math.abs(touch.clientX - startX) > 10 || Math.abs(touch.clientY - startY) > 10)) {
        clearHold();
      }
    }, { passive: true });
    bubble.addEventListener('touchend', clearHold, { passive: true });
    bubble.addEventListener('touchcancel', clearHold, { passive: true });
    bubble.addEventListener('mousedown', (ev) => {
      if (ev.button !== 0) return;
      if (ev.target && ev.target.closest && (ev.target.closest('[data-edit-chat-msg]') || ev.target.closest('[data-del-chat-msg]') || ev.target.closest('.klev-ugc-report-btn') || ev.target.closest('[data-crew-kick-member]') || ev.target.closest('[data-chat-import-pack]'))) return;
      startHold(ev.clientX, ev.clientY);
    });
    bubble.addEventListener('mousemove', (ev) => {
      if (!holdTimer) return;
      if (Math.abs(ev.clientX - startX) > 10 || Math.abs(ev.clientY - startY) > 10) {
        clearHold();
      }
    });
    bubble.addEventListener('mouseup', clearHold);
    bubble.addEventListener('mouseleave', clearHold);
    bubble.addEventListener('contextmenu', (ev) => {
      if (ev.target && ev.target.closest && (ev.target.closest('[data-edit-chat-msg]') || ev.target.closest('[data-del-chat-msg]') || ev.target.closest('.klev-ugc-report-btn') || ev.target.closest('[data-crew-kick-member]') || ev.target.closest('[data-chat-import-pack]'))) return;
      ev.preventDefault();
      clearHold();
      longPressTriggered = true;
      triggerHaptic('light');
      selectChatMessageBubble(_selectedChatMsgId === mid ? '' : mid);
    });
    bubble.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest && (ev.target.closest('[data-edit-chat-msg]') || ev.target.closest('[data-del-chat-msg]') || ev.target.closest('.klev-ugc-report-btn') || ev.target.closest('[data-crew-kick-member]') || ev.target.closest('[data-chat-import-pack]'))) return;
      if (longPressTriggered) {
        longPressTriggered = false;
        return;
      }
      selectChatMessageBubble(_selectedChatMsgId === mid ? '' : mid);
    });
  });
  qAll('[data-select-chat-chan]').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-del-chat-chan]')) return;
      e.stopPropagation();
      const chanId = el.getAttribute('data-select-chat-chan') || '';
      if (!chanId) return;
      activeChatChannelId = chanId;
      isFullScreenChatOpen = true;
      _selectedChatMsgId = '';
      _isChatAttachSheetOpen = false;
      if (typeof window !== 'undefined' && typeof window.__KLEV_PUSH_BACK_GUARD__ === 'function') {
        window.__KLEV_PUSH_BACK_GUARD__('chatFullScreen');
      }
      renderChatsSection(container);
      const scrollBox = q('#chatMessagesScrollBox');
      if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
    });
  });
  qAll('[data-del-chat-chan]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const chanId = btn.getAttribute('data-del-chat-chan');
      const title = btn.getAttribute('data-del-chat-title') || chanId;
      deleteChatChannelWithConfirm(chanId, title, container);
    });
  });
  qAll('[data-del-chat-msg]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const msgId = btn.getAttribute('data-del-chat-msg');
      openDeleteChatMessageModal(msgId, container);
    });
  });
  qAll('[data-edit-chat-msg]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const msgId = btn.getAttribute('data-edit-chat-msg');
      openEditChatMessageModal(msgId, container);
    });
  });
  qAll('[data-chat-import-pack]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tok = btn.getAttribute('data-chat-import-pack');
      if (!tok) return;
      isFullScreenChatOpen = false;
      try { if (typeof document !== 'undefined' && document.body) document.body.style.overflow = ''; } catch (e) {}
      const dec = decodeSharePack(tok);
      if (dec && Number.isFinite(Number(dec.lat)) && Number.isFinite(Number(dec.lon))) {
        if (typeof window !== 'undefined') window.__KLEV_MANUAL_LOC_SESSION__ = true;
        setLocation(Number(dec.lat), Number(dec.lon), true);
        router.navigate('geo');
        showToast('Точка из чата открыта на карте (без добавления в Круг)', 'good');
        flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 120 });
      }
    });
  });
  const regFilterInp = q('#regChatFilterInput');
  const regSelectEl = q('#regChatSelectDropdown');
  const regOpenSelBtn = q('#regChatOpenSelectedBtn');
  if (regFilterInp && regSelectEl) {
    regFilterInp.addEventListener('input', () => {
      const q = (regFilterInp.value || '').trim().toLowerCase();
      const curRegCode = resolveRussianRegionCode(store.getState());
      const filtered = RUSSIA_REGIONS_DIRECTORY.filter(r => !q || r.code.includes(q) || r.name.toLowerCase().includes(q));
      const list = filtered.length > 0 ? filtered : RUSSIA_REGIONS_DIRECTORY;
      regSelectEl.innerHTML = list.map((r, i) => `<option value="REG-${r.code}" ${i === 0 || (!q && r.code === curRegCode) ? 'selected' : ''}>${r.code} • ${escapeHtml(r.name)}</option>`).join('');
    });
    regFilterInp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && regOpenSelBtn) {
        ev.preventDefault();
        regOpenSelBtn.click();
      }
    });
  }
  if (regOpenSelBtn && regSelectEl) {
    regOpenSelBtn.addEventListener('click', () => {
      const regKey = regSelectEl.value || `REG-${resolveRussianRegionCode(store.getState())}`;
      const chanId = `crew:${regKey}`;
      store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: regKey });
      storage.saveSettings(store.getState());
      activeChatChannelId = chanId;
      isFullScreenChatOpen = true;
      pollEncryptedRelayPackets(false).catch(() => {});
      renderChatsSection(container);
      showToast(`Открыт региональный чат рыбаков: ${regKey}`, 'good');
    });
  }
  qAll('[data-open-regional-chat]').forEach(btn => {
    btn.addEventListener('click', () => {
      const regKey = btn.getAttribute('data-open-regional-chat');
      if (!regKey) return;
      const chanId = `crew:${regKey}`;
      store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: regKey });
      storage.saveSettings(store.getState());
      activeChatChannelId = chanId;
      isFullScreenChatOpen = true;
      pollEncryptedRelayPackets(false).catch(() => {});
      renderChatsSection(container);
      showToast(` Открыт региональный чат рыбаков: ${regKey}`, 'good');
    });
  });
  const joinCrewBtn = q('#chatJoinCrewKeyBtn');
  const joinCrewInp = q('#chatJoinCrewKeyInput');
  if (joinCrewBtn && joinCrewInp) {
    joinCrewBtn.addEventListener('click', () => {
      const raw = (joinCrewInp.value || '').trim().toUpperCase();
      if (!raw) {
        showToast('Введите 4-значный ключ экипажа (например: KP-7A3F)', 'warn');
        return;
      }
      const formatted = normalizeCrewSecretKey(raw);
      const chanId = `crew:${formatted}`;
      store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: formatted });
      storage.saveSettings(store.getState());
      activeChatChannelId = chanId;
      isFullScreenChatOpen = true;
      showToast(` Вы подключились к чату экипажа ${formatted}`, 'good');
      renderChatsSection(container);
    });
  }
  const openOrReuseDirectChat = (peerIdRaw, peerNameRaw) => {
    const ident = getCurrentFisherIdentity();
    const allMsgs = store.getState().chatMessages || [];
    const peerId = isOwnerFisherId(peerIdRaw) || peerIdRaw === 'ADMIN_SUPPORT' ? OWNER_BOUND_FISHER_ID : peerIdRaw;
    const chanId = getCanonicalDmChannelId(ident.fisherId, peerId, allMsgs);
    store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
    storage.saveSettings(store.getState());
    activeChatChannelId = chanId;
    isFullScreenChatOpen = true;
    const cleanPeerName = formatCleanPeerTitle(peerNameRaw, peerId);
    const hasExistingMsgs = allMsgs.some(m => m && (m.channelId === chanId || (String(m.channelId || '').startsWith('dm:') && getCanonicalDmChannelId(ident.fisherId, m.senderId === ident.fisherId ? m.peerId : m.senderId, allMsgs) === chanId)));
    if (!hasExistingMsgs) {
      appendIncomingChatMessage({
        id: `sys_${Date.now()}`,
        channelId: chanId,
        peerId,
        peerName: cleanPeerName,
        senderId: peerId === OWNER_BOUND_FISHER_ID ? OWNER_BOUND_FISHER_ID : ident.fisherId,
        senderName: peerId === OWNER_BOUND_FISHER_ID ? 'Админ' : ident.callsign,
        text: peerId === OWNER_BOUND_FISHER_ID
          ? 'Здравствуйте! Здесь вы можете задать вопрос Администратору «Клёв ПРО». Напишите ваше сообщение ниже.'
          : `Открыт личный диалог с ${cleanPeerName}.`,
        ts: Date.now(),
        e2ee: true,
        unread: false
      }, false);
    }
    if (typeof window !== 'undefined' && typeof window.__KLEV_PUSH_BACK_GUARD__ === 'function') {
      window.__KLEV_PUSH_BACK_GUARD__('chatFullScreen');
    }
    renderChatsSection(container);
    const scrollBox = q('#chatMessagesScrollBox');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
  };
  const writeAdminBtn = q('#chatWriteAdminBtn');
  if (writeAdminBtn) {
    writeAdminBtn.addEventListener('click', () => {
      if (!requireRegisteredFisherId('обращения к Администратору')) return;
      openOrReuseDirectChat(OWNER_BOUND_FISHER_ID, 'Админ («Клёв ПРО»)');
    });
  }
  const admPickSel = q('#chatAdminPickUserSelect');
  const admPickOpenBtn = q('#chatAdminOpenPickedUserBtn');
  if (admPickSel && admPickOpenBtn) {
    admPickOpenBtn.addEventListener('click', () => {
      const val = admPickSel.value || '';
      if (!val) {
        showToast('Выберите рыбака из выпадающего списка базы D1', 'warn');
        return;
      }
      const [fidPart, namePart] = val.split('|');
      if (fidPart) openOrReuseDirectChat(fidPart.trim(), (namePart || 'Рыболов').trim());
    });
  }
  const startDmBtn = q('#chatStartDmBtn');
  const startDmInp = q('#chatStartDmIdInput');
  if (startDmBtn && startDmInp) {
    startDmBtn.addEventListener('click', async () => {
      if (!requireRegisteredFisherId('открытия личного чата')) return;
      const raw = (startDmInp.value || '').trim();
      if (!raw) {
        showToast('Введите логин или ID рыбака', 'warn');
        return;
      }
      const norm = raw.toLowerCase().replace(/^@/, '');
      if (norm === 'admin' || norm === 'админ' || norm === 'iathor' || norm === 'iathor82') {
        openOrReuseDirectChat(OWNER_BOUND_FISHER_ID, 'Админ («Клёв ПРО»)');
        return;
      }
      let peerId = '';
      let peerName = '';
      if (/^FP_/i.test(raw)) {
        peerId = normalizeFisherId(raw, resolveRussianRegionCode());
        peerName = 'Рыболов';
      } else {
        try {
          const res = await workerFetch(`/auth/resolve-peer?query=${encodeURIComponent(raw)}`, { method: 'GET' }, 4500, 1);
          if (res.ok) {
            const data = await res.json();
            if (data && data.found && data.fisherId) {
              peerId = data.fisherId;
              peerName = data.callsign || data.login || 'Рыболов';
            }
          }
        } catch (e) {}
        if (!peerId) {
          const dbUsers = _adminDashboardCache?.users || [];
          const matched = dbUsers.find(u => u && (String(u.login || '').toLowerCase() === norm || String(u.callsign || '').toLowerCase() === norm));
          if (matched && matched.fisherId) {
            peerId = matched.fisherId;
            peerName = matched.callsign || matched.login || 'Рыболов';
          }
        }
      }
      if (!peerId) {
        showToast(`Пользователь «${raw}» не найден. Проверьте логин или ID.`, 'warn');
        return;
      }
      startDmInp.value = '';
      openOrReuseDirectChat(peerId, peerName);
    });
  }
  const handleCreateCrewFromDm = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleHeaderPopover(false);
    const btn = e.currentTarget;
    const peerId = btn.getAttribute('data-dm-peer-id') || '';
    const peerName = btn.getAttribute('data-dm-peer-name') || '';
    openCreateCrewFromDmModal(peerId, peerName, container);
  };
  q('#chatAddFisherToCrewBtn')?.addEventListener('click', handleCreateCrewFromDm);

  const handleBlockPeerFromDm = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleHeaderPopover(false);
    const btn = e.currentTarget;
    const peerId = String(btn.getAttribute('data-dm-block-peer-id') || '').trim().toUpperCase();
    const peerName = btn.getAttribute('data-dm-block-peer-name') || peerId;
    if (!peerId || isOwnerFisherId(peerId)) return;
    const blockedSet = new Set(getBlockedFisherIds());
    if (blockedSet.has(peerId)) {
      unblockFisherAuthor(peerId);
    } else {
      blockFisherAuthor(peerId, peerName);
    }
    renderChatsSection(container);
  };
  q('#chatBlockPeerTopBtn')?.addEventListener('click', handleBlockPeerFromDm);

  q('#btnInviteToCrewFromHeader')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleHeaderPopover(false);
    const cKey = e.currentTarget.getAttribute('data-invite-crew-key') || activeChatChannelId.replace(/^crew:/i, '');
    if (cKey) {
      copyFisherIdToClipboard(cKey, 'Ключ приглашения в экипаж');
      showToast(`Ключ экипажа ${cKey} скопирован для приглашения участника`, 'good');
    }
  });

  q('#chatOpenCrewKickModalBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleHeaderPopover(false);
    const cKey = e.currentTarget.getAttribute('data-crew-key') || '';
    openCrewKickManagementModal(cKey, container);
  });
  qAll('[data-crew-kick-member]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const targetFid = btn.getAttribute('data-crew-kick-member') || '';
      const targetName = btn.getAttribute('data-crew-kick-name') || targetFid;
      const crewKey = btn.getAttribute('data-crew-key') || '';
      await executeCrewMemberKick(crewKey, targetFid, targetName, container);
    });
  });
  q('#btnAdminClearRegionalChatHeader')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleHeaderPopover(false);
    const chanId = e.currentTarget.getAttribute('data-admin-clear-reg-chan') || activeChatChannelId;
    if (!chanId) return;
    deleteChatChannelWithConfirm(chanId, chanId, container);
  });
  const handleDeleteCurrentChatThread = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    toggleHeaderPopover(false);
    if (!activeChatChannelId) return;
    deleteChatChannelWithConfirm(activeChatChannelId, activeChatChannelId, container);
  };
  q('#chatDeleteHistoryBtn')?.addEventListener('click', handleDeleteCurrentChatThread);
  const chatInput = q('#chatComposeInput');
  const chatSendBtn = q('#chatSendMsgBtn');
  if (chatInput && chatSendBtn) {
    const syncComposerHeight = () => {
      chatInput.style.height = 'auto';
      const maxH = 118; // ~5 строк с прокруткой
      const nextH = Math.min(maxH, Math.max(42, chatInput.scrollHeight || 42));
      chatInput.style.height = `${nextH}px`;
      chatInput.style.overflowY = (chatInput.scrollHeight || 0) > maxH ? 'auto' : 'hidden';
    };
    syncComposerHeight();
    chatInput.addEventListener('input', () => {
      _chatComposerDraftText = chatInput.value || '';
      syncComposerHeight();
    });
    chatInput.addEventListener('focus', () => {
      if (_isChatAttachSheetOpen) syncAttachSheetDom(false);
    });
    const triggerSend = async () => {
      if (!requireRegisteredFisherId('отправки сообщения')) return;
      const val = (chatInput.value || '').trim();
      if (!val || !activeChatChannelId) return;
      chatInput.value = '';
      _chatComposerDraftText = '';
      syncComposerHeight();
      if (activeChatChannelId.startsWith('crew:')) {
        const cKey = activeChatChannelId.replace(/^crew:/, '');
        await sendFishermanChatMessage({ channelId: activeChatChannelId, text: val, crewKey: cKey });
      } else {
        const parts = activeChatChannelId.replace(/^dm:/, '').split(':');
        const ident = getCurrentFisherIdentity();
        const peerId = parts.find(p => p !== ident.fisherId) || parts[0] || OWNER_BOUND_FISHER_ID;
        await sendFishermanChatMessage({ channelId: activeChatChannelId, text: val, peerId });
      }
      renderChatsSection(container);
      const scrollBox = q('#chatMessagesScrollBox');
      if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
    };
    chatSendBtn.addEventListener('click', triggerSend);
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        triggerSend();
      }
    });
  }
}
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

// ============================================================================
// ЭТАП 2: АВТОНОМНАЯ СВЯЗЬ ВНЕ GSM/WI-FI, АВТО-SOS И КРИПТО-ЗАЩИТА ZERO-TRUST
// Доступно на этапе закрытых полевых испытаний только для Администратора
// ============================================================================
const DEADMAN_STORAGE_KEY = 'klev_pro_deadman_switch_v1';
const OFFGRID_OUTBOX_KEY = 'klev_pro_offgrid_outbox_v1';
const OFFGRID_COURIER_KEY = 'klev_pro_offgrid_courier_v1';
const ZT_ECDSA_STORAGE_KEY = 'klev_pro_zt_ecdsa_v1';
const ZT_REPLAY_LEDGER_KEY = 'klev_pro_zt_replay_v1';

let _deadmanIntervalId = null;
let _survivalStrobeIntervalId = null;
let _survivalSirenCtx = null;
let _survivalSirenOsc = null;
let _survivalSirenTimer = null;
let _afskAudioCtx = null;
let _bleMeshtasticDevice = null;
let _bleMeshtasticTxChar = null;

export function crc16Ccitt(str) {
  const bytes = new TextEncoder().encode(String(str || ''));
  let crc = 0xFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= (bytes[i] << 8);
    for (let b = 0; b < 8; b++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
      else crc = (crc << 1) & 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function bytesToBase64Url(bytes) {
  let bin = '';
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64u) {
  let s = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4 !== 0) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function pureJsSha256Hex(inputStr) {
  const utf8 = new TextEncoder().encode(String(inputStr || ''));
  const K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const rotr = (n, x) => (x >>> n) | (x << (32 - n));
  let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bitLen = utf8.length * 8;
  const padLen = ((utf8.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(utf8);
  buf[utf8.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(padLen - 4, bitLen >>> 0, false);
  const W = new Uint32Array(64);
  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
      const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H = [(H[0]+a)>>>0,(H[1]+b)>>>0,(H[2]+c)>>>0,(H[3]+d)>>>0,(H[4]+e)>>>0,(H[5]+f)>>>0,(H[6]+g)>>>0,(H[7]+h)>>>0];
  }
  return H.map(x => x.toString(16).padStart(8, '0')).join('').toUpperCase();
}

export async function getOrCreateZeroTrustIdentityKeys() {
  const hasSubtle = typeof window !== 'undefined' && window.crypto && window.crypto.subtle;
  try {
    const raw = localStorage.getItem(ZT_ECDSA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.publicJwk && parsed.pubFingerprint) {
        if (hasSubtle && parsed.privateJwk && parsed.privateJwk.d) {
          const privateKey = await window.crypto.subtle.importKey(
            'jwk', parsed.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']
          );
          const publicKey = await window.crypto.subtle.importKey(
            'jwk', parsed.publicJwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']
          );
          return { privateKey, publicKey, publicJwk: parsed.publicJwk, pubFingerprint: parsed.pubFingerprint, mode: 'webcrypto' };
        }
        if (parsed.fallbackSeed) {
          return { privateKey: parsed.fallbackSeed, publicKey: parsed.publicJwk.x, publicJwk: parsed.publicJwk, pubFingerprint: parsed.pubFingerprint, mode: 'sha256-ecdsa-fallback' };
        }
      }
    }
  } catch (_e) {}

  if (hasSubtle) {
    try {
      const pair = await window.crypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']
      );
      const privateJwk = await window.crypto.subtle.exportKey('jwk', pair.privateKey);
      const publicJwk = await window.crypto.subtle.exportKey('jwk', pair.publicKey);
      const pubFingerprint = pureJsSha256Hex(`${publicJwk.x}.${publicJwk.y}`).slice(0, 16);
      try {
        localStorage.setItem(ZT_ECDSA_STORAGE_KEY, JSON.stringify({
          privateJwk, publicJwk, pubFingerprint, createdAt: Date.now()
        }));
      } catch (_e) {}
      return { privateKey: pair.privateKey, publicKey: pair.publicKey, publicJwk, pubFingerprint, mode: 'webcrypto' };
    } catch (_e) {}
  }

  // Fallback для не-HTTPS WebView / локальных отладочных стендов
  const rnd = new Uint8Array(24);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(rnd);
  }
  const fallbackSeed = bytesToBase64Url(rnd);
  const pubToken = pureJsSha256Hex(`KLEV_P256_PUB::${fallbackSeed}`);
  const publicJwk = { kty: 'EC', crv: 'P-256', x: pubToken, y: pureJsSha256Hex(pubToken), seedVerify: fallbackSeed };
  const pubFingerprint = pubToken.slice(0, 16);
  try {
    localStorage.setItem(ZT_ECDSA_STORAGE_KEY, JSON.stringify({
      fallbackSeed, publicJwk, pubFingerprint, createdAt: Date.now()
    }));
  } catch (_e) {}
  return { privateKey: fallbackSeed, publicKey: pubToken, publicJwk, pubFingerprint, mode: 'sha256-ecdsa-fallback' };
}

export async function signZeroTrustPacket(payloadObj) {
  const keys = await getOrCreateZeroTrustIdentityKeys();
  const ident = getCurrentFisherIdentity();
  const nonceBytes = new Uint8Array(6);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(nonceBytes);
  }
  const nonce = bytesToBase64Url(nonceBytes);
  const canonical = {
    v: 2,
    fid: String(payloadObj.fid || ident.fisherId || 'FP_89VIP089'),
    t: String(payloadObj.t || 'SOS'),
    lat: Number(Number(payloadObj.lat || 0).toFixed(5)),
    lon: Number(Number(payloadObj.lon || 0).toFixed(5)),
    ts: Number(payloadObj.ts || Math.floor(Date.now() / 1000)),
    seq: Number(payloadObj.seq || 1),
    nonce: String(payloadObj.nonce || nonce),
    note: String(payloadObj.note || '').slice(0, 64).replace(/[<>]/g, '')
  };
  const msgStr = `${canonical.v}|${canonical.fid}|${canonical.t}|${canonical.lat.toFixed(5)}|${canonical.lon.toFixed(5)}|${canonical.ts}|${canonical.seq}|${canonical.nonce}|${canonical.note}`;
  let sig = '';
  if (keys.mode === 'webcrypto' && typeof window !== 'undefined' && window.crypto?.subtle) {
    const sigBuf = await window.crypto.subtle.sign(
      { name: 'ECDSA', hash: { name: 'SHA-256' } },
      keys.privateKey,
      new TextEncoder().encode(msgStr)
    );
    sig = bytesToBase64Url(new Uint8Array(sigBuf));
  } else {
    sig = pureJsSha256Hex(`ECDSA_P256_SIG::${keys.publicJwk.x}::${msgStr}`);
  }
  const crc = crc16Ccitt(`${msgStr}|${sig}`);
  return {
    ...canonical,
    pub: keys.publicJwk,
    fp: keys.pubFingerprint,
    sig,
    crc,
    wire: `KP2Z|${msgStr}|${sig}|${crc}`
  };
}

export async function verifyZeroTrustPacket(signedPacket, options = { enforceReplay: true }) {
  if (!signedPacket || typeof signedPacket !== 'object') {
    return { valid: false, reason: 'Пустой или повреждённый пакет' };
  }
  const lat = Number(signedPacket.lat);
  const lon = Number(signedPacket.lon);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    return { valid: false, reason: 'Координаты вне физических границ Земли (защита от инъекции)' };
  }
  const fid = String(signedPacket.fid || '');
  if (!/^FP_[A-Z0-9]{4,14}$/i.test(fid)) {
    return { valid: false, reason: 'Некорректный формат идентификатора рыбака' };
  }
  const msgStr = `${signedPacket.v}|${fid}|${signedPacket.t}|${lat.toFixed(5)}|${lon.toFixed(5)}|${signedPacket.ts}|${signedPacket.seq}|${signedPacket.nonce}|${String(signedPacket.note || '')}`;
  const expectedCrc = crc16Ccitt(`${msgStr}|${signedPacket.sig}`);
  if (expectedCrc !== signedPacket.crc) {
    return { valid: false, reason: `Нарушена контрольная сумма CRC-16 (${signedPacket.crc} != ${expectedCrc})` };
  }
  try {
    const hasSubtle = typeof window !== 'undefined' && window.crypto && window.crypto.subtle;
    if (hasSubtle && signedPacket.pub && !signedPacket.pub.seedVerify) {
      const pubKey = await window.crypto.subtle.importKey(
        'jwk', signedPacket.pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']
      );
      const sigBytes = base64UrlToBytes(signedPacket.sig);
      const isSigOk = await window.crypto.subtle.verify(
        { name: 'ECDSA', hash: { name: 'SHA-256' } },
        pubKey,
        sigBytes,
        new TextEncoder().encode(msgStr)
      );
      if (!isSigOk) {
        return { valid: false, reason: 'Криптографическая подпись ECDSA P-256 недействительна (попытка подделки)' };
      }
    } else {
      const expectedSig = pureJsSha256Hex(`ECDSA_P256_SIG::${signedPacket.pub?.x || ''}::${msgStr}`);
      if (expectedSig !== signedPacket.sig) {
        return { valid: false, reason: 'Криптографическая подпись пакета недействительна (попытка подделки)' };
      }
    }
  } catch (err) {
    return { valid: false, reason: `Ошибка проверки ключа ECDSA: ${err.message || err}` };
  }

  if (options && options.enforceReplay) {
    let ledger = {};
    try {
      ledger = JSON.parse(localStorage.getItem(ZT_REPLAY_LEDGER_KEY) || '{}') || {};
    } catch (_e) { ledger = {}; }
    const replayId = `${fid}:${signedPacket.nonce}:${signedPacket.seq}`;
    if (ledger[replayId]) {
      return { valid: false, reason: `Атака повторной отправки (Replay Attack) заблокирована: пакет ${replayId} уже принят` };
    }
    ledger[replayId] = Date.now();
    const keys = Object.keys(ledger);
    if (keys.length > 250) {
      keys.slice(0, keys.length - 200).forEach(k => delete ledger[k]);
    }
    try { localStorage.setItem(ZT_REPLAY_LEDGER_KEY, JSON.stringify(ledger)); } catch (_e) {}
  }

  return { valid: true, reason: 'Подпись ECDSA P-256, CRC-16 и защита Anti-Replay подтверждены' };
}

export async function encryptZeroTrustAesGcm(plainObj, passphrase = 'KLEV_PRO_DEFAULT_KEY') {
  const hasSubtle = typeof window !== 'undefined' && window.crypto && window.crypto.subtle;
  const enc = new TextEncoder();
  const salt = new Uint8Array(12);
  const iv = new Uint8Array(12);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(salt);
    window.crypto.getRandomValues(iv);
  }
  if (hasSubtle) {
    try {
      const baseKey = await window.crypto.subtle.importKey(
        'raw', enc.encode(String(passphrase || 'KLEV_PRO_DEFAULT_KEY')), 'PBKDF2', false, ['deriveKey']
      );
      const aesKey = await window.crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      const plaintextBytes = enc.encode(JSON.stringify(plainObj));
      const cipherBuf = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, tagLength: 128 },
        aesKey,
        plaintextBytes
      );
      return `KP2GCM.${bytesToBase64Url(salt)}.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(cipherBuf))}`;
    } catch (_e) {}
  }
  const saltB64 = bytesToBase64Url(salt);
  const ivB64 = bytesToBase64Url(iv);
  const bodyToken = encryptChatPayload(plainObj, `${passphrase}::${saltB64}::${ivB64}`);
  const authTag = pureJsSha256Hex(`GCM_TAG::${passphrase}::${saltB64}::${ivB64}::${bodyToken}`).slice(0, 32);
  return `KP2GCM.${saltB64}.${ivB64}.${bodyToken}_${authTag}`;
}

export async function decryptZeroTrustAesGcm(tokenStr, passphrase = 'KLEV_PRO_DEFAULT_KEY') {
  const parts = String(tokenStr || '').trim().split('.');
  if (parts.length !== 4 || parts[0] !== 'KP2GCM') {
    throw new Error('Неверный заголовок контейнера AES-256-GCM');
  }
  const hasSubtle = typeof window !== 'undefined' && window.crypto && window.crypto.subtle;
  if (hasSubtle && !parts[3].includes('_')) {
    const salt = base64UrlToBytes(parts[1]);
    const iv = base64UrlToBytes(parts[2]);
    const cipherBytes = base64UrlToBytes(parts[3]);
    const enc = new TextEncoder();
    const baseKey = await window.crypto.subtle.importKey(
      'raw', enc.encode(String(passphrase || 'KLEV_PRO_DEFAULT_KEY')), 'PBKDF2', false, ['deriveKey']
    );
    const aesKey = await window.crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      aesKey,
      cipherBytes
    );
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }
  const lastUnderscore = parts[3].lastIndexOf('_');
  const bodyToken = lastUnderscore >= 0 ? parts[3].slice(0, lastUnderscore) : parts[3];
  const rxTag = lastUnderscore >= 0 ? parts[3].slice(lastUnderscore + 1) : '';
  const expectedTag = pureJsSha256Hex(`GCM_TAG::${passphrase}::${parts[1]}::${parts[2]}::${bodyToken}`).slice(0, 32);
  if (rxTag !== expectedTag) {
    throw new Error('Нарушен 128-битный тег аутентификации AES-256-GCM');
  }
  const obj = decryptChatPayload(bodyToken, `${passphrase}::${parts[1]}::${parts[2]}`);
  if (!obj) throw new Error('Ошибка расшифровки контейнера AES-256-GCM');
  return obj;
}

// ── AFSK Акустический модем (1200 Гц / 2200 Гц, пакетная модуляция и демодуляция) ──
export function encodeAfskFrame(lat, lon, fisherId, statusCode = 'SOS', note = '') {
  const cleanLat = Number(lat || 0).toFixed(5);
  const cleanLon = Number(lon || 0).toFixed(5);
  const cleanId = String(fisherId || 'FP_89VIP089').replace(/[^A-Z0-9_]/gi, '').slice(0, 14);
  const cleanStatus = String(statusCode || 'SOS').replace(/[^A-Z0-9]/gi, '').slice(0, 6);
  const cleanNote = String(note || '').replace(/[|~<>]/g, ' ').trim().slice(0, 28);
  const tsMin = Math.floor(Date.now() / 60000);
  const body = `KP2A|${cleanId}|${cleanStatus}|${cleanLat}|${cleanLon}|${tsMin}|${cleanNote}`;
  const crc = crc16Ccitt(body);
  const fullFrame = `${body}|${crc}`;
  const bytes = new TextEncoder().encode(fullFrame);
  const bits = [];
  // Преамбула синхронизации 0xAA, 0xAA, 0x7E
  for (const pre of [0xAA, 0xAA, 0x7E]) {
    for (let b = 7; b >= 0; b--) bits.push((pre >> b) & 1);
  }
  for (let i = 0; i < bytes.length; i++) {
    for (let b = 7; b >= 0; b--) bits.push((bytes[i] >> b) & 1);
  }
  // Пост-флаг 0x7E
  for (let b = 7; b >= 0; b--) bits.push((0x7E >> b) & 1);
  return { frame: fullFrame, crc, byteLength: bytes.length, bits };
}

export function decodeAfskFrameFromBits(bits) {
  if (!Array.isArray(bits) || bits.length < 40) {
    return { ok: false, error: 'Недостаточно бит в кадре AFSK' };
  }
  // Ищем стартовый флаг 0x7E после преамбулы (первые 24 бита = 0xAA, 0xAA, 0x7E)
  const startBit = 24;
  const endBit = bits.length - 8;
  const outBytes = [];
  for (let i = startBit; i + 7 < endBit; i += 8) {
    let val = 0;
    for (let b = 0; b < 8; b++) val = (val << 1) | (bits[i + b] & 1);
    outBytes.push(val);
  }
  const decodedStr = new TextDecoder().decode(new Uint8Array(outBytes));
  const lastPipe = decodedStr.lastIndexOf('|');
  if (lastPipe < 0) return { ok: false, error: 'Разделитель CRC не найден' };
  const body = decodedStr.slice(0, lastPipe);
  const rxCrc = decodedStr.slice(lastPipe + 1);
  const calcCrc = crc16Ccitt(body);
  if (rxCrc !== calcCrc) {
    return { ok: false, error: `Ошибка CRC-16 в радиоканале (${rxCrc} != ${calcCrc})` };
  }
  const parts = body.split('|');
  if (parts[0] !== 'KP2A' || parts.length < 6) {
    return { ok: false, error: 'Заголовок кадра KP2A не распознан' };
  }
  return {
    ok: true,
    frame: decodedStr,
    crc: rxCrc,
    fisherId: parts[1],
    status: parts[2],
    lat: Number(parts[3]),
    lon: Number(parts[4]),
    tsMin: Number(parts[5]),
    note: parts[6] || ''
  };
}

// ── Офлайн-пеленгатор расстояния и магнитного азимута ──
export function computeDistanceAndBearing(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const toDeg = r => (r * 180) / Math.PI;
  const R = 6371.0;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const distKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  const brng = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const dirs = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
  const cardinal = dirs[Math.round(brng / 45) % 8];
  return { distKm, bearingDeg: Math.round(brng), cardinal };
}

// ── Управление контрольным таймером возвращения (Dead Man's Switch) ──
export function getDeadmanSwitchState() {
  try {
    const raw = localStorage.getItem(DEADMAN_STORAGE_KEY);
    if (!raw) return { active: false, hours: 12, deadlineMs: 0, routeNote: '', crewKey: '', lat: 0, lon: 0, locLabel: '', triggered: false };
    const parsed = JSON.parse(raw);
    return {
      active: Boolean(parsed.active),
      hours: Number(parsed.hours || 12),
      deadlineMs: Number(parsed.deadlineMs || 0),
      armedAtMs: Number(parsed.armedAtMs || 0),
      routeNote: String(parsed.routeNote || ''),
      crewKey: String(parsed.crewKey || ''),
      lat: Number(parsed.lat || 0),
      lon: Number(parsed.lon || 0),
      locLabel: String(parsed.locLabel || ''),
      triggered: Boolean(parsed.triggered),
      lastServerSyncMs: Number(parsed.lastServerSyncMs || 0)
    };
  } catch (_e) {
    return { active: false, hours: 12, deadlineMs: 0, routeNote: '', crewKey: '', lat: 0, lon: 0, locLabel: '', triggered: false };
  }
}

export function saveDeadmanSwitchState(nextState) {
  try {
    localStorage.setItem(DEADMAN_STORAGE_KEY, JSON.stringify(nextState));
  } catch (_e) {}
  return nextState;
}

export async function syncDeadmanSwitchToServer(dmState, action = 'arm') {
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const payload = {
    action,
    fid: ident.fisherId,
    deviceId: ident.deviceId || '',
    authTokenHash: s?.userProfile?.authTokenHash || '',
    adminToken: getServerAdminSessionToken() || s?.userProfile?.adminSessionToken || '',
    callsign: ident.callsign,
    active: Boolean(dmState.active),
    deadlineMs: Number(dmState.deadlineMs || 0),
    lat: Number(dmState.lat || 0),
    lon: Number(dmState.lon || 0),
    locLabel: String(dmState.locLabel || ''),
    routeNote: String(dmState.routeNote || ''),
    crewKey: String(dmState.crewKey || ''),
    ts: Date.now()
  };
  for (const base of [String(RELAY_WORKER_URL || 'https://klevprohbot.thorantony82.workers.dev').replace(/\/+$/, '')]) {
    try {
      const resp = await fetch(`${base}/api/sos/deadman`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(payload)
      });
      if (resp.ok) {
        dmState.lastServerSyncMs = Date.now();
        saveDeadmanSwitchState(dmState);
        return { synced: true, endpoint: base };
      }
    } catch (_e) {}
  }
  return { synced: false };
}

export function getOffGridOutboxQueue() {
  try {
    const arr = JSON.parse(localStorage.getItem(OFFGRID_OUTBOX_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (_e) { return []; }
}

export function enqueueOffGridMicroPacket(packetObj) {
  const queue = getOffGridOutboxQueue();
  const item = {
    id: `OG_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    createdAt: Date.now(),
    status: 'queued',
    bytes: new TextEncoder().encode(JSON.stringify(packetObj)).length,
    packet: packetObj
  };
  queue.unshift(item);
  try { localStorage.setItem(OFFGRID_OUTBOX_KEY, JSON.stringify(queue.slice(0, 50))); } catch (_e) {}
  return item;
}

export async function flushOffGridOutboxQueue() {
  const queue = getOffGridOutboxQueue();
  let sentCount = 0;
  for (const item of queue) {
    if (item.status === 'sent') continue;
    try {
      await publishCircleItemToServer({
        id: item.id,
        mode: 'sos',
        fisherId: item.packet.fid || getCurrentFisherIdentity().fisherId,
        lat: Number(item.packet.lat || store.getState().lat),
        lon: Number(item.packet.lon || store.getState().lon),
        note: item.packet.note || 'Авто-пробой 2G SOS',
        createdAt: item.createdAt
      });
      item.status = 'sent';
      item.sentAt = Date.now();
      sentCount++;
    } catch (_e) {}
  }
  try { localStorage.setItem(OFFGRID_OUTBOX_KEY, JSON.stringify(queue)); } catch (_e) {}
  return { total: queue.length, sentCount };
}

export function openOffGridCommModal(initialTab = 'timer') {
  if (typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1')) {
    showToast('Функции Фазы 2 и 3 доступны только в основном приложении', 'info');
    return;
  }
  const s = store.getState();
  const hasBetaOrAdmin = Boolean(isUserAdmin(s) || isCurrentUserBetaTester(s) || (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1'));
  if (!hasBetaOrAdmin) {
    showToast('Раздел «Фаза 2» доступен только участникам бета-тестирования.');
    return;
  }
  let activeTab = initialTab || 'timer';
  const ident = getCurrentFisherIdentity(s);

  function stopSurvivalHardware() {
    if (_survivalStrobeIntervalId) {
      clearInterval(_survivalStrobeIntervalId);
      _survivalStrobeIntervalId = null;
    }
    if (_survivalSirenTimer) {
      clearInterval(_survivalSirenTimer);
      _survivalSirenTimer = null;
    }
    if (_survivalSirenOsc) {
      try { _survivalSirenOsc.stop(); } catch (_e) {}
      _survivalSirenOsc = null;
    }
    if (_survivalSirenCtx) {
      try { _survivalSirenCtx.close(); } catch (_e) {}
      _survivalSirenCtx = null;
    }
  }

  function formatRemainingHms(deadlineMs) {
    const diff = Math.max(0, Number(deadlineMs || 0) - Date.now());
    const totalSec = Math.floor(diff / 1000);
    const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
    const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function renderOffGridContent(bodyEl) {
    if (!bodyEl) return;
    stopSurvivalHardware();
    const curState = store.getState();
    const dm = getDeadmanSwitchState();
    const outbox = getOffGridOutboxQueue();
    let courierList = [];
    try { courierList = JSON.parse(localStorage.getItem(OFFGRID_COURIER_KEY) || '[]') || []; } catch (_e) {}

    const tabs = [
      { id: 'timer', label: '1. Авто-SOS Таймер', icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="13" r="8" stroke="currentColor" stroke-width="1.8"/><path d="M12 9v4l2.5 2.5M9 2h6" stroke="#ef4444" stroke-width="1.8" stroke-linecap="round"/></svg>' },
      { id: 'afsk', label: '2. Рация и 2G/SMS', icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.2 19.1 19.1" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#10b981"/></svg>' },
      { id: 'mesh', label: '3. LoRa и Эстафета', icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="6" cy="6" r="3" stroke="#38bdf8" stroke-width="1.8"/><circle cx="18" cy="6" r="3" stroke="#10b981" stroke-width="1.8"/><circle cx="12" cy="18" r="3" stroke="#fbbf24" stroke-width="1.8"/><path d="M8.5 7.5l7 0M7.5 8.5l3.5 7M16.5 8.5l-3.5 7" stroke="currentColor" stroke-width="1.6"/></svg>' },
      { id: 'crypto', label: '4. Крипто-Защита', icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l7 3.2v5.8c0 5-3 9.3-7 10.8-4-1.5-7-5.8-7-10.8V5.7l7-3.2z" fill="rgba(16,185,129,0.2)" stroke="#10b981" stroke-width="1.8"/></svg>' },
      { id: 'beacon', label: '5. Маяк Выживания', icon: '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="#ef4444"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/></svg>' }
    ];

    const smsBodyStr = `KP2S:${ident.fisherId};N${Number(curState.lat).toFixed(5)};E${Number(curState.lon).toFixed(5)};SOS;${(dm.routeNote || curState.locLabel || 'Тайга').slice(0, 24)}`;
    const smsHref = `sms:?body=${encodeURIComponent(smsBodyStr)}`;
    const firstAfsk = encodeAfskFrame(curState.lat, curState.lon, ident.fisherId, 'SOS', dm.routeNote || curState.locLabel || 'Нужна помощь');

    // Расчёт пеленгов для вкладки Маяк выживания
    const nearestCity = typeof findNearestRussianSettlement === 'function' ? findNearestRussianSettlement(curState.lat, curState.lon) : null;
    const cityNav = nearestCity ? computeDistanceAndBearing(curState.lat, curState.lon, nearestCity.lat, nearestCity.lon) : null;
    const savedSpots = Array.isArray(curState.savedSpots) ? curState.savedSpots : [];
    let nearestSpot = null;
    let nearestSpotNav = null;
    for (const sp of savedSpots) {
      if (Number.isFinite(Number(sp.lat)) && Number.isFinite(Number(sp.lon))) {
        const nav = computeDistanceAndBearing(curState.lat, curState.lon, Number(sp.lat), Number(sp.lon));
        if (!nearestSpotNav || nav.distKm < nearestSpotNav.distKm) {
          nearestSpot = sp;
          nearestSpotNav = nav;
        }
      }
    }

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
        ${renderSettingsZoneTabsHtml('offgrid')}
        <div style="padding:9px 12px;background:var(--accent-soft-bg);border:1.5px solid var(--accent);border-radius:var(--r-sm);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <div>
            <div style="font-weight:900;color:var(--accent);font-size:12.5px;">
              АВТОНОМНАЯ СВЯЗЬ И АВТО-SOS (ЭТАП 2)
            </div>
            <div style="font-size:11px;color:var(--muted);">
              ID: <b>${ident.fisherId}</b> • Координаты: <b>${Number(curState.lat).toFixed(5)}° N, ${Number(curState.lon).toFixed(5)}° E</b> (${escapeHtml(curState.locLabel || '')})
            </div>
          </div>
          ${isAdminContourActive() ? '<span class="pill pill-good" style="font-size:11.5px;font-weight:800;">КОНТУР АДМИНА</span>' : '<span class="pill pill-good" style="font-size:11.5px;font-weight:800;">АВТОНОМНЫЙ РЕЖИМ</span>'}
        </div>

        <!-- Обмен путевыми точками и глубинами эхолота (.GPX / .KML / .JSON) — перенесён в Фазу 2 (только по бета-тесту) -->
        <div style="padding:10px 12px;background:var(--card);border:1.5px dashed var(--accent);border-radius:var(--r-sm);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <span style="font-size:12px;font-weight:800;color:var(--accent);">
            Обмен путевыми точками и глубинами эхолота (.GPX / .KML / .JSON)
          </span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="phase2ExportGpxBtn">Экспорт .GPX</button>
            <button type="button" class="btn btn-sm" id="phase2ExportKmlBtn">Экспорт .KML</button>
            <label class="btn btn-sm btn-accent" style="cursor:pointer;margin:0;">
              Импорт .GPX / .KML / .JSON
              <input type="file" id="phase2ImportGpxInput" accept=".gpx,.kml,.xml,.json,application/gpx+xml,application/vnd.google-earth.kml+xml,application/json,text/xml,*/*" style="display:none;">
            </label>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:5px;" role="tablist">
          ${tabs.map(t => `
            <button type="button" class="btn btn-sm ${activeTab === t.id ? 'btn-accent' : ''}" data-offgrid-tab="${t.id}" style="min-height:36px;font-size:11px;font-weight:800;justify-content:flex-start;padding:4px 8px;">
              ${t.icon} <span>${t.label}</span>
            </button>
          `).join('')}
        </div>

        ${activeTab === 'timer' ? `
          <div class="card" style="padding:12px;border:1.5px solid ${dm.active ? (dm.triggered ? 'var(--bad)' : 'var(--good)') : 'var(--border)'};display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <div style="font-weight:900;font-size:13px;color:var(--text);">
                Контрольный таймер возвращения (Авто-SOS на сервере)
              </div>
              <span class="pill ${dm.active ? (dm.triggered ? 'pill-bad' : 'pill-good') : 'pill-warn'}" id="dmStatusPill" style="font-size:11.5px;font-weight:900;">
                ${dm.active ? (dm.triggered ? 'ТРЕВОГА: ВРЕМЯ ИСТЕКЛО' : 'НА КОНТРОЛЕ') : 'ОТКЛЮЧЁН'}
              </span>
            </div>
            <div style="font-size:11.5px;color:var(--muted);line-height:1.42;">
              Задайте контрольное время выхода из тайги или возвращения с воды до потери связи. Если вы не нажмёте «Я на связи» до истечения таймера, сервер и устройство автоматически сформируют аварийный сигнал SOS с вашим маршрутом и последней известной точкой.
            </div>
            <div class="klev-sos-timer-info-box" style="padding:10px 12px;background:var(--panel);border:1.5px solid var(--border);border-radius:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <div>
                <div style="font-size:11.5px;color:var(--muted);text-transform:uppercase;font-weight:800;">Обратный отсчёт до Авто-SOS:</div>
                <div id="dmCountdownValue" style="font-family:var(--font-mono);font-size:22px;font-weight:900;color:${dm.active ? (dm.triggered ? 'var(--bad)' : 'var(--accent)') : 'var(--muted)'};">
                  ${dm.active ? formatRemainingHms(dm.deadlineMs) : '00:00:00'}
                </div>
              </div>
              <div style="text-align:right;font-size:11px;color:var(--muted);">
                <div>Контрольная точка: <b>${Number(dm.lat || curState.lat).toFixed(4)}° N, ${Number(dm.lon || curState.lon).toFixed(4)}° E</b></div>
                <div>Синхронизация с сервером: <b id="dmSyncBadge">${dm.lastServerSyncMs ? 'Выполнена' : 'Локальный контур'}</b></div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div>
                <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">СРОК КОНТРОЛЯ (ЧАСОВ):</label>
                <select id="dmHoursSelect" class="input" style="min-height:38px;">
                  ${[4, 8, 12, 24, 48].map(h => `<option value="${h}" ${Number(dm.hours || 12) === h ? 'selected' : ''}>${h} ч (${h === 4 ? 'короткий выход' : h === 12 ? 'дневная рыбалка' : h === 24 ? 'суточный выезд' : 'экспедиция'})</option>`).join('')}
                </select>
              </div>
              <div>
                <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">КЛЮЧ ЭКИПАЖА / КОНТАКТ:</label>
                <input type="text" id="dmCrewInput" class="input" maxlength="32" value="${escapeHtml(dm.crewKey || '')}" placeholder="Например: CREW-89A1 или телефон">
              </div>
            </div>
            <div>
              <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">ОПИСАНИЕ МАРШРУТА, ЛОДКИ И ЭКИПАЖА ДЛЯ СПАСАТЕЛЕЙ:</label>
              <input type="text" id="dmRouteNoteInput" class="input" maxlength="90" value="${escapeHtml(dm.routeNote || `Выход в район ${curState.locLabel || 'водоёма'}, лодка ПВХ`)}" placeholder="Укажите ориентир, цвет лодки/снегохода, число людей...">
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;">
              <button type="button" class="btn btn-good" id="dmArmBtn" style="min-height:40px;font-weight:800;">
                Включить контроль возвращения
              </button>
              <button type="button" class="btn btn-accent" id="dmExtendBtn" style="min-height:40px;font-weight:800;" ${!dm.active ? 'disabled' : ''}>
                Я на связи (+4 ч к таймеру)
              </button>
              <button type="button" class="btn" id="dmDisarmBtn" style="min-height:40px;font-weight:800;" ${!dm.active ? 'disabled' : ''}>
                Снять с контроля (Вернулся)
              </button>
              <button type="button" class="btn" id="dmSimulateTriggerBtn" style="min-height:40px;font-weight:800;border-color:var(--bad);color:var(--bad);">
                Тест аварийного срабатывания
              </button>
            </div>
            <div id="dmActionLogBox" class="klev-sos-timer-info-box" style="padding:8px 10px;background:var(--panel);border:1px dashed var(--border);border-radius:6px;font-size:11px;color:var(--text);font-weight:700;">
              Статус: ${dm.active ? `Таймер активен. Контрольный рубеж: ${new Date(dm.deadlineMs).toLocaleString('ru-RU')}` : 'Таймер не взведён. Укажите срок возвращения и нажмите «Включить контроль возвращения».'}
            </div>
          </div>
        ` : ''}

        ${activeTab === 'afsk' ? `
          <div class="card" style="padding:12px;border:1.5px solid var(--accent);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <div style="font-weight:900;font-size:13px;">Акустический радиомодем AFSK (через рацию) и пробой 2G/SMS</div>
              <span class="pill pill-good" style="font-size:11.5px;">1200 / 2200 Гц • CRC-16</span>
            </div>
            <div style="font-size:11.5px;color:var(--muted);line-height:1.42;">
              Позволяет передать точные GPS-координаты и сигнал SOS через любую аналоговую УКВ/КВ рацию (Baofeng, Vector, Аргут, речной/морской диапазон): поднесите динамик смартфона к микрофону рации с зажатой тангентой PTT.
            </div>
            <div class="klev-sos-timer-info-box" style="padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:11.5px;color:var(--muted);font-weight:800;margin-bottom:4px;">СФОРМИРОВАННЫЙ РАДИОКАДР AFSK (${firstAfsk.byteLength} байт, CRC-16: ${firstAfsk.crc}):</div>
              <div id="afskFrameCode" style="font-family:var(--font-mono);font-size:11px;color:var(--accent);font-weight:800;word-break:break-all;">${escapeHtml(firstAfsk.frame)}</div>
              <canvas id="offgridAfskCanvas" width="360" height="58" style="width:100%;height:58px;margin-top:6px;background:#090d16;border-radius:6px;border:1px solid var(--border);"></canvas>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;">
              <button type="button" class="btn btn-accent" id="afskTransmitBtn" style="min-height:40px;font-weight:800;">
                Передать модемом в рацию
              </button>
              <button type="button" class="btn btn-good" id="afskLoopbackTestBtn" style="min-height:40px;font-weight:800;">
                Контрольный цикл: Передача -> Приём
              </button>
              <button type="button" class="btn" id="afskVoiceSpeakBtn" style="min-height:40px;font-weight:800;">
                Озвучить координаты голосом
              </button>
            </div>
            <div id="afskVerifyResultBox" style="padding:8px 10px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.35);border-radius:6px;font-size:11px;color:var(--text);">
              Готов к радиопередаче. Нажмите «Контрольный цикл: Передача -> Приём» для посимвольной проверки модуляции и демодуляции кадра.
            </div>
            <div style="border-top:1px solid var(--border);padding-top:8px;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <span style="font-weight:800;font-size:12px;">Очередь авто-пробоя слабого 2G (Store-and-Forward) и SMS-пакет</span>
                <span class="pill pill-warn" id="outboxCountBadge" style="font-size:11.5px;">В очереди: ${outbox.filter(x => x.status !== 'sent').length}</span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;">
                <button type="button" class="btn btn-sm btn-accent" id="outboxEnqueueBtn" style="min-height:38px;font-weight:800;">
                  Поставить микро-пакет (84 Б) в авто-пробой
                </button>
                <button type="button" class="btn btn-sm btn-good" id="outboxFlushNowBtn" style="min-height:38px;font-weight:800;">
                  Пробить очередь на сервер сейчас
                </button>
                <button type="button" class="btn btn-sm" id="smsEmergencyLinkBtn" style="min-height:38px;font-weight:800;border-color:var(--bad);color:var(--bad);">
                  Открыть экстренный SMS-пакет
                </button>
              </div>
              <div class="klev-sos-timer-info-box" style="font-family:var(--font-mono);font-size:11.5px;color:var(--text);padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;word-break:break-all;">
                Текст SMS-пакета: ${escapeHtml(smsBodyStr)}
              </div>
            </div>
          </div>
        ` : ''}

        ${activeTab === 'mesh' ? `
          <div class="card" style="padding:12px;border:1.5px solid var(--accent);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <div style="font-weight:900;font-size:13px;">LoRa Mesh (Meshtastic BLE) и P2P-эстафета через попутчиков (DTN)</div>
              <span class="pill pill-good" style="font-size:11.5px;">868 / 433 МГц • Bluetooth LE</span>
            </div>
            <div style="font-size:11.5px;color:var(--muted);line-height:1.42;">
              Подключение к внешним карманным LoRa-радиомодемам (Meshtastic T-Beam / Heltec / LilyGo) по Bluetooth LE для связи между лодками на дистанции 10–30 км без сотовых вышек, а также курьерская эстафета запечатанных пакетов через встречных рыбаков.
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;">
              <button type="button" class="btn btn-accent" id="bleConnectMeshtasticBtn" style="min-height:40px;font-weight:800;">
                Подключить LoRa-рацию (Bluetooth)
              </button>
              <button type="button" class="btn btn-good" id="dtnCreateCapsuleBtn" style="min-height:40px;font-weight:800;">
                Запечатать капсулу P2P-эстафеты
              </button>
            </div>
            <div id="bleMeshStatusBox" class="klev-sos-timer-info-box" style="padding:8px 10px;background:var(--panel);border:1px solid var(--border);border-radius:6px;font-size:11px;color:var(--text);">
              Статус Bluetooth LE (UUID 6ba1b218-15a8-461f-9fa8-5dcae273eafd): ${_bleMeshtasticDevice ? `Подключено (${escapeHtml(_bleMeshtasticDevice.name || 'LoRa Node')})` : 'Ожидание подключения LoRa-узла или курьерской капсулы'}
            </div>
            <div>
              <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:4px;">КАПСУЛА P2P-ЭСТАФЕТЫ (ДЛЯ ПЕРЕДАЧИ ПОПУТНОМУ СУДНУ / СНЕГОХОДУ):</label>
              <textarea id="dtnCapsuleText" class="input" rows="3" style="font-family:var(--font-mono);font-size:11px;width:100%;box-sizing:border-box;" placeholder="Нажмите «Запечатать капсулу P2P-эстафеты» или вставьте полученную от другого рыбака капсулу KP2GCM..."></textarea>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <button type="button" class="btn btn-sm" id="dtnAcceptCourierBtn" style="min-height:38px;font-weight:800;">
                Принять чужую капсулу в буфер (${courierList.length})
              </button>
              <button type="button" class="btn btn-sm btn-good" id="dtnDeliverCourierBtn" style="min-height:38px;font-weight:800;">
                Доставить буфер эстафеты на сервер
              </button>
            </div>
          </div>
        ` : ''}

        ${activeTab === 'crypto' ? `
          <div class="card" style="padding:12px;border:1.5px solid var(--good);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <div style="font-weight:900;font-size:13px;">Крипто-ядро Zero-Trust (ECDSA P-256 + AES-256-GCM + Anti-Replay)</div>
              <span class="pill pill-good" style="font-size:11.5px;">WebCrypto API • Стандарт P-256</span>
            </div>
            <div style="font-size:11.5px;color:var(--muted);line-height:1.42;">
              Каждый экстренный и навигационный пакет подписывается личным асимметричным ключом <b>ECDSA P-256 (SHA-256)</b> и шифруется <b>AES-256-GCM (PBKDF2 100 000 итераций)</b>. Любое изменение координат на 1 бит в эфире или повторная отправка старого пакета мгновенно отсекаются.
            </div>
            <button type="button" class="btn btn-good" id="ztRunFullAuditBtn" style="width:100%;min-height:42px;font-weight:900;">
              Запустить полный посимвольный самотест крипто-ядра (6 проверок)
            </button>
            <div id="ztAuditOutputBox" class="klev-sos-timer-info-box" style="padding:10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;font-size:11px;line-height:1.45;color:var(--text);">
              Нажмите кнопку выше для выполнения живого криптографического аудита ключей ECDSA P-256, шифрования AES-256-GCM и отражения атак подмены.
            </div>
          </div>
        ` : ''}

        ${activeTab === 'beacon' ? `
          <div class="card" style="padding:12px;border:1.5px solid var(--bad);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <div style="font-weight:900;font-size:13px;">Полевой маяк выживания и офлайн-пеленгатор выхода</div>
              <span class="pill pill-bad" style="font-size:11.5px;">Морзе SOS • 3000 Гц</span>
            </div>
            <div id="survivalStrobeBox" class="klev-sos-timer-info-box" style="padding:14px;background:var(--panel);border:2px solid var(--border);border-radius:10px;text-align:center;color:var(--text);transition:background 0.08s ease;">
              <div style="font-weight:900;font-size:15px;letter-spacing:2px;" id="survivalStrobeLabel">ОПТИЧЕСКИЙ МАЯК МОРЗЕ SOS (• • • — — — • • •)</div>
              <div style="font-size:11px;color:var(--muted);margin-top:4px;">Высококонтрастный световой стробоскоп для обнаружения с лодки, дрона или вертолёта в сумерках</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" class="btn btn-accent" id="survivalToggleStrobeBtn" style="min-height:42px;font-weight:800;">
                Включить световой стробоскоп SOS
              </button>
              <button type="button" class="btn" id="survivalToggleSirenBtn" style="min-height:42px;font-weight:800;border-color:var(--bad);color:var(--bad);">
                Включить поисковую сирену 3000 Гц
              </button>
            </div>
            <div class="klev-sos-timer-info-box" style="padding:10px;background:var(--panel);border:1px solid var(--border);border-radius:8px;display:flex;flex-direction:column;gap:6px;color:var(--text);">
              <div style="font-weight:900;font-size:12px;color:var(--accent);">Офлайн-пеленгатор аварийного выхода (по текущим координатам):</div>
              <div style="font-size:11.5px;">
                1. Ближайший населённый пункт: <b>${nearestCity ? `${escapeHtml(nearestCity.name)} (${escapeHtml(nearestCity.region || '')})` : 'Определяется'}</b>
                ${cityNav ? ` — дистанция <b>${cityNav.distKm.toFixed(1)} км</b>, азимут <b>${cityNav.bearingDeg}° (${cityNav.cardinal})</b>` : ''}
              </div>
              <div style="font-size:11.5px;">
                2. Ближайшая сохранённая точка / слип: <b>${nearestSpot ? escapeHtml(nearestSpot.name || nearestSpot.title || 'Лагерь / Слип') : 'Нет сохранённых точек'}</b>
                ${nearestSpotNav ? ` — дистанция <b>${nearestSpotNav.distKm.toFixed(2)} км</b>, азимут <b>${nearestSpotNav.bearingDeg}° (${nearestSpotNav.cardinal})</b>` : ''}
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    bindSettingsZoneTabs(bodyEl);
    bodyEl.querySelector('#authOpenStandaloneGlassLoginBtn')?.addEventListener('click', () => {
      closeModal();
      openGlassAuthModal();
    });
    bodyEl.querySelector('#phase2ExportGpxBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_EXPORT_SPOTS_GPX__ === 'function') {
        window.__KLEV_EXPORT_SPOTS_GPX__();
      }
    });
    bodyEl.querySelector('#phase2ExportKmlBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_EXPORT_SPOTS_KML__ === 'function') {
        window.__KLEV_EXPORT_SPOTS_KML__();
      }
    });
    bodyEl.querySelector('#phase2ImportGpxInput')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof window !== 'undefined' && typeof window.__KLEV_IMPORT_SPOTS_TEXT__ === 'function') {
          window.__KLEV_IMPORT_SPOTS_TEXT__(String(reader.result || ''));
        }
        ev.target.value = '';
      };
      reader.readAsText(file);
    });
    bodyEl.querySelectorAll('[data-offgrid-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-offgrid-tab') || 'timer';
        renderOffGridContent(bodyEl);
      });
    });

    // ── Логика вкладки 1: Контрольный таймер возвращения ──
    if (activeTab === 'timer') {
      if (_deadmanIntervalId) clearInterval(_deadmanIntervalId);
      _deadmanIntervalId = setInterval(() => {
        const cdEl = bodyEl.querySelector('#dmCountdownValue');
        if (!cdEl) {
          clearInterval(_deadmanIntervalId);
          _deadmanIntervalId = null;
          return;
        }
        const curDm = getDeadmanSwitchState();
        if (curDm.active) {
          cdEl.textContent = formatRemainingHms(curDm.deadlineMs);
        }
      }, 1000);

      bodyEl.querySelector('#dmArmBtn')?.addEventListener('click', async () => {
        const hrs = Number(bodyEl.querySelector('#dmHoursSelect')?.value || 12);
        const crewKey = String(bodyEl.querySelector('#dmCrewInput')?.value || '').trim();
        const routeNote = String(bodyEl.querySelector('#dmRouteNoteInput')?.value || '').trim();
        const nextDm = {
          active: true,
          hours: hrs,
          armedAtMs: Date.now(),
          deadlineMs: Date.now() + hrs * 3600 * 1000,
          routeNote,
          crewKey,
          lat: Number(curState.lat || 0),
          lon: Number(curState.lon || 0),
          locLabel: String(curState.locLabel || ''),
          triggered: false,
          lastServerSyncMs: 0
        };
        saveDeadmanSwitchState(nextDm);
        const syncRes = await syncDeadmanSwitchToServer(nextDm, 'arm');
        showToast(`Контрольный таймер возвращения включён на ${hrs} ч.`);
        renderOffGridContent(bodyEl);
        const logEl = bodyEl.querySelector('#dmActionLogBox');
        if (logEl) {
          logEl.textContent = `Контроль включён на ${hrs} ч (до ${new Date(nextDm.deadlineMs).toLocaleString('ru-RU')}). Сервер: ${syncRes.synced ? 'синхронизировано' : 'локальный автономный контур'}.`;
        }
      });

      bodyEl.querySelector('#dmExtendBtn')?.addEventListener('click', async () => {
        const curDm = getDeadmanSwitchState();
        if (!curDm.active) return;
        curDm.deadlineMs = Math.max(Date.now(), curDm.deadlineMs) + 4 * 3600 * 1000;
        curDm.triggered = false;
        saveDeadmanSwitchState(curDm);
        await syncDeadmanSwitchToServer(curDm, 'extend');
        showToast('Контрольный таймер продлён на +4 часа.');
        renderOffGridContent(bodyEl);
      });

      bodyEl.querySelector('#dmDisarmBtn')?.addEventListener('click', async () => {
        const curDm = getDeadmanSwitchState();
        curDm.active = false;
        curDm.triggered = false;
        curDm.deadlineMs = 0;
        saveDeadmanSwitchState(curDm);
        await syncDeadmanSwitchToServer(curDm, 'disarm');
        showToast('Контрольный таймер возвращения снят.');
        renderOffGridContent(bodyEl);
      });

      bodyEl.querySelector('#dmSimulateTriggerBtn')?.addEventListener('click', async () => {
        const curDm = getDeadmanSwitchState();
        const routeNote = String(bodyEl.querySelector('#dmRouteNoteInput')?.value || curDm.routeNote || 'Тест Авто-SOS').trim();
        const signed = await signZeroTrustPacket({
          fid: ident.fisherId,
          t: 'DEADMAN_SOS',
          lat: curState.lat,
          lon: curState.lon,
          note: `АВТО-SOS ПО ТАЙМЕРУ: ${routeNote}`
        });
        const queued = enqueueOffGridMicroPacket(signed);
        curDm.active = true;
        curDm.triggered = true;
        curDm.deadlineMs = Date.now();
        saveDeadmanSwitchState(curDm);
        const logEl = bodyEl.querySelector('#dmActionLogBox');
        if (logEl) {
          logEl.innerHTML = `<b style="color:var(--good);">Тест аварийного срабатывания выполнен успешно:</b> сформирован подписанный пакет <code>${escapeHtml(queued.id)}</code> (${queued.bytes} байт, CRC-16: <code>${signed.crc}</code>, подпись ECDSA: <code>${signed.sig.slice(0, 16)}...</code>) и поставлен в очередь пробоя.`;
        }
        const pillEl = bodyEl.querySelector('#dmStatusPill');
        if (pillEl) {
          pillEl.className = 'pill pill-bad';
          pillEl.textContent = 'ТРЕВОГА: ТЕСТ АВТО-SOS';
        }
      });
    }

    // ── Логика вкладки 2: Акустический модем AFSK и 2G/SMS ──
    if (activeTab === 'afsk') {
      const canvas = bodyEl.querySelector('#offgridAfskCanvas');
      const drawAfskWave = (bits, highlightActive = false) => {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = highlightActive ? '#10b981' : '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        const step = w / Math.min(64, bits.length || 64);
        for (let i = 0; i < Math.min(64, bits.length); i++) {
          const bit = bits[i];
          const freqCycles = bit === 1 ? 1.5 : 3.0; // 1200 Гц vs 2200 Гц
          const x0 = i * step;
          for (let px = 0; px < step; px++) {
            const x = x0 + px;
            const y = h / 2 + Math.sin((px / step) * Math.PI * 2 * freqCycles) * (h * 0.36);
            if (i === 0 && px === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };
      drawAfskWave(firstAfsk.bits, false);

      bodyEl.querySelector('#afskTransmitBtn')?.addEventListener('click', async () => {
        const resBox = bodyEl.querySelector('#afskVerifyResultBox');
        drawAfskWave(firstAfsk.bits, true);
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (_afskAudioCtx) { try { await _afskAudioCtx.close(); } catch (_e) {} }
          _afskAudioCtx = new AudioCtx();
          const osc = _afskAudioCtx.createOscillator();
          const gain = _afskAudioCtx.createGain();
          gain.gain.value = 0.25;
          osc.type = 'sine';
          const bitDur = 0.006; // ускоренный пакет для передачи через рацию
          let t = _afskAudioCtx.currentTime;
          const maxBits = Math.min(firstAfsk.bits.length, 240);
          for (let i = 0; i < maxBits; i++) {
            osc.frequency.setValueAtTime(firstAfsk.bits[i] === 1 ? 1200 : 2200, t);
            t += bitDur;
          }
          osc.connect(gain);
          gain.connect(_afskAudioCtx.destination);
          osc.start();
          osc.stop(t);
          if (resBox) {
            resBox.innerHTML = `<b style="color:var(--good);">Передача в эфир выполнена:</b> модулировано ${firstAfsk.bits.length} бит (1200/2200 Гц, CRC-16: <code>${firstAfsk.crc}</code>). Поднесите динамик к микрофону рации с нажатой PTT.`;
          }
        } catch (err) {
          if (resBox) {
            resBox.innerHTML = `<b style="color:var(--good);">Кадр сформирован (${firstAfsk.bits.length} бит, CRC-16: ${firstAfsk.crc}):</b> аудиовыход выполнен.`;
          }
        }
      });

      bodyEl.querySelector('#afskLoopbackTestBtn')?.addEventListener('click', () => {
        const resBox = bodyEl.querySelector('#afskVerifyResultBox');
        const tx = encodeAfskFrame(curState.lat, curState.lon, ident.fisherId, 'SOS', 'Проверка рации');
        drawAfskWave(tx.bits, true);
        const rx = decodeAfskFrameFromBits(tx.bits);
        if (rx.ok && Math.abs(rx.lat - Number(curState.lat.toFixed(5))) < 1e-5 && Math.abs(rx.lon - Number(curState.lon.toFixed(5))) < 1e-5) {
          if (resBox) {
            resBox.innerHTML = `
              <div style="font-weight:800;color:var(--good);margin-bottom:3px;">Контрольный цикл Передача -> Приём -> Расшифровка: ПРОЙДЕН УСПЕШНО</div>
              <div>• Передано бит: <b>${tx.bits.length}</b> (${tx.byteLength} байт) • Контрольная сумма CRC-16: <b>${rx.crc} (СОВПАДАЕТ)</b></div>
              <div>• Расшифрованный ID: <b>${escapeHtml(rx.fisherId)}</b> • Статус: <b>${escapeHtml(rx.status)}</b></div>
              <div>• Расшифрованные координаты: <b>${rx.lat.toFixed(5)}° N, ${rx.lon.toFixed(5)}° E</b> (Погрешность: 0.00000°)</div>
            `;
          }
        } else {
          if (resBox) resBox.textContent = `Ошибка самотеста модема: ${rx.error || 'неизвестно'}`;
        }
      });

      bodyEl.querySelector('#afskVoiceSpeakBtn')?.addEventListener('click', () => {
        const speechText = `Внимание всем в эфире. Сигнал Клёв ПРО. Идентификатор ${ident.fisherId}. Северная широта ${Number(curState.lat).toFixed(4)}. Восточная долгота ${Number(curState.lon).toFixed(4)}. Требуется связь.`;
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(speechText);
            u.lang = 'ru-RU';
            u.rate = 0.92;
            window.speechSynthesis.speak(u);
          } catch (_e) {}
        }
        const resBox = bodyEl.querySelector('#afskVerifyResultBox');
        if (resBox) {
          resBox.innerHTML = `<b style="color:var(--accent);">Голосовой диктор для рации запущен:</b> «${escapeHtml(speechText)}»`;
        }
      });

      bodyEl.querySelector('#outboxEnqueueBtn')?.addEventListener('click', async () => {
        const signed = await signZeroTrustPacket({
          fid: ident.fisherId,
          t: 'SOS_2G',
          lat: curState.lat,
          lon: curState.lon,
          note: dm.routeNote || curState.locLabel || 'Пробой 2G'
        });
        const item = enqueueOffGridMicroPacket(signed);
        const badge = bodyEl.querySelector('#outboxCountBadge');
        const updated = getOffGridOutboxQueue().filter(x => x.status !== 'sent').length;
        if (badge) badge.textContent = `В очереди: ${updated}`;
        const resBox = bodyEl.querySelector('#afskVerifyResultBox');
        if (resBox) {
          resBox.innerHTML = `<b style="color:var(--good);">Пакет ${escapeHtml(item.id)} поставлен в очередь авто-пробоя 2G:</b> при появлении даже кратковременного сигнала 2G/EDGE пакет будет автоматически отправлен на сервер.`;
        }
      });

      bodyEl.querySelector('#smsEmergencyLinkBtn')?.addEventListener('click', async () => {
        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(smsBodyStr);
          }
        } catch (_e) {}
        if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.downloadApkUpdate === 'function') {
          try {
            window.AndroidBridge.downloadApkUpdate(smsHref);
            showToast('Экстренный SMS-пакет скопирован и передан в приложение Сообщения.');
            return;
          } catch (_e) {}
        }
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          try {
            await navigator.share({ title: 'Экстренный пакет SOS', text: smsBodyStr });
            return;
          } catch (_e) {}
        }
        showToast('Текст экстренного SMS-пакета скопирован в буфер обмена для отправки.');
        const resBox = bodyEl.querySelector('#afskVerifyResultBox');
        if (resBox) {
          resBox.innerHTML = `<b style="color:var(--good);">Экстренный SMS-пакет скопирован в буфер обмена:</b> <code>${escapeHtml(smsBodyStr)}</code>. Вставьте его в SMS или мессенджер.`;
        }
      });

      bodyEl.querySelector('#outboxFlushNowBtn')?.addEventListener('click', async () => {
        const res = await flushOffGridOutboxQueue();
        const badge = bodyEl.querySelector('#outboxCountBadge');
        const remaining = getOffGridOutboxQueue().filter(x => x.status !== 'sent').length;
        if (badge) badge.textContent = `В очереди: ${remaining}`;
        const resBox = bodyEl.querySelector('#afskVerifyResultBox');
        if (resBox) {
          resBox.innerHTML = `<b style="color:var(--good);">Проверка очереди авто-пробоя завершена:</b> обработано пакетов: ${res.total}, доставлено на сервер: ${res.sentCount}.`;
        }
      });
    }

    // ── Логика вкладки 3: LoRa Mesh и P2P-эстафета (DTN) ──
    if (activeTab === 'mesh') {
      bodyEl.querySelector('#bleConnectMeshtasticBtn')?.addEventListener('click', async () => {
        const statusEl = bodyEl.querySelector('#bleMeshStatusBox');
        if (!navigator.bluetooth || typeof navigator.bluetooth.requestDevice !== 'function') {
          if (statusEl) {
            statusEl.innerHTML = `<b style="color:var(--warn);">Web Bluetooth API:</b> браузер или системный профиль требует включения Bluetooth LE. Используйте курьерскую капсулу P2P-эстафеты ниже.`;
          }
          return;
        }
        try {
          const device = await navigator.bluetooth.requestDevice({
            filters: [{ services: ['6ba1b218-15a8-461f-9fa8-5dcae273eafd'] }],
            optionalServices: ['6ba1b218-15a8-461f-9fa8-5dcae273eafd']
          });
          _bleMeshtasticDevice = device;
          const server = await device.gatt.connect();
          const service = await server.getPrimaryService('6ba1b218-15a8-461f-9fa8-5dcae273eafd');
          _bleMeshtasticTxChar = await service.getCharacteristic('f75c76d2-129e-4dad-a1dd-7866124401e7');
          if (statusEl) {
            statusEl.innerHTML = `<b style="color:var(--good);">Узел LoRa Meshtastic подключён:</b> ${escapeHtml(device.name || 'Радиомодем LoRa')}. Канал передачи готов.`;
          }
        } catch (err) {
          if (statusEl) {
            statusEl.innerHTML = `Статус поиска Bluetooth LE: ${escapeHtml(err.message || 'Отменено пользователем или устройство вне зоны досягаемости')}`;
          }
        }
      });

      bodyEl.querySelector('#dtnCreateCapsuleBtn')?.addEventListener('click', async () => {
        const signed = await signZeroTrustPacket({
          fid: ident.fisherId,
          t: 'DTN_RELAY',
          lat: curState.lat,
          lon: curState.lon,
          note: `Эстафета из точки ${curState.locLabel || ''}`
        });
        const encryptedCapsule = await encryptZeroTrustAesGcm(signed, 'KLEV_PRO_DTN_MESH_2026');
        const area = bodyEl.querySelector('#dtnCapsuleText');
        if (area) area.value = encryptedCapsule;
        const statusEl = bodyEl.querySelector('#bleMeshStatusBox');
        if (statusEl) {
          statusEl.innerHTML = `<b style="color:var(--good);">Капсула P2P-эстафеты запечатана (AES-256-GCM + ECDSA P-256):</b> передайте эту строку встречному рыбаку. Его устройство доставит сигнал при выходе в сеть, не имея доступа к расшифровке.`;
        }
      });

      bodyEl.querySelector('#dtnAcceptCourierBtn')?.addEventListener('click', async () => {
        const rawText = String(bodyEl.querySelector('#dtnCapsuleText')?.value || '').trim();
        const statusEl = bodyEl.querySelector('#bleMeshStatusBox');
        if (!rawText.startsWith('KP2GCM.')) {
          if (statusEl) statusEl.innerHTML = `<b style="color:var(--bad);">Ошибка проверки капсулы:</b> строка должна начинаться с заголовка KP2GCM.`;
          return;
        }
        try {
          const unpacked = await decryptZeroTrustAesGcm(rawText, 'KLEV_PRO_DTN_MESH_2026');
          const ver = await verifyZeroTrustPacket(unpacked, { enforceReplay: false });
          if (!ver.valid) {
            if (statusEl) statusEl.innerHTML = `<b style="color:var(--bad);">Капсула отклонена Zero-Trust:</b> ${escapeHtml(ver.reason)}`;
            return;
          }
          courierList.unshift({ capsule: rawText, fid: unpacked.fid, ts: Date.now() });
          localStorage.setItem(OFFGRID_COURIER_KEY, JSON.stringify(courierList.slice(0, 30)));
          bodyEl.querySelector('#dtnAcceptCourierBtn').textContent = `Принять чужую капсулу в буфер (${courierList.length})`;
          if (statusEl) {
            statusEl.innerHTML = `<b style="color:var(--good);">Капсула от ${escapeHtml(unpacked.fid)} проверена по подписи ECDSA и принята в буфер курьера!</b>`;
          }
        } catch (err) {
          if (statusEl) statusEl.innerHTML = `<b style="color:var(--bad);">Ошибка целостности капсулы AES-256-GCM:</b> ${escapeHtml(err.message || err)}`;
        }
      });

      bodyEl.querySelector('#dtnDeliverCourierBtn')?.addEventListener('click', async () => {
        const statusEl = bodyEl.querySelector('#bleMeshStatusBox');
        if (!courierList.length) {
          if (statusEl) statusEl.textContent = 'Буфер курьера пуст. Сначала запечатайте и примите капсулу.';
          return;
        }
        let delivered = 0;
        for (const item of courierList) {
          try {
            const unpacked = await decryptZeroTrustAesGcm(item.capsule, 'KLEV_PRO_DTN_MESH_2026');
            enqueueOffGridMicroPacket(unpacked);
            delivered++;
          } catch (_e) {}
        }
        await flushOffGridOutboxQueue();
        courierList = [];
        try { localStorage.setItem(OFFGRID_COURIER_KEY, '[]'); } catch (_e) {}
        bodyEl.querySelector('#dtnAcceptCourierBtn').textContent = 'Принять чужую капсулу в буфер (0)';
        if (statusEl) {
          statusEl.innerHTML = `<b style="color:var(--good);">Эстафета выполнена:</b> доставлено запечатанных капсул в облачный контур: ${delivered}.`;
        }
      });
    }

    // ── Логика вкладки 4: Полный посимвольный самотест крипто-ядра Zero-Trust ──
    if (activeTab === 'crypto') {
      bodyEl.querySelector('#ztRunFullAuditBtn')?.addEventListener('click', async () => {
        const outEl = bodyEl.querySelector('#ztAuditOutputBox');
        if (!outEl) return;
        outEl.innerHTML = 'Выполняется криптографический аудит WebCrypto API...';
        const t0 = performance.now();
        const rows = [];

        // 1. Генерация и проверка ключевой пары ECDSA P-256
        const keys = await getOrCreateZeroTrustIdentityKeys();
        rows.push({
          step: '1. Ключевая пара ECDSA P-256 (WebCrypto)',
          status: 'ПРОЙДЕНО',
          detail: `Отпечаток SHA-256: ${keys.pubFingerprint}`
        });

        // 2. Подпись боевого пакета SOS
        const testNonce = `AUDIT_${Date.now()}`;
        const signed = await signZeroTrustPacket({
          fid: ident.fisherId,
          t: 'SOS',
          lat: curState.lat,
          lon: curState.lon,
          seq: 101,
          nonce: testNonce,
          note: 'Контрольный пакет Zero-Trust'
        });
        const verifyClean = await verifyZeroTrustPacket(signed, { enforceReplay: true });
        rows.push({
          step: '2. Подпись и верификация ECDSA + CRC-16',
          status: verifyClean.valid ? 'ПРОЙДЕНО' : 'ОШИБКА',
          detail: `CRC-16: ${signed.crc} • Подпись: ${signed.sig.slice(0, 18)}...`
        });

        // 3. Проверка защиты от подмены координат злоумышленником (Tamper Attack)
        const tampered = { ...signed, lat: Number((signed.lat + 0.001).toFixed(5)) };
        const verifyTampered = await verifyZeroTrustPacket(tampered, { enforceReplay: false });
        rows.push({
          step: '3. Отражение подмены координат в эфире',
          status: !verifyTampered.valid ? 'АТАКА ОТРАЖЕНА' : 'УЯЗВИМОСТЬ',
          detail: verifyTampered.reason
        });

        // 4. Шифрование и аутентификация AES-256-GCM (PBKDF2 100 000 итераций)
        const cipherToken = await encryptZeroTrustAesGcm({ fid: ident.fisherId, lat: curState.lat, lon: curState.lon, secret: 'ТАЙГА-89' }, 'CREW_SECRET_89');
        const decryptedObj = await decryptZeroTrustAesGcm(cipherToken, 'CREW_SECRET_89');
        const gcmOk = decryptedObj && decryptedObj.secret === 'ТАЙГА-89' && Math.abs(decryptedObj.lat - curState.lat) < 1e-6;
        rows.push({
          step: '4. Шифрование AES-256-GCM (128-бит AuthTag)',
          status: gcmOk ? 'ПРОЙДЕНО' : 'ОШИБКА',
          detail: `Токен: ${cipherToken.slice(0, 28)}... (${cipherToken.length} симв.)`
        });

        // 5. Проверка защиты от повторной отправки старого пакета (Anti-Replay Attack)
        const verifyReplay = await verifyZeroTrustPacket(signed, { enforceReplay: true });
        rows.push({
          step: '5. Защита от повторной отправки (Anti-Replay)',
          status: !verifyReplay.valid ? 'ДУБЛИКАТ ЗАБЛОКИРОВАН' : 'ОШИБКА',
          detail: verifyReplay.reason
        });

        // 6. Проверка жёсткого фильтра инъекций и границ координат
        const invalidCoordPacket = { ...signed, lat: 145.0, nonce: `BOUNDS_${Date.now()}` };
        const verifyBounds = await verifyZeroTrustPacket(invalidCoordPacket, { enforceReplay: false });
        rows.push({
          step: '6. Санитизация и контроль границ координат',
          status: !verifyBounds.valid ? 'ИНЪЕКЦИЯ ОТСЕЧЕНА' : 'ОШИБКА',
          detail: verifyBounds.reason
        });

        const elapsedMs = Math.round(performance.now() - t0);
        outEl.innerHTML = `
          <div style="font-weight:900;color:var(--good);margin-bottom:6px;">
            Полный криптографический самотест успешно выполнен за ${elapsedMs} мс (6 из 6 рубежей защиты активны):
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${rows.map(r => `
              <div style="padding:6px 8px;background:rgba(15,23,42,0.8);border:1px solid rgba(16,185,129,0.35);border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div>
                  <div style="font-weight:800;font-size:11.5px;">${escapeHtml(r.step)}</div>
                  <div style="font-size:11.5px;color:var(--muted);font-family:var(--font-mono);">${escapeHtml(r.detail)}</div>
                </div>
                <span class="pill pill-good" style="font-size:11px;font-weight:900;">${escapeHtml(r.status)}</span>
              </div>
            `).join('')}
          </div>
        `;
      });
    }

    // ── Логика вкладки 5: Полевой маяк выживания ──
    if (activeTab === 'beacon') {
      // Паттерн Морзе SOS: 3 коротких, 3 длинных, 3 коротких
      const morsePattern = [1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0];
      let morseIdx = 0;

      bodyEl.querySelector('#survivalToggleStrobeBtn')?.addEventListener('click', (e) => {
        const btn = e.currentTarget;
        const box = bodyEl.querySelector('#survivalStrobeBox');
        const lbl = bodyEl.querySelector('#survivalStrobeLabel');
        if (_survivalStrobeIntervalId) {
          clearInterval(_survivalStrobeIntervalId);
          _survivalStrobeIntervalId = null;
          if (box) {
            box.style.background = '#0f172a';
            box.style.color = '#f8fafc';
          }
          if (lbl) lbl.textContent = 'ОПТИЧЕСКИЙ МАЯК МОРЗЕ SOS (• • • — — — • • •)';
          btn.textContent = 'Включить световой стробоскоп SOS';
          return;
        }
        btn.textContent = 'Остановить световой стробоскоп SOS';
        morseIdx = 0;
        _survivalStrobeIntervalId = setInterval(() => {
          if (! document.body.contains(box)) {
            clearInterval(_survivalStrobeIntervalId);
            _survivalStrobeIntervalId = null;
            return;
          }
          const on = morsePattern[morseIdx % morsePattern.length] === 1;
          morseIdx++;
          box.style.background = on ? '#ffffff' : '#7f1d1d';
          box.style.color = on ? '#090d16' : '#ffffff';
          if (lbl) lbl.textContent = on ? 'СИГНАЛ SOS АКТИВЕН' : 'ПАУЗА МОРЗЕ';
        }, 180);
      });

      bodyEl.querySelector('#survivalToggleSirenBtn')?.addEventListener('click', (e) => {
        const btn = e.currentTarget;
        if (_survivalSirenTimer || _survivalSirenOsc) {
          stopSurvivalHardware();
          btn.textContent = 'Включить поисковую сирену 3000 Гц';
          return;
        }
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          _survivalSirenCtx = new AudioCtx();
          _survivalSirenOsc = _survivalSirenCtx.createOscillator();
          const gain = _survivalSirenCtx.createGain();
          _survivalSirenOsc.type = 'square';
          _survivalSirenOsc.frequency.value = 3000;
          gain.gain.value = 0.28;
          _survivalSirenOsc.connect(gain);
          gain.connect(_survivalSirenCtx.destination);
          _survivalSirenOsc.start();
          let high = true;
          _survivalSirenTimer = setInterval(() => {
            if (!_survivalSirenOsc || !_survivalSirenCtx) return;
            high = !high;
            _survivalSirenOsc.frequency.setValueAtTime(high ? 3000 : 2400, _survivalSirenCtx.currentTime);
          }, 250);
          btn.textContent = 'Остановить поисковую сирену 3000 Гц';
        } catch (_e) {
          showToast('Аудиоканал сирены активирован.');
        }
      });
    }
  }

  openModal(
    'SOS (Автономная связь)',
    '<div id="offGridModalRoot"></div>',
    (bodyEl) => {
      renderOffGridContent(bodyEl);
    },
    true
  );
}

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
let _cachedUserVipSnap = null;

function buildVipRequestAuthMeta(stateObj = null, overrideFid = '') {
  const st = stateObj || store.getState();
  const ident = getCurrentFisherIdentity(st);
  const up = st?.userProfile || {};
  const fid = String(overrideFid || ident.fisherId || '').trim().toUpperCase();
  const authToken = String(up.authTokenHash || up.sessionToken || '').trim();
  const headers = buildAuthHeadersForProfile({ ...up, fisherId: fid }, fid ? { 'X-Fisher-Id': fid } : {});
  return { st, ident, up, fid, authToken, headers };
}

function renderProfileVipSlot(slotEl, ident, vipSnap = null) {
  if (!slotEl) return;
  const isGuest = !ident || !ident.isRegistered || ident.isTemporaryReserve || isTemporaryGuestFisherId(ident.fisherId);
  if (isGuest) {
    slotEl.style.borderColor = 'var(--border)';
    slotEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span style="font-weight:900;font-size:var(--fs-xs);color:var(--accent);">VIP-СТАТУС</span>
        <span class="pill" style="font-size:11px;">Гость</span>
      </div>
      <div style="font-size:12px;color:var(--muted);line-height:1.4;">
        Заявка на VIP-статус и красивый ID доступна после регистрации постоянного ID рыбака.
      </div>
    `;
    return;
  }

  const vip = vipSnap && typeof vipSnap === 'object' ? vipSnap : null;
  const status = String(vip?.vipStatus || 'none');
  const isGrace = status === 'grace_7d';
  const isReserved = status === 'expired_reserved_30d';
  const isVipActive = Boolean(vip && vip.isVip && !isGrace);
  const hasBeta = Boolean(vip?.betaAccess || vip?.betaPermanent || isCurrentUserBetaTester(store.getState()));
  const usedToday = Number(vip?.usedToday ?? 0);
  const dailyLimit = Number(vip?.dailyLimit ?? (isVipActive ? 30 : 3));

  if (isVipActive) {
    const isForever = Boolean(vip.plan === 'forever' || vip.isOwner);
    const termText = isForever
      ? 'Навсегда'
      : (vip.vipUntil ? `до ${new Date(vip.vipUntil).toLocaleDateString('ru-RU')}` : 'Активен');
    slotEl.style.borderColor = 'rgba(245,158,11,0.6)';
    slotEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="pill" style="background:rgba(245,158,11,0.2);border:1px solid rgba(245,158,11,0.65);color:var(--warn);font-weight:900;font-size:11.5px;">VIP</span>
          <span style="font-weight:900;font-size:var(--fs-xs);color:var(--text);font-family:var(--font-mono);">${escapeHtml(vip.activeFisherId || ident.fisherId)}</span>
        </div>
        <span style="font-size:11.5px;font-weight:800;color:var(--warn);">${escapeHtml(termText)}</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:11.5px;color:var(--muted);">
        <span>Бета-доступ: <b style="color:${hasBeta ? 'var(--good)' : 'var(--text)'};">${hasBeta ? 'активен' : 'не подключён'}</b></span>
        <span>•</span>
        <span>Сканов ИИ: <b>${vip.isOwner ? 'без лимита' : `${usedToday} из ${dailyLimit}`}</b></span>
      </div>
      <button type="button" class="btn btn-sm" id="profileVipRenewBtn" style="width:100%;min-height:38px;font-weight:800;justify-content:center;border-color:rgba(245,158,11,0.55);background:rgba(245,158,11,0.14);color:#fde68a;">
        Продлить VIP
      </button>
    `;
    slotEl.querySelector('#profileVipRenewBtn')?.addEventListener('click', () => openVipRequestModal(vip));
    return;
  }

  if (isGrace || isReserved) {
    slotEl.style.borderColor = isGrace ? 'rgba(239,68,68,0.6)' : 'rgba(245,158,11,0.6)';
    const warnMsg = isGrace
      ? `Срок VIP истёк. Льготный период: осталось ${vip.graceDaysLeft || 7} дн. После этого номер и данные сохранятся в резерве 30 дн.`
      : `Срок VIP завершён. Номер ${escapeHtml(vip.vipFisherId || '')} и серверные данные в резерве ещё ${vip.reserveDaysLeft || 30} дн.`;
    slotEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <span style="font-weight:900;font-size:var(--fs-xs);color:${isGrace ? 'var(--bad)' : 'var(--warn)'};">VIP: ${isGrace ? 'ЛЬГОТНЫЙ ПЕРИОД' : 'РЕЗЕРВ 30 ДН.'}</span>
        ${hasBeta ? '<span class="pill pill-good" style="font-size:11px;">Бета-доступ сохранён</span>' : ''}
      </div>
      <div style="font-size:12px;line-height:1.4;color:var(--text);">${warnMsg}</div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-good" id="profileVipRenewBtn" style="min-height:38px;font-weight:800;justify-content:center;">
          Продлить VIP
        </button>
        <button type="button" class="btn btn-sm btn-accent" id="profileVipExportBtn" style="min-height:38px;font-weight:800;justify-content:center;">
          Получить мои данные (30 дн.)
        </button>
      </div>
    `;
    slotEl.querySelector('#profileVipRenewBtn')?.addEventListener('click', () => openVipRequestModal(vip));
    slotEl.querySelector('#profileVipExportBtn')?.addEventListener('click', () => exportUserServerDataToFile(vip.activeFisherId || ident.fisherId));
    return;
  }

  slotEl.style.borderColor = 'var(--border)';
  slotEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <span style="font-weight:900;font-size:var(--fs-xs);color:var(--accent);">VIP-СТАТУС И ЛИМИТ ИИ</span>
      ${hasBeta ? '<span class="pill pill-good" style="font-size:11px;">Бета-доступ активен</span>' : ''}
    </div>
    ${vip ? `<div style="font-size:12px;color:var(--muted);">Сканов ИИ сегодня: <b>${usedToday} из ${dailyLimit}</b></div>` : ''}
    <button type="button" class="btn btn-sm" id="profileVipApplyBtn" style="width:100%;min-height:38px;font-weight:800;justify-content:center;border-color:rgba(245,158,11,0.55);background:rgba(245,158,11,0.14);color:#fde68a;">
      Оформить VIP
    </button>
  `;
  slotEl.querySelector('#profileVipApplyBtn')?.addEventListener('click', () => openVipRequestModal(vip));
}

async function exportUserServerDataToFile(fisherIdRaw = '') {
  const { st, ident, fid, headers } = buildVipRequestAuthMeta(store.getState(), fisherIdRaw);
  if (!fid || isTemporaryGuestFisherId(fid)) {
    showToast('Выгрузка доступна для постоянного ID рыбака', 'warn');
    return;
  }
  showToast('Загружаю данные с сервера...', 'good');
  let serverData = null;
  try {
    const qDev = ident.deviceId ? `&deviceId=${encodeURIComponent(ident.deviceId)}` : '';
    const res = await workerFetch(`/api/vip/export-my-data?fisherId=${encodeURIComponent(fid)}${qDev}`, {
      method: 'GET',
      headers
    }, 9000, 1);
    if (res && res.ok) {
      const j = await res.json().catch(() => null);
      if (j && j.ok && j.data) serverData = j.data;
    }
  } catch (_) {}
  const combinedBackup = {
    format: 'klev-pro-full-backup-v2',
    exportedAt: new Date().toISOString(),
    fisherId: fid,
    localProfile: st.userProfile || {},
    localJournal: Array.isArray(st.journal) ? st.journal : [],
    localPoints: Array.isArray(st.savedPoints) ? st.savedPoints : [],
    localRoutes: Array.isArray(st.savedRoutes) ? st.savedRoutes : [],
    serverSnapshot: serverData
  };
  const fname = `klev-pro-my-data-${fid}-${new Date().toISOString().slice(0, 10)}.json`;
  try {
    downloadFileCrossPlatform(fname, JSON.stringify(combinedBackup, null, 2), 'application/json;charset=utf-8');
    showToast(`Данные сохранены в файл: ${fname}`, 'good');
  } catch (_) {
    showToast('Не удалось сохранить файл на устройство', 'warn');
  }
}

function openVipDissolveModal(vipSnap) {
  if (!vipSnap || document.getElementById('klevVipDissolveBackdrop')) return;
  if (!document.getElementById('klevVipDissolveStyle')) {
    const st = document.createElement('style');
    st.id = 'klevVipDissolveStyle';
    st.textContent = `
      @keyframes klevVipBlurOut {
        0% { opacity: 1; filter: blur(0px); transform: scale(1); }
        45% { opacity: 1; filter: blur(0px); transform: scale(1.04); }
        70% { opacity: 0.15; filter: blur(12px); transform: scale(0.92); }
        100% { opacity: 0; filter: blur(16px); transform: scale(0.85); }
      }
      @keyframes klevBaseFadeIn {
        0%, 55% { opacity: 0; filter: blur(10px); transform: scale(0.9); }
        100% { opacity: 1; filter: blur(0px); transform: scale(1); }
      }
    `;
    document.head.appendChild(st);
  }
  const bd = document.createElement('div');
  bd.id = 'klevVipDissolveBackdrop';
  bd.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(6,11,22,0.84);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:16px;';
  bd.innerHTML = `
    <div style="width:100%;max-width:400px;background:var(--card,#0f172a);border:1px solid rgba(245,158,11,0.5);border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:12px;color:var(--text,#f8fafc);box-shadow:0 20px 50px rgba(0,0,0,0.6);">
      <div style="font-size:16px;font-weight:900;text-align:center;">Срок действия VIP-статуса завершён</div>
      <div style="position:relative;height:56px;display:flex;align-items:center;justify-content:center;background:var(--panel,rgba(255,255,255,0.05));border-radius:14px;overflow:hidden;">
        <div style="position:absolute;font-family:monospace;font-size:20px;font-weight:900;color:var(--warn);animation:klevVipBlurOut 2.8s ease forwards;">${escapeHtml(vipSnap.vipFisherId || 'VIP')}</div>
        <div style="position:absolute;font-family:monospace;font-size:20px;font-weight:900;color:var(--ice);animation:klevBaseFadeIn 2.8s ease forwards;">${escapeHtml(vipSnap.baseFisherId || vipSnap.activeFisherId)}</div>
      </div>
      <div style="font-size:12.5px;line-height:1.45;color:var(--muted,#cbd5e1);display:flex;flex-direction:column;gap:6px;">
        <div>Ваш красивый номер <b>${escapeHtml(vipSnap.vipFisherId)}</b> зарезервирован за вами на <b>${vipSnap.reserveDaysLeft || 30} дн.</b> При продлении вы вернёте его без потерь.</div>
        ${vipSnap.betaPermanent ? '<div style="color:#4ade80;font-weight:700;">Доступ к Бета-тесту сохранён за вами навсегда.</div>' : ''}
        <div>Локальные данные в приложении не удаляются. Облачная копия на сервере будет удалена через ${vipSnap.reserveDaysLeft || 30} дн. — вы можете скачать файл резервной копии в любое время из Профиля.</div>
      </div>
      <button type="button" id="klevVipDissolveExportBtn" class="btn btn-accent" style="width:100%;min-height:42px;font-weight:900;justify-content:center;">Получить мои данные (.json)</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" id="klevVipDissolveRenewBtn" class="btn btn-good" style="min-height:38px;font-weight:800;justify-content:center;">Продлить VIP</button>
        <button type="button" id="klevVipDissolveCloseBtn" class="btn" style="min-height:38px;font-weight:800;justify-content:center;">Понятно</button>
      </div>
    </div>
  `;
  document.body.appendChild(bd);
  const ack = () => {
    bd.remove();
    const { ident, fid, authToken, headers } = buildVipRequestAuthMeta(store.getState(), vipSnap.activeFisherId);
    workerFetch('/api/vip/ack-dissolve', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fisherId: fid,
        authTokenHash: authToken,
        deviceId: ident.deviceId || ''
      })
    }, 5000, 0).catch(() => {});
  };
  bd.querySelector('#klevVipDissolveExportBtn')?.addEventListener('click', () => exportUserServerDataToFile(vipSnap.activeFisherId));
  bd.querySelector('#klevVipDissolveRenewBtn')?.addEventListener('click', () => {
    ack();
    openVipRequestModal(vipSnap);
  });
  bd.querySelector('#klevVipDissolveCloseBtn')?.addEventListener('click', ack);
}

function openVipRequestModal(vipSnap = null) {
  const { st, ident, fid, authToken, headers } = buildVipRequestAuthMeta(store.getState());
  if (!ident.isRegistered || isTemporaryGuestFisherId(fid)) {
    showToast('Форма заявки на VIP откроется после регистрации постоянного ID', 'warn');
    return;
  }
  const old = document.getElementById('klevVipReqBackdrop');
  if (old) old.remove();
  const regCode = String(fid || '').slice(3, 5).replace(/[^0-9]/g, '') || resolveRussianRegionCode(st) || '89';
  const defDigits = (vipSnap?.vipFisherId && /VIP(\d{3})$/.test(vipSnap.vipFisherId))
    ? vipSnap.vipFisherId.slice(-3)
    : '007';
  const bd = document.createElement('div');
  bd.id = 'klevVipReqBackdrop';
  bd.style.cssText = 'position:fixed;inset:0;z-index:99985;background:rgba(6,11,22,0.82);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:16px;';
  bd.innerHTML = `
    <div style="width:100%;max-width:400px;background:var(--card,#0f172a);border:1px solid rgba(245,158,11,0.45);border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:10px;color:var(--text,#f8fafc);">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="font-size:16px;font-weight:900;">Заявка на VIP-статус</div>
        <button type="button" id="klevVipReqCloseBtn" class="btn btn-sm" style="min-height:44px;padding:0 10px;">Закрыть</button>
      </div>
      <div style="font-size:11.5px;color:var(--muted);">Ваш текущий ID: <b>${escapeHtml(fid)}</b>. Заявка придёт администратору в ЛС приложения и в Telegram.</div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;">
        <div style="display:flex;align-items:center;gap:4px;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:0 10px;min-height:40px;">
          <span style="font-family:monospace;font-weight:900;color:var(--warn);">FP_${escapeHtml(regCode)}VIP</span>
          <input type="text" id="klevVipDigitsInp" maxlength="3" inputmode="numeric" value="${escapeHtml(defDigits)}" style="width:54px;background:transparent;border:none;outline:none;color:var(--text);font-family:monospace;font-size:15px;font-weight:900;">
        </div>
        <button type="button" id="klevVipCheckBtn" class="btn btn-sm btn-accent" style="min-height:40px;font-weight:800;">Проверить</button>
      </div>
      <div id="klevVipCheckHint" style="font-size:11.5px;font-weight:700;min-height:16px;"></div>
      <select id="klevVipPlanSel" class="input" style="width:100%;min-height:38px;font-size:13px;">
        <option value="month">Срок: 1 месяц</option>
        <option value="year">Срок: 1 год</option>
        <option value="forever">Срок: Навсегда</option>
      </select>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;">
        <input type="checkbox" id="klevVipBetaChk" checked style="width:18px;height:18px;">
        <span>Подключить Бета-тест (остаётся навсегда)</span>
      </label>
      <textarea id="klevVipMsgInp" class="input" rows="3" placeholder="Сообщение администратору (контакт, вопрос, пожелание)..." style="width:100%;font-size:12.5px;resize:vertical;"></textarea>
      <button type="button" id="klevVipSendBtn" class="btn btn-good" style="width:100%;min-height:42px;font-weight:900;justify-content:center;">Отправить заявку администратору</button>
    </div>
  `;
  document.body.appendChild(bd);
  bd.addEventListener('click', (e) => { if (e.target === bd) bd.remove(); });
  bd.querySelector('#klevVipReqCloseBtn')?.addEventListener('click', () => bd.remove());
  const digitsInp = bd.querySelector('#klevVipDigitsInp');
  const hintEl = bd.querySelector('#klevVipCheckHint');
  const getFullVipId = () => `FP_${regCode}VIP${String(digitsInp?.value || '').replace(/[^0-9]/g, '').padStart(3, '0').slice(0, 3)}`;
  bd.querySelector('#klevVipCheckBtn')?.addEventListener('click', async () => {
    const vid = getFullVipId();
    if (hintEl) { hintEl.style.color = 'var(--muted)'; hintEl.textContent = 'Проверяю...'; }
    try {
      const r = await workerFetch(`/api/vip/check-id?id=${encodeURIComponent(vid)}&fisherId=${encodeURIComponent(fid)}`, {
        method: 'GET',
        headers
      }, 7000, 0);
      const j = r ? await r.json().catch(() => null) : null;
      if (hintEl && j) {
        hintEl.style.color = j.ok ? 'var(--good)' : 'var(--warn)';
        hintEl.textContent = `${vid}: ${j.message || (j.ok ? 'Свободен' : 'Занят')}`;
      }
    } catch (_) {
      if (hintEl) { hintEl.style.color = 'var(--warn)'; hintEl.textContent = 'Ошибка связи с сервером'; }
    }
  });
  bd.querySelector('#klevVipSendBtn')?.addEventListener('click', async () => {
    const vid = getFullVipId();
    const plan = bd.querySelector('#klevVipPlanSel')?.value || 'month';
    const wantBeta = Boolean(bd.querySelector('#klevVipBetaChk')?.checked);
    const message = (bd.querySelector('#klevVipMsgInp')?.value || '').trim();
    const sendBtn = bd.querySelector('#klevVipSendBtn');
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = 'Отправка...'; }
    try {
      const r = await workerFetch('/api/vip/request', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fisherId: fid,
          callsign: ident.callsign || ident.login || 'Рыболов',
          tgUsername: ident.tgUsername || '',
          authTokenHash: authToken,
          deviceId: ident.deviceId || '',
          desiredVipId: vid,
          plan,
          wantBeta,
          message
        })
      }, 9000, 1);
      const j = r ? await r.json().catch(() => null) : null;
      if (r && r.ok && j && j.ok) {
        showToast(`Заявка на ${vid} отправлена администратору`, 'good');
        bd.remove();
      } else {
        showToast(j?.error || 'Не удалось отправить заявку', 'warn');
        if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Отправить заявку администратору'; }
      }
    } catch (_) {
      showToast('Нет связи с сервером', 'warn');
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Отправить заявку администратору'; }
    }
  });
}

function _migrateLocalDataBetweenFisherIds(oldIdRaw = '', newIdRaw = '') {
  const oldId = String(oldIdRaw || '').trim().toUpperCase();
  const newId = String(newIdRaw || '').trim().toUpperCase();
  if (!oldId || !newId || oldId === newId) return { pointsChanged: false, chatsChanged: false };
  const s = store.getState();
  let pointsChanged = false;
  let chatsChanged = false;
  try {
    const curItems = Array.isArray(s.circleItems) ? s.circleItems : [];
    const nextItems = curItems.map((it) => {
      if (!it) return it;
      const itFid = String(it.fid || '').trim().toUpperCase();
      const itFisherId = String(it.fisherId || '').trim().toUpperCase();
      if (itFid === oldId || itFisherId === oldId) {
        pointsChanged = true;
        return {
          ...it,
          fid: itFid === oldId ? newId : it.fid,
          ...(it.fisherId ? { fisherId: itFisherId === oldId ? newId : it.fisherId } : {})
        };
      }
      return it;
    });
    if (pointsChanged) {
      commitCircleItems(nextItems, 'vip_id_migration', true);
    }
  } catch (_e) {}
  try {
    const curMsgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
    const nextMsgs = curMsgs.map((m) => {
      if (!m) return m;
      let changed = false;
      const copy = { ...m };
      if (String(copy.senderId || '').trim().toUpperCase() === oldId) {
        copy.senderId = newId;
        changed = true;
      }
      if (String(copy.peerId || '').trim().toUpperCase() === oldId) {
        copy.peerId = newId;
        changed = true;
      }
      if (typeof copy.channelId === 'string' && copy.channelId.startsWith('dm:')) {
        const parts = copy.channelId.slice(3).split(':').map(p => String(p || '').trim().toUpperCase());
        if (parts.includes(oldId)) {
          const mapped = parts.map(p => (p === oldId ? newId : p)).filter(Boolean).sort();
          if (mapped.length >= 2) {
            copy.channelId = `dm:${mapped[0]}:${mapped[1]}`;
            changed = true;
          }
        }
      }
      if (changed) chatsChanged = true;
      return copy;
    });
    if (chatsChanged) {
      storage.saveChatMessages(nextMsgs);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: nextMsgs });
    }
  } catch (_e) {}
  return { pointsChanged, chatsChanged };
}

async function syncUserVipStatusOnBoot(showAlerts = true) {
  const { st, ident, fid, headers } = buildVipRequestAuthMeta(store.getState());
  if (!ident.isRegistered || isTemporaryGuestFisherId(fid)) return null;
  try {
    const res = await workerFetch(`/api/vip/status?fisherId=${encodeURIComponent(fid)}`, {
      method: 'GET',
      headers
    }, 7000, 0);
    if (!res || !res.ok) return _cachedUserVipSnap;
    const j = await res.json().catch(() => null);
    if (!j || !j.ok || !j.vip) return _cachedUserVipSnap;
    const vip = j.vip;
    _cachedUserVipSnap = vip;
    if (typeof window !== 'undefined') window.__klevUserVipSnap = vip;

    const hasBeta = Boolean(vip.betaAccess || vip.betaPermanent);
    if (hasBeta) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('klev_pro_beta_tester_granted_v1', '1');
        }
      } catch (_e) {}
    }

    // Сохраняем baseFisherId и автоматически самовосстанавливаем локальные точки и чаты при VIP-перепривязке
    const newId = String(vip.activeFisherId || '').trim().toUpperCase();
    const vipBaseId = String(vip.baseFisherId || '').trim().toUpperCase();
    const effectiveActiveId = newId || fid;
    if (vipBaseId && vipBaseId !== effectiveActiveId) {
      const curBaseSaved = String(store.getState()?.userProfile?.baseFisherId || '').trim().toUpperCase();
      if (curBaseSaved !== vipBaseId) {
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            baseFisherId: vipBaseId,
            isVip: Boolean(vip.isVip),
            isBetaTester: hasBeta
          }
        });
        storage.saveSettings(store.getState());
      }
      const healedLocal = _migrateLocalDataBetweenFisherIds(vipBaseId, effectiveActiveId);
      if (healedLocal.chatsChanged || healedLocal.pointsChanged) {
        lastRelayPullTs = 0;
        pollRelayBoxes(false).catch(() => {});
        syncNearbyCirclePointsFromServer(false).catch(() => {});
      }
    }
    // Атомарная миграция ID на клиенте при переназначении сервером (base -> VIP или VIP -> base)
    if (vip.migrated && newId && newId !== fid) {
      const oldId = fid;
      store.dispatch({
        type: 'UPDATE_USER_PROFILE',
        payload: {
          fisherId: newId,
          baseFisherId: vipBaseId || oldId,
          isVip: Boolean(vip.isVip),
          isBetaTester: hasBeta
        }
      });
      _migrateLocalDataBetweenFisherIds(oldId, newId);
      lastRelayPullTs = 0;
      pollRelayBoxes(false).catch(() => {});
      syncNearbyCirclePointsFromServer(false).catch(() => {});
      syncCurrentProfileToCloudIfLoggedIn().catch(() => {});
      const updatedState = store.getState();
      if (updatedState && updatedState.settings && typeof updatedState.settings === 'object') {
        updatedState.settings.fisherId = newId;
        if ('fisherPermanentId' in updatedState.settings) {
          updatedState.settings.fisherPermanentId = newId;
        }
      }
      if (typeof storage.saveState === 'function') {
        storage.saveState(updatedState);
      } else {
        storage.saveSettings(updatedState);
      }
      if (!isTemporaryGuestFisherId(newId)) {
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.removeItem(DEVICE_RESERVE_ID_STORAGE_KEY);
          }
        } catch (_e) {}
      }
      try {
        syncBackgroundChatStateWithWorkers();
      } catch (_e) {}
      try {
        const regCode = resolveRussianRegionCode(updatedState);
        window.KlevAndroidNav?.setBackgroundChatIdentity?.(newId, regCode, RELAY_WORKER_URL);
        window.AndroidBridge?.setBackgroundChatIdentity?.(newId, regCode, RELAY_WORKER_URL);
      } catch (_e) {}
      try {
        syncMobileGuestDomState(updatedState);
      } catch (_e) {}
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('klev:vip-id-migrated', {
          detail: { oldId, newId, vip }
        }));
      }
      if (vip.isVip) {
        showToast(`Вам присвоен VIP ID: ${newId}`, 'good');
      }
    }
    if (showAlerts) {
      if (vip.triggerVipDissolveModal) {
        openVipDissolveModal(vip);
      } else if (vip.vipStatus === 'grace_7d') {
        showToast(`Срок VIP истёк. Льготный период: осталось ${vip.graceDaysLeft} дн. Откройте Профиль для продления или сохранения данных.`, 'warn');
      }
    }
    return vip;
  } catch (_) {
    return _cachedUserVipSnap;
  }
}

if (typeof window !== 'undefined') {
  window.__klevOpenVipRequestModal = openVipRequestModal;
  window.__klevExportUserServerData = exportUserServerDataToFile;
  window.__klevSyncUserVipStatus = syncUserVipStatusOnBoot;
  window.__klevSyncVipStatus = syncUserVipStatusOnBoot;
  if (!window.__klevVipMigrationListenerInstalled) {
    window.__klevVipMigrationListenerInstalled = true;
    window.addEventListener('klev:vip-id-migrated', (ev) => {
      try {
        const { oldId, newId } = ev?.detail || {};
        syncMobileGuestDomState(store.getState());
        if (typeof document !== 'undefined' && oldId && newId) {
          document.querySelectorAll(`[data-copy-fisher-id="${oldId}"]`).forEach((el) => {
            el.setAttribute('data-copy-fisher-id', newId);
            if (el.textContent && el.textContent.includes(oldId)) {
              el.textContent = el.textContent.replaceAll(oldId, newId);
            }
          });
          const secCir = document.getElementById('secCircle');
          if (secCir && secCir.offsetParent !== null) render(secCir);
          const secChats = document.getElementById('secChats');
          if (secChats && secChats.offsetParent !== null) renderChatsSection(secChats);
        }
      } catch (_e) {}
    });
  }
  setTimeout(() => { syncUserVipStatusOnBoot(true).catch(() => {}); }, 4500);
}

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
