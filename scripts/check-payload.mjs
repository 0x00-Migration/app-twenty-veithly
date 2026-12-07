import assert from 'node:assert/strict';
import { lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { verifyFrontendBuild } from './frontend-provenance.mjs';

const root = resolve('.acde');
const sourceConfig = JSON.parse(readFileSync('acde.config.jsonc', 'utf8'));
const builtPackage = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const app = builtPackage.acde?.apps?.find(item => item.id === 'twenty');
assert.ok(app, 'The built package must contain the actual Twenty application.');
assert.equal(app.heapMb, sourceConfig.heapMb, 'The installed memory declaration differs from its source config.');
const lock = JSON.parse(readFileSync('upstream.lock.json', 'utf8'));
const info = JSON.parse(readFileSync(join(root, 'backend/vendor/twenty/build-info.json'), 'utf8'));
assert.equal(info.upstream, lock.commit);
assert.equal(info.target, 'linux-x64');
assert.ok(info.registries.coreEntities > 0 && info.registries.coreMigrations > 0);
let files = 0;
let links = 0;
function walk(dir) {
  assert.equal(statSync(dir).mode & 0o005, 0o005, `Package directory is not readable/traversable by another user: ${dir}`);
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = lstatSync(path);
    if (st.isSymbolicLink()) {
      const target = realpathSync(path);
      const rel = relative(root, target);
      assert.ok(rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel), `Link escapes package: ${path}`);
      links++;
    } else if (st.isDirectory()) walk(path);
    else {
      files++;
      if (name.endsWith('.js') || name.endsWith('.cjs') || name.endsWith('.ts') || name.endsWith('.tsx')) {
        assert.ok(!readFileSync(path, 'utf8').includes('@license Enterprise'), `Commercial source in payload: ${path}`);
      }
    }
  }
}
walk(root);
for (const bin of ['postgres/usr/lib/postgresql/16/bin/postgres', 'postgres/usr/lib/postgresql/16/bin/initdb', 'redis/bin/redis-server']) {
  const path = join(root, 'backend/vendor/native', bin);
  assert.ok(statSync(path).mode & 0o111, `Not executable: ${bin}`);
  const header = readFileSync(path).subarray(0, 20);
  assert.equal(header.subarray(0, 4).toString('hex'), '7f454c46');
  assert.equal(header[4], 2, 'Native executable is not 64-bit ELF.');
  assert.equal(header.readUInt16LE(18), 62, 'Native executable is not x86_64.');
}
assert.ok(readFileSync(join(root, 'backend/vendor/native/postgres/usr/share/postgresql/16/postgresql.conf.sample')).length > 0);
const frontHtml = readFileSync(join(root, 'backend/vendor/twenty/front/index.html'), 'utf8');
verifyFrontendBuild(process.cwd(), join(root, 'web'), Buffer.from(frontHtml));
assert.match(frontHtml, /<html/i);
const frontReferences = [...frontHtml.matchAll(/(?:src|href)="(\/assets\/[^\"]+\.(?:js|css))"/g)].map(match => match[1]);
assert.ok(frontReferences.some(path => path.endsWith('.js')), 'The bootstrap must reference an actual entry module.');
for (const path of frontReferences) {
  assert.match(path, /^\/assets\/[A-Za-z0-9._/-]+\.(?:js|css)$/);
  assert.ok(!path.split('/').includes('..'), 'Frontend references cannot leave their local asset directory.');
  assert.ok(statSync(join(root, 'web', path)).isFile(), `Bootstrap references a missing local asset: ${path}`);
}
assert.ok(readdirSync(join(root, 'web/assets')).some(name => /^index-.*\.js$/.test(name)), 'The frontend entry must be a local runtime asset.');
console.log(`PASS payload audit: ${files} files, ${links} confined links, Linux x86_64 executables, no Enterprise-marked source.`);
