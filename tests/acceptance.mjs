// Final acceptance for @local/glass-liquid v6:
//  - the in-page title bar colour is written and restored
//  - the site-wide text token is NOT touched any more
//  - the layer + particles mount
//  - the settings page still renders every control
//  - the Host half exposes no caption route
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CLIENT = new URL('../client.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const HOST = new URL('../index.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const fails = [];
const ok = (m) => console.log('ok   ' + m);
const bad = (m) => {
  fails.push(m);
  console.error('FAIL ' + m);
};

function el(tag) {
  const n = {
    nodeType: 1, tagName: String(tag).toUpperCase(), className: '', children: [], parentNode: null, attrs: {}, dataset: {},
    style: { _p: {}, setProperty(k, v) { this._p[k] = v; }, getPropertyValue(k) { return this._p[k] || ''; }, getPropertyPriority() { return ''; }, removeProperty(k) { delete this._p[k]; } },
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    setAttribute(k, v) { n.attrs[k] = v; }, getAttribute(k) { return k in n.attrs ? n.attrs[k] : null; },
    removeAttribute(k) { delete n.attrs[k]; }, hasAttribute(k) { return k in n.attrs; },
    contains(x) { return x === n || n.children.some((c) => c.contains && c.contains(x)); },
    appendChild(c) { c.parentNode = n; n.children.push(c); return c; },
    removeChild(c) { n.children = n.children.filter((y) => y !== c); return c; },
    getBoundingClientRect() { return { width: 1280, height: 800, left: 0, top: 0 }; },
    getContext() { return { setTransform() {}, clearRect() {}, beginPath() {}, rect() {}, fill() {}, createLinearGradient: () => ({ addColorStop() {} }), set fillStyle(v) {}, set globalAlpha(v) {} }; },
  };
  return n;
}

const darkTokens = {
  '--dsw-alias-bg-base': '#1b1b1c',
  '--dsw-alias-label-primary': '#f5f6fa',
  '--dsw-specific-sidebar-fill': '#141415',
  '--dsw-alias-bg-layer-1': '#232324',
  '--dsw-alias-bg-layer-2': '#2a2a2c',
  '--dsw-alias-bg-overlay': '#1f1f21',
};

const html = el('html'), body = el('body'), app = el('div'), inner = el('div'), head = el('head');
app.appendChild(inner);
body.appendChild(app);
html.appendChild(body);

let captured = null;
const themeService = {
  getTheme() { return { preference: 'dark', active: { id: 'dark', tokens: {} }, themes: [], revision: 1 }; },
  overrideTokens() { return () => {}; },
};
const win = {
  __ModuleLoader__: { load(s) { captured = s; } },
  localStorage: { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = v; } },
  addEventListener() {}, removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  setInterval() { return 0; }, clearInterval() {},
  setTimeout() { return 0; }, clearTimeout() {},
  devicePixelRatio: 2, innerWidth: 1280, innerHeight: 800,
  getComputedStyle(node) {
    const isApp = node === app || node === inner;
    return { getPropertyValue: (k) => (isApp ? darkTokens[k] || '' : ''), backgroundColor: 'rgba(0,0,0,0)', backgroundImage: 'none', zIndex: 'auto', position: 'static', display: 'block', opacity: '1' };
  },
};
const doc = { documentElement: html, body, head, hidden: false, readyState: 'complete', createElement: el, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], elementsFromPoint: () => [] };
const React = {
  createElement(type, props, ...children) {
    const merged = Object.assign({}, props);
    const flat = children.flat(2).filter((c) => c !== null && c !== undefined && c !== false);
    if (flat.length) merged.children = flat.length === 1 ? flat[0] : flat;
    return { type, props: merged };
  },
  useState: (v) => [v, () => {}], useEffect: () => {},
};

new Function('window', 'document', 'setTimeout', 'clearTimeout', 'console', readFileSync(CLIENT, 'utf8'))(win, doc, setTimeout, clearTimeout, console);
const exportsObj = captured.factory((n) => { if (n === 'react') return React; throw new Error('nope'); });

const disposers = [];
let settingsComponent = null;
const ctx = {
  get(name) { return name === 'theme' ? themeService : undefined; },
  on() { return () => {}; },
  effect(cb) { const d = cb(); if (typeof d === 'function') disposers.push(d); return () => {}; },
  slots: { inject(k, cb) { cb(); return () => {}; }, register(opts, component) { settingsComponent = component; return () => {}; } },
};

exportsObj.apply(ctx, {});
ok('apply() completed');

// Layer mounted.
const host = body.children.find((c) => c.className === 'gl-host');
if (!host) bad('layer host missing');
else {
  const layer = host.children.find((c) => c.className === 'gl-layer');
  if (!layer) bad('layer missing');
  else {
    const kinds = layer.children.map((c) => c.className);
    ok('layer children: ' + kinds.length + ' (' + kinds.slice(0, 3).join(',') + '鈥?');
    if (!kinds.includes('gl-canvas')) bad('particle canvas missing');
    const canvas = layer.children.find((c) => c.className === 'gl-canvas');
    if (canvas) ok('canvas backing ' + canvas.width + 'x' + canvas.height);
  }
}

// Title bar token: written, and the global text token untouched.
const bar = body.style.getPropertyValue('--dsw-specific-sidebar-fill');
if (!bar) bad('title bar colour not written');
else ok('title bar colour written = ' + bar);
const text = body.style.getPropertyValue('--dsw-alias-label-primary');
if (text) bad('global text token must stay untouched, got ' + text);
else ok('global text token untouched (no UI tint side effect)');

// Settings page still renders.
if (!settingsComponent) bad('settings component missing');
else {
  let tree;
  try {
    tree = settingsComponent({});
    ok('settings renders');
  } catch (e) {
    bad('settings threw: ' + e.message);
  }
  if (tree) {
    // Expand nested function components (the slot entry wraps <Settings/>).
    for (let pass = 0; pass < 10; pass += 1) {
      let changed = false;
      (function expand(n) {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) return n.forEach(expand);
        if (typeof n.type === 'function') {
          const rendered = n.type(n.props || {});
          n.type = 'view';
          n.props = { children: rendered };
          changed = true;
          expand(rendered);
          return;
        }
        if (n.props && n.props.children) expand(n.props.children);
      })(tree);
      if (!changed) break;
    }

    let ranges = 0;
    let switches = 0;
    (function walk(n) {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(walk);
      const p = n.props || {};
      if (n.type === 'input' && p.type === 'range') ranges += 1;
      if (n.type === 'button' && p.role === 'switch') switches += 1;
      if (p.children) walk(p.children);
    })(tree);
    ok('controls: ' + ranges + ' ranges, ' + switches + ' switches');
    if (ranges !== 11) bad('expected 11 ranges, got ' + ranges);
    if (switches !== 2) bad('expected 2 switches, got ' + switches);
  }
}

// Teardown restores the host DOM.
disposers.reverse().forEach((d) => d());
if (body.style.getPropertyValue('--dsw-specific-sidebar-fill')) bad('title bar token not restored');
else ok('title bar token restored on dispose');
if (body.children.some((c) => c.className === 'gl-host')) bad('layer host not removed');
else ok('layer host removed on dispose');

// Host half: no caption route, config still validates.
const HostModule = await import(pathToFileURL(HOST).href);
const routes = [];
HostModule.apply({
  get: () => ({ register: (r) => { routes.push(r); return () => {}; } }),
  effect: (cb) => { cb(); return () => {}; },
});
if (routes.length) bad('host still registers ' + routes.length + ' route(s)');
else ok('host registers no route (caption attempt removed)');
const verdict = HostModule.Config['~standard'].validate({});
if (verdict.issues) bad('config validation failed: ' + JSON.stringify(verdict.issues));
else ok('config validates');

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;


