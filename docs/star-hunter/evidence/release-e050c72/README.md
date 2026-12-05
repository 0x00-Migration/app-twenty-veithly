# Verified application candidate — e050c72

Exact application source: **`e050c72f8b146f154c86bf0a154e6eb9ba6fd8ec`**.
Upstream Twenty community source remains v0.32.0,
`9cb4093b264af2a4f2edc8d2497fcd1e63a089d0`.
This directory records newly executed checks of this exact payload, not an
inference from c721c45, fa8b416 or the original migration checkpoints.

## 1. Complete independent source rebuild: passed

A new directory received `git archive` of this commit. Only raw upstream Git
objects (checked against the pinned commit/tree) and immutable Yarn download
archives were reused. No `node_modules`, emitted frontend/backend, native
payload or existing application package was copied into the build inputs.

[Build results](clean-build.txt) show **33 unit tests**, frozen installs, the
genuine frontend, the unified server/worker/migrate backend, payload audit,
two ordinary-user installer identities, native-service persistence, both CRM
API rounds, real action/tool integrations and complete process restart. The
command exited **0**. The new optional compiler check actually emitted and ran
JavaScript; selected S3/Lambda factories still constructed real SDK clients.

[Frontend source/output provenance](frontend-provenance.json),
[package fingerprint](package-fingerprint.json) and [archive checksum](archive.sha256)
bind the test evidence to actual bytes. The fingerprint notes an untracked
historical-evidence directory, which is not part of the application payload.

Immutable archive: `artifacts/twenty-e050c72.tar.gz`, including the tested
non-root installer. SHA-256:

```text
3cab12752631bdb7b2e258f8a2b4c386262c278eda341b23bb8c50aef68fbcae
```

## 2. Full native 1.2.3 release workflow: passed

Environment: **Linux x86_64, CLI/SDK/paired runtime 1.2.3, Bun 1.4.5**, uid 1000,
network disabled, exact clean-built application mounted read-only.
[Toolchain](toolchain.txt), [QA image identity](qa-image.txt).

The [complete workflow log](native-suite.txt) ended with exit **0**. A genuine
new account created its workspace through the window. In that same workspace,
two distinct batches completed all core operations, with real pointer drag,
native file selection and manual CSV mapping. Neither direct database writes
nor API stage updates substituted for these core UI operations.

| Verification | Observable evidence |
| --- | --- |
| Account/workspace | [Actual onboarding window](native/onboarding-1.txt) |
| Company/contact/opportunity relations | [First company](native/ui-company-1.txt), [second company](native/ui-company-2.txt), [first exact record routes](native/record-routes-1.json), [second routes](native/record-routes-2.json) |
| Real pointer Kanban drag New → Meeting | [First board](native/ui-board-1.txt), [second board](native/ui-board-2.txt) |
| Custom TEXT field and retained Showroom value | Both company readbacks above, after full restart |
| Native CSV and explicitly mapped Name/Employees | [First mapping](native/ui-csv-mapping-1.txt), [second mapping](native/ui-csv-mapping-2.txt), [actual second-round rows](native/ui-csv-result-2.txt) |
| Two full service restarts | [Lifecycle counts](lifecycle.json): three ready states, three PostgreSQL shutdowns, three Redis exits; [final container state](container-state.txt): exit 0, no OOM |
| Preferences and both business rounds preserved | Final exact route/value checks in the workflow and [restored date format](native/ui-restored-settings-1.txt) |
| Scoped no-new-console-error checks | [Core 1](native/core-1-console.json), [core 2](native/core-2-console.json), [tools](native/tools-console.json), [restored tools](native/tools-restart-console.json), [Unicode CSV](native/unicode-csv-console.json) |

All four native action declarations passed, including the three writes,
stable-ID replay, stale-stage refusal, wrong-workspace refusal and Unicode
custom text: [actual receipts](native/native-action-receipts.json). Every
developer invocation explicitly says **`approved:false`**.

All four added tools completed real UI and native open/save flows:
[snapshot/change review](native/tools-snapshot.txt),
[per-currency scenario](native/tool-forecast.json),
[one persisted follow-up task/link](native/followup-task-receipt.json),
[read-only relationship findings](native/tool-relationship-audit.json).
Saved probability assumptions and the unique task/link survived final restart.
[Native file receipts](native/tools-file-receipts.json).
Separate synthetic bonus setup is labelled API preparation in the workflow;
it is not misrepresented as the core UI creation steps.

## 3. Actual older installed OS: separate evidence

The official fetched qcow2's internal system is **acdes 1.1.1 / Bun 1.4.4**,
not the paired runtime above. The external driver is acdev 1.2.3. The isolated
guest uses software emulation, its own official kernel/initrd and an ordinary
desktop test user. No system package, sandbox-policy or cgroup-limit change
was made to pass these checks.

- The checksummed complete archive [installed successfully](os/os-e050c72-install.txt),
  retaining the old package and any existing data.
- The real application grid [opened the installed Twenty entry](os/os-e050-launcher-resume.txt).
  A prior grid-opening RPC timed out although it opened the grid; the continuation
  inspected that state instead of blindly toggling it again.
- PostgreSQL, Redis, API and worker all reached genuine readiness and the real
  sign-in control rendered: [ready probe](os/os-e050-ready-probe.txt).
- Production storage selected the explicitly mounted app-private directory,
  not the old manager's temporary HOME. Permissions are 0700/0600:
  [storage receipt](os/os-e050-storage-before-restart.txt).
- The whole app [closed normally](os/os-e050-whole-app-stop.txt), with backend
  gone, PostgreSQL shutdown, Redis flush/exit, and unchanged signing/layout hashes.
- A second real [launcher open](os/os-e050-launcher-restart.txt) reached all
  services ready and the login page again: [restart probe](os/os-e050-restart-ready.txt).
  Independent [before/after verification](os/restart-storage-verification.json)
  confirmed unchanged signing/layout/version hashes and the same PG_VERSION
  inode/mtime. No initialization reset or signing-secret regeneration occurred.
  This is initialized-service storage evidence, **not** a registered-workspace
  or full installed-business round.
- The independent production-selector counter probe survived 1 → 2 across a
  real close/open: [first](os/os-storage-qa-round1.json), [second](os/os-storage-qa-round2.json).
  It is supporting storage evidence, not business-workspace acceptance.

The [resource sample](os/os-e050-ready-memory.txt) retains the original
`memory.high=966365184`, `memory.max=1073741824`, actual reclaim pressure, and
zero OOM counters. It proves only the tested startup stage, not all business
flows under 1 GiB. The standalone native suite above was unconstrained;
[its resource sample](final-memory-budget.txt) includes developer tooling and
software graphics. Earlier constrained OOM failures remain documented in
[OS-STORAGE](../OS-STORAGE.md), not erased.

The [actual installed login screenshot](os/installed-signin.png) was reviewed
separately from DOM/API observations. It contains no account credentials.
The [restart memory sample](os/os-e050-restart-memory.txt) also retains the
unchanged resource limits and zero OOM counters. Software-emulated startup was
slow, with visible progress and real readiness checks; it is not a hardware
performance benchmark.

## 4. Explicit remaining acceptance boundaries

The old system's debug API can inspect the page but rejects input routing with
`twenty#1: no window of its on the screen`. Its actual window remains visible
and services remain healthy. The attempted hardware-input diagnostic was
blocked by the execution platform safety check and **did not run**. It was not
retried through another route; no hardware-input helper is shipped in source.
The old-OS account/workspace submission was not made, and no business API or
database injection was used in its place.

The genuine Dopa agent's latest [read-only status](os/assistant-status.json)
reports enabled but no configured model and `runsIn:none`. It does not establish
credential validity or risk approval. Its UI operation and risk approval have
not passed. Local developer
receipts, public semantic controls and a successful installed startup do not
constitute that approval or an official score. The owner subsequently authorized
the initial remote push; `2177a16` and its independent hosted CI succeeded.
See the separate [publication evidence](../published-2177a16/README.md).

The native evidence is an explicit **33-file allowlist** containing synthetic
records, not passwords, cookies, refresh tokens, databases or raw network traces.
Complete-suite screenshot assertions were not run; semantic/data/input checks
do not establish pixel-perfect rendering or hardware performance. Retained
historical failures stay in local `artifacts/`, which must not be published wholesale.

## Reproduction

Build and install using the root README. For independent developer-runtime QA:

```sh
TWENTY_QA_IMAGE='<verified official paired-1.2.3 QA image>' \
TWENTY_QA_CONTAINER='twenty-unique-new-run' \
TWENTY_QA_VULKAN_DIR='/absolute/path/to/verified/driver' \
sh scripts/qa/verify-native-release.sh
```

The runner refuses existing container/output names, never silently retries
ambiguous business writes and uses complete runtime shutdowns. The test driver,
Docker and software GPU are not installed-application dependencies.
