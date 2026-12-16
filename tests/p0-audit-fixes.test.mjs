import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const circleSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.relay-chat-ui.js'), 'utf8');
const navSrc = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/NavService.java'), 'utf8');

test('P0: circle.module.js has no duplicate addEventListener registrations for chat header actions', () => {
  const crewMatches = circleSrc.match(/q\('#chatAddFisherToCrewBtn'\)\?\.addEventListener\('click', handleCreateCrewFromDm\);/g) || [];
  const blockMatches = circleSrc.match(/q\('#chatBlockPeerTopBtn'\)\?\.addEventListener\('click', handleBlockPeerFromDm\);/g) || [];
  const delMatches = circleSrc.match(/q\('#chatDeleteHistoryBtn'\)\?\.addEventListener\('click', handleDeleteCurrentChatThread\);/g) || [];
  assert.equal(crewMatches.length, 1, 'Expected exactly 1 listener on #chatAddFisherToCrewBtn');
  assert.equal(blockMatches.length, 1, 'Expected exactly 1 listener on #chatBlockPeerTopBtn');
  assert.equal(delMatches.length, 1, 'Expected exactly 1 listener on #chatDeleteHistoryBtn');
});

test('P0: chat delete/edit/crew modals use Thumb Zone footerHtml without duplicate Cancel buttons', () => {
  assert.doesNotMatch(circleSrc, /id="cancelDeleteChatScopeBtn"/);
  assert.doesNotMatch(circleSrc, /id="cancelDelMsgBtn"/);
  assert.doesNotMatch(circleSrc, /id="cancelEditMsgBtn"/);
  assert.doesNotMatch(circleSrc, /id="dmCrewCreateCancelBtn"/);
  assert.match(circleSrc, /openModal\(isRegional \? 'Региональный чат' : 'Удаление чата', html, \(bodyEl, footerEl\) =>/);
  assert.match(circleSrc, /openModal\('Удалить сообщение', html, \(bodyEl, footerEl\) =>/);
  assert.match(circleSrc, /openModal\('Редактирование', html, \(bodyEl, footerEl\) =>/);
  assert.match(circleSrc, /openModal\('Новый экипаж', html, \(bodyEl, footerEl\) =>/);
});

test('P0: NavService.java prioritizes direct_primary and direct_worker before third-party fallback relays', () => {
  const cascadeMatch = navSrc.match(/GATEWAY_CASCADE\s*=\s*new String\[\]\{([\s\S]*?)\};/);
  assert.ok(cascadeMatch, 'GATEWAY_CASCADE must exist in NavService.java');
  const entries = [...cascadeMatch[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  assert.equal(entries[0], 'direct_primary', 'First gateway must be direct_primary');
  assert.equal(entries[1], 'direct_worker', 'Second gateway must be direct_worker');
});
