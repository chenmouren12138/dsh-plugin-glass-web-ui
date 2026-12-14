// Light-theme adaptation: wash lifts toward white, lattice flips to a dark tint,
// dots deepen. Dark theme keeps the original composition.
import { readFileSync } from 'node:fs';

const CLIENT = new URL('../client.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const source = readFileSync(CLIENT, 'utf8');
const fails = [];
const ok = (m) => console.log('ok   ' + m);
const bad = (m) => {
  fails.push(m);
  console.error('FAIL ' + m);
};

function el(tag, opts = {}) {
  const n = {
    nodeType: 1, tagName: String(tag).toUpperCase(), className: '', children: [], parentNode: null, attrs: {}, dataset: {},
    style: {
      _p: {}, _s: {},
      setProperty(k, v) { this._p[k] = v; this._s[k] = v; },
      getPropertyValue(k) { return this._p[k] || ''; },
      getPropertyPriority() { return ''; },
      removeProperty(k) { delete this._p[k]; },
      set background(v) { this._bg = v; }, get background() { return this._bg; },
      set backgroundImage(v) { this._bgi = v; }, get backgroundImage() { return this._bgi; },
      set opacity(v) { this._op = v; }, get opacity() { return this._op; },
    },
    classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute(k, v) { n.attrs[k] = v; }, getAttribute(k) { return k in n.attrs ? n.attrs[k] : null; },
    contains(x) { return x === n || n.children.some((c) => c.contains && c.contains(x)); },
    appendChild(c) { c.parentNode = n; n.children.push(c); return c; },
    removeChild(c) { n.children = n.children.filter((y) => y !== c); return c; },
    getBoundingClientRect() { return { width: 1280, height: 800, left: 0, top: 0 }; },
    getContext() {
      // Memoised: the plugin grabs the context once, so the stub must be stable.
      if (n._ctx) return n._ctx;
      const stops = [];
      n._ctx = {
        setTransform() {}, clearRect() {}, beginPath() {}, rect() {}, fill() {},
        createLinearGradient() { return { addColorStop(p, c) { stops.push(c); } }; },
        __stops: stops,
        set fillStyle(v) {}, get fillStyle() { return ''; },
        set globalAlpha(v) {}, get globalAlpha() { return 1; },
      };
      return n._ctx;
    },
  };
  return n;
}

function run(theme) {
  const tokens = theme === 'light'
    ? { '--dsw-alias-bg-base': '#ffffff', '--dsw-alias-label-primary': '#0f1115', '--dsw-specific-sidebar-fill': '#f7f7f9' }
    : { '--dsw-alias-bg-base': '#1b1b1c', '--dsw-alias-label-primary': '#f5f6fa', '--dsw-specific-sidebar-fill': '#141415' };

  const html = el('html'), body = el('body'), app = el('div'), inner = el('div'), head = el('head');
  app.appendChild(inner);
  body.appendChild(app);
  html.appendChild(body);

  let captured = null;
  const themeService = {
    getTheme() { return { preference: theme, active: { id: theme, tokens: {} }, themes: [], revision: 1 }; },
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
  const grid = layer && layer.children.find((c) => c.className === 'gl-grid');
  const canvas = layer && layer.children.find((c) => c.className === 'gl-canvas');
  return {
    layerBg: (layer && layer.style.background) || '',
    gridImage: (grid && grid.style.backgroundImage) || '',
    spec: layer ? layer.style.getPropertyValue('--gl-spec') : '',
    canvas,
  };
}

const dark = run('dark');
const light = run('light');

const sum = (style) => {
  const m = /rgba\((\d+),\s*(\d+),\s*(\d+)/.exec(style);
  return m ? +m[1] + +m[2] + +m[3] : 0;
};

// 1. Wash must be lighter on the light theme (lifted pigment, softer alpha).
if (sum(light.layerBg) > sum(dark.layerBg)) ok('light wash is lifted toward white (' + sum(light.layerBg) + ' > ' + sum(dark.layerBg) + ')');
else bad('light wash not lifted (' + sum(light.layerBg) + ' vs ' + sum(dark.layerBg) + ')');

// 2. Lattice must flip from white to a dark tint.
if (dark.gridImage.includes('255,255,255') || dark.gridImage.includes('255, 255, 255')) ok('dark lattice is white');
else bad('dark lattice is not white: ' + dark.gridImage.slice(0, 60));
if (light.gridImage && !/rgba\(255,\s*255,\s*255/.test(light.gridImage)) ok('light lattice is not white');
else bad('light lattice is still white: ' + light.gridImage.slice(0, 80));

// 3. Particle dots must be deepened on light.
const parseStops = (canvas) => {
  try {
    const c2d = canvas.getContext('2d');
    return c2d.__stops || [];
  } catch {
    return [];
  }
};
const darkStops = parseStops(dark.canvas);
const lightStops = parseStops(light.canvas);
if (darkStops.length && lightStops.length) {
  const dSum = sum(darkStops[0]);
  const lSum = sum(lightStops[0]);
  if (lSum < dSum) ok('light dots deepened (' + lSum + ' < ' + dSum + ')');
  else bad('light dots not deepened (' + lSum + ' vs ' + dSum + ')');
} else {
  bad('dot palette not observable');
}

// 4. Specular should be calmer on light.
const ds = Number(dark.spec);
const ls = Number(light.spec);
if (ls < ds) ok('light specular is calmer (' + ls + ' < ' + ds + ')');
else bad('light specular not reduced (' + ls + ' vs ' + ds + ')');

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;
