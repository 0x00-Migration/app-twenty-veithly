// Development harness only. Never imported by the shipped application.
import { request } from 'node:http';
import { connect } from 'node:net';

export function forward(req, res, target, headers = {}) {
  const upstream = request({ ...target, method: req.method, path: req.url,
    headers: { ...req.headers, ...headers } }, response => {
    res.writeHead(response.statusCode ?? 502, response.headers);
    response.on('error', () => res.destroy());
    response.pipe(res);
  });
  upstream.setTimeout(120000, () => upstream.destroy(new Error('Test upstream timeout')));
  upstream.on('error', () => {
    if (res.headersSent) { res.destroy(); return; }
    const body = JSON.stringify({ error: 'QA_BACKEND_UNAVAILABLE' });
    res.writeHead(502, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
    res.end(body);
  });
  req.on('aborted', () => upstream.destroy());
  res.on('close', () => { if (!res.writableEnded) upstream.destroy(); });
  req.pipe(upstream);
}

export function upgrade(req, socket, head, target, headers = {}) {
  const upstream = connect(target);
  upstream.on('connect', () => {
    const output = { ...req.headers, ...headers };
    const lines = Object.entries(output).flatMap(([key, value]) =>
      (Array.isArray(value) ? value : [value]).map(item => `${key}: ${item}`));
    upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${lines.join('\r\n')}\r\n\r\n`);
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
  socket.on('close', () => upstream.destroy());
}
