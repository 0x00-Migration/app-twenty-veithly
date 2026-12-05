#!/bin/sh
# Full real-runtime acceptance; Docker is QA infrastructure, never a user dependency.
# All records are synthetic. Each invocation requires a new container/evidence name.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd -P)
cd "$root"
: "${TWENTY_QA_IMAGE:?Set a verified Linux x86_64 acdev/runtime 1.2.3 QA image}"
name=${TWENTY_QA_CONTAINER:-twenty-release-qa}
case "$name" in ''|*[!a-zA-Z0-9_.-]*) echo 'Invalid QA container name' >&2; exit 2;; esac
output="$root/artifacts/$name"
test ! -e "$output" || { echo 'Evidence already exists; choose a new QA container name.' >&2; exit 2; }
if docker inspect "$name" >/dev/null 2>&1; then
  echo 'The QA container already exists; existing records were left unchanged.' >&2; exit 2
fi
mkdir -p "$output"
chmod 700 "$output"
export TWENTY_QA_CONTAINER="$name"
cli=/opt/acdev/versions/1.2.3/bin/acdev
runtime_pid=
owns_container=false

finish() {
  code=$?
  trap - EXIT HUP INT TERM
  printf '%s\n' "$code" > "$output/exit-code"
  if [ "$owns_container" = true ]; then
    if [ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null || true)" = true ]; then
      docker exec -w /package "$name" "$cli" stop > "$output/final-stop.log" 2>&1 || true
    fi
    docker logs "$name" > "$output/runtime.log" 2>&1 || true
    docker inspect -f 'exit={{.State.ExitCode}} running={{.State.Running}} OOMKilled={{.State.OOMKilled}}' "$name" > "$output/container-state.txt" 2>&1 || true
  fi
  # No container, database, credentials or failed evidence is deleted.
  exit "$code"
}
trap finish EXIT
trap 'exit 130' HUP INT TERM

wait_for_page() {
  attempt=0
  while [ "$attempt" -lt 90 ]; do
    if docker exec -w /package "$name" "$cli" webs > "$output/pages.txt" 2> "$output/pages-error.txt" &&
       grep -q 'twenty' "$output/pages.txt"; then return; fi
    if [ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null || true)" = false ]; then
      echo 'Runtime exited before its genuine page became available.' >&2; return 1
    fi
    attempt=$((attempt + 1)); sleep 2
  done
  echo 'The actual runtime did not register its page within the bounded wait.' >&2
  return 1
}

run_ui() {
  round=$1; shift
  docker exec -w /package -e QA_ROUND="$round" -e QA_LOGIN_ROUND=1 \
    -e QA_CASE=Release -e QA_OUTPUT=/tmp/twenty-release-evidence -e QA_SCREENSHOTS=0 \
    "$name" bun "/tmp/twenty-qa/$1" ${2:+"$2"}
}

retain_phase() {
  mkdir -p "$output/$1"
  docker cp "$name:/tmp/twenty-release-evidence/." "$output/$1/"
}

stop_cleanly() {
  phase=$1
  # Sample the actual test cgroup before it disappears. This is an observed
  # QA resource envelope, not a change to installed OS permissions or limits.
  docker inspect --format 'memory={{.HostConfig.Memory}} memorySwap={{.HostConfig.MemorySwap}}' "$name" > "$output/$phase-memory-budget.txt"
  docker exec "$name" sh -c '
    for file in memory.current memory.peak memory.high memory.max memory.events; do
      if [ -r "/sys/fs/cgroup/$file" ]; then
        echo "=== $file ==="; cat "/sys/fs/cgroup/$file"
      else echo "not available: $file"; fi
    done
  ' >> "$output/$phase-memory-budget.txt"
  docker exec -w /package "$name" "$cli" stop > "$output/$phase-stop.log" 2>&1 || true
  attempt=0
  while [ "$(docker inspect -f '{{.State.Running}}' "$name")" = true ] && [ "$attempt" -lt 60 ]; do
    attempt=$((attempt + 1)); sleep 2
  done
  test "$(docker inspect -f '{{.State.Running}}' "$name")" = false
  test "$(docker inspect -f '{{.State.ExitCode}}' "$name")" = 0
  test "$(docker inspect -f '{{.State.OOMKilled}}' "$name")" = false
  wait "$runtime_pid"
  docker logs "$name" > "$output/$phase-runtime.log" 2>&1
  grep -q 'database system is shut down' "$output/$phase-runtime.log"
  grep -q 'Redis is now ready to exit' "$output/$phase-runtime.log"
  printf 'PASS %s: actual runtime/container exited 0; PostgreSQL and Redis shutdown observed.\n' "$phase"
}

restart() {
  docker start -a "$name" > "$output/$1-runtime-attachment.log" 2>&1 &
  runtime_pid=$!
  wait_for_page
  run_ui 1 ui-ensure-login.mjs
}

docker image inspect "$TWENTY_QA_IMAGE" --format '{{.Id}}' > "$output/qa-image.txt"
node scripts/qa/fingerprint.mjs > "$output/package-fingerprint.json"
sh scripts/qa/start-linux.sh > "$output/round1-runtime-attachment.log" 2>&1 &
runtime_pid=$!
attempt=0
until docker inspect "$name" >/dev/null 2>&1; do
  attempt=$((attempt + 1)); test "$attempt" -lt 60; sleep 1
done
owns_container=true
wait_for_page
docker cp scripts/qa/. "$name:/tmp/twenty-qa"
docker exec "$name" "$cli" --version > "$output/toolchain.txt"
docker exec "$name" bun --version >> "$output/toolchain.txt"

run_ui 1 ui-onboarding.mjs
run_ui 1 ui-core.mjs
retain_phase round1
stop_cleanly round1

restart round2
run_ui 1 ui-core.mjs --verify-only
run_ui 2 ui-core.mjs
run_ui 1 ui-core.mjs --verify-only
run_ui 1 native-actions.mjs
run_ui 1 ui-unicode-csv.mjs
run_ui 1 prepare-tool-fixtures.mjs
run_ui 1 ui-tools.mjs
retain_phase round2-and-tools
stop_cleanly round2

restart final
run_ui 1 ui-core.mjs --verify-only
run_ui 2 ui-core.mjs --verify-only
run_ui 1 ui-tools.mjs --verify-only
run_ui 1 ui-unicode-csv.mjs
run_ui 1 prepare-tool-fixtures.mjs --verify-task
retain_phase final-restart
stop_cleanly final
printf 'PASS complete native release verification: genuine signup, same-workspace rounds, two full restarts, actions and tools.\n'
printf 'No OS installation, system-agent approval or official score is inferred. Evidence: %s\n' "$output"
