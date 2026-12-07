import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchCommunity } from '../patches/community.mjs';
import { patchRuntime } from '../patches/runtime.mjs';
import { patchFrontend } from '../patches/frontend.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const lock = JSON.parse(readFileSync(resolve(root, 'upstream.lock.json'), 'utf8'));
const cache = resolve(root, '.cache/twenty');
const dest = resolve(root, 'build/upstream');
const marker = resolve(dest, '.dopame-generated');
const git = (...args) => execFileSync('git', ['-C', cache, ...args], { encoding: 'utf8' }).trim();

mkdirSync(cache, { recursive: true });
if (!existsSync(resolve(cache, '.git'))) {
  git('init');
  git('remote', 'add', 'origin', lock.repository);
}
if (git('remote', 'get-url', 'origin') !== lock.repository) {
  throw new Error('The upstream cache has an unexpected origin; refusing to reuse it.');
}
try { git('cat-file', '-e', `${lock.commit}^{commit}`); }
catch { git('fetch', '--depth=1', 'origin', lock.commit); }
if (git('rev-parse', `${lock.commit}^{tree}`) !== lock.tree) {
  throw new Error('Upstream tree does not match upstream.lock.json.');
}
if (existsSync(dest) && !existsSync(marker)) {
  throw new Error(`Refusing to replace an unmarked directory: ${dest}`);
}
if (existsSync(marker)) {
  if (process.argv.includes('--reuse-dependencies')) {
    if (readFileSync(marker, 'utf8').trim() !== lock.commit) {
      throw new Error('Dependency reuse is allowed only for the same upstream commit.');
    }
  } else rmSync(dest, { recursive: true });
}
mkdirSync(dest, { recursive: true });
writeFileSync(marker, `${lock.commit}\n`);
const archive = resolve(root, '.cache/twenty-source.tar');
execFileSync('git', ['-C', cache, 'archive', '--format=tar', '-o', archive, lock.commit]);
execFileSync('tar', ['-xf', archive, '-C', dest]);
for (const [file, expected] of [['yarn.lock', lock.yarnLockSha256], ['LICENSE', lock.licenseSha256]]) {
  const actual = createHash('sha256').update(readFileSync(resolve(dest, file))).digest('hex');
  if (actual !== expected) throw new Error(`Upstream checksum mismatch: ${file}`);
}
patchCommunity(dest, git('ls-tree', '-r', '-z', '--name-only', lock.commit).split('\0').filter(Boolean));
patchRuntime(dest);
patchFrontend(dest);
const desktopSource = resolve(dest, 'packages/twenty-front/src/dopame');
mkdirSync(desktopSource, { recursive: true });
for (const name of ['actions.mjs', 'insights.mjs', 'DopameTools.tsx', 'read-workbook.mjs', 'workspace-activation.mjs', 'useLocalWorkspaceActivation.ts', 'auth-renewal.mjs', 'action-metadata.mjs']) {
  cpSync(resolve(root, 'src/dopame', name), resolve(desktopSource, name));
}
const config = JSON.parse(readFileSync(resolve(root, 'acde.config.jsonc'), 'utf8'));
writeFileSync(resolve(desktopSource, 'action-specs.json'), JSON.stringify(config.actions, null, 2) + '\n');
const vite = resolve(dest, 'packages/twenty-front/vite.config.ts');
const viteConfig = readFileSync(vite, 'utf8');
if (!viteConfig.includes("      outDir: 'build',")) throw new Error('Unexpected Vite build context.');
writeFileSync(vite, viteConfig.replace("      outDir: 'build',", "      outDir: 'build',\n      rollupOptions: { external: (id: string) => id.startsWith('acde:') },"));
console.log(`Prepared ${lock.tag} (${lock.commit}), community-only source in build/upstream.`);
