# Release verification — `f549d8b`

Application revision: **`f549d8b38129d8d21af1ad703e636ce1567303bb`**.
Tests used synthetic accounts and records. No official score, remote submission
or system-agent approval is inferred.

## Build identity

The application was rebuilt in a new directory from `git archive`, not from
copied frontend/backend/native output or `node_modules`. The raw upstream Git
cache was checked against the pinned commit and tree; downloaded dependency
archives were checked by immutable Yarn installation with strict checksums and
TLS. The full build and packaged persistence command exited **0**.

- [Clean build and complete package results](clean-build.txt): 25 unit tests,
  actual compiled upstream regressions, Linux 1.2.3 build, 54,736-file audit,
  two ordinary-user installer checks, two native-service rounds and full CRM,
  actions, tools and restart verification.
- [Actual package hashes](package-fingerprint.json) and
  [source-bound frontend manifest](frontend-provenance.json). The entry is
  `index-hC1uRa0C.js`, including the persistent **Open record** control. Older
  generated assets were rejected, not assigned a new provenance record.
- [Archive checksum](archive.sha256) identifies the full application archive,
  including its normal non-root installer.

## Actual 1.2.3 window acceptance

Environment: Linux x86_64; acdev CLI, SDK and paired runtime **1.2.3**; Bun
**1.4.5**; uid 1000; networking disabled; installation mounted read-only.
Docker and the software graphics driver were development-test infrastructure,
not installed application dependencies.

| Gate | Observed result |
| --- | --- |
| Genuine new account and workspace | Normal UI logout and a new synthetic signup reached an actionable workspace. No cookies, SQL or developer tokens were substituted for UI registration. [First-round log](native-round1.txt), [actual workspace](native/onboarding-1.txt). |
| First complete business round | Created and linked `QA F549 Harbor Labs 1`, `QA F549 Lin 1` and `QA F549 Renewal 1`; actual pointer drag New → Meeting; custom TEXT value `Showroom`; actual native file picker and manual two-column CSV mapping; employees 12 and 34. [Board](native/ui-board-1.txt), [CSV mapping](native/ui-csv-mapping-1.txt). |
| Complete restart, then second round | API, worker, PostgreSQL, Redis and runtime exited, not only the page. The first round and explicit year-first preference were rechecked, then a different second set was created in the same workspace with all core UI operations. The first set was checked again. [Second-round log](native-round2.txt), [second board](native/ui-board-2.txt), [second CSV](native/ui-csv-result-2.txt). |
| Final complete restart | Both rounds, exact company/person relationship routes, Meeting stage, custom values, CSV and date setting survived another complete restart. Forecast assumptions and the single task/opportunity relationship also survived. [Final verification](native-final-restart.txt), [shutdown](shutdown.txt), [round 1 routes](native/record-routes-1.json), [round 2 routes](native/record-routes-2.json). |
| No new console errors in scoped tests | Explicit assertions passed, with zero entries in [round 1](native/core-1-console.json), [round 2](native/core-2-console.json), [tools](native/tools-console.json), [tools restart](native/tools-restart-console.json) and [Unicode CSV](native/unicode-csv-console.json). This does not assert that every possible application operation has been tested. |

The 33 retained native files are an explicit public allowlist. Synthetic login
credentials, databases, raw network/authentication traces, previous-snapshot
fixtures and broad guest journals are not included.

## Direct actions and four added tools

[Full workflow log](native-actions-tools.txt) and
[action receipts](native/native-action-receipts.json) show the genuine local
dispatcher, three real writes, stable-ID duplicate prevention, stale-stage and
workspace refusals, and Unicode custom-field read-back. Receipts explicitly have
**`approved:false`**. These are not evidence of a system-agent policy decision.

| Added tool | Native UI and persisted output |
| --- | --- |
| Core snapshot and change review | Actual save/open pickers; zero-change comparison of the same file and exactly one changed name in the labelled prior-file fixture. [UI](native/tools-snapshot.txt), [change report](native/tool-core-changes.json). Not a full database backup or restore. |
| Per-currency revenue scenario | Edited and saved assumptions; USD 120 at 60% gives USD 72, EUR remains separate. No implicit currency conversion. [UI](native/tools-forecast.txt), [saved report](native/tool-forecast.json), [restored scenario](native/tools-restored-scenario.txt). |
| Follow-up worklist | Two real button clicks created exactly one actual task and one opportunity relation. Both survived the final restart. [UI](native/tools-followup.txt), [persistent receipt](native/followup-task-receipt.json). |
| Relationship consistency review | The explicitly synthetic cross-company mismatch appeared in the native tool and saved report. No automatic repair or deletion. [UI](native/tools-relationships.txt), [report](native/tool-relationship-audit.json). |

Bonus fixture preparation used the authenticated API and is separately labelled;
it is not counted as core UI record creation. File saving/comparison and task
creation were performed by the real tool controls. The [file receipts](native/tools-file-receipts.json)
identify the actual saved results. [Unicode CSV results](native/unicode-csv-result.txt)
include Chinese, accented text and a quoted comma, with exact persisted records.

## Retained failures and environment boundaries

The first old-data readback used an incorrect harness environment variable and
looked for the wrong record names. A final-restart harness initially attached
before the runtime session registered. Both failures remain in local logs;
the corrected checks were new runs, not rewritten successes. Neither issued an
automatic repeated business write.

The software compositor did not answer the requested screenshot. Complete-suite
screenshot assertions were therefore **not** passed. Native semantic/input and
data assertions are independent evidence; they do not establish hardware GPU
performance. Stop-helper execs sometimes ended with 137 when their enclosing
container finished; the actual application/container exit was **0**, with
`OOMKilled=false` and explicit database/Redis shutdown records.

The separate official OS fixture is image `2026.11.22`, **acdes 1.1.1 / Bun 1.4.4**,
not the pinned paired runtime above. The full archive installed as the ordinary
desktop user and its hashes matched. Its fresh first-launch `initdb` exceeded
the existing 120-second deadline during post-bootstrap initialization, so that
attempt is a **failure**, not an OS core-UI pass. Its data and earlier package
were preserved. Follow-up initialization fixes and later OS results require
their own revision and evidence. Genuine Dopa operations and approval remain
separate gates.
