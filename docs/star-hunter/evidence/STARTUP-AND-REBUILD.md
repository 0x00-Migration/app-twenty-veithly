# Startup diagnostics and repeatable dependency retrieval

This record follows `0a4b350`; it does not replace the byte-specific
`release-85dc978` UI receipts. All accounts and data used by the tests are
synthetic. No remote submission or official score is inferred.

## Observations, not inferred passes

The independent `0a4b350` source export failed with exit **1** during immutable
Yarn dependency retrieval: multiple TLS connections closed before completing.
The original log and exit status remain at
`artifacts/clean-0a4b350-cached-source.{log,exit}`. No frontend or backend build
success is inferred from that failed run.

The installed official OS uses **acdes 1.1.1 / Bun 1.4.4**, with an external
acdev 1.2.3 test driver. Its prior worker startup exceeded the bounded deadline.
A diagnostic supervisor, built from source and installed only after verifying
both old and new hashes, emits child loading milestones and disables startup
log buffering. The original installed supervisor is retained. Authentication,
private service paths, the sandbox and the readiness/deadline rules are unchanged.

That actual launcher-started, sandboxed diagnostic reached **ready** for the
migration, API and worker. The subsequent frontend evaluation timed out; the
probe therefore exited **1**, not a UI pass. The retained journal and screenshot
do not establish that the sign-in form was actionable. CPU contention and
logging differed between runs, so this is not a controlled performance benchmark
or proof of a single root cause. The application was subsequently closed through
the normal window action and its backend stop was observed.

Local evidence: `artifacts/worker-diagnostics-1/` and
`artifacts/twenty-sandbox-ready.png`. Broad guest journals and diagnostic process
state stay local; they are not part of the public evidence allowlist.

## Application and build changes

Four optional Google integration providers previously imported the whole Google
API SDK while the local CRM was starting. They now import that same, frozen SDK
inside their existing asynchronous integration methods. No client implementation,
authorization check or dependency version is replaced. Core offline startup no
longer needs the unused Google API definitions.

Compiled-source regression verifies that constructing the providers does not
load `googleapis`, invoking them constructs genuine OAuth/calendar/mail clients,
and credential lookup failures still propagate. These assertions perform no
external API requests. They do not claim the externally authenticated integrations
have passed end-to-end testing.

Yarn download archives are now retained in `.cache/yarn`, or in the absolute
directory selected by `TWENTY_YARN_CACHE`. An interrupted container no longer
discards successfully downloaded archives. Immutable lockfile installation,
checksum failure rejection and strict TLS verification remain enabled. The build
uses the official npm registry and eight concurrent downloads. Cached downloads
are not compiled files, `node_modules`, or substitutes for a clean source build.

The payload audit also checks that the bootstrap HTML's exact JavaScript and CSS
filenames exist in the packaged local web assets, rather than only checking for
some entry module.

## Completed candidate regressions

- All **24 unit tests** passed; Linux 1.2.3 check, build and payload audit passed.
- Actual compiled upstream tests passed for lazy Google imports, metadata cache
  isolation, authentication error codes, authorization and Redis shutdown.
- The actual package suite exited **0**: two different non-root installation
  checks, private database/Redis service rounds, two CRM business rounds, expired
  and malformed-token refusals, server-enforced workspace isolation, real local
  tools and actions, and complete service restart with preserved records.
- Frozen dependency retrieval with the persistent download cache completed with
  exit **0**, including 4,163 packages and immutable installation. This is a
  dependency retrieval result, not yet the new commit's complete clean rebuild.

Logs: `artifacts/lazy-google-{unit,build,package}.log`, accompanying exit files,
and `artifacts/persistent-yarn-retrieval.{log,exit}`. The new full source rebuild,
native UI revision check, installed-OS UI and genuine system-agent approval must
be recorded separately when they actually finish.

## Stale incremental frontend discovered before release

The incremental package's bootstrap and assets agreed with each other, but its
entry `index-BRtm6o3u.js` predated the committed persistent **Open record** control.
Thus an existing-file check alone was insufficient, and its API passes must not
be promoted to a current-source UI pass. No such incremental archive is the final
release artifact.

The Vite build now records a deterministic digest of all declared frontend adapter
inputs and the actual compiled JS/CSS files. Staging and payload audit verify that
record, the exact bootstrap HTML and every recorded asset. The record is created
only after a successful Vite execution with unchanged inputs, not while staging
an old build directory. A regression rejects absent provenance, changed source,
different bootstrap HTML, changed compiled code and escaping asset paths. A fresh
source build is required to produce the new provenance; old generated assets are
not re-labelled. With this regression, the unit suite contains 25 tests.
