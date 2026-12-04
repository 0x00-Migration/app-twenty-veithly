// The installed OS accounts for the UI, API, worker and bundled services in
// one app cgroup. Prefer Bun's documented low-memory GC policy rather than
// changing the OS budget or dropping the real worker. No flag is added to Node.
export function childRuntimeArguments({ execArgv, entry, mode, bun = false }) {
  if (!Array.isArray(execArgv) || !execArgv.every(arg => typeof arg === 'string') ||
      typeof entry !== 'string' || !entry || !['server', 'worker', 'migrate'].includes(mode)) {
    throw new TypeError('Invalid application child process arguments.');
  }
  const flags = [...execArgv];
  if (bun && !flags.includes('--smol')) flags.unshift('--smol');
  return [...flags, entry, mode];
}
