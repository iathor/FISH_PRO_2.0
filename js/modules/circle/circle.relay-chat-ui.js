/**
 * @file circle.relay-chat-ui.js
 * @description Подмодуль шифрованного релея, опроса пакетов, уведомлений,
 * двустороннего удаления чатов/сообщений, управления экипажами и событий чата (вынесен из circle.module.js).
 */
import { events } from '../../core/events.js?v=2.9.2-r286';
import { workerFetch, pullRelayPackets, syncNearbyCirclePointsFromServer } from './circle.api.js?v=2.9.2-r286';
import { formatCleanPeerTitle, mountFullScreenChatOverlayPortal } from './circle.chat.js?v=2.9.2-r286';
import { encryptChatPayload, decryptChatPayload } from './circle.crypto.js?v=2.9.3-r333';
import { getBlockedFisherIds, getBlockedByPeersList, saveBlockedByPeersList, isPeerBlockingMe, getCrewKickedIdsForCrew } from './circle.moderation.js?v=2.9.3-r333';
import { decodeSharePack, createSharePackFromContext, openShareCatchToChatModal, openAddThematicMapPointModal } from './circle.share-points.js?v=2.9.3-r342';
import { syncCurrentProfileToCloudIfLoggedIn, openGlassAuthModal, openAuthAndBackupModal } from './circle.auth-sync.js?v=2.9.3-r342';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { storage, safeJsonParse } from '../../core/storage.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import {
  escapeHtml,
  showToast,
  openModal,
  closeModal,
  copyFisherIdToClipboard,
  triggerSystemNotificationCrossPlatform,
  requestSystemNotificationsAccess,
  flashHighlightElement,
  isGeoDistributionConsentActive,
  ensureGeoDistributionConsent
} from '../../ui/components.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import {
  OWNER_BOUND_FISHER_ID,
  OWNER_SECONDARY_FISHER_ID,
  isAdminContourActive,
  getActiveAdminToken,
  isOwnerFisherId,
  getServerAdminSessionToken
} from '../admin/admin.auth.js?v=2.9.2-r286';
import { setLocation } from '../geo/geo.module.js?v=2.9.2-r286';

let _host = {};
export function bindRelayChatUiHost(host = {}) {
  _host = host || {};
}

export function checkMissedBackgroundChatMessagesOnStartup() {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    const s = store.getState();
    const ident = _host.getCurrentFisherIdentity(s);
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
    const prevBgTs = Math.max(Number(localStorage.getItem(_host.LAST_BG_NOTIFIED_MSG_TS_KEY)) || 0, nativeLastTs);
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
      _host.playNotificationPing('normal');
      triggerSystemNotificationCrossPlatform(title, body, isCrew ? 'crew' : 'dm', {
        category: isCrew ? 'crew' : 'dm',
        subTab: 'chats',
        channelId: chanId
      });
    }
    if (maxTs > prevBgTs) {
      localStorage.setItem(_host.LAST_BG_NOTIFIED_MSG_TS_KEY, String(maxTs));
    }
    _host.syncBackgroundChatStateWithWorkers();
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
    _host.activeChatChannelId = chanId;
    _host.isFullScreenChatOpen = true;
    _host._selectedChatMsgId = '';
    _host._isChatAttachSheetOpen = false;
    syncCircleNavBadge();
    if (isAdminContourActive()) {
      router.navigate('admin');
      _host.switchAdminWorkspaceTab('moderation', { keepChatOpen: true });
    } else {
      router.navigate('chats');
      _host.renderChatsSection();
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
    _host.isFullScreenChatOpen = false;
    _host.activeChatChannelId = '';
    _host._selectedChatMsgId = '';
    _host._isChatAttachSheetOpen = false;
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
      _host.switchAdminWorkspaceTab('moderation');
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
  const ident = _host.getCurrentFisherIdentity(s);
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

  _host.playNotificationPing(category === 'sos' ? 'sos' : 'normal');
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
// Подмодуль пакетов обмена, гексагонов и модалок точек вынесен в ./circle.share-points.js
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
    _host.renderChatsSection(secChats);
  }
  const admChatsBox = typeof document !== 'undefined' ? document.getElementById('admEmbeddedChatsBox') : null;
  if (admChatsBox) {
    _host.renderChatsSection(admChatsBox);
  } else if (_host.isFullScreenChatOpen) {
    _host.renderChatsSection();
  }
  syncCircleNavBadge();
}
export async function pushEncryptedRelayPacket({ id = '', msgId = '', channelId, cipherPayload, kind = 'chat', regionGrid = '', crewKey = '', peerId = '' }, fromOutbox = false) {
  const ident = _host.getCurrentFisherIdentity();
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
    _host._enqueueOutboxRelay({ ...pktPayload, _k: outboxKey });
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
        _host.applyServerModerationSanctionState(rData.sanction);
      }
      if (rData && rData.ok === false) {
        _host._removeOutboxRelay(outboxKey);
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
        _host._removeOutboxRelay(outboxKey);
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
  if (_host._relayPollInFlight && !manual) return 0;
  _host._relayPollInFlight = true;
  try {
    const s = store.getState();
    const ident = _host.getCurrentFisherIdentity(s);
    const gridKey = `GRID_${Math.round(s.lat)}_${Math.round(s.lon)}`;
    const myRegCode = _host.resolveRussianRegionCode(s);
    const crewBoxes = ident.unlockedCrewKeys.map(k => `CREW_${String(k).toUpperCase()}`);
    const regChatBox = `CREW_REG-${myRegCode}`;
    if (!crewBoxes.includes(regChatBox)) crewBoxes.push(regChatBox);
    if (_host.activeChatChannelId && _host.activeChatChannelId.startsWith('crew:')) {
      const actCrewBox = `CREW_${_host.activeChatChannelId.replace(/^crew:/, '').toUpperCase()}`;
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
    const effectiveSince = hasLocalChats ? _host.lastRelayPullTs : 0;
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
      _host.receiveRemotePolicyBroadcastOnClient(data.policyState, { triggerModal: true });
    }
    if (Array.isArray(data?.blockedByPeers)) {
      saveBlockedByPeersList(data.blockedByPeers);
    }
    if (data?.sanction && typeof data.sanction === 'object') {
      _host.applyServerModerationSanctionState(data.sanction);
    }
    if (data?.crewKicks && typeof data.crewKicks === 'object') {
      for (const [ck, fidsArr] of Object.entries(data.crewKicks)) {
        if (Array.isArray(fidsArr)) {
          fidsArr.forEach(fid => _host.addCrewKickedMemberLocal(ck, fid));
        }
      }
    }
    const packets = Array.isArray(data?.packets) ? data.packets : [];
    let newCount = 0;
    let stateChanged = false;
    for (const pkt of packets) {
      if (!pkt) continue;
      if (pkt.ts && pkt.ts > _host.lastRelayPullTs) {
        _host.lastRelayPullTs = pkt.ts;
        stateChanged = true;
      }
      if (pkt.id && _host._seenRelayPacketIds.has(pkt.id)) continue;
      if (pkt.id) {
        _host._seenRelayPacketIds.add(pkt.id);
        stateChanged = true;
      }
      if (pkt.kind === 'circle_del') {
        const delTargetId = pkt.targetId || pkt.itemId;
        if (delTargetId) {
          _host._explicitlyDeletedLocalIds.add(delTargetId);
          stateChanged = true;
          const curItems = store.getState().circleItems || [];
          if (curItems.some(x => x && x.id === delTargetId)) {
            const filtered = curItems.filter(x => x && x.id !== delTargetId);
            _host.commitCircleItems(filtered, 'relay_delete');
            syncCircleNavBadge();
          }
        }
        continue;
      }
      if (pkt.kind === 'policy_broadcast' && pkt.cipherPayload) {
        const polPkt = safeJsonParse(pkt.cipherPayload, null);
        if (polPkt && polPkt.policyVersion) {
          _host.receiveRemotePolicyBroadcastOnClient(polPkt, { triggerModal: true });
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
          _host._explicitlyDeletedLocalIds.add(msgObj.targetMsgId);
          _host._persistRelaySyncState();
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
          _host.addCrewKickedMemberLocal(msgObj.crewKey, msgObj.targetFisherId);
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
            const canonicalWipeChan = _host.getCanonicalDmChannelId(ident.fisherId, senderUp, curMsgs);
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
              if (m.id) _host._seenRelayPacketIds.add(m.id);
              if (m.ts && m.ts > wipeTs + 5000) return true;
              return false;
            }
            return true;
          });
          const effectiveDelTs = Math.max(Date.now(), wipeTs);
          wipeChannelIds.forEach(cid => {
            _host._deletedChatTimestamps.set(cid, effectiveDelTs);
          });
          if (senderUp && !isSameFisherOrOwnerAlias(senderUp, ident)) {
            _host._deletedChatTimestamps.set(`peer:${senderUp}`, effectiveDelTs);
            if (isOwnerFisherId(senderUp)) {
              _host._deletedChatTimestamps.set(`peer:${OWNER_BOUND_FISHER_ID}`, effectiveDelTs);
              _host._deletedChatTimestamps.set(`peer:${OWNER_SECONDARY_FISHER_ID}`, effectiveDelTs);
            }
          }
          _host._persistRelaySyncState();
          storage.saveChatMessages(nextMsgs);
          store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: nextMsgs });
          wipeChannelIds.forEach(cid => {
            if (!nextMsgs.some(m => m && m.channelId === cid)) {
              store.dispatch({ type: 'DELETE_CHAT_CHANNEL', payload: cid });
            }
          });
          storage.saveSettings(store.getState());
          if (_host.activeChatChannelId && wipeChannelIds.has(_host.activeChatChannelId)) {
            _host.activeChatChannelId = '';
            _host.isFullScreenChatOpen = false;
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
              _host.renderChatsSection(secChats);
            }
            const admChatsBox = document.getElementById('admEmbeddedChatsBox');
            if (admChatsBox) {
              _host.renderChatsSection(admChatsBox);
            } else if (_host.isFullScreenChatOpen) {
              _host.renderChatsSection();
            }
          }
        }
      }
    }
    if (stateChanged) {
      _host._persistRelaySyncState();
    }
    if (manual) {
      showToast(newCount > 0 ? ` Получено новых зашифрованных пакетов: ${newCount}` : ' Новых внешних пакетов в очереди нет', 'good');
    }
    _host._relayPollInFlight = false;
    return newCount;
  } catch (e) {
    _host._relayPollInFlight = false;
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
  if (_host._explicitlyDeletedLocalIds.has(msgObj.id)) return false;
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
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
      normalizedChanId = _host.getCanonicalDmChannelId(ident.fisherId, otherFid, existing);
    }
  }
  const msgTs = Number(msgObj.ts) || 0;
  const senderNameNorm = String(msgObj.senderName || msgObj.peerName || '').trim().toLowerCase();
  const delChanTs = _host._deletedChatTimestamps.get(normalizedChanId) || _host._deletedChatTimestamps.get(String(msgObj.channelId || '')) || 0;
  const delPeerTs = otherFid ? (_host._deletedChatTimestamps.get(`peer:${String(otherFid).toUpperCase()}`) || 0) : 0;
  const delNameTs = senderNameNorm ? (_host._deletedChatTimestamps.get(`name:${senderNameNorm}`) || 0) : 0;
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
    unread: !isMine && (s.route !== 'chats' || !_host.isFullScreenChatOpen || _host.activeChatChannelId !== normalizedChanId)
  };
  const updated = [...existing, record].slice(-500);
  storage.saveChatMessages(updated);
  store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: updated });
  try {
    if (msgTs > 0 && typeof localStorage !== 'undefined') {
      const prevTs = Number(localStorage.getItem(_host.LAST_BG_NOTIFIED_MSG_TS_KEY)) || 0;
      if (msgTs > prevTs) localStorage.setItem(_host.LAST_BG_NOTIFIED_MSG_TS_KEY, String(msgTs));
    }
  } catch (_e) {}
  syncCircleNavBadge();
  _host.syncBackgroundChatStateWithWorkers();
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
  if (!_host.requireRegisteredFisherId('отправки сообщения в чат')) return null;
  const muteErr = _host.checkActiveChatMuteRestriction();
  if (muteErr) {
    showToast(muteErr, 'warn');
    return null;
  }
  const cleanText = String(text || '').trim();
  if (!cleanText) return null;
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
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
    const ident = _host.getCurrentFisherIdentity(s);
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
        ${_host.renderSettingsZoneTabsHtml('notif')}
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
    _host.bindSettingsZoneTabs(bodyEl);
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
        _host.playNotificationPing('normal', mode);
        showToast(mode === 'sonar_wav' ? 'Выбран звук сонара эхолота (sonar-ping.wav)' : 'Выбран стандартный системный сигнал', 'good');
        renderNotifBody(bodyEl);
      });
    });
    bodyEl.querySelector('#notifTestSonarWavBtn')?.addEventListener('click', () => {
      _host.playNotificationPing('normal', 'sonar_wav');
      showToast('Воспроизведён акустический сигнал сонара (assets/audio/sonar-ping.wav)', 'info');
    });
    bodyEl.querySelector('#notifAndroidBgMonitorToggle')?.addEventListener('change', (ev) => {
      const enabled = Boolean(ev.target?.checked);
      try {
        window.AndroidBridge?.setBackgroundMonitorEnabled?.(enabled);
        _host.syncBackgroundChatStateWithWorkers();
        showToast(enabled ? 'Фоновый мониторинг SOS и чатов включён' : 'Фоновый мониторинг переведён в экономный режим (JobScheduler)', 'good');
      } catch (_e) {
        showToast('Не удалось переключить службу фонового мониторинга', 'warn');
      }
    });
    bodyEl.querySelector('#notifAndroidBgPollNowBtn')?.addEventListener('click', () => {
      const diagBox = bodyEl.querySelector('#notifAndroidBgDiagBox');
      if (diagBox) diagBox.textContent = 'Проверка связи через каскад шлюзов РФ...';
      try {
        _host.syncBackgroundChatStateWithWorkers();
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


// ── Двустороннее удаление, редактирование сообщений, экипажи и события чата ──

async function executeChatChannelDeletion(targetChanId, targetTitle, scope, container) {
  const now = Date.now();
  const isRegional = /^crew:REG-/i.test(targetChanId);
  const identNow = _host.getCurrentFisherIdentity();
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
      _host.renderChatsSection(container);
      return;
    }
  }
  const allMsgs = store.getState().chatMessages || [];
  const ident = _host.getCurrentFisherIdentity();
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
      if (_host.getCanonicalDmChannelId(ident.fisherId, otherId, allMsgs) === targetChanId) isMatch = true;
    }
    if (isMatch) {
      if (m.senderId && m.senderId !== ident.fisherId) peerIdsToPurge.add(String(m.senderId).toUpperCase());
      if (m.peerId && m.peerId !== ident.fisherId) peerIdsToPurge.add(String(m.peerId).toUpperCase());
      if (m.senderName) peerNamesToPurge.add(String(m.senderName).trim().toLowerCase());
      if (m.peerName) peerNamesToPurge.add(String(m.peerName).trim().toLowerCase());
      if (m.id) _host._seenRelayPacketIds.add(m.id);
      return false;
    }
    return true;
  });
  _host._deletedChatTimestamps.set(targetChanId, now);
  peerIdsToPurge.forEach(pid => _host._deletedChatTimestamps.set(`peer:${pid}`, now));
  peerNamesToPurge.forEach(nm => { if (nm) _host._deletedChatTimestamps.set(`name:${nm}`, now); });
  if (targetTitle) {
    const cleanTitle = String(targetTitle).split('•')[0].trim().toLowerCase();
    if (cleanTitle) _host._deletedChatTimestamps.set(`name:${cleanTitle}`, now);
  }
  _host._persistRelaySyncState();
  storage.saveChatMessages(remaining);
  store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: remaining });
  store.dispatch({ type: 'DELETE_CHAT_CHANNEL', payload: targetChanId });
  storage.saveSettings(store.getState());
  if (_host.activeChatChannelId === targetChanId) {
    _host.activeChatChannelId = '';
    _host.isFullScreenChatOpen = false;
    try { if (typeof document !== 'undefined' && document.body) document.body.style.overflow = ''; } catch (e) {}
  }
  syncCircleNavBadge();
  showToast(
    isRegional
      ? 'Региональный чат скрыт у вас на устройстве (история региона сохраняется навечно)'
      : (effectiveScope === 'all' ? 'Чат удалён у всех участников переписки' : 'Чат удалён только на вашем устройстве'),
    'info'
  );
  _host.renderChatsSection(container);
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
  const identConfirm = _host.getCurrentFisherIdentity();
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
  const ident = _host.getCurrentFisherIdentity(s);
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
      _host._explicitlyDeletedLocalIds.add(msgId);
      _host._persistRelaySyncState();
      const cur = store.getState().chatMessages || [];
      const next = cur.filter(m => m && m.id !== msgId);
      storage.saveChatMessages(next);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: next });
      if (isMe && scopeAll) {
        const chanId = targetMsg.channelId || _host.activeChatChannelId || '';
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
      _host._selectedChatMsgId = '';
      closeModal();
      showToast(scopeAll && isMe ? 'Сообщение удалено у всех участников' : 'Сообщение удалено у вас', 'info');
      _host.renderChatsSection(container);
    };
    const btnRoot = footerEl || bodyEl;
    btnRoot.querySelector('#confirmDelMsgSelfBtn')?.addEventListener('click', () => performMsgDelete(false));
    btnRoot.querySelector('#confirmDelMsgAllBtn')?.addEventListener('click', () => performMsgDelete(true));
  }, true, { footerHtml });
}
function openEditChatMessageModal(msgId, container) {
  if (!msgId) return;
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  const allMsgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
  const targetMsg = allMsgs.find(m => m && m.id === msgId);
  if (!targetMsg || targetMsg.senderId !== ident.fisherId) return;
  if (isAutoGeneratedShareChatMessage(targetMsg)) {
    showToast('Автоматически сформированные карточки геопозиции и улова не редактируются', 'warn');
    return;
  }
  const msgAgeMs = Math.max(0, Date.now() - (Number(targetMsg.ts) || 0));
  if (msgAgeMs > _host.CHAT_MSG_EDIT_MAX_AGE_MS) {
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
      const chanId = targetMsg.channelId || _host.activeChatChannelId || '';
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
      _host._selectedChatMsgId = '';
      closeModal();
      showToast('Сообщение изменено', 'good');
      _host.renderChatsSection(container);
    });
  }, true, { footerHtml });
}
export async function executeCrewMemberKick(crewKeyRaw, targetFidRaw, targetNameRaw, container = null) {
  const crewKey = String(crewKeyRaw || '').trim().toUpperCase();
  const targetFisherId = String(targetFidRaw || '').trim().toUpperCase();
  const targetName = String(targetNameRaw || targetFisherId).replace(/<[^>]+>/g, '').trim() || targetFisherId;
  if (!crewKey || !targetFisherId || isOwnerFisherId(targetFisherId)) return false;
  const ident = _host.getCurrentFisherIdentity();
  if (targetFisherId === ident.fisherId) {
    showToast('Вы не можете исключить самого себя из экипажа.', 'warn');
    return false;
  }
  _host.addCrewKickedMemberLocal(crewKey, targetFisherId);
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
  _host.renderChatsSection(container);
  return true;
}

export function openCrewKickManagementModal(crewKeyRaw, container = null) {
  const crewKey = String(crewKeyRaw || '').trim().toUpperCase();
  if (!crewKey) return;
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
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
              <b>${escapeHtml(mb.name)}</b> <span style="color:var(--muted);font-family:var(--font-mono);font-size:11px;">(${escapeHtml(mb.fid)})</span>
            </div>
            <button type="button" class="btn btn-sm" data-modal-kick-fid="${escapeHtml(mb.fid)}" data-modal-kick-name="${escapeHtml(mb.name)}" style="min-height:44px;padding:4px 12px;font-size:11.5px;font-weight:800;color:var(--bad);border-color:rgba(239,68,68,0.45);">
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
      const normFid = _host.normalizeFisherId(rawFid, _host.resolveRussianRegionCode(s));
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
  if (!_host.requireRegisteredFisherId('создания Экипажа')) return;
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  const peerId = String(peerIdRaw || '').trim().toUpperCase();
  const peerName = String(peerNameRaw || formatCleanPeerTitle('', peerId)).replace(/<[^>]+>/g, '').trim() || peerId;
  const seedHash = _host.computeCrewKeyHash(`${ident.fisherId}_${peerId}_${Date.now()}`);
  const generatedCrewKey = _host.formatCrewKeyFromHash(seedHash);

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
        resolvedId = _host.normalizeFisherId(cleanRaw, _host.resolveRussianRegionCode(s));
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
          resolvedId = _host.normalizeFisherId(cleanRaw, _host.resolveRussianRegionCode(s));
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
        const dmChan = _host.getCanonicalDmChannelId(ident.fisherId, part.id, store.getState().chatMessages || []);
        await sendFishermanChatMessage({
          channelId: dmChan,
          text: `Вы приглашены в групповой чат Экипажа ${generatedCrewKey} (участники: ${namesList}). Ключ подключения: ${generatedCrewKey}`,
          peerId: part.id,
          peerName: part.name
        });
      }
      closeModal();
      _host.activeChatChannelId = chanId;
      _host.isFullScreenChatOpen = true;
      _host.renderChatsSection(container);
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
    _host._isChatAttachSheetOpen = Boolean(openState);
    const sheet = q('#chatAttachBottomSheet');
    const toggleBtn = q('#chatAttachMenuToggleBtn');
    if (sheet) sheet.style.display = _host._isChatAttachSheetOpen ? 'flex' : 'none';
    if (toggleBtn) {
      toggleBtn.classList.toggle('btn-accent', _host._isChatAttachSheetOpen);
      const svgEl = toggleBtn.querySelector('svg');
      if (svgEl) svgEl.style.transform = _host._isChatAttachSheetOpen ? 'rotate(45deg)' : 'none';
    }
  };

  const selectChatMessageBubble = (targetMsgId = '') => {
    _host._selectedChatMsgId = String(targetMsgId || '');
    const nowTs = Date.now();
    qAll('[data-chat-msg-bubble]').forEach(bubble => {
      const mid = bubble.getAttribute('data-chat-msg-bubble') || '';
      const isSel = Boolean(_host._selectedChatMsgId && mid === _host._selectedChatMsgId);
      const isMine = bubble.getAttribute('data-msg-mine') === '1';
      const isAuto = bubble.getAttribute('data-msg-autoshare') === '1';
      const msgTs = Number(bubble.getAttribute('data-msg-ts')) || 0;
      const canEditNow = isMine && !isAuto && (nowTs - msgTs <= _host.CHAT_MSG_EDIT_MAX_AGE_MS);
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
    syncAttachSheetDom(!_host._isChatAttachSheetOpen);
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
    if (!_host.requireRegisteredFisherId('отправки местоположения в чат')) return;
    if (!_host.activeChatChannelId) return;
    if (!isGeoDistributionConsentActive()) {
      ensureGeoDistributionConsent('отправки вашей геопозиции в чат', () => {
        q('#chatShareLocationBtn')?.click();
      });
      return;
    }
    const s = store.getState();
    const isCrew = _host.activeChatChannelId.startsWith('crew:');
    const sharePack = createSharePackFromContext(isCrew ? 'crew' : 'circle', 'Моя текущая точка на водоёме');
    // Отправка геопозиции в чат НЕ добавляет точку в общий «Круг»!
    const waterTitle = s.selectedWaterName || WATER_PROFILES[s.water]?.shortName || s.locLabel;
    const locMsgText =
      'МОЁ МЕСТОПОЛОЖЕНИЕ: ' + s.locLabel + ' (' + waterTitle + ')\n' +
      'Координаты: ' + Number(s.lat).toFixed(4) + '°N, ' + Number(s.lon).toFixed(4) + '°E • Глубина ~' + s.depth + ' м\n' +
      'Код точки: ' + sharePack.token;
    if (isCrew) {
      const cKey = _host.activeChatChannelId.replace(/^crew:/, '');
      await sendFishermanChatMessage({ channelId: _host.activeChatChannelId, text: locMsgText, crewKey: cKey });
    } else {
      const parts = _host.activeChatChannelId.replace(/^dm:/, '').split(':');
      const ident = _host.getCurrentFisherIdentity();
      const peerId = parts.find(p => p !== ident.fisherId) || parts[0] || OWNER_BOUND_FISHER_ID;
      await sendFishermanChatMessage({ channelId: _host.activeChatChannelId, text: locMsgText, peerId });
    }
    showToast('Ваше местоположение отправлено в чат (без добавления в Круг)', 'good');
    _host.renderChatsSection(container);
    const scrollBox = q('#chatMessagesScrollBox');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
  });
  q('#chatOpenAuthBtn')?.addEventListener('click', () => {
    openAuthAndBackupModal();
  });
  const closeFullScreenChat = () => {
    _host.isFullScreenChatOpen = false;
    _host.activeChatChannelId = '';
    _host._selectedChatMsgId = '';
    _host._isChatAttachSheetOpen = false;
    mountFullScreenChatOverlayPortal('');
    _host.renderChatsSection(container);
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
    if (_host._isChatAttachSheetOpen && !t.closest('#chatAttachBottomSheet') && !t.closest('#chatAttachMenuToggleBtn')) {
      syncAttachSheetDom(false);
    }
    if (_host._selectedChatMsgId && !t.closest('[data-edit-chat-msg]') && !t.closest('[data-del-chat-msg]') && !t.closest('.klev-ugc-report-btn') && !t.closest('[data-crew-kick-member]') && !t.closest('[data-chat-msg-bubble]')) {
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
        selectChatMessageBubble(_host._selectedChatMsgId === mid ? '' : mid);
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
      selectChatMessageBubble(_host._selectedChatMsgId === mid ? '' : mid);
    });
    bubble.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest && (ev.target.closest('[data-edit-chat-msg]') || ev.target.closest('[data-del-chat-msg]') || ev.target.closest('.klev-ugc-report-btn') || ev.target.closest('[data-crew-kick-member]') || ev.target.closest('[data-chat-import-pack]'))) return;
      if (longPressTriggered) {
        longPressTriggered = false;
        return;
      }
      selectChatMessageBubble(_host._selectedChatMsgId === mid ? '' : mid);
    });
  });
  qAll('[data-select-chat-chan]').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-del-chat-chan]')) return;
      e.stopPropagation();
      const chanId = el.getAttribute('data-select-chat-chan') || '';
      if (!chanId) return;
      _host.activeChatChannelId = chanId;
      _host.isFullScreenChatOpen = true;
      _host._selectedChatMsgId = '';
      _host._isChatAttachSheetOpen = false;
      if (typeof window !== 'undefined' && typeof window.__KLEV_PUSH_BACK_GUARD__ === 'function') {
        window.__KLEV_PUSH_BACK_GUARD__('chatFullScreen');
      }
      _host.renderChatsSection(container);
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
      _host.isFullScreenChatOpen = false;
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
      const curRegCode = _host.resolveRussianRegionCode(store.getState());
      const filtered = _host.RUSSIA_REGIONS_DIRECTORY.filter(r => !q || r.code.includes(q) || r.name.toLowerCase().includes(q));
      const list = filtered.length > 0 ? filtered : _host.RUSSIA_REGIONS_DIRECTORY;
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
      const regKey = regSelectEl.value || `REG-${_host.resolveRussianRegionCode(store.getState())}`;
      const chanId = `crew:${regKey}`;
      store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: regKey });
      storage.saveSettings(store.getState());
      _host.activeChatChannelId = chanId;
      _host.isFullScreenChatOpen = true;
      pollEncryptedRelayPackets(false).catch(() => {});
      _host.renderChatsSection(container);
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
      _host.activeChatChannelId = chanId;
      _host.isFullScreenChatOpen = true;
      pollEncryptedRelayPackets(false).catch(() => {});
      _host.renderChatsSection(container);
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
      const formatted = _host.normalizeCrewSecretKey(raw);
      const chanId = `crew:${formatted}`;
      store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
      store.dispatch({ type: 'UNLOCK_CREW_KEY', payload: formatted });
      storage.saveSettings(store.getState());
      _host.activeChatChannelId = chanId;
      _host.isFullScreenChatOpen = true;
      showToast(` Вы подключились к чату экипажа ${formatted}`, 'good');
      _host.renderChatsSection(container);
    });
  }
  const openOrReuseDirectChat = (peerIdRaw, peerNameRaw) => {
    const ident = _host.getCurrentFisherIdentity();
    const allMsgs = store.getState().chatMessages || [];
    const peerId = isOwnerFisherId(peerIdRaw) || peerIdRaw === 'ADMIN_SUPPORT' ? OWNER_BOUND_FISHER_ID : peerIdRaw;
    const chanId = _host.getCanonicalDmChannelId(ident.fisherId, peerId, allMsgs);
    store.dispatch({ type: 'RESTORE_CHAT_CHANNEL', payload: chanId });
    storage.saveSettings(store.getState());
    _host.activeChatChannelId = chanId;
    _host.isFullScreenChatOpen = true;
    const cleanPeerName = formatCleanPeerTitle(peerNameRaw, peerId);
    const hasExistingMsgs = allMsgs.some(m => m && (m.channelId === chanId || (String(m.channelId || '').startsWith('dm:') && _host.getCanonicalDmChannelId(ident.fisherId, m.senderId === ident.fisherId ? m.peerId : m.senderId, allMsgs) === chanId)));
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
    _host.renderChatsSection(container);
    const scrollBox = q('#chatMessagesScrollBox');
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
  };
  const writeAdminBtn = q('#chatWriteAdminBtn');
  if (writeAdminBtn) {
    writeAdminBtn.addEventListener('click', () => {
      if (!_host.requireRegisteredFisherId('обращения к Администратору')) return;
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
      if (!_host.requireRegisteredFisherId('открытия личного чата')) return;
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
        peerId = _host.normalizeFisherId(raw, _host.resolveRussianRegionCode());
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
          const dbUsers = _host._adminDashboardCache?.users || [];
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
      _host.unblockFisherAuthor(peerId);
    } else {
      _host.blockFisherAuthor(peerId, peerName);
    }
    _host.renderChatsSection(container);
  };
  q('#chatBlockPeerTopBtn')?.addEventListener('click', handleBlockPeerFromDm);

  q('#btnInviteToCrewFromHeader')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleHeaderPopover(false);
    const cKey = e.currentTarget.getAttribute('data-invite-crew-key') || _host.activeChatChannelId.replace(/^crew:/i, '');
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
    const chanId = e.currentTarget.getAttribute('data-admin-clear-reg-chan') || _host.activeChatChannelId;
    if (!chanId) return;
    deleteChatChannelWithConfirm(chanId, chanId, container);
  });
  const handleDeleteCurrentChatThread = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    toggleHeaderPopover(false);
    if (!_host.activeChatChannelId) return;
    deleteChatChannelWithConfirm(_host.activeChatChannelId, _host.activeChatChannelId, container);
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
      _host._chatComposerDraftText = chatInput.value || '';
      syncComposerHeight();
    });
    chatInput.addEventListener('focus', () => {
      if (_host._isChatAttachSheetOpen) syncAttachSheetDom(false);
    });
    const triggerSend = async () => {
      if (!_host.requireRegisteredFisherId('отправки сообщения')) return;
      const val = (chatInput.value || '').trim();
      if (!val || !_host.activeChatChannelId) return;
      chatInput.value = '';
      _host._chatComposerDraftText = '';
      syncComposerHeight();
      if (_host.activeChatChannelId.startsWith('crew:')) {
        const cKey = _host.activeChatChannelId.replace(/^crew:/, '');
        await sendFishermanChatMessage({ channelId: _host.activeChatChannelId, text: val, crewKey: cKey });
      } else {
        const parts = _host.activeChatChannelId.replace(/^dm:/, '').split(':');
        const ident = _host.getCurrentFisherIdentity();
        const peerId = parts.find(p => p !== ident.fisherId) || parts[0] || OWNER_BOUND_FISHER_ID;
        await sendFishermanChatMessage({ channelId: _host.activeChatChannelId, text: val, peerId });
      }
      _host.renderChatsSection(container);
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
