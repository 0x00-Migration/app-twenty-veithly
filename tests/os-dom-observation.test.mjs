import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { findInstalledNodes } from '../scripts/qa/os-dom-window.mjs';

function fixture() {
  const calls = new Map();
  const root = { parentElement: null, style: { display: 'block', visibility: 'visible', opacity: '1' },
    getAttribute: () => null };
  const node = (name, parent = root, extra = {}) => ({
    tagName: 'BUTTON', innerText: name, textContent: name, parentElement: parent,
    style: { display: 'block', visibility: 'visible', opacity: '1' }, children: [],
    getAttribute: () => null, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ width: 20, height: 20 }), ...extra,
  });
  const document = { querySelectorAll: () => [], getElementById: () => null };
  const select = runInNewContext(`(${findInstalledNodes.toString()})`, {
    document, getComputedStyle: element => {
      calls.set(element, (calls.get(element) ?? 0) + 1); return element.style;
    },
  });
  return { root, node, document, calls, select };
}

test('installed named observation avoids layout/style reads for nonmatching controls', () => {
  const f = fixture(), wanted = f.node('Add Field');
  const others = Array.from({ length: 500 }, (_, i) => f.node(`Other ${i}`));
  f.document.querySelectorAll = () => [...others, wanted];
  const result = f.select([{ kind: 'select', role: 'button', name: 'Add Field', exact: true }]);
  assert.equal(result.length, 1); assert.equal(result[0], wanted);
  assert.equal(f.calls.size, 2, 'Only the target and its ancestor need style reads.');
});

test('shared-ancestor cache preserves hidden-control refusal and is observation-local', () => {
  const f = fixture(), hidden = f.node('', f.root, { style: { display: 'none', visibility: 'visible', opacity: '1' } });
  const a = f.node('Save', hidden), b = f.node('Save', hidden);
  f.document.querySelectorAll = () => [a, b];
  const plan = [{ kind: 'select', role: 'button', name: 'Save', exact: true }];
  assert.equal(f.select(plan).length, 0); assert.equal(f.calls.get(hidden), 1);
  hidden.style.display = 'block';
  assert.equal(f.select(plan).length, 2, 'A later observation must not reuse old visibility.');
});

test('zero-box structural rows remain scoped by their actually displayed children', () => {
  const f = fixture();
  const row = f.node('', f.root, { tagName: 'TR', getBoundingClientRect: () => ({ width: 0, height: 0 }) });
  row.children = [f.node('Visible cell', row, { tagName: 'TD' })];
  f.document.querySelectorAll = () => [row];
  const plan = [{ kind: 'select', role: 'row' }];
  assert.equal(f.select(plan)[0], row);
  f.root.style.visibility = 'hidden';
  assert.equal(f.select(plan).length, 0);
});
