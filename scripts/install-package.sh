#!/bin/sh
# Install a previously built Twenty package for the current Dopame OS user.
# No databases, environment edits, root access or initialization commands.
set -eu

if [ "$(uname -s)" != Linux ] || [ "$(uname -m)" != x86_64 ]; then
  echo 'This package requires Linux x86_64 (Dopame OS).' >&2
  exit 2
fi
if [ "$(id -u)" = 0 ]; then
  echo 'Run as the desktop user, not root or sudo.' >&2
  exit 2
fi
source_dir=$(cd "${1:-.acde}" && pwd -P)
test -s "$source_dir/package.json"
test -s "$source_dir/backend/server.js"
test -x "$source_dir/backend/vendor/native/postgres/usr/lib/postgresql/16/bin/postgres"
command -v bun >/dev/null 2>&1 || { echo 'The Dopame OS Bun runtime is not available.' >&2; exit 2; }
bun -e 'const p=await Bun.file(process.argv[1]).json(); if(p.acde?.apiLevel!==1 || p.acde?.apps?.length!==1 || p.acde.apps[0].id!=="twenty") throw Error("Not the expected Twenty package");' "$source_dir/package.json"

data_home=${XDG_DATA_HOME:-"$HOME/.local/share"}
case "$data_home" in /*) ;; *) echo 'XDG_DATA_HOME must be absolute.' >&2; exit 2;; esac
base="$data_home/acde"
target="$base/packages/twenty"
if [ -e "$target" ] || [ -L "$target" ]; then
  echo "Twenty is already installed at $target; nothing was overwritten. Stop it and retain its data before an intentional upgrade." >&2
  exit 2
fi
mkdir -p "$base/packages"
stage=$(mktemp -d "$base/.twenty-install-XXXXXXXX")
trap 'test ! -d "$stage" || rm -rf "$stage"' EXIT HUP INT TERM
cp -a "$source_dir/." "$stage/"
test -s "$stage/package.json"
test -x "$stage/backend/vendor/native/postgres/usr/lib/postgresql/16/bin/postgres"
# No-clobber covers a concurrent installation appearing after the first check.
# GNU mv -n returns success when it skips, so check that the stage really moved.
mv -T -n -- "$stage" "$target"
if [ -d "$stage" ]; then
  echo 'Another installation appeared; existing package and data were left unchanged.' >&2
  exit 2
fi
printf 'Installed Twenty CRM for this desktop user: %s\nOpen Applications → Twenty CRM. Private services and data initialize automatically.\n' "$target"
