# Release verification — `fa8b416`

Application revision: **`fa8b416ec057c9d0ba1986a606cba6f8a952e3e5`**.
This run includes the interrupted-initialization protection. It is not an
inference from the earlier `f549d8b` or `85dc978` results. All accounts and
business records are synthetic. No official score or remote submission is claimed.

## Exact source and installed bytes

A new marked directory was populated from `git archive` of this commit. Only
raw upstream Git objects checked against the fixed commit/tree, and immutable
Yarn download archives, were reused. No `node_modules`, frontend, backend,
native-service payload or application package was copied into the build inputs.
The complete source build and actual package persistence suite exited **0**.

[Build results](clean-build.txt) record 28 unit tests, real frontend/backend
compilation and regressions, Linux 1.2.3 check/build, 54,736-file payload audit,
two non-root installer identities, native database/queue rounds, two CRM rounds,
actions/tools and complete service restart. The frontend is bound to its actual
source and emitted asset hashes by [frontend-provenance.json](frontend-provenance.json).

The real-window run used the exact resulting package, not an incremental build.
[Package fingerprint](package-fingerprint.json) and [archive checksum](archive.sha256)
bind the evidence to its bytes. An untracked QA orchestration script is noted
in the fingerprint; it does not enter the application payload.

## Complete real-window verification

Environment: **Linux x86_64, acdev CLI/SDK/paired runtime 1.2.3, Bun 1.4.5**;
ordinary uid 1000; networking disabled; application mounted read-only.
[Toolchain](toolchain.txt), [QA image identity](qa-image.txt).
Docker and the software Vulkan driver are development QA infrastructure, not
dependencies required by the installed Twenty application.

The [complete unabridged workflow log](native-suite.txt) ended with exit **0**.
The fresh container registered **three actual ready states, three PostgreSQL
shutdowns and three Redis exits**, ending stopped with exit 0 and
`OOMKilled=false`. [Lifecycle counts and raw-log hash](lifecycle.json) establish
the complete process restarts, not just a page reload.

| Gate | Actual operation and result |
| --- | --- |
| Account and workspace | A new synthetic account completed the genuine email/password signup, workspace naming and profile UI. Companies became actionable. [Workspace](native/onboarding-1.txt). No authentication state or database records were injected. |
| First complete core round | Created and linked `QA Release Harbor Labs 1`, `QA Release Lin 1`, `QA Release Renewal 1`; real pointer drag New → Meeting; created custom TEXT field and `Showroom` value; native file picker and manual Name/Employees mapping imported two companies with 12 and 34 employees. [Board](native/ui-board-1.txt), [CSV mapping](native/ui-csv-mapping-1.txt). |
| Restart, then second complete round | After normal whole-runtime shutdown, the existing authenticated session, first-round records and explicit year-first date preference returned. A distinct second set completed all core operations in the **same** workspace. First-round records were then rechecked. [Second board](native/ui-board-2.txt), [second CSV mapping](native/ui-csv-mapping-2.txt). |
| Final complete restart | Both sets of companies, contacts, opportunities, exact relationship routes, Meeting stages, custom values, CSV counts/employee values and the date setting survived. [First relationship paths](native/record-routes-1.json), [second paths](native/record-routes-2.json), [restored settings](native/ui-restored-settings-1.txt). |
| Scoped error checks | Zero new console errors were asserted in both core rounds, final core readbacks, tools, restored tools and Unicode CSV. [Round 1](native/core-1-console.json), [round 2](native/core-2-console.json), [tools](native/tools-console.json), [restored tools](native/tools-restart-console.json), [Unicode CSV](native/unicode-csv-console.json). This is not a claim about untested operations. |

## Native actions and four additional tools

[Native dispatcher receipts](native/native-action-receipts.json) show all four
declarations, including the three real write actions. They verify stable-ID
replay without duplicates, stale-stage refusal, wrong-workspace refusal and
Unicode custom-text read-back. Every developer invocation explicitly reports
**`approved:false`**; this is not system-agent authorization evidence.

| Added tool | Real interaction and saved/persisted result |
| --- | --- |
| Core snapshot/change review | Actual native save/open pickers; the same file compares with zero changes, and the labelled prior-file fixture produces exactly one changed name. [UI](native/tools-snapshot.txt), [saved review](native/tool-core-changes.json). This is not a full database backup or restore. |
| Per-currency weighted scenario | Edited probabilities, saved exact USD/EUR reports without exchange-rate conversion. USD 120 at 60% gives USD 72; the probability and computed result survived the final restart. [Report](native/tool-forecast.json), [restored UI](native/tools-restored-scenario.txt). |
| Follow-up worklist | Two actual button clicks produced exactly one task and one opportunity link. Both were independently read back after the final restart. [UI](native/tools-followup.txt), [persisted receipt](native/followup-task-receipt.json). |
| Relationship consistency review | A labelled synthetic opportunity/contact company mismatch appeared in the real tool and saved report. No automatic repair/deletion. [UI](native/tools-relationships.txt), [report](native/tool-relationship-audit.json). |

Bonus fixture preparation is explicitly labelled authenticated-API setup, not
core UI creation. [Native file receipts](native/tools-file-receipts.json) identify
the saved outputs. The separate [Unicode CSV test](native/unicode-csv-result.txt)
used an actual native picker, Chinese, accented text and a quoted comma, exact
record counts and employee values; final verification did not import it twice.

## Reproduction and remaining boundaries

After building, select a verified image containing the official paired 1.2.3
runtime and a compatible software Vulkan driver, then run:

```sh
TWENTY_QA_IMAGE='<verified-image>' \
TWENTY_QA_CONTAINER='twenty-new-release-check' \
TWENTY_QA_VULKAN_DIR='/absolute/path/to/driver' \
sh scripts/qa/verify-native-release.sh
```

The runner refuses existing container/evidence names, keeps data and failures,
and stops through the actual runtime rather than silently restarting a failed
business write. Raw artifacts contain private synthetic login credentials and
must **not** be published wholesale. The 33 native files here are an explicit
allowlist, with no credentials, databases or raw authentication/network traces.

Complete-suite screenshot assertions were **not run** because the earlier
software compositor capture could time out. Semantic/input/data verification is
real, but does not establish hardware graphics performance or pixel-perfect UI.
The separately installed official OS fixture is **acdes 1.1.1 / Bun 1.4.4**, not
the paired 1.2.3 environment above. Its installation, launcher, core workflow,
restart and genuine Dopa decision require their own recorded results in
[NATIVE-PORTABILITY.md](../NATIVE-PORTABILITY.md). An installed package alone is
not evidence that those workflows passed.
