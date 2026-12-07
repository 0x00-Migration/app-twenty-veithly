# Correct the SDK/system version equivalence assumption

The earlier guard required the separately released system executable to report
`acdes 1.2.3`. This was an unjustified equality check. It rejected the official
2026-12-05 image even though that image contains the genuine 1.2.3 CLI, SDK and
paired runtime. A same-number rule is not a substitute for compatibility tests.

## Primary sources

- [Official installation and paired-runtime documentation](https://docs.dopame.ai/zh/start/install/)
  describes the exact-version SDK/runtime release and separately distributed desktop.
- [Pinned v1.2.3 release distribution](https://github.com/0x00-Community/acdev/blob/a232e29dee61f971d0408ff337aef6436e86ed31/docs/agents/release-distribution.md)
  describes the artifacts in the same release; the desktop does not ship with that installer.
- [Pinned VM image/provisioning documentation](https://github.com/0x00-Community/acdev/blob/a232e29dee61f971d0408ff337aef6436e86ed31/docs/agents/vm/image.md)
  describes actual OS images, system packages and developer tooling separately.
- [Pinned manifest/runtime contract](https://github.com/0x00-Community/acdev/blob/a232e29dee61f971d0408ff337aef6436e86ed31/docs/agents/contract-with-libacde.md)
  identifies the API contract rather than requiring an identical system product version.

These sources justify separating identities. They do not establish that any
arbitrary matching-contract system is compatible, nor confirm an official score.

## Narrow correction

The controller and guest must still report exact acdev/SDK/paired runtime 1.2.3
and contract 1. The guest runtime hash must match the official release archive.
The independently versioned OS is allowlisted by its immutable image identity,
exact package versions and installed/live executable hashes. The actual
`acdes 0.2.1-ces.7` and guest Bun 1.4.4 remain visible in the result.

No production application code, authentication, memory policy, system service,
binary or approval is changed by this correction. The retired old fixture and
its blocked login are not reused. Integration proceeds on the independent
official image, with a clean test user and no existing Twenty package/data.

The regression suite now includes successful independent identities plus
refusal of older SDKs, renamed version strings, changed binaries, wrong package
versions, unknown systems, duplicate/missing live observations and mixed processes.
The complete local suite is **71 passed, 0 failed**. The real controller/guest
preflight passed and the official test desktop logged in normally.

## Actual package source

The integration input is downloaded from successful hosted run `47746773490`,
source commit `237d55ea8ca7cb483617a5d02a2cc21ee89e5393`, artifact `16028124909`.
Its outer ZIP digest was checked against GitHub metadata and the inner tar
against its published checksum. Installation and actual business outcomes are
recorded separately; a passing identity check is not a business pass.
