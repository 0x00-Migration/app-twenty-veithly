import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NativeServices } from './src/native-services.mjs';
import { resolveDataDirectory } from './src/data-directory.mjs';
import { createStartPage } from './src/start-page.mjs';
import { responseHeaders, sendBody } from './src/http-response.mjs';
import { startupDeadline } from './src/startup-deadline.mjs';
import { childRuntimeArguments } from './src/child-runtime.mjs';
import { localRequestBudget } from './src/request-budget.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2] ?? 'supervisor';

if (mode !== 'supervisor') {
  if (!['server', 'worker', 'migrate'].includes(mode)) throw new Error('Invalid Twenty process mode.');
  if (mode !== 'migrate') {
    process.env.DOPAME_SHUTTING_DOWN = 'false';
    // The runtime signals the entire process group, including Redis, at once.
    for (const signal of ['SIGTERM', 'SIGINT']) {
      process.once(signal, () => { process.env.DOPAME_SHUTTING_DOWN = 'true'; });
    }
  }
  const require = createRequire(import.meta.url);
  try {
    console.log(`[startup child] ${mode}: loading the packaged module graph`);
    const upstream = require(join(root, 'vendor/twenty/twenty.cjs'));
    console.log(`[startup child] ${mode}: entering upstream bootstrap`);
    await upstream.run(mode);
    console.log(`[startup child] ${mode}: upstream bootstrap completed`);
    if (mode === 'migrate') process.exit(0);
  } catch (error) {
    console.error(`[${mode}]`, error);
    process.exit(1);
  }
} else {
  await supervise();
}

async function supervise() {
  let phase = 'starting';
  let detail = '正在准备本地服务';
  let shuttingDown = false;
  let failing = false;
  let secret = '';
  let services;
  const children = new Map();
  const connections = new Set();
  const socketDir = process.env.ACDE_APP_SOCKETS;
  const apiSocket = socketDir ? join(socketDir, '3001.sock') : '';
  const redact = value => secret ? String(value).replaceAll(secret, '[redacted]') : String(value);
  const log = value => console.log(redact(value));
  const update = (state, message) => { phase = state; detail = message; log(`[startup] ${state}: ${message}`); };

  const bootPage = createStartPage(await readFile(join(root, 'vendor/twenty/front/index.html'), 'utf8'));

  const server = createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Connection', 'close');
    const path = req.url?.split('?')[0];
    if (path === '/__dopame/status') {
      sendBody(res, 200, JSON.stringify({ phase, detail, upstream: 'v0.32.0', requiredRuntime: '1.2.3' }),
        { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return;
    }
    const isApi = /^\/(graphql|metadata|rest|auth|files|healthz)(\/|$)/.test(path ?? '');
    if (req.method === 'GET' && !isApi && (path === '/' || req.headers.accept?.includes('text/html'))) {
      sendBody(res, 200, bootPage, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return;
    }
    if (phase !== 'ready') {
      sendBody(res, 503, JSON.stringify({ error: 'TWENTY_NOT_READY', phase }), { 'Content-Type': 'application/json', 'Retry-After': '2' });
      return;
    }
    if (path === '/env-config.js') {
      sendBody(res, 200, 'window._env_ = { REACT_APP_SERVER_BASE_URL: window.location.origin };',
        { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' });
      return;
    }
    const proxy = httpRequest({ socketPath: apiSocket, method: req.method, path: req.url, headers: req.headers }, upstream => {
      upstream.on('error', () => res.destroy());
      if (/json|text\/html/.test(String(upstream.headers['content-type'] ?? ''))) {
        const chunks = [];
        let size = 0;
        upstream.on('data', chunk => {
          size += chunk.length;
          if (size > 64 * 1024 * 1024) {
            upstream.destroy();
            if (!res.headersSent) sendBody(res, 502, JSON.stringify({ error: 'LOCAL_RESPONSE_TOO_LARGE' }), { 'Content-Type': 'application/json' });
            return;
          }
          chunks.push(chunk);
        });
        upstream.on('end', () => {
          if (!res.writableEnded) sendBody(res, upstream.statusCode ?? 502, Buffer.concat(chunks), upstream.headers);
        });
      } else {
        res.writeHead(upstream.statusCode ?? 502, responseHeaders(upstream.headers));
        upstream.pipe(res);
      }
    });
    proxy.setTimeout(localRequestBudget(req), () => proxy.destroy(new Error('Upstream request timed out.')));
    proxy.on('error', error => {
      log(`[proxy] ${error.message}`);
      if (!res.headersSent) sendBody(res, 502, JSON.stringify({ error: 'LOCAL_SERVICE_UNAVAILABLE' }), { 'Content-Type': 'application/json' });
      else res.destroy();
    });
    req.on('aborted', () => proxy.destroy());
    res.on('close', () => { if (!res.writableEnded) proxy.destroy(); });
    req.pipe(proxy);
  });
  server.on('connection', socket => {
    connections.add(socket);
    socket.once('close', () => connections.delete(socket));
  });
  server.on('upgrade', (req, socket, head) => {
    if (phase !== 'ready') { socket.destroy(); return; }
    const upstream = connect(apiSocket);
    upstream.on('connect', () => {
      const headers = [];
      for (let i = 0; i < req.rawHeaders.length; i += 2) headers.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      upstream.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n${headers.join('\r\n')}\r\n\r\n`);
      if (head.length) upstream.write(head);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.on('error', () => socket.destroy());
    socket.on('error', () => upstream.destroy());
    socket.on('close', () => upstream.destroy());
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(3000, resolve);
  });

  async function stopApps() {
    const running = [...children.values()];
    for (const item of running) item.child.kill('SIGTERM');
    let timer;
    await Promise.race([Promise.all(running.map(item => item.done)), new Promise(resolve => { timer = setTimeout(resolve, 700); })]);
    clearTimeout(timer);
    for (const item of running) if (!item.exited) item.child.kill('SIGKILL');
    await Promise.all(running.map(item => item.done));
  }
  async function fail(error) {
    if (failing || shuttingDown) return;
    failing = true;
    update('failed', '本地服务启动失败；已有数据已保留。');
    log(error?.stack ?? error);
    await stopApps();
    await services?.stop();
  }
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    update('stopping', '正在保存数据并停止服务');
    server.close();
    for (const socket of connections) socket.destroy();
    await stopApps();
    await services?.stop();
    process.exit(0);
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  function launch(childMode, env) {
    return new Promise((resolve, reject) => {
      const args = childRuntimeArguments({ execArgv: process.execArgv, entry: process.argv[1],
        mode: childMode, bun: Boolean(process.versions.bun) });
      const child = spawn(process.execPath, args, {
        cwd: env.ACDE_APP_DATA, env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      });
      let ready = false;
      const state = { child, exited: false, done: null };
      const labels = { migrate: '正在初始化或升级 CRM 数据结构', server: '正在启动 Twenty API', worker: '正在启动后台任务处理器' };
      const cancelDeadline = startupDeadline({
        onTimeout: () => { reject(new Error(`${childMode} startup timed out.`)); child.kill('SIGTERM'); },
        onWaiting: seconds => {
          if (!shuttingDown && !failing) update(childMode === 'migrate' ? 'migrating' : childMode,
            `${labels[childMode]}（已等待 ${seconds} 秒，仍在等待服务就绪）`);
        },
      });
      state.done = new Promise(done => {
        child.once('error', error => { cancelDeadline(); reject(error); done(); });
        child.once('close', code => {
          cancelDeadline();
          state.exited = true;
          children.delete(childMode);
          done();
          if (childMode === 'migrate' && code === 0) resolve();
          else if (!ready) reject(new Error(`${childMode} exited before readiness (${code}).`));
          else if (!shuttingDown && !failing) void fail(new Error(`${childMode} exited unexpectedly (${code}).`));
        });
      });
      child.on('message', message => {
        if (message?.type === 'ready' && message.mode === childMode) {
          ready = true;
          cancelDeadline();
          resolve();
        }
      });
      for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => log(`[${childMode}] ${chunk.toString().trimEnd()}`));
      children.set(childMode, state);
    });
  }

  async function start() {
    const requested = process.env.ACDE_APP_DATA;
    if (!requested || !socketDir) throw new Error('ACDE_APP_DATA and ACDE_APP_SOCKETS must be supplied by Dopame.');
    const selected = await resolveDataDirectory({ requested, appId: process.env.ACDE_APP_ID ?? 'twenty' });
    const data = selected.path;
    log(`[storage] ${selected.storage}: ${data}`);
    await mkdir(data, { recursive: true, mode: 0o700 });
    await chmod(data, 0o700);
    const settingsFile = join(data, 'settings.json');
    try {
      await writeFile(settingsFile, JSON.stringify({ version: 1, appSecret: randomBytes(32).toString('hex') }) + '\n', { flag: 'wx', mode: 0o600 });
    } catch (error) { if (error.code !== 'EEXIST') throw error; }
    const settings = JSON.parse(await readFile(settingsFile, 'utf8'));
    if (settings.version !== 1 || !/^[a-f0-9]{64}$/.test(settings.appSecret)) throw new Error('Invalid persisted settings; refusing to regenerate the existing signing secret.');
    secret = settings.appSecret;
    await chmod(settingsFile, 0o600);
    services = new NativeServices({ nativeRoot: join(root, 'vendor/native'), dataDir: data, socketDir, log,
      onProgress: message => { if (!failing && !shuttingDown) update('starting', message); },
      onFailure: error => void fail(error) });
    const serviceEnv = await services.start();
    if (shuttingDown || failing) return;
    const env = {
      ...process.env, ...serviceEnv, ACDE_APP_DATA: data, APP_SECRET: secret, NODE_ENV: 'production', PORT: '3001',
      SERVER_URL: 'http://acde.local', FRONT_BASE_URL: 'http://acde.local',
      FRONT_AUTH_CALLBACK_URL: 'http://acde.local/verify',
      AUTH_PASSWORD_ENABLED: 'true', AUTH_GOOGLE_ENABLED: 'false', AUTH_MICROSOFT_ENABLED: 'false',
      AUTH_SSO_ENABLED: 'false', SIGN_IN_PREFILLED: 'false', IS_SIGN_UP_DISABLED: 'false',
      IS_BILLING_ENABLED: 'false', ANALYTICS_ENABLED: 'false', TELEMETRY_ENABLED: 'false', EMAIL_DRIVER: 'logger',
      // Emit initialization diagnostics as they happen, rather than hiding all
      // worker progress until Nest finishes constructing its application.
      EXCEPTION_HANDLER_DRIVER: 'console', LOGGER_DRIVER: 'console', LOG_LEVELS: 'error,warn,log', LOGGER_IS_BUFFER_ENABLED: 'false',
      MESSAGE_QUEUE_TYPE: 'bull-mq', CACHE_STORAGE_TYPE: 'redis', STORAGE_TYPE: 'local',
      STORAGE_LOCAL_PATH: join(data, 'storage'),
      TWENTY_FRONT_DIR: join(root, 'vendor/twenty/front'), TWENTY_ASSET_DIR: join(root, 'vendor/twenty/assets'),
    };
    update('migrating', '正在初始化或升级 CRM 数据结构');
    await launch('migrate', env);
    if (shuttingDown || failing) return;
    update('server', '正在启动 Twenty API');
    await launch('server', env);
    if (shuttingDown || failing) return;
    update('worker', '正在启动后台任务处理器');
    await launch('worker', env);
    if (!shuttingDown && !failing) update('ready', 'Twenty 已就绪');
  }
  void start().catch(fail);
}
