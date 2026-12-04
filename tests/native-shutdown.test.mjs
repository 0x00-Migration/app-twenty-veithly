import assert from 'node:assert/strict';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { NativeServices } from '../src/native-services.mjs';

test('shutdown gives a slow PostgreSQL supervisor SIGQUIT before SIGKILL', { timeout: 6000 }, async () => {
  if (process.platform === 'win32') return;
  const messages = [];
  const services = new NativeServices({
    nativeRoot: tmpdir(), dataDir: tmpdir(), socketDir: tmpdir(),
    log: message => messages.push(message),
  });
  const state = services.launch('postgres', process.execPath, ['-e', `
    process.on('SIGINT', () => {});
    process.on('SIGQUIT', () => { process.stdout.write('QUIT_REAPED\\n'); process.exit(0); });
    process.stdout.write('READY\\n'); setInterval(() => {}, 1000);
  `], process.env);
  try {
    await once(state.child.stdout, 'data');
    await services.stop();
    assert.equal(await state.done, 0);
    assert.match(state.output, /QUIT_REAPED/);
    assert.ok(messages.some(message => message.includes('WAL recovery')));
    assert.equal(services.children.size, 0);
  } finally {
    if (!state.exited) state.child.kill('SIGKILL');
    await state.done;
  }
});
