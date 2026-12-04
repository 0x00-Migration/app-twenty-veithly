// Runs inside an isolated development container. Not a shipped app dependency.
import { spawn } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { forward, upgrade } from './http-forward.mjs';

if (process.platform !== 'linux' || process.arch !== 'x64' || process.getuid?.() === 0) {
  throw new Error('The development bridge requires an ordinary Linux x86_64 user.');
}
const config = JSON.parse(await readFile(process.argv[2], 'utf8'));
if (!/^[a-f0-9]{64}$/.test(config.key)) throw new Error('Missing private development bridge key.');
const expected = Buffer.from(config.key);
const root = resolve('.acde/backend');
const data = '/tmp/twenty-metal/data';
const sockets = '/tmp/twenty-metal/s';
for (const dir of [data, sockets]) await mkdir(dir, { recursive: true, mode: 0o700 });
const child = spawn(process.execPath, ['--preload', join(root, 'acde-listen.js'), join(root, 'server.js')], {
  cwd: data, stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, ACDE_APP_ID: 'twenty', ACDE_APP_DATA: data, ACDE_APP_SOCKETS: sockets },
});
function authorized(req) {
  const actual = Buffer.from(String(req.headers['x-twenty-qa-key'] ?? ''));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
const target = { socketPath: join(sockets, '3000.sock') };
const server = createServer((req, res) => {
  if (!authorized(req)) { res.writeHead(403, { 'content-length': 0 }); res.end(); return; }
  delete req.headers['x-twenty-qa-key'];
  forward(req, res, target);
});
server.on('upgrade', (req, socket, head) => {
  if (!authorized(req)) { socket.destroy(); return; }
  delete req.headers['x-twenty-qa-key'];
  upgrade(req, socket, head, { path: target.socketPath });
});
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  server.close();
  child.kill('SIGTERM');
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
child.once('error', error => { console.error(error); process.exit(1); });
child.once('close', code => { server.close(); process.exit(code ?? 1); });
// Docker publishes this only on the host's loopback address; requests also need
// the per-run key. The packaged supervisor itself still exposes only AF_UNIX.
server.listen(38991, '0.0.0.0', () => console.log('Development bridge listening; not an installed-app service.'));
