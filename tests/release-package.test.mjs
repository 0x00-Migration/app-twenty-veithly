import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, copyFile, writeFile, readFile, chmod, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('release archive carries installer, preserves executable payload and refuses overwrite', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'twenty-release-test-'));
  try {
    await mkdir(join(dir, 'scripts'));
    for (const name of ['archive-package.sh', 'install-package.sh']) await copyFile(resolve('scripts', name), join(dir, 'scripts', name));
    const pg = '.acde/backend/vendor/native/postgres/usr/lib/postgresql/16/bin';
    await mkdir(join(dir, pg), { recursive: true });
    await writeFile(join(dir, '.acde/package.json'), JSON.stringify({ acde: { apiLevel: 1, apps: [{ id: 'twenty' }] } }));
    await writeFile(join(dir, '.acde/backend/server.js'), '// Packaging fixture only.\n');
    await writeFile(join(dir, pg, 'postgres'), '#!/bin/sh\nexit 0\n');
    await chmod(join(dir, pg, 'postgres'), 0o755);
    const archive = join(dir, 'release.tar.gz');
    execFileSync('sh', [join(dir, 'scripts/archive-package.sh'), archive], { stdio: 'pipe' });
    const checksum = createHash('sha256').update(await readFile(archive)).digest('hex');
    assert.equal(await readFile(`${archive}.sha256`, 'utf8'), `${checksum}  release.tar.gz\n`);
    const names = execFileSync('tar', ['-tf', archive], { encoding: 'utf8' });
    assert.doesNotMatch(names, /(^|\/)\._/m, 'macOS metadata sidecars must not enter a Linux package.');
    assert.match(names, /^install-package\.sh$/m);
    assert.match(names, /^\.\/package\.json$/m);
    const installedScript = execFileSync('tar', ['-xOf', archive, 'install-package.sh'], { encoding: 'utf8' });
    assert.equal(installedScript, await readFile(resolve('scripts/install-package.sh'), 'utf8'));
    const listing = execFileSync('tar', ['-tvf', archive], { encoding: 'utf8' });
    assert.match(listing, /-rwxr-xr-x[^\n]+\/bin\/postgres/);
    assert.equal(spawnSync('sh', [join(dir, 'scripts/archive-package.sh'), archive]).status, 2);
    assert.equal(createHash('sha256').update(await readFile(archive)).digest('hex'), checksum);
    assert.equal(spawnSync('sh', [join(dir, 'scripts/archive-package.sh'), join(dir, '.acde/bad.tar.gz')]).status, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
