#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
image=$(node -p 'require("./upstream.lock.json").bunImage')
for test in scripts/test-native.mjs scripts/test-package.mjs; do
  docker run --rm --platform linux/amd64 --user 1000:1000 --network none \
    --entrypoint /usr/local/bin/bun -v "$PWD:/project:ro" -w /project \
    "$image" "$test"
done
