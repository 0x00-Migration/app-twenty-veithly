// Installed QA uses the real portal window. The host-window chooseFiles test
// shortcut is intentionally not used, and no File/DOM value is injected.
import assert from 'node:assert/strict';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
export function newFilePicker(before, windows) {
  const known = new Set(before.map(window => window.ref));
  const added = windows.filter(window => !known.has(window.ref) && !window.hidden);
  assert.ok(added.length <= 1, 'More than one new window appeared; no input sent.');
  if (!added.length) return null;
  const picker = added[0];
  if (!picker.title || !picker.focus) return null; // Wait for native window publication/focus.
  assert.match(picker.title ?? '', /open|choose|select|打开|选择|选取/i,
    'The new window is not an observed file chooser.');
  assert.match(picker.ref, /^w[0-9]+$/);
  return picker;
}

export async function chooseInstalledCsv({ session, path, open, record,
  sleep = delay, now = Date.now, timeoutMs = 30000 }) {
  assert.ok(session.guest, 'This helper is for the installed system only.');
  assert.match(path, /^\/tmp\/twenty-acceptance-companies-[12]\.csv$/);
  assert.ok(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 60000);
  const before = await session.windows();
  await open(); // Actual Select file click, exactly once.
  const deadline = now() + timeoutMs;
  let picker;
  do {
    picker = newFilePicker(before, await session.windows());
    if (picker) break;
    await sleep(200);
  } while (now() < deadline);
  assert.ok(picker, 'The actual portal file chooser did not appear.');
  await record?.('opened', { before, picker, path });
  const input = async events => {
    const focused = (await session.windows()).filter(window => window.focus && !window.hidden);
    assert.equal(focused.length, 1, 'Focus is ambiguous; no file-picker input sent.');
    assert.equal(focused[0].ref, picker.ref, 'File-picker focus changed; no input sent.');
    assert.notEqual((await session.input('desktop', events))?.ok, false);
  };
  // GTK's real location entry is opened by Ctrl+L. Type the test file path
  // through native input, then accept once; no pre-answered portal request.
  await input([{ type: 'keydown', key: 'Control' }, { type: 'keydown', key: 'l' },
    { type: 'keyup', key: 'l' }, { type: 'keyup', key: 'Control' }]);
  await sleep(300);
  await input([{ type: 'text', text: path }]);
  await sleep(300);
  await record?.('path-entered', { picker, path });
  await input([{ type: 'keydown', key: 'Enter' }, { type: 'keyup', key: 'Enter' }]);
  const closedBy = now() + timeoutMs;
  do {
    if (!(await session.windows()).some(window => window.ref === picker.ref && !window.hidden)) {
      await record?.('closed', { picker, path });
      return;
    }
    await sleep(200);
  } while (now() < closedBy);
  throw new Error('The file chooser did not close after one acceptance; no input replayed.');
}
