// Real acdev window input only: no seeded auth, SQL writes or substituted API.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertAcceptanceTarget } from './target-version.mjs';

assertAcceptanceTarget({ installed: process.env.QA_SESSION === 'vm' });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const output = resolve(process.env.QA_OUTPUT ?? '/tmp/twenty-ui-evidence');
await mkdir(output, { recursive: true, mode: 0o700 });
const round = Number(process.env.QA_ROUND ?? 1);
assert.ok(Number.isInteger(round) && round > 0 && round <= 2);
const credentialFile = join(output, `credentials-${round}.json`);
const login = process.argv.includes('--login');
const screenshots = process.env.QA_SCREENSHOTS === '1';
const credentials = login ? JSON.parse(await readFile(credentialFile, 'utf8')) : {
  email: `dopame-ui-${round}-${randomBytes(4).toString('hex')}@example.test`,
  password: `Qa!${randomBytes(20).toString('hex')}`,
  workspace: `Star Hunter UI Round ${round}`,
};
if (!login) await writeFile(credentialFile, JSON.stringify(credentials), { flag: 'wx', mode: 0o600 });
const session = await Acde.attach({ session: process.env.QA_SESSION === 'vm' ? 'vm' : undefined, cwd: process.cwd(), timeout: 30000 });
const app = session.window(process.env.QA_APP_ID ?? 'twenty');
const button = name => app.getByRole('button', { name, exact: true });
const textbox = name => app.getByRole('textbox', { name, exact: true });

try {
  await button('Continue With Email').waitFor({ timeout: 120000 });
  // The first auth control can be visible while the initial configuration and
  // account queries are still settling. Observe their completion before the
  // first input; never retry signup or replace a failed interaction with API work.
  await session.waitFor({ kind: 'network-idle', web: await app.web(), quiet: 700 }, 90000);
  await button('Continue With Email').click();
  await textbox('Email').fill(credentials.email);
  await button('Continue').click();
  await textbox('Password').waitFor({ timeout: 30000 });
  await textbox('Password').fill(credentials.password);
  await button(login ? 'Sign in' : 'Sign up').click();
  console.log(`Submitted local ${login ? 'login' : 'signup'} through the real window.`);
  if (!login) {
    await textbox('Workspace name').waitFor({ timeout: 90000 });
    await textbox('Workspace name').fill(credentials.workspace);
    await button('Continue').click();
    await textbox('First Name').waitFor({ timeout: 90000 });
    await textbox('First Name').fill('QA');
    await textbox('Last Name').fill(`Tester ${round}`);
    await button('Continue').click();
    console.log('Workspace created and profile submitted through upstream controls.');
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
      if (await app.getByText('Continue without sync', { exact: true }).isVisible()) {
        await app.getByText('Continue without sync', { exact: true }).click();
      } else if (await app.getByText('Skip', { exact: true }).isVisible()) {
        await app.getByText('Skip', { exact: true }).click();
      } else if (await app.getByRole('link', { name: 'Companies', exact: true }).isVisible()) break;
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  const companies = app.getByRole('link', { name: 'Companies', exact: true });
  await companies.waitFor({ timeout: 90000 });
  await companies.click();
  await button('Add').waitFor({ timeout: 30000 });
  await writeFile(join(output, `onboarding-${round}.txt`), await app.snapshot());
  // The 1.2.3 single-window capture can time out; the actual composed screen works.
  try { if (screenshots) await session.screen({ path: join(output, `onboarding-${round}.png`) }); }
  catch (error) {
    await writeFile(join(output, `onboarding-${round}-capture-retry.txt`), String(error));
    await session.screen({ path: join(output, `onboarding-${round}.png`) });
  }
  console.log(`PASS real-window ${login ? 'login' : 'onboarding'} round ${round}; Companies is actionable.`);
} catch (error) {
  await writeFile(join(output, `onboarding-${round}-failure.txt`), await app.snapshot()).catch(() => {});
  if (screenshots) await session.screen({ path: join(output, `onboarding-${round}-failure.png`) }).catch(() => {});
  throw error;
} finally {
  await session.close(); // attach disconnects the driver; it does not close the app.
}
