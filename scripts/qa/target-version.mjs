// Acceptance preflight only. Read versions before attaching a driver, reading
// test credentials or creating records. There is deliberately no bypass flag.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SYSTEM_TARGET } from './system-target.mjs';

export const REQUIRED_RUNTIME = '1.2.3';
export const REQUIRED_BUN = '1.4.5';
const CONTEST_BUILD_RUNTIME = '1.2.3-ces.11';
const probeOptions = { encoding: 'utf8', timeout: 45000, maxBuffer: 65536,
  stdio: ['ignore', 'pipe', 'pipe'] };

export function parseAcdevReport(report, version = REQUIRED_RUNTIME) {
  const lines = String(report).trim().split(/\r?\n/).map(line => line.trim());
  assert.equal(lines.length, 3, 'Expected CLI, SDK and paired runtime versions; an incomplete report is not acceptance evidence.');
  assert.equal(lines[0], version, `The CLI must be exactly ${version}.`);
  assert.equal(lines[1], `sdk ${version} (contract level 1)`, `The SDK must be exactly ${version} / contract 1.`);
  const runtime = /^acdev ([^ ]+) \(contract level (\d+)\): (.+)$/.exec(lines[2]);
  assert.ok(runtime, `The paired native runtime must run and report its executable path. Actual report: ${lines[2].slice(0, 1500)}`);
  assert.equal(runtime[1], version, 'The paired runtime must match the CLI and SDK version.');
  assert.equal(runtime[2], '1', 'The runtime contract must match the fixed SDK.');
  return { cli: lines[0], sdk: version, runtime: runtime[1],
    contractLevel: 1, executable: runtime[3] };
}

export function parseToolchain(report, bun, version = REQUIRED_RUNTIME) {
  const toolchain = parseAcdevReport(report, version);
  assert.equal(String(bun).trim(), REQUIRED_BUN, 'The pinned application/QA Bun runtime must be 1.4.5.');
  return { ...toolchain, bun: REQUIRED_BUN };
}

export function parseBuildToolchain(report, bun) {
  const version = String(report).trim().split(/\r?\n/, 1)[0].trim();
  assert.ok([REQUIRED_RUNTIME, CONTEST_BUILD_RUNTIME].includes(version),
    `Use acdev ${REQUIRED_RUNTIME} or the contest build ${CONTEST_BUILD_RUNTIME}.`);
  return parseToolchain(report, bun, version);
}

// Query the installed binary AND live session binaries. Merely upgrading the
// file on disk while an older desktop remains running must not pass.
export const GUEST_VERSION_PROBE = `set -eu
printf 'PLATFORM\t%s\t%s\n' "$(uname -s)" "$(uname -m)"
acdev --version | while IFS= read -r line; do printf 'TOOLCHAIN\t%s\n' "$line"; done
system_identity=$(stat -Lc '%d:%i' '${SYSTEM_TARGET.systemBinary}')
system_version=$(acdes --version)
system_digest=$(sha256sum '${SYSTEM_TARGET.systemBinary}' | cut -d ' ' -f 1)
[ "$system_identity" = "$(stat -Lc '%d:%i' '${SYSTEM_TARGET.systemBinary}')" ] || exit 1
printf 'INSTALLED\t%s\n' "$system_version"
printf 'BUN\t%s\n' "$(bun --version)"
printf 'PAIRED_SHA256\t%s\n' "$(sha256sum '${SYSTEM_TARGET.pairedBinary}' | cut -d ' ' -f 1)"
printf 'SYSTEM_SHA256\t%s\n' "$system_digest"
for package in acdev acdes dopame; do printf 'PACKAGE\t%s\n' "$(pacman -Q "$package" 2>/dev/null)"; done
for file in /proc/[0-9]*/comm; do
  IFS= read -r name < "$file" 2>/dev/null || continue
  [ "$name" = acdes ] || continue
  pid=\${file#/proc/}; pid=\${pid%/comm}
  executable=$(readlink "/proc/$pid/exe") || continue
  case "$executable" in */acdes|*/acdes\\ \\(deleted\\)) ;; *) continue ;; esac
  live_identity=$(stat -Lc '%d:%i' "/proc/$pid/exe")
  # Same device/inode means the actual mapped executable is the very file just
  # hashed. Do not rehash/relaunch it for each process under CPU emulation.
  # Replaced/deleted binaries have a different identity and are checked afresh.
  if [ "$live_identity" = "$system_identity" ]; then
    version=$system_version
    digest=$system_digest
  else
    version=$("/proc/$pid/exe" --version)
    digest=$(sha256sum "/proc/$pid/exe" | cut -d ' ' -f 1)
  fi
  [ "$live_identity" = "$(stat -Lc '%d:%i' "/proc/$pid/exe")" ] || exit 1
  printf 'RUNNING\t%s\t%s\t%s\n' "$pid" "$version" "$digest"
done`;

export function parseInstalledTarget(report) {
  const rows = String(report).trim().split(/\r?\n/).map(line => line.split('\t'));
  const single = kind => {
    const found = rows.filter(row => row[0] === kind);
    assert.equal(found.length, 1, `Expected one ${kind} version record.`);
    return found[0];
  };
  assert.ok(rows.every(row => ['PLATFORM', 'INSTALLED', 'BUN', 'RUNNING', 'TOOLCHAIN', 'PAIRED_SHA256', 'SYSTEM_SHA256', 'PACKAGE'].includes(row[0])), 'Unexpected target version output.');
  assert.deepEqual(single('PLATFORM'), ['PLATFORM', 'Linux', 'x86_64'], 'Installed acceptance requires the Linux x86_64 target.');
  const toolchainRows = rows.filter(row => row[0] === 'TOOLCHAIN');
  assert.ok(toolchainRows.every(row => row.length === 2), 'Malformed guest toolchain output.');
  const guestToolchain = parseAcdevReport(toolchainRows.map(row => row[1]).join('\n'));
  assert.equal(guestToolchain.executable, SYSTEM_TARGET.pairedBinary, 'Unexpected guest paired-runtime path.');
  assert.deepEqual(single('PAIRED_SHA256'), ['PAIRED_SHA256', SYSTEM_TARGET.pairedSha256], 'Guest runtime differs from the official 1.2.3 archive.');
  assert.deepEqual(single('INSTALLED'), ['INSTALLED', SYSTEM_TARGET.systemRuntime],
    'Installed system differs from the pinned independent OS fixture. No application input may run.');
  assert.deepEqual(single('SYSTEM_SHA256'), ['SYSTEM_SHA256', SYSTEM_TARGET.systemSha256], 'Installed system executable has changed.');
  const packages = rows.filter(row => row[0] === 'PACKAGE');
  assert.ok(packages.every(row => row.length === 2), 'Malformed package identity.');
  assert.deepEqual(packages.map(row => row[1]).sort(), [...SYSTEM_TARGET.packages].sort(), 'Installed package identities differ from the verified image.');
  const bun = single('BUN');
  assert.equal(bun.length, 2);
  const bunVersion = /^(\d+)\.(\d+)\.(\d+)$/.exec(bun[1]);
  assert.ok(bunVersion && (Number(bunVersion[1]) > 1 ||
    (bunVersion[1] === '1' && Number(bunVersion[2]) >= 4)), 'The official SDK requires Bun 1.4 or newer. Record the installed Bun independently.');
  const running = rows.filter(row => row[0] === 'RUNNING');
  assert.ok(running.length > 0, 'No live system session was verified; installed version alone is insufficient.');
  const pids = new Set();
  for (const row of running) {
    assert.equal(row.length, 4, 'Malformed live session version/hash.');
    assert.match(row[1], /^[1-9][0-9]*$/);
    assert.ok(!pids.has(row[1]), 'Duplicate process observation.');
    pids.add(row[1]);
    assert.equal(row[2], SYSTEM_TARGET.systemRuntime, 'A live system process differs from the pinned installed version.');
    assert.equal(row[3], SYSTEM_TARGET.systemSha256, 'A live system binary differs from the pinned installed executable.');
  }
  return { platform: 'linux', architecture: 'x64', guestToolchain,
    installedRuntime: SYSTEM_TARGET.systemRuntime, runningRuntime: SYSTEM_TARGET.systemRuntime,
    systemSha256: SYSTEM_TARGET.systemSha256, pairedSha256: SYSTEM_TARGET.pairedSha256,
    fixture: SYSTEM_TARGET.image, expectedSourceImageSha256: SYSTEM_TARGET.imageSha256,
    sourceImageHashMeasuredByThisProbe: false,
    bun: bun[1], liveProcessCount: running.length,
    scope: 'pinned-official-image-integration',
    officialEvaluationImageConfirmed: SYSTEM_TARGET.officialEvaluationImageConfirmed,
    applicationCompatibilityVerified: false };
}

export function assertAcceptanceTarget({ installed = false, run = execFileSync } = {}) {
  const toolchain = parseToolchain(run('acdev', ['--version'], probeOptions), run('bun', ['--version'], probeOptions));
  const target = installed
    ? parseInstalledTarget(run('acdev', ['vm', 'run', GUEST_VERSION_PROBE], probeOptions))
    : null;
  return { observedAt: new Date().toISOString(), requiredRuntime: REQUIRED_RUNTIME,
    kind: installed ? 'installed-system' : 'paired-native-toolchain', toolchain, target,
    businessOperationsPerformed: false, systemAgentApprovalVerified: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    assert.ok(args.length === 0 || (args.length === 1 && ['--installed', '--build'].includes(args[0])),
      'Usage: target-version.mjs [--installed | --build]');
    const result = args[0] === '--build'
      ? parseBuildToolchain(execFileSync('acdev', ['--version'], probeOptions), execFileSync('bun', ['--version'], probeOptions))
      : assertAcceptanceTarget({ installed: args[0] === '--installed' });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(`Target version preflight refused: ${error.message}`);
    process.exitCode = 1;
  }
}
