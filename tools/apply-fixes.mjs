#!/usr/bin/env node
/**
 * @file tools/apply-fixes.mjs
 * @description Единый идемпотентный синхронизатор версий и гигиены релиза «Клёв ПРО 2.0».
 * Источник правды — файл VERSION в корне репозитория.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function writeTextIfChanged(rel, nextContent) {
  const abs = path.join(ROOT, rel);
  if (fs.existsSync(abs)) {
    const prev = fs.readFileSync(abs, 'utf8');
    if (prev === nextContent) return false;
  }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, nextContent, 'utf8');
  return true;
}

// 1. Читаем единый источник правды VERSION
const verObj = JSON.parse(readText('VERSION'));
const V_BASE = String(verObj.version || '2.9.3').trim();
const V_REV = String(verObj.revision || 'r331').trim();
const V_BUILD = Number(verObj.buildNumber) || Number(V_REV.replace(/^r/i, '')) || 331;
const V_CODE = Number(verObj.versionCode) || (293000 + V_BUILD);
const V_FULL = `${V_BASE}-${V_REV}`;
const V_DISPLAY = `v${V_BASE} ${V_REV}`;
const V_LABEL = `v${V_BASE} (${V_REV})`;
const MIGRATION_KEY = `klev_pro_migrated_v${V_BASE.replace(/\./g, '')}_${V_REV}_clean`;

// 2. Защита ожидаемых артефактов APK и чистка временного мусора
const expectedSet = new Set([
  'klev-pro.apk',
  'klev-pro-admin.apk',
  'klev-pro-rustore.apk',
  'apk-version.json'
]);
const apkDir = path.join(ROOT, 'apk');
if (fs.existsSync(apkDir)) {
  for (const name of fs.readdirSync(apkDir)) {
    if (name.endsWith('.0') && !expectedSet.has(name)) {
      fs.rmSync(path.join(apkDir, name), { force: true });
    }
  }
}
const dupWorkerPath = path.join(ROOT, 'bot/cloudflare-worker-bot.js');
if (fs.existsSync(dupWorkerPath)) {
  fs.rmSync(dupWorkerPath, { force: true });
}

// 3. Синхронизация version.json и apk/apk-version.json
for (const rel of ['version.json', 'apk/apk-version.json']) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  const data = JSON.parse(readText(rel));
  data.version = V_BASE;
  data.revision = V_REV;
  data.buildNumber = V_BUILD;
  data.versionCode = V_CODE;
  data.displayVersion = V_DISPLAY;
  data.fullVersion = V_FULL;
  data.releaseLabel = V_LABEL;
  if (typeof data.title === 'string') {
    data.title = data.title.replace(/v2\.\d+\.\d+\s+r\d+/g, V_DISPLAY);
  }
  if (typeof data.notes === 'string') {
    data.notes = data.notes.replace(/r\d+/g, V_REV);
  }
  if (typeof data.versionBranchNote === 'string') {
    data.versionBranchNote = data.versionBranchNote.replace(/r\d+/g, V_REV);
  }
  if (typeof data.cumulativeSince250 === 'string') {
    data.cumulativeSince250 = data.cumulativeSince250.replace(/v2\.\d+\.\d+\s+r\d+/g, V_DISPLAY);
  }
  if (typeof data.cumulativeSince283 === 'string') {
    data.cumulativeSince283 = data.cumulativeSince283.replace(/v2\.\d+\.\d+\s+r\d+/g, V_DISPLAY);
  }
  if (Array.isArray(data.releases) && data.releases.length > 0) {
    data.releases[0].version = V_BASE;
    data.releases[0].buildNumber = V_BUILD;
    data.releases[0].revision = V_REV;
    data.releases[0].versionCode = V_CODE;
    if (typeof data.releases[0].title === 'string') {
      data.releases[0].title = data.releases[0].title.replace(/v2\.\d+\.\d+\s+r\d+/g, V_DISPLAY);
    }
  }
  writeTextIfChanged(rel, JSON.stringify(data, null, 2) + '\n');
}

// 4. Синхронизация sw.js, manifest.json, policy-version.json
for (const rel of ['sw.js', 'manifest.json', 'policy-version.json']) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  let txt = readText(rel);
  txt = txt.replace(/2\.\d+\.\d+-r\d+/g, V_FULL);
  txt = txt.replace(/"appRevision":\s*"r\d+"/g, `"appRevision": "${V_REV}"`);
  txt = txt.replace(/v2\.\d+\.\d+\s+r\d+/g, V_DISPLAY);
  writeTextIfChanged(rel, txt);
}

// 5. Синхронизация index.html и kp-control-89.html
for (const rel of ['index.html', 'kp-control-89.html']) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  let html = readText(rel);
  html = html.replace(/2\.\d+\.\d+-r\d+/g, V_FULL);
  html = html.replace(/klev_pro_migrated_v\d+_r\d+_clean/g, MIGRATION_KEY);
  html = html.replace(/v2\.\d+\.\d+\s+r\d+/g, V_DISPLAY);
  html = html.replace(/версия\s+2\.\d+\.\d+\s+r\d+/g, `версия ${V_BASE} ${V_REV}`);
  writeTextIfChanged(rel, html);
}

// 6. Синхронизация android/app/build.gradle и MainActivity.java
const gradleRel = 'android/app/build.gradle';
if (fs.existsSync(path.join(ROOT, gradleRel))) {
  let g = readText(gradleRel);
  g = g.replace(/def effVerCode = \d+ \+ ciRunNum/, `def effVerCode = ${V_CODE} + ciRunNum`);
  g = g.replace(/versionName "2\.\d+\.\d+-r\d+"/, `versionName "${V_FULL}"`);
  writeTextIfChanged(gradleRel, g);
}

const mainJavaRel = 'android/app/src/main/java/ru/klevpro/app/MainActivity.java';
if (fs.existsSync(path.join(ROOT, mainJavaRel))) {
  let mj = readText(mainJavaRel);
  mj = mj.replace(
    /public String getAppVersion\(\)\s*\{\s*return\s+"2\.\d+\.\d+-r\d+";\s*\}/,
    `public String getAppVersion() {\n            return "${V_FULL}";\n        }`
  );
  mj = mj.replace(
    /public int getAppBuildNumber\(\)\s*\{\s*return\s+\d+;\s*\}/,
    `public int getAppBuildNumber() { return ${V_BUILD}; }`
  );
  mj = mj.replace(
    /public String getAppRevision\(\)\s*\{\s*return\s+"r\d+";\s*\}/,
    `public String getAppRevision() {\n            return "${V_REV}";\n        }`
  );
  mj = mj.replace(/KlevProAPK\/2\.\d+\.\d+-r\d+/g, `KlevProAPK/${V_FULL}`);
  mj = mj.replace(/\?v=2\.\d+\.\d+_r\d+_/g, `?v=${V_BASE}_${V_REV}_`);
  writeTextIfChanged(mainJavaRel, mj);
}

// 7. Синхронизация js/core/config.js и js/data/release-notes.js
const cfgRel = 'js/core/config.js';
if (fs.existsSync(path.join(ROOT, cfgRel))) {
  let c = readText(cfgRel);
  c = c.replace(/export const APP_BUILD_NUMBER = \d+;/, `export const APP_BUILD_NUMBER = ${V_BUILD};`);
  c = c.replace(/export const APP_REVISION = 'r\d+';/, `export const APP_REVISION = '${V_REV}';`);
  c = c.replace(/export const APP_FULL_VERSION = '2\.\d+\.\d+-r\d+';/, `export const APP_FULL_VERSION = '${V_FULL}';`);
  c = c.replace(/export const APP_DISPLAY_VERSION = 'v2\.\d+\.\d+ r\d+';/, `export const APP_DISPLAY_VERSION = '${V_DISPLAY}';`);
  c = c.replace(/export const APP_RELEASE_LABEL = 'v2\.\d+\.\d+ \(r\d+\)';/, `export const APP_RELEASE_LABEL = '${V_LABEL}';`);
  c = c.replace(/export const APP_VERSION_CODE = \d+;/, `export const APP_VERSION_CODE = ${V_CODE};`);
  c = c.replace(/"versionCode":\s*\d+,/, `"versionCode": ${V_CODE},`);
  c = c.replace(/"buildNumber":\s*\d+,/, `"buildNumber": ${V_BUILD},`);
  c = c.replace(/"revision":\s*"r\d+",/, `"revision": "${V_REV}",`);
  c = c.replace(/"displayVersion":\s*"v2\.\d+\.\d+ r\d+",/, `"displayVersion": "${V_DISPLAY}",`);
  c = c.replace(/"releaseLabel":\s*"v2\.\d+\.\d+ \(r\d+\)",/, `"releaseLabel": "${V_LABEL}",`);
  c = c.replace(/"title":\s*"Обновление «Клёв ПРО 2\.0» \(v2\.\d+\.\d+ r\d+\)"/, `"title": "Обновление «Клёв ПРО 2.0» (${V_DISPLAY})"`);
  writeTextIfChanged(cfgRel, c);
}

const rnRel = 'js/data/release-notes.js';
if (fs.existsSync(path.join(ROOT, rnRel))) {
  let rn = readText(rnRel);
  const splitMarker = 'export const RELEASE_NOTES_HISTORY = [';
  const sIdx = rn.indexOf(splitMarker);
  if (sIdx !== -1) {
    let head = rn.slice(0, sIdx).replace(/v2\.\d+\.\d+\s+r\d+/g, V_DISPLAY);
    let tail = rn.slice(sIdx);
    tail = tail.replace(/revision:\s*'r\d+'/, `revision: '${V_REV}'`);
    tail = tail.replace(/versionCode:\s*\d+/, `versionCode: ${V_CODE}`);
    tail = tail.replace(/buildNumber:\s*\d+/, `buildNumber: ${V_BUILD}`);
    tail = tail.replace(/title:\s*'Обновление Клёв ПРО 2\.0 \(v2\.\d+\.\d+ r\d+\)'/, `title: 'Обновление Клёв ПРО 2.0 (${V_DISPLAY})'`);
    rn = head + tail;
  }
  writeTextIfChanged(rnRel, rn);
}

// 8. Сохранение глобального астрономического хелпера calcPolarSunTimes в собранных бандлах
const polarSunFn = `function calcPolarSunTimes(dateStr,lat=66.08,lon=76.68){try{const s=String(dateStr||"").slice(0,10),dt=s?new Date(s+"T12:00:00Z"):new Date(),start=new Date(Date.UTC(dt.getUTCFullYear(),0,0)),doy=Math.floor((dt-start)/864e5),tz=Math.round(Number(lon||76.68)/15),g=2*Math.PI/365*(doy-1+.5),eq=229.18*(75e-6+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),decl=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g),latR=Math.max(-89.5,Math.min(89.5,Number(lat)||66.08))*Math.PI/180,zen=90.833*Math.PI/180,cosH=Math.cos(zen)/(Math.cos(latR)*Math.cos(decl))-Math.tan(latR)*Math.tan(decl);if(cosH>1)return{sunriseHr:12,sunsetHr:12,polarNight:!0,polarDay:!1};if(cosH<-1)return{sunriseHr:0,sunsetHr:24,polarNight:!1,polarDay:!0};const ha=180*Math.acos(cosH)/Math.PI,sr=((720-4*(Number(lon||76.68)+ha)-eq)/60+tz+24)%24,ss=((720-4*(Number(lon||76.68)-ha)-eq)/60+tz+24)%24;return{sunriseHr:Math.round(100*sr)/100,sunsetHr:Math.round(100*ss)/100,polarNight:!1,polarDay:!1}}catch(e){return{sunriseHr:8.8,sunsetHr:14.48,polarNight:!1,polarDay:!1}}}`;
for (const bRel of ['app-runtime.js', 'js/app.bundle.js', 'js/dist/web-desktop.bundle.js', 'js/dist/web-mobile.bundle.js', 'js/dist/app-user.bundle.js', 'js/dist/app-admin.bundle.js']) {
  const bAbs = path.join(ROOT, bRel);
  if (!fs.existsSync(bAbs)) continue;
  const bCode = readText(bRel);
  if (!bCode.includes('function calcPolarSunTimes(')) {
    writeTextIfChanged(bRel, bCode + '\n' + polarSunFn + '\n');
  }
}

console.log(`[apply-fixes] Синхронизация версии ${V_DISPLAY} (код ${V_CODE}) завершена.`);
