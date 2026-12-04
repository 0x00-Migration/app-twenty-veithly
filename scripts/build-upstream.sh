#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
image=$(node -p 'require("./upstream.lock.json").buildImage')
bun_image=$(node -p 'require("./upstream.lock.json").bunImage')
node scripts/prepare-upstream.mjs "$@"
# Build-only containers. Nothing here is needed on the installed user's system.
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp \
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
  -v "$PWD/build/upstream:/work" -w /work/packages/twenty-front "$image" \
  node ../../node_modules/vite/bin/vite.js build
docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/adapter" -w /adapter "$image" sh -c 'node scripts/compile-server.mjs && node scripts/test-upstream.mjs'
node scripts/stage-front.mjs
