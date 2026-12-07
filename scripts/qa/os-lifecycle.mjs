// Installed-system lifecycle only. No API/SQL business writes or seeded auth.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, chmod, mkdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertAcceptanceTarget } from './target-version.mjs';

assertAcceptanceTarget({ installed: true });
const mode = process.argv[2];
assert.ok(['close', 'restore', 'fullscreen'].includes(mode));
assert.ok(process.env.QA_OUTPUT);
const output = resolve(process.env.QA_OUTPUT);
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const session = await Acde.attach({ session: 'vm', timeout: 120000 });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let login = false;
try {
  const visible = async () => (await session.windows()).filter(w => w.app === 'twenty' && !w.hidden);
  if (mode === 'close') {
    const windows = await visible();
    assert.equal(windows.length, 1, 'One actual application window must be open before the lifecycle test.');
    assert.notEqual((await session.act(windows[0].ref, 'close'))?.ok, false);
    const until = Date.now() + 120000;
    while ((await visible()).length && Date.now() < until) await delay(500);
    assert.equal((await visible()).length, 0, 'The installed window did not close.');
    execFileSync('acdev', ['vm', 'run', `set -eu
for attempt in $(seq 1 60); do
  if ! ps -C bun -o args= | grep -E '/packages/twenty/backend/server[.]js( |$)' >/dev/null; then
    echo 'PASS installed Twenty supervisor/server/worker processes are gone.'; exit 0
  fi
  sleep 1
done
echo 'Twenty backend processes still running.' >&2; exit 1`], { stdio: 'inherit', timeout: 90000 });
    console.log('PASS installed application closed through the normal window control.');
  } else if (mode === 'fullscreen') {
    const windows = await visible(); assert.equal(windows.length, 1);
    if (windows[0].state !== 'fullscreen') assert.notEqual((await session.act(windows[0].ref, 'fullscreen'))?.ok, false);
    const until = Date.now() + 15000;
    let settled = false;
    while (Date.now() < until) {
      const w = (await visible())[0];
      const v = await session.evaluate('twenty#1', '({width:innerWidth,height:innerHeight})');
      if (w?.state === 'fullscreen' && v.width === w.rect[2] && v.height === w.rect[3]) {
        settled = true; break;
      }
      await delay(500);
    }
    assert.equal(settled, true, 'Actual fullscreen geometry did not settle.');
    console.log('PASS actual fullscreen app geometry settled.');
  } else {
    const credentials = JSON.parse(await readFile(join(output, 'credentials.json'), 'utf8'));
    assert.match(credentials.email, /^dopame-os-[a-f0-9]+@example\.test$/);
    const until = Date.now() + 650000;
    let observed = false;
    while (Date.now() < until) {
      const view = await session.evaluate('twenty#1', '({path:location.pathname,text:document.body?.innerText??""})');
      if (view.text.includes('本地服务启动失败')) throw new Error('Installed application startup failed after restart.');
      if (view.text.includes(credentials.workspace) && /Companies|Exit Settings/.test(view.text)) {
        console.log('PASS same installed workspace restored through persisted UI session.'); observed = true; break;
      }
      if (view.path === '/welcome' && view.text.includes('Continue With Email')) { login = true; observed = true; break; }
      await delay(750);
    }
    assert.equal(observed, true, 'No genuine CRM or sign-in page became available after restart.');
  }
} finally { await session.close(); }
if (login) {
  const phase = process.env.QA_RESTART_PHASE;
  assert.match(phase ?? '', /^(round2|final)$/);
  const destination = join(output, `restore-${phase}`);
  await mkdir(destination, { mode: 0o700 });
  await copyFile(join(output, 'credentials.json'), join(destination, 'credentials.json'));
  await chmod(join(destination, 'credentials.json'), 0o600);
  execFileSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'os-onboarding.mjs'), '--login'], {
    stdio: 'inherit', timeout: 900000, env: { ...process.env, QA_OUTPUT: destination },
  });
}
