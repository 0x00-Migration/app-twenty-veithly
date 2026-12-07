import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dragCoordinates } from '../scripts/qa/drag-geometry.mjs';

const viewport = { width: 1280, height: 800 };
const card = { x: 250, y: 150, width: 190, height: 140 };
test('pointer geometry places the actual card centre inside a short empty target', () => {
  const destination = { x: 690, y: 150, width: 200, height: 40 };
  const plan = dragCoordinates(card, destination, viewport);
  const endCentre = { x: card.x + card.width / 2 + plan.to.x - plan.from.x,
    y: card.y + card.height / 2 + plan.to.y - plan.from.y };
  assert.deepEqual(endCentre, plan.expectedCardCentre);
  assert.equal(endCentre.y, 170);
  assert.ok(card.height / 2 + destination.y + 4 > destination.y + destination.height,
    'The old top-left target would miss this real collision area.');
});
test('partially visible drop regions use only their intersection with the viewport', () => {
  const plan = dragCoordinates(card, { x: 1100, y: 150, width: 300, height: 900 }, viewport);
  assert.deepEqual(plan.expectedCardCentre, { x: 1190, y: 475 });
  assert.ok(plan.to.x < viewport.width && plan.to.y < viewport.height);
});
test('invisible, invalid or impossible pointer targets are refused rather than guessed', () => {
  for (const destination of [
    { x: 600, y: 100, width: 200, height: 0 },
    { x: 1400, y: 100, width: 200, height: 100 },
    { x: NaN, y: 100, width: 200, height: 100 },
    { x: 600, y: 0, width: 200, height: 4 },
  ]) assert.throws(() => dragCoordinates(card, destination, viewport));
});
