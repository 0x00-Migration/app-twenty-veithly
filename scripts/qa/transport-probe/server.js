import { createServer } from 'node:http';

const bytes = Buffer.from(JSON.stringify({ phase: 'ready', detail: 'Twenty 已就绪' }));
const headers = { 'content-type': 'application/json', 'content-length': String(bytes.length), connection: 'close' };
createServer((req, res) => {
  res.writeHead(200, headers);
  if (req.url === '/delayed') {
    res.flushHeaders();
    setTimeout(() => res.end(bytes), 25);
  } else if (req.url === '/delayed-end') {
    res.write(bytes);
    setTimeout(() => res.end(), 100);
  } else {
    res.end(bytes);
  }
}).listen(3000);

// A second private socket isolates the native Fetch server from node:http.
if (typeof Bun !== 'undefined') Bun.serve({ port: 3001, fetch: () => new Response(bytes, {
  headers: { ...headers, 'access-control-allow-origin': '*' },
}) });
