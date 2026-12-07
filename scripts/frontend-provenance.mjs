// Bind frontend output to the adapter inputs that actually built it. Staging an
// older Vite directory must not silently certify it against newer patches.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const frontendInputs = [
  'upstream.lock.json', 'acde.config.jsonc', 'patches/community.mjs',
  'patches/frontend.mjs', 'scripts/prepare-upstream.mjs',
  'scripts/build-upstream.sh', 'scripts/build-front.mjs',
  'scripts/frontend-provenance.mjs', 'scripts/stage-front.mjs',
  'src/dopame/actions.mjs', 'src/dopame/insights.mjs',
  'src/dopame/DopameTools.tsx', 'src/dopame/read-workbook.mjs', 'src/dopame/workspace-activation.mjs', 'src/dopame/useLocalWorkspaceActivation.ts',
  'src/dopame/auth-renewal.mjs', 'src/dopame/action-metadata.mjs',
];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export function frontendInputHash(root) {
  return sha256(JSON.stringify(frontendInputs.map(path => [path, sha256(readFileSync(join(root, path)))])));
}
export function frontendBuildManifest(root, build) {
  const files = {};
  function visit(dir, prefix = '') {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = prefix + entry.name;
      if (['index.html', 'env-config.js', 'mockServiceWorker.js'].includes(path)) continue;
      if (entry.isDirectory()) visit(join(dir, entry.name), path + '/');
      else if (entry.isFile() && /\.(?:js|css)$/.test(path)) files[path] = sha256(readFileSync(join(build, path)));
    }
  }
  visit(build);
  assert.ok(Object.keys(files).some(path => /^assets\/index-.*\.js$/.test(path)), 'No compiled frontend entry.');
  return { version: 1, inputsSha256: frontendInputHash(root),
    indexSha256: sha256(readFileSync(join(build, 'index.html'))), files };
}
export function verifyFrontendBuild(root, assets, html) {
  assert.ok(existsSync(join(assets, 'dopame-front-build.json')), 'Frontend provenance missing: run the complete source build before packaging.');
  const manifest = JSON.parse(readFileSync(join(assets, 'dopame-front-build.json'), 'utf8'));
  assert.equal(manifest.version, 1, 'Unsupported frontend provenance.');
  assert.equal(manifest.inputsSha256, frontendInputHash(root), 'Frontend is stale: rebuild it from the current source before packaging.');
  assert.equal(manifest.indexSha256, sha256(html), 'Bootstrap HTML belongs to a different frontend build.');
  assert.ok(manifest.files && typeof manifest.files === 'object' && !Array.isArray(manifest.files));
  assert.ok(Object.keys(manifest.files).some(path => /^assets\/index-.*\.js$/.test(path)));
  for (const [path, digest] of Object.entries(manifest.files)) {
    assert.match(path, /^[A-Za-z0-9._/-]+\.(?:js|css)$/);
    assert.ok(!path.startsWith('/') && !path.split('/').includes('..'), 'Frontend manifest path escapes its assets.');
    assert.equal(sha256(readFileSync(join(assets, path))), digest, `Frontend asset differs from its build: ${path}`);
  }
  return manifest;
}
