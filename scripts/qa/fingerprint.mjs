// Bind a test run to actual shipped JS and manifest bytes, without collecting
// user data, credentials or generated database contents.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const files = ['.acde/package.json', '.acde/backend/server.js',
  '.acde/backend/vendor/twenty/twenty.cjs', '.acde/backend/vendor/twenty/build-info.json',
  'upstream.lock.json'];
const assets = '.acde/web/assets';
for (const name of await readdir(resolve(root, assets))) if (/\.(js|css)$/.test(name)) files.push(`${assets}/${name}`);
const hashes = {};
for (const file of files.sort()) hashes[file] = createHash('sha256').update(await readFile(join(root, file))).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
console.log(JSON.stringify({ recordedAt: new Date().toISOString(), sourceCommit: git('rev-parse', 'HEAD'),
  workingTree: git('status', '--short'), requiredRuntime: '1.2.3', target: 'linux-x64',
  upstream: JSON.parse(await readFile(join(root, 'upstream.lock.json'), 'utf8')).commit, hashes }, null, 2));
