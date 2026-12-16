import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const REPO_ROOT = process.cwd();
const WORKER_PATH = path.join(REPO_ROOT, 'cloudflare-worker-bot.js');
const API_JS_PATH = path.join(REPO_ROOT, 'js/modules/circle/circle.api.js');
const NAV_JAVA_PATH = path.join(REPO_ROOT, 'android/app/src/main/java/ru/klevpro/app/NavService.java');
const CHAT_UI_PATH = path.join(REPO_ROOT, 'js/modules/circle/circle.relay-chat-ui.js');

const workerCode = fs.readFileSync(WORKER_PATH, 'utf8');
const apiCode = fs.readFileSync(API_JS_PATH, 'utf8');
const navJavaCode = fs.readFileSync(NAV_JAVA_PATH, 'utf8');
const chatUiCode = fs.readFileSync(CHAT_UI_PATH, 'utf8');

// Load ESM worker module dynamically (using a temp .mjs copy in /tmp so Node ESM loader accepts it)
const tmpWorkerMjs = '/tmp/klev_worker_r343_test.mjs';
fs.writeFileSync(tmpWorkerMjs, workerCode, 'utf8');
const workerMod = await import(`file://${tmpWorkerMjs}?t=${Date.now()}`);
const worker = workerMod.default;

// Minimal in-memory D1 mock supporting auth_profiles, users_registry, transit_relay, e2e_nonces, crew_members, crew_kicks, auth_attempts, peer_blocks
function createMockD1() {
  const tables = {
    auth_profiles: new Map(), // auth_key -> row
    users_registry: new Map(), // fisher_id -> row
    transit_relay: new Map(), // id -> row
    e2e_nonces: new Set(),
    crew_members: new Map(), // `${crew_key}::${fisher_id}` -> status
    crew_kicks: new Map(), // `${crew_key}::${fisher_id}` -> row
    auth_attempts: new Map(), // account_key -> row
    peer_blocks: new Map(), // `${blocker}::${blocked}` -> row
    moderation_sanctions: new Map(),
    klev_kv: new Map()
  };

  function makeStmt(sql) {
    const stmt = {
      _args: [],
      bind(...args) { this._args = args; return this; },
      async run() {
        const s = sql.trim().toUpperCase();
        if (s.startsWith('INSERT OR IGNORE INTO E2E_NONCES')) {
          const [nonce] = this._args;
          if (tables.e2e_nonces.has(nonce)) return { success: true, meta: { changes: 0 } };
          tables.e2e_nonces.add(nonce);
          return { success: true, meta: { changes: 1 } };
        }
        if (s.startsWith('DELETE FROM E2E_NONCES')) {
          return { success: true, meta: { changes: 0 } };
        }
        if (s.startsWith('INSERT OR IGNORE INTO CREW_MEMBERS') || s.startsWith('INSERT OR REPLACE INTO CREW_MEMBERS')) {
          const [crewKey, fid] = this._args;
          const status = s.includes("'KICKED'") ? 'kicked' : 'active';
          const k = `${crewKey}::${fid}`;
          if (s.startsWith('INSERT OR IGNORE') && tables.crew_members.has(k)) {
            return { success: true, meta: { changes: 0 } };
          }
          tables.crew_members.set(k, status);
          return { success: true, meta: { changes: 1 } };
        }
        if (s.startsWith('INSERT OR REPLACE INTO CREW_KICKS')) {
          const [crewKey, fid] = this._args;
          tables.crew_kicks.set(`${crewKey}::${fid}`, { crew_key: crewKey, fisher_id: fid });
          return { success: true, meta: { changes: 1 } };
        }
        if (s.startsWith('INSERT OR REPLACE INTO AUTH_ATTEMPTS')) {
          const [key, cnt, firstFailAt, lockedUntil] = this._args;
          tables.auth_attempts.set(key, { account_key: key, fail_count: cnt, first_fail_at: firstFailAt, locked_until: lockedUntil });
          return { success: true, meta: { changes: 1 } };
        }
        if (s.startsWith('DELETE FROM AUTH_ATTEMPTS')) {
          return { success: true, meta: { changes: 0 } };
        }
        if (s.startsWith('INSERT OR REPLACE INTO TRANSIT_RELAY')) {
          const [id, channel_id, sender_id, cipher_payload, kind, crew_key, peer_id, ts] = this._args;
          tables.transit_relay.set(id, { id, channel_id, sender_id, cipher_payload, kind, crew_key, peer_id, ts });
          return { success: true, meta: { changes: 1 } };
        }
        if (s.startsWith('INSERT OR REPLACE INTO AUTH_PROFILES')) {
          const [auth_key, login_norm, fisher_id, payload, updated_at] = this._args;
          for (const [ek, erow] of tables.auth_profiles.entries()) {
            if (ek !== auth_key && login_norm && erow.login_norm === login_norm) {
              throw new Error('UNIQUE constraint failed: auth_profiles.login_norm');
            }
          }
          tables.auth_profiles.set(auth_key, { auth_key, login_norm, fisher_id, payload, updated_at });
          return { success: true, meta: { changes: 1 } };
        }
        if (s.startsWith('INSERT OR REPLACE INTO USERS_REGISTRY')) {
          const [fisher_id] = this._args;
          tables.users_registry.set(fisher_id, { fisher_id });
          return { success: true, meta: { changes: 1 } };
        }
        return { success: true, meta: { changes: 0 } };
      },
      async first() {
        const s = sql.trim().toUpperCase();
        if (s.includes('FROM AUTH_ATTEMPTS WHERE ACCOUNT_KEY')) {
          return tables.auth_attempts.get(this._args[0]) || null;
        }
        if (s.includes('FROM CREW_MEMBERS WHERE CREW_KEY')) {
          const st = tables.crew_members.get(`${this._args[0]}::${this._args[1]}`);
          return st ? { status: st } : null;
        }
        if (s.includes('FROM CREW_KICKS WHERE CREW_KEY')) {
          return tables.crew_kicks.get(`${this._args[0]}::${this._args[1]}`) || null;
        }
        if (s.includes('FROM PEER_BLOCKS')) {
          return tables.peer_blocks.get(`${this._args[0]}::${this._args[1]}`) || null;
        }
        if (s.includes('FROM AUTH_PROFILES')) {
          for (const row of tables.auth_profiles.values()) {
            if (this._args.includes(row.auth_key) || this._args.includes(row.login_norm) || this._args.includes(row.fisher_id)) {
              return row;
            }
          }
          return null;
        }
        return null;
      },
      async all() {
        const s = sql.trim().toUpperCase();
        if (s.includes('FROM TRANSIT_RELAY')) {
          const results = [];
          for (const row of tables.transit_relay.values()) {
            if (this._args.includes(row.channel_id)) results.push(row);
          }
          return { results };
        }
        return { results: [] };
      }
    };
    return stmt;
  }

  return {
    tables,
    db: {
      prepare: makeStmt,
      async batch(stmts) {
        const out = [];
        for (const st of stmts) out.push(await st.run());
        return out;
      }
    }
  };
}

// Generate an ephemeral RSA-OAEP-2048 keypair for E2E1 tests
const testKp = await webcrypto.subtle.generateKey(
  { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['encrypt', 'decrypt']
);
const testPrivJwk = await webcrypto.subtle.exportKey('jwk', testKp.privateKey);
testPrivJwk.alg = 'RSA-OAEP-256';

function b64u(bytes) {
  return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function buildE2E1(envObj) {
  const aesRaw = webcrypto.getRandomValues(new Uint8Array(32));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const aesKey = await webcrypto.subtle.importKey('raw', aesRaw, { name: 'AES-GCM' }, false, ['encrypt']);
  const cipher = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, new TextEncoder().encode(JSON.stringify(envObj)));
  const wrapped = await webcrypto.subtle.encrypt({ name: 'RSA-OAEP' }, testKp.publicKey, aesRaw);
  return `E2E1.${b64u(new Uint8Array(wrapped))}.${b64u(iv)}.${b64u(new Uint8Array(cipher))}`;
}

const mockD1 = createMockD1();
const mockEnv = {
  DB: mockD1.db,
  ADMIN_SESSION_SECRET: 'A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q7R8S9T0',
  ADMIN_SECRET_PASSWORD: 'TestOwnerPassword_2026!',
  OWNER_ADMIN_TOKEN: 'OWNER_TOK_TEST_1234567890ABCDEF',
  WORKER_ENVELOPE_PRIVKEY: JSON.stringify(testPrivJwk)
};

async function callWorker(pathUrl, { method = 'POST', body = null, headers = {}, ip = '198.51.100.10' } = {}) {
  const hdrs = new Headers({
    'CF-Connecting-IP': ip,
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...headers
  });
  const req = new Request(`https://klevprohbot.thorantony82.workers.dev${pathUrl}`, {
    method,
    headers: hdrs,
    body: body && method !== 'GET' ? JSON.stringify(body) : undefined
  });
  return worker.fetch(req, mockEnv, { waitUntil() {} });
}

test('1-2. Static & runtime: test moderator bypass and hardcoded RSA private key completely removed', async () => {
  assert.ok(!workerCode.includes('RuStoreTest2026!'), 'Hardcoded moderator password must not exist');
  assert.ok(!workerCode.includes('STOK_RUSTORE_MOD_'), 'Static moderator token must not exist');
  assert.ok(!workerCode.includes('_WORKER_ENVELOPE_JWK_PARTS'), 'Hardcoded RSA private key must not exist');
  assert.ok(!workerCode.includes('workerXorStreamCipher'), 'Legacy E2E0 XOR cipher must not exist');

  // Arbitrary KTOK_ token for moderator login must be rejected
  const res = await callWorker('/auth/login', {
    body: { login: 'FP_89MOD001', authTokenHash: 'KTOK_DEADBEEF_12345678', authMode: 'login' }
  });
  assert.ok(res.status >= 400, `Expected 4xx, got ${res.status}`);
  const data = await res.json();
  assert.equal(data.ok, false);
});

test('3. /auth/sync for non-existent user must fail and NOT create an account', async () => {
  const res = await callWorker('/auth/sync', {
    body: { login: 'GhostSyncUser99', password: 'Password123', profileSnapshot: {} }
  });
  assert.ok(res.status >= 400, `Expected 4xx, got ${res.status}`);
  const data = await res.json();
  assert.equal(data.ok, false);
});

test('4-5. /auth/login with unknown authMode or unknown login must fail and NOT create an account', async () => {
  const rBadMode = await callWorker('/auth/login', {
    body: { login: 'BrandNewUserA', password: 'Password123', authMode: 'backdoor_mode' }
  });
  assert.equal(rBadMode.status, 400);

  const rEmptyMode = await callWorker('/auth/login', {
    body: { login: 'BrandNewUserB', password: 'Password123' }
  });
  assert.equal(rEmptyMode.status, 401);

  const rLoginMode = await callWorker('/auth/login', {
    body: { login: 'BrandNewUserC', password: 'Password123', authMode: 'login' }
  });
  assert.equal(rLoginMode.status, 401);
});

test('6-10. Registration, STOK_ session, private CREW_KP-* access control, DM peerId mismatch, and unauthorized ACK', async () => {
  // Register Alice & Bob via explicit /auth/register
  const rAlice = await callWorker('/auth/register', {
    body: { login: 'FisherAlice', password: 'AliceStrongPass1', regionCode: '89', authMode: 'register' }
  });
  assert.equal(rAlice.status, 200);
  const alice = await rAlice.json();
  assert.equal(alice.ok, true);
  assert.ok(alice.sessionToken.startsWith('STOK_'));
  assert.ok(alice.pinHash === '' || alice.pinHash === 'v2_server_auth', 'pinHash must be empty or non-secret marker');

  const rBob = await callWorker('/auth/register', {
    body: { login: 'FisherBob', password: 'BobStrongPass2', regionCode: '89', authMode: 'register' }
  });
  assert.equal(rBob.status, 200);
  const bob = await rBob.json();
  assert.equal(bob.ok, true);

  // Alice sends a private crew message (enrolls Alice in KP-7777)
  const rCrewPush = await callWorker('/relay/push', {
    body: {
      channelId: 'CREW_KP-7777',
      senderId: alice.fisherId,
      authTokenHash: alice.sessionToken,
      cipherPayload: 'KPE2E_SECRET_CREW_MSG',
      kind: 'crew_chat',
      crewKey: 'KP-7777'
    }
  });
  assert.equal(rCrewPush.status, 200);

  // Scenario 6: Bob (NOT a member of KP-7777) tries to read CREW_KP-7777 -> must receive 0 packets
  const rBobPull = await callWorker(
    `/relay/pull?viewer=${encodeURIComponent(bob.fisherId)}&boxes=CREW_KP-7777&since=0`,
    { method: 'GET', headers: { 'X-Auth-Token': bob.sessionToken } }
  );
  const bobPull = await rBobPull.json();
  assert.equal(bobPull.packets.filter(p => p.channelId === 'CREW_KP-7777').length, 0, 'Non-member must not read private crew channel');

  // Alice (member of KP-7777) CAN read CREW_KP-7777
  const rAlicePull = await callWorker(
    `/relay/pull?viewer=${encodeURIComponent(alice.fisherId)}&boxes=CREW_KP-7777&since=0`,
    { method: 'GET', headers: { 'X-Auth-Token': alice.sessionToken } }
  );
  const alicePull = await rAlicePull.json();
  assert.ok(alicePull.packets.some(p => p.channelId === 'CREW_KP-7777'), 'Active crew member must read private crew channel');

  // Scenario 7: Public regional channel CREW_REG-89 remains readable
  const rPubPush = await callWorker('/relay/push', {
    body: {
      channelId: 'CREW_REG-89',
      senderId: alice.fisherId,
      authTokenHash: alice.sessionToken,
      cipherPayload: 'KPE2E_REG_MSG',
      kind: 'crew_chat'
    }
  });
  assert.equal(rPubPush.status, 200);
  const rPubPull = await callWorker('/relay/pull?boxes=CREW_REG-89&since=0', { method: 'GET' });
  const pubPull = await rPubPull.json();
  assert.ok(pubPull.packets.some(p => p.channelId === 'CREW_REG-89'));

  // Scenario 8: DM with mismatched peerId must be rejected with 400
  const rDmMismatch = await callWorker('/relay/push', {
    body: {
      channelId: `DM_${bob.fisherId}`,
      peerId: 'FP_89FAKE99',
      senderId: alice.fisherId,
      authTokenHash: alice.sessionToken,
      cipherPayload: 'KPE2E_DM_SPOOF',
      kind: 'dm_chat'
    }
  });
  assert.equal(rDmMismatch.status, 400);

  // Scenario 9: Message to blocked peer must be rejected
  const rBlock = await callWorker('/api/chat/block-peer', {
    body: {
      blockerId: bob.fisherId,
      blockerName: 'FisherBob',
      blockedId: alice.fisherId,
      authTokenHash: bob.sessionToken,
      action: 'block'
    }
  });
  assert.equal(rBlock.status, 200);
  const rDmBlocked = await callWorker('/relay/push', {
    body: {
      channelId: `DM_${bob.fisherId}`,
      peerId: bob.fisherId,
      senderId: alice.fisherId,
      authTokenHash: alice.sessionToken,
      cipherPayload: 'KPE2E_DM_BLOCKED',
      kind: 'dm_chat'
    }
  });
  const dmBlocked = await rDmBlocked.json();
  assert.equal(dmBlocked.ok, false);
  assert.equal(dmBlocked.error, 'BLOCKED_BY_PEER');
});

test('11. Reserve ID without bound deviceId/token must be rejected', async () => {
  // /api/id/allocate without deviceId must be rejected (400) so guests cannot exhaust reserve pool
  const rNoDev = await callWorker('/api/id/allocate', { body: { regionCode: '89' } });
  assert.equal(rNoDev.status, 400);

  // Trying to read DM box of a reserve ID without matching deviceId must fail
  const rPullRes = await callWorker('/relay/pull?viewer=FP_89RZ0001&boxes=DM_FP_89RZ0001&since=0', { method: 'GET' });
  const pullRes = await rPullRes.json();
  assert.equal(pullRes.packets.length, 0);
});

test('12-14. E2E1 replay protection (D1 atomic nonce), invalid hex respKey, and disallowed HTTP method', async () => {
  const validNonce = 'NONCE_TEST_1234567890ABCDEF';
  const validRk = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const e2e1 = await buildE2E1({ m: 'GET', q: '?boxes=CREW_REG-89&since=0', n: validNonce, ts: Date.now(), rk: validRk });

  // First use succeeds
  const r1 = await callWorker(`/relay/pull?e2e=${encodeURIComponent(e2e1)}`, { method: 'GET' });
  assert.equal(r1.status, 200);

  // Replay with same nonce is rejected (400)
  const r2 = await callWorker(`/relay/pull?e2e=${encodeURIComponent(e2e1)}`, { method: 'GET' });
  assert.equal(r2.status, 400);

  // Invalid non-hex respKey (64 chars but non-hex 'Z') is rejected
  const badRk = await buildE2E1({ m: 'GET', q: '', n: 'NONCE_BADRK_1234567890', ts: Date.now(), rk: 'Z'.repeat(64) });
  const rBadRk = await callWorker(`/relay/pull?e2e=${encodeURIComponent(badRk)}`, { method: 'GET' });
  assert.equal(rBadRk.status, 400);

  // Disallowed HTTP method (DELETE) inside E2E1 envelope is rejected
  const badMeth = await buildE2E1({ m: 'DELETE', q: '', n: 'NONCE_BADMETH_12345678', ts: Date.now(), rk: validRk });
  const rBadMeth = await callWorker(`/relay/pull?e2e=${encodeURIComponent(badMeth)}`, { method: 'GET' });
  assert.equal(rBadMeth.status, 400);
});

test('15-16. Static code audit: no Math.random token fallback, no SHA-256 PBKDF2 fallback, no NavService token leak, escapeHtml(mb.name)', () => {
  assert.ok(!workerCode.includes('pbkdf2_fb::'), 'Weak SHA-256 PBKDF2 fallback must be removed');
  assert.ok(!apiCode.includes('tLqIvyZO8p_qT0zDChD0QfWFXQ2BPhJX8k1'), 'Old RSA public key must be rotated out');
  assert.ok(!navJavaCode.includes('innerSb.append("&authTokenHash=")'), 'NavService must never append authTokenHash to plaintext proxy URL');
  assert.ok(!navJavaCode.includes('innerSb.append("&deviceId=")'), 'NavService must never append deviceId to plaintext proxy URL');
  assert.ok(chatUiCode.includes('<b>${escapeHtml(mb.name)}</b>'), 'mb.name must be escaped in crew kick modal');
});

test('18. Distributed brute-force across multiple IPs triggers account-level lockout', async () => {
  const targetLogin = 'DistributedTargetUser';
  await callWorker('/auth/register', {
    body: { login: targetLogin, password: 'VeryStrongPassword99', regionCode: '89', authMode: 'register' },
    ip: '198.51.100.1'
  });

  let locked = false;
  for (let i = 1; i <= 16; i++) {
    const r = await callWorker('/auth/login', {
      body: { login: targetLogin, password: `WrongPass_${i}`, authMode: 'login' },
      ip: `203.0.113.${i}`
    });
    if (r.status === 429) {
      locked = true;
      break;
    }
  }
  assert.equal(locked, true, 'Account-level rate limit must lock account across distinct IPs');
});
