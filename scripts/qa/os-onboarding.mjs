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

const skill = execFileSync('acdev', ['skills', 'path'], { encoding: 'utf8' }).trim();
assert.equal(execFileSync('acdev', ['--version'], { encoding: 'utf8' }).split('\n')[0], '1.2.3');
const { Acde } = await import(pathToFileURL(resolve(skill, '../../dist/driver/index.js')));
const session = await Acde.attach({ session: 'vm', timeout: 120000 });
const output = resolve(process.env.QA_OUTPUT ?? '/home/tester/twenty-os-onboarding');
await mkdir(output, { recursive: true, mode: 0o700 });
const web = process.env.QA_WEB ?? 'twenty#1';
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
        tag: element.tagName }];
    });
  })()`);
}

async function click(kind, name) {
  const points = await waitFor(async () => {
    const found = await targets(kind, name);
    return found.length ? found : null;
  }, `${kind} ${name}`);
  assert.equal(points.length, 1, `Refusing ambiguous native click: ${kind} ${name}`);
  const { x, y } = points[0];
  const result = await session.input(web, [{ type: 'move', x, y }, { type: 'down', x, y, button: 'left' }, { type: 'up', x, y, button: 'left' }]);
  assert.notEqual(result?.ok, false, `Native input was refused for ${name}`);
}

async function fill(name, value) {
  await click('textbox', name);
  const result = await session.input(web, [
    { type: 'keydown', key: 'Control' }, { type: 'keydown', key: 'a' },
    { type: 'keyup', key: 'a' }, { type: 'keyup', key: 'Control' },
    { type: 'text', text: value },
  ]);
  assert.notEqual(result?.ok, false, `Native text input was refused for ${name}`);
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
  await waitFor(async () => (await targets('button', 'Continue With Email')).length === 1, 'genuine sign-in form');
  console.log('PASS installed OS package: real services ready and genuine sign-in control rendered.');
  if (process.argv.includes('--probe')) {
    await writeFile(join(output, 'ready-page.txt'), await observe('document.body.innerText'));
  } else {
    const path = join(output, 'credentials.json');
    const login = process.argv.includes('--login');
    const credentials = login ? JSON.parse(await readFile(path, 'utf8')) : {
      email: `dopame-os-${randomBytes(4).toString('hex')}@example.test`,
      password: `Qa!${randomBytes(20).toString('hex')}`,
      workspace: 'Star Hunter Installed OS',
    };
    if (!login) await writeFile(path, JSON.stringify(credentials), { mode: 0o600, flag: 'wx' });
    await click('button', 'Continue With Email');
    await fill('Email', credentials.email);
    await click('button', 'Continue');
    await fill('Password', credentials.password);
    await writeFile(join(output, login ? 'login-intent.json' : 'signup-intent.json'), JSON.stringify({ attempted: true }), { mode: 0o600, flag: 'wx' });
    await click('button', login ? 'Sign in' : 'Sign up');
    console.log(`Submitted synthetic ${login ? 'login' : 'signup'} using real installed-OS runtime input.`);
    if (!login) {
      await fill('Workspace name', credentials.workspace);
      await click('button', 'Continue');
      await fill('First Name', 'QA');
      await fill('Last Name', 'Installed OS');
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
    await writeFile(join(output, 'workspace-created.txt'), text);
    console.log('PASS actual installed-OS UI: authenticated workspace created and Companies is actionable.');
  }
} catch (error) {
  await writeFile(join(output, 'failure-page.txt'), await observe('document.body.innerText')).catch(() => {});
  throw error;
} finally { await session.close(); }
