// Crash regression: dragging 表面透明度 must not rebuild the token layer once per
// input event. Simulates a 60-event drag and counts theme.overrideTokens calls.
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
  '--dsw-alias-bg-layer-1': '#232324',
  '--dsw-alias-bg-layer-2': '#2a2a2c',
  '--dsw-alias-bg-overlay': '#1f1f21',
};

const html = el('html'), body = el('body'), app = el('div'), inner = el('div'), head = el('head');
app.appendChild(inner);
body.appendChild(app);
html.appendChild(body);

// rAF queue: the test flushes it once, like a browser frame.
const frames = [];
let captured = null
const overrideCalls = [];
const themeService = {
  getTheme() { return { preference: 'dark', active: { id: 'dark', tokens: {} }, themes: [], revision: 1 }; },
  overrideTokens(sourceId, payload) {
    overrideCalls.push({ sourceId, payload: JSON.parse(JSON.stringify(payload)) });
    return () => {};
  },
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
  addEventListener() {}, removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
  cancelAnimationFrame() {},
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

let storeRef = null;
const ctx = {
  get(name) { return name === 'theme' ? themeService : undefined; },
  on() { return () => {}; },
  effect(cb) { const d = cb(); return typeof d === 'function' ? d : () => {}; },
  slots: {
    inject(k, cb) { cb(); return () => {}; },
    register(opts, component) {
      // Reach the store through the settings component's props factory.
      storeRef = { component };
      return () => {};
    },
  },
};

exportsObj.apply(ctx, {});
overrideCalls.length = 0; // ignore the initial apply

// The store is internal; drive it through the settings component.
function getStore() {
  const wrap = storeRef && storeRef.component;
  const tree = wrap ? wrap() : null;
  // The slot wrapper is GlassSettings -> Settings(props) with store in props.
  let store = null;
  (function walk(node) {
    if (!node || typeof node !== 'object' || store) return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node.type === 'function' && node.props && node.props.store) store = node.props.store;
    if (node.props && node.props.children) walk(node.props.children);
  })(tree);
  return store;
}

const store = getStore();
if (!store) {
  if (storeRef && storeRef.component) {
    const t = storeRef.component();
  }
  bad('could not reach the store');
} else {
  ok('store reached');

  // Simulate a drag: 60 input events in quick succession.
  for (let i = 0; i < 60; i += 1) {
    store.set({ surface: Math.min(0.7, i * 0.0116) });
  }
  ok('queued rAF callbacks during drag: ' + frames.length + ' (was one apply per event before)');
  if (frames.length > 3) bad('surface updates were not coalesced (' + frames.length + ' frames queued)');
  else ok('updates coalesced into the next frame');

  if (overrideCalls.length > 0) bad('token layer rebuilt synchronously during the drag (' + overrideCalls.length + ')');
  else ok('no synchronous token rebuild while dragging');

  // Flush one frame: the final value should apply exactly once.
  const pending = frames.splice(0, frames.length);
  pending.forEach((fn) => fn());
  ok('after one frame: ' + overrideCalls.length + ' token rebuild(s)');
  if (overrideCalls.length !== 1) bad('expected exactly one rebuild after the frame, got ' + overrideCalls.length);
  else ok('single rebuild for the whole drag');

  // Repeating the same value must not rebuild again.
  const before = overrideCalls.length;
  store.set({ surface: Math.min(0.7, 59 * 0.0116) });
  frames.splice(0, frames.length).forEach((fn) => fn());
  if (overrideCalls.length === before) ok('unchanged value is skipped');
  else bad('unchanged value rebuilt the layer');
}

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;
