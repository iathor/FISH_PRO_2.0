import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const acorn = require('acorn');

function makeMockDom(isAdmin = false, initialLocalStorage = {}) {
  const mem = new Map(Object.entries(initialLocalStorage));
  const els = new Map();
  function makeEl(id = '', tag = 'div') {
    const classes = new Set();
    const attrs = new Map();
    const children = [];
    let _innerHTML = '';
    const el = {
      id,
      tagName: tag.toUpperCase(),
      style: { setProperty: () => {}, removeProperty: () => {} },
      dataset: {},
      children,
      childNodes: children,
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        toggle: (c, f) => (f === undefined
          ? (classes.has(c) ? (classes.delete(c), false) : (classes.add(c), true))
          : (f ? (classes.add(c), true) : (classes.delete(c), false))),
        contains: c => classes.has(c)
      },
      get className() { return Array.from(classes).join(' '); },
      set className(v) { classes.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => classes.add(x)); },
      get innerHTML() { return _innerHTML; },
      set innerHTML(v) { _innerHTML = String(v || ''); },
      textContent: '',
      value: '',
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      removeAttribute: k => attrs.delete(k),
      hasAttribute: k => attrs.has(k),
      addEventListener: () => {},
      removeEventListener: () => {},
      appendChild: c => { children.push(c); return c; },
      prepend: c => { children.unshift(c); return c; },
      append: (...cs) => cs.forEach(c => children.push(c)),
      insertBefore: c => { children.unshift(c); return c; },
      insertAdjacentHTML: () => {},
      removeChild: () => {},
      replaceChild: () => {},
      remove: () => {},
      contains: () => false,
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementsByTagName: () => [],
      getElementsByClassName: () => [],
      closest: () => null,
      getBoundingClientRect: () => ({ top: 0, left: 0, width: 390, height: 800, right: 390, bottom: 800 }),
      focus: () => {},
      scrollIntoView: () => {},
      getContext: () => ({
        clearRect: () => {}, fillRect: () => {}, beginPath: () => {}, arc: () => {},
        fill: () => {}, stroke: () => {}, save: () => {}, restore: () => {},
        scale: () => {}, translate: () => {},
        createLinearGradient: () => ({ addColorStop: () => {} }),
        createRadialGradient: () => ({ addColorStop: () => {} })
      })
    };
    if (id) els.set(id, el);
    return el;
  }

  const secAdmin = makeEl('secAdmin', 'section');
  secAdmin.classList.add('section', 'active');
  makeEl('app', 'main');
  makeEl('headerSeasonMain', 'div');
  makeEl('headerSeasonSub', 'div');

  const doc = {
    readyState: 'interactive',
    currentScript: { src: 'https://klevpro.ru/app-runtime.js' },
    documentElement: makeEl('html', 'html'),
    body: makeEl('body', 'body'),
    head: makeEl('head', 'head'),
    getElementById: id => els.get(id) || null,
    querySelector: sel => (sel === '#secAdmin' ? secAdmin : null),
    querySelectorAll: () => [],
    getElementsByTagName: () => [],
    getElementsByClassName: () => [],
    createElement: tag => makeEl('', tag),
    createTextNode: t => ({ textContent: t }),
    createDocumentFragment: () => makeEl('', 'fragment'),
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    visibilityState: 'visible'
  };
  const ls = {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: k => mem.delete(k),
    clear: () => mem.clear()
  };
  const win = {
    document: doc,
    localStorage: ls,
    sessionStorage: ls,
    location: {
      href: isAdmin ? 'https://klevpro.ru/kp-control-89.html' : 'https://klevpro.ru/',
      origin: 'https://klevpro.ru',
      pathname: isAdmin ? '/kp-control-89.html' : '/',
      search: '',
      hostname: 'klevpro.ru',
      protocol: 'https:',
      hash: ''
    },
    navigator: {
      userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 KlevProAPK',
      language: 'ru-RU',
      onLine: true,
      clipboard: { writeText: async () => {} }
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    requestAnimationFrame: cb => setTimeout(cb, 0),
    cancelAnimationFrame: () => {},
    scrollTo: () => {},
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 2,
    crypto: crypto.webcrypto,
    TextEncoder,
    TextDecoder,
    URL,
    URLSearchParams,
    Blob,
    AbortController,
    Headers,
    Request,
    Response,
    fetch: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ ok: true }),
      text: async () => '{"ok":true}'
    }),
    console,
    setTimeout: (fn, ms) => ((ms || 0) <= 50 ? setTimeout(fn, ms) : 0),
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    __KLEV_ADMIN_CONTOUR__: isAdmin,
    __KLEV_BUILD_TARGET__: isAdmin ? 'admin' : 'user',
    __KLEV_MODULE_ERRORS__: []
  };
  win.window = win;
  win.self = win;
  win.globalThis = win;
  return { win, doc, secAdmin, ls, mem };
}

test('r344 Bug 3: contracts.js accepts contrast theme so theme does not reset on restart', () => {
  const src = fs.readFileSync('js/core/contracts.js', 'utf8');
  assert.match(src, /VALID_THEMES\s*=\s*new Set\(\[[^\]]*'contrast'[^\]]*\]\)/, 'VALID_THEMES must include contrast');

  const userEnv = makeMockDom(false, {
    'klev_pro_state_v2.0': JSON.stringify({ theme: 'contrast', route: 'forecast', userProfile: {} })
  });
  const userCode = fs.readFileSync('js/dist/app-user.bundle.js', 'utf8');
  vm.runInNewContext(userCode, userEnv.win, { filename: 'app-user.bundle.js' });
  const attrTheme = userEnv.doc.documentElement.getAttribute('data-theme');
  assert.equal(attrTheme, 'contrast', `Expected data-theme="contrast" after boot, got "${attrTheme}"`);
});

test('r344 Bug 2: app-admin.bundle.js boots cleanly and renders #secAdmin with zero module errors', async () => {
  const adminEnv = makeMockDom(true);
  const adminCode = fs.readFileSync('js/dist/app-admin.bundle.js', 'utf8');
  vm.runInNewContext(adminCode, adminEnv.win, { filename: 'app-admin.bundle.js' });
  await new Promise(r => setTimeout(r, 80));

  assert.equal(Boolean(adminEnv.win.__KLEV_ADMIN_MODULE__), true, '__KLEV_ADMIN_MODULE__ must be registered');
  assert.ok(adminEnv.secAdmin.innerHTML.length > 500, `Expected non-empty #secAdmin HTML, got ${adminEnv.secAdmin.innerHTML.length} chars`);
  assert.equal(adminEnv.win.__KLEV_MODULE_ERRORS__.length, 0, `Unexpected module errors: ${JSON.stringify(adminEnv.win.__KLEV_MODULE_ERRORS__)}`);
});

test('r344 Bug 1: circle.vip-admin-bridge.js and circle.auth-sync.js have zero undefined identifiers', () => {
  const GLOBALS = new Set([
    'window', 'document', 'globalThis', 'self', 'navigator', 'location', 'history', 'screen',
    'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'crypto', 'performance', 'console',
    'fetch', 'Headers', 'Request', 'Response', 'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader',
    'FormData', 'AbortController', 'AbortSignal', 'Event', 'CustomEvent', 'EventTarget',
    'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
    'Promise', 'Object', 'Array', 'Map', 'Set', 'WeakMap', 'WeakSet', 'String', 'Number', 'Boolean', 'Symbol',
    'Math', 'Date', 'RegExp', 'Error', 'TypeError', 'JSON', 'Uint8Array', 'TextEncoder', 'TextDecoder',
    'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent', 'atob', 'btoa',
    'undefined', 'NaN', 'Infinity', 'arguments', 'Buffer', 'Audio', 'AudioContext', 'webkitAudioContext'
  ]);

  function findUndefs(filePath) {
    const code = fs.readFileSync(filePath, 'utf8');
    const ast = acorn.parse(code, { ecmaVersion: 2022, sourceType: 'module', locations: true });
    const undefs = [];
    const addPat = (pat, sc) => {
      if (!pat) return;
      if (pat.type === 'Identifier') sc.add(pat.name);
      else if (pat.type === 'AssignmentPattern') addPat(pat.left, sc);
      else if (pat.type === 'RestElement') addPat(pat.argument, sc);
      else if (pat.type === 'ArrayPattern') pat.elements.forEach(e => addPat(e, sc));
      else if (pat.type === 'ObjectPattern') pat.properties.forEach(p => addPat(p.value || p.argument, sc));
    };
    function walk(node, scope, parent) {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach(n => walk(n, scope, parent)); return; }
      let sc = scope;
      if (['Program', 'BlockStatement', 'FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'CatchClause', 'ForStatement', 'ForInStatement', 'ForOfStatement'].includes(node.type)) {
        sc = new Set(scope);
        if (node.id && node.id.type === 'Identifier') {
          if (node.type === 'FunctionDeclaration') scope.add(node.id.name);
          else sc.add(node.id.name);
        }
        if (node.params) node.params.forEach(p => addPat(p, sc));
        if (node.param) addPat(node.param, sc);
        if (node.body && Array.isArray(node.body)) {
          for (const stmt of node.body) {
            if (stmt.type === 'FunctionDeclaration' && stmt.id) sc.add(stmt.id.name);
            if (stmt.type === 'ClassDeclaration' && stmt.id) sc.add(stmt.id.name);
            if (stmt.type === 'VariableDeclaration') stmt.declarations.forEach(d => addPat(d.id, sc));
            if (stmt.type === 'ImportDeclaration') stmt.specifiers.forEach(s => sc.add(s.local.name));
            if (stmt.type === 'ExportNamedDeclaration' && stmt.declaration) {
              const decl = stmt.declaration;
              if (decl.id) sc.add(decl.id.name);
              if (decl.declarations) decl.declarations.forEach(d => addPat(d.id, sc));
            }
          }
        }
        if (node.init && node.init.type === 'VariableDeclaration') node.init.declarations.forEach(d => addPat(d.id, sc));
        if (node.left && node.left.type === 'VariableDeclaration') node.left.declarations.forEach(d => addPat(d.id, sc));
      }
      if (node.type === 'Identifier') {
        const skip =
          (parent && parent.type === 'MemberExpression' && parent.property === node && !parent.computed) ||
          (parent && parent.type === 'Property' && parent.key === node && !parent.computed && !parent.shorthand) ||
          (parent && parent.type === 'MethodDefinition' && parent.key === node && !parent.computed) ||
          (parent && ['ImportSpecifier', 'ImportDefaultSpecifier', 'ImportNamespaceSpecifier', 'ExportSpecifier'].includes(parent.type)) ||
          (parent && ['LabeledStatement', 'BreakStatement', 'ContinueStatement'].includes(parent.type) && parent.label === node) ||
          (parent && parent.type === 'VariableDeclarator' && parent.id === node) ||
          (parent && ['FunctionDeclaration', 'FunctionExpression', 'ClassDeclaration'].includes(parent.type) && parent.id === node) ||
          (parent && parent.type === 'CatchClause' && parent.param === node) ||
          (parent && parent.type === 'UnaryExpression' && parent.operator === 'typeof');
        if (!skip && !sc.has(node.name) && !GLOBALS.has(node.name)) {
          undefs.push(`${node.name}:${node.loc.start.line}`);
        }
        return;
      }
      for (const k of Object.keys(node)) {
        if (['loc', 'start', 'end', 'type'].includes(k)) continue;
        if (['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type) && k === 'params') continue;
        if (node.type === 'CatchClause' && k === 'param') continue;
        if (node.type === 'VariableDeclarator' && k === 'id') continue;
        if (node.type === 'ImportDeclaration' || node.type === 'ExportSpecifier') continue;
        walk(node[k], sc, node);
      }
    }
    walk(ast, new Set(), null);
    return undefs;
  }

  for (const f of [
    'js/modules/circle/circle.vip-admin-bridge.js',
    'js/modules/circle/circle.auth-sync.js',
    'js/modules/circle/circle.module.js',
    'js/modules/admin/admin.module.js'
  ]) {
    const undefs = findUndefs(f);
    assert.deepEqual(undefs, [], `Undefined identifiers in ${f}: ${undefs.join(', ')}`);
  }
});

test('r344 Bug 1: applyCloudProfileToDevice persists sessionToken and flushes storage.saveState', () => {
  const src = fs.readFileSync('js/modules/circle/circle.auth-sync.js', 'utf8');
  assert.match(src, /sessionToken:\s*cloudProf\.sessionToken/, 'applyCloudProfileToDevice must persist sessionToken');
  assert.match(src, /storage\.saveState\(store\.getState\(\)\)/, 'authenticateAndSyncAccount must flush storage.saveState immediately after login');
  assert.match(src, /return\s*\{\s*ok:\s*false,\s*error:\s*'Ошибка применения профиля при входе/, 'catch block must not return ok:true on local exception');
});

test('r345: storage implements saveSpots and saveCatches and zero non-existent storage.* calls remain', () => {
  const storageCode = fs.readFileSync('js/core/storage.js', 'utf8');
  assert.match(storageCode, /\bsaveSpots\s*\(/, 'storage.saveSpots must exist');
  assert.match(storageCode, /\bsaveCatches\s*\(/, 'storage.saveCatches must exist');
  const idx = storageCode.indexOf('export const storage');
  const methods = new Set([...storageCode.slice(idx).matchAll(/^\s+(?:async\s+)?([A-Za-z0-9_$]+)\s*\(/gm)].map(m => m[1]));
  const browserStorageApi = new Set(['persist', 'persisted', 'estimate']);
  const checkFiles = [
    'js/modules/circle/circle.auth-sync.js',
    'js/modules/circle/circle.vip-admin-bridge.js',
    'js/modules/circle/circle.module.js',
    'js/modules/circle/circle.share-points.js',
    'js/modules/admin/admin.module.js'
  ];
  const missing = [];
  for (const f of checkFiles) {
    const code = fs.readFileSync(f, 'utf8');
    for (const m of code.matchAll(/\bstorage\.([A-Za-z0-9_$]+)\s*\(/g)) {
      if (!methods.has(m[1]) && !browserStorageApi.has(m[1])) {
        missing.push(f + ':storage.' + m[1]);
      }
    }
  }
  assert.deepEqual(missing, [], 'Missing storage methods: ' + missing.join(', '));
});
