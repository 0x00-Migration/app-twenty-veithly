import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stageDependencies } from './stage-dependencies.mjs';

const adapter = fileURLToPath(new URL('../', import.meta.url));
const upstream = resolve(process.argv[2] ?? join(adapter, 'build/upstream'));
const source = join(upstream, 'packages/twenty-server/src');
const compiled = join(upstream, 'packages/twenty-server/dist/src');
const payload = join(adapter, 'vendor/twenty');
const requireUpstream = createRequire(join(upstream, 'package.json'));
const swc = requireUpstream('@swc/core');
const esbuild = requireUpstream('esbuild');
const lock = JSON.parse(readFileSync(join(adapter, 'upstream.lock.json'), 'utf8'));

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : entry.isFile() ? [path] : [];
  }).sort();
}

const groups = {};
const registryImports = [];
let number = 0;
for (const schema of ['core', 'metadata']) {
  for (const kind of ['Entities', 'Migrations']) {
    const group = schema + kind;
    groups[group] = [];
    const dir = kind === 'Entities' ? join(source, `engine/${schema}-modules`) : join(source, `database/typeorm/${schema}/migrations`);
    const selected = files(dir).filter(path => kind === 'Entities' ? path.endsWith('.entity.ts') : path.endsWith('.ts'));
    assert.ok(selected.length, `Empty ${group}`);
    for (const file of selected) {
      const content = readFileSync(file, 'utf8');
      assert.ok(!content.includes('@license Enterprise'), `Commercial code reached the compiler: ${file}`);
      const classes = [...content.matchAll(/export\s+(?:abstract\s+)?class\s+(\w+)/g)].map(match => match[1]);
      for (const name of classes) {
        const alias = `Model${number++}`;
        registryImports.push(`import { ${name} as ${alias} } from ${JSON.stringify('src/' + relative(source, file).replace(/\.ts$/, ''))};`);
        groups[group].push(alias);
      }
    }
  }
}
mkdirSync(join(source, 'dopame'), { recursive: true });
writeFileSync(join(source, 'dopame/registry.ts'), registryImports.join('\n') + '\n' +
  Object.entries(groups).map(([name, values]) => `export const ${name} = [${values.join(', ')}];`).join('\n') + '\n');
for (const schema of ['core', 'metadata']) {
  const file = join(source, `database/typeorm/${schema}/${schema}.datasource.ts`);
  let text = readFileSync(file, 'utf8');
  for (const [key, group] of [['entities', schema + 'Entities'], ['migrations', schema + 'Migrations']]) {
    const pattern = new RegExp(`${key}: (?:\\[\\s*[^\\]]+\\]|${group}),`);
    assert.ok(pattern.test(text), `Missing TypeORM ${key} registry in ${file}; run source preparation first.`);
    text = text.replace(pattern, `${key}: ${group},`);
  }
  const registryImport = `import { ${schema}Entities, ${schema}Migrations } from 'src/dopame/registry';\n`;
  writeFileSync(file, text.includes(registryImport) ? text : registryImport + text);
}

rmSync(compiled, { recursive: true, force: true });
const sources = files(source).filter(file => file.endsWith('.ts') &&
  !/\.(?:d|spec|test)\.ts$/.test(file) && !file.includes('/__tests__/'));
for (const file of sources) {
  const output = join(compiled, relative(source, file).replace(/\.ts$/, '.js'));
  mkdirSync(dirname(output), { recursive: true });
  const transformed = swc.transformFileSync(file, {
    swcrc: false, configFile: false, sourceMaps: false,
    jsc: { target: 'es2022', parser: { syntax: 'typescript', decorators: true },
      // Match upstream's ES2017 TypeScript assignment semantics. Defining an
      // uninitialized subclass field erased inherited AuthException.code.
      transform: { legacyDecorator: true, decoratorMetadata: true, useDefineForClassFields: false }, keepClassNames: true },
    module: { type: 'commonjs' },
  });
  writeFileSync(output, transformed.code);
}
console.log(`Compiled ${sources.length} source modules with Nest decorator metadata.`);

const entry = join(compiled, 'dopame-entry.cjs');
writeFileSync(entry, `
require('reflect-metadata');
exports.run = async function run(mode) {
  if (mode === 'server') return require('./main.js').bootstrap();
  if (mode === 'worker') return require('./queue-worker/queue-worker.js').bootstrap();
  if (mode === 'migrate') {
    for (const source of [require('./database/typeorm/metadata/metadata.datasource.js').connectionSource,
                          require('./database/typeorm/core/core.datasource.js').connectionSource]) {
      try { await source.initialize(); await source.runMigrations({ transaction: 'each' }); }
      finally { if (source.isInitialized) await source.destroy(); }
    }
    return;
  }
  throw new Error('Unknown Twenty mode: ' + mode);
};\n`);
mkdirSync(payload, { recursive: true });
const result = await esbuild.build({
  entryPoints: [entry], outfile: join(payload, 'twenty.cjs'), bundle: true, packages: 'external',
  platform: 'node', format: 'cjs', target: 'es2022', keepNames: true, minify: false,
  metafile: true, legalComments: 'eof', jsx: 'automatic',
  plugins: [{ name: 'dopame-source-resolution', setup(build) {
    build.onResolve({ filter: /^src\// }, args => {
      const part = args.path.slice(4);
      const emails = join(upstream, 'packages/twenty-emails/src');
      const options = args.importer.startsWith(emails + '/')
        ? [join(emails, part + '.ts'), join(emails, part + '.tsx'), join(emails, part, 'index.ts')]
        : [join(compiled, part + '.js'), join(compiled, part, 'index.js'), join(source, part)];
      const path = options.find(file => existsSync(file));
      if (!path) throw new Error(`Unresolved upstream import: ${args.path}`);
      return { path };
    });
    build.onResolve({ filter: /^twenty-emails$/ }, () => ({ path: join(upstream, 'packages/twenty-emails/src/index.ts') }));
    build.onResolve({ filter: /^bcrypt$/ }, () => ({ path: 'bcryptjs', external: true }));
  } }],
});
const externalImports = [...new Set(Object.values(result.metafile.outputs).flatMap(output =>
  output.imports.filter(item => item.external).map(item => item.path)))];
for (const name of ['node_modules', '.store']) rmSync(join(payload, name), { recursive: true, force: true });
stageDependencies({ imports: externalImports, source: upstream, adapter, dest: payload });
cpSync(join(upstream, 'LICENSE'), join(payload, 'LICENSE'));
cpSync(join(upstream, 'DOPAME-EXCLUDED.txt'), join(payload, 'DOPAME-EXCLUDED.txt'));
const assetBase = 'engine/core-modules/serverless/drivers/';
for (const path of [assetBase + 'constants/base-typescript-project', assetBase + 'layers']) {
  cpSync(join(source, path), join(payload, 'assets', path), {
    recursive: true, filter: file => !file.split('/').includes('node_modules'),
  });
}
writeFileSync(join(payload, 'build-info.json'), JSON.stringify({
  upstream: lock.commit, node: process.version, target: lock.target,
  registries: Object.fromEntries(Object.entries(groups).map(([key, values]) => [key, values.length])),
  externalImports: externalImports.sort(),
}, null, 2) + '\n');
writeFileSync(join(upstream, 'dopame-server-metafile.json'), JSON.stringify(result.metafile));
console.log('Built a single Twenty bundle with server, worker and migrate modes.');
