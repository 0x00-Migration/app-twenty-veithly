#!/bin/sh
# Development runtime QA only. Installed Twenty never needs Docker or this script.
set -eu
cd "$(dirname "$0")/../.."
: "${TWENTY_QA_IMAGE:?Set an explicit Linux x86_64 image containing acdev/runtime 1.2.3 and its graphics dependencies}"
name=${TWENTY_QA_CONTAINER:-twenty-linux-qa}
case "$name" in ''|*[!a-zA-Z0-9_.-]*) echo 'Invalid QA container name' >&2; exit 2;; esac
set --
if [ -n "${TWENTY_QA_MEMORY_BYTES:-}" ]; then
  case "$TWENTY_QA_MEMORY_BYTES" in *[!0-9]*) echo 'QA memory budget must be integer bytes.' >&2; exit 2;; esac
  if [ "$TWENTY_QA_MEMORY_BYTES" -lt 134217728 ] || [ "$TWENTY_QA_MEMORY_BYTES" -gt 8589934592 ]; then
    echo 'QA memory budget must be between 128 MiB and 8 GiB.' >&2; exit 2
  fi
  # An optional stricter QA envelope, never an edit to installed OS policy.
  # Equal memory/swap limits disable extra swap allowance for this container.
  set -- --memory "$TWENTY_QA_MEMORY_BYTES" --memory-swap "$TWENTY_QA_MEMORY_BYTES"
fi
driver=${TWENTY_QA_VULKAN_DIR:-"$PWD/.cache/swiftshader"}
test -f .acde/package.json
test -f "$driver/vk_swiftshader_icd.json"
test -f "$driver/libvk_swiftshader.so"
if docker container inspect "$name" >/dev/null 2>&1; then
  echo "QA container $name already exists; restart or inspect it explicitly. Its test data was not replaced." >&2
  exit 2
fi
docker run "$@" --platform linux/amd64 --user 1000:1000 --init --network none \
  --name "$name" --shm-size 512m --entrypoint /bin/sh \
  -v "$PWD/.acde:/package:ro" \
  -v "$PWD/scripts/qa/target-version.mjs:/qa/target-version.mjs:ro" \
  -v "$PWD/scripts/qa/system-target.mjs:/qa/system-target.mjs:ro" \
  -v "$PWD/docs/star-hunter/fixtures:/fixtures:ro" \
  -v "$driver:/driver:ro" \
  -e VK_DRIVER_FILES=/driver/vk_swiftshader_icd.json \
  -e XDG_RUNTIME_DIR=/tmp/twenty-runtime -e ACDE_AUDIO=null -e ACDE_SIZE=1280x800 \
  -w /package "$TWENTY_QA_IMAGE" -c '
    set -eu
    mkdir -p "$XDG_RUNTIME_DIR"
    chmod 700 "$XDG_RUNTIME_DIR"
    cli=/opt/acdev/versions/1.2.3/bin/acdev
    test "$("$cli" --version | head -n 1)" = 1.2.3
    bun /qa/target-version.mjs
    exec "$cli" dev /package --headless
  '
