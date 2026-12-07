// Acceptance preflight only. Read versions before attaching a driver, reading
// test credentials or creating records. There is deliberately no bypass flag.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const REQUIRED_RUNTIME = '1.2.3';
export const REQUIRED_BUN = '1.4.5';

export function parseToolchain(report, bun) {
  const lines = String(report).trim().split(/\r?\n/).map(line => line.trim());
  assert.equal(lines.length, 3, 'Expected CLI, SDK and paired runtime versions; an incomplete report is not acceptance evidence.');
  assert.equal(lines[0], REQUIRED_RUNTIME, 'The acceptance CLI must be exactly 1.2.3.');
  assert.equal(lines[1], 'sdk 1.2.3 (contract level 1)', 'The acceptance SDK must be exactly 1.2.3 / contract 1.');
  const runtime = /^acdev ([^ ]+) \(contract level (\d+)\): (.+)$/.exec(lines[2]);
  assert.ok(runtime, `The paired native runtime must run and report its executable path. Actual report: ${lines[2].slice(0, 1500)}`);
  assert.equal(runtime[1], REQUIRED_RUNTIME, 'A 1.2.3 CLI does not authorize a different paired runtime.');
  assert.equal(runtime[2], '1', 'The runtime contract must match the fixed SDK.');
  assert.equal(String(bun).trim(), REQUIRED_BUN, 'The pinned application/QA Bun runtime must be 1.4.5.');
  return { cli: lines[0], sdk: REQUIRED_RUNTIME, runtime: runtime[1],
    contractLevel: 1, executable: runtime[3], bun: REQUIRED_BUN };
}

// Query the installed binary AND live session binaries. Merely upgrading the
// file on disk while an older desktop remains running must not pass.
export const GUEST_VERSION_PROBE = `set -eu
printf 'PLATFORM\t%s\t%s\n' "$(uname -s)" "$(uname -m)"
printf 'INSTALLED\t%s\n' "$(acdes --version)"
printf 'BUN\t%s\n' "$(bun --version)"
for file in /proc/[0-9]*/comm; do
  IFS= read -r name < "$file" 2>/dev/null || continue
  [ "$name" = acdes ] || continue
  pid=\${file#/proc/}; pid=\${pid%/comm}
  executable=$(readlink "/proc/$pid/exe") || continue
  case "$executable" in */acdes|*/acdes\\ \\(deleted\\)) ;; *) continue ;; esac
  version=$("/proc/$pid/exe" --version)
  printf 'RUNNING\t%s\t%s\n' "$pid" "$version"
done`;

export function parseInstalledTarget(report) {
  const rows = String(report).trim().split(/\r?\n/).map(line => line.split('\t'));
  const single = kind => {
    const found = rows.filter(row => row[0] === kind);
    assert.equal(found.length, 1, `Expected one ${kind} version record.`);
    return found[0];
  };
  assert.ok(rows.every(row => ['PLATFORM', 'INSTALLED', 'BUN', 'RUNNING'].includes(row[0])), 'Unexpected target version output.');
  assert.deepEqual(single('PLATFORM'), ['PLATFORM', 'Linux', 'x86_64'], 'Installed acceptance requires the Linux x86_64 target.');
  assert.deepEqual(single('INSTALLED'), ['INSTALLED', 'acdes 1.2.3 (contract level 1)'],
    'Installed desktop is not 1.2.3. No launcher, login or business operation may run.');
  const bun = single('BUN');
  assert.equal(bun.length, 2);
  const bunVersion = /^(\d+)\.(\d+)\.(\d+)$/.exec(bun[1]);
  assert.ok(bunVersion && (Number(bunVersion[1]) > 1 ||
    (bunVersion[1] === '1' && Number(bunVersion[2]) >= 4)), 'The official SDK requires Bun 1.4 or newer. Record the installed Bun independently.');
  const running = rows.filter(row => row[0] === 'RUNNING');
  assert.ok(running.length > 0, 'No live system session was verified; installed version alone is insufficient.');
  const pids = new Set();
  for (const row of running) {
    assert.equal(row.length, 3, 'Malformed live session version.');
    assert.match(row[1], /^[1-9][0-9]*$/);
    assert.ok(!pids.has(row[1]), 'Duplicate process observation.');
    pids.add(row[1]);
    assert.equal(row[2], 'acdes 1.2.3 (contract level 1)', 'A live desktop process is not 1.2.3; restart into the correct version before acceptance.');
  }
  return { platform: 'linux', architecture: 'x64', installedRuntime: REQUIRED_RUNTIME,
    runningRuntime: REQUIRED_RUNTIME, bun: bun[1], liveProcessCount: running.length };
}

export function assertAcceptanceTarget({ installed = false, run = execFileSync } = {}) {
  const options = { encoding: 'utf8', timeout: 45000, maxBuffer: 65536,
    stdio: ['ignore', 'pipe', 'pipe'] };
  const toolchain = parseToolchain(run('acdev', ['--version'], options), run('bun', ['--version'], options));
  const target = installed
    ? parseInstalledTarget(run('acdev', ['vm', 'run', GUEST_VERSION_PROBE], options))
    : null;
  return { observedAt: new Date().toISOString(), requiredRuntime: REQUIRED_RUNTIME,
    kind: installed ? 'installed-system' : 'paired-native-toolchain', toolchain, target,
    businessOperationsPerformed: false, systemAgentApprovalVerified: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    assert.ok(process.argv.slice(2).every(arg => arg === '--installed'), 'Usage: target-version.mjs [--installed]');
    console.log(JSON.stringify(assertAcceptanceTarget({ installed: process.argv.includes('--installed') }), null, 2));
  } catch (error) {
    console.error(`Target version preflight refused: ${error.message}`);
    process.exitCode = 1;
  }
}
