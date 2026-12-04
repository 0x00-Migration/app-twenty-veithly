// API regression coverage. This does not replace the UI drag/drop or CSV picker tests.
import assert from 'node:assert/strict';

export async function createCoreRecords(graphql, token, metadata, round) {
  const companyObject = metadata.objects.edges.find(({ node }) => node.nameSingular === 'company').node;
  const fieldName = `qaSourceNote${round}`;
  const field = (await graphql(
    'mutation($input:CreateOneFieldMetadataInput!){createOneField(input:$input){id name type isCustom}}',
    { input: { field: { objectMetadataId: companyObject.id, type: 'TEXT', name: fieldName,
      label: `QA Source Note ${round}`, isCustom: true, isActive: true, isNullable: true } } },
    token, '/metadata')).createOneField;
  assert.equal(field.name, fieldName);
  assert.equal(field.type, 'TEXT');
  assert.equal(field.isCustom, true);

  const company = (await graphql(
    `mutation($data:CompanyCreateInput){createCompany(data:$data){id name employees ${fieldName}}}`,
    { data: { name: `QA Harbor Labs ${round}`, employees: 12 + round, [fieldName]: 'Showroom' } }, token)).createCompany;
  const person = (await graphql(
    'mutation($data:PersonCreateInput){createPerson(data:$data){id name{firstName lastName} companyId}}',
    { data: { name: { firstName: 'QA', lastName: `Lin ${round}` }, companyId: company.id } }, token)).createPerson;
  const opportunity = (await graphql(
    'mutation($data:OpportunityCreateInput){createOpportunity(data:$data){id name stage companyId pointOfContactId}}',
    { data: { name: `QA Renewal ${round}`, stage: 'NEW', companyId: company.id, pointOfContactId: person.id } }, token)).createOpportunity;
  assert.equal(opportunity.stage, 'NEW');
  const changed = (await graphql(
    'mutation($id:ID,$data:OpportunityUpdateInput){updateOpportunity(id:$id,data:$data){id stage}}',
    { id: opportunity.id, data: { stage: 'MEETING' } }, token)).updateOpportunity;
  assert.equal(changed.stage, 'MEETING');
  const records = { company, person, opportunity, field, fieldName };
  await assertCoreRecords(graphql, token, records);
  console.log(`PASS API round ${round}: linked company/person/opportunity, custom text field/value, persisted stage.`);
  return records;
}

export async function assertCoreRecords(graphql, token, records) {
  const { company, person, opportunity, fieldName } = records;
  const restored = await graphql(
    `query($c:CompanyFilterInput,$p:PersonFilterInput,$o:OpportunityFilterInput){
      company(filter:$c){id name employees ${fieldName}}
      person(filter:$p){id name{firstName lastName} company{id}}
      opportunity(filter:$o){id name stage company{id} pointOfContact{id}}
    }`,
    { c: { id: { eq: company.id } }, p: { id: { eq: person.id } }, o: { id: { eq: opportunity.id } } }, token);
  assert.deepEqual(restored.company, company);
  assert.equal(restored.person.id, person.id);
  assert.deepEqual(restored.person.name, person.name);
  assert.equal(restored.person.company.id, company.id);
  assert.equal(restored.opportunity.id, opportunity.id);
  assert.equal(restored.opportunity.name, opportunity.name);
  assert.equal(restored.opportunity.stage, 'MEETING');
  assert.equal(restored.opportunity.company.id, company.id);
  assert.equal(restored.opportunity.pointOfContact.id, person.id);
}
