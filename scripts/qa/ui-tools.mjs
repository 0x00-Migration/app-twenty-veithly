// Genuine native-window input and native open/save pickers. Synthetic fixture
// setup is separate in prepare-tool-fixtures.mjs, never counted as UI creation.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { assertAcceptanceTarget } from './target-version.mjs';

assert.notEqual(process.env.QA_SESSION, 'vm', 'This tool driver targets paired native sessions, not installed-system acceptance.');
assertAcceptanceTarget({ installed: false });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const output = resolve(process.env.QA_OUTPUT ?? '/tmp/twenty-ui-evidence');
await mkdir(output, { recursive: true, mode: 0o700 });
const fixture = JSON.parse(await readFile(join(output, 'local-tool-fixtures.json'), 'utf8'));
const session = await Acde.attach({ cwd: process.cwd(), timeout: 30000 });
const app = session.window('twenty');
const role = (kind, name) => app.getByRole(kind, { name, exact: true });
const button = name => role('button', name);
const tab = name => role('tab', name);
const verifyOnly = process.argv.includes('--verify-only');
const before = await session.console({ level: 'errors' });
const receipts = [];
async function status(pattern) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    const alert = role('alert');
    if (await alert.isVisible()) throw new Error(await alert.textContent());
    const current = role('status');
    if (await current.isVisible() && pattern.test(await current.textContent())) return;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`Expected status ${pattern} was not displayed.`);
}
async function evidence(name) {
  await writeFile(join(output, `${name}.txt`), await app.snapshot());
  if (process.env.QA_SCREENSHOTS === '1') await session.screen({ path: join(output, `${name}.png`) });
}
async function save(name, filename, done) {
  const path = join(output, filename);
  await session.chooseSaveFile(path);
  await button(name).click();
  await status(done);
  const value = JSON.parse(await readFile(path, 'utf8'));
  receipts.push({ control: name, filename, bytes: (await readFile(path)).length });
  return value;
}
try {
  if (await role('link', 'Exit Settings').isVisible()) await role('link', 'Exit Settings').click();
  if (!await button('Close tools').isVisible()) await button('Dopame tools').click();
  await role('dialog', 'Dopame local tools').waitFor();
  await button('Load workspace data').click();
  await status(/^Loaded \d+ companies/);
  await tab('Forecast').click();
  const meeting = role('spinbutton', 'MEETING probability');
  if (verifyOnly) {
    assert.equal(Number(await meeting.value()), 60, 'Saved forecast assumptions must survive full runtime restart.');
    const section = role('region', 'Revenue scenario');
    assert.match(await section.textContent(), /USD 72\.00/);
    await evidence('tools-restored-scenario');
    console.log('PASS native tools restart: saved probability and computed USD scenario preserved.');
  } else {
    const section = role('region', 'Revenue scenario');
    const table = await section.textContent();
    assert.match(table, /USD 120\.00/);
    assert.match(table, /EUR 80\.00/);
    await meeting.fill('60');
    await button('Save scenario').click();
    await status(/^Scenario saved/);
    const forecast = await save('Save forecast report', 'tool-forecast.json', /^Revenue scenario saved/);
    assert.equal(forecast.workspaceId, fixture.workspaceId);
    assert.equal(forecast.assumptions.MEETING, 60);
    const usd = forecast.currencies.find(row => row.code === 'USD');
    const eur = forecast.currencies.find(row => row.code === 'EUR');
    assert.equal(usd.totalMicros, '120000000'); assert.equal(usd.weightedMicros, '72000000');
    assert.equal(eur.totalMicros, '80000000'); assert.equal(eur.weightedMicros, '60000000');
    await evidence('tools-forecast');
    console.log('PASS native forecast UI: separate currencies, edited weights, and exact saved report.');

    await tab('Snapshot').click();
    const snapshot = await save('Save core snapshot', 'tool-core-snapshot.json', /^Core snapshot saved/);
    assert.equal(snapshot.schema, 'dopame.twenty.core');
    assert.equal(snapshot.workspace.id, fixture.workspaceId);
    assert.ok(snapshot.objects.company.some(row => row.id === fixture.companyId));
    assert.ok(snapshot.objects.opportunity.some(row => row.id === fixture.usdOpportunityId));
    assert.ok(!Object.hasOwn(snapshot, 'users') && !Object.hasOwn(snapshot, 'tokens'));
    await session.chooseFiles(join(output, 'tool-core-snapshot.json'));
    await button('Compare saved snapshot').click();
    await status(/0 changed, added or absent records/);
    const changed = structuredClone(snapshot);
    changed.objects.company.find(row => row.id === fixture.companyId).name = 'Synthetic previous name';
    await writeFile(join(output, 'tool-core-previous.json'), JSON.stringify(changed));
    await session.chooseFiles(join(output, 'tool-core-previous.json'));
    await button('Compare saved snapshot').click();
    await status(/1 changed, added or absent records/);
    const changes = await save('Save change review', 'tool-core-changes.json', /^Change review saved/);
    assert.equal(changes.changes.length, 1);
    assert.equal(changes.changes[0].id, fixture.companyId);
    assert.deepEqual(changes.changes[0].fields, ['name']);
    await evidence('tools-snapshot');
    console.log('PASS native snapshot UI: actual save/open pickers, no-change and single-change comparison, saved review.');

    await tab('Follow-ups').click();
    const followup = button(`Create follow-up for ${fixture.usdOpportunityName}`);
    await followup.waitFor();
    await followup.click();
    await status(/^Follow-up task saved and linked/);
    await followup.click();
    await status(/^Follow-up task saved and linked/);
    await evidence('tools-followup');
    execFileSync(process.execPath, [fileURLToPath(new URL('./prepare-tool-fixtures.mjs', import.meta.url)), '--verify-task'], { stdio: 'inherit' });
    console.log('PASS native follow-up UI: two clicks, one actual task and one actual opportunity relationship.');

    await tab('Relationships').click();
    const relationships = await save('Save relationship report', 'tool-relationship-audit.json', /^Relationship review saved/);
    assert.ok(relationships.issues.some(row => row.id === fixture.eurOpportunityId && row.kind === 'Company/contact mismatch'));
    await evidence('tools-relationships');
    console.log('PASS native relationship UI: real cross-company mismatch and saved local audit.');
  }
  const errors = await session.console({ level: 'errors', since: before.next });
  await writeFile(join(output, verifyOnly ? 'tools-restart-console.json' : 'tools-console.json'), JSON.stringify(errors, null, 2));
  assert.equal(errors.entries.length, 0, 'Tools produced new console errors.');
  if (!verifyOnly) await writeFile(join(output, 'tools-file-receipts.json'), JSON.stringify(receipts, null, 2));
  await button('Close tools').click();
  console.log('PASS native tools workflow; no new console errors.');
} catch (error) {
  await writeFile(join(output, 'tools-failure.txt'), await app.snapshot()).catch(() => {});
  throw error;
} finally { await session.close(); }
