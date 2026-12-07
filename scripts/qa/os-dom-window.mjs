// Installed-OS QA adapter: read the rendered DOM; act only through documented
// acdev desktop input/window keys. This is NOT a system semantic-tree or agent
// approval test. No DOM click(), value assignment, storage seeding or CRM writes.
import assert from 'node:assert/strict';
import { installedInput } from './os-native-input.mjs';
import { waitForInputSettlement } from './input-settlement.mjs';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const encodeName = value => value instanceof RegExp ? { pattern: value.source, flags: value.flags.replace(/[gy]/g, '') } : value;

// Self-contained and serialized into the observed page. Every operation here
// is a read; the returned Elements never leave that observation invocation.
function findNodes(plan, root = document) {
  const normalize = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  // Cache only within this one read-only observation. Large settings pages
  // share many ancestors; do not force the native style bridge once per leaf.
  const styles = new WeakMap();
  const styleOf = element => {
    if (!styles.has(element)) styles.set(element, getComputedStyle(element));
    return styles.get(element);
  };
  const selectors = {
    button: 'button,[role="button"],input[type="submit"],input[type="button"]',
    link: 'a[href],[role="link"]', textbox: 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="file"]),textarea,[role="textbox"]',
    table: 'table,[role="table"]', row: 'tr,[role="row"]',
    cell: 'td,[role="cell"],[role="gridcell"]', heading: 'h1,h2,h3,h4,h5,h6,[role="heading"]',
    group: 'fieldset,[role="group"]', region: '[role="region"]',
    dialog: 'dialog,[role="dialog"]', clickable: 'a,button,div,span,label,[role="option"],[role="menuitem"]',
  };
  const displayed = element => {
    const rect = element.getBoundingClientRect();
    for (let p = element; p; p = p.parentElement) {
      const style = styleOf(p);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0' || p.getAttribute('aria-hidden') === 'true') return false;
    }
    if (rect.width > 0 && rect.height > 0) return true;
    // This old native renderer reports zero rectangles on real table rows,
    // while their cells/controls have proper layout. Keep structural nodes for
    // relationship-scoped selectors; do not treat hidden ancestors as visible.
    if (!['TR','TD','TH','TBODY','THEAD','TFOOT','FIELDSET'].includes(element.tagName) &&
      !['row','cell','gridcell','group'].includes(element.getAttribute('role'))) return false;
    return Array.from(element.children).some(displayed);
  };
  const names = (element, role) => {
    const labelled = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
      .map(id => document.getElementById(id)?.textContent ?? '').join(' ');
    const aria = element.getAttribute('aria-label') || labelled;
    if (aria) return [normalize(aria)];
    if (role === 'textbox') return [element.placeholder, ...(Array.from(element.labels ?? []).map(label => label.textContent)), element.title].filter(Boolean).map(normalize);
    return [normalize(element.innerText ?? element.textContent)];
  };
  const matches = (value, wanted, exact = true) => wanted === undefined ||
    (typeof wanted === 'object' ? new RegExp(wanted.pattern, wanted.flags).test(value) : exact ? value === normalize(wanted) : value.includes(normalize(wanted)));
  let nodes = [root];
  for (const op of plan) {
    if (op.kind === 'select') {
      const selector = op.selector ?? selectors[op.role];
      if (!selector) throw new Error(`Unsupported observed role: ${op.role}`);
      nodes = [...new Set(nodes.flatMap(node => Array.from(node.querySelectorAll(selector))))]
        .filter(element => (op.name === undefined || names(element, op.role).some(name => matches(name, op.name, op.exact))) && displayed(element));
      if (op.role === 'clickable' && op.name !== undefined) {
        // Upstream clickable text often has nested spans. Use its innermost
        // visible matching element, not every ancestor with the same text.
        const set = new Set(nodes);
        nodes = nodes.filter(element => !Array.from(element.querySelectorAll('*')).some(child => set.has(child)));
      }
    } else if (op.kind === 'filter') {
      nodes = nodes.filter(element => (!op.has || findNodes(op.has, element).length > 0) &&
        (op.hasText === undefined || matches(normalize(element.innerText), op.hasText, false)));
    } else if (op.kind === 'index') {
      const index = op.index < 0 ? nodes.length + op.index : op.index;
      nodes = nodes[index] ? [nodes[index]] : [];
    } else throw new Error('Unsupported observed locator operation.');
  }
  return nodes;
}

// Test-only export; this helper is not shipped in the application package.
export { findNodes as findInstalledNodes };

function describeNodes(nodes) {
  return nodes.map(element => {
    let r = element.getBoundingClientRect();
    if (!r.width || !r.height) {
      const boxes = Array.from(element.querySelectorAll('*')).map(e => e.getBoundingClientRect()).filter(box => box.width > 0 && box.height > 0);
      if (boxes.length) {
        const left = Math.min(...boxes.map(box => box.left)), right = Math.max(...boxes.map(box => box.right));
        const top = Math.min(...boxes.map(box => box.top)), bottom = Math.max(...boxes.map(box => box.bottom));
        r = { left, right, top, bottom, width: right-left, height: bottom-top };
      }
    }
    const left = Math.max(0, r.left), right = Math.min(innerWidth, r.right);
    const top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
    let scroll;
    for (let p = element.parentElement; p; p = p.parentElement) {
      const style = getComputedStyle(p), box = p.getBoundingClientRect();
      if (!/auto|scroll/.test(style.overflowY) || p.scrollHeight <= p.clientHeight + 2 || box.width <= 0 || box.height <= 0) continue;
      const a = Math.max(0, box.top), b = Math.min(innerHeight, box.bottom);
      const l = Math.max(0, box.left), h = Math.min(innerWidth, box.right);
      if (b - a < 20 || h - l < 20) continue;
      scroll = { x: (l + h) / 2, y: (a + b) / 2, dy: r.top < a ? Math.max(-600, r.top - a - 40) : Math.min(600, r.bottom - b + 40) };
      break;
    }
    return { x: (left + right) / 2, y: (top + bottom) / 2,
      visible: right > left && bottom > top,
      fullyVisible: left <= r.left + 1 && right >= r.right - 1 && top <= r.top + 1 && bottom >= r.bottom - 1,
      disabled: Boolean(element.disabled || element.getAttribute('aria-disabled') === 'true'),
      scroll: scroll ?? { x: innerWidth / 2, y: innerHeight / 2, dy: r.top < 0 ? -500 : 500 } };
  });
}

export function installedDomWindow({ session, appId = 'twenty', web = 'twenty#1' }) {
  const send = installedInput({ session, appId, web });
  const observe = source => session.evaluate(web, source);
  const run = (plan, expression) => observe(`(() => { const nodes=(${findNodes})(${JSON.stringify(plan)}); return (${expression})(nodes); })()`);
  const wait = async (read, label, timeout = 120000) => {
    const end = Date.now() + timeout;
    do { const result = await read(); if (result) return result; await delay(200); } while (Date.now() < end);
    throw new Error(`Installed DOM/input test timed out: ${label}. No business action was repeated.`);
  };
  const windowKey = async chord => {
    const windows = (await session.windows()).filter(w => w.app === appId && !w.hidden);
    assert.equal(windows.length, 1);
    assert.notEqual((await session.act(windows[0].ref, 'key', chord))?.ok, false);
  };
  class Locator {
    constructor(plan) { this.plan = plan; }
    getByRole(role, options = {}) { return new Locator([...this.plan, { kind: 'select', role, name: encodeName(options.name), exact: options.exact ?? true }]); }
    locator(selector) { return new Locator([...this.plan, { kind: 'select', selector }]); }
    filter(options) { return new Locator([...this.plan, { kind: 'filter', has: options.has?.plan, hasText: encodeName(options.hasText) }]); }
    first() { return this.nth(0); }
    last() { return this.nth(-1); }
    nth(index) { return new Locator([...this.plan, { kind: 'index', index }]); }
    async descriptors() { return run(this.plan, describeNodes.toString()); }
    async isVisible() { return (await this.descriptors()).some(node => node.visible); }
    async count() { return run(this.plan, 'nodes=>nodes.length'); }
    async waitFor(options = {}) {
      const hidden = options.state === 'hidden';
      await wait(async () => hidden ? !(await this.isVisible()) : await this.isVisible(), JSON.stringify(this.plan), options.timeout);
    }
    async evaluate(fn, arg) {
      return run(this.plan, `nodes=>{if(nodes.length!==1)throw new Error('Observed locator is ambiguous or absent: '+nodes.length);return (${fn})(nodes[0],${JSON.stringify(arg) ?? 'undefined'});}`);
    }
    async textContent() { return this.evaluate(element => element.innerText ?? element.textContent); }
    async point() {
      let previous;
      return wait(async () => {
        const nodes = await this.descriptors();
        if (!nodes.length) return false;
        assert.equal(nodes.length, 1, `Ambiguous installed DOM target: ${JSON.stringify(this.plan)}`);
        const node = nodes[0];
        if (node.disabled) return false;
        if (!node.fullyVisible) {
          await send([{ type: 'wheel', ...node.scroll }]);
          previous = undefined;
          return false;
        }
        const stable = previous && Math.abs(node.x - previous.x) < 1 && Math.abs(node.y - previous.y) < 1;
        previous = node;
        return stable ? { x: node.x, y: node.y } : false;
      }, JSON.stringify(this.plan));
    }
    async click() {
      const point = await this.point();
      await send([{ type: 'move', ...point }, { type: 'down', ...point, button: 'left' }, { type: 'up', ...point, button: 'left' }]);
    }
    async fill(value) {
      for (let attempt = 0; attempt < 2; attempt++) {
        await this.click();
        try { await wait(() => this.evaluate(e => e === document.activeElement), 'exact textbox focus', 5000); break; }
        catch (error) { if (attempt === 1) throw error; }
      }
      await send([{ type: 'keydown', key: 'Control' }, { type: 'keydown', key: 'a' },
        { type: 'keyup', key: 'a' }, { type: 'keyup', key: 'Control' }, { type: 'text', text: value }]);
      await wait(() => this.evaluate((e, expected) => e.value === expected, value), 'native textbox value');
      await waitForInputSettlement(() => this.evaluate((e, expected) =>
        e.value === expected && e === document.activeElement, value));
    }
    async press(chord) {
      if (!(await this.evaluate(e => e === document.activeElement || e.contains(document.activeElement)))) await this.click();
      await windowKey(chord);
    }
  }
  let mouse = { x: 0, y: 0 };
  const root = new Locator([]);
  root.web = async () => web;
  root.info = async () => observe('({title:document.title})');
  root.evaluate = (fn, arg) => observe(typeof fn === 'string' ? fn : `(${fn})(${JSON.stringify(arg) ?? 'undefined'})`);
  root.snapshot = async () => 'READ-ONLY DOM TRANSCRIPT; NOT A SYSTEM SEMANTIC TREE\n' + await observe('document.body.innerText');
  root.mouse = {
    async move(x, y, options = {}) {
      const steps = options.steps ?? 1;
      assert.ok(Number.isInteger(steps) && steps > 0 && steps <= 100);
      const events = Array.from({ length: steps }, (_, i) => ({ type: 'move', x: mouse.x + (x - mouse.x) * (i + 1) / steps, y: mouse.y + (y - mouse.y) * (i + 1) / steps }));
      await send(events); mouse = { x, y };
    },
    down: () => send([{ type: 'down', ...mouse, button: 'left' }]),
    up: () => send([{ type: 'up', ...mouse, button: 'left' }]),
  };
  return root;
}
