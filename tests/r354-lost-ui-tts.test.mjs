import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadTtsHelpers() {
  const raw = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.tts.js'), 'utf8');
  const code = raw
    .replace(/^import\s+.*$/gm, '')
    .replace(/^export\s+/gm, '')
    + '\nmodule.exports = { _applyRussianTtsPronunciationFixes, _normalizeDistanceTokensForSpeechRu, formatSpokenRouteDistanceRu };';
  const sandbox = {
    module: { exports: {} },
    safeModuleRun: (_tag, fn, fb) => { try { return fn(); } catch (_) { return fb; } },
    showToast: () => {},
    console
  };
  vm.runInNewContext(code, sandbox);
  return sandbox.module.exports;
}

test('r354.1: openPhase3RoutesModal receives container from mobile UI and resolves #secGeo fallback', () => {
  const mobSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8');
  assert.ok(mobSrc.includes('openPhase3RoutesModal(container);'), 'geo.mobile-ui.js must pass container to openPhase3RoutesModal(container)');

  const p3Src = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8');
  assert.ok(
    p3Src.includes("const targetContainer = container || (typeof document !== 'undefined' ? document.getElementById('secGeo') : null);"),
    'startReverseGuidanceWithApproach must resolve #secGeo fallback container'
  );
  assert.ok(
    p3Src.includes("if (!container && typeof document !== 'undefined') {\n    container = document.getElementById('secGeo');"),
    'openPhase3RoutesModal must resolve #secGeo fallback container'
  );
});

test('r354.2: TTS pronunciation fixes resolve homographs сорок (40) and ведение -> сопровождение', () => {
  const { _applyRussianTtsPronunciationFixes, _normalizeDistanceTokensForSpeechRu } = loadTtsHelpers();
  assert.equal(
    _applyRussianTtsPronunciationFixes('Поверните направо через сорок метров.'),
    'Поверните направо через 40 метров.'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes('Поверните налево через сорок пять метров.'),
    'Поверните налево через 45 метров.'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes('До цели двести сорок метров.'),
    'До цели 240 метров.'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes('До поворота сто сорок пять метров.'),
    'До поворота 145 метров.'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes('Дистанция сорок километров.'),
    'Дистанция 40 километров.'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes('Ведение по маршруту завершено.'),
    'Сопровождение по маршруту завершено.'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes('Ведение по маршруту на паузе'),
    'Сопровождение по маршруту на паузе'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes('Включено обратное ведение от вашей текущей позиции.'),
    'Включено обратное сопровождение от вашей текущей позиции.'
  );
  assert.equal(
    _applyRussianTtsPronunciationFixes(_normalizeDistanceTokensForSpeechRu('Поверните направо через 40 м.')),
    'Поверните направо через 40 метров.'
  );
});
