import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { request } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { assertCoreRecords, createCoreRecords } from './test-core-records.mjs';
import { assertDopameTools, testDopameTools } from './test-dopame-tools.mjs';
import { createWorkerTimelineFixture, waitForWorkerTimeline } from './test-worker-timeline.mjs';

const backend = resolve('.acde/backend');
const requirePayload = createRequire(join(backend, 'vendor/twenty/twenty.cjs'));
const loadedHighlighter = () => Object.keys(requirePayload.cache).some(path => path.includes('/node_modules/cli-highlight/'));
assert.equal(loadedHighlighter(), false);
const { PlatformTools } = requirePayload(join(dirname(requirePayload.resolve('typeorm')), 'platform/PlatformTools.js'));
assert.equal(loadedHighlighter(), false, 'Core database utilities must not eagerly load the optional logging formatter.');
const stripColor = value => value.replace(/\x1b\[[0-9;]*m/g, '');
const sqlExample = "SELECT 'café 海港' AS note;";
assert.equal(stripColor(PlatformTools.highlightSql(sqlExample)), sqlExample);
assert.equal(stripColor(PlatformTools.highlightJson('{"safe":"海港"}')), '{"safe":"海港"}');
assert.equal(loadedHighlighter(), true, 'Explicit formatting must still call the real highlighter.');
const oldLog = console.log, logged = [];
try {
  console.log = (...args) => logged.push(args);
  PlatformTools.logError('Synthetic SQL error', 'original diagnostic');
} finally { console.log = oldLog; }
assert.ok(logged.some(args => args.includes('original diagnostic')), 'Actual SQL diagnostics must not be suppressed.');
console.log('PASS actual packaged TypeORM: no eager highlighter, original Unicode SQL/JSON formatting and visible errors retained.');
const sharp = requirePayload('sharp');
const image = await sharp({ create: { width: 2, height: 2, channels: 4, background: '#ffffff' } }).png().toBuffer();
assert.equal(image.readUInt32BE(0), 0x89504e47, 'Packaged sharp/libvips must work without host libraries.');
console.log('PASS packaged native image dependency.');
const adapterUtils = requirePayload(join(dirname(requirePayload.resolve('@whatwg-node/server')), 'utils.js'));
const normalized = adapterUtils.normalizeNodeRequest({
  method: 'POST', url: '/graphql', headers: { host: 'acde.local', 'content-type': 'application/json' },
  body: { query: '{__typename}' },
}, Request);
assert.equal(normalized.url, 'http://acde.local/graphql');
assert.equal(normalized.method, 'POST');
assert.deepEqual(await normalized.json(), { query: '{__typename}' });
assert.equal(normalized.clone().url, normalized.url);
console.log('PASS native Request proxy accessors and methods.');
const dir = await mkdtemp(join(tmpdir(), 'twenty-package-'));
const data = join(dir, 'data');
const sockets = join(dir, 's');
await mkdir(data, { mode: 0o700 });
await mkdir(sockets, { mode: 0o700 });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let child;
let closed;
let exitCode;
let tail = '';
let failure;

function call(path, body, token, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const req = request({
      socketPath: join(sockets, '3000.sock'), path, method: body ? 'POST' : 'GET',
      headers: { Host: 'acde.local', ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extraHeaders },
    }, res => {
      let text = '';
      res.on('data', chunk => { text += chunk; });
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, text, headers: res.headers }));
    });
    req.on('error', reject);
    req.setTimeout(90000, () => req.destroy(new Error('API request timed out.')));
    req.end(body ? JSON.stringify(body) : undefined);
  });
}
async function graphql(query, variables = {}, token, endpoint = '/graphql') {
  const operationName = /(?:query|mutation)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(query)?.[1];
  const response = await call(endpoint, { query, variables, operationName }, token);
  let result;
  try { result = JSON.parse(response.text); }
  catch { throw new Error(`Non-JSON GraphQL response (${response.status}): ${response.text.slice(0, 2500)}\n${tail.slice(-5000)}`); }
  assert.equal(response.status, 200, JSON.stringify(result.errors ?? result));
  assert.equal(Number(response.headers['content-length']), Buffer.byteLength(response.text), 'GraphQL must use complete byte-accurate HTTP framing.');
  assert.equal(response.headers['transfer-encoding'], undefined);
  assert.ok(!result.errors, JSON.stringify(result.errors));
  return result.data;
}
async function start() {
  exitCode = undefined;
  tail = '';
  child = spawn(process.execPath, [process.versions.bun ? '--preload' : '--import', join(backend, 'acde-listen.js'), join(backend, 'server.js')], {
    cwd: data,
    // Match the isolated process group the real runtime owns, so a failed test
    // can also reap PostgreSQL and every worker rather than orphaning them.
    detached: true,
    env: { ...process.env, ACDE_APP_ID: 'twenty', ACDE_APP_DATA: data, ACDE_APP_SOCKETS: sockets, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  closed = new Promise(resolve => {
    child.once('error', error => { tail += error.stack; exitCode = -1; resolve(); });
    child.once('close', code => { exitCode = code; resolve(); });
  });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => {
    tail = (tail + chunk.toString()).slice(-20000);
    if (process.env.VERBOSE_TEST === '1') process.stdout.write(chunk);
  });
  let lastPhase;
  for (let attempt = 0; attempt < 240; attempt++) {
    if (exitCode !== undefined) throw new Error(`Packaged backend exited (${exitCode}).\n${tail}`);
    try {
      const response = await call('/__dopame/status');
      const status = JSON.parse(response.text);
      if (lastPhase !== status.phase) { console.log(`Startup: ${status.phase}`); lastPhase = status.phase; }
      if (status.phase === 'ready') return;
      if (status.phase === 'failed') throw new Error(`Packaged startup failed.\n${tail}`);
    } catch (error) {
      if (!['ENOENT', 'ECONNREFUSED', 'ECONNRESET'].includes(error.code)) throw error;
    }
    await delay(500);
  }
  throw new Error(`Packaged startup timeout.\n${tail}`);
}
async function stop() {
  if (!child || exitCode !== undefined) return;
  child.kill('SIGTERM');
  let timer;
  await Promise.race([closed, new Promise(resolve => { timer = setTimeout(resolve, 3500); })]);
  clearTimeout(timer);
  if (exitCode === undefined) {
    try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    await closed;
    throw new Error(`Supervisor did not stop within the runtime shutdown budget.\n${tail}`);
  }
  assert.equal(exitCode, 0, tail);
}

try {
  await start();
  assert.match((await call('/')).text, /<html/i);
  assert.match((await call('/env-config.js')).text, /window\.location\.origin/);
  if (process.env.BOOT_ONLY !== '1') {
    const email = 'star-hunter-package@example.test';
    const password = `Qa!${randomBytes(20).toString('hex')}`;
    const loginFields = '{ loginToken { token } }';
    const signup = await graphql(`mutation($email:String!,$password:String!){signUp(email:$email,password:$password)${loginFields}}`, { email, password });
    const verifyQuery = `mutation($token:String!){verify(loginToken:$token){user{id email defaultWorkspace{id displayName activationStatus}} tokens{accessToken{token} refreshToken{token}}}}`;
    const first = (await graphql(verifyQuery, { token: signup.signUp.loginToken.token })).verify;
    assert.equal(first.user.email, email);
    assert.ok(first.user.defaultWorkspace?.id, 'Signup must create a real workspace.');
    const workspaceId = first.user.defaultWorkspace.id;
    const token = first.tokens.accessToken.token;
    await graphql('mutation($data:ActivateWorkspaceInput!){activateWorkspace(data:$data){id}}',
      { data: { displayName: 'Star Hunter Package QA' } }, token);
    const workspace = (await graphql('{currentWorkspace{id displayName activationStatus}}', {}, token)).currentWorkspace;
    assert.equal(workspace.id, workspaceId);
    assert.equal(workspace.displayName, 'Star Hunter Package QA');
    assert.equal(workspace.activationStatus, 'ACTIVE');
    console.log(`PASS real account and active workspace created through the upstream API (${workspaceId}).`);
    // Only this disposable test database's secret is used to produce a validly
    // signed but expired fixture. No authentication check is disabled.
    const testSettings = JSON.parse(await readFile(join(data, 'settings.json'), 'utf8'));
    const expiredToken = requirePayload('jsonwebtoken').sign(
      { sub: first.user.id, workspaceId },
      createHash('sha256').update(`${testSettings.appSecret}${workspaceId}ACCESS`).digest('hex'),
      { expiresIn: -1 },
    );
    for (const invalidToken of [expiredToken, 'malformed-test-token']) {
      const rejected = JSON.parse((await call('/graphql', { query: 'query ExpiredTokenRegression { currentWorkspace { id } }' }, invalidToken)).text);
      assert.equal(rejected.errors?.[0]?.extensions?.code, 'UNAUTHENTICATED', 'Invalid/expired tokens must not be classified as server failures.');
      assert.ok(!rejected.data, 'Invalid tokens must not expose workspace data.');
    }
    console.log('PASS packaged expired and malformed access tokens reject with UNAUTHENTICATED, without exposing workspace data.');
    const refusedCompanyId = randomUUID();
    const refused = JSON.parse((await call('/graphql', {
      query: 'mutation DopameWorkspaceBoundary($data:CompanyCreateInput){createCompany(data:$data){id}}',
      variables: { data: { id: refusedCompanyId, name: 'Wrong-workspace mutation must not exist' } },
    }, token, { 'x-dopame-workspace-id': randomUUID() })).text);
    assert.equal(refused.errors?.[0]?.extensions?.code, 'FORBIDDEN');
    assert.deepEqual((await graphql('query($filter:CompanyFilterInput){companies(first:1,filter:$filter){edges{node{id}}}}', { filter: { id: { eq: refusedCompanyId } } }, token)).companies.edges, []);
    console.log('PASS server-enforced expected-workspace boundary: mismatched mutation rejected and no record created.');
    const metadataQuery = 'query ObjectMetadataItems { objects(paging:{first:1000}) { edges { node { id nameSingular fields(paging:{first:1000}) { edges { node { id name type } } } } } } }';
    const coldMetadata = await graphql(metadataQuery, {}, token, '/metadata');
    for (const name of ['company', 'person', 'opportunity']) {
      const object = coldMetadata.objects.edges.find(({ node }) => node.nameSingular === name)?.node;
      assert.ok(object?.id && object.fields.edges.length, `Missing CRM metadata: ${name}`);
    }
    const warmMetadata = await graphql(metadataQuery, {}, token, '/metadata');
    assert.deepEqual(warmMetadata, coldMetadata, 'Cached metadata must match the first complete response.');
    console.log('PASS cold and cached metadata responses contain the real CRM schema.');
    const firstRecords = await createCoreRecords(graphql, token, coldMetadata, 1);
    const worker = await createWorkerTimelineFixture(graphql, token, firstRecords.person, 1);
    console.log('PASS actual worker queue consumption: persisted company/person creation events and exact employees 1 -> 2 timeline diff.');
    const toolRecords = await testDopameTools(graphql, token, workspace);
    const settings = await readFile(join(data, 'settings.json'), 'utf8');
    await stop();
    await start();
    assert.equal(await readFile(join(data, 'settings.json'), 'utf8'), settings, 'Signing secret changed on restart.');
    const challenge = await graphql(`mutation($email:String!,$password:String!){challenge(email:$email,password:$password)${loginFields}}`, { email, password });
    const second = (await graphql(verifyQuery, { token: challenge.challenge.loginToken.token })).verify;
    assert.equal(second.user.id, first.user.id);
    assert.equal(second.user.defaultWorkspace.id, workspaceId);
    const restored = (await graphql('{currentWorkspace{id displayName activationStatus}}', {}, second.tokens.accessToken.token)).currentWorkspace;
    assert.deepEqual(restored, workspace);
    console.log('PASS sign in after complete service restart; account, workspace and signing settings persisted.');
    await assertCoreRecords(graphql, second.tokens.accessToken.token, firstRecords);
    assert.deepEqual(await waitForWorkerTimeline(graphql, second.tokens.accessToken.token, worker.records), worker.proof,
      'Worker timeline records changed identity or lost their numeric diff after restart.');
    console.log('PASS worker-produced timeline event IDs and numeric diff survive complete service restart.');
    await assertDopameTools(graphql, second.tokens.accessToken.token, toolRecords);
    const secondRecords = await createCoreRecords(graphql, second.tokens.accessToken.token, coldMetadata, 2);
    await createWorkerTimelineFixture(graphql, second.tokens.accessToken.token, secondRecords.person, 2);
    console.log('PASS restarted worker consumes newly generated second-round business events.');
    await assertCoreRecords(graphql, second.tokens.accessToken.token, firstRecords);
    console.log('PASS first-round CRM relationships, custom field/value and stage survive restart and a second API round.');
  }
  await stop();
  console.log('PASS packaged backend smoke. This is not Dopame UI acceptance.');
} catch (error) {
  failure = error;
} finally {
  try { await stop(); }
  catch (error) {
    if (failure) console.error('Additional shutdown failure:', error);
    else failure = error;
  }
  await rm(dir, { recursive: true, force: true });
}
if (failure) throw failure;
