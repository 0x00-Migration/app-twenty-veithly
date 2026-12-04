import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, writeFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NativeServices } from '../src/native-services.mjs';
import { STARTUP_TIMEOUT_MS } from '../src/startup-deadline.mjs';

async function fixture(run) {
  const root = await mkdtemp(join(tmpdir(), 'twenty-native-init-'));
  try {
    const progress = [];
    const services = new NativeServices({ nativeRoot: root, dataDir: join(root, 'data'), socketDir: join(root, 's'),
      log() {}, onProgress: message => progress.push(message) });
    await mkdir(services.paths.pgData, { recursive: true, mode: 0o700 });
    await run(services, progress);
  } finally { await rm(root, { recursive: true, force: true }); }
}

test('first cluster initialization remains durable and visibly bounded; completed clusters are reused', async () => fixture(async (services, progress) => {
  let calls = 0;
  services.command = async (name, file, args, env, timeout) => {
    calls++;
    assert.equal(name, 'initdb'); assert.equal(timeout, STARTUP_TIMEOUT_MS);
    assert.ok(!args.includes('--no-sync') && !args.includes('-N'), 'Do not skip durable initialization to pass a slow test.');
    assert.equal((await stat(services.paths.pgInitMarker)).mode & 0o777, 0o600);
    await writeFile(join(services.paths.pgData, 'PG_VERSION'), '16\n');
  };
  await services.initializePostgres();
  assert.equal(calls, 1); assert.ok(progress[0].includes('PostgreSQL'));
  await assert.rejects(() => stat(services.paths.pgInitMarker), { code: 'ENOENT' });
  await services.initializePostgres(); assert.equal(calls, 1, 'Existing cluster must never be recreated.');
}));

test('an interrupted cluster is rejected even after PG_VERSION was written; all data is retained', async () => fixture(async services => {
  let calls = 0;
  services.command = async () => {
    calls++; await writeFile(join(services.paths.pgData, 'PG_VERSION'), '16\n');
    await writeFile(join(services.paths.pgData, 'unfinished-data'), 'retain me');
    throw new Error('Synthetic initialization interruption');
  };
  await assert.rejects(() => services.initializePostgres(), /Synthetic initialization interruption/);
  await assert.rejects(() => services.initializePostgres(), /Previous PostgreSQL initialization did not finish/);
  assert.equal(calls, 1);
  assert.equal(await readFile(join(services.paths.pgData, 'unfinished-data'), 'utf8'), 'retain me');
  assert.equal(await readFile(join(services.paths.pgData, 'PG_VERSION'), 'utf8'), '16\n');
  assert.ok((await readFile(services.paths.pgInitMarker, 'utf8')).includes('in progress'));
}));

test('native command timeout is explicit, progress never means success, and all deadline timers are cancelled', async () => fixture(async (services, progress) => {
  let options, resolve, cancelled = 0; const signals = [];
  services.deadline = value => { options = value; return () => { cancelled++; }; };
  services.launch = () => ({ output: 'retained diagnostic', done: new Promise(done => { resolve = done; }),
    child: { kill: signal => { signals.push(signal); resolve(null); } } });
  const result = services.command('initdb', 'unused', [], {}, STARTUP_TIMEOUT_MS);
  const refusal = assert.rejects(result, /initdb timed out after 300000 ms; existing data was preserved/);
  options.onWaiting(150); assert.ok(progress[0].includes('150'));
  assert.deepEqual(signals, []);
  options.onTimeout(); await refusal;
  assert.deepEqual(signals, ['SIGKILL']); assert.equal(cancelled, 1);
  await assert.rejects(() => services.command('bad', 'unused', [], {}, Infinity), RangeError);
}));
