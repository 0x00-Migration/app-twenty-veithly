# Complete native verification — c721c45

Source: `c721c4523d31cb96d6ab9dd3ca5b478ad6cd3ca9`. This is a newly executed
suite, not inherited from fa8b416. The later private-mount storage correction
and additional lazy imports are **not** included in this package.

The independent source build and actual package tests ended with exit 0:
[build results](clean-build.txt). Only verified raw Git source objects and
immutable dependency download archives were reused, not generated outputs.

The [complete native workflow](native-suite.txt) also ended with exit 0 in
Linux x86_64, acdev CLI/SDK/paired runtime **1.2.3**, Bun **1.4.5**, ordinary
uid 1000, networking disabled and the application mounted read-only.
[Toolchain](toolchain.txt), [QA image](qa-image.txt),
[exact package fingerprint](package-fingerprint.json).

It performed genuine signup, two complete core rounds in the **same workspace**,
actual pointer Kanban drags, custom text fields, manually mapped native-picker
CSV imports, exact relationship-route checks and two complete service restarts.
Both rounds, date preference and saved tool assumptions survived the final
restart. [Lifecycle record](lifecycle.json) counts three real ready states,
three PostgreSQL shutdowns and three Redis exits; [container state](container-state.txt)
ended stopped, exit 0, without OOM.

The three real write actions and read-only status action passed the native
dispatcher, with replay, conflict and workspace checks:
[receipts](native/native-action-receipts.json). They explicitly say
`approved:false`, not system-agent approval. All four local tools ran in actual
windows and save/open pickers: [snapshot](native/tools-snapshot.txt),
[forecast](native/tool-forecast.json), [unique follow-up task](native/followup-task-receipt.json),
[relationship report](native/tool-relationship-audit.json).
Unicode CSV and scoped console checks also passed.

The 33 files in `native/` are a deliberate synthetic-data allowlist. No login
credentials, databases or raw authentication/network traces were copied.
Complete-suite screenshot assertions were not run; the semantic/input/data
assertions do not establish pixel-perfect rendering or hardware performance.

This successful suite was **not memory-limited**. Its measured cgroup peak was
2,845,224,960 bytes, including CLI, renderer, QA driver and application services;
see [final resource sample](final-memory-budget.txt). The separate 1 GiB
SwiftShader run failed with OOM, and neither result establishes the installed
OS's exact footprint. The old OS's missing backend bind mount and the separate
storage correction are documented in [OS-STORAGE](../OS-STORAGE.md).

No installed-OS business acceptance, system-agent decision, official score or
remote submission is inferred from these developer-runtime results.
