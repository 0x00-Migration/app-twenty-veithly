# Development-only native renderer fixtures

For the separate installed OS test, open **Actions → Installed OS integration
(SDK 1.2.3) → Run workflow** on `main`. The prefilled source, build run and
tar SHA-256 identify the [verified release](../../docs/star-hunter/evidence/release-860be07/README.md).
To test a different archive or replace an expired artifact, set all three
inputs from the same successful **Check and build** run. Use the digest of
the inner `.tar.gz`, not the GitHub artifact ZIP digest. The guest uses an
isolated KVM disk and synthetic records. This workflow is manual, not a step
in the end-user installation.

## Required stable version

Run `node scripts/qa/target-version.mjs` before native work. All acceptance
drivers also enforce this check themselves. For installed-system work, run it
with `--installed` on the VM controller. The guest's own CLI/SDK/paired runtime
must be 1.2.3 and match the official executable hash. The independently versioned
acdes system must match the exact official fixture's package and live binary
fingerprints in `system-target.mjs`; it is not relabeled 1.2.3. Unknown systems,
changed binaries and the retired 1.1.1 fixture are refused before interaction.
The guard proves identity, not compatibility or an official evaluation result.
See `docs/star-hunter/TARGET-1.2.3.md`.

## Rebuild the test tooling

```sh
docker build --platform linux/amd64 -f scripts/qa/runtime.Dockerfile -t twenty-runtime-qa:1.2.3 .
```

The Dockerfile declares the test image inputs instead of depending on an
undocumented local image. Its operating-system library packages are QA tooling,
not Twenty release inputs; the release build images/services are independently
pinned in `upstream.lock.json` and the native build scripts. On an ARM development
host, `os-vm.Dockerfile` can create an ARM QEMU host for an isolated x86_64 official
OS image. Do not replace another app's VM or modify the immutable base image.

## Complete Linux x86_64 runtime (preferred)

After building the package, set `TWENTY_QA_IMAGE` to an explicitly verified image
containing the official acdev/runtime 1.2.3 and its Linux GUI libraries. Set
`TWENTY_QA_VULKAN_DIR` to the directory containing a compatible SwiftShader Vulkan
ICD and library (used only on the development machine, never shipped in Twenty).
Run `sh scripts/qa/start-linux.sh`. It launches the genuine frontend and all four
backend processes together, as an ordinary user, with networking disabled and the
package mounted read-only. No ports are published.

In another terminal, inspect with
`docker exec -w /package twenty-linux-qa /opt/acdev/versions/1.2.3/bin/acdev inspect`.
Use the same prefix for `act`, `console`, `network` and `shot`. Test CSV files are
available at `/fixtures`. Stop through `acdev stop`; then restart the same test
container with `docker start -a twenty-linux-qa`. Its database and web storage
remain available for a complete restart check. The script never deletes existing
containers or test data.

This is real-runtime development QA, **not** a clean Dopame OS launcher/install
test. Record the image digest, runtime version, source commit and actual results.

## Repeatable business and bonus checks

Copy the desired driver scripts from this directory into `/tmp/` of the running
test container and execute with `docker exec -w /package`. They discover the
installed official driver's path using `acdev skills path`; no browser, seeded
cookie, synthetic DOM click or substituted GraphQL response is used for UI work.

```sh
docker cp scripts/qa/. twenty-linux-qa:/tmp/twenty-qa
docker exec -w /package -e QA_ROUND=1 twenty-linux-qa bun /tmp/twenty-qa/ui-onboarding.mjs
docker exec -w /package -e QA_ROUND=1 twenty-linux-qa bun /tmp/twenty-qa/ui-core.mjs
# Stop acdev, restart the same container, then log in normally when required:
docker exec -w /package -e QA_ROUND=1 twenty-linux-qa bun /tmp/twenty-qa/ui-onboarding.mjs --login
docker exec -w /package -e QA_ROUND=1 twenty-linux-qa bun /tmp/twenty-qa/ui-core.mjs --verify-only
# Without replacing the workspace, use round 2 names for its second business pass:
docker exec -w /package -e QA_ROUND=2 twenty-linux-qa bun /tmp/twenty-qa/ui-core.mjs
```

`ui-onboarding --login` expects the actual sign-in form; an already authenticated
session must be checked or logged out through Settings first. Account round and
business-data round are deliberately independent: do not replace a workspace
between the two business passes. A separately created second account tests the
new-account path and isolation, but does not replace the same-workspace gate.

`ui-ensure-login.mjs` reuses the existing synthetic credentials through the normal
login controls and checks the visible workspace name; it never creates a replacement
account or writes browser storage. `QA_CASE=Final` adds distinct business names and
field names so a fresh, uninterrupted two-round run does not overwrite earlier
diagnostic records. `--resume-after-drag` is explicitly marked as a resumed run,
not an uninterrupted stability pass. Record the earlier phase log alongside it.

With `QA_SESSION=vm`, onboarding/core drivers attach to the actual guest session
using the SDK's `AttachOptions.session: 'vm'`. CSV fixtures are copied to a new
guest temporary file and picked through the native file picker. The SDK on the
controller must still be 1.2.3; record the guest's independently versioned system
session, Bun, and OS image separately. A fixture-generated file is synthetic test
input, not a manually installed application dependency.

`QA_OUTPUT` defaults to `/tmp/twenty-ui-evidence` and `QA_SCREENSHOTS=1` requires
actual screen captures; without it the log explicitly reports semantic evidence,
not screenshot assertions. Keep screenshot timeouts rather than hiding them.
For independent runs set a fresh output directory and distinct business names;
do not erase evidence or repeat a possibly committed CSV mutation after timeout.

`native-actions.mjs` tests the real `acdev action` dispatcher and records
`approved:false`. The script refuses to resume a fixture in a different workspace.
`ui-unicode-csv.mjs` uses an intent marker to prevent accidental duplicate imports.
`prepare-tool-fixtures.mjs` creates explicitly synthetic test fixtures through the
authenticated API; it is not core UI creation evidence. With its documented
second-account fixture prepared, `ui-tools.mjs` drives the four tools, saves and
reads their actual files, and independently verifies one follow-up task after
repeat clicks. After a complete restart, `ui-tools.mjs --verify-only` checks the
saved scenario. It cannot by itself prove that a restart happened: retain the
runtime stop/start logs too.

Before each final run, save `node scripts/qa/fingerprint.mjs` output. Publish only
allowlisted synthetic screenshots, text snapshots, receipts and result summaries.
Never commit `credentials-*.json`, browser cookies, session tokens or a database
directory. See `docs/star-hunter/evidence/CORE-UI-TOOLS.md` for current scope.

## Mac Metal frontend with Linux backend

This fixture helps diagnose the real acdev 1.2.3 frontend on an Apple Silicon
machine without asking software Vulkan to render an emulated x86_64 window.
The **actual packaged Linux backend, PostgreSQL and Redis** run in a container;
the **unchanged packaged React assets** run in the native acdev Metal renderer.
It is not a substitute for installing and testing the app on clean Dopame OS.

Nothing in this directory is part of `backend.files`. The application never
depends on this bridge, its TCP port, or Docker after installation. The bridge
requires a random per-fixture key; publish it only on `127.0.0.1`, as below.
Use synthetic data. Run this separately from the memory-heavy upstream build.

After the normal package build, from the repository root:

```sh
node scripts/qa/prepare-metal.mjs
image=$(node -p 'require("./upstream.lock.json").bunImage')
docker run --rm --platform linux/amd64 --user 1000:1000 --init \
  --name twenty-metal-api --entrypoint /usr/local/bin/bun \
  -p 127.0.0.1::38991 -v "$PWD:/project:ro" -w /project "$image" \
  scripts/qa/linux-bridge.mjs /project/.cache/metal-ui/app/connection.json
```

In a second terminal at the repository root:

```sh
port=$(docker port twenty-metal-api 38991/tcp | sed 's/.*://')
node scripts/qa/prepare-metal.mjs "$port"
export XDG_DATA_HOME="$PWD/.cache/metal-ui/state/data"
export XDG_CONFIG_HOME="$PWD/.cache/metal-ui/state/config"
export ACDE_STORAGE="$PWD/.cache/metal-ui/state/storage"
export TMPDIR=/tmp
acdev dev .cache/metal-ui/app --headless
```

Run `acdev inspect`, `acdev act`, `acdev console --level errors` and `acdev shot`
from `.cache/metal-ui/app`, with `TMPDIR=/tmp`, to select this fixture's session.
Runtime state lives in the sibling `state/` directory, outside the watched app.
Do not select or stop other development sessions. The generated connection file
is private, ignored by Git, and must not be included in screenshots or logs.

To finish, run `TMPDIR=/tmp acdev stop` in `.cache/metal-ui/app`, then
`docker stop --timeout 5 twenty-metal-api`. This removes the disposable container
and its synthetic database. Closing only the frontend does **not** restart that
database, so this fixture alone cannot establish the excellent restart criterion.

The initial setup intentionally refuses to overwrite an existing connection
file. The port-update command can be reused when the same fixture's container
is restarted. Use the dedicated `scripts/test-package.sh` for the automated
offline package restart test and a genuine Dopame OS install for final acceptance.
