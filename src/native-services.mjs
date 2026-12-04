import { spawn } from 'node:child_process';
import { chmod, mkdir, readFile, readdir } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';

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
    redisBin: join(nativeRoot, 'redis/bin'),
    redisLib: join(nativeRoot, 'redis/lib'),
    redisData: join(dataDir, 'redis'),
    redisSocket: join(socketDir, 'r.sock'),
    socketDir,
  };
}

// Native programs stay in the runtime's process group; none daemonizes.
export class NativeServices {
  constructor({ nativeRoot, dataDir, socketDir, log = console.log, onFailure = () => {} }) {
    this.paths = servicePaths(nativeRoot, dataDir, socketDir);
    this.log = log;
    this.onFailure = onFailure;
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
    const state = this.launch(name, file, args, env);
    const timer = setTimeout(() => state.child.kill('SIGKILL'), timeout);
    try {
      const code = await state.done;
      if (state.error) throw state.error;
      if (code !== 0) throw new Error(`${name} failed (${code}): ${state.output.slice(-3000)}`);
      return state.output.trim();
    } finally { clearTimeout(timer); }
  }

  async ready(name, probe, timeout = 30000) {
    const deadline = Date.now() + timeout;
    let lastError;
    while (!this.stopping && Date.now() < deadline) {
      const state = this.children.get(name);
      if (!state || state.exited || state.error) throw state?.error ?? new Error(`${name} exited before readiness.`);
      try { await probe(); return; } catch (error) { lastError = error; }
      await sleep(150);
    }
    throw new Error(`${name} did not become ready: ${lastError?.message ?? 'startup cancelled'}`);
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
    try {
      const version = (await readFile(join(p.pgData, 'PG_VERSION'), 'utf8')).trim();
      if (version !== '16') throw new Error(`Unsupported PostgreSQL data version ${version}; do not overwrite existing data.`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if ((await readdir(p.pgData)).length) throw new Error('Incomplete PostgreSQL initialization; preserve the data directory and inspect the startup log.');
      this.log('Initializing the private PostgreSQL cluster.');
      await this.command('initdb', join(p.pgBin, 'initdb'), [
        '-D', p.pgData, '-L', p.pgShare, '--username=twenty', '--encoding=UTF8',
        '--no-locale', '--auth-local=trust', '--auth-host=reject',
      ], this.env('pg'), 120000);
    }
    if (this.stopping) throw new Error('Startup cancelled.');
    this.launch('postgres', join(p.pgBin, 'postgres'), [
      '-D', p.pgData, '-c', 'listen_addresses=', '-c', `unix_socket_directories=${p.socketDir}`,
      '-c', 'unix_socket_permissions=0700', '-c', 'jit=off',
      '-c', 'shared_buffers=64MB', '-c', 'max_connections=60',
    ], this.env('pg'), true);
    await this.ready('postgres', () => this.command('pg-isready', join(p.pgBin, 'pg_isready'),
      ['-h', p.socketDir, '-U', 'twenty', '-d', 'postgres'], this.env('pg'), 3000));
    if (await this.sql("SELECT 1 FROM pg_database WHERE datname = 'default'", 'postgres') !== '1') {
      await this.sql('CREATE DATABASE "default" OWNER twenty', 'postgres');
    }
    await this.sql('CREATE SCHEMA IF NOT EXISTS core; CREATE SCHEMA IF NOT EXISTS metadata; CREATE EXTENSION IF NOT EXISTS "uuid-ossp";');
    if (this.stopping) throw new Error('Startup cancelled.');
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
