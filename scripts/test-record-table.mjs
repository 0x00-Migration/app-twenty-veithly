// Branch regression against the actual prepared upstream component and React.
// Only the two heavy cell-renderer leaves are sentinels: this test establishes
// visibility selection, not DOM/input, persistence or installed-OS acceptance.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';

const upstream = resolve('build/upstream');
const require = createRequire(join(upstream, 'package.json'));
const esbuild = require('esbuild');
const frontend = join(upstream, 'packages/twenty-front');
const outfile = join(upstream, 'dopame-record-table-tests.cjs');
await esbuild.build({
  stdin: { contents: `
    import assert from 'node:assert/strict';
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { RecordTableRowContext } from '@/object-record/record-table/contexts/RecordTableRowContext';
    import { RecordTableCells } from '@/object-record/record-table/record-table-row/components/RecordTableCells';
    let count = 0;
    for (const inView of [undefined, false, true]) {
      for (const isDragging of [false, true]) {
        for (const isPendingRow of [true, false]) {
          const context = { inView, isDragging, isPendingRow, recordId: 'synthetic-draft', rowIndex: isPendingRow ? -1 : 0 };
          const markup = renderToStaticMarkup(React.createElement(RecordTableRowContext.Provider,
            { value: context }, React.createElement(RecordTableCells)));
          const expected = inView || isDragging || isPendingRow ? 'visible' : 'empty';
          assert.equal(markup, '<span data-branch="' + expected + '"></span>',
            'A pending editor must not wait for a table-row intersection: ' + JSON.stringify(context));
          count++;
        }
      }
    }
    console.log('PASS actual RecordTableCells branch (' + count + ' cases): draft editors render before visibility callbacks; ordinary offscreen rows remain virtualized. Leaf sentinels only, not a UI pass.');
  `, resolveDir: frontend, loader: 'ts' },
  outfile, bundle: true, packages: 'external', platform: 'node', format: 'cjs',
  jsx: 'automatic', jsxImportSource: 'react',
  tsconfig: join(frontend, 'tsconfig.json'), logLevel: 'warning',
  plugins: [{ name: 'isolated-cell-leaves', setup(build) {
    build.onResolve({ filter: /\/components\/RecordTableCells(Visible|Empty)$/ }, args => ({
      path: args.path.endsWith('Visible') ? 'visible' : 'empty', namespace: 'cell-branch',
    }));
    build.onLoad({ filter: /.*/, namespace: 'cell-branch' }, args => ({
      contents: `import React from 'react'; export const RecordTableCells${args.path === 'visible' ? 'Visible' : 'Empty'} = () => React.createElement('span', {'data-branch': ${JSON.stringify(args.path)}});`,
      resolveDir: frontend, loader: 'js',
    }));
  } }],
});
execFileSync(process.execPath, [outfile], { stdio: 'inherit' });
