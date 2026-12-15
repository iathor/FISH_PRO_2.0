/**
 * @file circle.moderation.js
 * @description Выделенный модуль локального хранилища блокировок, жалоб UGC и киков экипажей.
 */
import { isOwnerFisherId } from '../admin/admin.auth.js?v=2.9.2-r286';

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
  } catch (e) {}
}
