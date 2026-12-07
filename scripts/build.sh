#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
test "$(acdev --version | head -n 1)" = 1.2.3 || { echo 'acdev 1.2.3 is required.' >&2; exit 1; }
test "$(bun --version)" = 1.4.5 || { echo 'Bun 1.4.5 is required.' >&2; exit 1; }
node scripts/qa/target-version.mjs
node --test tests/*.test.mjs
sh scripts/build-native.sh
sh scripts/build-upstream.sh
acdev check --platform linux
acdev build
node scripts/check-payload.mjs
