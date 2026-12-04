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

- [ ] Clean source preparation, frozen dependencies, community-only build.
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
  now have in-place startup / local-asset fixes, and explicit UTF-8 response framing
  is being retested. A successful API test does not waive these UI gates.
- [ ] Supervisor interaction / approved actions / distinct new features.
- [ ] Final README, clean rebuild and local substantive commit. No push without permission.
