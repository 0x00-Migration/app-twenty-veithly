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
# The pinned system derives the application cgroup from the declared heapMb.
# Compare the real policy with the actual installed manifest, not an assumed
# universal 1 GiB limit. Never write to cgroups or alter the system policy.
heap=$(bun -e 'const p=await Bun.file("/home/tester/.local/share/acde/packages/twenty/package.json").json(); const app=p.acde?.apps?.find(a=>a.id==="twenty"); if(!app) throw Error("Twenty manifest missing"); const n=app.heapMb ?? 256; if(![256,512].includes(n)) throw Error("Unexpected resource declaration"); console.log(n);')
case "$heap" in 256|512) ;; *) echo 'Unexpected heap declaration.' >&2; exit 1;; esac
expected_max=$((heap * 4 * 1024 * 1024))
expected_high=$((expected_max * 9 / 10 / 4096 * 4096))
printf '\nmanifest.heapMb=%s expected.memory.max=%s expected.memory.high=%s\n' "$heap" "$expected_max" "$expected_high"
test "$(cat "/sys/fs/cgroup$scope/memory.max")" = "$expected_max"
test "$(cat "/sys/fs/cgroup$scope/memory.high")" = "$expected_high"
awk '$1=="oom" || $1=="oom_kill" || $1=="oom_group_kill" {count++; if ($2 != 0) bad=1} END {exit bad || count != 3}' "/sys/fs/cgroup$scope/memory.events"
echo 'PASS finite memory policy matches the installed application declaration; no OOM events in this lifecycle.'
