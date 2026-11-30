/**
 * @file auth.session.js
 * @description Единый источник истины по авторизации рыбака, валидации Рыболовного ID (FP_XXAAA001 / FP_XXRZYYYY / FP_89VIP089),
 * проверке прав владельца/администратора и формированию заголовков авторизации.
 */
import { safeModuleRun } from './events.js?v=2.9.2-r263';

export const OWNER_PRIMARY_FISHER_ID = 'FP_89VIP089';
export const OWNER_SECONDARY_FISHER_ID = 'FP_FMP089';

export const TEMP_GUEST_FISHER_ID_RE = /^FP_\d{2}RZ\d{4}$/i;
export const PERM_FISHER_ID_RE = /^FP_\d{2}[A-Z]{3}\d{3,4}$/i;
const VIP_FISHER_ID_RE = /^FP_[A-Z]{3}\d{3,4}$/i;

function _fnv1a32(str = '') {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function _formatPermFisherIdFromIndex(regionCode = '77', index0Based = 0) {
  const regDigits = String(regionCode || '89').replace(/\D/g, '').padStart(2, '0').slice(-2);
  const reg = regDigits === '00' ? '89' : regDigits;
  const idx = Math.max(0, Math.floor(Number(index0Based) || 0));
  const num = (idx % 999) + 1;
  const letterBlock = Math.floor(idx / 999) % 17576;
  const c1 = String.fromCharCode(65 + (Math.floor(letterBlock / 676) % 26));
  const c2 = String.fromCharCode(65 + (Math.floor(letterBlock / 26) % 26));
  const c3 = String.fromCharCode(65 + (letterBlock % 26));
  return `FP_${reg}${c1}${c2}${c3}${String(num).padStart(3, '0')}`;
}

export function normalizeFisherId(rawId = '', fallbackRegion = '77') {
  return safeModuleRun('auth:session', () => {
    const clean = String(rawId || '').trim().toUpperCase().replace(/-/g, '_');
    if (!clean) return '';
    if (clean === OWNER_PRIMARY_FISHER_ID || clean === '89VIP089' || clean === 'FP_89A01') {
      return OWNER_PRIMARY_FISHER_ID;
    }
    if (clean === OWNER_SECONDARY_FISHER_ID || clean === 'FMP089') {
      return OWNER_SECONDARY_FISHER_ID;
    }
    const rzMatch = clean.match(/^(?:FP_)?(\d{2})RZ(\d{4})$/);
    if (rzMatch) {
      const reg = rzMatch[1];
      const numVal = Math.max(1, Math.min(9999, parseInt(rzMatch[2], 10) || 1));
      return `FP_${reg}RZ${String(numVal).padStart(4, '0')}`;
    }
    const regMatch = clean.match(/^(?:FP_)?(\d{2})([A-Z]{3})(\d{3,4})$/);
    if (regMatch) {
      const reg = regMatch[1];
      const lets = regMatch[2];
      const rawDigits = regMatch[3];
      if (rawDigits.length === 4) {
        const numVal4 = Math.max(1, Math.min(9999, parseInt(rawDigits, 10) || 1));
        return `FP_${reg}${lets}${String(numVal4).padStart(4, '0')}`;
      }
      const numVal3 = Math.max(1, Math.min(999, parseInt(rawDigits, 10) || 1));
      return `FP_${reg}${lets}${String(numVal3).padStart(3, '0')}`;
    }
    const vipMatch = clean.match(/^(?:FP_)?([A-Z]{3})(\d{3})$/);
    if (vipMatch) {
      const lets = vipMatch[1];
      const numVal = Math.max(1, Math.min(999, parseInt(vipMatch[2], 10) || 1));
      return `FP_${lets}${String(numVal).padStart(3, '0')}`;
    }
    const idx = _fnv1a32(clean) % (17576 * 999);
    return _formatPermFisherIdFromIndex(fallbackRegion, idx);
  }, '');
}

export function isTemporaryGuestFisherId(fisherId = '') {
  return safeModuleRun('auth:session', () => {
    const clean = String(fisherId || '').trim().toUpperCase();
    return TEMP_GUEST_FISHER_ID_RE.test(clean);
  }, false);
}

export function isOwnerOrAdminProfile(userProfile = {}) {
  return safeModuleRun('auth:session', () => {
    if (!userProfile || typeof userProfile !== 'object') return false;
    const fid = String(userProfile.fisherId || '').trim().toUpperCase();
    const login = String(userProfile.login || '').trim().toLowerCase().replace(/[@\s]/g, '');
    const isOwnerFid = fid === OWNER_PRIMARY_FISHER_ID || fid === OWNER_SECONDARY_FISHER_ID || fid === 'FP_89A01';
    const isOwnerLogin = login === 'iathor' || login === 'iathor82' || login === 'thorantony82';
    const hasOwnerProof = Boolean(
      userProfile.ownerUnlocked === true ||
      (typeof userProfile.adminSessionToken === 'string' && userProfile.adminSessionToken.trim().length >= 4) ||
      (typeof userProfile.authTokenHash === 'string' && userProfile.authTokenHash.trim().length >= 6) ||
      (typeof userProfile.sessionToken === 'string' && userProfile.sessionToken.trim().length >= 6)
    );
    if ((isOwnerFid || isOwnerLogin) && hasOwnerProof) {
      return true;
    }
    if (userProfile.ownerUnlocked === true) {
      return true;
    }
    if (userProfile.isAdmin === true && fid && !isTemporaryGuestFisherId(fid)) {
      return true;
    }
    return false;
  }, false);
}

export function isAuthenticatedUserProfile(userProfile = {}) {
  return safeModuleRun('auth:session', () => {
    if (!userProfile || typeof userProfile !== 'object') return false;
    if (isOwnerOrAdminProfile(userProfile)) return true;
    const fid = String(userProfile.fisherId || '').trim().toUpperCase();
    if (!fid || isTemporaryGuestFisherId(fid)) return false;
    const isPermId = PERM_FISHER_ID_RE.test(fid) || VIP_FISHER_ID_RE.test(fid);
    if (!isPermId) return false;
    const login = String(userProfile.login || '').trim();
    if (!login || login === 'Рыболов' || login.startsWith('Гость')) return false;
    const hasSecret = Boolean(
      (typeof userProfile.pinHash === 'string' && userProfile.pinHash.trim().length > 0) ||
      (typeof userProfile.authTokenHash === 'string' && userProfile.authTokenHash.trim().length > 0) ||
      (typeof userProfile.sessionToken === 'string' && userProfile.sessionToken.trim().length > 0) ||
      userProfile.ownerUnlocked === true
    );
    return hasSecret;
  }, false);
}

export function buildAuthHeadersForProfile(userProfile = {}, extraHeaders = {}) {
  return safeModuleRun('auth:session', () => {
    const headers = { ...(extraHeaders && typeof extraHeaders === 'object' ? extraHeaders : {}) };
    const up = userProfile && typeof userProfile === 'object' ? userProfile : {};
    const fid = normalizeFisherId(up.fisherId || '');
    if (fid && !headers['X-Fisher-Id']) {
      headers['X-Fisher-Id'] = fid;
    }
    const sessionTok = String(up.sessionToken || '').trim();
    const authTok = String(up.authTokenHash || sessionTok || '').trim();
    if (authTok && !headers['X-Auth-Token']) {
      headers['X-Auth-Token'] = authTok;
    }
    if (sessionTok && !headers['X-Session-Token']) {
      headers['X-Session-Token'] = sessionTok;
    }
    return headers;
  }, { ...(extraHeaders || {}) });
}

export function sanitizePersistedSessionProfile(rawProfile = {}) {
  return safeModuleRun('auth:session', () => {
    const src = (rawProfile && typeof rawProfile === 'object') ? rawProfile : {};
    const clean = { ...src };
    if ('password' in clean) delete clean.password;
    if ('rawPassword' in clean) delete clean.rawPassword;

    const rawFid = String(clean.fisherId || '').trim().toUpperCase();
    const regCode = /^\d{2,3}$/.test(String(clean.regionCode || '').trim())
      ? String(clean.regionCode).trim()
      : '77';
    clean.fisherId = rawFid ? normalizeFisherId(rawFid, regCode) : '';
    clean.login = String(clean.login || '').trim().slice(0, 48);
    clean.callsign = String(clean.callsign || clean.login || 'Рыболов').trim().slice(0, 32) || 'Рыболов';
    clean.pinHash = String(clean.pinHash || '').trim();
    clean.authTokenHash = String(clean.authTokenHash || '').trim();
    clean.sessionToken = String(clean.sessionToken || '').trim();
    clean.ownerUnlocked = Boolean(clean.ownerUnlocked);
    clean.isAdmin = Boolean(clean.isAdmin);
    clean.unlockedCrewKeys = Array.isArray(clean.unlockedCrewKeys)
      ? clean.unlockedCrewKeys.filter(k => typeof k === 'string' && k.trim()).slice(0, 100)
      : [];
    clean.hiddenCircleIds = Array.isArray(clean.hiddenCircleIds)
      ? clean.hiddenCircleIds.filter(k => typeof k === 'string' && k.trim()).slice(0, 300)
      : [];
    clean.deletedChatChannels = Array.isArray(clean.deletedChatChannels)
      ? clean.deletedChatChannels.filter(k => typeof k === 'string' && k.trim()).slice(0, 200)
      : [];
    clean.adminWhitelist = Array.isArray(clean.adminWhitelist)
      ? clean.adminWhitelist.slice(0, 100)
      : [];
    clean.targetSpecies = Array.isArray(clean.targetSpecies)
      ? clean.targetSpecies.filter(k => typeof k === 'string' && k.trim())
      : [];
    return clean;
  }, {});
}
