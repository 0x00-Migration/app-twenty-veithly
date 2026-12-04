import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { verifyFrontendBuild } from './frontend-provenance.mjs';

const source = resolve('build/upstream/packages/twenty-front/build');
const target = resolve('public');
const marker = resolve(target, '.dopame-generated');
verifyFrontendBuild(process.cwd(), source, readFileSync(resolve(source, 'index.html')));
if (existsSync(target) && !existsSync(marker)) throw new Error('Refusing to replace an unmarked public directory.');
if (existsSync(marker)) rmSync(target, { recursive: true });
mkdirSync(target, { recursive: true });
writeFileSync(marker, 'Generated upstream frontend assets; run scripts/stage-front.mjs.\n');
// Runtime 1.2.3 loads ES modules only from local package assets, not the backend.
for (const name of readdirSync(source)) {
  if (['index.html', 'env-config.js', 'mockServiceWorker.js'].includes(name)) continue;
  cpSync(resolve(source, name), resolve(target, name), { recursive: true });
}
const serverFront = resolve('vendor/twenty/front');
rmSync(serverFront, { recursive: true, force: true });
mkdirSync(serverFront, { recursive: true });
writeFileSync(resolve(serverFront, 'index.html'), readFileSync(resolve(source, 'index.html')));
console.log('Staged local frontend assets in public/; the backend retains only the bootstrap index.');
