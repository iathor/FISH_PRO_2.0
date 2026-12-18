import vm from 'node:vm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const WEBPACK_BIN = '/usr/bin/webpack';

const TARGETS = [
  {
    name: 'runtime',
    entry: 'js/app.js',
    outputs: ['app-runtime.js', 'js/app.bundle.js'],
  },
  {
    name: 'web-desktop',
    entry: 'js/entries/web-desktop.js',
    outputs: ['js/dist/web-desktop.bundle.js'],
  },
  {
    name: 'web-mobile',
    entry: 'js/entries/web-mobile.js',
    outputs: ['js/dist/web-mobile.bundle.js'],
  },
  {
    name: 'app-user',
    entry: 'js/entries/app-user.js',
    outputs: ['js/dist/app-user.bundle.js'],
  },
  {
    name: 'app-admin',
    entry: 'js/entries/app-admin.js',
    outputs: ['js/dist/app-admin.bundle.js'],
  },
];

function buildTarget(target) {
  const entryAbs = path.resolve(ROOT, target.entry);
  if (!fs.existsSync(entryAbs)) {
    throw new Error(`Entry file not found: ${entryAbs}`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `klev-wp-${target.name}-`));
  try {
    execFileSync(
      WEBPACK_BIN,
      (target.name === 'app-user'
        ? ['--config', path.resolve(ROOT, 'tools/webpack.target.cjs'), '--env', `entry=${entryAbs}`, '--env', `outDir=${tmpDir}`, '--env', 'outFile=main.js', '--env', 'noAdmin=1', '--env', 'noDesktopShell=1']
        : (target.name === 'web-mobile'
          ? ['--config', path.resolve(ROOT, 'tools/webpack.target.cjs'), '--env', `entry=${entryAbs}`, '--env', `outDir=${tmpDir}`, '--env', 'outFile=main.js', '--env', 'noDesktopShell=1']
          : ['--entry', entryAbs, '--mode', 'production', '--output-path', tmpDir])),
      {
        cwd: ROOT,
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
      }
    );

    const builtFile = path.join(tmpDir, 'main.js');
    if (!fs.existsSync(builtFile)) {
      throw new Error(`Webpack did not emit main.js for target "${target.name}"`);
    }

    const bundleContent = fs.readFileSync(builtFile);
    if (!bundleContent || bundleContent.length === 0) {
      throw new Error(`Empty bundle generated for target "${target.name}"`);
    }

    for (const relOut of target.outputs) {
      const destAbs = path.resolve(ROOT, relOut);
      fs.mkdirSync(path.dirname(destAbs), { recursive: true });
      fs.writeFileSync(destAbs, bundleContent);
      console.log(`[build-bundles] ${target.name}: ${relOut} (${bundleContent.length} bytes)`);
    }
  } catch (err) {
    const details = err.stderr ? `\n${err.stderr}` : '';
    throw new Error(`Failed building target "${target.name}": ${err.message}${details}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function syncAndroidAssetsWww() {
  const wwwDir = path.join(ROOT, 'android/app/src/main/assets/www');
  fs.mkdirSync(wwwDir, { recursive: true });

  const copyItems = [
    'index.html',
    'privacy.html',
    'kp-control-89.html',
    'app-runtime.js',
    'VERSION',
    'policy-version.json',
    'manifest.json',
    'version.json',
    'sw.js',
    'icon-192.png',
    'icon-512.png',
    'apple-touch-icon.png',
    'icon-admin-192.png',
    'icon-admin-512.png',
    'icon.svg',
    'css',
    'js',
    'assets'
  ];

  for (const item of copyItems) {
    const srcPath = path.join(ROOT, item);
    if (!fs.existsSync(srcPath)) continue;
    const dstPath = path.join(wwwDir, item);
    fs.cpSync(srcPath, dstPath, { recursive: true, force: true });
  }

  // В Android APK (assets/www/) записываем строго мобильный пользовательский бандл (без shell.desktop.js и без админки)
  const userBundlePath = path.join(ROOT, 'js/dist/app-user.bundle.js');
  if (fs.existsSync(userBundlePath)) {
    const userBundleCode = fs.readFileSync(userBundlePath, 'utf8');
    fs.writeFileSync(path.join(wwwDir, 'app-runtime.js'), userBundleCode, 'utf8');
    const wwwJsBundle = path.join(wwwDir, 'js/app.bundle.js');
    fs.mkdirSync(path.dirname(wwwJsBundle), { recursive: true });
    fs.writeFileSync(wwwJsBundle, userBundleCode, 'utf8');
    console.log('[build-bundles] app-user.bundle.js -> android/app/src/main/assets/www/app-runtime.js (noDesktopShell=1)');
  }

  const distInWww = path.join(wwwDir, 'js/dist');
  if (fs.existsSync(distInWww)) {
    fs.rmSync(distInWww, { recursive: true, force: true });
  }

  const apkVerSrc = path.join(ROOT, 'apk/apk-version.json');
  if (fs.existsSync(apkVerSrc)) {
    const apkDirInWww = path.join(wwwDir, 'apk');
    fs.mkdirSync(apkDirInWww, { recursive: true });
    fs.copyFileSync(apkVerSrc, path.join(apkDirInWww, 'apk-version.json'));
  }

  console.log('[build-bundles] Synchronized android/app/src/main/assets/www/.');
}


function verifyBundlesSyntax() {
  for (const target of TARGETS) {
    for (const relOut of target.outputs) {
      const destAbs = path.resolve(ROOT, relOut);
      const code = fs.readFileSync(destAbs, "utf8");
      new vm.Script(code, { filename: relOut });
      console.log(`[build-bundles] VM syntax verified: ${relOut}`);
    }
  }
}

function main() {
  if (!fs.existsSync(WEBPACK_BIN)) {
    throw new Error(`Webpack binary not found at ${WEBPACK_BIN}`);
  }
  const geoBuildPath = path.join(ROOT, 'tools/build-geo-db.mjs');
  if (fs.existsSync(geoBuildPath)) {
    execFileSync(process.execPath, [geoBuildPath], { cwd: ROOT, stdio: 'inherit' });
  }
  const applyFixesPath = path.join(ROOT, 'tools/apply-fixes.mjs');
  if (fs.existsSync(applyFixesPath)) {
    execFileSync(process.execPath, [applyFixesPath], { cwd: ROOT, stdio: 'inherit' });
  }
  for (const target of TARGETS) {
    buildTarget(target);
  }
  if (fs.existsSync(applyFixesPath)) {
    execFileSync(process.execPath, [applyFixesPath], { cwd: ROOT, stdio: 'inherit' });
  }
  verifyBundlesSyntax();
  syncAndroidAssetsWww();
  console.log('[build-bundles] All 5 bundles built and Android assets/www synchronized successfully.');
}

main();
