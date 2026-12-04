import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function patchRuntime(root) {
  const server = join(root, 'packages/twenty-server/src');
  function edit(file, edits) {
    const path = join(server, file);
    let text = readFileSync(path, 'utf8');
    for (const [before, after] of edits) {
      assert.ok(text.includes(before), `Missing runtime patch context in ${file}: ${before.slice(0, 90)}`);
      text = text.replace(before, after);
    }
    writeFileSync(path, text);
  }
  const mainPath = join(server, 'main.ts');
  const main = readFileSync(mainPath, 'utf8');
  const sessionBlock = main.match(/  \/\/ Enable session[\s\S]*?\n  \}\n/);
  assert.ok(sessionBlock);
  edit('main.ts', [
    ["import session from 'express-session';\n", ''],
    ["import { getSessionStorageOptions } from 'src/engine/core-modules/session-storage/session-storage.module-factory';\n", ''],
    ["import { EnvironmentService } from 'src/engine/core-modules/environment/environment.service';\n", ''],
    ["import { generateFrontConfig } from './utils/generate-front-config';\n", ''],
    ['  const environmentService = app.get(EnvironmentService);\n', ''],
    ['  // Create the env-config.js of the front at runtime\n  generateFrontConfig();\n', ''],
    [sessionBlock[0], ''],
    ['const bootstrap = async () => {', 'export const bootstrap = async () => {'],
    ['  await app.listen(process.env.PORT ?? 3000);', "  app.enableShutdownHooks();\n  await app.listen(process.env.PORT ?? 3000);\n  process.send?.({ type: 'ready', mode: 'server' });"],
    ['\nbootstrap();', ''],
  ]);
  edit('queue-worker/queue-worker.ts', [
    ['async function bootstrap() {', 'export async function bootstrap() {'],
    ['    app.useLogger(loggerService ?? false);', "    app.useLogger(loggerService ?? false);\n    app.enableShutdownHooks();\n    process.send?.({ type: 'ready', mode: 'worker' });"],
    ['\nbootstrap();', ''],
  ]);
  edit('app.module.ts', [
    ["const frontPath = join(__dirname, '..', 'front');", "const frontPath = process.env.TWENTY_FRONT_DIR ?? join(__dirname, '..', 'front');"],
  ]);
  edit('instrument.ts', [
    ["import { nodeProfilingIntegration } from '@sentry/profiling-node';\n", ''],
    ['      nodeProfilingIntegration(),\n', ''],
  ]);
  edit('engine/core-modules/redis-client/redis-client.service.ts', [
    ['this.redisClient = new IORedis(redisUrl);', "this.redisClient = redisUrl.startsWith('/')\n        ? new IORedis({ path: redisUrl, maxRetriesPerRequest: null })\n        : new IORedis(redisUrl, { maxRetriesPerRequest: null });"],
  ]);
  edit('engine/core-modules/cache-storage/cache-storage.module-factory.ts', [
    ['        url: redisUrl,', "        ...(redisUrl.startsWith('/') ? { socket: { path: redisUrl } } : { url: redisUrl }),"],
  ]);
  edit('engine/core-modules/environment/environment-variables.ts', [
    ["  @IsUrl({\n    protocols: ['redis'],\n    require_tld: false,\n    allow_underscores: true,\n  })\n  REDIS_URL: string;", "  // Dopame also accepts an absolute path to the app-private Unix socket.\n  @IsString()\n  REDIS_URL: string;"],
  ]);
  edit('constants/assets-path.ts', [
    ['export const ASSET_PATH = IS_BUILT_THROUGH_TESTING_MODULE', 'export const ASSET_PATH = process.env.TWENTY_ASSET_DIR ?? (IS_BUILT_THROUGH_TESTING_MODULE'],
    [': path.resolve(__dirname, `../../assets`);', ': path.resolve(__dirname, `../../assets`));'],
  ]);
  edit('engine/api/graphql/graphql-config/hooks/use-cached-metadata.ts', [
    ["import { Plugin } from 'graphql-yoga';", "import { createHash } from 'node:crypto';\nimport { Plugin } from 'graphql-yoga';"],
    ['    return `graphql:operations:${operationName}:${workspaceId}:${workspaceMetadataVersion}`;',
      "    const userId = serverContext.req.user?.id ?? 'anonymous';\n    const body = serverContext.req.body ?? {};\n    const signature = createHash('sha256')\n      .update(JSON.stringify([body.query, body.variables ?? {}]))\n      .digest('hex');\n\n    return `graphql:operations:${operationName}:${workspaceId}:${workspaceMetadataVersion}:${userId}:${signature}`;"],
    ['const responseBody = await response.json();',
      '// Native Response bodies are single-use; cache a clone, not the outgoing stream.\n        const responseBody = await response.clone().json();'],
    ['config.cacheSetter(cacheKey, responseBody);', 'await config.cacheSetter(cacheKey, responseBody);'],
  ]);
  edit('modules/webhook/jobs/call-webhook-jobs.job.ts', [
    ['    for (const eventData of workspaceEventBatch.events) {',
      '// Internal signup events need no webhook payload when no webhooks exist.\n    if (webhooks.length === 0) return;\n\n    for (const eventData of workspaceEventBatch.events) {'],
  ]);
  edit('engine/core-modules/redis-client/redis-client.service.ts', [
    ["        : new IORedis(redisUrl, { maxRetriesPerRequest: null });",
      "        : new IORedis(redisUrl, { maxRetriesPerRequest: null });\n      this.redisClient.on('error', (error) => {\n        if (process.env.DOPAME_SHUTTING_DOWN !== 'true') console.error('[redis queue]', error);\n      });"],
    ['    if (this.redisClient) {\n      await this.redisClient.quit();\n      this.redisClient = null;\n    }',
      "    const client = this.redisClient;\n    this.redisClient = null;\n    if (!client) return;\n    if (process.env.DOPAME_SHUTTING_DOWN === 'true' || client.status !== 'ready') {\n      client.disconnect();\n      return;\n    }\n    await client.quit();"],
  ]);
  edit('engine/core-modules/cache-storage/cache-storage.module.ts', [
    ['  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}',
      "  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {\n    const client = (this.cacheManager.store as any)?.client;\n    client?.on?.('error', (error: Error) => {\n      if (process.env.DOPAME_SHUTTING_DOWN !== 'true') console.error('[redis cache]', error);\n    });\n  }"],
    ['      await (this.cacheManager.store as any).client.quit();',
      "      const client = (this.cacheManager.store as any).client;\n      if (!client.isOpen) return;\n      if (process.env.DOPAME_SHUTTING_DOWN === 'true') await client.disconnect();\n      else await client.quit();"],
  ]);
}
