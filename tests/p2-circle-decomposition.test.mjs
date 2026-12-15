import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function loadEsmModuleInVm(relPath, extraGlobals = {}) {
  const raw = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
  const exportedNames = [];
  const transformed = raw
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/export\s+const\s+([A-Za-z0-9_$]+)/g, (_, n) => {
      exportedNames.push(n);
      return `const ${n}`;
    })
    .replace(/export\s+function\s+([A-Za-z0-9_$]+)/g, (_, n) => {
      exportedNames.push(n);
      return `function ${n}`;
    });
  const wrapper = `${transformed}\n;({ ${exportedNames.join(', ')} })`;
  const ctx = {
    TextEncoder,
    TextDecoder,
    Buffer,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    ...extraGlobals
  };
  return vm.runInNewContext(wrapper, ctx);
}

test('P2: circle.crypto.js fnv1a32 and deriveSecureAuthToken are deterministic', () => {
  const cryptoMod = loadEsmModuleInVm('js/modules/circle/circle.crypto.js');
  assert.equal(typeof cryptoMod.CIPHER_SALT, 'string');
  assert.equal(cryptoMod.E2E_PREFIX, 'KPE2E_');
  assert.equal(cryptoMod.fnv1a32('klev-pro'), cryptoMod.fnv1a32('klev-pro'));
  assert.notEqual(cryptoMod.fnv1a32('klev-pro'), cryptoMod.fnv1a32('klev-pro-2'));

  const tok1 = cryptoMod.deriveSecureAuthToken('@TestUser', 'Secret123!');
  const tok2 = cryptoMod.deriveSecureAuthToken('testuser', 'Secret123!');
  assert.equal(tok1, tok2);
  assert.match(tok1, /^KTOK_[0-9A-F]{8}_[0-9A-F]{8}$/);
});

test('P2: circle.crypto.js encryptChatPayload/decryptChatPayload roundtrip and wrong-key isolation', () => {
  const cryptoMod = loadEsmModuleInVm('js/modules/circle/circle.crypto.js');
  const payload = { id: 'm1', text: 'Щука взяла на колебалку 3.2 кг!', ts: 1734200000000 };
  const encrypted = cryptoMod.encryptChatPayload(payload, 'DM_FP_89AAA001_FP_89BBB002');
  assert.ok(encrypted.startsWith(cryptoMod.E2E_PREFIX), 'Ciphertext must start with E2E_PREFIX');

  const decrypted = cryptoMod.decryptChatPayload(encrypted, 'DM_FP_89AAA001_FP_89BBB002');
  assert.deepEqual(structuredClone(decrypted), payload);

  const wrongKey = cryptoMod.decryptChatPayload(encrypted, 'DM_OTHER_CHANNEL');
  assert.equal(wrongKey, null, 'Wrong channel key must return null');
  assert.equal(cryptoMod.decryptChatPayload('', 'DM_KEY'), null);
});

test('P2: circle.moderation.js storage helpers work cleanly with localStorage', () => {
  const storeMap = new Map();
  const mockStorage = {
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => storeMap.set(k, String(v)),
    removeItem: (k) => storeMap.delete(k)
  };
  const mod = loadEsmModuleInVm('js/modules/circle/circle.moderation.js', {
    localStorage: mockStorage,
    isOwnerFisherId: (id) => ['FP_89VIP089', 'FP_FMP089'].includes(String(id || '').toUpperCase())
  });

  mockStorage.setItem(mod.BLOCKED_FISHER_IDS_STORAGE_KEY, JSON.stringify(['fp_77abc001']));
  assert.deepEqual(Array.from(mod.getBlockedFisherIds()), ['FP_77ABC001']);
  const meta = mod.getBlockedFishersMetaList();
  assert.equal(meta.length, 1);
  assert.equal(meta[0].id, 'FP_77ABC001');

  mod.saveBlockedByPeersList([{ blocker_id: 'fp_50xyz009', blocker_name: '<b>Иван</b>' }]);
  const peers = mod.getBlockedByPeersList();
  assert.equal(peers.length, 1);
  assert.equal(peers[0].blockerId, 'FP_50XYZ009');
  assert.equal(peers[0].blockerName, 'Иван');
  assert.ok(mod.isPeerBlockingMe('fp_50xyz009'));
  assert.equal(mod.isPeerBlockingMe('FP_89VIP089'), null);

  mod.addCrewKickedMemberLocal('kp-1234', 'fp_11bbb222');
  assert.deepEqual(Array.from(mod.getCrewKickedIdsForCrew('KP-1234')), ['FP_11BBB222']);
});

test('P2: circle.module.js delegates crypto/moderation and removes owner hardcode in resolveRussianRegionCode', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  assert.match(src, /from '\.\/circle\.crypto\.js\?v=/);
  assert.match(src, /from '\.\/circle\.moderation\.js\?v=/);
  assert.doesNotMatch(src, /export function fnv1a32\s*\(/);
  assert.doesNotMatch(src, /export function encryptChatPayload\s*\(/);
  assert.doesNotMatch(src, /export function getBlockedFisherIds\s*\(/);
  assert.doesNotMatch(src, /fidUp === 'FP_89VIP089' \|\| fidUp === 'FP_FMP089' \|\| loginLow === 'iathor'/);
  assert.match(src, /up\.ownerUnlocked \|\| isOwnerFisherId\(fidUp\) \|\| isLoginOwnerMatch\(loginLow\)/);
});
