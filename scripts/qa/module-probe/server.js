// Isolated runtime diagnostic only. No CRM, authentication, or persistent data.
import { createServer } from 'node:http';

const id = process.env.ACDE_APP_ID;
if (!['twenty-module-absolute', 'twenty-module-scoped'].includes(id)) throw new Error('Unexpected diagnostic app id.');
const path = id.endsWith('-scoped') ? `/app/${id}/assets/probe.js` : '/assets/probe.js';
const html = `<!doctype html><html><head><meta charset="utf-8"><title>${id}</title></head>
<body><h1>Local module diagnostic</h1><p id="result" role="status">Waiting for a local response</p>
<script type="module">
const result=document.getElementById('result');
try {
  const state=await fetch('/probe-status').then(response=>response.json());
  if(state.diagnostic!==true) throw Error('Unexpected response');
  result.textContent='Local response received; importing '+${JSON.stringify(path)};
  console.log('PROBE import starting', ${JSON.stringify(path)});
  const module=await import(${JSON.stringify(path)});
  result.textContent=module.result;
  console.log('PROBE import completed', module.result);
} catch(error) { result.textContent='Diagnostic failed: '+error.message; console.error(error); }
</script></body></html>`;

createServer((request, response) => {
  const status = request.url === '/probe-status';
  const body = Buffer.from(status ? JSON.stringify({ diagnostic: true }) : html);
  response.writeHead(200, { 'Content-Type': status ? 'application/json' : 'text/html; charset=utf-8',
    'Content-Length': String(body.byteLength), 'Connection': 'close', 'Cache-Control': 'no-store' });
  response.write(body);
  setTimeout(() => response.end(), 100);
}).listen(3000);
