// Exercise the patched upstream utilities against the real Apollo cache.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';

const upstream = resolve('build/upstream');
const require = createRequire(join(upstream, 'package.json'));
const esbuild = require('esbuild');
const frontend = join(upstream, 'packages/twenty-front');
const outfile = join(upstream, 'dopame-frontend-tests.cjs');
await esbuild.build({
  stdin: { contents: `
    import assert from 'node:assert/strict';
    import { InMemoryCache, gql } from '@apollo/client';
    import { updateRecordFromCache } from '@/object-record/cache/utils/updateRecordFromCache';
    import { generatedMockObjectMetadataItems as objects } from '~/testing/mock-data/generatedMockObjectMetadataItems';
    import { getLogoUrlFromDomainName, sanitizeURL } from '~/utils';
    import { getAvatarUrl } from '@/object-metadata/utils/getAvatarUrl';
    import { ApolloFactory } from '@/apollo/services/apollo.factory';
    import { prefillRecord } from '@/object-record/utils/prefillRecord';
    import { readWorkbook, workbookRows } from '~/dopame/read-workbook.mjs';
    import { completeWorkspaceActivation } from '~/dopame/workspace-activation.mjs';
    import { runAuthRecoveryCases } from ${JSON.stringify(resolve('scripts/test-auth-recovery-cases.mjs'))};
    const object = objects.find(item => item.nameSingular === 'workspaceMember');
    assert.ok(object);
    const cache = new InMemoryCache();
    const id = 'c0ffee00-0000-4000-8000-000000000001';
    const fragment = gql('fragment Retained on WorkspaceMember { id avatarUrl locale }');
    cache.writeFragment({ id: 'WorkspaceMember:' + id, fragment,
      data: { __typename: 'WorkspaceMember', id, avatarUrl: '/local-avatar.png', locale: 'en' } });
    const errors = [];
    const original = console.error;
    const originalWarning = console.warn;
    console.error = (...args) => errors.push(args);
    console.warn = (...args) => errors.push(args);
    try {
      updateRecordFromCache({ objectMetadataItems: objects, objectMetadataItem: object, cache,
        record: { id, name: { firstName: 'QA', lastName: 'Tester' }, colorScheme: 'System' } });
      updateRecordFromCache({ objectMetadataItems: objects, objectMetadataItem: object, cache,
        record: { id, avatarUrl: null } });
    } finally { console.error = original; console.warn = originalWarning; }
    assert.equal(errors.length, 0, 'Partial optimistic writes must not demand absent metadata fields.');
    const value = cache.readFragment({ id: 'WorkspaceMember:' + id,
      fragment: gql('fragment Result on WorkspaceMember { id avatarUrl locale colorScheme name {firstName lastName} }') });
    assert.equal(value.locale, 'en');
    assert.equal(value.avatarUrl, null);
    assert.equal(value.colorScheme, 'System');
    assert.equal(value.name.lastName, 'Tester');
    const company = objects.find(item => item.nameSingular === 'company');
    const input = { id, name: 'CSV QA', createdBy: { source: 'IMPORT' } };
    const prefilled = prefillRecord({ objectMetadataItem: company, input });
    assert.deepEqual(prefilled.createdBy, { source: 'IMPORT', workspaceMemberId: null, name: '' });
    assert.deepEqual(input.createdBy, { source: 'IMPORT' }, 'Optimistic defaults must not alter the actual mutation input.');
    const warnings = [];
    console.error = (...args) => warnings.push(args);
    console.warn = (...args) => warnings.push(args);
    try {
      const csv = new TextEncoder().encode('Company Name,Employees\\r\\n"海港,工作室",12\\r\\nCafé 测试,34\\r\\n');
      const rows = workbookRows(readWorkbook(csv, { codepage: 65001, dense: true, raw: true }));
      assert.deepEqual(rows.slice(0,3), [['Company Name','Employees'], ['海港,工作室','12'], ['Café 测试','34']]);
    } finally { console.error = original; console.warn = originalWarning; }
    assert.equal(warnings.length, 0, 'CSV decoding must not warn about missing codepages.');
    console.log('PASS local UTF-8 CSV with quoted commas, accents and Chinese; optimistic actor fields complete without changing mutation input.');
    for (const domain of [undefined, '', 'example.test', 'https://private-crm.example.test/']) {
      assert.equal(getLogoUrlFromDomainName(domain), undefined, 'No external favicon requests for local CRM data.');
    }
    assert.equal(sanitizeURL('https://www.example.test/'), 'example.test');
    assert.equal(getAvatarUrl('person', { id, avatarUrl: 'https://twentyhq.github.io/placeholder-images/people/image-3.png?token=synthetic' }, undefined), '');
    assert.equal(getAvatarUrl('person', { id, avatarUrl: 'qa/avatar.png' }, undefined), 'http://acde.local/files/qa/avatar.png');
    console.log('PASS frontend partial Apollo writes preserve existing fields/nulls without errors; company avatars stay local.');
    async function authRegression() {
      const originalFetch = globalThis.fetch;
      const originalLog = console.log;
      const credentialLogs = [];
      console.log = (...values) => credentialLogs.push(values);
      const changed = [];
      const seen = [];
      const tokens = { accessToken: { token: 'synthetic-fresh', expiresAt: '2030-01-01T00:00:00Z' }, refreshToken: { token: 'synthetic-next-refresh', expiresAt: '2030-01-01T00:00:00Z' } };
      let client;
      try {
        globalThis.fetch = async (_url, init) => {
          const request = JSON.parse(init.body);
          const authorization = new Headers(init.headers).get('authorization');
          seen.push({ operation: request.operationName, authorization });
          if (request.operationName === 'RenewToken') return Response.json({ data: { renewToken: { tokens } } });
          if (authorization === 'Bearer synthetic-old') return Response.json({ errors: [{ message: 'Token has expired.', extensions: { code: 'UNAUTHENTICATED' } }] });
          assert.equal(authorization, 'Bearer synthetic-fresh', 'The resumed request must use the fresh token without waiting for a React effect.');
          return Response.json({ data: { currentWorkspace: { id: 'qa-workspace', __typename: 'Workspace' } } });
        };
        const factory = new ApolloFactory({ uri: 'http://acde.local/graphql', cache: new InMemoryCache(),
          initialTokenPair: { accessToken: { token: 'synthetic-old' }, refreshToken: { token: 'synthetic-refresh' } },
          onTokenPairChange: value => changed.push(value) });
        client = factory.getClient();
        const result = await client.query({ query: gql('query RestoreWorkspace { currentWorkspace { id } }'), fetchPolicy: 'network-only' });
        assert.equal(result.data.currentWorkspace.id, 'qa-workspace');
        assert.equal(changed.length, 1);
        assert.equal(seen.length, 3);
        assert.ok(!JSON.stringify(credentialLogs).includes('synthetic-refresh'), 'Refresh credentials must never be logged.');
        assert.ok(!JSON.stringify(credentialLogs).includes('synthetic-fresh'), 'New access credentials must never be logged.');
        client.stop();
        let mutationRequests = 0;
        globalThis.fetch = async () => { mutationRequests++; throw new TypeError('Synthetic connection loss'); };
        client = new ApolloFactory({ uri: 'http://acde.local/graphql', cache: new InMemoryCache(), initialTokenPair: null }).getClient();
        await assert.rejects(() => client.mutate({ mutation: gql('mutation CreateCompanyOnce { createCompany(data:{name:"QA"}) {id} }') }));
        assert.equal(mutationRequests, 1, 'A lost mutation response must never create a duplicate through automatic retry.');
        client.stop();
        const activationWorkspace = { id: '00000000-0000-4000-8000-000000000004', displayName: 'Synthetic activation', activationStatus: 'ACTIVE', __typename: 'Workspace' };
        let activationWrites = 0, activationReads = 0;
        globalThis.fetch = async (_url, init) => {
          const body = JSON.parse(init.body);
          const headers = new Headers(init.headers);
          assert.equal(headers.get('x-dopame-workspace-id'), activationWorkspace.id);
          if (body.operationName === 'ActivateWorkspace') {
            activationWrites++;
            assert.equal(headers.get('x-dopame-long-operation'), 'workspace-activation');
            throw new TypeError('Synthetic lost activation response');
          }
          assert.equal(body.operationName, 'DopameConfirmWorkspaceActivation');
          activationReads++;
          return Response.json({ data: { currentWorkspace: activationWorkspace } });
        };
        client = new ApolloFactory({ uri: 'http://acde.local/graphql', cache: new InMemoryCache(), initialTokenPair: null }).getClient();
        const activation = await completeWorkspaceActivation({ workspaceId: activationWorkspace.id, displayName: activationWorkspace.displayName,
          activate: signal => client.mutate({ mutation: gql('mutation ActivateWorkspace { activateWorkspace(input:{displayName:"Synthetic activation"}) { id } }'),
            context: { headers: { 'x-dopame-workspace-id': activationWorkspace.id, 'x-dopame-long-operation': 'workspace-activation' }, fetchOptions: { signal } } }),
          readWorkspace: async signal => (await client.query({ query: gql('query DopameConfirmWorkspaceActivation { currentWorkspace {id displayName activationStatus} }'), fetchPolicy: 'network-only',
            context: { headers: { 'x-dopame-workspace-id': activationWorkspace.id }, fetchOptions: { signal } } })).data.currentWorkspace,
        });
        assert.equal(activationWrites, 1); assert.equal(activationReads, 1);
        assert.equal(activation.workspace.activationStatus, 'ACTIVE');
        assert.equal(activation.recoveredLostResponse, true);
        originalLog('PASS actual Apollo activation transport: bounded-operation headers retained, one write after connection loss, authenticated network-only confirmation.');
        originalLog('PASS actual Apollo factory: private session renewal, fresh headers and no ambiguous mutation retry.');
      } finally { client?.stop(); globalThis.fetch = originalFetch; console.log = originalLog; }
    }
    authRegression().then(() => runAuthRecoveryCases({ ApolloFactory, InMemoryCache, gql }))
      .catch(error => { console.error(error); process.exitCode = 1; });
  `, resolveDir: frontend, loader: 'ts' },
  outfile, bundle: true, packages: 'external', platform: 'node', format: 'cjs',
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl' },
  // Exercise the exact browser ESM reader; its package export intentionally has
  // no CommonJS require branch for these paths.
  plugins: [{ name: 'locked-spreadsheet-esm', setup(build) {
    build.onResolve({ filter: /^xlsx-ugnis\/(xlsx\.mjs|dist\/cpexcel\.full\.mjs)$/ }, args => ({ path: join(upstream, 'node_modules', args.path) }));
  } }],
  banner: { js: 'globalThis.window = { _env_: { REACT_APP_SERVER_BASE_URL: "http://acde.local" } };' },
  tsconfig: join(frontend, 'tsconfig.json'), logLevel: 'warning',
});
execFileSync(process.execPath, [outfile], { stdio: 'inherit' });
execFileSync(process.execPath, [resolve('scripts/test-record-table.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, [resolve('scripts/test-record-table-focus.mjs')], { stdio: 'inherit' });
