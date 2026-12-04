import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { frontendInputs, frontendBuildManifest, verifyFrontendBuild } from '../scripts/frontend-provenance.mjs';

test('frontend provenance rejects stale inputs, mismatched bootstrap and changed compiled assets', () => {
  const root = mkdtempSync(join(tmpdir(), 'twenty-front-proof-'));
  try {
    for (const file of frontendInputs) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), 'synthetic input: ' + file);
    }
    const output = join(root, 'output');
    mkdirSync(join(output, 'assets'), { recursive: true });
    const html = Buffer.from('<script type="module" src="/assets/index-test.js"></script>');
    writeFileSync(join(output, 'index.html'), html);
    writeFileSync(join(output, 'assets/index-test.js'), 'console.log("real fixture");');
    writeFileSync(join(output, 'env-config.js'), '// not shipped');
    writeFileSync(join(output, 'mockServiceWorker.js'), '// not shipped');
    assert.throws(() => verifyFrontendBuild(root, output, html), /provenance missing/);
    const manifest = frontendBuildManifest(root, output);
    assert.equal(manifest.files['env-config.js'], undefined);
    assert.equal(manifest.files['mockServiceWorker.js'], undefined);
    writeFileSync(join(output, 'dopame-front-build.json'), JSON.stringify(manifest));
    assert.equal(verifyFrontendBuild(root, output, html).inputsSha256, manifest.inputsSha256);
    assert.throws(() => verifyFrontendBuild(root, output, Buffer.from('other build')), /different frontend/);
    const source = join(root, frontendInputs[0]);
    const original = readFileSync(source);
    writeFileSync(source, 'changed input');
    assert.throws(() => verifyFrontendBuild(root, output, html), /Frontend is stale/);
    writeFileSync(source, original);
    writeFileSync(join(output, 'assets/index-test.js'), 'console.log("old compiled output");');
    assert.throws(() => verifyFrontendBuild(root, output, html), /asset differs/);
    writeFileSync(join(output, 'assets/index-test.js'), 'console.log("real fixture");');
    manifest.files['../outside.js'] = 'invalid';
    writeFileSync(join(output, 'dopame-front-build.json'), JSON.stringify(manifest));
    assert.throws(() => verifyFrontendBuild(root, output, html), /escapes its assets/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
