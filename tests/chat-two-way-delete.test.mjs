import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const circleSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.relay-chat-ui.js'), 'utf8');
const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

test('circle.module.js: DM peer resolution handles owner/alias and missing peerId for delete/edit', () => {
  assert.match(circleSrc, /function isSameFisherOrOwnerAlias\(fidRaw, ident\)/);
  assert.match(circleSrc, /function resolveDmPeerIdForMessageOrChannel\(chanId, targetMsg, ident\)/);
  assert.match(circleSrc, /const targetPeerFid = isCrew \? '' : resolveDmPeerIdForMessageOrChannel\(chanId, targetMsg, ident\);/);
  // Both delete and edit must pass id & msgId
  const msgIdMatches = circleSrc.match(/msgId:\s*(ctrlPkt|ctrlEdit|wipeCtrl)\.id/g) || [];
  assert.ok(msgIdMatches.length >= 3, `Expected >= 3 msgId control packet bindings, got ${msgIdMatches.length}`);
});

test('circle.module.js: executeChatChannelDeletion awaits pushEncryptedRelayPacket before delete-channel and sends wipePacketId', () => {
  assert.match(circleSrc, /async function executeChatChannelDeletion\(targetChanId, targetTitle, scope, container\)/);
  const pushIdx = circleSrc.indexOf('await pushEncryptedRelayPacket({');
  const delIdx = circleSrc.indexOf("await workerFetch('/api/relay/delete-channel'");
  assert.ok(pushIdx > 0 && delIdx > pushIdx, 'pushEncryptedRelayPacket must be awaited before /api/relay/delete-channel');
  assert.match(circleSrc, /wipePacketId:\s*wipeCtrl\.id/);
});

test('circle.module.js: pollEncryptedRelayPackets persists sync state and refreshes embedded/fullscreen chat UI on mutations', () => {
  assert.match(circleSrc, /function refreshChatUiAfterRelayMutation\(\)/);
  const refreshCalls = circleSrc.match(/refreshChatUiAfterRelayMutation\(\);/g) || [];
  assert.ok(refreshCalls.length >= 5, `Expected >= 5 refreshChatUiAfterRelayMutation calls, got ${refreshCalls.length}`);
  assert.match(circleSrc, /if \(msgObj && msgObj\.kind === 'chat_chan_wipe' && msgObj\.targetChannelId\)[\s\S]*getCanonicalDmChannelId\(ident\.fisherId, senderUp, curMsgs\)/);
  assert.match(circleSrc, /if \(msgObj && msgObj\.kind === 'chat_chan_wipe' && msgObj\.targetChannelId\)[\s\S]*_persistRelaySyncState\(\)/);
  assert.match(circleSrc, /if \(msgObj && msgObj\.kind === 'chat_msg_delete' && msgObj\.targetMsgId\)[\s\S]*_persistRelaySyncState\(\)/);
});

test('cloudflare-worker-bot.js: /api/relay/delete-channel preserves wipePacketId and cleans peer transitBoxes', () => {
  assert.match(workerSrc, /const wipePacketId = String\(body\.wipePacketId \|\| ''\)\.trim\(\);/);
  assert.match(workerSrc, /const isProtectedWipePkt = \(p\) => Boolean\(p && wipePacketId && \(p\.id === wipePacketId \|\| p\.id === wipePacketSelfId\)\);/);
  assert.match(workerSrc, /DELETE FROM transit_relay WHERE \(\(channel_id = \? AND \(sender_id = \? OR peer_id = \?\)\) OR \(channel_id = \? AND sender_id = \?\)\) AND id != \? AND id != \?/);
  assert.match(workerSrc, /const peerBoxKey = `DM_\$\{pid\}`;/);
});

test('cloudflare-worker-bot.js: /api/relay/delete-message removes both targetMsgId and _self copy', () => {
  assert.match(workerSrc, /const targetMsgSelfId = targetMsgId \? `\$\{targetMsgId\}_self` : '';/);
  assert.match(workerSrc, /DELETE FROM transit_relay WHERE id = \? OR id = \?/);
  assert.match(workerSrc, /DELETE FROM transit_relay WHERE \(id = \? OR id = \?\) AND sender_id = \?/);
});
