import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function patchDependency(path, pkg) {
  if (pkg.name === 'typeorm') {
    assert.equal(pkg.version, '0.3.20', 'Re-audit deferred SQL highlighting after a TypeORM version change.');
    const file = join(path, 'platform', 'PlatformTools.js');
    const source = readFileSync(file, 'utf8');
    const eager = 'const cli_highlight_1 = require("cli-highlight");\n';
    assert.equal(source.split(eager).length, 2, 'Unexpected TypeORM highlighter import.');
    let changed = source.replace(eager, '');
    for (const method of ['    static highlightSql(sql) {', '    static highlightJson(json) {']) {
      assert.equal(changed.split(method).length, 2, 'Unexpected TypeORM formatting method.');
      changed = changed.replace(method, method + '\n        const cli_highlight_1 = require("cli-highlight");');
    }
    writeFileSync(file, changed);
    return ['patches/dependencies.mjs: load original SQL/JSON highlighter only when formatting logs'];
  }
  if (pkg.name !== '@whatwg-node/server') return [];
  assert.equal(pkg.version, '0.9.46', 'Re-audit the Request proxy patch after an upstream version change.');
  for (const format of ['cjs', 'esm']) {
    const file = join(path, format, 'utils.js');
    const before = readFileSync(file, 'utf8');
    const needle = 'return Reflect.get(target, prop, receiver);';
    assert.equal(before.split(needle).length, 2, `Unexpected Request proxy implementation in ${file}`);
    const after = before.replace(needle,
      '// Native Request accessors/methods require the branded target, not its Proxy.\n' +
      '                        const value = Reflect.get(target, prop, target);\n' +
      "                        return typeof value === 'function' ? value.bind(target) : value;");
    writeFileSync(file, after);
  }
  return ['patches/dependencies.mjs: native Request proxy receiver'];
}
