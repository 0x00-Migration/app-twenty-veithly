#!/bin/sh
# Read-only, scoped to the real installed Twenty cgroup. Never raise a limit.
set -eu
date -u '+%Y-%m-%dT%H:%M:%SZ'
pid=$(ps -C bun -o pid=,args= | awk '/\/packages\/twenty\/backend\/server.js$/ {print $1;exit}')
test -n "$pid" || { echo 'Installed Twenty supervisor is absent.' >&2; exit 1; }
scope=$(sed -n 's/^0:://p' "/proc/$pid/cgroup")
scope=${scope%/main}
case "$scope" in */acdes-run-app::twenty:*.scope) ;; *) echo 'Unexpected application scope.' >&2; exit 1;; esac
printf 'scope=%s\n' "$scope"
for name in memory.current memory.peak memory.high memory.max memory.events; do
  printf '\n=== %s ===\n' "$name"; cat "/sys/fs/cgroup$scope/$name"
done
# This pinned official fixture's unchanged original hard budget is 1 GiB.
test "$(cat "/sys/fs/cgroup$scope/memory.max")" = 1073741824
test "$(cat "/sys/fs/cgroup$scope/memory.high")" = 966365184
awk '$1=="oom" || $1=="oom_kill" || $1=="oom_group_kill" {count++; if ($2 != 0) bad=1} END {exit bad || count != 3}' "/sys/fs/cgroup$scope/memory.events"
echo 'PASS original installed 1 GiB hard limit; no OOM events in this application lifecycle.'
