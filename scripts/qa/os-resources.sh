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
# Public diagnostics contain process names and memory totals only, never argv,
# environments, credentials or request bodies. Include nested app cgroups.
printf '\n=== memory types ===\n'
grep -E '^(anon|file|kernel|slab|pgscan|pgsteal|pgmajfault) ' "/sys/fs/cgroup$scope/memory.stat"
printf '\n=== memory pressure ===\n'
cat "/sys/fs/cgroup$scope/memory.pressure"
printf '\n=== process memory totals ===\n'
find "/sys/fs/cgroup$scope" -name cgroup.procs -exec cat {} \; | sort -un | while read -r process; do
  test -r "/proc/$process/status" || continue
  printf 'pid=%s ' "$process"
  grep -E '^(Name|VmRSS|VmSwap):' "/proc/$process/status" | tr '\n' ' '
  printf '\n'
  if test -r "/proc/$process/smaps_rollup"; then
    grep -E '^(Pss|Private_Clean|Private_Dirty|Swap):' "/proc/$process/smaps_rollup" | tr '\n' ' '
    printf '\n'
  fi
done
# This pinned official fixture's unchanged original hard budget is 1 GiB.
test "$(cat "/sys/fs/cgroup$scope/memory.max")" = 1073741824
test "$(cat "/sys/fs/cgroup$scope/memory.high")" = 966365184
awk '$1=="oom" || $1=="oom_kill" || $1=="oom_group_kill" {count++; if ($2 != 0) bad=1} END {exit bad || count != 3}' "/sys/fs/cgroup$scope/memory.events"
echo 'PASS original installed 1 GiB hard limit; no OOM events in this application lifecycle.'
