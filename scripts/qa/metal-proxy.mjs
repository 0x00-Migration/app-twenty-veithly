import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { forward, upgrade } from './http-forward.mjs';

const config = JSON.parse(await readFile(new URL('./connection.json', import.meta.url), 'utf8'));
if (!Number.isInteger(config.port) || config.port < 1024 || config.port > 65535 || !/^[a-f0-9]{64}$/.test(config.key)) {
  throw new Error('Invalid local development connection.');
}
const target = { hostname: '127.0.0.1', port: config.port };
const headers = { 'x-twenty-qa-key': config.key };
const server = createServer((req, res) => forward(req, res, target, headers));
server.on('upgrade', (req, socket, head) => upgrade(req, socket, head, { host: target.hostname, port: target.port }, headers));
server.listen(3000);
