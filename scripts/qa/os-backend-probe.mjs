// Additional OS diagnostic, NOT launcher/UI acceptance. Run the genuine
// installed backend with an empty private data directory, outside the GUI
// sandbox, to distinguish service initialization from sandbox compatibility.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

assert.notEqual(process.getuid(), 0);
const payload = resolve(process.argv[2]);
const root = await mkdtemp(join(tmpdir(), 'twenty-os-backend-probe-'));
const data = join(root, 'data'), sockets = join(root, 's');
await mkdir(data, { mode: 0o700 }); await mkdir(sockets, { mode: 0o700 });
console.log('DIAGNOSTIC fresh data only:', root);
const child = spawn(process.execPath, ['--preload', join(payload, 'acde-listen.js'), join(payload, 'server.js')], {
  cwd: data, detached: true,
  env: { ...process.env, ACDE_APP_ID: 'twenty', ACDE_APP_DATA: data,
    ACDE_APP_SOCKETS: sockets, LOGGER_IS_BUFFER_ENABLED: 'false', NODE_ENV: 'production' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let ended = false, exitCode;
const closed = new Promise(resolve => child.once('close', code => { ended = true; exitCode = code; resolve(); }));
child.once('error', error => console.error('DIAGNOSTIC child spawn failed:', error));
for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => process.stdout.write(chunk));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function status() {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath: join(sockets, '3000.sock'), path: '/__dopame/status', headers: { host: 'acde.local' } }, async res => {
      try { const chunks = []; for await (const chunk of res) chunks.push(chunk); resolve(JSON.parse(Buffer.concat(chunks).toString())); }
      catch (error) { reject(error); }
    });
    req.on('error', reject); req.setTimeout(5000, () => req.destroy(new Error('Diagnostic status request timed out'))); req.end();
  });
}
try {
  let last;
  const deadline = Date.now() + 650000;
  let ready = false;
  while (Date.now() < deadline) {
    if (ended) throw new Error(`Diagnostic backend exited ${exitCode}`);
    let current;
    try { current = await status(); }
    catch (error) { if (!['ENOENT', 'ECONNREFUSED'].includes(error.code)) throw error; }
    if (current) {
      if (current.phase !== last) { console.log('DIAGNOSTIC phase', current.phase); last = current.phase; }
      if (current.phase === 'failed') throw new Error('Genuine supervisor reports failed startup.');
      if (current.phase === 'ready') { ready = true; break; }
    }
    await delay(1000);
  }
  assert.equal(ready, true);
  await writeFile(join(root, 'ready.json'), JSON.stringify({ ready: true, runtime: process.versions.bun, payload }));
  console.log('DIAGNOSTIC genuine backend started outside the desktop sandbox. NOT a UI/launcher acceptance result.');
} finally {
  if (!ended) child.kill('SIGTERM');
  await Promise.race([closed, delay(15000)]);
  if (!ended) { try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; } await closed; }
  console.log('DIAGNOSTIC finished; temporary evidence retained at', root, 'exit', exitCode);
}
