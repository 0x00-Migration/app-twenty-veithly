# Exact 1.2.3 toolchain and independently pinned OS integration

The historical QA fixture requires **acdev/SDK/paired development runtime
1.2.3** on both controller and guest. Source builds also support the exact
competition release **1.2.3-ces.11**. Neither path accepts a mixed toolchain or
a floating `latest` version.
The OS session program **acdes is a different, independently versioned product**.
Requiring it to print `acdes 1.2.3` was an incorrect extra condition in the first
version of this repository's guard, not a requirement established by the SDK.
No binary is renamed and no version output is overridden to make numbers agree.

The integration fixture is the checksummed official 2026-12-05 image, which
ships the exact 1.2.3 toolchain and acdes 0.2.1-ces.7. Its identity is pinned in
[`system-target.mjs`](../../scripts/qa/system-target.mjs): image SHA-256, package
versions, actual system binary hash, and the paired runtime's official hash.
This permits reproducible integration tests; it does not declare compatibility,
a passing business workflow, or an organizer-confirmed evaluation image.

## Mandatory preflight

For a source build (either supported toolchain):

```sh
node scripts/qa/target-version.mjs --build
```

For historical native QA (exact stock 1.2.3):

```sh
node scripts/qa/target-version.mjs
```

On the controller of a running, isolated installed-system VM:

```sh
node scripts/qa/target-version.mjs --installed
```

Each command checks all three lines of `acdev --version`, contract level 1,
and Bun 1.4.5. `--installed` additionally verifies the historical guest's
own exact CLI/SDK/paired runtime, its executable hash, Linux/x86_64, pinned system
package versions, and both the installed and live acdes binary versions/hashes.
It excludes the shell wrapper and fails without a live system runtime. Replacing
an on-disk program while an older process remains alive cannot pass. An installed
OS's independently versioned Bun is recorded as-is; the official SDK requires
Bun 1.4 or newer. Its actual 1.4.4 is never relabeled as build/QA Bun 1.4.5.

Checks are bounded and read-only. Package inspection uses only `pacman -Q`, not
installation or update commands. They run before session attachment, login
credential reads, native input or fixture writes in the acceptance entrypoints.
There is no legacy bypass. Native-only fixture/action drivers reject a VM target
rather than silently exercising a different session. CI remains pinned to stock 1.2.3. `scripts/build.sh` uses `--build` to allow the
two explicit, internally matched toolchains. This flag is not used by the
installed QA harness and does not change its pinned image or runtime checks.

## Official sources, kept separate

The exact official SDK tag is `v1.2.3`, commit
`a232e29dee61f971d0408ff337aef6436e86ed31` in
`https://github.com/0x00-Community/acdev`.
Its pinned `docs/agents/release-distribution.md` describes the release files;
`docs/agents/vm/image.md` explains that VM images and system packages are
separate. The SDK installer does **not** replace the guest system runtime.

The official `https://pkgs.dopame.ai/acdev/1.2.3/SHA256SUMS` pins the Linux runtime
archive `acdevrt-x86_64-unknown-linux-gnu.tar.zst` to:

```text
20b0490e03aba26afe5dd98297f0c5ccfa6d7d3e80cadd770e0647ae55812a88
```

The published SDK/runtime archive is not an acdes system package. Never rename
that binary to acdes, override version output, or count a host-window desktop as
a clean installed OS. A timestamped image likewise needs actual version
inspection before it qualifies; a newer timestamp is not proof of 1.2.3.

## Legacy environment retired

The previous Twenty-only VM reported acdes 1.1.1 and Bun 1.4.4. The new guard
actually refused it before any application interaction. That VM was then
powered off normally through `acdev vm stop`; its disk, account, records,
immutable packages and failed evidence were retained. No blocked login/input
path was retried. Historical 1.1.1 results remain diagnostic evidence only and
cannot close the required-version installed-system gates.

The current application `90abc99` and evidence commit `4c3079c` already have
separate paired-native 1.2.3 and hosted build evidence. Those results remain
valid for their stated scope, not for an unqualified installed system.

The dated official image `dopameos-20261205T020004Z-x86_64.qcow2` was discovered
through the SDK-documented `iso/latest-qcow2` pointer. Its published SHA-256 is
`87fbad14fab4232c0da6dd66d7db4ed6bd09543172fd3dfcafb6ce9080f1c295`.
It is a **candidate for inspection**, not a verified 1.2.3 target. Do not install
Twenty or start business acceptance in it until the actual system version is
qualified. Keep its disk independent from the retired VM.

The first inspection and refusal are retained as historical evidence in
[target-1.2.3](evidence/target-1.2.3/README.md), including the shutdown fallback
and CI loader failure. That refusal alone did not demonstrate incompatibility.
The corrected guard accepts only the pinned image's actual component identities;
an arbitrary contract-level-1 system, the retired 1.1.1 fixture, changed package,
changed executable, missing guest SDK or mixed live versions still fail.

The successful preflight explicitly reports `scope: pinned-official-image-integration`,
`officialEvaluationImageConfirmed: false` and `applicationCompatibilityVerified: false`.
Only subsequent real installation/UI/restart evidence can establish those
application results. See [the correction and its tests](evidence/PAIRING-CORRECTION.md).
