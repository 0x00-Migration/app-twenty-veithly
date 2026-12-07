import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertAcceptanceTarget } from './target-version.mjs';

assert.notEqual(process.env.QA_SESSION, 'vm', 'This CSV driver targets paired native sessions, not installed-system acceptance.');
assertAcceptanceTarget({ installed: false });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const output = resolve(process.env.QA_OUTPUT ?? '/tmp/twenty-ui-evidence');
await mkdir(output, { recursive: true, mode: 0o700 });
const marker = join(output, 'unicode-csv-submission.json');
const names = ['QA 海港,工作室', 'QA Café 测试'];
const session = await Acde.attach({ cwd: process.cwd(), timeout: 30000 });
const app = session.window('twenty');
const role = (kind, name) => app.getByRole(kind, { name, exact: true });
const before = await session.console({ level: 'errors' });
try {
  if (await role('button', 'Close tools').isVisible()) await role('button', 'Close tools').click();
  if (await role('link', 'Exit Settings').isVisible()) await role('link', 'Exit Settings').click();
  await role('link', 'Companies').click();
  let attempted = false;
  try { attempted = JSON.parse(await readFile(marker, 'utf8')).attempted === true; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (!attempted) {
    const existing = await app.getByRole('row').filter({ hasText: names[0] }).count();
    assert.equal(existing, 0, 'A previous CSV run may already have committed; inspect it instead of importing duplicates.');
    const path = join(output, 'unicode-companies.csv');
    await writeFile(path, `Company Name,Employees\r\n"${names[0]}",56\r\n${names[1]},78\r\n`);
    await role('button', 'Options').click();
    await role('clickable', 'Import').click();
    await session.chooseFiles(path);
    await role('button', 'Select file').click();
    const dialog = role('dialog', 'Import records');
    await dialog.getByRole('clickable', { name: 'Select column...', exact: true }).click();
    await role('textbox', 'Search').fill('Name');
    await role('clickable', 'Name').click();
    await dialog.getByRole('clickable', { name: 'Employees', exact: true }).click();
    await role('textbox', 'Search').fill('Employees');
    await role('clickable', 'Employees').last().click();
    await role('button', 'Next Step').click();
    await role('button', 'Confirm').waitFor();
    const preview = await dialog.textContent();
    for (const expected of [...names, '56', '78']) assert.ok(preview.includes(expected), `CSV preview missing ${expected}`);
    await writeFile(join(output, 'unicode-csv-preview.txt'), preview);
    // Persist intent first: after an ambiguous interruption, only verify, never
    // resubmit a CSV that may already have committed.
    await writeFile(marker, JSON.stringify({ attempted: true, names }), { flag: 'wx', mode: 0o600 });
    await role('button', 'Confirm').click();
    await dialog.waitFor({ state: 'hidden', timeout: 60000 });
  }
  for (const [index, employees] of ['56', '78'].entries()) {
    const row = app.getByRole('row').filter({ hasText: names[index] });
    await row.waitFor({ timeout: 60000 });
    assert.equal(await row.count(), 1, 'CSV must create each record once.');
    assert.ok((await row.textContent()).includes(employees));
  }
  const errors = await session.console({ level: 'errors', since: before.next });
  await writeFile(join(output, 'unicode-csv-console.json'), JSON.stringify(errors, null, 2));
  assert.equal(errors.entries.length, 0, 'Unicode import produced a new console error; inspect the retained evidence.');
  await writeFile(join(output, 'unicode-csv-result.txt'), await app.snapshot());
  console.log('PASS native file-picker CSV import: quoted comma, Chinese, accent, exact two records and employee values, no new console errors.');
} finally { await session.close(); }
