#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
image=$(node -p 'require("./upstream.lock.json").bunImage')
# Do not accidentally certify only the build/fixture owner's UID. The package
# is immutable program data and must install under a different desktop user.
docker run --rm --platform linux/amd64 --user 1001:1001 --network none \
  --entrypoint /usr/local/bin/bun -v "$PWD:/project:ro" -w /project \
  "$image" scripts/test-installer.mjs
for test in scripts/test-installer.mjs scripts/test-native.mjs scripts/test-package.mjs; do
  docker run --rm --platform linux/amd64 --user 1000:1000 --network none \
    --entrypoint /usr/local/bin/bun -v "$PWD:/project:ro" -w /project \
    "$image" "$test"
done
