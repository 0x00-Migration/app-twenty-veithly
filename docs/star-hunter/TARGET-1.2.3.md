# 1.2.3 target qualification

The entrant requires **1.2.3**, not an older image and not `latest`. This rule
applies independently to the CLI, SDK, paired native runtime and the system
runtime actually running an installed desktop. A controller with CLI 1.2.3
does not make a guest running acdes 1.1.1 a 1.2.3 target.

## Mandatory preflight

On the build/native-QA host:

```sh
node scripts/qa/target-version.mjs
```

On the controller of a running, isolated installed-system VM:

```sh
node scripts/qa/target-version.mjs --installed
```

The first command checks all three lines of `acdev --version`, contract level 1
and the pinned build/QA Bun 1.4.5. The second additionally reads Linux/x86_64,
the installed `acdes --version`, and `/proc/<pid>/exe --version` for actual
acdes binaries. It excludes the shell wrapper and fails without a live system
runtime. Thus replacing the on-disk program without restarting an older desktop
does not pass. An installed OS's independently versioned Bun is recorded as-is;
the official SDK requires Bun 1.4 or newer. A supported Bun version is never
relabeled as 1.4.5.

Checks are bounded and read-only. They run before session attachment, login
credential reads, native input or fixture writes in the acceptance entrypoints.
There is no legacy bypass. Native-only fixture/action drivers reject a VM target
rather than silently exercising a different session. CI and `scripts/build.sh`
also enforce the exact CLI/SDK/paired-runtime versions; the native launcher
checks them inside its container before starting the application.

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

The candidate has now been checksummed and inspected. It bundles CLI/SDK/paired
runtime 1.2.3, but both the installed system binary and live processes report
`acdes 0.2.1-ces.7`. The strict installed gate refused it; no Twenty installation
or business input was performed. These independently versioned products are not
assumed incompatible, but an official system-pairing statement cannot be inferred
from the SDK version. The candidate was stopped and retained. Full observations,
the stop fallback, the prior CI loader failure and the corrected successful
1.2.3 hosted build are in [the qualification evidence](evidence/target-1.2.3/README.md).
