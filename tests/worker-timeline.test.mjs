import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectWorkerTimelineProof, waitForWorkerTimeline } from '../scripts/test-worker-timeline.mjs';

const records = { company: { id: 'company-1' }, person: { id: 'person-1' } };
const empty = () => Object.fromEntries(Object.keys(records).map(key => [key, { edges: [] }]));
function fixture() {
  const result = empty();
  for (const object of Object.keys(records)) result[object].edges.push({ node: {
    id: `${object}-creation-event`, name: `${object}.created`, [`${object}Id`]: records[object].id,
  } });
  result.company.edges.push({ node: { id: 'employees-event', name: 'company.updated',
    companyId: records.company.id, properties: { diff: { employees: { before: 1, after: 2 } } } } });
  return result;
}

test('worker proof binds all three unique output records and the actual numeric field diff', () => {
  const proof = selectWorkerTimelineProof(fixture(), records);
  assert.equal(Object.keys(proof).length, 3);
  assert.deepEqual(proof.employeesChanged, { id: 'employees-event', recordId: 'company-1',
    name: 'company.updated', from: 1, to: 2 });
  assert.equal(selectWorkerTimelineProof(empty(), records), null);
});

test('wrong record, duplicate creation and unrelated field changes cannot certify the worker', () => {
  const wrong = fixture(); wrong.company.edges[0].node.companyId = 'someone-else';
  assert.equal(selectWorkerTimelineProof(wrong, records), null);
  const duplicate = fixture(); duplicate.person.edges.push(structuredClone(duplicate.person.edges[0]));
  assert.equal(selectWorkerTimelineProof(duplicate, records), null);
  const unrelated = fixture(); unrelated.company.edges[1].node.properties.diff = { name: { after: 2 } };
  assert.equal(selectWorkerTimelineProof(unrelated, records), null);
});

test('worker readiness polling sends only bounded read queries and keeps exact record filters', async () => {
  let count = 0;
  const proof = await waitForWorkerTimeline(async (query, variables, token) => {
    assert.match(query, /^query WorkerTimelineProof/); assert.ok(!query.includes('mutation'));
    assert.equal(token, 'synthetic');
    assert.deepEqual(variables.company, { companyId: { eq: 'company-1' } });
    return ++count === 1 ? empty() : fixture();
  }, 'synthetic', records, { timeoutMs: 100, pollMs: 1 });
  assert.equal(count, 2); assert.equal(proof.companyCreated.id, 'company-creation-event');
});

test('query errors propagate without retries and missing output fails rather than reporting readiness', async () => {
  let count = 0;
  const error = new Error('Synthetic authentication failure');
  await assert.rejects(waitForWorkerTimeline(async () => { count++; throw error; }, '', records), e => e === error);
  assert.equal(count, 1);
  await assert.rejects(waitForWorkerTimeline(async () => empty(), '', records,
    { timeoutMs: 4, pollMs: 1 }), /Real worker timeline output missing/);
  await assert.rejects(waitForWorkerTimeline(async () => ({}), '', records), /Malformed timeline response/);
});
