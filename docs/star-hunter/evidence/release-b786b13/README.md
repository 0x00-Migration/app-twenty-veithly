# Verified native recovery candidate — b786b13

Exact application source: **`b786b13606e3536e21a83da88ce9c55d36a9e260`**.
Upstream remains Twenty community v0.32.0, commit
`9cb4093b264af2a4f2edc8d2497fcd1e63a089d0`.

## Independent rebuild and local regressions

The [exact hosted CI receipt](ci-receipt.json) identifies run **47648923986**
and a successful source rebuild, offline package/persistence checks and artifact
upload. It completed at 2026-12-06T12:27:17Z. This is not a copied result from
the preceding activation-fix revision.

The [local checks](local-checks.txt) record **52 passing unit tests**, compiled
authentication/cache/Redis and optional-provider regressions, real SVG/mail
sanitization, real PNG upload resizing with the shipped native image dependency,
and actual upstream password-reset/invitation rendering. Selected providers and
SQL/console errors retain their original implementations. The email regression
captures synthetic transport output; it did not send mail.

Both non-root installer identities, confined ELF/dependency audit, private
PostgreSQL/Redis persistence, both CRM API rounds, true worker event consumption,
action/tool helpers and complete service restart also passed. Local source/dependency
reuse is distinct from the independent hosted build. The initial additional
Sharp-test resolution failure is retained and described in
[NATIVE-RECOVERY](../NATIVE-RECOVERY.md).

## Full paired native workflow

Environment: Linux x86_64, **CLI/SDK/paired runtime 1.2.3, Bun 1.4.5**,
uid 1000, networking disabled and the built application mounted read-only.
[Toolchain](toolchain.txt), [QA image](qa-image.txt),
[actual payload/source fingerprint](package-fingerprint.json).

The [complete native suite](native-suite.txt) exited **0**. A new account and
workspace were created through the real window. Two distinct business rounds
in that same workspace completed linked company/person/opportunity records,
actual pointer Kanban dragging, custom fields and values, and native CSV file
selection with explicit column mapping. Exact record paths and values were
reopened and checked; writes through APIs or SQL did not replace these core UI
operations.

All four local tools completed actual UI and native open/save operations.
The four declared actions passed, including stable-ID replay, stage conflicts,
workspace refusal and Unicode custom text. Their developer receipts remain
**`approved:false`**, not system-agent approval.

Two whole-service restarts retained both data rounds, year-first date format,
saved forecast probability, Unicode imports and the single follow-up task/link.
The [verification receipt](verification.json) binds three true ready states to
three PostgreSQL shutdowns and three Redis exits. The [final container](container-state.txt)
exited 0 and was not OOM-killed. Scoped console checks in the **33-file `native/`
allowlist** contain no new errors. Private login files, database contents and
raw authentication traces are excluded.

The suite had no hard container memory limit and did not execute screenshot
assertions. Its resource samples remain available:
[round 1](round1-memory-budget.txt), [round 2](round2-memory-budget.txt),
[final](final-memory-budget.txt). They are not a 1 GiB installed-OS pass.

## Optional dependency measurements

[The comparison](module-diagnostic-comparison.json) and individual
[server](module-server.json)/[worker](module-worker.json) results are isolated
import diagnostics that deliberately stop before service creation. Each loaded
874 fewer modules, with sampled RSS reductions of roughly 52 MiB. Real service
readiness is proved by the independent tests above, not by these diagnostics.
No whole-application memory-compliance claim is derived from them.

## QA-only continuation and evidence recovery

The current application's fingerprinted manifest, supervisor, unified backend
and frontend assets were checked again against [the retained fingerprint](package-fingerprint.json).
Production source/build inputs were unchanged at that recovery checkpoint, before
the later [session-recovery correction](../SESSION-RECOVERY.md). The remote SHA and
exact successful CI run were also re-read, rather than inferred from a cached
`origin/main` tracking reference.

The installed-DOM QA observer now matches names before doing layout reads and
keeps a shared-ancestor style cache only within one observation. It still rejects
hidden controls; it does not modify the DOM, seed storage or replace UI writes
with an API. Three new observation regressions, together with the existing tests,
bring the local source suite to [55 passed, 0 failed](qa-unit-suite.txt). The
earlier application CI above ran 52; these are distinct test sets and runs.

The explicit resume boundary verifies the exact existing TEXT field before
continuing. CSV target names must be absent, and an exclusive intent file is
written before confirmation. A resumed attempt is labelled as resumed, not as
an uninterrupted round; error snapshots receive unique names so earlier failures
are not overwritten. These are QA-only changes, not a new production build.

## Installed OS and system-agent boundary

The independent older official fixture is **acdes 1.1.1 / Bun 1.4.4**, not the
paired 1.2.3 runtime. Its intentional ordinary-user upgrade retained the old
payload and signing/layout/database-version identity. The actual system launcher
opened this candidate and all four services reached readiness. Full installed
business, restart and unchanged-budget resource evidence must be recorded
separately; an upgrade is not a clean installation.

The retained [upgrade receipt](os/upgrade.txt), [service-readiness receipt](os/services-ready.txt)
and [restored login](os/login-restored.txt) belong to this installed candidate.
The [partial first core round](os/partial-core1.txt) retains its failure after
linked-record creation, real drag and entry into the custom-field phase.
A narrow subsequent DOM read confirmed the exact custom field existed once.
[Provenance](os/provenance.json) records SHA-256 of these exact-byte public logs;
the private credentials and raw authentication traces were not copied.

The last retained Dopa status lacks a configured model; it must be rechecked
before attempting genuine agent work. Neither the successful
developer actions nor the paired UI suite establish actual agent operation,
system risk approval or an official contest score.

The [archive checksum](archive.sha256) identifies the exact local tested package:
`artifacts/twenty-hardening-b786b13.tar.gz`. Final requirements remain tracked in
[REMAINING-GATES](../../REMAINING-GATES.md).
