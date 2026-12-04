# Release verification — `85dc978`

Recorded on 2026-12-04 using synthetic QA accounts and records. The application
was rebuilt from a clean export of
`85dc9780c8228406e2970c40487b6288c8799c47`. Later installer, test and documentation
changes do not change its frontend, backend, manifest or pinned dependencies.
Actual shipped byte hashes: [package-fingerprint.json](package-fingerprint.json).

## Completed native-runtime gates

| Gate | Actual result and evidence |
| --- | --- |
| Complete clean-source rebuild | `sh scripts/verify-clean-source.sh 85dc9780c8228406e2970c40487b6288c8799c47` ended with exit 0. Frozen dependencies, native services, genuine frontend/backend, payload audit and complete offline API persistence tests were included. See [CLEAN-REBUILD.md](../CLEAN-REBUILD.md). |
| Two complete core UI rounds in one workspace | `Stable` rounds 1 and 2 created distinct companies, people, opportunities, custom fields and CSV records. Both used actual pointer drag New → Meeting and explicitly mapped both CSV columns. Both completed without new console errors. [Round 1 board](native/twenty-stable-ui/ui-board-1.txt), [round 2 board](native/twenty-stable-ui/ui-board-2.txt), [round 1 console](native/twenty-stable-ui/core-1-console.json), [round 2 console](native/twenty-stable-ui/core-2-console.json). |
| Final full restart | The runtime, PostgreSQL, Redis, API and worker stopped, not just the front window. Container exits were 0; PostgreSQL shutdown and Redis AOF flush were observed. The final restart independently rechecked both core rounds, exact relationship routes, date preference, Unicode CSV, saved forecast assumptions and the single linked task. [Complete final verification](final-restart.txt). |
| Exact preserved records | [Round 1 company](native/twenty-closure-round1/ui-company-1.txt), [record paths](native/twenty-closure-round1/record-routes-1.json), [console](native/twenty-closure-round1/core-1-console.json); [round 2 company](native/twenty-closure-round2/ui-company-2.txt), [record paths](native/twenty-closure-round2/record-routes-2.json), [console](native/twenty-closure-round2/core-2-console.json). Tests check exact named links and employee cells, not substring presence. |
| Native action dispatch | [Actual receipts](native/twenty-ui-evidence/native-action-receipts.json): four declarations, three real write actions, stable-ID replay, stale-stage refusal, wrong-workspace refusal and Unicode field read-back. Developer calls explicitly have `approved:false`; they are not system-agent approval evidence. |
| Four native local tools | [Workflow log](tools-and-actions.txt), [native file receipts](native/twenty-ui-evidence/tools-file-receipts.json), [console checks](native/twenty-ui-evidence/tools-console.json). No browser replacement or API write was substituted for tool buttons or file pickers. Synthetic bonus fixture preparation is separately labelled API setup. |
| Local-tool persistence | [Restored forecast UI](native/twenty-ui-evidence/tools-restored-scenario.txt), [restart console](native/twenty-ui-evidence/tools-restart-console.json), [one task and one opportunity link](native/twenty-ui-evidence/followup-task-receipt.json). |
| Unicode CSV | [Actual records](native/twenty-ui-evidence/unicode-csv-result.txt), [console checks](native/twenty-ui-evidence/unicode-csv-console.json): Chinese, accented text and a quoted comma, exact record counts and employee values. |

The native runtime environment was Linux x86_64, acdev CLI/SDK/paired runtime
**1.2.3**, Bun **1.4.5**, uid 1000, networking disabled, and the application
mounted read-only. Docker and SwiftShader were development-test fixtures, not
dependencies shipped to or required by the installed application.

Two synthetic account/workspace registrations were also exercised in the real
window. They are separate from the two `Stable` business rounds in one workspace;
the latter are not inferred from independent empty accounts.

## Four local features

* **Portable snapshot/change review:** [native UI](native/twenty-ui-evidence/tools-snapshot.txt), [one-field change report](native/twenty-ui-evidence/tool-core-changes.json). The same saved file compares with zero changes; a labelled synthetic prior-name file produces exactly one changed field. This is not a database backup or restore feature.
* **Revenue scenario:** [native UI](native/twenty-ui-evidence/tools-forecast.txt), [saved exact report](native/twenty-ui-evidence/tool-forecast.json). USD 120 at 60% is USD 72; EUR 80 at 75% is EUR 60, without currency conversion. Probabilities survive the full restart.
* **Follow-up worklist:** [native UI](native/twenty-ui-evidence/tools-followup.txt), [persisted task receipt](native/twenty-ui-evidence/followup-task-receipt.json). Two clicks result in one task and one relationship, rechecked after restart.
* **Relationship consistency:** [native UI](native/twenty-ui-evidence/tools-relationships.txt), [saved findings](native/twenty-ui-evidence/tool-relationship-audit.json). The synthetic opportunity/contact company mismatch is reported; no data is silently repaired or deleted.

These files are a public allowlist containing synthetic records and receipts,
not credentials, cookies, refresh tokens, raw network bodies or databases.

## Retained failures and boundaries

Earlier QA identified unstable hover-replaced table links, view-dependent
creation controls, unsynchronized drag input and a substring locator matching
both round names. The app now has a persistent **Open record** control; final
tests select the real view, await request completion/drag lift and resolve exact
links. Failed runs remain in local `artifacts/`; the passing runs above are new
executions, not rewritten failure logs.

The software renderer sometimes times out on a screenshot request. Business and
semantic assertions above passed, but screenshot assertions were not run for the
complete two-round suite. These results do not establish hardware graphics
performance or the absence of every possible UI delay.

Full Dopame OS installation/launcher and genuine system-agent decisions require
separate evidence. The fetched official qcow2 identifies as image 2026.11.22,
with system `acdes 1.1.1` and Bun 1.4.4; it must not be relabelled runtime 1.2.3.
No official score, system approval or remote `main` submission is inferred here.
