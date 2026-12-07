import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonicalRenewalUri, createRenewalCoordinator, isDefinitiveRefreshFailure,
  sameTokenPair, validTokenPair } from '../src/dopame/auth-renewal.mjs';
import { selectedActionMetadata } from '../src/dopame/action-metadata.mjs';

const tokens = label => ({ accessToken: { token: `${label}-access` }, refreshToken: { token: `${label}-refresh` } });

test('renewal uses the same backend core endpoint, retaining URI function identity', () => {
  assert.equal(canonicalRenewalUri('http://acde.local/metadata'), 'http://acde.local/graphql');
  assert.equal(canonicalRenewalUri('https://test.invalid/base/metadata/?scope=local'), 'https://test.invalid/base/graphql?scope=local');
  assert.equal(canonicalRenewalUri('/graphql'), '/graphql');
  const fn = () => '/graphql'; assert.equal(canonicalRenewalUri(fn), fn);
});

test('same credentials share a pending renewal across core/metadata but not another server or token', async () => {
  const coordinate = createRenewalCoordinator();
  let resolve, calls = 0;
  const run = () => { calls++; return new Promise(done => { resolve = done; }); };
  const a = coordinate('http://acde.local/graphql', 'synthetic-one', run);
  const b = coordinate('http://acde.local/metadata', 'synthetic-one', run);
  assert.equal(a, b);
  const c = coordinate('http://other.invalid/graphql', 'synthetic-one', async () => tokens('other-server'));
  const d = coordinate('http://acde.local/graphql', 'synthetic-two', async () => tokens('other-token'));
  await Promise.resolve(); assert.equal(calls, 1); resolve(tokens('fresh'));
  assert.deepEqual(await a, tokens('fresh')); await Promise.all([b, c, d]);
  assert.deepEqual(await coordinate('http://acde.local/graphql', 'synthetic-one', async () => tokens('later')), tokens('later'),
    'Settled credential values must not remain cached.');
});

test('failed or malformed renewal clears its pending entry and missing credentials never call transport', async () => {
  const coordinate = createRenewalCoordinator(); let calls = 0;
  const fail = () => { calls++; throw new TypeError('Synthetic offline'); };
  await assert.rejects(coordinate('/graphql', 'synthetic', fail), /Synthetic offline/);
  await assert.rejects(coordinate('/graphql', 'synthetic', fail), /Synthetic offline/);
  assert.equal(calls, 2);
  await assert.rejects(coordinate('/graphql', null, fail), { code: 'UNAUTHENTICATED' });
  assert.equal(calls, 2);
  await assert.rejects(coordinate('/graphql', 'synthetic', async () => null), /incomplete response/);
  assert.deepEqual(await coordinate('/graphql', 'synthetic', async () => tokens('valid')), tokens('valid'));
});

test('only pinned explicit refresh refusals revoke the local session, never network/5xx/protocol failures', () => {
  for (const code of ['UNAUTHENTICATED', 'FORBIDDEN_EXCEPTION', 'INVALID_INPUT']) {
    assert.equal(isDefinitiveRefreshFailure({ graphQLErrors: [{ extensions: { code } }] }), true);
  }
  assert.equal(isDefinitiveRefreshFailure({ networkError: { statusCode: 401 } }), true);
  for (const error of [new TypeError('offline'), { networkError: { statusCode: 502 } },
    { graphQLErrors: [{ extensions: { code: 'INTERNAL_SERVER_ERROR' } }] }, new Error('incomplete response')]) {
    assert.equal(isDefinitiveRefreshFailure(error), false);
  }
});

test('token-pair equality prevents stale callbacks from replacing a newer login or signing it out', () => {
  assert.equal(sameTokenPair(tokens('old'), tokens('old')), true);
  assert.equal(sameTokenPair(tokens('old'), tokens('new')), false);
  assert.equal(sameTokenPair(null, tokens('old')), false);
  assert.equal(sameTokenPair(tokens('old'), null), false);
  assert.equal(validTokenPair({ accessToken: { token: 'only-one' } }), false);
});

test('bounded concurrent renewals reject excess work without erasing an in-flight session', async () => {
  const coordinate = createRenewalCoordinator(); const releases = [];
  const waiting = Array.from({ length: 32 }, (_, i) => coordinate('/graphql', `synthetic-${i}`,
    () => new Promise(resolve => releases.push(() => resolve(tokens(String(i)))))));
  await assert.rejects(coordinate('/graphql', 'overflow', () => tokens('wrong')), /Too many pending/);
  await Promise.resolve(); releases.forEach(done => done()); await Promise.all(waiting);
  assert.deepEqual(await coordinate('/graphql', 'after', async () => tokens('after')), tokens('after'));
});

test('no record action is exposed for stale, missing, loading or unselected metadata', () => {
  const current = { id: 'current-object' }, items = [current];
  for (const [metadata, id, count] of [[items, 'old-object', 1], [items, '', 1], [items, 'current-object', 0],
    [null, 'current-object', 1], [[], 'current-object', 1], [items, 'current-object', -1]]) {
    assert.equal(selectedActionMetadata(metadata, id, count), null);
  }
  assert.equal(selectedActionMetadata(items, 'current-object', 1), current);
  assert.equal(selectedActionMetadata(items, 'current-object', 2), current);
  assert.deepEqual(items, [current]);
});
