// Run after compile-server.mjs: exercise the actual patched upstream hook with
// native WHATWG Responses, not a mock that allows re-reading consumed bodies.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
const { useCachedMetadata } = require(resolve('build/upstream/packages/twenty-server/dist/src/engine/api/graphql/graphql-config/hooks/use-cached-metadata.js'));
const cache = new Map();
const hook = useCachedMetadata({
  operationsToCache: ['ObjectMetadataItems'],
  cacheGetter: async key => cache.get(key),
  cacheSetter: async (key, value) => { cache.set(key, value); },
});
const context = (workspace = 'qa-one', version = '1', operation = 'ObjectMetadataItems') => ({
  req: { workspace: { id: workspace }, user: { id: 'qa-user' }, workspaceMetadataVersion: version,
    body: { operationName: operation, query: 'query ObjectMetadataItems { objects { edges { node { id } } } }', variables: {} } },
});
const value = { data: { objects: { edges: [{ node: { id: 'company-id', nameSingular: 'company' } }] } } };
const cold = Response.json(value);
await hook.onResponse({ response: cold, serverContext: context() });
assert.equal(cold.bodyUsed, false, 'Caching metadata must not consume the response being sent to the frontend.');
assert.deepEqual(await cold.json(), value);
let early;
await hook.onRequest({ serverContext: context(), endResponse: response => { early = response; } });
assert.ok(early, 'The next request must be served from the cache.');
assert.deepEqual(await early.json(), value);
for (const serverContext of [context('qa-two'), context('qa-one', '2'), context('qa-one', '1', 'OtherOperation')]) {
  await hook.onRequest({ serverContext, endResponse: () => assert.fail('Cache crossed workspace, metadata version or operation boundary.') });
}
for (const modify of [
  request => { request.user.id = 'qa-other-user'; },
  request => { request.body.variables = { objectFilter: { isCustom: { is: true } } }; },
  request => { request.body.query = 'query ObjectMetadataItems { __typename }'; },
]) {
  const serverContext = context();
  modify(serverContext.req);
  await hook.onRequest({ serverContext, endResponse: () => assert.fail('Cache crossed user/query/variables boundary.') });
}
const error = Response.json({ errors: [{ message: 'Forbidden' }] });
await hook.onResponse({ response: error, serverContext: context('qa-error') });
assert.equal(error.bodyUsed, false, 'Error responses must also remain readable.');
assert.deepEqual(await error.json(), { errors: [{ message: 'Forbidden' }] });
assert.equal(cache.size, 1, 'Do not cache GraphQL errors.');
console.log('PASS upstream metadata cold/warm response, workspace/version/user/query isolation and uncached errors.');

// These unbundled compiled Nest modules retain upstream's src/* aliases.
const serverRequire = createRequire(resolve('build/upstream/packages/twenty-server/package.json'));
const unregister = serverRequire('tsconfig-paths').register({
  baseUrl: resolve('build/upstream/packages/twenty-server/dist'), paths: { 'src/*': ['src/*'] },
});
const previousShutdown = process.env.DOPAME_SHUTTING_DOWN;
const originalError = console.error;
try {
  const compilerCached = () => Object.keys(require.cache).some(path => /\/typescript\/lib\/typescript\.js$/.test(path));
  assert.equal(compilerCached(), false, 'The compiler regression must begin without a preloaded compiler.');
  const compilerRoot = resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules/serverless/drivers');
  const { compileTypescript } = require(resolve(compilerRoot, 'utils/compile-typescript.js'));
  assert.equal(compilerCached(), false, 'Importing the helper must not load the unused compiler.');
  const compilerFixture = await mkdtemp(resolve(tmpdir(), 'twenty-compiler-'));
  try {
    const { INDEX_FILE_NAME } = require(resolve(compilerRoot, 'constants/index-file-name.js'));
    const { OUTDIR_FOLDER } = require(resolve(compilerRoot, 'constants/outdir-folder.js'));
    await mkdir(resolve(compilerFixture, 'src'));
    await writeFile(resolve(compilerFixture, 'src', INDEX_FILE_NAME), 'export const answer: number = 42;\n');
    compileTypescript(compilerFixture);
    assert.equal(compilerCached(), true, 'Actual compilation must load the real pinned compiler.');
    const emitted = resolve(compilerFixture, OUTDIR_FOLDER, 'src', INDEX_FILE_NAME.replace(/\.ts$/, '.js'));
    assert.match(await readFile(emitted, 'utf8'), /42/);
    assert.equal(require(emitted).answer, 42);
  } finally { await rm(compilerFixture, { recursive: true, force: true }); }
  console.log('PASS optional compiler: no eager loading, genuine synchronous TypeScript emit and executable result.');
  const googleModules = () => Object.keys(require.cache).filter(path => path.includes('/googleapis/'));
  assert.equal(googleModules().length, 0, 'The regression must start without a preloaded Google SDK.');
  const compiledRoot = 'build/upstream/packages/twenty-server/dist/src/';
  const { GoogleOAuth2ClientManagerService } = require(resolve(compiledRoot + 'modules/connected-account/oauth2-client-manager/drivers/google/google-oauth2-client-manager.service.js'));
  const { GoogleEmailAliasManagerService } = require(resolve(compiledRoot + 'modules/connected-account/email-alias-manager/drivers/google/google-email-alias-manager.service.js'));
  const { GoogleCalendarClientProvider } = require(resolve(compiledRoot + 'modules/calendar/calendar-event-import-manager/drivers/google-calendar/providers/google-calendar.provider.js'));
  const { GmailClientProvider } = require(resolve(compiledRoot + 'modules/messaging/message-import-manager/drivers/gmail/providers/gmail-client.provider.js'));
  const oauth = new GoogleOAuth2ClientManagerService({ get: () => 'synthetic-client-config' });
  const manager = { getOAuth2Client: () => oauth.getOAuth2Client('synthetic-unused-refresh-token') };
  const calendar = new GoogleCalendarClientProvider(manager);
  const gmail = new GmailClientProvider(manager);
  assert.equal(googleModules().length, 0, 'Provider construction must not load hundreds of unused Google APIs.');
  // Construct real SDK clients without making an external request.
  const oauthClient = await manager.getOAuth2Client();
  assert.equal(typeof oauthClient.getAccessToken, 'function');
  assert.ok(googleModules().length > 0, 'The SDK must be genuinely loaded on demand, not replaced with a stub.');
  assert.equal(typeof (await calendar.getGoogleCalendarClient({})).events.list, 'function');
  assert.equal(typeof (await gmail.getGmailClient({})).users.messages.list, 'function');
  const refused = new Error('Synthetic credential lookup refusal');
  const aliases = new GoogleEmailAliasManagerService({ getOAuth2Client: async () => { throw refused; } });
  await assert.rejects(() => aliases.getHandleAliases({}), error => error === refused);
  console.log('PASS compiled Google integrations: no eager SDK load, real on-demand OAuth/calendar/mail clients, credential failures preserved; no network requests.');
  const { AuthException, AuthExceptionCode } = require(resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules/auth/auth.exception.js'));
  const { AuthGraphqlApiExceptionFilter } = require(resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules/auth/filters/auth-graphql-api-exception.filter.js'));
  const expired = new AuthException('Expired synthetic token', AuthExceptionCode.UNAUTHENTICATED);
  assert.equal(expired.code, 'UNAUTHENTICATED', 'Compilation must not erase a parent-assigned exception code.');
  assert.throws(() => new AuthGraphqlApiExceptionFilter().catch(expired), error => error.extensions?.code === 'UNAUTHENTICATED');
  const { JwtWrapperService } = require(resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules/jwt/services/jwt-wrapper.service.js'));
  const { JwtService } = serverRequire('@nestjs/jwt');
  const jwt = new JwtWrapperService(new JwtService(), { get: () => 'synthetic-regression-secret' });
  assert.throws(() => jwt.verifyWorkspaceToken('not-a-jwt', 'ACCESS'), error => error.code === 'UNAUTHENTICATED');
  const expiredJwt = jwt.sign({ sub: 'qa-user', workspaceId: 'qa-workspace' }, { secret: jwt.generateAppSecret('ACCESS', 'qa-workspace'), expiresIn: -1 });
  assert.throws(() => jwt.verifyWorkspaceToken(expiredJwt, 'ACCESS'), error => error.code === 'UNAUTHENTICATED');
  console.log('PASS compiled authentication: inherited error codes, malformed tokens and expired signatures remain UNAUTHENTICATED.');
  const { GraphQLError } = serverRequire('graphql');
  const { ForbiddenException, UnauthorizedException } = serverRequire('@nestjs/common');
  const { generateGraphQLErrorFromError } = require(resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules/graphql/utils/generate-graphql-error-from-error.util.js'));
  for (const [originalError, code] of [[new ForbiddenException('Forbidden resource'), 'FORBIDDEN'], [new UnauthorizedException('Login required'), 'UNAUTHENTICATED']]) {
    const mapped = generateGraphQLErrorFromError(new GraphQLError(originalError.message, { originalError }));
    assert.equal(mapped.extensions.code, code);
  }
  assert.equal(generateGraphQLErrorFromError(new Error('Synthetic fault')).extensions.code, 'INTERNAL_SERVER_ERROR');
  console.log('PASS expected authorization refusals retain their code; unknown faults remain visible internal errors.');
  const { RedisClientService } = require(resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules/redis-client/redis-client.service.js'));
  const { CacheStorageModule } = require(resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules/cache-storage/cache-storage.module.js'));
  const makeClient = () => Object.assign(new EventEmitter(), {
    status: 'ready', isOpen: true, quitCalls: 0, disconnectCalls: 0,
    async quit() { this.quitCalls++; this.isOpen = false; },
    disconnect() { this.disconnectCalls++; this.isOpen = false; },
  });
  for (const stopping of ['false', 'true']) {
    process.env.DOPAME_SHUTTING_DOWN = stopping;
    const queueClient = makeClient();
    const service = new RedisClientService({});
    service.redisClient = queueClient;
    await service.onModuleDestroy();
    await service.onModuleDestroy();
    assert.equal(queueClient.quitCalls, stopping === 'true' ? 0 : 1);
    assert.equal(queueClient.disconnectCalls, stopping === 'true' ? 1 : 0);
    const cacheClient = makeClient();
    const module = new CacheStorageModule({ store: { name: 'redis', client: cacheClient } });
    await module.onModuleDestroy();
    await module.onModuleDestroy();
    assert.equal(cacheClient.quitCalls, stopping === 'true' ? 0 : 1);
    assert.equal(cacheClient.disconnectCalls, stopping === 'true' ? 1 : 0);
  }
  const errors = [];
  console.error = (...values) => errors.push(values);
  const client = makeClient();
  new CacheStorageModule({ store: { name: 'redis', client } });
  process.env.DOPAME_SHUTTING_DOWN = 'false';
  client.emit('error', new Error('Live connection failure'));
  assert.equal(errors.length, 1, 'Live Redis failures must remain visible.');
  process.env.DOPAME_SHUTTING_DOWN = 'true';
  client.emit('error', new Error('Connection closed during group shutdown'));
  assert.equal(errors.length, 1);
  process.env.DOPAME_SHUTTING_DOWN = 'false';
  const service = new RedisClientService({});
  service.redisClient = { status: 'ready', quit: async () => { throw new Error('Unexpected cleanup failure'); } };
  await assert.rejects(() => service.onModuleDestroy(), /Unexpected cleanup failure/);
} finally {
  console.error = originalError;
  if (previousShutdown === undefined) delete process.env.DOPAME_SHUTTING_DOWN;
  else process.env.DOPAME_SHUTTING_DOWN = previousShutdown;
  unregister();
}
console.log('PASS compiled Redis lifecycle: normal quit, group shutdown, idempotency and visible live failures.');
