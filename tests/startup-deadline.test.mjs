import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STARTUP_TIMEOUT_MS, startupDeadline } from '../src/startup-deadline.mjs';

function clock() {
  let time = 0, next = 0;
  const jobs = new Map();
  return {
    now: () => time,
    timers: {
      setTimeout(fn, ms) { const id = ++next; jobs.set(id, { at: time + ms, fn }); return id; },
      clearTimeout(id) { jobs.delete(id); },
    },
    advance(ms) {
      const end = time + ms;
      while (true) {
        const due = [...jobs].filter(([, value]) => value.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        jobs.delete(due[0]); time = due[1].at; due[1].fn();
      }
      time = end;
    },
    count: () => jobs.size,
  };
}

test('slow startup reports elapsed waiting but never grants readiness; timeout remains bounded', () => {
  const c = clock(), notices = []; let expired = 0;
  assert.equal(STARTUP_TIMEOUT_MS, 300000);
  startupDeadline({ ...c, onWaiting: value => notices.push(value), onTimeout: () => expired++ });
  c.advance(150000);
  assert.equal(expired, 0, 'Crossing the old 120-second limit is not an automatic failure.');
  assert.equal(notices.at(-1), 150);
  c.advance(150000);
  assert.equal(expired, 1);
  assert.equal(c.count(), 0);
  c.advance(600000);
  assert.equal(expired, 1, 'A deadline must report failure exactly once.');
});

test('readiness, early errors and early exits can cancel every pending startup timer', () => {
  for (const reason of ['ready', 'error', 'exit']) {
    const c = clock(), notices = []; let expired = false;
    const cancel = startupDeadline({ ...c, onWaiting: value => notices.push(value), onTimeout: () => { expired = true; } });
    c.advance(15000);
    cancel(); cancel();
    assert.equal(c.count(), 0, reason);
    c.advance(900000);
    assert.deepEqual(notices, [15], reason);
    assert.equal(expired, false, reason);
  }
});

test('startup deadline rejects unbounded or invalid timing instead of silently disabling failure', () => {
  for (const timeoutMs of [0, -1, NaN, Infinity, 900001, 1.5]) {
    assert.throws(() => startupDeadline({ timeoutMs, onTimeout() {} }), RangeError);
  }
});
