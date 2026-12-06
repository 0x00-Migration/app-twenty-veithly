# Published main and independent GitHub build

The owner authorized the first push. GitHub received `main` at
`2177a16485460b0b5911793f507b85decd0af28c`, with actor **veithly**, on
**2026-12-05 14:26:15 Asia/Shanghai**. This is a real remote push, not just a
local commit. The application inputs are unchanged from verified `e050c72`.

The [official GitHub Actions run](https://github.com/0x00-Migration/app-twenty-veithly/actions/runs/47488917677)
completed **successfully at 14:30:07 Asia/Shanghai**. The fresh Ubuntu runner
installed the fixed acdev 1.2.3 and Bun 1.4.5, rebuilt the pinned community
source and native services, passed 33 unit tests, compiled regressions and
the complete offline non-root installation/API/restart suite, and uploaded
the application archive. No developer machine's emitted package was a build input.

## Artifact integrity

The actual uploaded artifact was downloaded and checked against GitHub's
recorded digest. ZIP CRC and the two-entry allowlist were checked, followed by
the inner application's SHA-256. Tar members were checked for escaping paths,
unsafe types, privileged modes and link ancestors before extraction into a
fresh clone of the exact published commit. The payload audit passed.

| Item | SHA-256 |
| --- | --- |
| GitHub artifact ZIP, ID `15919806644` | `1276b92a4a59b4d0deab0c5a39da124810c671328c2eae7d2bb87421a0b6b2c9` |
| `twenty-linux-x64-2177a16485460b0b5911793f507b85decd0af28c.tar.gz` | `1979a1574f1f81163fdfffeee6d80ff920ee976ad62796cfc2c383d017637561` |

The manifest, application supervisor and unified Twenty backend match the
previous locally verified package byte-for-byte. Frontend build-manifest
bytes differ, so this is **not** a claim of bit-reproducible archive output.
The downloaded artifact completed its own native-window test, rather than
inheriting every frontend/UI conclusion from the earlier local build. Both
frontend manifests bind to the same source-input digest; both contain 164
JS/CSS assets. Seventy-seven path/hash pairs match, while other content-addressed
names differ. No common filename has different contents.

The [CI receipt](ci-receipt.json), [exact selected check lines](ci-checks.txt),
[raw/excerpt log hashes](ci-log-provenance.json), and
[actual payload comparison](payload-comparison.json) preserve the scope.
Only an explicit public allowlist is committed. The complete artifacts and
test credentials stay in the ignored local `artifacts/` directory.

## Exact hosted artifact native verification: passed

The [complete native workflow](native-suite.txt) exited **0** using the
downloaded, checksummed GitHub archive in a fresh clone of the published commit.
This used Linux x86_64, official paired acdev/runtime 1.2.3, Bun 1.4.5, an ordinary
user, no networking and a read-only application package.

The new synthetic account completed two full core rounds in one workspace:
linked company/contact/opportunity records, real pointer Kanban dragging,
custom fields and values, and native file pickers with manual CSV mapping.
Four native actions and all four additional tools passed, including actual
saved output and unique follow-up tasks. Both rounds, preferences and tasks
were read back after two complete application/service restarts.

[Lifecycle evidence](native-summary.json) records three genuine ready phases,
three PostgreSQL shutdowns and three Redis exits. The final container exited
0 with no OOM. Scoped console checks were empty. The [33 public native files](native/)
are explicitly allowlisted; credentials, databases and authentication traces
are excluded. [Package fingerprint](package-fingerprint.json),
[toolchain](toolchain.txt), [final container state](container-state.txt).

This developer-runtime run had no cgroup hard-memory limit and did not execute
screenshot assertions. It does not certify a complete installed-OS workflow,
1 GiB business operation, hardware rendering performance or real system-agent
approval. Every developer action receipt still says `approved:false`.

## Additional real worker-consumption regression: passed

Readiness alone is not enough to prove a queue consumer works. The new
`scripts/test-worker-timeline.mjs` exercises real persisted worker output using
the exact hosted archive: company/person creation events and an audited numeric
field change from employees 1 to 2. It checks that the event IDs and exact diff
survive full service restart, and that the restarted worker consumes newly
generated second-round business events. It never inserts timeline rows or
invokes the handler directly. Only read-only observation is polled; failed
writes and authorization errors are not retried.

The [complete augmented package test](worker-consumption.txt) exited **0**.
Four new assertion-unit tests check wrong-record isolation, duplicate rejection,
exact diff matching, read-only polling and failure propagation; the
[aggregate local suite](unit-suite.txt) has **37 passes, zero failures**.
The production application source and bundled services remain unchanged.

The first diagnostic incorrectly expected opportunity timeline events.
Pinned v0.32.0 explicitly annotates `OpportunityWorkspaceEntity` with
`@WorkspaceIsNotAuditLogged()`, so company/person output was present but that
expectation failed. The corrected test uses a separate audited synthetic company;
it does **not** change upstream audit policy. Initial failure logs are retained
and hashed in [worker provenance](worker-provenance.json).

## Remaining acceptance boundary

The follow-up test/evidence commit `6ea7438948ce6747ba45c49d2f6a816b281985ec`
was also pushed normally and passed its own complete hosted build, augmented
offline worker/persistence tests and archive upload. GitHub run `47493232948`
completed successfully at **2026-12-05 15:20:10 Asia/Shanghai**:
[exact follow-up CI receipt](follow-up-main-ci.json). Production application
inputs were not changed by this test-only follow-up.

The official registration page was independently observed in the entrant's
existing `veithly` session. It explicitly displayed **“你已经报名”** and the Twenty
claim. The [minimal receipt](registration-status.json) excludes email/contact
fields and unrelated claims; no registration form or account data was changed.
The earlier prerequisite snapshot is historical and is superseded only for
this registration gate.

Remote publication and successful CI do not establish clean installed-OS
business UI, real system-agent operation/approval, or an official
score. The installed older OS still reports acdes 1.1.1; its page is healthy but
its cross-process semantic inspection is unavailable. The system assistant is
enabled but has no configured model and reports `runsIn:none`.
The [fresh read-only prerequisite receipt](external-prerequisites.json) records
the actual installed version, healthy app and absent model without reading secrets.
An actual read-only request was then submitted through the Dopa desktop UI;
it returned “没能完成这次请求：总管这一轮出错了，请再试一次。”
The [request/result receipt](system-agent-readonly-attempt.json) records the
failed attempt and fresh no-model status. The generic error does not prove a
unique root cause. No successful agent operation or approval is inferred.

No model credentials were read or changed, no sandbox/resource policy was
weakened, and the previously refused hardware-input path was not used.
The exact [remaining gate checklist](../../REMAINING-GATES.md) distinguishes
these prerequisites from application and CI verification.
