# Migration work log

## Baseline

- Repository baseline: `1a64bc2`; pre-existing handoff documents, SDK and native-service scripts retained.
- Required SDK/runtime: **1.2.3**. CI and the checked-in SDK now use that exact version;
  Bun is pinned to 1.4.5. The FAQ's newer-version recommendation does not override
  the participant's explicit 1.2.3 requirement.
- Upstream selected for the first build: `v0.32.0`, commit and source hashes in `upstream.lock.json`.
  This is not the newest Twenty release. Its community boundary and reduced dependency surface are
  being validated before any claim of a working migration. Enterprise SSO is excluded, not unlocked.
- Native PostgreSQL 16.16 / Redis 7.2.17 payloads execute on Linux x86_64.
  Printing versions is not a database/queue readiness or application acceptance test.

## Gates (not passed unless evidence is recorded)

- [x] Clean source preparation, frozen dependencies, community-only build for `fa8da24`.
  Its clean export was rebuilt and passed the original account/workspace restart checks.
  Later changes must retain their own rebuild record; this does not certify new UI flows.
- [x] Packaged PostgreSQL / Redis initialize and stop as an ordinary user, without network access.
  `scripts/test-native.mjs`: two passes, SQL row and Redis AOF value persist, TCP disabled,
  sockets mode 0700, child PIDs gone after shutdown. Fixed a dangling Debian configuration-sample
  symlink in the original native staging script; rebuilt from the pinned images before retesting.
- [x] Unified server / worker entry, migrations, genuine account and workspace creation.
  `scripts/test-package.mjs` passed from the actual `.acde` package in the pinned Bun 1.4.5
  Linux x86_64 image, as uid 1000, with networking disabled and the package mounted read-only.
  Created and activated a workspace through upstream GraphQL; after stopping all services,
  signed in again and verified the same workspace and persisted signing settings. This is API
  evidence, not UI acceptance. Native sharp encoding and Request-proxy regression checks passed.
- [ ] Dopame 1.2.3 target runtime UI, five core tasks, second round and persistence.
  The real Linux x86_64 1.2.3 runtime exposed three separate issues: reloading the
  bootstrap document restarted the backend; backend-served ES modules were not local
  runtime assets; chunked API responses intermittently reached EOF. The first two
  now have in-place startup / local-asset fixes. Explicit lengths alone did not fix
  EOF; writing the body before a 100ms connection-close grace passed 100 state GETs
  and 100 read-only GraphQL POSTs in the actual offline Linux runtime. The genuine
  login dialog renders without fake background records. Full Linux UI registration
  was blocked by tool safety and was not retried through another route.
  Metadata cache body consumption and cache-key isolation have compiled-source
  regression tests. Extended API round one passed linked records/custom fields/stage,
  but shutdown timed out before round two; the shutdown fallback has unit coverage,
  not a completed expanded business restart acceptance. See `evidence/M1-RUNTIME.md`.
  Redis/Nest teardown errors caused by simultaneous process-group termination now
  have compiled-source lifecycle regression coverage. The actual Linux runtime
  repeated 200 read-only requests and shut down without those unhandled errors.
  That is not a substitute for replaying the expanded business suite.
- [ ] Supervisor interaction / approved actions / distinct new features.
- [x] First substantive local commit: `fa8da2461d0daa79a007e3ec9494c9b2356fc0c8`.
- [ ] Final acceptance README and release-level clean rebuild. No push without permission.
