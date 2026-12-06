import assert from 'node:assert/strict';
import { test } from 'node:test';
import { screenPoint, installedInput } from '../scripts/qa/os-native-input.mjs';

const window = { app: 'twenty', ref: 'w42', hidden: false, focus: true, state: 'normal', rect: [240, 54, 800, 640] };
const viewport = { width: 800, height: 600 };
const screen = { width: 1280, height: 800 };
test('installed input converts observed page pixels using the real frame, including fullscreen', () => {
  assert.deepEqual(screenPoint(window, viewport, { x: 398, y: 337 }, screen), { x: 638, y: 431 });
  assert.deepEqual(screenPoint({ ...window, state: 'fullscreen', rect: [0, 0, 1280, 800] }, screen, { x: 40, y: 50 }, screen), { x: 40, y: 50 });
});
test('installed input refuses hidden, scaled, out-of-bounds and non-finite targets', () => {
  for (const candidate of [
    { ...window, hidden: true }, { ...window, state: 'minimized' },
    { ...window, rect: [240, 54, 801, 640] }, { ...window, rect: [240, 54, 800, 900] },
  ]) assert.throws(() => screenPoint(candidate, viewport, { x: 20, y: 20 }, screen));
  for (const point of [{ x: -1, y: 20 }, { x: 800, y: 20 }, { x: 20, y: 600 }, { x: NaN, y: 20 }]) {
    assert.throws(() => screenPoint(window, viewport, point, screen));
  }
  assert.throws(() => screenPoint({ ...window, rect: [1200, 54, 800, 640] }, viewport, { x: 100, y: 20 }, screen));
});
test('installed input uses only the official desktop dispatcher and refuses ambiguous windows', async () => {
  const calls = [];
  const session = { guest: true, windows: async () => [window],
    evaluate: async web => web === 'desktop' ? screen : viewport,
    input: async (...args) => { calls.push(args); return { ok: true }; } };
  await installedInput({ session })([{ type: 'move', x: 398, y: 337 }, { type: 'text', text: 'synthetic' }]);
  assert.deepEqual(calls, [['desktop', [{ type: 'move', x: 638, y: 431 }, { type: 'text', text: 'synthetic' }]]]);
  session.windows = async () => [window, { ...window, ref: 'w43' }];
  await assert.rejects(() => installedInput({ session })([{ type: 'text', text: 'must-not-send' }]));
  assert.equal(calls.length, 1);
  assert.throws(() => installedInput({ session: { ...session, guest: false } }));
});
