import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dataDirectoryPlan, parseMountInfo, resolveDataDirectory } from '../src/data-directory.mjs';

const mounts = (home, privateRoot, primaryOnDisk = false) =>
  `1 0 0:1 / / rw - overlay overlay rw\n2 1 0:2 / ${home.replaceAll(' ', '\\040')} rw - ${primaryOnDisk ? 'ext4' : 'tmpfs'} none rw\n` +
  (privateRoot ? `3 2 0:3 / ${privateRoot.replaceAll(' ', '\\040')} rw - ext4 /dev/test rw\n` : '');

test('storage plan detects volatile home, escaped mount names and exact app-private mount', () => {
  const home = '/home/test user';
  const requested = `${home}/.local/share/acde/apps/twenty`;
  const privateRoot = `${home}/.local/share/acde/files/twenty`;
  assert.equal(dataDirectoryPlan({ requested, appId: 'twenty', mounts: parseMountInfo(mounts(home, privateRoot)) }).fallback, `${privateRoot}/backend`);
  assert.throws(() => dataDirectoryPlan({ requested, appId: 'twenty', mounts: parseMountInfo(mounts(home)) }), /temporary data directory/);
  assert.throws(() => dataDirectoryPlan({ requested, appId: 'other', mounts: parseMountInfo(mounts(home, privateRoot)) }), /temporary data directory/);
  assert.throws(() => parseMountInfo('invalid'), /Invalid/);
});

test('private fallback persists and remains selected after runtime data mount is fixed', async () => {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'twenty-storage-')));
  const requested = join(home, 'acde/apps/twenty');
  const privateRoot = join(home, 'acde/files/twenty');
  await mkdir(privateRoot, { recursive: true });
  const options = { requested, appId: 'twenty', platform: 'linux', mountInfo: mounts(home, privateRoot) };
  try {
    const first = await resolveDataDirectory(options);
    assert.equal(first.storage, 'private-fs');
    await writeFile(join(first.path, 'synthetic-data'), 'kept');
    assert.deepEqual(await resolveDataDirectory(options), first);
    assert.deepEqual(await resolveDataDirectory({ ...options, mountInfo: mounts(home, privateRoot, true) }), first);
    assert.equal(await readFile(join(first.path, 'synthetic-data'), 'utf8'), 'kept');
    await mkdir(requested, { recursive: true });
    await writeFile(join(requested, 'existing-settings'), 'do-not-touch');
    await assert.rejects(resolveDataDirectory(options), /Both the runtime directory/);
    assert.equal(await readFile(join(requested, 'existing-settings'), 'utf8'), 'do-not-touch');
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('existing disk-backed runtime data is preserved; unknown and symlinked private layouts are rejected', async () => {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'twenty-storage-')));
  const requested = join(home, 'acde/apps/twenty');
  const privateRoot = join(home, 'acde/files/twenty');
  const options = { requested, appId: 'twenty', platform: 'linux', mountInfo: mounts(home, privateRoot) };
  try {
    await mkdir(requested, { recursive: true });
    await mkdir(privateRoot, { recursive: true });
    await writeFile(join(requested, 'existing-settings'), 'kept');
    assert.deepEqual(await resolveDataDirectory({ ...options, mountInfo: mounts(home, privateRoot, true) }), { path: requested, storage: 'runtime' });
    await mkdir(join(privateRoot, 'backend'));
    await writeFile(join(privateRoot, 'backend', 'unknown-file'), 'kept');
    await assert.rejects(resolveDataDirectory(options), /Unrecognized private backend/);
    await rm(join(privateRoot, 'backend'), { recursive: true });
    await symlink(requested, join(privateRoot, 'backend'));
    await assert.rejects(resolveDataDirectory(options), /Unsafe private backend/);
    assert.equal(await readFile(join(requested, 'existing-settings'), 'utf8'), 'kept');
  } finally { await rm(home, { recursive: true, force: true }); }
});
