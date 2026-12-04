// Scope bundled libraries to their own ELF objects, never to a child host shell.
// The build-only patchelf package is downloaded and hash-verified in Dockerfile.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, closeSync, openSync, readSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(process.argv[2]);
const patchelf = resolve(process.argv[3]);
const env = { ...process.env };
for (const name of ['LD_LIBRARY_PATH', 'LD_PRELOAD', 'LD_AUDIT']) delete env[name];
const libc = /^(?:libc|libm|libpthread|libdl|librt|libresolv|libutil|libanl)\.so\./;
const records = [];
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const path = join(dir, entry.name);
  return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
});
for (const service of ['postgres', 'redis']) {
  const libraryRoot = join(root, service, 'lib');
  const files = walk(join(root, service)).filter(path => {
    const fd = openSync(path, 'r');
    const magic = Buffer.alloc(4);
    try { return readSync(fd, magic, 0, 4, 0) === 4 && magic.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46])); }
    finally { closeSync(fd); }
  });
  assert.ok(files.length, `No ${service} ELF objects were staged.`);
  for (const file of files) {
    const rel = relative(dirname(file), libraryRoot);
    const runpath = rel ? `$ORIGIN:$ORIGIN/${rel}` : '$ORIGIN';
    const mode = statSync(file).mode & 0o777;
    chmodSync(file, mode | 0o200);
    execFileSync(patchelf, ['--set-rpath', runpath, file], { env, stdio: 'pipe' });
    chmodSync(file, mode);
    assert.equal(execFileSync(patchelf, ['--print-rpath', file], { env, encoding: 'utf8' }).trim(), runpath);
    records.push({ file: relative(root, file), runpath });
  }
  // All objects are patched before resolving transitive dependencies.
  for (const file of files) {
    const dependencies = execFileSync('ldd', [file], { env, encoding: 'utf8' });
    assert.doesNotMatch(dependencies, /not found/, `Unresolved dependency: ${file}`);
    for (const match of dependencies.matchAll(/^\s*(\S+)\s+=>\s+(\/\S+)/gm)) {
      if (libc.test(match[1])) continue;
      assert.ok(match[2].startsWith(`${root}/${service}/`), `Non-glibc dependency escaped ${service}: ${match[0]}`);
    }
  }
}
writeFileSync(join(root, 'elf-runpaths.json'), JSON.stringify({
  reason: 'Private ELF RUNPATH avoids leaking bundled readline/OpenSSL into host shell subprocesses.',
  tool: { name: 'patchelf', version: '0.14.3-1+b1',
    url: 'https://deb.debian.org/debian/pool/main/p/patchelf/patchelf_0.14.3-1+b1_amd64.deb',
    sha256: '0364b90e81faabbb9569076063952c7bcbf07f83d954a2f2602a163d65be60e6' },
  files: records,
}, null, 2) + '\n');
console.log(`PASS ${records.length} native ELF RUNPATHs: bundled dependencies remain within their service; no inherited library environment.`);
