import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { NativeServices } from '../src/native-services.mjs';

test('native library configuration never propagates to the host shell', () => {
  const names = ['LD_LIBRARY_PATH', 'LD_PRELOAD', 'LD_AUDIT'];
  const before = Object.fromEntries(names.map(name => [name, process.env[name]]));
  try {
    for (const name of names) process.env[name] = '/synthetic-poison-library';
    const services = new NativeServices({ nativeRoot: '/native', dataDir: '/tmp/data', socketDir: '/tmp/s' });
    for (const kind of ['pg', 'redis']) {
      const env = services.env(kind);
      for (const name of names) {
        assert.equal(env[name], undefined);
        assert.equal(process.env[name], '/synthetic-poison-library', 'Do not modify the parent process environment.');
      }
      assert.equal(env.LC_ALL, 'C');
      assert.equal(execFileSync('/bin/sh', ['-c', 'printf shell-isolated'], { env, encoding: 'utf8' }), 'shell-isolated');
    }
  } finally {
    for (const name of names) {
      if (before[name] === undefined) delete process.env[name];
      else process.env[name] = before[name];
    }
  }
});
