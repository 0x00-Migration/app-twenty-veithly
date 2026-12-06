// Read-only isolated import diagnostic. Never claim this as service readiness,
// app resource compliance, or business acceptance: Nest creation is intercepted.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';

const payload = resolve(process.argv[2]);
const mode = process.argv[3];
assert.ok(['server', 'worker'].includes(mode));
const entry = join(payload, 'vendor/twenty/twenty.cjs');
const requirePayload = createRequire(entry);
Object.assign(process.env, {
  NODE_ENV: 'production', EXCEPTION_HANDLER_DRIVER: 'console',
  PG_DATABASE_URL: 'postgres://synthetic:synthetic@localhost:5432/default?host=%2Ftmp%2Ftwenty-readonly-import-no-services',
  REDIS_URL: '/tmp/twenty-readonly-import-no-services/r.sock', MESSAGE_QUEUE_TYPE: 'bull-mq', CACHE_STORAGE_TYPE: 'redis',
  APP_SECRET: 'synthetic-readonly-import-only-not-an-app-secret', SERVER_URL: 'http://acde.local', FRONT_BASE_URL: 'http://acde.local',
  TELEMETRY_ENABLED: 'false', ANALYTICS_ENABLED: 'false', IS_BILLING_ENABLED: 'false',
  TWENTY_ASSET_DIR: join(payload, 'vendor/twenty/assets'),
});
const factory = requirePayload('@nestjs/core').NestFactory;
const method = mode === 'server' ? 'create' : 'createApplicationContext';
const original = factory[method];
const stop = new Error('Read-only diagnostic stopped before creating any application service.');
factory[method] = () => { throw stop; };
const started = performance.now();
try {
  await requirePayload(entry).run(mode);
  assert.fail('The diagnostic did not intercept Nest creation.');
} catch (error) {
  if (error !== stop) throw error;
  const telemetryModules = Object.keys(requirePayload.cache).filter(path => path.includes('/@sentry/'));
  const deferredModuleCounts = Object.fromEntries(['jsdom', 'dompurify', 'sharp', 'highlight.js', '@react-email/components']
    .map(name => [name, Object.keys(requirePayload.cache).filter(path => path.includes(`/node_modules/${name}/`)).length]));
  const packageCounts = {};
  for (const path of Object.keys(requirePayload.cache)) {
    const marker = path.lastIndexOf('/node_modules/');
    if (marker < 0) continue;
    const parts = path.slice(marker + '/node_modules/'.length).split('/');
    const name = parts[0].startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
    packageCounts[name] = (packageCounts[name] ?? 0) + 1;
  }
  const memoryBeforeGC = process.memoryUsage();
  if (typeof globalThis.Bun?.gc === 'function') globalThis.Bun.gc(true);
  console.log(JSON.stringify({ diagnosticOnly: true, serviceReadinessVerified: false, mode,
    runtime: process.versions.bun ?? process.version, elapsedMs: Math.round(performance.now() - started),
    memory: memoryBeforeGC, memoryAfterDiagnosticGC: process.memoryUsage(),
    largestModuleGraphs: Object.entries(packageCounts).sort((a, b) => b[1] - a[1]).slice(0, 25),
    loadedModules: Object.keys(requirePayload.cache).length,
    sentryModuleCount: telemetryModules.length, deferredModuleCounts }, null, 2));
  if (process.argv.includes('--require-unloaded')) {
    assert.equal(telemetryModules.length, 0, 'Unselected Sentry graph must remain unloaded.');
    for (const [name, count] of Object.entries(deferredModuleCounts)) assert.equal(count, 0, `Unused cold-start graph loaded: ${name}`);
  }
} finally { factory[method] = original; }
