// Integration support: observe the real BullMQ consumer's persisted output.
// Never create timeline rows, invoke a job handler directly, or retry a write.
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const query = `query WorkerTimelineProof(
  $company:TimelineActivityFilterInput,$person:TimelineActivityFilterInput){
  company:timelineActivities(first:20,filter:$company){edges{node{id name companyId properties}}}
  person:timelineActivities(first:20,filter:$person){edges{node{id name personId properties}}}
}`;

export function selectWorkerTimelineProof(result, records) {
  const proof = {};
  for (const [key, object, event] of [
    ['companyCreated', 'company', 'created'],
    ['personCreated', 'person', 'created'],
    ['employeesChanged', 'company', 'updated'],
  ]) {
    const edges = result?.[object]?.edges;
    assert.ok(Array.isArray(edges), `Malformed timeline response: ${object}`);
    const name = `${object}.${event}`;
    const matches = edges.map(edge => edge.node).filter(node =>
      node?.name === name && node[`${object}Id`] === records[object].id);
    if (matches.length !== 1 || !matches[0].id) return null;
    const node = matches[0];
    proof[key] = { id: node.id, recordId: records[object].id, name };
    if (key === 'employeesChanged') {
      const employees = node.properties?.diff?.employees;
      if (employees?.before !== 1 || employees?.after !== 2) return null;
      proof[key].from = employees.before;
      proof[key].to = employees.after;
    }
  }
  return proof;
}

export async function waitForWorkerTimeline(graphql, token, records,
  { timeoutMs = 30000, pollMs = 200 } = {}) {
  assert.ok(Number.isFinite(timeoutMs) && timeoutMs > 0 && timeoutMs <= 120000);
  assert.ok(Number.isFinite(pollMs) && pollMs > 0 && pollMs <= timeoutMs);
  const filters = Object.fromEntries(['company', 'person'].map(object => {
    assert.ok(typeof records?.[object]?.id === 'string' && records[object].id);
    return [object, { [`${object}Id`]: { eq: records[object].id } }];
  }));
  const deadline = performance.now() + timeoutMs;
  let observed;
  do {
    // Errors propagate immediately; only a valid but not-yet-complete query is polled.
    observed = await graphql(query, filters, token);
    const proof = selectWorkerTimelineProof(observed, records);
    if (proof) return proof;
    await delay(pollMs);
  } while (performance.now() < deadline);
  const summary = Object.fromEntries(Object.entries(observed).map(([object, result]) =>
    [object, result.edges.map(({ node }) => ({ id: node.id, name: node.name,
      recordId: node[`${object}Id`], employees: node.properties?.diff?.employees }))]));
  throw new Error('Real worker timeline output missing: expected unique company/person creation and employees 1 -> 2 change. Observed synthetic event summary: ' + JSON.stringify(summary));
}

export async function createWorkerTimelineFixture(graphql, token, person, round) {
  // Fixed upstream v0.32.0 explicitly marks OpportunityWorkspaceEntity as
  // WorkspaceIsNotAuditLogged. Do not invent opportunity events or change
  // upstream policy just to pass this test. A separate synthetic company
  // exercises the actual audited update without altering the core fixture.
  const { createCompany: company } = await graphql(
    'mutation($data:CompanyCreateInput){createCompany(data:$data){id name employees}}',
    { data: { name: `QA Worker Timeline ${round}`, employees: 1 } }, token);
  const { updateCompany: updated } = await graphql(
    'mutation($id:ID,$data:CompanyUpdateInput){updateCompany(id:$id,data:$data){id employees}}',
    { id: company.id, data: { employees: 2 } }, token);
  assert.equal(updated.id, company.id); assert.equal(updated.employees, 2);
  const records = { company, person };
  return { records, proof: await waitForWorkerTimeline(graphql, token, records) };
}
