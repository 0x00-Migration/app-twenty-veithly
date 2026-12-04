import { createHash } from 'node:crypto';
import { createRequire, isBuiltin } from 'node:module';
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { patchDependency } from '../patches/dependencies.mjs';

// Preserve each package's exact dependency resolution, including multiple versions.
// Relative links stay entirely inside the payload; developer node_modules never ship.
export function stageDependencies({ imports, source, adapter, dest }) {
  const staged = new Map();
  const notices = [];
  const overrides = new Set(['bcryptjs', 'sharp']);
  const packageName = spec => spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
  function locate(name, from) {
    // The trailing slash also finds npm polyfills named like Node built-ins.
    const search = createRequire(join(from, 'package.json')).resolve.paths(name + '/') ?? [];
    for (const dir of search) {
      const candidate = join(dir, name);
      if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate);
    }
    return null;
  }
  function compatible(pkg) {
    const permits = (values, value) => {
      if (!values) return true;
      values = Array.isArray(values) ? values : [values];
      return !values.includes(`!${value}`) && (values.every(v => v.startsWith('!')) || values.includes(value));
    };
    return permits(pkg.os, 'linux') && permits(pkg.cpu, 'x64') && permits(pkg.libc, 'glibc');
  }
  function link(from, to) {
    mkdirSync(dirname(from), { recursive: true });
    if (!existsSync(from)) symlinkSync(relative(dirname(from), to), from, 'dir');
  }
  function stage(name, from, optional = false) {
    const location = locate(name, overrides.has(name) ? adapter : from);
    if (!location) {
      if (optional) return null;
      throw new Error(`Missing production dependency ${name} from ${from}`);
    }
    if (staged.has(location)) return staged.get(location);
    const pkg = JSON.parse(readFileSync(join(location, 'package.json'), 'utf8'));
    if (!compatible(pkg)) {
      if (optional) return null;
      throw new Error(`Non-Linux/x64 dependency in payload: ${pkg.name}`);
    }
    const origin = location.startsWith(source + sep)
      ? 'upstream/' + relative(source, location) : 'adapter/' + relative(adapter, location);
    const key = createHash('sha256').update(`${origin}:${pkg.name}@${pkg.version}`).digest('hex').slice(0, 16);
    const dependencyDir = join(dest, '.store', key, 'node_modules');
    const target = join(dependencyDir, pkg.name);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(location, target, {
      recursive: true, verbatimSymlinks: true,
      filter: path => !relative(location, path).split(sep).some(part => part === 'node_modules' || part === '.git'),
    });
    staged.set(location, target);
    const patches = patchDependency(target, pkg);
    notices.push({ name: pkg.name, version: pkg.version, license: pkg.license ?? 'See package notices', path: relative(dest, target), ...(patches.length ? { patches } : {}) });
    const dependencies = { ...pkg.peerDependencies, ...pkg.dependencies, ...pkg.optionalDependencies };
    for (const dependency of Object.keys(dependencies).sort()) {
      const soft = dependency in (pkg.optionalDependencies ?? {}) ||
        (!(dependency in (pkg.dependencies ?? {})) && dependency in (pkg.peerDependencies ?? {}));
      const result = stage(dependency, location, soft);
      // Sibling layout also preserves native $ORIGIN paths used by sharp/libvips.
      if (result) link(join(dependencyDir, dependency), result);
    }
    return target;
  }
  const roots = [...new Set(imports.filter(spec => !isBuiltin(spec)).map(packageName))].sort();
  for (const name of roots) {
    if (!name || name.startsWith('.') || name.startsWith('/')) throw new Error(`Unexpected external import: ${name}`);
    link(join(dest, 'node_modules', name), stage(name, resolve(source, 'packages/twenty-server')));
  }
  // Some upstream packages (notably the Yoga driver) use hoisted runtime
  // dependencies omitted from their manifests. Reproduce the frozen install's
  // top-level lookup, but only for packages already in the production closure.
  for (const name of [...new Set(notices.map(pkg => pkg.name))].sort()) {
    const location = locate(name, overrides.has(name) ? adapter : source);
    if (location && staged.has(location)) link(join(dest, 'node_modules', name), staged.get(location));
  }
  writeFileSync(join(dest, 'THIRD-PARTY-PACKAGES.json'), JSON.stringify(notices.sort((a, b) => a.name.localeCompare(b.name)), null, 2) + '\n');
  console.log(`Staged ${staged.size} production packages with their license files.`);
}
