// Slow, software-emulated machines still need a bounded startup deadline.
// Waiting never means ready: only the child's real IPC message (or a successful
// migration exit) lets the supervisor serve the CRM.
export const STARTUP_TIMEOUT_MS = 300000;

export function startupDeadline({ onTimeout, onWaiting, timeoutMs = STARTUP_TIMEOUT_MS,
  noticeMs = 15000, now = Date.now, timers = { setTimeout, clearTimeout } }) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 900000 ||
      !Number.isSafeInteger(noticeMs) || noticeMs <= 0) {
    throw new RangeError('Startup deadlines must be positive bounded integer durations.');
  }
  const started = now();
  let stopped = false;
  let notice;
  let deadline;
  const cancel = () => {
    if (stopped) return;
    stopped = true;
    timers.clearTimeout(notice);
    timers.clearTimeout(deadline);
  };
  const waiting = () => {
    if (stopped) return;
    onWaiting?.(Math.max(0, Math.floor((now() - started) / 1000)));
    if (!stopped) notice = timers.setTimeout(waiting, noticeMs);
  };
  notice = timers.setTimeout(waiting, noticeMs);
  deadline = timers.setTimeout(() => {
    if (stopped) return;
    cancel();
    onTimeout();
  }, timeoutMs);
  return cancel;
}
