import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertAcceptanceTarget, GUEST_VERSION_PROBE, parseBuildToolchain, parseInstalledTarget, parseToolchain } from '../scripts/qa/target-version.mjs';
import { SYSTEM_TARGET } from '../scripts/qa/system-target.mjs';

const report = '1.2.3\nsdk 1.2.3 (contract level 1)\nacdev 1.2.3 (contract level 1): /opt/acdev/versions/1.2.3/libexec/acdev\n';
const guest = [
  'PLATFORM\tLinux\tx86_64',
  ...report.trim().replace('/opt/acdev/versions/1.2.3/libexec/acdev', SYSTEM_TARGET.pairedBinary)
    .split('\n').map(line => `TOOLCHAIN\t${line}`),
  `INSTALLED\t${SYSTEM_TARGET.systemRuntime}`, 'BUN\t1.4.4',
  `PAIRED_SHA256\t${SYSTEM_TARGET.pairedSha256}`,
  `SYSTEM_SHA256\t${SYSTEM_TARGET.systemSha256}`,
  ...SYSTEM_TARGET.packages.map(value => `PACKAGE\t${value}`),
  `RUNNING\t123\t${SYSTEM_TARGET.systemRuntime}\t${SYSTEM_TARGET.systemSha256}`,
].join('\n') + '\n';

test('acceptance requires exact CLI, SDK, paired executable version, contract and Bun', () => {
  assert.equal(parseToolchain(report, '1.4.5\n').runtime, '1.2.3');
  for (const invalid of [report.replace(/^1.2.3/, '1.2.4'), report.replace('sdk 1.2.3', 'sdk 1.1.1'),
    report.replace('acdev 1.2.3', 'acdev 1.1.1'), report.replace('acdev 1.2.3', 'acdev 1.2.3-rc1'),
    report.replaceAll('contract level 1', 'contract level 2'), '1.2.3\n']) {
    assert.throws(() => parseToolchain(invalid, '1.4.5'));
  }
  assert.throws(() => parseToolchain(report, '1.4.4'));
});

test('source builds accept the exact contest toolchain without relaxing historical acceptance', () => {
  const contest = report.replaceAll('1.2.3', '1.2.3-ces.11');
  assert.equal(parseBuildToolchain(contest, '1.4.5').runtime, '1.2.3-ces.11');
  assert.equal(parseBuildToolchain(report, '1.4.5').runtime, '1.2.3');
  for (const invalid of [contest.replaceAll('ces.11', 'ces.7'), contest.replace('sdk 1.2.3-ces.11', 'sdk 1.2.3'),
    contest.replace('acdev 1.2.3-ces.11', 'acdev 1.2.3'), contest.replaceAll('contract level 1', 'contract level 2')]) {
    assert.throws(() => parseBuildToolchain(invalid, '1.4.5'));
  }
  assert.throws(() => parseBuildToolchain(contest, '1.4.4'));
  assert.throws(() => parseToolchain(contest, '1.4.5'), /exactly 1\.2\.3/);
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
  assert.match(read('scripts/qa/start-linux.sh'), /system-target\.mjs:\/qa\/system-target\.mjs:ro/);
});

test('hosted setup verifies an immutable installer and cannot hide a failed download behind a shell pipeline', () => {
  for (const name of ['check.yml', 'installed-qa.yml']) {
    const text = readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8');
    assert.match(text, /raw\.githubusercontent\.com\/0x00-Community\/acdev\/a232e29dee61f971d0408ff337aef6436e86ed31\/scripts\/release\/install\.sh -o "\$installer"/);
    assert.match(text, /ff8ce6bfdce15f0e7d59e13e4a865ef4787f7d6b164e277680bd6582da8c6446/);
    assert.match(text, /sha256sum -c -/);
    assert.match(text, /ACDEV_DIST=https:\/\/dl\.0x00\.community\/acdev sh "\$installer" --version/);
    assert.match(text, /test -x "\$HOME\/\.acdev\/bin\/acdev"/);
    assert.doesNotMatch(text, /curl[^\n]*\|\s*sh/);
    assert.ok(text.indexOf('sha256sum -c -') < text.indexOf('ACDEV_DIST='));
  }
});

test('system identity stays independent of exact 1.2.3 SDK; qualification does not certify compatibility or a contest target', () => {
  const target = parseInstalledTarget(guest);
  assert.equal(target.guestToolchain.runtime, '1.2.3');
  assert.equal(target.runningRuntime, 'acdes 0.2.1-ces.7 (contract level 1)');
  assert.equal(target.bun, '1.4.4');
  assert.equal(target.applicationCompatibilityVerified, false);
  assert.equal(target.officialEvaluationImageConfirmed, false);
  assert.equal(target.scope, 'pinned-official-image-integration');
  assert.equal(target.sourceImageHashMeasuredByThisProbe, false,
    'Guest executable checks must not masquerade as a fresh hash of the base disk image.');
  assert.throws(() => parseInstalledTarget(guest.replaceAll('acdes 0.2.1-ces.7', 'acdes 1.2.3')),
    /differs/, 'Never relabel the system binary to make SDK and system version strings equal.');
});

test('installed check refuses old, mixed, missing and wrong-architecture sessions, even with the same contract', () => {
  for (const invalid of [guest.replaceAll('1.2.3', '1.1.1'),
    guest.replace('RUNNING\t123\tacdes 0.2.1-ces.7', 'RUNNING\t123\tacdes 1.1.1'),
    guest.replace(/RUNNING[^\n]*\n/, ''), guest.replace('x86_64', 'aarch64'), guest.replace('1.4.4', '1.3.0'),
    guest + `RUNNING\t124\tacdes 2.0.7 (contract level 1)\t${SYSTEM_TARGET.systemSha256}\n`,
    guest + `RUNNING\t123\t${SYSTEM_TARGET.systemRuntime}\t${SYSTEM_TARGET.systemSha256}\n`,
    guest.replace('TOOLCHAIN\tsdk 1.2.3', 'TOOLCHAIN\tsdk 2.0.7'),
    guest.replace('acdes 0.2.1-ces.7 (contract level 1)', 'acdes 0.2.1-ces.7 (contract level 2)')]) {
    assert.throws(() => parseInstalledTarget(invalid));
  }
});

test('version strings cannot hide changed binaries, substituted packages or absent guest SDK', () => {
  for (const invalid of [
    guest.replace(`PAIRED_SHA256\t${SYSTEM_TARGET.pairedSha256}`, `PAIRED_SHA256\t${'0'.repeat(64)}`),
    guest.replace(`SYSTEM_SHA256\t${SYSTEM_TARGET.systemSha256}`, `SYSTEM_SHA256\t${'0'.repeat(64)}`),
    guest.replace(`RUNNING\t123\t${SYSTEM_TARGET.systemRuntime}\t${SYSTEM_TARGET.systemSha256}`,
      `RUNNING\t123\t${SYSTEM_TARGET.systemRuntime}\t${'0'.repeat(64)}`),
    guest.replace('PACKAGE\tdopame 0.1.0-2', 'PACKAGE\tdopame 0.0.7-1'),
    guest + 'PACKAGE\tacdev 1.2.3-1\n', guest.replace(/^TOOLCHAIN[^\n]*\n/gm, ''),
    guest.replace(SYSTEM_TARGET.pairedBinary, '/tmp/renamed-runtime'),
  ]) assert.throws(() => parseInstalledTarget(invalid));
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
  assert.throws(() => assertAcceptanceTarget({ installed: true, run }), /exactly 1.2.3/);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(call => call.args[0] === '--version' || call.args[0] === 'vm'));
  assert.doesNotMatch(GUEST_VERSION_PROBE, /credentials|settings\.json|login|pacman -[SUyR]|rm |sudo|systemctl/);
  assert.match(GUEST_VERSION_PROBE, /pacman -Q/);
  assert.match(GUEST_VERSION_PROBE, /\/proc\/\$pid\/exe/);
  assert.match(GUEST_VERSION_PROBE, /IFS= read -r name/);
  assert.match(GUEST_VERSION_PROBE, /if \[ "\$live_identity" = "\$system_identity" \]/,
    'Only verified identical mapped executables can reuse the same-probe hash/version.');
  assert.match(GUEST_VERSION_PROBE, /\[ "\$live_identity" = "\$\(stat -Lc '%d:%i' "\/proc\/\$pid\/exe"\)" \] \|\| exit 1/,
    'A process that changes its executable during observation must fail, not reuse an old identity.');
  assert.doesNotMatch(GUEST_VERSION_PROBE, /name=\$\(cat/,
    'Read process names with the shell builtin rather than spawning a process for every PID under software emulation.');
});

test('preflight records the real guest SDK and system without misreporting installed acdes as 1.2.3', () => {
  const run = (program, args) => program === 'bun' ? '1.4.5' : args[0] === '--version' ? report : guest;
  const result = assertAcceptanceTarget({ installed: true, run });
  assert.equal(result.requiredRuntime, '1.2.3');
  assert.equal(result.target.guestToolchain.sdk, '1.2.3');
  assert.equal(result.target.runningRuntime, SYSTEM_TARGET.systemRuntime);
  assert.equal(result.businessOperationsPerformed, false);
  assert.equal(result.systemAgentApprovalVerified, false);
});

test('version guard runs before session attachment or native-action dispatch', () => {
  for (const name of ['os-launcher', 'os-onboarding', 'os-continue-profile', 'os-lifecycle', 'ui-onboarding', 'ui-core',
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
