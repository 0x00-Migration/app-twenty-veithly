import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareSnapshots, createFollowupTask, DEFAULT_WEIGHTS, followups, forecast,
  loadEssentials, money, relationshipAudit, validateSnapshot, validateWeights } from '../src/dopame/insights.mjs';

const id = number => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const now = Date.parse('2026-12-04T12:00:00Z');
const snapshot = () => ({ schema: 'dopame.twenty.core', version: 1, workspace: { id: id(1), name: 'QA' },
  objects: { company: [{ id: id(2), name: 'Harbor' }], person: [{ id: id(3), name: { firstName: 'QA', lastName: 'Lin' }, companyId: id(2) }],
    opportunity: [{ id: id(4), name: 'Renewal', stage: 'MEETING', companyId: id(2), pointOfContactId: id(3),
      amount: { amountMicros: 12000000, currencyCode: 'USD' }, closeDate: '2026-12-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' }] } });

test('forecast keeps currencies separate and uses exact integer micro-unit arithmetic', () => {
  const data = snapshot();
  data.objects.opportunity.push({ id: id(5), name: 'Euro', stage: 'CUSTOMER', amount: { amountMicros: '900719925474099199', currencyCode: 'EUR' } });
  data.objects.opportunity.push({ id: id(6), name: 'Unknown', stage: 'CUSTOM_STAGE', amount: { amountMicros: 10, currencyCode: 'USD' } });
  const result = forecast(data);
  assert.equal(result.currencies.find(row => row.code === 'USD').weightedMicros, '6000000');
  assert.equal(result.currencies.find(row => row.code === 'EUR').weightedMicros, '900719925474099199');
  assert.equal(result.excluded.length, 1);
  assert.equal(money('6000000', 'USD'), 'USD 6.00');
  assert.equal(money('1005000', 'USD'), 'USD 1.01');
  assert.throws(() => validateWeights({ ...DEFAULT_WEIGHTS, MEETING: 101 }));
  assert.throws(() => validateWeights({ ...DEFAULT_WEIGHTS, extra: 10 }));
});
test('follow-up worklist excludes won deals and handles stale, future and invalid dates', () => {
  const data = snapshot();
  data.objects.opportunity.push({ id: id(5), name: 'Won', stage: 'CUSTOMER', updatedAt: '2020-01-01' });
  data.objects.opportunity.push({ id: id(6), name: 'Future', stage: 'NEW', updatedAt: '2030-01-01', closeDate: '2031-01-01' });
  data.objects.opportunity.push({ id: id(7), name: 'Invalid dates', stage: 'NEW', updatedAt: 'not-a-date', closeDate: null });
  const rows = followups(data, 14, now);
  assert.equal(rows.length, 1); assert.deepEqual(rows[0].reasons, ['Past close date', 'No change for 33 days']);
  assert.throws(() => followups(data, 0, now));
});
test('cross-object audit identifies mismatches and unresolved links without altering data', () => {
  const data = snapshot();
  assert.deepEqual(relationshipAudit(data), []);
  data.objects.person[0].companyId = id(9);
  const before = structuredClone(data);
  assert.deepEqual(relationshipAudit(data).map(row => row.kind), ['Unresolved company', 'Company/contact mismatch']);
  assert.deepEqual(data, before);
});
test('portable snapshot comparison is scoped, rejects duplicates/unsafe input and distinguishes missing records', () => {
  const before = snapshot(), after = snapshot();
  after.objects.company[0].name = 'Harbor changed';
  after.objects.person = [];
  const changes = compareSnapshots(before, after);
  assert.equal(changes.find(row => row.type === 'company').change, 'changed');
  assert.deepEqual(changes.find(row => row.type === 'company').fields, ['name']);
  assert.equal(changes.find(row => row.type === 'person').change, 'absent from current active snapshot');
  assert.throws(() => validateSnapshot(before, id(8)));
  const duplicate = snapshot(); duplicate.objects.company.push(duplicate.objects.company[0]);
  assert.throws(() => validateSnapshot(duplicate, id(1)), /Duplicate/);
  const hostile = snapshot(); hostile.extra = JSON.parse('{"__proto__":{"polluted":true}}');
  assert.throws(() => validateSnapshot(hostile, id(1)), /Unsafe/);
  assert.equal({}.polluted, undefined);
});
test('essentials loader paginates, carries custom text metadata and refuses incomplete pages', async () => {
  const models = ['company', 'person', 'opportunity'].map(nameSingular => ({ node: { id: id(20), nameSingular,
    fields: { edges: [{ node: { name: 'qaNote', label: 'QA Note', type: 'TEXT', isCustom: true } },
      { node: { name: 'qaNumber', type: 'NUMBER', isCustom: true } }], pageInfo: { hasNextPage: false } } } }));
  const calls = [];
  const request = async (query, variables, endpoint) => {
    calls.push({ query, variables, endpoint });
    if (endpoint === '/metadata') return { objects: { edges: models } };
    const plural = query.includes('companies(') ? 'companies' : query.includes('people(') ? 'people' : 'opportunities';
    if (plural === 'companies') return { companies: { edges: [{ node: { id: variables.after ? id(3) : id(2), name: 'QA', qaNote: 'hello', __typename: 'Company' } }], pageInfo: { hasNextPage: !variables.after, endCursor: 'page-two' } } };
    return { [plural]: { edges: [], pageInfo: { hasNextPage: false, endCursor: null } } };
  };
  const result = await loadEssentials(request, { id: id(1), displayName: 'QA' });
  assert.equal(result.objects.company.length, 2); assert.equal(result.objects.company[0].__typename, undefined);
  assert.equal(result.customFields.company.length, 1); assert.equal(result.omittedFields.company.length, 1);
  assert.ok(calls.some(call => call.variables.after === 'page-two'));
  models[0].node.fields.pageInfo.hasNextPage = true;
  await assert.rejects(() => loadEssentials(request, { id: id(1) }), /Incomplete/);
});
test('follow-up task/link resume uses stable IDs, preserves original due date and creates no duplicates', async () => {
  const tasks = new Map(), targets = new Map(); let writes = 0;
  const request = async (query, variables) => {
    if (query.includes('createTaskTarget')) { writes++; targets.set(variables.data.id, variables.data); return { createTaskTarget: variables.data }; }
    if (query.includes('createTask(')) { writes++; tasks.set(variables.data.id, variables.data); return { createTask: variables.data }; }
    if (query.includes('{taskTargets(')) { const value = targets.get(variables.filter.id.eq); return { taskTargets: { edges: value ? [{ node: value }] : [] } }; }
    if (query.includes('{tasks(')) { const value = tasks.get(variables.filter.id.eq); return { tasks: { edges: value ? [{ node: value }] : [] } }; }
    throw new Error('Unexpected task test query');
  };
  const ids = { taskId: id(10), targetId: id(11) };
  const deal = snapshot().objects.opportunity[0];
  await createFollowupTask(request, deal, ids, now);
  const dueAt = tasks.get(id(10)).dueAt;
  await createFollowupTask(request, deal, ids, now + 86400000);
  assert.equal(writes, 2); assert.equal(tasks.get(id(10)).dueAt, dueAt);
  assert.equal(targets.get(id(11)).opportunityId, id(4));
});
