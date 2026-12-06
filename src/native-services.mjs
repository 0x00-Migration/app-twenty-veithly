import { spawn } from 'node:child_process';
import { chmod, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';
import { STARTUP_TIMEOUT_MS, startupDeadline } from './startup-deadline.mjs';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function servicePaths(nativeRoot, dataDir, socketDir) {
  for (const path of [nativeRoot, dataDir, socketDir]) {
    if (!isAbsolute(path)) throw new Error('Service paths must be absolute.');
  }
  if (Buffer.byteLength(join(socketDir, '.s.PGSQL.5432')) > 107) {
    throw new Error('The PostgreSQL Unix socket path is too long.');
  }
  return {
    pgBin: join(nativeRoot, 'postgres/usr/lib/postgresql/16/bin'),
    pgShare: join(nativeRoot, 'postgres/usr/share/postgresql/16'),
    pgLib: join(nativeRoot, 'postgres/lib'),
    pgData: join(dataDir, 'postgres'),
    pgInitMarker: join(dataDir, '.postgres-initializing'),
    redisBin: join(nativeRoot, 'redis/bin'),
    redisLib: join(nativeRoot, 'redis/lib'),
    redisData: join(dataDir, 'redis'),
    redisSocket: join(socketDir, 'r.sock'),
    socketDir,
  };
}

// Native programs stay in the runtime's process group; none daemonizes.
export class NativeServices {
  constructor({ nativeRoot, dataDir, socketDir, log = console.log, onFailure = () => {},
    onProgress = () => {}, deadline = startupDeadline }) {
    this.paths = servicePaths(nativeRoot, dataDir, socketDir);
    this.log = log;
    this.onFailure = onFailure;
    this.onProgress = onProgress;
    this.deadline = deadline;
    this.children = new Map();
    this.stopping = false;
  }

  env() {
    // Each shipped ELF has a confined $ORIGIN RUNPATH. A process-wide library
    // path leaks into initdb's /bin/sh subprocess and can break a newer host
    // Bash/readline ABI even though PostgreSQL itself uses compatible libraries.
    const env = { ...process.env, LC_ALL: 'C' };
    for (const name of ['LD_LIBRARY_PATH', 'LD_PRELOAD', 'LD_AUDIT']) delete env[name];
    return env;
  }

  launch(name, file, args, env, required = false) {
    const child = spawn(file, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    const state = { child, error: null, exited: false, output: '' };
    state.done = new Promise(resolve => {
      child.once('error', error => { state.error = error; resolve(-1); });
      child.once('close', code => {
        state.exited = true;
        this.children.delete(name);
        if (required && !this.stopping) this.onFailure(new Error(`${name} stopped unexpectedly (${code}).`));
        resolve(code);
      });
    });
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => {
      state.output = (state.output + chunk.toString()).slice(-65536);
      this.log(`[${name}] ${chunk.toString().trimEnd()}`);
    });
    this.children.set(name, state);
    return state;
  }

  async command(name, file, args, env, timeout = 30000) {
    if (!Number.isSafeInteger(timeout) || timeout <= 0 || timeout > 900000) throw new RangeError('Native command timeout must be bounded.');
    const state = this.launch(name, file, args, env);
    let expired = false;
    const cancel = this.deadline({ timeoutMs: timeout,
      onTimeout: () => { expired = true; state.child.kill('SIGKILL'); },
      onWaiting: seconds => {
        if (name === 'initdb') this.onProgress(`正在初始化本地 PostgreSQL（已等待 ${seconds} 秒，仍在等待完成）`);
      },
    });
    try {
      const code = await state.done;
      if (state.error) throw state.error;
      if (expired) throw new Error(`${name} timed out after ${timeout} ms; existing data was preserved. ${state.output.slice(-3000)}`);
      if (code !== 0) throw new Error(`${name} failed (${code}): ${state.output.slice(-3000)}`);
      return state.output.trim();
    } finally { cancel(); }
  }

  async ready(name, probe, timeout = STARTUP_TIMEOUT_MS) {
    if (!Number.isSafeInteger(timeout) || timeout <= 0 || timeout > STARTUP_TIMEOUT_MS) throw new RangeError('Native readiness wait must be positive and bounded.');
    let lastError;
    let expired = false, rejectTimeout;
    const timedOut = new Promise((_, reject) => { rejectTimeout = reject; });
    const failure = () => new Error(`${name} did not become ready: ${lastError?.message ?? 'startup cancelled or deadline reached'}; existing data was preserved.`);
    const label = name === 'postgres' ? 'PostgreSQL' : name === 'redis' ? 'Redis' : name;
    const cancel = this.deadline({ timeoutMs: timeout,
      onTimeout: () => { expired = true; rejectTimeout(failure()); },
      onWaiting: seconds => {
        if (!this.stopping && !expired) this.onProgress(`正在等待本地 ${label} 就绪（已等待 ${seconds} 秒，仍在检查实际服务）`);
      },
    });
    const checkChild = () => {
      const state = this.children.get(name);
      if (!state || state.exited || state.error) throw state?.error ?? new Error(`${name} exited before readiness.`);
    };
    const inspect = async () => {
      while (!this.stopping && !expired) {
        checkChild();
        let success = false;
        try { await probe(); success = true; } catch (error) { lastError = error; }
        if (this.stopping || expired) throw failure();
        checkChild();
        if (success) return;
        await sleep(150);
      }
      throw failure();
    };
    try { await Promise.race([inspect(), timedOut]); }
    finally { cancel(); }
  }

  async sql(sql, database = 'default') {
    const p = this.paths;
    return this.command('psql', join(p.pgBin, 'psql'), [
      '-X', '-w', '-v', 'ON_ERROR_STOP=1', '-h', p.socketDir,
      '-U', 'twenty', '-d', database, '-tAc', sql,
    ], this.env('pg'));
  }

  async redis(...args) {
    const p = this.paths;
    return this.command('redis-cli', join(p.redisBin, 'redis-cli'), ['-s', p.redisSocket, '--raw', ...args], this.env('redis'));
  }

  async initializePostgres() {
    const p = this.paths;
    try {
      await readFile(p.pgInitMarker);
      throw new Error('Previous PostgreSQL initialization did not finish; preserve the data directory and inspect the startup log.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    try {
      const version = (await readFile(join(p.pgData, 'PG_VERSION'), 'utf8')).trim();
      if (version !== '16') throw new Error(`Unsupported PostgreSQL data version ${version}; do not overwrite existing data.`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if ((await readdir(p.pgData)).length) throw new Error('Incomplete PostgreSQL initialization; preserve the data directory and inspect the startup log.');
      // PG_VERSION is written before initdb finishes. An interruption must not
      // make a partially initialized cluster look complete on its next launch.
      // The marker is removed only after the real command completes and syncs.
      await writeFile(p.pgInitMarker, 'PostgreSQL initialization in progress; preserve data after an interrupted startup.\n', { flag: 'wx', mode: 0o600 });
      this.log('Initializing the private PostgreSQL cluster.');
      this.onProgress('正在初始化本地 PostgreSQL；完成后将保存到磁盘');
      await this.command('initdb', join(p.pgBin, 'initdb'), [
        '-D', p.pgData, '-L', p.pgShare, '--username=twenty', '--encoding=UTF8',
        '--no-locale', '--auth-local=trust', '--auth-host=reject',
      ], this.env('pg'), STARTUP_TIMEOUT_MS);
      if ((await readFile(join(p.pgData, 'PG_VERSION'), 'utf8')).trim() !== '16') throw new Error('PostgreSQL initialization did not create the expected cluster; data preserved.');
      await unlink(p.pgInitMarker);
    }
  }

  async start() {
    if (process.platform !== 'linux' || process.arch !== 'x64') {
      throw new Error('This package contains Linux x86_64 services; use the Linux target environment.');
    }
    if (process.getuid?.() === 0) throw new Error('Run Twenty as an ordinary user, not root.');
    const p = this.paths;
    for (const dir of [p.pgData, p.redisData, p.socketDir]) {
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await chmod(dir, 0o700);
    }
    await this.initializePostgres();
    if (this.stopping) throw new Error('Startup cancelled.');
    this.onProgress('正在启动本地 PostgreSQL');
    this.launch('postgres', join(p.pgBin, 'postgres'), [
      '-D', p.pgData, '-c', 'listen_addresses=', '-c', `unix_socket_directories=${p.socketDir}`,
      '-c', 'unix_socket_permissions=0700', '-c', 'jit=off',
      '-c', 'shared_buffers=32MB', '-c', 'max_connections=60',
    ], this.env('pg'), true);
    await this.ready('postgres', () => this.command('pg-isready', join(p.pgBin, 'pg_isready'),
      ['-h', p.socketDir, '-U', 'twenty', '-d', 'postgres', '-t', '10'], this.env('pg'), 15000));
    if (await this.sql("SELECT 1 FROM pg_database WHERE datname = 'default'", 'postgres') !== '1') {
      await this.sql('CREATE DATABASE "default" OWNER twenty', 'postgres');
    }
    await this.sql('CREATE SCHEMA IF NOT EXISTS core; CREATE SCHEMA IF NOT EXISTS metadata; CREATE EXTENSION IF NOT EXISTS "uuid-ossp";');
    if (this.stopping) throw new Error('Startup cancelled.');
    this.onProgress('正在启动本地 Redis');
    this.launch('redis', join(p.redisBin, 'redis-server'), [
      '--port', '0', '--unixsocket', p.redisSocket, '--unixsocketperm', '700',
      '--dir', p.redisData, '--daemonize', 'no', '--appendonly', 'yes',
      '--appendfsync', 'everysec', '--save', '', '--maxmemory-policy', 'noeviction',
    ], this.env('redis'), true);
    await this.ready('redis', async () => {
      if (await this.redis('PING') !== 'PONG') throw new Error('Redis did not answer PONG.');
    });
    return {
      PG_DATABASE_URL: `postgres://twenty@localhost:5432/default?host=${encodeURIComponent(p.socketDir)}`,
      REDIS_URL: p.redisSocket,
    };
  }

  async stop() {
    if (this.stopping) return;
    this.stopping = true;
    const states = [...this.children.entries()];
    for (const [name, { child }] of states) child.kill(name === 'postgres' ? 'SIGINT' : 'SIGTERM');
    let timer;
    await Promise.race([
      Promise.all(states.map(([, state]) => state.done)),
      new Promise(resolve => { timer = setTimeout(resolve, 1800); }),
    ]);
    clearTimeout(timer);
    const postgres = states.find(([name]) => name === 'postgres')?.[1];
    if (postgres && !postgres.exited) {
      // Let the postmaster signal/reap its own children before the runtime's
      // hard deadline. Killing only the postmaster can leave open child pipes.
      // PostgreSQL replays its durable WAL on the next start after SIGQUIT.
      this.log('[postgres] Fast shutdown exceeded its budget; requesting immediate shutdown and WAL recovery on restart.');
      postgres.child.kill('SIGQUIT');
      await Promise.race([
        postgres.done,
        new Promise(resolve => { timer = setTimeout(resolve, 200); }),
      ]);
      clearTimeout(timer);
    }
    for (const [, state] of states) if (!state.exited) state.child.kill('SIGKILL');
    await Promise.all(states.map(([, state]) => state.done));
  }
}
