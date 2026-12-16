import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const acorn = require('/usr/share/nodejs/acorn/dist/acorn.js');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const BUILTINS = new Set([
  'undefined', 'null', 'true', 'false', 'NaN', 'Infinity', 'globalThis', 'window', 'self', 'document',
  'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'indexedDB', 'crypto', 'performance',
  'console', 'Math', 'Number', 'String', 'Boolean', 'Array', 'Object', 'Map', 'Set', 'WeakMap', 'WeakSet',
  'Date', 'RegExp', 'Error', 'TypeError', 'RangeError', 'SyntaxError', 'Promise', 'JSON', 'URL', 'URLSearchParams',
  'Blob', 'File', 'FileReader', 'FormData', 'Headers', 'Request', 'Response', 'fetch', 'AbortController',
  'AbortSignal', 'Event', 'CustomEvent', 'MutationObserver', 'ResizeObserver', 'IntersectionObserver',
  'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
  'queueMicrotask', 'atob', 'btoa', 'TextEncoder', 'TextDecoder', 'Uint8Array', 'Int8Array', 'Uint16Array',
  'Uint32Array', 'Int32Array', 'Int16Array', 'Uint8ClampedArray', 'Float32Array', 'Float64Array',
  'ArrayBuffer', 'DataView', 'Symbol', 'Reflect', 'Proxy', 'Intl', 'WebAssembly', 'Worker', 'Notification',
  'Audio', 'AudioContext', 'webkitAudioContext', 'Image', 'CanvasRenderingContext2D', 'Path2D', 'DOMParser',
  'XMLSerializer', 'WebSocket', 'BroadcastChannel', 'MessageChannel', 'structuredClone', 'encodeURIComponent',
  'decodeURIComponent', 'encodeURI', 'decodeURI', 'escape', 'unescape', 'isNaN', 'isFinite', 'parseInt',
  'parseFloat', 'eval', 'Function', 'arguments', 'this', 'super', 'Storage', 'DeviceOrientationEvent',
  'DecompressionStream', 'CompressionStream',
  'L', 'maplibregl', 'Telegram', 'AndroidBridge', 'Capacitor', 'process', 'Buffer', 'require', 'module', 'exports',
  'importScripts', 'caches', 'clients', 'ServiceWorkerGlobalScope', 'matchMedia', 'getComputedStyle',
  'devicePixelRatio', 'innerWidth', 'innerHeight', 'scrollY', 'scrollX', 'scrollTo', 'alert', 'confirm', 'prompt',
  'open', 'close', 'print', 'focus', 'blur', 'postMessage', 'addEventListener', 'removeEventListener',
  'dispatchEvent', 'HTMLCanvasElement', 'HTMLElement', 'Element', 'Node', 'SVGElement', 'SpeechSynthesisUtterance',
  'speechSynthesis', 'OffscreenCanvas', 'createImageBitmap', 'CSS', 'screen', 'visualViewport'
]);

function walkFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'dist' || ent.name === 'vendor' || ent.name === 'node_modules') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, out);
    else if (ent.isFile() && (ent.name.endsWith('.js') || ent.name.endsWith('.mjs')) && ent.name !== 'app.bundle.js') {
      out.push(full);
    }
  }
  return out;
}

function collectPatternNames(pat, set) {
  if (!pat) return;
  switch (pat.type) {
    case 'Identifier': set.add(pat.name); break;
    case 'ObjectPattern': pat.properties.forEach(p => collectPatternNames(p.type === 'RestElement' ? p.argument : p.value, set)); break;
    case 'ArrayPattern': pat.elements.forEach(e => collectPatternNames(e, set)); break;
    case 'AssignmentPattern': collectPatternNames(pat.left, set); break;
    case 'RestElement': collectPatternNames(pat.argument, set); break;
  }
}

function checkFileAst(file) {
  const code = fs.readFileSync(file, 'utf8');
  let ast;
  try {
    ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  } catch (e) {
    try {
      ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
    } catch (e2) {
      return [{ line: 1, name: 'PARSE_ERROR: ' + e.message }];
    }
  }

  const scopes = [new Set(BUILTINS)];
  function isDeclared(name) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) return true;
    }
    return false;
  }

  function hoistVars(node, targetScope) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') {
      if (node.type === 'FunctionDeclaration' && node.id) targetScope.add(node.id.name);
      return;
    }
    if (node.type === 'VariableDeclaration' && node.kind === 'var') {
      for (const d of node.declarations) collectPatternNames(d.id, targetScope);
    }
    for (const k of Object.keys(node)) {
      if (k === 'loc' || k === 'start' || k === 'end') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => hoistVars(c, targetScope));
      else if (v && typeof v.type === 'string') hoistVars(v, targetScope);
    }
  }

  function hoistLexical(stmts, targetScope) {
    if (!Array.isArray(stmts)) return;
    for (const s of stmts) {
      if (!s) continue;
      if (s.type === 'VariableDeclaration' && s.kind !== 'var') {
        for (const d of s.declarations) collectPatternNames(d.id, targetScope);
      } else if (s.type === 'FunctionDeclaration' && s.id) {
        targetScope.add(s.id.name);
      } else if (s.type === 'ClassDeclaration' && s.id) {
        targetScope.add(s.id.name);
      } else if (s.type === 'ImportDeclaration') {
        for (const sp of s.specifiers) if (sp.local) targetScope.add(sp.local.name);
      } else if (s.type === 'ExportNamedDeclaration' && s.declaration) {
        hoistLexical([s.declaration], targetScope);
      } else if (s.type === 'ExportDefaultDeclaration' && s.declaration && s.declaration.id) {
        targetScope.add(s.declaration.id.name);
      }
    }
  }

  const rootScope = new Set();
  scopes.push(rootScope);
  hoistVars(ast, rootScope);
  hoistLexical(ast.body, rootScope);

  const missing = [];

  function visit(node) {
    if (!node || typeof node !== 'object') return;
    switch (node.type) {
      case 'BlockStatement': {
        const s = new Set();
        scopes.push(s);
        hoistLexical(node.body, s);
        node.body.forEach(st => visit(st));
        scopes.pop();
        return;
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const s = new Set();
        scopes.push(s);
        if (node.init && node.init.type === 'VariableDeclaration' && node.init.kind !== 'var') {
          node.init.declarations.forEach(d => collectPatternNames(d.id, s));
        }
        if (node.left && node.left.type === 'VariableDeclaration' && node.left.kind !== 'var') {
          node.left.declarations.forEach(d => collectPatternNames(d.id, s));
        }
        for (const k of ['init', 'left', 'right', 'test', 'update', 'body']) {
          if (node[k]) visit(node[k]);
        }
        scopes.pop();
        return;
      }
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const s = new Set();
        scopes.push(s);
        if (node.id && node.type !== 'FunctionDeclaration') s.add(node.id.name);
        node.params.forEach(p => collectPatternNames(p, s));
        if (node.body.type === 'BlockStatement') {
          hoistVars(node.body, s);
          hoistLexical(node.body.body, s);
          node.body.body.forEach(st => visit(st));
        } else {
          visit(node.body);
        }
        scopes.pop();
        return;
      }
      case 'CatchClause': {
        const s = new Set();
        scopes.push(s);
        if (node.param) collectPatternNames(node.param, s);
        if (node.body) {
          hoistLexical(node.body.body, s);
          node.body.body.forEach(st => visit(st));
        }
        scopes.pop();
        return;
      }
      case 'ClassDeclaration':
      case 'ClassExpression': {
        if (node.superClass) visit(node.superClass);
        const s = new Set();
        if (node.id) s.add(node.id.name);
        scopes.push(s);
        visit(node.body);
        scopes.pop();
        return;
      }
      case 'MemberExpression': {
        visit(node.object);
        if (node.computed) visit(node.property);
        return;
      }
      case 'Property': {
        if (node.computed) visit(node.key);
        visit(node.value);
        return;
      }
      case 'MethodDefinition':
      case 'PropertyDefinition': {
        if (node.computed) visit(node.key);
        if (node.value) visit(node.value);
        return;
      }
      case 'VariableDeclarator': {
        if (node.init) visit(node.init);
        return;
      }
      case 'ImportDeclaration':
      case 'ExportSpecifier':
      case 'LabeledStatement':
      case 'BreakStatement':
      case 'ContinueStatement':
        return;
      case 'ExportNamedDeclaration': {
        if (node.declaration) visit(node.declaration);
        return;
      }
      case 'UnaryExpression': {
        if (node.operator === 'typeof' && node.argument.type === 'Identifier') return;
        visit(node.argument);
        return;
      }
      case 'Identifier': {
        if (!isDeclared(node.name)) {
          missing.push({ line: node.loc.start.line, name: node.name });
        }
        return;
      }
    }
    for (const k of Object.keys(node)) {
      if (k === 'loc' || k === 'start' || k === 'end') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => visit(c));
      else if (v && typeof v.type === 'string') visit(v);
    }
  }

  ast.body.forEach(st => visit(st));
  return missing;
}

test('AST audit: zero undeclared identifiers across all js/ source files', () => {
  const files = walkFiles(path.join(ROOT, 'js')).sort();
  assert.ok(files.length >= 25, `Expected >=25 JS files, found ${files.length}`);
  const failures = [];
  for (const f of files) {
    const m = checkFileAst(f);
    if (m.length > 0) {
      const rel = path.relative(ROOT, f);
      failures.push(`${rel}: ${m.map(x => `L${x.line}:${x.name}`).join(', ')}`);
    }
  }
  assert.deepEqual(failures, [], `Undeclared identifiers found:\n${failures.join('\n')}`);
});
