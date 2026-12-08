# Pending-record focus ownership

## Installed failure retained

Installed run `48106964517` used the published `52c9d4c` package and the
`3f904f0` QA source. Fresh ordinary-user install, actual signup/workspace,
all first-round core workflows and the first complete restart passed. The
second round stopped after Add in People: a blank pending row was present,
the first existing row retained soft focus, and no first-name input appeared.
The scoped console was empty. The installed application's declared 512 MiB
window heap mapped to a finite 2 GiB process-group limit; pressure/OOM counters
were zero at failure. This was not an installed two-round pass.

The allowlisted artifact `16190245346` was checked against its published ZIP
digest `e178cfcb8552f86c0fd4f326e48ca8035140ac8b57da6e683c57bfc1f51e22b2`.
Its logs and original screenshot remain in
`artifacts/continuation-3f904f0/`; no records were recreated in that fixture.

## Independently reproduced state error

The actual prepared upstream `useCloseCurrentTableCellInEditMode` hook closes
whichever editor is currently active. The outside-click callback in a retained
soft-focus cell therefore also closes a different newly opened pending row if
the callback is delivered after the new editor opens. A deterministic
state-adapter regression failed before the correction (`false !== true`).
This reproduces the incorrect ownership behavior, not a complete native event
trace and not, by itself, proof of every cause of the installed failure.

The hook now optionally accepts its owner's row/column. The soft-focus callback
passes that position; a mismatch performs no state write. Explicit table
submit/cancel calls omit the optional position and keep their original behavior.
The earlier pending-row visibility correction is retained. No new creation,
retry, authorization exception or automatic data cleanup was introduced.

`scripts/test-record-table-focus.mjs` compiles the real hook and tests stale
row/column callbacks, the owning callback, and explicit table close. Its Recoil
adapter is a deterministic fixture; it is not a GUI acceptance claim. The full
compiled frontend regressions and 87 unit tests pass after the patch.

The corrected production inputs require their own exact-source hosted build,
published-package installed double-round/restart validation, and native suite.
Previous successful first-round and development results are not substituted
for those remaining checks.
