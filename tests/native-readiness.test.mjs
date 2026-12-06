import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NativeServices } from '../src/native-services.mjs';
import { STARTUP_TIMEOUT_MS } from '../src/startup-deadline.mjs';

function fixture() {
  let deadline, cancelled = 0;
  const progress = [];
  const services = new NativeServices({ nativeRoot: '/tmp/unused-native', dataDir: '/tmp/unused-data', socketDir: '/tmp/unused-s',
    log() {}, onProgress: value => progress.push(value), deadline: value => { deadline = value; return () => { cancelled++; }; } });
  const state = { exited: false, error: null };
  services.children.set('postgres', state);
  return { services, state, progress, get deadline() { return deadline; }, get cancelled() { return cancelled; } };
}
test('native recovery waits with progress but accepts only the live successful probe', async () => {
  const f = fixture(); let finish;
  const result = f.services.ready('postgres', () => new Promise(resolve => { finish = resolve; }));
  assert.equal(f.deadline.timeoutMs, STARTUP_TIMEOUT_MS);
  let completed = false; result.then(() => { completed = true; });
  f.deadline.onWaiting(45);
  await Promise.resolve();
  assert.equal(completed, false); assert.match(f.progress[0], /PostgreSQL.*45/);
  finish(); await result;
  assert.equal(f.cancelled, 1);
});
test('a hung native readiness probe is bounded and a late result cannot grant readiness', async () => {
  const f = fixture(); let finish;
  const result = f.services.ready('postgres', () => new Promise(resolve => { finish = resolve; }));
  const rejection = assert.rejects(result, /did not become ready.*existing data was preserved/);
  f.deadline.onTimeout(); await rejection;
  finish(); await Promise.resolve();
  assert.equal(f.cancelled, 1);
});
test('native service exit or stop during a successful probe is still a failure', async () => {
  for (const change of [f => { f.state.exited = true; }, f => { f.services.stopping = true; }]) {
    const f = fixture(); let finish;
    const result = f.services.ready('postgres', () => new Promise(resolve => { finish = resolve; }));
    const rejection = assert.rejects(result, /readiness|did not become ready/);
    change(f); finish(); await rejection; assert.equal(f.cancelled, 1);
  }
});
test('readiness retains real process failures and rejects invalid or unbounded waits', async () => {
  const f = fixture(); const error = new Error('Synthetic real child failure');
  f.state.error = error;
  await assert.rejects(() => f.services.ready('postgres', async () => assert.fail('Dead child must not be probed')), caught => caught === error);
  for (const timeout of [0, -1, Infinity, STARTUP_TIMEOUT_MS + 1]) {
    await assert.rejects(() => f.services.ready('postgres', async () => {}, timeout), RangeError);
  }
  assert.equal(f.cancelled, 1);
});
