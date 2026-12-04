import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createActionHandlers } from '../src/dopame/actions.mjs';

const id = number => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const workspaceId = id(1);
const bundle = () => ({ expectedWorkspaceId: workspaceId,
  company: { id: id(2), name: 'QA Harbor', employees: 12 },
  person: { id: id(3), firstName: 'QA', lastName: 'Lin' },
  opportunity: { id: id(4), name: 'QA Renewal' } });
function fixture() {
  const records = { company: new Map(), person: new Map(), opportunity: new Map() };
  const fields = [];
  const calls = [];
  let active = workspaceId;
  const graphql = async (query, variables = {}, endpoint) => {
    calls.push({ query, variables: structuredClone(variables), endpoint });
    if (query.includes('currentWorkspace')) return { currentWorkspace: { id: active, activationStatus: 'ACTIVE' } };
    if (query.includes('objects(paging:')) return { objects: { edges: [{ node: { id: id(50), nameSingular: 'company', fields: { edges: fields.map(node => ({ node })) } } }] } };
    if (query.includes('createOneField')) { const field = { id: id(51), ...variables.input.field }; fields.push(field); return { createOneField: field }; }
    if (query.includes('updateOpportunities')) {
      const value = records.opportunity.get(variables.filter.id.eq);
      if (value?.stage !== variables.filter.stage.eq) return { updateOpportunities: [] };
      Object.assign(value, variables.data); return { updateOpportunities: [structuredClone(value)] };
    }
    for (const [name, map] of Object.entries(records)) {
      const capital = name[0].toUpperCase() + name.slice(1);
      const plural = { company: 'companies', person: 'people', opportunity: 'opportunities' }[name];
      if (query.includes(`{${plural}(`)) {
        const value = map.get(variables.filter.id.eq);
        return { [plural]: { edges: value ? [{ node: structuredClone(value) }] : [] } };
      }
      if (query.includes(`create${capital}(`)) {
        assert.ok(!map.has(variables.data.id), 'Duplicate creation attempt.');
        const record = { ...(name === 'opportunity' ? { stage: 'NEW' } : {}), ...structuredClone(variables.data) };
        map.set(record.id, record); return { [`create${capital}`]: structuredClone(record) };
      }
      if (query.includes(`update${capital}(`)) { const record = map.get(variables.id); Object.assign(record, variables.data); return { [`update${capital}`]: structuredClone(record) }; }
      if (query.includes(`{${name}(`)) return { [name]: structuredClone(map.get(variables.filter.id.eq) ?? null) };
    }
    throw new Error(`Unexpected test operation: ${query}`);
  };
  const handlers = createActionHandlers(() => active ? { workspaceId: active, graphql } : null);
  return { records, fields, calls, handlers, activate: value => { active = value; } };
}

test('declared actions match implemented handlers and accurately declare write risk', () => {
  const config = JSON.parse(readFileSync(new URL('../acde.config.jsonc', import.meta.url)));
  assert.deepEqual(config.actions.map(item => item.name).sort(), Object.keys(fixture().handlers).sort());
  for (const definition of config.actions) {
    assert.equal(definition.inputSchema.additionalProperties, false);
    assert.equal(definition.annotations.readOnly, definition.name === 'workspace_status');
    assert.equal(definition.annotations.toolRisk, definition.name === 'workspace_status' ? 'readOnly' : 'risky');
  }
});
test('bundle creates genuine relationships and identical retries do not duplicate records', async () => {
  const f = fixture();
  const first = await f.handlers.create_crm_bundle(bundle());
  assert.equal(first.ok, true);
  assert.equal(first.output.created.length, 3);
  assert.equal(f.records.person.get(id(3)).companyId, id(2));
  assert.equal(f.records.opportunity.get(id(4)).pointOfContactId, id(3));
  const second = await f.handlers.create_crm_bundle(bundle());
  assert.equal(second.ok, true);
  assert.deepEqual(second.output.created, []);
  assert.equal(f.calls.filter(call => call.query.startsWith('mutation')).length, 3);
});
test('missing login, mismatched workspace, invalid IDs and unexpected keys send no mutations', async () => {
  const f = fixture();
  f.activate(null);
  assert.equal((await f.handlers.create_crm_bundle(bundle())).error.code, 'UNAUTHENTICATED');
  f.activate(workspaceId);
  assert.equal((await f.handlers.create_crm_bundle({ ...bundle(), expectedWorkspaceId: id(9) })).error.code, 'WORKSPACE_CHANGED');
  assert.equal((await f.handlers.create_crm_bundle({ ...bundle(), url: 'https://not-accepted.test' })).error.code, 'BAD_INPUT');
  const invalid = bundle(); invalid.person.id = 'not-a-uuid';
  assert.equal((await f.handlers.create_crm_bundle(invalid)).error.code, 'BAD_INPUT');
  assert.equal(f.calls.length, 0);
});
test('existing differing records are never overwritten; cancellation reports already verified IDs', async () => {
  const f = fixture();
  f.records.company.set(id(2), { id: id(2), name: 'Do not overwrite' });
  assert.equal((await f.handlers.create_crm_bundle(bundle())).error.code, 'CONFLICT');
  assert.equal(f.records.company.get(id(2)).name, 'Do not overwrite');
  const g = fixture(); const controller = new AbortController();
  const result = await g.handlers.create_crm_bundle(bundle(), { signal: controller.signal, progress: () => controller.abort() });
  assert.equal(result.error.code, 'CANCELLED');
  assert.match(result.error.message, new RegExp(id(2)));
  assert.equal(g.records.company.size, 1); assert.equal(g.records.person.size, 0);
});
test('stage action uses an atomic id-and-prior-stage filter and rejects stale requests', async () => {
  const f = fixture(); await f.handlers.create_crm_bundle(bundle());
  const args = { expectedWorkspaceId: workspaceId, opportunityId: id(4), fromStage: 'NEW', toStage: 'MEETING' };
  assert.equal((await f.handlers.set_opportunity_stage(args)).output.changed, true);
  assert.deepEqual(f.calls.at(-1).variables.filter, { id: { eq: id(4) }, stage: { eq: 'NEW' } });
  assert.equal((await f.handlers.set_opportunity_stage(args)).output.changed, false);
  assert.equal((await f.handlers.set_opportunity_stage({ ...args, toStage: 'PROPOSAL' })).error.code, 'CONFLICT');
  assert.equal(f.records.opportunity.get(id(4)).stage, 'MEETING');
});
test('custom field action creates once, reads values back and rejects standard fields or query injection', async () => {
  const f = fixture(); await f.handlers.create_crm_bundle(bundle());
  const args = { expectedWorkspaceId: workspaceId, companyId: id(2), fieldName: 'qaNote', label: 'QA Note', value: '海港 Café' };
  assert.equal((await f.handlers.set_company_text_field(args)).output.value, '海港 Café');
  assert.equal((await f.handlers.set_company_text_field({ ...args, value: '' })).output.value, '');
  assert.equal(f.fields.length, 1);
  assert.equal((await f.handlers.set_company_text_field({ ...args, fieldName: 'name} __schema{' })).error.code, 'BAD_INPUT');
  f.fields.push({ name: 'name', label: 'Name', type: 'TEXT', isCustom: false });
  assert.equal((await f.handlers.set_company_text_field({ ...args, fieldName: 'name', label: 'Name' })).error.code, 'CONFLICT');
  assert.equal(f.records.company.get(id(2)).name, 'QA Harbor');
});
