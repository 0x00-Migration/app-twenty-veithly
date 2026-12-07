import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseInstalledCsv, newFilePicker } from '../scripts/qa/os-file-picker.mjs';

const app = { ref: 'w42', title: 'Companies', app: 'twenty', hidden: false, focus: true };
const picker = { ref: 'w43', title: 'Open File', kind: 'native', hidden: false, focus: true };
test('installed picker requires one newly observed, focused file window', () => {
  assert.equal(newFilePicker([app], [app]), null);
  assert.equal(newFilePicker([app], [{ ...app, focus: false }, picker]), picker);
  assert.throws(() => newFilePicker([app], [picker, { ...picker, ref: 'w44' }]));
  assert.throws(() => newFilePicker([app], [{ ...picker, title: 'Terminal' }]));
  assert.equal(newFilePicker([app], [{ ...picker, focus: false }]), null);
});
test('installed CSV selection sends real native input once and never pre-answers a portal', async () => {
  let opened = false, closed = false, time = 0; const calls = [], receipts = [];
  const session = { guest: true,
    windows: async () => !opened || closed ? [app] : [{ ...app, focus: false }, picker],
    input: async (web, events) => { calls.push({ web, events }); if (events.some(e => e.key === 'Enter')) closed = true; return { ok: true }; },
  };
  await chooseInstalledCsv({ session, path: '/tmp/twenty-acceptance-companies-1.csv',
    open: async () => { assert.equal(opened, false); opened = true; },
    record: async stage => receipts.push(stage), now: () => time, sleep: async ms => { time += ms; } });
  assert.equal(calls.length, 3);
  assert.ok(calls.every(call => call.web === 'desktop'));
  assert.equal(calls.filter(call => call.events.some(e => e.type === 'text')).length, 1);
  assert.deepEqual(receipts, ['opened', 'path-entered', 'closed']);
});
test('unexpected paths, focus changes and an unclosed portal fail without input replay', async () => {
  let count = 0, opened = false, time = 0;
  const session = { guest: true, windows: async () => opened ? [{ ...app, focus: false }, picker] : [app],
    input: async () => { count++; return { ok: true }; } };
  const opts = { session, path: '/tmp/twenty-acceptance-companies-1.csv', open: async () => { opened = true; },
    now: () => time, sleep: async ms => { time += ms; }, timeoutMs: 1000 };
  await assert.rejects(() => chooseInstalledCsv({ ...opts, path: '/etc/passwd' }));
  assert.equal(count, 0);
  await assert.rejects(() => chooseInstalledCsv(opts), /did not close/);
  assert.equal(count, 3, 'No keys or file selection may be replayed.');
  opened = false; count = 0; time = 0;
  await assert.rejects(() => chooseInstalledCsv({ ...opts,
    record: async stage => { if (stage === 'opened') session.windows = async () => [app]; },
  }), /focus changed/);
  assert.equal(count, 0);
});
