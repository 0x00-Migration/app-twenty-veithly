import assert from 'node:assert/strict';
import { test } from 'node:test';
import { childRuntimeArguments } from '../src/child-runtime.mjs';

test('Bun children use lower-memory GC without losing private socket preload or mode', () => {
  const execArgv = ['--preload', '/immutable app/acde-listen.js'];
  for (const mode of ['server', 'worker', 'migrate']) {
    assert.deepEqual(childRuntimeArguments({ execArgv, entry: '/immutable app/server.js', mode, bun: true }),
      ['--smol', ...execArgv, '/immutable app/server.js', mode]);
  }
  assert.deepEqual(execArgv, ['--preload', '/immutable app/acde-listen.js']);
});

test('Node receives no Bun flags; existing Bun flags are not duplicated and invalid modes are refused', () => {
  const args = { execArgv: ['--preload', '/preload.js'], entry: '/server.js', mode: 'worker' };
  assert.deepEqual(childRuntimeArguments(args), ['--preload', '/preload.js', '/server.js', 'worker']);
  const once = childRuntimeArguments({ ...args, execArgv: ['--smol', ...args.execArgv], bun: true });
  assert.equal(once.filter(arg => arg === '--smol').length, 1);
  assert.throws(() => childRuntimeArguments({ ...args, mode: 'unknown' }), TypeError);
  assert.throws(() => childRuntimeArguments({ ...args, execArgv: [null] }), TypeError);
});
