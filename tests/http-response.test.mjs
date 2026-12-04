import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventEmitter, once } from 'node:events';
import { responseHeaders, sendBody } from '../src/http-response.mjs';

test('response framing counts UTF-8 bytes and removes hop-by-hop headers without losing cookies', async () => {
  let output;
  let received;
  const res = Object.assign(new EventEmitter(), {
    writeHead(status, headers) { output = { status, headers }; },
    write(body) { received = body; },
    end() { this.writableEnded = true; this.emit('finished'); },
  });
  sendBody(res, 200, '就绪', { 'transfer-encoding': 'chunked', connection: 'keep-alive, x-private',
    'x-private': 'remove', 'keep-alive': 'timeout=5', 'set-cookie': ['a=1', 'b=2'], 'Content-Length': '2' });
  assert.equal(output.headers['content-length'], '6');
  assert.equal(output.headers.connection, 'close');
  assert.deepEqual(output.headers['set-cookie'], ['a=1', 'b=2']);
  assert.equal(output.headers['transfer-encoding'], undefined);
  assert.equal(output.headers['x-private'], undefined);
  assert.equal(received.toString(), '就绪');
  assert.equal(res.writableEnded, undefined, 'Body bytes must be delivered before the connection closes.');
  const keepAlive = setTimeout(() => {}, 1000);
  try { await once(res, 'finished'); } finally { clearTimeout(keepAlive); }
  assert.equal(res.listenerCount('close'), 0);
  assert.deepEqual(responseHeaders({ 'content-type': 'text/event-stream' }), { 'content-type': 'text/event-stream' });
});

test('a client disconnect cancels the close grace, and empty responses finish immediately', async () => {
  let ended = 0;
  const res = Object.assign(new EventEmitter(), {
    writeHead() {}, write() {}, end() { ended++; },
  });
  sendBody(res, 200, 'test');
  res.emit('close');
  await new Promise(resolve => setTimeout(resolve, 140));
  assert.equal(ended, 0);
  sendBody(res, 204, Buffer.alloc(0));
  assert.equal(ended, 1);
  assert.equal(res.listenerCount('close'), 0);
});
