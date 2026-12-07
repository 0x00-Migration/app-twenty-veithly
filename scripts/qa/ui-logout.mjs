// Normal visible logout; no cookie clearing or authentication-state injection.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertAcceptanceTarget } from './target-version.mjs';
assertAcceptanceTarget({ installed: process.env.QA_SESSION === 'vm' });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const session = await Acde.attach({ session: process.env.QA_SESSION === 'vm' ? 'vm' : undefined, cwd: process.cwd(), timeout: 30000 });
const app = session.window('twenty');
const role = (kind, name) => app.getByRole(kind, { name, exact: true });
try {
  if (!await role('button', 'Continue With Email').isVisible()) {
    if (await role('button', 'Close tools').isVisible()) await role('button', 'Close tools').click();
    if (!await role('link', 'Exit Settings').isVisible()) await role('link', 'Settings').click();
    await role('button', 'Logout').click();
    await role('button', 'Continue With Email').waitFor({ timeout: 60000 });
  }
  console.log('PASS normal UI logout returned to the genuine account form.');
} finally { await session.close(); }
