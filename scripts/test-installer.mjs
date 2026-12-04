// Actual Linux/non-root installer against the immutable built payload.
// All installed copies and sentinels live in a new disposable test directory.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

assert.equal(process.platform, 'linux');
assert.equal(process.arch, 'x64');
assert.notEqual(process.getuid(), 0, 'Installer acceptance must run as an ordinary user.');
const dir = await mkdtemp(join(tmpdir(), 'twenty-installer-'));
const data = join(dir, 'data');
const source = resolve('.acde');
const installer = resolve('scripts/install-package.sh');
const env = { ...process.env, XDG_DATA_HOME: data };
const hash = async path => createHash('sha256').update(await readFile(path)).digest('hex');
try {
  await mkdir(join(data, 'acde/apps/twenty'), { recursive: true });
  const sentinel = join(data, 'acde/apps/twenty/existing-data-sentinel');
  await writeFile(sentinel, 'Existing business data is never reset by installation.\n', { mode: 0o600 });
  const before = await hash(sentinel);
  execFileSync('sh', [installer, source], { env, stdio: 'pipe' });
  const target = join(data, 'acde/packages/twenty');
  for (const file of ['package.json', 'backend/server.js', 'backend/vendor/twenty/twenty.cjs']) {
    assert.equal(await hash(join(target, file)), await hash(join(source, file)));
  }
  const postgres = join(target, 'backend/vendor/native/postgres/usr/lib/postgresql/16/bin/postgres');
  assert.ok((await stat(postgres)).mode & 0o111, 'Executable modes must survive installation.');
  assert.equal(await hash(sentinel), before);
  const repeated = spawnSync('sh', [installer, source], { env, encoding: 'utf8' });
  assert.equal(repeated.status, 2, 'A repeat must refuse replacement.');
  assert.match(repeated.stderr, /already installed/);
  assert.equal(await hash(sentinel), before);
  assert.equal(await hash(join(target, 'package.json')), await hash(join(source, 'package.json')));
  const relative = spawnSync('sh', [installer, source], { env: { ...env, XDG_DATA_HOME: 'relative-data' }, encoding: 'utf8' });
  assert.equal(relative.status, 2);
  assert.match(relative.stderr, /must be absolute/);
  console.log('PASS actual Linux non-root install: exact payload, executable modes, preserved existing data, repeat refusal and invalid-path rejection.');
} finally { await rm(dir, { recursive: true, force: true }); }
