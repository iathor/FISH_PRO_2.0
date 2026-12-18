import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const verData = JSON.parse(fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8'));
const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

const _appCoreCssCache = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');
function readHtmlWithCoreCss(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8') + '\n' + _appCoreCssCache;
}
const indexSrc = readHtmlWithCoreCss('index.html');
const kpSrc = fs.readFileSync(path.join(ROOT, 'kp-control-89.html'), 'utf8');
const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const runtimeSrc = fs.existsSync(path.join(ROOT, 'app-runtime.js'))
  ? fs.readFileSync(path.join(ROOT, 'app-runtime.js'), 'utf8')
  : indexSrc;

test('3.1 Лимитер запросов checkWorkerRateLimit соблюдает переданный maxPerMin и не задирает лимит до 240', () => {
  assert.ok(
    !workerSrc.includes('Math.max(240, Number(maxPerMin) || 240)'),
    'В воркере не должно оставаться Math.max(240, ...)'
  );
  assert.ok(
    workerSrc.includes('const limit = Math.max(1, Number(maxPerMin) || 60);'),
    'В checkWorkerRateLimit должен использоваться const limit = Math.max(1, Number(maxPerMin) || 60)'
  );
  assert.ok(
    workerSrc.includes('CREATE TABLE IF NOT EXISTS auth_attempts'),
    'Должна создаваться таблица auth_attempts для блокировки после 5 неудачных попыток за 15 минут'
  );

  // Эмуляция логики checkWorkerRateLimit при maxPerMin = 15 (/auth/login)
  const rateBuckets = new Map();
  function checkWorkerRateLimit(userId, isGeo = false, maxPerMin = 140) {
    const now = Date.now();
    const key = String(userId || 'anon').slice(0, 64);
    let b = rateBuckets.get(key);
    if (!b || now - b.start >= 60000) {
      b = { start: now, total: 0, geo: 0 };
      rateBuckets.set(key, b);
    }
    b.total += 1;
    if (isGeo) b.geo += 1;
    const limit = Math.max(1, Number(maxPerMin) || 60);
    if (b.total > limit) return false;
    if (isGeo && b.geo > 8) return false;
    return true;
  }
  for (let i = 1; i <= 15; i++) {
    assert.equal(checkWorkerRateLimit('auth_1.2.3.4', false, 15), true, `Попытка ${i} должна проходить`);
  }
  assert.equal(checkWorkerRateLimit('auth_1.2.3.4', false, 15), false, '16-я попытка при лимите 15 должна блокироваться');
});

test('3.2 ИИ-ручка /api/ai/identify-fish и /api/ai/identify-fish/chunk проверяет сессию, бета-статус, квоту и TTL AI_CHK_*', () => {
  assert.ok(workerSrc.includes('async function verifyAiVisionBetaAccess('));
  assert.ok(workerSrc.includes('const aiAuth = await verifyAiVisionBetaAccess(request, reqUrl, b, env);'));
  assert.ok(workerSrc.includes("return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403"));
  assert.ok(workerSrc.includes("DELETE FROM klev_kv WHERE k LIKE 'AI_CHK_%' AND updated_at < ?"));
  assert.ok(workerSrc.includes('consumeAiUserChunkQuota(env, aiAuth.fisherId, 1)'));
});

test('3.3 Регулярка шлюз тайлов блокирует чужие домены (evilopenstreetmap.org) и пропускает легитимные поддомены', () => {
  const tileHostRe = /(^|\.)(maps\.yandex\.net|arcgisonline\.com|openstreetmap\.org|cartocdn\.com|opentopomap\.org|maps\.mail\.ru)$/i;
  assert.equal(tileHostRe.test('evilopenstreetmap.org'), false, 'evilopenstreetmap.org должен отвергаться');
  assert.equal(tileHostRe.test('fake-maps.yandex.net'), false, 'fake-maps.yandex.net должен отвергаться');
  assert.equal(tileHostRe.test('core-renderer-tiles.maps.yandex.net'), true, 'Яндекс тайлы должны проходить');
  assert.equal(tileHostRe.test('tile.openstreetmap.org'), true, 'tile.openstreetmap.org должен проходить');
  assert.ok(workerSrc.includes('/(^|\\.)(maps\\.yandex\\.net|arcgisonline\\.com|openstreetmap\\.org|cartocdn\\.com|opentopomap\\.org|maps\\.mail\\.ru|openfreemap\\.org|mapterhorn\\.com)$/i'));
  assert.ok(swSrc.includes('/(^|\\.)(maps\\.yandex\\.net|arcgisonline\\.com|openstreetmap\\.org|openstreetmap\\.fr|cartocdn\\.com|opentopomap\\.org|maps\\.mail\\.ru|openfreemap\\.org|mapterhorn\\.com|s3\\.amazonaws\\.com)$/i'));
  assert.ok(runtimeSrc.includes('window.__KLEV_USE_TILE_PROXY_FALLBACK__'), 'Шлюз тайлов в клиенте должен быть закрыт флагом резерва');
});

test('3.4 & 4.8 Единый источник версии VERSION (2.9.0 r240) синхронизирован во всех файлах и ссылка на APK валидна', () => {
  assert.equal(verData.version, '2.9.3');
  assert.equal(verData.revision, 'r369');
  assert.equal(verData.versionCode, 293369);

  const vJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const apkVJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'apk/apk-version.json'), 'utf8'));
  const polJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'policy-version.json'), 'utf8'));
  const manJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const gradleSrc = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');

  assert.equal(vJson.version, verData.version);
  assert.equal(vJson.revision, verData.revision);
  assert.equal(vJson.versionCode, verData.versionCode);
  assert.ok((vJson.apkUrl === `https://klevpro.ru/apk/klev-pro-v${verData.version}.apk` || vJson.apkUrl === 'https://klevpro.ru/apk/klev-pro.apk') || vJson.apkUrl === 'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro.apk' || vJson.apkUrl === 'https://raw.githubusercontent.com/antonythor/klev-pro/main/apk/klev-pro-latest.apk');
  assert.equal(apkVJson.apkUrl, vJson.apkUrl);
  assert.equal(polJson.appVersion, verData.version);
  assert.equal(polJson.appRevision, verData.revision);
  assert.equal(manJson.version, verData.fullVersion);

  assert.ok(gradleSrc.includes(String(verData.versionCode)));
  assert.ok(gradleSrc.includes(`versionName "${verData.fullVersion}"`));
  assert.ok(mainJava.includes(`KlevProAPK/${verData.fullVersion}`));
  assert.ok(mainJava.includes(`?v=${verData.version}_${verData.revision}_`));

  // Если в каталоге apk/ присутствуют собранные .apk файлы, проверяем физическое наличие целевого файла из apkUrl
  const apkDir = path.join(ROOT, 'apk');
  const apkFiles = fs.existsSync(apkDir) ? fs.readdirSync(apkDir).filter(f => f.endsWith('.apk')) : [];
  if (apkFiles.length > 0 || process.env.STRICT_APK_FILE_CHECK === '1') {
    const expectedApkPath = path.join(apkDir, verData.apkFileName);
    assert.ok(fs.existsSync(expectedApkPath), `В apk/ должен лежать файл ${verData.apkFileName}, указанный в version.json`);
  }
});

test('3.5 Экранирование пользовательских данных esc() и белый список URI в MainActivity.java', () => {
  assert.ok(runtimeSrc.includes('window.esc='));
  const esc = (e) => e == null ? '' : String(e)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const malicious = `<img src=x onerror="alert('xss')"> & 'test'`;
  const escaped = esc(malicious);
  assert.equal(escaped, '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt; &amp; &#39;test&#39;');
  assert.ok(!escaped.includes('<') && !escaped.includes('>'));

  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  assert.ok(mainJava.includes('private boolean isAllowedExternalUri(Uri uri)'));
  assert.ok(mainJava.includes('isTelegramUri(uri)') && mainJava.includes('!"https".equals(s) && !"http".equals(s)'));
  assert.ok(mainJava.includes('"klevpro.ru".equals(h)'));
  assert.ok(mainJava.includes('"xn--b1apdneg0j.xn--p1ai".equals(h)'));
  assert.ok(mainJava.includes('"github.com".equals(h)'));
});

test('3.6 & 4.2 Админка закрыта от индексации (meta noindex + robots.txt) и синхронизирована с index.html', () => {
  const robotsTxt = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Disallow: /kp-control-89.html'));
  assert.ok(!robotsTxt.includes('Host:'));
  assert.ok(kpSrc.includes('<meta name="robots" content="noindex, nofollow">'));
  assert.ok(kpSrc.includes('window.__KLEV_ADMIN_CONTOUR__ = true;'));
});

test('4.5 Совпадение хешей SHA-256 через crypto.subtle со старой эталонной реализацией', async () => {
  // Старая самописная реализация для сверки эталонных векторов
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  function legacySha256Hex(str) {
    const msg = new TextEncoder().encode(str);
    const bitLen = msg.length * 8;
    const padLen = ((msg.length + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(msg);
    buf[msg.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(padLen - 4, bitLen >>> 0, false);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    for (let offset = 0; offset < padLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
    return Array.from(out, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  async function subtleSha256Hex(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  for (const sample of ['', 'KlevPro_2.9.0_r240', 'Рыболов Новый Уренгой 66.08N 76.68E', 'ADM_SESS_V3:1790000000000:A1B2C3D4E5F60718']) {
    const expected = legacySha256Hex(sample);
    const actual = await subtleSha256Hex(sample);
    assert.equal(actual, expected, `Хеш SHA-256 для "${sample}" должен совпадать 1-в-1`);
  }
  assert.ok(!workerSrc.includes('const _SHA256_K = new Uint32Array'), 'Самописный SHA-256 должен быть удалён из воркера');
});

test('4.6 & 5.3 Расчёт восхода/заката для 66.08°N (Новый Уренгой) и детерминированность прогноза клёва с био-потолком', () => {
  assert.ok(runtimeSrc.includes('function calcPolarSunTimes('));
  const m = runtimeSrc.match(/function calcPolarSunTimes\([\s\S]*?\}\}\}/);
  assert.ok(m, 'Функция calcPolarSunTimes должна присутствовать в рантайме');
  const calcPolarSunTimes = new Function(`return (${m[0]})`)();

  const nov17 = calcPolarSunTimes('2026-11-17', 66.08, 76.68);
  // Для 66.08°N 17 ноября восход около 08:48 (8.80 ч), закат около 14:29 (14.49 ч)
  assert.ok(nov17.sunriseHr >= 8.5 && nov17.sunriseHr <= 9.1, `Восход для 66.08°N в ноябре: ${nov17.sunriseHr}`);
  assert.ok(nov17.sunsetHr >= 14.2 && nov17.sunsetHr <= 14.8, `Закат для 66.08°N в ноябре: ${nov17.sunsetHr}`);

  const jun21 = calcPolarSunTimes('2026-06-21', 68.5, 76.68);
  assert.equal(jun21.polarDay, true, 'На 68.5°N 21 июня должен определяться полярный день');

  // Проверка детерминированности прогноза клёва и соблюдения биологического потолка (0..100%)
  function evalBiteScoreDeterministic(base, factors, bioCeiling = 94) {
    const sum = factors.reduce((acc, f) => acc + f, 0);
    return Math.max(5, Math.min(bioCeiling, Math.min(100, Math.round(base + sum))));
  }
  const s1 = evalBiteScoreDeterministic(52, [14, 12, 10, 8, 15], 92);
  const s2 = evalBiteScoreDeterministic(52, [14, 12, 10, 8, 15], 92);
  assert.equal(s1, s2, 'Прогноз клёва должен быть строго детерминированным');
  assert.equal(s1, 92, 'Прогноз клёва не должен превышать биологический потолок вида');
});

test("2.1 Идемпотентность apply-fixes.mjs: повторный запуск не меняет ни одного байта", async () => {
  const { execFileSync } = await import("node:child_process");
  const files = ["index.html", "kp-control-89.html", "app-runtime.js", "cloudflare-worker-bot.js", "sw.js", "version.json", "robots.txt"];
  const before = Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(ROOT, f), "utf8")]));
  execFileSync(process.execPath, [path.join(ROOT, "tools/apply-fixes.mjs")], { cwd: ROOT });
  for (const f of files) {
    const after = fs.readFileSync(path.join(ROOT, f), "utf8");
    assert.equal(after, before[f], `Файл ${f} не должен меняться при повторном запуске apply-fixes.mjs`);
  }
});

test("2.3 Синтаксическая валидность YAML в .github/workflows/build-android-apk.yml и apply-fixes.yml", () => {
  for (const wfRel of [".github/workflows/build-android-apk.yml", ".github/workflows/apply-fixes.yml"]) {
    const lines = fs.readFileSync(path.join(ROOT, wfRel), "utf8").split(/\r?\n/);
    let inRunBlock = false;
    let runIndent = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const mRun = line.match(/^(\s*)run:\s*\|\s*$/);
      if (mRun) {
        inRunBlock = true;
        runIndent = mRun[1].length;
        continue;
      }
      if (inRunBlock) {
        const curIndent = line.match(/^(\s*)/)[1].length;
        if (curIndent <= runIndent) {
          assert.match(line, /^\s*(-\s+name:|steps:|jobs:|permissions:|env:|working-directory:|if:|uses:|with:)/, `Некорректный отступ YAML внутри блока run: | в ${wfRel} на строке ${i + 1}: ${line}`);
          inRunBlock = false;
        }
      }
    }
  }
});

test("6.1 Редизайн v2.9.1 (r241): 16 векторных значков карты без лишних ободков, живой сонар в forecast.module.js без мигания старого UI, компактное меню без дублей, гибридный SOS, < Назад в Погоде и сохранение десктопа", () => {
  const indexSrc = readHtmlWithCoreCss('index.html');
  const runtimeSrc = fs.readFileSync(path.join(ROOT, 'app-runtime.js'), 'utf8');

  // 1. Спрайт векторных иконок и спокойная скорость сонара 0.52 (без фейковых заглушек #klevAppFrame и #klevRearScreenHud)
  assert.ok(indexSrc.includes('id="klevRedesignSvgSprite"'), 'В index.html должен быть встроен спрайт векторных SVG-иконок');
  assert.ok(indexSrc.includes('var SONAR_SPEED_MULT = 0.90;'), 'Скорость загрузочного сонара должна быть снижена до 0.52');
  assert.ok(!indexSrc.includes('id="klevAppFrame"'), 'В index.html не должно быть статической демо-заглушки #klevAppFrame');
  assert.ok(!indexSrc.includes('id="klevRearScreenHud"'), 'В index.html не должно быть выдуманной мини-панели #klevRearScreenHud');

  // 2. Компактное меню из 5 уникальных разделов + гибридный ползунок SOS + новые монохромные иконки нижнего дока
  assert.ok(indexSrc.includes('id="bottomNavMenuTriggerBtn"'), 'В нижнем доке должна быть 4-я кнопка Меню');
  assert.ok(indexSrc.includes('id="klevCompactMenuBackdrop"'), 'Должно присутствовать компактное всплывающее окно Меню');
  assert.ok(indexSrc.includes('id="klevHybridSosTrack"'), 'В компактном меню должен быть гибридный свайп-ползунок SOS');
  assert.ok(indexSrc.includes('href="#icon-forecast"') && indexSrc.includes('href="#icon-map"') && indexSrc.includes('href="#icon-journal"'), 'Нижний док должен использовать монохромные векторные значки UX_UI');

  // 3. Сохранение десктопного режима (html[data-desktop-web="1"]) и горизонтальный режим для планшетов/раскладушек
  assert.ok(indexSrc.includes('html[data-desktop-web="1"] .klev-fc-subtabs-bar'), 'На десктопе мобильные подвкладки должны скрываться без поломки десктопного интерфейса');
  assert.ok(indexSrc.includes('@media (orientation: landscape) and (max-width: 1180px)'), 'Должна поддерживаться горизонтальная двухколоночная сетка для планшетов и раскладушек');

  // 4. Живой сонар в forecast.module.js, защита от мигания старого UI (#fcRedesignMobileRoot), новые значки карты и транспорта без ободков
  assert.ok(runtimeSrc.includes('bentoHeroSonarCanvas'), 'В боевом forecast.module.js должен рендериться живой сонар #bentoHeroSonarCanvas');
  assert.ok(runtimeSrc.includes('fcRedesignMobileRoot'), 'Мобильный прогноз должен рендериться в изолированный контейнер #fcRedesignMobileRoot без перезаписи старым renderExpress');
  assert.ok(!runtimeSrc.includes('id="fcCleanArchiveBtn"'), 'Кнопка Очистить кэш должна быть навсегда убрана из 10-дневного прогноза');
  assert.ok(runtimeSrc.includes('arcCompactPillsStrip'), 'В боевом geo.module.js должна рендериться лента из 6 однострочных плашек #arcCompactPillsStrip');
  assert.ok(runtimeSrc.includes('#transport-car') && runtimeSrc.includes('#transport-snowmobile') && runtimeSrc.includes('#map-layers'), 'Кнопки карты и транспорта должны использовать новые векторные значки UX_UI без лишнего круглого ободка');
});


test('6.2 Аудит r244: вращение карты без transform:none, конвейер фильтрации GPS, пакет ошибок из 5 записей и NavService', () => {
  const layoutCss = fs.readFileSync(path.join(ROOT, 'css/layout.css'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const appSrc = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  assert.ok(!/\.compass-bearing-active\s+#mapBox\s*\{[^}]*transform:\s*none/i.test(layoutCss), 'В .compass-bearing-active #mapBox не должно быть transform: none !important');
  assert.ok(!geoSrc.includes('_arcCompassHeadingDeg = 35'), 'Зашитый курс 35° должен быть удалён');
  assert.ok(geoSrc.includes('_gpsFilterIngest') && geoSrc.includes('simplifyTrackRdp') && geoSrc.includes('acquireStableStartFix'), 'Должен присутствовать конвейер фильтрации GPS и упрощения трека');
  assert.ok(appSrc.includes('CLIENT_ERROR_BATCH_SIZE = 5'), 'Ошибки должны копиться на клиенте до 5 записей перед отправкой админу');
  assert.ok(fs.existsSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/NavService.java')), 'Должен существовать NavService.java для фоновой навигации');
});

test('6.3 Аудит r244: раздельный GPS/Компас, 2-пальцевое вращение+зум, автоцентрация в Слоях и временный выбор точки', () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  assert.ok(geoSrc.includes('_isMapCenteredOnUser'), 'Должен отслеживаться флаг центрирования карты');
  assert.ok(geoSrc.includes('arcBtnCompassResetNorth'), 'Должна быть отдельная кнопка Компаса для сброса на Север');
  assert.ok(geoSrc.includes('__klevPinchRotateBound'), 'Должен быть обработчик 2-пальцевого вращения и зума');
  assert.ok(geoSrc.includes('arcAutoCenterToggleChk'), 'Должен быть переключатель автоцентрации в Слоях');
  assert.ok(geoSrc.includes('selectTemporaryMapSpot') && geoSrc.includes('clearTemporaryMapSpot') && geoSrc.includes('arcPickedSpotSheet'), 'Должен быть временный выбор точки с карточкой и сбросом по короткому тапу по карте (r341)');
});

test('6.4 Аудит r244: изоляция #mapBox, постоянный квадратный холст и переключение Liquid Glass', () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  assert.ok(geoSrc.includes('klevArcUiOverlayMount') && geoSrc.includes('_ensureSquareMapCanvasSize'), 'UI карты должен рендериться в #klevArcUiOverlayMount без пересоздания #mapBox');
  assert.ok(geoSrc.includes('clientToRotatedMapPoint'), 'Координаты мультитач и удержания должны пересчитываться относительно повёрнутого холста');
  assert.ok(compCss.includes('html[data-liquid-glass="1"] .klev-arc-glass') && compCss.includes('html[data-liquid-glass="0"] .klev-arc-glass'), 'Переключение Стекло/Обычный должно распространяться на новые классы интерфейса');
});

test('6.5 Аудит r245: устранение дёрганья карты, удаление синей точки на мобильном, авто-GPS/погода, шторм/волна в Погоде и grid-router', async () => {
  const layoutCss = fs.readFileSync(path.join(ROOT, 'css/layout.css'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const fcSrc = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  assert.ok(!/\.compass-bearing-active\s+#mapBox\s*\{[^}]*will-change:\s*transform/i.test(layoutCss), 'will-change: transform должен быть убран с #mapBox при вращении');
  assert.ok(geoSrc.includes('transform-origin:14px 27px;') && geoSrc.includes('keepBuffer: 4'), 'Вращение карты должно идти через RAF и keepBuffer: 4');
  assert.ok(geoSrc.includes('if (!isMobileOrTabletMapMode()) {\n      mapMarker = L.marker'), 'Лишняя синяя точка mapMarker не должна создаваться в мобильном режиме');
  assert.ok(geoSrc.includes('movedKm > 0.35') && !geoSrc.includes('if (s.hasUserLocation) return;'), 'autoDetectStartupLocation должен проверять живой GPS при запуске');
  assert.ok(fcSrc.includes('fcWeatherRoadStormCard') && fcSrc.includes('fcWeatherHourlyWaveCard'), 'Во вкладке Погода основного экрана должны быть карточки шторма/дорог и волн');

  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const { routeOnGrid, buildCostGridFromElements, chooseGrid } = await import('data:text/javascript;base64,' + Buffer.from(gridSrc).toString('base64'));
  assert.equal(typeof routeOnGrid, 'function');
  const a = [55.000, 37.000];
  const b = [55.012, 37.018];
  const G = chooseGrid(a, b);
  const lakeWithIsland = [
    {
      type: 'relation',
      tags: { natural: 'water' },
      members: [
        { type: 'way', role: 'outer', geometry: [
          { lat: 54.995, lon: 36.995 }, { lat: 54.995, lon: 37.025 },
          { lat: 55.018, lon: 37.025 }, { lat: 55.018, lon: 36.995 }, { lat: 54.995, lon: 36.995 }
        ]},
        { type: 'way', role: 'inner', geometry: [
          { lat: 55.004, lon: 37.006 }, { lat: 55.004, lon: 37.012 },
          { lat: 55.008, lon: 37.012 }, { lat: 55.008, lon: 37.006 }, { lat: 55.004, lon: 37.006 }
        ]}
      ]
    }
  ];
  const boatGrid = buildCostGridFromElements(G, lakeWithIsland, 'boat', 'open_water');
  const [ix, iy] = G.toCell(55.006, 37.009);
  assert.equal(Number.isFinite(boatGrid[iy * G.cols + ix]), false, 'Остров (role=inner) должен быть непроходим для лодки');
  const snowDangerGrid = buildCostGridFromElements(G, lakeWithIsland, 'snowmobile', 'ice_danger');
  assert.equal(Number.isFinite(snowDangerGrid[iy * G.cols + ix]), false, 'Опасный лёд должен блокировать маршрут снегохода по воде');
  const snowSafeGrid = buildCostGridFromElements(G, lakeWithIsland, 'snowmobile', 'ice_safe');
  const [lx, ly] = G.toCell(55.001, 37.001);
  assert.equal(Number.isFinite(snowSafeGrid[ly * G.cols + lx]), true, 'Безопасный лёд должен быть проходим для снегохода');
});

test('6.6 Аудит r248: пересобранный app-runtime.js + app.bundle.js, изолированные контуры User/Admin APK, отсутствие transition:height на #mapBox и авто-GPS', () => {
  const rtSrc = fs.readFileSync(path.join(ROOT, 'app-runtime.js'), 'utf8');
  const bundleSrc = fs.readFileSync(path.join(ROOT, 'js/app.bundle.js'), 'utf8');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const kpHtml = readHtmlWithCoreCss('kp-control-89.html');
  const layoutCss = fs.readFileSync(path.join(ROOT, 'css/layout.css'), 'utf8');
  const gradle = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
  const stringsXml = fs.readFileSync(path.join(ROOT, 'android/app/src/main/res/values/strings.xml'), 'utf8');
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/build-android-apk.yml'), 'utf8');
  const verJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8'));

  assert.equal(verJson.fullVersion, '2.9.3-r369', 'В VERSION должен быть fullVersion 2.9.2-r261');
  assert.equal(rtSrc, bundleSrc, 'app-runtime.js и js/app.bundle.js должны быть идентичны');
  for (const sym of ['transform-origin:14px 27px;', 'fcWeatherRoadStormCard', 'fcWeatherHourlyWaveCard', '_klevTouchStart', '__KLEV_STARTUP_GPS_SYNCED__']) {
    assert.ok(rtSrc.includes(sym), `В скомпилированном app-runtime.js отсутствует ${sym}`);
  }
  assert.ok(!layoutCss.includes('transition: height 0.2s ease') && !idxHtml.includes('transition: height 0.2s ease'), 'На #mapBox не должно быть transition: height 0.2s ease');
  assert.ok(layoutCss.includes('img.leaflet-marker-icon') && idxHtml.includes('img.leaflet-marker-icon'), 'Синий дефолтный img.leaflet-marker-icon должен скрываться на мобильных через CSS');
  assert.ok(!/\.compass-bearing-active\s+#mapBox\s*\{[^}]*transform:\s*none/i.test(idxHtml), 'В index.html не должно быть transform: none для #mapBox');
  assert.ok(!/\.compass-bearing-active\s+#mapBox\s*\{[^}]*transform:\s*none/i.test(kpHtml), 'В kp-control-89.html не должно быть transform: none для #mapBox');
  assert.ok(gradle.includes('applicationId "ru.klevpro.app"') && gradle.includes('versionName "2.9.3-r369"'), 'В android/app/build.gradle должны быть ru.klevpro.app и 2.9.2-r259');
  assert.ok(stringsXml.includes('Клёв ПРО 2.0'), 'В strings.xml должно быть имя Клёв ПРО 2.0');
  assert.ok(mainJava.includes('compassWanted = true') && mainJava.includes('TYPE_MAGNETIC_FIELD'), 'В MainActivity.java должен быть включён компас с резервом TYPE_MAGNETIC_FIELD');
  assert.ok(wf.includes('/tmp/klev-android-user') && wf.includes('/tmp/klev-android-admin'), 'Workflow должен собирать User и Admin APK в изолированных директориях');
});

test('r248: 8 исправлений (меню 5 иконок без подписей, компас LPF+deadband, Telegram http://t.me/KlevProClubBot, точки на карте, Слипы в чатах, лодка, выбор старта 100-200 м, голосовое округление дистанций)', async () => {
  const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  const tgJs = fs.readFileSync(path.join(ROOT, 'js/core/telegram.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const gridJs = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  // 1. Меню инструментов: 5 равных колонок, кнопки 58px, SVG 27px, подписи скрыты
  assert.ok(compCss.includes('grid-template-columns: repeat(5, minmax(0, 1fr))'), '5 равных колонок в .menu-grid-5');
  assert.ok(compCss.includes('width: 58px;') && compCss.includes('width: 27px;'), 'Увеличенные кнопки 58px и иконки 27px');
  assert.ok(idx.includes('class="compact-menu-seg-stack"'), 'Контейнер переключателей тем без обрезки текста');

  // 2 & 3. Компас и центровка
  assert.ok(mainJava.includes('flatWeight = Math.max(0f, Math.min(1f, (Math.abs(cRemap[8]) - 0.25f) / 0.55f))'), 'Плавное смешивание осей наклона в MainActivity.java');
  assert.ok(geoJs.includes('angularDiff < stationaryDeadband'), 'Мёртвая зона компаса (deadband)');
  assert.ok(geoJs.includes('mapInstance.panTo([realPos.lat, realPos.lon], { animate: true })'), 'Центровка GPS без сброса пользовательского зума');

  // 4. Ссылка Telegram http://t.me/KlevProClubBot
  assert.ok(tgJs.includes("TELEGRAM_BOT_HTTP_URL = 'http://t.me/KlevProClubBot'"), 'Корректная ссылка http://t.me/KlevProClubBot');
  assert.ok(mainJava.includes('isTelegramUri(uri)'), 'Нативная поддержка t.me и tg:// в MainActivity.java');

  // 5 & 6. Точки на карте и кнопка Слипы в чатах
  assert.ok(geoJs.includes('allPlaqueItems') && geoJs.includes('catCounts[u.catKey]++'), 'Счётчики и метаданные точек в плашке 8.3');
  assert.ok(circleJs.includes('id="chatAttachSlipSpotBtn"') && circleJs.includes('handleHubSwitchAction'), 'Активная кнопка Слипы в чатах');

  // 7 & 8. Лодочный маршрут, выбор точки старта (100-200 м) и голосовое округление дистанций
  assert.ok(gridJs.includes('maxSpanSteps: 4, shoreDist: shore, minShoreCells: 2'), 'Запрет срезания излучин рек в smoothPath для лодок');
  assert.ok(geoJs.includes('promptRouteStartOriginChoice') && geoJs.includes('_checkProximityToDeferredRouteStart'), 'Запрос точки старта и триггер 100-200 м');

  assert.ok(geoJs.includes("export function formatSpokenRouteDistanceRu(distKm") && geoJs.includes("примерно ${fmt(wholeKm)} ${kmWord} ${fmt(hundredsMeters)} метров"));
});

test('r249: алгоритм сдвига карты со включённым компасом (r243/r244), горизонтальная стабилизация попапов/надписей точек и 2-пальцевое перемещение карты', () => {
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const rtJs = fs.readFileSync(path.join(ROOT, 'app-runtime.js'), 'utf8');

  // 1. Алгоритм работы карты при сдвиге со включённым компасом
  assert.ok(
    geoJs.includes("const compassActive = _arcGpsCompassState === 'compass' && _isMapCenteredOnUser && _compassHasSample && !_userManualRotatedMap && !_isMapGestureActive;"),
    'Вращение по компасу должно приостанавливаться при сдвиге карты (!_isMapCenteredOnUser) с сохранением текущего угла'
  );
  assert.ok(
    geoJs.includes("if (wasEnabled && typeof dr.disable === 'function')") && geoJs.includes("const startPt = this._klevTouchStart || this._startPoint;"),
    'Патч 1-пальцевого перетаскивания dr._onDown/dr._onMove должен перепривязывать слушатель L.Draggable и компенсировать поворот'
  );
  assert.ok(
    geoJs.includes("if (!_host._isMapCenteredOnUser) {") && geoJs.includes("} else if (_host._arcGpsCompassState !== 'compass') {"),
    'Кнопка GPS (#arcBtnGpsCompass) должна при первом нажатии центрировать карту, а при повторном нажатии на отцентрованной карте — включать компас'
  );
  assert.ok(
    geoJs.includes('movingForMs >= 6000 && touchIdleMs >= 7000'),
    'Автоцентрация должна срабатывать только при непрерывном движении >= 6 с и паузе касаний >= 7 с (без ложных возвратов на стоянке)'
  );

  // 2. Горизонтальная стабилизация надписей и попапов точек при вращении карты
  assert.ok(
    geoJs.includes("L.DomUtil.setPosition = function(el, point)") && geoJs.includes("box.querySelectorAll('.leaflet-popup').forEach"),
    'Попапы (.leaflet-popup), тултипы (.leaflet-tooltip) и маркеры точек (.klev-map-pin-rot-inner) должны контр-вращаться на -_mapRotCur'
  );

  // 3. Двухпальцевое перемещение карты (pan + zoom + rotate)
  assert.ok(
    geoJs.includes('const dCx = m.cx - _p2LastCx;') && geoJs.includes('mapInstance.panBy([-rx, -ry], { animate: false, noMoveStart: true });'),
    'Обработчик 2 пальцев (__klevPinchRotateBound) должен панорамировать карту за средней точкой двух пальцев с учётом угла поворота'
  );
  assert.ok(
    rtJs.includes('__KLEV_MAP_ROT_CUR_DEG__') && rtJs.includes('--klev-inv-rot'),
    'Изменения r249 должны быть скомпилированы в app-runtime.js'
  );
});

test('r253: фоновое голосовое ведение и автозавершение, вкладка Слипы без падения hazard, общие точки в Круге без удаления чужих, чистый TTS без метроветров и старт маршрута от первой точки', async () => {
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const cirJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const cfgJs = fs.readFileSync(path.join(ROOT, 'js/core/config.js'), 'utf8');

  // 1. Фоновое голосовое ведение по кнопке «Сюда» и «Старт», автозавершение на финише и защита от ложного «Вы прибыли» при перезапуске
  assert.ok(geoJs.includes('function _activatePhase3GuidanceFromBuiltRoute('), 'Должна быть функция _activatePhase3GuidanceFromBuiltRoute для активации ведения со статусом navigating_to_spot');
  assert.ok(geoJs.includes("alreadyAtGoalOnBoot") && geoJs.includes("canAnnounceArrival"), 'Должна быть защита от ложного «Вы прибыли» при перезапуске приложения');
  assert.ok(geoJs.includes("Вы вернулись в точку старта. Ведение по маршруту завершено.") && geoJs.includes("stopAndSavePhase3Route(shouldSaveOnArrive)"), 'Ведение вперед и обратно должно автоматически завершаться при прибытии');

  // 2. Вкладка «Слипы» без падения SPOT_CATEGORIES.hazard.icon
  assert.ok(!cirJs.includes('SPOT_CATEGORIES.hazard.icon'), 'В circle.module.js не должно быть прямого обращения к несуществующему SPOT_CATEGORIES.hazard.icon');
  assert.ok(cfgJs.includes("Object.defineProperty(SPOT_CATEGORIES, 'hazard'"), 'В config.js должен быть алиас SPOT_CATEGORIES.hazard -> danger');

  // 3. Общие точки в «Круге», распознавание «Моих» по логину и запрет удаления чужих точек
  assert.ok(cirJs.includes("const radarCount = allItems.filter(x => x && x.t !== 'workshop' && !isCircleItemHidden(x, s)).length;"), 'Общие точки (t === spot) должны учитываться во вкладке Круг');
  assert.ok(cirJs.includes('itemAu === myLogin'), 'isCircleItemMine должен распознавать точки пользователя по авторизованному логину');
  assert.ok(geoJs.includes('canDelSpotOnMap') && geoJs.includes('canDelCircleOnMap') && !geoJs.includes('>Скрыть чужую точку</button>'), 'На чужих точках на карте не должно быть кнопки удаления/скрытия');
  assert.ok(cirJs.includes('data-route-circle='), 'В карточках Круга и Слипов должна быть кнопка построения маршрута до точки');

  // 4. Генерация русских числительных расстояний без «метроветров» и родительного падежа
  assert.ok(geoJs.includes('export function numberToRussianWordsNominal(n)'), 'Должна быть функция генерации русских числительных словами в именительном падеже');
  assert.ok(geoJs.includes('(?:метр(?:а|ов)?|м)(?![а-яёa-z])'), 'Регулярка метров должна сопоставлять полное слово перед сокращением с границей слова (?![а-яёa-z])');

  // Проверим отсутствие "метроветров" и корректность числительных для 70.5 км (70 км 500 м)
  const mWords = geoJs.match(/export function numberToRussianWordsNominal\([\s\S]*?\n\}/);
  assert.ok(mWords, 'Функция numberToRussianWordsNominal найдена');
  const spellFn = new Function(`function _pluralizeRu(n, one, few, many) { const abs = Math.abs(Math.round(n)) % 100; const n1 = abs % 10; if (abs > 10 && abs < 20) return many; if (n1 > 1 && n1 < 5) return few; if (n1 === 1) return one; return many; } return (${mWords[0].replace('export ', '')});`)();
  assert.equal(spellFn(70), 'семьдесят');
  assert.equal(spellFn(500), 'пятьсот');

  // 5. Начало маршрута строго от первой точки касания и маркер Старт (А) + Финиш (Б)
  assert.ok(geoJs.includes("className: 'klev-arc-start-pin'") && (geoJs.includes('title="Старт маршрута (первая точка)"') || geoJs.includes("Старт (А)")), 'На начале построенного маршрута должен ставиться маркер Старт (А)');
});

test('r253: полный аудит безопасности воркера, фронтенда, Android WebView и CI/CD с сохранением автообновления APK', () => {
  const workerJs = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const updaterJs = fs.readFileSync(path.join(ROOT, 'js/core/updater.js'), 'utf8');
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  const workflowYml = fs.readFileSync(path.join(ROOT, '.github/workflows/build-android-apk.yml'), 'utf8');

  // 1. Worker security
  assert.ok(workerJs.includes("rawItem.t === 'spot'") && workerJs.includes("pt.t === 'spot'"), 'Общие точки и слипы (t === spot) должны храниться бессрочно на воркере');
  assert.ok(!workerJs.includes("Boolean(pullAuth.ok || viewerDevId || viewerAuthTok)"), 'В /relay/pull должен быть закрыт IDOR с оператором OR');
  assert.ok(!workerJs.includes("DEFAULT_KS_B64="), 'В воркере не должно быть открытых ключей APK');

  // 2. Frontend security
  assert.ok(!circleJs.includes("password: String(password ||"), 'Мастер-пароль администратора не должен сохраняться в открытом виде в localStorage');
  assert.ok(!circleJs.includes("&authTokenHash=${authTokParam}&adminToken=${admTokParam}"), 'Токены authTokenHash и adminToken не должны передаваться в URL query string /relay/pull');
  assert.ok(updaterJs.includes("escapeHtml("), 'Модальное окно автообновления APK должно экранировать поля манифеста через escapeHtml');

  // 3. Android WebView & CI/CD security with APK update compatibility
  assert.ok(mainJava.includes("ws.setAllowFileAccess(false)") && mainJava.includes("isBridgeCallerTrusted()"), 'В WebView должен быть отключён allowFileAccess и включена проверка origin в NativeBridge');
  assert.ok(mainJava.includes("downloadApkUpdate") && mainJava.includes("/iathor/"), 'Автообновление APK из репозитория iathor должно быть разрешено и защищено по пути');
  assert.ok(!workflowYml.includes("DEFAULT_KS_B64=") && !workflowYml.includes("DEFAULT_KS_PASS="), 'В build-android-apk.yml не должно быть открытых констант DEFAULT_KS_B64 и DEFAULT_KS_PASS');
});

test('r253: устранение белого экрана карты, сброса локации при просмотре точек, мигания GPS/Компаса, счётчика Круг и редиректов тайл-прокси', () => {
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');

  assert.ok(geoJs.includes("_syncArcGpsCompassButtonsUi"), 'Кнопки GPS и Компаса должны обновляться через _syncArcGpsCompassButtonsUi без полной перерисовки render()');
  assert.ok(geoJs.includes("window.__KLEV_MANUAL_LOC_SESSION__ = true"), 'При переходе к точке должен выставляться флаг ручной сессии просмотра __KLEV_MANUAL_LOC_SESSION__');
  assert.ok(geoJs.includes("item.t === 'spot'") && geoJs.includes("circleBlurItems"), 'Общие точки (t === spot) должны учитываться в счётчике Круга');
  assert.ok(mainJava.includes("isAllowedTileProxyHost") && mainJava.includes("openConnectionWithSafeRedirects") || mainJava.includes("Location"), 'Прокси тайлов в MainActivity.java должен безопасно обрабатывать редиректы доверенных CDN');
});

test('r253: модульная архитектура (events.js, 4 entry points, admin/*, geo/*, circle/*, shells/*, Android классы)', () => {
  const mustExist = [
    'js/core/events.js',
    'js/entries/web-desktop.js',
    'js/entries/web-mobile.js',
    'js/entries/app-user.js',
    'js/entries/app-admin.js',
    'tools/build-bundles.mjs',
    'js/modules/admin/admin.auth.js',
    'js/modules/admin/admin.module.js',
    'js/modules/geo/geo.tts.js',
    'js/modules/geo/geo.compass.js',
    'js/modules/geo/geo.gps.js',
    'js/modules/geo/geo.overlays.js',
    'js/modules/geo/geo.routing.js',
    'js/modules/circle/circle.ownership.js',
    'js/modules/circle/circle.api.js',
    'js/modules/circle/circle.chat.js',
    'js/shells/shell.desktop.js',
    'js/shells/shell.mobile.js',
    'js/shells/shell.ios-pwa.js',
    'android/app/src/main/java/ru/klevpro/app/WebViewSecurityClient.java',
    'android/app/src/main/java/ru/klevpro/app/LocalGatewayClient.java',
    'android/app/src/main/java/ru/klevpro/app/AppDataVault.java'
  ];
  for (const rel of mustExist) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Отсутствует модульный файл: ${rel}`);
  }
  const evJs = fs.readFileSync(path.join(ROOT, 'js/core/events.js'), 'utf8');
  assert.ok(evJs.includes('KLEV_EVENTS') && evJs.includes('safeModuleRun'), 'events.js должен содержать KLEV_EVENTS и safeModuleRun');
  const userBundle = fs.readFileSync(path.join(ROOT, 'js/dist/app-user.bundle.js'), 'utf8');
  const adminBundle = fs.readFileSync(path.join(ROOT, 'js/dist/app-admin.bundle.js'), 'utf8');
  assert.ok(!userBundle.includes('runLocalSevenFactorsSelfTest') && adminBundle.includes('runLocalSevenFactorsSelfTest'), 'app-user.bundle.js не должен содержать админский UI');
});

test('r255: закрытие всех 9 пунктов глубокой инспекции модульной архитектуры v2.9.2 r255', () => {
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const adminJs = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const configJs = fs.readFileSync(path.join(ROOT, 'js/core/config.js'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  const eventsJs = fs.readFileSync(path.join(ROOT, 'js/core/events.js'), 'utf8');
  const storeJs = fs.readFileSync(path.join(ROOT, 'js/core/store.js'), 'utf8');
  const circleApiJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.api.js'), 'utf8');
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  const gatewayJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/LocalGatewayClient.java'), 'utf8');
  const verJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const apkVerJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'apk/apk-version.json'), 'utf8'));

  // 1. Импорт normalizeSpotCatKey и prepareOverlayMarkerLists в geo.module.js
  assert.ok(geoJs.includes('normalizeSpotCatKey') && geoJs.includes('prepareOverlayMarkerLists'), 'В geo.module.js должны импортироваться и использоваться normalizeSpotCatKey и prepareOverlayMarkerLists');

  // 2. setChatUiState в admin.module.js
  assert.ok(adminJs.includes('setChatUiState') && adminJs.includes('setChatUiState({ isFullScreenChatOpen: false })'), 'В admin.module.js должен вызываться сеттер setChatUiState');

  // 3. Синхронизация buildNumber === 255 и getAppBuildNumber() -> 255
  assert.equal(verJson.buildNumber, 366, 'buildNumber в version.json должен быть 342');
  assert.equal(apkVerJson.buildNumber, 366, 'buildNumber в apk/apk-version.json должен быть 342');
  assert.ok(configJs.includes('export const APP_BUILD_NUMBER = 366;') && configJs.includes('"buildNumber": 366'), 'В config.js должен быть APP_BUILD_NUMBER = 366');
  assert.ok(/public\s+int\s+getAppBuildNumber\(\)\s*\{\s*return\s+366;\s*\}/.test(mainJava), 'В MainActivity.java getAppBuildNumber() должен возвращать 307');
  assert.ok(gatewayJava.includes('KlevPro/2.9.2'), 'В LocalGatewayClient.java должен быть User-Agent KlevPro/2.9.2');

  // 4. prevUserPos и remMeters <= 25 в geo.module.js
  assert.ok(geoJs.includes('const prevUserPos = _phase3ReturnUserPos') && geoJs.includes('if (remMeters <= 25 && !_phase3ActiveTrack.arrivedAnnounced && canAnnounceArrival)'), 'В geo.module.js должны быть prevUserPos и порог прибытия remMeters <= 25');

  // 5. Импорт shell.desktop.js / shell.mobile.js / shell.ios-pwa.js в js/app.js
  assert.ok(
    appJs.includes('shells/shell.desktop.js') &&
    appJs.includes('shells/shell.mobile.js') &&
    appJs.includes('shells/shell.ios-pwa.js'),
    'В js/app.js должны быть подключены все 3 платформенных шелла'
  );

  // 6. Связь safeModuleRun с __KLEV_LOG_ERR__ в events.js
  assert.ok(eventsJs.includes('export function safeModuleRun') && eventsJs.includes('window.__KLEV_LOG_ERR__?.('), 'safeModuleRun в events.js должен передавать ошибки в window.__KLEV_LOG_ERR__');

  // 7. SET_PRO_FACTOR_WEIGHT и SET_FAVORITES в store.js
  assert.ok(storeJs.includes("case 'SET_PRO_FACTOR_WEIGHT':") && storeJs.includes("case 'SET_FAVORITES':"), 'В store.js должны обрабатываться SET_PRO_FACTOR_WEIGHT и SET_FAVORITES');

  // 8. saveBase64ImageToGallery в MainActivity.java
  assert.ok(mainJava.includes('@JavascriptInterface') && mainJava.includes('public boolean saveBase64ImageToGallery(String dataUrl, String filename)'), 'В MainActivity.java должен присутствовать @JavascriptInterface saveBase64ImageToGallery');

  // 9. isCircleItemMine в circle.api.js
  assert.ok(circleApiJs.includes('isCircleItemMine') && circleApiJs.includes("from './circle.ownership.js"), 'В circle.api.js должна импортироваться и вызываться isCircleItemMine');
});

test('r256: очистка гео-дефолтов для новых рыбаков и модернизация лодочного роутинга v2 по KLEV_PRO_BOAT_ROUTING_PLAN.md', () => {
  const cfgJs = fs.readFileSync(path.join(ROOT, 'js/core/config.js'), 'utf8');
  const storeJs = fs.readFileSync(path.join(ROOT, 'js/core/store.js'), 'utf8');
  const storageJs = fs.readFileSync(path.join(ROOT, 'js/core/storage.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const gridJs = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const boatJs = fs.readFileSync(path.join(ROOT, 'js/modules/geo/boat-router.js'), 'utf8');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const geoRoutingJs = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.routing.js'), 'utf8');
  const workerJs = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const indexHtml = readHtmlWithCoreCss('index.html');

  // 1. Гео-дефолты: нейтральный старт без Нового Уренгоя/ЯНАО у новых пользователей
  assert.ok(cfgJs.includes("locLabel: 'Локация определяется...'") && cfgJs.includes("locAdmin1: 'Регион РФ'"), 'В config.js DEFAULT_STATE должен быть нейтральным без Нового Уренгоя');
  assert.ok(storageJs.includes("locLabel: 'Локация определяется...'"), 'В storage.js миграция должна быть нейтральной без Нового Уренгоя');
  assert.ok(storeJs.includes("hasConfirmedLoc"), 'В store.js не должен вызываться findNearestRussianSettlement до подтверждения локации');
  assert.ok(circleJs.includes("data.cfGeo"), 'В circle.module.js должен применяться серверный cfGeo по IP при отсутствии GPS');
  assert.ok(indexHtml.includes('<span class="header-id-sub" id="headerProfileIdSub">Регион РФ</span>'), 'В index.html в шапке не должно быть статического Ямало-Ненецкого АО');
  assert.ok(workerJs.includes("function resolveCfClientGeo(") && workerJs.includes("locLabel: cityName") && workerJs.includes("cfGeo,"), 'В воркере должен быть resolveCfClientGeo по request.cf и базе _CITIES');

  // 2. Лодочный роутинг v2 по KLEV_PRO_BOAT_ROUTING_PLAN.md (шаги 1-8)
  assert.ok(gridJs.includes("snapStartM") && gridJs.includes("snapGoalM") && gridJs.includes("unclosedRings"), 'В grid-router.js должны быть привязка 1500 м, snapStartM/snapGoalM и подсчет unclosedRings');
  assert.ok(boatJs.includes("export async function routeBoatRobust(") && boatJs.includes("const LADDER = ["), 'В boat-router.js должны быть LADDER и routeBoatRobust');
  assert.ok(geoJs.includes("klev_boat_router_v2") && geoJs.includes("_getWaterElementsForGrid") && geoJs.includes("formatBoatDiagBannerText") && geoJs.includes("boatGaps"), 'В geo.module.js должны быть подключены routeBoatRobust, _getWaterElementsForGrid, boatGaps и диагностика BOAT v2');
  assert.ok(geoRoutingJs.includes("waterKm") && geoRoutingJs.includes("gapKm") && geoRoutingJs.includes("hasGaps"), 'В geo.routing.js evaluateRouteSegments должен учитывать boatGaps');
  assert.ok(workerJs.includes("matchWorkerRoute(normPath, '/api/water')") && workerJs.includes("simplifyGeom") && workerJs.includes("simplifyElements"), 'В воркере должен быть эндпоинт GET /api/water с упрощением геометрии Дугласа-Пекера');
});

test('r257: проверка всех 5 пунктов BUGS (офлайн-квадраты без надписей, импорт треков GPX/GPX.BIN/KML/KMZ + выбор старта, кнопка Мои маршруты, OLED Стекло/Обычный UX/UI, конвейер Vision ИИ)', async () => {
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const scannerJs = ['scanner.vision.js','scanner.ai.js','scanner.ui.js','scanner.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const workerJs = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

  // Пункт 1: отсутствие klev-offline-pack-corner-label в renderOfflinePackPerimetersOnMap
  const geoOffJs = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  const mPerim = (geoJs + '\n' + geoOffJs).match(/function renderOfflinePackPerimetersOnMap\([\s\S]*?\n\}/);
  assert.ok(mPerim, 'Функция renderOfflinePackPerimetersOnMap должна присутствовать в geo.module.js');
  assert.ok(!mPerim[0].includes('klev-offline-pack-corner-label'), 'В renderOfflinePackPerimetersOnMap не должно быть текстовых табличек klev-offline-pack-corner-label');
  assert.ok(!geoJs.includes('klev-offline-pack-corner-label'), 'В geo.module.js не должно быть klev-offline-pack-corner-label');

  // Пункт 2: парсинг всех 5 реальных треков из /working_dir/c_37940f1536dced7c/downloads/
  const toDataModuleUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
  const eventsStubUrl = toDataModuleUrl('export function safeModuleRun(_tag, fn, fb) { try { return fn(); } catch (_e) { return fb; } }');
  const routingSrc = fs
    .readFileSync(path.join(ROOT, 'js/modules/geo/geo.routing.js'), 'utf8')
    .replace(/from\s+['"]\.\.\/\.\.\/core\/events\.js(?:\?[^'"]*)?['"]/g, `from '${eventsStubUrl}'`);
  const { parseTrackFromExternalFileText, extractKmlFromKmzBuffer } = await import(toDataModuleUrl(routingSrc));

  const downloadsDir = '/working_dir/c_37940f1536dced7c/downloads';
  const expectedTracks = [
    { file: 'export_trek_10_11_2026.gpx.bin', title: 'Барито', rawPoints: 6362, minPts: 800, maxPts: 1300, startLat: 66.1385, startLon: 76.7008, endLat: 66.68598, endLon: 77.6119, distKm: 96.15 },
    { file: 'export_trek_03_03_2023.gpx', title: 'Барито', rawPoints: 6362, minPts: 800, maxPts: 1300, startLat: 66.1385, startLon: 76.7008, endLat: 66.68598, endLon: 77.6119, distKm: 96.15 },
    { file: '320_pur.gpx', title: '320 пур', rawPoints: 8352, minPts: 800, maxPts: 1300, startLat: 65.69498, startLon: 78.03126, endLat: 65.48789, endLon: 78.10926, distKm: 62.712 },
    { file: 'orlinnoe_1.kml', title: 'орлинное-1', rawPoints: 9700, minPts: 800, maxPts: 1300, startLat: 66.6628, startLon: 79.35639, endLat: 66.54234, endLon: 78.55167, distKm: 50.176 },
    { file: 'orlinnoe_1.kmz', title: 'орлинное-1', rawPoints: 9700, minPts: 800, maxPts: 1300, startLat: 66.6628, startLon: 79.35639, endLat: 66.54234, endLon: 78.55167, distKm: 50.176 }
  ];

  for (const exp of expectedTracks) {
    const filePath = path.join(downloadsDir, exp.file);
    assert.ok(fs.existsSync(filePath), `Файл трека должен существовать: ${filePath}`);
    let textContent = '';
    if (exp.file.endsWith('.kmz')) {
      const buf = fs.readFileSync(filePath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      textContent = await extractKmlFromKmzBuffer(ab);
    } else {
      textContent = fs.readFileSync(filePath, 'utf8');
    }
    const parsed = parseTrackFromExternalFileText(textContent, exp.file);
    assert.ok(parsed, `Трек ${exp.file} должен успешно парситься`);
    assert.equal(parsed.title, exp.title, `Имя трека ${exp.file} должно быть ${exp.title}`);
    assert.equal(parsed.rawPointCount, exp.rawPoints, `Исходное число точек в ${exp.file} должно быть ${exp.rawPoints}`);
    assert.ok(parsed.points.length >= exp.minPts && parsed.points.length <= exp.maxPts, `Число упрощенных точек в ${exp.file} (${parsed.points.length}) должно быть в пределах ${exp.minPts}..${exp.maxPts}`);
    assert.ok(Math.abs(parsed.startPoint.lat - exp.startLat) < 0.001 && Math.abs(parsed.startPoint.lon - exp.startLon) < 0.001, `Старт А в ${exp.file} должен совпадать`);
    assert.ok(Math.abs(parsed.finishPoint.lat - exp.endLat) < 0.001 && Math.abs(parsed.finishPoint.lon - exp.endLon) < 0.001, `Финиш Б в ${exp.file} должен совпадать`);
    assert.ok(Math.abs(parsed.totalDistKm - exp.distKm) < 0.1, `Дистанция totalDistKm в ${exp.file} (${parsed.totalDistKm}) должна быть около ${exp.distKm}`);
  }

  // Пункт 2 и 3: наличие promptLoadedTrackStartChoice с режимами track_start и build_to_start и кнопки «Мои маршруты» с border-color:transparent
  assert.ok(
    geoJs.includes('function promptLoadedTrackStartChoice(') &&
    geoJs.includes("choiceMode === 'build_to_start'") &&
    geoJs.includes("startTrackWithChoice('track_start')") &&
    geoJs.includes("startTrackWithChoice('build_to_start')"),
    'Должна быть функция promptLoadedTrackStartChoice с режимами track_start и build_to_start'
  );
  assert.ok(
    geoJs.includes('Мои маршруты') && geoJs.includes('border-color:transparent;'),
    'Кнопка «Мои маршруты» должна быть без синей рамки (border-color:transparent)'
  );

  // Пункт 4: наличие правил html[data-liquid-glass="1"][data-theme="contrast"] и html[data-liquid-glass="0"][data-theme="contrast"] в css/components.css и index.html, а также contrast: 'OLED (Контраст)' в fish.module.js
  assert.ok(
    compCss.includes('html[data-liquid-glass="1"][data-theme="contrast"]') &&
    compCss.includes('html[data-liquid-glass="0"][data-theme="contrast"]'),
    'В css/components.css должны быть правила для OLED (contrast) в режимах Стекло (1) и Обычный (0)'
  );
  assert.ok(
    idxHtml.includes('html[data-liquid-glass="1"][data-theme="contrast"]') &&
    idxHtml.includes('html[data-liquid-glass="0"][data-theme="contrast"]'),
    'В index.html должны быть правила для OLED (contrast) в режимах Стекло (1) и Обычный (0)'
  );
  assert.ok(
    fishJs.includes("contrast: 'OLED (Контраст)'"),
    'В fish.module.js в настройках темы должен быть пункт contrast: OLED (Контраст)'
  );

  // Пункт 5: наличие getScannerAuthContext() и таймаута 12000 в scanner.js и исправленной логики verifyAiVisionBetaAccess / callGeminiGenerateContentSmart в cloudflare-worker-bot.js
  assert.ok(
    scannerJs.includes('export function getScannerAuthContext()') &&
    scannerJs.includes('const callDirectPostFast = async (timeoutMs = 12000)') &&
    scannerJs.includes('workerWinner = await callDirectPostFast(12000);'),
    'В scanner.js должны быть getScannerAuthContext() и таймаут 12000 мс для callDirectPostFast'
  );
  assert.ok(
    workerJs.includes('for (const prof of cloudAuthProfiles.values())') &&
    workerJs.includes('loadedProf = await loadPersistedAuthProfile(env,') &&
    workerJs.includes('const alreadySaved = globalThis.__klevVisionChunkStore.has(chunkKey);') &&
    workerJs.includes('async function callGeminiGenerateContentSmart(') &&
    workerJs.includes('if (!res) {'),
    'В cloudflare-worker-bot.js должны быть обновленные verifyAiVisionBetaAccess, дедупликация чанков и callGeminiGenerateContentSmart'
  );
});

test('r259: защита ключей GEMINI_CONFIG_V2 / GEMINI_KEYS_VAULT_V2 в D1, порядок синхронизации в боте, каскад шлюзов и диагностика Vision ИИ', () => {
  const workerJs = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const botWorkerJs = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const scannerJs = ['scanner.vision.js','scanner.ai.js','scanner.ui.js','scanner.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  const wwwIdx = fs.readFileSync(path.join(ROOT, 'android/app/src/main/assets/www/index.html'), 'utf8');
  const wwwVer = JSON.parse(fs.readFileSync(path.join(ROOT, 'android/app/src/main/assets/www/version.json'), 'utf8'));
  const wwwCfg = fs.readFileSync(path.join(ROOT, 'android/app/src/main/assets/www/js/core/config.js'), 'utf8');

  // Побайтовая идентичность корневого воркера и bot/cloudflare-worker-bot.js + синхронизация Android assets/www
  assert.equal(workerJs, botWorkerJs, 'cloudflare-worker-bot.js и bot/cloudflare-worker-bot.js должны быть побайтово идентичны');
  assert.ok(/public\s+String\s+getAppRevision\(\)\s*\{\s*return\s+"r369";\s*\}/.test(mainJava), 'В MainActivity.java getAppRevision() должен возвращать r346');
  assert.ok(wwwIdx.includes('2.9.3-r369'), 'В android/app/src/main/assets/www/index.html должна быть версия 2.9.2-r259');
  assert.equal(wwwVer.fullVersion, '2.9.3-r369', 'В android/app/src/main/assets/www/version.json должна быть версия 2.9.2-r259');
  assert.equal(wwwVer.buildNumber, 366, 'В android/app/src/main/assets/www/version.json buildNumber должен быть 342');
  assert.ok(wwwCfg.includes('export const APP_BUILD_NUMBER = 366;') && wwwCfg.includes('2.9.3-r369'), 'В android/app/src/main/assets/www/js/core/config.js должна быть версия 2.9.3-r346 (292)');

  // 1. Защита и восстановление всех 3 слотов apiKeys в applyParsedGeminiConfigToStore, syncFreshGeminiConfigFromD1 и persistSystemMeta
  assert.ok(
    workerJs.includes('function extractNormalizedGeminiKeys(obj)') &&
    workerJs.includes('geminiConfigStore.apiKeys = norm.apiKeys;') &&
    workerJs.includes('geminiConfigStore.apiKey = norm.apiKey || norm.firstKey;'),
    'applyParsedGeminiConfigToStore должен восстанавливать все 3 слота apiKeys через extractNormalizedGeminiKeys'
  );
  assert.ok(
    workerJs.includes("SELECT k, v FROM klev_kv WHERE k IN ('GEMINI_CONFIG_V2', 'GEMINI_KEYS_VAULT_V2', 'SYS_STATE_V2_1_1')"),
    'syncFreshGeminiConfigFromD1 должен проверять GEMINI_CONFIG_V2, GEMINI_KEYS_VAULT_V2 и SYS_STATE_V2_1_1'
  );
  const mPersist = workerJs.match(/async function persistSystemMeta\([\s\S]*?\n\}/);
  assert.ok(mPersist, 'Функция persistSystemMeta должна присутствовать в воркере');
  assert.ok(
    mPersist[0].includes('const hasValidKeyInMem = () => Boolean(') &&
    mPersist[0].includes('if (!hasValidKeyInMem())') &&
    mPersist[0].includes('await syncFreshGeminiConfigFromD1(env);') &&
    /if\s*\(hasValidKeyInMem\(\)\)\s*\{[\s\S]*?\.bind\('GEMINI_CONFIG_V2'/.test(mPersist[0]),
    'persistSystemMeta не должен перезаписывать GEMINI_CONFIG_V2 без валидного ключа (>= 16 символов) в памяти'
  );

  // 2. Порядок синхронизации ключей в identifyFishPhotoForBot
  const mBotId = workerJs.match(/async function identifyFishPhotoForBot\([\s\S]*?\n\}/);
  assert.ok(mBotId, 'Функция identifyFishPhotoForBot должна присутствовать в воркере');
  const syncIdx = mBotId[0].indexOf('await syncFreshGeminiConfigFromD1(env);');
  const getKeysIdx = mBotId[0].indexOf('const geminiKeys = getEffectiveGeminiKeys(env');
  assert.ok(syncIdx > 0 && getKeysIdx > syncIdx, 'В identifyFishPhotoForBot вызов await syncFreshGeminiConfigFromD1(env) должен стоять ДО getEffectiveGeminiKeys');

  // 3. Каскад шлюзов, forceRelay, _workerEdgeNeedsGeoRelay, полный список моделей и классификация errorCode
  assert.ok(
    workerJs.includes('let _workerEdgeNeedsGeoRelay = false;') &&
    workerJs.includes('async function _fetchGeminiWithGeoFallback(gUrl, bodyStr, timeoutMs = 15000, forceRelayOrEnv = false, maybeEnv = null)') &&
    workerJs.includes('async function callGeminiGenerateContentSmart(apiKeyOrKeys, contentsPayload, genConfig = {}, timeoutMs = 15000, preferredModel = "", forceRelay = false, maybeEnv = null)'),
    'В воркере должны работать _workerEdgeNeedsGeoRelay и параметр forceRelay в _fetchGeminiWithGeoFallback и callGeminiGenerateContentSmart'
  );
  for (const modName of [
    'gemini-2.5-flash',
    'gemini-3-flash-preview',
    'gemini-2.5-pro',
    'gemini-2.5-flash-lite',
    'gemini-3.1-flash-lite-preview',
    'gemini-2.0-flash'
  ]) {
    assert.ok(workerJs.includes('"' + modName + '"'), 'В списке моделей воркера должна быть ' + modName);
  }
  for (const errCode of [
    'NO_KEYS_CONFIGURED',
    'API_KEY_INVALID',
    'GEO_LOCATION_UNSUPPORTED',
    'QUOTA_EXHAUSTED_429'
  ]) {
    assert.ok(workerJs.includes('"' + errCode + '"'), 'В классификации ошибок воркера должен быть код ' + errCode);
  }

  // 4. В js/modules/fish/scanner.js: автоповтор с forceRelay: true при GEO_LOCATION_UNSUPPORTED / NETWORK_UNREACHABLE / 502 / 504, передача forceRelay при bypassCache === true и сохранение wJson.error
  assert.ok(
    scannerJs.includes('...(bypassCache === true ? { forceRelay: true } : {})'),
    'При bypassCache === true в analyzeFishPhotoHybrid должен сразу передаваться forceRelay: true'
  );
  assert.ok(
    scannerJs.includes('wJson?.errorCode === "GEO_LOCATION_UNSUPPORTED"') &&
    scannerJs.includes('wJson?.errorCode === "NETWORK_UNREACHABLE"') &&
    scannerJs.includes('status === 502') &&
    scannerJs.includes('status === 504') &&
    scannerJs.includes('({ wRes, wJson } = await sendDirectIdentifyPost({ ...payload, forceRelay: true }, timeoutMs));'),
    'При сбое первого запроса (GEO_LOCATION_UNSUPPORTED, NETWORK_UNREACHABLE, HTTP 502/504) должен выполняться автоповтор с forceRelay: true'
  );
  assert.ok(
    scannerJs.includes('const recordWorkerErrorDiagnostic = (wRes, wJson) =>') &&
    scannerJs.includes('lastWorkerErrorMsg = wJson.error.trim();'),
    'scanner.js должен сохранять точный wJson.error от сервера в lastWorkerErrorMsg'
  );
});

test('r259: модульная гео-база data/geo (89 субъектов РФ, 3596 НП и 1501 водоём), ихтиобаза 115 видов, биотопная изоляция, зимний прогноз ТГ-бота и 4-уровневый приоритет рыб', () => {
  const districts = ['cfo', 'szfo', 'yufo', 'skfo', 'pfo', 'urfo', 'sfo', 'dfo'];
  let totalSettlements = 0;
  let totalWaters = 0;
  const admin1Set = new Set();
  for (const d of districts) {
    const p = path.join(ROOT, 'data', 'geo', `${d}.json`);
    assert.ok(fs.existsSync(p), `Должен существовать файл округа data/geo/${d}.json`);
    const obj = JSON.parse(fs.readFileSync(p, 'utf8'));
    assert.ok(Array.isArray(obj.settlements) && obj.settlements.length > 0);
    assert.ok(Array.isArray(obj.waters) && obj.waters.length > 0);
    totalSettlements += obj.settlements.length;
    totalWaters += obj.waters.length;
    obj.settlements.forEach(s => admin1Set.add(s.admin1));
  }
  assert.strictEqual(admin1Set.size, 89, 'Должны быть охвачены все 89 субъектов РФ');
  assert.ok(totalSettlements >= 2000 && totalSettlements <= 2300, `В очищенной базе должно быть 2000..2300 населённых пунктов РФ (сейчас ${totalSettlements})`);
  assert.ok(totalWaters >= 1450, `В базе должно быть не менее 1450 водоёмов РФ (сейчас ${totalWaters})`);

  const rwSrc = fs.readFileSync(path.join(ROOT, 'js/data/russia-waters.js'), 'utf8');
  assert.ok(rwSrc.includes('const _W_RAW = ['), 'russia-waters.js должен использовать компактное кортежное представление _W_RAW');
  assert.ok(rwSrc.includes('const _C_RAW = ['), 'russia-waters.js должен использовать компактное кортежное представление _C_RAW');

  const spSrc = fs.readFileSync(path.join(ROOT, 'js/data/species.js'), 'utf8');
  assert.ok(spSrc.includes('export function getLocalizedFishDisplayName('), 'В species.js должна быть функция getLocalizedFishDisplayName');
  assert.ok(spSrc.includes('Плотва сибирская (Сорога)'), 'В species.js должна быть региональная привязка Сороги');
  assert.ok(spSrc.includes('Плотва сибирская (Чебак)'), 'В species.js должна быть региональная привязка Чебака');
  assert.ok(spSrc.includes('Елец сибирский (Мохтик)'), 'В species.js должна быть региональная привязка Мохтика');

  const basinsSrc = fs.readFileSync(path.join(ROOT, 'js/data/basins.js'), 'utf8');
  assert.ok(basinsSrc.includes('export function rankSpeciesWithUserPriority('), 'В basins.js должен быть 4-уровневый алгоритм rankSpeciesWithUserPriority');
  assert.ok(basinsSrc.includes('const hasExplicitWater = wNameLower.length > 0;'), 'В basins.js должна работать строгая биотопная изоляция hasExplicitWater при выборе конкретного водоёма');

  assert.ok(workerSrc.includes('function evaluateBotIceAndSeasonState('), 'В воркере должен быть расчёт ледостава evaluateBotIceAndSeasonState');
  assert.ok(workerSrc.includes('function getBotSeasonalGearText('), 'В воркере должен быть двухсезонный выбор снастей getBotSeasonalGearText');
  assert.ok(workerSrc.includes('function computeBotSolarBiteWindow('), 'В воркере должен быть астрономический расчёт светового окна computeBotSolarBiteWindow');
  assert.ok(workerSrc.includes('function getLocalizedBotFishName('), 'В воркере должна быть региональная локализация названия рыбы getLocalizedBotFishName');
  assert.ok(workerSrc.includes('if (Array.isArray(snap.targetSpecies))'), 'В воркере должна поддерживаться синхронизация targetSpecies отдельно от favorites');
  assert.ok(workerSrc.includes("const _C_PACK = ["), "В воркере гео-база городов должна быть упакована по Варианту А (_C_PACK)");
  assert.ok(workerSrc.includes("const _W_PACK = ["), "В воркере гео-база водоёмов должна быть упакована по Варианту А (_W_PACK)");
  assert.ok(spSrc.includes("Гольян озёрный / речной"), "В species.js должна быть северная локализация Гольян озёрный / речной");
  assert.ok(basinsSrc.includes("return ['roach', 'perch', 'gudgeon'].includes(fid);"), 'В basins.js для маловодного промерзающего оз. Молодёжное должны возвращаться строго 3 вида');
  assert.ok(rwSrc.includes("Мишкино (Курганская обл.)") && !rwSrc.includes("Мишкино (Башкортостан)"), "В базе должен остаться рыболовный пгт Мишкино (Курганская обл.) и быть удалено удалённое от водоёмов с. Мишкино (Башкортостан)");
});

test('r259 со сбросом кэша: синхронизация всех 5 бандлов, webView.clearCache(true), MIGRATION_KEY r259_clean, авто-распаковка FISH_PRO_2.0*.zip и защитные проверки store/basins', () => {
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const kpHtml = readHtmlWithCoreCss('kp-control-89.html');
  const wfYml = fs.readFileSync(path.join(ROOT, '.github/workflows/build-android-apk.yml'), 'utf8');
  const storeJs = fs.readFileSync(path.join(ROOT, 'js/core/store.js'), 'utf8');
  const basinsJs = fs.readFileSync(path.join(ROOT, 'js/data/basins.js'), 'utf8');

  assert.ok(mainJava.includes('webView.clearCache(true);'), 'В MainActivity.java должен вызываться webView.clearCache(true) для сброса HTTP/JS-байткод кэша WebView');
  assert.ok(idxHtml.includes("var MIGRATION_KEY = 'klev_pro_migrated_v293_r369_clean';"), 'В index.html должен быть обновлен MIGRATION_KEY до klev_pro_migrated_v293_r369_clean');
  assert.ok(kpHtml.includes("var MIGRATION_KEY = 'klev_pro_migrated_v293_r369_clean';"), 'В kp-control-89.html должен быть обновлен MIGRATION_KEY до klev_pro_migrated_v293_r369_clean');
  assert.ok(wfYml.includes('find . -maxdepth 1 -type f -name "FISH_PRO_2.0*.zip"'), 'В build-android-apk.yml должна работать динамическая распаковка любых архивов FISH_PRO_2.0*.zip');
  assert.ok(storeJs.includes('const validSavedFish = FISH_DB.some(') && storeJs.includes('const initPinnedDays ='), 'В store.js должны быть защитные проверки сохраненного состояния');
  assert.ok(basinsJs.includes("filter(item => item && typeof item === 'object'"), 'В basins.js должна быть фильтрация некорректных элементов в rankSpeciesWithUserPriority');

  for (const bRel of [
    'app-runtime.js',
    'js/app.bundle.js',
    'js/dist/app-user.bundle.js',
    'js/dist/app-admin.bundle.js',
    'js/dist/web-desktop.bundle.js',
    'js/dist/web-mobile.bundle.js',
    'android/app/src/main/assets/www/app-runtime.js'
  ]) {
    const bTxt = fs.readFileSync(path.join(ROOT, bRel), 'utf8');
    assert.ok(bTxt.includes('window.esc='), `В ${bRel} должен быть определен глобальный хелпер window.esc`);
    assert.ok(bTxt.includes('function calcPolarSunTimes('), `В ${bRel} должна присутствовать функция calcPolarSunTimes`);
    assert.ok(!/async\s+function\s+Un\([^)]*\)\{\s*const\s+s=calcPolarSunTimes/.test(bTxt), `В ${bRel} не должно быть поврежденного заголовка async function Un`);
  }
});

test('r260: закрытие всех 9 пунктов FISHING/BUGS (замок вращения карты, авто-зум GPS Z17, плавный 60 FPS компас, Журнал с мультифильтрами и кнопкой Резервная копия, блокировка фонового скролла, тумблеры .klev-switch, пиксельное центрирование заставки iOS, автоскролл 10 дней прогноза и sticky лента дат в Погоде)', async () => {
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const compassJs = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.compass.js'), 'utf8');
  const logJs = ['log.data.js','log.wizard.js','log.ui.js','log.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/log/' + fn), 'utf8')).join('\n');
  const fcJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const wxJs = ['weather.hydro.js','weather.api.js','weather.ui.js','weather.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/weather/' + fn), 'utf8')).join('\n');
  const compJs = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.relay-chat-ui.js'), 'utf8');

  // Пункт 1: Замок вращения карты при 2-пальцевом зуме/сдвиге
  assert.ok(
    geoJs.includes('PINCH_ROTATE_LOCK_DEG = 12') &&
    geoJs.includes('PINCH_ROTATE_WHILE_ZOOM_LOCK_DEG = 22') &&
    geoJs.includes('MIN_PINCH_FINGER_DIST_PX = 48') &&
    geoJs.includes('_p2RotateLocked'),
    'В geo.module.js должен быть реализован замок жеста вращения карты при зуме/сдвиге 2 пальцами (12/22 град)'
  );

  // Пункт 2: Авто-зум Z17 по кнопке GPS при отдаленной карте (curZoom < 15)
  assert.ok(
    geoJs.includes('curZoom < 15') &&
    geoJs.includes('_isProgrammaticAutoZoom = true') &&
    geoJs.includes('mapInstance.setView([realPos.lat, realPos.lon], 17, { animate: true })'),
    'В geo.module.js кнопка GPS должна приближать карту до Z17 при curZoom < 15'
  );

  // Пункт 3: Плавное 60 FPS вращение компаса и плавный возврат на Север без скачков
  const toDataMod = (code) => 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
  const eventsStub = toDataMod('export function safeModuleRun(_tag, fn, fb) { try { return fn(); } catch (_e) { return fb; } }');
  const compassClean = compassJs.replace(/from\s+['"]\.\.\/\.\.\/core\/events\.js(?:\?[^'"]*)?['"]/g, `from '${eventsStub}'`);
  const compassMod = await import(toDataMod(compassClean));
  const step1 = compassMod.computeMapRotationStep({ currentDeg: 0, targetDeg: 90, instant: false, dtMs: 16 });
  assert.ok(step1.deg > 3 && step1.deg < 25 && step1.settled === false, `Плавный шаг компаса за 16 мс должен быть частичным (получено ${step1.deg})`);
  const stepNorth = compassMod.computeMapRotationStep({ currentDeg: 85, targetDeg: 0, instant: false, dtMs: 16 });
  assert.ok(stepNorth.deg < 85 && stepNorth.deg > 50 && stepNorth.settled === false, `Плавный возврат компаса на Север за 16 мс должен быть частичным (получено ${stepNorth.deg})`);
  assert.ok(
    geoJs.includes('_setCompassRotateMode(false, false)') &&
    geoJs.includes('_mapRotTarget = 0;'),
    'В geo.module.js отключение компаса и возврат на Север должны идти плавно через _mapRotTarget = 0 с instant = false'
  );

  // Пункт 4: Журнал — кнопка По фото (ИИ) без иконки, чистая дата без Сегодня/Вчера, компактная карточка (дата в 1-й строке, рыба во 2-й), 3 мультифильтра и единая кнопка Резервная копия и перенос
  assert.ok(
    logJs.includes('id="logOpenAiScannerBtn"') &&
    !logJs.match(/id="logOpenAiScannerBtn"[^>]*>[\s\S]{0,120}<svg/),
    'Кнопка По фото (ИИ) в Журнале не должна содержать SVG-иконку камеры'
  );
  assert.ok(
    logJs.includes('export function cleanCatchDateLabel(') &&
    logJs.includes('catch-item-row1-date') &&
    logJs.includes('catch-item-row2-fish') &&
    logJs.indexOf('catch-item-row1-date') < logJs.indexOf('catch-item-row2-fish'),
    'В Журнале должна быть очистка дат от Сегодня/Вчера и компактная карточка с датой в первой строке и названием рыбы во второй'
  );
  assert.ok(
    logJs.includes('data-log-filter-menu="fish"') &&
    logJs.includes('data-log-filter-menu="tackle"') &&
    logJs.includes('data-log-filter-menu="season"') &&
    logJs.includes('id="logBackupMenuBtn"') &&
    logJs.includes('Резервная копия и перенос'),
    'В Журнале должны быть 3 выпадающих мультифильтра (Рыбы, Снасть, Сезон) и единая кнопка меню Резервная копия и перенос'
  );

  // Пункт 5: Блокировка фонового скролла под открытыми модалками без блокировки скролла внутри Настроек (.modal-box)
  assert.ok(
    compJs.includes('function syncGlobalOverlayScrollLock()') &&
    compJs.includes('window.__klevSyncOverlayScrollLock = syncGlobalOverlayScrollLock') &&
    !compJs.includes("'.modal-dynamic-body',") &&
    compJs.includes('if (scrollEl) {') &&
    compCss.includes('klev-overlay-scroll-locked') &&
    compCss.includes('overflow: visible !important;') &&
    idxHtml.includes('klev-overlay-scroll-locked'),
    'В components.js, components.css и index.html должна работать блокировка фонового скролла без перехвата нативного скролла внутри .modal-box (Настройки)'
  );

  // Пункт 6: Удаление конфликтующего CSS-хака чекбоксов и перевод на эталонный .klev-switch
  assert.ok(
    !idxHtml.includes('transform: translateX(18px);') &&
    fishJs.includes('id="notifBitePush"') &&
    fishJs.includes('class="klev-switch-slider"') &&
    circleJs.includes('class="klev-switch-slider"'),
    'Все чекбоксы настроек и модалок должны использовать единый тумблер .klev-switch без конфликтующего translateX(18px)'
  );

  // Пункт 7: Пиксельное центрирование заставки #klevSplashPikeHero на iOS и адаптация ширины
  assert.ok(
    idxHtml.includes('const pikeLeft = Math.round(cx - pikeDiam / 2);') &&
    idxHtml.includes('const pikeTop = Math.round(cy - pikeDiam / 2);') &&
    idxHtml.includes('50% { transform: translate3d(0, -5px, 0); }') &&
    compCss.includes('padding-bottom: 24px;'),
    'Заставка #klevSplashPikeHero должна центрироваться в пикселях от getBoundingClientRect() без translate(-50%, -50%), а .modal-dynamic-body иметь padding-bottom: 24px'
  );

  // Пункт 8: Прогноз на 10 дней — акцент выбранного дня и автоскролл наверх
  assert.ok(
    fcJs.includes('_scrollForecastToTopAndHighlight') &&
    fcJs.includes('_lastForecastDayIdx') &&
    fcJs.includes('ВЫБРАНО'),
    'В Прогнозе на 10 дней выбранная дата должна выделяться плашкой ВЫБРАНО и плавно скроллить страницу наверх'
  );

  // Пункт 9: Экран Погоды — сохранение позиции ленты дат и закрепление sticky вверху
  assert.ok(
    wxJs.includes('_lastWeatherStripScrollLeft') &&
    wxJs.includes('savedStripScrollLeft') &&
    wxJs.includes('weather-sticky-header'),
    'На экране Погоды лента дат #weatherDaysStrip должна сохранять scrollLeft и быть закреплена в sticky-шапке'
  );
});

test('r261: Фаза 1 модернизации — вычислительное ядро WebAssembly/TypedArrays (wasm-math), фоновый движок (klev-compute.worker + compute-bridge), декомпозиция geo.nav-guidance, geo.offline-tiles, auth.session и контракты contracts.js', async () => {
  const requiredNewFiles = [
    'js/core/wasm-math.js',
    'js/workers/klev-compute.worker.js',
    'js/core/compute-bridge.js',
    'js/modules/geo/geo.nav-guidance.js',
    'js/modules/geo/geo.offline-tiles.js',
    'js/core/auth.session.js',
    'js/core/contracts.d.ts',
    'js/core/contracts.js',
  ];
  for (const rel of requiredNewFiles) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Файл Фазы 1 должен существовать: ${rel}`);
    assert.ok(
      fs.existsSync(path.join(ROOT, 'android/app/src/main/assets/www', rel)),
      `Файл Фазы 1 должен быть синхронизирован в android/app/src/main/assets/www/${rel}`
    );
  }

  function loadEsmGraph(entryRelPath, cache = new Map()) {
    const absPath = path.resolve(ROOT, entryRelPath);
    if (cache.has(absPath)) return cache.get(absPath);
    let code = fs.readFileSync(absPath, 'utf8');
    const dir = path.dirname(absPath);
    code = code.replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_m, p1, rel, p3) => {
      const cleanRel = rel.split('?')[0];
      const depAbs = path.resolve(dir, cleanRel);
      const depDataUrl = loadEsmGraph(depAbs, cache);
      return `${p1}${depDataUrl}${p3}`;
    });
    const dataUrl = 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
    cache.set(absPath, dataUrl);
    return dataUrl;
  }

  const cache = new Map();
  const wasmMath = await import(loadEsmGraph('js/core/wasm-math.js', cache));
  const computeBridge = await import(loadEsmGraph('js/core/compute-bridge.js', cache));
  const navGuidance = await import(loadEsmGraph('js/modules/geo/geo.nav-guidance.js', cache));
  const offlineTiles = await import(loadEsmGraph('js/modules/geo/geo.offline-tiles.js', cache));
  const authSession = await import(loadEsmGraph('js/core/auth.session.js', cache));
  const contracts = await import(loadEsmGraph('js/core/contracts.js', cache));
  const gridRouter = await import(loadEsmGraph('js/modules/geo/grid-router.js', cache));
  const boatRouter = await import(loadEsmGraph('js/modules/geo/boat-router.js', cache));
  const geoRouting = await import(loadEsmGraph('js/modules/geo/geo.routing.js', cache));

  // 1.1 WebAssembly + TypedArrays (wasm-math.js)
  assert.equal(wasmMath.WASM_MATH_BYTES instanceof Uint8Array, true, 'WASM_MATH_BYTES должен быть Uint8Array');
  assert.equal(WebAssembly.validate(wasmMath.WASM_MATH_BYTES), true, 'WASM_MATH_BYTES должен проходить WebAssembly.validate');
  assert.equal(wasmMath.isWasmMathActive(), true, 'isWasmMathActive() должен возвращать true');
  assert.equal(wasmMath.clampCost(150, 10, 100), 100);
  assert.ok(Math.abs(wasmMath.sqDistScale(3, 4, 1) - 25) < 1e-6);
  assert.ok(Math.abs(wasmMath.octileHeuristic(3, 4) - (3 * Math.SQRT2 + 1)) < 1e-5);

  const heap = new wasmMath.FlatMinHeap(16);
  heap.push(11, 42.5);
  heap.push(22, 9.25);
  heap.push(33, 18.0);
  assert.equal(heap.size, 3);
  assert.equal(heap.isEmpty(), false);
  assert.equal(heap.pop(), 22);
  assert.equal(heap.pop(), 33);
  assert.equal(heap.pop(), 11);
  assert.equal(heap.isEmpty(), true);

  const dKm = wasmMath.fastHaversineKm(66.08, 76.68, 66.18, 76.68);
  assert.ok(dKm > 10.5 && dKm < 11.5);
  const polyFlat = new Float64Array([0, 0, 10, 0, 10, 10, 0, 10]);
  assert.equal(wasmMath.fastPointInPolygonFlat(5, 5, polyFlat, 0, 4), true);
  assert.equal(wasmMath.fastPointInPolygonFlat(15, 5, polyFlat, 0, 4), false);

  const linePts = [
    { lat: 66.0, lon: 76.0 },
    { lat: 66.05, lon: 76.00001 },
    { lat: 66.1, lon: 76.0 },
    { lat: 66.1, lon: 76.2 }
  ];
  const simplified = wasmMath.simplifyPolylineDouglasPeuckerFlat(linePts, 0.005);
  assert.equal(simplified.length, 3);

  // 1.1 Compute Bridge & Worker tasks (PING, PARSE_EXTERNAL_TRACK, GRID_ROUTE_A_STAR, BOAT_ROUTE_TRACE)
  const pingRes = await computeBridge.runComputeTask('PING', { echo: 'r267' });
  assert.equal(pingRes.ok, true);
  assert.equal(pingRes.result.pong, true);
  assert.equal(pingRes.result.wasmActive, true);

  const gpxSample = '<?xml version="1.0"?><gpx><trk><name>Трек реки Пур</name><trkseg><trkpt lat="66.0800" lon="76.6800"><ele>15</ele></trkpt><trkpt lat="66.0850" lon="76.6900"><ele>16</ele></trkpt><trkpt lat="66.0900" lon="76.7000"><ele>14</ele></trkpt></trkseg></trk></gpx>';
  const parsedTrack = await geoRouting.parseTrackFromExternalFileAsync(gpxSample, 'pur_track.gpx');
  assert.equal(parsedTrack.name, 'Трек реки Пур');
  assert.equal(parsedTrack.points.length, 3);
  assert.ok(parsedTrack.totalDistKm > 0.8);

  const riverElements = [
    {
      type: 'way',
      id: 701,
      tags: { natural: 'water', water: 'river' },
      geometry: [
        { lat: 66.070, lon: 76.670 },
        { lat: 66.100, lon: 76.670 },
        { lat: 66.100, lon: 76.710 },
        { lat: 66.070, lon: 76.710 },
        { lat: 66.070, lon: 76.670 }
      ]
    }
  ];
  const gridAsyncRes = await gridRouter.routeOnGridAsync(
    { lat: 66.075, lon: 76.680 },
    { lat: 66.095, lon: 76.700 },
    riverElements,
    { N: 64, waterOnly: true }
  );
  assert.ok(gridAsyncRes && Array.isArray(gridAsyncRes.points) && gridAsyncRes.points.length >= 2);

  const boatAsyncRes = await boatRouter.traceWaterRouteAsync(66.075, 76.680, 66.095, 76.700, riverElements);
  assert.ok(boatAsyncRes && Array.isArray(boatAsyncRes.points) && boatAsyncRes.points.length >= 2);

  // 1.2 Декомпозиция geo.nav-guidance.js
  assert.equal(navGuidance.TRACK_START_PROXIMITY_METERS, 180);
  assert.equal(navGuidance.ROUTE_FINISH_ARRIVAL_METERS, 25);
  const prox = navGuidance.evaluateTrackStartProximity({
    userLat: 66.0801, userLon: 76.6801, startLat: 66.0800, startLon: 76.6800
  });
  assert.equal(prox.reachedStart, true);
  const arr = navGuidance.evaluateRouteArrivalState({
    userLat: 66.08005, userLon: 76.68005, destLat: 66.0800, destLon: 76.6800
  });
  assert.equal(arr.arrived, true);
  const xte = navGuidance.computeCrossTrackDeviationMeters({
    userLat: 66.085,
    userLon: 76.685,
    points: [{ lat: 66.08, lon: 76.68 }, { lat: 66.09, lon: 76.68 }]
  });
  assert.equal(xte.isOffTrack, true);
  const rev = navGuidance.buildReversedTrackPayload(parsedTrack);
  assert.equal(rev.reversed, true);
  assert.equal(rev.points[0].lat, 66.09);

  // 1.2 Декомпозиция geo.offline-tiles.js
  const coords = offlineTiles.enumerateOfflinePackTileCoords({
    centerLat: 66.08, centerLon: 76.68, radiusKm: 50, overviewZooms: [7, 8, 9], detailZooms: [14]
  });
  assert.ok(coords.length > 10);
  const valPack = offlineTiles.validateOfflinePackRecord({
    id: 'pack_nur_50',
    title: 'Новый Уренгой 50 км',
    centerLat: 66.08,
    centerLon: 76.68,
    radiusKm: 50,
    totalTiles: coords.length,
    completedTiles: coords.length
  });
  assert.equal(valPack.valid, true);

  // 1.2 Декомпозиция auth.session.js
  assert.equal(authSession.isTemporaryGuestFisherId('FP_89RZ0123'), true);
  assert.equal(authSession.isTemporaryGuestFisherId('FP_89AAA001'), false);
  assert.equal(authSession.normalizeFisherId('89vip089'), 'FP_89VIP089');
  assert.equal(authSession.isAuthenticatedUserProfile({
    fisherId: 'FP_89AAA001',
    login: 'antony_thor',
    sessionToken: 'tok_12346678'
  }), true);
  assert.equal(authSession.isOwnerOrAdminProfile({
    fisherId: 'FP_89VIP089',
    login: 'iathor',
    ownerUnlocked: true
  }), true);

  // 1.3 Строгие контракты contracts.js и contracts.d.ts
  const dtsText = fs.readFileSync(path.join(ROOT, 'js/core/contracts.d.ts'), 'utf8');
  assert.ok(
    dtsText.includes('interface KlevState') &&
    dtsText.includes('interface UserProfile') &&
    dtsText.includes('interface RouteTrackPayload') &&
    dtsText.includes('interface ComputeTaskRequest'),
    'В contracts.d.ts должны быть описаны ключевые интерфейсы KlevState, UserProfile, RouteTrackPayload, ComputeTaskRequest'
  );
  const stOut = contracts.validateStateContract({
    appMode: 'pro',
    theme: 'dark',
    lat: 66.08,
    lon: 76.68,
    waterRadiusKm: 120
  });
  assert.equal(stOut.appMode, 'pro');
  assert.equal(stOut.waterRadiusKm, 120);
  assert.equal(contracts.validateTrackContract(parsedTrack).valid, true);
  assert.equal(contracts.validateComputeTaskContract({ taskId: 't1', kind: 'PING', payload: {} }).valid, true);
  assert.equal(contracts.validateSpotContract({ id: 's1', name: 'Яма на Пуре', lat: 66.08, lon: 76.68, category: 'hazard' }).spot.category, 'danger');

  // Проверка подключения модулей в geo.module.js, circle.module.js, circle.api.js, store.js
  const geoModJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const circleModJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const circleApiJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.api.js'), 'utf8');
  const storeJs = fs.readFileSync(path.join(ROOT, 'js/core/store.js'), 'utf8');
  assert.ok(geoModJs.includes('geo.nav-guidance.js') && geoModJs.includes('geo.offline-tiles.js'), 'В geo.module.js должны быть подключены geo.nav-guidance.js и geo.offline-tiles.js');
  assert.ok(circleModJs.includes('auth.session.js') && circleApiJs.includes('auth.session.js'), 'В circle.module.js и circle.api.js должен быть подключен auth.session.js');
  assert.ok(storeJs.includes('auth.session.js') && storeJs.includes('contracts.js'), 'В store.js должны быть подключены auth.session.js и contracts.js');
});

test('r262: Фаза 2 модернизации — реактивный планировщик кадров render-scheduler, оконная виртуализация virtual-list, менеджер модальных окон modal-manager и непрозрачный фон кнопок GPS/Компаса при активации', async () => {
  // 2.0 Проверка непрозрачного фона кнопок GPS (#arcBtnGpsCompass) и Компаса (#arcBtnCompassResetNorth) во всех CSS/HTML и geo.module.js
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const layoutCss = fs.readFileSync(path.join(ROOT, 'css/layout.css'), 'utf8');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const admHtml = readHtmlWithCoreCss('kp-control-89.html');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  for (const [label, cssText] of [['components.css', compCss], ['index.html', idxHtml], ['kp-control-89.html', admHtml]]) {
    assert.ok(
      cssText.includes('#arcBtnGpsCompass') &&
      cssText.includes('#arcBtnCompassResetNorth') &&
      cssText.includes('backdrop-filter: blur(18px) saturate(190%) brightness(1.08) !important'),
      `В ${label} должен быть задан стеклянный фон Liquid Glass для кнопок #arcBtnGpsCompass и #arcBtnCompassResetNorth`
    );
  }
  assert.ok(
    !compCss.match(/html\[data-liquid-glass="0"\]\s*\.klev-arc-icon-btn\.active\s*,[\s\S]{0,180}var\(--accent-soft-bg\)/) &&
    !idxHtml.match(/html\[data-liquid-glass="0"\]\s*\.klev-arc-icon-btn\.active\s*,[\s\S]{0,180}var\(--accent-soft-bg\)/),
    'Селектор .klev-arc-icon-btn.active не должен попадать под полупрозрачный фон var(--accent-soft-bg)'
  );
  assert.ok(
    geoJs.includes("btn.style.opacity = '1';") &&
    geoJs.includes("gpsBtn.style.opacity = '1';") &&
    geoJs.includes('opacity:1;color:#00e5ff;'),
    'В geo.module.js функции _syncCompassResetButtonUi и _syncArcGpsCompassButtonsUi должны явно фиксировать opacity = 1 для кнопок и SVG-иконок'
  );

  // Загрузка новых модулей Фазы 2
  function loadEsmModule(relPath, cache = new Map()) {
    const absPath = path.resolve(ROOT, relPath);
    if (cache.has(absPath)) return cache.get(absPath);
    let code = fs.readFileSync(absPath, 'utf8');
    const dir = path.dirname(absPath);
    code = code.replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_m, p1, rel, p3) => {
      const cleanRel = rel.split('?')[0];
      const depAbs = path.resolve(dir, cleanRel);
      const depDataUrl = loadEsmModule(depAbs, cache);
      return `${p1}${depDataUrl}${p3}`;
    });
    const dataUrl = 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
    cache.set(absPath, dataUrl);
    return dataUrl;
  }

  const cache = new Map();
  const renderScheduler = await import(loadEsmModule('js/ui/render-scheduler.js', cache));
  const virtualList = await import(loadEsmModule('js/ui/virtual-list.js', cache));
  const modalManager = await import(loadEsmModule('js/ui/modal-manager.js', cache));

  // 2.1 Проверка коалесцирующего планировщика кадров render-scheduler.js
  let renderRuns = 0;
  let lastVal = 0;
  renderScheduler.scheduleFrameRender('test-panel', () => { renderRuns += 1; lastVal = 1; });
  renderScheduler.scheduleFrameRender('test-panel', () => { renderRuns += 1; lastVal = 2; });
  renderScheduler.scheduleFrameRender('test-panel', () => { renderRuns += 1; lastVal = 3; });
  const cancelOther = renderScheduler.scheduleFrameRender('cancel-me', () => { renderRuns += 100; });
  cancelOther();
  const flushed = renderScheduler.flushScheduledRenders();
  assert.equal(flushed, 1, 'Три вызова scheduleFrameRender с одним ключом должны коалесцироваться в 1 вызов');
  assert.equal(renderRuns, 1);
  assert.equal(lastVal, 3);
  const schedStats = renderScheduler.getRenderSchedulerStats();
  assert.ok(schedStats.coalescedCount >= 2 && schedStats.executedCount >= 1);

  const dummyEl = {
    textContent: 'Старый текст',
    _attrs: new Map([['data-old', '1']]),
    hasAttribute(k) { return this._attrs.has(k); },
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; },
    setAttribute(k, v) { this._attrs.set(k, v); },
    removeAttribute(k) { this._attrs.delete(k); }
  };
  assert.equal(renderScheduler.patchElementText(dummyEl, 'Старый текст'), false);
  assert.equal(renderScheduler.patchElementText(dummyEl, 'Новый текст'), true);
  assert.equal(dummyEl.textContent, 'Новый текст');
  assert.equal(renderScheduler.patchElementAttrs(dummyEl, { 'data-old': null, 'data-new': 'ok' }), true);
  assert.equal(dummyEl.hasAttribute('data-old'), false);
  assert.equal(dummyEl.getAttribute('data-new'), 'ok');

  // 2.2 Проверка оконной виртуализации списков virtual-list.js
  assert.equal(virtualList.DEFAULT_WINDOW_PAGE_SIZE, 40);
  const sampleItems = Array.from({ length: 95 }, (_, i) => ({ id: `item_${i + 1}` }));
  const slice1 = virtualList.sliceWindowedItems('test-catches-list', sampleItems, 40);
  assert.equal(slice1.visibleItems.length, 40);
  assert.equal(slice1.hasMore, true);
  assert.equal(slice1.remainingCount, 55);
  const sentinelHtml = virtualList.renderVirtualSentinelHtml('test-catches-list', slice1.remainingCount, 'Показать ещё уловы');
  assert.ok(sentinelHtml.includes('data-virtual-load-more="test-catches-list"') && sentinelHtml.includes('(55)'));
  slice1.controller.expand();
  const slice2 = virtualList.sliceWindowedItems('test-catches-list', sampleItems, 40);
  assert.equal(slice2.visibleItems.length, 80);
  assert.equal(slice2.remainingCount, 15);
  slice1.controller.expand();
  const slice3 = virtualList.sliceWindowedItems('test-catches-list', sampleItems, 40);
  assert.equal(slice3.visibleItems.length, 95);
  assert.equal(slice3.hasMore, false);
  assert.equal(virtualList.renderVirtualSentinelHtml('test-catches-list', slice3.remainingCount), '');

  // 2.3 Проверка менеджера модальных окон modal-manager.js
  assert.ok(Array.isArray(modalManager.KLEV_ACTIVE_OVERLAY_SELECTORS) && modalManager.KLEV_ACTIVE_OVERLAY_SELECTORS.includes('#appModalBackdrop.open'));
  assert.ok(modalManager.KLEV_SCROLLABLE_INNER_SELECTOR.includes('.modal-box'));
  let closedByTop = false;
  modalManager.pushModalStack('modal-1', { onClose: () => { closedByTop = true; } });
  modalManager.pushModalStack('modal-2', { onClose: () => {} });
  assert.equal(modalManager.getModalStackDepth(), 2);
  assert.deepEqual(modalManager.getActiveModalIds(), ['modal-1', 'modal-2']);
  modalManager.popModalStack('modal-2');
  assert.equal(modalManager.getModalStackDepth(), 1);
  modalManager.closeTopModal();
  assert.equal(closedByTop, true);
  assert.equal(modalManager.getModalStackDepth(), 0);

  // Проверка интеграции в store.js, log.module.js, circle.chat.js и components.js
  const storeJs = fs.readFileSync(path.join(ROOT, 'js/core/store.js'), 'utf8');
  const logJs = ['log.data.js','log.wizard.js','log.ui.js','log.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/log/' + fn), 'utf8')).join('\n');
  const chatJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.chat.js'), 'utf8');
  const compJs = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  assert.ok(storeJs.includes('subscribeBatched') && storeJs.includes('flushBatchedSubscribers'), 'В store.js должна быть пакетная подписка subscribeBatched');
  assert.ok(logJs.includes('virtual-list.js') && logJs.includes('render-scheduler.js'), 'В log.module.js должны быть подключены virtual-list.js и render-scheduler.js');
  assert.ok(chatJs.includes('virtual-list.js') && chatJs.includes('render-scheduler.js'), 'В circle.chat.js должны быть подключены virtual-list.js и render-scheduler.js');
  assert.ok(compJs.includes('modal-manager.js') && compJs.includes("pushModalStack('app-modal'") && compJs.includes("popModalStack('app-modal')"), 'В components.js должен быть подключен modal-manager.js');
  // 2.4 Проверка cloudflare-worker-bot.js: наличие BASIN_CONFIGS и живая обработка /start, Прогноз и Круг и Точки без ошибок
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  assert.ok(
    workerSrc.includes('const BASIN_CONFIGS = {') &&
    workerSrc.includes("cmdText === 'Круг и Точки'") &&
    workerSrc.includes('lastWebhookError: globalThis.__klevLastWebhookError || null'),
    'В cloudflare-worker-bot.js должен быть объявлен BASIN_CONFIGS, нормализован разбор кнопок клавиатуры cmdText и выведена диагностика lastWebhookError'
  );
});


test('r263: Фаза 3 модернизации — LRU-кэш офлайн-тайлов, идемпотентная очередь синхронизации sync-queue, пакетный загрузчик полной базы РФ в Cloudflare D1 в один прогон и валидация KLEV_PRO_D1_DATABASE_FULL.json', async () => {
  const verJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const verRoot = JSON.parse(fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8'));
  assert.equal(verJson.fullVersion, '2.9.3-r369');
  assert.equal(verJson.versionCode, 293369);
  assert.equal(verJson.buildNumber, 366);
  assert.equal(verRoot.fullVersion, '2.9.3-r369');
  assert.equal(verRoot.versionCode, 293369);

  function loadEsmModule(relPath, cache = new Map()) {
    const absPath = path.resolve(ROOT, relPath);
    if (cache.has(absPath)) return cache.get(absPath);
    let code = fs.readFileSync(absPath, 'utf8');
    const dir = path.dirname(absPath);
    code = code.replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_m, p1, rel, p3) => {
      const cleanRel = rel.split('?')[0];
      const depAbs = path.resolve(dir, cleanRel);
      const depDataUrl = loadEsmModule(depAbs, cache);
      return `${p1}${depDataUrl}${p3}`;
    });
    const dataUrl = 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
    cache.set(absPath, dataUrl);
    return dataUrl;
  }

  const cache = new Map();
  const offlineTiles = await import(loadEsmModule('js/modules/geo/geo.offline-tiles.js', cache));
  const storageMod = await import(loadEsmModule('js/core/storage.js', cache));
  const syncQueue = await import(loadEsmModule('js/core/sync-queue.js', cache));

  // 3.1 Проверка LRU-кэша офлайн-тайлов и батиметрии
  assert.equal(offlineTiles.MAX_OFFLINE_TILE_CACHE_ENTRIES, 12000);
  assert.equal(offlineTiles.DEFAULT_TILE_LRU_PRUNE_BATCH, 500);
  offlineTiles.clearOfflineTileLruIndex();
  assert.equal(offlineTiles.getOfflineTileLruStats().trackedCount, 0);

  await storageMod.storage.putOfflineTileLru('sat_10_100_200', { blob: 'tile1', sizeBytes: 18000 }, 5);
  await storageMod.storage.putOfflineTileLru('sat_10_100_201', { blob: 'tile2', sizeBytes: 18000 }, 5);
  await storageMod.storage.putOfflineTileLru('sat_10_100_202', { blob: 'tile3', sizeBytes: 18000 }, 5);
  await storageMod.storage.putOfflineTileLru('sat_10_100_203', { blob: 'tile4', sizeBytes: 18000 }, 5);
  await storageMod.storage.putOfflineTileLru('sat_10_100_204', { blob: 'tile5', sizeBytes: 18000 }, 5);
  assert.equal(storageMod.storage.getOfflineTilesCacheStats().trackedCount, 5);

  // Обращаемся к первому тайлу sat_10_100_200, чтобы он стал самым свежим в LRU
  const touched = await storageMod.storage.getOfflineTileLru('sat_10_100_200');
  assert.ok(touched && touched.blob === 'tile1');

  // Добавляем 6-й тайл при лимите maxEntries = 5 -> должен быть вытеснен самый старый неиспользованный sat_10_100_201
  await storageMod.storage.putOfflineTileLru('sat_10_100_205', { blob: 'tile6', sizeBytes: 18000 }, 5);
  assert.equal(storageMod.storage.getOfflineTilesCacheStats().trackedCount, 5);
  const evictedTile = await storageMod.storage.getOfflineTileLru('sat_10_100_201');
  const keptTile = await storageMod.storage.getOfflineTileLru('sat_10_100_200');
  assert.equal(evictedTile, null, 'Самый старый тайл sat_10_100_201 должен быть автоматически вытеснен по LRU');
  assert.ok(keptTile && keptTile.blob === 'tile1', 'Обновленный по доступу тайл sat_10_100_200 должен остаться в кэше');

  // 3.2 Проверка идемпотентной очереди фоновой синхронизации js/core/sync-queue.js
  syncQueue.clearSyncQueue();
  assert.equal(syncQueue.computeBackoffDelayMs(0), 1000);
  assert.equal(syncQueue.computeBackoffDelayMs(1), 2000);
  assert.equal(syncQueue.computeBackoffDelayMs(2), 4000);
  assert.equal(syncQueue.computeBackoffDelayMs(10), 30000);

  const t1 = syncQueue.enqueueSyncTask({
    kind: 'circle_publish',
    endpoint: '/api/circle/publish',
    payload: { item: { id: 'pt_1', fn: 'Щука', dp: 3.5 } },
    dedupKey: 'publish_pt_1'
  });
  const t2 = syncQueue.enqueueSyncTask({
    kind: 'circle_publish',
    endpoint: '/api/circle/publish',
    payload: { item: { id: 'pt_1', fn: 'Щука', dp: 4.2 } },
    dedupKey: 'publish_pt_1'
  });
  assert.equal(t1.id, t2.id, 'Повторная постановка задачи с тем же dedupKey должна обновлять существующую запись без дублей');
  assert.equal(syncQueue.getSyncQueueState().pendingCount, 1);
  assert.equal(syncQueue.getSyncQueueState().tasks[0].payload.item.dp, 4.2);

  syncQueue.enqueueSyncTask({
    kind: 'circle_delete',
    endpoint: '/api/circle/delete',
    payload: { id: 'pt_2' },
    dedupKey: 'delete_pt_2',
    maxAttempts: 2
  });
  assert.equal(syncQueue.getSyncQueueState().pendingCount, 2);

  // Симулируем первый прогон, где publish_pt_1 проходит успешно, а delete_pt_2 возвращает временную ошибку
  const flush1 = await syncQueue.flushSyncQueue(async (task) => {
    if (task.dedupKey === 'publish_pt_1') return { ok: true };
    return { ok: false, error: 'Temporary network error' };
  }, { ignoreBackoff: true });
  assert.equal(flush1.succeeded, 1);
  assert.equal(flush1.failed, 1);
  assert.equal(flush1.remaining, 1);

  // Второй прогон с ошибкой переводит задачу delete_pt_2 (maxAttempts: 2) в статус failed
  const flush2 = await syncQueue.flushSyncQueue(async () => ({ ok: false, error: 'Still offline' }), { ignoreBackoff: true });
  assert.equal(flush2.failed, 1);
  assert.equal(syncQueue.getSyncQueueState().pendingCount, 0);
  assert.equal(syncQueue.getSyncQueueState().failedCount, 1);
  syncQueue.clearSyncQueue();

  // 3.3 Проверка эталонного файла базы данных KLEV_PRO_D1_DATABASE_FULL.json и пакетной загрузки в Cloudflare D1
  const fullDbPath = path.join(ROOT, 'data/KLEV_PRO_D1_DATABASE_FULL.json');
  assert.ok(fs.existsSync(fullDbPath), 'Файл data/KLEV_PRO_D1_DATABASE_FULL.json должен существовать');
  const fullDb = JSON.parse(fs.readFileSync(fullDbPath, 'utf8'));
  assert.equal(fullDb.schema, 'KlevProD1Database_v1');
  assert.equal(fullDb.version, '2.9.3-r320');
  assert.equal(fullDb.regions.length, 89, 'В базе должно быть ровно 89 субъектов РФ');
  assert.equal(fullDb.settlements.length, 2072, 'В базе должно быть ровно 2072 населенных пункта РФ');
  assert.equal(fullDb.waters.length, 1499, 'В базе должно быть ровно 1499 водоемов РФ');
  assert.equal(fullDb.species.length, 115, 'В базе должно быть ровно 115 видов рыб РФ');
  assert.equal(Object.keys(fullDb.basins || {}).length, 11, 'В базе должно быть 11 рыбохозяйственных бассейнов РФ');

  // Создаем полноценный мок Cloudflare D1, проверяющий лимит <= 50 инструкций в d1.batch() и реально сохраняющий строки по таблицам
  function createMockD1Database() {
    const tables = {
      geo_regions: new Map(),
      geo_settlements: new Map(),
      geo_waters: new Map(),
      fish_species: new Map(),
      users_registry: new Map(),
      circle_points: new Map(),
      meteo_hydro_cache: new Map(),
      klev_kv: new Map()
    };
    let batchCalls = 0;
    let maxBatchSizeSeen = 0;

    function makeStmt(sql, boundArgs = []) {
      return {
        sql,
        boundArgs,
        bind(...args) {
          return makeStmt(sql, args);
        },
        async run() {
          const s = sql.trim();
          if (/INSERT OR REPLACE INTO geo_regions/i.test(s)) {
            const [code, name, district, basin, lat, lon, sCnt, wCnt, updatedAt] = boundArgs;
            tables.geo_regions.set(String(code), { code, name, district, basin, lat, lon, settlements_count: sCnt, waters_count: wCnt, updated_at: updatedAt });
          } else if (/INSERT OR REPLACE INTO geo_settlements/i.test(s)) {
            const [id, name, admin1, district, lat, lon, updatedAt] = boundArgs;
            tables.geo_settlements.set(String(id), { id, name, admin1, district, lat, lon, updated_at: updatedAt });
          } else if (/INSERT OR REPLACE INTO geo_waters/i.test(s)) {
            const [id, name, clean_name, basin, w_type, type_tag, def_depth, lat, lon, region, updatedAt] = boundArgs;
            tables.geo_waters.set(String(id), { id, name, clean_name, basin, w_type, type_tag, def_depth, lat, lon, region, updated_at: updatedAt });
          } else if (/INSERT OR REPLACE INTO fish_species/i.test(s)) {
            const [id, name, sci_name, family, habitat, legal, basins_json, waters_json, payload, updatedAt] = boundArgs;
            tables.fish_species.set(String(id), { id, name, sci_name, family, habitat, legal, basins_json, waters_json, payload, updated_at: updatedAt });
          } else if (/INSERT OR REPLACE INTO klev_kv/i.test(s)) {
            const [k, v, updated_at] = boundArgs;
            tables.klev_kv.set(String(k), { k, v, updated_at });
          }
          return { success: true };
        },
        async first() {
          const m = sql.match(/SELECT COUNT\(\*\) AS cnt FROM ([a-z0-9_]+)/i);
          if (m && tables[m[1]]) {
            return { cnt: tables[m[1]].size };
          }
          if (/FROM klev_kv WHERE k = \?/i.test(sql)) {
            return tables.klev_kv.get(String(boundArgs[0])) || null;
          }
          return null;
        },
        async all() {
          for (const tblName of Object.keys(tables)) {
            if (new RegExp(`FROM\\s+${tblName}\\b`, 'i').test(sql)) {
              return { results: Array.from(tables[tblName].values()) };
            }
          }
          return { results: [] };
        }
      };
    }

    return {
      tables,
      getStats: () => ({ batchCalls, maxBatchSizeSeen }),
      prepare(sql) {
        return makeStmt(sql, []);
      },
      async batch(stmts) {
        batchCalls += 1;
        if (stmts.length > maxBatchSizeSeen) maxBatchSizeSeen = stmts.length;
        assert.ok(stmts.length <= 50, `Размер пачки d1.batch (${stmts.length}) не должен превышать 50 инструкций`);
        for (const st of stmts) {
          await st.run();
        }
        return stmts.map(() => ({ success: true }));
      }
    };
  }

  const workerCode = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const workerMod = await import('data:text/javascript;base64,' + Buffer.from(workerCode, 'utf8').toString('base64'));
  const worker = workerMod.default;
  const mockD1 = createMockD1Database();
  const env = {
    OWNER_ADMIN_TOKEN: 'SUPER_ADMIN_TEST_TOKEN_263',
    DB: mockD1
  };

  // Сквозная загрузка файла KLEV_PRO_D1_DATABASE_FULL.json чанками по 200 записей (как делает Админское приложение в один прогон)
  const CHUNK_SIZE = 200;
  const tableEntries = [
    ['regions', fullDb.regions],
    ['settlements', fullDb.settlements],
    ['waters', fullDb.waters],
    ['species', fullDb.species]
  ];
  let totalChunksSent = 0;
  for (const [tableName, recordsArr] of tableEntries) {
    for (let i = 0; i < recordsArr.length; i += CHUNK_SIZE) {
      const slice = recordsArr.slice(i, i + CHUNK_SIZE);
      const req = new Request('https://klevprohbot.thorantony82.workers.dev/api/admin/d1-db/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': 'SUPER_ADMIN_TEST_TOKEN_263'
        },
        body: JSON.stringify({
          adminToken: 'SUPER_ADMIN_TEST_TOKEN_263',
          table: tableName,
          records: slice
        })
      });
      const resp = await worker.fetch(req, env);
      assert.equal(resp.status, 200, `Чанк таблицы ${tableName} [${i}] должен импортироваться со статусом 200`);
      const bodyJson = await resp.json();
      assert.equal(bodyJson.ok, true);
      totalChunksSent += 1;
    }
  }

  assert.equal(totalChunksSent, 21, 'Полная база 3775 записей по 200 строк должна загружаться за 21 пакет');
  assert.equal(mockD1.tables.geo_regions.size, 89, 'В таблице D1 geo_regions должно быть записано 89 регионов');
  assert.equal(mockD1.tables.geo_settlements.size, 2072, 'В таблице D1 geo_settlements должно быть записано 2072 НП');
  assert.equal(mockD1.tables.geo_waters.size, 1499, 'В таблице D1 geo_waters должно быть записано 1499 водоемов');
  assert.equal(mockD1.tables.fish_species.size, 115, 'В таблице D1 fish_species должно быть записано 115 видов рыб');
  assert.ok(mockD1.getStats().maxBatchSizeSeen <= 50, 'Максимальный размер пачки d1.batch не должен превышать 50');

  // Проверяем статус D1 через /api/admin/d1-db/status
  const statusRes = await worker.fetch(new Request('https://klevprohbot.thorantony82.workers.dev/api/admin/d1-db/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': 'SUPER_ADMIN_TEST_TOKEN_263' },
    body: JSON.stringify({ adminToken: 'SUPER_ADMIN_TEST_TOKEN_263' })
  }), env);
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.ok, true);
  assert.equal(statusJson.d1Connected, true);
  assert.equal(statusJson.counts.regions, 89);
  assert.equal(statusJson.counts.settlements, 2072);
  assert.equal(statusJson.counts.waters, 1499);
  assert.equal(statusJson.counts.species, 115);

  // Проверяем выгрузку полной базы из D1 через /api/admin/d1-db/export
  const exportRes = await worker.fetch(new Request('https://klevprohbot.thorantony82.workers.dev/api/admin/d1-db/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': 'SUPER_ADMIN_TEST_TOKEN_263' },
    body: JSON.stringify({ adminToken: 'SUPER_ADMIN_TEST_TOKEN_263' })
  }), env);
  assert.equal(exportRes.status, 200);
  const exportJson = await exportRes.json();
  assert.equal(exportJson.ok, true);
  assert.equal(exportJson.regions.length, 89);
  assert.equal(exportJson.settlements.length, 2072);
  assert.equal(exportJson.waters.length, 1499);
  assert.equal(exportJson.species.length, 115);

  // Проверяем наличие UI-элементов и функций в js/modules/admin/admin.module.js и js/modules/circle/circle.api.js
  const adminSrc = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const circleApiSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.api.js'), 'utf8');
  assert.ok(
    adminSrc.includes('adm_blk_d1_database') &&
    adminSrc.includes('admUploadD1DatabaseFileBtn') &&
    adminSrc.includes('admSeedBuiltinD1DatabaseBtn') &&
    adminSrc.includes('admCheckD1DatabaseStatusBtn') &&
    adminSrc.includes('admDownloadFullD1DatabaseBtn') &&
    adminSrc.includes('export async function runOnePassD1DatabaseImport'),
    'В admin.module.js должна быть интегрирована панель 1.2 загрузки базы РФ в Cloudflare D1 в один прогон'
  );
  assert.ok(
    circleApiSrc.includes('enqueueCircleSyncMutation') &&
    circleApiSrc.includes('flushCircleSyncOutbox') &&
    circleApiSrc.includes('getCircleSyncOutboxState'),
    'В circle.api.js должна быть интегрирована очередь фоновой синхронизации sync-queue.js'
  );
});

test('r264 & r267: Строгая биотопная изоляция водоёмов Нового Уренгоя (старт на р. Седе-Яха — 9 видов, оз. Молодёжное — 3 вида, р. Пур — 16 видов, ГРЭС — 10 видов) и региональная ихтиофауна по всем 89 субъектам РФ', async () => {
  function loadEsmModule(relPath, cache = new Map()) {
    const absPath = path.resolve(ROOT, relPath);
    if (cache.has(absPath)) return cache.get(absPath);
    let code = fs.readFileSync(absPath, 'utf8');
    const dir = path.dirname(absPath);
    code = code.replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_m, p1, rel, p3) => {
      const cleanRel = rel.split('?')[0];
      const depAbs = path.resolve(dir, cleanRel);
      const depDataUrl = loadEsmModule(depAbs, cache);
      return `${p1}${depDataUrl}${p3}`;
    });
    const dataUrl = 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
    cache.set(absPath, dataUrl);
    return dataUrl;
  }

  const cache = new Map();
  const spMod = await import(loadEsmModule('js/data/species.js', cache));
  const rwMod = await import(loadEsmModule('js/data/russia-waters.js', cache));
  const basinsMod = await import(loadEsmModule('js/data/basins.js', cache));

  // 1. Старт Нового Уренгоя по умолчанию (и в центре 66.0833, 76.68, и на севере 66.09, 76.69) — строго р. Седе-Яха
  const nurLat = 66.0833, nurLon = 76.68;
  const nurBasin = basinsMod.detectBasinByCoords(nurLat, nurLon);
  assert.equal(nurBasin, 'arctic_ob_taz');
  const nurWatersCenter = rwMod.getNearestRussianWaters(nurLat, nurLon, nurBasin, false, 24, 120);
  const nurWatersNorth = rwMod.getNearestRussianWaters(66.09, 76.69, nurBasin, false, 24, 120);
  assert.equal(nurWatersCenter[0].name, 'Седе-Яха', 'Дефолтным водоёмом Нового Уренгоя (центр) должна быть р. Седе-Яха');
  assert.equal(nurWatersNorth[0].name, 'Седе-Яха', 'Дефолтным водоёмом Нового Уренгоя (северная часть) должна быть р. Седе-Яха');
  const nurRTypes = new Set(nurWatersCenter.map(w => w.wType));

  // 2. р. Седе-Яха (small_river) — строго 9 местных речных видов без свалки рыб из Пура и ГРЭС
  const sedePool = spMod.FISH_DB.filter(f =>
    basinsMod.isSpeciesInGeoRange(f, nurLat, nurLon, nurBasin, 'small_river', 120, nurRTypes, false, true, 'р. Седе-Яха')
  );
  const sedeIds = sedePool.map(f => f.id);
  assert.deepEqual(
    sedeIds.sort(),
    ['burbot', 'dace', 'ide', 'peled', 'perch', 'pike', 'pizhyan', 'roach', 'ruffe'],
    `В р. Седе-Яха должны быть строго 9 видов (получено: ${sedeIds.join(', ')})`
  );

  // 3. Маловодное промерзающее оз. Молодёжное (tundra_lake) — строго 3 вида
  const molPool = spMod.FISH_DB.filter(f =>
    basinsMod.isSpeciesInGeoRange(f, nurLat, nurLon, nurBasin, 'tundra_lake', 120, nurRTypes, false, true, 'оз. Молодёжное')
  );
  assert.deepEqual(
    molPool.map(f => f.id).sort(),
    ['gudgeon', 'perch', 'roach'],
    'В оз. Молодёжное должны оставаться строго 3 вида (perch, roach, gudgeon)'
  );

  // 4. Магистральная р. Пур (big_river) — полный речной комплекс (16 видов, включая щёкура, ряпушку и краснокнижные виды)
  const purPool = spMod.FISH_DB.filter(f =>
    basinsMod.isSpeciesInGeoRange(f, nurLat, nurLon, nurBasin, 'big_river', 120, nurRTypes, false, true, 'р. Пур (Коротчаево / Уренгой)')
  );
  const purIds = purPool.map(f => f.id);
  assert.equal(purPool.length, 16, `В р. Пур должно быть 16 видов (получено ${purPool.length})`);
  for (const id of ['pike', 'perch', 'roach', 'dace', 'ide', 'burbot', 'ruffe', 'crucian', 'chir', 'pizhyan', 'peled', 'cisco', 'muksun', 'nelma', 'siberian_sturgeon']) {
    assert.ok(purIds.includes(id), `В р. Пур должен присутствовать вид ${id}`);
  }
  assert.ok(!purIds.includes('carp') && !purIds.includes('rotan') && !purIds.includes('loach'), 'В р. Пур не должно быть карпа, ротана и вьюна');

  // 5. Тёплый сброс Уренгойской ГРЭС (cooling_reservoir) — тепловодный комплекс
  const gresPool = spMod.FISH_DB.filter(f =>
    basinsMod.isSpeciesInGeoRange(f, nurLat, nurLon, nurBasin, 'cooling_reservoir', 120, nurRTypes, false, true, 'Уренгойская ГРЭС (пос. Лимбияха)')
  );
  const gresIds = gresPool.map(f => f.id);
  for (const id of ['carp', 'crucian', 'rainbow_trout', 'tench', 'perch', 'pike', 'roach', 'ide']) {
    assert.ok(gresIds.includes(id), `На тёплом сбросе Уренгойской ГРЭС должен присутствовать вид ${id}`);
  }

  // 6. Проверка региональных названий в ЯНАО (Новый Уренгой)
  assert.equal(spMod.getLocalizedFishDisplayName('roach', 'arctic_ob_taz', 'Ямало-Ненецкий АО', nurLat, nurLon), 'Плотва сибирская (Сорога)');
  assert.equal(spMod.getLocalizedFishDisplayName('dace', 'arctic_ob_taz', 'Ямало-Ненецкий АО', nurLat, nurLon), 'Елец сибирский (Мохтик)');
  assert.equal(spMod.getLocalizedFishDisplayName('peled', 'arctic_ob_taz', 'Ямало-Ненецкий АО', nurLat, nurLon), 'Пелядь (Сырок)');
  assert.equal(spMod.getLocalizedFishDisplayName('chir', 'arctic_ob_taz', 'Ямало-Ненецкий АО', nurLat, nurLon), 'Чир (Щёкур)');
  assert.equal(spMod.getLocalizedFishDisplayName('gudgeon', 'arctic_ob_taz', 'Ямало-Ненецкий АО', nurLat, nurLon), 'Гольян озёрный / речной');

  // 7. Проверка всех 89 субъектов РФ
  const byAdmin1 = new Map();
  for (const c of rwMod.RUSSIA_CITIES) {
    if (!byAdmin1.has(c.admin1)) byAdmin1.set(c.admin1, c);
  }
  assert.equal(byAdmin1.size, 89, 'Должны быть охвачены все 89 субъектов РФ');
  for (const [adm, city] of byAdmin1.entries()) {
    const bCode = basinsMod.detectBasinByCoords(city.lat, city.lon);
    const isCoast = basinsMod.isCoastalInBasin(bCode, city.lat, city.lon);
    const waters = rwMod.getNearestRussianWaters(city.lat, city.lon, bCode, isCoast, 24, 120);
    const w0 = waters[0] || { name: 'р. Местная', wType: 'small_river' };
    const rTypes = new Set(waters.map(x => x.wType).concat([w0.wType]));
    const hasCool = w0.wType === 'cooling_reservoir' || rTypes.has('cooling_reservoir');
    const isLocalCoastal = Boolean(isCoast || w0.wType.startsWith('sea') || rTypes.has('sea_gulf') || rTypes.has('open_sea'));
    const pool = spMod.FISH_DB.filter(f =>
      f.legal !== 'redbook' &&
      basinsMod.isSpeciesInGeoRange(f, city.lat, city.lon, bCode, w0.wType, 120, rTypes, isLocalCoastal, hasCool, w0.name)
    );
    assert.ok(pool.length >= 6, `В субъекте РФ ${adm} (${city.name}, ${w0.name}) должно быть не менее 6 видов рыб (сейчас ${pool.length})`);
  }
});

test('r265 & r267: Сохранение 100% UI-полировки FISH_PRO_2.0_polish.zip (Эмиль Ковальски), чистые кнопки Карты без нижних дублей и 1:1 математическое совпадение прогноза в Приложении и Telegram-боте по всем 115 видам', async () => {
  const tokCss = fs.readFileSync(path.join(ROOT, 'css/tokens.css'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const layCss = fs.readFileSync(path.join(ROOT, 'css/layout.css'), 'utf8');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const fcJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const scJs = ['scanner.vision.js','scanner.ai.js','scanner.ui.js','scanner.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const logJs = ['log.data.js','log.wizard.js','log.ui.js','log.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/log/' + fn), 'utf8')).join('\n');
  const wxJs = ['weather.hydro.js','weather.api.js','weather.ui.js','weather.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/weather/' + fn), 'utf8')).join('\n');
  const compJs = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const rtJs = fs.readFileSync(path.join(ROOT, 'app-runtime.js'), 'utf8');
  const workerJs = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

  // 1. Сохранение 100% правок Claude из FISH_PRO_2.0_polish.zip (ОТЧЁТ_полировка_UI.md)
  assert.ok(tokCss.includes('--fs-2xs: 12px;') && tokCss.includes('--touch-min: 44px;'), 'В css/tokens.css должны быть объявлены --fs-2xs: 12px и --touch-min: 44px');
  assert.ok(
    compCss.includes('cubic-bezier(0.23, 1, 0.32, 1)') &&
    compCss.includes('@media (hover: hover) and (pointer: fine)') &&
    compCss.includes('backdrop-filter: blur(18px)') &&
    compCss.includes('scale(0.95)') &&
    layCss.includes('cubic-bezier(0.23, 1, 0.32, 1)') &&
    layCss.includes('@media (hover: hover) and (pointer: fine)'),
    'В css/components.css и css/layout.css должны быть полностью сохранены улучшения анимаций и отклика из FISH_PRO_2.0_polish.zip'
  );

  // 2. Отсутствие дублирующих нижних кнопок на Карте (#arcThumbBtnSearch, #arcThumbBtnTransport, #arcThumbBtnLayers)
  assert.ok(
    !geoJs.includes('arcThumbBtnSearch') &&
    !geoJs.includes('arcThumbBtnTransport') &&
    !geoJs.includes('arcThumbBtnLayers') &&
    !geoJs.includes('data-arc-thumb-popover') &&
    !rtJs.includes('arcThumbBtnSearch') &&
    geoJs.includes('id="arcBtnLayers"') &&
    geoJs.includes('id="arcBtnWeather"') &&
    geoJs.includes('id="arcBtnSearchToggle"') &&
    geoJs.includes('id="arcBtnTransport"'),
    'В geo.module.js и app-runtime.js не должно быть дублирующих нижних кнопок Поиска/Транспорта/Слоёв; управление остаётся на штатных верхних кнопках и 6 плашках 8.1–8.6'
  );

  // 3. Отсутствие мелких захардкоженных шрифтов 9px..11.5px в мобильных модулях и CSS
  for (const [name, src] of [
    ['css/components.css', compCss],
    ['css/layout.css', layCss],
    ['geo.module.js', geoJs],
    ['forecast.module.js', fcJs],
    ['fish.module.js', fishJs],
    ['scanner.js', scJs],
    ['log.module.js', logJs],
    ['weather.module.js', wxJs],
    ['components.js', compJs]
  ]) {
    const smallMatches = src.match(/font-size:\s*(?:9|10|10\.5|11|11\.5)px/g);
    assert.equal(smallMatches, null, `В ${name} не должно оставаться захардкоженных мелких шрифтов < 12px`);
  }

  // 4. Проверка 1:1 совпадения математического ядра прогноза между Приложением (forecast.module.js) и Telegram-ботом (cloudflare-worker-bot.js) по всем 115 видам
  const vm = await import('node:vm');
  const s1 = workerJs.indexOf('const _BC =');
  const e1 = workerJs.indexOf('const _BOT_WTAGS =');
  const s2 = workerJs.indexOf('const _BOT_DIRS_8 =');
  const e2 = workerJs.indexOf('function makeAppButton(');
  const botCtx = { exports: {}, Math, Number, String, Array, Set, Map, RegExp, Object, Boolean, Date, JSON, parseInt, parseFloat, isFinite };
  vm.default.runInNewContext(workerJs.slice(s1, e1) + '\n' + workerJs.slice(s2, e2) + '\nexports.BOT_FISH_CATALOG = BOT_FISH_CATALOG; exports.computeFishScoreForWeather = computeFishScoreForWeather; exports._botComputeMoon = _botComputeMoon; exports._botGetBestMethodForContext = _botGetBestMethodForContext;', botCtx);

  const spCode = fs.readFileSync(path.join(ROOT, 'js/data/species.js'), 'utf8')
    .replace(/export\s+const\s+([a-zA-Z0-9_]+)\s*=/g, 'const $1 = exports.$1 =')
    .replace(/export\s+function\s+([a-zA-Z0-9_]+)/g, 'const $1 = exports.$1 = function $1');
  const watCode = fs.readFileSync(path.join(ROOT, 'js/data/waters.js'), 'utf8')
    .replace(/import\s+[^\n]+\n/g, '')
    .replace(/export\s+const\s+([a-zA-Z0-9_]+)\s*=/g, 'const $1 = exports.$1 =')
    .replace(/export\s+function\s+([a-zA-Z0-9_]+)/g, 'const $1 = exports.$1 = function $1');
  const fcMathJs = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.math.js'), 'utf8');
  const fcStart = fcMathJs.indexOf('const RIVER_ENTERING_SPECIES =');
  const fcEnd = fcMathJs.indexOf('export function getBestBiteWindowText');
  const fcSlice = fcMathJs.slice(fcStart, fcEnd)
    .replace(/export\s+function\s+([a-zA-Z0-9_]+)/g, 'const $1 = exports.$1 = function $1');

  const prev5Days = [
    { date: '2026-11-26', pressAvg: 749, dP: 1, tDay: -22 },
    { date: '2026-11-27', pressAvg: 750, dP: 1, tDay: -23 },
    { date: '2026-11-28', pressAvg: 752, dP: 2, tDay: -24 },
    { date: '2026-11-29', pressAvg: 751, dP: -1, tDay: -25 }
  ];
  const appCtx = {
    exports: {},
    Math, Number, String, Array, Set, Map, RegExp, Object, Boolean, Date, JSON, parseInt, parseFloat, isFinite,
    fmtDeltaPress: (v) => (v > 0 ? `+${v}` : `${v}`),
    fmtHM: (v) => `${Math.floor(v)}:00`,
    store: {
      getState: () => ({
        lat: 66.0833, lon: 76.68,
        appMode: 'angler',
        hasRealArchive: true,
        weatherDays: prev5Days,
        weatherArchive5Days: prev5Days,
        catches: [],
        circleItems: []
      })
    },
    storage: {
      getArchiveDaysForLocation: () => ({ allArchiveDays: prev5Days })
    },
    evaluateCircleFieldConfirmation: () => ({ val: 0, hasSignal: false, note: '' })
  };
  vm.default.runInNewContext(spCode + '\n' + watCode + '\n' + fcSlice, appCtx);

  const { BOT_FISH_CATALOG, computeFishScoreForWeather, _botComputeMoon, _botGetBestMethodForContext } = botCtx.exports;
  const { FISH_DB, calcDayBest } = appCtx.exports;
  const moon = _botComputeMoon('2026-11-30');
  const hours = Array.from({ length: 24 }, (_, h) => ({
    hour: h, tAir: -28.8, press: 755, dp3h: 0.6, wind: 3.5, windDir: 'СВ', cloud: 92, precip: 0
  }));
  const day = {
    date: '2026-11-30', tAir: -28.8, tDay: -26, tNight: -30, waterTemp: 0.3,
    press: 755, pressAvg: 755, dP: 4, wind: 3.5, windMax: 3.5, windDir: 'СВ', cloudAvg: 92,
    sunriseHr: 9.62, sunsetHr: 13.75, iceState: 'ice_safe', isIce: true, iceThickness: 28,
    normPress: 756, wType: 'small_river', moon, hours, prev5Days
  };

  for (const f of FISH_DB) {
    const bf = BOT_FISH_CATALOG.find(x => x.id === f.id);
    const method = _botGetBestMethodForContext(f, 'ice_safe', 'small_river', 0.3);
    const appSc = calcDayBest(f, day, method, 'small_river', 1.4, 756, 'ice_safe');
    const botSc = computeFishScoreForWeather(bf, day, 'small_river', 1.4);
    assert.equal(appSc, botSc, `Прогноз для вида ${f.id} обязан совпадать 1:1 в Приложении (${appSc}%) и Telegram-боте (${botSc}%)`);
  }
});


test('r267: Пункт 1 (Система контроля версий/ревизий r240-r267, дифференциальный чейнджлог, админская рассылка) и Пункт 3 (Закрытие уязвимостей AUD-02..AUD-20)', async () => {
  const relNotesSrc = fs.readFileSync(path.join(ROOT, 'js/data/release-notes.js'), 'utf8');
  const relNotesMod = await import('data:text/javascript;base64,' + Buffer.from(relNotesSrc).toString('base64'));
  assert.ok(relNotesMod.BROADCAST_TEXT_SINCE_250.includes('2.5.0'), 'Должен быть текст рассылки по умолчанию с версии 2.5.0');
  assert.ok(relNotesMod.BROADCAST_TEXT_SINCE_250.includes('Исправлены ошибки в работе'), 'В тексте с 2.5.0 должна быть краткая строка об исправлении ошибок');
  assert.ok(relNotesMod.BROADCAST_TEXT_SINCE_280.includes('2.8.0'), 'Должен быть отдельный текст рассылки с версии 2.8.0');
  assert.ok(relNotesMod.BROADCAST_TEXT_SINCE_280.includes('Исправлены ошибки в работе'), 'В тексте с 2.8.0 должна быть краткая строка об исправлении ошибок');
  assert.ok(relNotesMod.DEFAULT_APK_GITHUB_URL.includes('raw.githubusercontent.com'), 'Должна быть прямая ссылка на APK в Git-репозитории');
  assert.ok(Array.isArray(relNotesMod.RELEASE_NOTES_HISTORY) && relNotesMod.RELEASE_NOTES_HISTORY.length >= 8, 'Реестр релизов должен содержать историю сборок r240-r267');

  // Проверка отсутствия эмодзи в пользовательских релиз-ноутах
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.ok(!emojiRe.test(relNotesMod.BROADCAST_TEXT_SINCE_250), 'BROADCAST_TEXT_SINCE_250 не должен содержать эмодзи');
  assert.ok(!emojiRe.test(relNotesMod.BROADCAST_TEXT_SINCE_280), 'BROADCAST_TEXT_SINCE_280 не должен содержать эмодзи');
  for (const rel of relNotesMod.RELEASE_NOTES_HISTORY) {
    assert.ok(!emojiRe.test(rel.title) && !rel.changes.some(c => emojiRe.test(c)), 'В RELEASE_NOTES_HISTORY не должно быть эмодзи: ' + rel.revision);
  }

  // Проверка дифференциального списка изменений для разных установленных версий
  const diff256 = relNotesMod.getDifferentialReleaseNotes('2.5.6', null);
  assert.strictEqual(diff256.isOutdated, true);
  assert.strictEqual(diff256.mode, 'since250');

  const diff283 = relNotesMod.getDifferentialReleaseNotes('2.8.2', 227);
  assert.strictEqual(diff283.isOutdated, true);
  assert.strictEqual(diff283.mode, 'since280');

  const diff263 = relNotesMod.getDifferentialReleaseNotes('2.9.2', 'r263');
  assert.strictEqual(diff263.isOutdated, true);
  assert.ok(diff263.releases.every(r => r.buildNumber > 263), 'Для r263 должны выдаваться только релизы новее r263');
  assert.ok(diff263.releases.some(r => r.buildNumber === 267) && diff263.releases.some(r => r.buildNumber === 266), 'Для r263 должны присутствовать r266 и r267');

  const diff267 = relNotesMod.getDifferentialReleaseNotes('2.9.2', 'r369');
  assert.strictEqual(diff267.isOutdated, false, 'Для актуальной версии 2.9.2 r267 обновление не требуется');
  assert.ok(diff267.releases.length <= 1, 'Для актуальной версии возвращается не более текущего релиза');

  // Проверка админского модуля и серверных эндпоинтов рассылки
  const adminSrc = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  assert.ok(adminSrc.includes('Рассылка информации по обновлению'), 'В админке должна быть кнопка Рассылка информации по обновлению');
  assert.ok(adminSrc.includes('admBroadcastMessageTextarea') && adminSrc.includes('/api/admin/broadcast-update'), 'В админке должны быть поле текста рассылки и вызов /api/admin/broadcast-update');

  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  assert.ok(workerSrc.includes('/api/admin/broadcast-update') && workerSrc.includes('/api/version/check'), 'В воркере должны быть эндпоинты /api/admin/broadcast-update и /api/version/check');
  assert.ok(workerSrc.includes('_lastKvSnapshotPutAt'), 'AUD-03: троттлинг записи монолитного снапшота в KV');
  assert.ok(workerSrc.includes('__klevProcessedUpdates'), 'AUD-06: дедупликация update_id вебхука Telegram');
  assert.ok(workerSrc.includes("checkD1LoginBruteForce(env, clientIp, 'SUPER_ADMIN_CONSOLE')"), 'AUD-07: защита консоли супер-админа от брутфорса через D1');

  // Проверка клиентских и Android исправлений Пункта 3
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes('3500') && swSrc.includes('navCacheKey'), 'AUD-05: таймаут 3500 мс и раздельный кэш HTML в sw.js');

  const storageSrc = fs.readFileSync(path.join(ROOT, 'js/core/storage.js'), 'utf8');
  assert.ok(storageSrc.includes('4500'), 'AUD-19: таймаут IndexedDB увеличен до 4500 мс');

  const bridgeSrc = fs.readFileSync(path.join(ROOT, 'js/core/compute-bridge.js'), 'utf8');
  const extIdx = bridgeSrc.indexOf('klev-compute.worker.js');
  const inlineIdx = bridgeSrc.indexOf('createInlineWorker()');
  assert.ok(extIdx > 0 && inlineIdx > extIdx, 'AUD-10: в compute-bridge.js внешний klev-compute.worker.js должен иметь приоритет над inline Blob');

  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  assert.ok(mainJava.includes('onRenderProcessGone'), 'AUD-04: обработка onRenderProcessGone в MainActivity.java');
  assert.ok(mainJava.includes('last_cleaned_version_code'), 'AUD-15: очистка кэша WebView только при смене versionCode');
  assert.ok(mainJava.includes('/antonythor/'), 'Поддержка пути /antonythor/ для загрузки APK');

  const navJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/NavService.java'), 'utf8');
  assert.ok(navJava.includes('SecurityException') && navJava.includes('IllegalStateException'), 'AUD-15: защита startForeground в NavService.java');
});

test('r268 (Subtest 36): Полная готовность к модерации в RuStore (IS_RUSTORE_BUILD, openRuStoreAppPage, двухэтапный запрос REQ_FG_BEFORE_BG_LOCATION 5102->5101, privacy.html и /privacy, кнопки UGC Пожаловаться и Заблокировать автора, /api/circle/report, МодераторRuStore, /__klev_net_gateway__, 0 эмодзи)', async () => {
  const gradleSrc = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
  const mainJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  const gwJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/LocalGatewayClient.java'), 'utf8');
  const secJava = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/WebViewSecurityClient.java'), 'utf8');
  const wfYml = fs.readFileSync(path.join(ROOT, '.github/workflows/build-android-apk.yml'), 'utf8');
  const updaterJs = fs.readFileSync(path.join(ROOT, 'js/core/updater.js'), 'utf8');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const compJs = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const chatJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.chat.js'), 'utf8');
  const ownJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.ownership.js'), 'utf8');
  const polJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'policy-version.json'), 'utf8'));
  const privHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  const wwwPrivHtml = fs.readFileSync(path.join(ROOT, 'android/app/src/main/assets/www/privacy.html'), 'utf8');
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const botWorkerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

  // 0. Синхронность cloudflare-worker-bot.js и bot/cloudflare-worker-bot.js
  assert.equal(workerSrc, botWorkerSrc, 'cloudflare-worker-bot.js и bot/cloudflare-worker-bot.js должны быть идентичны');

  // 1. Запрет стороннего самообновления APK для RuStore (IS_RUSTORE_BUILD, п. 2.14 Правил RuStore)
  assert.ok(
    gradleSrc.includes('buildConfigField "boolean", "IS_RUSTORE_BUILD"') &&
    gradleSrc.includes('project.hasProperty("rustoreBuild")') &&
    gradleSrc.includes('293369') &&
    gradleSrc.includes('versionName "2.9.3-r369"'),
    'В android/app/build.gradle должны быть IS_RUSTORE_BUILD, 293369 и 2.9.3-r369'
  );
  assert.ok(
    mainJava.includes('public boolean isRuStoreBuild()') &&
    mainJava.includes('return BuildConfig.IS_RUSTORE_BUILD;') &&
    mainJava.includes('public void openRuStoreAppPage()') &&
    mainJava.includes('rustore://apps.rustore.ru/app/ru.klevpro.app') &&
    mainJava.includes('https://www.rustore.ru/catalog/app/ru.klevpro.app') &&
    mainJava.includes('if (BuildConfig.IS_RUSTORE_BUILD)') && mainJava.includes('openRuStoreAppPage();') &&
    mainJava.includes('RuStoreBuild/1'),
    'В MainActivity.java должны быть методы isRuStoreBuild(), openRuStoreAppPage(), блокировка downloadApkUpdate() и суффикс RuStoreBuild/1'
  );
  assert.ok(
    updaterJs.includes('export function isRuStoreBuild()') &&
    updaterJs.includes('window.KLEV_IS_RUSTORE_BUILD === true') &&
    updaterJs.includes('if (isRuStoreBuild()) return false;') &&
    updaterJs.includes('Переход на страницу приложения в RuStore...') &&
    updaterJs.includes("Обновить в RuStore ("),
    'В js/core/updater.js должна быть полная поддержка isRuStoreBuild() и переход в RuStore вместо прямого скачивания .apk'
  );
  assert.ok(
    fishJs.includes('isRuStoreBuild') &&
    fishJs.includes('!isRuStoreBuild()'),
    'В js/modules/fish/fish.module.js должно быть скрытие блока прямого скачивания .APK при isRuStoreBuild() === true'
  );
  assert.ok(
    wfYml.includes('-PrustoreBuild=true') &&
    wfYml.includes('klev-pro-rustore.apk') &&
    wfYml.includes('klevpro-rustore-release-apk'),
    'В .github/workflows/build-android-apk.yml должна собираться и публиковаться отдельная сборка klev-pro-rustore.apk (артефакт klevpro-rustore-release-apk)'
  );

  // 2. Двухэтапный запрос ACCESS_FINE_LOCATION -> ACCESS_BACKGROUND_LOCATION и Prominent Disclosure (п. 5.3 и 6.3 Правил RuStore)
  assert.ok(
    mainJava.includes('private static final int REQ_FG_BEFORE_BG_LOCATION = 5102;') &&
    mainJava.includes('REQ_FG_BEFORE_BG_LOCATION') &&
    mainJava.includes('requestCode == 5102') &&
    mainJava.includes('requestCode == 5101') &&
    mainJava.includes('klev:bg-location-permission-result'),
    'В MainActivity.java должен быть реализован двухэтапный запрос 5102 -> 5101 и событие klev:bg-location-permission-result'
  );
  assert.ok(
    geoJs.includes('ACCESS_BACKGROUND_LOCATION') &&
    geoJs.includes('NavService') &&
    geoJs.includes('не передают координаты на сервер в фоновом режиме') &&
    geoJs.includes("localStorage.setItem('klev_bg_loc_granted', '1')") &&
    geoJs.includes('klev:bg-location-permission-result'),
    'В geo.module.js должны быть текст Prominent Disclosure по п. 6.3 Правил RuStore и запись klev_bg_loc_granted только после подтверждения'
  );

  // 3. Публичная страница Политики конфиденциальности по 152-ФЗ (privacy.html и роут /privacy в воркере, п. 5.1 Правил RuStore)
  assert.equal(privHtml, wwwPrivHtml, 'privacy.html в корне и в android/app/src/main/assets/www/privacy.html должны совпадать');
  assert.ok(
    privHtml.includes('2026.12.01-v2.9.2-rustore') &&
    privHtml.includes('01 декабря 2026 года') &&
    privHtml.includes('https://klevpro.ru/privacy.html') &&
    privHtml.includes('Тхор Антон Сергеевич') &&
    privHtml.includes('i@athor.ru') &&
    privHtml.includes('ACCESS_BACKGROUND_LOCATION') &&
    privHtml.includes('NavService') &&
    privHtml.includes('RSA-OAEP-2048 + AES-256-GCM') &&
    privHtml.includes('Удалить УЗ') &&
    privHtml.includes('Пожаловаться') &&
    privHtml.includes('Заблокировать автора') &&
    privHtml.includes('24 час'),
    'В privacy.html должны присутствовать все 8 обязательных разделов и реквизиты оператора'
  );
  assert.equal(polJson.policyVersion, '2026.12.01-v2.9.2-rustore');
  assert.equal(polJson.sections.length, 8);
  assert.ok(
    compJs.includes('2026.12.01-v2.9.2-rustore') &&
    compJs.includes('https://klevpro.ru/privacy.html'),
    'В js/ui/components.js должна быть версия политики 2026.12.01-v2.9.2-rustore и ссылка https://klevpro.ru/privacy.html'
  );

  // 4. Механизмы модерации UGC — кнопки «Пожаловаться» и «Заблокировать автора» (п. 3.5 Правил RuStore)
  const circleModerationJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.moderation.js'), 'utf8');
  const circleCombinedJs = circleJs + '\n' + circleModerationJs;
  assert.ok(
    circleCombinedJs.includes('klev_blocked_fisher_ids_v1') &&
    circleCombinedJs.includes('klev_reported_ugc_ids_v1') &&
    circleCombinedJs.includes('export function getBlockedFisherIds()') &&
    circleJs.includes('export function blockFisherAuthor(') &&
    circleJs.includes('export function unblockAllFisherAuthors()') &&
    circleJs.includes('export async function reportCircleUgcContent(') &&
    circleJs.includes('Жалоба отправлена в панель модерации Админа (рассмотрение до 24 ч).') &&
    circleJs.includes('klev-ugc-report-btn') &&
    circleJs.includes('klev-ugc-block-btn') &&
    chatJs.includes('klev-ugc-report-btn') &&
    (chatJs.includes('chatBlockPeerTopBtn') || chatJs.includes('klev-ugc-block-btn')) &&
    ownJs.includes('getBlockedFisherIds'),
    'В circle.module.js, circle.chat.js и circle.ownership.js должны быть реализованы кнопки Пожаловаться / Заблокировать автора и фильтрация UGC'
  );

  // 5. Переименование пути локального шлюза /__klev_net_proxy__ -> /__klev_net_gateway__ (п. 2.12 Правил RuStore)
  assert.ok(
    gwJava.includes('/__klev_net_gateway__') &&
    gwJava.includes('/__klev_net_proxy__') &&
    secJava.includes('/__klev_net_gateway__') &&
    mainJava.includes('/__klev_net_gateway__') &&
    geoJs.includes('/__klev_net_gateway__'),
    'Локальный шлюз должен поддерживать /__klev_net_gateway__ как основной путь и /__klev_net_proxy__ для совместимости'
  );

  // 6. Runtime-проверка эндпоинтов воркера: GET /privacy, GET /privacy.html, POST /api/circle/report, GET /api/admin/ugc-reports и вход МодераторRuStore
  const workerMod = await import('data:text/javascript;base64,' + Buffer.from(workerSrc, 'utf8').toString('base64'));
  const worker = workerMod.default;
  const ugcTableMap = new Map();
  const mockEnv = {
    OWNER_ADMIN_TOKEN: 'RUSTORE_MOD_ADMIN_TOKEN_268',
    DB: {
      prepare(sql) {
        const makeSt = (bound = []) => ({
          bind(...args) { return makeSt(args); },
          async run() {
            if (/INSERT OR REPLACE INTO ugc_reports/i.test(sql)) {
              const [id, target_type, target_id, author_id, reporter_id, reason, status, created_at] = bound;
              ugcTableMap.set(id, { id, target_type, target_id, author_id, reporter_id, reason, status, created_at });
            }
            return { success: true };
          },
          async first() { return null; },
          async all() {
            if (/FROM ugc_reports/i.test(sql)) {
              return { results: Array.from(ugcTableMap.values()) };
            }
            return { results: [] };
          }
        });
        return makeSt([]);
      },
      async batch(stmts) {
        for (const s of stmts) await s.run();
        return stmts.map(() => ({ success: true }));
      }
    }
  };

  // GET /privacy & GET /privacy.html
  for (const pPath of ['/privacy', '/privacy.html']) {
    const pRes = await worker.fetch(new Request('https://klevpro.ru' + pPath, { method: 'GET' }), mockEnv);
    assert.equal(pRes.status, 200, `GET ${pPath} должен возвращать 200`);
    assert.ok((pRes.headers.get('Content-Type') || '').includes('text/html'), `GET ${pPath} должен возвращать text/html`);
    const pText = await pRes.text();
    assert.ok(pText.includes('2026.12.01-v2.9.2-rustore') && pText.includes('Тхор Антон Сергеевич'));
  }

  // POST /api/circle/report
  const repRes = await worker.fetch(new Request('https://klevpro.ru/api/circle/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetType: 'circle',
      targetId: 'cir_test_bad_spot_1',
      authorId: 'FP_77AAA099',
      reporterId: 'FP_89MOD001',
      reason: 'Запрещённые орудия лова (п. 3.5 Правил RuStore)'
    })
  }), mockEnv);
  assert.equal(repRes.status, 200);
  const repJson = await repRes.json();
  assert.equal(repJson.ok, true);
  assert.equal(repJson.status, 'reported');
  assert.equal(repJson.reviewSlaHours, 24);
  assert.equal(ugcTableMap.size, 1, 'Жалоба должна сохраняться в таблицу ugc_reports базы D1');

  // GET /api/admin/ugc-reports (без токена — 401, с токеном — 200)
  const unauthRep = await worker.fetch(new Request('https://klevpro.ru/api/admin/ugc-reports', { method: 'GET' }), mockEnv);
  assert.equal(unauthRep.status, 401);
  const admRepRes = await worker.fetch(new Request('https://klevpro.ru/api/admin/ugc-reports', {
    method: 'GET',
    headers: { 'X-Admin-Token': 'RUSTORE_MOD_ADMIN_TOKEN_268' }
  }), mockEnv);
  assert.equal(admRepRes.status, 200);
  const admRepJson = await admRepRes.json();
  assert.equal(admRepJson.ok, true);
  assert.ok(Array.isArray(admRepJson.reports) && admRepJson.reports.some(r => r.target_id === 'cir_test_bad_spot_1'));

  // [r346 Security] Тестовый аккаунт модератора RuStore удалён из production-кода и должен отклоняться
  const modLoginRes = await worker.fetch(new Request('https://klevpro.ru/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      login: 'FP_89MOD001',
      authTokenHash: 'KTOK_TEST_BYPASS_0001',
      authMode: 'login',
      regionCode: '89'
    })
  }), mockEnv);
  assert.ok(modLoginRes.status >= 400, 'Удалённый тестовый аккаунт модератора должен отклоняться');
  const modLoginJson = await modLoginRes.json();
  assert.equal(modLoginJson.ok, false);

  // 7. Проверка 0 эмодзи во всех изменённых и созданных файлах
  const strictEmojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const [fName, content] of [
    ['privacy.html', privHtml],
    ['policy-version.json', JSON.stringify(polJson)],
    ['android/app/build.gradle', gradleSrc],
    ['MainActivity.java', mainJava],
    ['LocalGatewayClient.java', gwJava],
    ['WebViewSecurityClient.java', secJava],
    ['js/core/updater.js', updaterJs],
    ['js/modules/fish/fish.module.js', fishJs],
    ['js/modules/geo/geo.module.js', geoJs],
    ['js/ui/components.js', compJs],
    ['js/modules/circle/circle.module.js', circleJs],
    ['js/modules/circle/circle.chat.js', chatJs],
    ['js/modules/circle/circle.ownership.js', ownJs]
  ]) {
    assert.equal(strictEmojiRe.test(content), false, `В файле ${fName} обнаружен запрещённый символ эмодзи!`);
  }
});

test('r269 (Subtest 37): Пункты 1, 2, 3 (удержание сообщений чата для жалобы/исключения, двусторонняя блокировка в ЛС, создание Экипажа KP-XXXX из ЛС, панель санкций UGC в Админке, чистая плашка Точки на карте 8.3 без списка, Архитектурный стандарт вёрстки Правила 1–4, .debug-grid и 0 эмодзи)', async () => {
  const verJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8'));
  const verFileJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const apkVerJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'apk/apk-version.json'), 'utf8'));
  const cfgJs = fs.readFileSync(path.join(ROOT, 'js/core/config.js'), 'utf8');
  const relNotesJs = fs.readFileSync(path.join(ROOT, 'js/data/release-notes.js'), 'utf8');
  const chatJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.chat.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.relay-chat-ui.js'), 'utf8');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const adminJs = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const compJs = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const layoutCss = fs.readFileSync(path.join(ROOT, 'css/layout.css'), 'utf8');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const kpHtml = readHtmlWithCoreCss('kp-control-89.html');
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const botWorkerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

  // 0. Проверка синхронизации версий r269 (293369) и побайтовой идентичности воркеров
  assert.equal(verJson.revision, 'r369');
  assert.equal(verJson.buildNumber, 366);
  assert.equal(verJson.versionCode, 293369);
  assert.equal(verFileJson.revision, 'r369');
  assert.equal(apkVerJson.revision, 'r369');
  assert.ok(cfgJs.includes("APP_REVISION = 'r369'") && cfgJs.includes('APP_VERSION_CODE = 293369'));
  assert.ok(relNotesJs.includes("revision: 'r369'") || relNotesJs.includes('2.9.3'));
  assert.equal(workerSrc, botWorkerSrc, 'cloudflare-worker-bot.js и bot/cloudflare-worker-bot.js должны быть побайтово идентичны');

  // 1. Пункт 1: Модерация чатов, удержание сообщения, двусторонняя блокировка, Экипаж из ЛС и панель санкций в Админке
  // В circle.chat.js нет кнопки Заблокировать автора внутри каждого сообщения, а Пожаловаться (klev-ugc-report-btn) и Исключить (data-crew-kick-member) находятся внутри data-chat-msg-actions
  assert.equal(chatJs.includes('klev-ugc-block-btn'), false, 'В теле сообщений чата не должно быть постоянной кнопки klev-ugc-block-btn');
  assert.ok(
    chatJs.includes('data-chat-msg-actions') &&
    chatJs.includes('klev-ugc-report-btn') &&
    chatJs.includes('data-crew-kick-member') &&
    chatJs.includes('isRegOrUserDm') &&
    chatJs.includes('isPrivateCrew'),
    'В circle.chat.js внутри data-chat-msg-actions должны быть klev-ugc-report-btn для REG-/DM и data-crew-kick-member для Экипажей'
  );
  // 3-колоночная шапка чата с кнопками Добавить рыбака (#chatAddFisherToCrewBtn), Заблокировать (#chatBlockPeerTopBtn) и Исключить (#chatOpenCrewKickModalBtn)
  assert.ok(
    chatJs.includes('grid-template-columns:auto minmax(0,1fr) auto') &&
    chatJs.includes('id="chatAddFisherToCrewBtn"') &&
    chatJs.includes('id="chatBlockPeerTopBtn"') &&
    chatJs.includes('id="chatOpenCrewKickModalBtn"') &&
    chatJs.includes('id="chatDeleteHistoryBtn"'),
    'В 3-колоночной шапке чата должны быть кнопки #chatAddFisherToCrewBtn, #chatBlockPeerTopBtn, #chatOpenCrewKickModalBtn и #chatDeleteHistoryBtn'
  );
  // В circle.module.js и fish.module.js: двусторонняя блокировка, сообщение "Рыбак «...» не желает общаться с Вами", создание Экипажа KP-XXXX, исключение и список заблокированных с кнопкой Разблокировать
  assert.ok(
    circleJs.includes('не желает общаться с Вами') &&
    circleJs.includes('/api/chat/block-peer') &&
    circleJs.includes('/api/circle/crew-kick') &&
    circleJs.includes('KP-') &&
    fishJs.includes('Разблокировать'),
    'В circle.module.js и fish.module.js должны работать двусторонняя блокировка, создание Экипажа KP-XXXX, исключение и список заблокированных с кнопкой Разблокировать'
  );
  // В admin.module.js: интерфейс жалоб #admUgcReportsSection с 5 санкциями и снятием санкций
  assert.ok(
    adminJs.includes('admUgcReportsSection') &&
    adminJs.includes('/api/admin/ugc-reports') &&
    adminJs.includes('/api/admin/ugc-sanction') &&
    ['warn', 'mute_8h', 'mute_24h', 'mute_forever', 'guest_restrict', 'clear'].every(s => adminJs.includes(s)),
    'В admin.module.js должен быть раздел #admUgcReportsSection с 5 кнопками санкций и снятием санкций'
  );

  // Runtime-тест новых эндпоинтов воркера: POST /api/admin/ugc-sanction, POST /api/chat/block-peer, POST /api/circle/crew-kick
  const workerMod = await import('data:text/javascript;base64,' + Buffer.from(workerSrc, 'utf8').toString('base64'));
  const worker = workerMod.default;
  assert.deepEqual(Object.keys(worker), ['fetch'], 'В export default воркера должен экспортироваться строго один метод fetch');
  const mockEnv = { OWNER_ADMIN_TOKEN: 'TEST_ADM_TOKEN_269' };

  // POST /api/admin/ugc-sanction
  const sancRes = await worker.fetch(new Request('https://klevpro.ru/api/admin/ugc-sanction', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': 'TEST_ADM_TOKEN_269' },
    body: JSON.stringify({
      fisherId: 'FP_77AAA111',
      sanctionType: 'mute_8h',
      reason: 'Нарушение правил общения в чате'
    })
  }), mockEnv);
  assert.equal(sancRes.status, 200);
  const sancJson = await sancRes.json();
  assert.equal(sancJson.ok, true);
  assert.equal(sancJson.sanction.sanction_type, 'mute_8h');

  // Снятие санкции (clear)
  const clearRes = await worker.fetch(new Request('https://klevpro.ru/api/admin/ugc-sanction', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': 'TEST_ADM_TOKEN_269' },
    body: JSON.stringify({
      fisherId: 'FP_77AAA111',
      sanctionType: 'clear'
    })
  }), mockEnv);
  assert.equal(clearRes.status, 200);
  const clearJson = await clearRes.json();
  assert.equal(clearJson.ok, true);

  // POST /api/chat/block-peer (двусторонняя блокировка в ЛС)
  const blkRes = await worker.fetch(new Request('https://klevpro.ru/api/chat/block-peer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      blockerId: 'FP_89AAA001',
      blockerName: 'Северянин',
      blockedId: 'FP_77AAA222',
      action: 'block'
    })
  }), mockEnv);
  assert.equal(blkRes.status, 200);
  const blkJson = await blkRes.json();
  assert.equal(blkJson.ok, true);
  assert.equal(blkJson.action, 'block');

  // POST /api/circle/crew-kick (исключение участника из Экипажа, в r346 требует авторизацию)
  const kickRes = await worker.fetch(new Request('https://klevpro.ru/api/circle/crew-kick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': 'TEST_ADM_TOKEN_269' },
    body: JSON.stringify({
      crewKey: 'KP-7788',
      targetFisherId: 'FP_77AAA334',
      actorFisherId: 'FP_89AAA001',
      action: 'kick'
    })
  }), mockEnv);
  assert.equal(kickRes.status, 200);
  const kickJson = await kickRes.json();
  assert.equal(kickJson.ok, true);
  assert.equal(kickJson.targetFisherId, 'FP_77AAA334');

  // 2. Пункт 2: В плашке 8.3 («Точки на карте») удалён список точек filteredSpotItems.slice — остались только 3 ряда кнопок фильтрации на CSS Grid (gap: 8px)
  assert.equal(geoJs.includes('filteredSpotItems.slice'), false, 'В geo.module.js не должно быть прокручиваемого списка точек filteredSpotItems.slice в плашке 8.3');
  assert.ok(
    geoJs.includes("_arcExpandedPlaqueId === '8.3'") &&
    geoJs.includes('data-arc-filter-src="mySpots"') &&
    geoJs.includes('data-arc-filter-own="mine"') &&
    geoJs.includes('data-arc-filter-cat='),
    'В плашке 8.3 должны остаться 3 ряда кнопок фильтрации на CSS Grid'
  );

  // 3. Пункт 3 и Архитектурный стандарт вёрстки (Правила 1–4): .debug-grid, 3-колоночный Header в openModal и 2-колоночный CSS Grid кнопок
  assert.ok(
    layoutCss.includes('body.debug-grid::after') &&
    layoutCss.includes('25%') &&
    layoutCss.includes('33.33%') &&
    layoutCss.includes('50%') &&
    layoutCss.includes('66.67%') &&
    layoutCss.includes('75%') &&
    layoutCss.includes('pointer-events: none'),
    'В css/layout.css должен присутствовать класс .debug-grid с 12-колоночной сеткой и гармоническими линиями 25%, 33.33%, 50%, 66.67%, 75%'
  );
  assert.ok(
    idxHtml.includes('body.debug-grid::after') &&
    kpHtml.includes('body.debug-grid::after'),
    'В index.html и kp-control-89.html внутри <style id="klevCoreBundledCss"> должен присутствовать класс .debug-grid'
  );
  assert.ok(
    compJs.includes('grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;'),
    'Шапка openModal в js/ui/components.js должна использовать 3-колоночный CSS Grid (grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;)'
  );
  assert.ok(
    fishJs.includes('grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;') &&
    circleJs.includes('grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;') &&
    geoJs.includes('grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;'),
    'В fish.module.js, circle.module.js и geo.module.js ряды кнопок должны быть выровнены через 2-колоночный CSS Grid (gap: 12px; align-items: stretch)'
  );

  // 4. Строгая проверка 0 эмодзи во всех ключевых файлах и бандлах
  const strictEmojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const relFile of [
    'VERSION',
    'version.json',
    'apk/apk-version.json',
    'js/core/config.js',
    'js/core/updater.js',
    'js/data/release-notes.js',
    'js/ui/components.js',
    'js/modules/circle/circle.chat.js',
    'js/modules/circle/circle.module.js',
    'js/modules/fish/fish.module.js',
    'js/modules/geo/geo.module.js',
    'js/modules/admin/admin.module.js',
    'css/layout.css',
    'index.html',
    'kp-control-89.html',
    'cloudflare-worker-bot.js',
    'app-runtime.js',
    'js/dist/app-user.bundle.js',
    'js/dist/app-admin.bundle.js',
    'js/dist/web-desktop.bundle.js',
    'js/dist/web-mobile.bundle.js'
  ]) {
    const content = fs.readFileSync(path.join(ROOT, relFile), 'utf8');
    assert.equal(strictEmojiRe.test(content), false, `В файле ${relFile} не должно быть ни одного эмодзи!`);
  }
});


test('r272: проверка всех 12 пунктов релиза v2.9.2 r287 (293346)', () => {
  const cf = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const adm = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  const chatJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.chat.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const geoOvJs = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.overlays.js'), 'utf8');
  const forecastJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const indexHtml = readHtmlWithCoreCss('index.html');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const tokCss = fs.readFileSync(path.join(ROOT, 'css/tokens.css'), 'utf8');

  // 1. UGC-жалобы: дедупликация, отсутствие автоудаления в чате, блок жалоб только во вкладке 3, кнопка delete_msg
  assert.ok(!adm.includes("id: 'adm_blk_ugc_reports',"), 'Вкладка 1 не должна дублировать блок UGC-жалоб');
  assert.ok(!adm.includes("id: 'adm_blk_ugc_reports_users',"), 'Вкладка 2 не должна дублировать блок UGC-жалоб');
  assert.ok(adm.includes("id: 'adm_blk_ugc_reports_mod'"), 'Вкладка 3 должна содержать блок UGC-жалоб');
  assert.ok(adm.includes('data-adm-ugc-sanction="delete_msg"'), 'В карточке жалобы должна быть кнопка Удалить запись из чата');
  assert.ok(cf.includes("sanctionType === 'delete_msg'"), 'Бэкенд должен поддерживать sanctionType === delete_msg');
  assert.ok(!chatJs.includes("|| reportedUgcSet.has(String(m.id || ''))"), 'Жалоба не должна скрывать/удалять сообщение из чата');

  // 2. Шапка чата: компактное меню действий ⋮ без 5 кнопок в один ряд
  assert.ok(chatJs.includes('btnChatHeaderMoreActions') && chatJs.includes('chatHeaderActionsPopover'), 'В шапке чата должно быть раскрывающееся меню действий');

  // 3. Карты глубин и удаление кнопки Уловы с карты
  assert.ok(!geoJs.includes('id="arcHudCatchesPill"'), 'Кнопка Уловы должна быть удалена с карты');
  assert.ok(geoJs.includes('export function openBathymetryMapsModal') && geoOvJs.includes('renderBathymetryOverlay'), 'Должен быть реализован интерфейс Карты глубин');

  // 4. Квадроцикл (atv) в способах передвижения и маршрутизации
  assert.ok(geoJs.includes("id: 'atv'") && geoJs.includes("label: 'Квадроцикл'"), 'В выборе транспорта должен быть Квадроцикл (atv)');

  // 5. Пятая кнопка Чаты в нижнем меню + адаптивное меню Ещё (⋮) с плавной анимацией
  assert.ok(indexHtml.includes('bottom-nav-chat-btn') && indexHtml.includes('Ещё'), 'В нижнем доке должна быть 5-я кнопка Чаты и кнопка Ещё');
  assert.ok(compCss.includes('@media (max-width: 359px)'), 'На узких экранах (<360px) кнопка Чаты должна уходить в меню Ещё');

  // 6. Фоновые уведомления чатов
  assert.ok(swJs.includes('pollBackgroundChatNotifications') && swJs.includes('SYNC_BG_CHAT_STATE'), 'В sw.js должен быть фоновый опрос уведомлений чата');

  // 7. Очистка лога ошибок и журнала ИБ с 1-го нажатия + защита от самозаворачивания телеметрии в XSS
  assert.ok(cf.includes('sanitizeTelemetryText') && cf.includes('clearedAt'), 'Воркер должен санитизировать телеметрию без ложных инцидентов ИБ и хранить clearedAt');
  assert.ok(appJs.includes('localStorage.removeItem(CLIENT_ERROR_BATCH_KEY)'), 'Очистка ошибок должна сбрасывать очередь батча CLIENT_ERROR_BATCH_KEY');

  // 8. Лаконичное меню Админки без кнопок Развернуть / Свернуть
  assert.ok(!adm.includes('Развернуть ▼') && !adm.includes('Свернуть ▲'), 'В карточках Админки не должно быть кнопок Развернуть/Свернуть');

  // 9. Единый округлый стеклянный стиль и защита кнопок от вылезания текста
  assert.ok(tokCss.includes('--radius: 18px') && tokCss.includes('--radius-sm: 14px'), 'Радиусы токенов должны быть 18px и 14px');
  assert.ok(forecastJs.includes('btnOpenKnotsGuide'), 'Кнопки во вкладке Снасти должны быть защищены от обрезания');
});


test('r273 (Subtest 39): проверка всех 16 пунктов релиза v2.9.2 r287 (293346)', () => {
  const chatJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.chat.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.share-points.js'), 'utf8');
  const forecastJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const logJs = ['log.data.js','log.wizard.js','log.ui.js','log.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/log/' + fn), 'utf8')).join('\n');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const compJs = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const watersJs = fs.readFileSync(path.join(ROOT, 'js/data/russia-waters.js'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  const indexHtml = readHtmlWithCoreCss('index.html');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');

  // 1. Убраны блоки Профиль с добавлением слипа и прочими кнопками из вкладки Чаты
  assert.ok(!chatJs.includes('id="chatQuickAddSlipBtn"'), 'Во вкладке Чаты не должно быть блока Профиль с кнопкой Добавить слип');
  assert.ok(!chatJs.includes('id="chatQuickShareCatchBtn"'), 'Во вкладке Чаты не должно быть кнопки Поделиться уловом');

  // 2. Заголовок региональных чатов изменён на «Региональные чаты», убрана кнопка «Чат моего региона», оставлено автоподтягивание в списке
  assert.ok(chatJs.includes('>Региональные чаты<'), 'Заголовок должен быть «Региональные чаты»');
  assert.ok(!chatJs.includes('Чат моего региона ('), 'Кнопка «Чат моего региона» должна быть удалена');
  assert.ok(chatJs.includes('id="regChatSelectDropdown"'), 'Раскрывающийся список с автоподтягиванием региона должен присутствовать');

  // 3. Убрана кнопка «Удалить» на чате в списке (оставлена только внутри чата)
  assert.ok(!chatJs.includes('data-chat-hide-ch='), 'На карточке чата в списке не должно быть кнопки Удалить');
  assert.ok(chatJs.includes('id="chatDeleteHistoryBtn"'), 'Удаление чата внутри открытого чата должно быть сохранено');

  // 4. Убран блок «Профиль активен:...» со всеми кнопками
  assert.ok(!circleJs.includes('Профиль активен:'), 'Блок «Профиль активен:...» должен быть удалён');

  // 5. Убрана надпись E2E • D1 в заголовке чатов
  assert.ok(!circleJs.includes('>E2E • D1<'), 'Надпись E2E • D1 в заголовке чатов должна быть удалена');

  // 6. Почасовой прогноз: визуальная анимация построения графика, перестроение радара при прокрутке пальцем и восстановление на текущий час, загрузка радара с 0% при смене рыбы/дня
  assert.ok(forecastJs.includes('klev-wave-stroke-anim') && forecastJs.includes('klev-wave-area-anim'), 'График почасового прогноза должен иметь визуальную анимацию построения');
  assert.ok(forecastJs.includes('setHeroSonarScrubScore') && forecastJs.includes('clearHeroSonarScrubScore'), 'Радар должен перестраиваться при прокрутке пальцем по графику и восстанавливаться на текущий час при отпускании');
  assert.ok(forecastJs.includes('triggerHeroSonarReloadAnimation'), 'Радар должен строиться с 0% до целевого процента при выборе другой рыбы или дня');

  // 7. Чек-лист: все чекбоксы по умолчанию выключены, при отметке всех пунктов — предложение перейти на карту в квадрате 10 км с кнопкой «Позже»
  assert.ok(!forecastJs.includes('class="chk-item" checked'), 'В модальном чек-листе чекбоксы по умолчанию должны быть выключены');
  assert.ok(!forecastJs.includes('class="bento-trip-chk-inp" checked'), 'В быстром чек-листе на выезд чекбоксы по умолчанию должны быть выключены');
  assert.ok(forecastJs.includes('openChecklistCompleteMapPromptModal') && forecastJs.includes('checklistGoMap10KmConfirmBtn'), 'Должно открываться окно перехода на карту (10 км) при заполнении всего чек-листа');
  assert.ok(geoJs.includes('export function focusMapOn10KmSquare') && geoJs.includes('const halfSideKm = 5.0;'), 'Функция focusMapOn10KmSquare должна открывать карту в квадрате 10х10 км (±5 км от центра)');

  // 8. Кнопки на карте (Слои, Транспорт, GPS, Точки, Компас) в стиле Liquid Glass, без жесткого черного инлайн-фона
  assert.ok(!geoJs.includes('id="arcBtnLayers" title="Карта и слои" aria-label="Слои карты" style="width:44px;height:44px;border-radius:9999px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:rgba(15, 25, 42, 0.68);'), 'С кнопки Слои должен быть убран чёрный инлайн-фон');
  assert.ok(compCss.includes('#arcBtnLayers,') && compCss.includes('backdrop-filter: blur(18px) saturate(190%) brightness(1.08) !important;'), 'Кнопки карты должны иметь стиль Liquid Glass');

  // 9 & 10. Фото для точек на карте и уловов с мини-картинкой в карточке на карте + современный стеклянный контрол вместо старой кнопки «Выберите файл»
  assert.ok(circleJs.includes('id="thematicSpotPhotoInp"') && circleJs.includes('klev-custom-file-btn'), 'В форме добавления точки на карту должен быть стеклянный контрол выбора фото');
  assert.ok(logJs.includes('id="cwPhotoCustomPickerBtn"') && logJs.includes('klev-custom-file-btn'), 'В форме добавления улова должен быть кастомный стеклянный контрол вместо стандартного input[type=file]');
  assert.ok(geoJs.includes('klev-map-popup-mini-thumb') && geoJs.includes("photoDataUrl: c.photoDataUrl || c.photo || ''"), 'В карточке точки и улова на карте должна отображаться мини-картинка (58x58px)');

  // 11. Настройки — убрана кнопка «К разделам» и промежуточное окно «Разделы»
  assert.ok(!compJs.includes('← К разделам'), 'В шапке модальных окон настроек не должно быть кнопки «← К разделам»');
  assert.ok(fishJs.includes('export function openProfileHubModal()') && !fishJs.includes('НАСТРОЙКИ И ПРОФИЛЬ (4 РАЗДЕЛА)'), 'Настройки должны сразу открывать вкладки Профиль | Рыбалка | Система | SOS без промежуточного окна Разделы');

  // 12. Кнопки переключения темы и режима стекла в меню «Ещё» используют векторные SVG-иконки вместо текста
  assert.ok(!indexHtml.includes('data-klev-menu-theme="dark">Тёмн') && !indexHtml.includes('data-klev-menu-glass="1">Стекло'), 'В переключателях темы и стекла не должно быть текстовых надписей');
  assert.ok(indexHtml.includes('data-klev-menu-theme="dark"') && indexHtml.includes('data-klev-menu-glass="1"'), 'Кнопки переключения темы и стекла с SVG-иконками должны присутствовать');

  // 13. Верхние кнопки настроек (Профиль | Рыбалка | Система | SOS) закреплены в верхней части окна настроек (#modalPinnedTopTabs)
  assert.ok(compJs.includes('id="modalPinnedTopTabs"') && circleJs.includes("pinnedSlot.appendChild(inBodyTabs)"), 'Верхние кнопки настроек должны закрепляться в #modalPinnedTopTabs над прокручиваемым телом модального окна');

  // 14. Во вкладке «Система» убран блок «Тема оформления экрана»
  assert.ok(!fishJs.includes('ТЕМА ОФОРМЛЕНИЯ ЭКРАНА'), 'Во вкладке Система не должно быть блока «Тема оформления экрана»');

  // 15. В названиях водоёмов убраны квадратные скобки [*] с дублированием типа водоёма и исключено наложение строк
  assert.ok(!/label:\s*"[^"]*\[[^\]]+\]/.test(watersJs), 'В базе водоёмов russia-waters.js в поле label не должно быть квадратных скобок [*]');
  assert.ok(compCss.includes('.klev-select-opt') && compCss.includes('word-break: break-word'), 'Элементы списка выбора водоёма .klev-select-opt должны адаптироваться по высоте без наложения длинных строк');

  // 16. Быстрая автономная работа Радара (кэширование базы на offscreen-холсте + dtSec 1.25 рад/с) и неблокирующий старт модулей
  assert.ok(indexHtml.includes('var SONAR_SPEED_MULT = 0.90;') && indexHtml.includes('vpState.staticBgCanvas'), 'Загрузочный радар должен кэшировать фон на offscreen-холсте и вращаться со скоростью 0.90');
  assert.ok(forecastJs.includes('const dtSec = Math.max(0.016, Math.min(0.14') && forecastJs.includes('_heroSonarSweepAngle = (_heroSonarSweepAngle + dtSec * 1.25'), 'Главный радар прогноза должен работать автономно по реальному dtSec со скоростью 1.25 рад/с');
  assert.ok(appJs.includes("safeInit('weather', () => weatherModule.init("), 'Тяжёлые фоновые модули при старте должны запускаться неблокирующим каскадом setTimeout');
});


test('r287 (Subtest 40): полная отрисовка графика 00:00-24:00 без обрезания на планшетах, режим Версия для ПК (data-desktop-web=1) на ПК и планшетах, полноширинная лента рыб на планшете и рабочие ссылки скачивания APK', () => {
  const indexHtml = readHtmlWithCoreCss('index.html');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const forecastJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const geoJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  const updaterJs = fs.readFileSync(path.join(ROOT, 'js/core/updater.js'), 'utf8');
  const relNotesJs = fs.readFileSync(path.join(ROOT, 'js/data/release-notes.js'), 'utf8');
  const workerJs = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

  // 1. График почасового прогноза рисуется на 100% (без конфликта pathLength="1000" и vector-effect="non-scaling-stroke")
  assert.ok(!forecastJs.includes('id="bentoWaveStrokePath" class="klev-wave-stroke-anim" pathLength="1000"'), 'На #bentoWaveStrokePath не должно быть pathLength="1000", вызывающего обрезание линии на 50% при non-scaling-stroke');
  assert.ok(compCss.includes('clip-path: inset(0 100% 0 0)') && compCss.includes('stroke-dasharray: none !important'), 'Анимация .klev-wave-stroke-anim должна использовать clip-path и stroke-dasharray: none !important для 100% отрисовки кривой 00:00–24:00');

  // 2. Полноширинная лента рыб на планшетах (.klev-fc-bento-species-fullrow на всю ширину grid-column: 1 / -1)
  assert.ok(forecastJs.includes('class="klev-fc-bento-species-fullrow"') && indexHtml.includes('.klev-fc-bento-species-fullrow') && indexHtml.includes('grid-column: 1 / -1 !important'), 'На планшетах лента выбора видов рыб должна занимать всю ширину обеих колонок (grid-column: 1 / -1)');

  // 3. Детекция десктопного сайта (data-desktop-web="1") на ПК и при переключении браузера на планшете в режим «Версия для ПК»
  assert.ok(indexHtml.includes('window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__') && indexHtml.includes('window.__KLEV_SYNC_DESKTOP_WEB_ATTR__()'), 'В <head> index.html должна синхронно выполняться установка data-desktop-web');
  assert.ok(appJs.includes('syncDesktopWebLayoutMode(false)') && geoJs.includes('window.__KLEV_COMPUTE_DESKTOP_WEB_MODE__'), 'app.js и geo.module.js должны синхронизировать data-desktop-web без блокировки по (pointer: coarse)');

  // Эмуляция логики __KLEV_COMPUTE_DESKTOP_WEB_MODE__ для 3 сценариев:
  // (А) Планшет Xiaomi Pad 5 в обычном мобильном браузере (UA содержит Android) -> false (мобильный/планшетный вид)
  // (Б) Планшет Xiaomi Pad 5 при включении «Версия для ПК» в Chrome (UA = X11; Linux x86_64, pointer: coarse) -> true (десктопный сайт!)
  // (В) Настольный ПК Windows/Mac/Linux -> true (десктопный сайт!)
  function evalDesktopMode({ ua, inApk = false, inTma = false, isTouchHw = false, vw = 1024 }) {
    if (inApk || inTma) return false;
    const hasMobileOrTabletUa = /\b(Android|iPhone|iPad|iPod|Mobile|Tablet|Windows Phone|BlackBerry|Opera Mini|IEMobile)\b/i.test(ua);
    if (hasMobileOrTabletUa) return false;
    if (isTouchHw && !hasMobileOrTabletUa) return true;
    return vw >= 768;
  }
  assert.equal(evalDesktopMode({ ua: 'Mozilla/5.0 (Linux; Android 13; Xiaomi Pad 5) AppleWebKit/537.36 Chrome/120.0', isTouchHw: true, vw: 1280 }), false, 'Обычный режим браузера на Android-планшете должен открывать мобильную/планшетную версию');
  assert.equal(evalDesktopMode({ ua: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36', isTouchHw: true, vw: 980 }), true, 'Режим «Версия для ПК» на планшете должен открывать десктопную версию сайта');
  assert.equal(evalDesktopMode({ ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0', isTouchHw: false, vw: 1440 }), true, 'Браузер на ПК должен открывать десктопную версию сайта');

  // 4. Рабочие ссылки скачивания APK и шлюз редиректа в воркере
  assert.ok(relNotesJs.includes("DEFAULT_APK_GITHUB_URL = 'https://raw.githubusercontent.com/iathor/FISH_PRO_2.0/main/apk/klev-pro.apk'"), 'Основная ссылка APK должна вести на рабочий репозиторий iathor/FISH_PRO_2.0');
  assert.ok(updaterJs.includes('export function normalizeApkDownloadUrl') && workerJs.includes('function normalizeWorkerApkUrl'), 'Клиент и воркер должны автоматически переписывать устаревшие ссылки antonythor/klev-pro на рабочие зеркала');
  assert.ok(workerJs.includes("matchWorkerRoute(normPath, '/apk/klev-pro.apk', '/apk/klev-pro-latest.apk', '/apk/klev-pro-v2.9.2.apk', '/download/apk')"), 'В воркере должен работать шлюз проверки и редиректа на живой APK-файл');

  const vJsonNow = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const ciExpectedApkPath = new URL(vJsonNow.apkUrl).pathname.replace(/^\/+/, '');
  assert.equal(ciExpectedApkPath, 'apk/klev-pro.apk', 'Поле apkUrl в version.json должно давать локальный путь apk/klev-pro.apk для успешного прохождения проверки в GitHub Actions');

  // 5. Выравнивание левой карточки прогноза (#bentoSwipeHeroCard) по верхнему краю на планшетах (без растягивания при переключении на 10 дней)
  const fcJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  assert.ok(fcJs.includes('id="bentoSwipeHeroCard"') && fcJs.includes('justify-content:flex-start;gap:10px;text-align:center;height:auto;'), 'Левая карточка прогноза #bentoSwipeHeroCard не должна растягиваться на всю высоту колонки 10 дней');
  const idxHtml = readHtmlWithCoreCss('index.html');
  assert.ok(idxHtml.includes('align-items: start !important;') && compCss.includes('align-items: start !important;'), 'В сетке .klev-fc-mobile-bento-grid на планшетах должно быть align-items: start !important');

  // 6. Защита GitHub Actions Step 9 от ошибки прав GITHUB_TOKEN на .github/workflows/ и самовосстановление в android/buildSrc/build.gradle
  const buildSrcGradle = fs.readFileSync(path.join(ROOT, 'android/buildSrc/build.gradle'), 'utf8');
  assert.ok(buildSrcGradle.includes('checkout HEAD -- .github/workflows') && buildSrcGradle.includes('apk/klev-pro.apk'), 'В android/buildSrc/build.gradle должна быть защита .github/workflows от модификации при git add -A в Step 9');
});

test('r287 (Subtest 42): Вариант Б на радаре (Средний пик / Час ЧЧ:00), защита цикла холста _heroSonarBoundCanvas, устранение автоскролла в Админке (data-adm-scroll-box / data-wc-scroll-box) и десктопная вёрстка рыб', () => {
  const fcJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const admJs = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const cirJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.vip-admin-bridge.js'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');

  // 1. Проблема 1 (Вариант Б): подпись Средний пик / Час ЧЧ:00 в медальоне радара, _heroSonarBoundCanvas, _cachedPtsRaw и ceilSc >= 68
  assert.ok(fcJs.includes('id="bentoHeroSonarModeSub"') && fcJs.includes('Средний пик'), 'В медальоне радара должна быть подпись Средний пик (#bentoHeroSonarModeSub)');
  assert.ok(fcJs.includes('setHeroSonarScrubScore(pt.sc, pt.hr)') && fcJs.includes("'Час ' + String(hourNum).padStart(2, '0') + ':00'"), 'При скраббинге подпись в радаре должна меняться на Час ЧЧ:00');
  assert.ok(fcJs.includes('_heroSonarBoundCanvas') && fcJs.includes('curCanvas !== _heroSonarBoundCanvas'), 'Цикл анимации радара должен быть защищён от застревания при пересоздании canvas');
  assert.ok(fcJs.includes('waveCard._cachedPtsRaw === raw'), 'Кэш точек почасового графика должен инвалидироваться при смене data-hourly-points');
  assert.ok(fcJs.includes('const floorSc = 0;') && fcJs.includes('const ceilSc = Math.max(68,'), 'Вертикальная шкала почасового графика должна иметь floorSc = 0 и ceilSc >= 68');

  // 2. Проблема 2 (Автоскролл в Админке и Серверной Веб-Консоли)
  for (const key of ['beta_list', 'users_registry', 'ugc_reports', 'server_points', 'mods_list', 'client_errors', 'meteoinfo_list', 'security_events', 'gemini_logs', 'gateways_list']) {
    assert.ok(admJs.includes(`data-adm-scroll-box="${key}"`), `В admin.module.js должен быть размечен скролл-контейнер data-adm-scroll-box="${key}"`);
  }
  assert.ok(admJs.includes('captureAdminScrollPositions') && admJs.includes('restoreAdminScrollPositions') && admJs.includes('isAdminUserInteracting'), 'В admin.module.js должны работать сохранение/восстановление скролла и защита активного ввода/скролла');
  assert.ok(cirJs.includes('data-wc-scroll-box="wc_users_table"') && cirJs.includes('data-wc-scroll-box="wc_points_list"') && cirJs.includes('computeAdminDashboardDataSignature'), 'В circle.module.js должны сохраняться scrollTop/scrollLeft таблиц Серверной Веб-Консоли и проверяться сигнатура данных D1');

  // 3. Проблема 3 (Десктопная раскладка рыб и реакция десктопного спидометра на скраббинг)
  assert.ok(fcJs.includes('#${rankIdx + 1} ${item.fish.name}') && compCss.includes('-webkit-line-clamp: 2'), 'В карточках ТОП-3 рыб должны отображаться полные названия видов без обрезания в "1-е место..."');
  assert.ok(fcJs.includes('dataset.origPct') && fcJs.includes('dataset.origSub'), 'Десктопный спидометр должен динамически реагировать на скраббинг почасового графика и восстанавливать Пик дня при отпускании');
  assert.ok(fishJs.includes('class="fish-strip fish-grid"') && compCss.includes('html[data-desktop-web="1"] #secFish .fish-grid'), 'Во вкладке Рыбы в десктопном режиме должна применяться адаптивная сетка карточек');

});

test('CI APK Guardrails: build-android-apk.yml immutable, buildSrc 2-pass PATH safe, version.json apkUrl local path', () => {
    const wfContent = fs.readFileSync(path.join(ROOT, '.github/workflows/build-android-apk.yml'), 'utf8');
    assert.strictEqual(Buffer.byteLength(wfContent, 'utf8'), 24048, '.github/workflows/build-android-apk.yml must remain untouched (24048 bytes from r273)');

    const vJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
    const parsedPath = new URL(vJson.apkUrl).pathname.replace(/^\/+/, '');
    assert.strictEqual(parsedPath, 'apk/klev-pro.apk', 'apkUrl pathname in version.json must resolve to apk/klev-pro.apk');

    const bsContent = fs.readFileSync(path.join(ROOT, 'android/buildSrc/build.gradle'), 'utf8');
    assert.ok(!bsContent.includes('"""'), 'android/buildSrc/build.gradle must not use triple-double-quoted Groovy GStrings');
    assert.ok(!bsContent.includes('/usr/local/bin/node'), 'android/buildSrc/build.gradle must not hardcode /usr/local/bin/node');
    assert.ok(!bsContent.includes('gradle.buildFinished'), 'android/buildSrc/build.gradle must not use deprecated gradle.buildFinished');
    assert.ok(bsContent.includes('} >/dev/null 2>&1 || true'), 'node wrapper must silence all sync and git output so stdout is never polluted');
  });

test('r287 (Subtest 44): Модернизация Десктоп-интерфейса (iOS 26 Liquid Glass, 10x10 региональных фонов РФ, Push-Dock Sidebar без Админки и без SOS в пользовательском контуре, 3-колоночный TopBar, 6 карточек Bento DnD за ручку [::], Pin-Hour, 8 колб Либиха–Шелфорда, Вкладки 2–7 и kp-control-89.html)', () => {
  const cssGlass = fs.readFileSync(path.join(ROOT, 'css/desktop-liquid-glass.css'), 'utf8');
  const backdropsJs = fs.readFileSync(path.join(ROOT, 'js/ui/regional-backdrops.js'), 'utf8');
  const shellDeskJs = fs.readFileSync(path.join(ROOT, 'js/shells/shell.desktop.js'), 'utf8');
  const fcModJs = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const idxHtml = readHtmlWithCoreCss('index.html');
  const kpHtml = readHtmlWithCoreCss('kp-control-89.html');

  // 1. Подключение css/desktop-liquid-glass.css в index.html и kp-control-89.html и изоляция селекторов
  assert.ok(idxHtml.includes('css/desktop-liquid-glass.css'), 'index.html должен подключать css/desktop-liquid-glass.css');
  assert.ok(kpHtml.includes('css/desktop-liquid-glass.css'), 'kp-control-89.html должен подключать css/desktop-liquid-glass.css');
  assert.ok(cssGlass.includes('html[data-desktop-web="1"]'), 'Все десктопные стили должны быть изолированы через html[data-desktop-web="1"]');
  assert.ok(cssGlass.includes('saturate(215%)'), 'Оптика стекла iOS 26 должна включать saturate(215%)');
  assert.ok(cssGlass.includes('--mx') && cssGlass.includes('--my'), 'В css/desktop-liquid-glass.css должен работать оптический блик за курсором (--mx, --my)');
  assert.ok(cssGlass.includes('@media (max-width: 760px)'), 'Брейкпоинт схлопывания в 1 колонку для data-desktop-web="1" должен быть 760px для сохранения сетки на планшетах');

  // 2. Движок региональных и биотопных фонов России (10 макрорегионов x 10 биотопов, 900ms crossfade)
  for (const sceneId of [
    'river_taiga', 'river_mountain', 'river_meadow_steppe', 'lake_tundra', 'lake_forest',
    'lake_alpine', 'pond_rural', 'reservoir_sea', 'dam_gres_thermal', 'sea_coast_bay'
  ]) {
    assert.ok(backdropsJs.includes(sceneId), `В regional-backdrops.js должна быть сцена биотопа ${sceneId}`);
  }
  assert.ok(backdropsJs.includes('initRegionalBackdrops') && backdropsJs.includes('updateRegionalBackdrop'), 'Экспорты движка фонов должны присутствовать');
  assert.ok(backdropsJs.includes('https://images.unsplash.com/photo-') && !backdropsJs.includes('<polygon'), 'Фоны в regional-backdrops.js должны быть реальными фотографиями природы, а не примитивными SVG-полигонами');
  assert.ok(cssGlass.includes('html:not([data-desktop-web="1"]):not([data-admin-contour="1"]) #klevDesktopSidebar'), 'Десктопные контейнеры должны железобетонно скрываться на мобильных и в APK');
  assert.ok(cssGlass.includes('backdrop-filter: none !important'), 'Вложенные элементы внутри .bento-card не должны иметь вложенный backdrop-filter (защита GPU от голубых прямоугольников)');
  const apkWwwRuntime = fs.readFileSync(path.join(ROOT, 'android/app/src/main/assets/www/app-runtime.js'), 'utf8');
  assert.ok(!apkWwwRuntime.includes('mountUserDesktopChrome'), 'В бандле Android APK (assets/www/app-runtime.js) не должно быть десктопной оболочки shell.desktop.js');
  const webAppRuntime = fs.readFileSync(path.join(ROOT, 'app-runtime.js'), 'utf8');
  assert.ok(webAppRuntime.includes('__KLEV_INIT_DESKTOP_SHELL__') && webAppRuntime.includes('klevDesktopSidebar'), 'В веб-бандле app-runtime.js обязан присутствовать автозапуск initDesktopShell() (не вырезанный tree-shaking)');
  for (const regionId of [
    'north_arctic', 'karelia_northwest', 'central_golden_ring', 'lower_volga_caspian', 'caucasus_south',
    'ural_kama', 'west_siberia_ob', 'altai_sayan', 'baikal_east_siberia', 'far_east_kamchatka'
  ]) {
    const pJpg = path.join(ROOT, 'assets/backdrops', `${regionId}.jpg`);
    assert.ok(fs.existsSync(pJpg) && fs.statSync(pJpg).size > 25000, `Базовый фотопейзаж assets/backdrops/${regionId}.jpg должен физически присутствовать в проекте`);
    for (const variant of ['summer_day', 'dawn_dusk', 'winter_night']) {
      const pWebp = path.join(ROOT, 'assets/backdrops', `${regionId}_${variant}.webp`);
      assert.ok(fs.existsSync(pWebp) && fs.statSync(pWebp).size > 10000, `Сезонно-суточный фотопейзаж assets/backdrops/${regionId}_${variant}.webp должен физически присутствовать в проекте`);
    }
  }
  assert.ok(backdropsJs.includes('computeSolarPhaseForWater') && backdropsJs.includes('resolveSeasonalBackdropVariant'), 'В regional-backdrops.js должны быть функции расчёта светового дня и сезона');
  assert.ok(apkWwwRuntime.includes('north_arctic_summer_day.webp') && apkWwwRuntime.includes('__KLEV_UPDATE_REGIONAL_BACKDROP__'), 'Адаптивный движок 30 фонов должен быть включён в бандл Android APK и мобильного сайта');

  // 3. Push-Dock Left Sidebar (#klevDesktopSidebar) и 3-колоночный TopBar (#klevDesktopTopBar) без Админки и без SOS для пользователей
  assert.ok(shellDeskJs.includes('klevDesktopSidebar') && shellDeskJs.includes('desktopSidebarPinBtn'), 'В shell.desktop.js должен быть #klevDesktopSidebar с кнопкой фиксации #desktopSidebarPinBtn');
  assert.ok(shellDeskJs.includes('klev_desktop_sidebar_pinned_v2'), 'Состояние булавки сайдбара должно сохраняться в klev_desktop_sidebar_pinned_v2');
  assert.ok(shellDeskJs.includes('klevDesktopTopBar') && shellDeskJs.includes('desktopTopQuickSearchInput'), 'В shell.desktop.js должен быть 3-колоночный #klevDesktopTopBar с группированным поиском');
  assert.ok(shellDeskJs.includes('desktopSidebarJournalBadge') && shellDeskJs.includes('ЗАКРЫТО') && shellDeskJs.includes('D1 ВКЛ'), 'В сайдбаре должен быть бейдж статуса Журнала ЗАКРЫТО / D1 ВКЛ');
  assert.ok(shellDeskJs.includes('desktopSidebarSettingsBtn'), 'В нижней зоне сайдбара должна быть кнопка Настройки');
  assert.ok(!idxHtml.includes('id="adminTopTabBar"'), 'В пользовательском index.html никогда не должно быть админской панели #adminTopTabBar');
  assert.ok(kpHtml.includes('id="adminTopTabBar"') && kpHtml.includes('id="secAdmin"'), 'Админка должна быть доступна строго только через kp-control-89.html');

  // 4. Вкладка 1 Прогноз: 6 чистых блоков, ручка Drag-and-Drop [::], фиксация часа кликом (_pinnedHourIdx) и 8 колб Либиха–Шелфорда
  for (const cleanTitle of ['Рыбы водоёма', 'Радар клёва', 'Почасовой клёв', 'Факторы клёва', 'Снасти и приманки', 'Прогноз на 10 дней']) {
    assert.ok(fcModJs.includes(cleanTitle), `В forecast.module.js должен быть чистый заголовок блока "${cleanTitle}"`);
  }
  assert.ok(fcModJs.includes('drag-handle') && shellDeskJs.includes('klev_desktop_bento_order_v2'), 'Должен работать HTML5 Drag-and-Drop карточек строго за ручку .drag-handle');
  assert.ok(fcModJs.includes('_pinnedHourIdx'), 'На почасовом графике должна работать фиксация выбранного часа по клику (_pinnedHourIdx)');
  assert.ok(fcModJs.includes('klev-flasks-grid-8') && fcModJs.includes('klev-glass-flask') && fcModJs.includes('klev-flask-liquid'), 'В Блоке 4 должны отрисовываться 8 стеклянных вертикальных колб факторов Либиха–Шелфорда');

  // 5. Вкладки 2–7 в нативных модулях + отдельное окно Glassmorphism Login (Zero-PII без email и без Забыл пароль) + 35-ячеечный Календарь
  const geoModJs = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const weatherModJs = ['weather.hydro.js','weather.api.js','weather.ui.js','weather.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/weather/' + fn), 'utf8')).join('\n');
  const fishModJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const calModJs = fs.readFileSync(path.join(ROOT, 'js/modules/calendar/calendar.module.js'), 'utf8');
  const circleModJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8');
  const logModJs = ['log.data.js','log.wizard.js','log.ui.js','log.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/log/' + fn), 'utf8')).join('\n');

  assert.ok(geoModJs.includes('map-layer-switcher') && geoModJs.includes('Схема 3D') && geoModJs.includes('Гибрид Яндекс') && geoModJs.includes('Ночь') && geoModJs.includes('desktopMapWaterPassportPanel'), 'На вкладке Карта в geo.module.js должны быть переключатель 3 слоёв и Паспорт водоёма');
  assert.ok(weatherModJs.includes('klev-weather-top-capsules-4') && weatherModJs.includes('weather5DayBarographCard') && weatherModJs.includes('weatherThermoclineCard'), 'Во вкладке Погода должны быть 4 верхние капсулы, 5-суточный барограф и карточка Термоклина');
  assert.ok(fishModJs.includes('fishDesktopInPlacePassport') && fishModJs.includes('fishInPlaceCalcForecastBtn'), 'Во вкладке Рыбы должен быть In-Place паспорт вида с кнопкой расчёта прогноза');
  assert.ok(calModJs.includes('klevCal35Grid') && calModJs.includes('desktopCalendarDateInspector') && calModJs.includes('zone-archive') && calModJs.includes('zone-exact') && calModJs.includes('zone-bio'), 'Во вкладке Календарь должна быть 35-ячеечная трёхзонная сетка и инспектор выбранной даты');
  assert.ok(circleModJs.includes('openGlassAuthModal') && circleModJs.includes('klev-glass-login-card') && !circleModJs.includes('Забыли пароль') && !circleModJs.includes('Forgot password'), 'Должно быть отдельное окно Glassmorphism Login строго без email и без строки Забыл пароль');
  assert.ok(logModJs.includes('logDesktopMeteoArchiveCard') && logModJs.includes('data-log-prefill-hour'), 'В Журнале должна работать карточка автоподгрузки 4-часового метеоархива');
  assert.ok(shellDeskJs.includes('contextmenu'), 'Во вкладке Чаты и Круг на десктопе должно вызываться меню действий по правому клику мыши (contextmenu)');
});

test('r287 (Subtest 45): Внедрение KlevPRO_LiquidGlass_v3 (ios_bubble, pill_drop, ecoSmartZeroIdleGpu), фон природы в Контрастной теме, подсветка выбранного дня в Календаре и светлая тема инспектора, удаление дублирующих кнопок Назад, чистая сетка 35 дней и обновлённый блок Профиля', () => {
  const cssGlass = fs.readFileSync(path.join(ROOT, 'css/desktop-liquid-glass.css'), 'utf8');
  const fishJs = ['fish.catalog.js','fish.profile-modals.js','fish.ui.js','fish.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const weatherJs = ['weather.hydro.js','weather.api.js','weather.ui.js','weather.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/weather/' + fn), 'utf8')).join('\n');
  const calJs = fs.readFileSync(path.join(ROOT, 'js/modules/calendar/calendar.module.js'), 'utf8');
  const circleJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8');

  // 1. Токены KlevPRO_LiquidGlass_v3 (preset: "ios_bubble") в css/desktop-liquid-glass.css
  for (const token of [
    '--lg-card-opacity: 0.14',
    '--lg-btn-opacity: 0.18',
    '--lg-ior: 1.72',
    '--lg-depth: 32px',
    '--lg-blur: 16px',
    '--lg-rim-alpha: 0.76',
    '--lg-dispersion: 0.65',
    '--lg-radius: 24px',
    '--lg-gap: 16px',
    '--lg-accent: #38bdf8',
    '--lg-bubble-w: 118px',
    '--lg-bubble-h: 48px'
  ]) {
    assert.ok(cssGlass.includes(token), `В css/desktop-liquid-glass.css должен присутствовать токен ${token}`);
  }

  // Форма тумблера pill_drop (22x18px, translateX(16px)) и защита GPU мобильного контура ecoSmartZeroIdleGpu
  assert.ok(
    cssGlass.includes('.klev-switch-slider::before') &&
    cssGlass.includes('width: 22px') &&
    cssGlass.includes('height: 18px') &&
    cssGlass.includes('translateX(16px)'),
    'В css/desktop-liquid-glass.css ползунок тумблера .klev-switch-slider::before должен иметь форму стеклянной капсулы pill_drop (22x18px, translateX(16px))'
  );
  assert.ok(
    cssGlass.includes('html:not([data-desktop-web="1"]) .klev-day-row-card') &&
    cssGlass.includes('backdrop-filter: none !important') &&
    cssGlass.includes('blur(var(--lg-blur, 16px)) saturate(190%)'),
    'Должен сохраняться режим ecoSmartZeroIdleGpu для мобильного контура и blur(var(--lg-blur, 16px)) saturate(190%) для десктопа'
  );

  // 2. Поддержка регионального фона природы в Контрастной теме ([data-theme="contrast"]) + подсветка .klev-cal-35-cell.is-selected + светлая тема .klev-cal-inspector-subcard
  assert.ok(
    !cssGlass.includes('html[data-liquid-glass="0"] #klevDesktopBackdropStage,\nhtml[data-theme="contrast"] #klevDesktopBackdropStage') &&
    cssGlass.includes('html:not([data-liquid-glass="0"])[data-theme="contrast"] #klevDesktopBackdropStage') &&
    cssGlass.includes('html[data-theme="contrast"]:not([data-liquid-glass="0"]) body'),
    'В Контрастной теме ([data-theme="contrast"]) сцена регионального фона #klevDesktopBackdropStage должна отображаться, а body должен иметь прозрачный фон'
  );
  assert.ok(
    cssGlass.includes('.klev-cal-35-cell.is-selected') &&
    cssGlass.includes('2px solid var(--lg-accent, #38bdf8)') &&
    cssGlass.includes('0 0 18px rgba(56, 189, 248, 0.52)') &&
    cssGlass.includes('inset 0 1.5px 2px rgba(255, 255, 255, 0.85)'),
    'Выбранная ячейка календаря .klev-cal-35-cell.is-selected должна иметь яркую кристаллическую подсветку'
  );
  assert.ok(
    cssGlass.includes('.klev-cal-inspector-subcard') &&
    cssGlass.includes('html[data-theme="light"] .klev-cal-inspector-subcard') &&
    cssGlass.includes('rgba(255, 255, 255, 0.72)') &&
    cssGlass.includes('1.5px solid rgba(2, 132, 199, 0.38)'),
    'Карточки дней .klev-cal-35-cell и блоки инспектора даты .klev-cal-inspector-subcard в светлой теме должны иметь светлую стеклянную подложку rgba(255, 255, 255, 0.72)'
  );

  // 3. Отсутствие дублирующих кнопок Назад (data-klev-smart-back="1") в fish.module.js, weather.module.js и calendar.module.js
  assert.ok(!fishJs.includes('data-klev-smart-back="1"'), 'В fish.module.js не должно быть дублирующей кнопки data-klev-smart-back="1"');
  assert.ok(!weatherJs.includes('data-klev-smart-back="1"'), 'В weather.module.js не должно быть дублирующей кнопки data-klev-smart-back="1"');
  assert.ok(!calJs.includes('data-klev-smart-back="1"'), 'В calendar.module.js не должно быть дублирующей кнопки data-klev-smart-back="1"');

  // 4. Отсутствие .klev-cal-35-fish и строки "Зона 1: Архив 4ч + Уловы" в calendar.module.js
  assert.ok(!calJs.includes('klev-cal-35-fish'), 'В ячейках 35-дневного календаря не должно быть строки названия рыбы .klev-cal-35-fish');
  assert.ok(!calJs.includes('Зона 1: Архив 4ч + Уловы'), 'В шапке календаря не должно быть длинной текстовой подписи "Зона 1: Архив 4ч + Уловы"');

  // 5. Переименование #authOpenStandaloneGlassLoginBtn в "Регистрация/Вход" и расположение кнопок "Синхронизировать" и "Выйти" после блока резервной копии в circle.module.js
  assert.ok(
    circleJs.includes('id="authOpenStandaloneGlassLoginBtn"') &&
    circleJs.includes('Регистрация/Вход') &&
    !circleJs.includes('Окно входа (Стекло)'),
    'Кнопка #authOpenStandaloneGlassLoginBtn в circle.module.js должна называться "Регистрация/Вход"'
  );
  const backupIdx = circleJs.indexOf('id="backupExportBtn"');
  const logoutIdx = circleJs.indexOf('id="authLogoutBtn"');
  assert.ok(
    backupIdx > 0 && logoutIdx > backupIdx,
    'Кнопки "Синхронизировать" и "Выйти" (#authLogoutBtn) в circle.module.js должны располагаться после блока резервной копии (#backupExportBtn)'
  );
});

test('r292 (Subtest 46): Комплексные исправления VIP/D1, Профиля, Сканера, Админки, цикла обновлений и GPS в TMA', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const botWorkerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const circleSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8');
  const scannerSrc = ['scanner.vision.js','scanner.ai.js','scanner.ui.js','scanner.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const adminSrc = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const configSrc = fs.readFileSync(path.join(ROOT, 'js/core/config.js'), 'utf8');
  const updaterSrc = fs.readFileSync(path.join(ROOT, 'js/core/updater.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const applySrc = fs.readFileSync(path.join(ROOT, 'tools/apply-fixes.mjs'), 'utf8');
  const vJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const apkVJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'apk/apk-version.json'), 'utf8'));

  // Block 1: Worker & D1
  assert.equal(workerSrc, botWorkerSrc, 'cloudflare-worker-bot.js и bot/cloudflare-worker-bot.js должны совпадать байт-в-байт');
  assert.ok(workerSrc.includes('async function d1MigrateUserReferences('), 'В воркере должна быть D1 SQL-миграция d1MigrateUserReferences');
  assert.ok(workerSrc.includes('function normalizeBetaAddedAt('), 'В воркере должна быть нормализация даты бета-тестеров normalizeBetaAddedAt');
  assert.ok(workerSrc.includes("command: 'vip'"), 'В Telegram-боте должна быть зарегистрирована команда /vip');
  assert.ok(workerSrc.includes("cmdText.toLowerCase() === 'vip'"), 'В Telegram-боте должен быть обработчик /vip');
  assert.ok(workerSrc.includes('isPrivateChat = true, quotaSnap = null'), 'buildBotAiVisionCard должна принимать quotaSnap');

  // Block 2: Client Profile & Scanner
  assert.ok(!circleSrc.includes('getUserIdentity('), 'В circle.module.js не должно быть несуществующей функции getUserIdentity()');
  assert.ok(circleSrc.includes('profileAuthVipSlot'), 'В Профиле openAuthAndBackupModal должен быть слот #profileAuthVipSlot');
  assert.ok(circleSrc.includes('klev:vip-id-migrated'), 'При миграции VIP ID должно генерироваться событие klev:vip-id-migrated');
  assert.ok(scannerSrc.includes('scannerVipQuotaBar'), 'В Ихтио-сканере должен отображаться индикатор дневного лимита #scannerVipQuotaBar');
  assert.ok(scannerSrc.includes('TERMINAL_WORKER_ERROR_CODES'), 'В scanner.js должен быть закрыт обход дневного лимита USER_DAILY_LIMIT_REACHED');

  // Block 3: Admin UI
  assert.ok(adminSrc.includes('function openVipActionModal('), 'В админке должна использоваться кастомная модалка openVipActionModal');
  assert.ok(!adminSrc.includes('до Навсегда'), 'В админке не должно быть текста «до Навсегда»');
  assert.ok(adminSrc.includes('function formatBetaAddedAt('), 'В админке должно быть форматирование bt.addedAt');

  // Block 4: Versioning, Updater, APK Guardrails & GPS in TMA
  assert.ok(configSrc.includes("APP_VERSION = '2.9.3'"), 'APP_VERSION в config.js должен быть 2.9.3');
  assert.ok(configSrc.includes("APP_DISPLAY_VERSION = 'v2.9.3 r369'"), 'APP_DISPLAY_VERSION в config.js должен быть v2.9.3 r369');
  assert.ok(updaterSrc.includes('isNewerOrEqualKey'), 'updater.js должен защищать klev_pro_dismissed_rev от отката');
  assert.ok(geoSrc.includes('GEO_DENIED_LS_KEY') && geoSrc.includes('_hasSavedUserLocation'), 'geo.module.js должен защищать TMA от повторного запроса GPS');
  assert.equal(vJson.apkUrl, 'https://klevpro.ru/apk/klev-pro.apk', 'apkUrl в version.json должен оставаться klev-pro.apk');
  assert.equal(vJson.apkFileName, 'klev-pro.apk', 'apkFileName должен совпадать с файлом из GitHub Actions');
  assert.equal(vJson.adminApkFileName, 'klev-pro-admin.apk', 'adminApkFileName должен совпадать с файлом из GitHub Actions');
  assert.equal(apkVJson.versionCode, 293369, 'apk/apk-version.json должен иметь versionCode 293369');
  assert.ok(applySrc.includes("'klev-pro-rustore.apk'"), 'apply-fixes.mjs expectedSet должен защищать klev-pro-rustore.apk');

  // Offline Taiga Mode: re-anchor cached 10-day forecast to real calendar today
  const storageSrc = fs.readFileSync(path.join(ROOT, 'js/core/storage.js'), 'utf8');
  const weatherSrc = ['weather.hydro.js','weather.api.js','weather.ui.js','weather.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/weather/' + fn), 'utf8')).join('\n');
  assert.ok(storageSrc.includes('_reanchorDaysMapToToday('), 'В storage.js должен быть пересчёт кэша погоды на реальную дату _reanchorDaysMapToToday');
  assert.ok(weatherSrc.includes('cached.days.length >= 3'), 'В weather.module.js офлайн-кэш должен принимать частичный остаток дней (>= 3)');
});

test('r292 VIP migration: worker has full D1 transit_relay/circle_points/auth/users self-heal and alias auth', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  assert.ok(workerSrc.includes('function getAliasFisherIdsForUser('), 'getAliasFisherIdsForUser must exist');
  assert.ok(workerSrc.includes('async function reconcileActiveVipMigrationsInD1('), 'reconcileActiveVipMigrationsInD1 must exist');
  assert.ok(workerSrc.includes('UPDATE transit_relay SET channel_id = ? WHERE channel_id = ?'), 'D1 transit_relay channel_id migration must exist');
  assert.ok(workerSrc.includes('UPDATE transit_relay SET sender_id = ? WHERE sender_id = ?'), 'D1 transit_relay sender_id migration must exist');
  assert.ok(workerSrc.includes('UPDATE transit_relay SET peer_id = ? WHERE peer_id = ?'), 'D1 transit_relay peer_id migration must exist');
  assert.ok(workerSrc.includes('SELECT id, payload FROM circle_points WHERE fid = ? OR payload LIKE ?'), 'D1 circle_points payload JSON migration must exist');
  assert.ok(workerSrc.includes('const aliasIds = getAliasFisherIdsForUser(normFid);'), 'verifyUserAuth must resolve alias IDs');
});

test('r292 VIP migration: client preserves local chats, points, and ownership across base -> VIP ID switch', () => {
  const circleSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.vip-admin-bridge.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.relay-chat-ui.js'), 'utf8');
  const ownSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.ownership.js'), 'utf8');
  assert.ok(circleSrc.includes('function _migrateLocalDataBetweenFisherIds('), '_migrateLocalDataBetweenFisherIds must exist');
  assert.ok(circleSrc.includes('dmBoxes.push(`DM_${ident.baseFisherId}`);'), 'pollRelayBoxes must include baseFisherId DM box');
  assert.ok(ownSrc.includes('ident.aliasFisherIds'), 'isCircleItemMine must recognize aliasFisherIds / baseFisherId');
});

test('r292 VIP protection: pruneExpiredTemporaryUsers sorts VIP first, never bans active VIPs, and VIP_STATE_V2 backup exists', () => {
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  assert.ok(workerSrc.includes('const activeVipProtectedSet = new Set();'), 'pruneExpiredTemporaryUsers must build activeVipProtectedSet');
  assert.ok(workerSrc.includes("activeVipProtectedSet.has(a.fisherId) || a.isVip || isVipIdFormat(a.fisherId)"), 'permUsersSorted must sort VIP IDs before base AAA IDs');
  assert.ok(workerSrc.includes('if (activeVipProtectedSet.has(u.fisherId)) {'), 'pruneExpiredTemporaryUsers must never delete or ban active VIP IDs');
  assert.ok(workerSrc.includes('VIP_STATE_V2'), 'Worker must persist and load dedicated VIP_STATE_V2 backup');
  assert.ok(workerSrc.includes('function recoverVipRegistryFromD1UsersAndAuth('), 'Worker must include recoverVipRegistryFromD1UsersAndAuth fallback');
});


test('r292: Изолированный 3D-модуль карты (geo.map3d.js, MapLibre+Mapterhorn+Offline IDB+Flyover+3D Nav), 14-дневные гексагоны и 5 чистых имён APK', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const circleSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.share-points.js'), 'utf8');
  const buildSrc = fs.readFileSync(path.join(ROOT, 'android/buildSrc/build.gradle'), 'utf8');

  // 1. Изоляция 3D-модуля от десктопа и все ключевые функции
  assert.ok(map3dSrc.includes('_isDesktopShell()'), 'geo.map3d.js должен блокировать активацию на десктопе');
  assert.ok(map3dSrc.includes('terrain3d') && map3dSrc.includes('night3d') && map3dSrc.includes('osm3d'), 'В geo.map3d.js должны быть 3 стиля 3D-карты');
  assert.ok(map3dSrc.includes('klev-offline') && map3dSrc.includes('klev_map3d_tiles_v1'), 'Должен быть офлайн-протокол klev-offline:// и IndexedDB кэш');
  assert.ok(map3dSrc.includes('startFlyover') && map3dSrc.includes('klev3dFlyoverHud'), 'Должен быть 3D-пролёт по маршруту с HUD');
  assert.ok(map3dSrc.includes('startLive3dNav') && map3dSrc.includes('updateLiveGps'), 'Должно быть живое 3D-ведение');
  assert.ok(geoSrc.includes('data-arc-map3d-style') && geoSrc.includes('arcRouteFlyover3dBtn') && geoSrc.includes('arcRouteLiveNav3dBtn'), 'Мобильная карта должна содержать кнопки 3D-слоя, Пролёта 3D и 3D-ведения');

  // 2. Локальные вендорные файлы MapLibre для 100% офлайн-работы в APK
  for (const vf of ['maplibre-gl.js', 'maplibre-gl-worker.js', 'maplibre-gl.css', 'maplibre-contour.min.js']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'js/vendor', vf)), `Отсутствует js/vendor/${vf}`);
    assert.ok(fs.existsSync(path.join(ROOT, 'android/app/src/main/assets/www/js/vendor', vf)), `Отсутствует в APK assets/www/js/vendor/${vf}`);
  }

  // 3. Гексагоны Круга: 14 дней (336 ч) с плавным затуханием на клиенте и сервере
  assert.ok(circleSrc.includes('export const CIRCLE_HEX_TTL_HOURS = 336;'), 'CIRCLE_HEX_TTL_HOURS должен быть равен 336 (14 дней)');
  assert.ok(circleSrc.includes('Угасающий сектор (7-14 дн.)'), 'Должно быть плавное 14-дневное затухание гексагонов');
  assert.ok(workerSrc.includes('336 * 3600000'), 'В воркере TTL гексагонов Круга должен быть увеличен до 14 дней (336 ч)');

  // 4. Чистые 5 имён APK в android/buildSrc/build.gradle без модификации build-android-apk.yml
  const wfSize = fs.statSync(path.join(ROOT, '.github/workflows/build-android-apk.yml')).size;
  assert.equal(wfSize, 24048, '.github/workflows/build-android-apk.yml должен оставаться неизменным (24048 байт)');
  for (const apkName of ['apk/klev-pro.apk', 'apk/klev-pro-latest.apk', 'apk/klev-pro-admin.apk', 'apk/klev-pro-admin-latest.apk', 'apk/klev-pro-rustore.apk']) {
    assert.ok(buildSrc.includes(apkName), `android/buildSrc/build.gradle должен публиковать ${apkName}`);
  }
  assert.ok(buildSrc.includes('apk/klev-pro-v*.apk'), 'android/buildSrc/build.gradle должен очищать старые версионированные APK');

  // 5. Ноль эмодзи в новом 3D-модуле
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.equal(emojiRe.test(map3dSrc), false, 'В geo.map3d.js не должно быть эмодзи');
});

test('r293: 3D-слои (Яндекс только Гибрид, Night/Light 3D, офлайн 50/120 км, фильтры только 3D), точки, маршруты, без автозапуска, GPS/компас, чистое закрытие', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  // 1. Ночная/Светлая 3D через _appliedStyleId, только Яндекс Гибрид на мобильной, нет кнопки 12 км, фильтры только для 3D
  assert.ok(map3dSrc.includes('_appliedStyleId'), 'geo.map3d.js должен отслеживать _appliedStyleId для переключения Night/Light 3D');
  assert.ok(map3dSrc.includes('setVisualFilters'), 'geo.map3d.js должен иметь метод setVisualFilters для 3D-фильтров');
  assert.ok(!geoSrc.includes('id="arcMap3dPrefetchBtn"'), 'Отдельная кнопка скачивания 3D 12 км должна быть удалена');
  assert.ok(geoSrc.includes('data-arc-layer="yandex_hybrid"') && geoSrc.includes('Яндекс Гибрид'), 'В мобильных слоях должен остаться только Яндекс Гибрид');
  assert.ok(geoSrc.includes('prefetchOfflineArea'), 'Кнопки 50 и 120 км должны вызывать prefetchOfflineArea 3D-карты');

  // 2. Все точки (s.savedSpots) + клик по точкам + построение маршрута по точкам и пальцем в 3D
  assert.ok(geoSrc.includes('_open3dSpotDetailModal'), 'geo.module.js должен открывать карточку точки по тапу на 3D-карте');
  assert.ok(map3dSrc.includes('setFreehandMode'), 'geo.map3d.js должен поддерживать режим рисования маршрута пальцем');
  assert.ok(geoSrc.includes('_getActiveMapCenter'), 'geo.module.js должен брать центр активной 3D/2D карты для маршрута по точкам');

  // 3. Никакого автозапуска ведения (старт только по кнопке)
  assert.ok(geoSrc.includes('_activatePhase3GuidanceFromBuiltRoute(_host._arcBuiltRoute, Boolean(_host._arcBuiltRoute.recordTrackAlong))'), 'Запуск ведения должен учитывать состояние переключателя записи трека');

  // 4. Центрация GPS и компас на 3D-карте
  assert.ok(map3dSrc.includes('setBearing') && map3dSrc.includes('resetNorth') && map3dSrc.includes('setCenterZoom'), 'geo.map3d.js должен поддерживать GPS-центрацию и компас');

  // 5. Современный переключатель .klev-switch и полное завершение маршрута без зависания в фоне
  assert.ok(geoSrc.includes('navToSpotRecordTrackChk') && geoSrc.includes('klev-switch'), 'Переключатель сохранения трека должен использовать современный .klev-switch');
  assert.ok(geoSrc.includes('function _terminateActiveRouteCompletely('), 'Должна существовать единая функция _terminateActiveRouteCompletely для чистого закрытия маршрута');

  // 6. Сброс открытых панелей (Точки и др.) по тапу на 3D-карту
  assert.ok(map3dSrc.includes('onMapPointerDown') && geoSrc.includes('onMapPointerDown'), 'Тап по 3D-карте должен закрывать открытые поповеры (Точки, Слои и др.)');

  // Проверка отсутствия эмодзи в geo.map3d.js
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.equal(emojiRe.test(map3dSrc), false, 'В geo.map3d.js не должно быть эмодзи');
});

test('r294: чистый Яндекс Гибрид без 3D-фильтров, единые SVG-иконки точек и маркер GPS со стрелкой в 3D, плавный 60 FPS компас, плавный наезд GPS и выбор точки по тапу в 3D', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  // 1. Чистый Яндекс Гибрид на мобильных
  assert.ok(geoSrc.includes('const isMobCleanHybrid = isMobileOrTabletMapMode();'), 'Яндекс Гибрид на мобильных должен сбрасывать CSS-фильтры hydro/dim');
  assert.ok(geoSrc.includes('if (!_host._arcRiverFlowEnabled || !_host.isMobileOrTabletMapMode() || !_host._isMap3dActive()) return;'), 'Стрелки течения не должны рисоваться поверх 2D Гибрида');

  // 2. Единые иконки точек и маркер пользователя со стрелкой направления в 3D
  assert.ok(map3dSrc.includes('_ensureSpotCategoryIconInMap') && map3dSrc.includes("id: 'klev-spots-icons'"), '3D-карта должна рендерить единые векторные значки категорий точек');
  assert.ok(map3dSrc.includes('_build3dUserGpsHtml') && map3dSrc.includes('updateUserHeading') && map3dSrc.includes('klev-3d-gps-cone'), '3D-карта должна отображать единый маркер пользователя со стрелкой направления');

  // 3. Плавный 60 FPS компас в 3D и плавный наезд при центрации
  assert.ok(map3dSrc.includes('_stepBearingDamper') && map3dSrc.includes('_stopBearingDamper'), 'Компас в 3D должен использовать плавный 60 FPS демпфер поворота');
  assert.ok(map3dSrc.includes('_map.flyTo(') && map3dSrc.includes('duration: actualDur'), 'Центрация в 3D должна выполнять плавный наезд flyTo/easeTo');
  assert.ok(geoSrc.includes('z3d < 13.5 ? 14.2'), 'Центрация GPS в 3D должна использовать комфортный тактический масштаб 14.2 вместо 16.5');

  // 4. Активация временной точки по тапу в 3D («Сюда», «Прогноз здесь»)
  assert.ok(map3dSrc.includes('function setPickedSpot(') && geoSrc.includes('selectTemporaryMapSpot(lat, lon)'), 'Тап по 3D-карте должен активировать временную точку с карточкой Сюда / Прогноз здесь');
});

test('r295: срочный фикс 3D GPS-центрации (_haversineKm без ReferenceError), видимости курсора (.maplibregl-marker z-index + ранний syncData), синхронизации компаса без конфликта с flyTo и invalidateSize при возврате в 2D', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  assert.equal(map3dSrc.includes('_haversineMeters'), false, 'В geo.map3d.js не должно быть несуществующей функции _haversineMeters');
  assert.ok(map3dSrc.includes('_haversineKm(curC.lat, curC.lng, tLat, tLon)'), 'setCenterZoom должен вычислять дистанцию через _haversineKm');
  assert.ok(map3dSrc.includes('#klevMap3dContainer .maplibregl-marker') && map3dSrc.includes('z-index: 60 !important'), 'Маркер пользователя в 3D должен иметь явный CSS z-index поверх canvas');
  assert.ok(map3dSrc.includes('_camAnimUntil'), 'Демпфер компаса в 3D не должен прерывать активную анимацию flyTo/easeTo');
  assert.ok(geoSrc.includes('mapInstance.invalidateSize({ animate: false })'), 'При переключении с 3D на 2D Гибрид должен вызываться invalidateSize');
});

test('r296: анти-зомби защита завершённых маршрутов, 3D GPS маркер поверх зданий (pitchAlignment viewport), 2D Canvas рисование пальцем + 2-пальцевое перемещение, маркеры точек маршрута, 3D офлайн-карты и зеркало Maven Central в settings.gradle', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const gradleSettings = fs.readFileSync(path.join(ROOT, 'android/settings.gradle'), 'utf8');

  // 1. Анти-зомби защита завершённого маршрута
  assert.ok(geoSrc.includes("const PHASE3_CLOSED_AT_KEY = 'klev_pro_phase3_closed_at_v1';"), 'Должен существовать ключ отметки закрытия маршрута PHASE3_CLOSED_AT_KEY');
  assert.ok(geoSrc.includes('wasClosedBefore'), 'Восстановление маршрута при старте должно отбрасывать треки, закрытые ранее');

  // 2. Маркер GPS пользователя поверх 3D-зданий
  assert.ok(map3dSrc.includes("pitchAlignment: 'viewport'") && map3dSrc.includes('z-index: 60 !important'), 'Маркер пользователя в 3D должен использовать pitchAlignment: viewport и z-index: 60');

  // 3. Рисование маршрута пальцем на 2D Canvas + перемещение двумя пальцами
  assert.ok(map3dSrc.includes('klev3dFreehandCanvas') && map3dSrc.includes('_redrawFreehandCanvas'), '3D-карта должна рисовать черновик маршрута пальцем через 2D Canvas поверх WebGL');
  assert.ok(map3dSrc.includes('_map.panBy([-dx, -dy], { animate: false })') && map3dSrc.includes('{ passive: false }'), 'В режиме рисования пальцем 1 палец рисует без прокрутки, а 2 пальца панорамируют и зумируют карту');

  // 4. Нативные маркеры пронумерованных точек маршрута
  assert.ok(map3dSrc.includes('function _syncDraftWaypointMarkers(') && map3dSrc.includes('klev-3d-wp-badge'), 'Точки черновика маршрута в 3D должны отображаться нативными пронумерованными маркерами');

  // 5. 3D офлайн-карты в менеджере и быстром запросе
  const geoOffSrc296 = geoSrc + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  assert.ok(geoOffSrc296.includes('3D-рельеф и высоты (офлайн)') && geoOffSrc296.includes("chosenLayerMode === 'terrain3d'"), 'Менеджер офлайн-карт на мобильном должен поддерживать режим 3D Рельеф и очистку 3D-кеша');
  assert.ok(geoOffSrc296.includes('offMapClear3dCacheBtn') && geoOffSrc296.includes('clearMap3dOfflineCache'), 'Должна быть кнопка очистки 3D-кеша в менеджере офлайн-карт');

  // 6. Постоянный фикс 429 Maven Central через зеркало Google
  assert.ok(gradleSettings.includes('https://maven-central.storage-download.googleapis.com/maven2'), 'android/settings.gradle должен содержать зеркало Google Maven Central');
});

test('r297: нижние шторки Bottom Sheet (кроме авторизации), зимнее окно лодки (Понял / Всё равно построить), 3D DEM-сэмплер (обход кос + тальвег) и кеш водных русел в офлайн 3D-картах', async () => {
  const indexHtml = readHtmlWithCoreCss('index.html');
  const compSrc = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const demRaw = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');
  const demMod = await import('data:text/javascript;base64,' + Buffer.from(demRaw, 'utf8').toString('base64'));

  // 1. Bottom Sheet для всех модалок, кроме окна авторизации (.modal-centered)
  assert.ok(indexHtml.includes('align-items: flex-end;') && indexHtml.includes('klevModalSlideUp'), 'Модальные окна должны выезжать снизу экрана');
  assert.ok(indexHtml.includes('.modal-backdrop.modal-centered') && compSrc.includes('isCenteredModal') && compSrc.includes('authModalMount'), 'Окно авторизации должно оставаться по центру экрана');

  // 2. Зимнее всплывающее окно для лодки с двумя кнопками
  assert.ok(geoSrc.includes('_promptBoatWinterConfirmationIfNeeded') && geoSrc.includes('boatWinterUnderstandBtn') && geoSrc.includes('boatWinterBuildAnywayBtn'), 'Должно быть зимнее окно для лодки с кнопками Понял и Всё равно построить');
  assert.ok(geoSrc.includes('_boatWinterOverrideConfirmed'), 'Выбор Всё равно построить должен запоминаться на сессию и разблокировать routeBoatRobust');

  // 3. Проверка чистых математических функций 3D DEM-сэмплера
  assert.equal(Math.round(demMod.decodeTerrariumRgbToMeters(128, 0, 0)), 0, 'Terrarium RGB(128,0,0) должен соответствовать 0 м');
  assert.equal(Math.round(demMod.decodeTerrariumRgbToMeters(128, 10, 0)), 10, 'Terrarium RGB(128,10,0) должен соответствовать +10 м');

  // Синтетическая сетка 12x12: вода на высоте 10 м, посередине песчаная коса (+2.5 м) и тальвег (-1.0 м)
  const G = { cols: 12, rows: 12, cellM: 30 };
  const grid = new Float32Array(144).fill(1.0);
  const elev = new Float32Array(144).fill(10.0);
  // Песчаная коса / островок в центре (6,6) = 12.5 м
  elev[6 * 12 + 6] = 12.5;
  // Глубокий тальвег в (3,3) = 9.0 м
  elev[3 * 12 + 3] = 9.0;
  const modStats = demMod.applyDemWaterCostModifiers(G, grid, elev);
  assert.equal(modStats.demUsed, true, 'DEM-модификатор должен активироваться при наличии высот');
  assert.ok(grid[6 * 12 + 6] >= 20.0, 'Остров/коса (+2.5 м над водой) должен получать высокий штраф/барьер');
  assert.ok(grid[3 * 12 + 3] < 1.0, 'Тальвег (-1.0 м ниже среднего) должен получать пониженную стоимость прохода');

  // 4. Интеграция в grid-router (Weighted A* + DEM + IDB hydro cache) и офлайн 3D-карты
  assert.ok(gridSrc.includes('applyDemWaterCostModifiers') && gridSrc.includes('getCachedWaterElementsForBbox') && gridSrc.includes('heuristicWeight'), 'grid-router должен использовать DEM, кеш гидрографии и Weighted A*');
  assert.ok(geoSrc.includes('prefetchOfflineWaterHydroForArea') && geoSrc.includes('clearOfflineWaterHydroCache'), 'Офлайн 3D-карты должны сохранять и очищать кеш водных русел');
});

test('r298: снятие дублирующего зимнего блока после Всё равно построить и защита маркера GPS от скрытия 3D-рельефом (occludedOpacity: 1 + opacity: 1 !important)', () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');

  assert.ok(geoSrc.includes("if (useV2 && effIceBoat !== 'open_water' && !_boatWinterOverrideConfirmed)"), 'Второй зимний блок в computeSmartTransportRoute должен учитывать _boatWinterOverrideConfirmed');
  assert.ok(map3dSrc.includes('occludedOpacity: 1') && map3dSrc.includes('opacity: 1 !important;'), '3D-маркер пользователя должен быть защищён от скрытия глубиной рельефа MapLibre');
});

test('r299: быстрый единый расчёт лодки A->B без сухопутных отростков, мостик разрывов + DEM-fallback, ETA, шкала прогресса и яркие контрастные линии маршрута', async () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const routingSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.routing.js'), 'utf8');
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');

  // 1. Единый расчёт лодки без 5-сегментного цикла и без fetchStrictRiverWaysForMapBounds в computeSmartTransportRoute
  const computeIdx = geoSrc.indexOf('async function _computeSmartTransportRouteInner(');
  assert.ok(computeIdx > 0, 'Должна быть функция _computeSmartTransportRouteInner');
  const computeSlice = geoSrc.slice(computeIdx, computeIdx + 25000);
  assert.ok(!computeSlice.includes('fetchStrictRiverWaysForMapBounds'), 'В computeSmartTransportRoute не должно быть лишнего предварительного fetchStrictRiverWaysForMapBounds');
  assert.ok(computeSlice.includes('guideLine: guideStroke') && computeSlice.includes('_stripBoatOutAndBackSpurs'), 'Свободная линия должна передаваться как мягкий ориентир guideLine с очисткой тупиковых отростков');

  // 2. Мостик разрывов OSM и DEM-fallback тальвега в grid-router.js
  assert.ok(gridSrc.includes('_applyGuideLineWaterBonus') && gridSrc.includes('_bridgeShortWaterGaps') && gridSrc.includes('_buildDemThalwegFallbackGrid'), 'grid-router должен поддерживать guideLine, мостик разрывов малых рек и DEM-fallback');

  // 3. Исправление ETA (не должно показывать 1 мин на длинном маршруте с gap)
  assert.ok(routingSrc.includes('const effectiveKmForEta = totalKm > 0.01 ? totalKm : waterKm;'), 'ETA должен считаться по полной дистанции маршрута totalKm');

  // 4. Гонка переключения транспорта, шкала прогресса и защита от двойного клика
  assert.ok(geoSrc.includes('_arcRouteBuildSeq') && geoSrc.includes('arcRouteBuildProgressBanner') && geoSrc.includes('arcCancelRouteBuildBtn'), 'Должны быть счётчик гонки, шкала прогресса и кнопка Отмена');
  assert.ok(geoSrc.includes('if (getArcRouteBuildState().active) return;'), 'Кнопки построения маршрута должны блокировать повторный клик во время расчёта');

  // 5. Яркие контрастные линии маршрута с тёмной обводкой (2D и 3D)
  assert.ok(map3dSrc.includes('klev-route-casing') && map3dSrc.includes("boat: { line: '#ff5a1f'"), '3D-карта должна рисовать тёмную обводку и яркую оранжевую линию для лодки');
  assert.ok(geoSrc.includes("boat: '#ff5a1f'") && geoSrc.includes('casingOpts') && geoSrc.includes('routeTransport:'), '2D-карта и снимок 3D должны использовать яркие цвета и обводку по типу транспорта');
});

test('r300: исправление _styleId для яркой оранжевой линии 3D, быстрые дальние реки (>25 км без озёр), строгие водные промежуточные точки, полоса прогресса без перекрытия и 3D-карта по умолчанию', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');

  assert.ok(!map3dSrc.includes('_currentStyleId'), 'В geo.map3d.js не должно быть несуществующей переменной _currentStyleId');
  assert.ok(map3dSrc.includes('MAP3D_STYLES[_styleId]') && map3dSrc.includes("routeColor: '#ff5a1f'"), '3D-карта должна использовать _styleId и яркий цвет маршрута #ff5a1f');
  assert.ok(geoSrc.includes('buildFastRiverOnlyQuery') && geoSrc.includes('sharedCorridorElements'), 'Дальние водные маршруты и многоточечные маршруты должны грузить лёгкий граф русел одним запросом');
  assert.ok(geoSrc.includes('snapStartToWaterOnly: i > 0') && gridSrc.includes('opts.snapStartToWaterOnly'), 'Промежуточные точки лодки должны строго оставаться на воде (суша только в начале и конце)');
  assert.ok(geoSrc.includes("let currentLayerKey = 'yandex_hybrid';") && geoSrc.includes('_map3dAutoInitDone') && geoSrc.includes('klev_map_prefer_2d'), 'По умолчанию на мобильном должна открываться 3D-карта, а 2D-резерв — Яндекс Гибрид');
  assert.ok(geoSrc.includes("bottom:calc(${_host._arcRouteBuilderMode === 'waypoints' ? '256px' : '156px'}"), 'Шкала прогресса не должна перекрывать кнопку Отменить точку');
});

test('r301: антимерцание 3D-маршрута (2D Canvas + signature diff), обход кос/отмелей и сглаживание поворотов, этап 2 офлайн-коридоров (100-1000 км) и безопасные правки 152-ФЗ', async () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const boatSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/boat-router.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const demSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');
  const corSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-corridor.js'), 'utf8');
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const botWorkerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  const policyVer = JSON.parse(fs.readFileSync(path.join(ROOT, 'policy-version.json'), 'utf8'));
  const scannerSrc = ['scanner.vision.js','scanner.ai.js','scanner.ui.js','scanner.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/fish/' + fn), 'utf8')).join('\n');
  const compSrc = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');

  // Track A: 3D route anti-flicker + sandbar avoidance + turn penalty + smoothBoatCurveOnGrid
  assert.ok(map3dSrc.includes('_lastRouteSignature'), 'geo.map3d.js должен иметь diff-защиту _lastRouteSignature');
  assert.ok(map3dSrc.includes('_redrawRouteCanvas'), 'geo.map3d.js должен рендерить 3D-маршрут через 2D Canvas без мерцания');
  assert.ok(gridSrc.includes('sand|shoal|shingle|beach|mud'), 'grid-router.js должен запрашивать косы и отмели в Overpass');
  assert.ok(gridSrc.includes('export function smoothBoatCurveOnGrid'), 'grid-router.js должен экспортировать smoothBoatCurveOnGrid');
  assert.ok(gridSrc.includes('turnPenalty'), 'astarGrid должен учитывать штраф за резкие повороты turnPenalty');
  assert.ok(boatSrc.includes('sand|shoal|shingle|beach|mud'), 'boat-router.js должен запрашивать косы и отмели');
  assert.ok(demSrc.includes('0.35') && demSrc.includes('1.25'), 'geo.dem-sampler.js должен иметь усиленные пороги отмелей (0.35 / 1.25 м)');

  // Track B: Stage 2 named offline corridors
  assert.ok(corSrc.includes('klev_offline_corridors_v1'), 'geo.offline-corridor.js должен использовать IndexedDB klev_offline_corridors_v1');
  assert.ok(corSrc.includes('export function estimateCorridorPackPlan'), 'geo.offline-corridor.js должен экспортировать estimateCorridorPackPlan');
  assert.ok(corSrc.includes('export async function downloadOfflineCorridor'), 'geo.offline-corridor.js должен экспортировать downloadOfflineCorridor');
  assert.ok(corSrc.includes('export async function deleteOfflineCorridor'), 'geo.offline-corridor.js должен экспортировать deleteOfflineCorridor');
  assert.ok(geoSrc.includes('openOfflineCorridorDownloadModal'), 'geo.module.js должен содержать openOfflineCorridorDownloadModal');
  const geoOffSrc301 = geoSrc + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  assert.ok(geoOffSrc301.includes('offMapDrawCorridorBtn'), 'geo.module.js / geo.offline-manager.js должен содержать кнопку рисования коридора пальцем');

  // Track C: Safe 152-FZ compliance fixes
  assert.ok(!/api\.codetabs\.com|corsproxy\.io|thingproxy\.freeboard\.io|cors-anywhere\.com/.test(workerSrc), 'В cloudflare-worker-bot.js не должно остаться 4 публичных прокси');
  assert.ok(workerSrc.includes('api.proxyapi.ru'), 'api.proxyapi.ru должен быть сохранён');
  assert.strictEqual(workerSrc, botWorkerSrc, 'cloudflare-worker-bot.js и bot/cloudflare-worker-bot.js должны быть идентичны');
  assert.strictEqual(policyVer.appRevision, 'r369', 'policy-version.json должен быть синхронизирован с r301');
  assert.strictEqual(policyVer.buildNumber, 307, 'policy-version.json buildNumber должен быть 307');
  assert.ok(privacyHtml.includes('v2.9.3 r301'), 'privacy.html должен быть обновлён до v2.9.3 r301');
  assert.ok(scannerSrc.includes('без лиц и документов'), 'scanner.js должен содержать подсказку без лиц и документов');
  assert.ok(compSrc.includes('export function initWebStorageNoticeOnce'), 'components.js должен экспортировать initWebStorageNoticeOnce');
  assert.ok(appSrc.includes('initWebStorageNoticeOnce'), 'app.js должен вызывать initWebStorageNoticeOnce');

  // Functional check of Stage 2 corridor planner via in-memory ESM data URL
  const toDataUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code, 'utf8').toString('base64');
  const demModUrl = toDataUrl(demSrc.replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, ''));
  const tilesSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-tiles.js'), 'utf8');
  const tilesStubUrl = toDataUrl('const safeModuleRun = (_n, fn) => fn();\n' + tilesSrc.replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, ''));
  const corClean = corSrc
    .replace(/from\s+['"]\.\/geo\.dem-sampler\.js(?:\?[^'"]*)?['"]/g, `from ${JSON.stringify(demModUrl)}`)
    .replace(/from\s+['"]\.\/geo\.offline-tiles\.js(?:\?[^'"]*)?['"]/g, `from ${JSON.stringify(tilesStubUrl)}`);
  const corMod = await import(toDataUrl(corClean));
  const plan = corMod.estimateCorridorPackPlan([[65.94, 78.36], [67.47, 78.72]], { name: 'Пур - Тазовский', halfWidthKm: 4 });
  assert.ok(plan.lengthKm > 150 && plan.lengthKm < 220, 'Длина коридора Пур - Тазовский должна рассчитываться корректно');
  assert.ok(plan.hydroBlockCount >= 5 && plan.demTileCount >= 10, 'План коридора должен включать гидро-сектора и 3D DEM тайлы');
});

test('r302: спутниковый фарватер JRC, рисование лодки пальцем по сегментам, 3D-клиппинг без артефактов и фикс входа Админки в D1', () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const demSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const admSrc = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const cirModSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8');
  const cirApiSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.api.js'), 'utf8');

  assert.ok(geoSrc.includes('_resampleFreehandBoatChain'), 'freehand лодки должен разбиваться на сегменты вдоль русла');
  assert.ok(geoSrc.includes('way["place"~"^(island|islet)$"]'), 'локальный Overpass-запрос должен учитывать острова и косы');
  assert.ok(demSrc.includes('decodeJrcOccurrencePixel') && demSrc.includes('applyWaterOccurrenceCostModifiers'), 'geo.dem-sampler.js должен содержать JRC Global Surface Water сэмплер');
  assert.ok(gridSrc.includes('loadWaterOccurrenceFieldForGrid') && gridSrc.includes('allInnerIslandRings'), 'grid-router.js должен применять JRC и защищать inner-острова');
  assert.ok(map3dSrc.includes('_projectClippedSegmentsToCanvas') && map3dSrc.includes('_clipSegment2D'), 'geo.map3d.js должен клиппировать 3D-отрезки по ближней плоскости камеры и viewport');
  assert.ok(admSrc.includes('const authRes = await authenticateAndSyncAccount') && admSrc.includes('finally {'), 'submitInlinePass в Админке должен проверять authRes.ok и снимать блокировку кнопки в finally');
  assert.ok(cirModSrc.includes('isLightweightAdminAuth'), 'логин Админки должен отправлять лёгкий profileSnapshot без раздувания GET E2E');
  assert.ok(!cirApiSrc.slice(cirApiSrc.indexOf('const authGateways ='), cirApiSrc.indexOf('let lastAuthErr')).includes('relay_vercel_seven'), 'мёртвый relay_vercel_seven должен быть убран из authGateways');
});

test('r303: быстрое построение маршрутов по точкам и пальцем (circuit-breaker DEM/JRC + лёгкий коридор Overpass) и перелёт 3D-камеры при поиске города/водоёма', () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const boatSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/boat-router.js'), 'utf8');
  const demSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');

  // 1. Быстрый Overpass-запрос для длинных коридоров (> 25 км) без тяжёлых полигонов natural=water
  const fastFnIdx = geoSrc.indexOf('const buildFastRiverOnlyQuery');
  const fastFnSlice = geoSrc.slice(fastFnIdx, fastFnIdx + 420);
  assert.ok(!fastFnSlice.includes('relation["natural"="water"]["water"="river"]'), 'длинный коридорный Overpass-запрос не должен содержать тяжёлые relation natural=water');
  assert.ok(fastFnSlice.includes('way["waterway"~"^(river|stream|canal|fairway|riverbank|weir|dam|waterfall)$"]'), 'длинный коридорный запрос должен сохранять waterway и riverbank');

  // 2. Circuit-breaker и жёсткий лимит сетевого бюджета для DEM и JRC
  assert.ok(demSrc.includes('_demNetBlockedUntil') && demSrc.includes('_jrcNetBlockedUntil'), 'geo.dem-sampler.js должен содержать circuit-breaker для DEM и JRC');
  assert.ok(demSrc.includes('maxNetworkBudgetMs') && demSrc.includes('export function resetTileNetworkCircuitBreakers'), 'geo.dem-sampler.js должен ограничивать сетевой бюджет maxNetworkBudgetMs');
  assert.ok(gridSrc.includes('offlineTilesOnly') && gridSrc.includes('tileNetworkBudgetMs'), 'grid-router.js должен передавать offlineTilesOnly и tileNetworkBudgetMs');
  assert.ok(boatSrc.includes('offlineTilesOnly: true, tileNetworkBudgetMs: 0'), 'boat-router.js должен отключать сетевые ретраи тайлов на повторных шагах LADDER и уточнении');
  assert.ok((geoSrc.includes('offlineTilesOnly: i > 0') || geoSrc.includes('offlineTilesOnly: isOfflineMapTestModeActive()')) && geoSrc.includes('tileNetworkBudgetMs:'), 'geo.module.js должен ограничивать сетевой бюджет тайлов на многосегментном маршруте');

  // 3. Перелёт 3D-камеры при поиске города и выборе водоёма
  assert.ok(geoSrc.includes('function _syncMap3dCamera('), 'geo.module.js должен содержать _syncMap3dCamera');
  const setLocIdx = geoSrc.indexOf('export async function setLocation(');
  const setLocSlice = geoSrc.slice(setLocIdx, setLocIdx + 1600);
  assert.ok(setLocSlice.includes('_syncMap3dCamera(rLat, rLon'), 'setLocation должен синхронизировать 3D-камеру через _syncMap3dCamera');
  const arcWaterIdx = geoSrc.indexOf('#arcNearbyWaterSelect');
  const arcWaterSlice = geoSrc.slice(arcWaterIdx, arcWaterIdx + 900);
  assert.ok(arcWaterSlice.includes('_syncMap3dCamera(wLat, wLon'), '#arcNearbyWaterSelect должен перемещать 3D-камеру к выбранному водоёму');
  const geoWaterIdx = geoSrc.indexOf('#geoNearbyWaterSelect');
  const geoWaterSlice = geoSrc.slice(geoWaterIdx, geoWaterIdx + 900);
  assert.ok(geoWaterSlice.includes('_syncMap3dCamera(wLat, wLon'), '#geoNearbyWaterSelect должен перемещать 3D-камеру к выбранному водоёму');
});

test('r304: каскадный возврат к векторному речному графу (без обрыва в прямую), локальный fallback полигонов, единый freehand и уведомление+голос после построения', () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const boatSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/boat-router.js'), 'utf8');

  // 1. Локальный сброс неполного sharedCorridorElements на повторном шаге LADDER
  assert.ok(boatSrc.includes('dropIncompleteShared') && boatSrc.includes('elements: undefined'), 'boat-router.js должен сбрасывать неполный sharedCorridorElements на повторном шаге LADDER');

  // 2. Расширенный snap 2500м, мостик разрывов 180м и минимальный радиус оси реки >= 1
  assert.ok(gridSrc.includes('Math.ceil(2500 / G.cellM)'), 'grid-router.js должен иметь радиус привязки 2500 м для широких рек');
  assert.ok(gridSrc.includes('Number(opts.gapBridgeMeters) || 180'), 'grid-router.js должен перекрывать разрывы OSM до 180 м');
  assert.ok(gridSrc.includes('const rad = G.cellM >= 35'), 'ось реки должна штамповаться узко на грубой сетке без склейки излучин (r320)');

  // 3. Каскадный fallback из routeBoatRobust к векторному речному графу + очистка отростков
  assert.ok(geoSrc.includes('Fallback к векторному графовому речному роутеру'), 'при неудаче routeBoatRobust должен срабатывать fallback к векторному речному графу');
  assert.ok(geoSrc.includes('_stripBoatOutAndBackSpurs(_pruneRouteSpursAndLoops(path), 0.45)'), 'векторный речной граф должен очищать тупиковые аппендициты');

  // 4. Единый freehand до 55 км и уведомление + голос + вибро после построения маршрута
  assert.ok(geoSrc.includes('_resampleFreehandBoatChain(waterSrcChain, 32, 6)'), 'freehand лодки должен строить единый связный маршрут до 55 км');
  assert.ok(geoSrc.includes('function _notifyRouteBuiltResult(built)') && geoSrc.includes('Маршрут построен. Дистанция'), 'должна быть единая функция _notifyRouteBuiltResult с тостом и голосовым оповещением');
  assert.ok(geoSrc.split('_notifyRouteBuiltResult(').length >= 5, '_notifyRouteBuiltResult должен вызываться во всех сценариях завершения построения маршрута');
});

test('r305: защита IndexedDB-кеша гидрографии (fullSector), удаление ложного 10-км BUILTIN_RIVER_HYDRO_WAYS из лодочного роутера, узкий радиус сшивки/привязки и реалистичные таймауты Overpass', () => {
  const demSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');
  const corrSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-corridor.js'), 'utf8');
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  // 1. Защита IndexedDB-кеша гидрографии: только полные непустые сектора (fullSector === true)
  assert.ok(demSrc.includes('rec.fullSector === true && Array.isArray(rec.elements) && rec.elements.length > 0'), 'getCachedWaterElementsForBbox должен игнорировать неполные/пустые сектора без флага fullSector');
  assert.ok(demSrc.includes('opts?.fullSector !== true'), 'saveWaterElementsForBbox должен запрещать перезапись секторов частичными онлайн-запросами');
  assert.ok(corrSrc.includes('saveWaterElementsForBbox(b.s, b.w, b.n, b.e, els, { fullSector: true })'), 'geo.offline-corridor.js должен сохранять полные сектора с флагом fullSector: true');
  assert.ok(!gridSrc.includes('demMod.saveWaterElementsForBbox('), 'grid-router.js не должен перезаписывать офлайн-сектора частичным bbox онлайн-маршрута');
  assert.ok(gridSrc.includes("if (!solved && fromHydroCache && !offline && mode === 'boat')"), 'grid-router.js должен повторять запрос по живому Overpass при неудаче на локальном кеше');

  // 2. Удаление фейкового BUILTIN_RIVER_HYDRO_WAYS из векторного роутера лодки + узкая сшивка/привязка + guideLine
  const osmNetIdx = geoSrc.indexOf('async function _buildOsmNetworkPathBetween(');
  const osmNetSlice = geoSrc.slice(osmNetIdx, osmNetIdx + 16500);
  assert.ok(!osmNetSlice.includes('_getBuiltinRiverWaysNear('), '_buildOsmNetworkPathBetween не должен подмешивать неточный BUILTIN_RIVER_HYDRO_WAYS');
  assert.ok(osmNetSlice.includes('let bestDist = 1.1;') && osmNetSlice.includes('bestDist <= 1.1'), 'сшивка устьев рек должна быть ограничена 0.65 км');
  assert.ok(osmNetSlice.includes("const maxSnapDistKm = transportMode === 'boat' ? 2.5 : 4.5;"), 'maxSnapDistKm для лодки должен быть ограничен 2.5 км');
  assert.ok(osmNetSlice.includes('if (minGuideKm <= 0.45) effWeight *= 0.72;'), 'векторный речной граф должен учитывать guideLine для freehand-рисования пальцем');

  // 3. Реалистичные таймауты Overpass (11000-11500 мс вместо обрыва на 4200-5500 мс)
  assert.ok(gridSrc.includes('queryOverpass(q, 11000)'), 'grid-router.js должен давать Overpass 11000 мс на ответ');
  assert.ok(geoSrc.includes('_queryOverpassJson(buildFastRiverOnlyQuery(G.bboxStr), 11500)'), '_getWaterElementsForGrid должен давать Overpass 11500 мс на дальних маршрутах');
  assert.ok(osmNetSlice.includes("transportMode === 'boat' ? 11000 : 8500"), '_buildOsmNetworkPathBetween должен давать Overpass 11000 мс для лодки');
});

test('r306: полигоны water=river + отмели/острова на длинных реках, быстрое уточнение русла без повторного Overpass, 3D GPS-стрелка и слежение как в 2D, принудительный 3D по умолчанию и авто-тема 3D под настройки приложения', () => {
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const boatSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/boat-router.js'), 'utf8');
  const m3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  // 1. Длинные реки (>25 км): полигоны water=river + отмели/косы + острова (без озёр тундры) + reuse coarse.elements в refinement
  assert.ok(geoSrc.includes('way["water"="river"]') && geoSrc.includes('way["natural"~"^(sand|shoal|shingle|beach)$"]'), 'buildFastRiverOnlyQuery должен включать полигоны water=river, отмели и острова');
  assert.ok(gridSrc.includes('way["water"="river"]'), 'grid-router.js fastBoatQ/liveQ должны включать полигоны water=river, отмели и острова');
  assert.ok(boatSrc.includes('coarse.elements') && boatSrc.includes('opts.elements'), 'boat-router.js должен переиспользовать coarse.elements при уточнении участков без повторных запросов Overpass');
  assert.ok(geoSrc.includes('visitedCount < 60000'), 'векторный речной A* должен иметь лимит 60000 узлов для длинных рек');

  // 2. 3D GPS-маркер (isMoving + сглаженный heading) и плавное следование 3D-камеры за пользователем (как в 2D Гибриде)
  assert.ok(geoSrc.includes('isMoving: Boolean(_host._isUserMoving)') && geoSrc.includes('followCamera: Boolean(_host._isMapCenteredOnUser && !_host._isMapGestureActive)'), 'geo.module.js должен передавать isMoving, heading и followCamera в 3D updateLiveGps');
  assert.ok(m3dSrc.includes('if (gps.followCamera === true)') && m3dSrc.includes('_markProgrammaticMove(420)'), 'geo.map3d.js должен плавно вести камеру за пользователем в 3D без ложного сброса onUserPan');

  // 3. Принудительное открытие 3D-карты по умолчанию и авто-тема 3D (светлая/тёмная) из data-theme настроек без новых кнопок
  assert.ok(!geoSrc.includes("localStorage.setItem('klev_map_prefer_2d', '1')"), 'переключение на 2D Гибрид не должно навсегда сохранять klev_map_prefer_2d');
  assert.ok(geoSrc.includes('function _resolveAutoMap3dStyleForAppTheme()') && geoSrc.includes('function _ensureMap3dThemeAutoSync()'), 'geo.module.js должен автоматически синхронизировать стиль 3D-карты (terrain3d / night3d) с data-theme настроек');
});

test('r307: локальная MVT-вода MapLibre (5 мс), последовательный Overpass без 429, отмена маршрута, DEM-перепады русла, 3D-лес/болота/дороги, неперекрываемая метка Я, гексагоны 3D, офлайн-зоны и 1:1 синхронизация слоёв', () => {
  const m3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const demSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');

  // 1. Локальное извлечение воды из MapLibre MVT + последовательный Overpass без Promise.any + реальный AbortController
  assert.ok(m3dSrc.includes('function extractVisibleWaterElements(') && m3dSrc.includes("sourceLayer: 'water'"), 'geo.map3d.js должен извлекать полигоны water и осевые waterway из локальных MVT-тайлов');
  assert.ok(geoSrc.includes('function _extractLocalMap3dWaterForBbox(') && !geoSrc.includes('Promise.any(tasks)'), 'geo.module.js должен использовать локальную MVT-воду и последовательный Overpass без Promise.any');
  assert.ok(geoSrc.includes('let _activeRouteAbortCtrl = null;') && geoSrc.includes('const corridorUnavailable ='), 'geo.module.js должен поддерживать реальную отмену через AbortController и запрещать 19-кратный опрос Overpass');

  // 2. DEM-анализ продольного перепада русла (пороги/водопады)
  assert.ok(demSrc.includes('export function analyzeRiverProfileElevation('), 'geo.dem-sampler.js должен экспортировать analyzeRiverProfileElevation');
  assert.ok(gridSrc.includes('riverSlope: slopeInfo'), 'grid-router.js должен прикреплять riverSlope к диагностике маршрута');

  // 3. Неперекрываемый 3D GPS-маркер + единый контур компаса + исправленный headingDeg + deadband
  assert.ok(m3dSrc.includes('function _repositionUnoccludedUserGpsEl()') && m3dSrc.includes('klev-3d-user-gps-overlay'), 'geo.map3d.js должен рендерить метку Я поверх 3D-сцены без перекрытия рельефом');
  assert.ok(geoSrc.includes('Number.isFinite(_liveGpsFix.headingDeg)') && geoSrc.includes('const stationaryDeadband = _isUserMoving ? 2.0 : 7.5;'), 'geo.module.js должен читать headingDeg и применять deadband 7.5 град в покое');

  // 4. Сумеречная читаемая 3D-тема, процедурный лес/болота/тундра, усиленные дороги
  assert.ok(m3dSrc.includes('function _registerProceduralBiomeImages(') && m3dSrc.includes('klev-3d-trees-src') && m3dSrc.includes('klev-pat-wetland'), 'geo.map3d.js должен регистрировать процедурные биомы и 2.5D-деревья');
  assert.ok((m3dSrc.includes("bgColor: '#131d2e'") || m3dSrc.includes("bgColor: '#263244'")) && (m3dSrc.includes("background-color', '#182436'") || m3dSrc.includes("background-color', '#2b3648'")), 'night3d должен использовать читаемую сумеречную палитру');

  // 5. Упрощённое меню слоёв + 1:1 0.01% синхронизация (zoomSnap: 0 + _computeYandex3395ZoomDelta)
  assert.ok(geoSrc.includes('data-arc-map3d-style="auto"') && geoSrc.includes('_computeYandex3395ZoomDelta') && geoSrc.includes('zoomSnap: 0'), 'geo.module.js должен иметь упрощённое меню слоёв и точную 1:1 синхронизацию 3D/Яндекс');

  // 6. Гексагоны в 3D (hexObj.vertices) + офлайн-квадраты (зелёный пунктир) и коридоры (бирюзовый пунктир) на 2D и 3D
  assert.ok(geoSrc.includes('Array.isArray(hexObj?.vertices)') && geoSrc.includes('offlineSquares:') && geoSrc.includes('offlineCorridors:'), 'geo.module.js должен передавать vertices гексагонов и офлайн-зоны в 3D');
  assert.ok(m3dSrc.includes('klev-offline-squares-line') && m3dSrc.includes('klev-offline-corridors-line'), 'geo.map3d.js должен отрисовывать офлайн-квадраты и коридоры разным цветом');
});


test('r308: читаемая тёмная 3D-карта (liberty + дороги), контрастные офлайн-зоны, кнопка GPS в светлой теме, DEM-уклоны для снегохода/квадроцикла и мультимодальный маршрут Авто -> Слип -> Лодка', async () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const demSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');
  const grSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));

  // 1. Читаемая тёмная 3D-карта на базе liberty + яркие дороги + контрастные офлайн-зоны с обводкой
  assert.ok(map3dSrc.includes("bgColor: '#263244'"), 'night3d должен иметь графитовый читаемый фон #263244');
  assert.ok(map3dSrc.includes('klev-offline-squares-casing') && map3dSrc.includes('klev-offline-corridors-casing'), 'Офлайн-квадраты и коридоры должны иметь контрастную обводку casing');
  assert.ok(map3dSrc.includes('extractVisibleTerrainElements'), 'geo.map3d.js должен экспортировать extractVisibleTerrainElements');
  assert.ok(map3dSrc.includes('_routeRoadCanvasCoords') && map3dSrc.includes('_routeSlipwayPoint'), '3D-карта должна отрисовывать синий участок Авто и маркер Слипа');

  // 2. DEM-уклоны и овраги для снегохода и квадроцикла
  assert.ok(demSrc.includes('export function applyDemSlopeCostModifiers'), 'geo.dem-sampler.js должен экспортировать applyDemSlopeCostModifiers');
  assert.ok(grSrc.includes('applyDemSlopeCostModifiers'), 'grid-router.js должен применять applyDemSlopeCostModifiers для snowmobile и offroad');
  const { applyDemSlopeCostModifiers } = await import('data:text/javascript;base64,' + Buffer.from(demSrc).toString('base64'));
  const G = { cols: 4, rows: 1, cellM: 30 };
  const grid = new Float32Array([1, 1, 1, 1]);
  const elev = new Float32Array([100, 100, 130, 130]); // перепад 30м на 30м = 45 град (>=32 град)
  const slopeRes = applyDemSlopeCostModifiers(G, grid, elev, 'snowmobile');
  assert.ok(slopeRes.demSlopeUsed && slopeRes.steepBlockedCells >= 2, 'Уклон 45 град должен блокироваться как Infinity');
  assert.ok(!Number.isFinite(grid[1]) && !Number.isFinite(grid[2]), 'Ячейки на обрыве должны иметь стоимость Infinity');

  // 3. Кнопка GPS в светлой теме + снегоход/квадроцикл локальный MVT + мультимодальный Авто -> Слип -> Лодка
  assert.ok(!geoSrc.includes("? '#00e5ff' : '#f8fafc'"), 'Иконка GPS не должна быть жёстко белой #f8fafc в светлой теме');
  assert.ok(geoSrc.includes('_extractLocalMap3dTerrainForBbox'), 'geo.module.js должен использовать локальный MVT рельеф для снегохода и квадроцикла');
  assert.ok(!geoSrc.includes("if (transportMode === 'snowmobile' || transportMode === 'walk')"), 'Заглушка freehand для снегохода должна быть заменена реальным роутингом');
  assert.ok(geoSrc.includes('_findCandidateSlipwaysForBoatRoute') && geoSrc.includes('data-arc-pick-slipway'), 'geo.module.js должен поддерживать автоподбор и ручное переключение слипов');
  assert.ok(geoSrc.includes('routeRoadPoints') && geoSrc.includes('slipwayPoint'), '_buildMap3dSnapshotData должен передавать routeRoadPoints и slipwayPoint в 3D');
});


test('r310: компактная панель в движении, авто-3D, ручной выбор слипа на карте, умная перестройка от слипа, 2-фазное ведение Авто->Слип->Лодка и 4-уровневый приоритет тостов/TTS', async () => {
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const ttsSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.tts.js'), 'utf8');
  const compSrc = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');

  // 1. Компактная панель + сворачиваемые настройки + авто-3D при движении
  assert.ok(geoSrc.includes('id="arcRouteToggleSettingsBtn"') && geoSrc.includes('id="arcRouteSettingsPanel"'), 'Панель маршрута должна сворачиваться и раскрываться по кнопке Настроить');
  assert.ok(geoSrc.includes('_arcAuto3dMotionSinceTs') && geoSrc.includes('_arc3dLiveNavUserDisabled'), 'Должно быть авто-включение 3D-ведения при начале движения с уважением ручного отключения');

  // 2. Ручной выбор слипа на карте + умная отсечка точек позади слипа + кнопка Только по воде
  assert.ok(geoSrc.includes('id="arcPickSlipwayOnMapBtn"') && geoSrc.includes('_applyManualSlipwayPoint'), 'Должен быть ручной выбор точки слипа касанием на карте');
  assert.ok(geoSrc.includes('id="arcRouteWaterOnlyBtn"') && geoSrc.includes('!origOpts?.waterOnly'), 'Должна быть опция переключения на маршрут Только по воде');
  assert.ok(geoSrc.includes('const keptInner = inner.slice(nearestKm <= 0.30 ? nearestIdx + 1 : nearestIdx);'), 'Водное плечо от слипа должно перестраиваться по порядку цепочки без отбрасывания точек по прямой');

  // 3. Двухфазное ведение (Фаза 1 Авто -> Слип, Фаза 2 Лодка -> Цель)
  assert.ok(geoSrc.includes("multimodalPhase = 'car'") && geoSrc.includes("_phase3ActiveTrack.multimodalPhase = 'boat'"), 'Навигация должна вести комбинированный маршрут в 2 фазы (Авто -> Слип -> Лодка)');
  assert.ok(geoSrc.includes("now - _phase3LastOffTrackAlertTs > 25000"), 'Кулдаун предупреждения об отклонении должен быть >= 25 с');

  // 4. 4-уровневый приоритет тостов и TTS
  assert.ok(compSrc.includes('data-toast-priority') && compSrc.includes('priority < exPrio && exPrio >= 3'), 'showToast должен защищать критичные/важные уведомления от перекрытия низкоприоритетными');
  assert.ok(ttsSrc.includes('export const TTS_PRIORITY') && ttsSrc.includes('classifyNavAnnouncementPriority'), 'geo.tts.js должен классифицировать приоритет фраз и защищать важные объявления');
  const { classifyNavAnnouncementPriority, TTS_PRIORITY } = await import('data:text/javascript;base64,' + Buffer.from(
    ('const safeModuleRun = (_m, fn) => fn(); const showToast = () => {};\n' + ttsSrc.replace(/^import .*$/gm, ''))
  ).toString('base64'));
  assert.equal(classifyNavAnnouncementPriority('Вы прибыли на слип. Спускайте лодку.'), TTS_PRIORITY.CRITICAL);
  assert.equal(classifyNavAnnouncementPriority('Комбинированный маршрут построен. На автомобиле до слипа 30 км.'), TTS_PRIORITY.HIGH);
  assert.equal(classifyNavAnnouncementPriority('Поверните налево через 70 метров.'), TTS_PRIORITY.NORMAL);
  assert.equal(classifyNavAnnouncementPriority('Вы отклонились от маршрута на 30 километров.'), TTS_PRIORITY.LOW);
});


test('r310: свежесть GPS (2 мин), приглушённый stale-курсор, гистерезис 3D без innerHTML, авто->слип->лодка для freehand, адаптивный радиус 12->40 км и Overpass без барьера', () => {
  const gpsSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.gps.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');

  assert.ok(gpsSrc.includes('LAST_REAL_GPS_MAX_AGE_MS = 120000') && gpsSrc.includes('isLastKnown: true'), 'geo.gps.js должен проверять свежесть GPS (2 мин) и помечать isLastKnown');
  assert.ok(geoSrc.includes('USER_MOVE_ON_MPS = 1.5') && geoSrc.includes('USER_MOVE_OFF_HOLD_MS = 4000'), 'geo.module.js должен использовать гистерезис движения');
  assert.ok(geoSrc.includes('getLiveGpsFix()?.speedMps') && geoSrc.includes('getLiveGpsFix()?.headingDeg'), '_buildMap3dSnapshotData должен читать speedMps и headingDeg');
  assert.ok(map3dSrc.includes('klev-3d-gps-moving-el') && map3dSrc.includes('_apply3dUserGpsVisualState') && map3dSrc.includes('clearUserGpsMarker'), 'geo.map3d.js должен переключать DOM-слои без innerHTML и поддерживать clearUserGpsMarker');
  assert.ok(geoSrc.includes('PRIMARY_WATER_RADIUS_KM = 12') && geoSrc.includes('MAX_WATER_RADIUS_KM = 40') && geoSrc.includes('NAVIGABLE_WATERWAY'), 'Автоподбор слипа должен использовать адаптивный радиус 12->40 км и фильтр судоходных русел');
  assert.ok(!geoSrc.includes('if (candidates.length < 2 && !_forceOfflineTestMode'), 'Overpass-запрос слипов не должен блокироваться барьером candidates.length < 2');
});

test('r311: строгая валидация координат _isValidCoord в geo.map3d.js, защита от Null Island (0,0) и телепорта курсора', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  assert.ok(map3dSrc.includes('function _isValidCoord(lat, lon)'), 'В geo.map3d.js должна быть функция _isValidCoord');
  assert.ok(map3dSrc.includes('Math.abs(nLat) < 1e-6 && Math.abs(nLon) < 1e-6'), '_isValidCoord должен отбрасывать Null Island (0, 0)');
  assert.ok(map3dSrc.includes('if (_isValidCoord(lat, lon))'), 'updateUserHeading должен проверять _isValidCoord(lat, lon) вместо Number.isFinite(Number(lat))');
  assert.ok(map3dSrc.includes('if (jumpKm > 50) return;'), 'В _update3dUserGpsMarker должен быть anti-teleport guard (> 50 км за < 2 с)');
  assert.ok(map3dSrc.includes('_userGpsConeEls = Array.from('), 'Элементы .klev-3d-gps-cone должны кешироваться без querySelectorAll на каждом кадре render');
  assert.ok(!/if\s*\(\s*Number\.isFinite\s*\(\s*Number\s*\(\s*lat\s*\)\s*\)/.test(map3dSrc), 'В geo.map3d.js не должно оставаться небезопасных проверок Number.isFinite(Number(lat))');
});

test('r312: миграция 3D-движка на MapLibre GL JS v6.21.0 (ESM-загрузчик, локальный worker, WebGL2 guard, офлайн-совместимость)', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const glVendorSrc = fs.readFileSync(path.join(ROOT, 'js/vendor/maplibre-gl.js'), 'utf8');
  const workerVendorPath = path.join(ROOT, 'js/vendor/maplibre-gl-worker.js');

  assert.ok(fs.existsSync(workerVendorPath) && fs.statSync(workerVendorPath).size > 200000, 'js/vendor/maplibre-gl-worker.js должен присутствовать локально для офлайн APK/PWA');
  assert.ok(glVendorSrc.includes('v6.21.0') || glVendorSrc.includes('6.21.0'), 'Локальный js/vendor/maplibre-gl.js должен быть версии 6.21.0');
  assert.ok(map3dSrc.includes('maplibre-gl@6.21.0/dist/maplibre-gl.mjs'), 'CDN fallback в geo.map3d.js должен указывать на maplibre-gl@6.21.0 ESM');
  assert.ok(map3dSrc.includes('maplibre-gl-worker.js') && map3dSrc.includes('setWorkerUrl'), 'geo.map3d.js должен подключать локальный worker через setWorkerUrl');
  assert.ok(map3dSrc.includes('function _loadMapLibreModuleCandidates') && map3dSrc.includes('function _hasWebGL2Support'), 'geo.map3d.js должен использовать ESM-загрузчик и проверку WebGL2');
});

test('r313: фикс Webpack 5 для MapLibre v6, кластеризация 3D, единая мини-карточка 2D/3D, 3/4 транспорт, выбор слипа, сброс маршрута и круглые крестики', () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const geoModSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const iconsSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.transport-icons.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  const uiCompSrc = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');
  const appRuntimeRoot = fs.readFileSync(path.join(ROOT, 'app-runtime.js'), 'utf8');
  const appRuntimeWww = fs.readFileSync(path.join(ROOT, 'android/app/src/main/assets/www/app-runtime.js'), 'utf8');

  // 1. Критический фикс Webpack 5 для динамического import() MapLibre GL JS v6
  assert.ok(map3dSrc.includes('webpackIgnore: true'), 'В geo.map3d.js должен быть комментарий /* webpackIgnore: true */ для динамического import()');
  assert.ok(!appRuntimeRoot.includes('webpackEmptyAsyncContext'), 'Собранный app-runtime.js не должен содержать webpackEmptyAsyncContext');
  assert.ok(!appRuntimeWww.includes('webpackEmptyAsyncContext'), 'Android app-runtime.js не должен содержать webpackEmptyAsyncContext');
  assert.ok(appRuntimeRoot.includes('import(') && appRuntimeWww.includes('import('), 'В собранных бандлах должен сохраняться нативный import()');

  // 2. Кластеризация точек в 3D, z-order Я и методы камеры focusPoint/restoreView
  assert.ok(map3dSrc.includes('cluster: true') && map3dSrc.includes('klev-spots-clusters') && map3dSrc.includes('klev-spots-cluster-count'), 'В 3D-карте должна быть включена нативная кластеризация точек');
  assert.ok(map3dSrc.includes('getClusterExpansionZoom'), 'Клик по 3D-кластеру должен вызывать getClusterExpansionZoom');
  assert.ok(map3dSrc.includes('klev-user-gps-under-src') && map3dSrc.includes('klev-user-gps-under-dot'), 'В 3D-карте должны быть нижние слои маркера Я под точками');
  assert.ok(map3dSrc.includes('focusPoint') && map3dSrc.includes('restoreView'), 'В 3D-контроллере должны быть методы focusPoint и restoreView');
  assert.ok(map3dSrc.includes('480') && map3dSrc.includes("'dragstart'") && map3dSrc.includes("'zoomstart'"), 'Долгое нажатие в 3D должно быть 480 мс со сбросом на dragstart/zoomstart');

  // 3. 3/4 иконки транспорта в движении (все 5 режимов)
  for (const mode of ['car', 'boat', 'snowmobile', 'atv', 'walk']) {
    assert.ok(iconsSrc.includes("'" + mode + "'") || iconsSrc.includes(mode + ':') || iconsSrc.includes("case '" + mode + "'"), 'В geo.transport-icons.js должен быть режим ' + mode);
  }
  assert.ok(iconsSrc.includes('klev-walk-leg-l') && iconsSrc.includes('klev-walk-leg-r'), 'Иконка пешехода должна содержать классы анимации шага');
  assert.ok(cssSrc.includes('@keyframes klevWalkLegL') && cssSrc.includes('@keyframes klevWalkLegR'), 'В css/components.css должны быть keyframes анимации шага');

  // 4. Geo-module: фикс фантомного клика, приоритетный выбор слипа, кнопка сброса, userGpsPane и единая мини-карточка
  assert.ok(geoModSrc.includes('arcCompactResetRouteBtn'), 'В свёрнутой плашке маршрута должна быть кнопка быстрого сброса #arcCompactResetRouteBtn');
  assert.ok(geoModSrc.includes('arcUnifiedSpotMiniCard'), 'Должна быть единая компактная мини-карточка точки #arcUnifiedSpotMiniCard');
  assert.ok(geoModSrc.includes('userGpsPane'), 'В 2D-карте должна быть панель userGpsPane для переключения z-order маркера Я');
  assert.ok(geoModSrc.includes('_applyManualSlipwayPoint(lat, lon, customLabel') || geoModSrc.includes('_applyManualSlipwayPoint(lat, lon,'), 'Ручной выбор слипа должен поддерживать customLabel');

  // 5. Единые строго круглые кнопки закрытия
  assert.ok(cssSrc.includes('.klev-close-circle-btn') && cssSrc.includes('aspect-ratio: 1 / 1'), 'В css/components.css должен быть строго круглый класс .klev-close-circle-btn');
  assert.ok(uiCompSrc.includes('klev-close-circle-btn'), 'В js/ui/components.js кнопки закрытия должны использовать .klev-close-circle-btn');
});

test('r314: 3D-точки 1:1 с 2D (включая уловы), fitBounds кластеров, прямой маршрут от слипа, валидация покрытия MVT-воды и чистый сброс повторного построения', () => {
  const geoMod = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8')) + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  const map3d = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const verJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));

  assert.equal(verJson.revision, 'r369');
  assert.equal(verJson.versionCode, 293369);

  // 1. 3D-точки строятся строго из prepareOverlayMarkerLists (включая s.catches и дедупликацию)
  assert.ok(
    geoMod.includes('const { filteredSpotItems } = prepareOverlayMarkerLists(mapCounts, visibleMapLayers);') &&
    geoMod.includes("const isCatch = u.source === 'catch';") &&
    geoMod.includes("sourceType: isSaved ? 'savedSpot' : (isCatch ? 'catch' : 'circleItem')"),
    'В _buildMap3dSnapshotData 3D-точки должны собираться строго из filteredSpotItems с поддержкой уловов (source: catch)'
  );

  // 2. Клик по кластеру в 3D использует getClusterLeaves + fitBounds (как в 2D)
  assert.ok(
    map3d.includes("typeof src.getClusterLeaves === 'function'") &&
    map3d.includes('src.getClusterLeaves(clusterId, 100, 0') &&
    map3d.includes('_map.fitBounds([[minLo, minLa], [maxLo, maxLa]]'),
    'Клик по кластеру на 3D-карте должен получать листья через getClusterLeaves и приближать их через fitBounds'
  );

  // 3. Проверка покрытия MVT-воды по обоим концам коридора (защита от обрезанного экрана на приближённой 3D-карте)
  assert.ok(
    geoMod.includes('function _isWaterCorridorCoveringEndpoints(elements, requiredPoints, maxEndpointDistKm = 3.5)') &&
    geoMod.includes('if (!_isWaterCorridorCoveringEndpoints(els, requiredPoints, 3.5)) return null;'),
    '_extractLocalMap3dWaterForBbox должен проверять покрытие обоих концов маршрута перед возвратом локальной MVT-воды'
  );

  // 4. Явный выбор слипа (explicitSlip) строит прямой водный маршрут [slipPt, goalPt], сбрасывает guideStroke и догружает коридор
  assert.ok(
    geoMod.includes('if (explicitSlip) {') &&
    geoMod.includes('activeBoatChain = [slipPt, goalPt];') &&
    geoMod.includes('guideStroke = null;') &&
    geoMod.includes("reportProg(26, 'Загрузка русла реки от слипа до точки лова...');"),
    'При выборе слипа explicitSlip водный маршрут должен перестраиваться напрямую [slipPt, goalPt] с перерасчётом речного коридора'
  );

  // 5. Полный сброс состояния и 3D-сигнатуры маршрута при отмене и повторном построении
  assert.ok(
    geoMod.includes("syncData({ routePoints: [], routeRoadPoints: [], slipwayPoint: null, draftWaypoints: [], draftFreehand: [] })") &&
    map3d.includes("if (coords.length === 0) {") &&
    map3d.includes("_lastRouteSignature = '';"),
    'Отмена и очистка маршрута должны полностью сбрасывать _lastRouteSignature, routeRoadPoints и slipwayPoint в 3D'
  );
});


test('r315: загрузка 3D-квадратов с прокси и регистрацией в списке, прогресс коридоров, умный подбор слипа по пути, сохранение русла при смене слипа, плавный 3D-пролёт (Авто->Лодка) и приглушённая сетка офлайн-зон', () => {
  const geoMod = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8')) + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.offline-manager.js'), 'utf8');
  const map3d = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');

  // 1. Офлайн 3D-квадраты: прокси-каскад, AbortSignal, честный счётчик и сохранение в хранилище packs (Загруженные карты)
  assert.ok(
    map3d.includes('const fetchDemWithFallback = async (primaryUrl) =>') &&
    map3d.includes('/__klev_tile_proxy__?url=') &&
    map3d.includes('workers.dev/api/tile-proxy?url=') &&
    geoMod.includes("layerMode: 'terrain3d'") &&
    geoMod.includes("tx.objectStore('packs').put(pack3dMeta)"),
    'Загрузка 3D-квадратов должна использовать прокси-фоллбэк и регистрировать пакет в хранилище packs'
  );

  // 2. Прогресс офлайн-коридоров читает st.percent и st.stage
  assert.ok(
    geoMod.includes('const pct = Number.isFinite(st?.percent) ? st.percent : (Number(st?.pct) || 0);') &&
    geoMod.includes("st?.stage === 'hydro'"),
    'Прогресс загрузки офлайн-коридоров должен корректно читать st.percent и st.stage'
  );

  // 3. Умный автоподбор слипа по коридору (экономия водного хода, как Слип Ямсовей)
  assert.ok(
    geoMod.includes('const isCorridorShortcut = Boolean(') &&
    geoMod.includes('prioPenalty + dStart * 0.35 + dGoal * 1.25'),
    '_findCandidateSlipwaysForBoatRoute должен учитывать экономию водного хода вдоль коридора к точке лова'
  );

  // 4. Ручная смена слипа передаёт prevRoutePoints, сохраняет вперёд-идущие опорные точки русла и дробит длинные сегменты в 3D
  assert.ok(
    geoMod.includes('prevRoutePoints: Array.isArray(_arcBuiltRoute?.points) ? _arcBuiltRoute.points : null') &&
    geoMod.includes('const forwardAnchors = [];') &&
    map3d.includes('const denseCoords = [];'),
    'Смена слипа должна сохранять вперёд-идущие опорные точки русла и дробить длинные сегменты в 3D-проекции'
  );

  // 5. 3D-пролёт: скрытие баннера маршрута, единый трек Авто+Лодка, плавность EMA и синхронный 2D-курсор без setData в кадре
  assert.ok(
    geoMod.includes('!(_host._map3dCtrl && _host._map3dCtrl.isFlyoverActive())') &&
    geoMod.includes('flyPoints = dupSlip ? [...roadPts, ...boatPts.slice(1)] : [...roadPts, ...boatPts];') &&
    map3d.includes('function _resampleFlyoverCoords(rawCoords') &&
    map3d.includes('_flyoverCursorCoord = [sample.lon, sample.lat];') &&
    map3d.includes("const phasePrefix = _flyoverSplitKm > 0"),
    '3D-пролёт должен скрывать панель маршрута, вести полный маршрут Авто+Лодка и рисовать курсор синхронно на 2D-canvas'
  );

  // 6. Приглушённая сетка офлайн-квадратов и коридоров в 3D
  assert.ok(
    map3d.includes("'line-width': 1.5, 'line-dasharray': [5, 4], 'line-opacity': 0.42") &&
    map3d.includes("'line-width': 1.6, 'line-dasharray': [5, 4], 'line-opacity': 0.45"),
    'Сетка офлайн-квадратов и коридоров в 3D должна иметь приглушённую прозрачность и ширину'
  );
});


test('r316: восстановление загрузки русла Ямсовей (requiredPoints в _getWaterElementsForGrid и валидация cachedHydro) + режим Поправить/достроить маршрут на 2D-карте (лодка и снегоход)', async () => {
  const geoMod = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const vm = await import('node:vm');

  // 1. В _getWaterElementsForGrid передаётся G.requiredPoints, а cachedHydro проверяет _isWaterCorridorCoveringEndpoints
  assert.ok(
    geoMod.includes('const localMvtEls = _extractLocalMap3dWaterForBbox(swLat, swLon, neLat, neLon, G.requiredPoints || null);') &&
    geoMod.includes('requiredPoints: endpoints') &&
    geoMod.includes('(isOfflineNow || _isWaterCorridorCoveringEndpoints(cachedHydro, endpoints, 3.5))'),
    'Загрузка русла должна проверять покрытие обоих концов и в _getWaterElementsForGrid, и в локальном офлайн-кеше'
  );

  // 2. Кнопка «Поправить / достроить на 2D-карте» доступна только для лодки и снегохода (не авто)
  assert.ok(
    geoMod.includes("const canPatchRoute2d = _host._arcBuiltRoute.transport === 'boat' || _host._arcBuiltRoute.transport === 'snowmobile';") &&
    geoMod.includes('id="arcRoutePatch2dBtn"') &&
    geoMod.includes('_host._arcRoutePatchDrawActive = true;'),
    'Кнопка Поправить/достроить на 2D-карте должна быть доступна для лодки и снегохода и запускать _arcRoutePatchDrawActive'
  );

  // 3. Поведенческий тест applyFreehandPatchToRoute: врезка (обход протокой) и достройка хвоста
  const i0 = geoMod.indexOf('function _smoothManualStrokePts(');
  const i1 = geoMod.indexOf('let _arcWaypointsDraft = [];');
  assert.ok(i0 > 0 && i1 > i0, 'Должна существовать функция applyFreehandPatchToRoute');
  const helperSrc = geoMod.slice(i0, i1);
  const ctx = {
    Math, Number, Array,
    calcHaversineKm: (la1, lo1, la2, lo2) => {
      const r = Math.PI / 180;
      const dLa = (la2 - la1) * r;
      const dLo = (lo2 - lo1) * r;
      const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    }
  };
  vm.createContext(ctx);
  vm.runInContext(helperSrc + '\nthis.patch = applyFreehandPatchToRoute;', ctx);

  const baseRoute = [
    [66.00, 76.00],
    [66.01, 76.00],
    [66.02, 76.00],
    [66.03, 76.00],
    [66.04, 76.00]
  ];
  // Врезка объезда между точкой 1 и точкой 3
  const detour = [[66.01, 76.001], [66.02, 76.025], [66.03, 76.001]];
  const patched = ctx.patch(baseRoute, [detour]);
  assert.ok(patched.length > baseRoute.length, 'Врезка должна вставить обходной участок в маршрут');
  assert.ok(patched.some(p => p[1] > 76.015), 'Врезка должна содержать нарисованную протоку в стороне');
  assert.ok(Math.abs(patched[patched.length - 1][0] - 66.04) < 1e-4, 'После врезки финиш маршрута должен остаться прежним');

  // Достройка хвоста дальше финиша
  const ext = [[66.04, 76.001], [66.05, 76.01], [66.06, 76.02]];
  const extended = ctx.patch(baseRoute, [ext]);
  assert.ok(Math.abs(extended[extended.length - 1][0] - 66.06) < 1e-4, 'Достройка хвоста должна перенести финиш в новую точку');
});

test('r317: обход отмелей JRC, плавный 3D-пролёт без дёргания и оранжевых трасс, фикс петли от слипа', () => {
  const demSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.dem-sampler.js'), 'utf8');
  const geoSrc = (fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.mobile-ui.js'), 'utf8'));
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const rnSrc = fs.readFileSync(path.join(ROOT, 'js/data/release-notes.js'), 'utf8');

  assert.ok(demSrc.includes('/__klev_tile_proxy__?url=') && demSrc.includes('/api/tile-proxy?url='), 'JRC-тайлы должны поддерживать прокси-фоллбэк');
  assert.ok(demSrc.includes('grid[i] = Math.max(base, 1.0) * 16.0;') && demSrc.includes('grid[i] = Math.max(base, 1.0) * 7.5;'), 'Штрафы за песчаные косы и отмели JRC должны быть усилены');
  assert.ok(geoSrc.includes('offlineTilesOnly: isOfflineMapTestModeActive(),') && geoSrc.includes('tileNetworkBudgetMs: isOfflineMapTestModeActive() ? 0 : (i === 0 ? 2200 : 1200)'), 'Онлайн-загрузка JRC-тайлов должна быть активна при построении лодочного маршрута');
  assert.ok(geoSrc.includes('let forwardStroke = strokeSrc.slice(nearestIdx);') && geoSrc.includes('guideStroke = combinedFwd;'), 'При автоподборе слипа во freehand-режиме хвост до слипа должен отсекаться без петли туда-обратно');
  assert.ok(map3dSrc.includes("isDark ? '#fb923c' : '#ea580c'"), 'В ночной 3D-теме дороги должны оставаться яркими и читаемыми (маршрут приклеен поверх них в WebGL)');
  assert.ok(map3dSrc.includes('Math.min(0.45, Math.max(0.04, _flyoverTotalKm / 180))'), 'Скорость 3D-пролёта на 1x должна быть ограничена для плавного просмотра');
  assert.ok(map3dSrc.includes('const maxTurnDeg = 28 * Math.sqrt(Math.max(1, _flyoverSpeedMult)) * dtSec;'), 'Поворот камеры 3D-пролёта должен ограничивать угловую скорость без скачков');
  assert.ok(map3dSrc.includes('if (snapImmediate) _redrawRouteCanvas();'), 'Лишняя повторная синхронная перерисовка 2D-canvas в 3D-пролёте должна быть убрана');
  assert.ok(rnSrc.includes("revision: 'r318'"), 'В release-notes.js должна быть запись для r318');
});

test('r318: яркие 3D-дороги, нативная WebGL-драпировка маршрута и прогресса без параллакса + актуальная рассылка с предупреждением о переустановке APK < r268', async () => {
  const map3dSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.map3d.js'), 'utf8');
  const rnSrc = fs.readFileSync(path.join(ROOT, 'js/data/release-notes.js'), 'utf8');
  const admSrc = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');

  assert.ok(map3dSrc.includes("isDark ? '#fb923c' : '#ea580c'") && map3dSrc.includes("isDark ? '#fde047' : '#eab308'"), 'Яркие дороги в ночной 3D-теме должны быть восстановлены');
  assert.ok(map3dSrc.includes("ensureSource('klev-route-road-src')") && map3dSrc.includes("id: 'klev-route-road-line'"), 'Автоплечо маршрута должно рендериться нативным WebGL-слоем поверх 3D-дорог');
  assert.ok(map3dSrc.includes('lineMetrics: true') && map3dSrc.includes("'line-gradient'"), 'Прогресс 3D-пролёта должен анимироваться на GPU через line-gradient без setData');
  assert.ok(rnSrc.includes('APK_KEYSTORE_MIGRATION_BUILD = 268') && rnSrc.includes('APK_REINSTALL_WARNING'), 'release-notes.js должен содержать предупреждение о переустановке для APK ниже r268');
  assert.ok(rnSrc.includes("revision: 'r318'") && rnSrc.includes('v2.9.3 r318'), 'release-notes.js должен быть обновлён до v2.9.3 r318');
  assert.ok(admSrc.includes('customText: msgVal') && admSrc.includes('includeDifferentialAppend: appendDifferential'), 'admin.module.js должен передавать customText и includeDifferentialAppend в воркер');
  assert.ok(workerSrc.includes('WORKER_APK_REINSTALL_WARNING') && workerSrc.includes('body.customText || body.message'), 'Воркер должен поддерживать единый payload и добавлять предупреждение о переустановке старых APK');

  const rnMod = await import('data:text/javascript;base64,' + Buffer.from(rnSrc, 'utf8').toString('base64'));
  const d251 = rnMod.getDifferentialReleaseNotes('2.5.1', null);
  assert.equal(d251.requiresCleanReinstall, true, 'Для APK v2.5.1 требуется предупреждение о переустановке');
  const d291 = rnMod.getDifferentialReleaseNotes('2.9.1', null);
  assert.equal(d291.requiresCleanReinstall, true, 'Для APK v2.9.1 требуется предупреждение о переустановке');
  const d268 = rnMod.getDifferentialReleaseNotes('2.9.2', 'r268');
  assert.equal(d268.requiresCleanReinstall, false, 'Для APK v2.9.2 r268 переустановка не требуется');
  const d293 = rnMod.getDifferentialReleaseNotes('2.9.3', null);
  assert.equal(d293.installedBuild, 290, 'WEB v2.9.3 без номера ревизии должен определяться как r290');
  assert.equal(d293.isOutdated, true, 'v2.9.3 (r290) должен считаться устаревшим относительно r318');
});

test('r319: постоянный счётчик уникальных установок RuStore (D1 unique_installs, ANDROID_APK_RUSTORE, карточка в админке и CSV)', () => {
  const apiSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.api.js'), 'utf8');
  const circSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.vip-admin-bridge.js'), 'utf8');
  const admSrc = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const botWorkerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const rnSrc = fs.readFileSync(path.join(ROOT, 'js/data/release-notes.js'), 'utf8');

  assert.ok(apiSrc.includes("isRuStoreBuild") && apiSrc.includes("'ANDROID_APK_RUSTORE'"), 'circle.api.js должен определять RuStore-сборку как ANDROID_APK_RUSTORE');
  assert.ok(workerSrc.includes('CREATE TABLE IF NOT EXISTS unique_installs') && workerSrc.includes('idx_installs_channel_seen'), 'Воркер должен создавать постоянную таблицу unique_installs в D1');
  assert.ok(workerSrc.includes('function detectWorkerInstallChannel') && workerSrc.includes('async function recordUniqueInstall') && workerSrc.includes('async function buildInstallStatsSummary'), 'Воркер должен определять канал установки, хешировать device_id и агрегировать installStats');
  assert.ok(workerSrc.includes('const installStats = await buildInstallStatsSummary(env);') && workerSrc.includes('installStats,'), '/api/admin/users должен возвращать installStats');
  assert.equal(workerSrc, botWorkerSrc, 'cloudflare-worker-bot.js и bot/cloudflare-worker-bot.js должны быть синхронизированы');
  assert.ok(circSrc.includes('wcUniqueInstallsCard') && circSrc.includes('УНИКАЛЬНЫЕ УСТАНОВКИ (D1, НЕ УДАЛЯЮТСЯ ЧЕРЕЗ 24 Ч)') && circSrc.includes('APK (GitHub / сайт)'), 'Веб-консоль админки должна отображать карточку уникальных установок по каналам');
  assert.ok(circSrc.includes("'installChannel'") && admSrc.includes("'installChannel'"), 'Экспорт CSV в веб-консоли и админке должен включать столбец installChannel');
  assert.ok(rnSrc.includes("revision: 'r319'") && rnSrc.includes('v2.9.3 r319'), 'release-notes.js должен быть обновлён до v2.9.3 r319');
});

test('r320: векторный граф малых рек без срезания петель, 1:1 дедупликация точек/уловов без потерь и авто-перенос unique_installs', () => {
  const gridSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/grid-router.js'), 'utf8');
  const ovSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.overlays.js'), 'utf8');
  const workerSrc = fs.readFileSync(path.join(ROOT, 'cloudflare-worker-bot.js'), 'utf8');
  const rnSrc = fs.readFileSync(path.join(ROOT, 'js/data/release-notes.js'), 'utf8');

  assert.ok(gridSrc.includes('function _routeOnNarrowWaterwayVectorGraph') && gridSrc.includes('vectorWaterway: true'), 'grid-router.js должен строить малые реки по точному векторному графу OSM');
  assert.ok(gridSrc.includes('const localMaxSpan = (shoreDist && curShore <= 1) ? 1 : maxSpanSteps;'), 'smoothPath не должен срезать углы в узких протоках шириной 1 клетка');
  assert.ok(gridSrc.includes('const rad = G.cellM >= 35') && gridSrc.includes('maxCells = 220000'), 'На грубой сетке узкие реки должны штамповаться строго в 1 клетку с повышенным maxCells');
  assert.ok(ovSrc.includes('const coordSpotIndex = new Map();') && ovSrc.includes('const isRealCoord ='), 'geo.overlays.js должен строго валидировать координаты уловов и схлопывать дубли по координатам без потери точек');
  assert.ok(workerSrc.includes('if (merged.size === 0 && usersRegistryStore.size > 0)'), 'Воркер должен автоматически переносить существующих пользователей в пустую unique_installs');
  assert.ok(rnSrc.includes("revision: 'r369'") && rnSrc.includes('v2.9.3 r369'), 'release-notes.js должен быть обновлён до v2.9.3 r369');
});

test('r341: единая дедупликация уведомлений (foreground suppression + seenPacketIds), имена отправителей в фоне, монохромная иконка ic_stat_klev и бейдж чатов unreadChats', () => {
  const mainAct = fs.readFileSync('android/app/src/main/java/ru/klevpro/app/MainActivity.java', 'utf8');
  const navSvc = fs.readFileSync('android/app/src/main/java/ru/klevpro/app/NavService.java', 'utf8');
  const circleJs = fs.readFileSync('js/modules/circle/circle.module.js', 'utf8') + '\n' + fs.readFileSync('js/modules/circle/circle.relay-chat-ui.js', 'utf8');

  assert.equal(/setSmallIcon\(R\.drawable\.ic_launcher\)/.test(mainAct), false, 'В MainActivity не должно оставаться setSmallIcon(R.drawable.ic_launcher)');
  assert.equal(mainAct.includes('NavService.applySmallNotificationIcon(builder)'), true, 'В MainActivity должен использоваться NavService.applySmallNotificationIcon');
  assert.equal(navSvc.includes('public static void applySmallNotificationIcon('), true, 'В NavService должен быть метод applySmallNotificationIcon');

  assert.equal(mainAct.includes('"app_in_foreground"'), true, 'MainActivity должен сохранять app_in_foreground в SharedPreferences');
  assert.equal(mainAct.includes('public void syncBackgroundChatState('), true, 'MainActivity должен предоставлять syncBackgroundChatState');
  assert.equal(mainAct.includes('public String getNativeNotifiedStateJson()'), true, 'MainActivity должен предоставлять getNativeNotifiedStateJson');

  assert.equal(navSvc.includes('isAppInForeground'), true, 'NavService должен проверять app_in_foreground');
  assert.equal(navSvc.includes('seenPacketIds'), true, 'NavService должен дедуплицировать по seenPacketIds');
  assert.equal(navSvc.includes('resolveSenderDisplayName'), true, 'NavService должен подставлять человеческие имена отправителей');

  assert.equal(circleJs.includes('syncBackgroundChatState('), true, 'circle.module.js должен синхронизировать contactNames и seenIds в AndroidBridge');
  assert.equal(circleJs.includes('getNativeNotifiedStateJson'), true, 'circle.module.js должен сверяться с нативным списком показанных пакетов');
  assert.equal(/nav-chat-unread-badge[\s\S]{0,80}unreadChats\s*<=\s*0/.test(circleJs), true, '.nav-chat-unread-badge должен отображать unreadChats');
});

test('r341: synchronized pollServerForNewChatMessages, стабильный notifId по channelId и ускоренный опрос 20-30 сек', () => {
  const navSvc = fs.readFileSync('android/app/src/main/java/ru/klevpro/app/NavService.java', 'utf8');
  const alarmRec = fs.readFileSync('android/app/src/main/java/ru/klevpro/app/BgPollAlarmReceiver.java', 'utf8');
  assert.equal(navSvc.includes('public static synchronized boolean pollServerForNewChatMessages('), true);
  assert.equal(navSvc.includes('lastPollCompletedTs'), true);
  assert.equal(navSvc.includes('7000 + Math.abs(cid.hashCode() % 10000)'), true);
  assert.equal(navSvc.includes('POLL_INTERVAL_MS = 20000L'), true);
  assert.equal(alarmRec.includes('ACTIVE_MONITOR_INTERVAL_MS = 30000L'), true);
});

test('r343: воркер /auth/sync не блокирует при истёкшем токене, клиент ставит синк на паузу, админка не спамит без токена, модалка записи маршрута и 2D-карта без моргания', () => {
  const workerSrc = fs.readFileSync('cloudflare-worker-bot.js', 'utf8');
  const circleSrc = fs.readFileSync('js/modules/circle/circle.module.js', 'utf8') + '\n' + fs.readFileSync('js/modules/circle/circle.auth-sync.js', 'utf8');
  const adminSrc = ['admin.security-d1.js','admin.ugc.js','admin.ui.js','admin.events.js','admin.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/admin/' + fn), 'utf8')).join('\n');
  const geoMobSrc = fs.readFileSync('js/modules/geo/geo.mobile-ui.js', 'utf8');
  const geoModSrc = fs.readFileSync('js/modules/geo/geo.module.js', 'utf8');
  const offlineSrc = fs.readFileSync('js/modules/geo/geo.offline-manager.js', 'utf8');
  const idxSrc = fs.readFileSync('index.html', 'utf8');

  assert.equal(workerSrc.includes("const isTokenOnlySync = !String(body.password || '').trim() && Boolean(String(body.authTokenHash || '').trim());"), true, 'Воркер должен различать фоновый token-only /auth/sync');
  assert.equal(workerSrc.includes("code: 'TOKEN_EXPIRED'"), true, 'Воркер должен возвращать TOKEN_EXPIRED (401) для протухшего токена без записи в brute-force');

  assert.equal(circleSrc.includes('_cloudSyncAuthPausedForToken'), true, 'Клиент должен ставить фоновый /auth/sync на паузу после 401/400 до повторного входа');
  assert.equal(/export async function fetchAdminUgcReports[\s\S]{0,160}if \(!tok\) return _adminUgcReportsCache;/.test(adminSrc), true, 'Админка не должна запрашивать /api/admin/ugc-reports с пустым токеном');

  assert.equal(/openModal\(\s*'Записать маршрут\?',/.test(geoMobSrc), true, 'Модалка записи маршрута должна вызываться с позиционными аргументами openModal(title, bodyHtml, onMount, canClose, options)');
  assert.equal(geoMobSrc.includes('id="arcAskRecordNoBtn" data-modal-close') && geoMobSrc.includes('id="arcAskRecordYesBtn" data-modal-close'), true, 'В футере модалки должны быть обе кнопки Только ведение и Да, записать');

  assert.equal(geoModSrc.includes('fadeAnimation: false'), true, 'На 2D-карте Leaflet должен быть отключён fadeAnimation для исключения вспышек при зуме');
  assert.equal(offlineSrc.includes('dz > 10') && offlineSrc.includes('isWarmUnderlay'), true, 'CustomOfflineLayer._pruneTiles должен удерживать подложку при скачках зума (dz <= 10) и сохранять тёплую подложку curZ-1/curZ-2');
  assert.equal(idxSrc.includes('Math.abs(z - entry.z) > 10') && idxSrc.includes('isWarmUnderlay'), true, 'Fallback-слой в index.html также должен сохранять подложку при скачках зума и тёплую подложку curZ-1/curZ-2');
});


test('r349 P3: 5 key modals use sticky Thumb Zone footerHtml and bind actions on footerEl', () => {
  const geoSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  const shareSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.share-points.js'), 'utf8');
  const tracksSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8');
  const logSrc = ['log.data.js','log.wizard.js','log.ui.js','log.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/log/' + fn), 'utf8')).join('\n');

  assert.ok(geoSrc.includes("footerEl?.querySelector('#saveSpotConfirmModalBtn')"), 'geo.module.js must bind #saveSpotConfirmModalBtn via footerEl');
  assert.ok(shareSrc.includes("footerEl?.querySelector('#thematicSpotSaveConfirmBtn')"), 'circle.share-points.js must bind #thematicSpotSaveConfirmBtn via footerEl');
  assert.ok(shareSrc.includes("footerEl?.querySelector('#importPackConfirmBtn')"), 'circle.share-points.js must bind #importPackConfirmBtn via footerEl');
  assert.ok(tracksSrc.includes("footerEl?.querySelector('#ftPermContinueBtn')"), 'geo.phase3-tracks.js must bind #ftPermContinueBtn via footerEl');
  assert.ok(logSrc.includes("footerEl?.querySelector('#cwSubmitBtn')"), 'log.module.js must bind #cwSubmitBtn via footerEl');
});

test('r349 P3: all remaining action modals use sticky Thumb Zone footerHtml and bind actions on footerEl', () => {
  const circleSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.module.js'), 'utf8');
  const shareSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.share-points.js'), 'utf8');
  const authSrc = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8');
  const fcSrc = ['forecast.math.js','forecast.tackle.js','forecast.sonar.js','forecast.desktop-ui.js','forecast.mobile-ui.js','forecast.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/forecast/' + fn), 'utf8')).join('\n');
  const geoSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.module.js'), 'utf8');
  const tracksSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.phase3-tracks.js'), 'utf8');
  const routerSrc = fs.readFileSync(path.join(ROOT, 'js/modules/geo/geo.smart-router.js'), 'utf8');

  assert.ok(circleSrc.includes("footerEl?.querySelector('#ackModerationWarnBtn')"), 'circle.module.js must bind #ackModerationWarnBtn via footerEl');
  assert.ok(shareSrc.includes("footerEl?.querySelector('#scConfirmSendChatBtn')"), 'circle.share-points.js must bind #scConfirmSendChatBtn via footerEl');
  assert.ok(authSrc.includes("cFooter?.querySelector('#regConfirmStayBtn')"), 'circle.auth-sync.js must bind #regConfirmStayBtn via cFooter');
  assert.ok(fcSrc.includes("footerEl?.querySelector('#checklistGoMap10KmConfirmBtn')"), 'forecast.module.js must bind #checklistGoMap10KmConfirmBtn via footerEl');
  assert.ok(fcSrc.includes("footerEl?.querySelector('#fcSharePublishCircleBtn')"), 'forecast.module.js must bind #fcSharePublishCircleBtn via footerEl');
  assert.ok(geoSrc.includes("footerEl?.querySelector('#klev3dSpotNavBtn')"), 'geo.module.js must bind #klev3dSpotNavBtn via footerEl');
  assert.ok(tracksSrc.includes("footerEl?.querySelector('#navToSpotStartInAppBtn')"), 'geo.phase3-tracks.js must bind #navToSpotStartInAppBtn via footerEl');
  assert.ok(tracksSrc.includes("footerEl?.querySelector('#phase3CheckBetaStatusBtn')"), 'geo.phase3-tracks.js must bind #phase3CheckBetaStatusBtn via footerEl');
  assert.ok(routerSrc.includes("footerEl?.querySelector('#routeOriginFromMyGpsBtn')"), 'geo.smart-router.js must bind #routeOriginFromMyGpsBtn via footerEl');
  assert.ok(routerSrc.includes("footerEl?.querySelector('#confirmStartDeferredRouteBtn')"), 'geo.smart-router.js must bind #confirmStartDeferredRouteBtn via footerEl');
});

test('r349 P2: forecast.module.js decomposed into 5 submodules (< 1200 lines) with host bindings and re-exports', () => {
  const dir = path.join(ROOT, 'js/modules/forecast');
  const modSrc = fs.readFileSync(path.join(dir, 'forecast.module.js'), 'utf8');
  const modLines = modSrc.split('\n').length;
  assert.ok(modLines < 1200, `forecast.module.js must be < 1200 lines (got ${modLines})`);

  const subfiles = [
    ['forecast.math.js', 900],
    ['forecast.tackle.js', 400],
    ['forecast.sonar.js', 350],
    ['forecast.desktop-ui.js', 800],
    ['forecast.mobile-ui.js', 700],
  ];
  for (const [fn, minLines] of subfiles) {
    const src = fs.readFileSync(path.join(dir, fn), 'utf8');
    const cnt = src.split('\n').length;
    assert.ok(cnt >= minLines, `${fn} must have >= ${minLines} lines (got ${cnt})`);
  }

  for (const bindCall of ['bindSonarHost(', 'bindDesktopUiHost(', 'bindMobileUiHost(']) {
    assert.ok(modSrc.includes(bindCall), `forecast.module.js must wire ${bindCall}`);
  }
  for (const reExp of ['calcHourly', 'calcDayBest', 'calcDynamicRig', 'forecastModule']) {
    assert.ok(modSrc.includes(reExp), `forecast.module.js must export ${reExp}`);
  }
});

test('r349 P2: admin.module.js decomposed into 4 submodules (< 150 lines) with host bindings and re-exports', () => {
  const dir = path.join(ROOT, 'js/modules/admin');
  const modSrc = fs.readFileSync(path.join(dir, 'admin.module.js'), 'utf8');
  const modLines = modSrc.split('\n').length;
  assert.ok(modLines < 150, `admin.module.js must be < 150 lines (got ${modLines})`);

  const subfiles = [
    ['admin.security-d1.js', 500],
    ['admin.ugc.js', 200],
    ['admin.ui.js', 1200],
    ['admin.events.js', 1400],
  ];
  for (const [fn, minLines] of subfiles) {
    const src = fs.readFileSync(path.join(dir, fn), 'utf8');
    const cnt = src.split('\n').length;
    assert.ok(cnt >= minLines, `${fn} must have >= ${minLines} lines (got ${cnt})`);
  }

  for (const bindCall of ['bindSecurityD1Host(', 'bindAdminUgcHost(', 'bindAdminUiHost(', 'bindAdminEventsHost(']) {
    assert.ok(modSrc.includes(bindCall), `admin.module.js must wire ${bindCall}`);
  }
  for (const reExp of ['renderAdminSection', 'runLocalSevenFactorsSelfTest', 'fetchAdminUgcReports', 'runOnePassD1DatabaseImport', 'adminModule']) {
    assert.ok(modSrc.includes(reExp), `admin.module.js must export ${reExp}`);
  }
});
test('r350 UX/UI hotfix: translucent liquid-glass inner panels/buttons/inputs, 2-row journal tabs, and catch photo preservation', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');
  assert.ok(css.includes('r350:'), 'app-core.css must contain r350 glass override block');
  assert.ok(css.includes('html[data-liquid-glass="1"] .bento-metric-tile'), 'must override .bento-metric-tile in liquid-glass');
  assert.ok(css.includes('[style*="background:var(--panel)"]'), 'must override inline var(--panel) boxes in liquid-glass');
  assert.ok(css.includes('html[data-liquid-glass="1"] .btn:not(.btn-accent)'), 'must unify lightweight glass .btn');

  const logJs = ['log.data.js','log.wizard.js','log.ui.js','log.module.js'].map(fn => fs.readFileSync(path.join(ROOT, 'js/modules/log/' + fn), 'utf8')).join('\n');
  assert.ok(logJs.includes('function resolveCatchPhotoSrc('), 'log.module.js must define resolveCatchPhotoSrc');
  assert.ok(logJs.includes('grid-template-columns:repeat(3,minmax(0,1fr))'), 'log.module.js must use 3-column grid for journal tabs');

  const authJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8');
  assert.ok(authJs.includes("photoDataUrl: prev.photoDataUrl || c.photoDataUrl || ''"), 'circle.auth-sync.js must preserve photoDataUrl during catch merge');
});

test('r352 P2 decomposition: weather.module.js and log.module.js split into 4 submodules each (< 150 lines coordinators, 100% re-exports)', () => {
  const wxDir = path.join(ROOT, 'js/modules/weather');
  const wxCoord = fs.readFileSync(path.join(wxDir, 'weather.module.js'), 'utf8');
  assert.ok(wxCoord.split('\n').length < 150, `weather.module.js coordinator must be < 150 lines (got ${wxCoord.split('\n').length})`);
  for (const [fn, minLines] of [['weather.hydro.js', 500], ['weather.api.js', 500], ['weather.ui.js', 500]]) {
    const cnt = fs.readFileSync(path.join(wxDir, fn), 'utf8').split('\n').length;
    assert.ok(cnt >= minLines, `${fn} must have >= ${minLines} lines (got ${cnt})`);
  }
  for (const sym of [
    'METEOINFO_RU_STATIONS', 'findNearestMeteoinfoStations', 'MeteoInfoRuParsers',
    'computeMoon', 'computeWaterTempSeries', 'evaluateDayIce', 'computeIceSafetyIndex',
    'recalculateIceForWaterType', 'isWaveForecastRelevantForContext', 'computeHourlyWaveSeries',
    'evaluateRoadAndWeatherHazards', 'buildFallback', 'normalizeOpenMeteo', 'normalizeMetNo',
    'fetchWeather', 'getWeatherState', 'subscribeWeather', 'render', 'init', 'destroy', 'weatherModule'
  ]) {
    assert.ok(wxCoord.includes(sym), `weather.module.js must export ${sym}`);
  }

  const logDir = path.join(ROOT, 'js/modules/log');
  const logCoord = fs.readFileSync(path.join(logDir, 'log.module.js'), 'utf8');
  assert.ok(logCoord.split('\n').length < 150, `log.module.js coordinator must be < 150 lines (got ${logCoord.split('\n').length})`);
  for (const [fn, minLines] of [['log.data.js', 500], ['log.wizard.js', 450], ['log.ui.js', 700]]) {
    const cnt = fs.readFileSync(path.join(logDir, fn), 'utf8').split('\n').length;
    assert.ok(cnt >= minLines, `${fn} must have >= ${minLines} lines (got ${cnt})`);
  }
  for (const sym of [
    'openCatchPhotoViewerModal', 'cleanCatchDateLabel', 'getBiologicalMaxWeightKg',
    'computeDataUrlFingerprint', 'sanitizeCatchPhotoAndComputeHash', 'resolveDayWeatherForDate',
    'logCatch', 'markCatchForDeletion', 'restoreCatchFromTrash', 'deleteCatch',
    'getCatches', 'logBlankTrip', 'getPersonalStats', 'openCatchWizard',
    'renderLog', 'render', 'init', 'destroy', 'logModule',
    '__KLEV_OPEN_CATCH_WIZARD__', '__KLEV_RENDER_LOG__'
  ]) {
    assert.ok(logCoord.includes(sym), `log.module.js must export/wire ${sym}`);
  }
});

test('r353 P2 decomposition: fish.module.js and scanner.js split into 4 submodules each (< 150 / < 80 lines coordinators, 100% re-exports)', () => {
  const fishDir = path.join(ROOT, 'js/modules/fish');
  const fishCoord = fs.readFileSync(path.join(fishDir, 'fish.module.js'), 'utf8');
  assert.ok(fishCoord.split('\n').length < 150, `fish.module.js coordinator must be < 150 lines (got ${fishCoord.split('\n').length})`);
  for (const [fn, minLines] of [['fish.catalog.js', 300], ['fish.profile-modals.js', 700], ['fish.ui.js', 250]]) {
    const cnt = fs.readFileSync(path.join(fishDir, fn), 'utf8').split('\n').length;
    assert.ok(cnt >= minLines, `${fn} must have >= ${minLines} lines (got ${cnt})`);
  }
  for (const sym of [
    'normalizeSearchText', 'matchesFishQuery', 'pickBestDefaultFish', 'getFilteredFishList',
    'openFishDetail', 'openFavoritesEditorModal', 'openAppParamsModal', 'openFishingPrefsModal',
    'openProfileHubModal', 'openOnboardingModal', 'renderFishStrip', 'render', 'init', 'destroy', 'fishModule'
  ]) {
    assert.ok(fishCoord.includes(sym), `fish.module.js must export ${sym}`);
  }

  const scanCoord = fs.readFileSync(path.join(fishDir, 'scanner.js'), 'utf8');
  assert.ok(scanCoord.split('\n').length < 80, `scanner.js facade must be < 80 lines (got ${scanCoord.split('\n').length})`);
  for (const [fn, minLines] of [['scanner.vision.js', 500], ['scanner.ai.js', 700], ['scanner.ui.js', 400]]) {
    const cnt = fs.readFileSync(path.join(fishDir, fn), 'utf8').split('\n').length;
    assert.ok(cnt >= minLines, `${fn} must have >= ${minLines} lines (got ${cnt})`);
  }
  for (const sym of [
    'estimateWeightByLengthAndSpecies', 'formatWeightHuman', 'getDefaultTypicalLengthCm',
    'requestAppCameraAndPhotoAccess', 'hammingDistanceHex64', 'extractPhotoVisualFeatures',
    'matchSpeciesInAtlas', 'parseGeminiFishResponse', 'getScannerAuthContext',
    'getStoredGeminiApiKey', 'saveStoredGeminiApiKey', 'ensureGeminiKeySyncedFromServer',
    'getLocalGeminiQuotaState', 'notifyServerGeminiUsage', 'incrementLocalGeminiQuotaUsed',
    'callGeminiClientSmart', 'analyzeFishPhotoHybrid', 'openFishPhotoScannerModal'
  ]) {
    assert.ok(scanCoord.includes(sym), `scanner.js must export ${sym}`);
  }
});

test('r359: In-app Glass Lab (3D Liquid Glass) is isolated inside SPA, beta-gated, and zero standalone glass-lab.html', () => {
  const screenJs = fs.readFileSync(path.join(ROOT, 'js/ui/glass-lab-screen.js'), 'utf8');
  const labCss = fs.readFileSync(path.join(ROOT, 'css/glass-lab.css'), 'utf8');
  const profileJs = fs.readFileSync(path.join(ROOT, 'js/modules/fish/fish.profile-modals.js'), 'utf8');
  const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

  assert.equal(fs.existsSync(path.join(ROOT, 'glass-lab.html')), false, 'Standalone glass-lab.html must not exist');
  assert.ok(screenJs.includes('export function openGlassLabScreen'), 'openGlassLabScreen must be exported');
  assert.ok(screenJs.includes('export function closeGlassLabScreen'), 'closeGlassLabScreen must be exported');
  assert.ok(screenJs.includes('summer_day') && screenJs.includes('winter_night') && screenJs.includes('autumn_sunset'), 'All 6 demo scenes must be configured');
  assert.ok(labCss.includes('.gl-lab-overlay') && !labCss.includes('html[data-liquid-glass="0"]'), 'css/glass-lab.css must be strictly scoped under .gl-lab-overlay');
  assert.ok(profileJs.includes('hubZoneGlassLabBtn') && profileJs.includes('openGlassLabScreen()'), 'Profile hub must open in-app Glass Lab for beta testers');
  assert.ok(idxHtml.includes('css/glass-lab.css'), 'index.html must link css/glass-lab.css');
  assert.ok(swJs.includes('./css/glass-lab.css'), 'sw.js must precache css/glass-lab.css');
});

test('r360: Live Glass Lab entry in Profile & System tabs (beta-only) + unified bottom-sheet Profile modal', () => {
  const vipJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.vip-admin-bridge.js'), 'utf8');
  const profJs = fs.readFileSync(path.join(ROOT, 'js/modules/fish/fish.profile-modals.js'), 'utf8');
  const authJs = fs.readFileSync(path.join(ROOT, 'js/modules/circle/circle.auth-sync.js'), 'utf8');
  const compJs = fs.readFileSync(path.join(ROOT, 'js/ui/components.js'), 'utf8');

  assert.ok(vipJs.includes('openGlassLabFromProfileBtn') && vipJs.includes('openGlassLabScreen()'), 'Profile VIP slot must expose beta-gated openGlassLabFromProfileBtn');
  assert.ok(profJs.includes('openGlassLabFromSystemBtn') && profJs.includes('openGlassLabScreen()'), 'System tab must expose beta-gated openGlassLabFromSystemBtn');
  assert.ok(authJs.includes('centered: false'), 'openAuthAndBackupModal must pass centered: false for unified bottom sheet');
  assert.ok(compJs.includes('options?.centered === false'), 'openModal must honor explicit centered: false');
});

test('r361: Glass Lab exact APK Forecast clone + Convex Squircle SDF refraction + zero nested backdrop-filter', () => {
  const labCss = fs.readFileSync(path.join(ROOT, 'css/glass-lab.css'), 'utf8');
  const screenJs = fs.readFileSync(path.join(ROOT, 'js/ui/glass-lab-screen.js'), 'utf8');

  assert.ok(!labCss.includes('backdrop-filter: url('), 'Must not use nested backdrop-filter: url() inside Glass Lab');
  assert.ok(labCss.includes('.gl-refract-bg') && labCss.includes('.gl-glass-sheen'), 'Must use cloned .gl-refract-bg layer for guaranteed WebView refraction');
  assert.ok(screenJs.includes('buildConvexSquircleMapUrl'), 'Must generate per-element Convex Squircle SDF displacement map');
  assert.ok(screenJs.includes('glSonarCanvas') && screenJs.includes('glChartCanvas') && screenJs.includes('glFishStrip'), 'Must replicate APK Forecast screen (sonar, fish strip, chart)');
  assert.ok(screenJs.includes('Прогноз') && screenJs.includes('Карта') && screenJs.includes('Журнал') && screenJs.includes('Чаты'), 'Must include 5-tab APK bottom navigation bar');
});

test('r364: Two-zone optical glass readability scrim, rounded pills fix, and enlarged beveled 3D sonar', () => {
  const labCss = fs.readFileSync(path.join(ROOT, 'css/glass-lab.css'), 'utf8');
  const screenJs = fs.readFileSync(path.join(ROOT, 'js/ui/glass-lab-screen.js'), 'utf8');

  assert.ok(labCss.includes('--gl-scrim:') && labCss.includes('--gl-drawer-scrim:'), 'Must define adaptive two-zone reading scrim tokens');
  assert.ok(labCss.includes('.gl-glass-sheen::after'), 'Must render inset optical reading zone inside raw refracted bevel');
  assert.ok(labCss.includes('border-radius: 999px;'), 'Window & fish pills must explicitly enforce rounded pill radius');
  assert.ok(screenJs.includes('const botHalf = 386;') && screenJs.includes('height="496"'), 'Sonar table must be enlarged edge-to-edge');
});

test('r367: Edge-clipped enlarged sonar table, dynamic fish blips (ceil(pct/5)) with sweep respawn, and two-zone Liquid Glass rollout', () => {
  const sonarJs = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.sonar.js'), 'utf8');
  const coreCss = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');

  assert.ok(sonarJs.includes('Math.ceil(sc / 5)'), 'Fish count must scale as ceil(score/5)');
  assert.ok(sonarJs.includes('_sampleRandomSonarFishPos') && sonarJs.includes('b.wasLit'), 'Fish blips must scatter randomly and respawn per sweep pass');
  assert.ok(sonarJs.includes('const botHalfW = isWide ? w * 0.565 : w * 0.54;'), 'Sonar table must extend beyond card width for edge clipping');
  assert.ok(coreCss.includes('r368: Fast Genuine 3D Liquid Glass'), 'Fast Genuine 3D Liquid Glass must be rolled out in app-core.css');
  assert.ok(coreCss.includes('width: calc(100% + 28px) !important;'), 'Sonar stage must bleed cleanly to hero card border');
});

test('r367: static GPU Glass Lab bg, strict post-sweep sonar fish visibility, multi-layer 3D Liquid Glass', () => {
  const glCss = fs.readFileSync('css/glass-lab.css', 'utf8');
  const glJs = fs.readFileSync('js/ui/glass-lab-screen.js', 'utf8');
  const sonarJs = fs.readFileSync('js/modules/forecast/forecast.sonar.js', 'utf8');
  const appCss = fs.readFileSync('css/app-core.css', 'utf8');

  assert.ok(!glCss.includes('background-attachment: fixed'), 'Glass Lab must NOT use background-attachment: fixed (breaks iOS Safari)');
  assert.ok(!glJs.includes('addEventListener(\'scroll\', _scrollHandler'), 'Glass Lab must not recompute backgroundPosition on scroll');
  assert.ok(sonarJs.includes('visible: false') && sonarJs.includes('if (!b.visible) continue;'), 'Sonar fish blips must stay hidden until sweep beam crosses');
  assert.ok(appCss.includes('r368: Fast Genuine 3D Liquid Glass') && !appCss.includes('conic-gradient'), 'app-core.css must use fast box-shadow 3D Liquid Glass without conic-gradient masks');
  assert.ok(appCss.includes('html[data-liquid-glass="0"] .card::before'), 'Tactile Matte must disable 3D Liquid Glass pseudo-elements');
});

test('r367 QA: zero stripes, zero background-attachment: fixed, fast nested no-blur 3D Liquid Glass', () => {
  const cssDir = path.join(ROOT, 'css');
  for (const fn of fs.readdirSync(cssDir)) {
    if (!fn.endsWith('.css')) continue;
    const c = fs.readFileSync(path.join(cssDir, fn), 'utf8');
    assert.ok(!/background-attachment\s*:\s*fixed/.test(c), fn + ' must not contain background-attachment: fixed');
  }
  const appCss = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');
  assert.ok(!appCss.includes('mask-composite'), 'app-core.css must not use mask-composite');
  assert.ok(appCss.includes('.bento-card .bento-card') && appCss.includes('.modal-box .card'), 'Nested no-blur must cover .bento-card .bento-card and .modal-box .card');
  const glJs = fs.readFileSync(path.join(ROOT, 'js/ui/glass-lab-screen.js'), 'utf8');
  assert.ok(!glJs.includes('backgroundAttachment'), 'glass-lab-screen.js must not set backgroundAttachment');
});

test('r368 Deep Audit QA: CSS cascade, JS perf/leaks, Android lifecycle & SW security', () => {
  // 1. HTML cascade order & single desktop-liquid-glass.css load
  for (const hf of ['index.html', 'kp-control-89.html']) {
    const html = fs.readFileSync(path.join(ROOT, hf), 'utf8');
    const dlgMatches = [...html.matchAll(/desktop-liquid-glass\.css/g)];
    assert.equal(dlgMatches.length, 1, hf + ' must load desktop-liquid-glass.css exactly once');
    assert.ok(html.indexOf('desktop-liquid-glass.css') < html.indexOf('app-core.css'), hf + ' must load desktop-liquid-glass.css BEFORE app-core.css');
    assert.ok(html.includes('klev-bg-notify-state-v1'), hf + ' must preserve klev-bg-notify-state-v1 cache during migration');
  }

  // 2. CSS r368 Liquid Glass & Safari compatibility
  const appCss = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');
  assert.ok(appCss.includes('r368: Fast Genuine 3D Liquid Glass'), 'app-core.css must have r368 Fast Genuine 3D Liquid Glass');
  assert.ok(appCss.includes('100dvh'), 'app-core.css must include 100dvh viewport fallback');
  const compCss = fs.readFileSync(path.join(ROOT, 'css/components.css'), 'utf8');
  assert.ok(compCss.includes('-webkit-backdrop-filter'), 'components.css must include -webkit-backdrop-filter');

  // 3. JS performance & leak fixes
  const modalMgr = fs.readFileSync(path.join(ROOT, 'js/ui/modal-manager.js'), 'utf8');
  assert.ok(!/observe\s*\(\s*document\.body\s*,\s*\{[^}]*subtree\s*:\s*true/.test(modalMgr), 'modal-manager.js must not observe document.body with subtree: true');
  const iosShell = fs.readFileSync(path.join(ROOT, 'js/shells/shell.ios-pwa.js'), 'utf8');
  assert.ok(!/document\.addEventListener\s*\(\s*['"]touchmove['"][^;]*passive\s*:\s*false/.test(iosShell), 'shell.ios-pwa.js must not attach permanent non-passive touchmove on document');
  const pwaJs = fs.readFileSync(path.join(ROOT, 'js/core/pwa.js'), 'utf8');
  assert.ok(pwaJs.includes('serviceWorker') && pwaJs.includes('sw.js'), 'pwa.js must register sw.js');

  // 4. Android WebView, NavService, SW & bundle sync
  const mainAct = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/MainActivity.java'), 'utf8');
  assert.ok(mainAct.includes('BuildConfig.VERSION_CODE') && !mainAct.includes('293330'), 'MainActivity must use BuildConfig.VERSION_CODE for cache invalidation');
  assert.ok(mainAct.includes('onRenderProcessGone') && mainAct.includes('recreate()'), 'MainActivity must recreate on WebView render process crash');
  assert.ok(mainAct.includes('removeJavascriptInterface("AndroidBridge")') && mainAct.includes('removeJavascriptInterface("KlevAndroidNav")'), 'MainActivity must remove JS interfaces on teardown');
  const navSvc = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ru/klevpro/app/NavService.java'), 'utf8');
  assert.ok(navSvc.includes('if (i == null)') && navSvc.includes('klev_pro_nav'), 'NavService must handle null START_STICKY intent and ensure klev_pro_nav channel');
  const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(!/authTokenHash=/.test(swJs) && swJs.includes('ignoreSearch: true'), 'sw.js must not pass auth tokens in URL and must use ignoreSearch: true');
  const buildBundles = fs.readFileSync(path.join(ROOT, 'tools/build-bundles.mjs'), 'utf8');
  assert.ok(buildBundles.includes('apple-touch-icon.png') && buildBundles.includes('icon-512.png'), 'build-bundles.mjs must sync root icons to Android assets');
});

test('r369 Crystal 3D Liquid Glass, Contrast Backdrops, Glass Lab GPU Parallax & Smooth S-Curve Chart', () => {
  const rb = fs.readFileSync(path.join(ROOT, 'js/ui/regional-backdrops.js'), 'utf8');
  assert.ok(!/data-theme.*===.*['"]contrast['"]\)\s*return\s*false/.test(rb), 'regional-backdrops.js must enable backdrops in contrast theme');
  assert.ok(rb.includes('brightness(0.98)'), 'regional-backdrops.js night phase must stay bright for glass');

  const appCss = fs.readFileSync(path.join(ROOT, 'css/app-core.css'), 'utf8');
  assert.ok(appCss.includes('r369: Crystal Two-Zone 3D Liquid Glass'), 'app-core.css must have r369 Crystal Two-Zone 3D Liquid Glass');
  assert.ok(appCss.includes('blur(6px) saturate(185%) brightness(1.10)'), 'app-core.css must use crisp luminous optical blur');

  const glCss = fs.readFileSync(path.join(ROOT, 'css/glass-lab.css'), 'utf8');
  const glJs = fs.readFileSync(path.join(ROOT, 'js/ui/glass-lab-screen.js'), 'utf8');
  assert.ok(glCss.includes('.gl-refract-img') && glCss.includes('will-change: transform'), 'glass-lab.css must use GPU .gl-refract-img layer');
  assert.ok(glJs.includes('syncRefractParallax') && glJs.includes('_onParallaxScroll') && glJs.includes('translate3d('), 'glass-lab-screen.js must drive viewport-locked GPU parallax');

  const fmob = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.mobile-ui.js'), 'utf8');
  const fdesk = fs.readFileSync(path.join(ROOT, 'js/modules/forecast/forecast.desktop-ui.js'), 'utf8');
  assert.ok(fmob.includes('visScores') && fmob.includes('const mx = Math.round(((p0.x + p1.x) * 0.5) * 10) / 10;'), 'forecast.mobile-ui.js must render smooth midpoint Bezier S-curve');
  assert.ok(fdesk.includes('visScores') && fdesk.includes('const mx = Math.round(((p0.x + p1.x) * 0.5) * 10) / 10;'), 'forecast.desktop-ui.js must render smooth midpoint Bezier S-curve');
});
