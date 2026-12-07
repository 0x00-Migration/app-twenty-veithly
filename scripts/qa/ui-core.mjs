// Core acceptance in the real 1.2.3 window. No business writes through eval/API.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installedDomWindow } from './os-dom-window.mjs';
import { dragCoordinates } from './drag-geometry.mjs';
import { chooseInstalledCsv } from './os-file-picker.mjs';
import { currentDateFormat, explicitYearFirst } from './date-preference.mjs';
import { assertAcceptanceTarget } from './target-version.mjs';

assertAcceptanceTarget({ installed: process.env.QA_SESSION === 'vm' });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const round = Number(process.env.QA_ROUND ?? 2);
assert.ok([1, 2].includes(round));
const verifyOnly = process.argv.includes('--verify-only');
const resumeAfterDrag = process.argv.includes('--resume-after-drag');
const resumeAfterCompany = process.argv.includes('--resume-after-company');
const resumeAfterField = process.argv.includes('--resume-after-field');
assert.ok([resumeAfterDrag, resumeAfterCompany, resumeAfterField].filter(Boolean).length <= 1,
  'Choose one explicit resume boundary; never replay earlier business writes.');
const screenshots = process.env.QA_SCREENSHOTS === '1';
const output = resolve(process.env.QA_OUTPUT ?? '/tmp/twenty-ui-evidence');
await mkdir(output, { recursive: true, mode: 0o700 });
const caseTag = process.env.QA_CASE ?? '';
assert.match(caseTag, /^[A-Za-z0-9]{0,16}$/);
const tag = caseTag ? `${caseTag} ` : '';
const company = `QA ${tag}Harbor Labs ${round}`;
const person = `QA ${tag}Lin ${round}`;
const opportunity = `QA ${tag}Renewal ${round}`;
const fieldName = `QA ${tag}Source Note ${round}`;
const suffix = round === 1 ? '' : ' 2';
const csvNames = [`QA CSV ${tag}Harbor Studio${suffix}`, `QA CSV ${tag}Cliff Workshop${suffix}`];
const guest = process.env.QA_SESSION === 'vm';
const domInput = guest && process.env.QA_INPUT_SURFACE === 'desktop';
const session = await Acde.attach({ session: guest ? 'vm' : undefined, cwd: process.cwd(), timeout: domInput ? 120000 : 30000 });
const app = domInput ? installedDomWindow({ session, appId: process.env.QA_APP_ID ?? 'twenty' }) : session.window(process.env.QA_APP_ID ?? 'twenty');
const uiTimeout = domInput ? 180000 : 30000;
const role = (kind, name) => app.getByRole(kind, { name, exact: true });
const button = name => role('button', name);
const link = name => role('link', name);
const text = name => role('textbox', name);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const phase = value => console.log(`[UI round ${round}] ${value}`);
const web = await app.web();
// Installed desktops have several independent page-process cursors. Keep the
// before/after error cursor scoped to the actual Twenty page, not a numeric
// cursor accidentally reused for the desktop, wallpaper and portal processes.
const consoleBefore = await session.console({ web, level: 'errors' });
const settle = () => session.waitFor({ kind: 'network-idle', web, quiet: 700 }, uiTimeout);

async function evidence(name) {
  await writeFile(join(output, `${name}-${round}.txt`), await app.snapshot());
  if (!screenshots) return;
  try { await session.screen({ path: join(output, `${name}-${round}.png`) }); }
  catch (error) {
    await writeFile(join(output, `${name}-${round}-capture-retry.txt`), String(error));
    // Capture can time out while the software renderer finishes the new view.
    // Keep the first error and require an actual successful second capture.
    await session.screen({ path: join(output, `${name}-${round}.png`) });
  }
}
async function navigate(name) { await link(name).click(); await settle(); }
async function openRecord(name) {
  // A newly created row is optimistic. Let the real mutation finish before
  // opening a detail whose query depends on that newly committed ID.
  await settle();
  const target = link(`Q ${name}`);
  await target.waitFor({ timeout: 60000 });
  // The stable first-column button is outside the hover-replaced cell content.
  // It uses the normal application's navigation; no URL assignment in tests.
  if (await app.getByRole('table').isVisible()) {
    await app.getByRole('row').filter({ has: target }).getByRole('button', { name: 'Open record', exact: true }).click();
  }
  else await target.click();
  // Detail sections may preserve their scroll position; the window title is a
  // visible route-level signal even when the editable name is above the fold.
  const deadline = Date.now() + uiTimeout;
  while (Date.now() < deadline) {
    if ((await app.info()).title?.includes(name)) { await settle(); return; }
    await delay(250);
  }
  throw new Error(`The actual record detail did not open: ${name}`);
}
async function selectRelation(label, name) {
  await button(`Edit ${label}`).click();
  // Later rounds keep earlier data. Filter the real picker instead of assuming
  // the desired record happens to be among the initial visible suggestions.
  await text('Search').fill(name);
  await settle();
  await role('clickable', `Q ${name}`).click();
  await settle();
  await link(`Q ${name}`).waitFor({ timeout: uiTimeout });
}
async function createNamed(section, name) {
  await navigate(section);
  if (section === 'Opportunities') {
    // The workspace remembers its last view. A Kanban Add opens a stage menu,
    // not the table's Name editor; choose the real All view explicitly.
    await link('All').waitFor({ timeout: uiTimeout });
    await link('All').click();
  }
  await button('Add').click();
  await text('Name').fill(name);
  if (domInput) await writeFile(join(output, `create-${section.toLowerCase()}-${round}-input.json`),
    JSON.stringify(await text('Name').evaluate((e, expected) => ({
      valueMatchesExpected: e.value === expected, focused: e === document.activeElement,
      placeholder: e.getAttribute('placeholder'), valueAttributeMatches: e.getAttribute('value') === expected,
      tag: e.tagName, connected: e.isConnected,
    }), name), null, 2), { flag: 'wx' });
  await text('Name').press('Enter');
  await openRecord(name);
}

try {
  if (!verifyOnly) {
    if (!resumeAfterField) {
    if (!resumeAfterDrag) {
    phase('create company, person and opportunity through upstream editors');
    if (resumeAfterCompany) {
      phase('resume after the retained company creation; do not create another company');
      await navigate('Companies');
      await openRecord(company);
    } else await createNamed('Companies', company);
    await navigate('People');
    await button('Add').click();
    const first = app.getByRole('textbox', { name: /irst name/i });
    const last = app.getByRole('textbox', { name: /ast name/i });
    await first.fill('QA');
    await last.fill(`${tag}Lin ${round}`);
    await last.press('Enter');
    await openRecord(person);
    await selectRelation('Company', company);
    await createNamed('Opportunities', opportunity);
    await selectRelation('Company', company);
    await selectRelation('Point of Contact', person);
    await evidence('ui-relationships');

    phase('drag the actual board card from New to Meeting');
    await navigate('Opportunities');
    await navigate('By Stage');
    const card = app.getByRole('button', { name: new RegExp(opportunity) });
    await card.waitFor({ timeout: 60000 });
    await session.waitFor({ kind: 'network-idle', web: await app.web(), quiet: 700 }, uiTimeout);
    const destination = role('region', 'Meeting stage');
    const cardBox = await card.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
    const destinationBox = await destination.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
    const geometry = dragCoordinates(cardBox, destinationBox,
      await app.evaluate('({width:innerWidth,height:innerHeight})'));
    const { from, to } = geometry;
    const observedBoard = async () => app.evaluate(name => {
      const box = element => {
        const r = element.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      return { path: location.pathname,
      cards: Array.from(document.querySelectorAll('[data-rfd-draggable-id]')).filter(e => e.textContent?.includes(name)).map(e => ({
        id: e.getAttribute('data-rfd-draggable-id'), stage: e.closest('[role="region"]')?.getAttribute('aria-label'),
        rect: box(e), position: e.style.position, transform: e.style.transform,
      })),
      regions: Array.from(document.querySelectorAll('[role="region"]')).map(e => ({
        name: e.getAttribute('aria-label'), id: e.getAttribute('data-rfd-droppable-id'), rect: box(e),
      })),
      announcements: Array.from(document.querySelectorAll('[aria-live]')).map(e => e.textContent).filter(Boolean),
      };
    }, opportunity);
    const saveDrag = async stage => writeFile(join(output, `ui-drag-${stage}-${round}.json`),
      JSON.stringify({ geometry, observed: await observedBoard() }, null, 2), { flag: 'wx' });
    await saveDrag('before');
    // Start in the card padding, not on an editable field or nested link.
    await app.mouse.move(from.x, from.y);
    await app.mouse.down();
    await delay(500);
    await app.mouse.move(from.x + 15, from.y + 15, { steps: 3 });
    let lifted = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      if (await card.evaluate(element => element.style.position === 'fixed')) { lifted = true; break; }
      await delay(100);
    }
    assert.equal(lifted, true, 'The real pointer must lift the draggable before moving it.');
    await app.mouse.move(to.x, to.y, { steps: 25 });
    await delay(1000);
    await saveDrag('hover');
    await app.mouse.up();
    await saveDrag('released');
    await role('region', 'Meeting stage').getByRole('button', { name: new RegExp(opportunity) }).waitFor({ timeout: uiTimeout });
    await evidence('ui-board');
    } else {
      phase('resume after the recorded pointer drag; do not recreate existing records');
      await navigate('Opportunities');
      await navigate('By Stage');
      await role('region', 'Meeting stage').getByRole('button', { name: new RegExp(opportunity) }).waitFor({ timeout: uiTimeout });
    }
    await openRecord(opportunity);
    await role('heading', 'Meeting').waitFor();
    await link(`Q ${company}`).waitFor();
    await link(`Q ${person}`).waitFor();

    phase('create and fill a custom text field');
    await navigate('Settings');
    await navigate('Data model');
    await app.getByRole('link', { name: /^Companies Standard/ }).click();
    // The real list is scrollable; locator input scrolls to its Add Field button.
    await button('Add Field').click();
    await link('Text').click();
    await text('Field name').fill(fieldName);
    await button('Save').click();
    // The installed renderer retains the field-list scroll position and the
    // new field sorts below the viewport. Search through the real UI after
    // returning to the list; waiting on an offscreen link is not a save test.
    if (domInput) await text('Search a field...').fill(fieldName);
    await app.getByRole('link', { name: `${fieldName} Custom Text`, exact: true }).waitFor({ timeout: 60000 });
    } else {
      phase('resume after the observed custom TEXT field creation; earlier records, drag and field creation are not repeated');
      assert.equal(await app.evaluate('location.pathname'), '/settings/objects/companies',
        'Resume requires the observed company-field list, not an assumed page.');
      assert.equal(await app.getByRole('link', { name: `${fieldName} Custom Text`, exact: true }).count(), 1,
        'The exact previously created custom TEXT field must exist once.');
    }
    await navigate('Exit Settings');
    await navigate('Companies');
    await openRecord(company);
    await role('group', fieldName).getByRole('clickable', { name: 'Empty', exact: true }).click();
    await text(fieldName).fill('Showroom');
    await text(fieldName).press('Enter');
    await role('clickable', 'Showroom').waitFor();

    phase('import a CSV through the native file picker and map both columns');
    const csv = join(output, `companies-${round}.csv`);
    await writeFile(csv, `Company Name,Employees\n${csvNames[0]},12\n${csvNames[1]},34\n`);
    await navigate('Companies');
    for (const name of csvNames) assert.equal(await link(`Q ${name}`).count(), 0,
      'CSV target already exists; verify the prior result instead of importing again.');
    await button('Options').click();
    await role('clickable', 'Import').click();
    let selectedCsv = csv;
    if (guest) {
      selectedCsv = `/tmp/twenty-acceptance-companies-${round}.csv`;
      execFileSync('acdev', ['vm', 'push', csv, selectedCsv], { stdio: 'inherit' });
      execFileSync('acdev', ['vm', 'run', `chmod 0644 ${selectedCsv}`], { stdio: 'inherit' });
    }
    if (guest) {
      await chooseInstalledCsv({ session, path: selectedCsv,
        open: () => button('Select file').click(),
        record: async (stage, details) => {
          await writeFile(join(output, `portal-picker-${round}-${stage}.json`), JSON.stringify(details, null, 2), { flag: 'wx' });
          execFileSync('acdev', ['vm', 'screenshot', join(output, `portal-picker-${round}-${stage}.png`)], { stdio: 'inherit', timeout: 45000 });
        },
      });
    } else {
      await session.chooseFiles(selectedCsv);
      await button('Select file').click();
    }
    const dialog = role('dialog', 'Import records');
    await dialog.getByRole('clickable', { name: 'Select column...', exact: true }).click();
    await text('Search').fill('Name');
    await settle();
    // MatchColumnSelect portals its menu outside the modal. Its own observed
    // data-select-disable container plus Search input distinguish it from the
    // covered Companies table's Name header without guessing a screen point.
    const importMenu = () => domInput
      ? app.locator('[data-select-disable]').filter({ has: text('Search') })
      : app;
    await importMenu().getByRole('clickable', { name: 'Name', exact: true }).click();
    // Explicitly map both columns; automatic matching is not the acceptance.
    const employeeMapping = dialog.getByRole('clickable', { name: 'Employees', exact: true });
    if (domInput) {
      // In the pinned importer DOM the source-column label precedes the right
      // mapping control. Both have this text; neither is a second import.
      assert.equal(await employeeMapping.count(), 2);
      await employeeMapping.last().click();
    } else await employeeMapping.click();
    await text('Search').fill('Employees');
    await settle();
    await importMenu().getByRole('clickable', { name: 'Employees', exact: true }).last().click();
    assert.match(await dialog.textContent(), /Employees/);
    await evidence('ui-csv-mapping');
    await button('Next Step').click();
    await button('Confirm').waitFor();
    const preview = await dialog.textContent();
    for (const value of [...csvNames, '12', '34']) assert.ok(preview.includes(value), `CSV preview missing ${value}`);
    await evidence('ui-csv-preview');
    await writeFile(join(output, `csv-import-${round}-intent.json`), JSON.stringify({
      caseTag, round, names: csvNames, input: 'native file picker and explicit mapping',
      recordedAt: new Date().toISOString(),
    }, null, 2), { flag: 'wx', mode: 0o600 });
    await button('Confirm').click();
    await dialog.waitFor({ state: 'hidden', timeout: 60000 });
  }

  phase('reopen records and verify fields, both relationships, stage and CSV values');
  if (await link('Exit Settings').isVisible()) await navigate('Exit Settings');
  await navigate('Companies');
  for (const [index, employees] of ['12', '34'].entries()) {
    // The second-round name extends the first-round name. Match the exact
    // link, not a substring that could accidentally identify both rows.
    const row = app.getByRole('row').filter({ has: link(`Q ${csvNames[index]}`) });
    await row.waitFor({ timeout: 60000 });
    await row.getByRole('cell', { name: employees, exact: true }).waitFor();
  }
  await evidence('ui-csv-result');
  await openRecord(company);
  const companyPath = await app.evaluate('location.pathname');
  await role('clickable', 'Showroom').waitFor();
  await link(`Q ${person}`).waitFor();
  await link(`Q ${opportunity}`).waitFor();
  await evidence('ui-company');
  await navigate('People');
  await openRecord(person);
  const personPath = await app.evaluate('location.pathname');
  await link(`Q ${company}`).waitFor();
  assert.equal(await link(`Q ${company}`).evaluate(element => new URL(element.getAttribute('href'), location.href).pathname), companyPath);
  await navigate('Opportunities');
  await openRecord(opportunity);
  await role('heading', 'Meeting').waitFor();
  await link(`Q ${company}`).waitFor();
  await link(`Q ${person}`).waitFor();
  assert.equal(await link(`Q ${company}`).evaluate(element => new URL(element.getAttribute('href'), location.href).pathname), companyPath);
  assert.equal(await link(`Q ${person}`).evaluate(element => new URL(element.getAttribute('href'), location.href).pathname), personPath);
  await writeFile(join(output, `record-routes-${round}.json`), JSON.stringify({ companyPath, personPath, opportunityPath: await app.evaluate('location.pathname') }, null, 2));
  await evidence(verifyOnly ? 'ui-restored-opportunity' : 'ui-opportunity');
  if (round === 1) {
    await navigate('Settings');
    await navigate('Experience');
    const yearFirst = app.getByRole('clickable', { name: explicitYearFirst, exact: true });
    if (!verifyOnly && !await yearFirst.isVisible()) {
      await app.getByRole('clickable', { name: currentDateFormat, exact: true }).click();
      await yearFirst.click();
    }
    await yearFirst.waitFor();
    await evidence('ui-restored-settings');
    phase('explicit year-first date preference verified; lifecycle log establishes restart');
    await navigate('Exit Settings');
  }
  const consoleAfter = await session.console({ web, level: 'errors', since: consoleBefore.next });
  await writeFile(join(output, `core-${round}-console.json`), JSON.stringify(consoleAfter, null, 2));
  assert.equal(consoleAfter.entries.length, 0, 'The core workflow produced new console errors; inspect retained evidence.');
  console.log(`PASS real-window core ${caseTag ? `${caseTag} ` : ''}round ${round}${verifyOnly ? ' persisted state' : ''}${resumeAfterDrag ? ' (resumed after recorded drag)' : ''}${resumeAfterCompany ? ' (resumed after recorded company creation)' : ''}${resumeAfterField ? ' (resumed after confirmed field creation; not an uninterrupted round)' : ''}; no new console errors; ${domInput ? 'read-only DOM and official desktop-input evidence, not a system semantic-tree test' : 'semantic evidence saved'}; screenshot assertions ${screenshots ? 'enabled' : 'not run'}.`);
} catch (error) {
  await app.mouse.up().catch(() => {});
  const errors = await session.console({ web, level: 'errors', since: consoleBefore.next }).catch(() => null);
  if (errors) await writeFile(join(output, `core-${round}-failure-console.json`), JSON.stringify({
    dropped: errors.dropped, entries: errors.entries.map(e => ({ level: e.level,
      text: String(e.text ?? e.message ?? '').replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
        .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted JWT]'),
    })),
  }, null, 2)).catch(() => {});
  const network = await session.network({ web, limit: 100 }).catch(() => null);
  if (network) await writeFile(join(output, `core-${round}-failure-network-summary.json`), JSON.stringify({
    dropped: network.dropped, entries: network.entries.map(e => ({
      method: e.method, path: typeof e.url === 'string' ? new URL(e.url, 'http://acde.local').pathname : null,
      status: e.status, duration: e.duration, failed: e.failed,
    })),
  }, null, 2)).catch(() => {});
  await writeFile(join(output, `core-${round}-failure-${Date.now()}.txt`), await app.snapshot(), { flag: 'wx' }).catch(() => {});
  if (screenshots) await session.screen({ path: join(output, `core-${round}-failure.png`) }).catch(() => {});
  throw error;
} finally { await session.close(); }
