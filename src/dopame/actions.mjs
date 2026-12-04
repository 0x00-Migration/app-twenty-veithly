// Runs inside the authenticated page. Never accepts tokens, URLs or SQL from a caller.
export const STAGES = ['NEW', 'SCREENING', 'MEETING', 'PROPOSAL', 'CUSTOMER'];
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function object(value, keys, required = keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('BAD_INPUT', 'Expected an object.');
  if (Object.keys(value).some(key => !keys.includes(key)) || required.some(key => !Object.hasOwn(value, key))) {
    fail('BAD_INPUT', 'Missing required fields or unexpected fields.');
  }
  return value;
}
export function uuid(value) {
  if (typeof value !== 'string' || !uuidPattern.test(value)) fail('BAD_INPUT', 'Expected a UUID.');
  return value.toLowerCase();
}
export function text(value, limit = 120) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\u0000-\u001f]/.test(value)) {
    fail('BAD_INPUT', `Expected nonempty text up to ${limit} characters, without control characters.`);
  }
  return value.trim();
}
const same = (actual, expected) => Object.entries(expected).every(([key, value]) => {
  if (value && typeof value === 'object') return same(actual?.[key], value);
  return actual?.[key] === value;
});

export function createActionHandlers(getSession) {
  function wrap(run) {
    return async (args, call = {}) => {
      const completed = [];
      try {
        const session = getSession();
        if (!session?.workspaceId || !session?.graphql) fail('UNAUTHENTICATED', 'Sign in to a workspace before using this action.');
        if (call.signal?.aborted) fail('CANCELLED', 'The action was cancelled before starting.');
        const scope = args?.expectedWorkspaceId;
        if (scope !== undefined && uuid(scope) !== session.workspaceId) fail('WORKSPACE_CHANGED', 'The active workspace does not match the requested workspace.');
        const request = async (query, variables = {}, endpoint = '/graphql') => {
          if (getSession()?.workspaceId !== session.workspaceId) fail('WORKSPACE_CHANGED', 'Workspace changed; no further requests were sent.');
          if (call.signal?.aborted) fail('CANCELLED', 'Cancelled; check already completed records before retrying.');
          return session.graphql(query, variables, endpoint, call.signal);
        };
        return { ok: true, output: await run(args, request, session, completed, call) };
      } catch (error) {
        const code = error.name === 'AbortError' ? 'CANCELLED' : error.code ?? 'ACTION_FAILED';
        const partial = completed.length ? ` Completed record IDs: ${completed.join(', ')}. Resume only with the same IDs; nothing was deleted.` : '';
        return { error: { code, message: `${error.message}${partial}` } };
      }
    };
  }
  const handlers = {
    workspace_status: wrap(async (args, request) => {
      object(args, []);
      return (await request('{currentWorkspace{id displayName activationStatus metadataVersion}}')).currentWorkspace;
    }),
    create_crm_bundle: wrap(async (args, request, session, completed, call) => {
      object(args, ['expectedWorkspaceId', 'company', 'person', 'opportunity']);
      uuid(args.expectedWorkspaceId);
      object(args.company, ['id', 'name', 'employees'], ['id', 'name']);
      object(args.person, ['id', 'firstName', 'lastName']);
      object(args.opportunity, ['id', 'name']);
      const company = { id: uuid(args.company.id), name: text(args.company.name) };
      if (args.company.employees !== undefined) {
        if (!Number.isSafeInteger(args.company.employees) || args.company.employees < 0 || args.company.employees > 100000000) fail('BAD_INPUT', 'Employees must be a nonnegative integer up to 100000000.');
        company.employees = args.company.employees;
      }
      const person = { id: uuid(args.person.id), name: { firstName: text(args.person.firstName, 80), lastName: text(args.person.lastName, 80) }, companyId: company.id };
      const opportunity = { id: uuid(args.opportunity.id), name: text(args.opportunity.name), companyId: company.id, pointOfContactId: person.id };
      if (new Set([company.id, person.id, opportunity.id]).size !== 3) fail('BAD_INPUT', 'Use three distinct record IDs.');
      const created = [];
      for (const [name, record, fields] of [
        ['company', company, 'id name employees'],
        ['person', person, 'id name{firstName lastName} companyId'],
        ['opportunity', opportunity, 'id name companyId pointOfContactId'],
      ]) {
        const capital = name[0].toUpperCase() + name.slice(1);
        const plural = { company: 'companies', person: 'people', opportunity: 'opportunities' }[name];
        const existing = (await request(`query($filter:${capital}FilterInput){${plural}(first:1,filter:$filter){edges{node{${fields}}}}}`, { filter: { id: { eq: record.id } } }))[plural].edges[0]?.node;
        if (existing) {
          if (!same(existing, record)) fail('CONFLICT', `${capital} ID already belongs to different data; no overwrite performed.`);
        } else {
          const result = (await request(`mutation($data:${capital}CreateInput){create${capital}(data:$data){${fields}}}`, { data: record }))[`create${capital}`];
          if (!result || !same(result, record)) fail('VERIFY_FAILED', `${capital} creation did not return the requested data.`);
          created.push(record.id);
        }
        completed.push(record.id);
        call.progress?.(completed.length / 3, `${capital} verified`);
      }
      return { workspaceId: session.workspaceId, companyId: company.id, personId: person.id, opportunityId: opportunity.id, created };
    }),
    set_opportunity_stage: wrap(async (args, request, session) => {
      object(args, ['expectedWorkspaceId', 'opportunityId', 'fromStage', 'toStage']);
      uuid(args.expectedWorkspaceId);
      const id = uuid(args.opportunityId);
      if (!STAGES.includes(args.fromStage) || !STAGES.includes(args.toStage)) fail('BAD_INPUT', 'Unknown opportunity stage.');
      const current = (await request('query($filter:OpportunityFilterInput){opportunities(first:1,filter:$filter){edges{node{id name stage}}}}', { filter: { id: { eq: id } } })).opportunities.edges[0]?.node;
      if (!current) fail('NOT_FOUND', 'Opportunity not found in the active workspace.');
      if (current.stage === args.toStage) return { workspaceId: session.workspaceId, ...current, changed: false };
      if (current.stage !== args.fromStage) fail('CONFLICT', `Stage is now ${current.stage}; review the record before changing it.`);
      const changed = (await request('mutation($filter:OpportunityFilterInput,$data:OpportunityUpdateInput){updateOpportunities(filter:$filter,data:$data){id name stage}}',
        { filter: { id: { eq: id }, stage: { eq: args.fromStage } }, data: { stage: args.toStage } })).updateOpportunities;
      if (changed?.length !== 1 || changed[0].id !== id || changed[0].stage !== args.toStage) fail('CONFLICT', 'The stage changed concurrently; no matching record was updated.');
      return { workspaceId: session.workspaceId, ...changed[0], changed: true };
    }),
    set_company_text_field: wrap(async (args, request, session) => {
      object(args, ['expectedWorkspaceId', 'companyId', 'fieldName', 'label', 'value']);
      uuid(args.expectedWorkspaceId);
      const companyId = uuid(args.companyId);
      const label = text(args.label, 64);
      if (typeof args.fieldName !== 'string' || !/^[a-z][A-Za-z0-9]{1,39}$/.test(args.fieldName) || ['constructor', 'prototype'].includes(args.fieldName)) fail('BAD_INPUT', 'Field name must be a 2–40 character camelCase identifier.');
      if (typeof args.value !== 'string' || args.value.length > 2048 || /\u0000/.test(args.value)) fail('BAD_INPUT', 'Text value is limited to 2048 characters.');
      const company = (await request('query($filter:CompanyFilterInput){companies(first:1,filter:$filter){edges{node{id}}}}', { filter: { id: { eq: companyId } } })).companies.edges[0]?.node;
      if (!company) fail('NOT_FOUND', 'Company not found in the active workspace.');
      const metadata = await request('{objects(paging:{first:1000}){edges{node{id nameSingular fields(paging:{first:1000}){edges{node{id name label type isCustom}}}}}}}', {}, '/metadata');
      const model = metadata.objects.edges.find(({ node }) => node.nameSingular === 'company')?.node;
      if (!model) fail('NOT_FOUND', 'Company metadata is unavailable.');
      let field = model.fields.edges.find(({ node }) => node.name === args.fieldName)?.node;
      if (field && (field.type !== 'TEXT' || !field.isCustom || field.label !== label)) fail('CONFLICT', 'A different or standard field already uses this name.');
      if (!field) field = (await request('mutation($input:CreateOneFieldMetadataInput!){createOneField(input:$input){id name label type isCustom}}',
        { input: { field: { objectMetadataId: model.id, type: 'TEXT', name: args.fieldName, label, isCustom: true, isActive: true, isNullable: true } } }, '/metadata')).createOneField;
      await request('mutation($id:ID,$data:CompanyUpdateInput){updateCompany(id:$id,data:$data){id}}', { id: companyId, data: { [args.fieldName]: args.value } });
      const verified = (await request(`query($filter:CompanyFilterInput){company(filter:$filter){id ${args.fieldName}}}`, { filter: { id: { eq: companyId } } })).company;
      if (verified?.id !== companyId || verified?.[args.fieldName] !== args.value) fail('VERIFY_FAILED', 'The text value could not be read back.');
      return { workspaceId: session.workspaceId, companyId, fieldId: field.id, fieldName: args.fieldName, value: args.value };
    }),
  };
  return handlers;
}
