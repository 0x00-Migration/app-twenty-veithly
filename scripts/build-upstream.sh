#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
image=$(node -p 'require("./upstream.lock.json").buildImage')
bun_image=$(node -p 'require("./upstream.lock.json").bunImage')
node scripts/prepare-upstream.mjs "$@"
# Build-only containers. Nothing here is needed on the installed user's system.
# Keep verified download archives outside the disposable container. A failed
# connection must not discard thousands of already-downloaded dependencies.
# This is not node_modules or compiled-output reuse: immutable Yarn installation
# still checks every archive against the unchanged upstream lockfile.
yarn_cache=${TWENTY_YARN_CACHE:-"$PWD/.cache/yarn"}
case "$yarn_cache" in /*) ;; *) echo 'TWENTY_YARN_CACHE must be absolute.' >&2; exit 2;; esac
mkdir -p "$yarn_cache"
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e YARN_ENABLE_GLOBAL_CACHE=false -e YARN_CACHE_FOLDER=/yarn-cache \
  -e YARN_CHECKSUM_BEHAVIOR=throw -e YARN_ENABLE_STRICT_SSL=true \
  -e YARN_NPM_REGISTRY_SERVER=https://registry.npmjs.org -e YARN_NETWORK_CONCURRENCY=8 \
  -v "$yarn_cache:/yarn-cache" \
  -v "$PWD/build/upstream:/work" -w /work "$image" \
  node .yarn/releases/yarn-4.4.0.cjs install --immutable --mode=skip-build
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/adapter" -w /adapter "$bun_image" \
  bun install --frozen-lockfile --ignore-scripts
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/adapter" -w /adapter "$image" node scripts/test-frontend.mjs
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e VITE_DISABLE_TYPESCRIPT_CHECKER=true -e VITE_DISABLE_ESLINT_CHECKER=true \
  -e REACT_APP_SERVER_BASE_URL=http://acde.local -e NODE_OPTIONS=--max-old-space-size=5000 \
  -v "$PWD:/adapter:ro" \
  -v "$PWD/build/upstream:/work" -w /work/packages/twenty-front "$image" \
  node /adapter/scripts/build-front.mjs /work
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/adapter" -w /adapter "$image" sh -c 'node scripts/compile-server.mjs && node scripts/test-upstream.mjs && node scripts/test-lazy-backend.mjs && node scripts/test-local-media.mjs'
node scripts/stage-front.mjs
