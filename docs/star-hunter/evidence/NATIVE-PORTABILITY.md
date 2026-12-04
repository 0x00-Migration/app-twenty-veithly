# Native service portability — post-85dc978

The `85dc978` clean-rebuild and native-UI evidence remains historical evidence for
that revision. A real installed-app launch in the official Dopame OS image found
an additional dependency-isolation failure, so the native-service changes below
must be rebuilt and retested rather than inheriting a release pass.

## Reproduced failure

The actual OS launcher started the installed app, whose `initdb` invoked the
system `/bin/sh`. The former process-wide `LD_LIBRARY_PATH` caused the host shell
to load bundled Debian readline instead of the OS's own compatible readline:

```text
sh: symbol lookup error: sh: undefined symbol: rl_print_keybinding
initdb: error: program "postgres" is needed by initdb but was not found
```

The second message was a consequence of the shell failing, not a missing
PostgreSQL executable. No PostgreSQL/Redis packages were installed into the OS,
no authentication policy was weakened, and no application database was deleted.

## Correction and observed regression results

- `scripts/relocate-native.mjs` sets a relative `$ORIGIN` RUNPATH on each shipped
  ELF object, including transitive libraries and PostgreSQL extensions.
- `scripts/native.Dockerfile` downloads the build-only patchelf Debian package
  with an exact SHA-256. Patchelf is not an end-user dependency or shipped tool.
- `NativeServices.env()` removes inherited `LD_LIBRARY_PATH`, `LD_PRELOAD` and
  `LD_AUDIT` only from its child environment, leaving the parent untouched.
- Cross-UID installation also exposed the native staging root retaining
  `mktemp`'s `0700` mode. The build now sets that public program directory to
  `0755`; the payload audit checks traversal/read permission on every package
  directory, and installer regression also runs under a second non-root UID.
  Private databases and sockets remain `0700`; this does not expose user data.
- The build verified **137 ELF objects**, no unresolved dependencies, and every
  non-glibc dependency resolving inside its corresponding bundled service.
  The generated `vendor/native/elf-runpaths.json` records every affected file.
- **21 unit tests passed**. The complete offline, ordinary-user package suite
  passed installation and repeat refusal, both native-service rounds, CRM
  account/workspace creation, metadata caching, authentication refusals,
  workspace isolation, both business rounds, all four local tools and full
  service restart with persisted records and task relationships.

Local raw logs: `artifacts/native-runpath-build.log`,
`artifacts/native-runpath-package-tests.log`, `artifacts/closure-unit.log`.
These regressions do not by themselves establish the OS-launcher result.

## Actual OS fixture boundary

The official image is `dopameos-20261203T130147Z-x86_64.qcow2`; its internal
identity reports image `2026.11.22`, `acdes 1.1.1` (contract level 1) and Bun
`1.4.4`. The external QA driver is pinned acdev **1.2.3**. This is additional
installed-OS compatibility testing, not a relabelled 1.2.3 system runtime.

The VM uses the image's own kernel/initrd with diagnostic console verbosity,
software graphics and an isolated test user. The immutable base image remains
read-only. A read-only host package share is used only to transfer/install the
package; runtime acceptance must use the user's installed copy, not the share.

Formal OS startup, core-UI, restart and system-agent results must be recorded
after they actually complete. In particular, a local action receipt with
`approved:false` does not prove a system-agent decision, and the observed
missing model API credential is not an application authorization to bypass it.

## Installed `b0dae32` and slow-startup regression

The immutable archive `twenty-b0dae32.tar.gz` passed SHA-256 verification in the
guest, installed as the ordinary desktop user, and was opened from **Applications
→ Twenty CRM**. The installed supervisor and Twenty bundle matched the built
hashes. PostgreSQL initialized successfully inside the real app sandbox; Redis
and the API also started. This closes the original host-shell library failure,
not the full OS acceptance gate.

On this two-vCPU software-emulated guest the worker did not signal readiness
within the old 120-second deadline. The supervisor correctly showed a failure
and stopped the services without resetting data. That run is retained in
`artifacts/os-b0dae32-startup-failure.txt`; it is not a passing startup.

The follow-up uses a bounded 300-second per-child deadline with visible elapsed
waiting notices. Only an actual IPC readiness message (or a successful migration
exit) can advance startup. Errors, exits and timeout still fail; timers are
cancelled on completion. Three new deterministic timer tests pass, bringing the
unit suite to 24. The rebuilt package subsequently passed both non-root
installation checks, both native-service rounds, the complete CRM/action/tool
API suite and full service restart (exit 0); see the local
`artifacts/startup-deadline-package.log`. Installed-OS startup and UI results for
this change remain separate checks, not inferred from that package regression.

## Fresh-cluster initialization follow-up

The exact clean `f549d8b` archive was installed into a fresh synthetic OS profile;
all earlier test package/data directories were moved to a private backup first,
not deleted. The normal installer completed as the desktop user and all checked
installed hashes matched. The actual launcher then started the app. This fresh
run failed during `initdb` post-bootstrap work when the existing 120-second
command deadline killed it. Guest and host disks still had free space; the log
did not report an I/O error or out-of-space condition. Native-runtime tests had
been running concurrently, so this is not a controlled speed benchmark.

The follow-up gives first-cluster initialization the same bounded 300-second
budget as application children and emits visible elapsed progress. It does not
use `--no-sync`, skip disk durability, pre-seed a database, or grant readiness
based on elapsed time. Command timeouts now report an explicit timeout rather
than only an exit code of `null`.

`PG_VERSION` can exist before `initdb` has finished. A private, exclusively
created `.postgres-initializing` marker therefore remains after any interrupted
new initialization, even when `PG_VERSION` says 16. Only a successful real
initialization with the expected version removes it. Subsequent starts reject
an unfinished cluster and preserve its files; existing completed clusters are
not recreated. No automatic database reset was added.

All **28 unit tests** and the complete rebuilt offline package suite passed
(exit 0), including actual native initialization and persistence, two ordinary
installer users, both CRM rounds, actions/tools and a full service restart.
The three new deterministic tests cover durable initialization, completed-cluster
reuse, the early-`PG_VERSION` interruption case, progress, bounded timeout and
timer cleanup. Logs: `artifacts/native-init-progress-{unit,build,package}.log`.
The corresponding fresh installed-OS retest is still a separate requirement.

## Exact `fa8b416` installed retest and memory limit

The immutable, clean-built `fa8b416` archive passed its checksum and installed
normally as the desktop user, with all older synthetic profiles retained in a
private backup. No system packages, sandbox settings or limits were changed.
Opening **Applications → Twenty CRM** initialized the new PostgreSQL cluster,
started Redis, ran migrations and obtained real API/worker readiness inside the
desktop sandbox. That closes the new initialization check, not the full UI gate.

The onboarding probe then timed out on read-only page inspection before it could
submit an account. The actual app scope had `memory.high=966365184` and
`memory.max=1073741824`; its usage exceeded the soft threshold and the runtime's
kernel stack was reclaiming memory. This is retained as an installed-UI failure,
not a pass inferred from backend readiness. The app was closed through the real
window and the window's disappearance was observed. Logs and the current
memory-reduction regression are documented in [APP-MEMORY.md](APP-MEMORY.md).
