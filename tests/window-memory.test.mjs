import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the app requests a smaller supported JS heap without changing installed OS limits', () => {
  const config = JSON.parse(readFileSync(new URL('../acde.config.jsonc', import.meta.url), 'utf8'));
  assert.equal(config.heapMb, 128);
  assert.ok(config.heapMb >= 32 && config.heapMb < 256);
  assert.equal(config.backend.entry, 'server.js');
  assert.deepEqual(config.capabilities, { fs: true });
  const sampler = readFileSync(new URL('../scripts/qa/os-resources.sh', import.meta.url), 'utf8');
  assert.match(sampler, /memory\.max"\)" = 1073741824/);
  assert.match(sampler, /memory\.high"\)" = 966365184/);
  assert.doesNotMatch(sampler, /\/(?:cmdline|environ)\b|>\s*["']?\/sys\//);
});
