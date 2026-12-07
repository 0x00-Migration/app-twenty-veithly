// QA only: wait for the observed value/focus to stay stable between input and
// a subsequent submit key. Never send text, retry a write or inspect React internals.
export async function waitForInputSettlement(read, { now = Date.now,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), stableMs = 400, timeoutMs = 5000 } = {}) {
  if (typeof read !== 'function' || !Number.isSafeInteger(stableMs) || stableMs < 0 ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs <= stableMs || timeoutMs > 10000) throw new TypeError('Invalid input observation budget.');
  const deadline = now() + timeoutMs;
  let stableSince = null;
  while (now() < deadline) {
    const matches = await read();
    if (!matches) stableSince = null;
    else {
      stableSince ??= now();
      if (now() - stableSince >= stableMs && now() < deadline) return;
    }
    await sleep(100);
  }
  throw new Error('Native input value/focus did not remain settled; no submit or text replay was sent.');
}
