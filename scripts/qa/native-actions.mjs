import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { assertAcceptanceTarget } from './target-version.mjs';

assert.notEqual(process.env.QA_SESSION, 'vm', 'Developer actions cannot stand in for installed-system approvals.');
assertAcceptanceTarget({ installed: false });
const output = resolve(process.env.QA_OUTPUT ?? '/tmp/twenty-ui-evidence');
await mkdir(output, { recursive: true, mode: 0o700 });
const receipts = [];
function invoke(name, args, errorCode) {
  let raw;
  try { raw = execFileSync('acdev', ['action', 'twenty', name, JSON.stringify(args)], { encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (error) { if (!errorCode) throw error; raw = error.stdout?.toString(); }
  const result = JSON.parse(raw);
  receipts.push({ name, args, result });
  if (errorCode) assert.equal(result.error?.code, errorCode, JSON.stringify(result));
  else assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.approved, false, 'This script documents local dispatch, never claims system-agent approval.');
  return result;
}
const workspace = invoke('workspace_status', {}).output;
const file = join(output, 'native-action-fixture.json');
let args;
try { args = JSON.parse(await readFile(file, 'utf8')); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  args = { expectedWorkspaceId: workspace.id,
    company: { id: randomUUID(), name: 'QA Native Action Harbor', employees: 21 },
    person: { id: randomUUID(), firstName: 'QA', lastName: 'Native Action' },
    opportunity: { id: randomUUID(), name: 'QA Native Action Renewal' } };
  await writeFile(file, JSON.stringify(args, null, 2), { flag: 'wx', mode: 0o600 });
}
assert.equal(args.expectedWorkspaceId, workspace.id, 'Resume the fixture in its original QA workspace.');
try {
  const created = invoke('create_crm_bundle', args).output;
  assert.equal(created.companyId, args.company.id);
  const repeated = invoke('create_crm_bundle', args).output;
  assert.deepEqual(repeated.created, []);
  console.log('PASS native action dispatch: linked CRM bundle and stable-ID duplicate prevention.');
  const stageArgs = { expectedWorkspaceId: workspace.id, opportunityId: args.opportunity.id, fromStage: 'NEW', toStage: 'MEETING' };
  assert.equal(invoke('set_opportunity_stage', stageArgs).output.stage, 'MEETING');
  assert.equal(invoke('set_opportunity_stage', stageArgs).output.changed, false);
  invoke('set_opportunity_stage', { ...stageArgs, toStage: 'PROPOSAL' }, 'CONFLICT');
  invoke('set_opportunity_stage', { ...stageArgs, expectedWorkspaceId: randomUUID() }, 'WORKSPACE_CHANGED');
  console.log('PASS native action dispatch: stage change, idempotent replay and stale/workspace conflict refusals.');
  const field = invoke('set_company_text_field', { expectedWorkspaceId: workspace.id, companyId: args.company.id,
    fieldName: 'nativeActionNote', label: 'Native Action Note', value: '本地总管验证 Café' }).output;
  assert.equal(field.value, '本地总管验证 Café');
  console.log('PASS native action dispatch: custom Unicode text field creation and read-back.');
  console.log('All action receipts have approved:false. Actual system-agent approval remains a separate acceptance gate.');
} finally {
  await writeFile(join(output, 'native-action-receipts.json'), JSON.stringify(receipts, null, 2));
}
