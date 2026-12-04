import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStartPage } from '../src/start-page.mjs';

test('startup waits in one document, then loads genuine local upstream assets', () => {
  const result = createStartPage('<script type="module" crossorigin src="/assets/index-abc.js"></script><link rel="stylesheet" href="/assets/index-abc.css"><link rel="stylesheet" href="https://fonts.example.test/a.css">');
  assert.match(result, /id="root"/);
  assert.match(result, /aria-live="polite"/);
  assert.match(result, /import\("\/assets\/index-abc.js"\)/);
  assert.match(result, /\/assets\/index-abc.css/);
  assert.ok(!result.includes('location.replace') && !result.includes('location.reload'));
  assert.ok(!result.includes('fonts.example.test'));
  assert.ok(result.indexOf("state.phase==='ready'") < result.indexOf('await import('));
});

test('startup rejects an unexpected frontend entry rather than executing remote code', () => {
  assert.throws(() => createStartPage('<script type="module" src="https://example.test/code.js"></script>'));
  assert.throws(() => createStartPage('<html></html>'));
});
