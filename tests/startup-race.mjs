// Startup race: while the window is hidden the canvas measures 0x0. The particle
// field must recover once layout exists instead of waiting for a manual resize.
import { readFileSync } from 'node:fs';

const CLIENT = new URL('../client.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const source = readFileSync(CLIENT, 'utf8');
const fails = [];
const ok = (m) => console.log('ok   ' + m);
const bad = (m) => {
  fails.push(m);
  console.error('FAIL ' + m);
};

let hidden = true; // the window has not been shown yet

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
    getBoundingClientRect() {
      return hidden
        ? { width: 0, height: 0, left: 0, top: 0 }
        : { width: 1280, height: 800, left: 0, top: 0 };
    },
    getContext() {
      if (n._ctx) return n._ctx;
      const stats = { rects: 0 };
      n._ctx = {
        stats,
        setTransform() {}, clearRect() {}, beginPath() {},
        rect() { stats.rects += 1; },
        fill() {},
        createLinearGradient() { return { addColorStop() {} }; },
        set fillStyle(v) {}, get fillStyle() { return ''; },
        set globalAlpha(v) {}, get globalAlpha() { return 1; },
      };
      return n._ctx;
    },
  };
  return n;
}

const tokens = {
  '--dsw-alias-bg-base': '#1b1b1c',
  '--dsw-alias-label-primary': '#f5f6fa',
  '--dsw-specific-sidebar-fill': '#141415',
};

const html = el('html'), body = el('body'), app = el('div'), inner = el('div'), head = el('head');
app.appendChild(inner);
body.appendChild(app);
html.appendChild(body);

const listeners = {};
let captured = null;
const themeService = {
  getTheme() { return { preference: 'dark', active: { id: 'dark', tokens: {} }, themes: [], revision: 1 }; },
  overrideTokens() { return () => {}; },
};
const storage = {
  data: {},
  getItem(k) { return k in this.data ? this.data[k] : null; },
  setItem(k, v) { this.data[k] = v; },
  removeItem(k) { delete this.data[k]; },
};

const win = {
  __ModuleLoader__: { load(s) { captured = s; } },
  localStorage: storage,
  addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
  removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter((f) => f !== fn); },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  setInterval() { return 0; }, clearInterval() {},
  setTimeout: () => 0, clearTimeout() {},
  devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
  getComputedStyle(node) {
    const isApp = node === app || node === inner;
    return {
      getPropertyValue: (k) => (isApp ? tokens[k] || '' : ''),
      backgroundColor: 'rgba(0,0,0,0)', backgroundImage: 'none',
      zIndex: 'auto', position: 'static', display: 'block', opacity: '1',
    };
  },
};
const doc = { documentElement: html, body, head, hidden: false, readyState: 'loading', createElement: el, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], elementsFromPoint: () => [] };
const React = {
  createElement(type, props, ...children) {
    const merged = Object.assign({}, props);
    const flat = children.flat(2).filter((c) => c !== null && c !== undefined && c !== false);
    if (flat.length) merged.children = flat.length === 1 ? flat[0] : flat;
    return { type, props: merged };
  },
  useState: (v) => [v, () => {}], useEffect: () => {},
};

new Function('window', 'document', 'setTimeout', 'clearTimeout', 'console', source)(win, doc, setTimeout, clearTimeout, console);
const exportsObj = captured.factory((n) => { if (n === 'react') return React; throw new Error('nope'); });

const ctx = {
  get(name) { return name === 'theme' ? themeService : undefined; },
  on() { return () => {}; },
  effect(cb) { const d = cb(); return typeof d === 'function' ? d : () => {}; },
  slots: { inject(k, cb) { cb(); return () => {}; }, register() { return () => {}; } },
};

// Hidden window at mount time.
exportsObj.apply(ctx, {});

const glHost = body.children.find((c) => c.className === 'gl-host');
const layer = glHost && glHost.children.find((c) => c.className === 'gl-layer');
const canvas = layer && layer.children.find((c) => c.className === 'gl-canvas');

if (!canvas) {
  bad('canvas missing');
} else {
  ok('canvas mounted');
  const before = canvas._ctx ? canvas._ctx.stats.rects : 0;
  if (before === 0) ok('nothing drawn while the window is hidden (expected)');
  else bad('unexpected draw while hidden: ' + before);

  // Window becomes visible.
  hidden = false;
  const loadFns = listeners['load'] || [];
  if (!loadFns.length) bad('no load listener registered');
  else {
    ok('load listener registered');
    loadFns.forEach((fn) => fn());
    const rects = canvas._ctx.stats.rects;
    if (rects > 1000) ok('particle field appears once laid out: ' + rects + ' dots');
    else bad('still no particles after layout (' + rects + ' dots)');
  }
}

if (source.includes('function retryLater')) ok('zero-size retry implemented');
else bad('no zero-size retry');
if (source.includes('new window.ResizeObserver')) ok('layout observer implemented');
else bad('no layout observer');

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;
