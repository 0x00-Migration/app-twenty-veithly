// Reuse an existing synthetic account through normal UI login. Never seed
// cookies, inspect token values or silently create a substitute account.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertAcceptanceTarget } from './target-version.mjs';

assertAcceptanceTarget({ installed: process.env.QA_SESSION === 'vm' });
const output = resolve(process.env.QA_OUTPUT ?? '/tmp/twenty-ui-evidence');
const round = Number(process.env.QA_ROUND ?? 1);
assert.ok([1, 2].includes(round));
const credentials = JSON.parse(await readFile(join(output, `credentials-${round}.json`), 'utf8'));
assert.match(credentials.email, /^dopame-ui-[12]-[a-f0-9]+@example\.test$/);
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const session = await Acde.attach({ session: process.env.QA_SESSION === 'vm' ? 'vm' : undefined, cwd: process.cwd(), timeout: 30000 });
const app = session.window('twenty');
const role = (kind, name) => app.getByRole(kind, { name, exact: true });
let needsLogin = false;
try {
  const deadline = Date.now() + 180000;
  let ready = false;
  while (Date.now() < deadline) {
    if (await role('button', 'Continue With Email').isVisible()) { needsLogin = true; ready = true; break; }
    if (await role('link', 'Companies').isVisible() || await role('link', 'Exit Settings').isVisible()) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 750));
  }
  assert.equal(ready, true, 'The genuine sign-in or CRM navigation must become available.');
  if (!needsLogin) {
    if (await role('button', 'Close tools').isVisible()) await role('button', 'Close tools').click();
    if (await role('link', 'Exit Settings').isVisible()) await role('link', 'Exit Settings').click();
    if (await app.getByText(credentials.workspace, { exact: true }).isVisible()) {
      console.log(`PASS existing authenticated QA workspace ${round} restored without re-login.`);
    } else {
      await role('link', 'Settings').click();
      await role('button', 'Logout').click();
      await role('button', 'Continue With Email').waitFor({ timeout: 60000 });
      needsLogin = true;
    }
  }
} finally { await session.close(); }
if (needsLogin) execFileSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'ui-onboarding.mjs'), '--login'], { stdio: 'inherit', timeout: 300000 });
