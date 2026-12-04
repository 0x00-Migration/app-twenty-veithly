# Local module-loading diagnostic

Build two isolated test apps from these same source files, using app ids
`twenty-module-absolute` and `twenty-module-scoped`. Each uses a normal port-3000
backend and a packaged `public/assets/probe.js` module. The first imports the
app-root asset URL; the second imports the explicit `/app/<id>/` URL.

The only endpoint returns a fixed diagnostic marker. There are no CRM accounts,
business requests, permissions, databases or approval substitutes. A pass is
only a local module-loading result, not Twenty UI or system-agent acceptance.
