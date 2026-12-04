#!/bin/sh
# Package the already-built app with the same non-root installer used in QA.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
cd "$root"
archive=${1:-artifacts/twenty-linux-x64.tar.gz}
case "$archive" in /*) ;; *) archive="$root/$archive";; esac
mkdir -p "$(dirname -- "$archive")"
archive="$(CDPATH= cd -- "$(dirname -- "$archive")" && pwd -P)/$(basename -- "$archive")"
case "$archive" in "$root/.acde/"*) echo 'The archive must be outside the built package.' >&2; exit 2;; esac
if [ -e "$archive" ] || [ -L "$archive" ] || [ -e "$archive.sha256" ]; then
  echo 'Choose a new output filename; existing release artifacts are not overwritten.' >&2
  exit 2
fi
test -s .acde/package.json
test -s .acde/backend/server.js
test -x .acde/backend/vendor/native/postgres/usr/lib/postgresql/16/bin/postgres
test -s scripts/install-package.sh
# Exclude macOS provenance/ACL metadata and AppleDouble sidecars; preserve
# ordinary executable modes and relative links for the Linux package.
COPYFILE_DISABLE=1 tar --no-xattrs --no-acls -czf "$archive" -C "$root/.acde" . -C "$root/scripts" install-package.sh
node --input-type=module - "$archive" <<'NODE'
import { createHash } from 'node:crypto';
import { createReadStream, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
const path = process.argv[2];
const hash = createHash('sha256');
for await (const chunk of createReadStream(path)) hash.update(chunk);
const line = `${hash.digest('hex')}  ${basename(path)}\n`;
writeFileSync(`${path}.sha256`, line, { flag: 'wx' });
console.log(line.trim());
NODE
printf 'Package and installer: %s\nExtract it and run: sh install-package.sh .\n' "$archive"
