# Verification scope and remaining gates

## Current production application

`860be079a92e3dc8e3283355ccd0817233d4150f` passed the exact hosted source build
`48110054018` and installed integration `48111305287`. The latter checks fresh
ordinary-user installation, real launcher, account/workspace creation, both core
UI rounds, two complete restarts and readback of both rounds and date preferences.
See [source-bound receipts, screenshots and resource samples](evidence/release-860be07/README.md).

| Scope | Verified result or boundary |
| --- | --- |
| Fixed toolchain | CLI, SDK and paired development runtime 1.2.3 on controller and guest; build/QA Bun 1.4.5. |
| Installed system | Official `dopameos-20261205T020004Z-x86_64.qcow2`, checksummed and independently fingerprinted; acdes 0.2.1-ces.7 / system Bun 1.4.4. Not relabeled as acdes 1.2.3. |
| Reproducible package | Exact-source hosted build, real frontend/backend compilation, payload audit, offline non-root installation and API/worker/persistence checks passed. |
| Five installed core workflows | Passed in the real installed application, using read-only DOM observation plus documented desktop input, actual dragging and portal CSV selection. No API/SQL substitution for core UI writes. |
| Persistence and resources | Two full restarts; three ready/shutdown cycles; both rounds and date preference preserved. Manifest heapMb:512 produces finite 2 GiB group budget; observed samples match it and have no OOM. Not a 1 GiB full-business claim. |
| Native developer workflow | The [published 860be07 package rerun](evidence/release-860be07/native/suite.txt) exited 0 with the 707cc37 observer. Both business rounds, two complete restarts, Unicode CSV and four developer actions passed. The earlier observer failure is documented separately. |
| Four added tools | All four passed native UI verification on this archive. [File receipts](evidence/release-860be07/native/tools-file-receipts.json) and [linked task](evidence/release-860be07/native/followup-task-receipt.json) accompany the [upstream comparison](FEATURE-DELTA.md). |
| Real Dopa UI operations | No complete five-workflow success receipt. The local Qwen3-4B diagnostic configuration and actual discovery attempts do not establish semantic-tree business acceptance. |
| Real Dopa action calls and approval | No complete three-write call/approval/readback proof. A model's claimed path/result is not an execution receipt. Developer approved:false is not a system risk decision. |
| Official grade or score | Determined by organizers; no self-awarded grade. The integration fixture is official but has not independently been confirmed as the organizers' exact evaluation image. |

## Deliberate product boundaries

The shipped service payload is Linux x86_64. Local email/password authentication
is the tested core path; Enterprise SSO is not shipped. External mail delivery,
OAuth, remote database integrations, billing and serverless workflows are not
certified by the core suite. Frontend Vite builds run with the upstream full
TypeScript/ESLint checkers disabled, so their success is not claimed.

The portable snapshot is a bounded active-CRM review format, not a full backup
or restoration system. It excludes accounts, tokens, attachments, tasks and
non-TEXT custom fields. Cross-upstream-version migration and full database
backup/restore are not part of this release's acceptance evidence.

## Publication and history

The root README describes current installation, build and use. Detailed failures
stay in their original evidence directories, including the [memory/portal
history](evidence/installed-memory-8a115c8/README.md), [session recovery](evidence/SESSION-RECOVERY.md)
and [draft focus correction](evidence/DRAFT-FOCUS.md). Older results certify only
their named revisions and environments. Formal registration and first real main
push are retained in [published-2177a16](evidence/published-2177a16/README.md).

For the final publication, verify the actual remote main SHA and its own hosted
CI rather than substituting a feature branch's status. Public evidence must be
allowlisted and must exclude credentials, raw databases, full network traces,
private model settings and unrelated user data. Preserve prior data and intent
markers; never repeat an uncertain registration/import/write to make a test pass.
Do not bypass platform refusals, change approval policy, or manufacture approval
flags. A working agent/model connection is tested through its real system path.
