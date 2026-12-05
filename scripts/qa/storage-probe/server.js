// Development-only synthetic counter. Shares the production storage selector,
// but cannot open Twenty's data directory or create CRM records.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { resolveDataDirectory } from '../../../src/data-directory.mjs';

if (process.env.ACDE_APP_ID !== 'twenty-storage-qa') throw new Error('Only the isolated storage probe identity is allowed.');
const selected = await resolveDataDirectory({ requested: process.env.ACDE_APP_DATA, appId: process.env.ACDE_APP_ID });
await mkdir(selected.path, { mode: 0o700, recursive: true });
const counter = join(selected.path, 'synthetic-counter.txt');
let previous = 0;
try { previous = Number(await readFile(counter, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (!Number.isSafeInteger(previous) || previous < 0) throw new Error('Invalid probe counter; data was not reset.');
const state = { app: process.env.ACDE_APP_ID, count: previous + 1, ...selected };
await writeFile(counter, `${state.count}\n`, { mode: 0o600 });
console.log(`STORAGE_PROBE ${JSON.stringify(state)}`);
const server = createServer((request, response) => {
  const json = request.url === '/state';
  const body = json ? JSON.stringify(state) : `<!doctype html><title>Twenty storage QA</title><main><h1>Twenty storage QA</h1><p role="status">Launch ${state.count}</p><p>Isolated synthetic counter. No CRM records or credentials.</p></main>`;
  response.writeHead(200, { 'Content-Type': json ? 'application/json' : 'text/html', 'Content-Length': Buffer.byteLength(body) });
  response.end(body);
});
server.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
