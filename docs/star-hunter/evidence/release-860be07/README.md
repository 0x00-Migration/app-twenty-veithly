# Release verification: 860be07

Production source: `860be079a92e3dc8e3283355ccd0817233d4150f`.
The publication changes following this revision affect QA and documentation,
not the installed CRM production inputs.

## Independently built and installed

| Verification | Exact result |
| --- | --- |
| Check and build | Run `48110054018`, completed / success; [original receipt](application-build.json). |
| Installed OS integration | Run `48111305287`, completed / success; [original receipt](installed-run.json). |
| Application archive | `97580f3b7fd5f458a19524440c8db3d770ff7d7cf8dcda8b6ecd239f0a04f0f5`; [archive identity](installed/package.sha256). |
| Installed evidence artifact | ID `16191681188`, ZIP SHA-256 `39fa7897c2985f1f5c8f7d77a06fc1009a7cb867bfc09db6a1694a35e2155f44`; downloaded and checked before extraction. |
| Application and QA source | Both exactly `860be07` in the installed run; [source identity](installed/source-identity.txt). |

The installed workflow completed at `2026-12-08T17:01:07Z` (December 9,
01:01:07 Beijing time). Its [complete synthetic summary](installed-ci-summary.txt)
and [exit code](installed/exit-code) record ordinary-user fresh installation,
the actual system launcher, new account and workspace, both rounds of company /
person / opportunity relationships, real pointer Kanban dragging, custom TEXT
fields and native portal CSV selection with manual mapping.

Two complete application restarts were followed by exact readback of both
rounds and the saved date preference. The [final lifecycle](installed/final-lifecycle.txt)
contains three real readiness signals, three PostgreSQL shutdowns and three
Redis exits. The round-specific console checks have no new errors in their
observed scope. No SQL/API writes replace the five core UI operations.

Screenshots: [first round](installed/round1-screen.png),
[second round](installed/round2-screen.png),
[final restored state](installed/final-restored-screen.png).

## Exact environment and finite resource policy

The [identity probe](installed/target-identity.json) separately records
controller/guest CLI, SDK and paired development runtime **1.2.3**, contract 1,
controller Bun **1.4.5**, and the pinned official image's independent acdes
`0.2.1-ces.7` / Bun `1.4.4`. The source image is checksummed in
[image.sha256](installed/image.sha256); the preflight's compatibility flags are
false because that probe only observes versions, before business testing.
They are not a verdict on the later successful application workflow.

The application manifest declares `heapMb:512`. The unmodified system policy
derives `memory.max=2147483648` and `memory.high=1932734464`. All four
[initial](installed/initial-resources.txt), [round-one](installed/round1-resources.txt),
[round-two](installed/round2-resources.txt) and [final](installed/final-resources.txt)
samples match that declaration and have no OOM events. This is a finite 2 GiB
application envelope, not a claim that the earlier default 1 GiB run passed.

The image is an official, reproducibly pinned integration fixture; its identity
does not establish that organizers selected that exact image for evaluation.
Installed input uses read-only DOM observation plus the documented desktop
input dispatcher. It is not a system-agent semantic-tree or risk-approval test.

## Publication QA

The previous complete developer-runtime attempt stopped at a read-only board
observation with `eval: code is a string`. It used a function where the native
1.2.3 window API requires a string. The new `board-observation.mjs` serializes
that read-only observation and JSON-encodes the record name; no production
application or business retry behavior changes. Two regression cases join the
existing suite: [89 tests passed](unit-suite.txt).

The actual published package is being rechecked separately with this QA fix;
its new result is recorded only after completion. Historical native evidence
for other releases is not substituted. Real Dopa operations and system-risk
approvals remain separately tracked in [the acceptance scope](../../REMAINING-GATES.md).

## Historical diagnostics

The earlier installed resource, portal and field-observation failures are
retained in [installed-memory-8a115c8](../installed-memory-8a115c8/README.md).
The ownership defect and failing-before/passing-after regression are described
in [DRAFT-FOCUS.md](../DRAFT-FOCUS.md). Original attempts are not rewritten as
successful. Only allowlisted synthetic output is published; no private test
credentials, database, full network trace or model key is included.
