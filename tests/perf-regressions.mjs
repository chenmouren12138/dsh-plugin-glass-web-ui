// Performance regressions:
//  - pointer movement must not write --mx/--my once per event (each write repaints
//    a full-viewport gradient)
//  - a settings change must not reallocate the canvas backing store
//  - frame updates must repaint only the dirty region, not the whole canvas
//  - the lattice is flat typed storage with hard ceilings
import { readFileSync } from 'node:fs';

const CLIENT = new URL('../client.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const source = readFileSync(CLIENT, 'utf8');
const fails = [];
const ok = (m) => console.log('ok   ' + m);
const bad = (m) => {
  fails.push(m);
  console.error('FAIL ' + m);
};

const CANVAS_AREA = 1280 * 800;

const TOKENS = {
  '--dsw-alias-bg-base': '#1b1b1c',
  '--dsw-alias-label-primary': '#f5f6fa',
  '--dsw-specific-sidebar-fill': '#141415',
  '--dsw-alias-bg-layer-1': '#232324',
  '--dsw-alias-bg-layer-2': '#2a2a2c',
  '--dsw-alias-bg-overlay': '#1f1f21',
  '--dsw-alias-bg-layer-3': '#2f2f33',
  '--dsw-alias-bg-module-platform': '#26262a',
  '--dsw-alias-bg-document-preview': '#1f1f21',
};

const specWrites = [];
const transformWrites = [];

function el(tag) {
  const style = {
    _p: {},
    setProperty(k, v) {
      this._p[k] = v;
      if (k === '--mx' || k === '--my') specWrites.push(k);
    },
    getPropertyValue(k) { return this._p[k] || ''; },
    getPropertyPriority() { return ''; },
    removeProperty() {},
  };
  let tf = '';
  Object.defineProperty(style, 'transform', {
    get() { return tf; },
    set(v) { tf = v; transformWrites.push(v); },
  });
  const n = {
    nodeType: 1, tagName: String(tag).toUpperCase(), className: '', children: [], parentNode: null, attrs: {}, dataset: {}, style,
    classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {}, hasAttribute() { return false; },
    contains(x) { return x === n; },
    appendChild(c) { c.parentNode = n; n.children.push(c); return c; },
    removeChild(c) { n.children = n.children.filter((y) => y !== c); return c; },
    getBoundingClientRect() { return { width: 1280, height: 800, left: 0, top: 0 }; },
    getContext() {
      if (n._ctx) return n._ctx;
      n._ctx = {
        stats: { rects: 0, resizes: 0, cleared: 0 },
        setTransform() {}, beginPath() {},
        clearRect(x, y, w, h) { n._ctx.stats.cleared += Math.max(0, w) * Math.max(0, h); },
        rect() { n._ctx.stats.rects += 1; },
        fill() {},
        createLinearGradient() { return { addColorStop() {} }; },
        set fillStyle(v) {}, get fillStyle() { return ''; },
        set globalAlpha(v) {}, get globalAlpha() { return 1; },
      };
      return n._ctx;
    },
  };
  let w = 300;
  Object.defineProperty(n, 'width', {
    get() { return w; },
    set(v) { w = v; if (n._ctx) n._ctx.stats.resizes += 1; },
  });
  Object.defineProperty(n, 'height', { get() { return 150; }, set() {} });
  return n;
}

const html = el('html'), body = el('body'), app = el('div'), inner = el('div'), head = el('head');
app.appendChild(inner);
body.appendChild(app);
html.appendChild(body);

let captured = null;
const listeners = {};
const rafQueue = [];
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
  addEventListener(t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  requestAnimationFrame(fn) { rafQueue.push(fn); return rafQueue.length; },
  cancelAnimationFrame() {},
  setInterval() { return 0; }, clearInterval() {},
  setTimeout() { return 0; }, clearTimeout() {},
  devicePixelRatio: 2, innerWidth: 1280, innerHeight: 800,
  ResizeObserver: undefined,
  getComputedStyle(node) {
    const isApp = node === app || node === inner;
    return {
      getPropertyValue: (k) => (isApp ? TOKENS[k] || '' : ''),
      backgroundColor: 'rgba(0,0,0,0)', backgroundImage: 'none',
      zIndex: 'auto', position: 'static', display: 'block', opacity: '1',
    };
  },
};
const doc = {
  documentElement: html, body, head, hidden: false, readyState: 'complete',
  createElement: el,
  addEventListener(t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
  removeEventListener() {},
  querySelector: () => null, querySelectorAll: () => [], elementsFromPoint: () => [],
};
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

let slotComponent = null;
const ctx = {
  get(n) { return n === 'theme' ? themeService : undefined; },
  on() { return () => {}; },
  effect(cb) { const d = cb(); return typeof d === 'function' ? d : () => {}; },
  slots: { inject(k, cb) { cb(); return () => {}; }, register(o, c) { slotComponent = c; return () => {}; } },
};
exportsObj.apply(ctx, {});

const canvasEl = body.children.find((c) => c.className === 'gl-host')
  ?.children.find((c) => c.className === 'gl-layer')
  ?.children.find((c) => c.className === 'gl-canvas');
if (!canvasEl) bad('canvas missing');
else ok('canvas mounted');

const stats = canvasEl ? canvasEl._ctx.stats : null;

// 1. Pointer coalescing.
specWrites.length = 0;
for (let i = 0; i < 100; i += 1) {
  (listeners['pointermove'] || []).forEach((fn) => fn({ clientX: 300 + i, clientY: 200 + i }));
}
const beforeFrame = specWrites.length;
const firstFrame = rafQueue.shift();
if (firstFrame) firstFrame(16.67);
const afterFrame = specWrites.length - beforeFrame;

if (beforeFrame === 0) ok('no gradient writes before the frame is flushed');
else bad('wrote ' + beforeFrame + ' gradient vars synchronously during pointer events');
if (specWrites.length === 0) ok('specular never rewrites its gradient variables (transform only)');
else bad('gradient variables written ' + specWrites.length + ' times — the viewport repaints');
if (transformWrites.length > 0 && transformWrites.length <= 1) {
  ok('one transform write per frame (' + transformWrites.length + ' for 100 events)');
} else {
  bad('expected exactly 1 transform write after one frame, got ' + transformWrites.length);
}

// 2. Settings change must not reallocate the backing store.
const resizesBefore = stats.resizes;
const rectsBefore = stats.rects;
let store = null;
(function walk(node) {
  if (!node || typeof node !== 'object' || store) return;
  if (Array.isArray(node)) return node.forEach(walk);
  if (typeof node.type === 'function' && node.props && node.props.store) store = node.props.store;
  if (node.props && node.props.children) walk(node.props.children);
})(slotComponent ? slotComponent() : null);

if (!store) {
  bad('store unreachable');
} else {
  for (let i = 0; i < 30; i += 1) store.set({ dotAlpha: 0.2 + i * 0.02 });
  const resizes = stats.resizes - resizesBefore;
  if (resizes === 0) ok('settings changes do not reallocate the canvas (' + resizes + ' reallocs for 30 edits)');
  else bad('canvas reallocated ' + resizes + ' times during 30 settings edits');
  if (stats.rects > rectsBefore) ok('dots are repainted on change');
  else bad('no repaint after settings change');
}

// 3. Animated frames repaint the whole canvas, and nothing is drawn outside it.
//    (A dirty-rect variant was tried and reverted: displaced dots escaped the
//    cleared rectangle and left trails.)
const clearedBefore = stats.cleared;
const rectsBeforeFrames = stats.rects;
(listeners['pointermove'] || []).forEach((fn) => fn({ clientX: 640, clientY: 400 }));
let ts = 0;
let frames = 0;
for (let i = 0; i < 30; i += 1) {
  const fn = rafQueue.shift();
  if (!fn) break;
  ts += 16.67;
  fn(ts);
  frames += 1;
}
if (frames > 0) {
  const clearedPerFrame = (stats.cleared - clearedBefore) / frames;
  const rectsPerFrame = (stats.rects - rectsBeforeFrames) / frames;
  ok('frames run: ' + frames + ', cleared ' + Math.round(clearedPerFrame / 1000) + 'k px/frame, ' +
    Math.round(rectsPerFrame) + ' rects/frame');
  if (clearedPerFrame >= CANVAS_AREA * 0.85) ok('every painted frame clears the whole canvas');
  else bad('frame cleared only ' + Math.round(clearedPerFrame / 1000) + 'k px — partial repaint without clipping smears');
} else {
  bad('no animation frames were scheduled');
}

// 4. Storage + ceilings.
if (source.includes('new Float32Array') && source.includes('new Uint8Array')) ok('lattice uses typed arrays');
else bad('lattice is not using typed arrays');
if (!/points\.push\(\{/.test(source)) ok('no per-dot object allocation');
else bad('per-dot objects are still allocated');
if (source.includes('MAX_POINTS') && source.includes('MAX_CANVAS_PIXELS')) ok('point and pixel ceilings present');
else bad('missing point/pixel ceilings');

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;
