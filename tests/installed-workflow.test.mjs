import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
test('host prerequisite downloads are bounded and use signed official archives without modifying the guest', () => {
  for (const path of ['.github/workflows/check.yml', '.github/workflows/installed-qa.yml']) {
    const workflow = read(path);
    assert.match(workflow, /test "\$GITHUB_ACTIONS" = true/);
    assert.match(workflow, /https:\/\/archive\.ubuntu\.com\/ubuntu\//);
    assert.match(workflow, /Acquire::https::Timeout=15/);
    assert.match(workflow, /Acquire::Retries=2/);
    assert.match(workflow, /timeout-minutes: 8/);
    assert.match(workflow, /timeout-minutes: 6/);
    assert.doesNotMatch(workflow, /allow-unauthenticated|AllowInsecureRepositories|trusted=yes|curl -k/);
  }
  assert.doesNotMatch(read('scripts/qa/verify-installed-release.sh'), /apt-mirrors\.txt|archive\.ubuntu\.com/);
});
test('installed integration is explicit, exact-version, read-only-permission and KVM-gated', () => {
  const workflow = read('.github/workflows/installed-qa.yml');
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^  (push|pull_request):/m);
  assert.match(workflow, /contents: read\n  actions: read/);
  assert.match(workflow, /--version 1\.2\.3 --no-modify-path/);
  assert.match(workflow, /test -c \/dev\/kvm/);
  assert.match(workflow, /timeout-minutes: 40/);
  for (const [, revision] of workflow.matchAll(/uses: [^@\n]+@([^\s\n]+)/g)) assert.match(revision, /^[0-9a-f]{40}$/);
  assert.match(workflow, /x\.headSha!==process\.env\.QA_PACKAGE_SOURCE/);
  assert.match(workflow, /x\.conclusion!=="success"/);
});
test('fresh installed harness keeps both UI rounds, real lifecycle proofs and scoped evidence', () => {
  const script = read('scripts/qa/verify-installed-release.sh');
  assert.match(script, /accelerator: KVM/);
  assert.match(script, /target-version\.mjs --installed/);
  assert.match(script, /acdev vm smoke/);
  assert.match(script, /grep -q '\^smoke passed '/);
  assert.doesNotMatch(script, /acdev vm login tester/);
  assert.match(script, /runuser -u tester/);
  assert.match(script, /test ! -e.*packages\/twenty/);
  assert.match(script, /QA_ROUND=1 bun scripts\/qa\/ui-core\.mjs\n/);
  assert.match(script, /QA_ROUND=2 bun scripts\/qa\/ui-core\.mjs\n/);
  assert.equal(script.match(/^restart (round2|final)$/gm)?.length, 2);
  assert.match(script, /assert count == 3/);
  assert.doesNotMatch(script, /--fresh|--acdes-bin|--pkgs|chmod 777|memory\.max.*>/);
  const workflow = read('.github/workflows/installed-qa.yml');
  assert.doesNotMatch(workflow.split('path: |').at(-1), /QA_PRIVATE_OUTPUT|RUNNER_TEMP|credentials|\.qcow2/);
  const copied = script.slice(script.indexOf('for name in workspace-created.txt'), script.indexOf('# Read only service-state'));
  assert.doesNotMatch(copied, /credentials|password|token|raw-network|network-trace/);
  assert.match(copied, /core-\[12\]-failure-network-summary\.json/);
  const core = read('scripts/qa/ui-core.mjs');
  const network = core.slice(core.indexOf('if (network) await writeFile'), core.indexOf('await writeFile(join(output, `core-${round}-failure-${Date.now()}'));
  assert.match(network, /new URL\(e\.url, 'http:\/\/acde\.local'\)\.pathname/);
  assert.doesNotMatch(network, /headers|requestBody|responseBody|cookies|authorization/);
  assert.match(core, /await button\('Save'\)\.click\(\);[\s\S]*?if \(domInput\) await text\('Search a field\.\.\.'\)\.fill\(fieldName\);/);
  assert.match(core, /locator\('\[data-select-disable\]'\)\.filter\(\{ has: text\('Search'\) \}\)/);
  assert.match(core, /assert\.equal\(await employeeMapping\.count\(\), 2\)/);
  assert.match(core, /session\.console\(\{ web, level: 'errors' \}\)/);
  assert.match(core, /session\.console\(\{ web, level: 'errors', since: consoleBefore\.next \}\)/);
  assert.doesNotMatch(core, /session\.console\(\{ level:/);
});
test('installed resource sampler refuses altered limits or nonzero/missing OOM evidence', () => {
  const script = read('scripts/qa/os-resources.sh');
  assert.match(script, /memory\.max"\)" = "\$expected_max"/);
  assert.match(script, /memory\.high"\)" = "\$expected_high"/);
  assert.match(script, /heap \* 4 \* 1024 \* 1024/);
  assert.match(script, /expected_max \* 9 \/ 10 \/ 4096 \* 4096/);
  assert.match(script, /count != 3/);
  assert.doesNotMatch(script, /sudo|tee|chmod|echo .*\/sys\//);
});
test('installed workflow shell and lifecycle source parse before any remote action', () => {
  for (const name of ['verify-installed-release.sh', 'os-resources.sh'])
    execFileSync('sh', ['-n', fileURLToPath(new URL(`../scripts/qa/${name}`, import.meta.url))]);
  execFileSync(process.execPath, ['--check', fileURLToPath(new URL('../scripts/qa/os-lifecycle.mjs', import.meta.url))]);
});
