# Native recovery and optional-module hardening

## Failure that motivated this change

The older installed fixture accepted the ordinary-user upgrade to `1f4c46c`
without altering signing settings, data layout or the PostgreSQL version file.
Its next start failed while the real database was still starting: the native
readiness loop expired and its `pg_isready` process had a three-second budget.
The application preserved its data and showed an error; this is not a passing
installed-business result. The full paired native suite for that revision is
separately archived in [release-1f4c46c](release-1f4c46c/README.md).

## Production changes

Native PostgreSQL/Redis readiness now shares the existing bounded five-minute
startup policy and reports elapsed progress. PostgreSQL probes have a bounded
ten-second connection wait inside a fifteen-second process deadline. Only a
successful probe from the still-live service permits readiness. Process exits,
cancellation, expired deadlines and late probe results remain failures. Existing
clusters are never reinitialized to recover from a timeout.

Unselected Sentry instrumentation, the SVG/mail DOM, and the image runtime are
loaded only when their actual functions are requested. Mail templates import
the identical locked component implementations instead of the broad export
entry. TypeORM 0.3.20 loads its original SQL/JSON highlighter when formatting is
requested, rather than during every server/worker startup. The dependency patch
checks the exact version and source anchors and records itself in the shipped
third-party notices. No console/SQL errors, sanitizer, image conversion, services,
authentication rules or selected remote-provider implementations were replaced
with stubs.

## Completed local candidate checks

The combined command in `artifacts/recovery-final-package.log` exited **0**:

- **52 unit tests**, including native readiness, cancellation/late success,
  version-guarded dependency patching, activation idempotency and existing cases.
- Actual compiled exception/cron clients, metadata/authentication, Redis
  lifecycle, image-upload PNG resizing with the shipped sharp/libvips, original
  SVG and mail sanitization, and actual password-reset/invitation rendering.
  The mail transport is a synthetic capture; no email was sent.
- Actual packaged TypeORM SQL/JSON formatting and visible error logging, two
  non-root installers, private native-service persistence, both CRM API rounds,
  real worker consumption, tools/actions and complete service restart.
- SDK/build checks fixed to 1.2.3, frontend provenance verification and payload
  audit: **54,584 files and 3,056 confined relative links**.

The first additional sanitizer regression selected the upstream development
install's unbuilt old Sharp and failed. The corrected test deliberately resolves
the exact native dependency that `stageDependencies` already ships; it performs
real image work, not a mock. That failed log is retained, not rewritten as success.

The isolated import diagnostic stopped before Nest service creation. Its sampled
RSS fell from 425,177,088 to 370,376,704 bytes for the API graph, and from
408,768,512 to 353,349,632 bytes for the worker graph. Each loaded 874 fewer
modules; Sentry, jsdom, DOMPurify, Sharp, the broad email entry and highlight.js
were absent from both cold graphs. These are **import-only measurements, not
whole-app readiness or a 1 GiB business-compliance result**. The initial graph
guard also retained the observation that TypeORM still loaded the highlighter
before the additional dependency patch.

## Pending release gates

This hardening changed application inputs. Its own commit `b786b13` subsequently
passed hosted run `47648923986` and a newly executed complete paired native UI
workflow; [exact evidence](release-b786b13/README.md) is retained. These are not
inherited passes from an earlier revision. The full installed-OS business/resource
checks and real system-agent acceptance remain open.
The old fixture remains separately identified as acdes 1.1.1/Bun 1.4.4. No system
memory limit, sandbox policy or hardware-input permission was changed. Actual
Dopa model operation and risk approval remain separate, unresolved gates.
