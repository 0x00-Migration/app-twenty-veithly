import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { patchDependency } from '../patches/dependencies.mjs';

test('TypeORM patch retains both real formatting calls and log methods, with no eager highlighter', () => {
  const root = mkdtempSync(join(tmpdir(), 'twenty-log-patch-'));
  const source = 'const cli_highlight_1 = require("cli-highlight");\nclass PlatformTools {\n' +
    '    static highlightSql(sql) {\n        return cli_highlight_1.highlight(sql);\n    }\n' +
    '    static highlightJson(json) {\n        return cli_highlight_1.highlight(json);\n    }\n' +
    '    static logError(prefix, error) { console.log(prefix, error); }\n}';
  try {
    mkdirSync(join(root, 'platform'));
    const file = join(root, 'platform/PlatformTools.js');
    writeFileSync(file, source);
    const changes = patchDependency(root, { name: 'typeorm', version: '0.3.20' });
    const changed = readFileSync(file, 'utf8');
    assert.ok(!changed.startsWith('const cli_highlight'));
    for (const method of ['highlightSql(sql)', 'highlightJson(json)']) {
      assert.ok(changed.includes(`static ${method} {\n        const cli_highlight_1 = require("cli-highlight");`));
    }
    assert.equal(changed.split('cli_highlight_1.highlight(').length, 3);
    assert.ok(changed.includes('console.log(prefix, error)'));
    assert.equal(changes.length, 1);
    assert.throws(() => patchDependency(root, { name: 'typeorm', version: '0.3.21' }), /Re-audit/);
    assert.equal(readFileSync(file, 'utf8'), changed);
    writeFileSync(file, 'unrecognized implementation');
    assert.throws(() => patchDependency(root, { name: 'typeorm', version: '0.3.20' }), /Unexpected/);
    assert.equal(readFileSync(file, 'utf8'), 'unrecognized implementation');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
