// A lost mutation response is not proof of failure. Submit once, then confirm
// the authenticated workspace using reads only. Never synthesize readiness or
// retry activation, reset its status, recreate a schema, or delete data.
const accessError = error => [401, 403].includes(error?.statusCode ?? error?.networkError?.statusCode) ||
  (error?.graphQLErrors ?? error?.errors ?? []).some(item => ['UNAUTHENTICATED', 'FORBIDDEN'].includes(item?.extensions?.code));
const problem = (code, message) => Object.assign(new Error(message), { code });

export async function completeWorkspaceActivation({
  activate, readWorkspace, workspaceId, displayName, verifyOnly = false,
  onProgress = () => {}, signal, timeoutMs = 600000, pollMs = 1500, progressMs = 1000,
}) {
  if (!/^[a-f0-9-]{36}$/i.test(workspaceId ?? '') || typeof displayName !== 'string' || !displayName.trim()) {
    throw new TypeError('The authenticated workspace and its requested name are required.');
  }
  if (typeof readWorkspace !== 'function' || (!verifyOnly && typeof activate !== 'function')) throw new TypeError('Real activation and workspace readers are required.');
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 600000 ||
      !Number.isFinite(pollMs) || pollMs <= 0 || !Number.isFinite(progressMs) || progressMs <= 0) {
    throw new RangeError('Workspace verification must have a finite bounded wait.');
  }
  const controller = new AbortController();
  const started = Date.now();
  let phase = verifyOnly ? 'verifying' : 'submitting';
  const report = () => onProgress({ phase, seconds: Math.floor((Date.now() - started) / 1000) });
  const abort = () => controller.abort(signal?.reason ?? new DOMException('The window closed.', 'AbortError'));
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(() => controller.abort(problem('WORKSPACE_ACTIVATION_UNCONFIRMED',
    'Workspace creation has not been confirmed within 10 minutes. Saved data was not deleted. Check the existing workspace; do not submit another activation.')), timeoutMs);
  const ticker = setInterval(report, progressMs);
  let rejectOnAbort;
  const aborted = new Promise((_, reject) => {
    rejectOnAbort = () => reject(controller.signal.reason);
    if (controller.signal.aborted) rejectOnAbort();
    else controller.signal.addEventListener('abort', rejectOnAbort, { once: true });
  });
  const pause = () => new Promise((resolve, reject) => {
    if (controller.signal.aborted) return reject(controller.signal.reason);
    const cancel = () => { clearTimeout(timer); reject(controller.signal.reason); };
    const timer = setTimeout(() => { controller.signal.removeEventListener('abort', cancel); resolve(); }, pollMs);
    controller.signal.addEventListener('abort', cancel, { once: true });
  });
  const checkSignal = () => { if (controller.signal.aborted) throw controller.signal.reason; };
  const run = async () => {
    let lostResponse = false;
    checkSignal(); report();
    if (!verifyOnly) {
      try {
        const result = await activate(controller.signal);
        if (result?.errors?.length) throw Object.assign(new Error(result.errors[0]?.message ?? 'Activation was rejected.'), { graphQLErrors: result.errors });
      } catch (error) {
        checkSignal();
        if (accessError(error)) throw error;
        // The write might have committed. All subsequent operations are reads.
        lostResponse = true;
      }
    }
    checkSignal(); phase = 'verifying'; report();
    while (true) {
      checkSignal();
      let workspace;
      try { workspace = await readWorkspace(controller.signal); }
      catch (error) { checkSignal(); if (accessError(error)) throw error; }
      checkSignal();
      if (workspace) {
        if (workspace.id !== workspaceId) throw problem('WORKSPACE_CHANGED', 'The authenticated workspace changed. No activation was repeated.');
        if (workspace.activationStatus === 'ACTIVE') {
          if (workspace.displayName !== displayName) throw problem('WORKSPACE_NAME_CONFLICT', 'The active workspace has a different name. It was not overwritten.');
          phase = 'confirmed'; report();
          return { workspace, recoveredLostResponse: lostResponse };
        }
        if (!['PENDING_CREATION', 'ONGOING_CREATION'].includes(workspace.activationStatus)) {
          throw problem('WORKSPACE_STATE_UNEXPECTED', 'Workspace activation is in an unexpected state. Existing data was preserved.');
        }
      }
      await pause();
    }
  };
  try { return await Promise.race([run(), aborted]); }
  finally {
    clearTimeout(timeout); clearInterval(ticker);
    signal?.removeEventListener('abort', abort);
    controller.signal.removeEventListener('abort', rejectOnAbort);
    controller.abort(new DOMException('Workspace observation ended.', 'AbortError'));
  }
}
