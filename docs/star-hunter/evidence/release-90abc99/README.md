# Verified session-recovery candidate — 90abc99

Application source: **`90abc99caf90dfa197c5613059d5e54d4567b8b9`**.
Twenty community remains v0.32.0 at
`9cb4093b264af2a4f2edc8d2497fcd1e63a089d0`.

## Hosted source build and regressions

GitHub run **47732062587** completed successfully for this exact commit:
[full job/step receipt](ci-receipt.json), [allowlisted checks](ci-checks.txt).
It includes 62 unit tests, frozen source/dependency builds, compiled Apollo
renewal/error/race regressions, actual backend and native-media regressions,
payload audit, ordinary-user installation and offline service/CRM persistence
tests, followed by archive upload. It does not substitute for window testing.

The recovered local full build/package process also exited 0. Its source log
hash and exit are retained in [verification.json](verification.json), with
[unit results](unit-suite.txt) and [actual compiled authentication fault cases](auth-recovery.txt).
The frontend input-hash audit passed for the actual emitted application.

The correction is described in [SESSION-RECOVERY](../SESSION-RECOVERY.md).
A failed refresh connection no longer clears a valid local session or forwards
the rejected business request. Explicit server refusals still fail, concurrent
core/metadata renewals share one request, and late responses cannot restore a
logged-out session, replace another account or replay partial mutations.

## Complete paired native workflow

Environment: Linux x86_64, **CLI/SDK/paired runtime 1.2.3, Bun 1.4.5**, uid 1000,
network disabled and the actual package mounted read-only. See
[toolchain](toolchain.txt), [image identity](qa-image.txt) and
[payload fingerprint](package-fingerprint.json).

The [complete second-run workflow](native-suite.txt) exited **0**. A genuine
new account/workspace completed two distinct business rounds in that same
workspace: linked company/person/opportunity records, real pointer Kanban drag,
custom TEXT fields and values, native file selection and explicit CSV mappings.
Exact records, relationship routes and values were reopened and checked.

All four declared actions passed, including the three writes, stable-ID replay,
conflict refusal and workspace boundaries. Their [actual receipts](native/native-action-receipts.json)
remain **`approved:false`**. All four local tools completed the real UI and
native save/open flows: [file receipts](native/tools-file-receipts.json),
[forecast](native/tool-forecast.json), [snapshot difference](native/tool-core-changes.json),
[one persisted task/link](native/followup-task-receipt.json) and
[relationship report](native/tool-relationship-audit.json).

Two complete service restarts preserved both business rounds, date format,
saved probability, Unicode imports and the unique task/link. The verified
lifecycle counts are three ready states, three PostgreSQL shutdowns and three
Redis exits; the [final container](container-state.txt) exited 0 without OOM.
All scoped console checks in the explicit 33-file `native/` allowlist are empty.
Core UI writes were not replaced by SQL, business APIs or seeded browser storage.

### Retained first attempt and QA change

The first run failed before entering the email step; no signup was submitted.
Its [actual failure page](initial-onboarding-failure.txt) and original log hash
are retained, rather than erased. The following QA-only change waits for initial
network quiescence after the real button appears, before dispatching the first
input: [exact test diff](qa-onboarding.diff). It does not retry signup, replay a
business mutation or change production behavior. The successful run's fingerprint
therefore truthfully includes this QA/documentation working-tree difference.
The observation does not establish a unique cause for the first missed transition.

## Limits and exact archive

The native suite had no hard container memory cap and did not run screenshot
assertions; [resource samples](final-memory-budget.txt) are not a 1 GiB
installed-system result. No system-agent approval or official score is inferred.
Private credentials, tokens, databases and raw authentication traces are excluded
from the public evidence.

The [archive checksum](archive.sha256) identifies the exact tested local package:

```text
artifacts/twenty-session-90abc99.tar.gz
6577b29e666ae148ec6d21eaf7628eb1b96c258bfbfbd7a93eed547b5feab012
```

## Separate installed-OS result

The older official fixture remains **acdes 1.1.1 / Bun 1.4.4**, controlled with
the pinned SDK 1.2.3. Its [ordinary-user upgrade](os/upgrade.txt) exited 0:
the archive and installed frontend/supervisor hashes matched, the previous
package was retained, and signing/layout/database-version identity was unchanged.
The [actual application grid](os/launcher.txt) opened Twenty successfully.
This is an intentional package-only upgrade, not a clean first installation.

The first readiness observation [timed out in the SDK eval RPC](os/initial-ready-probe-failure.txt).
A later narrow [actual service-status read](os/ready-readback.json) returned
`ready`. The [real installed sign-in screenshot](os/installed-signin.png) was
visually reviewed; it displays the genuine form, without any entered credentials.
The [resource sample](os/startup-memory.txt) retains the original 1 GiB hard
limit and zero OOM counters. It describes startup only, not full business stability.

The existing synthetic-account login request was then blocked by the execution
platform's safety check and did not execute. [Boundary receipt](os/login-boundary.json).
No other channel was used to repeat it, and no API/SQL write substituted for UI.
The fixture was left at the actual sign-in page with all previous data retained.
Full installed business rounds, their final restart and a fresh installation
remain unverified for this release.

The [actual Dopa status](os/assistant-status.json) still reports no configured
model and `runsIn:none`; no credential contents were read. Actual agent UI
operation and risk approval remain unverified, independently of the passing
developer actions. [Combined installed receipt](os/receipt.json).
See [REMAINING-GATES](../../REMAINING-GATES.md).
