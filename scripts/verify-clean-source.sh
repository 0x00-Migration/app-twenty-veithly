#!/bin/sh
# Rebuild a committed revision without using this checkout's generated files.
set -eu
cd "$(dirname "$0")/.."
revision=$(git rev-parse --verify "${1:-HEAD}^{commit}")
mkdir -p .cache
destination=$(mktemp -d "$PWD/.cache/clean-rebuild-XXXXXXXX")
printf '%s\n' "$revision" > "$destination/.dopame-rebuild"
git archive --format=tar -o "$destination/source.tar" "$revision"
tar -xf "$destination/source.tar" -C "$destination"
rm "$destination/source.tar"
printf 'Clean source: %s\nDirectory: %s\n' "$revision" "$destination"
(
  cd "$destination"
  bun install --frozen-lockfile
  sh scripts/build.sh
  sh scripts/test-package.sh
)
printf 'PASS clean source rebuild and packaged persistence tests: %s\n' "$revision"
