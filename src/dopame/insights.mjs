import { STAGES, object, uuid } from './actions.mjs';

export const DEFAULT_WEIGHTS = { NEW: 10, SCREENING: 25, MEETING: 50, PROPOSAL: 75, CUSTOMER: 100 };
export function validateWeights(value) {
  object(value, STAGES);
  for (const stage of STAGES) if (!Number.isInteger(value[stage]) || value[stage] < 0 || value[stage] > 100) {
    throw new Error('Every stage probability must be an integer from 0 to 100.');
  }
  return { ...value };
}

// A portable, explicitly limited export: active CRM essentials and custom TEXT
// fields. It is not a database backup and contains no users, tokens or files.
export async function loadEssentials(request, workspace, signal) {
  const metadata = await request('{objects(paging:{first:1000}){edges{node{id nameSingular fields(paging:{first:1000}){edges{node{id name label type isCustom}} pageInfo{hasNextPage}}}}}}', {}, '/metadata', signal);
  const snapshot = { schema: 'dopame.twenty.core', version: 1, upstream: 'v0.32.0',
    capturedAt: new Date().toISOString(), workspace: { id: uuid(workspace.id), name: workspace.displayName ?? '' },
    scope: 'Active companies, people, opportunities and custom TEXT fields. Excludes tasks, notes, files, users, credentials, workflows and other custom field types.',
    customFields: {}, omittedFields: {}, objects: {} };
  const selections = {
    company: ['companies', 'id name employees domainName{primaryLinkUrl primaryLinkLabel} createdAt updatedAt'],
    person: ['people', 'id name{firstName lastName} emails{primaryEmail} companyId createdAt updatedAt'],
    opportunity: ['opportunities', 'id name stage companyId pointOfContactId amount{amountMicros currencyCode} closeDate createdAt updatedAt'],
  };
  for (const [singular, [plural, standard]] of Object.entries(selections)) {
    const model = metadata.objects.edges.find(({ node }) => node.nameSingular === singular)?.node;
    if (!model || model.fields.pageInfo.hasNextPage) throw new Error(`Incomplete ${singular} metadata; export was not produced.`);
    const custom = model.fields.edges.map(({ node }) => node).filter(field => field.isCustom);
    snapshot.customFields[singular] = custom.filter(field => field.type === 'TEXT');
    snapshot.omittedFields[singular] = custom.filter(field => field.type !== 'TEXT').map(({ name, type }) => ({ name, type }));
    const names = snapshot.customFields[singular].map(field => field.name);
    if (names.some(name => !/^[A-Za-z][A-Za-z0-9_]*$/.test(name))) throw new Error('Unsupported custom field name; refusing to interpolate it into a query.');
    const query = `query DopameEssentials($after:String){${plural}(first:100,after:$after){edges{node{${standard} ${names.join(' ')}}}pageInfo{hasNextPage endCursor}}}`;
    const records = [];
    const seen = new Set();
    let after = null;
    do {
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const page = (await request(query, { after }, '/graphql', signal))[plural];
      for (const { node } of page.edges) {
        if (seen.has(node.id)) throw new Error('Repeated pagination record; refusing an inconsistent export.');
        seen.add(node.id); records.push(node);
      }
      if (records.length > 5000) throw new Error('This local report supports at most 5000 records per object; no partial export was produced.');
      if (!page.pageInfo.hasNextPage) break;
      if (!page.pageInfo.endCursor || page.pageInfo.endCursor === after) throw new Error('Pagination did not advance.');
      after = page.pageInfo.endCursor;
    } while (true);
    snapshot.objects[singular] = records;
  }
  return JSON.parse(JSON.stringify(snapshot, (key, value) => key === '__typename' ? undefined : value));
}

export function forecast(snapshot, weights = DEFAULT_WEIGHTS) {
  validateWeights(weights);
  const groups = new Map();
  const excluded = [];
  for (const deal of snapshot.objects.opportunity) {
    const amount = deal.amount;
    const raw = amount?.amountMicros;
    const valid = (typeof raw === 'string' && /^\d{1,24}$/.test(raw)) || (Number.isSafeInteger(raw) && raw >= 0);
    if (!valid || !/^[A-Z]{3}$/.test(amount?.currencyCode ?? '') || !STAGES.includes(deal.stage)) {
      excluded.push({ id: deal.id, name: deal.name, reason: 'Missing/invalid amount, currency or non-standard stage' });
      continue;
    }
    const code = amount.currencyCode;
    const group = groups.get(code) ?? { code, count: 0, total: 0n, numerator: 0n };
    const micros = BigInt(raw);
    group.count++; group.total += micros; group.numerator += micros * BigInt(weights[deal.stage]);
    groups.set(code, group);
  }
  return { currencies: [...groups.values()].sort((a, b) => a.code.localeCompare(b.code)).map(group => ({
    code: group.code, count: group.count, totalMicros: group.total.toString(), weightedMicros: (group.numerator / 100n).toString(),
  })), excluded };
}
export function money(micros, currency) {
  const cents = (BigInt(micros) + 5000n) / 10000n;
  return `${currency} ${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

export function followups(snapshot, days = 14, now = Date.now()) {
  if (!Number.isInteger(days) || days < 1 || days > 365 || !Number.isFinite(now)) throw new Error('Choose a stale threshold from 1 to 365 days.');
  return snapshot.objects.opportunity.filter(deal => deal.stage !== 'CUSTOMER').flatMap(deal => {
    const updated = Date.parse(deal.updatedAt ?? deal.createdAt);
    const closed = Date.parse(deal.closeDate);
    const ageDays = Number.isFinite(updated) ? Math.max(0, Math.floor((now - updated) / 86400000)) : null;
    const reasons = [];
    if (Number.isFinite(closed) && closed < now) reasons.push('Past close date');
    if (ageDays !== null && ageDays >= days) reasons.push(`No change for ${ageDays} days`);
    return reasons.length ? [{ id: deal.id, name: deal.name, stage: deal.stage, ageDays, reasons }] : [];
  }).sort((a, b) => (b.ageDays ?? 0) - (a.ageDays ?? 0) || a.id.localeCompare(b.id));
}

export function relationshipAudit(snapshot) {
  const companies = new Map(snapshot.objects.company.map(record => [record.id, record]));
  const people = new Map(snapshot.objects.person.map(record => [record.id, record]));
  const issues = [];
  const add = (kind, type, record, detail) => issues.push({ kind, type, id: record.id,
    name: typeof record.name === 'string' ? record.name : `${record.name?.firstName ?? ''} ${record.name?.lastName ?? ''}`.trim(), detail });
  for (const person of people.values()) {
    if (person.companyId && !companies.has(person.companyId)) add('Unresolved company', 'person', person, 'The company is absent from this complete active-record snapshot; review access or deletion.');
  }
  for (const deal of snapshot.objects.opportunity) {
    if (!deal.companyId) add('Missing company', 'opportunity', deal, 'No company is linked. This may be intentional; review before changing.');
    else if (!companies.has(deal.companyId)) add('Unresolved company', 'opportunity', deal, 'The linked company is absent from the active-record snapshot.');
    if (!deal.pointOfContactId) add('Missing contact', 'opportunity', deal, 'No point of contact is linked.');
    else {
      const contact = people.get(deal.pointOfContactId);
      if (!contact) add('Unresolved contact', 'opportunity', deal, 'The linked person is absent from the active-record snapshot.');
      else if (contact.companyId && deal.companyId && contact.companyId !== deal.companyId) {
        add('Company/contact mismatch', 'opportunity', deal, 'The opportunity and its point of contact belong to different companies. No automatic repair was made.');
      }
    }
  }
  return issues;
}

export function validateSnapshot(snapshot, workspaceId) {
  if (snapshot?.schema !== 'dopame.twenty.core' || snapshot.version !== 1 || snapshot.workspace?.id !== workspaceId) throw new Error('Select a version 1 snapshot of the current workspace.');
  let nodes = 0;
  const walk = (value, depth = 0) => {
    if (++nodes > 500000 || depth > 12) throw new Error('Snapshot exceeds the structural safety limit.');
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Unsafe snapshot key.');
        walk(item, depth + 1);
      }
    }
  };
  walk(snapshot);
  for (const name of ['company', 'person', 'opportunity']) {
    const records = snapshot.objects?.[name];
    if (!Array.isArray(records) || records.length > 5000) throw new Error(`Invalid ${name} records.`);
    const ids = new Set();
    for (const record of records) { const id = uuid(record?.id); if (ids.has(id)) throw new Error('Duplicate snapshot record ID.'); ids.add(id); }
  }
  return snapshot;
}
const canonical = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
export function compareSnapshots(previous, current) {
  validateSnapshot(previous, current.workspace.id);
  const changes = [];
  for (const type of ['company', 'person', 'opportunity']) {
    const before = new Map(previous.objects[type].map(record => [record.id, record]));
    const after = new Map(current.objects[type].map(record => [record.id, record]));
    for (const [id, record] of after) {
      if (!before.has(id)) changes.push({ type, id, change: 'added' });
      else if (canonical(before.get(id)) !== canonical(record)) changes.push({ type, id, change: 'changed', fields: [...new Set([...Object.keys(before.get(id)), ...Object.keys(record)])].filter(key => canonical(before.get(id)[key]) !== canonical(record[key])) });
    }
    for (const id of before.keys()) if (!after.has(id)) changes.push({ type, id, change: 'absent from current active snapshot' });
  }
  return changes;
}

export async function createFollowupTask(request, deal, ids, now = Date.now()) {
  const opportunityId = uuid(deal.id);
  const taskId = uuid(ids.taskId), targetId = uuid(ids.targetId);
  const existing = (await request('query($filter:TaskFilterInput){tasks(first:1,filter:$filter){edges{node{id title}}}}', { filter: { id: { eq: taskId } } })).tasks.edges[0]?.node;
  const title = `Follow up: ${String(deal.name).slice(0,160)}`;
  if (existing && existing.title !== title) throw new Error('Saved follow-up ID belongs to a different task.');
  if (!existing) await request('mutation($data:TaskCreateInput){createTask(data:$data){id}}', { data: { id: taskId, title, dueAt: new Date(now + 86400000).toISOString() } });
  const target = (await request('query($filter:TaskTargetFilterInput){taskTargets(first:1,filter:$filter){edges{node{id taskId opportunityId}}}}', { filter: { id: { eq: targetId } } })).taskTargets.edges[0]?.node;
  if (target && (target.taskId !== taskId || target.opportunityId !== opportunityId)) throw new Error('Saved follow-up link points to a different record.');
  if (!target) await request('mutation($data:TaskTargetCreateInput){createTaskTarget(data:$data){id}}', { data: { id: targetId, taskId, opportunityId } });
  return { taskId, targetId, title };
}
