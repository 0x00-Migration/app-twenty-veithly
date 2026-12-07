// Exercise the installed application through the actual Dopame OS launcher.
// This does not use `acdev open` or start a development application session.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertAcceptanceTarget } from './target-version.mjs';

assertAcceptanceTarget({ installed: true });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const output = resolve(process.env.QA_OUTPUT ?? '/home/tester/twenty-os-evidence');
await mkdir(output, { recursive: true, mode: 0o700 });
const session = await Acde.attach({ session: 'vm', timeout: 120000 });
try {
  const desktop = session.desktop;
  await writeFile(join(output, 'desktop-before-launch.txt'), await desktop.snapshot());
  const launcher = desktop.getByRole('button', { name: '应用', exact: true });
  const appEntry = desktop.getByRole('button', { name: 'Twenty CRM', exact: true });
  // A timed-out input RPC can still have opened the application grid. Inspect
  // its real state before toggling it; do not undo an already completed step.
  if (!(await appEntry.isVisible())) {
    await launcher.waitFor({ timeout: 120000 });
    console.log('Opening the actual application grid.');
    await launcher.click();
  }
  await writeFile(join(output, 'launcher-open.txt'), await desktop.snapshot());
  await appEntry.waitFor({ timeout: 120000 });
  console.log('Selecting the installed Twenty CRM entry from the actual grid.');
  await appEntry.click();
  const app = session.window('twenty');
  await app.waitFor({ timeout: 120000 });
  await writeFile(join(output, 'twenty-first-launch.txt'), await app.snapshot());
  console.log('PASS actual Dopame OS launcher selected Twenty CRM and opened its installed application window.');
} catch (error) {
  await writeFile(join(output, 'launcher-error.txt'), String(error));
  throw error;
} finally { await session.close(); }
