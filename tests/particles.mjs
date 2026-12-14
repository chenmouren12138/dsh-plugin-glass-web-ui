// Density ceiling, dot-size default and damping default.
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
      const stats = { rects: 0, fills: 0, batches: 0 };
      n._ctx = {
        stats,
        setTransform() {}, clearRect() {}, beginPath() {},
        rect() { stats.rects += 1; },
        fill() { stats.fills += 1; },
        createLinearGradient() { return { addColorStop() {} }; },
        set fillStyle(v) {}, get fillStyle() { return ''; },
        set globalAlpha(v) { stats.batches += 1; }, get globalAlpha() { return 1; },
      };
      return n._ctx;
    },
  };
  return n;
}

function run(prefs) {
  const tokens = {
    '--dsw-alias-bg-base': '#1b1b1c',
    '--dsw-alias-label-primary': '#f5f6fa',
    '--dsw-specific-sidebar-fill': '#141415',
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
  const storage = {
    data: prefs ? { 'dsh.glass-liquid.v4': JSON.stringify(prefs) } : {},
    getItem(k) { return k in this.data ? this.data[k] : null; },
    setItem(k, v) { this.data[k] = v; },
    removeItem(k) { delete this.data[k]; },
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
  const ctx = {
    get(name) { return name === 'theme' ? themeService : undefined; },
    on() { return () => {}; },
    effect(cb) { const d = cb(); return typeof d === 'function' ? d : () => {}; },
    slots: { inject(k, cb) { cb(); return () => {}; }, register() { return () => {}; } },
  };
  exportsObj.apply(ctx, {});

  const host = body.children.find((c) => c.className === 'gl-host');
  const layer = host && host.children.find((c) => c.className === 'gl-layer');
  const canvas = layer && layer.children.find((c) => c.className === 'gl-canvas');
  return canvas && canvas._ctx ? canvas._ctx.stats : null;
}

// Default density (3x) should be the same lattice as before.
const base = run();
ok('default lattice: ' + base.rects + ' dots, ' + base.batches + ' batches');

// 8x is the new ceiling and must actually be denser.
const dense = run({ sub: 8 });
if (dense.rects > base.rects * 5) ok('8x density renders ' + dense.rects + ' dots');
else bad('8x density did not increase the lattice (' + dense.rects + ' vs ' + base.rects + ')');

// Dense lattices use fewer batches to keep the paint loop cheap.
if (dense.batches < base.batches) ok('dense mode trims alpha batches (' + dense.batches + ' < ' + base.batches + ')');
else bad('dense mode still uses ' + dense.batches + ' batches');

// Defaults.
if (/dotSize: 1,/.test(source)) ok('default dot size is 1px');
else bad('default dot size is not 1px');
if (source.includes('damping: 0.98,')) ok('default damping is the maximum (0.98)');
else bad('default damping is not 0.98');
if (source.includes("max: 8, step: 1, unit: 'x'")) ok('density slider reaches 8x');
else bad('density slider ceiling not raised');

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;
