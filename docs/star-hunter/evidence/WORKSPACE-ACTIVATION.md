# Installed workspace activation: observed failure and correction

## Actual older-OS observation — 2026-12-06

The installed e050c72 package was used without changing its code, the old OS's
sandbox policy, or its original `memory.max=1073741824`. The guest remains
acdes 1.1.1 / Bun 1.4.4; its external driver is acdev 1.2.3. This is separate
from the paired 1.2.3 development-runtime suite.

The documented `acdev input desktop` path successfully delivered real pointer
and text events to the application, using its observed window rectangle and
read-only DOM geometry. A blank-area click removed textbox focus, a textbox
click restored it, and a synthetic text event changed the real input value.
The new QA helper refuses hidden, ambiguous, unfocused, scaled or off-screen
targets and waits for separately delivered resize notifications to agree.
It does not use QMP, evdev, injected DOM events, DOM value assignments, hidden
manager methods, or additional application capabilities. The previously
blocked hardware-input attempt remains blocked and was not retried.

The existing synthetic signup completed once. The workspace activation request
then received HTTP 502 after approximately 120.6 seconds. The installed proxy's
journal explicitly recorded `Upstream request timed out.` No activation was
resubmitted. After the official reload (which restarted the whole application
on this old OS), the declared read-only workspace action confirmed:

```json
{"activationStatus":"ACTIVE","displayName":"Star Hunter Installed OS","id":"138b75ff-b4ab-4603-bab9-d2004a958145","metadataVersion":2}
```

The real profile, skip-sync and skip-invite controls subsequently entered that
same workspace and its actionable Companies view, with no new console errors.
A company was then created and reopened through native input. Thus the write
completed despite its lost response; this was not a failed click or evidence
that a second write was needed. The initial timeout/reload is a **failed
seamless-install attempt**, not a full excellent-quality pass.

Private logs retained outside Git include `os-e050-desktop-onboarding*.log`,
`os-e050-profile-resume.log` and the partial `os-e050-core-round1*.log` files.
The table-row diagnostic revealed that the old renderer returns zero rectangles
for real `tr` nodes while their descendant controls have valid rectangles; QA
now scopes rows structurally and obtains click geometry from the actual control.
These DOM-based transcripts are **not** system semantic-tree or agent evidence.

## Application correction

`src/request-budget.mjs` keeps normal private requests at 120 seconds. Only a
POST to `/graphql` labelled `x-dopame-long-operation: workspace-activation`
receives a bounded 300-second inactivity budget. This header grants no access;
the existing authentication/workspace checks still apply.

The genuine upstream activation form uses `useLocalWorkspaceActivation.ts` and
`workspace-activation.mjs`. It submits **once**, displays elapsed progress, and
confirms the real authenticated workspace with network-only reads. `ACTIVE`
must match both the expected workspace ID and requested name. Lost responses
can be reconciled without repeating activation. Pending/ongoing states never
grant readiness; authorization failures and workspace/name conflicts remain
failures. A hard 600-second observation limit and window cancellation abort
pending client work. The explicit **Check existing workspace** control only
reads; it cannot submit activation, reset a status, overwrite a name or delete
data. Repeated Continue clicks are blocked after the first attempt.

## Verified correction scope

- All **47 unit tests** passed, including bounded budgets, exactly-one mutation,
  real-state confirmation, wrong-workspace/name refusal, authorization errors,
  lost-response recovery, read-only recheck and cancellation.
- The compiled actual Apollo factory regression passed: custom request headers
  survived, a simulated lost activation response caused one write only, and a
  network-only read confirmed the expected workspace. This is a transport
  regression, not installed-OS UI acceptance.
- The complete upstream frontend/backend recompiled, acdev 1.2.3 checked and
  built the Linux package, and the payload audit passed. The actual package's
  two ordinary-user installers, private PostgreSQL/Redis rounds, two CRM API
  rounds, genuine worker consumption, tools and complete restart all passed;
  the combined local build/package command exited **0**.

This local iteration used verified frozen download/dependency caches; it is not
the new revision's independent clean-source proof. Its hosted clean build,
paired native UI suite, and fresh installed-user activation/business checks
must be recorded separately before promoting this correction to a final
verified release. No prior e050c72 UI result is silently inherited.
