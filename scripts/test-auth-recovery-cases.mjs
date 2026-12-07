// Fault-injection regressions against the real compiled Apollo implementation.
// Synthetic transport only: these are not installed-OS or CRM acceptance results.
import assert from 'node:assert/strict';

const pair = name => Object.freeze({
  accessToken: Object.freeze({ token: `synthetic-${name}-access`, expiresAt: '2030-01-01T00:00:00Z' }),
  refreshToken: Object.freeze({ token: `synthetic-${name}-refresh`, expiresAt: '2030-01-01T00:00:00Z' }),
});
const denied = () => Response.json({ errors: [{ message: 'Expired access token', extensions: { code: 'UNAUTHENTICATED' } }] });
const failure = code => Response.json({ errors: [{ message: 'Synthetic refresh refusal', extensions: { code } }] });
const tick = () => new Promise(resolve => setTimeout(resolve, 20));

export async function runAuthRecoveryCases({ ApolloFactory, InMemoryCache, gql }) {
  const originalFetch = globalThis.fetch;
  let clients = [];
  const query = gql('query RecoveryRead { currentWorkspace { id } }');
  const mutation = gql('mutation RecoveryWrite { createCompany(data:{name:"Synthetic once"}) { id } }');
  const create = (options = {}) => {
    const factory = new ApolloFactory({ uri: 'http://acde.local/graphql', cache: new InMemoryCache(),
      initialTokenPair: pair('old'), ...options });
    const client = factory.getClient(); clients.push(client);
    return { factory, client };
  };
  const read = client => client.query({ query, fetchPolicy: 'network-only' });
  const run = async (name, fn) => {
    try { await fn(); console.log(`PASS actual Apollo recovery: ${name}.`); }
    finally { clients.forEach(client => client.stop()); clients = []; globalThis.fetch = originalFetch; }
  };
  try {
    await run('a failed refresh connection neither signs out nor replays the rejected business request', async () => {
      let refused = 0, business = 0, renewals = 0;
      globalThis.fetch = async (_url, init) => {
        if (JSON.parse(init.body).operationName === 'RenewToken') { renewals++; throw new TypeError('Synthetic refresh connection lost'); }
        business++; return denied();
      };
      const { client } = create({ onUnauthenticatedError: () => refused++ });
      await assert.rejects(() => read(client));
      assert.equal(refused, 0, 'A transport failure is not evidence that credentials were revoked.');
      assert.equal(business, 1, 'A failed renewal must not forward the rejected request.');
      assert.equal(renewals, 1);
    });

    await run('core and metadata clients share one genuine renewal through the core endpoint', async () => {
      let renewals = 0, refused = 0;
      const changed = [], fresh = pair('fresh');
      globalThis.fetch = async (url, init) => {
        const body = JSON.parse(init.body);
        if (body.operationName === 'RenewToken') {
          renewals++; assert.equal(String(url), 'http://acde.local/graphql');
          await tick(); return Response.json({ data: { renewToken: { tokens: fresh } } });
        }
        if (new Headers(init.headers).get('authorization') === 'Bearer synthetic-old-access') return denied();
        assert.equal(new Headers(init.headers).get('authorization'), 'Bearer synthetic-fresh-access');
        return Response.json({ data: { currentWorkspace: { id: 'synthetic-workspace', __typename: 'Workspace' } } });
      };
      const a = create({ onTokenPairChange: p => changed.push(p), onUnauthenticatedError: () => refused++ });
      const b = create({ uri: 'http://acde.local/metadata', onTokenPairChange: p => changed.push(p), onUnauthenticatedError: () => refused++ });
      const results = await Promise.all([read(a.client), read(b.client)]);
      assert.ok(results.every(result => result.data.currentWorkspace.id === 'synthetic-workspace'));
      assert.equal(renewals, 1); assert.equal(refused, 0); assert.equal(changed.length, 2);
    });

    for (const code of ['UNAUTHENTICATED', 'FORBIDDEN_EXCEPTION', 'INVALID_INPUT']) {
      await run(`definitive refresh refusal ${code} remains a failure without forwarding`, async () => {
        let refused = 0, business = 0, renewals = 0;
        globalThis.fetch = async (_url, init) => {
          if (JSON.parse(init.body).operationName === 'RenewToken') { renewals++; return failure(code); }
          business++; return denied();
        };
        const { client } = create({ onUnauthenticatedError: () => refused++ });
        await assert.rejects(() => read(client));
        assert.equal(refused, 1); assert.equal(business, 1); assert.equal(renewals, 1);
      });
    }

    await run('a late old-access refusal reuses this session\'s confirmed renewal without rotating an old refresh token', async () => {
      let release, started, renewals = 0;
      const arrived = new Promise(resolve => { started = resolve; });
      globalThis.fetch = async (_url, init) => {
        const body = JSON.parse(init.body);
        if (body.operationName === 'RenewToken') {
          renewals++; return Response.json({ data: { renewToken: { tokens: pair('fresh') } } });
        }
        const old = new Headers(init.headers).get('authorization') === 'Bearer synthetic-old-access';
        if (body.operationName === 'LateRecoveryRead' && old) { started(); await new Promise(resolve => { release = resolve; }); }
        if (old) return denied();
        assert.equal(new Headers(init.headers).get('authorization'), 'Bearer synthetic-fresh-access');
        return Response.json({ data: { currentWorkspace: { id: 'synthetic-workspace', __typename: 'Workspace' } } });
      };
      const { client } = create();
      const late = client.query({ query: gql('query LateRecoveryRead { currentWorkspace {id} }'), fetchPolicy: 'network-only' });
      await arrived; await read(client); release(); await late;
      assert.equal(renewals, 1, 'Do not present an already rotated refresh token again.');
    });

    await run('an old request refused after a new login cannot refresh or replay under that login', async () => {
      let release, started, renewals = 0, business = 0, refused = 0;
      const arrived = new Promise(resolve => { started = resolve; });
      globalThis.fetch = async (_url, init) => {
        if (JSON.parse(init.body).operationName === 'RenewToken') { renewals++; return failure('UNAUTHENTICATED'); }
        business++; started(); await new Promise(resolve => { release = resolve; }); return denied();
      };
      const { client, factory } = create({ onUnauthenticatedError: () => refused++ });
      const outcome = read(client).then(value => ({ value }), error => ({ error }));
      await arrived; factory.updateTokenPair(pair('new-login')); release();
      assert.ok((await outcome).error); assert.equal(renewals, 0); assert.equal(refused, 0); assert.equal(business, 1);
    });

    for (const replacement of [null, pair('other-account')]) {
      await run(`late refresh cannot restore ${replacement ? 'a replaced account' : 'a signed-out session'}`, async () => {
        let release, started, business = 0, changed = 0, refused = 0;
        const arrived = new Promise(resolve => { started = resolve; });
        globalThis.fetch = async (_url, init) => {
          if (JSON.parse(init.body).operationName === 'RenewToken') {
            started(); await new Promise(resolve => { release = resolve; });
            return Response.json({ data: { renewToken: { tokens: pair('fresh') } } });
          }
          business++; return denied();
        };
        const { client, factory } = create({ onTokenPairChange: () => changed++, onUnauthenticatedError: () => refused++ });
        const outcome = read(client).then(value => ({ value }), error => ({ error }));
        await arrived; factory.updateTokenPair(replacement); release();
        assert.ok((await outcome).error, 'The obsolete session request must be rejected.');
        assert.equal(changed, 0); assert.equal(refused, 0); assert.equal(business, 1);
      });
    }

    await run('a late refused renewal cannot sign out a newer account', async () => {
      let release, started, refused = 0, business = 0;
      const arrived = new Promise(resolve => { started = resolve; });
      globalThis.fetch = async (_url, init) => {
        if (JSON.parse(init.body).operationName === 'RenewToken') {
          started(); await new Promise(resolve => { release = resolve; }); return failure('UNAUTHENTICATED');
        }
        business++; return denied();
      };
      const { client, factory } = create({ onUnauthenticatedError: () => refused++ });
      const outcome = read(client).then(value => ({ value }), error => ({ error }));
      await arrived; factory.updateTokenPair(pair('new-account')); release();
      assert.ok((await outcome).error); assert.equal(refused, 0); assert.equal(business, 1);
    });

    await run('partial mutation data is never replayed even with an authentication error', async () => {
      let writes = 0, renewals = 0;
      globalThis.fetch = async (_url, init) => {
        if (JSON.parse(init.body).operationName === 'RenewToken') {
          renewals++; return Response.json({ data: { renewToken: { tokens: pair('fresh') } } });
        }
        writes++;
        return Response.json({ data: { createCompany: { id: 'synthetic-saved-once', __typename: 'Company' } },
          errors: [{ message: 'Another resolver refused authentication', extensions: { code: 'UNAUTHENTICATED' } }] });
      };
      const { client } = create();
      await assert.rejects(() => client.mutate({ mutation }));
      assert.equal(writes, 1); assert.equal(renewals, 0);
    });

    await run('anonymous refusals and malformed renewal results do not forward requests', async () => {
      let calls = 0;
      globalThis.fetch = async () => { calls++; return denied(); };
      await assert.rejects(() => read(create({ initialTokenPair: null }).client));
      assert.equal(calls, 1);
      let business = 0, refused = 0;
      globalThis.fetch = async (_url, init) => {
        if (JSON.parse(init.body).operationName === 'RenewToken') return Response.json({ data: { renewToken: { tokens: null } } });
        business++; return denied();
      };
      await assert.rejects(() => read(create({ onUnauthenticatedError: () => refused++ }).client));
      assert.equal(business, 1); assert.equal(refused, 0, 'Malformed transport data is not an authenticated revocation.');
    });
  } finally { clients.forEach(client => client.stop()); globalThis.fetch = originalFetch; }
}
