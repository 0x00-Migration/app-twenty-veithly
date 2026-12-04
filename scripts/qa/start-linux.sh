#!/bin/sh
# Development runtime QA only. Installed Twenty never needs Docker or this script.
set -eu
cd "$(dirname "$0")/../.."
: "${TWENTY_QA_IMAGE:?Set an explicit Linux x86_64 image containing acdev/runtime 1.2.3 and its graphics dependencies}"
name=${TWENTY_QA_CONTAINER:-twenty-linux-qa}
case "$name" in ''|*[!a-zA-Z0-9_.-]*) echo 'Invalid QA container name' >&2; exit 2;; esac
driver=${TWENTY_QA_VULKAN_DIR:-"$PWD/.cache/swiftshader"}
test -f .acde/package.json
test -f "$driver/vk_swiftshader_icd.json"
test -f "$driver/libvk_swiftshader.so"
if docker container inspect "$name" >/dev/null 2>&1; then
  echo "QA container $name already exists; restart or inspect it explicitly. Its test data was not replaced." >&2
  exit 2
fi
docker run --platform linux/amd64 --user 1000:1000 --init --network none \
  --name "$name" --shm-size 512m --entrypoint /bin/sh \
  -v "$PWD/.acde:/package:ro" \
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
    exec "$cli" dev /package --headless
  '
