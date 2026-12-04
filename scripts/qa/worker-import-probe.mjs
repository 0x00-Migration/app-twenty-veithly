// DIAGNOSTIC ONLY: stop at the Nest factory, before service/database creation.
// This separates loading the packaged module graph from initializing services.
// Its success is never an application or worker-readiness acceptance result.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { performance } from 'node:perf_hooks';

const payload = resolve(process.argv[2]);
const mode = process.argv[3] ?? 'worker';
assert.ok(['worker', 'server'].includes(mode));
// All endpoints are deliberately nonexistent local sockets. The intercepted
// factory prevents service creation; never inherit a real account's settings.
Object.assign(process.env, {
  NODE_ENV: 'production',
  PG_DATABASE_URL: 'postgres://probe:probe@localhost:5432/default?host=%2Ftmp%2Fdopame-import-probe-no-services',
  FRONT_BASE_URL: 'http://acde.local', SERVER_URL: 'http://acde.local',
  APP_SECRET: 'synthetic-import-probe-not-for-application-use',
  REDIS_URL: '/tmp/dopame-import-probe-no-services/r.sock',
  CACHE_STORAGE_TYPE: 'redis', MESSAGE_QUEUE_TYPE: 'bull-mq',
  TELEMETRY_ENABLED: 'false', ANALYTICS_ENABLED: 'false', IS_BILLING_ENABLED: 'false',
});
const entry = join(payload, 'vendor/twenty/twenty.cjs');
const requirePayload = createRequire(entry);
const Module = requirePayload('node:module');
const originalLoad = Module._load;
const seen = new Set();
const started = performance.now();
Module._load = function (name, parent, isMain) {
  const key = `${parent?.filename ?? ''}:${name}`;
  const first = !seen.has(key);
  seen.add(key);
  if (first) console.log('LOAD', Math.round(performance.now() - started), name, parent?.filename ?? '');
  const value = originalLoad.apply(this, arguments);
  if (first) console.log('LOADED', Math.round(performance.now() - started), name);
  return value;
};

let factory;
let originalFactory;
const method = mode === 'worker' ? 'createApplicationContext' : 'create';
const marker = Object.assign(new Error('Diagnostic stopped before Nest service initialization'), { code: 'DOPAME_IMPORT_PROBE' });
try {
  factory = requirePayload('@nestjs/core').NestFactory;
  originalFactory = factory[method];
  assert.equal(typeof originalFactory, 'function');
  factory[method] = () => { throw marker; };
  console.log('DIAGNOSTIC invoking actual packaged', mode, 'module graph; service factory is intercepted.');
  await requirePayload(entry).run(mode);
  throw new Error('Diagnostic did not reach the intercepted Nest factory.');
} catch (error) {
  if (error !== marker) { console.error('DIAGNOSTIC failure after', Math.round(performance.now() - started), 'ms'); throw error; }
  console.log('DIAGNOSTIC module graph reached Nest factory:', JSON.stringify({ mode, elapsedMs: Math.round(performance.now() - started), runtime: process.version, bun: process.versions.bun }));
  console.log('NOT an application startup result: no services or business records were created.');
} finally {
  Module._load = originalLoad;
  if (factory && originalFactory) factory[method] = originalFactory;
}
