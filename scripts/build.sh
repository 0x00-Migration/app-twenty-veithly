#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node scripts/qa/target-version.mjs --build
node --test tests/*.test.mjs
sh scripts/build-native.sh
sh scripts/build-upstream.sh
acdev check --platform linux
acdev build
node scripts/check-payload.mjs
