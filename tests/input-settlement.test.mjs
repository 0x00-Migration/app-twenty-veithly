import assert from 'node:assert/strict';
import { test } from 'node:test';
import { waitForInputSettlement } from '../scripts/qa/input-settlement.mjs';

test('input settlement requires stable observations without resending any event', async () => {
  let time = 0, reads = 0;
  const samples = [true, false, true, true, true];
  await waitForInputSettlement(async () => { reads++; return samples.shift() ?? true; }, {
    now: () => time, sleep: async ms => { time += ms; }, stableMs: 200, timeoutMs: 1000,
  });
  assert.equal(reads, 5); assert.equal(time, 400);
});
test('unsettled or rejected input observation stops before any submit', async () => {
  let time = 0;
  await assert.rejects(waitForInputSettlement(async () => false, {
    now: () => time, sleep: async ms => { time += ms; }, stableMs: 100, timeoutMs: 300,
  }), /no submit or text replay/);
  await assert.rejects(waitForInputSettlement(async () => { throw new Error('Synthetic read failure'); }), /Synthetic read failure/);
  await assert.rejects(waitForInputSettlement(async () => true, { timeoutMs: Infinity }), TypeError);
});
