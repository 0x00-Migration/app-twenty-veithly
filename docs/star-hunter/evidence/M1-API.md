# Backend checkpoint — not final UI acceptance

Recorded on 2026-12-04. This checkpoint demonstrates the packaged application,
not a replacement CRM, seeded demo database or Docker Compose deployment.

## Inputs and environment

- Twenty `v0.32.0`, commit `9cb4093b264af2a4f2edc8d2497fcd1e63a089d0`.
- Package built by acdev **1.2.3**; Linux x86_64 execution uses Bun **1.4.5**.
- The immutable Bun image is recorded in `upstream.lock.json`.
- Ordinary uid/gid **1000:1000**, networking disabled, project/package mounted read-only.
  Docker is the build/test harness, not a required service of the installed app.
- These container tests ran under the Apple Silicon host's amd64 emulation.
  They are not a clean Dopame OS installation or a real-window acceptance result.
- Tested supervisor `backend/server.js` SHA-256:
  `5263bddf6db5868ab4e9c0c650ebdc5bd943eafeb6ff004635de83263c83c6c9`.
- Tested unified `backend/vendor/twenty/twenty.cjs` SHA-256:
  `4574b307294d2441fecab74e173b3b48a44d794d4c2557f9117af9d78552a968`.

## Observed results

`scripts/test-package.mjs` passed in a serial run. Its assertions cover native
sharp encoding, the Bun Request-proxy regression, byte-accurate JSON response
lengths, migrations, server and worker readiness, upstream GraphQL signup and
workspace activation, complete service shutdown, and login to the same workspace
after restart. The signing configuration did not change. The retained output is
[package-serial.txt](package-serial.txt); its workspace UUID is synthetic QA data.

Four unit tests also passed on the Mac and independently on native Linux x86_64
with Node.js 22.16.0. The independently transferred source snapshot has SHA-256
`a0298dbfe4951cddd867df0b7dbc873b04076021207b03c45934c43f4c239ba8`.
That source-only check must not be described as running the complete Linux app.

## Failed attempts and remaining gates

A concurrent API / software-rendered 1.2.3 window run timed out at server startup
and exceeded the shutdown budget. A serial API rerun passed after stopping that
rendering session. The concurrency failure is retained in local
`artifacts/package-verification.log` and `artifacts/runtime-framed.log`; this is
not sufficient evidence to attribute every delay to hardware or to mark the UI
as working. Failure reporting now preserves the initial error and can terminate
the test's isolated process group.

The genuine window previously exposed reload-driven backend restarts, non-local
ES module loading and truncated chunked responses. Fixes have source/unit/API
coverage, but the whole UI flow still requires retesting. Five core UI tasks,
two-round excellent acceptance, clean Dopame OS installation, supervisor approval
and bonus features remain unpassed. No score or release-readiness claim is made.

## Reproduce

From a revision containing this migration, follow the root README to build, then
run `bun run test:package`. To discard all generated project inputs and rebuild
an exact Git revision in a new directory, run:

```sh
sh scripts/verify-clean-source.sh HEAD
```

The clean-rebuild directory and its evidence are intentionally retained on
failure. No push or remote branch change is performed by these scripts.
