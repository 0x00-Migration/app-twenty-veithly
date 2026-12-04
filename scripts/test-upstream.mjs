// Run after compile-server.mjs: exercise the actual patched upstream hook with
// native WHATWG Responses, not a mock that allows re-reading consumed bodies.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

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
