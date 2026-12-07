# Exact 1.2.3 qualification — 2026-12-07

## Paired runtime and hosted rebuild

The SDK, CLI and paired runtime must each report **1.2.3 / contract level 1**.
The official Linux runtime archive and the installed binary were independently
hashed; see [official-paired-runtime.json](official-paired-runtime.json).
An SDK version printed on its own does not qualify an unloadable or mismatched
runtime.

The first hosted run for `3702511` correctly failed the new guard: the Ubuntu
runner lacked `libgstvideo-1.0.so.0`. The retained
[loader error](ci-loader-failure.txt) is not a passing build. Commit
`eb293b2d7313e908f285db3b770a95f0551ee0bf` declares the native runtime's Linux
libraries on the **build runner**, without removing or bypassing the check.
Its exact GitHub run **47745357425** passed version qualification, full source
rebuild, offline installation/CRM/worker/persistence tests and archive upload:
[CI receipt](ci-success.json). The local final [unit suite](unit-suite.txt)
has **68 passing tests**, including refusal of an unloadable native binary.

The independent paired-native suite at QA revision
`370251145a8b36e9798fb60e178a157c8460f5da` also exited **0**. Its clean source
fingerprint binds the same production application inputs as `90abc99`:
[fingerprint](package-fingerprint.json), [complete suite](native-suite.txt),
[verification](verification.json). The mandatory version guard was active.
It covered fresh signup/workspace, same-workspace double core rounds, actual
pointer dragging and file pickers, four tools/actions and two full restarts.
Three real ready states correspond to three PostgreSQL shutdowns and three
Redis exits; the final container exited 0 without OOM. The nine allowlisted
files in `native/` retain scoped console results, exact record routes and
developer action/task receipts. Developer actions remain `approved:false`.

This native run had **no hard memory limit** and did not run screenshot
assertions. Its [first-round](native-memory-round1.txt) and
[final](native-memory-final.txt) samples are preserved; it does not establish
1 GiB installed-system stability. No application logic was changed to obtain
the version-check result.

## Independent official image: inspected, not accepted

The immutable official image `dopameos-20261205T020004Z-x86_64.qcow2` matched
published SHA-256
`87fbad14fab4232c0da6dd66d7db4ed6bd09543172fd3dfcafb6ce9080f1c295`.
It was started with its own overlay, separate from the retired 1.1.1 VM.

Read-only observations found:

| Component | Actual report |
| --- | --- |
| Bundled CLI / SDK / paired development runtime | 1.2.3 / 1.2.3 / 1.2.3 |
| Installed system runtime | `acdes 0.2.1-ces.7 (contract level 1)` |
| Both observed live system binaries | `acdes 0.2.1-ces.7 (contract level 1)` |
| Installed Bun | 1.4.4 |

The [live-process report and refusal](candidate-version-refusal.txt) therefore
do **not** qualify the image under the current exact-system-version rule.
This does not establish that independently versioned acdes and acdev releases
are technically incompatible. It establishes that a bundled SDK, an image date
and contract level alone do not prove the specified installed target. An
official matching system release or explicit pairing evidence is still needed;
the version rule was not relaxed and no binary/version output was renamed.

Twenty was not installed by this qualification run. No account credentials,
application login, CRM mutation or system-agent approval were used. The initial
45-second process-enumeration timeout is retained separately. Reading `/proc`
names with the shell builtin instead of spawning `cat` for every PID produced
the complete live-version report without extending or disabling that deadline.

The candidate is now stopped, and its base image and overlay are retained.
The official `acdev vm stop` first requested poweroff, then fell back to QEMU
SIGTERM when the guest did not answer; this is **not** clean-shutdown or data
durability evidence. See [stop receipt](candidate-stop.txt).

The previous 1.1.1 fixture was separately refused and retired with its existing
data intact. Neither image contributes a passing 1.2.3 installed business run.
Actual system-agent UI operation and risk approval still require their own
authorized model connection and tests. See [remaining gates](../../REMAINING-GATES.md).
