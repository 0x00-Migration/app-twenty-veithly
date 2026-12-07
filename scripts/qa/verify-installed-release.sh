#!/bin/sh
# Fresh installed-OS integration on an x86_64 KVM host, not acdev dev.
# Input is an already verified CI archive. No model keys or real CRM data.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd -P)
cd "$root"
: "${QA_PACKAGE_ARCHIVE:?Pass the verified absolute package archive}"
: "${QA_PACKAGE_SHA256:?Pass its verified SHA-256}"
: "${QA_PACKAGE_SOURCE:?Pass its exact source commit}"
: "${ACDEV_VM_DIR:?Use an isolated new VM directory}"
: "${QA_IMAGE_PATH:?Pass the checksummed official image}"
: "${QA_PRIVATE_OUTPUT:?Use a new private test-output directory}"
: "${QA_PUBLIC_OUTPUT:?Use a new allowlisted output directory}"
case "$QA_PACKAGE_SHA256$QA_PACKAGE_SOURCE" in *[!0-9a-f]*) echo 'Invalid package identity.' >&2; exit 2;; esac
test "${#QA_PACKAGE_SHA256}" = 64; test "${#QA_PACKAGE_SOURCE}" = 40
test ! -e "$QA_PRIVATE_OUTPUT"; mkdir -m 700 -p "$QA_PRIVATE_OUTPUT"
test ! -e "$QA_PUBLIC_OUTPUT"; mkdir -p "$QA_PUBLIC_OUTPUT"
export QA_SESSION=vm QA_INPUT_SURFACE=desktop QA_CASE=Installed QA_SCREENSHOTS=0
export QA_OUTPUT="$QA_PRIVATE_OUTPUT/ui"
mkdir -m 700 "$QA_OUTPUT"

finish() {
  code=$?; trap - EXIT HUP INT TERM
  printf '%s\n' "$code" > "$QA_PUBLIC_OUTPUT/exit-code"
  if [ "$code" != 0 ]; then
    acdev vm screenshot "$QA_PUBLIC_OUTPUT/failure-screen.png" || true
    acdev vm run 'sh /tmp/twenty-qa-resources.sh' > "$QA_PUBLIC_OUTPUT/failure-resources.txt" 2>&1 || true
  fi
  # Only explicit synthetic results. Never upload credentials, raw network
  # traces, VM disks, backend storage or the complete private-output directory.
  for name in target-identity.json image.sha256 package.sha256 source-identity.txt desktop-smoke.txt; do
    test ! -f "$QA_PRIVATE_OUTPUT/$name" || cp "$QA_PRIVATE_OUTPUT/$name" "$QA_PUBLIC_OUTPUT/$name"
  done
  for phase in initial round1 round2 final; do
    for name in "$phase-resources.txt" "$phase-lifecycle.txt"; do
      test ! -f "$QA_PRIVATE_OUTPUT/$name" || cp "$QA_PRIVATE_OUTPUT/$name" "$QA_PUBLIC_OUTPUT/$name"
    done
  done
  for name in workspace-created.txt record-routes-1.json record-routes-2.json core-1-console.json core-2-console.json ui-company-1.txt ui-company-2.txt ui-board-1.txt ui-board-2.txt ui-relationships-1.txt ui-relationships-2.txt ui-csv-mapping-1.txt ui-csv-mapping-2.txt ui-csv-result-1.txt ui-csv-result-2.txt ui-restored-opportunity-1.txt ui-restored-opportunity-2.txt ui-restored-settings-1.txt ui-drag-before-1.json ui-drag-hover-1.json ui-drag-released-1.json ui-drag-before-2.json ui-drag-hover-2.json ui-drag-released-2.json; do
    test ! -f "$QA_OUTPUT/$name" || cp "$QA_OUTPUT/$name" "$QA_PUBLIC_OUTPUT/$name"
  done
  for file in "$QA_OUTPUT"/core-[12]-failure-*.txt "$QA_OUTPUT"/core-[12]-failure-console.json "$QA_OUTPUT"/core-[12]-failure-network-summary.json "$QA_OUTPUT"/create-companies-[12]-input.json "$QA_OUTPUT"/create-opportunities-[12]-input.json; do
    test ! -f "$file" || cp "$file" "$QA_PUBLIC_OUTPUT/"
  done
  for file in "$QA_OUTPUT"/portal-picker-[12]-*.json "$QA_OUTPUT"/portal-picker-[12]-*.png; do
    test ! -f "$file" || cp "$file" "$QA_PUBLIC_OUTPUT/"
  done
  # Read only service-state lines, never requests, tokens or the whole journal.
  acdev vm run "journalctl -b -t acdes --no-pager -o cat | grep -F '[twenty#backend]' | grep -E '\\[startup\\]|database system is shut down|Redis is now ready to exit' | tail -200" > "$QA_PUBLIC_OUTPUT/final-service-lines.txt" 2>&1 || true
  acdev vm stop > "$QA_PUBLIC_OUTPUT/vm-stop.txt" 2>&1 || true
  exit "$code"
}
trap finish EXIT
trap 'exit 130' HUP INT TERM

node scripts/qa/target-version.mjs > "$QA_PRIVATE_OUTPUT/controller-identity.json"
printf '%s  %s\n' "$QA_PACKAGE_SHA256" "$QA_PACKAGE_ARCHIVE" | sha256sum -c -
printf '%s  package.tar.gz\n' "$QA_PACKAGE_SHA256" > "$QA_PRIVATE_OUTPUT/package.sha256"
printf 'applicationSource=%s\nqaSource=%s\n' "$QA_PACKAGE_SOURCE" "$(git rev-parse HEAD)" > "$QA_PRIVATE_OUTPUT/source-identity.txt"
image_sha=$(node --input-type=module -e "import {SYSTEM_TARGET} from './scripts/qa/system-target.mjs'; console.log(SYSTEM_TARGET.imageSha256)")
printf '%s  %s\n' "$image_sha" "$QA_IMAGE_PATH" | sha256sum -c -
printf '%s  official-image.qcow2\n' "$image_sha" > "$QA_PRIVATE_OUTPUT/image.sha256"
acdev vm start --image "$QA_IMAGE_PATH" --headless
acdev vm status | tee "$QA_PRIVATE_OUTPUT/vm-status.txt"
grep -i 'accelerator: KVM' "$QA_PRIVATE_OUTPUT/vm-status.txt"
# SDK-supported test-user provisioning only; no replacement OS runtime/packages.
acdev vm provision --user tester --no-wifi --no-bluetooth --no-battery
# The official 1.2.3 smoke command waits for an answering greeter and checks
# the resulting desktop. A successful provision may return before greetd is
# ready; an immediate login is not a valid readiness test.
acdev vm smoke | tee "$QA_PRIVATE_OUTPUT/desktop-smoke.txt"
grep -q '^smoke passed ' "$QA_PRIVATE_OUTPUT/desktop-smoke.txt"
node scripts/qa/target-version.mjs --installed > "$QA_PRIVATE_OUTPUT/target-identity.json"

acdev vm push "$QA_PACKAGE_ARCHIVE" /home/tester/twenty-verified-package.tar.gz
acdev vm push scripts/qa/os-resources.sh /tmp/twenty-qa-resources.sh
acdev vm run "set -eu
chmod 0644 /home/tester/twenty-verified-package.tar.gz /tmp/twenty-qa-resources.sh
printf '$QA_PACKAGE_SHA256  /home/tester/twenty-verified-package.tar.gz\\n' | sha256sum -c -
runuser -u tester -- sh -c 'set -eu; umask 022
test ! -e \"\$HOME/.local/share/acde/packages/twenty\"
test ! -e \"\$HOME/.local/share/acde/files/twenty\"
mkdir \"\$HOME/twenty-verified-package\"
tar -xzf \"\$HOME/twenty-verified-package.tar.gz\" -C \"\$HOME/twenty-verified-package\"
cd \"\$HOME/twenty-verified-package\"
sh install-package.sh .'
echo 'PASS fresh ordinary-user install; no external database or application configuration edits.'"

resources() { acdev vm run 'sh /tmp/twenty-qa-resources.sh' > "$QA_PRIVATE_OUTPUT/$1-resources.txt"; }
lifecycle() {
  bun scripts/qa/os-lifecycle.mjs close
  acdev vm run "journalctl -b -t acdes --no-pager -o cat | grep -F '[twenty#backend]' | grep -E '\\[startup\\]|database system is shut down|Redis is now ready to exit' | tail -200" > "$QA_PRIVATE_OUTPUT/$1-lifecycle.txt"
}
restart() {
  bun scripts/qa/os-launcher.mjs
  QA_RESTART_PHASE="$1" bun scripts/qa/os-lifecycle.mjs restore
  bun scripts/qa/os-lifecycle.mjs fullscreen
}
bun scripts/qa/os-launcher.mjs
bun scripts/qa/os-onboarding.mjs
bun scripts/qa/os-lifecycle.mjs fullscreen
resources initial
QA_ROUND=1 bun scripts/qa/ui-core.mjs
acdev vm screenshot "$QA_PUBLIC_OUTPUT/round1-screen.png"
resources round1
lifecycle round1
restart round2
QA_ROUND=1 bun scripts/qa/ui-core.mjs --verify-only
QA_ROUND=2 bun scripts/qa/ui-core.mjs
acdev vm screenshot "$QA_PUBLIC_OUTPUT/round2-screen.png"
QA_ROUND=1 bun scripts/qa/ui-core.mjs --verify-only
resources round2
lifecycle round2
restart final
QA_ROUND=1 bun scripts/qa/ui-core.mjs --verify-only
QA_ROUND=2 bun scripts/qa/ui-core.mjs --verify-only
acdev vm screenshot "$QA_PUBLIC_OUTPUT/final-restored-screen.png"
resources final
lifecycle final
python3 - "$QA_PRIVATE_OUTPUT/final-lifecycle.txt" <<'PY'
import sys
text=open(sys.argv[1]).read()
for signal in ['[startup] ready:', 'database system is shut down', 'Redis is now ready to exit']:
    count=text.count(signal)
    assert count == 3, (signal,count,'Expected three real complete service lifecycles.')
print('PASS three real ready/shutdown cycles in the installed system.')
PY
echo 'PASS installed pinned-image integration: genuine signup, same-workspace double core UI, two complete restarts, manifest-declared finite resource policy.'
echo 'No system-agent approval or organizer score is inferred.'
