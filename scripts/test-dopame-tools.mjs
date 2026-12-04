// Real upstream API integration for local helpers; native action dispatch and
// native file pickers are verified separately in the running 1.2.3 window.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createActionHandlers } from '../src/dopame/actions.mjs';
import { compareSnapshots, createFollowupTask, followups, forecast, loadEssentials,
  relationshipAudit, validateSnapshot } from '../src/dopame/insights.mjs';

export async function testDopameTools(graphql, token, workspace) {
  const request = (query, variables = {}, endpoint = '/graphql') => graphql(query, variables, token, endpoint);
  const actions = createActionHandlers(() => ({ workspaceId: workspace.id, graphql: request }));
  const status = await actions.workspace_status({});
  assert.equal(status.ok, true);
  assert.equal(status.output.id, workspace.id);
  const args = { expectedWorkspaceId: workspace.id,
    company: { id: randomUUID(), name: 'QA Local Tools Harbor', employees: 15 },
    person: { id: randomUUID(), firstName: 'QA', lastName: 'Local Tools' },
    opportunity: { id: randomUUID(), name: 'QA Local Tools Renewal' } };
  const created = await actions.create_crm_bundle(args);
  assert.equal(created.ok, true, JSON.stringify(created));
  assert.equal(created.output.created.length, 3);
  const resumed = await actions.create_crm_bundle(args);
  assert.equal(resumed.ok, true, JSON.stringify(resumed));
  assert.deepEqual(resumed.output.created, []);
  const stageArgs = { expectedWorkspaceId: workspace.id, opportunityId: args.opportunity.id, fromStage: 'NEW', toStage: 'MEETING' };
  const stage = await actions.set_opportunity_stage(stageArgs);
  assert.equal(stage.ok, true, JSON.stringify(stage));
  assert.equal(stage.output.stage, 'MEETING');
  const stale = await actions.set_opportunity_stage({ ...stageArgs, toStage: 'PROPOSAL' });
  assert.equal(stale.error?.code, 'CONFLICT');
  const fieldArgs = { expectedWorkspaceId: workspace.id, companyId: args.company.id,
    fieldName: 'dopameLocalNote', label: 'Dopame Local Note', value: '海港 Café' };
  const field = await actions.set_company_text_field(fieldArgs);
  assert.equal(field.ok, true, JSON.stringify(field));
  assert.equal(field.output.value, fieldArgs.value);
  assert.equal((await actions.set_company_text_field({ ...fieldArgs, expectedWorkspaceId: randomUUID() })).error?.code, 'WORKSPACE_CHANGED');
  console.log('PASS actual CRM helpers: linked bundle, stable-ID retry, conditional stage change, custom Unicode text and workspace guard.');

  await request('mutation($id:ID,$data:OpportunityUpdateInput){updateOpportunity(id:$id,data:$data){id}}', {
    id: args.opportunity.id, data: { amount: { amountMicros: 120000000, currencyCode: 'USD' }, closeDate: '2000-01-01T00:00:00.000Z' },
  });
  const before = await loadEssentials(request, workspace);
  validateSnapshot(JSON.parse(JSON.stringify(before)), workspace.id);
  const exportedCompany = before.objects.company.find(row => row.id === args.company.id);
  assert.equal(exportedCompany.dopameLocalNote, fieldArgs.value);
  const exportedDeal = before.objects.opportunity.find(row => row.id === args.opportunity.id);
  assert.equal(exportedDeal.pointOfContactId, args.person.id);
  assert.equal(exportedDeal.companyId, args.company.id);
  const projection = forecast({ ...before, objects: { ...before.objects, opportunity: [exportedDeal] } });
  assert.equal(projection.currencies[0].weightedMicros, '60000000');
  assert.ok(followups(before).some(row => row.id === args.opportunity.id && row.reasons.includes('Past close date')));
  const taskIds = { taskId: randomUUID(), targetId: randomUUID() };
  await createFollowupTask(request, exportedDeal, taskIds);
  await createFollowupTask(request, exportedDeal, taskIds);
  const tasks = (await request('query($filter:TaskFilterInput){tasks(filter:$filter){edges{node{id title dueAt}}}}',
    { filter: { title: { eq: `Follow up: ${args.opportunity.name}` } } })).tasks.edges;
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].node.id, taskIds.taskId);
  assert.ok(Date.parse(tasks[0].node.dueAt) > Date.now());
  await request('mutation($id:ID,$data:OpportunityUpdateInput){updateOpportunity(id:$id,data:$data){id}}', {
    id: args.opportunity.id, data: { stage: 'PROPOSAL' },
  });
  const after = await loadEssentials(request, workspace);
  const change = compareSnapshots(before, after).find(row => row.id === args.opportunity.id);
  assert.equal(change.change, 'changed');
  assert.ok(change.fields.includes('stage'));
  assert.ok(!relationshipAudit(after).some(row => row.id === args.opportunity.id));
  const mismatchCompanyId = randomUUID();
  await request('mutation($data:CompanyCreateInput){createCompany(data:$data){id}}', { data: { id: mismatchCompanyId, name: 'QA Relationship Review Target' } });
  await request('mutation($id:ID,$data:OpportunityUpdateInput){updateOpportunity(id:$id,data:$data){id}}', {
    id: args.opportunity.id, data: { companyId: mismatchCompanyId },
  });
  const mismatch = await loadEssentials(request, workspace);
  assert.ok(relationshipAudit(mismatch).some(row => row.id === args.opportunity.id && row.kind === 'Company/contact mismatch'));
  const unchanged = (await request('query($filter:OpportunityFilterInput){opportunity(filter:$filter){id companyId}}', { filter: { id: { eq: args.opportunity.id } } })).opportunity;
  assert.equal(unchanged.companyId, mismatchCompanyId, 'The audit must not automatically repair data.');
  await request('mutation($id:ID,$data:OpportunityUpdateInput){updateOpportunity(id:$id,data:$data){id}}', {
    id: args.opportunity.id, data: { companyId: args.company.id },
  });
  console.log('PASS actual CRM local tools: paginated Unicode snapshot, saved-data comparison, exact forecast, overdue worklist, one linked task after retry and non-mutating relationship audit.');
  return { companyId: args.company.id, opportunityId: args.opportunity.id, personId: args.person.id, taskIds };
}

export async function assertDopameTools(graphql, token, records) {
  const request = (query, variables = {}) => graphql(query, variables, token);
  const company = (await request('query($filter:CompanyFilterInput){company(filter:$filter){id dopameLocalNote}}', { filter: { id: { eq: records.companyId } } })).company;
  assert.equal(company.dopameLocalNote, '海港 Café');
  const deal = (await request('query($filter:OpportunityFilterInput){opportunity(filter:$filter){id stage companyId pointOfContactId}}', { filter: { id: { eq: records.opportunityId } } })).opportunity;
  assert.equal(deal.stage, 'PROPOSAL'); assert.equal(deal.companyId, records.companyId); assert.equal(deal.pointOfContactId, records.personId);
  const target = (await request('query($filter:TaskTargetFilterInput){taskTarget(filter:$filter){id taskId opportunityId}}', { filter: { id: { eq: records.taskIds.targetId } } })).taskTarget;
  assert.equal(target.taskId, records.taskIds.taskId); assert.equal(target.opportunityId, records.opportunityId);
  console.log('PASS local-tool records, Unicode custom field and follow-up relationship survive complete service restart.');
}
