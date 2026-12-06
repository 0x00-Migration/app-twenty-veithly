# Verified activation correction — 1f4c46c

Exact application source: `1f4c46c2ee1c142d1f2c7ce2f1506850b67876b9`.
This is the bounded workspace-activation progress/readback correction, not a
claim that the subsequent readiness/resource changes have passed.

## Completed checks

The [hosted CI receipt](ci-receipt.json) identifies GitHub run `47614124055`,
the exact commit above and a successful independent source rebuild, offline
package/persistence regression and artifact upload.

The [local checks](local-build-checks.txt) and [47-test result](unit-suite.txt)
record the working-copy build, actual compiled Apollo transport regression,
native payload audit and package business tests. This local build reused
immutable dependencies; the independent hosted build is recorded separately.

The [complete native workflow](native-suite.txt) exited 0 using the genuine
Linux x86_64 CLI/SDK/paired runtime 1.2.3 and Bun 1.4.5:
[toolchain](toolchain.txt), [QA image](qa-image.txt),
[source/payload fingerprint](package-fingerprint.json),
[frontend provenance](frontend-provenance.json).

It created a new account/workspace through the actual window, completed two
business rounds in the same workspace with real pointer dragging and native
CSV selection/mapping, exercised all four local tools and the declared actions,
and rechecked both rounds and settings after two whole-service restarts.
[Lifecycle counts](lifecycle.json) show three ready states, three PostgreSQL
shutdowns and three Redis exits; the [container exited 0](container-state.txt).
The allowlisted `native/` receipts retain actual relationships, values, saved
reports and scoped console checks. Local action receipts remain `approved:false`.

The immutable local package archive hash is in [archive.sha256](archive.sha256).
No private test account credentials, databases or raw authentication traces are
included in this evidence directory.

## Separate installed-OS result and remaining limits

The old fixture is acdes 1.1.1/Bun 1.4.4, not the paired environment above.
An intentional ordinary-user upgrade to this package retained the prior package
and existing signing/layout/cluster-version identity. Its next startup then
failed because the old native PostgreSQL readiness window expired while the
real cluster was still starting. Existing data was preserved. That failure is
not a successful installed business or seamless first-install result.

Earlier old-OS account activation had actually completed despite a 120-second
lost response; a reload and explicit profile continuation were required. Those
observations explain this correction but do not erase the failed first run.

The complete paired native suite was not a resource-constrained OS test and did
not execute screenshot assertions. Actual system-agent UI operation, risk
approval, full installed-OS business rounds and resource compliance remain
separate gates. See [remaining gates](../../REMAINING-GATES.md).
