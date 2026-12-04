import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, lstatSync, readlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, isAbsolute } from 'node:path';
import { test } from 'node:test';
import { stageDependencies } from '../scripts/stage-dependencies.mjs';

test('production closure preserves versions, cycles, hoisting and relative native sibling layout', () => {
  const root = mkdtempSync(join(tmpdir(), 'twenty-stage-'));
  const source = join(root, 'source');
  const dest = join(root, 'payload');
  const adapter = join(root, 'adapter');
  function pkg(dir, name, version, dependencies = {}, code = 'module.exports = 1', extras = {}) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version, main: 'index.js', license: 'MIT', dependencies, ...extras }));
    writeFileSync(join(dir, 'index.js'), code);
    writeFileSync(join(dir, 'LICENSE'), 'Synthetic test fixture, MIT');
  }
  try {
    pkg(source, 'fixture', '1');
    pkg(join(source, 'packages/twenty-server'), 'twenty-server', '1');
    pkg(adapter, 'adapter', '1');
    const modules = join(source, 'node_modules');
    pkg(join(modules, 'a'), 'a', '1', { c: '1', b: '1', string_decoder: '1' },
      "exports.value = require('c'); exports.polyfill = require('string_decoder/'); exports.hoisted = require('tslib');", {
        optionalDependencies: { alien: '1' },
      });
    pkg(join(modules, 'b'), 'b', '1', { c: '2', a: '1', tslib: '1' }, "module.exports = require('c')");
    pkg(join(modules, 'c'), 'c', '1', {}, "module.exports = 'v1'");
    pkg(join(modules, 'b/node_modules/c'), 'c', '2', {}, "module.exports = 'v2'");
    pkg(join(modules, 'string_decoder'), 'string_decoder', '1', {}, "module.exports = 'polyfill'");
    pkg(join(modules, 'tslib'), 'tslib', '1', {}, "module.exports = 'runtime'");
    pkg(join(modules, 'alien'), 'alien', '1', {}, '', { os: ['win32'] });
    mkdirSync(dest, { recursive: true });
    stageDependencies({ imports: ['a', 'b', 'node:fs'], source, adapter, dest });
    const require = createRequire(join(dest, 'entry.cjs'));
    assert.deepEqual(require('a'), { value: 'v1', polyfill: 'polyfill', hoisted: 'runtime' });
    assert.equal(require('b'), 'v2');
    const report = JSON.parse(readFileSync(join(dest, 'THIRD-PARTY-PACKAGES.json'), 'utf8'));
    assert.equal(report.filter(p => p.name === 'c').length, 2);
    assert.ok(!report.some(p => p.name === 'alien'));
    const a = report.find(p => p.name === 'a');
    assert.ok(lstatSync(join(dest, a.path, '..', 'c')).isSymbolicLink());
    for (const name of readdirSync(join(dest, 'node_modules'))) {
      assert.ok(!isAbsolute(readlinkSync(join(dest, 'node_modules', name))));
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
