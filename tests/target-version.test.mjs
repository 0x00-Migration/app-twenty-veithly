import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertAcceptanceTarget, GUEST_VERSION_PROBE, parseInstalledTarget, parseToolchain } from '../scripts/qa/target-version.mjs';

const report = '1.2.3\nsdk 1.2.3 (contract level 1)\nacdev 1.2.3 (contract level 1): /opt/acdev/versions/1.2.3/libexec/acdev\n';
const guest = 'PLATFORM\tLinux\tx86_64\nINSTALLED\tacdes 1.2.3 (contract level 1)\nBUN\t1.4.5\nRUNNING\t123\tacdes 1.2.3 (contract level 1)\n';

test('acceptance requires exact CLI, SDK, paired executable version, contract and Bun', () => {
  assert.equal(parseToolchain(report, '1.4.5\n').runtime, '1.2.3');
  for (const invalid of [report.replace(/^1.2.3/, '1.2.4'), report.replace('sdk 1.2.3', 'sdk 1.1.1'),
    report.replace('acdev 1.2.3', 'acdev 1.1.1'), report.replace('acdev 1.2.3', 'acdev 1.2.3-rc1'),
    report.replaceAll('contract level 1', 'contract level 2'), '1.2.3\n']) {
    assert.throws(() => parseToolchain(invalid, '1.4.5'));
  }
  assert.throws(() => parseToolchain(report, '1.4.4'));
});

test('an installed but unloadable native runtime remains refused with its loader diagnostic', () => {
  const broken = '1.2.3\nsdk 1.2.3 (contract level 1)\n' +
    'acdev runtime does not run (it exited with code 127: error while loading shared libraries: libgstvideo-1.0.so.0: cannot open shared object file): /opt/acdev/libexec/acdev\n';
  assert.throws(() => parseToolchain(broken, '1.4.5'), /must run.*libgstvideo-1\.0\.so\.0/);
});

test('source lock, shipped SDK types and CI keep the explicit stable version', () => {
  const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.equal(JSON.parse(read('upstream.lock.json')).acdev, '1.2.3');
  assert.equal(JSON.parse(read('.acde-sdk/package.json')).version, '1.2.3');
  assert.equal(JSON.parse(read('package.json')).packageManager, 'bun@1.4.5');
  assert.match(read('.github/workflows/check.yml'), /ACDEV_VERSION: 1\.2\.3\n/);
  assert.match(read('.github/workflows/check.yml'), /run: node scripts\/qa\/target-version\.mjs/);
  const workflow = read('.github/workflows/check.yml');
  assert.ok(workflow.indexOf('libgstreamer-plugins-base1.0-0') < workflow.indexOf('run: acdev --version'),
    'The build runner must have the real runtime loader prerequisites before version qualification.');
  assert.match(read('scripts/qa/start-linux.sh'), /bun \/qa\/target-version\.mjs/);
});

test('installed version check refuses old, mixed, missing or wrong-architecture live sessions', () => {
  assert.equal(parseInstalledTarget(guest).runningRuntime, '1.2.3');
  assert.equal(parseInstalledTarget(guest.replace('1.4.5', '1.4.4')).bun, '1.4.4', 'Record an independently versioned supported OS Bun without relabelling it.');
  for (const invalid of [guest.replaceAll('1.2.3', '1.1.1'), guest.replace('RUNNING\t123\tacdes 1.2.3', 'RUNNING\t123\tacdes 1.1.1'),
    guest.replace(/RUNNING[^\n]*\n/, ''), guest.replace('x86_64', 'aarch64'), guest.replace('1.4.5', '1.3.0'),
    guest + 'RUNNING\t124\tacdes 2.0.7 (contract level 1)\n', guest + 'RUNNING\t123\tacdes 1.2.3 (contract level 1)\n']) {
    assert.throws(() => parseInstalledTarget(invalid));
  }
});

test('preflight is bounded and read-only, and cannot fall back to a legacy target', () => {
  const calls = [];
  const run = (program, args, options) => {
    calls.push({ program, args }); assert.equal(options.timeout, 45000);
    if (program === 'bun') return '1.4.5';
    if (args[0] === '--version') return report;
    assert.deepEqual(args, ['vm', 'run', GUEST_VERSION_PROBE]);
    return guest.replaceAll('1.2.3', '1.1.1');
  };
  assert.throws(() => assertAcceptanceTarget({ installed: true, run }), /not 1.2.3/);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(call => call.args[0] === '--version' || call.args[0] === 'vm'));
  assert.doesNotMatch(GUEST_VERSION_PROBE, /credentials|settings\.json|login|pacman|rm |sudo|systemctl/);
  assert.match(GUEST_VERSION_PROBE, /\/proc\/\$pid\/exe/);
  assert.match(GUEST_VERSION_PROBE, /IFS= read -r name/);
  assert.doesNotMatch(GUEST_VERSION_PROBE, /name=\$\(cat/,
    'Read process names with the shell builtin rather than spawning a process for every PID under software emulation.');
});

test('version guard runs before session attachment or native-action dispatch', () => {
  for (const name of ['os-launcher', 'os-onboarding', 'os-continue-profile', 'ui-onboarding', 'ui-core',
    'ui-ensure-login', 'ui-logout', 'ui-tools', 'ui-unicode-csv', 'native-actions', 'prepare-tool-fixtures']) {
    const text = readFileSync(new URL(`../scripts/qa/${name}.mjs`, import.meta.url), 'utf8');
    const guard = text.indexOf('assertAcceptanceTarget({');
    assert.ok(guard > 0, `${name} has no mandatory version preflight`);
    const attach = text.indexOf('Acde.attach(');
    if (attach !== -1) assert.ok(guard < attach, `${name} attaches before checking its target`);
    const credentials = text.indexOf('const credentials =');
    if (credentials !== -1) assert.ok(guard < credentials, `${name} reads login credentials before checking its target`);
  }
});
