# Application-declared memory budget

## Observed failure and corrected assumption

The default manifest omitted `heapMb`, whose SDK 1.2.3 default is 256 MiB.
Installed run `47805738108` reached actual record relationships and pointer
dragging, but stalled while saving a custom field. Its application cgroup had
`memory.max=1073741824`, `memory.high=966365184`, and 1,277,618 high events.
Absence of an OOM kill did not make that run responsive or successful.

An isolated candidate `fd3e6c7` lowered `heapMb` to 128. The actual installed
run `47853462278` then reported a **512 MiB** hard budget and one OOM kill.
It failed during worker startup. This result disproved the assumption that
this field affects only the window and leaves the whole-app budget unchanged.
The failed candidate was not merged into `main`; its result is retained.

## Candidate correction, not yet a passing installed result

The application now explicitly declares `heapMb: 512` in source configuration.
This is the documented app manifest field, not a write to `/sys/fs/cgroup`,
an unlimited-memory override, a privilege grant or a change to the OS sandbox.
The exact installed system must be measured again: the observed policy is
four times the declared heap for the hard limit, with a 90 percent page-rounded
high watermark. The intended app budget is therefore **2 GiB**, not 1 GiB.
The package audit checks that the built manifest matches the source declaration.

The previously self-imposed 1 GiB target is not a verified contest-wide memory
requirement. This candidate must never be reported as passing that old target.
The installed suite checks the finite limit against the actual installed manifest,
records reclaim/OOM counters and per-process memory, and still requires both real
UI rounds and complete service restarts. Increasing an app declaration alone is
not a passing result. The guest remains 4 GiB with the same system binaries,
resource policy and permissions. No API, worker, persistence or authentication
function was removed or replaced.

Source: the fixed SDK's `references/reference/config.md` (`heapMb`, default 256,
minimum 32), also reflected in the [official configuration reference](https://docs.dopame.ai/zh/reference/config/).
The app's CLI/SDK/paired runtime remains exactly 1.2.3; the separately versioned
official system fixture retains its original identity and hashes.

## First declared-budget installed result

Application `8a115c8` passed hosted build `47855331706`. Installed run
`47856569124` then verified the real 2 GiB hard limit and 1,932,734,464-byte
high watermark, with zero high/max/OOM events in the retained sample. The
sampled peak was 1,366,786,048 bytes. Signup, linked records, pointer dragging
and actual custom-field creation completed. The final page was the correct
field list and contained the exact `QA Installed Source Note 1 / Custom / Text`.

That whole run still **failed**: its observer waited for a below-viewport field
link rather than using the visible list search. The next QA revision uses the
page's real `Search a field...` input after Save returns, without issuing another
Save or metadata mutation. The first installed run and its failure remain
evidence, not an uninterrupted full-round pass.
