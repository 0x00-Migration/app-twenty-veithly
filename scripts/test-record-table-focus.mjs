// Exercise the actual prepared close-hook implementation. Recoil's adapter is
// a deterministic state-map fixture; this verifies ownership/races, not GUI input.
// The installed-window suite must independently prove the complete workflow.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const upstream = resolve('build/upstream');
const require = createRequire(join(upstream, 'package.json'));
const esbuild = require('esbuild');
const frontend = join(upstream, 'packages/twenty-front');
const owner = readFileSync(join(frontend, 'src/modules/object-record/record-table/record-table-cell/components/RecordTableCellSoftFocusMode.tsx'), 'utf8');
assert.match(owner, /closeCurrentTableCell\(cellPosition\)/, 'The real outside-click caller must identify its owning cell.');
const outfile = join(upstream, 'dopame-record-table-focus-tests.cjs');
await esbuild.build({
  stdin: { contents: `
    import assert from 'node:assert/strict';
    import { useCloseCurrentTableCellInEditMode } from '@/object-record/record-table/hooks/internal/useCloseCurrentTableCellInEditMode';
    const key = value => JSON.stringify(value);
    const state = new Map();
    let current;
    const writes = [];
    globalThis.__tableFocusFixture = {
      snapshot: { getLoadable: () => ({ getValue: () => current }) },
      set: (atom, value) => { state.set(atom, value); writes.push([atom, value]); },
    };
    const close = useCloseCurrentTableCellInEditMode('people');
    const previous = { row: 0, column: 0 };
    const draft = { row: -1, column: 0 };
    const activate = position => { current = position; state.set(key(position), true); writes.length = 0; };
    activate(draft);
    await close(previous);
    assert.equal(state.get(key(draft)), true,
      'An outside-click callback owned by a prior record must not close the new pending editor.');
    assert.equal(writes.length, 0, 'An obsolete cell callback must perform no state writes.');
    activate(previous);
    await close({ ...previous });
    assert.equal(state.get(key(previous)), false, 'The owning cell must still close normally.');
    activate(draft);
    await close();
    assert.equal(state.get(key(draft)), false, 'Explicit table close/cancel must retain its original behavior.');
    activate({ row: 0, column: 1 });
    await close(previous);
    assert.equal(writes.length, 0, 'A different column is also a different editor.');
    console.log('PASS actual close-hook ownership: stale row/column callbacks cannot dismiss another editor; owning and explicit close still work. State-adapter fixture, not an installed UI pass.');
  `, resolveDir: frontend, loader: 'ts' },
  outfile, bundle: true, packages: 'external', platform: 'node', format: 'esm',
  tsconfig: join(frontend, 'tsconfig.json'), logLevel: 'warning',
  plugins: [{ name: 'focus-state-adapter', setup(build) {
    const modules = {
      recoil: 'export const useRecoilCallback = create => create({set:(...args)=>globalThis.__tableFocusFixture.set(...args),snapshot:{getLoadable:(...args)=>globalThis.__tableFocusFixture.snapshot.getLoadable(...args)}});',
      '@/ui/utilities/state/component-state/hooks/useRecoilComponentCallbackStateV2': 'export const useRecoilComponentCallbackStateV2 = state => state;',
      '@/object-record/record-table/states/currentTableCellInEditModePositionComponentState': 'export const currentTableCellInEditModePositionComponentState = "current-position";',
      '@/object-record/record-table/states/isTableCellInEditModeComponentFamilyState': 'export const isTableCellInEditModeComponentFamilyState = position => JSON.stringify(position);',
    };
    build.onResolve({ filter: /^(recoil$|@\/)/ }, args => Object.hasOwn(modules, args.path)
      ? { path: args.path, namespace: 'focus-state' } : undefined);
    build.onLoad({ filter: /.*/, namespace: 'focus-state' }, args => ({ contents: modules[args.path], loader: 'js' }));
  } }],
});
// The ESM bundle has no application runtime imports; Node auto-detects the .mjs.
const { renameSync } = await import('node:fs');
const moduleFile = outfile.replace(/\.cjs$/, '.mjs');
renameSync(outfile, moduleFile);
execFileSync(process.execPath, [moduleFile], { stdio: 'inherit' });
