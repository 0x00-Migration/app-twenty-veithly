# Session recovery after a failed installed-system continuation

## Observed failure, not an installed acceptance pass

The installed `b786b13` candidate had retained its actual account, workspace,
linked Hardening records, pointer drag and custom TEXT field. A narrow read
confirmed the exact field before resuming; the test did not create those objects
again. The continuation failed while opening the existing company and ended on
`/welcome`, before filling the field or confirming any CSV import.

The real window's error list included an absent metadata ID in
`RecordActionMenuEntriesSetter`, a missing authentication token for the views
query, and an unhandled Apollo rejection. Request summaries also showed local
GraphQL 502 responses after long waits. The minified stack was traced in the
actual fingerprinted asset to the strict lookup used by the record-action menu.
This does not establish a unique cause for all earlier resource/time-out failures.
No account, token expiry, database or runtime resource policy was changed to
turn the failed run into a pass.

## Reproduced implementation problem

An offline fault-injection test used the actual compiled upstream ApolloFactory
and a synthetic fetch transport. On the unmodified `b786b13` implementation,
one failed refresh connection invoked the unauthenticated/sign-out callback.
The regression failed with `actual: 1, expected: 0`. Inspection also showed that
the rejected renewal was swallowed before forwarding the original operation.

The failed baseline is retained at
`artifacts/resume-b786-qOfFQBYm/auth-recovery-baseline.log` with exit 1.
It is an intentionally failing regression, not a successful UI run. No real
password or token is used in the fault-injection fixtures.

## Correction and preserved security boundaries

`src/dopame/auth-renewal.mjs` coordinates only pending renewals for an identical
endpoint and refresh token. Core and metadata clients use the same backend's
core GraphQL renewal endpoint. Pending entries are bounded and removed on both
success and failure; there is no persisted or settled refresh-token cache.

The Apollo patch forwards a rejected operation only after a valid renewal in
the same session. It does not sign out on a timeout, network failure, server 5xx
or malformed transport response. The pinned server's explicit refresh refusals
still reject authentication. A late result cannot restore a logged-out session,
overwrite a different account, or sign out a newer login. A late auth refusal
can use only that factory's confirmed renewal; it cannot rotate an old refresh
token again or replay the operation under a different account. No business
mutation with partial data is replayed. The earlier no-network-retry policy for
business mutations remains in place.

`selectedActionMetadata` prevents the action-menu effects from mounting while
their selected metadata is absent, stale, or unselected. It does not fabricate
metadata, relax server permissions, or globally suppress the strict metadata
lookup used elsewhere. Valid actions still operate on the original metadata.

## Test scope and reproduction

`tests/session-recovery.test.mjs` checks coordination, isolation, cleanup,
credential equality, error classification, resource bounds and metadata selection.
`scripts/test-auth-recovery-cases.mjs` runs the genuine compiled ApolloFactory
against synthetic fault cases: refresh failure, concurrent core/metadata renewal,
each definitive refusal, late errors/successes after account changes, partial
mutations and invalid responses. All these checks passed after the patch.

Run the unit suite with `node --test tests/*.test.mjs`. The standard build runs
the compiled regression through `scripts/test-frontend.mjs`, followed by the
real Vite build. The separate attempted server-render component fixture hit
Emotion CommonJS/ESM and Vite SVG-alias harness incompatibilities; its failed
logs were retained, and it is not counted as a passing component/visual test.
No mock rendering implementation was substituted to declare success.

The recovered `artifacts/resume-b786-qOfFQBYm/session-full-build.exit` is 0.
Its log includes the real frontend/backend build, package audit, both ordinary
installer identities, private service persistence, worker consumption and both
CRM API rounds across full service restart. A subsequent local unit run passed
62 tests; the provenance check confirms the current frontend inputs match the
emitted payload. These are local results, not hosted or installed UI acceptance.

The exact `90abc99` hosted build and complete paired native workflow have now
passed independently; [their evidence](release-90abc99/README.md) includes the
first pre-signup UI failure and subsequent QA wait adjustment. Prior `b786b13`
results remain historical and were not reused to certify the correction.
The full installed-system workflow, original
resource-limit stability and actual Dopa operation/approval remain separate
acceptance gates until their own results are recorded.
