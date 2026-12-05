// Never initialize a real CRM on a sandbox's disposable home tmpfs. Older
// Dopame sessions mount the declared private fs root but omit ACDE_APP_DATA.
// Use only that explicitly mounted, app-owned root as a compatibility fallback.
import { lstat, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, normalize } from 'node:path';

const volatile = new Set(['tmpfs', 'ramfs']);
const markerName = '.twenty-storage-layout.json';
const unescapeMount = value => value.replace(/\\(040|011|012|134)/g, (_, code) => String.fromCharCode(parseInt(code, 8)));
export function parseMountInfo(text) {
  const mounts = text.trim().split('\n').map(line => {
    const [left, right] = line.split(' - ');
    const fields = left?.split(' ');
    if (!right || fields.length < 6 || !fields[4].startsWith('/')) throw new Error('Invalid Linux mount information.');
    return { path: unescapeMount(fields[4]), type: right.split(' ')[0], writable: fields[5].split(',').includes('rw') };
  });
  if (!mounts.some(mount => mount.path === '/')) throw new Error('Linux root mount is missing.');
  return mounts;
}

export function dataDirectoryPlan({ requested, appId, mounts }) {
  if (typeof requested !== 'string' || !isAbsolute(requested) || normalize(requested) !== requested ||
      typeof appId !== 'string' || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(appId)) {
    throw new Error('Invalid runtime data directory or app identity.');
  }
  const enclosing = mounts.filter(mount => requested === mount.path || requested.startsWith(mount.path === '/' ? '/' : `${mount.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  if (!enclosing) throw new Error('Cannot establish the data directory filesystem.');
  const ephemeral = volatile.has(enclosing.type);
  const conventional = basename(requested) === appId && basename(dirname(requested)) === 'apps' &&
    basename(dirname(dirname(requested))) === 'acde';
  const privateRoot = conventional ? join(dirname(dirname(requested)), 'files', appId) : null;
  const privateMount = mounts.find(mount => mount.path === privateRoot);
  const fallback = privateMount && privateMount.writable && !volatile.has(privateMount.type)
    ? join(privateRoot, 'backend') : null;
  if (ephemeral && !fallback) {
    throw new Error('Dopame supplied a temporary data directory without a persistent private fs mount. Refusing to initialize a database that would disappear on exit.');
  }
  if (!ephemeral && !enclosing.writable) throw new Error('The runtime data directory is read-only.');
  return { requested, appId, ephemeral, privateRoot, fallback };
}

async function entries(path) {
  try { return await readdir(path); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}

// mountInfo/platform are explicit dependency-injection points for filesystem
// tests. Production always uses its own kernel view, never a caller's request.
export async function resolveDataDirectory({ requested, appId, platform = process.platform, mountInfo }) {
  if (platform !== 'linux') return { path: requested, storage: 'runtime' };
  const plan = dataDirectoryPlan({ requested, appId,
    mounts: parseMountInfo(mountInfo ?? await readFile('/proc/self/mountinfo', 'utf8')) });
  let existingLayout = false;
  if (plan.fallback) {
    const root = await lstat(plan.privateRoot);
    if (!root.isDirectory() || root.isSymbolicLink() || await realpath(plan.privateRoot) !== plan.privateRoot) {
      throw new Error('The private filesystem mount is not the expected app-owned directory.');
    }
    try {
      const directory = await lstat(plan.fallback);
      if (!directory.isDirectory() || directory.isSymbolicLink()) throw new Error('Unsafe private backend directory.');
      const marker = join(plan.fallback, markerName);
      if ((await lstat(marker)).isSymbolicLink()) throw new Error('Unsafe private storage marker.');
      const layout = JSON.parse(await readFile(marker, 'utf8'));
      if (layout.version !== 1 || layout.appId !== appId) throw new Error('Unknown private data layout; existing files were left untouched.');
      existingLayout = true;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if ((await entries(plan.fallback)).length) throw new Error('Unrecognized private backend data; refusing to replace or adopt it.');
    }
  }
  if (!plan.ephemeral && !existingLayout) return { path: requested, storage: 'runtime' };
  if ((await entries(requested)).length) {
    throw new Error('Both the runtime directory and private layout may contain data. Stop and recover the existing data explicitly; nothing was moved or deleted.');
  }
  await mkdir(plan.fallback, { mode: 0o700, recursive: true });
  if (!existingLayout) {
    await writeFile(join(plan.fallback, markerName), JSON.stringify({ version: 1, appId }) + '\n', { flag: 'wx', mode: 0o600 });
  }
  return { path: plan.fallback, storage: 'private-fs' };
}
