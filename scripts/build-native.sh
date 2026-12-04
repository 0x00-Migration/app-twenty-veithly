#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p vendor
temporary=$(mktemp -d vendor/native.XXXXXX)
trap 'rm -rf "$temporary"' EXIT HUP INT TERM
docker buildx build --platform linux/amd64 --progress plain \
  --file scripts/native.Dockerfile --target payload \
  --output "type=local,dest=$temporary" .
test -s "$temporary/postgres/usr/share/postgresql/16/postgresql.conf.sample"
# mktemp creates the staging root as 0700. The payload is public program data,
# not a database: installers and sandboxes may read it as a different UID.
chmod 755 "$temporary"
rm -rf vendor/native
mv "$temporary" vendor/native
printf '\nNative service versions:\n'
cat vendor/native/postgres/version.txt vendor/native/redis/version.txt
