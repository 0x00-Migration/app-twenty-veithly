import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { boardObservation } from '../scripts/qa/board-observation.mjs';

test('board observations use native code strings and retain exact read-only drag evidence', () => {
  const name = 'QA "海港"\nRenewal 2';
  const rect = Object.freeze({ x: 10, y: 20, width: 240, height: 80 });
  const region = Object.freeze({
    getBoundingClientRect: () => rect,
    getAttribute: key => ({ 'aria-label': 'Meeting stage', 'data-rfd-droppable-id': 'meeting' })[key],
  });
  const card = Object.freeze({ textContent: name, style: Object.freeze({ position: 'fixed', transform: 'translate(10px, 20px)' }),
    getBoundingClientRect: () => rect, getAttribute: () => 'synthetic-opportunity', closest: () => region });
  const collections = { '[data-rfd-draggable-id]': [card, { textContent: 'unrelated' }], '[role="region"]': [region], '[aria-live]': [{ textContent: 'Dropped in Meeting' }] };
  const code = boardObservation(name);
  assert.equal(typeof code, 'string');
  const actual = JSON.parse(JSON.stringify(runInNewContext(code, {
    document: Object.freeze({ querySelectorAll: selector => collections[selector] }),
    location: Object.freeze({ pathname: '/objects/opportunities' }),
  }, { timeout: 1000 })));
  assert.equal(actual.path, '/objects/opportunities');
  assert.deepEqual(actual.cards, [{ id: 'synthetic-opportunity', stage: 'Meeting stage', rect,
    position: 'fixed', transform: 'translate(10px, 20px)' }]);
  assert.deepEqual(actual.regions, [{ name: 'Meeting stage', id: 'meeting', rect }]);
  assert.deepEqual(actual.announcements, ['Dropped in Meeting']);
});

test('record names are data, not executable code, in page observations', () => {
  const context = { document: { querySelectorAll: () => [] }, location: { pathname: '/' }, modified: false };
  runInNewContext(boardObservation('";globalThis.modified=true;//'), context, { timeout: 1000 });
  assert.equal(context.modified, false);
  for (const invalid of [undefined, null, 1, {} , '']) assert.throws(() => boardObservation(invalid), TypeError);
});
