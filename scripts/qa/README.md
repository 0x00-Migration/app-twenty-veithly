# Development-only native renderer fixtures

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
