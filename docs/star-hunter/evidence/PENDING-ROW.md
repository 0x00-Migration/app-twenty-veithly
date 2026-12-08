# Pending record editor visibility

## Observed installed failure

Installed run `47864726295`, using the immutable `8a115c8` package and QA
revision `37b59a1`, completed a fresh account/workspace, all first-round core
operations, a complete application restart and the first-round readback.
The second round stopped at the new contact's first-name input. Its screenshot
shows an empty draft row, not a name editor. The scoped console had no new
errors; the resource sample had zero high/max/OOM events under the manifest's
finite 2 GiB policy. The run remains failed, not a double-round pass.

## Reproduced component defect and minimal correction

The pinned upstream `RecordTableCells` renders empty placeholder cells when
`inView` is false or not yet reported, including a freshly created pending row.
The component's actual React/context branch regression failed before the fix:
`isPendingRow:true`, `inView:undefined` selected `empty`, not `visible`.
The native renderer has separately been observed to report zero-size table-row
rectangles while their children have nonzero geometry. This is consistent with
the installed failure; it is not evidence that all historic timeouts had this
same cause.

The patch always renders the one pending row, alongside already-visible or
dragged rows. Ordinary offscreen rows remain virtualized. No record ID, API,
permission, authentication, save operation or retry behavior is changed.

`scripts/test-record-table.mjs` compiles the real prepared upstream component
and its actual React context, with 12 visibility combinations. Only the two
heavy leaf renderers are sentinel components, so this is a branch regression,
not proof of real input or of the installed workflow. It runs as part of the
standard frontend regression. New exact-commit hosted build and complete
installed-system results must be recorded independently.

The local single-Add diagnostic had an expired synthetic session and returned
to sign-in; it submitted no record name or business write and is not a passing
reproduction of the two-round scenario. Its log and the intentionally failed
component baseline are retained in `artifacts/person-draft-followup/`.

## Independent hosted bootstrap failure

The first exact-source build, run `48098063472` for `8fcc0cb`, failed before
application compilation: the old `pkgs.dopame.ai` alias did not resolve. Piping
the failed download directly into `sh` also hid the failure until `acdev` was
not found. Both hosted workflows now fetch the installer from the immutable
official 1.2.3 source commit, verify its SHA-256 before execution, and use that
release's canonical `dl.0x00.community/acdev` distribution explicitly. Its full
1.2.3 checksum manifest was compared byte-for-byte with the previously verified
manifest. There is no fallback to a newer version or an unverified binary.

The corrected exact source `52c9d4c` passed hosted run `48099710204` and its
published archive was independently checksummed. The next installed workflow,
`48102647775`, was stopped after 1,038 seconds in host preparation, before
any guest/app acceptance. Its retained log shows repeated 30-second stalls at
the GitHub runner's regional EC2 Ubuntu mirror; transfers switched to the
official HTTPS Ubuntu archive completed. The two host workflows now select that
signed archive and bound preparation/download time. They do not change the
guest's repositories, memory policy, sandbox or application test results.
