import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the app explicitly declares its finite resource budget and the sampler does not rewrite OS limits', () => {
  const config = JSON.parse(readFileSync(new URL('../acde.config.jsonc', import.meta.url), 'utf8'));
  assert.equal(config.heapMb, 512);
  assert.ok(config.heapMb >= 32 && config.heapMb <= 1024);
  assert.equal(config.backend.entry, 'server.js');
  assert.deepEqual(config.capabilities, { fs: true });
  const sampler = readFileSync(new URL('../scripts/qa/os-resources.sh', import.meta.url), 'utf8');
  assert.match(sampler, /memory\.max"\)" = "\$expected_max"/);
  assert.match(sampler, /memory\.high"\)" = "\$expected_high"/);
  assert.match(sampler, /heap \* 4 \* 1024 \* 1024/);
  assert.match(sampler, /256\|512/);
  assert.doesNotMatch(sampler, /\/(?:cmdline|environ)\b|>\s*["']?\/sys\//);
});
