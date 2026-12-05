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
  // These integrations are unused by the local CRM core. The Google package
  // eagerly loads hundreds of API definitions; defer its genuine import until
  // one of the already-async integration methods is actually requested.
  // Keep all original implementations, credentials checks and SDK versions.
  for (const [file, importBefore, importAfter, anchor] of [
    ['modules/connected-account/oauth2-client-manager/drivers/google/google-oauth2-client-manager.service.ts',
      "import { google } from 'googleapis';\n", '',
      "    const gmailClientId = this.environmentService.get('AUTH_GOOGLE_CLIENT_ID');"],
    ['modules/connected-account/email-alias-manager/drivers/google/google-email-alias-manager.service.ts',
      "import { google } from 'googleapis';\n", '', '    const oAuth2Client ='],
    ['modules/calendar/calendar-event-import-manager/drivers/google-calendar/providers/google-calendar.provider.ts',
      "import { calendar_v3 as calendarV3, google } from 'googleapis';",
      "import type { calendar_v3 as calendarV3 } from 'googleapis';", '    const oAuth2Client ='],
    ['modules/messaging/message-import-manager/drivers/gmail/providers/gmail-client.provider.ts',
      "import { gmail_v1, google } from 'googleapis';",
      "import type { gmail_v1 } from 'googleapis';", '    const oAuth2Client ='],
  ]) {
    edit(file, [[importBefore, importAfter],
      [anchor, "    const { google } = await import('googleapis');\n" + anchor]]);
  }
  edit('app.module.ts', [
    ["const frontPath = join(__dirname, '..', 'front');", "const frontPath = process.env.TWENTY_FRONT_DIR ?? join(__dirname, '..', 'front');"],
  ]);
  // Compiling optional serverless code is not part of CRM startup. Preserve
  // the synchronous compiler API and the genuine compiler, loading it only
  // when a caller actually asks to compile code.
  edit('engine/core-modules/serverless/drivers/utils/compile-typescript.ts', [
    ["import ts, { createProgram } from 'typescript';", "import type ts from 'typescript';"],
    ['export const compileTypescript = (folderPath: string) => {',
      "export const compileTypescript = (folderPath: string) => {\n  const ts = require('typescript') as typeof import('typescript');\n  const { createProgram } = ts;"],
  ]);
  for (const [file, branch] of [
    ['engine/core-modules/file-storage/file-storage.module-factory.ts', '    case StorageDriverType.S3: {'],
    ['engine/core-modules/serverless/serverless-module.factory.ts', '    case ServerlessDriverType.Lambda: {'],
  ]) {
    edit(file, [
      ["import { fromNodeProviderChain } from '@aws-sdk/credential-providers';\n", ''],
      [branch, branch + "\n      const { fromNodeProviderChain } = await import('@aws-sdk/credential-providers');"],
    ]);
  }
  // Preserve the original provider API, including synchronous factory calls,
  // while avoiding imports for remote drivers that were not selected. These
  // literal requires remain in the bundle and the complete dependency closure.
  for (const [file, className, modulePath, anchors] of [
    ['engine/core-modules/file-storage/file-storage.module.ts', 'S3Driver',
      'src/engine/core-modules/file-storage/drivers/s3.driver', ['new S3Driver(options.options)', 'new S3Driver(config.options)']],
    ['engine/core-modules/serverless/serverless.module.ts', 'LambdaDriver',
      'src/engine/core-modules/serverless/drivers/lambda.driver', ['new LambdaDriver(config.options)']],
    ['engine/core-modules/llm-chat-model/llm-chat-model.module.ts', 'OpenAIDriver',
      'src/engine/core-modules/llm-chat-model/drivers/openai.driver', ['new OpenAIDriver()']],
    ['engine/core-modules/llm-tracing/llm-tracing.module.ts', 'LangfuseDriver',
      'src/engine/core-modules/llm-tracing/drivers/langfuse.driver', ['new LangfuseDriver(config.options)']],
  ]) {
    edit(file, [
      [`import { ${className} } from '${modulePath}';\n`, ''],
      ...anchors.map(anchor => [anchor, anchor.replace(`new ${className}(`, `new (require('${modulePath}').${className})(`)]),
    ]);
  }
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
  edit('engine/core-modules/jwt/services/jwt-wrapper.service.ts', [
    ["import { Injectable, UnauthorizedException } from '@nestjs/common';", "import { Injectable } from '@nestjs/common';"],
    ["    if (type !== 'FILE' && !payload.sub) {\n      throw new UnauthorizedException('No payload sub');\n    }",
      "    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || (type !== 'FILE' && !payload.sub)) {\n      throw new AuthException('Invalid token payload', AuthExceptionCode.UNAUTHENTICATED);\n    }"],
  ]);
  edit('engine/core-modules/graphql/utils/generate-graphql-error-from-error.util.ts', [
    ['import {\n  BaseGraphQLError,', "import { HttpException } from '@nestjs/common';\nimport { GraphQLError } from 'graphql';\nimport { convertExceptionToGraphQLError } from 'src/engine/utils/global-exception-handler.util';\nimport {\n  BaseGraphQLError,"],
    ['export const generateGraphQLErrorFromError = (error: Error) => {',
      "export const generateGraphQLErrorFromError = (error: Error) => {\n  // A normal unauthenticated/forbidden response is not an internal crash.\n  // Preserve the original Nest exception's status; never grant access here.\n  const original = error instanceof GraphQLError ? error.originalError ?? error : error;\n  if (original instanceof HttpException || original instanceof BaseGraphQLError) {\n    return convertExceptionToGraphQLError(original);\n  }"],
  ]);
  edit('engine/middlewares/graphql-hydrate-request-from-token.middleware.ts', [
    ["import { Injectable, NestMiddleware } from '@nestjs/common';", "import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';"],
    ['      data = await graphqlTokenValidationProxy.validateToken(req);',
      "      data = await graphqlTokenValidationProxy.validateToken(req);\n      const expectedWorkspace = req.headers['x-dopame-workspace-id'];\n      if (expectedWorkspace !== undefined && expectedWorkspace !== data.workspace.id) {\n        throw new ForbiddenException('The authenticated workspace differs from the requested workspace.');\n      }"],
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
