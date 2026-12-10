# Historical installed-memory and portal diagnostics

This directory preserves the earlier finite-memory declaration and installed
QA observations leading to the verified `860be07` release. It is **not** the
final acceptance result. The successful build, fresh installation, double core
rounds and two complete restarts are indexed in
[release-860be07](../release-860be07/README.md).

`build-receipt.json`, `package.sha256` and `unit-suite.txt` retain their original
candidate identities. `failures/` holds actual default-budget, heap-128,
offscreen field, unsupported host-picker and mapping-ambiguity failures.
`portal/` records the genuine native file chooser. These cases were not deleted
or reclassified when the subsequent release passed.

Every retained file except this index and `provenance.json` is bound to its
original local source and SHA-256 in [provenance.json](provenance.json).
Only synthetic evidence selected for publication is included; private data,
login credentials and model configuration are excluded.
