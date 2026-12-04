import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { frontendBuildManifest, frontendInputHash } from './frontend-provenance.mjs';

const adapter = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const upstream = resolve(process.argv[2] ?? join(adapter, 'build/upstream'));
const front = join(upstream, 'packages/twenty-front');
const before = frontendInputHash(adapter);
const result = spawnSync(process.execPath, [join(upstream, 'node_modules/vite/bin/vite.js'), 'build'], {
  cwd: front, env: process.env, stdio: 'inherit',
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
assert.equal(frontendInputHash(adapter), before, 'Frontend inputs changed during compilation; rebuild without concurrent edits.');
const manifest = frontendBuildManifest(adapter, join(front, 'build'));
writeFileSync(join(front, 'build/dopame-front-build.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('PASS frontend output bound to the actual source inputs and compiled asset hashes.');
