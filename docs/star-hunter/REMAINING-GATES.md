# Final acceptance gates

## Required toolchain: 1.2.3 only; system identity is separately pinned

The entrant reconfirmed the exact stable version. [Target qualification](TARGET-1.2.3.md)
is mandatory before interaction: verify exact CLI/SDK/paired runtime 1.2.3 on
both controller and guest. The system is independently versioned, so the earlier
`acdes == 1.2.3` condition was incorrect. Its replacement pins the official image's
exact package versions and installed/live binary hashes; it does not accept an
arbitrary same-contract system. See [correction](evidence/PAIRING-CORRECTION.md).
The old 1.1.1 system remains retired, with its disk/data retained. No old-system
result closes a current integration gate. The pinned official image's own
toolchain and system fingerprints have now been verified; workflow results must
still come from actual installation, UI operations and preserved-data restarts.
All older results below retain only their historical, explicitly stated scope.

The corrected hosted run `47745357425` for `eb293b2` passed the real 1.2.3
qualification, rebuild and offline package tests (68 local unit tests). The
strict-native full suite at `3702511` also exited 0. The newly checked official
2026-12-05 image bundles SDK 1.2.3 and independently versioned acdes 0.2.1-ces.7.
Its initial refusal was caused by our incorrect version-equality condition and
is preserved as historical evidence. The corrected fingerprint guard passed
on the real image; actual workflows must now establish integration results.
[Read the separate exact-version evidence](evidence/target-1.2.3/README.md).

The session-recovery application `90abc99caf90dfa197c5613059d5e54d4567b8b9`
passed its own hosted build (run `47732062587`, 62 units and the full package
suite) and complete paired native workflow (exit 0). The first email-navigation
failure and the QA-only initial network wait are explicitly retained in
[the exact release evidence](evidence/release-90abc99/README.md).
Installed-system, original-budget and real-agent gates remain separate.

The same `90abc99` archive has now completed ordinary-user package-only upgrade,
actual launcher opening, real service readiness and reviewed sign-in rendering
in the old fixture. The initial readiness RPC timeout remains recorded. The next
login request was platform-safety-blocked before execution, not rerouted or
replaced by API/SQL work. No full installed business or clean first-use pass is
claimed. [Installed receipts](evidence/release-90abc99/README.md#separate-installed-os-result).

## Previous evidence — b786b13

The exact pushed application revision `b786b13606e3536e21a83da88ce9c55d36a9e260`
passed hosted CI `47648923986` and its own complete native 1.2.3 workflow,
including two data rounds, all four tools and two full service restarts.
[Previous release evidence](evidence/release-b786b13/README.md) retains the exact
payload, checksums, lifecycle counts and scoped console results. Its build ran
52 unit tests; the later QA-only observation improvements pass all 55 local tests.

The old installed system has genuinely restored the existing account and
workspace, created linked Hardening records and dragged the opportunity. Its
field-stage read-only observation timed out; a later narrow read confirms the
exact custom TEXT field exists once. A resumed run is not an uninterrupted
stability pass. Full installed rounds, constrained resource stability, fresh
installation and actual system-agent operation/approval remain open.

## 2026-12-06 update

The `1f4c46c` hosted rebuild and complete paired native suite have now passed;
[archived evidence](evidence/release-1f4c46c/README.md). Its separate old-OS
restart exposed a too-short native database probe. The subsequent bounded
recovery/optional-module correction has passed **52 units and a complete actual
package suite**, but needs its own native and installed verification. See
[specific correction and diagnostic boundaries](evidence/NATIVE-RECOVERY.md).

Official SDK desktop pointer/text input now reaches the installed application;
no blocked hardware-input method was retried. Real signup/profile and one saved
company have been observed. The next blocking defect was an actual 120-second
workspace-activation response timeout despite eventual ACTIVE state. The bounded
progress/read-only-confirmation correction has passed 47 units and full actual
package regression. Its own hosted clean build, native window suite and fresh
installed-user business rounds must be completed separately. See
[the specific failure and correction](evidence/WORKSPACE-ACTIVATION.md).

The entries below retain the named revisions' results. Genuine system-agent
operation/approval still needs its own working, authorized model connection.

This checklist records results and prerequisites, not a self-awarded score.
Do not erase failures, count a developer action as system approval, or replace
installed-window tests with direct SQL/API writes.

| Gate | Current evidence | What closes it |
| --- | --- | --- |
| First real repository push | Done: `2177a16`, actor `veithly`, 2026-12-05 14:26:15 Beijing time. [Receipt](evidence/published-2177a16/README.md). | Already closed for the initial push. Final changes still need remote SHA and CI verification. |
| Independent hosted source build | Done for current application `90abc99`: GitHub run `47732062587` passed the full build, offline real-worker/persistence tests and artifact upload. Earlier exact runs remain separately archived. | Keep a successful run attached to the final `main`; backend CI does not replace native UI. |
| Native 1.2.3 complete application | Done for `90abc99` in the recorded complete rerun: real signup, both core rounds, actual dragging/pickers, two complete restarts, four tools, scoped zero new console errors. [Current evidence](evidence/release-90abc99/README.md) retains the initial pre-signup failure too. | Revalidate changed application inputs or a different release artifact; do not infer installed-system stability. |
| Actual background queue consumption | Done in the current package suite: real creation/update timeline output, original IDs retained after full restart, new events consumed by the restarted worker. | Keep the augmented package suite passing; worker readiness alone is not the proof. |
| Clean installed target system, full business workflow | Open. The `90abc99` archive upgraded, launched and reached real ready/sign-in in acdes 1.1.1/Bun 1.4.4. Its next login call was safety-blocked before execution. Earlier revisions' partial business data are retained, not counted as this release's pass. | A normally authorized interactive target must complete fresh account/workspace creation and all five UI workflows twice on preserved data, then a whole-app restart. Do not reroute the blocked login or infer success from older partial runs. |
| Resource-constrained business stability | Open. Installed startup/restart had zero OOM under the original 1 GiB limit; no full 1 GiB business pass. Standalone software-graphics test was unconstrained. | Run actual business UI under the evaluation system's unchanged policy; record peak/current memory, reclaim/OOM counters, errors and observed responsiveness. |
| Real system-agent UI operation | Open. Latest read-only Dopa state: enabled, no configured model, `runsIn:none`. An actual read-only UI request returned a general failed-request message; [receipt](evidence/published-2177a16/system-agent-readonly-attempt.json). | Configure an authorized model through system settings, then have the actual agent perform the five workflows and retain result/evidence. No API keys in the repository or chat; do not claim the generic error establishes a unique cause. |
| Real system-agent direct calls and approval | Open. Four developer actions work, including three business writes; receipts explicitly say `approved:false`. | Actual agent calls must cover linked-record creation, stage change and custom text field; retain the actual risk decision, completed record readback, refusal and workspace-boundary evidence. Do not force an approval flag. |
| Four new feature claims | Implemented and native-tested in 90abc99: snapshot differences, per-currency scenario, deduplicated follow-up, relationship review. [Upstream distinction and reproduction](FEATURE-DELTA.md). | Retain exact upstream-delta and repeatable saved-result evidence. Final acceptance belongs to the organizers. |
| Formal registration | Confirmed on the actual official page in the existing `veithly` session: “你已经报名”; Twenty is listed in the entrant's claims. [Minimal privacy-preserving receipt](evidence/published-2177a16/registration-status.json). No form, account or registration data was changed. | Closed. Do not create a duplicate registration or claim. |
| README-only reproduction | Open for the full installed workflow; source-build and native QA instructions have actual evidence. | A clean target follows README without undocumented fixes; archive the final result against the final remote commit. |

## Safe continuation

First read the current installed page and saved test-intent files. A timed-out
input may have completed; never blindly repeat signup, import or a mutation.
Preserve existing data, failed evidence and immutable package archives.

Use the SDK/CLI's supported controls. The old fixture's hardware-input diagnostic
was previously refused by the execution platform; do not retry it through another
channel. A healthy page, a `ready` status or a modified checklist is not a UI pass.

The model connection and official-version system prerequisites must be resolved
before real-agent evidence can be obtained. Do not borrow secrets from unrelated
applications, use arbitrary third-party credentials, or emulate an approval.
