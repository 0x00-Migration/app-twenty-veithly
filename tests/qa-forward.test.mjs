import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { test } from 'node:test';
import { forward } from '../scripts/qa/http-forward.mjs';

test('development UI bridge preserves request bytes, cookies and response framing', async () => {
  const upstream = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/graphql?qa=1');
    assert.equal(req.headers['x-twenty-qa-key'], 'test-key');
    res.writeHead(200, { 'content-type': 'application/json', 'content-length': body.length,
      'set-cookie': ['qa=1; HttpOnly', 'preference=test'] });
    res.end(body);
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const proxy = createServer((req, res) => forward(req, res,
    { hostname: '127.0.0.1', port: upstream.address().port }, { 'x-twenty-qa-key': 'test-key' }));
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  try {
    const body = JSON.stringify({ message: '工作区' });
    const result = await new Promise((resolve, reject) => {
      const req = request({ hostname: '127.0.0.1', port: proxy.address().port,
        method: 'POST', path: '/graphql?qa=1', headers: { 'content-type': 'application/json' } }, async res => {
        const chunks = [];
        try {
          for await (const chunk of res) chunks.push(chunk);
          resolve({ headers: res.headers, body: Buffer.concat(chunks).toString(), status: res.statusCode });
        } catch (error) { reject(error); }
      });
      req.on('error', reject);
      req.end(body);
    });
    assert.equal(result.status, 200);
    assert.equal(result.body, body);
    assert.equal(Number(result.headers['content-length']), Buffer.byteLength(body));
    assert.deepEqual(result.headers['set-cookie'], ['qa=1; HttpOnly', 'preference=test']);
  } finally {
    for (const server of [proxy, upstream]) { server.closeAllConnections(); server.close(); }
  }
});
