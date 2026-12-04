import assert from 'node:assert/strict';
import { test } from 'node:test';
import { responseHeaders, sendBody } from '../src/http-response.mjs';

test('response framing counts UTF-8 bytes and removes hop-by-hop headers without losing cookies', () => {
  let output;
  let received;
  const res = { writeHead(status, headers) { output = { status, headers }; }, end(body) { received = body; } };
  sendBody(res, 200, '就绪', { 'transfer-encoding': 'chunked', connection: 'keep-alive, x-private',
    'x-private': 'remove', 'keep-alive': 'timeout=5', 'set-cookie': ['a=1', 'b=2'], 'Content-Length': '2' });
  assert.equal(output.headers['content-length'], '6');
  assert.deepEqual(output.headers['set-cookie'], ['a=1', 'b=2']);
  assert.equal(output.headers['transfer-encoding'], undefined);
  assert.equal(output.headers['x-private'], undefined);
  assert.equal(received.toString(), '就绪');
  assert.deepEqual(responseHeaders({ 'content-type': 'text/event-stream' }), { 'content-type': 'text/event-stream' });
});
