// Explicit framing avoids truncated chunked responses in the 1.2.3 runtime's
// private HTTP transport. Preserve binary bytes and repeated Set-Cookie values.
export function responseHeaders(headers = {}) {
  const blocked = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
    'te', 'trailer', 'transfer-encoding', 'upgrade']);
  for (const name of String(headers.connection ?? '').split(',')) blocked.add(name.trim().toLowerCase());
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !blocked.has(name.toLowerCase())));
}

export function sendBody(res, status, body, headers = {}) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const output = responseHeaders(headers);
  delete output['Content-Length'];
  output['content-length'] = String(bytes.length);
  res.writeHead(status, output);
  res.end(bytes);
}
