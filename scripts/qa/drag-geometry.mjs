import assert from 'node:assert/strict';

// Pointer-only QA. DnD collision is based on the dragged card's centre, not
// the grabbed corner. Empty installed-runtime columns can be shorter than a
// card; placing its top-left corner in the column can miss it entirely.
export function dragCoordinates(card, destination, viewport) {
  for (const box of [card, destination]) {
    for (const key of ['x', 'y', 'width', 'height']) assert.ok(Number.isFinite(box?.[key]), 'Observed drag geometry must be finite.');
    assert.ok(box.width > 0 && box.height > 0, 'A zero-size region cannot certify a drop target.');
  }
  assert.ok(Number.isFinite(viewport?.width) && viewport.width > 0 && Number.isFinite(viewport?.height) && viewport.height > 0);
  const left = Math.max(0, destination.x), right = Math.min(viewport.width, destination.x + destination.width);
  const top = Math.max(0, destination.y), bottom = Math.min(viewport.height, destination.y + destination.height);
  assert.ok(right > left && bottom > top, 'The intended drop region must intersect the actual viewport.');
  const grab = { x: Math.min(4, card.width / 4), y: Math.min(4, card.height / 4) };
  const centre = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const from = { x: card.x + grab.x, y: card.y + grab.y };
  const to = { x: centre.x - card.width / 2 + grab.x, y: centre.y - card.height / 2 + grab.y };
  for (const point of [from, to]) assert.ok(point.x >= 0 && point.y >= 0 && point.x < viewport.width && point.y < viewport.height,
    'The derived pointer position is outside the observed viewport; do not guess or send input.');
  return { from, to, expectedCardCentre: centre, card, destination, viewport };
}
