# Installed-app memory pressure

The exact `fa8b416` archive installed as the ordinary user and its fresh cluster,
Redis, migrations, API and worker all became ready in the real desktop sandbox.
The subsequent native-input onboarding driver failed while reading the page;
it never reached account submission. That attempt is **not** an installed-OS UI
pass, despite the complete paired-1.2.3 native suite passing separately.

Read-only inspection of the actual app's cgroup established:

| Observed property | Value |
| --- | --- |
| `memory.high` at the app scope | 966,365,184 bytes |
| `memory.max` at the app scope | 1,073,741,824 bytes |
| `memory.current` at the sample | 994,598,912 bytes |
| `memory.events high` at the sample | 55,168 |
| Current app-scope OOM kills | 0 |

The JavaScript runtime's kernel stack included `reclaim_high` and
`__mem_cgroup_handle_over_high`, while the guest still reported about 2 GiB
available. This is evidence of application-scope memory reclaim, not proof that
the machine had exhausted its physical RAM. Historical OOM kills belonged to an
earlier application scope and are not assigned to this attempt.

The follow-up changes **application usage**, not the OS limits: Bun API, worker
and migration processes select its documented `--smol` lower-memory GC policy;
Node does not receive a Bun flag, and preload arguments, IPC, the real worker,
authentication and readiness checks remain intact. PostgreSQL shared buffers
are reduced from 64 MiB to 32 MiB, while its existing 60-connection ceiling,
private sockets and synchronous initialization are retained. More frequent GC
and a smaller database cache may trade throughput for a smaller desktop footprint.

The first regression ran **30 unit tests**, built/audited the actual package,
and completed both non-root installer checks, native-service rounds, both CRM
rounds, authentication/isolation checks, real action/tool API results and full
restart persistence with **exit 0**. Actual SQL assertions confirm 32 MiB shared
buffers and the unchanged 60-connection ceiling. Its raw log and exit code are
`artifacts/memory-policy-regression.{log,exit}`. This is not an installed-OS UI
pass; that result must finish independently. `TWENTY_QA_MEMORY_BYTES` optionally
sets a stricter memory/no-extra-swap limit on the isolated native QA container;
it never edits the installed application's system policy.

Private raw evidence: `artifacts/os-fa8b416/memory-ancestors-bounded.txt`,
`renderer-diagnostic.txt`, `installed-startup-summary.txt`, and
`launcher-and-onboarding.{log,exit}`. An earlier shell diagnostic had a quoting
error and was stopped; its unbounded output is retained as diagnostic failure,
not used as memory-limit evidence. No credentials or business data were changed
by memory inspection.
