// Installed-OS compatibility test. Some old system managers expose an app's
// page but not its cross-process semantic tree. Observe its DOM read-only and
// send real runtime input; never call element.click(), write form values,
// seed storage, call a business API, or substitute a browser.
// This test is not evidence that the system agent can use the semantic tree.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installedInput } from './os-native-input.mjs';
import { assertAcceptanceTarget } from './target-version.mjs';

assertAcceptanceTarget({ installed: true });
const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const session = await Acde.attach({ session: 'vm', timeout: 120000 });
const output = resolve(process.env.QA_OUTPUT ?? '/home/tester/twenty-os-onboarding');
await mkdir(output, { recursive: true, mode: 0o700 });
const web = process.env.QA_WEB ?? 'twenty#1';
const sendInput = process.env.QA_INPUT_SURFACE === 'desktop'
  ? installedInput({ session, web })
  : events => session.input(web, events);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
// Retry only read-only inspection when the old guest's debug RPC times out
// while loading a large page. Native input and business writes are never
// retried. A consistently unresponsive page remains a failing test.
const observe = async source => {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return await session.evaluate(web, source); }
    catch (error) {
      if (attempt === 2 || !/timed out:.*did not answer "eval"/s.test(String(error))) throw error;
      console.log(`Read-only page inspection timed out; retained attempt ${attempt + 1}, no business action repeated.`);
      await delay(1500);
    }
  }
};

async function waitFor(read, label, timeout = 180000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    last = await read();
    if (last) return last;
    await delay(500);
  }
  throw new Error(`Timed out waiting for ${label}; no business action was retried.`);
}

async function targets(kind, name) {
  const selectors = { button: 'button,[role="button"],input[type="submit"]',
    textbox: 'input:not([type="hidden"]),textarea', link: 'a[href]', text: 'body *' };
  assert.ok(selectors[kind]);
  return observe(`(() => {
    const normalize = value => String(value ?? '').replace(/\\s+/g, ' ').trim().toLowerCase();
    const wanted = normalize(${JSON.stringify(name)});
    return Array.from(document.querySelectorAll(${JSON.stringify(selectors[kind])})).flatMap(element => {
      if (['SCRIPT','STYLE'].includes(element.tagName)) return [];
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) return [];
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return [];
      }
      const labels = Array.from(element.labels ?? []).map(label => label.textContent);
      const names = [element.getAttribute('aria-label'), element.getAttribute('placeholder'), ...labels, element.innerText];
      if (!names.some(value => normalize(value) === wanted)) return [];
      if (${JSON.stringify(kind)} === 'text' && Array.from(element.children).some(child => normalize(child.innerText) === wanted)) return [];
      return [{ x: Math.max(0, rect.left) + Math.min(rect.width, innerWidth - Math.max(0, rect.left))/2,
        y: Math.max(0, rect.top) + Math.min(rect.height, innerHeight - Math.max(0, rect.top))/2,
        tag: element.tagName, disabled: Boolean(element.disabled || element.getAttribute('aria-disabled') === 'true') }];
    });
  })()`);
}

async function click(kind, name) {
  let previous;
  const points = await waitFor(async () => {
    const found = await targets(kind, name);
    assert.ok(found.length <= 1, `Refusing ambiguous native click: ${kind} ${name}`);
    const stable = found.length === 1 && !found[0].disabled && previous?.length === 1 &&
      Math.abs(found[0].x - previous[0].x) < 1 && Math.abs(found[0].y - previous[0].y) < 1;
    previous = found;
    return stable ? found : null;
  }, `${kind} ${name}`);
  assert.equal(points.length, 1, `Refusing ambiguous native click: ${kind} ${name}`);
  const { x, y } = points[0];
  const result = await sendInput([{ type: 'move', x, y }, { type: 'down', x, y, button: 'left' }, { type: 'up', x, y, button: 'left' }]);
  assert.notEqual(result?.ok, false, `Native input was refused for ${name}`);
}

async function fill(name, value) {
  console.log(`Focusing the actual ${name} input.`);
  const isFocused = () => observe(`(() => { const e=document.activeElement; const n=x=>String(x??'').replace(/\\s+/g,' ').trim().toLowerCase(); return ['INPUT','TEXTAREA'].includes(e?.tagName) && [e.placeholder,e.getAttribute('aria-label'),...Array.from(e.labels??[]).map(x=>x.textContent)].some(x=>n(x)===n(${JSON.stringify(name)})); })()`);
  for (let attempt = 0; attempt < 2 && !(await isFocused()); attempt++) {
    // Only focus is retried, and only after observing that it did not change.
    // Neither text entry, submit, workspace creation nor any mutation is replayed.
    await click('textbox', name);
    try { await waitFor(isFocused, `focused ${name} input`, 5000); }
    catch (error) { if (attempt === 1) throw error; console.log(`Observed missing ${name} focus; refreshing its geometry before one focus-only retry.`); }
  }
  assert.equal(await isFocused(), true, `Refusing text input without the exact ${name} control focused.`);
  const result = await sendInput([
    { type: 'keydown', key: 'Control' }, { type: 'keydown', key: 'a' },
    { type: 'keyup', key: 'a' }, { type: 'keyup', key: 'Control' },
    { type: 'text', text: value },
  ]);
  assert.notEqual(result?.ok, false, `Native text input was refused for ${name}`);
  await waitFor(() => observe(`document.activeElement?.value === ${JSON.stringify(value)}`), `native ${name} value reflected`);
  console.log(`Verified native text entry in ${name}; value not logged.`);
}

try {
  let lastState;
  await waitFor(async () => {
    const state = await observe('fetch("/__dopame/status").then(response => response.json())');
    const summary = `${state.phase}: ${state.detail}`;
    if (summary !== lastState) { console.log(`Installed startup ${summary}`); lastState = summary; }
    if (state.phase === 'failed') throw new Error('Installed application reports failed startup.');
    return state.phase === 'ready';
  }, 'installed services ready', 650000);
  await waitFor(async () => (await targets('button', 'Continue With Email')).length === 1 ||
    (await targets('textbox', 'Email')).length === 1, 'genuine sign-in form');
  console.log('PASS installed OS package: real services ready and genuine sign-in control rendered.');
  if (process.argv.includes('--probe')) {
    await writeFile(join(output, 'ready-page.txt'), await observe('document.body.innerText'));
  } else {
    const path = join(output, 'credentials.json');
    const login = process.argv.includes('--login');
    const reuse = process.argv.includes('--reuse-credentials');
    const credentials = login || reuse ? JSON.parse(await readFile(path, 'utf8')) : {
      email: `dopame-os-${randomBytes(4).toString('hex')}@example.test`,
      password: `Qa!${randomBytes(20).toString('hex')}`,
      workspace: 'Star Hunter Installed OS',
    };
    assert.match(credentials.email, /^dopame-os-[a-f0-9]+@example\.test$/, 'Only the isolated synthetic OS account is permitted.');
    assert.ok(typeof credentials.password === 'string' && credentials.password.length >= 24);
    if (!login && !reuse) await writeFile(path, JSON.stringify(credentials), { mode: 0o600, flag: 'wx' });
    if (!login) {
      try { await readFile(join(output, 'signup-intent.json')); throw new Error('A signup was previously attempted; inspect its outcome before continuing.'); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if ((await targets('button', 'Continue With Email')).length === 1) await click('button', 'Continue With Email');
    if ((await targets('textbox', 'Password')).length === 1) {
      assert.equal(await observe(`document.querySelector('input[placeholder="Email"]')?.value === ${JSON.stringify(credentials.email)}`), true,
        'Existing password screen belongs to a different email; nothing submitted.');
      console.log('Resuming the observed password screen for the verified synthetic test email; credentials are not logged.');
    } else {
      await fill('Email', credentials.email);
      await click('button', 'Continue');
    }
    await fill('Password', credentials.password);
    await writeFile(join(output, login ? 'login-intent.json' : 'signup-intent.json'), JSON.stringify({ attempted: true }), { mode: 0o600, flag: 'wx' });
    await click('button', login ? 'Sign in' : 'Sign up');
    console.log(`Submitted synthetic ${login ? 'login' : 'signup'} using real installed-OS runtime input.`);
    if (!login) {
      await fill('Workspace name', credentials.workspace);
      await click('button', 'Continue');
      let lastProgressAt = 0;
      await waitFor(async () => {
        const state = await observe('({path:location.pathname,status:document.querySelector("[role=status]")?.textContent,alert:document.querySelector("[role=alert]")?.textContent})');
        if (state.path === '/create/profile') return true;
        if (state.alert?.includes('Workspace creation has not been confirmed')) throw new Error('The application reached its bounded activation failure state; no mutation repeated.');
        if (state.status && Date.now() - lastProgressAt > 15000) { console.log(`Installed activation feedback: ${state.status}`); lastProgressAt = Date.now(); }
        return false;
      }, 'confirmed workspace and real profile screen', 650000);
      // These are the actual pinned upstream input placeholders. The old
      // renderer's DOM does not always associate its visual First/Last labels.
      await fill('Tim', 'QA');
      await fill('Cook', 'Installed OS');
      await click('button', 'Continue');
      const deadline = Date.now() + 240000;
      while (Date.now() < deadline) {
        if ((await targets('link', 'Companies')).length === 1) break;
        if ((await targets('text', 'Continue without sync')).length === 1) await click('text', 'Continue without sync');
        else if ((await targets('text', 'Skip')).length === 1) await click('text', 'Skip');
        await delay(750);
      }
    }
    await click('link', 'Companies');
    await waitFor(async () => (await targets('button', 'Add')).length === 1, 'actionable Companies view');
    const text = await observe('document.body.innerText');
    assert.ok(text.includes(credentials.workspace), 'The real workspace name must be visible.');
    await writeFile(join(output, login ? 'workspace-restored.txt' : 'workspace-created.txt'), text);
    console.log(`PASS actual installed-OS UI: authenticated workspace ${login ? 'restored' : 'created'} and Companies is actionable.`);
  }
} catch (error) {
  await writeFile(join(output, `failure-page-${Date.now()}.txt`), await observe('document.body.innerText'), { flag: 'wx' }).catch(() => {});
  throw error;
} finally { await session.close(); }
