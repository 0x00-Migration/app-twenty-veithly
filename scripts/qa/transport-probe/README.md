# Read-only 1.2.3 transport reproduction

This minimal app has no Twenty code, authentication, database or mutations. It
compares immediate response finalization, early header flushing, a 100ms delayed
end, retained `Response` references and XHR. The first four use Fetch; all requests
read the same fixed JSON bytes. Each request has a five-second timeout.

While the isolated `twenty-linux-qa` container is running:

```sh
docker exec twenty-linux-qa mkdir -p /tmp/twenty-probe
docker cp scripts/qa/transport-probe/. twenty-linux-qa:/tmp/twenty-probe
docker exec -w /tmp/twenty-probe twenty-linux-qa \
  /opt/acdev/versions/1.2.3/bin/acdev dev /tmp/twenty-probe --headless
```

In another terminal, use that same working directory with `acdev inspect` or
`acdev eval twenty-probe 'JSON.parse(document.querySelector("#result").textContent)'`.
The title becomes `Transport diagnostics complete` when all variants finish.
Failed controls are observations, not passing acceptance tests. Stop this fixture
with `acdev stop` from `/tmp/twenty-probe`, separately from the main app session.

The observed result and test environment are recorded in
`docs/star-hunter/evidence/M1-RUNTIME.md`. This fixture and its diagnostic backend
are never part of the installed Twenty application.
