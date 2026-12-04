import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function patchDependency(path, pkg) {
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
