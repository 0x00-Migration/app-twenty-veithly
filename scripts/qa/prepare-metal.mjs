// Prepare only the frontend fixture. The release package remains unchanged.
import { randomBytes } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

// Keep runtime storage outside the watched app, or every database/storage write
// can rebuild the development fixture and erase the page being tested.
const fixture = resolve('.cache/metal-ui/app');
await mkdir(fixture, { recursive: true, mode: 0o700 });
const connectionFile = join(fixture, 'connection.json');
const port = process.argv[2];
if (port) {
  const connection = JSON.parse(await readFile(connectionFile, 'utf8'));
  connection.port = Number(port);
  if (!Number.isInteger(connection.port) || connection.port < 1024 || connection.port > 65535) throw new Error('Invalid published port');
  await writeFile(connectionFile, JSON.stringify(connection), { mode: 0o600 });
} else {
  await writeFile(connectionFile, JSON.stringify({ key: randomBytes(32).toString('hex'), port: 0 }), { flag: 'wx', mode: 0o600 });
  await cp('.acde/web', join(fixture, 'public'), { recursive: true });
  await cp('scripts/qa/metal-proxy.mjs', join(fixture, 'server.js'));
  await cp('scripts/qa/http-forward.mjs', join(fixture, 'http-forward.mjs'));
  await writeFile(join(fixture, 'package.json'), JSON.stringify({ name: 'twenty-metal-qa', private: true, type: 'module', packageManager: 'bun@1.4.5' }));
  await writeFile(join(fixture, 'acde.config.jsonc'), JSON.stringify({
    type: 'app', id: 'twentyqa', label: 'Twenty · Metal development QA',
    entry: '/', icon: 'application-x-executable', capabilities: {},
    backend: { entry: 'server.js', port: 3000, files: ['connection.json'] },
  }, null, 2));
}
console.log(`Prepared ${fixture}; this is development UI QA, not a clean Dopame OS installation test.`);
