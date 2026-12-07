// Resume only the observed profile page of the existing synthetic installed
// account. No signup/activation retry, API write, DOM input or storage seed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installedDomWindow } from './os-dom-window.mjs';
import { assertAcceptanceTarget } from './target-version.mjs';

assertAcceptanceTarget({ installed: true });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const session = await Acde.attach({ session: 'vm', timeout: 120000 });
const output = resolve(process.env.QA_OUTPUT ?? '/home/tester/e050-os-onboarding');
await mkdir(output, { recursive: true, mode: 0o700 });
const credentials = JSON.parse(await readFile(join(output, 'credentials.json'), 'utf8'));
assert.match(credentials.email, /^dopame-os-[a-f0-9]+@example\.test$/);
assert.equal(JSON.parse(await readFile(join(output, 'signup-intent.json'), 'utf8')).attempted, true);
const app = installedDomWindow({ session });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const started = Date.now();
const consoleBefore = await session.console({ web: 'twenty#1', level: 'errors' });
try {
  assert.equal(await app.evaluate('location.pathname'), '/create/profile', 'Only the existing profile screen may be resumed.');
  await app.locator('input[placeholder="Tim"]').fill('QA');
  await app.locator('input[placeholder="Cook"]').fill('Installed OS');
  await writeFile(join(output, 'profile-intent.json'), JSON.stringify({ attempted: true, at: new Date().toISOString() }), { flag: 'wx', mode: 0o600 });
  await app.getByRole('button', { name: 'Continue' }).click();
  console.log('Submitted existing account profile through official native input, without replaying signup/activation.');
  const attempted = new Set();
  const end = Date.now() + 600000;
  while (Date.now() < end) {
    if (await app.getByRole('link', { name: 'Companies' }).isVisible()) break;
    for (const name of ['Continue without sync', 'Skip']) {
      const target = app.getByRole('clickable', { name });
      if (await target.isVisible()) {
        const key = `${await app.evaluate('location.pathname')}:${name}`;
        if (!attempted.has(key)) {
          attempted.add(key);
          await target.click();
          console.log(`Selected native onboarding control: ${name}.`);
        }
      }
    }
    await delay(750);
  }
  await app.getByRole('link', { name: 'Companies' }).click();
  await app.getByRole('button', { name: 'Add' }).waitFor({ timeout: 120000 });
  const transcript = await app.snapshot();
  assert.ok(transcript.includes(credentials.workspace));
  const errors = await session.console({ web: 'twenty#1', level: 'errors', since: consoleBefore.next });
  await writeFile(join(output, 'installed-profile-console.json'), JSON.stringify(errors, null, 2));
  assert.equal(errors.entries.length, 0);
  await writeFile(join(output, 'workspace-created-after-timeout.txt'), transcript, { flag: 'wx' });
  console.log(`PASS installed UI resumed profile and entered the existing workspace; zero new console errors; elapsed ${Math.round((Date.now()-started)/1000)}s. Earlier activation timeout/reload remains a failure, not a seamless-install pass.`);
} catch (error) {
  await writeFile(join(output, `profile-failure-${Date.now()}.txt`), await app.snapshot()).catch(() => {});
  throw error;
} finally { await session.close(); }
