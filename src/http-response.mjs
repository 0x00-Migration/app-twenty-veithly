// Preserve binary bytes and repeated Set-Cookie values in the private transport.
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
  output.connection = 'close';
  res.writeHead(status, output);
  if (bytes.length === 0) { res.end(); return; }
  res.write(bytes);
  // shortcut: 1.2.3 can report EOF when body delivery and socket close coincide.
  // Retest/remove this 100ms close grace when the pinned runtime is upgraded.
  // Content-Length completes the body immediately; no mutation is retried.
  const timer = setTimeout(() => {
    res.removeListener('close', cancel);
    if (!res.destroyed && !res.writableEnded) res.end();
  }, 100);
  const cancel = () => clearTimeout(timer);
  res.once('close', cancel);
  timer.unref?.();
}
