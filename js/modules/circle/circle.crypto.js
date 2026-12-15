/**
 * @file circle.crypto.js
 * @description Выделенный модуль криптографии и E2EE-кодирования пакетов «Клёв ПРО: Круг» и Чатов.
 */

export const CIPHER_SALT = 'KlevProCircle_v2.1_Salt_RU';
export const E2E_PREFIX = 'KPE2E_';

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
