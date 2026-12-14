// Disabling the plugin must forget tuned values so the next enable starts from
// the default 淡雅 look.
import { readFileSync } from 'node:fs';

const CLIENT = new URL('../client.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const source = readFileSync(CLIENT, 'utf8');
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
    getContext() {
      if (n._ctx) return n._ctx;
      n._ctx = {
        setTransform() {}, clearRect() {}, beginPath() {}, rect() {}, fill() {},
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

function harness(storage) {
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
    localStorage: storage,
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setInterval() { return 0; }, clearInterval() {},
    setTimeout() { return 0; }, clearTimeout() {},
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

  new Function('window', 'document', 'setTimeout', 'clearTimeout', 'console', source)(win, doc, setTimeout, clearTimeout, console);
  const exportsObj = captured.factory((n) => { if (n === 'react') return React; throw new Error('nope'); });

  const disposers = [];
  const ctx = {
    get(name) { return name === 'theme' ? themeService : undefined; },
    on() { return () => {}; },
    effect(cb) { const d = cb(); if (typeof d === 'function') disposers.push(d); return () => {}; },
    slots: { inject(k, cb) { cb(); return () => {}; }, register() { return () => {}; } },
  };
  exportsObj.apply(ctx, {});

  function layerBg() {
    const host = body.children.find((c) => c.className === 'gl-host');
    const layer = host && host.children.find((c) => c.className === 'gl-layer');
    return (layer && layer.style.background) || '';
  }
  return { disposers, layerBg };
}

// Storage that survives the "disable" so we can prove it is cleared.
const storage = {
  data: { 'dsh.glass-liquid.v4': JSON.stringify({ glow: 0.9, accent: '#ff0000' }) },
  getItem(k) { return k in this.data ? this.data[k] : null; },
  setItem(k, v) { this.data[k] = v; },
  removeItem(k) { delete this.data[k]; },
};

const KEY = 'dsh.glass-liquid.v4';
if (source.includes("'dsh.glass-liquid.v4'")) ok('storage key bumped to v4 (old saved values are ignored)');
else bad('storage key not bumped');

const first = harness(storage);
if (!(KEY in storage.data)) bad('pre-seed was cleared before it could be read');
else ok('saved values load while the plugin runs');

const tuned = first.layerBg();
first.disposers.reverse().forEach((d) => d());
if (KEY in storage.data) bad('disable did not forget the tuned values');
else ok('disable forgets persisted values');

const second = harness(storage);
const fresh = second.layerBg();
if (fresh && tuned && fresh !== tuned) ok('re-enable starts from the default look (layer differs from the tuned one)');
else bad('re-enable reused the tuned look');
if (fresh.includes('143,123,255') || fresh.includes('143, 123, 255')) ok('default accent is the 淡雅 lavender (#8f7bff)');
else bad('default accent is not 淡雅: ' + fresh.slice(0, 80));

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;
