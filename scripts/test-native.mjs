import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { NativeServices, servicePaths } from '../src/native-services.mjs';

assert.throws(() => servicePaths('relative', '/tmp/data', '/tmp/s'), /absolute/);
assert.throws(() => servicePaths('/native', '/tmp/data', '/tmp/' + 'x'.repeat(100)), /too long/);
assert.equal((await stat(resolve('.acde/backend/vendor/native'))).mode & 0o005, 0o005,
  'The public program payload must be accessible independently of the build UID.');
const dir = await mkdtemp(join(tmpdir(), 'twenty-native-'));
const pids = [];
let services;
try {
  for (let round = 1; round <= 2; round++) {
    let failure;
    services = new NativeServices({
      nativeRoot: resolve('.acde/backend/vendor/native'), dataDir: join(dir, 'data'), socketDir: join(dir, 's'),
      onFailure: error => { failure = error; },
    });
    assert.equal(services.env('pg').LD_LIBRARY_PATH, undefined);
    assert.equal(await services.command('host-shell', '/bin/sh', ['-c', 'printf shell-isolated'], services.env('pg')), 'shell-isolated');
    const env = await services.start();
    assert.ok(env.PG_DATABASE_URL.includes('?host='));
    assert.ok(!env.REDIS_URL.includes('://'));
    pids.push(...[...services.children.values()].map(state => state.child.pid));
    assert.equal(await services.sql('SHOW listen_addresses'), '');
    assert.equal(await services.sql('SHOW shared_buffers'), '32MB');
    assert.equal(await services.sql('SHOW max_connections'), '60');
    assert.equal(await services.redis('CONFIG', 'GET', 'port'), 'port\n0');
    assert.equal((await stat(join(dir, 's'))).mode & 0o777, 0o700);
    if (round === 1) {
      await services.sql("CREATE TABLE core.dopame_smoke (value text NOT NULL); INSERT INTO core.dopame_smoke VALUES ('persisted');");
      assert.equal(await services.redis('SET', 'dopame:smoke', 'persisted'), 'OK');
    } else {
      assert.equal(await services.sql('SELECT value FROM core.dopame_smoke'), 'persisted');
      assert.equal(await services.redis('GET', 'dopame:smoke'), 'persisted');
    }
    assert.equal(failure, undefined);
    await services.stop();
    for (const pid of pids) assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
    console.log(`PASS native round ${round}: private sockets, real data, clean process shutdown.`);
  }
  console.log('PASS native restart persistence.');
} finally {
  await services?.stop();
  await rm(dir, { recursive: true, force: true });
}
