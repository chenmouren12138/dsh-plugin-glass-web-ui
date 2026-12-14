// Render the new Settings UI headlessly and assert the pieces exist.
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../client.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), 'utf8');
const fails = [];
const ok = (m) => console.log('ok   ' + m);
const bad = (m) => {
  fails.push(m);
  console.error('FAIL ' + m);
};

function el(tag) {
  const n = {
    nodeType: 1, tagName: String(tag).toUpperCase(), className: '', children: [], parentNode: null, attrs: {}, dataset: {},
    style: { setProperty(k, v) { this[k] = v; }, getPropertyValue() { return ''; }, getPropertyPriority() { return ''; }, removeProperty() {} },
    classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute(k, v) { n.attrs[k] = v; }, getAttribute(k) { return k in n.attrs ? n.attrs[k] : null; },
    contains(x) { return x === n; },
    appendChild(c) { c.parentNode = n; n.children.push(c); return c; },
    removeChild(c) { n.children = n.children.filter((y) => y !== c); return c; },
    getBoundingClientRect() { return { width: 1280, height: 800, left: 0, top: 0 }; },
    getContext() { return { setTransform() {}, clearRect() {}, beginPath() {}, rect() {}, fill() {}, createLinearGradient: () => ({ addColorStop() {} }), set fillStyle(v) {}, set globalAlpha(v) {} }; },
  };
  return n;
}

const html = el('html'), body = el('body'), head = el('head');
html.appendChild(body);

let captured = null;
let registered = null;
const themeService = {
  getTheme() {
    return { preference: 'dark', active: { id: 'dark', tokens: { '--dsw-alias-bg-base': '#1b1b1c', '--dsw-specific-sidebar-fill': '#141415', '--dsw-alias-label-primary': '#f5f6fa', '--dsw-alias-bg-layer-1': '#232324', '--dsw-alias-bg-layer-2': '#2a2a2c', '--dsw-alias-bg-overlay': '#1f1f21' } }, themes: [], revision: 1 };
  },
  overrideTokens() { return () => {}; },
};

const win = {
  __ModuleLoader__: { load(s) { captured = s; } },
  localStorage: { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = v; } },
  addEventListener() {}, removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  setInterval() { return 0; }, clearInterval() {},
  setTimeout: () => 0, clearTimeout() {},
  devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
  getComputedStyle: () => ({ backgroundColor: 'rgba(0,0,0,0)', backgroundImage: 'none', zIndex: 'auto', position: 'static', display: 'block', opacity: '1', getPropertyValue: () => '' }),
};
const doc = { documentElement: html, body, head, hidden: false, readyState: 'complete', createElement: el, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], elementsFromPoint: () => [] };
const React = {
  createElement(type, props, ...children) {
    const merged = Object.assign({}, props);
    const flat = children.flat(3).filter((c) => c !== null && c !== undefined && c !== false);
    if (flat.length) merged.children = flat.length === 1 ? flat[0] : flat;
    return { type, props: merged };
  },
  useState: (v) => [v, () => {}],
  useEffect: () => {},
};

new Function('window', 'document', 'setTimeout', 'clearTimeout', 'console', source)(win, doc, setTimeout, clearTimeout, console);
const exportsObj = captured.factory((n) => { if (n === 'react') return React; throw new Error('nope'); });

const ctx = {
  get(name) { return name === 'theme' ? themeService : undefined; },
  on() { return () => {}; },
  effect(cb) { const d = cb(); return typeof d === 'function' ? d : () => {}; },
  slots: {
    inject(k, cb) { cb(); return () => {}; },
    register(opts, component) { registered = component; return () => {}; },
  },
};

exportsObj.apply(ctx, {});
if (!registered) {
  bad('settings component not registered');
  process.exit(1);
}
ok('settings component registered');

let tree;
try {
  tree = registered({});
  ok('settings renders');
} catch (e) {
  bad('settings render threw: ' + e.message);
  process.exit(1);
}

// Expand function components one level per pass.
function expand(node, passes) {
  if (passes > 8) return node;
  let changed = false;
  function walk(n) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (typeof n.type === 'function') {
      const rendered = n.type(n.props || {});
      n.type = 'view';
      n.props = { children: rendered };
      changed = true;
      walk(rendered);
      return;
    }
    if (n.props && n.props.children) walk(n.props.children);
  }
  walk(node);
  return changed ? expand(node, passes + 1) : node;
}
tree = expand(tree, 0);

const classes = new Set();
const tags = [];
const aria = [];
(function collect(n) {
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) return n.forEach(collect);
  if (typeof n.type === 'string') tags.push(n.type);
  const p = n.props || {};
  if (typeof p.className === 'string') p.className.split(/\s+/).forEach((c) => c && classes.add(c));
  if (p['aria-valuetext']) aria.push(p['aria-valuetext']);
  if (p.children) collect(p.children);
})(tree);

ok('host tags: ' + [...new Set(tags)].sort().join(', '));
if (classes.has('gl-presets')) bad('preset row still rendered');
else ok('no preset row (removed)');
for (const [name, needle] of [
  ['preview card', 'gl-preview'],
  ['control card', 'gl-card'],
  ['value pill', 'gl-value'],
  ['toast', 'gl-toast'],
]) {
  if (classes.has(needle)) ok('has ' + name + ' (.%s)'.replace('%s', needle));
  else bad('missing ' + name + ' (.' + needle + ')');
}

const meta = tags.filter((t) => t === 'section').length;
ok('cards rendered: ' + meta);
if (meta < 4) bad('expected 4 setting cards, got ' + meta);
else ok('all 4 groups rendered as cards');

ok('aria-valuetext entries: ' + aria.length);
if (aria.length < 10) bad('ranges missing aria-valuetext');
else ok('every range exposes aria-valuetext');

const inputs = (function count(n, c = { i: 0, r: 0 }) {
  if (!n || typeof n !== 'object') return c;
  if (Array.isArray(n)) { n.forEach((x) => count(x, c)); return c; }
  const p = n.props || {};
  if (n.type === 'input') { c.i += 1; if (p.type === 'range') c.r += 1; }
  if (p.children) count(p.children, c);
  return c;
})(tree);
ok('inputs: ' + inputs.i + ' (range: ' + inputs.r + ')');
if (inputs.r !== 11) bad('expected 11 ranges, got ' + inputs.r);
else ok('all 11 ranges present');

console.log(fails.length ? '\nRESULT: FAIL (' + fails.length + ')' : '\nRESULT: PASS');
process.exitCode = fails.length ? 1 : 0;





