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

test('P2: circle.offgrid.js extracted cleanly (>1200 lines), bound via bindOffGridHost with 1:1 host keys, and pure helpers work', async () => {
  const offgridPath = path.join(REPO_ROOT, 'js/modules/circle/circle.offgrid.js');
  const circlePath = path.join(REPO_ROOT, 'js/modules/circle/circle.module.js');
  const offgridSrc = fs.readFileSync(offgridPath, 'utf8');
  const circleSrc = fs.readFileSync(circlePath, 'utf8');

  const offgridLines = offgridSrc.split('\n').length;
  const circleLines = circleSrc.split('\n').length;
  assert.ok(offgridLines > 1200, `circle.offgrid.js must be >1200 lines, got ${offgridLines}`);
  assert.ok(circleLines < 10850, `circle.module.js must be reduced below 10850 lines, got ${circleLines}`);

  // Verify every _host.<key> referenced in circle.offgrid.js is provided in bindOffGridHost({...}) in circle.module.js
  const usedHostKeys = [...new Set([...offgridSrc.matchAll(/_host\.([A-Za-z0-9_$]+)/g)].map(m => m[1]))].sort();
  assert.ok(usedHostKeys.length >= 7, `Expected >=7 _host keys in circle.offgrid.js, got ${usedHostKeys.length}`);
  const bindMatch = circleSrc.match(/bindOffGridHost\(\{([\s\S]*?)\}\);/);
  assert.ok(bindMatch, 'circle.module.js must call bindOffGridHost({...})');
  for (const key of usedHostKeys) {
    assert.ok(new RegExp(`\\b${key}\\b`).test(bindMatch[1]), `bindOffGridHost must provide key ${key}`);
  }

  // Verify public facade re-exports in circle.module.js
  for (const fn of ['crc16Ccitt', 'getOrCreateZeroTrustIdentityKeys', 'signZeroTrustPacket', 'verifyZeroTrustPacket', 'encryptZeroTrustAesGcm', 'decryptZeroTrustAesGcm', 'encodeAfskFrame', 'decodeAfskFrameFromBits', 'computeDistanceAndBearing', 'getDeadmanSwitchState', 'saveDeadmanSwitchState', 'syncDeadmanSwitchToServer', 'getOffGridOutboxQueue', 'enqueueOffGridMicroPacket', 'flushOffGridOutboxQueue', 'openOffGridCommModal']) {
    assert.ok(circleSrc.includes(fn), `circle.module.js must re-export ${fn}`);
  }

  // Verify no stray unprefixed calls to host functions and clean ESM exports
  assert.ok(offgridSrc.includes('export function bindOffGridHost('), 'circle.offgrid.js must export bindOffGridHost');
  assert.ok(!offgridSrc.includes('_host._host.'), 'circle.offgrid.js must not have double _host._host. prefix');
  assert.ok(!circleSrc.includes('const DEADMAN_STORAGE_KEY ='), 'circle.module.js must not duplicate extracted offgrid constants');
  assert.ok(offgridSrc.includes('export function crc16Ccitt(') && offgridSrc.includes('export function encodeAfskFrame(') && offgridSrc.includes('export function decodeAfskFrameFromBits('), 'circle.offgrid.js must export AFSK and CRC16 helpers');
});

test('P2: circle.share-points.js extracted cleanly (>1800 lines), bound via bindSharePointsHost with 1:1 host keys and re-exports', () => {
  const spPath = path.join(REPO_ROOT, 'js/modules/circle/circle.share-points.js');
  const circlePath = path.join(REPO_ROOT, 'js/modules/circle/circle.module.js');
  const spSrc = fs.readFileSync(spPath, 'utf8');
  const circleSrc = fs.readFileSync(circlePath, 'utf8');

  const spLines = spSrc.split('\n').length;
  const circleLines = circleSrc.split('\n').length;
  assert.ok(spLines > 1800, `circle.share-points.js must be >1800 lines, got ${spLines}`);
  assert.ok(circleLines < 9100, `circle.module.js must be reduced below 9100 lines, got ${circleLines}`);

  const usedHostKeys = [...new Set([...spSrc.matchAll(/_host\.([A-Za-z0-9_$]+)/g)].map(m => m[1]))].sort();
  assert.ok(usedHostKeys.length >= 30, `Expected >=30 _host keys in circle.share-points.js, got ${usedHostKeys.length}`);
  const bindMatch = circleSrc.match(/bindSharePointsHost\(\{([\s\S]*?)\}\);/);
  assert.ok(bindMatch, 'circle.module.js must call bindSharePointsHost({...})');
  for (const key of usedHostKeys) {
    assert.ok(new RegExp(`\\b${key}\\b`).test(bindMatch[1]), `bindSharePointsHost must provide key ${key}`);
  }
  assert.ok(!spSrc.includes('_host._host.'), 'circle.share-points.js must not have double _host._host. prefix');

  for (const fn of ['CIRCLE_HEX_TTL_HOURS', 'CIRCLE_HEX_TTL_MS', 'getCircleHexDecayState', 'encodeSharePack', 'decodeSharePack', 'createSharePackFromContext', 'importSharePackToken', 'evaluateCircleFieldConfirmation', 'openAddThematicMapPointModal', 'openShareModalForCurrentContext', 'openShareCatchToChatModal', 'openImportPackModal']) {
    assert.ok(circleSrc.includes(fn), `circle.module.js must re-export ${fn}`);
  }
});

test('P2: circle.vip-admin-bridge.js extracted cleanly (>1300 lines), bound via bindVipAdminBridgeHost with 1:1 host keys and re-exports', () => {
  const vipPath = path.join(REPO_ROOT, 'js/modules/circle/circle.vip-admin-bridge.js');
  const circlePath = path.join(REPO_ROOT, 'js/modules/circle/circle.module.js');
  const vipSrc = fs.readFileSync(vipPath, 'utf8');
  const circleSrc = fs.readFileSync(circlePath, 'utf8');

  const vipLines = vipSrc.split('\n').length;
  const circleLines = circleSrc.split('\n').length;
  assert.ok(vipLines > 1300, `circle.vip-admin-bridge.js must be >1300 lines, got ${vipLines}`);
  assert.ok(circleLines < 7750, `circle.module.js must be reduced below 7750 lines, got ${circleLines}`);

  const usedHostKeys = [...new Set([...vipSrc.matchAll(/_host\.([A-Za-z0-9_$]+)/g)].map(m => m[1]))].sort();
  assert.ok(usedHostKeys.length >= 16, `Expected >=16 _host keys in circle.vip-admin-bridge.js, got ${usedHostKeys.length}`);
  const bindMatch = circleSrc.match(/bindVipAdminBridgeHost\(\{([\s\S]*?)\}\);/);
  assert.ok(bindMatch, 'circle.module.js must call bindVipAdminBridgeHost({...})');
  for (const key of usedHostKeys) {
    assert.ok(new RegExp(`\\b${key}\\b`).test(bindMatch[1]), `bindVipAdminBridgeHost must provide key ${key}`);
  }
  assert.ok(!vipSrc.includes('_host._host.'), 'circle.vip-admin-bridge.js must not have double _host._host. prefix');

  for (const fn of ['openFullServerWebConsoleModal', 'fetchSuperAdminDashboardData', 'ADMIN_LOCAL_POLICY_STATE_KEY', 'resolveLatestAdminPolicyState', 'getEffectiveBetaTestersList', 'verifyBetaTesterStatusFromCloud', 'renderAdminSection', 'renderProfileVipSlot', 'syncUserVipStatusOnBoot']) {
    assert.ok(circleSrc.includes(fn), `circle.module.js must import/re-export ${fn}`);
  }
});

test('P2: circle.auth-sync.js extracted cleanly (>1800 lines), bound via bindAuthSyncHost with 1:1 host keys and re-exports', () => {
  const authPath = path.join(REPO_ROOT, 'js/modules/circle/circle.auth-sync.js');
  const circlePath = path.join(REPO_ROOT, 'js/modules/circle/circle.module.js');
  const authSrc = fs.readFileSync(authPath, 'utf8');
  const circleSrc = fs.readFileSync(circlePath, 'utf8');

  const authLines = authSrc.split('\n').length;
  const circleLines = circleSrc.split('\n').length;
  assert.ok(authLines > 1800, `circle.auth-sync.js must be >1800 lines, got ${authLines}`);
  assert.ok(circleLines < 5900, `circle.module.js must be reduced below 5900 lines, got ${circleLines}`);

  const usedHostKeys = [...new Set([...authSrc.matchAll(/_host\.([A-Za-z0-9_$]+)/g)].map(m => m[1]))].sort();
  assert.ok(usedHostKeys.length >= 20, `Expected >=20 _host keys in circle.auth-sync.js, got ${usedHostKeys.length}`);
  const bindMatch = circleSrc.match(/bindAuthSyncHost\(\{([\s\S]*?)\}\);/);
  assert.ok(bindMatch, 'circle.module.js must call bindAuthSyncHost({...})');
  for (const key of usedHostKeys) {
    assert.ok(new RegExp(`\\b${key}\\b`).test(bindMatch[1]), `bindAuthSyncHost must provide key ${key}`);
  }
  assert.ok(!authSrc.includes('_host._host.'), 'circle.auth-sync.js must not have double _host._host. prefix');

  for (const fn of ['openWelcomeOnboardingGuideModal', 'buildProfileCloudSnapshot', 'applyCloudProfileToDevice', 'authenticateAndSyncAccount', 'logoutCurrentFisherAccount', 'syncCurrentProfileToCloudIfLoggedIn', 'checkAndEnforcePolicyVersionOnStartup', 'openGlassAuthModal', 'openAuthAndBackupModal']) {
    assert.ok(circleSrc.includes(fn), `circle.module.js must re-export ${fn}`);
  }
});

test('P2: circle.relay-chat-ui.js extracted cleanly (>2200 lines), bound via bindRelayChatUiHost with 1:1 host keys, and circle.module.js reduced below 3700 lines', () => {
  const relayPath = path.join(REPO_ROOT, 'js/modules/circle/circle.relay-chat-ui.js');
  const circlePath = path.join(REPO_ROOT, 'js/modules/circle/circle.module.js');
  const relaySrc = fs.readFileSync(relayPath, 'utf8');
  const circleSrc = fs.readFileSync(circlePath, 'utf8');

  const relayLines = relaySrc.split('\n').length;
  const circleLines = circleSrc.split('\n').length;
  assert.ok(relayLines > 2200, `circle.relay-chat-ui.js must be >2200 lines, got ${relayLines}`);
  assert.ok(circleLines < 3700, `circle.module.js must be reduced below 3700 lines, got ${circleLines}`);

  const usedHostKeys = [...new Set([...relaySrc.matchAll(/_host\.([A-Za-z0-9_$]+)/g)].map(m => m[1]))].sort();
  assert.ok(usedHostKeys.length >= 34, `Expected >=34 _host keys in circle.relay-chat-ui.js, got ${usedHostKeys.length}`);
  const bindMatch = circleSrc.match(/bindRelayChatUiHost\(\{([\s\S]*?)\}\);/);
  assert.ok(bindMatch, 'circle.module.js must call bindRelayChatUiHost({...})');
  for (const key of usedHostKeys) {
    assert.ok(new RegExp(`\\b${key}\\b`).test(bindMatch[1]), `bindRelayChatUiHost must provide key ${key}`);
  }
  assert.ok(!relaySrc.includes('_host._host.'), 'circle.relay-chat-ui.js must not have double _host._host. prefix');

  for (const fn of ['checkMissedBackgroundChatMessagesOnStartup', 'markChatNotificationsRead', 'syncCircleNavBadge', 'navigateToNotificationTarget', 'pushAppNotification', 'pushEncryptedRelayPacket', 'pollCircleUpdates', 'pollEncryptedRelayPackets', 'appendIncomingChatMessage', 'sendFishermanChatMessage', 'openNotificationsModal', 'executeCrewMemberKick', 'openCrewKickManagementModal', 'openCreateCrewFromDmModal', 'bindChatViewEvents']) {
    assert.ok(circleSrc.includes(fn), `circle.module.js must re-export ${fn}`);
  }
});
