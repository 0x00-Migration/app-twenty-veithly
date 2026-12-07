// Synthetic API setup for bonus UI tests, not counted as core UI creation.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join, resolve } from 'node:path';
import { assertAcceptanceTarget } from './target-version.mjs';

assert.notEqual(process.env.QA_SESSION, 'vm', 'Synthetic native fixtures cannot replace installed-system UI creation.');
assertAcceptanceTarget({ installed: false });
const output = resolve(process.env.QA_OUTPUT ?? '/tmp/twenty-ui-evidence');
const loginRound = Number(process.env.QA_LOGIN_ROUND ?? 2);
assert.ok([1, 2].includes(loginRound), 'Select the existing synthetic QA account explicitly.');
const credentials = JSON.parse(await readFile(join(output, `credentials-${loginRound}.json`), 'utf8'));
assert.match(credentials.email, new RegExp(`^dopame-ui-${loginRound}-[0-9a-f]+@example\\.test$`));
const native = JSON.parse(await readFile(join(output, 'native-action-fixture.json'), 'utf8'));
const runtime = join(process.env.XDG_RUNTIME_DIR, 'acde');
const sockets = [];
for (const session of await readdir(runtime, { withFileTypes: true })) {
  if (!session.isDirectory()) continue;
  try {
    const dir = join(runtime, session.name, 'twenty');
    if ((await readdir(dir)).includes('3000.sock')) sockets.push(join(dir, '3000.sock'));
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
}
assert.equal(sockets.length, 1, 'Select a single Twenty QA session; never guess between running apps.');
let token;
async function graphql(query, variables = {}, expectedWorkspace) {
  const body = JSON.stringify({ query, variables });
  const result = await new Promise((resolve, reject) => {
    const req = request({ socketPath: sockets[0], path: '/graphql', method: 'POST', headers: {
      host: 'acde.local', 'content-type': 'application/json', 'content-length': Buffer.byteLength(body),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(expectedWorkspace ? { 'x-dopame-workspace-id': expectedWorkspace } : {}),
    } }, async res => {
      const chunks = [];
      try { for await (const chunk of res) chunks.push(chunk); resolve(JSON.parse(Buffer.concat(chunks).toString())); }
      catch (error) { reject(error); }
    });
    req.on('error', reject); req.setTimeout(60000, () => req.destroy(new Error('Synthetic fixture request timed out'))); req.end(body);
  });
  assert.ok(!result.errors, JSON.stringify(result.errors));
  return result.data;
}
const challenge = await graphql('mutation($email:String!,$password:String!){challenge(email:$email,password:$password){loginToken{token}}}', { email: credentials.email, password: credentials.password });
const verified = (await graphql('mutation($token:String!){verify(loginToken:$token){user{email defaultWorkspace{id}} tokens{accessToken{token}}}}', { token: challenge.challenge.loginToken.token })).verify;
assert.equal(verified.user.email, credentials.email);
assert.equal(verified.user.defaultWorkspace.id, native.expectedWorkspaceId);
token = verified.tokens.accessToken.token;
const workspaceId = native.expectedWorkspaceId;
const call = (query, variables) => graphql(query, variables, workspaceId);
const path = join(output, 'local-tool-fixtures.json');
let fixture;
try { fixture = JSON.parse(await readFile(path, 'utf8')); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  fixture = { setup: 'Authenticated upstream API, synthetic QA only; not core UI evidence', workspaceId,
    usdOpportunityId: native.opportunity.id, usdOpportunityName: native.opportunity.name,
    companyId: native.company.id, personId: native.person.id,
    eurCompanyId: randomUUID(), eurOpportunityId: randomUUID(), eurOpportunityName: 'QA Forecast EUR Review' };
  await writeFile(path, JSON.stringify(fixture, null, 2), { flag: 'wx', mode: 0o600 });
}
assert.equal(fixture.workspaceId, workspaceId);
if (process.argv.includes('--verify-task')) {
  const title = `Follow up: ${fixture.usdOpportunityName}`;
  const tasks = (await call('query($filter:TaskFilterInput){tasks(filter:$filter){edges{node{id title dueAt}}}}', { filter: { title: { eq: title } } })).tasks.edges;
  assert.equal(tasks.length, 1, 'The actual follow-up UI must not create duplicate tasks on repeat.');
  const targets = (await call('query($filter:TaskTargetFilterInput){taskTargets(filter:$filter){edges{node{id taskId opportunityId}}}}', { filter: { taskId: { eq: tasks[0].node.id } } })).taskTargets.edges;
  assert.equal(targets.length, 1); assert.equal(targets[0].node.opportunityId, fixture.usdOpportunityId);
  await writeFile(join(output, 'followup-task-receipt.json'), JSON.stringify({ task: tasks[0].node, target: targets[0].node }, null, 2));
  console.log('PASS actual follow-up UI result: exactly one persisted task and one relationship after repeated clicks.');
} else {
  await call('mutation($id:ID,$data:OpportunityUpdateInput){updateOpportunity(id:$id,data:$data){id}}', {
    id: fixture.usdOpportunityId, data: { amount: { amountMicros: 120000000, currencyCode: 'USD' }, closeDate: '2000-01-01T00:00:00.000Z' },
  });
  const existingCompany = (await call('query($filter:CompanyFilterInput){companies(first:1,filter:$filter){edges{node{id name}}}}', { filter: { id: { eq: fixture.eurCompanyId } } })).companies.edges[0]?.node;
  if (existingCompany) assert.equal(existingCompany.name, 'QA Forecast EUR Company');
  else await call('mutation($data:CompanyCreateInput){createCompany(data:$data){id}}', { data: { id: fixture.eurCompanyId, name: 'QA Forecast EUR Company' } });
  const existing = (await call('query($filter:OpportunityFilterInput){opportunities(first:1,filter:$filter){edges{node{id name}}}}', { filter: { id: { eq: fixture.eurOpportunityId } } })).opportunities.edges[0]?.node;
  if (existing) assert.equal(existing.name, fixture.eurOpportunityName);
  else await call('mutation($data:OpportunityCreateInput){createOpportunity(data:$data){id}}', { data: {
    id: fixture.eurOpportunityId, name: fixture.eurOpportunityName, stage: 'PROPOSAL', companyId: fixture.eurCompanyId,
    pointOfContactId: fixture.personId, amount: { amountMicros: 80000000, currencyCode: 'EUR' }, closeDate: '2035-01-01T00:00:00.000Z',
  } });
  console.log('Prepared synthetic USD/EUR, overdue and cross-company fixtures using authenticated API. This is setup, not UI acceptance.');
}
