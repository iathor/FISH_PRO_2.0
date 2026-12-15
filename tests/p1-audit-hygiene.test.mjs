import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('P1: shared core CSS extracted to css/app-core.css and linked in both HTML entrypoints and sw.js', () => {
  const coreCssPath = path.join(ROOT, 'css/app-core.css');
  assert.ok(fs.existsSync(coreCssPath), 'css/app-core.css must exist');
  const coreCss = fs.readFileSync(coreCssPath, 'utf8');
  assert.ok(coreCss.length > 100000, 'css/app-core.css must contain extracted core styles');
  assert.ok(coreCss.includes('.debug-grid'), 'css/app-core.css must contain .debug-grid');

  for (const rel of ['index.html', 'kp-control-89.html']) {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(html.includes('href="css/app-core.css?v='), `${rel} must link css/app-core.css`);
    assert.ok(!html.includes('<style id="klevCoreBundledCss">'), `${rel} must not contain duplicated inline klevCoreBundledCss`);
    assert.ok(!html.includes('<style id="klevCoreLeafletOfflineCss">'), `${rel} must not contain duplicated inline klevCoreLeafletOfflineCss`);
    assert.ok(html.includes('<style id="klevDynamicSonarSplashCss">'), `${rel} must retain critical inline splash CSS`);
  }

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes('./css/app-core.css?v='), 'sw.js must precache css/app-core.css');
});

test('P1: duplicate bot/cloudflare-worker-bot.js and obsolete root release docs are removed', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'cloudflare-worker-bot.js')), 'Root cloudflare-worker-bot.js must exist');
  assert.ok(!fs.existsSync(path.join(ROOT, 'bot/cloudflare-worker-bot.js')), 'Duplicate bot/cloudflare-worker-bot.js must not exist');
  assert.ok(!fs.existsSync(path.join(ROOT, 'RELEASE_NOTES_v2.9.2_r257.md')), 'Obsolete RELEASE_NOTES_v2.9.2_r257.md must be removed');
  assert.ok(!fs.existsSync(path.join(ROOT, 'ROADMAP_KLEV_PRO_2.4_2.5.md')), 'Obsolete ROADMAP_KLEV_PRO_2.4_2.5.md must be removed');
});

test('P1: tools/apply-fixes.mjs is a lean VERSION-driven synchronizer (< 250 lines)', () => {
  const af = fs.readFileSync(path.join(ROOT, 'tools/apply-fixes.mjs'), 'utf8');
  const lines = af.split('\n').length;
  assert.ok(lines < 250, `tools/apply-fixes.mjs should be lean (< 250 lines), got ${lines}`);
  assert.ok(af.includes("readText('VERSION')"), 'tools/apply-fixes.mjs must read VERSION as single source of truth');
});
