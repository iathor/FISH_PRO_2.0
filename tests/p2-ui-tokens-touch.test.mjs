import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkUiJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['dist', 'vendor', 'data'].includes(entry.name)) continue;
      out.push(...walkUiJs(full));
    } else if (entry.name.endsWith('.js') && !entry.name.includes('bundle')) {
      out.push(full);
    }
  }
  return out;
}

test('P2: no .btn buttons in UI JS modules have undersized inline min-height < 36px', () => {
  const btnSmallRe = /<button\b[^>]*class="[^"]*\bbtn\b[^"]*"[^>]*style="[^"]*min-height\s*:\s*(2[0-9]|3[0-5])px/i;
  const offenders = [];
  for (const fp of walkUiJs(path.join(ROOT, 'js'))) {
    const txt = fs.readFileSync(fp, 'utf8');
    if (btnSmallRe.test(txt)) {
      offenders.push(path.relative(ROOT, fp));
    }
  }
  assert.deepEqual(offenders, [], `Found undersized .btn touch targets in: ${offenders.join(', ')}`);
});

test('P2: no semantic hardcoded #ef4444 / #dc2626 / #10b981 / #fbbf24 / #f59e0b hex colors remain in inline style="..." attributes', () => {
  const styleAttrRe = /style="([^"]*)"/g;
  const badHexRe = /#(ef4444|dc2626|10b981|fbbf24|f59e0b)\b/i;
  const offenders = [];
  for (const fp of walkUiJs(path.join(ROOT, 'js'))) {
    const txt = fs.readFileSync(fp, 'utf8');
    let m;
    while ((m = styleAttrRe.exec(txt)) !== null) {
      if (badHexRe.test(m[1])) {
        offenders.push(path.relative(ROOT, fp));
        break;
      }
    }
  }
  assert.deepEqual(offenders, [], `Found hardcoded semantic hex colors in inline styles: ${offenders.join(', ')}`);
});
