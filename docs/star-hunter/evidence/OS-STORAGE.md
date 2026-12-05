# Installed-OS private storage compatibility

## Reproduced platform difference

The separately fetched official OS fixture reports acdes **1.1.1**, not the
paired 1.2.3 runtime. Its application sandbox puts HOME on tmpfs and binds the
page's storage and declared private filesystem root, but does not bind the
backend's `ACDE_APP_DATA` directory. A minimal installed counter application
reported launch **1**, was normally closed and reopened, and again reported
**1**. The corresponding host `acde/apps/<id>` directory did not exist. Merely
declaring `fs:true` did not change the backend data path or fix that counter.

This is distinct from an API or a database error. Earlier readiness in that
fixture cannot establish persistence. The failed c721c45 OS upgrade script
refused to proceed because its prerequisite initialized host data did not
exist; it did not install c721c45 and did not delete a database.

## Application correction

`src/data-directory.mjs` checks the current Linux mount table before initializing
the real database. A normal disk-backed runtime data directory stays unchanged.
For a temporary runtime path, only the exact, explicitly mounted app-private
filesystem can be selected. The application declares `fs:true`, with **no shared
folders, arbitrary-path, terminal or network capability**. Its compatible layout
is `acde/files/twenty/backend`, private mode 0700 with a versioned marker.

A marked layout remains selected if a newer OS later supplies the normal
runtime mount. Conflicting existing directories, unknown private data, symlinks
or a missing persistent mount cause a visible error without moving, resetting
or deleting any data. The selected path is passed to the real child processes;
PostgreSQL, Redis, uploads and signing settings all share that same layout.

## Actual installed-OS test of the production selector

The source fixture `scripts/qa/storage-probe` imports the production selector,
but has a different app identity and can write only its own synthetic counter.
It cannot access Twenty's database or credentials. The ordinary desktop user
installed its checksummed package and opened it through the system's normal app
opening mechanism. A normal close, a confirmed gone window and a new open gave:

| Check | Observed result |
| --- | --- |
| First launch | `count:1`, `storage:private-fs` |
| Second launch | `count:2`, same selected directory |
| Independent host read | Counter file contains `2`; layout marker names only `twenty-storage-qa` |
| Package SHA-256 | `675684b7e2ba541f8cc327fd120808569d5dc4bfb1b95171774cc77daf6e8f47` |

Raw synthetic receipts: `artifacts/os-storage-qa-round1.json`,
`os-storage-qa-round2.json`, `os-storage-qa-restart.log`.
The older manager's `open` RPC replies `null` even when it opens the window;
that error is retained and a separate page/readback assertion establishes the
actual outcome. No business write is automatically repeated on an RPC error.

Three new filesystem/mount tests pass; the complete adapter unit suite has
**33 passing tests**. The resulting e050c72 application subsequently completed
an independent full source rebuild and a new complete native 1.2.3 UI/action/tool
suite, both exit 0. Its immutable archive also installed into the actual old
OS, opened from the launcher, reached real four-service readiness and rendered
the genuine sign-in page. A normal whole-app close/reopen again reached ready
and preserved signing/layout/version hashes and the PG_VERSION inode/mtime.
See [exact release evidence](release-e050c72/README.md).

This does not claim that old-OS account/workspace creation or full business UI
passed. The old manager's input RPC cannot route to the independent page, and
the hardware-input diagnostic was blocked by the execution platform safety
check and not executed or circumvented. Latest read-only Dopa status has no
configured model and reports runsIn:none. These are separate remaining
acceptance prerequisites, not passes.

## Separate memory findings

The exact c721c45 application completed its independent clean build and a new
full native 1.2.3 suite, both exit 0, including both core rounds and two complete
service restarts. Its 1 GiB/no-extra-swap SwiftShader QA container separately
failed with an OOM kill. The successful unconstrained suite had a measured
cgroup peak of 2,845,224,960 bytes, including the development CLI, renderer,
test driver and application processes; it is not the installed OS's footprint.

Changing a tiny probe's documented per-window `heapMb` to 512 did **not** change
the old OS's 1 GiB application cgroup limit. Two diagnostic Node backends under
a 768 MiB container limit also failed (192 MiB V8 heap: JS OOM; 256 MiB: cgroup
OOM). Node has not been selected as the production runtime and no system memory
limit or sandbox policy was changed to obtain a pass.
